import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
test('HTTPS player sends its own origin to YouTube and retains scene seeking and end boundary',async()=>{
 const server=createServer(async(req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!/^youtube-player\.(html|js|css)$/.test(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('html')?'text/html':name.endsWith('js')?'text/javascript':'text/css');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.end(await readFile(new URL('../public/'+name,import.meta.url)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
 browser=await chromium.launch({headless:true,...(process.env.QA_BROWSER_EXECUTABLE?{executablePath:process.env.QA_BROWSER_EXECUTABLE,args:['--no-sandbox']}: {})});
  const page=await browser.newPage(),origin='http://127.0.0.1:'+server.address().port;let referrer,embed;
  await page.route('https://www.youtube-nocookie.com/**',async route=>{
   referrer=route.request().headers().referer;embed=new URL(route.request().url());
   await route.fulfill({contentType:'text/html',body:'<button>Play</button>'});
  });
  await page.route('https://www.youtube.com/iframe_api',route=>route.fulfill({contentType:'text/javascript',body:`
   window.YT={Player:class{constructor(f,o){window.player=this;window.events=o.events;this.position=13;this.state=1;setTimeout(()=>o.events.onReady(),0)}getCurrentTime(){return this.position}getPlayerState(){return this.state}pauseVideo(){this.state=2}seekTo(n){this.position=n}destroy(){}}};
   window.onYouTubeIframeAPIReady();`}));
  page.setDefaultTimeout(15000);
  await page.goto(origin+'/youtube-player.html?id=abcdefghijk&start=10&end=20');
  await page.waitForFunction(()=>window.player&&document.querySelector('#seek').disabled===false);
  await page.waitForFunction(()=>document.querySelector('#time').textContent.includes('0:13'));
  assert.equal(referrer,origin+'/');
  assert.equal(embed.searchParams.get('origin'),origin);
  assert.equal(embed.searchParams.get('start'),'10');assert.equal(embed.searchParams.get('end'),'20');
  await page.locator('#seek').evaluate(el=>{el.value=17;el.dispatchEvent(new Event('input'))});
  assert.equal(await page.evaluate(()=>player.position),17);
  await page.evaluate(()=>player.position=21);
  await page.waitForFunction(()=>player.state===2);
  await page.goto(origin+'/youtube-player.html?id=%3Cscript%3E');
  assert.equal(await page.locator('iframe').count(),0);
  assert.equal(await page.locator('#status').textContent(),'Invalid video');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
});
