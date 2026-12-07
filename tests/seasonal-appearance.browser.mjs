import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const host=process.env.GARDEN_URL;
const themes={
 spring:{rail:'242, 237, 245',canvas:'250, 249, 246',active:'227, 236, 217',art:'spring-tulips-blossom',wash:'245, 239, 246',card:'248, 242, 248',mark:'216, 232, 203'},
 summer:{rail:'246, 236, 224',canvas:'252, 248, 242',active:'250, 220, 210',art:'summer-zinnias-marigold',wash:'251, 235, 223',card:'255, 240, 230',mark:'249, 217, 204'},
 fall:{rail:'51, 32, 30',canvas:'249, 245, 240',active:'181, 84, 56',art:'fall-oak-acorns',wash:'242, 229, 211',card:'251, 240, 225',mark:'244, 224, 188'},
 winter:{rail:'29, 53, 42',canvas:'247, 248, 246',active:'46, 82, 66',art:'winter-pine-berries',wash:'233, 239, 241',card:'240, 245, 245',mark:'224, 236, 229'},
};
const contrast=(a,b)=>{
 const lum=v=>v.match(/\d+/g).map(Number).map(n=>n/255).map(n=>n<.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((r,n,i)=>r+n*[.2126,.7152,.0722][i],0);
 const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);
};
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
  for(const width of [1180,390,320]) {
    const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:width===320?'reduce':'no-preference'});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(host).origin?r.continue():r.abort());
    await ctx.addInitScript(()=>{
      if (!sessionStorage.getItem('palette-init')) {
        sessionStorage.setItem('palette-init','yes');
        localStorage.setItem('garden-os-guest-active','true');
        localStorage.setItem('garden-os-guest-warning-seen','true');
      }
    });
    const page=await ctx.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(host);
    const control=page.getByRole('combobox',{name:'Change seasonal theme'});
    await control.waitFor();
    assert.equal(await control.inputValue(),'automatic');
    for(const [season,expected] of Object.entries(themes)) {
      await control.selectOption(season);
      await page.locator('html[data-season="'+season+'"]').waitFor();
      const rail=page.locator('.modern-sidebar');
      const active=rail.getByRole('navigation',{name:'Garden Atelier navigation'}).getByRole('button',{name:'Home',exact:true});
      await page.waitForFunction(v=>getComputedStyle(document.querySelector('.modern-sidebar')).backgroundColor==='rgb('+v+')',expected.rail);
      await page.waitForFunction(v=>getComputedStyle(document.body).backgroundColor==='rgb('+v+')',expected.canvas);
      await page.waitForFunction(v=>[...document.querySelectorAll('.modern-sidebar [aria-current="page"]')].some(el=>el.getClientRects().length&&getComputedStyle(el).backgroundColor==='rgb('+v+')'),expected.active);
      const firstSteps=page.getByRole('region',{name:'Your first garden steps'});
      await firstSteps.waitFor();
      assert.equal(await firstSteps.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb('+expected.card+')');
      assert.equal(await firstSteps.getByLabel('Step 1',{exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb('+expected.mark+')');
      assert.equal(await page.locator('.conservatory-content').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb('+expected.wash+')');
      const actual=await rail.evaluate((el)=>{const art=getComputedStyle(el,'::after'),style=getComputedStyle(el);return {rail:style.backgroundColor,ink:style.color,art:art.backgroundImage,hit:art.pointerEvents,transition:style.transitionDuration,canvas:getComputedStyle(document.body).backgroundColor};});
      const state=await active.evaluate(el=>{const css=getComputedStyle(el);return {bg:css.backgroundColor,ink:css.color};});
      assert.equal(actual.rail,'rgb('+expected.rail+')');
      assert.equal(actual.canvas,'rgb('+expected.canvas+')');
      assert.equal(state.bg,'rgb('+expected.active+')');
      assert.ok(contrast(actual.rail,actual.ink)>=4.5);
      assert.ok(contrast(state.bg,state.ink)>=4.5);
      if(width===390||width===320) assert.equal(actual.art,'none');
      else {
        assert.ok(actual.art.endsWith(expected.art+'.webp")'),actual.art);
        assert.equal(actual.hit,'none');
        const path=new URL(actual.art.slice(5,-2)).pathname;
        assert.equal((await page.request.get(host+path)).status(),200);
        assert.ok(await page.evaluate(async path=>{let im=new Image();im.src=path;await im.decode();return im.naturalHeight>0;},path));
        if (process.env.SEASON_PREVIEW) await page.screenshot({path:process.env.SEASON_PREVIEW+'-'+season+'.png',clip:{x:0,y:0,width:960,height:900},style:'nextjs-portal{display:none!important}'});
      }
      if(width===320) assert.match(actual.transition,/^0s(?:, 0s)*$/);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    await page.reload();await page.locator('select[aria-label="Change seasonal theme"] option[value="winter"]:checked').waitFor({state:'attached'});assert.equal(await control.inputValue(),'winter');
    await control.selectOption('automatic');assert.equal(await control.inputValue(),'automatic');
    if(width===1180) {
      await control.selectOption('fall');
      await page.getByRole('button',{name:'Calendar',exact:true}).click();
      const calendar=page.locator('.calendar-overview-card');
      await calendar.waitFor();
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.calendar-overview-card')).backgroundColor==='rgb(251, 240, 225)');
      await calendar.getByText('Next steps',{exact:true}).click();
      assert.equal(await calendar.locator('details.calendar-focus').getAttribute('open'),'');
      await page.getByRole('button',{name:'My Gardens',exact:true}).click();
      await page.locator('.garden-collection-header').waitFor();
      assert.equal(await page.locator('.garden-collection-header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(251, 240, 225)');
    }
    if(width===390) {
      await control.selectOption('spring');
      await page.getByRole('link',{name:'Plants',exact:true}).click();
      await page.getByRole('heading',{name:'Harvest and Bloom Timeline',exact:true}).waitFor();
      const plants=page.getByRole('link',{name:'Plants',exact:true});
      assert.equal(await plants.getAttribute('aria-current'),'page');
      const first=page.getByRole('list',{name:'Plant timing'}).getByRole('listitem').first();
      assert.equal(await first.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(248, 242, 248)');
      assert.ok(await first.locator('[data-timeline-mode]').isVisible());
      await page.getByRole('button',{name:'Vegetables',exact:true}).click();
      assert.equal(await page.getByRole('button',{name:'Vegetables',exact:true}).getAttribute('aria-pressed'),'true');
      assert.equal(await page.getByRole('button',{name:'Vegetables',exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(216, 232, 203)');
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sidebar-mobile-plants')).backgroundColor==='rgb(227, 236, 217)');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
  console.log('Exact seasonal rails, active states, decorative assets, contrast, reduced motion, persisted choice and mobile navigation verified.');
}finally{await browser.close();}
