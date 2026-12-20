import { randomUUID } from "node:crypto";
import { isAllowedOrigin, requireUser } from "../../../../../../lib/auth.js";
import { getPool } from "../../../../../../lib/db.js";
import { encryptUploadedFile } from "../../../../../../lib/private-files.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maximumRequestBytes = 5 * 1024 * 1024 + 16 * 1024;

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) {
    return Response.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || "0") > maximumRequestBytes) {
    return Response.json({ message: "Each document must be smaller than 5 MB." }, { status: 413 });
  }

  try {
    const user = await requireUser(request);
    const { claimId } = await params;
    const [claims] = await getPool().execute(
      `SELECT id FROM claims WHERE id = ?
       ${user.role === "admin" || user.role === "staff" ? "" : "AND user_id = ?"} LIMIT 1`,
      user.role === "admin" || user.role === "staff" ? [claimId] : [claimId, user.id]
    );
    if (!claims.length) return Response.json({ message: "Claim not found." }, { status: 404 });

    const form = await request.formData();
    const document = await encryptUploadedFile(form.get("file"));
    const id = randomUUID();
    await getPool().execute(
      `INSERT INTO claim_documents
       (id, claim_id, uploaded_by, original_name, mime_type, byte_size,
        encrypted_content, nonce, auth_tag)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, claimId, user.id, document.name, document.mimeType, document.size,
        document.encrypted, document.nonce, document.authTag]
    );
    return Response.json(
      { document: { id, claim_id: claimId, original_name: document.name, mime_type: document.mimeType, byte_size: document.size } },
      { status: 201 }
    );
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[claim-documents/upload] Storage request failed (${error.code}).`);
    return Response.json({ message: error.message || "Document could not be stored." }, { status });
  }
}
