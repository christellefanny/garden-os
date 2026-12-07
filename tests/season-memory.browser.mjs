import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const base=process.env.GARDEN_URL;
const file=process.env.REVIEW_HTML;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const month=(p,name)=>p.getByRole('button',{name,exact:true}).click();
async function sample(page){
 const garlic=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Garlic · Music',exact:true})});
 const peas=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Snap peas',exact:true})});
 await month(page,'April');
 await garlic.getByText('Overwintered garlic',{exact:true}).waitFor();
 assert.equal(await page.locator('[data-art-stage="portrait"],[data-art-stage="mature"]').count(),5);
 await month(page,'July');
 await garlic.getByRole('button',{name:'+ Fill this gap',exact:true}).click();
 const picker=page.getByRole('region',{name:'Succession crop choices'});
 await picker.getByLabel('Plant next on').waitFor();
 assert.equal(await picker.getByLabel('Plant next on').inputValue(),'2027-07-19');
 await picker.getByRole('button',{name:/Broccoli.*transplant/i}).click();
 await garlic.getByText('Transplant Jul 19 · First harvest Sep 12–Sep 22').waitFor();
 await garlic.getByRole('button',{name:'Close crop choices',exact:true}).click();
 await month(page,'August');
 await peas.getByRole('button',{name:'+ Fill this gap',exact:true}).click();
 assert.equal(await picker.getByRole('button',{name:/bush bean/i}).count(),0);
 await picker.getByText('65 days from Aug 15 to estimated fall frost.').waitFor();
 await picker.getByRole('button',{name:/Spring radishes/}).click();
 await peas.getByText('Sow Aug 15 · First harvest Sep 5–Sep 19',{exact:true}).waitFor();
 await peas.getByRole('button',{name:'Close crop choices',exact:true}).click();
 const memory=page.getByRole('region',{name:'What happened here?'});
 await memory.getByRole('button',{name:/Open photo pin: August tomato harvest/}).click();
 assert.equal(await memory.locator('input[type=checkbox]').evaluate(el=>getComputedStyle(el).accentColor),'rgb(69, 100, 74)');
 const map=memory.locator('[aria-label="Photo map for Patio bed"]');
 assert.equal(await map.getByText('Bed photo map',{exact:true}).count(),0);
 const photo=memory.getByRole('img',{name:'August tomato harvest'});
 await photo.waitFor();
 await photo.evaluate(im=>im.decode());
 await memory.getByRole('button',{name:'Close photo',exact:true}).click();
 await memory.getByLabel('Photo Journal photo').selectOption('garlic-photo');
 await memory.getByLabel('Related plant').selectOption('garlic');
 await memory.getByRole('button',{name:'Shaded out',exact:true}).click();
 await memory.getByLabel('Across the bed (%)').fill('39');
 await memory.getByRole('button',{name:'Save photo pin',exact:true}).click();
 await memory.getByText('Photo pin saved.',{exact:true}).waitFor();
 await memory.getByRole('button',{name:/Next year’s blueprint/}).click();
 assert.equal(await memory.getByLabel('Decision for Tomato · Amish Paste').inputValue(),'keep');
 assert.equal(await memory.getByLabel('Decision for Garlic · Music').inputValue(),'');
 await memory.getByText('Consider a sunnier spot.').waitFor();
 await memory.getByLabel('Decision for Garlic · Music').selectOption('move');
 await memory.getByRole('button',{name:'Build 2028 draft'}).click();
 const draft=memory.getByRole('article',{name:'2028 draft'});
 await draft.getByText(/Garlic · Music.*New spot to choose/).waitFor();
 assert.equal(await draft.getByText(/Snap peas/).count(),0);
 const [download]=await Promise.all([page.waitForEvent('download'),draft.getByRole('button',{name:'Download draft'}).click()]);
 assert.equal(download.suggestedFilename(),'Garden-Atelier-2028-blueprint.json');
 assert.equal(await memory.getByLabel('Decision for Tomato · Amish Paste').evaluate(el=>getComputedStyle(el).appearance),'none');
 await draft.getByRole('button',{name:'Save as 2028 bed draft',exact:true}).click();
 const saved=memory.getByRole('article',{name:'Saved 2028 sample bed'});
 await saved.getByText(/Tomato · Amish Paste/).waitFor();
 assert.equal(await saved.getByText(/Garlic/).count(),0);
 const local=await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-atelier-season-memory-sample-2028-v1')));
 assert.equal(local.plants.length,1);
 assert.deepEqual([local.plants[0].name,local.plants[0].planted,local.plants[0].status],['Tomato','','Planned']);
 return memory;
}
try{
 for(const width of [390,1100]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',offline:!!file});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(base)await page.route('**/*',r=>new URL(r.request().url()).origin===base&&r.request().method()==='GET'?r.continue():r.abort());
  await page.goto(file?'file://'+file:base+'/season-replay-preview');
  const memory=await sample(page);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  if(process.env.SCREENSHOTS&&width===390){
   await memory.screenshot({path:'/tmp/Garden-Atelier-Blueprint-Review.png'});
   await memory.getByRole('button',{name:'Photo pins',exact:true}).click();
   await memory.getByRole('button',{name:/Open photo pin: August tomato harvest/}).click();
   await memory.screenshot({path:'/tmp/Garden-Atelier-Photo-Pins-Review.png'});
   await month(page,'April');
   await page.getByRole('region',{name:'Bed replay',exact:true}).screenshot({path:'/tmp/Garden-Atelier-Spring-Replay-Review.png'});
  }
  await page.reload();
  await page.getByRole('button',{name:/Next year’s blueprint/}).click();
  await page.getByRole('article',{name:'Saved 2028 sample bed'}).getByText(/Tomato · Amish Paste/).waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('End-to-end sample flow passed on phone and desktop widths.');
}finally{await browser.close();}
