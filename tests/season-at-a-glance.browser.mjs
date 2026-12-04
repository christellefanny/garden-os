import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { isolateBrowserContext } from './helpers/isolated-browser.mjs';

const origin = process.env.SEASON_TEST_ORIGIN || 'http://127.0.0.1:3063';
const crop = (name, planted = "") => ({ id: name, name, variety: "", quantity: 1, spacing: 12, category: "Vegetable", status: planted ? "Growing" : "Planned", planted });
const garden = (id, name) => ({ id, name, year: 2027, location: 'Plainfield, IL', hardiness_zone: '5b' });
const bed = (id, garden_id, name, plants) => ({ id, garden_id, name, type: 'Raised Bed', length_feet: 6, width_feet: 4, notes: JSON.stringify({ garden_os: 1, notes: '', plants, entries: [] }) });
const data = {
  gardens: [garden('veggies', 'Vegetable Garden'), garden('patio', 'Patio')],
  spaces: [bed('a', 'veggies', 'Bed A', [crop('Tomato', '2027-06-01'), crop('Carrot'), crop('Garlic', '2026-11-23')]), bed('b', 'patio', 'Patio bed', [crop('Cucumber')])],
};

await (async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 920 }, isMobile: true, hasTouch: true });
    await isolateBrowserContext(context);
    await context.addInitScript(data => {
      localStorage.setItem('garden-os-guest-active', 'true');
      localStorage.setItem('garden-os-guest-warning-seen', 'true');
      const climateKey = 'garden-atelier-beginner-climate-v1:' + JSON.stringify(['guest', 'patio', 'plainfield, il']);
      const climate = {
        version: 1, zip: '60544', place: 'Plainfield, IL', zone: '5b', timezone: 'America/Chicago',
        lastSpringFrost: '05-21', firstFallFrost: '10-07', meanHigh: Array(12).fill(60), meanLow: Array(12).fill(45),
        years: 15, startYear: 2011, endYear: 2025, frostYears: 15, forecast: [], resolvedAt: '2026-12-01T00:00:00Z',
      };
      localStorage.setItem(climateKey, JSON.stringify({ location: 'Plainfield, IL', climate }));
      if (!localStorage.getItem('garden-os-guest-data')) localStorage.setItem('garden-os-guest-data', JSON.stringify(data));
    }, data);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(origin + '/?view=calendar');
    const week = page.getByRole('button', { name: 'This Week', exact: true });
    const season = page.getByRole('button', { name: 'Season at a glance', exact: true });
    await week.waitFor();
    assert.equal(await week.getAttribute('aria-pressed'), 'true');
    await season.click();
    assert.equal(await season.getAttribute('aria-pressed'), 'true');
    const chart = page.getByRole('region', { name: 'Season at a glance' });
    await chart.getByRole('heading', { name: 'Tomato', exact: true }).waitFor();
    assert.equal(await chart.getByRole('heading', { name: 'Cucumber', exact: true }).count(), 0);
    assert.ok((await chart.innerText()).includes('Recorded planting: Jun 1'));
    assert.ok((await chart.innerText()).includes('First harvest estimate: Aug 5–Aug 25'));
    assert.ok((await chart.innerText()).includes('Nov 23, 2026'));
    for (const width of [320, 390, 1024, 1440]) {
      await page.setViewportSize({ width, height: 920 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${width}px`);
    }
    await page.setViewportSize({ width: 390, height: 920 });
    if (process.env.SEASON_SCREENSHOT) await chart.screenshot({ path: process.env.SEASON_SCREENSHOT });
    await chart.getByRole('combobox', { name: 'Garden' }).selectOption('patio');
    await chart.getByRole('heading', { name: 'Cucumber', exact: true }).waitFor();
    assert.equal(await chart.getByRole('heading', { name: 'Tomato', exact: true }).count(), 0);
    assert.ok((await chart.innerText()).includes('Uses this garden’s saved local growing window.'));
    assert.ok((await chart.innerText()).includes('Suggested direct sowing: May 31'));
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('garden-os-guest-data'))), data);
    await page.getByRole('button', { name: 'Monthly Calendar', exact: true }).click();
    await page.getByLabel('Calendar month').waitFor();
    await week.click();
    await page.getByRole('heading', { name: 'My tasks', exact: true }).waitFor();
    await page.reload();
    await week.waitFor();
    assert.equal(await week.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})();
