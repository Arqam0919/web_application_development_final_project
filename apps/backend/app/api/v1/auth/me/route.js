import { getSessionUser } from "../../../../../lib/auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return Response.json({ message: "Sign in to continue." }, { status: 401 });
    return Response.json({ user });
  } catch (error) {
    console.error(`[auth/me] Session lookup failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "Your session could not be checked." }, { status: 503 });
  }
}
