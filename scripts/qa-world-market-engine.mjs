import {createServer} from 'vite';import {webkit} from 'playwright';import assert from 'node:assert/strict';
const server=await createServer({configFile:false,cacheDir:'.media-build/qa-world-market-engine-vite',server:{host:'127.0.0.1',port:0,hmr:false},appType:'custom'});
server.middlewares.use('/__market-engine',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<html><body style="margin:0"><div id="world" style="width:390px;height:844px"></div></body></html>')});
let browser;try{
 await server.listen();browser=await webkit.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__market-engine');
 const result=await page.evaluate(async()=>{
  const {createWorldEngine,createWorldSession,preloadWorldScene}=await import('/continuum-world-engine.mjs'),{restoreWorldState,worldScenes}=await import('/continuum-world-model.mjs');const host=document.getElementById('world'),session=createWorldSession(),entries=[];let instance,controller;
  try{for(const language of ['en','es','pt'])for(const scene of ['tokyo_konbini','osaka_arcade']){
   if(instance)session.retire(instance);controller=new AbortController();const settings={...restoreWorldState({scene,quality:'low',time:'day'}),language},started=performance.now();await preloadWorldScene(language,scene);
   instance=await createWorldEngine(host,{session,initial:{...settings,position:worldScenes[scene].spawn},kind:'capybara',input:()=>({x:0,z:0}),options:()=>settings,signal:controller.signal,onSnapshot(){},onFailure(reason){throw Error(reason)}});session.releaseRetired();instance.setActive(true);
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   entries.push({language,scene,readyMs:Math.round(performance.now()-started),mountMs:Math.round(Number(host.dataset.mountMs)),drawCalls:Number(host.dataset.drawCalls),frames:Number(host.dataset.worldFrames),city:host.dataset.worldCity});
  }return {entries,renderers:session.rendererCreates};}finally{controller?.abort();instance?.dispose();session.dispose();}
 });
 assert.equal(result.renderers,1);assert.equal(result.entries.length,6);for(const entry of result.entries){assert.ok(entry.drawCalls>0&&entry.drawCalls<500,JSON.stringify(entry));assert.ok(entry.frames>0);assert.ok(entry.readyMs>0);}assert.deepEqual(errors,[]);console.log(JSON.stringify(result,null,2));
}finally{await browser?.close();await server.close()}
