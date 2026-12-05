import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base = process.env.GARDEN_URL || 'http://127.0.0.1:3099';
const hosted = /^https:/.test(base);
const proxyServer = hosted && (process.env.HTTPS_PROXY || process.env.https_proxy);
const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, ...(proxyServer ? {proxy:{server:proxyServer}} : {}), args:['--no-sandbox']});
try {
  for (const width of [320,360,390,768,1280]) {
    const page = await browser.newPage({viewport:{width,height:890},ignoreHTTPSErrors:!!hosted});
    await page.route('**/*', route=> {
      const target = new URL(route.request().url());
      return target.origin===new URL(base).origin && !target.pathname.startsWith('/api/') ? route.continue() : route.abort();
    });
    const errors = [];
    page.on('pageerror', error=>errors.push(String(error)));
    const response = await page.goto(base+'/harvest-bloom');
    assert.equal(response.status(),200);
    await page.getByRole('heading',{name:'Harvest & bloom',exact:true}).waitFor();
    const list = page.getByRole('list',{name:'Plant timing'});
    const row = (name)=>list.getByRole('listitem').filter({has:page.getByRole('heading',{name,exact:true})});
    assert.match(await row('Amish Paste tomato').innerText(),/First harvest\s+From transplanting outdoors\s+80–85 days/);
    assert.match(await row('Zinnia').innerText(),/First bloom\s+From sowing outdoors\s+8–12 weeks/);
    assert.ok(await row('Zinnia').locator('svg').count()>0);
    assert.ok(await row('Zinnia').locator('img').count()>0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'horizontal scroll at '+width);
    const search = page.getByRole('searchbox',{name:'Search by plant or variety'});
    await search.fill('shasta alaska');
    await page.getByRole('heading',{name:'Alaska Shasta daisy',exact:true}).waitFor();
    assert.equal(await list.getByRole('listitem').count(),1);
    await search.fill('nosuchplantsaved');
    await page.getByText('No plants match your search.',{exact:false}).waitFor();
    await search.fill('zinnia');
    await row('Zinnia').getByText('Timing notes',{exact:true}).click();
    await row('Zinnia').getByRole('link',{name:'Clemson Extension',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    if (!hosted && process.env.GARDEN_TIMING_SCREENSHOT && width===390) {
      await search.fill('');
      await page.screenshot({path:process.env.GARDEN_TIMING_SCREENSHOT});
    }
    if (width===390) {
      await page.goto(base+'/flower-corner');
      await page.getByRole('link',{name:'Harvest & bloom guide →',exact:true}).click();
      await page.getByRole('heading',{name:'Harvest & bloom',exact:true}).waitFor();
    }
    await page.close();
  }
  console.log('Search, timing, illustrations, responsive widths, and Flower Corner entry passed');
} finally { await browser.close(); }
