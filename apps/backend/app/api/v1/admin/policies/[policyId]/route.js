import { isAllowedOrigin, requireRole } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  try {
    await requireRole(request, ["admin"]);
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

    const { policyId } = await params;
    const [policies] = await getPool().execute(
      "SELECT status FROM insurance_policies WHERE id = ? LIMIT 1",
      [policyId]
    );
    if (!policies.length) return Response.json({ message: "Policy not found." }, { status: 404 });
    if (policies[0].status !== "draft") {
      return Response.json({ message: "Only draft policies can be edited. Create a new draft to change a published product." }, { status: 409 });
    }
    await getPool().execute(
      `UPDATE insurance_policies
       SET name = ?, description = ?, annual_premium = ?, coverage_details = ?
       WHERE id = ? AND status = 'draft'`,
      [name, description, annualPremium, JSON.stringify(coverage), policyId]
    );
    return Response.json({ policy: { id: policyId, status: "draft" } });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/policy-edit] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Policy draft could not be updated." }, { status });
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
    if (!["draft", "published", "inactive"].includes(status)) {
      return Response.json({ message: "Choose a valid policy status." }, { status: 400 });
    }
    if (status === "published" && body.terms_approved !== true) {
      return Response.json(
        { message: "Confirm that approved policy wording, premiums, eligibility, and exclusions have been reviewed before publishing." },
        { status: 400 }
      );
    }
    const { policyId } = await params;
    const [result] = await getPool().execute(
      "UPDATE insurance_policies SET status = ? WHERE id = ?",
      [status, policyId]
    );
    if (!result.affectedRows) return Response.json({ message: "Policy not found." }, { status: 404 });
    return Response.json({ policy: { id: policyId, status } });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[admin/policy-update] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Policy status could not be updated." }, { status });
  }
}
