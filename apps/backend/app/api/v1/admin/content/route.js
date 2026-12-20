import { isAllowedOrigin, requireRole } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowedKeys = new Set(["home", "about", "services", "faqs", "testimonials", "contact"]);

export async function GET(request) {
  try {
    await requireRole(request, ["admin"]);
    const [items] = await getPool().execute(
      "SELECT content_key, content_value, updated_at FROM website_content ORDER BY content_key"
    );
    return Response.json({ items });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/content-list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Website content is temporarily unavailable." }, { status });
  }
}

export async function PUT(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 20) {
      return Response.json({ message: "Provide a valid content object." }, { status: 400 });
    }

    const entries = Object.entries(body);
    for (const [key, value] of entries) {
      if (!allowedKeys.has(key) || !value || typeof value !== "object" || Array.isArray(value) ||
          JSON.stringify(value).length > 20000) {
        return Response.json({ message: `Content section "${key}" is invalid or too large.` }, { status: 400 });
      }
    }

    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();
      for (const [key, value] of entries) {
        await connection.execute(
          `INSERT INTO website_content (content_key, content_value, updated_by)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE content_value = VALUES(content_value),
                                   updated_by = VALUES(updated_by)`,
          [key, JSON.stringify(value), admin.id]
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    return Response.json({ saved: entries.map(([key]) => key) });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/content-update] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Content could not be saved." }, { status });
  }
}
