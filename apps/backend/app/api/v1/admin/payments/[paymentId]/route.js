import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";
import { sendPaymentEmail } from "../../../../../../lib/emailjs.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function sendNotice(details) {
  try {
    return await sendPaymentEmail(details);
  } catch {
    console.error("[admin/payments/email] EmailJS delivery failed.");
    return { sent: false, message: "The payment status was saved, but its email notification could not be sent." };
  }
}

export async function GET(request, { params }) {
  try {
    await requireRole(request, ["admin"]);
    const { paymentId } = await params;
    const [payments] = await getPool().execute(
      `SELECT pay.id, pay.reference_number, pay.user_id, pay.application_id,
              customer.display_name AS customer_name,
              customer.email, pay.issued_policy_id, issued.policy_number, policy.name AS policy_name,
              pay.amount, pay.currency, pay.status, pay.provider_reference, pay.paid_at,
              pay.reviewed_at, pay.admin_note, pay.due_at, pay.created_at
       FROM annual_payments pay
       JOIN users customer ON customer.id = pay.user_id
       JOIN insurance_policies policy ON policy.id = pay.policy_id
       LEFT JOIN issued_policies issued ON issued.id = pay.issued_policy_id
       WHERE pay.id = ? LIMIT 1`,
      [paymentId]
    );
    if (!payments.length) return Response.json({ message: "Payment record not found." }, { status: 404 });

    const [documents] = await getPool().execute(
      `SELECT id, original_name, mime_type, byte_size, created_at
       FROM payment_documents WHERE payment_id = ? ORDER BY created_at`,
      [paymentId]
    );
    const [history] = await getPool().execute(
      `SELECT audit.previous_status, audit.next_status, audit.note, audit.created_at,
              actor.display_name AS actor_name
       FROM payment_audit_events audit
       JOIN users actor ON actor.id = audit.actor_id
       WHERE audit.payment_id = ? ORDER BY audit.created_at DESC`,
      [paymentId]
    );
    return Response.json({ payment: payments[0], documents, history });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/payment-detail] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Payment details are temporarily unavailable." }, { status });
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
    if (!["paid", "rejected"].includes(status) || note.length > 1000 ||
        (status === "rejected" && note.length < 10)) {
      return Response.json(
        { message: "Choose approve or reject. A rejection requires a review note of at least 10 characters." },
        { status: 400 }
      );
    }

    const { paymentId } = await params;
    const connection = await getPool().getConnection();
    let payment;
    try {
      await connection.beginTransaction();
      const [payments] = await connection.execute(
        `SELECT id, reference_number, user_id, policy_id, application_id, amount, currency,
                status, provider_reference
         FROM annual_payments WHERE id = ? FOR UPDATE`,
        [paymentId]
      );
      if (!payments.length) {
        const error = new Error("Payment record not found.");
        error.status = 404;
        throw error;
      }

      const previousStatus = payments[0].status;
      if (previousStatus !== "pending") {
        const error = new Error("Only pending payment submissions can be reviewed.");
        error.status = 409;
        throw error;
      }
      const [documents] = await connection.execute(
        "SELECT id FROM payment_documents WHERE payment_id = ? LIMIT 1",
        [paymentId]
      );
      if (!payments[0].provider_reference || !documents.length) {
        const error = new Error("Payment reference and uploaded evidence are required before review.");
        error.status = 409;
        throw error;
      }
      if (payments[0].application_id) {
        const [applications] = await connection.execute(
          "SELECT status FROM insurance_applications WHERE id = ? FOR UPDATE",
          [payments[0].application_id]
        );
        if (!applications.length || applications[0].status !== "approved") {
          const error = new Error("The associated application must remain approved before this payment can be verified.");
          error.status = 409;
          throw error;
        }
      }

      await connection.execute(
        `UPDATE annual_payments
         SET status = ?, paid_at = CASE WHEN ? = 'paid' THEN UTC_TIMESTAMP() ELSE NULL END,
             reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(), admin_note = ?
         WHERE id = ?`,
        [status, status, admin.id, note || null, paymentId]
      );
      await connection.execute(
        `INSERT INTO payment_audit_events
         (id, payment_id, actor_id, previous_status, next_status, note)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), paymentId, admin.id, previousStatus, status, note || null]
      );
      const [details] = await connection.execute(
        `SELECT customer.display_name AS customer_name, customer.email, policy.name AS policy_name
         FROM annual_payments pay
         JOIN users customer ON customer.id = pay.user_id
         JOIN insurance_policies policy ON policy.id = pay.policy_id
         WHERE pay.id = ? LIMIT 1`,
        [paymentId]
      );
      payment = { ...payments[0], ...details[0], status, admin_note: note || null };
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const notification = await sendNotice({
      toEmail: payment.email,
      eventType: status === "paid" ? "payment_approved" : "payment_rejected",
      customerName: payment.customer_name,
      paymentReference: payment.reference_number,
      policyName: payment.policy_name,
      amount: payment.amount,
      currency: payment.currency,
      status,
      adminNote: payment.admin_note || ""
    });
    return Response.json({
      payment: { id: paymentId, status },
      notification_sent: notification.sent,
      message: notification.sent
        ? status === "paid" ? "Payment approved and marked successful." : "Payment rejected; the customer has been notified."
        : notification.message
    });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/payment-review] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Payment status could not be updated." }, { status });
  }
}
