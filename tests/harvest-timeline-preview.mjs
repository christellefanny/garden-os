import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
  for (const width of [320,390,1440]) {
    const page=await browser.newPage({viewport:{width,height:width>410?1040:1300},deviceScaleFactor:width>410?1:2});
    await page.route('**/*', route=>new URL(route.request().url()).origin===new URL(process.env.GARDEN_URL).origin?route.continue():route.abort());
    await page.addInitScript(()=>{
      localStorage.setItem('garden-os-guest-active','true');
      localStorage.setItem('garden-os-calendar-guest',JSON.stringify({lastFrost:'04-27'}));
    });
    const res=await page.goto(process.env.GARDEN_URL+'/harvest-bloom');
    assert.equal(res.status(),200);
    await page.getByRole('heading',{name:'Harvest and Bloom Timeline'}).waitFor();
    await page.getByRole('complementary',{name:'Before transplanting'}).getByText(/too cold to transplant warm-season plants/).waitFor();
    const line=(name)=>page.getByRole('listitem').filter({has:page.getByRole('heading',{name,exact:true})});
    await line('Amish Paste tomato').getByText('Spring planning estimate · 2027').waitFor();
    await line('Amish Paste tomato').getByRole('link',{name:'Plant out: nights 45°F or warmer'}).waitFor();
    await line('Zinnia').getByRole('link',{name:'Direct sow: soil 70°F or warmer'}).waitFor();
    assert.equal(await line('Full-size carrots').getByRole('link',{name:/Plant out: nights/}).count(),0);
    await line('Amish Paste tomato').getByText('Jul 23–Aug 4', {exact:false}).waitFor();
    await line('Zinnia').locator('summary').click();
    await line('Zinnia').getByLabel('Outdoor sowing date').fill('2027-05-11');
    await line('Zinnia').getByText('Jul 6–Aug 3',{exact:false}).waitFor();
    await line('Zinnia').locator('summary').click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    const area = page.getByRole('heading',{name:'Harvest and Bloom Timeline'});
    const first = await area.boundingBox();
    const second = await line('Zinnia').boundingBox();
    const bounds = {x:Math.max(0,first.x-12),y:Math.max(0,first.y-16),width:Math.min(width,first.width+24),height:Math.ceil(second.y+second.height-first.y+30)};
    await Promise.race([page.evaluate(async()=>await Promise.all([...document.querySelectorAll('img')].slice(0,6).map(i=>{i.loading='eager';return i.decode().catch(()=>{});}))),page.waitForTimeout(1800)]);
    if (width!==320) await page.screenshot({path:width>410?'/tmp/Harvest-and-Bloom-Timeline-Desktop.png':'/tmp/Harvest-and-Bloom-Timeline-Phone.png',clip:bounds,captureBeyondViewport:true,style:'nextjs-portal{display:none!important}'});
    await page.close();
  }
  console.log('Verified frost-linked tomato, editable outdoor zinnia estimate and responsive pass.');
} finally {await browser.close()}
