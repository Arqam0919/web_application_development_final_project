import { isAllowedOrigin, requireRole } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";
import { validatePublication } from "../../../../../../lib/publications.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }

  try {
    const admin = await requireRole(request, ["admin"]);
    const { publicationId } = await params;
    const validation = validatePublication(await request.json());
    if (validation.error) return Response.json({ message: validation.error }, { status: 400 });
    const publication = validation.value;
    const [existing] = await getPool().execute(
      "SELECT content_type, published_at FROM website_publications WHERE id = ? LIMIT 1",
      [publicationId]
    );
    if (!existing.length) return Response.json({ message: "Publication not found." }, { status: 404 });
    if (existing[0].content_type !== publication.content_type) {
      return Response.json({ message: "A publication cannot be changed from a post to an event or vice versa." }, { status: 400 });
    }

    const [result] = await getPool().execute(
      `UPDATE website_publications
       SET title = ?, slug = ?, summary = ?, body = ?, image_url = ?, status = ?,
           published_at = CASE
             WHEN ? = 'published' THEN COALESCE(published_at, UTC_TIMESTAMP())
             WHEN ? = 'draft' THEN NULL
             ELSE published_at
           END,
           event_start_at = ?, event_end_at = ?, updated_by = ?
       WHERE id = ?`,
      [publication.title, publication.slug, publication.summary, publication.body,
        publication.image_url, publication.status, publication.status, publication.status,
        publication.event_start_at, publication.event_end_at, admin.id, publicationId]
    );
    if (!result.affectedRows) return Response.json({ message: "Publication was not updated." }, { status: 409 });
    return Response.json({ publication: { id: publicationId, ...publication } });
  } catch (error) {
    const status = error.code === "ER_DUP_ENTRY" ? 409 : error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/publication-update] Request failed (${error.code}).`);
    return Response.json({
      message: status === 409 ? "That URL slug is already in use." : error.message || "Publication could not be updated."
    }, { status });
  }
}
