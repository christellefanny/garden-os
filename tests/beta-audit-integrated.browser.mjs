import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const host=process.env.GARDEN_URL||'http://127.0.0.1:3132', fixture='http://127.0.0.1:54321';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const guest of [true,false]){
  const width=guest?390:1200;
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>[host,fixture].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  const calendarKey=guest?'garden-os-calendar-guest':'garden-os-calendar-a0a0a0a0-0000-4000-8000-000000000001';
  const reminder={id:'custom|audit-existing',plantId:'',title:'Existing dated reminder',date:'2027-02-20',reminderDaysBefore:1};
  await page.addInitScript(({key,reminder})=>{
   if(localStorage.getItem('audit-settings-seeded'))return;
   localStorage.setItem(key,JSON.stringify({lastFrost:'04-20',firstFrost:'10-08',plants:{},tasks:{},reminders:[reminder]}));
   localStorage.setItem('audit-settings-seeded','yes');
  },{key:calendarKey,reminder});
  await page.goto(host);
  if(guest){
   await page.getByRole('button',{name:'Try it as a guest',exact:true}).click();
   await page.getByRole('button',{name:'Continue as guest',exact:true}).click();
   await page.getByRole('button',{name:'Create my garden →',exact:true}).click();
  }else{
   if(!(await page.getByLabel('Email',{exact:true}).isVisible())) await page.getByRole('button',{name:'Already have an account?',exact:true}).click();
   await page.getByLabel('Email',{exact:true}).fill('garden@example.test');
   await page.getByLabel('Password',{exact:true}).fill('fixture-password');
   await page.getByRole('button',{name:'Open my garden',exact:true}).click();
   await page.getByRole('navigation',{name:'Garden Atelier navigation'}).getByRole('button',{name:'My Gardens',exact:true}).click();
   await page.getByRole('button',{name:/New Garden/}).first().click();
  }
  const dialog=page.getByRole('dialog',{name:'Create your garden'});
  await dialog.getByLabel('Garden Name',{exact:true}).fill(guest?'Spring tasting garden':'Account audit garden');
  await dialog.getByRole('button',{name:'Next: Add a growing space',exact:true}).click();
  await dialog.getByLabel('Space name (optional)',{exact:true}).fill('Pepper and basil bed');
  await dialog.getByRole('button',{name:'Next: Pick your plants',exact:true}).click();
  await dialog.getByRole('searchbox',{name:'Search plants',exact:true}).fill('Basil');
  await dialog.getByRole('button',{name:/^Basil\b/}).first().click();
  await dialog.getByRole('button',{name:'Save and open my garden',exact:true}).click();
  await page.getByRole('heading',{name:'Pepper and basil bed',exact:true}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Pepper and basil bed',exact:true}).count(),1);
  await page.reload();
  await page.getByRole('heading',{name:'Pepper and basil bed',exact:true}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Pepper and basil bed',exact:true}).count(),1);
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),calendarKey);
  assert.equal(saved.lastFrost,'04-20');
  assert.deepEqual(saved.reminders,[reminder]);
  assert.equal(Object.keys(saved.plants).length,1);
  const overflow = await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth ? Array.from(document.querySelectorAll('main *, .conservatory-content *, .modern-sidebar *')).flatMap(el=>{const b=el.getBoundingClientRect();return b.right>innerWidth+1&&b.width>0 ? [{element:el.tagName,className:el.getAttribute('class'),right:Math.round(b.right),width:Math.round(b.width),text:el.textContent?.trim().slice(0,60)}]:[];}).slice(0,22) : []);
  assert.deepEqual(overflow,[]);
  if(!guest){
   await page.route('**/api/planting-location',r=>r.fulfill({json:{version:1,zip:'33101',place:'Miami, FL',zone:'11a',timezone:'America/New_York',lastSpringFrost:null,firstFallFrost:null,meanHigh:Array(12).fill(82),meanLow:Array(12).fill(68),years:15,startYear:2010,endYear:2024,frostYears:2,forecast:[],resolvedAt:new Date().toISOString()}}));
   await page.getByRole('button',{name:'Set your garden location',exact:true}).click();
   const lookup=page.getByRole('dialog',{name:'Find your growing location'});
   await lookup.getByLabel('U.S. ZIP code',{exact:true}).fill('33101');
   await lookup.getByRole('button',{name:'Show local planting ideas',exact:true}).click();
   await page.getByRole('button',{name:'Change growing location: Miami, FL · Zone 11a',exact:true}).waitFor();
   await page.getByRole('navigation',{name:'Garden Atelier navigation'}).getByRole('button',{name:'Calendar',exact:true}).click();
   await page.locator('.calendar-planning>summary').click();
   await page.getByText(/No reliable annual frost dates were found for Miami/).waitFor();
   assert.match(await page.getByLabel('Spring frost planning date').inputValue(),/04-20$/);
   assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).reminders,calendarKey),[reminder]);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(`Guided setup saves once and preserves dates/reminders after reload: ${guest?'guest phone':'signed-in desktop'}.`);
 }
}finally{await browser.close();}
