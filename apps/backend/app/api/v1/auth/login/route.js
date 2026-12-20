import { createSession, clearLoginFailures, isAllowedOrigin, isLoginLocked, normalizeUsername, recordFailedLogin, sessionCookie, verifyPassword } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const dummyHash = `scrypt$16384$8$1$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > 8 * 1024) {
    return Response.json({ message: "The request is too large." }, { status: 413 });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ message: "Submit a valid JSON request." }, { status: 400 });
  }

  const identifier = normalizeUsername(payload?.identifier);
  const password = payload?.password;
  if (identifier.length < 3 || identifier.length > 254 || typeof password !== "string" || password.length > 128) {
    return Response.json({ message: "Enter a valid username/email and password." }, { status: 400 });
  }

  try {
    if (await isLoginLocked(identifier)) {
      return Response.json(
        { message: "Too many unsuccessful attempts. Try again in 15 minutes." },
        { status: 429 }
      );
    }

    const [rows] = await getPool().execute(
      `SELECT id, username, email, display_name, password_hash, role
       FROM users WHERE (username = ? OR email = ?) AND status = 'active' LIMIT 1`,
      [identifier, identifier]
    );
    const user = rows[0];
    const passwordMatches = await verifyPassword(password, user?.password_hash || dummyHash);
    if (!user || !passwordMatches) {
      const locked = await recordFailedLogin(identifier);
      return Response.json(
        { message: locked ? "Too many unsuccessful attempts. Try again in 15 minutes." : "Invalid username/email or password." },
        { status: locked ? 429 : 401 }
      );
    }

    await clearLoginFailures(identifier);
    const token = await createSession(user.id);
    return Response.json(
      {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          display_name: user.display_name,
          role: user.role
        }
      },
      { headers: { "Set-Cookie": sessionCookie(token) } }
    );
  } catch (error) {
    console.error(`[auth/login] Sign-in failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "Sign-in is temporarily unavailable." }, { status: 503 });
  }
}
