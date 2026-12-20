export async function sendPaymentEmail({
  toEmail, eventType, customerName, paymentReference, policyName, amount, currency,
  status, adminNote = "", policyNumber = "", coverageStarts = "", coverageEnds = ""
}) {
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;

  if (!serviceId || !templateId || !publicKey || !privateKey || !toEmail) {
    return { sent: false, message: "EmailJS notifications are not configured." };
  }

  const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      accessToken: privateKey,
      template_params: {
        to_email: toEmail,
        customer_name: customerName,
        event_type: eventType,
        payment_reference: paymentReference,
        policy_name: policyName,
        amount: String(amount),
        currency,
        status,
        admin_note: adminNote,
        policy_number: policyNumber,
        coverage_starts: coverageStarts,
        coverage_ends: coverageEnds
      }
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok) {
    throw new Error(`EmailJS returned HTTP ${response.status}.`);
  }

  return { sent: true, message: "" };
}
