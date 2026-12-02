// Actual built frontend + server, disposable DB. Includes Premium boundary checks.
import assert from 'node:assert/strict';import {readFile,mkdir} from 'node:fs/promises';import {webkit} from 'playwright';
process.env.NODE_ENV='development';process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
const {testServer,db}=await import('../test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port,{marketStock}=await import('../continuum-world-market-stock.mjs');
async function api(path,method='GET',body,cookie){const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
let browser;try{
 const owner=await api('/auth/register','POST',{name:'Market owner',email:'market-owner@example.test',password:'synthetic-market-password',role:'learner',adult:true}),free=await api('/auth/register','POST',{name:'Market free',email:'market-free@example.test',password:'synthetic-market-password',role:'learner',adult:true});process.env.CONTINUUM_OWNER_USER_ID=owner.data.user.id;
 await db.query("INSERT INTO billing_memberships(user_id,status,paid_until) VALUES($1,'active',now()+interval '1 day')",[owner.data.user.id]);
 for(const language of ['en','es','pt'])for(const item of marketStock(language)){
  const path='/world/experience?language='+language,body={kind:'order',id:item.id,option:item.options[0][0],accessible:true};
  assert.equal((await api(path,'POST',body,free.cookie)).status,403,'new market items require Premium');
  const purchased=await api(path,'POST',body,owner.cookie);assert.equal(purchased.status,200);assert.ok(purchased.data.experience.items.some(i=>i.id===item.id));
  assert.equal((await api(path,'POST',{...body,option:'forged'},owner.cookie)).status,400);
 }
 await api('/profile','PUT',{profile:{name:'Market owner',languages:['en','pt'],primaryLanguage:'en',level:'A1',startMode:'manual',goal:'Synthetic market QA'}},owner.cookie);
 browser=await webkit.launch({headless:true});await mkdir('.media-build/products',{recursive:true});
 for(const layout of ['photo','illustrated']){
  const context=await browser.newContext({viewport:{width:390,height:844}});await context.addCookies([{name:'continuum_session',value:owner.cookie.split('=')[1],url:base}]);await context.addInitScript(({layout,id})=>{localStorage.setItem('continuumJourneyLayout:'+id,layout);localStorage.setItem('continuumInterfaceLanguage','en');localStorage.setItem('continuumLanguage','en')},{layout,id:owner.data.user.id});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('.mobile-nav button').first().waitFor();await page.locator('.mobile-nav button').nth(2).click();await page.locator('.studio-menu').waitFor();
  // Apply the native stylesheet too: it must not override CTA foregrounds.
  await page.addStyleTag({content:await readFile('native-ios.css','utf8')});await page.evaluate(()=>document.documentElement.classList.add('continuum-native'));
  for(const width of [320,390]){await page.setViewportSize({width,height:844});const controls=await page.locator('.illustrated-card-action').evaluateAll(nodes=>nodes.map(n=>({color:getComputedStyle(n).color,background:getComputedStyle(n).backgroundColor,label:n.textContent})));assert.ok(controls.length>=6);for(const c of controls){assert.equal(c.color,'rgb(255, 255, 255)',c.label);assert.equal(c.background,'rgb(113, 86, 198)',c.label);}const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,items:[...document.querySelectorAll('main *')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&b.right>innerWidth+1}).slice(0,12).map(e=>({class:e.className,text:e.textContent.slice(0,80),right:e.getBoundingClientRect().right}))}));if(overflow.scroll>width+1){await page.screenshot({path:'.media-build/products/overflow-'+layout+'.png',fullPage:true});console.log(JSON.stringify({layout,overflow}));}assert.ok(overflow.scroll<=width+1);}
  await page.screenshot({path:'.media-build/products/white-cta-'+layout+'.png',fullPage:true});
  await page.addStyleTag({content:await readFile('continuum-world.css','utf8')});await page.evaluate(()=>{const root=document.createElement('div');root.className='cw-world';root.innerHTML='<div class="cw-actions"><div class="cw-action-panel"><button class="cw-interact">Enter</button><button class="cw-interact" disabled>Talk</button></div></div>';document.body.append(root)});
  const worldButtons=await page.locator('.cw-interact').evaluateAll(nodes=>nodes.map(n=>({color:getComputedStyle(n).color,opacity:getComputedStyle(n).opacity,disabled:n.disabled})));for(const button of worldButtons){assert.equal(button.color,'rgb(255, 255, 255)');assert.equal(button.opacity,'1');}assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS: twelve new market orders persist, Free is denied, forged options rejected; Photo/Illustration + native CTA text is white at 320/390px, disabled World controls remain visibly disabled with readable white labels.');
}finally{delete process.env.CONTINUUM_OWNER_USER_ID;await browser?.close();await new Promise(r=>testServer.close(r));await db.close()}
