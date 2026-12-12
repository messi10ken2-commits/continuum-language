// Actual promotion UI with synthetic membership; no real account or billing writes.
import {createServer} from 'vite';import {webkit,chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const entry="import '/native-ios.css';import React from 'react';import{createRoot}from'react-dom/client';import{LessonPromotion}from'/LessonMilestone.jsx';window.Capacitor.isNativePlatform=()=>true;window.Capacitor.getPlatform=()=>new URLSearchParams(location.search).get('platform')||'android';function Fixture(){React.useEffect(()=>{window.adFixtureReady=true},[]);return React.createElement(LessonPromotion,{user:{id:'ad-qa',role:'learner'}})}createRoot(document.getElementById('root')).render(React.createElement(Fixture));";
const server=await createServer({configFile:false,plugins:[{name:'forced-ad-fixture',resolveId(id){if(id==='virtual:forced-ad')return '\0forced-ad';},load(id){if(id==='\0forced-ad')return entry;}}],server:{host:'127.0.0.1',port:0,hmr:false},appType:'custom'});
server.middlewares.use('/__forced-ad',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html class="continuum-native"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>const query=new URLSearchParams(location.search);window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>query.get('platform')||'android'};localStorage.setItem('continuumInterfaceLanguage',query.get('locale')||'en');localStorage.setItem('continuum-lesson-promotion:ad-qa',JSON.stringify({recent:[],count:0,pending:1}));window.addEventListener('continuum-native-navigation',e=>window.adReportDestination=e.detail);</script><script type="module" src="/@id/virtual:forced-ad"></script></body></html>`)});
let browser;try{
 await server.listen();browser=process.env.AD_QA_BROWSER==='chromium'?await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}):await webkit.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/api/billing',r=>r.fulfill({json:{membership:{adFree:false}}}));const base='http://127.0.0.1:'+server.httpServer.address().port+'/__forced-ad';const dialog=page.locator('dialog.lesson-milestone-premium');await mkdir('.media-build/native-fixes',{recursive:true});
 for(const locale of ['en','ja','ar'])for(const [width,height] of [[320,740],[390,844],[844,390]]){
  await page.setViewportSize({width,height});await page.goto(base+'?locale='+locale,{waitUntil:'domcontentloaded'});await dialog.waitFor({timeout:60000});
  const geometry=await page.evaluate(()=>{
   const art=document.querySelector('.milestone-art').getBoundingClientRect();
   const buttons=[...document.querySelectorAll('.milestone-close,.milestone-report')];
   const footer=document.querySelector('.milestone-ad-footer').getBoundingClientRect();
   return {gap:innerHeight-footer.bottom,artHeight:art.height,overflow:document.documentElement.scrollWidth>innerWidth+1,buttons:buttons.map(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,overlap:Math.min(r.right,art.right)>Math.max(r.left,art.left)&&Math.min(r.bottom,art.bottom)>Math.max(r.top,art.top),label:e.getAttribute('aria-label')||e.textContent.trim()}})};
  });if(height>width){
   assert.ok(Math.abs(geometry.gap)<2,'ad footer must reach the native viewport edge');
   assert.ok(geometry.artHeight>height*.75,'reserve the portrait stage for the film');
  }
  assert.equal(geometry.overflow,false);assert.equal(geometry.buttons.length,2);for(const b of geometry.buttons){assert.ok(b.width>=44&&b.height>=44,JSON.stringify(b));assert.ok(b.inside);assert.equal(b.overlap,false);assert.ok(b.label);}
  if(width===390)await page.screenshot({path:'.media-build/native-fixes/ad-controls-'+locale+'.png'});
  await page.locator('.milestone-close').click();await dialog.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('continuum-lesson-promotion:ad-qa')).pending),0);
 }
 await page.goto(base);await dialog.waitFor();await page.locator('.milestone-report').click();await dialog.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>window.adReportDestination),'report-ad');
 await page.goto(base);await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 await page.goto(base);await dialog.waitFor();await page.getByRole('button',{name:'Continue learning',exact:true}).waitFor({timeout:25000});
 for(const [width,height] of [[320,568],[844,390],[390,844]]){
  await page.setViewportSize({width,height});
  const footer=await page.locator('.milestone-ad-footer').boundingBox();
  const report=await page.locator('.milestone-report').boundingBox();
  const choices=await page.locator('.milestone-choices').boundingBox();
  assert.ok(Math.abs(footer.y+footer.height-height)<2);
  assert.ok(report.y>=choices.y+choices.height-1 && report.y+report.height<=height+1);
  const art=await page.locator('.milestone-art').boundingBox();
  assert.ok(art.height>=height*.55);
 }
 await page.screenshot({path:'.media-build/native-fixes/ad-finished.png'});
 await page.getByRole('button',{name:'Continue learning',exact:true}).click();await dialog.waitFor({state:'detached'});
 // Free iPhone members receive the same dismissible capybara promotion.
 await page.goto(base+'?platform=ios');await dialog.waitFor();
 await page.locator('.milestone-close').click();await dialog.waitFor({state:'detached'});
 // Count completed lessons after dismissal; one completion must not show an ad.
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('continuum-lesson-completed',{detail:{userId:'ad-qa',id:'ios-lesson-one'}})));
 assert.equal(await dialog.count(),0);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('continuum-lesson-completed',{detail:{userId:'ad-qa',id:'ios-lesson-two'}})));
 await dialog.waitFor();
 // A membership upgrade removes the current promotion and clears pending ads.
 await page.route('**/api/billing',r=>r.fulfill({json:{membership:{adFree:true}}}));
 await page.evaluate(()=>window.dispatchEvent(new Event('continuum-membership-changed')));
 await dialog.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('continuum-lesson-promotion:ad-qa')).pending),0);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('continuum-lesson-completed',{detail:{userId:'ad-qa',id:'ios-premium-lesson'}})));
 assert.equal(await dialog.count(),0);
 assert.deepEqual(errors,[]);console.log('PASS ad controls: nine EN/JA/RTL phone/landscape layouts, 44px targets outside artwork, immediate close, report support routing, Escape, completed playback, iOS free-member cadence and Premium ad suppression.');
}finally{await browser?.close();await server.close()}
