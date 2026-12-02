import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer,preview} from 'vite';
import {webkit} from 'playwright';
const dir=new URL('../.media-build/capybara-update/',import.meta.url);await mkdir(dir,{recursive:true});
await writeFile(new URL('index.html',dir),'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px system-ui;background:#fffdfb}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0;padding:5px;border:1px solid #bbb}canvas{width:100%;height:auto}figcaption{overflow-wrap:anywhere}</style><div id="root"></div><div id="signs"></div><script type="module" src="./entry.jsx"></script></html>');
await writeFile(new URL('entry.jsx',dir),`
import React from 'react';import {createRoot} from 'react-dom/client';
import RPGWorld from '../../RPGWorld.jsx';import {JourneyLayoutContext} from '../../JourneyLayout.jsx';import '../../rpg-world.css';
import {LightAnswerDetails} from '../../LightLesson.jsx';import {LessonFeedback} from '../../LessonText.jsx';import {setInterfaceLanguage} from '../../interface-runtime.mjs';
import {worldMeshes,makeOutdoorWorld} from '../../continuum-world-scenes.mjs';import {makeOsakaWorld} from '../../continuum-world-osaka.mjs';import {makeWorldInterior} from '../../continuum-world-interiors.mjs';import {makeInternationalCity,makeInternationalInterior} from '../../continuum-world-international-scenes.mjs';import {worldCatalog} from '../../continuum-world-catalog.mjs';
const root=createRoot(document.getElementById('root')),model='She bought a ticket, then caught the train.';
window.showRPG=()=>{root.render(<JourneyLayoutContext.Provider value={{layout:'illustrated',setLayout:()=>{}}}><div className="app rpg-mode"><RPGWorld enabled user={null} language="en" tab="Overview" onLanguage={()=>{}} onNavigate={()=>{}} onStart={()=>{}}/></div></JourneyLayoutContext.Provider>);};
window.showFeedback=()=>{setInterfaceLanguage('ja',{persist:false});root.render(<LightAnswerDetails activity={{type:'build',locale:'en-US',model,audio:model,question:{note:model}}} language="en"/>);};
window.showExplainedFeedback=()=>{setInterfaceLanguage('en',{persist:false});root.render(<LightAnswerDetails activity={{type:'build',locale:'en-US',model,audio:model,question:{note:model+' — Both actions are in the past.'}}} language="en"/>);};
window.showStandardFeedback=()=>{setInterfaceLanguage('en',{persist:false});root.render(<div className="standard-feedback-test"><LessonFeedback question={{type:'text',answer:model,note:model+' — Both actions are in the past.'}} answer="She buyed a ticket." language="en"/></div>);};
window.showSigns=language=>{
 const grid=document.getElementById('signs');grid.replaceChildren();grid.className='cards';const results=[];
 const scenes=['outdoors','osaka',...worldCatalog(language).locations.filter(p=>p.interior).map(p=>p.id)];
 for(const scene of scenes){const m=worldMeshes({quality:'low'}),labels=[],meshes={...m,batch:root=>root,sign:(parent,text,...args)=>{const mesh=m.sign(parent,text,...args);labels.push({text,mesh});return mesh;}};
 try{const root=language==='ja'?(scene==='outdoors'?makeOutdoorWorld(meshes):scene==='osaka'?makeOsakaWorld(meshes):makeWorldInterior(scene,meshes)):(['outdoors','osaka'].includes(scene)?makeInternationalCity(meshes,language,scene):makeInternationalInterior(meshes,language,scene));
  for(const {text,mesh} of labels){if(Math.abs(mesh.scale.x/mesh.scale.y-mesh.userData.worldSignAspect)>1e-6)throw Error('Sign stretched after lettering: '+language+'/'+scene+'/'+text);const uv=mesh.geometry.attributes.uv,u=[],v=[];for(let i=0;i<uv.count;i++){u.push(uv.getX(i));v.push(uv.getY(i));}
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const source=mesh.material.map.image;canvas.style.height=Math.round(354*mesh.scale.y/mesh.scale.x)+'px';canvas.getContext('2d').drawImage(source,Math.min(...u)*2048,(1-Math.max(...v))*2048,(Math.max(...u)-Math.min(...u))*2048,(Math.max(...v)-Math.min(...v))*2048,0,0,512,128);
   const figure=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent=scene+' · '+text;figure.append(canvas,caption);grid.append(figure);
  }results.push({scene,signs:labels.length});
 }finally{m.dispose();}}
 return results;
};window.ready=true;
`);
const vite=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});await vite.listen();
const bundled=await preview({configFile:false,build:{outDir:'dist-native'},preview:{host:'127.0.0.1',port:0}});
let browser,release;const results=[];
try{
 browser=await webkit.launch();const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let requested;const mainRequested=new Promise(r=>{requested=r;}),gate=new Promise(r=>{release=r;});await page.route('**/assets/main-*.js',async route=>{requested();await gate;await route.continue();});
 await page.route('**/api/**',route=>route.fulfill({json:route.request().url().includes('/auth/me')?{user:null}:{}}));
 await page.goto('http://127.0.0.1:'+bundled.httpServer.address().port+'/index.html',{waitUntil:'commit'});
 await page.locator('#continuum-boot img').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#continuum-boot img')?.naturalWidth>0);
 await mainRequested;assert.ok(await page.locator('#continuum-boot img').evaluate(e=>e.getAnimations().length)>0);
 await page.screenshot({path:new URL('startup.png',dir).pathname});
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#continuum-boot img').evaluate(e=>e.getAnimations().length),0);
 release();await page.waitForFunction(()=>!document.getElementById('continuum-boot'),{timeout:30000});assert.ok(await page.locator('.continuum-brand-icon').count()>0);assert.deepEqual(errors,[]);
 results.push({nativeBundleStartup:true,reducedMotion:true,errors});await page.close();
 const gallery=await browser.newPage({viewport:{width:1200,height:900}});gallery.on('pageerror',e=>errors.push(e.message));await gallery.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/.media-build/capybara-update/index.html');await gallery.waitForFunction(()=>window.ready,{timeout:30000});
 await gallery.evaluate(()=>window.showFeedback());await gallery.waitForFunction(()=>document.querySelector('.town-answer-detail'));
 assert.equal(await gallery.locator('.town-answer-detail p').count(),1);assert.equal((await gallery.locator('.town-answer-detail').innerText()).trim(),'She bought a ticket, then caught the train.');
 await gallery.screenshot({path:new URL('feedback.png',dir).pathname});
 await gallery.evaluate(()=>window.showExplainedFeedback());await gallery.waitForFunction(()=>document.querySelector('.town-answer-detail')?.textContent.includes('Both actions are in the past.'));assert.equal(await gallery.locator('.town-answer-detail p').count(),2);assert.equal((await gallery.locator('.town-answer-detail').innerText()).split('She bought a ticket, then caught the train.').length-1,1);
 await gallery.evaluate(()=>window.showStandardFeedback());await gallery.waitForFunction(()=>document.querySelector('.standard-feedback-test')?.textContent.includes('Both actions are in the past.'));assert.equal((await gallery.locator('.standard-feedback-test').innerText()).split('She bought a ticket, then caught the train.').length-1,1);
 for(const language of ['ja','en','es','pt']){const scenes=await gallery.evaluate(language=>window.showSigns(language),language);assert.equal(scenes.filter(s=>['outdoors','osaka'].includes(s.scene)).length,2);assert.ok(scenes.reduce((n,s)=>n+s.signs,0)>20);await gallery.screenshot({path:new URL('signs-'+language+'.png',dir).pathname,fullPage:true});await gallery.screenshot({path:new URL('signs-first-'+language+'.png',dir).pathname});results.push({language,scenes});}
 await gallery.evaluate(()=>{document.getElementById('signs').replaceChildren();window.showRPG();});
 for(const width of [320,390]){await gallery.setViewportSize({width,height:844});await gallery.locator('.rpg-hud').waitFor();const bounds=await gallery.evaluate(()=>{const a=document.querySelector('.rpg-brand-mark').getBoundingClientRect(),b=document.querySelector('.rpg-hud-controls').getBoundingClientRect();return {left:a.left,right:b.right,overlap:a.right>b.left+1,icon:document.querySelector('.rpg-brand-mark img').getBoundingClientRect().width};});assert.ok(bounds.left>=0&&bounds.right<=width+1&&!bounds.overlap&&bounds.icon>0,JSON.stringify({width,...bounds}));}
 assert.deepEqual(errors,[]);await writeFile(new URL('results.json',dir),JSON.stringify(results,null,2));console.log('PASS: bundled animated startup/reduced motion, Japanese feedback without duplicate model, and sign atlases across all 8 cities and their interiors.');
}finally{release?.();await browser?.close();await vite.close();await new Promise(r=>bundled.httpServer.close(r));}
