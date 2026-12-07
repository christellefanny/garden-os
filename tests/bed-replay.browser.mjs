import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import {sampleReplayPlants} from '../lib/bed-replay.ts';
const base=process.env.GARDEN_URL;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
 for(const width of [360,1120]) {
  const page=await browser.newPage({viewport:{width,height:980},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const req=r.request();return new URL(req.url()).origin===base&&req.method()==='GET'?r.continue():r.abort()});
  await page.goto(base+'/season-replay-preview');
  const slider=page.getByRole('slider',{name:'Replay month'});
  const samplePeas=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Snap peas',exact:true})});
  const tomato=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:/Tomato · Amish Paste/})});
  await page.getByRole('button',{name:'May',exact:true}).click();
  await tomato.getByText('Waiting for warm soil',{exact:true}).waitFor();
  await page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Snap peas',exact:true})}).getByText('Growing',{exact:true}).waitFor();
  if(width===360&&process.env.REPLAY_MAY) await page.screenshot({path:process.env.REPLAY_MAY,fullPage:true,style:'nextjs-portal{display:none!important}'});
  await page.getByRole('button',{name:'June',exact:true}).click();
  await tomato.locator('[data-art-stage=seedling] img').waitFor();
  await page.getByRole('button',{name:'August',exact:true}).click();
  await samplePeas.getByText('Open spot',{exact:true}).waitFor();
  await page.getByText('First harvest expected',{exact:true}).waitFor();
  await tomato.locator('[data-art-stage=mature]').waitFor();
  const fill=samplePeas.getByRole('button',{name:'+ Fill this gap',exact:true});
  await fill.press('Enter');
  await page.getByText('65 days from Aug 15 to estimated fall frost.',{exact:true}).waitFor();
  await page.getByRole('button',{name:/Spring radishes/}).click();
  await page.getByText('Sow Aug 15 · First harvest Sep 5–Sep 19',{exact:true}).waitFor();
  if(width===360&&process.env.REPLAY_AUG) {
    await samplePeas.getByRole('button',{name:'Close crop choices',exact:true}).click();
    await page.screenshot({path:process.env.REPLAY_AUG,fullPage:true,style:'nextjs-portal{display:none!important}'});
  }
  await page.getByRole('button',{name:'September',exact:true}).click();
  await page.getByText('Next crop preview · First harvest window',{exact:true}).waitFor();
  await page.getByRole('button',{name:'August',exact:true}).click();
  await slider.press('ArrowLeft');
  await page.getByText('First blooms expected',{exact:true}).waitFor();
  assert.equal(await slider.getAttribute('aria-valuetext'),'July');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  if(width===1120&&process.env.REPLAY_SCREENSHOT) {
    await page.getByRole('button',{name:'August',exact:true}).click();
    await samplePeas.getByText('Open spot',{exact:true}).waitFor();
    await page.screenshot({path:process.env.REPLAY_SCREENSHOT,style:'nextjs-portal{display:none!important}'});
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:880}});
 const garden={id:'replay-garden',name:'Kitchen Garden',year:2027,location:'Plainfield, IL',hardiness_zone:'5b'};
 const space={id:'bed-1',garden_id:garden.id,name:'Patio Bed',type:'Raised Bed',length_feet:8,width_feet:4,depth_feet:null,diameter_inches:null,sun_exposure:null,irrigation:null,soil_type:null,notes:JSON.stringify({garden_os:1,notes:'',plants:sampleReplayPlants.map(({id,name,variety,quantity,planted,status})=>({id,name,variety,quantity,spacing:12,planted,status})),entries:[]}),updated_at:'2026-12-07T12:00:00.000Z'};
 const calendar={lastFrost:'04-21',firstFrost:'10-15',plants:{},tasks:{},reminders:[]};
 await page.route('**/*',r=>{const req=r.request();return new URL(req.url()).origin===base&&req.method()==='GET'?r.continue():r.abort()});
 await page.addInitScript(({garden,space,calendar})=>{
  if(sessionStorage.getItem('replay-test'))return;
  sessionStorage.setItem('replay-test','1');localStorage.setItem('garden-os-guest-active','true');localStorage.setItem('garden-os-guest-warning-seen','true');
  localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[garden],spaces:[space]}));
  localStorage.setItem('garden-os-calendar-guest',JSON.stringify(calendar));
 },{garden,space,calendar});
 await page.goto(base+'/?view=my-gardens');
 await page.getByRole('button',{name:/Kitchen Garden.*Explore garden/}).click();
 await page.getByRole('button',{name:'Patio Bed',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Patio Bed',exact:true});
 await dialog.getByRole('button',{name:'Bed Replay',exact:true}).click();
 await dialog.getByText('Spring frost reference: Apr 21').waitFor();
 await dialog.getByRole('button',{name:'August',exact:true}).click();
 assert.equal(await dialog.getByText('Open spot',{exact:true}).count(),0);
 const peas=dialog.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Snap peas',exact:true})});
 await peas.locator('summary').click();
 await peas.getByLabel('Finish or clear').fill('2027-07-02');
 await peas.getByText('Open spot',{exact:true}).waitFor();
 await peas.getByRole('button',{name:'+ Fill this gap',exact:true}).click();
 await dialog.getByText('61 days from Aug 15 to estimated fall frost.',{exact:true}).waitFor();
 await dialog.getByRole('button',{name:/Leaf lettuce/}).click();
 await peas.getByText('Next crop preview · Growing',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-guest-data'))),{gardens:[garden],spaces:[space]});
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-calendar-guest'))),calendar);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 await page.close();
 console.log('Sample interaction and real bed entry point passed, including scroll, keyboard month changes and unchanged browser records.');
}finally{await browser.close();}
