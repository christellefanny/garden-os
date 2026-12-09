import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';

const origin=process.env.GARDEN_URL;
assert.equal(new URL(origin).hostname,'127.0.0.1');
const garden={id:'navigation-kitchen',name:'Kitchen Garden',year:2027,location:'Plainfield, IL',hardiness_zone:'5b'};
const other={...garden,id:'navigation-front',name:'Front Garden'};
const space=(id,name,garden_id,sourceLayoutId)=>({id,name,garden_id,type:'Raised Bed',length_feet:8,width_feet:4,updated_at:'2026-12-08T00:00:00Z',notes:JSON.stringify({garden_os:1,notes:'',plants:[],entries:[],sourceLayoutId})});
const spaces=[space('pepper1','Upper pepper',garden.id),space('pepper2','Lower pepper',garden.id),space('okra','Okra Bed',garden.id,'okra'),space('front','Front bed',other.id)];
const shape=(id,spaceId,name,x)=>({id,spaceId,name,kind:'Bed',x,y:20,w:30,h:30});
const mainDesign={id:'kitchen-2027',name:'Kitchen plan',items:[shape('shape-one','pepper1','Top pepper in plan',10),shape('shape-two','pepper2','Bottom pepper in plan',50)]};
const otherDesign={id:'front-2027',name:'Front plan',items:[shape('shape-front','front','Front plot',20)]};
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1450,height:1000}});
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
 await page.addInitScript(({garden,other,spaces,mainDesign,otherDesign})=>{
  if(sessionStorage.getItem('test-layout-bridge'))return;
  sessionStorage.setItem('test-layout-bridge','1');
  localStorage.setItem('garden-os-guest-active','true');
  localStorage.setItem('garden-os-guest-warning-seen','true');
  localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[garden,other],spaces}));
  localStorage.setItem('garden-os-custom-layouts-v1-guest-'+garden.id,JSON.stringify([mainDesign]));
  localStorage.setItem('garden-os-custom-layouts-v1-guest-'+other.id,JSON.stringify([otherDesign]));
  localStorage.setItem('garden-os-layout-selection-guest-'+garden.id,mainDesign.id);
 },{garden,other,spaces,mainDesign,otherDesign});
 await page.goto(origin+'/?view=my-gardens&garden='+garden.id);
 await page.getByRole('button',{name:'View / Edit Layout',exact:true}).click();
 await expect(page.getByRole('heading',{name:'My Layouts',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Kitchen plan',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Front plan',exact:true})).toHaveCount(0);
 await page.reload();
 await expect(page.getByRole('heading',{name:'My Layouts',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Back to Kitchen Garden/}).click();
 await expect(page.getByRole('heading',{name:'Growing Spaces',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Show Lower pepper on layout',exact:true}).click();
 assert.equal(new URL(page.url()).searchParams.get('layoutItem'),'shape-two');
 await expect(page.getByText('Bottom pepper in plan').first()).toBeVisible();
 await page.getByRole('button',{name:/Back to Kitchen Garden/}).click();
 await page.getByRole('button',{name:'Show Okra Bed on layout',exact:true}).click();
 assert.equal(new URL(page.url()).searchParams.get('layoutTarget'),'original');
 assert.equal(new URL(page.url()).searchParams.get('layoutItem'),'okra');
 await expect(page.getByRole('heading',{name:'Okra',exact:true}).last()).toBeVisible();
 await page.getByRole('button',{name:/Back to Kitchen Garden/}).click();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-guest-data'))),{gardens:[garden,other],spaces});
 console.log('Garden → scoped My Layouts → refresh → exact original/custom bed → same garden passed.');
}finally{await browser.close();}
