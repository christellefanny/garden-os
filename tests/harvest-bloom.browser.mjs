import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base = process.env.GARDEN_URL || 'http://127.0.0.1:3099';
const hosted = /^https:/.test(base);
const proxyServer = hosted && (process.env.HTTPS_PROXY || process.env.https_proxy);
const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, ...(proxyServer ? {proxy:{server:proxyServer}} : {}), args:['--no-sandbox']});
try {
  for (const width of [320,360,390,768,1280]) {
    const page = await browser.newPage({viewport:{width,height:920},deviceScaleFactor:2,ignoreHTTPSErrors:!!hosted});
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
    const examples = [
      ['Amish Paste tomato', 'amish-paste'],
      ['Zinnia', 'zinnias'],
      ['Bush green beans', 'bush-beans'],
      ['Full-size carrots', 'full-size-carrots'],
      ['Alaska Shasta daisy', 'alaska-shasta-daisy'],
    ];
    const drawings = [];
    for (const [name, slug] of examples) {
      const seedling = row(name).locator('img[src^="/art/seedlings/"]');
      assert.equal(await seedling.count(), 1, name);
      assert.equal(await seedling.getAttribute('src'), '/art/seedlings/'+slug+'.svg');
      assert.equal(await seedling.getAttribute('alt'), '');
      assert.ok(await seedling.evaluate(async (img) => { await img.decode(); return img.naturalWidth > 0; }));
      if (width===360) assert.equal((await seedling.boundingBox()).width,28);
      const svg = await (await page.request.get(base+'/art/seedlings/'+slug+'.svg')).text();
      const paths = [...svg.matchAll(/<path[^>]* d="([^"]+)"/g)].map(match=>match[1]).join('|');
      assert.ok(paths, 'missing drawing geometry for '+name);
      drawings.push(paths);
    }
    assert.equal(new Set(drawings).size,examples.length,'seedling geometry must differ for every approved row');
    assert.equal(await row('Garden Party Blend petunia').locator('img[src^="/art/seedlings/"]').count(),0);
    assert.equal(await row('Garden Party Blend petunia').locator(':scope > div').first().locator('img, svg').count(),0);
    assert.ok(await row('Zinnia').locator('img:not([src^="/art/seedlings/"])').count()>0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'horizontal scroll at '+width);
    if (!hosted && process.env.GARDEN_TIMING_SCREENSHOT && width===360) {
      const lastFeatured = await row('Alaska Shasta daisy').boundingBox();
      assert.ok(lastFeatured);
      await page.screenshot({
        path:process.env.GARDEN_TIMING_SCREENSHOT,
        clip:{x:0,y:0,width,height:Math.ceil(lastFeatured.y+lastFeatured.height+5)},
        style:"nextjs-portal{display:none !important}",
      });
    }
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
    if (width===390) {
      await page.goto(base+'/flower-corner');
      await page.getByRole('link',{name:'Harvest & bloom guide →',exact:true}).click();
      await page.getByRole('heading',{name:'Harvest & bloom',exact:true}).waitFor();
    }
    await page.close();
  }
  console.log('Search, timing, illustrations, responsive widths, and Flower Corner entry passed');
} finally { await browser.close(); }
