// Real React offer components and application styles in WebKit. Billing is a
// deterministic fixture; no production accounts, purchases or entitlements change.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {webkit} from 'playwright';
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';
import Guide from '/PremiumGuide.jsx';import Membership from '/Membership.jsx';import {setInterfaceLanguage} from '/interface-runtime.mjs';
${['journey','illustrated-world','styles','features','reference-layout','approved-illustrated','continuum-ui','app-polish','premium-presentation','native-ios'].map(x=>`import '/${x}.css';`).join('\n')}
const q=new URLSearchParams(location.search);setInterfaceLanguage(q.get('locale'),{persist:false});document.documentElement.dir=q.get('locale')==='ar'?'rtl':'ltr';
const user={id:'premium-preview',role:'learner'},premium=q.get('premium')==='true';
window.data={membership:{premium,status:premium?'active':'free'},courses:[],tickets:[],ticketProgrammeAvailable:false};
createRoot(document.getElementById('root')).render(React.createElement('div',{className:'app app-polished continuum-ui ui-'+q.get('layout')},React.createElement('main',null,React.createElement('div',{className:'content'},React.createElement(Guide,{compact:true,premium,user,onAccount:()=>window.accountCalls++}),React.createElement('div',{className:'account-settings'},React.createElement('details',{className:'setting-row',open:true},React.createElement('summary',null,'Membership'),React.createElement('div',{className:'setting-content'},React.createElement(Membership,{user,initialData:window.data,onLearn:()=>window.learnCalls++}))))))));`;
const vite=await createServer({configFile:false,cacheDir:'.media-build/premium-vite-cache',server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'premium-fixture',resolveId(id){if(id==='virtual:premium.jsx')return '\0premium.jsx'},load(id){if(id==='\0premium.jsx')return entry},configureServer(s){s.middlewares.use('/__premium',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<html class="continuum-native"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>window.accountCalls=0;window.learnCalls=0;window.Capacitor={isNativePlatform:()=>true}</script><script type="module" src="/@id/virtual:premium.jsx"></script></body></html>')})}}]});
let browser;try{
 await vite.listen();browser=await webkit.launch({headless:true});await mkdir('.media-build/premium',{recursive:true});let cases=0;const errors=[];
 for(const locale of (process.env.PREMIUM_QA_LOCALES||'en,ja,es,pt,zh,fr,ko,id,ru,ar').split(','))for(const layout of ['photo','illustrated'])for(const premium of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(15000);await page.route('**/api/**',r=>r.fulfill({json: new URL(r.request().url()).pathname==='/api/billing'?{membership:{premium,status:premium?'active':'free'},courses:[],tickets:[],ticketProgrammeAvailable:false}:{}}));
  await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+`/__premium?locale=${locale}&layout=${layout}&premium=${premium}`,{waitUntil:'domcontentloaded',timeout:30000});await page.locator('.premium-guide-action').waitFor();
  await page.locator('.premium-guide-action').click();assert.equal(await page.evaluate(()=>accountCalls),1);
  const guide=page.locator('.premium-guide').first();await guide.locator('summary').click();assert.equal(await guide.locator('article:visible').count(),8);assert.equal(await guide.locator('article').filter({has:page.locator('svg.lucide-map-pin')}).count(),1);await guide.locator('summary').click();
  if(!premium){const details=page.locator('.premium-offer-details');await details.locator('summary').click();assert.equal(await details.getAttribute('open'),'');assert.equal(await details.locator('.store-plan-features li:visible').count(),8);await details.locator('summary').click();}
  for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({locale,layout,premium,width}));
   const metrics=await page.locator('.premium-celebration').evaluateAll(nodes=>nodes.map(n=>{const copy=n.querySelector('.premium-celebration-copy').getBoundingClientRect(),img=n.querySelector('img').getBoundingClientRect(),b=n.querySelector('button');return {overlap:Math.min(copy.right,img.right)-Math.max(copy.left,img.left)>1,ink:getComputedStyle(n.querySelector('h2,h3')).color,buttonHeight:b?.getBoundingClientRect().height||48,width:n.clientWidth,scroll:n.scrollWidth,copyFits:n.querySelector('.premium-celebration-copy').scrollWidth<=n.querySelector('.premium-celebration-copy').clientWidth+1}}));
   for(const m of metrics){assert.equal(m.overlap,false,JSON.stringify({locale,layout,width,m}));assert.equal(m.ink,'rgb(255, 255, 255)');assert.ok(m.buttonHeight>=44);assert.ok(m.copyFits,JSON.stringify({locale,layout,premium,width,m}));}cases++;
  }
  if(!premium&&layout==='illustrated'&&['en','ja'].includes(locale)){await page.setViewportSize({width:390,height:844});await guide.screenshot({path:'.media-build/premium/studio-'+locale+'.png'});await page.locator('.premium-offer').screenshot({path:'.media-build/premium/account-'+locale+'.png'});}
  console.log('Verified',locale,layout,premium?'Premium':'Free');await page.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS '+cases+' WebKit native cases: selected locales, Photo/Illustration, Free/Premium, 320/390/768px; no overflow/copy overlap, white headings, real CTA/disclosures, complete benefits and city MapPin.');
}finally{await browser?.close();await vite.close()}
