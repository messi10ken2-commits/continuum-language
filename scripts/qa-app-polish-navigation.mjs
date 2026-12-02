// Disposable learner/teacher/owner accounts. No production account changes.
import assert from 'node:assert/strict';
import {webkit} from 'playwright';
process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;delete process.env.CONTINUUM_OWNER_USER_ID;
const {testServer,db}=await import('../test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
async function api(path,method,body,cookie){const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});assert.ok(r.ok,path);return {data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
let browser;
try{
 const learner=await api('/auth/register','POST',{name:'Interface learner',email:'interface-learner@example.test',password:'synthetic-interface-password',role:'learner',adult:true});
 await api('/profile','PUT',{profile:{name:'Interface learner',languages:['en'],primaryLanguage:'en',level:'A1',startMode:'manual',goal:'Synthetic QA'}},learner.cookie);
 const teacher=await api('/auth/register','POST',{name:'Interface teacher',email:'interface-teacher@example.test',password:'synthetic-interface-password',role:'teacher',adult:true});
 await db.query("INSERT INTO teacher_profiles(user_id,data,status) VALUES($1,$2::jsonb,'pending')",[teacher.data.user.id,JSON.stringify({name:'Interface teacher',languages:['en']})]);
 browser=await webkit.launch({headless:true});
 for(const role of ['learner','owner','teacher']){
  const account=role==='teacher'?teacher:learner;if(role==='owner')process.env.CONTINUUM_OWNER_USER_ID=learner.data.user.id;else delete process.env.CONTINUUM_OWNER_USER_ID;
  const context=await browser.newContext({viewport:{width:390,height:844}});await context.addCookies([{name:'continuum_session',value:account.cookie.split('=')[1],url:base}]);await context.addInitScript(id=>{localStorage.setItem('continuumInterfaceLanguage','en');localStorage.setItem('continuumJourneyLayout:'+id,'photo');localStorage.setItem('continuumLanguage','en')},account.data.user.id);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/?open=account',{waitUntil:'domcontentloaded'});await page.locator('.account-settings').waitFor();
  assert.equal(await page.locator('.mobile-nav button').count(),role==='owner'?6:5);
  await page.locator('.settings-group details').filter({hasText:'Help & contact'}).locator('summary').click();await page.locator('.account-support button').click();await page.locator('.ops-support').waitFor();
  await page.locator('.mobile-nav button').filter({hasText:/^Account$/}).click();await page.locator('.account-settings').waitFor();
  assert.equal(await page.locator('.settings-link[href="/terms"]').count(),1);assert.equal(await page.locator('.settings-link[href="/privacy"]').count(),1);
  if(role==='owner'){await page.locator('.mobile-nav button').filter({hasText:/^Admin$/}).click();await page.locator('.owner-console').waitFor();}
  for(const width of [320,390,1440]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),role+' overflow '+width);}
  assert.deepEqual(errors,[]);await context.close();console.log('PASS '+role+': Account/Support, legal rows, preserved navigation, owner-only Admin, 320–1440px');
 }
 const guest=await browser.newPage({viewport:{width:320,height:844}});await guest.goto(base,{waitUntil:'domcontentloaded'});await guest.locator('.entry-shell').waitFor();assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log('PASS signed-out entry at 320px');
}finally{delete process.env.CONTINUUM_OWNER_USER_ID;await browser?.close();await new Promise(r=>testServer.close(r));await db.close()}
