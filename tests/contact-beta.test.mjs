import test from "node:test";
import assert from "node:assert/strict";
import { checkContact, CONTACT_LIMITS, CONTACT_TOPICS } from "../app/contact/contact-fields.ts";

const example = {
  name: "  Garden visitor  ",
  email: "gardener+notes@example.com",
  topic: "Feature suggestion",
  message: "Could you add a bed template?\nThanks!",
  consent: true,
  website: "",
};

test("Contact form accepts and normalizes valid responses without discarding newlines", () => {
  const result = checkContact(example);
  assert.deepEqual(result, {
    kind: "valid",
    value: {
      name: "Garden visitor",
      email: example.email,
      topic: example.topic,
      message: example.message,
    },
  });
  assert.equal(CONTACT_TOPICS.length, 6);
});

test("Contact form detects a filled bot trap without accepting the contact", () => {
  assert.deepEqual(checkContact({ ...example, website: "https://example.com" }), { kind: "spam" });
});

test("Contact form rejects malformed data, missing consent, oversized fields and email header characters", () => {
  const reject = [
    null, [], { ...example, consent: false }, { ...example, consent: "true" },
    { ...example, email: "gardener@example.com\r\nBcc: bad@example.com" },
    { ...example, email: "a@b" }, { ...example, topic: "Subject replacement" },
    { ...example, message: " " }, { ...example, name: " " },
    { ...example, message: "A".repeat(CONTACT_LIMITS.message + 1) },
    { ...example, name: "A".repeat(CONTACT_LIMITS.name + 1) },
  ];
  for (const value of reject) assert.equal(checkContact(value).kind, "invalid");
});
