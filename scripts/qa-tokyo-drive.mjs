import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const dir='.media-build/tokyo-drive';
await mkdir(dir,{recursive:true});
await writeFile(dir+'/entry.html','<meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./entry.jsx"></script>');
await writeFile(dir+'/entry.jsx',`
import React from 'react';import {createRoot} from 'react-dom/client';
import PracticeStudio from '../../PracticeStudio.jsx';import {JourneyLayoutContext} from '../../JourneyLayout.jsx';
import {setInterfaceLanguage} from '../../interface-runtime.mjs';
import '../../styles.css';import '../../features.css';import '../../journey.css';import '../../approved-illustrated.css';import '../../continuum-ui.css';
const params=new URLSearchParams(location.search);setInterfaceLanguage(params.get('ui')||'en');
const language=params.get('language')||'ja';
createRoot(document.getElementById('root')).render(<JourneyLayoutContext.Provider value={{layout:'illustrated'}}><div className="app journey-app learner-journey continuum-ui illustrated-world approved-illustrated ui-illustrated"><main><PracticeStudio user={{id:'drive-qa',role:'learner'}} language={language} features={{continuumWorldTokyoBeta:true}}/></main></div></JourneyLayoutContext.Provider>);
`);
const server=await createServer({configFile:false,cacheDir:'.media-build/tokyo-drive-cache',optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/SkeletonUtils.js','three/addons/utils/BufferGeometryUtils.js','react','react-dom/client','lucide-react']}, define:{'import.meta.env.VITE_CONTINUUM_WORLD_TOKYO_BETA':'true'},server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.QA_BROWSER_EXECUTABLE,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 for(const [mobile,language,alley,osaka,cancelPedal] of [[true,'ja',true],[true,'ja',false,false,true],[true,'ja',false,true,true],[true,'ja'],[false,'ja'],[true,'ja',false,true],[false,'ja',false,true],[true,'en']]){
  const viewport=mobile?{width:390,height:844}:{width:1190,height:760};
  const page=await browser.newPage({viewport,hasTouch:mobile});
  page.setDefaultTimeout(180000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('error',e.stack)});
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,350))});
  await page.route('**/api/**',r=>r.fulfill({json:r.request().url().includes('billing')?{membership:{premium:false}}:{companion:'capybara',journey:{districts:[{id:'osaka',unlocked:true}]}}}));
  await page.addInitScript(({language,mobile,alley,osaka})=>{
   const key='continuumWorld:'+(language==='ja'?'tokyo':language)+':v1:drive-qa';
   const near=language==='ja'&&!mobile;
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({scene:osaka?'osaka':'outdoors',quality:'low',time:'night',weather:'rain',...(osaka?{}:alley?{position:{x:22,z:92}}:near?{position:{x:-5,z:101},parkedCar:{x:-2.4,z:101,yaw:Math.PI}}:{})}));
  },{language,mobile,alley,osaka});
  const base='http://127.0.0.1:'+server.httpServer.address().port+'/'+dir+'/entry.html?language='+language;
  await page.goto(base);const button=page.getByRole('button',{name:'Continuum World',exact:true});await button.click();
  const host=page.locator('.cw-renderer');
  await page.waitForFunction(()=>Number(document.querySelector('.cw-renderer')?.dataset.worldFrames)>0||document.querySelector('.cw-failure'));
  assert.equal(await page.locator('.cw-failure').count(),0,'WebGL renderer did not start');
  await page.waitForFunction(()=>document.querySelector('.cw-renderer')?.dataset.active==='true');
  const state=()=>host.evaluate(h=>({...h.dataset,position:JSON.parse(h.dataset.position)}));
  const initial=await state();console.log('mounted',mobile,language,initial.position,initial.drawCalls,initial.triangles);
  if(alley){
   assert.equal(initial.position.x,22);
   await page.waitForFunction(()=>Number(document.querySelector('.cw-renderer').dataset.worldFrames)>6);
   await page.screenshot({path:dir+'/alley.png'});assert.deepEqual(errors,[]);
   await page.close();continue;
  }
  if(language!=='ja'){
   assert.equal(initial.cityLoop,'false');assert.equal(await page.locator('[data-vehicle]').count(),0);
   await page.close();continue;
  }
  const interact=page.locator('.cw-interact');
  await page.locator('[data-vehicle=parked]').waitFor();
  if(mobile)await interact.tap();else{await host.focus();await page.keyboard.press('e');}
  await page.locator('[data-vehicle=driving]').waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('.cw-renderer').dataset.worldFrames)>5);
  const stick=await page.locator('.cw-stick').boundingBox(), bounds=await interact.boundingBox();
  assert.ok(bounds.width>=44&&bounds.height>=44&&bounds.y+bounds.height<=viewport.height&&stick.x+stick.width<=bounds.x);
  const cdp=await page.context().newCDPSession(page);
  const axis=osaka?'x':'z',startZ=(await state()).position[axis];
  const pedal=await page.locator('.cw-accelerator').boundingBox();
  assert.ok(pedal.width>=44 && pedal.height>=44 && pedal.y+pedal.height<=viewport.height);
  const gas={x:pedal.x+pedal.width/2,y:pedal.y+pedal.height/2,id:1};
  if(mobile){
    await page.locator('.cw-accelerator').evaluate(button=>{
      button.addEventListener('pointerdown',e=>button.dataset.qaPedal=String(e.pointerId),{once:true});
    });
    const x=stick.x+stick.width/2,y=stick.y+stick.height/2;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-40,id:0}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y-40,id:0},gas]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-40,id:0},gas]});
    assert.equal(await page.locator('.cw-stick').getAttribute('data-running'),'true');
  }else {await page.keyboard.down('w');await page.keyboard.down('Shift');}
  await page.waitForFunction(limit=>Number(document.querySelector('.cw-renderer').dataset.driveSpeed)>limit,osaka?5:10);
  await page.waitForFunction(([axis,z])=>JSON.parse(document.querySelector('.cw-renderer').dataset.position)[axis]>z+1.6,[axis,startZ]);
  // CDP touchEnd clears every contact. Dispatch only the pedal's matching
  // pointer event, keeping the real touch on the stick down until cruise.
  if(mobile){
    await page.locator('.cw-accelerator').evaluate((button,type)=>{
      const pointerId=Number(button.dataset.qaPedal);
      if(!button.hasPointerCapture(pointerId))throw Error('pedal did not capture the second finger');
      button.dispatchEvent(new PointerEvent(type,{pointerId,pointerType:'touch',bubbles:true}));
    },cancelPedal?'pointercancel':'pointerup');
  }else await page.keyboard.up('Shift');
  const cruise=osaka?5:10;
  await page.waitForFunction(limit=>Math.abs(Number(document.querySelector('.cw-renderer').dataset.driveSpeed)-limit)<.01,cruise);
  const cruising=(await state()).position[axis];
  await page.waitForFunction(([axis,z])=>JSON.parse(document.querySelector('.cw-renderer').dataset.position)[axis]>z+.45,[axis,cruising]);
  assert.ok(Math.abs(Number((await state()).driveSpeed)-cruise)<.01);
  if(mobile){
    assert.equal(await page.locator('.cw-stick').getAttribute('data-running'),'true');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else await page.keyboard.up('w');
  console.log('PASS cruise',osaka?'Osaka':'Tokyo',mobile?cancelPedal?'cancel':'release':'Shift up',cruise);
  await page.waitForFunction(()=>Number(document.querySelector('.cw-renderer').dataset.driveSpeed)===0);
  const driven=await state();assert.ok(driven.position[axis]>startZ+1);
  await page.screenshot({path:dir+'/'+(osaka?'osaka-':'')+(mobile?'mobile':'desktop')+'-drive.png'});
  if(mobile)await interact.tap();else await page.keyboard.press('e');
  await page.locator('[data-vehicle=parked]').waitFor();
  const exited=await state();assert.equal(exited.driving,'false');assert.ok(Math.hypot(exited.position.x-driven.position.x,exited.position.z-driven.position.z)>1.3);
  if(!mobile){
    await page.getByRole('button',{name:'Back to Practice Studio'}).click();
    await page.reload();
    await button.click();await page.locator('[data-vehicle=parked]').waitFor();
    const resumed=await state();assert.equal(resumed.driving,'false');
    assert.ok(Math.hypot(resumed.position.x-exited.position.x,resumed.position.z-exited.position.z)<.1);
    await host.focus();await page.keyboard.press('e');
    await page.locator('[data-vehicle=driving]').waitFor();
    const restored=await state();
    assert.ok(Math.hypot(restored.position.x-driven.position.x,restored.position.z-driven.position.z)<.1);
    console.log('PASS reload',resumed.position,restored.position);
  }
  assert.deepEqual(errors,[]);console.log('PASS',mobile?'touch':'keys',startZ,driven.position,exited.position,driven.triangles,driven.drawCalls);
  await page.close();
 }
}finally{await browser?.close();await server.close();}
