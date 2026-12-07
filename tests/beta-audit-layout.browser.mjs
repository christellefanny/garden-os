import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.GARDEN_URL||'http://127.0.0.1:3132';
const layoutKey='garden-os-custom-layouts-v1-guest-layout-yard';
const dataKey='garden-os-guest-data';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errors=[];
page.on('pageerror', error=>errors.push(error.message));
const makeSpace=(id,name,garden_id)=>({id,garden_id,name,type:'Raised Bed',length_feet:6,width_feet:3,sun_exposure:'Full sun',notes:JSON.stringify({garden_os:1,notes:'',plants:[],entries:[]})});
const makeBed=(id,x)=>({id,kind:'Bed',name:'Pepper starts',spaceId:'',x,y:10,w:35,h:35});
const state={gardens:[{id:'layout-yard',name:'Kitchen garden',year:2027},{id:'other-yard',name:'Other garden',year:2027}],spaces:[
 makeSpace('pepper-first','Peppers','layout-yard'),makeSpace('pepper-second','Peppers','layout-yard'),makeSpace('elsewhere','Peppers','other-yard')]};
const draft={id:'saved-layout',name:'Pepper design',items:[makeBed('pepper-first-shape',10),makeBed('pepper-second-shape',55)]};
async function readData(){return page.evaluate(key=>JSON.parse(localStorage.getItem(key)),dataKey);}
try {
  await page.route('**/*',route=>[new URL(base).origin,'http://127.0.0.1:54321'].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
  await page.addInitScript(({dataKey,layoutKey,state,draft})=>{
    if(localStorage.getItem('fixture-layout-done'))return;
    localStorage.setItem('fixture-layout-done','true');
    localStorage.setItem('garden-os-guest-active','true');
    localStorage.setItem('garden-os-guest-warning-seen','true');
    localStorage.setItem(dataKey,JSON.stringify(state));
    localStorage.setItem(layoutKey,JSON.stringify([draft]));
  },{dataKey,layoutKey,state,draft});
  await page.goto(base+'/?view=garden-layout');
  const nav=page.getByRole('navigation',{name:'Garden layout sections',exact:true});
  await nav.getByRole('button',{name:'My Layouts',exact:true}).click();
  const active=page.locator('article').filter({has:page.getByRole('heading',{name:'Current growing spaces',exact:true})});
  const custom=page.locator('article').filter({has:page.getByRole('heading',{name:'Pepper design',exact:true})});
  await custom.getByRole('img',{name:'Diagram preview'}).waitFor();
  assert.equal(await custom.getByRole('img',{name:'Diagram preview'}).locator('rect').count(),3,'background and two real bed shapes');
  assert.equal(await active.getByRole('img',{name:'Diagram preview'}).locator('rect').count(),3,'other garden bed stays out');
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:900});
    const visibleMarks=page.locator('.modern-brand:visible .garden-atelier-mark img:visible');
    assert.equal(await visibleMarks.count(),1,'one sidebar image at '+width);
    const widthCheck=await page.evaluate(()=>({
      inner:innerWidth,
      document:document.documentElement.scrollWidth,
      scroll:[...document.querySelectorAll('body,body *')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth).slice(0,30).map(el=>[el.tagName,el.getAttribute('class'),el.clientWidth,el.scrollWidth,getComputedStyle(el).overflowX]),
      overflow:[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth).slice(0,10).map(el=>[el.tagName,el.getAttribute('class'),el.getBoundingClientRect().right])
    }));
    assert.ok(widthCheck.document<=widthCheck.inner,'no layout overflow at '+width+' '+JSON.stringify(widthCheck));
  }
  await active.getByRole('button',{name:'View your garden’s spaces',exact:true}).click();
  const overview=page.getByRole('region',{name:'Current growing spaces'});
  assert.equal(await overview.getByRole('button',{name:'Peppers',exact:true}).count(),2);
  assert.deepEqual(await readData(),state,'opening previews never writes garden records');
  assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),layoutKey),[draft],'opening previews never rewrites saved diagrams');
  await overview.getByRole('button',{name:'Peppers',exact:true}).last().click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  // This source record rename is simulated without altering a layout; its link
  // follows the existing stable space ID after the preview is reopened.
  await page.evaluate(key=>{const data=JSON.parse(localStorage.getItem(key));data.spaces.find(space=>space.id==='pepper-second').name='Sweet peppers';localStorage.setItem(key,JSON.stringify(data));},dataKey);
  await page.reload();
  await nav.getByRole('button',{name:'My Layouts',exact:true}).click();
  await active.getByRole('button',{name:'View your garden’s spaces',exact:true}).click();
  assert.equal(await overview.getByRole('button',{name:'Sweet peppers',exact:true}).count(),1);
  const beforeDesign=await readData();
  await overview.getByRole('button',{name:'Create an editable layout from these spaces',exact:true}).click();
  await page.getByRole('heading',{name:'Kitchen garden layout',exact:true}).waitFor();
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),layoutKey);
  assert.deepEqual(saved[0],draft);
  assert.deepEqual(saved[1].items.map(item=>item.spaceId),['pepper-first','pepper-second']);
  assert.deepEqual(await readData(),beforeDesign,'creating a design from spaces only saves the diagram');
  await nav.getByRole('button',{name:'My Layouts',exact:true}).click();
  await custom.getByRole('button',{name:'Open Pepper design',exact:true}).click();
  await page.getByRole('button',{name:/Details$/}).click();
  const create=page.getByRole('button',{name:'Create growing spaces',exact:true});
  await create.click();
  await page.getByText('2 growing spaces created.',{exact:true}).waitFor();
  await create.click();
  await page.getByText('No new growing spaces to add. Existing matches were kept.',{exact:true}).waitFor();
  const final=await readData();
  const created=final.spaces.filter(space=>space.name==='Pepper starts');
  assert.equal(created.length,2);
  assert.ok(created.every(space=>space.garden_id==='layout-yard'));
  assert.deepEqual(created.map(space=>JSON.parse(space.notes).sourceLayoutId).sort(),['pepper-first-shape','pepper-second-shape']);
  assert.deepEqual(errors,[]);
  console.log('Garden layout: verified guest previews, stable linking/rename/retry and one visible sidebar logo at 320, 390, 768 and 1280 pixels.');
}finally{await browser.close();}
