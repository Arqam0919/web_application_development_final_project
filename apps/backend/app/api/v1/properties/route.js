import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireUser } from "../../../../lib/auth.js";
import { getPool } from "../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const propertyTypes = new Set(["house", "apartment", "other"]);

export async function GET(request) {
  try {
    const user = await requireUser(request);
    const [rows] = user.role === "admin"
      ? await getPool().execute(
          `SELECT p.id, p.user_id, u.display_name AS owner_name, p.nickname, p.property_type,
                  p.address, p.city, p.area_sqft, p.notes, p.created_at
           FROM properties p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 200`
        )
      : await getPool().execute(
          `SELECT id, user_id, nickname, property_type, address, city, area_sqft, notes, created_at
           FROM properties WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
          [user.id]
        );
    return Response.json({ properties: rows });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[properties/list] Database request failed (${error.code}).`);
    return Response.json({ message: error.message || "Properties are temporarily unavailable." }, { status });
  }
}

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > 12 * 1024) {
    return Response.json({ message: "The request is too large." }, { status: 413 });
  }

  try {
    const user = await requireUser(request);
    const body = await request.json();
    const nickname = String(body.nickname || "").trim();
    const type = String(body.property_type || "");
    const address = String(body.address || "").trim();
    const city = String(body.city || "").trim();
    const notes = String(body.notes || "").trim();
    const area = body.area_sqft === "" || body.area_sqft == null ? null : Number(body.area_sqft);

    if (nickname.length < 2 || nickname.length > 80 || !propertyTypes.has(type) ||
        address.length < 5 || address.length > 255 || city.length < 2 || city.length > 80 ||
        notes.length > 1000 || (area !== null && (!Number.isInteger(area) || area < 1 || area > 100000))) {
      return Response.json({ message: "Review the property details and try again." }, { status: 400 });
    }

    const id = randomUUID();
    await getPool().execute(
      `INSERT INTO properties
       (id, user_id, nickname, property_type, address, city, area_sqft, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, user.id, nickname, type, address, city, area, notes || null]
    );
    return Response.json({ property: { id, user_id: user.id, nickname, property_type: type, address, city, area_sqft: area, notes } }, { status: 201 });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[properties/create] Database request failed (${error.code}).`);
    return Response.json({ message: error.message || "Property details could not be saved." }, { status });
  }
}
