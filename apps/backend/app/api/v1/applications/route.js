import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole, requireUser } from "../../../../lib/auth.js";
import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await requireUser(request);
    const [applications] = user.role === "admin" || user.role === "staff"
      ? await getPool().execute(
          `SELECT a.id, a.user_id, u.display_name AS applicant_name,
                  p.name AS policy_name, prop.city, a.status, a.submitted_at
           FROM insurance_applications a JOIN users u ON u.id = a.user_id
           JOIN insurance_policies p ON p.id = a.policy_id
           JOIN properties prop ON prop.id = a.property_id
           ORDER BY a.submitted_at DESC LIMIT 300`
        )
      : await getPool().execute(
          `SELECT a.id, p.name AS policy_name, p.annual_premium, a.status, a.submitted_at,
                  (SELECT pay.id FROM annual_payments pay
                   WHERE pay.application_id = a.id ORDER BY pay.created_at DESC LIMIT 1) AS payment_id,
                  (SELECT pay.status FROM annual_payments pay
                   WHERE pay.application_id = a.id ORDER BY pay.created_at DESC LIMIT 1) AS payment_status,
                  (SELECT issued.id FROM issued_policies issued
                   WHERE issued.application_id = a.id LIMIT 1) AS issued_policy_id
           FROM insurance_applications a JOIN insurance_policies p ON p.id = a.policy_id
           WHERE a.user_id = ? ORDER BY a.submitted_at DESC LIMIT 100`,
          [user.id]
        );
    return Response.json({ applications });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[applications/list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Applications are temporarily unavailable." }, { status });
  }
}

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    const user = await requireRole(request, ["customer"]);
    const body = await request.json();
    const policyId = String(body.policy_id || "");
    const propertyId = String(body.property_id || "");
    const householdType = String(body.household_type || "");
    if (!/^[0-9a-f-]{36}$/i.test(policyId) || !/^[0-9a-f-]{36}$/i.test(propertyId) ||
        !["single", "family", "parents"].includes(householdType)) {
      return Response.json({ message: "Select a published policy, your property, and household type." }, { status: 400 });
    }
    const [policies] = await getPool().execute(
      "SELECT id FROM insurance_policies WHERE id = ? AND status = 'published' LIMIT 1",
      [policyId]
    );
    const [properties] = await getPool().execute(
      "SELECT id FROM properties WHERE id = ? AND user_id = ? LIMIT 1",
      [propertyId, user.id]
    );
    if (!policies.length || !properties.length) {
      return Response.json({ message: "Select an available published policy and your own property." }, { status: 400 });
    }
    const id = randomUUID();
    await getPool().execute(
      `INSERT INTO insurance_applications (id, user_id, property_id, policy_id, household_type)
       VALUES (?, ?, ?, ?, ?)`,
      [id, user.id, propertyId, policyId, householdType]
    );
    return Response.json({ application: { id, status: "pending" } }, { status: 201 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[applications/create] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Application could not be submitted." }, { status });
  }
}
