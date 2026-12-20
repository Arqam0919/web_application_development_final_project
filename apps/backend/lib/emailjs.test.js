import test from "node:test";
import assert from "node:assert/strict";
import { sendPaymentEmail } from "./emailjs.js";

const configurationKeys = [
  "EMAILJS_SERVICE_ID",
  "EMAILJS_TEMPLATE_ID",
  "EMAILJS_PUBLIC_KEY",
  "EMAILJS_PRIVATE_KEY"
];

function saveConfiguration() {
  return Object.fromEntries(configurationKeys.map((key) => [key, process.env[key]]));
}

function restoreConfiguration(previous) {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

test("does not claim email was sent when EmailJS is not configured", async () => {
  const previous = saveConfiguration();
  for (const key of configurationKeys) delete process.env[key];
  try {
    const result = await sendPaymentEmail({ toEmail: "customer@example.com" });
    assert.deepEqual(result, { sent: false, message: "EmailJS notifications are not configured." });
  } finally {
    restoreConfiguration(previous);
  }
});

test("sends a payment event with the configured server-side EmailJS credentials", async () => {
  const previous = saveConfiguration();
  const previousFetch = globalThis.fetch;
  Object.assign(process.env, {
    EMAILJS_SERVICE_ID: "service_test",
    EMAILJS_TEMPLATE_ID: "template_test",
    EMAILJS_PUBLIC_KEY: "public_test",
    EMAILJS_PRIVATE_KEY: "private_test"
  });
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, body: JSON.parse(options.body) };
    return new Response("OK", { status: 200 });
  };
  try {
    const result = await sendPaymentEmail({
      toEmail: "customer@example.com",
      eventType: "payment_approved",
      customerName: "Test Customer",
      paymentReference: "GS-PAY-123",
      policyName: "Home",
      amount: "12000.00",
      currency: "PKR",
      status: "paid",
      adminNote: ""
    });

    assert.equal(result.sent, true);
    assert.equal(request.url, "https://api.emailjs.com/api/v1.0/email/send");
    assert.equal(request.body.accessToken, "private_test");
    assert.equal(request.body.template_params.payment_reference, "GS-PAY-123");
    assert.equal(request.body.template_params.status, "paid");
  } finally {
    globalThis.fetch = previousFetch;
    restoreConfiguration(previous);
  }
});

test("reports EmailJS delivery errors to the caller", async () => {
  const previous = saveConfiguration();
  const previousFetch = globalThis.fetch;
  Object.assign(process.env, {
    EMAILJS_SERVICE_ID: "service_test",
    EMAILJS_TEMPLATE_ID: "template_test",
    EMAILJS_PUBLIC_KEY: "public_test",
    EMAILJS_PRIVATE_KEY: "private_test"
  });
  globalThis.fetch = async () => new Response("Rejected", { status: 400 });
  try {
    await assert.rejects(
      sendPaymentEmail({ toEmail: "customer@example.com" }),
      /EmailJS returned HTTP 400/
    );
  } finally {
    globalThis.fetch = previousFetch;
    restoreConfiguration(previous);
  }
});
