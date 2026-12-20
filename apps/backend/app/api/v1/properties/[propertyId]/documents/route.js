import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireUser } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";
import { encryptUploadedFile } from "../../../../../../lib/private-files.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maximumRequestBytes = 5 * 1024 * 1024 + 16 * 1024;

export async function GET(request, { params }) {
  try {
    const user = await requireUser(request);
    const { propertyId } = await params;
    const [properties] = user.role === "admin" || user.role === "staff"
      ? await getPool().execute("SELECT id FROM properties WHERE id = ? LIMIT 1", [propertyId])
      : await getPool().execute("SELECT id FROM properties WHERE id = ? AND user_id = ? LIMIT 1", [propertyId, user.id]);
    if (!properties.length) return Response.json({ message: "Property not found." }, { status: 404 });
    const [documents] = await getPool().execute(
      `SELECT id, original_name, mime_type, byte_size, created_at
       FROM property_documents WHERE property_id = ? ORDER BY created_at`,
      [propertyId]
    );
    return Response.json({ documents });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[property-documents/list] Request failed (${error.code}).`);
    return Response.json({ message: error.message || "Property documents are temporarily unavailable." }, { status });
  }
}

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > maximumRequestBytes) {
    return Response.json({ message: "Each document must be smaller than 5 MB." }, { status: 413 });
  }

  try {
    const user = await requireUser(request);
    const { propertyId } = await params;
    const [properties] = await getPool().execute(
      "SELECT id FROM properties WHERE id = ? AND user_id = ? LIMIT 1",
      [propertyId, user.id]
    );
    if (!properties.length) return Response.json({ message: "Property not found." }, { status: 404 });

    const form = await request.formData();
    const file = form.get("file");
    const document = await encryptUploadedFile(file);
    const id = randomUUID();
    await getPool().execute(
      `INSERT INTO property_documents
       (id, property_id, uploaded_by, original_name, mime_type, byte_size,
        encrypted_content, nonce, auth_tag)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, propertyId, user.id, document.name, document.mimeType, document.size,
        document.encrypted, document.nonce, document.authTag]
    );

    return Response.json(
      { document: { id, property_id: propertyId, original_name: document.name, mime_type: document.mimeType, byte_size: document.size } },
      { status: 201 }
    );
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[property-documents/upload] Storage request failed (${error.code}).`);
    return Response.json({ message: error.message || "Document could not be stored." }, { status });
  }
}
