import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const base = process.env.GARDEN_URL;
assert.equal(new URL(base).hostname, '127.0.0.1');
const garden = { id: 'bed-name-garden', name: 'Kitchen Garden', year: 2027, location: 'Plainfield, IL', hardiness_zone: '5b' };
const space = {
  id: 'bed-name-test', garden_id: garden.id, name: 'Patio Bed', type: 'Raised Bed',
  length_feet: 8, width_feet: 4, depth_feet: null, diameter_inches: null,
  sun_exposure: null, irrigation: null, soil_type: null, updated_at: '2026-12-07T12:00:00.000Z',
  notes: JSON.stringify({ garden_os: 1, notes: 'Original bed notes', plants: [], entries: [] }),
};
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
try {
  for (const width of [390, 1120]) {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height: 880 }, hasTouch: mobile });
    const click = locator => mobile ? locator.tap() : locator.click();
    await page.route('**/*', route => {
      const req = route.request();
      return new URL(req.url()).origin === base && req.method() === 'GET' ? route.continue() : route.abort();
    });
    await page.addInitScript(({ garden, space }) => {
      if (sessionStorage.getItem('bed-name-test')) return;
      sessionStorage.setItem('bed-name-test', '1');
      localStorage.setItem('garden-os-guest-active', 'true');
      localStorage.setItem('garden-os-guest-warning-seen', 'true');
      localStorage.setItem('garden-os-guest-data', JSON.stringify({ gardens: [garden], spaces: [space] }));
    }, { garden, space });
    await page.goto(base + '/?view=my-gardens&garden=' + garden.id);
    const cardName = name => page.getByRole('heading', { name, exact: true, level: 3 }).getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog');
    const field = dialog.getByRole('textbox', { name: 'Bed name', exact: true });
    const title = name => dialog.getByRole('heading', { name, exact: true, level: 2 }).getByRole('button', { name, exact: true });
    const storedSpace = () => page.evaluate(() => JSON.parse(localStorage.getItem('garden-os-guest-data')).spaces[0]);

    await click(cardName(space.name));
    await expect(dialog).toBeVisible();
    await expect(field).toHaveCount(0);
    await click(title(space.name));
    await expect(field).toBeFocused();
    await field.fill('  Kitchen Garlic  ');
    if (process.env.BED_NAME_SCREENSHOT && !mobile) {
      await page.screenshot({ path: process.env.BED_NAME_SCREENSHOT, style: 'nextjs-portal{display:none!important}' });
    }
    await click(dialog.getByText('Original bed notes', { exact: true }));
    await expect(title('Kitchen Garlic')).toBeVisible();
    assert.equal((await storedSpace()).name, 'Kitchen Garlic');

    await click(title('Kitchen Garlic'));
    await field.fill('Do not save');
    await field.press('Escape');
    await expect(title('Kitchen Garlic')).toBeFocused();
    await click(title('Kitchen Garlic'));
    await field.fill('   ');
    await field.press('Tab');
    await expect(title('Kitchen Garlic')).toBeVisible();

    await click(title('Kitchen Garlic'));
    await field.fill('East Kitchen Bed');
    await field.press('Enter');
    await expect(title('East Kitchen Bed')).toBeFocused();
    await click(title('East Kitchen Bed'));
    await field.fill('Garden Border');
    if (mobile) await page.touchscreen.tap(1, 1);
    else await page.mouse.click(1, 1);
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(cardName('Garden Border')).toBeVisible();
    const saved = await storedSpace();
    const { name, updated_at: updatedAt, ...unchanged } = saved;
    const { name: originalName, updated_at: originalTimestamp, ...original } = space;
    assert.notEqual(name, originalName);
    assert.notEqual(updatedAt, originalTimestamp);
    assert.deepEqual(unchanged, original);
    await page.close();
  }
  if (process.env.BED_NAME_ACCOUNT_FIXTURE === '1') {
    const fixture = 'http://127.0.0.1:54321';
    const owner = 'a0a0a0a0-0000-4000-8000-000000000001';
    const fixtureSeed = await fetch(fixture + '/control/season-seed', {
      method: 'POST',
      body: JSON.stringify({ gardens: [{ ...garden, user_id: owner }], spaces: [space], syncedState: [], photos: [] }),
    });
    assert.ok(fixtureSeed.ok);
    const page = await browser.newPage();
    await page.route('**/*', route => {
      const req = route.request();
      return [base, fixture].includes(new URL(req.url()).origin) ? route.continue() : route.abort();
    });
    await page.goto(base);
    if (!(await page.getByLabel('Email', { exact: true }).isVisible())) {
      await page.getByRole('button', { name: 'Already have an account?', exact: true }).click();
    }
    await page.getByLabel('Email', { exact: true }).fill('garden@example.test');
    await page.getByLabel('Password', { exact: true }).fill('fixture-password');
    await page.getByRole('button', { name: 'Open my garden', exact: true }).click();
    await page.locator('.modern-dashboard').waitFor();
    await page.goto(base + '/?view=my-gardens&garden=' + garden.id);
    await page.getByRole('button', { name: space.name, exact: true }).click();
    const dialog = page.getByRole('dialog');
    const field = dialog.getByRole('textbox', { name: 'Bed name', exact: true });
    await dialog.getByRole('button', { name: space.name, exact: true }).click();
    await field.fill('Saved across devices');
    const writes = [];
    page.on('request', request => {
      if (request.method() === 'PATCH' && request.url().startsWith(fixture + '/rest/v1/growing_spaces')) {
        writes.push(request.postDataJSON());
      }
    });
    await fetch(fixture + '/control/fail');
    await dialog.getByText('Original bed notes', { exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('The name wasn’t saved. Try again.');
    await expect(field).toHaveValue('Saved across devices');
    await field.click();
    await dialog.getByText('Original bed notes', { exact: true }).click();
    await expect(dialog.getByRole('heading', { name: 'Saved across devices', exact: true })).toBeVisible();
    assert.equal(writes.length, 2);
    for (const write of writes) {
      assert.deepEqual(Object.keys(write).sort(), ['name', 'updated_at']);
      assert.equal(write.name, 'Saved across devices');
    }
    const stored = await (await fetch(fixture + '/control/state')).json();
    assert.equal(stored.spaces[0].name, 'Saved across devices');
    assert.equal(stored.spaces[0].notes, space.notes);
    assert.equal(stored.spaces[0].id, space.id);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Saved across devices', exact: true })).toBeVisible();
    await page.close();
    console.log('Signed-in fixture: a failed save keeps the draft, retry succeeds, and only the name and timestamp are written.');
  }

  console.log('Bed card opens details; details title supports click/tap-away, keyboard save/cancel, and reload at 390px and 1120px.');
} finally {
  await browser.close();
}
