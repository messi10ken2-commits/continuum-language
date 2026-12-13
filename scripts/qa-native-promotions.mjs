// Run after npm run build:native and npx playwright install --with-deps webkit.
import {createServer} from 'vite';
import {webkit} from 'playwright';
import {readFile,readdir,mkdir,writeFile,rm} from 'node:fs/promises';
import assert from 'node:assert/strict';
const ids=['ja','es','pt','fr','ko','zh','en','it','de','ar'];
const fixtureName='native-promotion-fixture-'+process.pid+'.jsx';
const fixture=new URL('../.media-build/'+fixtureName,import.meta.url);
await mkdir(new URL('../.media-build/',import.meta.url),{recursive:true});
await writeFile(fixture,`import React from 'react';import {createRoot} from 'react-dom/client';import Preview from '../PremiumCityPreview.jsx';import {LessonPromotion} from '../LessonMilestone.jsx';
const query=new URLSearchParams(location.search),id=query.get('id'),ad=query.has('ad');
if(ad)localStorage.setItem('continuum-lesson-promotion:qa',JSON.stringify({pending:1,slot:id==='mascot'?0:id==='ja'?1:2,bag:[id]}));
createRoot(document.getElementById('root')).render(ad?React.createElement(LessonPromotion,{user:{id:'qa',role:'learner'}}):React.createElement(Preview,{language:id}));`);
let vite,browser;
try{
 const built=new URL('../dist-native/assets/',import.meta.url),files=await readdir(built);
 // Verify the packaged, normalized media rather than just its filenames.
 for(const id of [...ids,'mascot']){
  const name=id==='mascot'?'premium-promotion-v2':id;
  const output=files.find(file=>file.startsWith(name+'-')&&file.endsWith('.mp4'));assert.ok(output,id);
  const source=new URL('../.media-build/native-promotions/'+name+'.mp4',import.meta.url);
  assert.deepEqual(await readFile(new URL(output,built)),await readFile(source),id+' packaged bytes');
 }
 vite=await createServer({mode:'native',server:{host:'127.0.0.1',port:0,hmr:false,watch:{ignored:['**/.media-build/**']}},plugins:[{name:'native-promotion-qa-page',configureServer(server){server.middlewares.use(async(req,res,next)=>{
  if(!req.url.startsWith('/__qa-promotions'))return next();
  const html=await server.transformIndexHtml('/__qa-promotions','<!doctype html><html><body><div id="root"></div><script type="module" src="/.media-build/'+fixtureName+'"></script></body></html>');res.setHeader('Content-Type','text/html');res.end(html);
 });}}]});await vite.listen();const base='http://127.0.0.1:'+vite.httpServer.address().port;
 browser=await webkit.launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.pathname.startsWith('/api/billing'))return route.fulfill({json:{membership:{adFree:false}}});
  if(url.origin!==base)return route.abort();
  await route.continue();
 });
 const errors=[];let page;
 const results=[];
 for(const ad of [false,true])for(const id of ad?[...ids,'mascot']:ids){
  if(process.env.QA_PROMOTION_ID&&process.env.QA_PROMOTION_ID!==id)continue;
  page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  console.log('Checking',ad?'ad':'preview',id);
  await page.goto(base+'/__qa-promotions?id='+id+(ad?'&ad=1':''));
  if(!ad)await page.getByRole('button',{name:'Watch the 30-second preview'}).click();
  try{await page.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.error&&v.currentTime>1;},null,{timeout:20000});}catch(error){console.log(await page.evaluate(()=>({html:document.body.innerText.slice(-600),videos:[...document.querySelectorAll('video')].map(v=>({src:v.currentSrc,error:v.error?.message,ready:v.readyState,network:v.networkState,paused:v.paused,time:v.currentTime}))})),errors);throw error;}
  const state=await page.locator('video').evaluate(v=>({src:v.currentSrc,duration:v.duration,width:v.videoWidth}));
  assert.equal(new URL(state.src).origin,base);assert.ok(state.width>0);assert.ok(state.duration>=(id==='mascot'?14:29));
  results.push({placement:ad?'ad':'preview',id,seconds:Math.round(state.duration)});
  if(ad){await page.getByRole('button',{name:'Skip ad'}).click();await page.locator('video').waitFor({state:'detached'});}
  else {await page.getByRole('button',{name:'Close video'}).click();await page.locator('video').waitFor({state:'detached'});}
  await page.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({engine:'WebKit',externalNetwork:'blocked',packagedVideos:11,placements:results},null,2));
}finally{await browser?.close();await vite?.close();await rm(fixture,{force:true});}
