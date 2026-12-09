import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';

const origin=process.env.GARDEN_URL;
assert.equal(new URL(origin).hostname,'127.0.0.1');
const garden={id:'replay-garden-all',name:'Kitchen Garden',year:2027,location:'Plainfield, IL',hardiness_zone:'5b'};
const otherGarden={...garden,id:'not-this-garden',name:'Other Garden'};
const plant=(id,name,planted,cleared,seasonYear)=>({id,name,variety:'',quantity:2,spacing:12,planted,cleared,seasonYear,status:'Growing'});
const make=(id,name,plants)=>({id,garden_id:garden.id,name,type:'Raised Bed',length_feet:8,width_feet:4,notes:JSON.stringify({garden_os:1,notes:'',plants,entries:[]}),updated_at:'2026-12-08T00:00:00Z'});
const allBeds=[
 make('tomato-bed','Tomato Bed',[plant('one','Tomato','2027-05-29')]),
 make('garlic-bed','Garlic Bed',[plant('two','Garlic','2026-10-17','2027-07-18',2027)]),
 make('herb-bed','Herb Bed',[plant('three','Basil','2027-06-05')]),
 make('empty-bed','Flower Bed',[]),
];
const beds=[...allBeds,{...make('other-bed','Other garden bed',[]),garden_id:otherGarden.id}];
const items=allBeds.slice(0,3).map((bed,i)=>({id:'layout-'+i,spaceId:bed.id,kind:'Bed',name:bed.name,x:10+27*i,y:19+(i%2)*35,w:21,h:24}));
const layout=[{id:'kitchen-plan',name:'Kitchen Garden Plan',items:[...items,{id:'unlinked',kind:'Bed',name:'Future Pepper Bed',x:76,y:64,w:20,h:21}]}];
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 for(const width of [390,1100,1450]){
  const page=await browser.newPage({viewport:{width,height:1000},hasTouch:width===390});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
  await page.addInitScript(({garden,otherGarden,beds,layout})=>{
   if(sessionStorage.getItem('fixture-replay-garden'))return;
   sessionStorage.setItem('fixture-replay-garden','1');
   localStorage.setItem('garden-os-guest-active','true');
   localStorage.setItem('garden-os-guest-warning-seen','true');
   localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[garden,otherGarden],spaces:beds}));
   localStorage.setItem('garden-os-custom-layouts-v1-guest-'+garden.id,JSON.stringify(layout));
  },{garden,otherGarden,beds,layout});

  await page.goto(origin+'/?view=my-gardens&garden='+garden.id);
  const nav=page.getByRole('navigation',{name:'Garden Atelier navigation'}).filter({visible:true});
  await expect(nav).toBeVisible();
  await expect(page.getByRole('button',{name:'Garden Replay',exact:true})).toHaveCount(0);
  const inline=(name)=>page.getByRole('region',{name:'Bed Replay preview for '+name,exact:true});
  const garlic=inline('Garlic Bed');
  const tomato=inline('Tomato Bed');
  await expect(tomato).toBeVisible();
  await expect(garlic).toBeVisible();
  await expect(inline('Flower Bed').getByText('Add a plant to start this bed’s replay.')).toBeVisible();
  const columns=await page.locator('.growing-space-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);
  assert.equal(columns,width===390?1:width===1100?2:3);
  const palette=async()=>garlic.evaluate(e=>{const card=e.closest('article');return [card.dataset.growingSeason,getComputedStyle(card).backgroundColor]});
  const skins=[];
  await garlic.getByRole('combobox',{name:'Replay year'}).selectOption('2026');
  await garlic.getByRole('button',{name:'October 2026',exact:true}).click();
  skins.push(await palette());
  await expect(garlic.getByRole('slider')).toHaveAttribute('aria-valuetext','October 2026');
  await garlic.getByRole('slider').press('ArrowRight');
  await garlic.getByRole('slider').press('ArrowRight');
  await garlic.getByRole('slider').press('ArrowRight');
  await expect(garlic.getByRole('slider')).toHaveAttribute('aria-valuetext','January 2027');
  skins.push(await palette());
  await garlic.getByRole('button',{name:'April 2027',exact:true}).click();
  skins.push(await palette());
  await garlic.getByRole('button',{name:'July 2027',exact:true}).click();
  skins.push(await palette());
  assert.deepEqual(skins.map(x=>x[0]),['fall','winter','spring','summer']);
  assert.equal(new Set(skins.map(x=>x[1])).size,4);
  await expect(tomato.getByRole('slider')).not.toHaveAttribute('aria-valuetext','July 2027');
  await garlic.getByRole('button',{name:'Photos & next year’s blueprint'}).click();
  await expect(garlic.getByRole('button',{name:'Next year’s blueprint',exact:true})).toBeVisible();
  await garlic.getByRole('button',{name:'Hide photos & blueprint'}).click();
  await tomato.getByRole('button',{name:'August 2027',exact:true}).click();
  await page.getByRole('button',{name:'Open full Bed Replay for Tomato Bed',exact:true}).click();
  const tomatoes=page.getByRole('region',{name:'Bed Replay for Tomato Bed',exact:true});
  await expect(tomatoes.getByRole('heading',{name:'Tomato Bed',exact:true})).toBeVisible();
  await expect(nav).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(tomatoes.getByRole('slider',{name:'Replay month',exact:true})).toHaveAttribute('aria-valuetext','August');
  await expect(tomatoes.getByRole('list',{name:'Plant groups in this bed'}).getByRole('heading',{name:'Tomato',exact:true})).toBeVisible();
  await expect(tomatoes.getByRole('heading',{name:'Garlic',exact:true})).toHaveCount(0);
  if(width===1450&&process.env.BED_REPLAY_PAGE_PREVIEW) await page.screenshot({path:process.env.BED_REPLAY_PAGE_PREVIEW,style:'nextjs-portal{display:none!important}'});
  await tomatoes.getByRole('button',{name:'September',exact:true}).click();
  await page.reload();
  await expect(tomatoes.getByRole('slider',{name:'Replay month',exact:true})).toHaveAttribute('aria-valuetext','September');
  await tomatoes.getByRole('button',{name:/Back to Kitchen Garden/}).click();
  await expect(page.getByRole('button',{name:'Open full Bed Replay for Garlic Bed',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Garden Replay',exact:true})).toHaveCount(0);
  await page.goBack();
  await expect(tomatoes).toBeVisible();
  await expect(tomatoes.getByRole('slider',{name:'Replay month',exact:true})).toHaveAttribute('aria-valuetext','September');
  await page.goto(origin+'/?view=my-gardens&garden='+garden.id+'&replay=1&month=8');
  await expect(page.getByRole('button',{name:'Open full Bed Replay for Tomato Bed',exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Garden Replay',exact:true})).toHaveCount(0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-guest-data'))),{gardens:[garden,otherGarden],spaces:beds});
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Inline card replay, three responsive columns, four seasonal palettes, full replay, and bookmarks verified.');
}finally{await browser.close();}
