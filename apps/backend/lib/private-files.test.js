import test from "node:test";
import assert from "node:assert/strict";
import { decryptStoredFile, encryptUploadedFile } from "./private-files.js";

function pdfFile(contents = "%PDF-1.7\nTest document") {
  const file = new Blob([contents], { type: "application/pdf" });
  Object.defineProperty(file, "name", { value: "home-policy.pdf" });
  return file;
}

test("encrypts uploaded files and decrypts the stored bytes", async () => {
  const previous = process.env.APP_DATA_KEY;
  process.env.APP_DATA_KEY = "ab".repeat(32);
  try {
    const encrypted = await encryptUploadedFile(pdfFile());
    const decrypted = decryptStoredFile({
      encrypted_content: encrypted.encrypted,
      nonce: encrypted.nonce,
      auth_tag: encrypted.authTag
    });

    assert.equal(decrypted.toString(), "%PDF-1.7\nTest document");
    assert.equal(encrypted.name, "home-policy.pdf");
    assert.equal(encrypted.mimeType, "application/pdf");
  } finally {
    if (previous === undefined) delete process.env.APP_DATA_KEY;
    else process.env.APP_DATA_KEY = previous;
  }
});

test("rejects files with a mismatched signature", async () => {
  const previous = process.env.APP_DATA_KEY;
  process.env.APP_DATA_KEY = "ab".repeat(32);
  try {
    await assert.rejects(encryptUploadedFile(pdfFile("not a PDF")), /does not match its file type/i);
  } finally {
    if (previous === undefined) delete process.env.APP_DATA_KEY;
    else process.env.APP_DATA_KEY = previous;
  }
});

test("requires a configured encryption key", async () => {
  const previous = process.env.APP_DATA_KEY;
  delete process.env.APP_DATA_KEY;
  try {
    await assert.rejects(
      encryptUploadedFile(pdfFile()),
      (error) => error.status === 503 && /storage is not configured/i.test(error.message)
    );
  } finally {
    if (previous !== undefined) process.env.APP_DATA_KEY = previous;
  }
});
