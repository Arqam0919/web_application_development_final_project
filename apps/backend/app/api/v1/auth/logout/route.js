import { clearedSessionCookie, isAllowedOrigin, revokeSession } from "../../../../../lib/auth.js";

export const runtime = "nodejs";

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    await revokeSession(request);
    return Response.json({ ok: true }, { headers: { "Set-Cookie": clearedSessionCookie() } });
  } catch (error) {
    console.error(`[auth/logout] Session revocation failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "Sign-out could not be completed." }, { status: 503 });
  }
}
