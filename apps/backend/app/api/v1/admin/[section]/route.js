import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const sections = new Set(["customers", "policies", "applications", "claims", "payments", "reports", "content", "support", "staff", "settings"]);

export async function GET(request, { params }) {
  try {
    const admin = await requireRole(request, ["admin"]);
    const { section } = await params;
    if (!sections.has(section)) return Response.json({ message: "Page not found." }, { status: 404 });
    const pool = getPool();

    if (section === "settings") {
      return Response.json({ settings: { username: admin.username, email: admin.email, display_name: admin.display_name } });
    }
    if (section === "customers") {
      const [items] = await pool.execute(
        `SELECT u.id, u.username, u.display_name, u.email, u.status, u.created_at,
                (SELECT CONCAT(prop.nickname, ', ', prop.city) FROM properties prop
                 WHERE prop.user_id = u.id ORDER BY prop.created_at DESC LIMIT 1) AS property_info,
                (SELECT ip.name FROM issued_policies issued
                 JOIN insurance_policies ip ON ip.id = issued.policy_id
                 WHERE issued.user_id = u.id ORDER BY issued.created_at DESC LIMIT 1) AS policy_name,
                (SELECT pay.status FROM annual_payments pay
                 WHERE pay.user_id = u.id ORDER BY pay.created_at DESC LIMIT 1) AS payment_status,
                (SELECT pay.amount FROM annual_payments pay
                 WHERE pay.user_id = u.id ORDER BY pay.created_at DESC LIMIT 1) AS payment_amount
         FROM users u
         WHERE u.role = 'customer'
         ORDER BY u.created_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "policies") {
      const [items] = await pool.execute(
        `SELECT id, name, slug, description, annual_premium, coverage_details, status, created_at, updated_at
         FROM insurance_policies ORDER BY updated_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "applications") {
      const [items] = await pool.execute(
        `SELECT a.id, u.display_name AS applicant_name, u.email, p.name AS policy_name,
                prop.city, a.status, a.submitted_at,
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
         ORDER BY a.submitted_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "claims") {
      const [items] = await pool.execute(
        `SELECT c.id, c.reference_number, u.display_name AS customer_name, u.email,
                p.nickname AS property_name, p.city, c.incident_type, c.incident_date,
                c.estimated_loss, c.status, c.submitted_at, c.updated_at
         FROM claims c JOIN users u ON u.id = c.user_id
         JOIN properties p ON p.id = c.property_id
         ORDER BY c.submitted_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "payments") {
      const [items] = await pool.execute(
        `SELECT pay.id, pay.reference_number, pay.application_id,
                u.display_name AS customer_name, u.email,
                p.name AS policy_name, issued.policy_number, pay.amount, pay.currency,
                pay.status, pay.provider_reference, pay.paid_at, pay.reviewed_at,
                pay.admin_note, pay.due_at, pay.created_at,
                (SELECT COUNT(*) FROM payment_documents document
                 WHERE document.payment_id = pay.id) AS evidence_count
         FROM annual_payments pay JOIN users u ON u.id = pay.user_id
         JOIN insurance_policies p ON p.id = pay.policy_id
         LEFT JOIN issued_policies issued ON issued.id = pay.issued_policy_id
         ORDER BY pay.created_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "support") {
      const [items] = await pool.execute(
        `SELECT i.id, i.name, i.email, i.topic, i.message, i.created_at,
                COALESCE(w.status, 'open') AS status, assigned.display_name AS assigned_name,
                (SELECT COUNT(*) FROM inquiry_replies r WHERE r.inquiry_id = i.id) AS reply_count
         FROM contact_inquiries i
         LEFT JOIN inquiry_workflows w ON w.inquiry_id = i.id
         LEFT JOIN users assigned ON assigned.id = w.assigned_to
         ORDER BY i.created_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "staff") {
      const [items] = await pool.execute(
        `SELECT id, username, display_name, email, role, status, created_at, updated_at
         FROM users WHERE role IN ('admin', 'staff') ORDER BY created_at DESC LIMIT 500`
      );
      return Response.json({ items });
    }
    if (section === "content") {
      const [items] = await pool.execute(
        `SELECT content_key, content_value, updated_at FROM website_content ORDER BY content_key`
      );
      return Response.json({ items });
    }
    if (section === "reports") {
      const [[customers]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'customer' AND status = 'active'"
      );
      const [[policies]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM issued_policies WHERE status = 'active'"
      );
      const [[applications]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM insurance_applications WHERE status = 'pending'"
      );
      const [[claims]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM claims WHERE status IN ('submitted', 'under_review', 'needs_information')"
      );
      const [[approvedApplications]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM insurance_applications WHERE status = 'approved'"
      );
      const [[rejectedApplications]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM insurance_applications WHERE status = 'rejected'"
      );
      const [[revenue]] = await pool.execute(
        "SELECT COALESCE(SUM(amount), 0) AS total FROM annual_payments WHERE status = 'paid'"
      );
      const [monthlyRevenue] = await pool.execute(
        `SELECT DATE_FORMAT(MIN(created_at), '%b') AS month,
                COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS amount
         FROM annual_payments
         WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL 6 MONTH)
         GROUP BY YEAR(created_at), MONTH(created_at)
         ORDER BY YEAR(created_at), MONTH(created_at)`
      );
      const [claimStatuses] = await pool.execute(
        "SELECT status, COUNT(*) AS count FROM claims GROUP BY status"
      );
      const [recentActivity] = await pool.execute(
        `SELECT * FROM (
           SELECT 'Application' AS activity_type, CONCAT(u.display_name, ' · ', p.name) AS summary,
                  a.id AS reference, a.submitted_at AS occurred_at
           FROM insurance_applications a JOIN users u ON u.id = a.user_id
           JOIN insurance_policies p ON p.id = a.policy_id
           UNION ALL
           SELECT 'Claim', CONCAT(u.display_name, ' · ', c.incident_type),
                  c.reference_number, c.submitted_at
           FROM claims c JOIN users u ON u.id = c.user_id
           UNION ALL
           SELECT 'Payment', CONCAT(u.display_name, ' · ', pay.currency, ' ', pay.amount),
                  pay.reference_number, pay.created_at
           FROM annual_payments pay JOIN users u ON u.id = pay.user_id
           UNION ALL
           SELECT 'Inquiry', CONCAT(i.name, ' · ', i.topic), i.id, i.created_at
           FROM contact_inquiries i
         ) activity ORDER BY occurred_at DESC LIMIT 8`
      );
      return Response.json({
        metrics: {
          customers: Number(customers.total),
          active_policies: Number(policies.total),
          pending_applications: Number(applications.total),
          approved_applications: Number(approvedApplications.total),
          rejected_applications: Number(rejectedApplications.total),
          pending_claims: Number(claims.total),
          paid_revenue: Number(revenue.total)
        },
        monthly_revenue: monthlyRevenue.map((row) => ({ month: row.month, amount: Number(row.amount) })),
        claim_statuses: Object.fromEntries(claimStatuses.map((row) => [row.status, Number(row.count)])),
        recent_activity: recentActivity
      });
    }
    return Response.json({ message: "Page not found." }, { status: 404 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Admin data is temporarily unavailable." }, { status });
  }
}

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const admin = await requireRole(request, ["admin"]);
    const { section } = await params;
    if (section !== "policies") return Response.json({ message: "This record type cannot be created here." }, { status: 405 });
    const body = await request.json();
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const annualPremium = Number(body.annual_premium);
    const coverage = body.coverage_details;
    if (name.length < 3 || name.length > 120 || description.length < 40 || description.length > 5000 ||
        !Number.isFinite(annualPremium) || annualPremium < 1 || annualPremium > 1000000000 ||
        !coverage || typeof coverage !== "object" || Array.isArray(coverage)) {
      return Response.json({ message: "Provide a name, description, premium, and structured coverage details." }, { status: 400 });
    }

    const id = randomUUID();
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100)}-${id.slice(0, 8)}`;
    await getPool().execute(
      `INSERT INTO insurance_policies
       (id, name, slug, description, annual_premium, coverage_details, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`,
      [id, name, slug, description, annualPremium, JSON.stringify(coverage), admin.id]
    );
    return Response.json({ policy: { id, name, slug, description, annual_premium: annualPremium, coverage_details: coverage, status: "draft" } }, { status: 201 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/create-policy] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Policy draft could not be saved." }, { status });
  }
}
