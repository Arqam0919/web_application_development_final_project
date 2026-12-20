import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getPool } from "./db.js";

const scrypt = promisify(scryptCallback);
const sessionCookieName = "gharshield_session";
const passwordParameters = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

export function validateCredentials({ username, email, password, displayName }) {
  const normalizedUsername = normalizeUsername(username);
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedName = String(displayName || "").trim();

  if (!/^[a-z0-9_]{3,32}$/.test(normalizedUsername)) {
    return { error: "Username must be 3–32 characters using letters, numbers, or underscores." };
  }
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { error: "Enter a valid email address." };
  }
  if (normalizedName.length < 2 || normalizedName.length > 120) {
    return { error: "Name must be between 2 and 120 characters." };
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return { error: "Password must be between 12 and 128 characters." };
  }

  return {
    value: {
      username: normalizedUsername,
      email: normalizedEmail,
      displayName: normalizedName,
      password
    }
  };
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64, passwordParameters);
  return `scrypt$16384$8$1$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password, encodedHash) {
  const [algorithm, n, r, p, saltHex, keyHex] = String(encodedHash || "").split("$");
  if (algorithm !== "scrypt" || n !== "16384" || r !== "8" || p !== "1" ||
      !/^[a-f0-9]{32}$/.test(saltHex || "") || !/^[a-f0-9]{128}$/.test(keyHex || "")) {
    return false;
  }

  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length, passwordParameters);
  return timingSafeEqual(expected, actual);
}

export function isAllowedOrigin(request) {
  const origin = request.headers.get("origin");
  const allowedOrigin = process.env.FRONTEND_ORIGIN || "http://127.0.0.1:5173";
  if (!origin) return false;

  try {
    const requestOrigin = new URL(origin);
    const configuredOrigin = new URL(allowedOrigin);
    if (requestOrigin.origin === configuredOrigin.origin) return true;

    const loopbackHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
    return process.env.NODE_ENV !== "production" &&
      loopbackHosts.has(requestOrigin.hostname) &&
      loopbackHosts.has(configuredOrigin.hostname) &&
      requestOrigin.protocol === configuredOrigin.protocol &&
      requestOrigin.port === configuredOrigin.port;
  } catch {
    return false;
  }
}

export async function recordFailedLogin(identifier) {
  const key = createHash("sha256").update(normalizeUsername(identifier)).digest("hex");
  const connection = await getPool().getConnection();

  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT IGNORE INTO auth_login_attempts
       (identifier_hash, failed_attempts, window_started_at)
       VALUES (?, 0, UTC_TIMESTAMP())`,
      [key]
    );
    const [rows] = await connection.execute(
      `SELECT failed_attempts, window_started_at, locked_until
       FROM auth_login_attempts WHERE identifier_hash = ? FOR UPDATE`,
      [key]
    );
    const row = rows[0];
    if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
      await connection.commit();
      return true;
    }

    const windowExpired = Date.now() - new Date(row.window_started_at).getTime() > 15 * 60 * 1000;
    const attempts = windowExpired ? 1 : Number(row.failed_attempts) + 1;
    const locked = attempts >= 5;
    await connection.execute(
      `UPDATE auth_login_attempts
       SET failed_attempts = ?, window_started_at = ?,
           locked_until = ${locked ? "DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)" : "NULL"}
       WHERE identifier_hash = ?`,
      [attempts, windowExpired ? new Date() : row.window_started_at, key]
    );
    await connection.commit();
    return locked;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function isLoginLocked(identifier) {
  const key = createHash("sha256").update(normalizeUsername(identifier)).digest("hex");
  const [rows] = await getPool().execute(
    `SELECT locked_until FROM auth_login_attempts
     WHERE identifier_hash = ? AND locked_until > UTC_TIMESTAMP() LIMIT 1`,
    [key]
  );
  return rows.length > 0;
}

export async function clearLoginFailures(identifier) {
  const key = createHash("sha256").update(normalizeUsername(identifier)).digest("hex");
  await getPool().execute("DELETE FROM auth_login_attempts WHERE identifier_hash = ?", [key]);
}

export async function createSession(userId) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await getPool().execute(
    `INSERT INTO user_sessions (token_hash, user_id, expires_at)
     VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))`,
    [tokenHash, userId]
  );
  return token;
}

export async function getSessionUser(request) {
  const cookies = String(request.headers.get("cookie") || "").split(";");
  const cookie = cookies.map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`));
  if (!cookie) return null;

  const token = cookie.slice(sessionCookieName.length + 1);
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [rows] = await getPool().execute(
    `SELECT u.id, u.username, u.email, u.display_name, u.role
     FROM user_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND u.status = 'active'
     LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

export async function revokeSession(request) {
  const cookies = String(request.headers.get("cookie") || "").split(";");
  const cookie = cookies.map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`));
  if (!cookie) return;
  const token = cookie.slice(sessionCookieName.length + 1);
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await getPool().execute("DELETE FROM user_sessions WHERE token_hash = ?", [tokenHash]);
}

export function sessionCookie(token, maxAge = 8 * 60 * 60) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${sessionCookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

export function clearedSessionCookie() {
  return sessionCookie("", 0);
}

export async function requireUser(request) {
  const user = await getSessionUser(request);
  if (!user) throw new AuthError("Sign in to continue.");
  return user;
}

export async function requireRole(request, allowedRoles) {
  const user = await requireUser(request);
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("You do not have permission to perform this action.", 403);
  }
  return user;
}
