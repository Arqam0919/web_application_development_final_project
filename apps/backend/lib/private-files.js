import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const maximumDocumentBytes = 5 * 1024 * 1024;
const allowedTypes = new Map([
  ["application/pdf", { extension: "pdf", signature: (data) => data.subarray(0, 5).toString() === "%PDF-" }],
  ["image/jpeg", { extension: "jpg", signature: (data) => data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff }],
  ["image/png", { extension: "png", signature: (data) => data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }]
]);

export class PrivateFileError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "PrivateFileError";
    this.status = status;
  }
}

function getEncryptionKey() {
  const key = process.env.APP_DATA_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(key)) {
    throw new PrivateFileError("Secure file storage is not configured.", 503);
  }
  return Buffer.from(key, "hex");
}

export async function encryptUploadedFile(file) {
  if (!file || file.size < 1 || file.size > maximumDocumentBytes) {
    throw new PrivateFileError("Each document must be smaller than 5 MB.");
  }

  const type = allowedTypes.get(file.type);
  if (!type) throw new PrivateFileError("Only PDF, JPEG, and PNG documents are accepted.");
  const content = Buffer.from(await file.arrayBuffer());
  if (!type.signature(content)) throw new PrivateFileError("The uploaded file content does not match its file type.");

  const safeName = file.name.replace(/[^\w.-]+/g, "_").slice(0, 180) || `document.${type.extension}`;
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(content), cipher.final()]);

  return {
    name: safeName,
    mimeType: file.type,
    size: content.length,
    encrypted,
    nonce,
    authTag: cipher.getAuthTag()
  };
}

export function decryptStoredFile(file) {
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), file.nonce);
  decipher.setAuthTag(file.auth_tag);
  return Buffer.concat([decipher.update(file.encrypted_content), decipher.final()]);
}
