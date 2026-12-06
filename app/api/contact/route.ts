import { betaJson, readBetaJson, reserveBetaQuota, sameOrigin } from "@/lib/beta-guards";
import { checkContact, CONTACT_EMAIL } from "../../contact/contact-fields";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return betaJson({ error: "Open Contact Us on Garden Atelier and try again." }, 403);
  const token = process.env.RESEND_API_KEY;
  const from = process.env.GARDEN_EMAIL_FROM;
  if (process.env.GARDEN_CONTACT_ENABLED !== "true" || !token || !from) {
    return betaJson({ error: "The contact form is temporarily unavailable. You can use the email link instead." }, 503);
  }
  let body: unknown;
  try {
    body = await readBetaJson(request, 12_288);
  } catch (err) {
    return err instanceof RangeError
      ? betaJson({ error: "That message is too long. Please shorten it and try again." }, 413)
      : betaJson({ error: "We couldn’t read the form. Please check it and try again." }, 400);
  }
  const contact = checkContact(body);
  if (contact.kind === "spam") return betaJson({ sent: true });
  if (contact.kind !== "valid") return betaJson({ error: "Check your name, email, topic, message, and confirmation checkbox." }, 400);

  const quota = await reserveBetaQuota(request, { feature: "contact", limit: 3, globalLimit: 40 }).catch(() => "unavailable");
  if (quota === "limited") {
    return betaJson({ error: "The contact form has reached its send limit. Try again tomorrow or use the email link." }, 429);
  }
  if (quota !== "ok") return betaJson({ error: "We can’t send messages right now. Please use the email link or try later." }, 503);

  const { name, email, topic, message } = contact.value;
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [process.env.GARDEN_CONTACT_TO?.trim() || CONTACT_EMAIL],
        reply_to: email,
        subject: `Garden Atelier contact: ${topic}`,
        text: `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
    });
    if (!result.ok) return betaJson({ error: "We couldn’t send your message. Your text is still here. Try again or use the email link." }, 502);
    return betaJson({ sent: true });
  } catch {
    return betaJson({ error: "We couldn’t confirm that your message was sent. Your text is still here." }, 502);
  }
}
