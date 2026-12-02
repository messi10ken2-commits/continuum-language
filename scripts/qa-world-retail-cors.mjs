// Reproduce the native WebView's cross-origin image path in real WebKit/WebGL.
import http from 'node:http';import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';import {createServer} from 'vite';import {webkit} from 'playwright';
let requests=0;const bytes=await readFile('public/world-products/organic-surfaces-v1.webp');
const assets=http.createServer((req,res)=>{requests++;res.setHeader('Content-Type','image/webp');res.setHeader('Access-Control-Allow-Origin','*');res.end(bytes)}).listen(0,'127.0.0.1');await new Promise(r=>assets.on('listening',r));
const assetURL='http://127.0.0.1:'+assets.address().port+'/atlas.webp';
const server=await createServer({configFile:false,cacheDir:'.media-build/qa-world-retail-cors-vite',server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'native-retail-cross-origin',enforce:'pre',transform(code,id){if(id.endsWith('/continuum-world-product-catalog.mjs'))return code.replace("'/world-products/organic-surfaces-v1.webp?v=retail-v2-cors1'",JSON.stringify(assetURL));}}],appType:'custom'});
server.middlewares.use('/__retail-cors',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<html><body><script type="module" src="/scripts/world-product-studio.mjs"></script></body></html>')});
let browser;try{
 await server.listen();browser=await webkit.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__retail-cors',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.studioReady,{timeout:120000});
 const result=await page.evaluate(async()=>{
  const {worldMeshes}=await import('/continuum-world-scenes.mjs'),{shopProductFactory}=await import('/continuum-world-shop-products.mjs'),{makeCityInterior}=await import('/continuum-world-city-interiors.mjs'),{worldCatalog}=await import('/continuum-world-catalog.mjs');const checks=[];
  for(const quality of ['low','high'])for(const language of ['en','es','pt']){
   const meshes=worldMeshes({quality}),goods=shopProductFactory(meshes,language);await goods.ready();const root=makeCityInterior(meshes,language,'osaka_arcade');let canvas;
   const fruit=goods(new root.constructor(),'apple',[0,0,0]);fruit.traverse(o=>{if(o.isMesh&&o.material.map?.isCanvasTexture)canvas=o.material.map.image;});
   const p=canvas.getContext('2d').getImageData(Math.floor(canvas.width/6),Math.floor(canvas.height/6),1,1).data;
   checks.push({quality,language,color:[...p],program:root.userData.marketProgram,items:root.userData.retailItems.length,expected:worldCatalog(language).stock.filter(i=>i.place==='osaka_arcade').length});meshes.dispose();
  }
  return checks;
 });
 assert.equal(requests,1,'one public atlas decode shared by all rooms and qualities');assert.equal(new Set(result.map(r=>r.program)).size,3);for(const r of result){assert.equal(r.items,r.expected);assert.ok(r.color[0]>40&&r.color[0]>r.color[1]*1.2,'apple stays red: '+JSON.stringify(r));assert.equal(r.color[3],255);}assert.deepEqual(errors,[]);console.log(JSON.stringify({crossOriginRequests:requests,checks:result},null,2));
}finally{await browser?.close();await server.close();await new Promise(r=>assets.close(r))}
