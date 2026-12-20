import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [items] = await getPool().execute(
      `SELECT id, content_type, title, slug, summary, body, image_url,
              published_at, event_start_at, event_end_at
       FROM website_publications
       WHERE status = 'published' AND published_at <= UTC_TIMESTAMP()
       ORDER BY COALESCE(event_start_at, published_at) DESC LIMIT 100`
    );
    return Response.json({ items });
  } catch (error) {
    console.error(`[publications/public] Database request failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "Website updates are temporarily unavailable." }, { status: 503 });
  }
}
