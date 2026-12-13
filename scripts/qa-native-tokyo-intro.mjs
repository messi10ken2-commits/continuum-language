import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';

// Serves the actual build, without an account or production traffic.
const dist=resolve('dist-native');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.mp4':'video/mp4','.png':'image/png'};
let nativeIntroRequests=0;
const server=createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname.startsWith('/api/')){res.writeHead(401,{'content-type':'application/json'});res.end('{}');return;}
  const file=resolve(dist,'.'+(pathname==='/'?'/index.html':pathname));
  assert.ok(file.startsWith(dist+sep));
  const bytes=await readFile(file), type=types[extname(file)]||'application/octet-stream';
  if(type==='video/mp4'&&pathname.includes('tokyo-launch-intro-'))nativeIntroRequests++;
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  if(type==='video/mp4'&&range){
   const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):bytes.length-1,bytes.length-1);
   res.writeHead(206,{'content-type':type,'content-range':`bytes ${start}-${end}/${bytes.length}`,'content-length':end-start+1,'accept-ranges':'bytes'});
   res.end(bytes.subarray(start,end+1));return;
  }
  res.writeHead(200,{'content-type':type});res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CONTINUUM_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 async function run(options,action){
  const page=await browser.newPage({viewport:{width:390,height:844},...options});
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.addInitScript(()=>{localStorage.setItem('continuumInterfaceLanguage','ja')});
  try{await action(page)}finally{await page.close();}
 }
 async function ready(page){await page.locator('#root .entry-shell').waitFor();await page.locator('#continuum-boot').waitFor({state:'detached'});assert.equal(await page.locator('#root').evaluate(root=>root.inert),false);}
 await run({},async page=>{
  await page.goto(origin);
  await page.locator('#continuum-boot video').waitFor();
  await page.waitForFunction(()=>document.querySelector('#continuum-boot')?.dataset.appRendered==='true');
  assert.equal(await page.locator('#root').evaluate(root=>root.inert),true);
  const video=page.locator('#continuum-boot video');
  assert.deepEqual(await video.evaluate(v=>[v.duration,v.muted,v.playsInline]),[8,true,true]);
  await page.getByRole('button',{name:'音声をオン'}).click();
  assert.equal(await video.evaluate(v=>v.muted),false);
  await page.getByRole('button',{name:'スキップ'}).click();
  await ready(page);
  await page.reload();await ready(page);
 });
 await run({},async page=>{
  await page.goto(origin);
  await page.locator('#continuum-boot video').waitFor();
  await ready(page);
 });
 const requests=nativeIntroRequests;
 await run({reducedMotion:'reduce'},async page=>{await page.goto(origin);await ready(page);});
 assert.equal(nativeIntroRequests,requests,'Reduced Motion skips the media fetch');
 await run({},async page=>{
  await page.route('**/assets/tokyo-launch-intro-*.mp4',r=>r.abort());
  await page.goto(origin);await ready(page);
 });
 await run({},async page=>{
  await page.goto(origin+'/?reset_token=synthetic');await ready(page);
 });
 assert.equal(nativeIntroRequests,requests,'Deep links also skip the media fetch');
 console.log('Tokyo launch: native build playback, parallel app mount, mute/skip, full end, reload, reduced motion, media fallback and URL bypass passed.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
