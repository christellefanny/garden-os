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
    await page.getByRole('heading',{name:'Harvest and Bloom Timeline',exact:true}).waitFor();
    const list = page.getByRole('list',{name:'Plant timing'});
    const row = (name)=>list.getByRole('listitem').filter({has:page.getByRole('heading',{name,exact:true})});
    assert.match(await row('Amish Paste tomato').innerText(),/First harvest\s+From transplanting outdoors[\s\S]*80–85 days/);
    assert.match(await row('Zinnia').innerText(),/First bloom\s+From sowing outdoors[\s\S]*8–12 weeks/);
    const examples = [
      ['Amish Paste tomato', 'amish-paste'],
      ['Zinnia', 'zinnias'],
      ['Bush green beans', 'bush-beans'],
      ['Full-size carrots', 'full-size-carrots'],
      ['Alaska Shasta daisy', 'alaska-shasta-daisy'],
    ];
    const drawings = [];
    for (const [name, slug] of examples) {
      const seedling = row(name).locator(':scope > div:first-child img[src^="/art/harvest-watercolor/"]');
      assert.equal(await seedling.count(), 1, name);
      assert.equal(await seedling.getAttribute('src'), '/art/harvest-watercolor/'+slug+'.webp');
      assert.equal(await seedling.getAttribute('alt'), '');
      assert.ok(await seedling.evaluate(async (img) => { await img.decode(); return img.naturalWidth > 0; }));
      if (width===360) assert.ok((await seedling.boundingBox()).width>=28);
      const response = await page.request.get(base+'/art/harvest-watercolor/'+slug+'.webp');
      assert.equal(response.headers()['content-type'], 'image/webp');
      drawings.push((await response.body()).toString('base64'));
    }
    const daisyBloom = row('Alaska Shasta daisy').locator('[data-mature-art] img');
    assert.equal(await daisyBloom.getAttribute('src'), '/art/harvest-watercolor/alaska-shasta-daisy-bloom.webp');
    assert.ok(await daisyBloom.evaluate(async (img) => { await img.decode(); return img.naturalWidth > 0; }));
    assert.equal(new Set(drawings).size,examples.length,'seedling artwork must differ for every approved row');
    assert.equal(await row('Garden Party Blend petunia').locator('img[src^="/art/harvest-watercolor/"]').count(),0);
    assert.equal(await row('Garden Party Blend petunia').locator(':scope > div').first().locator('img, svg').count(),0);
    assert.ok(await row('Zinnia').locator('img:not([src^="/art/harvest-watercolor/"])').count()>0);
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
    if ([360,390].includes(width)) {
      const matureCases = [
        ['kilimanjaro', 'Kilimanjaro White African marigold', 'Summer to frost'],
        ['garden party blend', 'Garden Party Blend petunia', 'Spring to frost'],
        ['watermelon', 'Watermelon', '85–90 days'],
        ['cape marigold', 'Cape Marigold African daisy', 'Best in mild weather'],
      ];
      const tiles = [];
      const screenshots = [];
      for (const [query, name, timing] of matureCases) {
        await search.fill(query);
        const target = row(name);
        const art = target.locator('[data-mature-art] span[style*="background-image"]');
        await art.waitFor();
        assert.ok((await target.innerText()).includes(timing), name);
        const tile = await art.evaluate(async element => {
          const style = getComputedStyle(element);
          const img = new Image();
          img.src = style.backgroundImage.slice(5,-2);
          await img.decode();
          return style.backgroundImage + ' @ ' + style.backgroundPosition;
        });
        assert.ok(tile.includes('illustrated-collection-'), name);
        tiles.push(tile);
        if (width===360 && process.env.GARDEN_MATURE_SCREENSHOT) screenshots.push(await target.screenshot());
      }
      assert.equal(new Set(tiles).size, matureCases.length);
      await search.fill('german chamomile');
      const chamomile = row('German chamomile');
      await chamomile.waitFor();
      assert.equal(await chamomile.locator('[data-mature-art], svg').count(),0);
      assert.match(await chamomile.innerText(),/Varies by variety/);
      if (screenshots.length) {
        const proof = await browser.newPage({viewport:{width:360,height:820},deviceScaleFactor:2});
        await proof.setContent(`<html lang="en"><meta charset="utf-8"><style>body{box-sizing:border-box;margin:0;padding:16px;background:#f5f3ea;color:#20382d}header{font:bold 11px system-ui;letter-spacing:.14em;text-transform:uppercase;border-bottom:1px solid #d7ded0;padding-bottom:9px}h1{font:normal 28px Georgia;margin:12px 0 5px}p{font:13px system-ui;color:#485e51;margin:0 0 12px}.rows{border:1px solid #d7ded0;border-radius:12px;overflow:hidden}img{width:100%;height:auto;display:block}img+img{border-top:1px solid #dfe4d8}</style><main><header>Garden Atelier · Phone preview</header><h1>Harvest &amp; bloom</h1><p>Four rows from the working guide</p><div class="rows">${screenshots.map(img=>'<img alt="" src="data:image/png;base64,'+img.toString('base64')+'">').join('')}</div></main></html>`);
        await proof.locator('main').screenshot({path:process.env.GARDEN_MATURE_SCREENSHOT});
        await proof.close();
      }
    }
    await search.fill('shasta alaska');
    await page.getByRole('heading',{name:'Alaska Shasta daisy',exact:true}).waitFor();
    assert.equal(await list.getByRole('listitem').count(),1);
    await search.fill('nosuchplantsaved');
    await page.getByText('No plants match your search.',{exact:false}).waitFor();
    await search.fill('zinnia');
    await row('Zinnia').getByText('Timing notes & date estimate',{exact:true}).click();
    await row('Zinnia').getByRole('link',{name:'Clemson Extension',exact:true}).waitFor();
    const sow = page.getByRole('button',{name:'Direct Sow'});
    const indoors = page.getByRole('button',{name:'Start Indoors'});
    await page.getByRole('button',{name:'Flowers',exact:true}).click();
    await sow.click();
    assert.equal(await sow.getAttribute('aria-pressed'),'true');
    assert.equal(await indoors.getAttribute('aria-pressed'),'false');
    await row('Zinnia').getByLabel('Outdoor sowing date').fill('2027-05-29');
    await row('Zinnia').getByText('Estimated first bloom: Jul 24, 2027 – Aug 21, 2027',{exact:true}).waitFor();
    await search.fill('amish paste');
    await page.getByText('No plants match your search.',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Vegetables',exact:true}).click();
    await indoors.click();
    await row('Amish Paste tomato').getByText('Timing notes & date estimate',{exact:true}).click();
    await row('Amish Paste tomato').getByLabel('Outdoor transplant date').fill('2027-05-29');
    await row('Amish Paste tomato').getByText('Estimated first harvest: Aug 17, 2027 – Aug 22, 2027',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'calculator causes horizontal scroll at '+width);
    assert.deepEqual(errors,[]);
    if (width===390) {
      await page.goto(base+'/flower-corner');
      await page.getByRole('link',{name:'Harvest & bloom guide →',exact:true}).click();
      await page.getByRole('heading',{name:'Harvest and Bloom Timeline',exact:true}).waitFor();
    }
    await page.close();
  }
  console.log('Search, timing, illustrations, responsive widths, and Flower Corner entry passed');
} finally { await browser.close(); }
