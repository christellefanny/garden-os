import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const base=process.env.GARDEN_URL;
assert.equal(new URL(base).hostname,'127.0.0.1');
const id='garden-view-test';
const layoutKey='garden-os-layout-2027-guest-'+id;
const garden={id,name:'Backyard Vegetable Garden',year:2027,location:'Plainfield, IL',hardiness_zone:'5b'};
const space={id:'actual-garlic',garden_id:id,name:'Garlic',type:'Raised Bed',length_feet:5,width_feet:3,updated_at:'2026-12-08T00:00:00Z',notes:JSON.stringify({garden_os:1,notes:'',plants:[{id:'plant-id',name:'Garlic',variety:'Music',quantity:18,spacing:6,planted:'2026-11-07',status:'Growing'}],entries:[]})};
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
 for(const width of [390,1430]){
  const p=await b.newPage({viewport:{width,height:1200},reducedMotion:'reduce',deviceScaleFactor:1.5});p.setDefaultTimeout(15000);
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===base&&r.request().method()==='GET'?r.continue():r.abort());
  await p.addInitScript(({garden,space,layoutKey})=>{
    if(sessionStorage.getItem('artwork-sync-test'))return;
    sessionStorage.setItem('artwork-sync-test','1');
    localStorage.setItem('garden-os-guest-active','true');
    localStorage.setItem('garden-os-guest-warning-seen','true');
    localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[garden],spaces:[space]}));
    localStorage.setItem(layoutKey,'[]');
  },{garden,space,layoutKey});
  await p.goto(base+'/?view=garden-layout',{waitUntil:'domcontentloaded'});
  async function open(){
    await p.getByRole('button',{name:'My Layouts',exact:true}).click();
    await p.getByRole('button',{name:'Open saved nine-bed plan',exact:true}).click();
  }
  await open();
  await expect(p.getByRole('group',{name:'Original garden artwork',exact:true}).getByRole('img')).toBeVisible();
  await p.getByRole('button',{name:/Edit Layout/}).click();
  const current=p.getByRole('group',{name:'Current illustrated garden layout'});
  await current.getByRole('button',{name:'Select Garlic',exact:true}).click();
  await p.getByLabel('Bed name',{exact:true}).fill('Kitchen Garlic');
  await p.getByRole('spinbutton',{name:'X',exact:true}).fill('27');
  await p.getByRole('spinbutton',{name:'W',exact:true}).fill('17');
  await p.locator('input[type=color]').fill('#a56d3a');
  const artBed=current.getByRole('button',{name:'Select Kitchen Garlic',exact:true});
  const geometry=loc=>loc.evaluate(el=>[el.style.left,el.style.top,el.style.width,el.style.height]);
  assert.deepEqual(await geometry(artBed),['27%','20%','17%','26%']);
  await expect(artBed).toHaveCSS('border-left-color','rgb(165, 109, 58)');
  await expect(current.getByRole('img')).toHaveCount(0);
  await expect(artBed.locator('svg image')).toHaveAttribute('href','/Garden%20Artwork.webp');
  assert.equal(await artBed.locator('svg').getAttribute('viewBox'),'217 162 158 137');
  await expect(p.getByLabel('Linked growing space')).toHaveValue('actual-garlic');
  await p.getByRole('button',{name:'Done editing',exact:true}).click();
  await p.getByRole('button',{name:'Plan View',exact:true}).click();
  const plan=p.getByRole('group',{name:'Saved plan view'});
  assert.deepEqual(await geometry(plan.getByRole('button',{name:'Select Kitchen Garlic',exact:true})),['27%','20%','17%','26%']);
  await p.getByRole('button',{name:'Garden View',exact:true}).click();
  await p.getByText('See original artwork',{exact:true}).click();
  await expect(p.getByRole('img',{name:'Original overhead garden artwork before layout edits'})).toBeVisible();
  await expect(artBed).toBeVisible();
  await p.reload();
  await open();
  await expect(artBed).toBeVisible();
  assert.deepEqual(await geometry(artBed),['27%','20%','17%','26%']);
  const saved=await p.evaluate(({layoutKey})=>({layout:JSON.parse(localStorage.getItem(layoutKey)),garden:JSON.parse(localStorage.getItem('garden-os-guest-data'))}),{layoutKey});
  assert.equal(saved.layout.find(x=>x.id==='garlic').spaceId,'actual-garlic');
  assert.deepEqual(saved.garden,{gardens:[garden],spaces:[space]});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errs,[]);
  await p.close();
 }
 console.log('Desktop and phone: rename, movement, resize, color, original artwork, plan parity, reload, and unchanged garden records all passed.');
}finally{await b.close();}
