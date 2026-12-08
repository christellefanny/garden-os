import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const origin = process.env.GARDEN_URL;
assert.equal(new URL(origin).hostname, '127.0.0.1');
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'],
});
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    await page.route('**/*', route => {
      const request = route.request();
      return request.method() === 'GET' && new URL(request.url()).origin === origin ? route.continue() : route.abort();
    });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(origin + '/season-replay-preview');
    const gallery = page.getByRole('complementary', { name: 'Photo memories' });
    const map = page.locator('[aria-label="Photo map for Patio bed"]');
    await expect(gallery.getByRole('heading', { name: 'August in the garden' })).toBeVisible();
    await page.getByRole('button', { name: 'June', exact: true }).click();
    await expect(gallery.getByRole('heading', { name: 'June in the garden' })).toBeVisible();
    await expect(gallery.getByRole('button', { name: /Snap peas in early summer/ })).toBeVisible();
    await page.getByRole('button', { name: 'August', exact: true }).click();
    await expect(gallery.getByRole('heading', { name: 'August in the garden' })).toBeVisible();
    await expect(gallery.getByRole('button', { name: /Snap peas in early summer/ })).toHaveCount(0);
    await expect(map.getByText('Open spot', { exact: true })).toHaveCount(2);
    const pin = map.getByRole('button', { name: /Open photo pin: August tomato harvest/ });
    await pin.click();
    await expect(gallery.getByRole('article', { name: 'Pinned photo preview' })).toBeVisible();
    await expect(gallery.getByRole('button', { name: /August tomato harvest/ })).toHaveAttribute('aria-pressed', 'true');
    const mapRect = await map.boundingBox();
    const galleryRect = await gallery.boundingBox();
    if (width > 875) assert.ok(galleryRect.x >= mapRect.x + mapRect.width);
    else assert.ok(galleryRect.y >= mapRect.y + mapRect.height);
    await page.evaluate(() => Promise.all(Array.from(document.images, img => img.decode().catch(() => {}))));
    if (process.env.REPLAY_VISUAL_SCREENSHOT && width === 1440) {
      await page.screenshot({ path: process.env.REPLAY_VISUAL_SCREENSHOT, style: 'nextjs-portal{display:none!important}' });
    }
    await gallery.getByRole('button', { name: /Dahlias opening/ }).click();
    await gallery.getByRole('button', { name: 'Pin this photo' }).click();
    await expect(page.getByLabel('Photo Journal photo')).toBeFocused();
    await expect(page.getByLabel('Photo Journal photo')).toHaveValue('dahlia-photo');
    await page.getByRole('button', { name: 'Save photo pin' }).click();
    await expect(map.getByRole('button', { name: /Open photo pin: Dahlias opening/ })).toBeVisible();
    await page.getByRole('button', { name: 'Next year’s blueprint', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Build 2028 draft' })).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('Visual Replay month, map, photo cards, pin creation and next-year blueprint verified at desktop and mobile.');
} finally {
  await browser.close();
}
