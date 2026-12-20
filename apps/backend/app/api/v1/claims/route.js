import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireRole, requireUser } from "../../../../lib/auth.js";
import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await requireUser(request);
    const [rows] = user.role === "admin" || user.role === "staff"
      ? await getPool().execute(
          `SELECT c.id, c.reference_number, c.user_id, u.display_name AS customer_name,
                  p.nickname AS property_name, ip.policy_number, c.incident_type, c.incident_date,
                  c.description, c.estimated_loss, c.status, c.submitted_at, c.updated_at
           FROM claims c JOIN users u ON u.id = c.user_id
           JOIN properties p ON p.id = c.property_id
           JOIN issued_policies ip ON ip.id = c.issued_policy_id
           ORDER BY c.submitted_at DESC LIMIT 200`
        )
      : await getPool().execute(
          `SELECT c.id, c.reference_number, c.property_id, p.nickname AS property_name,
                  ip.policy_number,
                  c.incident_type, c.incident_date, c.description, c.estimated_loss,
                  c.status, c.submitted_at, c.updated_at
           FROM claims c JOIN properties p ON p.id = c.property_id
           JOIN issued_policies ip ON ip.id = c.issued_policy_id
           WHERE c.user_id = ? ORDER BY c.submitted_at DESC LIMIT 100`,
          [user.id]
        );
    return Response.json({ claims: rows });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[claims/list] Database request failed (${error.code}).`);
    return Response.json({ message: error.message || "Claims are temporarily unavailable." }, { status });
  }
}

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > 16 * 1024) {
    return Response.json({ message: "The request is too large." }, { status: 413 });
  }

  try {
    const user = await requireRole(request, ["customer"]);
    const body = await request.json();
    const issuedPolicyId = String(body.issued_policy_id || "");
    const incidentType = String(body.incident_type || "").trim();
    const incidentDate = String(body.incident_date || "");
    const description = String(body.description || "").trim();
    const estimatedLoss = body.estimated_loss === "" || body.estimated_loss == null ? null : Number(body.estimated_loss);
    const date = new Date(`${incidentDate}T00:00:00Z`);

    if (!/^[0-9a-f-]{36}$/i.test(issuedPolicyId) ||
        incidentType.length < 3 || incidentType.length > 80 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(incidentDate) || Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== incidentDate ||
        date.getTime() > Date.now() || description.length < 20 || description.length > 5000 ||
        (estimatedLoss !== null && (!Number.isFinite(estimatedLoss) || estimatedLoss < 0 || estimatedLoss > 1000000000))) {
      return Response.json({ message: "Review the incident details and try again." }, { status: 400 });
    }

    const [policies] = await getPool().execute(
      `SELECT ip.id, ip.property_id FROM issued_policies ip
       WHERE ip.id = ? AND ip.user_id = ? AND ip.status IN ('active', 'scheduled')
         AND ? BETWEEN ip.coverage_starts AND ip.coverage_ends LIMIT 1`,
      [issuedPolicyId, user.id, incidentDate]
    );
    if (!policies.length) {
      return Response.json({ message: "Select an active policy covering this property and incident date." }, { status: 400 });
    }
    const propertyId = policies[0].property_id;

    const id = randomUUID();
    const reference = `GS-${new Date().getUTCFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    await getPool().execute(
      `INSERT INTO claims
       (id, reference_number, user_id, property_id, issued_policy_id, incident_type, incident_date, description, estimated_loss)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
       [id, reference, user.id, propertyId, issuedPolicyId, incidentType, incidentDate, description, estimatedLoss]
    );
    return Response.json({ claim: { id, reference_number: reference, status: "submitted" } }, { status: 201 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[claims/create] Database request failed (${error.code}).`);
    return Response.json({ message: error.message || "Claim details could not be submitted." }, { status });
  }
}
