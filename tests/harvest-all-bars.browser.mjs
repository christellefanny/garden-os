import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const host=process.env.GARDEN_URL;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
for(const width of [390,1440]) {
  const page=await browser.newPage({viewport:{width,height:width===390?1350:1480},deviceScaleFactor:1});
  await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(host).origin?r.continue():r.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('garden-os-guest-active','true');
    localStorage.setItem('garden-os-calendar-guest',JSON.stringify({lastFrost:'04-21'}));
  });
  const response=await page.goto(host+'/harvest-bloom');
  assert.equal(response.status(),200);
  const list=page.getByRole('list',{name:'Plant timing'});
  const rows=list.getByRole('listitem');
  const row=(name)=>rows.filter({has:page.getByRole('heading',{name,exact:true})});
  await row('Zinnia').locator('[data-timeline-mode="dated"]').waitFor();
  assert.equal(await rows.count(),102);
  assert.equal(await list.locator('[data-timeline-mode]').count(),await rows.count());
  for(const name of ['Amish Paste tomato','Zinnia','Bush green beans','Full-size carrots']) {
    assert.equal(await row(name).locator('[data-timeline-mode="dated"]').count(),1,name);
  }
  assert.match(await row('Full-size carrots').innerText(),/Mar 24–Apr 7/);
  assert.equal(await row('Full-size carrots').getByText('Frost risk',{exact:true}).count(),0);
  assert.equal(await row('Alaska Shasta daisy').locator('[data-timeline-mode="seasonal"]').count(),1);
  assert.equal(await row('Autumn Fern').locator('[data-timeline-mode="stages"]').count(),1);
  assert.equal(await row('Autumn Fern').getByRole('img',{name:'Plant to Foliage'}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  if(width===1440&&process.env.ALL_BARS_SCREENSHOT) {
    await page.evaluate(()=>scrollTo(0,0));
    const a=await row('Zinnia').boundingBox(),z=await row('Alaska Shasta daisy').boundingBox();
    await page.screenshot({path:process.env.ALL_BARS_SCREENSHOT,clip:{x:Math.max(0,a.x-8),y:Math.max(0,a.y-8),width:a.width+16,height:Math.ceil(z.y+z.height-a.y+16)},style:'nextjs-portal{display:none!important}'});
  }
  await page.close();
}
console.log('All 102 plant cards show a bar; Zinnia, beans and carrots show automatic date ranges, and seasonal and foliage rows keep honest labels.');
}finally{await browser.close();}
