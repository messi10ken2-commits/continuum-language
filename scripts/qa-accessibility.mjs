// Disposable learner/teacher accounts; axe-core WCAG checks of real page markup.
// QA_AXE_MODULE can point at an external @axe-core/playwright installation.
import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import {webkit} from 'playwright';
const {default:AxeBuilder}=await import(process.env.QA_AXE_MODULE||'@axe-core/playwright');
process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
const {testServer,db}=await import('../test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
let browser;const results=[];
async function api(path,method,body,cookie){const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)});assert.ok(r.ok,path+' '+r.status);return {data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
try{
 await mkdir('.media-build/accessibility',{recursive:true});const accounts={};
 for(const role of ['learner','teacher']){const a=await api('/auth/register','POST',{name:'Accessibility '+role,email:'a11y-'+role+'@example.test',password:'synthetic-a11y-password',role,adult:true});accounts[role]=a;if(role==='learner')await api('/profile','PUT',{profile:{name:a.data.user.name,languages:['en','ja','pt','es'],primaryLanguage:'en',level:'A1',startMode:'manual',goal:'Synthetic accessibility check'}},a.cookie);else await db.query("INSERT INTO teacher_profiles(user_id,data,status) VALUES($1,$2,'approved')",[a.data.user.id,{name:a.data.user.name,languages:['en'],timezone:'UTC'}]);}
 browser=await webkit.launch({headless:true});
 for(const locale of (process.env.QA_A11Y_LOCALES||'en,ja,ar').split(','))for(const layout of ['photo','illustrated'])for(const role of ['learner','teacher']){
  const a=accounts[role];await api('/interface-language','PUT',{language:locale},a.cookie);const context=await browser.newContext({viewport:{width:390,height:844}});await context.addCookies([{name:'continuum_session',value:a.cookie.split('=')[1],url:base}]);await context.addInitScript(({id,layout,locale})=>{localStorage.setItem('continuumJourneyLayout:'+id,layout);localStorage.setItem('continuumInterfaceLanguage',locale);localStorage.setItem('continuumLanguage','en')},{id:a.data.user.id,layout,locale});const page=await context.newPage();await page.goto(base,{waitUntil:'domcontentloaded'});const nav=page.locator('.mobile-nav button');await nav.first().waitFor();
  async function check(label){await page.waitForTimeout(100);const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();results.push({locale,layout,role,page:label,violations:audit.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,html:n.html.slice(0,200),summary:n.failureSummary}))})),incomplete:audit.incomplete.map(v=>({id:v.id,nodes:v.nodes.length}))});await writeFile('.media-build/accessibility/results.json',JSON.stringify(results,null,2));}
  for(let i=0;i<await nav.count();i++){await nav.nth(i).click();await check('nav-'+i);if(await page.locator('.account-settings').count()){await page.locator('.account-settings .setting-row').evaluateAll(rows=>rows.forEach(r=>r.open=true));await check('expanded-account');}}
  await context.close();console.log('CHECKED accessibility',locale,layout,role);
 }
 await writeFile('.media-build/accessibility/results.json',JSON.stringify(results,null,2));const failures=results.filter(r=>r.violations.length);console.log(JSON.stringify({screens:results.length,failures:failures.map(r=>({...r,violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))}))}));assert.equal(failures.length,0,'WCAG violations; see .media-build/accessibility/results.json');
}finally{await browser?.close();await new Promise(r=>testServer.close(r));await db.close()}
