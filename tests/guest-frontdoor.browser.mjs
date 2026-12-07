import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const host=process.env.GARDEN_URL||'http://127.0.0.1:3138', db='http://127.0.0.1:54321';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',r=>[host,db].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  await page.goto(width===390 ? host+'/?view=settings&garden=old-account-garden&brief=weekly&utm_source=test' : host);
  const cta=page.getByRole('button',{name:'Try it as a guest',exact:true});
  await cta.waitFor();
  const link=page.getByRole('link',{name:'See the planner preview',exact:true});
  await link.focus();
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash,'#planner-preview');
  const preview=page.getByRole('region',{name:'See what you can plan',exact:true});
  const diagram=preview.getByRole('img',{name:/tomatoes and basil in an eight by four foot bed/i});
  await diagram.waitFor();
  assert.equal(await diagram.locator('text').filter({hasText:/^Tomatoes$/}).count(),1);
  assert.equal(await diagram.locator('text').filter({hasText:/^Basil$/}).count(),1);
  const previewCta=preview.getByRole('button',{name:'Try it with your own garden',exact:true});
  await previewCta.waitFor();
  await preview.getByRole('list',{name:'Example spring garden schedule'}).waitFor();
  assert.ok(await preview.getByText('Estimated last spring frost',{exact:true}).isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('garden-os-guest-active')),null);
  if(width===390){
   await previewCta.focus();
   await page.keyboard.press('Enter');
   await page.getByRole('button',{name:'Continue as guest',exact:true}).click();
   await page.getByRole('heading',{name:'What to Plant Now',exact:true}).waitFor();
   assert.equal(await page.getByRole('heading',{name:'Garden account',exact:true}).count(),0);
   const entered = new URL(page.url());
   for (const key of ['view','garden','brief']) assert.equal(entered.searchParams.has(key),false);
   assert.equal(entered.searchParams.get('utm_source'),'test');
   assert.equal(entered.hash,'');
   assert.equal(await preview.count(),0);
   const nav=page.getByRole('navigation',{name:'Garden Atelier navigation'});
   await nav.getByRole('button',{name:'Calendar',exact:true}).click();
   await page.reload();
   assert.equal(new URL(page.url()).searchParams.get('view'),'calendar','active guest deep links still survive reload');
   const empty=page.getByRole('region',{name:'Weekly garden priorities',exact:true});
   await empty.getByText(/Guest briefings don’t include live weather/).waitFor();
   assert.equal(await page.getByRole('button',{name:/Read this week/}).count(),0);
   await empty.getByRole('button',{name:'Set location & add a plant →',exact:true}).click();
   const wizard=page.getByRole('dialog',{name:'Create your garden',exact:true});
   await wizard.getByRole('heading',{name:'Name your garden',exact:true}).waitFor();
   assert.equal(await wizard.locator('[aria-current=step]').textContent(),'1. Garden');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-guest-data')||'{"gardens":[]}').gardens.length),0);
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Landing preview works at 320, 390 and 1280px without account or storage writes; old Settings URLs are cleared only on new guest entry; active guest Calendar and setup still work.');
}finally{await browser.close();}
