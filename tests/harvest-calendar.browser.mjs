import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const host=process.env.GARDEN_URL;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const key='garden-os-calendar-guest';
try {
  for (const active of [true,false]) {
    const page=await browser.newPage({viewport:{width:active?390:1280,height:950}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>[host,'http://127.0.0.1:54321'].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
    await page.addInitScript(({active,key})=>{
      if (sessionStorage.getItem('test-initialized')) return;
      sessionStorage.setItem('test-initialized','true');
      if (active) localStorage.setItem('garden-os-guest-active','true');
      localStorage.setItem('garden-os-guest-warning-seen','true');
      localStorage.setItem('garden-atelier-guest-planting-location-v1',JSON.stringify({version:1,zip:'60544',place:'Plainfield, IL',zone:'5b',timezone:'America/Chicago',lastSpringFrost:'04-27',firstFallFrost:'10-10',meanHigh:Array(12).fill(65),meanLow:Array(12).fill(45),years:15,startYear:2010,endYear:2024,frostYears:15,forecast:[],resolvedAt:'2026-12-07T00:00:00.000Z'}));
      localStorage.setItem(key,JSON.stringify({lastFrost:'04-27',firstFrost:'10-10',plants:{},tasks:{},reminders:[]}));
    },{active,key});
    await page.goto(host+'/harvest-bloom');
    const row=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Amish Paste tomato',exact:true})});
    await row.getByText('Mar 23–Apr 13',{exact:false}).waitFor();
    for(const txt of ['Frost risk','Transplant','Harvest']) assert.equal(await row.getByText(txt,{exact:true}).isVisible(),true);
    await row.getByRole('button',{name:'Add to Calendar'}).click();
    const picker=page.getByRole('dialog',{name:/Add to Calendar: Amish Paste/});
    await picker.getByLabel('Milestone').selectOption('indoors');
    await picker.getByRole('link',{name:'Continue to Calendar'}).click();
    if (!active) await page.getByRole('button',{name:'Try it as a guest'}).click();
    const task=page.getByRole('dialog',{name:'Add a task',exact:true});
    await task.waitFor();
    assert.equal(await task.getByLabel('Task',{exact:true}).inputValue(),'Start indoors: Amish Paste tomato');
    assert.equal(await task.getByLabel('Due date').inputValue(),'2027-03-23');
    assert.equal(await task.getByLabel('Remind me').isChecked(),false);
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).reminders.length,key),0);
    if (active) {
      await task.getByLabel('Due date').fill('2027-03-25');
      await task.getByRole('button',{name:'Save task'}).click();
      assert.equal(await page.getByRole('status').getByText(/Task saved/).isVisible(),true);
      const [saved] = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).reminders,key);
      assert.equal(saved.date,'2027-03-25');assert.equal(saved.title,'Start indoors: Amish Paste tomato');
      assert.equal(saved.reminderDaysBefore,null);
      await page.reload();
      await page.getByRole('navigation',{name:'Garden Atelier navigation'}).waitFor();
      assert.equal(await page.getByRole('dialog',{name:'Add a task'}).count(),0);
    } else {
      await task.getByRole('button',{name:'Cancel'}).click();
      assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).reminders.length,key),0);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Calendar chooser, fresh guest entry, real local save, cancel, and no automatic reminders verified.');
} finally {await browser.close()}
