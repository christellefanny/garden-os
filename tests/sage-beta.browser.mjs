import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const host=process.env.GARDEN_URL || 'http://127.0.0.1:3118';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
try{
  for(const width of [320,390,1100]){
    const page=await browser.newPage({viewport:{width,height:860},deviceScaleFactor:2});
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    let count=0;
    await page.route('**/*',async route=>{
      const request=route.request(),target=new URL(request.url());
      if(target.origin!==host)return route.abort();
      if(target.pathname==='/api/sage'){
        assert.equal(request.method(),'POST');
        const body=request.postDataJSON();
        assert.equal(body.zone,'5b');assert.equal(body.messages.at(-1).content,'What can I plant in March?');
        assert.equal(request.headers().authorization,undefined);
        assert.deepEqual(Object.keys(body).sort(),['messages','zone']);
        count++;
        return count===1 ? route.fulfill({status:429,json:{error:'Example daily limit reached.'}}) : route.fulfill({json:{answer:'Demo answer: In zone 5b, March can be a good time to start some seeds indoors. Check your local last spring frost date and each packet before choosing a sowing day.'}});
      }
      return target.pathname.startsWith('/api/') ? route.abort() : route.continue();
    });
    await page.addInitScript(() => localStorage.setItem('garden-os-season', 'spring'));
    await page.goto(host+'/harvest-bloom');
    await page.getByRole('heading',{name:'Harvest & Bloom Guide'}).waitFor();
    const contact=page.getByRole('link',{name:'Contact Us',exact:true});
    assert.equal(await contact.getAttribute('href'),'/contact');
    const button=page.getByRole('button',{name:'Ask Sage',exact:true});
    await button.click();
    const dlg=page.getByRole('dialog',{name:'Ask Sage'});
    await dlg.waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await dlg.getByLabel('USDA zone').fill('5b');
    await dlg.getByRole('button',{name:'What can I plant in March?'}).click();
    const question=dlg.getByRole('textbox',{name:'Your question'});
    assert.equal(await question.inputValue(),'What can I plant in March?');
    await dlg.getByRole('button',{name:'Send question'}).click();
    await dlg.getByText('Example daily limit reached.').waitFor();
    assert.equal(await question.inputValue(),'What can I plant in March?');
    await dlg.getByRole('button',{name:'Send question'}).click();
    await dlg.getByRole('log').getByText('Demo answer:',{exact:false}).waitFor();
    assert.equal(await question.inputValue(),'');
    assert.equal(count,2);
    if(width===390 && process.env.GARDEN_SAGE_SCREENSHOT)await page.screenshot({path:process.env.GARDEN_SAGE_SCREENSHOT,style:'nextjs-portal{display:none!important}'});
    await page.keyboard.press('Escape');
    await dlg.waitFor({state:'hidden'});
    assert.equal(await button.evaluate(el=>document.activeElement===el),true);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Ask Sage opens and closes, preserves failed questions, renders replies, and preserves privacy at phone and desktop widths.');
} finally {await browser.close()}
