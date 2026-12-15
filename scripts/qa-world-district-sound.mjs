// Real React controls + engine on a local origin. No learner data or service
// calls: successful mission history below is a fixture, NOT a paywall test.
// Pair with qa-continuum-world-entry and the free-preview API test.
import assert from 'node:assert/strict';
import {mkdir,writeFile,stat,symlink} from 'node:fs/promises';
import {build,preview} from 'vite';
import {chromium} from 'playwright';
import {worldCatalog} from '../continuum-world-catalog.mjs';
import {availableWorldMissions} from '../continuum-world-missions.mjs';
import {worldStory} from '../continuum-world-story.mjs';
import {cleanExperience,experienceView} from '../continuum-world-experience.mjs';
import {worldNavigation,isWorldWalkable} from '../continuum-world-model.mjs';

const root=new URL('../.media-build/sound-'+(process.env.QA_RUN||'local')+'/',import.meta.url);
const prefix=root.pathname.slice(process.cwd().length);
await mkdir(root,{recursive:true});
await writeFile(new URL('index.html',root),'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./entry.jsx"></script></html>');
await writeFile(new URL('entry.jsx',root),`
import React from 'react';
import {createRoot} from 'react-dom/client';
import World from '../../ContinuumWorld.jsx';
import {prepareWorldAudio} from '../../continuum-world-audio.mjs';
import {worldScenes,worldStorageKey} from '../../continuum-world-model.mjs';
import {setInterfaceLanguage} from '../../interface-runtime.mjs';
import '../../styles.css';
const s=new URLSearchParams(location.search), language=s.get('lang'),scene=s.get('scene');
const user={id:'local-controls',role:'learner'};
setInterfaceLanguage('en',{persist:false});
const key=worldStorageKey(user.id,language);
if(!localStorage.getItem(key)){
 const start={scene,position:JSON.parse(s.get('pos')),yaw:0,quality:s.get('quality'),weather:s.get('sky')||'clear',
    sound:s.get('ambient')!=='off',music:false,time:'day',reduced:false};
 localStorage.setItem(key,JSON.stringify(start));
}
const root=createRoot(document.getElementById('root'));
root.render(<button onClick={()=>{prepareWorldAudio(key);root.render(<World language={language} user={user} onBack={()=>root.unmount()}/>);}}>Explore</button>);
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
function mockAccount(language){
 const world=worldCatalog(language),awards=world.missions.filter(m=>m.type==='main').map(m=>({mission_id:m.id}));
 const journey=worldStory(awards,{},false,language);
 assert.ok(journey.districts.every(d=>d.unlocked));
 return {enabled:true,available:true,settings:{onboarded:true,aiConsent:false,classContext:false,level:'auto'},
   level:'B1',consent:{enabled:false,version:0},journey,missions:availableWorldMissions(awards,undefined,language),
   experience:experienceView(cleanExperience({},language),language),xp:800,
   achievements:awards.map(a=>a.mission_id),memories:[],records:[]};
}
async function run(language,scene,width) {
 const nav=worldNavigation(language,scene),district=nav.plan.district;
 if(!selected(district,process.env.QA_CITIES))return;
 const [x,z,hit,air]=({
 tokyo:[22,89,29760,.96],osaka:[-6,94,68640,.87],
 'new-york':[19.5,72,21760,1.12],london:[-29,83.23,55200,.81],
 madrid:[-32,82,13600,.93],barcelona:[-20,19,12960,1.01],
 'sao-paulo':[-40,106,19360,1.06],lisboa:[-10,166,68640,.89]
 })[district];
 const mobile=width<700, viewport={width,height:mobile?844:830};
 const context=await browser.newContext({viewport,hasTouch:mobile});
 const page=await context.newPage(),errors=[],profile=mockAccount(language);
 const files=district+'-'+width;
 page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/GL_INVALID|OUT_OF_MEMORY|THREE.WebGLProgram|NaN values/i.test(m.text()))errors.push(m.text());});
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  return route.fulfill({json:path==='/api/world/profile'?profile:path==='/api/adventure'?{companion:'capybara'}:{}});
 });
 const host=page.locator('.cw-renderer'),state=()=>host.evaluate(h=>({...h.dataset}));

 await page.addInitScript(()=>{
  const Native=window.AudioContext;
  window.qaTimers=new Map();window.qaTap=0;
  const setI=window.setInterval.bind(window),clearI=window.clearInterval.bind(window);
  const setT=window.setTimeout.bind(window),clearT=window.clearTimeout.bind(window);
  window.setInterval=(fn,d,...a)=>{const id=setI(fn,d,...a);if(d===100)qaTimers.set(id,d);return id;};
  window.clearInterval=id=>{qaTimers.delete(id);return clearI(id);};
  window.setTimeout=(fn,d,...a)=>{
    if(d!==280&&d!==10000)return setT(fn,d,...a);
    const id=setT((...args)=>{qaTimers.delete(id);fn(...args);},d,...a);qaTimers.set(id,d);return id;
  };
  window.clearTimeout=id=>{qaTimers.delete(id);return clearT(id);};
  window.addEventListener('pointerdown',event=>{if(event.isTrusted)qaTap++},true);
  window.qaContexts=[];window.qaEvents=[];window.qaPlaying=new Set();
  window.AudioContext=class extends Native{
   constructor(...args){super(...args);window.qaContexts.push(this);}
   createBufferSource(){
    const v=super.createBufferSource();
    const start=v.start.bind(v),stop=v.stop.bind(v);
    v.start=(...a)=>{window.qaPlaying.add(v);window.qaEvents.push({length:v.buffer.length,loop:v.loop});v.addEventListener('ended',()=>window.qaPlaying.delete(v));return start(...a);};
    v.stop=(...a)=>{window.qaPlaying.delete(v);return stop(...a);};
    return v;
   }
  };
  window.qaSound=()=>({state:qaContexts.map(c=>c.state),events:qaEvents,
    playing:[...qaPlaying].map(s=>({n:s.buffer?.length,rate:s.playbackRate.value}))});
 });
 const dispatch=async()=>page.evaluate(()=>{document.documentElement.classList.toggle('native-inactive');window.dispatchEvent(new Event('continuum-native-visibility'));});
 const press=locator=>mobile?locator.tap():locator.click();
 const settings=()=>press(page.getByRole('button',{name:'World settings',exact:true}));
 const toggle=()=>press(page.getByLabel('Ambient sound',{exact:true}));
 const close=()=>press(page.getByRole('button',{name:'Close',exact:true}));
 const first=district==='tokyo';
 try{
  const query=new URLSearchParams({lang:language,scene,quality:'low',pos:JSON.stringify({x,z}),ambient:first?'off':'on',sky:district==='london'?'rain':'clear'});
  await page.goto(base+'?'+query);
  await press(page.getByRole('button',{name:'Explore',exact:true}));
  await page.waitForFunction(()=>Number(document.querySelector('.cw-renderer')?.dataset.worldFrames)>=2,null,{polling:80});
  assert.equal((await state()).worldPlan,district);
  if(first){
   assert.equal((await page.evaluate(()=>qaSound())).state.length,0);
   await settings();await toggle();await close();
  }
  await page.waitForFunction(n=>qaEvents.some(e=>e.length===n),hit,{polling:60,timeout:20000});
  await page.waitForFunction(a=>[...qaPlaying].some(v=>v.buffer.length===91360&&Math.abs(v.playbackRate.value-a)<.01),air,{polling:60});
  const checks=[];
  const sounds=await page.evaluate(()=>qaSound());
  assert.deepEqual(sounds.state,['running']);
  if(district==='london')assert.ok(sounds.events.some(e=>e.length===61280),'rain');
  if(first||district==='lisboa'){
   // Simulate an OS audio suspension while World stays visible. A genuine
   // browser touch/click on the canvas must resume the SAME context.
   await page.evaluate(()=>qaContexts[0].suspend());
   const preTap=await page.evaluate(()=>qaTap);
   await press(page.locator('.cw-canvas'));
   await page.waitForFunction(before=>qaTap>before&&qaContexts.length===1&&qaContexts[0].state==='running',preTap,{polling:60,timeout:8000});
   checks.push('tap-resumed-same-context');
   await dispatch();await page.waitForFunction(()=>qaContexts[0].state==='suspended',null,{polling:60});
   const suspended=await page.evaluate(()=>qaSound());assert.equal(suspended.playing.length,0);
   await page.waitForTimeout(320);
   assert.equal((await page.evaluate(()=>qaSound())).events.length,suspended.events.length);
   assert.deepEqual(await page.evaluate(()=>[...qaTimers.values()]),[]);
   checks.push('native-hidden-no-output-no-audio-timers');
   await dispatch();await page.waitForFunction(()=>qaContexts[0].state==='running'&&qaPlaying.size>1,null,{polling:80});
   assert.equal((await page.evaluate(()=>qaSound())).state.length,1);
  }
  if(first){
   await settings();await toggle();await close();
   await page.waitForFunction(()=>qaContexts[0].state==='suspended',null,{polling:60});
   assert.equal((await page.evaluate(()=>qaSound())).playing.length,0);
   const disabledCount=await page.evaluate(()=>qaEvents.length);
   await press(page.locator('.cw-canvas'));
   await page.waitForTimeout(340);
   assert.equal((await page.evaluate(()=>qaSound())).events.length,disabledCount);
   assert.deepEqual(await page.evaluate(()=>[...qaTimers.values()]),[]);
   assert.equal((await page.evaluate(()=>qaSound())).state[0],'suspended');
   checks.push('muted-tap-stays-suspended-no-sounds-no-timers');
   await press(page.getByRole('button',{name:'Play music',exact:true}));
   await page.waitForFunction(()=>qaContexts[0].state==='running',null,{polling:60});
   assert.equal((await page.evaluate(()=>qaSound())).playing.length,0);
  }
  if(first||district==='lisboa'){
   await press(page.getByRole('button',{name:'Back to Practice Studio',exact:true}));
   await page.waitForFunction(()=>qaContexts[0].state==='closed',null,{polling:50});
   assert.equal((await page.evaluate(()=>qaSound())).playing.length,0);
   assert.deepEqual(await page.evaluate(()=>[...qaTimers.values()]),[]);
   checks.push('unmounted-closed-clean');
  }
  assert.deepEqual(errors,[]);
  results.push({district,width,scene,sounds,checks});console.log(JSON.stringify(results.at(-1)));
  await writeFile(new URL('results.json',root),JSON.stringify(results,null,2));
 }catch(e){
  console.error(files,errors,await state().catch(()=>null),await page.evaluate(()=>qaSound()).catch(()=>null));throw e;
 }finally{await context.close();}
}
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.QA_BROWSER_EXECUTABLE,
  args:['--enable-precise-memory-info','--no-sandbox','--disable-dev-shm-usage','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const width of (process.env.QA_WIDTHS||'390,1280').split(',').map(Number))
  for(const language of ['ja','en','es','pt'])for(const scene of ['outdoors','osaka'])await run(language,scene,width);
 assert.ok(results.length);
}finally{await browser?.close();await server.close();}
