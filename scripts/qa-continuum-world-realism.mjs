import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {build,preview} from 'vite';
import {chromium} from 'playwright';
const width=Number(process.env.QA_WORLD_REALISM_WIDTH||390),dir=new URL('../.media-build/world-realism-qa-'+width+'/',import.meta.url);
await mkdir(dir,{recursive:true});
await writeFile(new URL('index.html',dir),'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#world{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%}</style><div id="world"></div><script type="module" src="./entry.mjs"></script></html>');
await writeFile(new URL('entry.mjs',dir),`
import {createWorldEngine} from '../../continuum-world-engine.mjs';
import {restoreWorldState,worldScenes} from '../../continuum-world-model.mjs';
let engine,controller;
window.mountWorld=async(s)=>{controller?.abort();engine?.dispose();controller=new AbortController();window.worldSnapshot=null;
 const settings={...restoreWorldState(),quality:'auto',time:'day',reduced:true,sound:false,music:false,...s};
 engine=await createWorldEngine(document.getElementById('world'),{capture:true,initial:{...settings,position:s.position||worldScenes[s.scene].spawn,yaw:s.yaw||0},kind:'capybara',input:()=>({x:0,z:0,run:false}),options:()=>settings,signal:controller.signal,onSnapshot:s=>window.worldSnapshot=s,onFailure:r=>window.worldFailure=r});engine.setActive(true);window.worldEngine=engine;
};`);
const outDir=new URL('dist/',dir).pathname;
await build({configFile:false,build:{outDir,rollupOptions:{input:new URL('index.html',dir).pathname}}});
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}});
let browser;const results=[],errors=[];
try{
 browser=await chromium.launch({executablePath:process.env.QA_BROWSER_EXECUTABLE,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width,height:width<700?844:800}});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/WebGL.*INVALID|GL_INVALID|OUT_OF_MEMORY|THREE.WebGLProgram|mergeGeometries.*failed/i.test(m.text()))errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/.media-build/world-realism-qa-'+width+'/index.html');await page.waitForFunction(()=>window.mountWorld);
 const shots=[];
 for(const language of['ja','en','es','pt'])for(const scene of['outdoors','osaka'])shots.push([language+'-'+scene,{language,scene,position:{x:-8,z:scene==='outdoors'?10:-2},yaw:scene==='outdoors'?0:-.13}]);
 for(const language of['ja','en','es','pt'])shots.push([language+'-night',{language,scene:language==='ja'?'outdoors':'osaka',position:{x:-8,z:language==='ja'?10:-2},time:'night'}]);
 shots.push(['madrid-fascia',{language:'es',scene:'outdoors',position:{x:-8,z:-2},yaw:.6}],['london-bus',{language:'en',scene:'osaka',position:{x:20,z:4},yaw:-1.5}],['lisboa-tram',{language:'pt',scene:'osaka',position:{x:20,z:4},yaw:-1.5}]);
 for(const language of['ja','en','es','pt'])shots.push([language+'-interior',{language,scene:'tokyo_bookshop',position:{x:0,z:2}}]);
 shots.push(['ny-setback-windows',{language:'en',scene:'outdoors',position:{x:-8,z:-21},yaw:.5,lookUp:140}],['tokyo-background-sides',{language:'ja',scene:'outdoors',position:{x:8,z:12},yaw:-1.45,time:'night',lookUp:110}],['osaka-fascia-clearance',{language:'ja',scene:'osaka',position:{x:17,z:-5},yaw:0,time:'night'}],['sao-paulo-wall',{language:'pt',scene:'tokyo_asahi',position:{x:0,z:-1.6},yaw:0}],['sao-paulo-wall-oblique',{language:'pt',scene:'tokyo_asahi',position:{x:2,z:-1.6},yaw:.3}]);
 const only=(process.env.QA_WORLD_REALISM_SHOTS||'').split(',').filter(Boolean);
 for(const[name,settings]of shots){
  if(only.length&&!only.includes(name))continue;
  console.log('Rendering',name,width);await page.evaluate(s=>window.mountWorld(s),settings);
  await page.waitForFunction(()=>window.worldSnapshot?.draws>3,null,{timeout:120000});
  await page.waitForFunction(()=>{const d=document.getElementById('world').dataset;return d.materialsPending==='0'&&Number(d.peopleLoaded)===Number(d.peopleTotal);},null,{timeout:120000});
  if(settings.lookUp){const height=width<700?844:800;await page.mouse.move(width*.55,height*.65);await page.mouse.down();await page.mouse.move(width*.55,height*.65-settings.lookUp,{steps:12});await page.mouse.up();}
  const before=await page.locator('#world').getAttribute('data-world-frames');await page.waitForFunction(n=>Number(document.getElementById('world').dataset.worldFrames)>=Number(n)+3,before,{timeout:120000});
  const data=await page.locator('#world').evaluate(e=>({...e.dataset}));assert.ok(Number(data.pixelRatio)>=.6&&Number(data.pixelRatio)<=1.25);assert.ok(Number(data.drawCalls)<500);assert.ok(Number(data.triangles)<300000);assert.ok(!await page.evaluate(()=>window.worldFailure));
  await page.evaluate(()=>window.worldEngine.setActive(false));const png=await page.locator('canvas').evaluate(c=>c.toDataURL('image/png'));await writeFile(new URL(name+'.png',dir),Buffer.from(png.split(',')[1],'base64'));results.push({name,width,...data});
 }
 assert.deepEqual(errors,[]);await writeFile(new URL('results.json',dir),JSON.stringify(results,null,2));
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
