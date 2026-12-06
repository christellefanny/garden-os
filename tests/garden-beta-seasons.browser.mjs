import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const origin=process.env.GARDEN_URL||'http://127.0.0.1:3118';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
const themes = [
  ['spring','rgb(138, 79, 112)','What can I plant in March?'],
  ['summer','rgb(151, 60, 96)','How do I water containers in hot weather?'],
  ['fall','rgb(153, 85, 47)','When should I plant garlic?'],
  ['winter','rgb(53, 94, 80)','What can I grow indoors this winter?'],
];
try {
  const page=await browser.newPage({viewport:{width:390,height:850},deviceScaleFactor:2,timezoneId:'America/Chicago'});
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin ? route.continue():route.abort());
  const proof=[];
  const select=async (value)=>page.evaluate(v=>{
    localStorage.setItem('garden-os-season',v);
    window.dispatchEvent(new Event('garden-os-theme-change'));
  },value);
  const screenshotOptions={style:'nextjs-portal{display:none!important}'};
  await page.goto(origin+'/contact');
  const head=page.getByRole('heading',{name:'We’d love to hear from you'});
  const button=page.getByRole('button',{name:'Ask Sage',exact:true});
  const contact=page.getByRole('button',{name:'Send message'});
  for(const [season,color,starter] of themes){
    await select(season);
    await page.waitForFunction(v=>document.documentElement.dataset.season===v,season);
    assert.equal(await button.evaluate(e=>getComputedStyle(e).backgroundColor),color);
    assert.equal(await contact.evaluate(e=>getComputedStyle(e).backgroundColor),color);
    const contactTheme=await head.evaluate(e=>getComputedStyle(e).color);
    const contactPhoto=process.env.GARDEN_SEASON_SCREENSHOT ? await page.screenshot({...screenshotOptions,clip:{x:0,y:43,width:390,height:222}}) : null;
    await button.click();
    const dialog=page.getByRole('dialog',{name:'Ask Sage'});
    await dialog.getByRole('button',{name:starter,exact:true}).waitFor();
    assert.equal(await dialog.getByRole('heading').evaluate(e=>getComputedStyle(e).color),contactTheme);
    await dialog.evaluate(()=>{ if(document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
    const clip=await dialog.boundingBox();
    if(contactPhoto&&clip){
      const chatPhoto=await page.screenshot({...screenshotOptions,clip:{x:Math.ceil(clip.x)+1,y:Math.ceil(clip.y)+1,width:Math.floor(clip.width)-2,height:Math.min(240,Math.floor(clip.height)-2)}});
      proof.push([season,chatPhoto,contactPhoto]);
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
  }
  await page.reload();
  await page.waitForFunction(()=>document.documentElement.dataset.season==='winter');
  await page.clock.setFixedTime(new Date('2027-04-21T15:00:00Z'));
  await select('automatic');
  await page.waitForFunction(()=>document.documentElement.dataset.season==='spring');
  await page.clock.setFixedTime(new Date('2027-07-01T15:00:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(()=>document.documentElement.dataset.season==='summer');
  assert.equal(await contact.evaluate(e=>getComputedStyle(e).backgroundColor),themes[1][1]);
  assert.equal(await button.evaluate(e=>getComputedStyle(e).backgroundColor),themes[1][1]);
  if(proof.length){
    const sheet=await browser.newPage({viewport:{width:832,height:1000},deviceScaleFactor:1.5});
    const img=(data)=>'data:image/png;base64,'+data.toString('base64');
    await sheet.setContent(`<html lang="en"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:23px;background:#f8f6f0;color:#25352a;font:15px system-ui}main{max-width:820px;margin:auto}h1{font:36px Georgia;margin:5px 0 7px}p{margin:0 0 17px;color:#4a5a4e}.cols,.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}.cols{font-size:13px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#4a5a4e}h2{font:700 16px system-ui;margin:16px 0 6px;text-transform:capitalize}img{display:block;width:100%;height:auto;border-radius:12px;border:1px solid #e0dbd0;align-self:start}</style><main><h1>Four seasons at Garden Atelier</h1><p>From the working preview. Both follow the site’s season setting.</p><div class="cols"><div>Ask Sage</div><div>Contact Us</div></div>${proof.map(([season,sage,contact])=>'<h2>'+season+'</h2><div class="row"><img alt="" src="'+img(sage)+'"><img alt="" src="'+img(contact)+'"></div>').join('')}</main></html>`);
    await sheet.screenshot({path:process.env.GARDEN_SEASON_SCREENSHOT,fullPage:true});
    await sheet.close();
  }
  console.log('Both features follow all four manual seasons, persist across reload, and update in Automatic without reloading.');
} finally {await browser.close()}
