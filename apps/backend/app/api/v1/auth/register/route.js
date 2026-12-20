import { randomUUID } from "node:crypto";
import {
  createSession,
  hashPassword,
  isAllowedOrigin,
  sessionCookie,
  validateCredentials
} from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maximumRequestBytes = 8 * 1024;

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > maximumRequestBytes) {
    return Response.json({ message: "The request is too large." }, { status: 413 });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ message: "Submit a valid JSON request." }, { status: 400 });
  }

  const validation = validateCredentials(payload || {});
  if (validation.error) {
    return Response.json({ message: validation.error }, { status: 400 });
  }

  try {
    const user = validation.value;
    const id = randomUUID();
    const passwordHash = await hashPassword(user.password);
    await getPool().execute(
      `INSERT INTO users (id, username, email, display_name, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [id, user.username, user.email, user.displayName, passwordHash]
    );
    const token = await createSession(id);

    return Response.json(
      {
        user: { id, username: user.username, email: user.email, display_name: user.displayName, role: "customer" }
      },
      { status: 201, headers: { "Set-Cookie": sessionCookie(token) } }
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return Response.json(
        { message: "That username or email is already registered." },
        { status: 409 }
      );
    }
    console.error(`[auth/register] Account creation failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "We could not create your account. Please try again later." }, { status: 503 });
  }
}
