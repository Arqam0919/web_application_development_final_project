import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";
import { validatePublication } from "../../../../../lib/publications.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    await requireRole(request, ["admin"]);
    const type = new URL(request.url).searchParams.get("type");
    if (type && !["post", "event"].includes(type)) {
      return Response.json({ message: "Choose a valid publication type." }, { status: 400 });
    }
    const [items] = await getPool().execute(
      `SELECT id, content_type, title, slug, summary, body, image_url, status,
              published_at, event_start_at, event_end_at, created_at, updated_at
       FROM website_publications
       ${type ? "WHERE content_type = ?" : ""}
       ORDER BY updated_at DESC LIMIT 500`,
      type ? [type] : []
    );
    return Response.json({ items });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/publications-list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Website publications are temporarily unavailable." }, { status });
  }
}

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const admin = await requireRole(request, ["admin"]);
    const validation = validatePublication(await request.json(), { allowStatus: false });
    if (validation.error) return Response.json({ message: validation.error }, { status: 400 });

    const publication = validation.value;
    const id = randomUUID();
    await getPool().execute(
      `INSERT INTO website_publications
       (id, content_type, title, slug, summary, body, image_url, status,
        event_start_at, event_end_at, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)`,
      [id, publication.content_type, publication.title, publication.slug,
        publication.summary, publication.body, publication.image_url,
        publication.event_start_at, publication.event_end_at, admin.id, admin.id]
    );
    return Response.json({ publication: { id, ...publication, status: "draft" } }, { status: 201 });
  } catch (error) {
    const status = error.code === "ER_DUP_ENTRY" ? 409 : error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/publication-create] Request failed (${error.code}).`);
    return Response.json({
      message: status === 409 ? "That URL slug is already in use." : error.message || "Publication could not be saved."
    }, { status });
  }
}
