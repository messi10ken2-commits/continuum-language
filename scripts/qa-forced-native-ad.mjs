// Actual promotion UI with synthetic membership; no real account or billing writes.
import {createServer} from 'vite';import {webkit,chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const entry="import '/native-ios.css';import React from 'react';import{createRoot}from'react-dom/client';import{LessonPromotion}from'/LessonMilestone.jsx';import PremiumCityPreview from'/PremiumCityPreview.jsx';window.Capacitor.isNativePlatform=()=>true;window.Capacitor.getPlatform=()=>new URLSearchParams(location.search).get('platform')||'android';function Fixture(){React.useEffect(()=>{window.adFixtureReady=true},[]);let [city,setCity]=React.useState(new URLSearchParams(location.search).get('preview'));window.adPreviewLanguage=setCity;return React.createElement(React.Fragment,null,city&&React.createElement(PremiumCityPreview,{language:city}),React.createElement(LessonPromotion,{user:{id:'ad-qa',role:'learner'}}))}createRoot(document.getElementById('root')).render(React.createElement(Fixture));";
const server=await createServer({configFile:false,plugins:[{name:'forced-ad-fixture',resolveId(id){if(id==='virtual:forced-ad')return '\0forced-ad';},load(id){if(id==='\0forced-ad')return entry;}}],optimizeDeps:{noDiscovery:true,include:['react','react/jsx-dev-runtime','react/jsx-runtime','react-dom','react-dom/client','lucide-react']},server:{host:'127.0.0.1',port:0,hmr:false},appType:'custom'});
server.middlewares.use('/__forced-ad',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html class="continuum-native"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>const query=new URLSearchParams(location.search);window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>query.get('platform')||'android'};localStorage.setItem('continuumInterfaceLanguage',query.get('locale')||'en');document.documentElement.dir=query.get('locale')==='ar'?'rtl':'ltr';if(!query.has('reuse'))localStorage.setItem('continuum-lesson-promotion:ad-qa',JSON.stringify({recent:[],count:0,pending:query.has('preview')?0:1}));window.addEventListener('continuum-native-navigation',e=>window.adReportDestination=e.detail);</script><script type="module" src="/@id/virtual:forced-ad"></script></body></html>`)});
let browser;try{
 await server.listen();browser=process.env.AD_QA_BROWSER==='chromium'?await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}):await webkit.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/api/billing',r=>r.fulfill({json:{membership:{adFree:false}}}));const base='http://127.0.0.1:'+server.httpServer.address().port+'/__forced-ad';const dialog=page.locator('dialog.lesson-milestone-premium');await mkdir('.media-build/native-fixes',{recursive:true});
 for(const locale of ['en','ja','ar'])for(const [width,height] of [[320,568],[390,844],[844,390]]){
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
 await page.goto(base);await dialog.waitFor();await page.locator('.milestone-report').click();await dialog.waitFor({state:'detached'});assert.deepEqual(await page.evaluate(()=>window.adReportDestination),{type:'report-ad',creativeId:'mascot'});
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
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('continuum-lesson-promotion:ad-qa')).pending===0);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('continuum-lesson-completed',{detail:{userId:'ad-qa',id:'ios-premium-lesson'}})));
 assert.equal(await dialog.count(),0);

 // Real rotation across module restart, followed by a full eight-city bag.
 await page.route('**/api/billing',r=>r.fulfill({json:{membership:{adFree:false}}}));
 await page.goto(base+'?platform=ios');
 const activeCreative=()=>dialog.locator('.milestone-ad-toolbar').getAttribute('data-promotion-creative');
 const completePair=async i=>page.evaluate(i=>{for(let n=0;n<2;n++)window.dispatchEvent(new CustomEvent('continuum-lesson-completed',{detail:{userId:'ad-qa',id:'rotation:'+i+':'+n}}))},i);
 await dialog.waitFor();assert.equal(await activeCreative(),'mascot');
 await page.locator('.milestone-close').dblclick();await dialog.waitFor({state:'detached'});
 const persisted=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('continuum-lesson-promotion:ad-qa')));
 assert.equal((await persisted()).slot,1,'one click consumes exactly one creative');
 await completePair(0);await dialog.waitFor();assert.equal(await activeCreative(),'ja');
 assert.equal(await dialog.locator('progress').getAttribute('max'),'30');
 await page.goto(base+'?platform=ios&reuse');await dialog.waitFor();assert.equal(await activeCreative(),'ja');
 await page.locator('.milestone-close').click();await dialog.waitFor({state:'detached'});
 const random=[];
 for(let i=0;i<9;i++){
  if(i>0){
   for(const [j,id] of ['mascot','ja'].entries()){
    await completePair(10+i*3+j);await dialog.waitFor();assert.equal(await activeCreative(),id);
    await page.locator('.milestone-close').click();await dialog.waitFor({state:'detached'});
   }
  }
  await completePair(10+i*3+2);await dialog.waitFor();
  const id=await activeCreative();random.push(id);
  assert.equal(await dialog.locator('progress').getAttribute('max'),'30');
  if(i===0){
   await page.goto(base+'?platform=ios&reuse');await dialog.waitFor();
   assert.equal(await activeCreative(),id,'random choice is stable across app restarts');
  }
  await page.locator('.milestone-close').click();await dialog.waitFor({state:'detached'});
 }
 assert.deepEqual(new Set(random.slice(0,8)),new Set(['pt','fr','ko','zh','en','it','de','ar']));
 assert.notEqual(random[7],random[8]);

 // Preview creates no media element/request before the learner chooses Play.
 let previewRequests=[];
 const previewPattern='**/premium-city-pv/*.mp4';
 await page.route(previewPattern,r=>{previewRequests.push(new URL(r.request().url()).pathname);return r.fulfill({status:404})});
 await page.goto(base+'?locale=ja&preview=fr');
 await page.getByRole('heading',{name:'Paris',exact:true}).waitFor();
 assert.equal(await page.locator('.premium-city-preview video').count(),0);
 assert.deepEqual(previewRequests,[]);
 await page.getByRole('button',{name:'30秒のプレビューを見る',exact:true}).click();
 await page.getByRole('status',{name:''}).filter({hasText:'動画を読み込めませんでした。'}).waitFor();
 assert.ok(previewRequests.includes('/premium-city-pv/fr.mp4'));
 await page.getByRole('button',{name:'動画を閉じる',exact:true}).click();
 await page.evaluate(()=>window.adPreviewLanguage('ja'));
 await page.getByRole('heading',{name:'Tokyo',exact:true}).waitFor();
 assert.ok(!previewRequests.includes('/premium-city-pv/ja.mp4'));

 await page.unroute(previewPattern);
 if(process.env.AD_QA_REAL_MEDIA==='1'){
  // Verify the actual portrait film cannot push the controls off even the
  // shortest viewport; skip and report must fit before playback finishes.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(base+'?platform=ios');await dialog.waitFor();
  await dialog.locator('.milestone-close').click();await dialog.waitFor({state:'detached'});
  await completePair(99);await dialog.waitFor();
  const film=dialog.locator('video[src$="/premium-city-pv/ja.mp4"]');await film.waitFor();
  await film.evaluate(video=>new Promise((resolve,reject)=>{
   if(video.readyState>=1)return resolve();
   const timeout=setTimeout(()=>reject(Error('Portrait PV metadata not ready')),10000);
   video.addEventListener('loadedmetadata',()=>{clearTimeout(timeout);resolve()},{once:true});
   video.addEventListener('error',()=>{clearTimeout(timeout);reject(Error('Portrait PV failed to load'))},{once:true});
  }));
  assert.ok(await film.evaluate(v=>v.videoHeight>v.videoWidth&&v.duration>=29.9&&v.duration<=30.1));
  for(const [width,height] of [[320,568],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   for(const selector of ['.milestone-close','.milestone-report']){
    const {x,y,width:w,height:h}=await dialog.locator(selector).boundingBox();
    assert.ok(w>=44&&h>=44&&x>=0&&y>=0&&x+w<=width+1&&y+h<=height+1,selector+' must be visibly reachable');
   }
  }
  await page.screenshot({path:'.media-build/native-fixes/ad-live-tokyo.png'});
  await dialog.locator('.milestone-report').click();await dialog.waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(()=>window.adReportDestination),{type:'report-ad',creativeId:'ja'});
 }
 assert.deepEqual(errors,[]);console.log('PASS ad controls: nine EN/JA/RTL phone/landscape layouts, 44px targets outside artwork, immediate close, report support routing, Escape, completed playback, iOS free-member cadence, Premium ad suppression, rotation persisted across restarts, an eight-city no-repeat bag, and on-demand localized previews.');
}finally{await browser?.close();await server.close()}
