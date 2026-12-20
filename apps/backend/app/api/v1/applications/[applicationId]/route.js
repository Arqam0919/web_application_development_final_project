import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const statuses = new Set(["pending", "under_review", "approved", "rejected"]);

export async function GET(request, { params }) {
  try {
    await requireRole(request, ["admin"]);
    const { applicationId } = await params;
    const [applications] = await getPool().execute(
      `SELECT a.id, a.user_id, a.property_id, a.policy_id, a.household_type, a.status,
              a.admin_notes, a.submitted_at, a.updated_at, u.display_name AS applicant_name,
              u.email, p.name AS policy_name, p.annual_premium, p.status AS policy_status,
              prop.nickname AS property_name, prop.address, prop.city, prop.property_type,
              (SELECT pay.id FROM annual_payments pay
               WHERE pay.application_id = a.id ORDER BY pay.created_at DESC LIMIT 1) AS payment_id,
              (SELECT pay.status FROM annual_payments pay
               WHERE pay.application_id = a.id ORDER BY pay.created_at DESC LIMIT 1) AS payment_status,
              (SELECT issued.id FROM issued_policies issued
               WHERE issued.application_id = a.id LIMIT 1) AS issued_policy_id,
              (SELECT issued.policy_number FROM issued_policies issued
               WHERE issued.application_id = a.id LIMIT 1) AS policy_number
       FROM insurance_applications a
       JOIN users u ON u.id = a.user_id
       JOIN insurance_policies p ON p.id = a.policy_id
       JOIN properties prop ON prop.id = a.property_id
       WHERE a.id = ? LIMIT 1`,
      [applicationId]
    );
    if (!applications.length) return Response.json({ message: "Application not found." }, { status: 404 });
    const [history] = await getPool().execute(
      `SELECT e.previous_status, e.next_status, e.note, e.created_at, u.display_name AS actor_name
       FROM application_audit_events e JOIN users u ON u.id = e.actor_id
       WHERE e.application_id = ? ORDER BY e.created_at DESC`,
      [applicationId]
    );
    return Response.json({ application: applications[0], history });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[applications/detail] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Application details are temporarily unavailable." }, { status });
  }
}

export async function PATCH(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const status = String(body.status || "");
    const note = String(body.note || "").trim();
    if (!statuses.has(status) || note.length > 1000 ||
        (["approved", "rejected"].includes(status) && note.length < 10)) {
      return Response.json(
        { message: "Choose an application status and provide a review note for approval or rejection." },
        { status: 400 }
      );
    }

    const { applicationId } = await params;
    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [applications] = await connection.execute(
        `SELECT a.status,
                (SELECT payment.status FROM annual_payments payment
                 WHERE payment.application_id = a.id LIMIT 1) AS payment_status,
                (SELECT issued.id FROM issued_policies issued
                 WHERE issued.application_id = a.id LIMIT 1) AS issued_policy_id
         FROM insurance_applications a WHERE a.id = ? FOR UPDATE`,
        [applicationId]
      );
      if (!applications.length) {
        await connection.rollback();
        return Response.json({ message: "Application not found." }, { status: 404 });
      }

      const current = applications[0];
      if (current.issued_policy_id) {
        const error = new Error("An issued policy cannot have its application decision changed.");
        error.status = 409;
        throw error;
      }
      if (["pending", "paid"].includes(current.payment_status) && status !== "approved") {
        const error = new Error("An application with a payment under review or paid must remain approved; cancellation needs a separate workflow.");
        error.status = 409;
        throw error;
      }

      const previousStatus = current.status;
      await connection.execute(
        "UPDATE insurance_applications SET status = ?, admin_notes = ? WHERE id = ?",
        [status, note || null, applicationId]
      );
      await connection.execute(
        `INSERT INTO application_audit_events
         (id, application_id, actor_id, previous_status, next_status, note)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), applicationId, admin.id, previousStatus, status, note || null]
      );
      await connection.commit();
      return Response.json({ application: { id: applicationId, status } });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[applications/review] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Application could not be updated." }, { status });
  }
}
