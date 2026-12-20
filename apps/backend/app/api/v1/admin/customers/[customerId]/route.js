import { isAllowedOrigin, requireRole } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const statuses = new Set(["active", "disabled"]);

export async function GET(request, { params }) {
  try {
    await requireRole(request, ["admin"]);
    const { customerId } = await params;
    const [customers] = await getPool().execute(
      `SELECT id, username, display_name, email, status, created_at
       FROM users WHERE id = ? AND role = 'customer' LIMIT 1`,
      [customerId]
    );
    if (!customers.length) return Response.json({ message: "Customer not found." }, { status: 404 });
    const [properties] = await getPool().execute(
      "SELECT id, nickname, property_type, address, city, area_sqft, created_at FROM properties WHERE user_id = ? ORDER BY created_at DESC",
      [customerId]
    );
    const [applications] = await getPool().execute(
      `SELECT a.id, a.status, a.submitted_at, p.name AS policy_name
       FROM insurance_applications a JOIN insurance_policies p ON p.id = a.policy_id
       WHERE a.user_id = ? ORDER BY a.submitted_at DESC`,
      [customerId]
    );
    const [payments] = await getPool().execute(
      `SELECT p.id, p.reference_number, p.amount, p.currency, p.status, p.provider_reference,
              p.paid_at, p.reviewed_at, p.admin_note, p.due_at,
              ip.name AS policy_name
       FROM annual_payments p JOIN insurance_policies ip ON ip.id = p.policy_id
       WHERE p.user_id = ? ORDER BY p.created_at DESC`,
      [customerId]
    );
    return Response.json({ customer: customers[0], properties, applications, payments });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/customer-detail] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Customer details are temporarily unavailable." }, { status });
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
    if (!statuses.has(status)) return Response.json({ message: "Choose an active or disabled account status." }, { status: 400 });
    const { customerId } = await params;
    const [customers] = await getPool().execute(
      "SELECT id FROM users WHERE id = ? AND role = 'customer' LIMIT 1",
      [customerId]
    );
    if (!customers.length) return Response.json({ message: "Customer not found." }, { status: 404 });
    await getPool().execute(
      "UPDATE users SET status = ? WHERE id = ? AND role = 'customer'",
      [status, customerId]
    );
    return Response.json({ customer: { id: customerId, status } });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/customer-status] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Customer status could not be updated." }, { status });
  }
}
