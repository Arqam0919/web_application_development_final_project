const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedTopics = new Set([
  "Understanding my coverage",
  "Help with a claim",
  "Protecting my property",
  "Something else"
]);

export function validateContactInquiry(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Please submit a valid contact request." };
  }

  const name = typeof value.name === "string" ? value.name.trim() : "";
  const email = typeof value.email === "string" ? value.email.trim() : "";
  const topic = typeof value.topic === "string" ? value.topic : "";
  const message = typeof value.message === "string" ? value.message.trim() : "";

  if (name.length < 2 || name.length > 120) {
    return { error: "Enter a name between 2 and 120 characters." };
  }

  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: "Enter a valid email address." };
  }

  if (!allowedTopics.has(topic)) {
    return { error: "Choose one of the listed support topics." };
  }

  if (message.length < 10 || message.length > 2000) {
    return { error: "Write a message between 10 and 2,000 characters." };
  }

  return { value: { name, email, topic, message } };
}
