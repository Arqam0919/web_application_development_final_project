import { requireUser } from "../../../../lib/auth.js";
import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await requireUser(request);
    const [policies] = user.role === "admin" || user.role === "staff"
      ? await getPool().execute(
          `SELECT ip.id, ip.policy_number, ip.user_id, u.display_name AS customer_name,
                  p.name AS policy_name, prop.nickname AS property_name, prop.city,
                  ip.annual_premium, ip.coverage_starts, ip.coverage_ends,
                  CASE WHEN ip.status = 'scheduled' AND ip.coverage_starts <= UTC_DATE() THEN 'active'
                       WHEN ip.status = 'active' AND ip.coverage_ends < UTC_DATE() THEN 'expired'
                       ELSE ip.status END AS status
           FROM issued_policies ip JOIN users u ON u.id = ip.user_id
           JOIN insurance_policies p ON p.id = ip.policy_id
           JOIN properties prop ON prop.id = ip.property_id
           ORDER BY ip.created_at DESC LIMIT 500`
        )
      : await getPool().execute(
          `SELECT ip.id, ip.policy_number, p.name AS policy_name,
                  prop.nickname AS property_name, ip.annual_premium,
                  ip.coverage_starts, ip.coverage_ends,
                  CASE WHEN ip.status = 'scheduled' AND ip.coverage_starts <= UTC_DATE() THEN 'active'
                       WHEN ip.status = 'active' AND ip.coverage_ends < UTC_DATE() THEN 'expired'
                       ELSE ip.status END AS status
           FROM issued_policies ip JOIN insurance_policies p ON p.id = ip.policy_id
           JOIN properties prop ON prop.id = ip.property_id
           WHERE ip.user_id = ? ORDER BY ip.created_at DESC LIMIT 100`,
          [user.id]
        );
    return Response.json({ policies });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[issued-policies/list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Policy records are temporarily unavailable." }, { status });
  }
}
