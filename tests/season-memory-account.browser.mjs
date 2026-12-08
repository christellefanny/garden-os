import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildGrowingTasks} from '../lib/growing-calendar.ts';
const base=process.env.GARDEN_URL;
assert.equal(new URL(base).hostname,'127.0.0.1');
const fixture='http://127.0.0.1:54321';
const owner='a0a0a0a0-0000-4000-8000-000000000001';
const other='a0a0a0a0-0000-4000-8000-000000000002';
const batch='bbabbbbb-0000-4000-8000-000000000001';
const photoKey='garden-os-photo-entry-'+owner+'-'+batch;
const date='2027-08-13';
const paths=[owner+'/'+batch+'/1.jpg',owner+'/'+batch+'/2.jpg'];
const plants=['Garden Keep crop','Garden Move crop','Garden Leave crop'].map((name,i)=>({id:'plant-'+i,name,variety:'',category:'Vegetable',quantity:2,spacing:12,planted:'2027-06-02',status:'Growing'}));
const garden={id:'season-test-garden',user_id:owner,name:'Season Test Garden',year:2027,location:'Plainfield, IL',hardiness_zone:'5b'};
const garden2={...garden,id:'other-test-garden',user_id:other,name:'Other Test Garden'};
const bed={id:'season-test-bed',garden_id:garden.id,name:'Review Bed',type:'Raised Bed',length_feet:8,width_feet:4,depth_feet:1,diameter_inches:null,notes:JSON.stringify({garden_os:1,notes:'Original garden notes',plants,entries:[]}),updated_at:'2027-07-01T00:00:00Z'};
const vault=[{id:'saved-tomato',name:'Tomato',variety:'Roma',category:'Vegetable',statuses:['Growing Now'],year:'2027',notes:''}];
const cal={lastFrost:'05-15',firstFrost:'10-15',tasks:{},plants:{'saved-tomato':{included:true}},reminders:[{id:'custom-check',plantId:'saved-tomato',title:'Check soil',date:'2027-07-01'}]};
const thirdPartyPath=other+'/'+batch+'/3.jpg';
const info=(name)=>({name,description:'Synthetic test image',date,category:'My Garden',folderId:''});
const value={id:owner+':'+batch,kind:'entry',gardenId:garden.id,spaceId:bed.id,date,category:'My Garden',caption:'',plant:'',bed:bed.name,cloudPaths:paths,photoDetails:{'0':info('First photo'),'1':info('Second photo')}};
const records=[
 {user_id:owner,key:photoKey,version:1,value},
 {user_id:other,key:'garden-os-photo-entry-'+other+'-'+batch,version:1,value:{...value,id:other+':'+batch,gardenId:garden2.id,spaceId:undefined,cloudPaths:[thirdPartyPath],photoDetails:{'0':info('Other account photo')}}},
 {user_id:owner,key:'garden-os-plant-vault-'+owner,version:1,value:vault},
 {user_id:owner,key:'garden-os-calendar-'+owner,version:1,value:cal},
];
const seed=await fetch(fixture+'/control/season-seed',{method:'POST',body:JSON.stringify({gardens:[garden,garden2],spaces:[bed,{...bed,id:'empty-photo-bed',name:'Empty Photo Bed'}],syncedState:records,photos:await Promise.all([...paths,thirdPartyPath].map(async(path,i)=>({path,base64:(await readFile('public/email/'+['tomato','zinnia','garlic'][i]+'.jpg')).toString('base64')})))})});
assert.ok(seed.ok);
const before=buildGrowingTasks(vault,2027,cal);
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
let ownerSession;
async function open(email){
 const ctx=await b.newContext({viewport:{width:390,height:900}});
 await ctx.route('**/*',r=>[base,fixture].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
 const p=await ctx.newPage();
 await p.goto(base);
 p.setDefaultTimeout(12000);
 if(!(await p.getByLabel('Email',{exact:true}).isVisible()))await p.getByRole('button',{name:'Already have an account?',exact:true}).click();
 await p.getByLabel('Email',{exact:true}).fill(email);
 await p.getByLabel('Password',{exact:true}).fill('fixture-password');
 await p.getByRole('button',{name:'Open my garden',exact:true}).click();
 await p.locator('.modern-dashboard').waitFor();
 return {ctx,p};
}
async function memory(p,bedName=bed.name){
 await p.goto(base+'/?view=my-gardens&garden='+garden.id);
 await p.getByRole('button',{name:`${bedName}`,exact:true}).click();
 await p.getByRole('dialog',{name:bedName,exact:true}).getByRole('button',{name:'Bed Replay',exact:true}).click();
 const d=p.getByRole('region',{name:'Bed Replay for '+bedName,exact:true});
 await d.getByRole('button',{name:'August',exact:true}).click();
 return d.getByRole('region',{name:'What happened here?'});
}
async function session(p){return p.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith('-auth-token')).map(k=>JSON.parse(localStorage.getItem(k)).access_token)[0]);}
async function writePhoto(value,version){
 const r=await fetch(base+'/api/photos',{method:'PUT',headers:{Authorization:'Bearer '+ownerSession,'Content-Type':'application/json'},body:JSON.stringify({version,value})});
 assert.equal(r.status,200,await r.text());
}
try{
 const first=await b.newContext({viewport:{width:390,height:900}});
 await first.route('**/*',r=>[base,fixture].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
 const landing=await first.newPage(),errors=[];
 landing.on('pageerror',e=>errors.push(e.message));
 await landing.goto(base);
 await landing.getByRole('link',{name:'Try the sample Bed Replay',exact:true}).click();
 await expect(async () => {
  await landing.getByRole('button',{name:'August',exact:true}).click();
  await expect(landing.getByRole('slider',{name:'Replay month'})).toHaveAttribute('aria-valuetext','August',{timeout:500});
 }).toPass({timeout:8000});
 await landing.getByRole('button',{name:/Open photo pin: August tomato harvest/}).waitFor();
 assert.deepEqual(errors,[]);
 await first.close();
 const a=await open('garden@example.test');
 ownerSession=await session(a.p);assert.ok(ownerSession);
 const empty=await memory(a.p,'Empty Photo Bed');
 const noPhotos=empty.getByRole('link',{name:'try the sample Bed Replay',exact:true});
 await noPhotos.waitFor();
 await noPhotos.click();
 await a.p.getByRole('heading',{name:'Season-to-Season Memory',exact:true}).waitFor();
 const m=await memory(a.p);
 await m.getByText('Second photo · '+date,{exact:true}).waitFor({state:'attached'});
 assert.equal(await m.getByText(/Other account photo/).count(),0);
 await m.getByLabel('Photo Journal photo').selectOption({label:'Second photo · '+date});
 await m.getByLabel('Related plant').selectOption('plant-0');
 await m.getByRole('button',{name:'Save photo pin'}).click();
 await m.getByText('Photo pin saved.').waitFor();
 await m.getByRole('button',{name:/Next year’s blueprint/}).click();
 assert.equal(await m.getByLabel('Decision for Garden Keep crop').inputValue(),'keep');
 await m.getByLabel('Decision for Garden Move crop').selectOption('move');
 await m.getByRole('button',{name:'Build 2028 draft'}).click();
 const save=m.getByRole('button',{name:'Save as 2028 bed draft',exact:true});
 await save.click();await m.getByText(/^Private bed draft saved/).waitFor();
 await save.click();await m.getByText(/^Private bed draft saved/).waitFor();
 const state=async()=>await (await fetch(fixture+'/control/state')).json();
 const all=await state();
 const drafts=all.syncedState.filter(r=>r.key.includes('bed-draft'));
 assert.equal(drafts.length,1);assert.equal(drafts[0].version,1);
 assert.deepEqual(drafts[0].value.plants.map(p=>[p.name,p.planted,p.status]),[['Garden Keep crop','','Planned']]);
 assert.ok(!JSON.stringify(drafts[0].value).includes('cloudPaths'));
 assert.deepEqual(all.gardens,[garden,garden2]);
 const notes=JSON.parse(all.spaces[0].notes);
 assert.deepEqual(notes.plants,plants);assert.equal(notes.notes,'Original garden notes');assert.equal(notes.seasonPins[0].outcome,'Thrived');
 assert.doesNotMatch(notes.seasonPins[0].photo,/https?:|\/|token/);
 const savedVault=all.syncedState.find(r=>r.key==='garden-os-plant-vault-'+owner).value;
 const savedCal=all.syncedState.find(r=>r.key==='garden-os-calendar-'+owner).value;
 assert.deepEqual(savedVault,vault);assert.deepEqual(savedCal,cal);
 assert.deepEqual(buildGrowingTasks(savedVault,2027,savedCal),before);
 const draftUrl=base+'/api/bed-drafts?garden='+garden.id+'&space='+bed.id+'&year=2028';
 for(const ids of [['plant-1'],['foreign-plant']]){
  const conflict=await fetch(draftUrl,{method:'PUT',headers:{Authorization:'Bearer '+ownerSession},body:JSON.stringify({ids,version:0})});
  assert.equal(conflict.status,409,await conflict.text());
 }
 assert.deepEqual((await state()).syncedState.filter(r=>r.key.includes('bed-draft')),drafts);

 await writePhoto({...value,cloudPaths:[paths[1]],photoDetails:{'0':info('Second photo')}},1);
 await a.ctx.close();
 const a2=await open('garden@example.test'),m2=await memory(a2.p);
 const correct=m2.getByRole('button',{name:/Open photo pin: Second photo · Thrived/});
 await correct.click();
 await m2.getByRole('img',{name:'Second photo'}).evaluate(im=>im.decode());
 await m2.getByRole('button',{name:/Next year’s blueprint/}).click();
 await m2.getByRole('article',{name:'Saved 2028 bed draft'}).getByText(/Garden Keep crop/).waitFor();
 assert.notEqual(await m2.getByLabel('Decision for Garden Keep crop').evaluate(e=>getComputedStyle(e).backgroundImage),'none');
 // Browsing the next year cannot retarget the original bed’s pin or draft.
 const yearPicker=a2.p.getByLabel('Replay year');
 const requests=[];
 const track=req=>{
  const url=new URL(req.url());
  if(url.pathname==='/api/bed-drafts') requests.push(url.searchParams.get('year'));
 };
 a2.p.on('request',track);
 await yearPicker.selectOption('2028');
 await a2.p.getByText('August 2028',{exact:true}).waitFor();
 assert.equal(await m2.count(),0);
 assert.equal(await a2.p.getByRole('button',{name:/Next year’s blueprint/}).count(),0);
 await yearPicker.selectOption('2027');
 await a2.p.getByText('August 2027',{exact:true}).waitFor();
 await a2.p.getByRole('button',{name:'May',exact:true}).click();
 assert.equal(await correct.count(),0);
 await m2.getByLabel(/Show all months/).check();
 await correct.waitFor();
 await m2.getByRole('button',{name:/Next year’s blueprint/}).click();
 await m2.getByRole('article',{name:'Saved 2028 bed draft'}).getByText(/Garden Keep crop/).waitFor();
 assert.ok(requests.length>0 && requests.every(year=>year==='2028'),JSON.stringify(requests));
 assert.deepEqual((await state()).syncedState.filter(row=>row.key.includes('bed-draft')),drafts);
 a2.p.off('request',track);

 const cdp=await a2.ctx.newCDPSession(a2.p);
 await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 await a2.p.reload();
 const ml=await memory(a2.p);
 await ml.getByRole('button',{name:/Next year’s blueprint/}).click();
 await ml.getByRole('article',{name:'Saved 2028 bed draft'}).getByText(/Garden Keep crop/).waitFor();
 if(process.env.SCREENSHOT)await ml.screenshot({path:process.env.SCREENSHOT});
 await a2.ctx.close();
 await writePhoto({id:value.id,kind:'entry',gardenId:garden.id,spaceId:bed.id,deleted:true},2);
 const a3=await open('garden@example.test'),m3=await memory(a3.p);
 await m3.getByRole('button',{name:/Open photo pin: Missing photo · Thrived/}).click();
 await m3.getByText(/Photo unavailable/).waitFor();
 await a3.ctx.close();
 const o=await open('other@example.test');
 await o.p.goto(base+'/?view=my-gardens&garden='+garden2.id);
 await o.p.getByText('A little space. A lot of possibility.').waitFor();
 await o.p.getByRole('link',{name:'Try the sample Bed Replay',exact:true}).click();
 await o.p.getByRole('heading',{name:'Season-to-Season Memory',exact:true}).waitFor();
 const otherToken=await session(o.p);assert.notEqual(otherToken,ownerSession);
 for(const [url,opts] of [
  ['/api/bed-drafts?garden='+garden.id+'&space='+bed.id+'&year=2028',{}],
  ['/api/bed-drafts?garden='+garden.id+'&space='+bed.id+'&year=2028',{method:'PUT',body:JSON.stringify({ids:['plant-0'],version:0})}],
  ['/api/photos?memoryGarden='+garden.id+'&memorySpace='+bed.id,{}],
 ]){
  const bad=await fetch(base+url,{...opts,headers:{Authorization:'Bearer '+otherToken}});
  assert.equal(bad.status,404,await bad.text());
 }
 assert.equal((await fetch(base+'/api/bed-drafts')).status,401);
 console.log('Signed-out/empty bed/photo fallbacks and cache-disabled refresh passed. Signed-in isolated fixture passed: cloud draft survives reload, is idempotent and Keep-only; two-account isolation; correct private image after sibling deletion/cold sync; missing photo retains outcome; original garden, Vault, Calendar and reminders unchanged.');
}finally{await b.close();}
