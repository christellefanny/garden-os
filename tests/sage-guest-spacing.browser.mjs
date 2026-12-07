// Run against an isolated local app with GARDEN_SAGE_ENABLED=true.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = process.env.GARDEN_URL || 'http://127.0.0.1:3118';
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/, 'Use only a local fixture server');
const climate = {
  version: 1, zip: '60601', place: 'Chicago, Illinois', zone: '5b', timezone: 'America/Chicago',
  lastSpringFrost: '05-15', firstFallFrost: '10-15', meanHigh: Array(12).fill(60), meanLow: Array(12).fill(40),
  years: 15, startYear: 2010, endYear: 2024, frostYears: 15, forecast: [], resolvedAt: new Date().toISOString(),
};
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox'],
});
try {
  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 720 } });
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.addInitScript(fixture => {
      localStorage.setItem('garden-os-guest-warning-seen', 'true');
      localStorage.setItem('garden-os-season', 'fall');
      localStorage.setItem('garden-atelier-guest-planting-location-v1', JSON.stringify(fixture));
    }, climate);
    await page.goto(origin);
    await page.getByRole('button', { name: 'Try it as a guest', exact: true }).click();
    const launcher = page.getByRole('button', { name: 'Ask Sage', exact: true });
    const guest = page.getByRole('region', { name: 'Guest storage' });
    const location = page.getByRole('button', { name: 'Change growing location: Chicago, Illinois · Zone 5b' });
    const theme = page.getByRole('combobox', { name: 'Change seasonal theme' });
    for (const control of [guest.getByRole('button', { name: 'Save to an account' }), location, theme, page.getByRole('button', { name: 'Account settings' })]) {
      await control.waitFor({ state: 'visible' });
      assert.ok(await control.evaluate(el => {
        const button = document.querySelector('[data-sage-launcher]');
        return el.getBoundingClientRect().right + 8 < button?.getBoundingClientRect().left;
      }), `Guest control and Sage have separate lanes at ${width}px, even while scrolling`);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await theme.inputValue(), 'fall');
    await location.click();
    const locationDialog = page.getByRole('dialog', { name: 'Find your growing location' });
    await locationDialog.getByLabel('U.S. ZIP code').waitFor();
    await locationDialog.getByRole('button', { name: 'Close dialog' }).click();
    await launcher.click();
    const dialog = page.getByRole('dialog', { name: 'Ask Sage', exact: true });
    await dialog.waitFor();
    await dialog.getByRole('button', { name: 'When should I plant garlic?' }).waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await launcher.evaluate(el => document.activeElement === el), true);
    await page.close();
  }
  console.log('Verified guest status, location, Fall theme, and Ask Sage remain separate and usable at 320px, 390px, and 1440px.');
} finally {
  await browser.close();
}
