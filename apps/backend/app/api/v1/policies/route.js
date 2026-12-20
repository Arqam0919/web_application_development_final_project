import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [policies] = await getPool().execute(
      `SELECT id, name, slug, description, annual_premium, coverage_details
       FROM insurance_policies WHERE status = 'published'
       ORDER BY annual_premium ASC LIMIT 100`
    );
    return Response.json({ policies });
  } catch (error) {
    console.error(`[policies/public] Database request failed (${error.code || "unknown error"}).`);
    return Response.json({ message: "Policy information is temporarily unavailable." }, { status: 503 });
  }
}
