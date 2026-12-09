import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
const origin=process.env.GARDEN_URL;
assert.equal(new URL(origin).hostname,'127.0.0.1');
const garden={id:'inline-map-qa',name:'Kitchen Garden',year:2027,location:'Plainfield, IL',hardiness_zone:'5b'};
const plant=(id,name,planted)=>({id,name,variety:'',quantity:2,spacing:12,planted,status:'Planned'});
const make=(id,name,plants,sourceLayoutId)=>({id,garden_id:garden.id,name,type:'Raised Bed',length_feet:8,width_feet:4,notes:JSON.stringify({garden_os:1,notes:'',plants,entries:[],sourceLayoutId}),updated_at:'2026-12-08T00:00:00Z'});
const beds=[
 make('garlic-space','Garlic Bed',[plant('garlic','Garlic','2026-10-17')],'garlic'),
 make('green-pepper-space','Green Pepper Bed',[plant('pepper','Bell Pepper','2027-06-02')],'green-peppers'),
];
const layouts=[{id:'fixture-plan',name:'Kitchen Plan',items:beds.map((bed,i)=>({id:'box-'+i,spaceId:bed.id,kind:'Bed',name:bed.name,x:10+36*i,y:19+i*28,w:28,h:24})),updatedAt:'2026-12-08T00:00:00Z'}];
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 for(const width of [390,1450]){
  const page=await browser.newPage({viewport:{width,height:1024},hasTouch:width===390});
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
  await page.addInitScript(({garden,beds,layouts})=>{
   if(sessionStorage.getItem('inline-map-fixture'))return;
   sessionStorage.setItem('inline-map-fixture','1');
   localStorage.setItem('garden-os-guest-active','true');
   localStorage.setItem('garden-os-guest-warning-seen','true');
   localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[garden],spaces:beds}));
   localStorage.setItem('garden-os-custom-layouts-v1-guest-'+garden.id,JSON.stringify(layouts));
  },{garden,beds,layouts});
  for(const layout of ['original','fixture-plan']){
   await page.goto(origin+'/?view=garden-layout&garden='+garden.id+'&layoutEntry=saved&layoutFrom='+layout);
   await page.getByRole('button',{name:'Bed Replay for Green Pepper Bed',exact:true}).click();
   const panel=page.getByRole('region',{name:'Bed Replay preview for Green Pepper Bed',exact:true});
   await expect(panel).toBeVisible();
   assert.equal(new URL(page.url()).searchParams.has('replay'),false);
   await panel.getByRole('button',{name:'August 2027',exact:true}).click();
   const month=panel.getByRole('slider',{name:'Replay month',exact:true});
   await expect(month).toHaveAttribute('aria-valuetext','August 2027');
   await expect(page.locator('input[type=range]').filter({visible:true}).first()).toHaveAttribute('aria-valuetext','August 2027');
   await page.getByRole('button',{name:'Bed details',exact:true}).click();
   await expect(page.getByRole('button',{name:'Manage plants'})).toBeVisible();
   await page.getByRole('button',{name:'Replay',exact:true}).click();
   await page.getByRole('button',{name:'Open full Bed Replay for Green Pepper Bed',exact:true}).click();
   const full=page.getByRole('region',{name:'Bed Replay for Green Pepper Bed',exact:true});
   await expect(full.getByRole('slider')).toHaveAttribute('aria-valuetext','August 2027');
   await page.reload();
   await full.getByRole('button',{name:/Back to Kitchen Garden/}).click();
   await expect(panel).toBeVisible();
   await expect(month).toHaveAttribute('aria-valuetext','August 2027');
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-guest-data'))),{gardens:[garden],spaces:beds});
  }
  await page.close();
 }
 console.log('Verified selected-bed replay, shared month, details, and full replay return for both maps on phone and desktop.');
}finally{await browser.close();}
