// Real React controls + engine on a local origin. No learner data or service
// calls: mock history (or a brand-new alley profile) is NOT a paywall test.
// Pair with qa-continuum-world-entry and the free-preview API test.
import assert from 'node:assert/strict';
import {cameraFixture,checkCamera} from './qa-world-district-camera.mjs';
import {mkdir,writeFile,stat,symlink} from 'node:fs/promises';
import {build,preview} from 'vite';
import {chromium} from 'playwright';
import {worldCatalog} from '../continuum-world-catalog.mjs';
import {availableWorldMissions} from '../continuum-world-missions.mjs';
import {worldStory} from '../continuum-world-story.mjs';
import {cleanExperience,experienceView} from '../continuum-world-experience.mjs';
import {worldNavigation,isWorldWalkable} from '../continuum-world-model.mjs';

const root=new URL('../.media-build/quarter-inputs-'+(process.env.QA_RUN||'local')+'/',import.meta.url);
const prefix=root.pathname.slice(process.cwd().length);
await mkdir(root,{recursive:true});
await writeFile(new URL('index.html',root),'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./entry.jsx"></script></html>');
await writeFile(new URL('entry.jsx',root),`
import React from 'react';
import {createRoot} from 'react-dom/client';
import World from '../../ContinuumWorld.jsx';
import {worldScenes,worldStorageKey} from '../../continuum-world-model.mjs';
import {setInterfaceLanguage} from '../../interface-runtime.mjs';
import '../../styles.css';
const s=new URLSearchParams(location.search), language=s.get('lang'),scene=s.get('scene');
const user={id:'local-controls',role:'learner'};
setInterfaceLanguage('en',{persist:false});
const key=worldStorageKey(user.id,language);
if(!localStorage.getItem(key)){
 const start={scene,position:worldScenes[scene].spawn,yaw:0,quality:s.get('quality'),weather:'clear',
    sound:false,music:false,time:'day',reduced:false,...JSON.parse(s.get('fixture')||'{}')};
 localStorage.setItem(key,JSON.stringify(start));
}
createRoot(document.getElementById('root')).render(<World language={language} user={user} onBack={()=>{}}/>);
`);
const outDir=new URL('dist/',root).pathname;
await build({configFile:false,publicDir:false,logLevel:'error',build:{outDir,rollupOptions:{input:new URL('index.html',root).pathname}}});
for(const dir of ['world-tokyo','world-products','world-characters','world-people','fonts','flags']){
 const src=new URL('../public/'+dir,import.meta.url);
 if(await stat(src).catch(()=>false))await symlink(src.pathname,outDir+dir,'dir');
}
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+server.httpServer.address().port+prefix+'index.html';
const selected=(name,list)=>!list||list.split(',').includes(name);
const results=[],maps=new Set();
let browser;
function mockAccount(language,starter){
 const world=worldCatalog(language),awards=starter?[]:world.missions.filter(m=>m.type==='main').map(m=>({mission_id:m.id}));
 const journey=worldStory(awards,{},false,language);
 if(starter)assert.ok(journey.places.find(p=>p.id==='tokyo_cafe')?.unlocked);
 else assert.ok(journey.districts.every(d=>d.unlocked));
 return {enabled:true,available:true,settings:{onboarded:true,aiConsent:false,classContext:false,level:'auto'},
   level:'B1',consent:{enabled:false,version:0},journey,missions:availableWorldMissions(awards,undefined,language),
   experience:experienceView(cleanExperience({},language),language),xp:starter?0:800,
   achievements:awards.map(a=>a.mission_id),memories:[],records:[]};
}
async function run(language,scene,width) {
 const nav=worldNavigation(language,scene),district=nav.plan.district;
 if(!selected(district,process.env.QA_CITIES))return;
 const kind=process.env.QA_CAMERA,fixture=cameraFixture(kind,district);
 if(fixture===false)return;
 const mobile=width<700, viewport={width,height:mobile?844:830};
 const context=await browser.newContext({viewport,hasTouch:mobile});
 const page=await context.newPage(),errors=[],profile=mockAccount(language,kind==='alley');
 if(kind==='cafe'){
   // Exercise the visit UI without making any conversation-provider requests.
   profile.settings.aiConsent=true;profile.available=false;
 }
 const files=district+'-'+width;
 page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/GL_INVALID|OUT_OF_MEMORY|THREE.WebGLProgram|NaN values/i.test(m.text()))errors.push(m.text());});
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  return route.fulfill({json:path==='/api/world/profile'?profile:path==='/api/adventure'?{companion:'capybara'}:{}});
 });
 const host=page.locator('.cw-renderer'),state=()=>host.evaluate(h=>({...h.dataset}));
 const ready=()=>page.waitForFunction(()=>{
   const d=document.querySelector('.cw-renderer')?.dataset;
   return d?.active==='true'&&Number(d.peopleLoaded)>0&&d.peopleLoaded===d.peopleTotal&&
       Number(d.worldFrames)>3&&d.materialsPending==='0';
 });
 const gesture=async()=>{
   if(mobile)await page.locator('.cw-interact').tap();
   else {await host.focus();await page.keyboard.press('e');}
 };
 const cdp=mobile&&await context.newCDPSession(page);
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const middle=async(name,id)=>{
   const b=await page.locator(name).boundingBox();assert.ok(b,'missing '+name);
   return {x:b.x+b.width/2,y:b.y+b.height/2,id};
 };
 const save=async suffix=>page.screenshot({path:new URL(files+suffix+'.jpg',root).pathname,quality:88});
 try{
   const t0=performance.now();
   const query=new URLSearchParams({lang:language,scene,quality:process.env.QA_QUALITY||'low'});
   if(fixture)query.set('fixture',JSON.stringify(fixture));
   await page.goto(base+'?'+query);await ready();
   const first=await state(),readyMs=Math.round(performance.now()-t0);
   if(kind==='alley'){
     // Pick the real starter objective through Missions. It must survive
     // changing lenses without moving the learner or awarding progress.
     const next=profile.missions.find(m=>m.id==='cafe-order');
     assert.ok(!next.locked&&!next.completed);
     const launcher=page.getByRole('button',{name:/Missions and NPC memory/});
     await launcher.filter({hasText:'Next mission'}).waitFor();
     if(mobile)await launcher.tap();else await launcher.click();
     const choose=page.locator('.cw-progress article').filter({hasText:next.title}).getByRole('button');
     if(mobile)await choose.tap();else await choose.click();
     await launcher.filter({hasText:'Current mission'}).waitFor();
     await ready();assert.equal((await state()).position,first.position);
     assert.equal(await page.locator('.cw-navigation select').inputValue(),next.location);
   }
   assert.equal(first.worldPlan,district);
   assert.equal(first.scene,scene);
   assert.equal(first.traffic,'4');
   assert.ok(Number(first.streetLife.split(':')[0])>=60,'city population');
   assert.ok(Number(first.triangles)<300000&&Number(first.drawCalls)<500,'render budget');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const map=await page.locator('.cw-minimap').evaluate(c=>c.toDataURL());
   assert.ok(map.length>1000,'blank minimap');
   const key=width+':'+map;assert.ok(!maps.has(key),'identical city maps');maps.add(key);
   const camera=kind?await checkCamera({kind,page,mobile,first,nav,state,host,save,touch,middle,gesture,ready}):null;
   if(fixture){
      if(kind==='alley'){
        const pick=page.locator('.cw-navigation select');
        await pick.selectOption('tokyo_konbini');
        await page.waitForFunction(()=>!document.querySelector('.cw-objective')?.textContent.includes('はじめての注文'));
        await pick.selectOption('tokyo_cafe');
        await page.locator('.cw-objective').filter({hasText:'Next mission'}).waitFor();
      }
      assert.deepEqual(errors,[]);
      const data={district,width,scene,kind,readyMs,camera};
      results.push(data);console.log(JSON.stringify(data));
      await writeFile(new URL('results.json',root),JSON.stringify(results,null,2));return;
   }
   await page.locator('[data-vehicle=parked]').waitFor();await save('-arrival');
   await gesture();await page.locator('[data-vehicle=driving]').waitFor();
   if(camera)await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.cameraMode==='chase');
   const entered=await state(),from=JSON.parse(entered.position);
   if(camera){
     assert.equal(entered.cameraMode,'chase');
     assert.equal(entered.heldKeys,'0');
     assert.equal(entered.cameraFov,first.cameraFov);
   }
   assert.equal(entered.driving,'true');
   if(mobile){
     const pad=await middle('.cw-stick',1),pedal=await middle('.cw-accelerator',2);
     await touch('touchStart',[pad]);
     const forward={...pad,y:pad.y-46};
     await touch('touchMove',[forward]);await touch('touchStart',[forward,pedal]);
   }else{
     await page.keyboard.down('w');await page.keyboard.down('Shift');
   }
   await page.waitForFunction(from=>{
     const d=document.querySelector('.cw-renderer').dataset,p=JSON.parse(d.position);
     return Number(d.driveSpeed)>2&&Math.hypot(p.x-from.x,p.z-from.z)>1.5;
   },from);
   const rolling=await state();
   if(mobile)await touch('touchEnd',[]);
   else{await page.keyboard.up('Shift');await page.keyboard.up('w');}
   await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.cw-renderer').dataset.driveSpeed))<.01);
   const stopped=await state(),park=JSON.parse(stopped.position);
   await save('-driving');await gesture();
   await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.driving==='false');
   if(camera)await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.cameraMode==='body');
   const after=await state(),exit=JSON.parse(after.position);
   if(camera){
     assert.equal(after.cameraMode,'body');assert.equal(after.playerVisible,'false');
     assert.equal(after.heldKeys,'0');assert.equal(after.driveSpeed,'0');
   }
   assert.ok(isWorldWalkable(nav,exit)&&Math.hypot(exit.x-park.x,exit.z-park.z)>1.1,'exit on navigable ground');
   if(process.env.QA_RELOAD){
     await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
     await page.reload();await ready();
     const again=await state(),restored=JSON.parse(again.position);
     assert.ok(Math.hypot(restored.x-exit.x,restored.z-exit.z)<.2,'exit location persists');
     assert.equal(again.driving,'false');
     if(camera)assert.equal(again.cameraMode,'follow');
   }
   assert.deepEqual(errors,[]);
   const data={district,width,scene,readyMs,...(camera?{camera}:{}),elapsedMs:Math.round(performance.now()-t0),
      triangles:Number(first.triangles),drawCalls:Number(first.drawCalls),streetLife:first.streetLife,
      heapBytes:await page.evaluate(()=>performance.memory?.usedJSHeapSize||null),
      from,speed:Number(rolling.driveSpeed),park,exit,frames:Number(after.worldFrames)};
   results.push(data); console.log(JSON.stringify(data));
   await writeFile(new URL('results.json',root),JSON.stringify(results,null,2));
 }catch(e){
   console.error(files,errors,await state().catch(()=>null));
   await save('-failure').catch(()=>{});throw e;
 }finally{await context.close();}
}
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.QA_BROWSER_EXECUTABLE,
  args:['--enable-precise-memory-info','--no-sandbox','--disable-dev-shm-usage','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const width of (process.env.QA_WIDTHS||'390,1280').split(',').map(Number))
  for(const language of ['ja','en','es','pt'])for(const scene of ['outdoors','osaka'])await run(language,scene,width);
 assert.ok(results.length);
}finally{await browser?.close();await server.close();}
