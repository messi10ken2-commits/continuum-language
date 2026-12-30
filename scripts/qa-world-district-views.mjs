import assert from 'node:assert/strict';
import {mkdir,symlink,writeFile,stat} from 'node:fs/promises';
import {build,preview} from 'vite';
import {chromium} from 'playwright';
import {worldNavigation,isWorldWalkable} from '../continuum-world-model.mjs';

const points=[
 ['tokyo','ja','outdoors',1,99,Math.PI],
 ['osaka','ja','osaka',-5.8,68,Math.PI+.25],
 ['new-york','en','outdoors',-.4,91,Math.PI+.335],
 ['london','en','osaka',27,71,Math.PI],
 ['madrid','es','outdoors',0,38,Math.PI],
 ['barcelona','es','osaka',.5,46,Math.PI],
 ['sao-paulo','pt','outdoors',-9,68,Math.PI-.23],
 ['lisboa','pt','osaka',-62,155,Math.PI],
];
const root=new URL('../.media-build/quarter-views-'+(process.env.QA_RUN||'local')+'/',import.meta.url);
const prefix=root.pathname.slice(process.cwd().length);
await mkdir(root,{recursive:true});
await writeFile(new URL('index.html',root),'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#world{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%}</style><div id="world"></div><script type="module" src="./entry.mjs"></script></html>');
await writeFile(new URL('entry.mjs',root),`
import {createWorldEngine,createWorldSession} from '../../continuum-world-engine.mjs';
import {restoreWorldState,worldScenes} from '../../continuum-world-model.mjs';
// Survey the same loaded scene as the learner for roof/parcel audits.
 // Do not leak an unrestricted QA camera into the learner's app.
import * as THREE from 'three';
let survey;
const session=createWorldSession({makeRenderer:options=>{
 const renderer=new THREE.WebGLRenderer(options);
 window.sampleWorldMemory=()=>{
   const {geometries,textures}=renderer.info.memory;
   return {geometries,textures,heap:performance.memory?.usedJSHeapSize||null};
 };
 const draw=renderer.render.bind(renderer);
 renderer.render=(scene,camera)=>{
   if(!survey||!scene.isScene||!scene.fog||!camera.isPerspectiveCamera)return draw(scene,camera);
   const lens=camera.clone();
   lens.position.set(...survey.eye);lens.lookAt(...survey.target);
   lens.fov=survey.fov||51;
   lens.updateProjectionMatrix();lens.updateMatrixWorld();
   return draw(scene,lens);
 };
 return renderer;
}});
let engine,controller;
window.mountWorld=async s=>{
  controller?.abort();engine?.dispose();survey=s.survey;
  controller=new AbortController();window.worldSnapshot=null;
  const settings={...restoreWorldState(),quality:'auto',time:'day',reduced:true,sound:false,music:false,...s};
  engine=await createWorldEngine(document.getElementById('world'),{
    capture:true,session,initial:{...settings,position:s.position||worldScenes[s.scene].spawn,yaw:s.yaw||0},
    kind:'capybara',input:()=>({x:0,z:0,run:false}),options:()=>settings,signal:controller.signal,
    onSnapshot:s=>window.worldSnapshot=s,onFailure:r=>window.worldFailure=r
  });
  engine.setActive(true);window.worldEngine=engine;
};
`);
const outDir=new URL('dist/',root).pathname;
await build({configFile:false,publicDir:false,logLevel:'error',build:{outDir,rollupOptions:{input:new URL('index.html',root).pathname}}});
for(const dir of ['world-tokyo','world-products','fonts']){
  const src=new URL('../public/'+dir,import.meta.url);
  if(await stat(src).catch(()=>false))await symlink(src.pathname,outDir+dir,'dir');
}
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}});
const results=[],errors=[];
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.QA_BROWSER_EXECUTABLE,
    args:['--enable-precise-memory-info','--no-sandbox','--disable-dev-shm-usage','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const width of (process.env.QA_WIDTHS||'390,1280').split(',').map(Number)){
    for(const [name,language,scene,x,z,yaw] of points){
      if(process.env.QA_CITIES&&!process.env.QA_CITIES.split(',').includes(name))continue;
      const page=await browser.newPage({viewport:{width,height:width<700?844:800}});
      page.on('pageerror',e=>{console.error(String(e));errors.push(e.message);});
      page.on('console',m=>{if(/WebGL.*INVALID|GL_INVALID|OUT_OF_MEMORY|THREE.WebGLProgram|mergeGeometries.*failed|NaN values/i.test(m.text())){
        console.error(m.text());errors.push(m.text());
      }});
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+prefix+'index.html');
      await page.waitForFunction(()=>window.mountWorld);
      const nav=worldNavigation(language,scene);
      const pose=process.env.QA_POSE?JSON.parse(process.env.QA_POSE):{x,z,yaw};
      const position=process.env.QA_SPAWN?nav.spawn:{x:pose.x,z:pose.z};
      if(!isWorldWalkable(nav,position))throw Error('View blocked in '+name+': '+JSON.stringify(position));
      const time=process.env.QA_TIME||'day';
      const options={language,scene,position,time,yaw:process.env.QA_SPAWN?0:pose.yaw,
        weather:process.env.QA_WEATHER||'auto',reduced:!process.env.QA_MOTION,quality:process.env.QA_QUALITY||'auto'};
      if(process.env.QA_SURVEY)options.survey=process.env.QA_SURVEY==='1'
        ?{eye:[44,61,36],target:[0,4,112],fov:54}:JSON.parse(process.env.QA_SURVEY);
      const start=performance.now();
      await page.evaluate(s=>window.mountWorld(s),options);
      await page.waitForFunction(()=>{
        const d=document.getElementById('world').dataset;
        return d.materialsPending==='0'&&Number(d.peopleLoaded)>0&&d.peopleLoaded===d.peopleTotal&&Number(d.worldFrames)>=5;
      },null,{timeout:120000});
      if(process.env.QA_LOOKUP){
        const h=page.viewportSize().height;
        await page.mouse.move(width*.55,h*.65);await page.mouse.down();
        await page.mouse.move(width*.55,h*.65-Number(process.env.QA_LOOKUP),{steps:4});await page.mouse.up();
        const frame=await page.evaluate(()=>Number(document.getElementById('world').dataset.worldFrames));
        await page.waitForFunction(n=>Number(document.getElementById('world').dataset.worldFrames)>=n+2,frame,{timeout:120000});
      }
      const data=await page.locator('#world').evaluate(e=>({...e.dataset}));
      await page.evaluate(()=>window.worldEngine.setActive(false));
      const jpg=await page.locator('canvas').evaluate(c=>c.toDataURL('image/jpeg',.94));
      await writeFile(new URL(name+'-'+time+'-'+width+'.jpg',root),Buffer.from(jpg.split(',')[1],'base64'));
      const elapsed=Math.round(performance.now()-start);
      console.log(name,width,'activity',data.streetLife,'triangles',data.triangles,'draws',data.drawCalls,'frames',data.worldFrames,'elapsed ms',elapsed);
      assert.equal(await page.evaluate(()=>window.worldFailure),undefined);
      results.push({name,width,elapsed,options,...data,...await page.evaluate(()=>window.sampleWorldMemory())});
      await writeFile(new URL('results.json',root),JSON.stringify(results,null,2));
      await page.evaluate(()=>window.worldEngine.dispose());
      await page.close();
    }
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();await server.close();
}
