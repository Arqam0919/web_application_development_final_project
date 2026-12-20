import { randomUUID } from "node:crypto";
import { getPool } from "../../../../lib/db.js";
import { validateContactInquiry } from "../../../../lib/contact.js";

export const runtime = "nodejs";

const maximumRequestBytes = 16 * 1024;

export async function POST(request) {
  const contentLength = Number(request.headers.get("content-length") || "0");

  if (contentLength > maximumRequestBytes) {
    return Response.json({ message: "The request is too large." }, { status: 413 });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ message: "Submit a valid JSON request." }, { status: 400 });
  }

  const validation = validateContactInquiry(payload);
  if (validation.error) {
    return Response.json({ message: validation.error }, { status: 400 });
  }

  try {
    const { name, email, topic, message } = validation.value;
    await getPool().execute(
      `INSERT INTO contact_inquiries (id, name, email, topic, message)
       VALUES (?, ?, ?, ?, ?)`,
      [randomUUID(), name, email, topic, message]
    );

    return Response.json(
      { message: "Your message has been received. Our team will be in touch." },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      `[contact] Inquiry could not be saved (${error.code || "unknown error"}).`
    );

    return Response.json(
      {
        message:
          error.code === "ER_NO_SUCH_TABLE"
            ? "The database schema is not set up yet. Run npm run db:setup."
            : "We could not save your message. Please try again later."
      },
      { status: 503 }
    );
  }
}
