import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = process.env.GARDEN_URL || "http://127.0.0.1:3118";
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, args: ["--no-sandbox"] });
try {
  for (const width of [360, 1024]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    let attempts = 0;
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/contact") {
        assert.equal(request.method(), "POST");
        assert.equal(request.postDataJSON().email, "visitor@example.com");
        assert.equal(request.postDataJSON().consent, true);
        attempts++;
        return attempts === 1
          ? route.fulfill({ status: 502, json: { error: "Simulated delivery failure." } })
          : route.fulfill({ json: { sent: true } });
      }
      return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    });
    // Browser requests below are intercepted. These server checks are not;
    // all three must short-circuit before quota lookup or provider delivery.
    if (width === 360) {
      const api = origin + "/api/contact";
      const foreign = await page.request.post(api, { headers: { Origin: "https://other.example" }, data: {} });
      assert.equal(foreign.status(), 403);
      const malformed = await page.request.post(api, { headers: { Origin: origin }, data: { email: "not-an-email" } });
      assert.equal(malformed.status(), 400);
      const oversized = await page.request.post(api, { headers: { Origin: origin }, data: { message: "x".repeat(13_000) } });
      assert.equal(oversized.status(), 413);
    }
    await page.goto(origin + "/contact");
    await page.getByRole("heading", { name: "We’d love to hear from you" }).waitFor();
    assert.equal(await page.getByRole("link", { name: "mygardenatelier@gmail.com" }).getAttribute("href"), "mailto:mygardenatelier@gmail.com");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const form = page.getByRole("form", { name: "Contact Garden Atelier" });
    await form.getByRole("textbox", { name: "Name", exact: true }).fill("Garden Visitor");
    await form.getByRole("textbox", { name: "Email address" }).fill("visitor@example.com");
    await form.getByRole("combobox", { name: "How can we help?" }).selectOption("Feature suggestion");
    const message = form.getByRole("textbox", { name: "Message", exact: true });
    await message.fill("Can we add another garden layout?");
    await form.getByRole("checkbox").check();
    await form.getByRole("button", { name: "Send message" }).click();
    await form.getByRole("alert").waitFor();
    assert.equal(await message.inputValue(), "Can we add another garden layout?");
    await form.getByRole("button", { name: "Send message" }).click();
    await page.getByRole("status").filter({ hasText: "Your message was sent" }).waitFor();
    await page.getByRole("button", { name: "Write another message" }).click();
    assert.equal(await message.inputValue(), "");
    assert.equal(attempts, 2);
    if (width === 360 && process.env.GARDEN_CONTACT_SCREENSHOT) {
      await page.screenshot({ path: process.env.GARDEN_CONTACT_SCREENSHOT, fullPage: true, style: "nextjs-portal{display:none!important}" });
    }
    await page.close();
  }
  console.log("Contact form mobile and desktop flow passed with provider calls mocked.");
} finally {
  await browser.close();
}
