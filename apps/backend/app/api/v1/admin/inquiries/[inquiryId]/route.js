import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const statuses = new Set(["open", "in_progress", "resolved"]);

export async function GET(request, { params }) {
  try {
    await requireRole(request, ["admin"]);
    const { inquiryId } = await params;
    const [inquiries] = await getPool().execute(
      `SELECT i.id, i.name, i.email, i.topic, i.message, i.created_at,
              COALESCE(w.status, 'open') AS status
       FROM contact_inquiries i
       LEFT JOIN inquiry_workflows w ON w.inquiry_id = i.id
       WHERE i.id = ? LIMIT 1`,
      [inquiryId]
    );
    if (!inquiries.length) return Response.json({ message: "Inquiry not found." }, { status: 404 });
    const [replies] = await getPool().execute(
      `SELECT r.id, r.body, r.created_at, u.display_name AS author_name
       FROM inquiry_replies r JOIN users u ON u.id = r.author_id
       WHERE r.inquiry_id = ? ORDER BY r.created_at`,
      [inquiryId]
    );
    return Response.json({ inquiry: inquiries[0], replies });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/inquiry-detail] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Inquiry details are temporarily unavailable." }, { status });
  }
}

export async function PATCH(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    await requireRole(request, ["admin"]);
    const body = await request.json();
    const status = String(body.status || "");
    if (!statuses.has(status)) return Response.json({ message: "Choose a valid inquiry status." }, { status: 400 });
    const { inquiryId } = await params;
    const [existing] = await getPool().execute("SELECT id FROM contact_inquiries WHERE id = ? LIMIT 1", [inquiryId]);
    if (!existing.length) return Response.json({ message: "Inquiry not found." }, { status: 404 });
    await getPool().execute(
      `INSERT INTO inquiry_workflows (inquiry_id, status)
       VALUES (?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status)`,
      [inquiryId, status]
    );
    return Response.json({ inquiry: { id: inquiryId, status } });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/inquiry-status] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Inquiry status could not be updated." }, { status });
  }
}

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const reply = String(body.reply || "").trim();
    if (reply.length < 1 || reply.length > 5000) {
      return Response.json({ message: "A reply is required and must be 5,000 characters or fewer." }, { status: 400 });
    }
    const { inquiryId } = await params;
    const [existing] = await getPool().execute("SELECT id FROM contact_inquiries WHERE id = ? LIMIT 1", [inquiryId]);
    if (!existing.length) return Response.json({ message: "Inquiry not found." }, { status: 404 });
    const id = randomUUID();
    await getPool().execute(
      "INSERT INTO inquiry_replies (id, inquiry_id, author_id, body) VALUES (?, ?, ?, ?)",
      [id, inquiryId, admin.id, reply]
    );
    await getPool().execute(
      `INSERT INTO inquiry_workflows (inquiry_id, status)
       VALUES (?, 'in_progress') ON DUPLICATE KEY UPDATE status = 'in_progress'`
      , [inquiryId]
    );
    return Response.json({ reply: { id, body: reply }, message: "Reply saved to the inquiry. Email delivery is not configured." }, { status: 201 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/inquiry-reply] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Reply could not be saved." }, { status });
  }
}
