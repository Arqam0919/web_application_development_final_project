import { randomBytes, randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole } from "../../../../../../../lib/auth.js";
import { getPool } from "../../../../../../../lib/db.js";
import { sendPaymentEmail } from "../../../../../../../lib/emailjs.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function sendNotice(details) {
  try {
    return await sendPaymentEmail(details);
  } catch {
    console.error("[admin/policy-issue/email] EmailJS delivery failed.");
    return { sent: false, message: "The policy was issued, but the customer email could not be sent." };
  }
}

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }

  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const coverageStarts = String(body.coverage_starts || "");
    if (!isValidDate(coverageStarts) || coverageStarts < new Date().toISOString().slice(0, 10)) {
      return Response.json(
        { message: "Choose a valid policy start date that is today or later." },
        { status: 400 }
      );
    }

    const { applicationId } = await params;
    const connection = await getPool().getConnection();
    let issuedPolicy;
    try {
      await connection.beginTransaction();
      const [applications] = await connection.execute(
        `SELECT a.id, a.user_id, a.property_id, a.policy_id, a.status,
                customer.display_name AS customer_name, customer.email,
                policy.name AS policy_name, policy.status AS policy_status
         FROM insurance_applications a
         JOIN users customer ON customer.id = a.user_id
         JOIN insurance_policies policy ON policy.id = a.policy_id
         WHERE a.id = ? FOR UPDATE`,
        [applicationId]
      );
      if (!applications.length) {
        const error = new Error("Application not found.");
        error.status = 404;
        throw error;
      }

      const application = applications[0];
      if (application.status !== "approved" || application.policy_status !== "published") {
        const error = new Error("Only approved applications for a currently published policy can be issued.");
        error.status = 409;
        throw error;
      }

      const [existingPolicies] = await connection.execute(
        "SELECT id FROM issued_policies WHERE application_id = ? LIMIT 1 FOR UPDATE",
        [applicationId]
      );
      if (existingPolicies.length) {
        const error = new Error("This application already has an issued policy.");
        error.status = 409;
        throw error;
      }

      const [payments] = await connection.execute(
        `SELECT id, reference_number, amount, currency, status
         FROM annual_payments WHERE application_id = ? LIMIT 1 FOR UPDATE`,
        [applicationId]
      );
      if (!payments.length || payments[0].status !== "paid") {
        const error = new Error("A verified, successful annual payment is required before policy issuance.");
        error.status = 409;
        throw error;
      }

      const id = randomUUID();
      const year = coverageStarts.slice(0, 4);
      const policyNumber = `GH-${year}-${randomBytes(6).toString("hex").toUpperCase()}`;
      const startStatus = coverageStarts === new Date().toISOString().slice(0, 10) ? "active" : "scheduled";
      await connection.execute(
        `INSERT INTO issued_policies
         (id, policy_number, application_id, user_id, property_id, policy_id,
          annual_premium, coverage_starts, coverage_ends, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(DATE_ADD(?, INTERVAL 1 YEAR), INTERVAL 1 DAY), ?)`,
        [id, policyNumber, applicationId, application.user_id, application.property_id,
          application.policy_id, payments[0].amount, coverageStarts, coverageStarts, startStatus]
      );
      await connection.execute(
        `UPDATE annual_payments SET issued_policy_id = ?
         WHERE id = ? AND application_id = ? AND status = 'paid' AND issued_policy_id IS NULL`,
        [id, payments[0].id, applicationId]
      );
      await connection.execute(
        `INSERT INTO policy_issuance_audit_events (id, issued_policy_id, actor_id, note)
         VALUES (?, ?, ?, ?)`,
        [randomUUID(), id, admin.id, "Issued after application approval and verified annual payment."]
      );
      const [issued] = await connection.execute(
        `SELECT id, policy_number, annual_premium, status,
                DATE_FORMAT(coverage_starts, '%Y-%m-%d') AS coverage_starts,
                DATE_FORMAT(coverage_ends, '%Y-%m-%d') AS coverage_ends
         FROM issued_policies WHERE id = ?`,
        [id]
      );
      issuedPolicy = {
        ...issued[0],
        customer_name: application.customer_name,
        email: application.email,
        policy_name: application.policy_name,
        payment_reference: payments[0].reference_number,
        currency: payments[0].currency
      };
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const notification = await sendNotice({
      toEmail: issuedPolicy.email,
      eventType: "policy_issued",
      customerName: issuedPolicy.customer_name,
      paymentReference: issuedPolicy.payment_reference,
      policyName: issuedPolicy.policy_name,
      amount: issuedPolicy.annual_premium,
      currency: issuedPolicy.currency,
      status: issuedPolicy.status,
      policyNumber: issuedPolicy.policy_number,
      coverageStarts: issuedPolicy.coverage_starts,
      coverageEnds: issuedPolicy.coverage_ends
    });
    return Response.json({
      issued_policy: {
        id: issuedPolicy.id,
        policy_number: issuedPolicy.policy_number,
        annual_premium: issuedPolicy.annual_premium,
        status: issuedPolicy.status,
        coverage_starts: issuedPolicy.coverage_starts,
        coverage_ends: issuedPolicy.coverage_ends
      },
      notification_sent: notification.sent,
      message: notification.sent
        ? "Policy issued successfully."
        : notification.message
    }, { status: 201 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/policy-issue] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Policy could not be issued." }, { status });
  }
}
