import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireUser } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowedStatuses = new Set(["submitted", "under_review", "needs_information", "approved", "rejected", "paid"]);

export async function GET(request, { params }) {
  try {
    const user = await requireUser(request);
    const { claimId } = await params;
    const [claims] = await getPool().execute(
      `SELECT c.id, c.reference_number, c.user_id, u.display_name AS customer_name,
              p.nickname AS property_name, c.incident_type, c.incident_date,
              c.description, c.estimated_loss, c.status, c.admin_notes,
              c.submitted_at, c.updated_at
       FROM claims c JOIN users u ON u.id = c.user_id
       JOIN properties p ON p.id = c.property_id
       WHERE c.id = ? ${user.role === "admin" || user.role === "staff" ? "" : "AND c.user_id = ?"} LIMIT 1`,
      user.role === "admin" || user.role === "staff" ? [claimId] : [claimId, user.id]
    );
    if (!claims.length) return Response.json({ message: "Claim not found." }, { status: 404 });

    const [documents] = await getPool().execute(
      `SELECT id, original_name, mime_type, byte_size, created_at
       FROM claim_documents WHERE claim_id = ? ORDER BY created_at`,
      [claimId]
    );
    const [events] = user.role === "admin" || user.role === "staff"
      ? await getPool().execute(
          `SELECT a.previous_status, a.next_status, a.note, a.created_at, u.display_name AS actor_name
           FROM claim_audit_events a JOIN users u ON u.id = a.actor_id
           WHERE a.claim_id = ? ORDER BY a.created_at DESC`,
          [claimId]
        )
      : [ [] ];
    return Response.json({ claim: claims[0], documents, history: events });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[claims/detail] Database request failed (${error.code}).`);
    return Response.json({ message: error.message || "Claim details are temporarily unavailable." }, { status });
  }
}

export async function PATCH(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const actor = await requireUser(request);
    if (actor.role !== "admin") {
      return Response.json({ message: "Administrator access is required." }, { status: 403 });
    }

    const body = await request.json();
    const status = String(body.status || "");
    const note = String(body.note || "").trim();
    if (!allowedStatuses.has(status) || note.length > 1000 ||
        (["approved", "rejected"].includes(status) && note.length < 10)) {
      return Response.json(
        { message: "Choose a valid claim status and provide a decision note for approval or rejection." },
        { status: 400 }
      );
    }

    const { claimId } = await params;
    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [claims] = await connection.execute(
        "SELECT status FROM claims WHERE id = ? FOR UPDATE",
        [claimId]
      );
      if (!claims.length) {
        await connection.rollback();
        return Response.json({ message: "Claim not found." }, { status: 404 });
      }

      const previousStatus = claims[0].status;
      await connection.execute(
        "UPDATE claims SET status = ?, admin_notes = ? WHERE id = ?",
        [status, note || null, claimId]
      );
      await connection.execute(
        `INSERT INTO claim_audit_events
         (id, claim_id, actor_id, previous_status, next_status, note)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), claimId, actor.id, previousStatus, status, note || null]
      );
      await connection.commit();
      return Response.json({ claim: { id: claimId, previous_status: previousStatus, status } });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[claims/update] Database request failed (${error.code}).`);
    return Response.json({ message: error.message || "Claim status could not be updated." }, { status });
  }
}
