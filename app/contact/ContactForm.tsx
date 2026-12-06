"use client";

import { useRef, useState, type FormEvent } from "react";
import { CONTACT_LIMITS, CONTACT_TOPICS } from "./contact-fields";
import styles from "./contact.module.css";

export default function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<{kind: "error" | "sent"; detail: string}>();
  const pending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = new FormData(event.currentTarget);
    pending.current = true;
    setBusy(true);
    setState(undefined);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"), email: form.get("email"), topic: form.get("topic"),
          message: form.get("message"), website: form.get("website"),
          consent: form.get("consent") === "on",
        }),
      });
      const result = await response.json();
      if (response.ok && result.sent === true) {
        setState({ kind: "sent", detail: "Your message was sent to the Garden Atelier team. Thanks for getting in touch." });
      } else {
        setState({ kind: "error", detail: typeof result.error === "string" ? result.error : "We couldn’t send your message. Please try again." });
      }
    } catch {
      setState({ kind: "error", detail: "We couldn’t confirm delivery. Your message is still here." });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (state?.kind === "sent") return (
    <div className={styles.note}>
      <p role="status">{state.detail}</p>
      <button type="button" className={styles.secondary} onClick={() => setState(undefined)}>Write another message</button>
    </div>
  );

  return (
    <form className={styles.form} onSubmit={submit} aria-label="Contact Garden Atelier">
      <label>Name <input required name="name" autoComplete="name" maxLength={CONTACT_LIMITS.name} /></label>
      <label>Email address <input required type="email" name="email" autoComplete="email" maxLength={CONTACT_LIMITS.email} /></label>
      <label>How can we help?
        <select required name="topic" defaultValue={CONTACT_TOPICS[0]}>{CONTACT_TOPICS.map(topic => <option key={topic}>{topic}</option>)}</select>
      </label>
      <label>Message
        <textarea required name="message" rows={5} maxLength={CONTACT_LIMITS.message} aria-describedby="contact-message-hint" />
      </label>
      <p id="contact-message-hint" className={styles.hint}>Up to 2,000 characters. Please don’t include passwords or other sensitive information.</p>
      <div hidden aria-hidden="true"><label>Leave this blank<input name="website" autoComplete="off" tabIndex={-1} /></label></div>
      <label className={styles.consent}><input required type="checkbox" name="consent" /> Garden Atelier may use my email address to reply to this message. This does not subscribe me to weekly emails.</label>
      {state?.kind === "error" && <p role="alert" className={styles.error}>{state.detail}</p>}
      <button disabled={busy} type="submit">{busy ? "Sending…" : "Send message"}</button>
    </form>
  );
}
