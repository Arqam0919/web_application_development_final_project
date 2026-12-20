import { decryptStoredFile } from "../../../../../lib/private-files.js";
import { requireUser } from "../../../../../lib/auth.js";
import { getPool } from "../../../../../lib/db.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function attachmentName(name) {
  return String(name).replace(/[\r\n"\\]/g, "_").slice(0, 180);
}

export async function GET(request, { params }) {
  try {
    const user = await requireUser(request);
    const { documentId } = await params;
    const isAdmin = user.role === "admin" || user.role === "staff";
    const [propertyFiles] = await getPool().execute(
      `SELECT d.original_name, d.mime_type, d.byte_size,
              d.encrypted_content, d.nonce, d.auth_tag
       FROM property_documents d JOIN properties p ON p.id = d.property_id
       WHERE d.id = ? ${isAdmin ? "" : "AND p.user_id = ?"} LIMIT 1`,
      isAdmin ? [documentId] : [documentId, user.id]
    );
    const [claimFiles] = propertyFiles.length ? [[]] : await getPool().execute(
      `SELECT d.original_name, d.mime_type, d.byte_size,
              d.encrypted_content, d.nonce, d.auth_tag
       FROM claim_documents d JOIN claims c ON c.id = d.claim_id
       WHERE d.id = ? ${isAdmin ? "" : "AND c.user_id = ?"} LIMIT 1`,
      isAdmin ? [documentId] : [documentId, user.id]
    );
    const [paymentFiles] = propertyFiles.length || claimFiles.length ? [[]] : await getPool().execute(
      `SELECT d.original_name, d.mime_type, d.byte_size,
              d.encrypted_content, d.nonce, d.auth_tag
       FROM payment_documents d JOIN annual_payments p ON p.id = d.payment_id
       WHERE d.id = ? ${isAdmin ? "" : "AND p.user_id = ?"} LIMIT 1`,
      isAdmin ? [documentId] : [documentId, user.id]
    );
    const file = propertyFiles[0] || claimFiles[0] || paymentFiles[0];
    if (!file) return Response.json({ message: "Document not found." }, { status: 404 });

    const content = decryptStoredFile(file);
    return new Response(content, {
      headers: {
        "Content-Type": file.mime_type,
        "Content-Length": String(file.byte_size),
        "Content-Disposition": `attachment; filename="${attachmentName(file.original_name)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    const status = error.status || 503;
    if (status === 503 && error.code) console.error(`[documents/download] Document request failed (${error.code}).`);
    return Response.json({ message: error.message || "Document is temporarily unavailable." }, { status });
  }
}
