import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import {sampleReplayPlants} from '../lib/bed-replay.ts';
import {spaceTypes} from '../lib/garden.ts';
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
  await page.getByRole('list',{name:'Plant groups in this bed'}).getByText('First harvest expected',{exact:true}).waitFor();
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
  await page.getByRole('list',{name:'Plant groups in this bed'}).getByText('First blooms expected',{exact:true}).waitFor();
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
 await page.getByRole('dialog',{name:'Patio Bed',exact:true}).getByRole('button',{name:'Bed Replay',exact:true}).click();
 const dialog=page.getByRole('region',{name:'Bed Replay for Patio Bed',exact:true});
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

const winterBrowser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
 const winterGarden={id:'winter-garden',name:'Kitchen Garden',year:2026,location:'Plainfield, IL',hardiness_zone:'5b'};
 const garlic={id:'garlic',name:'Garlic',variety:'',quantity:18,spacing:5,planted:'2026-11-07',status:'Growing'};
 const bed={id:'winter-bed',garden_id:winterGarden.id,name:'Garlic Bed',type:'Raised Bed',length_feet:8,width_feet:4,notes:JSON.stringify({garden_os:1,notes:'',plants:[garlic],entries:[]})};
 const crop=(id,name,planted,status='Growing')=>({id,name,variety:'',planted,status,quantity:2,spacing:12});
 const otherBeds=spaceTypes.map((type,index)=>({...bed,
  id:'replay-space-'+index,name:'Replay '+type,type,
  diameter_inches:type==='Container'||type==='Grow Bag'?16:null,
  notes:JSON.stringify({garden_os:1,notes:'',entries:[],plants:[
   [garlic,crop('tom','Tomato','2026-05-29'),crop('peas','Snap peas','2027-04-15','Planned')],
   [crop('basil','Basil','2026-05-26'),crop('historic','Zinnia','2025-06-15')],
   [crop('lettuce','Leaf lettuce','2027-04-18','Planned')],
   [crop('beans','Bush beans','2026-05-12')],
   [],
  ][index]})}));
 const spaces=[bed,...otherBeds];
 const calendar={lastFrost:'04-21',firstFrost:'10-15',plants:{},tasks:{},reminders:[]};
 for(const width of [390,1100]) {
  const page=await winterBrowser.newPage({viewport:{width,height:900},timezoneId:'America/Chicago'});
  await page.clock.setFixedTime(new Date('2026-12-08T16:00:00Z'));
  await page.route('**/*',r=>new URL(r.request().url()).origin===base&&r.request().method()==='GET'?r.continue():r.abort());
  await page.addInitScript(({winterGarden,spaces,calendar})=>{
   if(sessionStorage.getItem('winter-replay-test'))return;
   sessionStorage.setItem('winter-replay-test','1');
   localStorage.setItem('garden-os-guest-active','true');
   localStorage.setItem('garden-os-guest-warning-seen','true');
   localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[winterGarden],spaces}));
   localStorage.setItem('garden-os-calendar-guest',JSON.stringify(calendar));
  },{winterGarden,spaces,calendar});
  await page.goto(base+'/?view=my-gardens');
  await page.getByRole('button',{name:/Kitchen Garden.*Explore garden/}).click();
  const entry=page.getByRole('button',{name:'Bed Replay for Garlic Bed',exact:true});
  await entry.waitFor();
  const hint=page.locator('#garden-bed-replay-hint');
  assert.match(await hint.innerText(),/month by month/);
  assert.equal(await entry.getAttribute('aria-describedby'),await hint.getAttribute('id'));
  if(width===390 && process.env.REPLAY_ENTRY_SCREENSHOT) {
   const card=page.locator('.growing-space-card').filter({has:entry});
   await card.screenshot({path:process.env.REPLAY_ENTRY_SCREENSHOT,animations:'disabled',style:'nextjs-portal{display:none!important}'});
  }
  await entry.click();
  const dialog=page.getByRole('region',{name:'Bed Replay for Garlic Bed',exact:true});
  assert.equal(await dialog.getByRole('button',{name:'Bed Replay',exact:true}).getAttribute('aria-pressed'),'true');
  const replay=dialog.getByRole('region',{name:'Bed replay'});
  await replay.getByText('December 2026',{exact:true}).waitFor();
  await replay.getByRole('list',{name:'Plant groups in this bed'}).getByText('Overwintering',{exact:true}).waitFor();
  const screenshot=async filename=>{
   if (width===390 && process.env.REPLAY_WINTER_SCREENSHOTS) {
    await replay.screenshot({path:process.env.REPLAY_WINTER_SCREENSHOTS+'/'+filename,animations:'disabled',style:'nextjs-portal{display:none!important}'});
   }
  };
  await screenshot('Bed Replay - December 2026.png');
  await replay.getByLabel('Replay year').selectOption('2027');
  await replay.getByRole('button',{name:'April',exact:true}).click();
  await replay.getByText('April 2027',{exact:true}).waitFor();
  await replay.getByRole('list',{name:'Plant groups in this bed'}).getByText('Overwintered garlic',{exact:true}).waitFor();
  await screenshot('Bed Replay - April 2027.png');
  await replay.getByRole('button',{name:'July',exact:true}).click();
  await replay.getByRole('list',{name:'Plant groups in this bed'}).getByText('First harvest expected',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await replay.getByLabel('Replay year').selectOption('2026');
  await replay.getByRole('button',{name:'June',exact:true}).click();
  await replay.getByText('Planted later that year: Nov 7.',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:/Back to Garden Replay/}).click();
  const overview=page.getByRole('region',{name:'Garden Replay',exact:true});
  await overview.getByRole('button',{name:/Back to Kitchen Garden/}).click();
  await page.getByRole('button',{name:'Garlic Bed',exact:true}).click();
  const details=page.getByRole('dialog',{name:'Garlic Bed',exact:true});
  assert.equal(await details.getByRole('button',{name:'Plants',exact:true}).getAttribute('aria-pressed'),'true');
  await details.getByRole('button',{name:'Close dialog'}).click();
  for(const [index,other] of otherBeds.entries()) {
   await page.getByRole('button',{name:'Bed Replay for '+other.name,exact:true}).click();
   const current=page.getByRole('region',{name:'Bed Replay for '+other.name,exact:true});
   const timeline=current.getByRole('region',{name:'Bed replay'});
   const months=timeline.getByRole('group',{name:'Jump to month'}).getByRole('button');
   assert.equal(await months.count(),12,other.type);
   assert.equal(await timeline.getByLabel('Replay year').inputValue(),'2026',other.type);
   await timeline.getByText('December 2026',{exact:true}).waitFor();
   if(index===0) {
    const tomato=timeline.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Tomato',exact:true})});
    await tomato.locator('summary').click();
    await tomato.getByLabel('Finish or clear').fill('2026-10-28');
    await tomato.getByText('Open spot',{exact:true}).waitFor();
   }
   if(index===4) await timeline.getByText(/No plants in this bed yet/).waitFor();
   await timeline.getByLabel('Replay year').selectOption('2027');
   await timeline.getByRole('button',{name:'April',exact:true}).click();
   await timeline.getByText('April 2027',{exact:true}).waitFor();
   if(index===0) {
    await timeline.getByRole('list',{name:'Plant groups in this bed'}).getByText('Overwintered garlic',{exact:true}).waitFor();
    await timeline.getByRole('heading',{name:'Snap peas',exact:true}).waitFor();
    assert.equal(await timeline.getByRole('heading',{name:'Tomato',exact:true}).count(),0);
   } else if(index===2) {
    await timeline.getByRole('heading',{name:'Leaf lettuce',exact:true}).waitFor();
   } else {
    await timeline.getByText('No saved planting dates or crops carrying over into this year.',{exact:true}).waitFor();
   }
   if(index===1) {
    await timeline.getByLabel('Replay year').selectOption('2025');
    await timeline.getByRole('heading',{name:'Zinnia',exact:true}).waitFor();
    assert.equal(await timeline.getByRole('heading',{name:'Basil',exact:true}).count(),0);
   }
   await current.getByRole('button',{name:/Back to Garden Replay/}).click();
   await overview.getByRole('button',{name:/Back to Kitchen Garden/}).click();
  }
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-guest-data'))),{gardens:[winterGarden],spaces});
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-calendar-guest'))),calendar);
  await page.close();
 }
 console.log('All five growing-space types passed year switching on phone and desktop, including mixed, empty, planned, and historical cases without writes.');
}finally{await winterBrowser.close();}
