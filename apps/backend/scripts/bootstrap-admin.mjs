import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { hashPassword, normalizeUsername } from "../lib/auth.js";
import { getPool } from "../lib/db.js";

config({ path: fileURLToPath(new URL("../.env.local", import.meta.url)) });

const required = [
  "BOOTSTRAP_ADMIN_USERNAME",
  "BOOTSTRAP_ADMIN_EMAIL",
  "BOOTSTRAP_ADMIN_NAME",
  "BOOTSTRAP_ADMIN_PASSWORD"
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Set these private environment variables before bootstrapping: ${missing.join(", ")}.`);
  process.exitCode = 1;
} else {
  const username = normalizeUsername(process.env.BOOTSTRAP_ADMIN_USERNAME);
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  const displayName = process.env.BOOTSTRAP_ADMIN_NAME.trim();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const pool = getPool();

  try {
    if (!/^[a-z0-9_]{3,32}$/.test(username)) throw new Error("Admin username format is invalid.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Admin email is invalid.");
    if (displayName.length < 2 || displayName.length > 120) throw new Error("Admin display name is invalid.");
    if (password.length < 16 || password.length > 128) throw new Error("Bootstrap password must be 16–128 characters.");

    const [existing] = await pool.execute(
      "SELECT id, role FROM users WHERE username = ? OR email = ? LIMIT 1",
      [username, email]
    );
    if (existing.length) {
      if (existing[0].role !== "admin") throw new Error("The configured username/email already belongs to a non-admin user.");
      console.log("The configured administrator account already exists; no changes were made.");
    } else {
      await pool.execute(
        `INSERT INTO users (id, username, email, display_name, password_hash, role, email_verified_at)
         VALUES (?, ?, ?, ?, ?, 'admin', UTC_TIMESTAMP())`,
        [randomUUID(), username, email, displayName, await hashPassword(password)]
      );
      console.log("The administrator account was created. Keep its credentials in your private secret manager.");
    }
  } catch (error) {
    console.error(`Administrator bootstrap failed (${error.code || "configuration error"}): ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
