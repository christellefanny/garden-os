import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const host=process.env.GARDEN_URL||"http://127.0.0.1:3132";
const fixture=process.env.GARDEN_SUPABASE_FIXTURE||"http://127.0.0.1:54321";
const uid="a0a0a0a0-0000-4000-8000-000000000001";
const climate={version:1,zip:"60544",place:"Plainfield, IL",zone:"5b",timezone:"America/Chicago",lastSpringFrost:"05-02",firstFallFrost:"10-08",meanHigh:Array(12).fill(60),meanLow:Array(12).fill(40),years:15,startYear:2010,endYear:2024,frostYears:15,forecast:[],resolvedAt:new Date().toISOString()};
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
  for (const guest of [true,false]) {
    const page=await browser.newPage({viewport:guest?{width:390,height:844}:{width:1240,height:900}});
    await page.route("**/*",route=>[host,fixture].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
    const id=guest?"guest":uid;
    await page.addInitScript(({id,guest})=>{
      if(!localStorage.getItem("onboarding-fixture-ready")){
        localStorage.setItem("onboarding-fixture-ready","1");
        localStorage.setItem(`garden-os-calendar-${id}`,JSON.stringify({lastFrost:"04-29",firstFrost:"10-11",plants:{},tasks:{},reminders:[{id:"custom|retained",plantId:"",title:"Order labels",date:"2027-03-01",reminderDaysBefore:0}]}));
      }
      if(guest){
        const original=Storage.prototype.setItem;
        window.rejectNextCalendarWrite=()=>{Storage.prototype.setItem=function(key,value){
          if(key==="garden-os-calendar-guest"){
            Storage.prototype.setItem=original;
            throw new Error("Fixture blocks exactly one Calendar save");
          }
          return original.call(this,key,value);
        }};
      }
    },{id,guest});
    let lookups=0;
    await page.route("**/api/planting-location",async route=>{
      lookups++;
      assert.equal(route.request().postDataJSON().zip,"60544");
      await route.fulfill({json:climate});
    });
    await page.goto(host);
    if(guest){
      await page.getByRole("button",{name:"Try it as a guest",exact:true}).click();
      await page.getByRole("button",{name:"Continue as guest",exact:true}).click();
    }else{
      if(!(await page.getByLabel("Email",{exact:true}).isVisible())) await page.getByRole("button",{name:"Already have an account?",exact:true}).click();
      await page.getByLabel("Email",{exact:true}).fill("garden@example.test");
      await page.getByLabel("Password",{exact:true}).fill("fixture-password");
      await page.getByRole("button",{name:"Open my garden",exact:true}).click();
    }
    await page.getByRole("navigation",{name:"Garden Atelier navigation"}).getByRole("button",{name:"My Gardens",exact:true}).click();
    const dialog=page.getByRole("dialog",{name:"Create your garden"});
    await page.getByRole("button",{name:"+ New Garden",exact:true}).click();
    await dialog.getByLabel("Garden Name",{exact:true}).fill(guest?"Guest guided fixture":"Account guided fixture");
    await dialog.getByLabel("ZIP code or city (optional)",{exact:true}).fill("60544");
    await dialog.getByRole("button",{name:"Find my growing zone",exact:true}).click();
    await dialog.getByText(/Plainfield, IL · Zone 5B/).waitFor();
    assert.equal(lookups,1);
    await dialog.getByRole("button",{name:"Next: Add a growing space",exact:true}).click();
    await dialog.getByRole("button",{name:"In-ground Bed",exact:true}).click();
    assert.equal(await dialog.getByLabel("Width (feet)",{exact:true}).inputValue(),"10");
    await dialog.getByLabel("Space name (optional)",{exact:true}).fill("Kitchen plot");
    await dialog.getByRole("button",{name:"Next: Pick your plants",exact:true}).click();
    await dialog.getByRole("button",{name:/^Tomato/}).click();
    await dialog.getByRole("searchbox",{name:"Search plants",exact:true}).fill("parsley");
    await dialog.getByRole("button",{name:/^Parsley/}).click();
    await dialog.getByText(/2 plants selected/).waitFor();
    if(guest) {
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("garden-os-guest-data")||'{"gardens":[],"spaces":[]}').gardens),[]);
      await page.evaluate(()=>window.rejectNextCalendarWrite());
    }
    await dialog.getByRole("button",{name:"Save and open my garden",exact:true}).click();
    if(guest) {
      await dialog.getByRole("button",{name:"Retry saving this setup",exact:true}).click();
    }
    await page.getByRole("heading",{name:guest?"Guest guided fixture":"Account guided fixture",exact:true}).waitFor();
    const records=guest ? await page.evaluate(()=>JSON.parse(localStorage.getItem("garden-os-guest-data"))) : await fetch(fixture+"/control/state").then(r=>{if(!r.ok)throw Error("Fixture outcome endpoint: "+r.status);return r.json()});
    const gardens=records.gardens.filter(g=>g.name===(guest?"Guest guided fixture":"Account guided fixture"));
    assert.equal(gardens.length,1);
    assert.equal(gardens[0].hardiness_zone,"5b");
    const spaces=records.spaces.filter(s=>s.garden_id===gardens[0].id);
    assert.equal(spaces.length,1);
    const plants=JSON.parse(spaces[0].notes).plants;
    assert.deepEqual(plants.map(p=>p.name).sort(),["Parsley","Tomato"]);
    assert.ok(plants.every(p=>p.status==="Planned"));
    const calendar=await page.evaluate(user=>JSON.parse(localStorage.getItem(`garden-os-calendar-${user}`)),id);
    assert.equal(calendar.lastFrost,"04-29");
    assert.equal(calendar.reminders.length,1);
    assert.equal(calendar.reminders[0].title,"Order labels");
    await page.close();
  }
  console.log("Guided onboarding verified at phone and desktop widths, one ZIP lookup, no writes before final, retry idempotence, planned plants, and no new reminders.");
}finally{await browser.close()}
