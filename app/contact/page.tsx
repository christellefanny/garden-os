import Link from "next/link";
import ContactForm from "./ContactForm";
import { CONTACT_EMAIL } from "./contact-fields";
import styles from "./contact.module.css";

export const metadata = {
  title: "Contact Us · Garden Atelier",
  description: "Send Garden Atelier a question, suggestion, or note.",
};
export const dynamic = "force-dynamic";

export default function ContactPage() {
  const enabled = process.env.GARDEN_CONTACT_ENABLED === "true" &&
    Boolean(process.env.RESEND_API_KEY && process.env.GARDEN_EMAIL_FROM);
  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <Link className={styles.home} href="/">← Garden Atelier</Link>
        <p className={styles.kicker}>CONTACT US</p>
        <h1>We’d love to hear from you</h1>
        <p>Have a question, an idea, or something that isn’t working? Send a note to the Garden Atelier team.</p>
        {enabled ? <ContactForm /> : <p className={styles.note}>The contact form isn’t available right now. You can email us directly below.</p>}
        <p className={styles.direct}>Email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      </div>
    </main>
  );
}
