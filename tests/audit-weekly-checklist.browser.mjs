// Run this against an already-running local app and fixture services only.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { buildGrowingTasks, localDay, shiftDay } from '../lib/growing-calendar.ts';
import { isolateBrowserContext } from './helpers/isolated-browser.mjs';

const origin = process.env.GARDEN_URL || 'http://127.0.0.1:3132';
assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'] });
try {
  const context = await browser.newContext({viewport:{width:390,height:850}});
  await isolateBrowserContext(context);
  const today = localDay(), year = Number(today.slice(0,4));
  const plant = {id:'weekly-basil',name:'Basil',variety:'Genovese',category:'Herb',statuses:['Have Seeds'],source:'Fixture',notes:'',year:String(year)};
  const suggested = buildGrowingTasks([plant],year)[0];
  assert.ok(suggested);
  const options = {lastFrost:'05-15',firstFrost:'10-15',plants:{},reminders:[],tasks:{[suggested.id]:{date:today}}};
  const garden = {id:'weekly-garden',name:'Sample garden',year,location:null,hardiness_zone:'5b'};
  const bed = {id:'weekly-bed',garden_id:garden.id,name:'Kitchen bed',type:'Raised Bed',length_feet:4,width_feet:8,depth_feet:null,diameter_inches:null,sun_exposure:'Full Sun',irrigation:null,soil_type:null,updated_at:new Date().toISOString(),notes:JSON.stringify({garden_os:1,notes:'',entries:[],plants:[{id:'weekly-instance',vaultPlantId:plant.id,name:plant.name,variety:plant.variety,quantity:1,spacing:8,planted:'',status:'Planned'}]})};
  await context.addInitScript(({garden,bed,plant,options})=>{
    localStorage.setItem('garden-os-guest-active','true');
    localStorage.setItem('garden-os-guest-warning-seen','true');
    if (!localStorage.getItem('weekly-fixture-seeded')) {
      localStorage.setItem('garden-os-guest-data',JSON.stringify({gardens:[garden],spaces:[bed]}));
      localStorage.setItem('garden-os-plant-vault-guest',JSON.stringify([plant]));
      localStorage.setItem('garden-os-calendar-guest',JSON.stringify(options));
      localStorage.setItem('weekly-fixture-seeded','true');
    }
  },{garden,bed,plant,options});
  const page = await context.newPage();
  const nav = page.getByRole('navigation',{name:'Garden Atelier navigation'});
  const stored = () => page.evaluate(()=>JSON.parse(localStorage.getItem('garden-os-calendar-guest')));
  const next = page.locator('.calendar-focus>summary');
  const weekly = page.getByRole('region',{name:'Today & this week',exact:true});
  await page.goto(origin);
  await page.getByText('Choose something to remember',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Calendar',exact:true}).click();
  await next.click();
  const row = weekly.locator('[data-calendar-weekly-task]').filter({hasText:suggested.title});
  assert.equal(await row.count(),1);
  await row.getByText('Suggestion',{exact:true}).waitFor();
  await row.getByText('Basil · Kitchen bed',{exact:true}).waitFor();
  assert.equal((await stored()).tasks[suggested.id].saved,undefined);
  await row.getByRole('button',{name:/^Save /}).click();
  await row.getByText('Saved task',{exact:true}).waitFor();
  assert.equal((await stored()).tasks[suggested.id].reminderDaysBefore,null);
  await row.getByRole('checkbox',{name:'Complete '+suggested.title,exact:true}).check();
  assert.equal((await stored()).tasks[suggested.id].status,'done');
  await row.getByRole('checkbox',{name:'Complete '+suggested.title,exact:true}).uncheck();
  assert.equal((await stored()).tasks[suggested.id].status,undefined);
  assert.equal(await page.getByRole('heading',{name:/^(Planting guide|My tasks)$/}).count(),0);
  await nav.getByRole('button',{name:'Home',exact:true}).click();
  await page.getByRole('heading',{name:/Welcome to/}).waitFor();
  assert.equal(await page.getByText('Choose something to remember',{exact:true}).count(),0);
  await nav.getByRole('button',{name:'Calendar',exact:true}).click();
  await page.getByRole('button',{name:'+ Add task',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Add a task',exact:true});
  await dialog.getByLabel('Task',{exact:true}).fill('Water seed trays');
  await dialog.getByRole('checkbox',{name:'Remind me',exact:true}).check();
  await dialog.getByLabel('Reminder timing',{exact:true}).selectOption('1');
  await dialog.getByRole('button',{name:'Save task',exact:true}).click();
  const personal = weekly.locator('[data-calendar-weekly-task]').filter({hasText:'Water seed trays'});
  await personal.getByText('Saved task',{exact:true}).waitFor();
  const [original] = (await stored()).reminders;
  await personal.getByRole('button',{name:'Snooze Water seed trays 1 week',exact:true}).click();
  await page.getByText(/Snoozed until/).waitFor();
  assert.equal(await personal.count(),0);
  await page.reload();
  const persisted = await stored();
  assert.deepEqual(persisted.reminders,[original]);
  assert.equal(persisted.tasks[original.id].date,shiftDay(today,7));
  assert.equal(original.reminderDaysBefore,1);
  assert.equal(persisted.tasks[suggested.id].saved,true);
  await page.getByRole('button',{name:'Monthly Calendar',exact:true}).click();
  await page.getByLabel('Calendar month').fill(shiftDay(today,7).slice(0,7));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('PASS mobile weekly checklist: explicit save, verified bed association, Home progress, complete/undo, personal task snooze and reminder preservation.');
} finally { await browser.close(); }
