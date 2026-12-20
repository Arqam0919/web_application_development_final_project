import { randomBytes, randomUUID } from "node:crypto";
import { isAllowedOrigin, requireUser } from "../../../../lib/auth.js";
import { getPool } from "../../../../lib/db.js";
import { sendPaymentEmail } from "../../../../lib/emailjs.js";
import { encryptUploadedFile } from "../../../../lib/private-files.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maximumRequestBytes = 5 * 1024 * 1024 + 16 * 1024;

async function sendNotice(details) {
  try {
    return await sendPaymentEmail(details);
  } catch {
    console.error("[payments/email] EmailJS delivery failed.");
    return { sent: false, message: "The payment was saved, but its email notification could not be sent." };
  }
}

export async function GET(request) {
  try {
    const user = await requireUser(request);
    const [payments] = user.role === "admin" || user.role === "staff"
      ? await getPool().execute(
          `SELECT p.id, p.reference_number, p.user_id, u.display_name AS customer_name,
                  ip.name AS policy_name, issued.policy_number, p.application_id, p.issued_policy_id,
                  p.amount, p.currency, p.status, p.provider_reference, p.paid_at,
                  p.reviewed_at, p.admin_note, p.due_at, p.created_at
           FROM annual_payments p JOIN users u ON u.id = p.user_id
           JOIN insurance_policies ip ON ip.id = p.policy_id
           LEFT JOIN issued_policies issued ON issued.id = p.issued_policy_id
           ORDER BY p.created_at DESC LIMIT 500`
        )
      : await getPool().execute(
          `SELECT p.id, p.reference_number, p.application_id, p.issued_policy_id,
                  ip.name AS policy_name, issued.policy_number, issued.annual_premium,
                  p.amount, p.currency, p.status, p.provider_reference, p.paid_at,
                  p.reviewed_at, p.admin_note, p.due_at, p.created_at
           FROM annual_payments p JOIN insurance_policies ip ON ip.id = p.policy_id
           LEFT JOIN issued_policies issued ON issued.id = p.issued_policy_id
           WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT 100`,
          [user.id]
        );
    return Response.json({ payments });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[payments/list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Payment records are temporarily unavailable." }, { status });
  }
}

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > maximumRequestBytes) {
    return Response.json({ message: "Payment evidence must be smaller than 5 MB." }, { status: 413 });
  }

  try {
    const user = await requireUser(request);
    if (user.role !== "customer") {
      return Response.json({ message: "A customer account is required to submit payment evidence." }, { status: 403 });
    }

    const form = await request.formData();
    const applicationId = String(form.get("application_id") || "").trim();
    const issuedPolicyId = String(form.get("issued_policy_id") || "").trim();
    const providerReference = String(form.get("provider_reference") || "").trim();
    const hasApplicationId = /^[\da-f-]{36}$/i.test(applicationId);
    const hasIssuedPolicyId = /^[\da-f-]{36}$/i.test(issuedPolicyId);
    if (hasApplicationId === hasIssuedPolicyId) {
      return Response.json({ message: "Choose one approved application or active policy." }, { status: 400 });
    }
    if (providerReference.length < 3 || providerReference.length > 120 || /[\u0000-\u001f]/.test(providerReference)) {
      return Response.json({ message: "Enter a transaction reference between 3 and 120 characters." }, { status: 400 });
    }

    const document = await encryptUploadedFile(form.get("file"));
    const connection = await getPool().getConnection();
    let payment;
    let customer;
    try {
      await connection.beginTransaction();
      const sourceResult = hasApplicationId
        ? await connection.execute(
            `SELECT a.id AS application_id, a.policy_id, a.user_id,
                    a.status AS application_status, p.status AS policy_status,
                    p.annual_premium, p.name AS policy_name,
                    DATE_FORMAT(UTC_DATE(), '%Y-%m-%d') AS due_at
             FROM insurance_applications a
             JOIN insurance_policies p ON p.id = a.policy_id
             WHERE a.id = ? AND a.user_id = ?
             FOR UPDATE`,
            [applicationId, user.id]
          )
        : await connection.execute(
            `SELECT issued.id AS issued_policy_id, issued.policy_id, issued.user_id,
                    issued.annual_premium, policy.name AS policy_name,
                    DATE_FORMAT(issued.coverage_ends, '%Y-%m-%d') AS due_at
             FROM issued_policies issued
             JOIN insurance_policies policy ON policy.id = issued.policy_id
             WHERE issued.id = ? AND issued.user_id = ? AND issued.status = 'active'
             FOR UPDATE`,
            [issuedPolicyId, user.id]
          );
      const [sources] = sourceResult;
      if (!sources.length) {
        const error = new Error(hasApplicationId
          ? "An application was not found for this account."
          : "An active issued policy was not found for this account.");
        error.status = 404;
        throw error;
      }

      const source = sources[0];
      if (hasApplicationId && (source.application_status !== "approved" || source.policy_status !== "published")) {
        const error = new Error("Payment requires an approved application and a currently published policy.");
        error.status = 409;
        throw error;
      }
      if (hasApplicationId) {
        const [issuedPolicies] = await connection.execute(
          "SELECT id FROM issued_policies WHERE application_id = ? LIMIT 1 FOR UPDATE",
          [applicationId]
        );
        if (issuedPolicies.length) {
          const error = new Error("This application already has an issued policy.");
          error.status = 409;
          throw error;
        }
      }

      const [existingPayments] = hasApplicationId
        ? await connection.execute(
            `SELECT id, reference_number, status, due_at FROM annual_payments
             WHERE application_id = ? FOR UPDATE`,
            [applicationId]
          )
        : await connection.execute(
            `SELECT id, reference_number, status, due_at FROM annual_payments
             WHERE issued_policy_id = ? AND due_at = ? FOR UPDATE`,
            [source.issued_policy_id, source.due_at]
          );
      const existing = existingPayments[0];
      if (existing?.status === "paid" || existing?.status === "cancelled") {
        const error = new Error("This policy period already has a final payment record.");
        error.status = 409;
        throw error;
      }
      if (existing?.status === "pending") {
        const [documents] = await connection.execute(
          "SELECT id FROM payment_documents WHERE payment_id = ? LIMIT 1",
          [existing.id]
        );
        if (documents.length) {
          const error = new Error("Payment evidence is already under review for this policy period.");
          error.status = 409;
          throw error;
        }
      }

      const paymentId = existing?.id || randomUUID();
      const paymentReference = existing?.reference_number || `GS-PAY-${randomBytes(6).toString("hex").toUpperCase()}`;
      const dueAt = existing?.due_at || source.due_at;
      if (existing) {
        await connection.execute(
          `UPDATE annual_payments SET status = 'pending', provider_reference = ?,
           paid_at = NULL, reviewed_by = NULL, reviewed_at = NULL, admin_note = NULL
           WHERE id = ?`,
          [providerReference, paymentId]
        );
      } else {
        await connection.execute(
          `INSERT INTO annual_payments
           (id, reference_number, user_id, policy_id, application_id, issued_policy_id, amount, status,
            provider_reference, due_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
          [paymentId, paymentReference, user.id, source.policy_id,
            source.application_id || null, source.issued_policy_id || null,
            source.annual_premium, providerReference, dueAt]
        );
      }
      await connection.execute(
        `INSERT INTO payment_documents
         (id, payment_id, uploaded_by, original_name, mime_type, byte_size,
          encrypted_content, nonce, auth_tag)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [randomUUID(), paymentId, user.id, document.name, document.mimeType,
          document.size, document.encrypted, document.nonce, document.authTag]
      );
      await connection.execute(
        `INSERT INTO payment_audit_events
         (id, payment_id, actor_id, previous_status, next_status, note)
         VALUES (?, ?, ?, ?, 'pending', ?)`,
        [randomUUID(), paymentId, user.id, existing?.status || "not_submitted", "Payment evidence submitted."]
      );
      const [customers] = await connection.execute(
        "SELECT display_name, email FROM users WHERE id = ? LIMIT 1",
        [user.id]
      );
      customer = customers[0];
      payment = {
        id: paymentId,
        reference_number: paymentReference,
        application_id: source.application_id || null,
        issued_policy_id: source.issued_policy_id || null,
        status: "pending",
        amount: source.annual_premium,
        currency: "PKR",
        due_at: dueAt,
        policy_name: source.policy_name,
        provider_reference: providerReference
      };
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const notification = await sendNotice({
      toEmail: process.env.PAYMENT_REVIEW_EMAIL,
      eventType: "payment_submitted",
      customerName: customer.display_name,
      paymentReference: payment.reference_number,
      policyName: payment.policy_name,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status
    });
    return Response.json(
      {
        payment,
        notification_sent: notification.sent,
        message: notification.sent
          ? "Payment evidence submitted. It will show as successful after admin approval."
          : `Payment evidence submitted. ${notification.message} Check your account for status updates.`
      },
      { status: 201 }
    );
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[payments/submit] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Payment evidence could not be submitted." }, { status });
  }
}
