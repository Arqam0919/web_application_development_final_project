import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [rows] = await getPool().execute("SELECT content_key, content_value, updated_at FROM website_content");
    const content = Object.fromEntries(rows.map((row) => [row.content_key, row.content_value]));
    return Response.json({ content });
  } catch (error) {
    console.error(`[content/public] Database request failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "Website content is temporarily unavailable." }, { status: 503 });
  }
}
