export const CONTACT_EMAIL = "mygardenatelier@gmail.com";
export const CONTACT_LIMITS = { name: 80, email: 254, message: 2000 } as const;
export const CONTACT_TOPICS = [
  "General question",
  "Feature suggestion",
  "Report a problem",
  "Feedback",
  "Account assistance",
  "Partnership inquiry",
] as const;

type ContactTopic = typeof CONTACT_TOPICS[number];
type ContactFields = { name: string; email: string; topic: ContactTopic; message: string };
type ContactValidation = { kind: "valid"; value: ContactFields } | { kind: "invalid" | "spam" };
const EMAIL_FORMAT = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\.]+(?:\.[^\s@<>(),;:"\\.]+)+$/;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

export function checkContact(value: unknown): ContactValidation {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { kind: "invalid" };
  const { name, email, topic, message, consent, website } = value as Record<string, unknown>;
  if (typeof website === "string" && website.trim()) return { kind: "spam" };
  if (typeof name !== "string" || typeof email !== "string" || typeof message !== "string" ||
      typeof topic !== "string" || consent !== true ||
      name.length > CONTACT_LIMITS.name || email.length > CONTACT_LIMITS.email ||
      message.length > CONTACT_LIMITS.message ||
      !name.trim() || !message.trim() || CONTROL.test(name) || CONTROL.test(email) ||
      /[\u0000\u007f]/.test(message) || !EMAIL_FORMAT.test(email.trim()) ||
      !CONTACT_TOPICS.includes(topic as ContactTopic)) return { kind: "invalid" };
  return { kind: "valid", value: { name: name.trim(), email: email.trim(), topic: topic as ContactTopic, message: message.trim() } };
}
