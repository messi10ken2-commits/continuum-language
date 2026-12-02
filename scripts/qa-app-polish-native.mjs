// Actual React controls and WebKit; a deterministic native bridge, no real purchases.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {webkit} from 'playwright';
const mock=`window.fixture={pending:[],calls:[],prefs:[],permission:'granted',failSchedule:false,failPush:false};
const f=window.fixture;
f.Native={localStoreKitStatus:async()=>({enabled:false}),manageSubscriptions:async()=>{f.calls.push('manage')},restore:async()=>({transactionIds:['fixture-transaction']}),finishTransaction:async()=>{f.calls.push('finish')}};
f.notifications={getPending:async()=>({notifications:f.pending}),requestPermissions:async()=>{f.calls.push('permission');return {display:f.permission}},cancel:async()=>{f.pending=[];f.calls.push('cancel')},schedule:async({notifications})=>{if(f.failSchedule)throw Error('Schedule unavailable');f.pending=notifications;f.calls.push('schedule')}};
f.Share={share:async()=>{f.calls.push('share')}};
f.push={configuration:async()=>({enabled:true}),preferences:()=>f.prefs,enable:async cats=>{if(f.failPush)throw Error('offline');f.prefs=cats;f.calls.push('push:'+cats.join(','))},disable:async()=>{f.prefs=[];f.calls.push('push:off')}};`;
const entry=`import React from 'react';
import {createRoot} from 'react-dom/client';
import NativeAccountTools from '/NativeAccountTools.jsx';import PremiumGuide from '/PremiumGuide.jsx';
import {setInterfaceLanguage} from '/interface-runtime.mjs';
${['journey','illustrated-world','styles','features','reference-layout','approved-illustrated','continuum-ui','native-ios','app-polish','premium-presentation'].map(n=>`import '/${n}.css';`).join('\n')}
setInterfaceLanguage(new URLSearchParams(location.search).get('locale')||'en',{persist:false});
createRoot(document.getElementById('root')).render(React.createElement('div',{className:'app continuum-ui ui-illustrated app-polished'},React.createElement('main',null,React.createElement('div',{className:'content'},React.createElement(NativeAccountTools,{user:{id:'native-qa',role:'learner'}}),React.createElement(PremiumGuide,{user:{id:'native-qa'},premium:false,compact:true,onAccount:()=>window.fixture.calls.push('membership')})))));`;
const vite=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'native-control-fixture',enforce:'pre',resolveId(id){if(id==='virtual:polish-entry')return '\0polish-entry';if(id==='./native-runtime.mjs')return '\0bridge';if(id==='./native-push.mjs')return '\0push';if(id==='@capacitor/local-notifications')return '\0notifications';if(id==='@capacitor/share')return '\0share'},load(id){if(id==='\0polish-entry')return entry;if(id==='\0bridge')return 'export const Native=window.fixture.Native';if(id==='\0push')return 'export const remotePushManager=()=>window.fixture.push';if(id==='\0notifications')return 'export const LocalNotifications=window.fixture.notifications';if(id==='\0share')return 'export const Share=window.fixture.Share'},configureServer(server){server.middlewares.use('/__polish',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<html class="continuum-native"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>${mock}</script><script type="module" src="/@id/virtual:polish-entry"></script></body></html>`)})}}]});
let browser;
try{
 await vite.listen();const base='http://127.0.0.1:'+vite.httpServer.address().port;
 browser=await webkit.launch({headless:true});await mkdir('.media-build/app-polish',{recursive:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
 await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;return route.fulfill({json:path==='/api/billing/apple'?{enabled:true}:path==='/api/account/deletion-request'?{processingDays:30}: {ok:true}})});
 await page.goto(base+'/__polish',{waitUntil:'domcontentloaded',timeout:60000});
 const reminder=page.getByRole('switch',{name:'Learning reminder',exact:true}),time=page.getByLabel('Reminder time',{exact:true});
 await reminder.waitFor();await page.waitForFunction(()=>!document.querySelector('.settings-time input').disabled);
 assert.equal(await page.evaluate(()=>fixture.calls.length),0,'no permission or purchase on mount');
 await reminder.check();await page.waitForFunction(()=>fixture.pending.length===1);assert.equal(await reminder.isChecked(),true);
 await time.fill('18:30');await page.getByRole('button',{name:'Save reminder',exact:true}).click();await page.waitForFunction(()=>fixture.pending[0]?.schedule.on.hour===18);assert.equal(await page.evaluate(()=>fixture.pending[0].schedule.on.minute),30);
 await reminder.uncheck();await page.waitForFunction(()=>fixture.pending.length===0);assert.equal(await reminder.isChecked(),false);
 await page.evaluate(()=>fixture.permission='denied');await reminder.click();await page.getByRole('status').filter({hasText:'Notification permission is not enabled.'}).waitFor();assert.equal(await reminder.isChecked(),false);
 await page.evaluate(()=>{fixture.permission='granted';fixture.failSchedule=true});await reminder.click();await page.getByRole('status').filter({hasText:'Schedule unavailable'}).waitFor();assert.equal(await reminder.isChecked(),false);await page.evaluate(()=>fixture.failSchedule=false);
 const classes=page.getByRole('switch',{name:'Class updates',exact:true}),messages=page.getByRole('switch',{name:'Class messages',exact:true});
 await classes.check();await page.waitForFunction(()=>fixture.prefs.includes('classes'));await messages.check();await page.waitForFunction(()=>fixture.prefs.length===2);await classes.uncheck();await page.waitForFunction(()=>fixture.prefs.length===1);await messages.uncheck();await page.waitForFunction(()=>fixture.prefs.length===0);
 await page.evaluate(()=>fixture.failPush=true);await classes.click();await page.getByRole('status').filter({hasText:'could not be saved'}).waitFor();assert.equal(await classes.isChecked(),false);await page.evaluate(()=>fixture.failPush=false);
 await page.getByRole('button',{name:'Manage subscription',exact:true}).click({position:{x:12,y:20}});await page.waitForFunction(()=>fixture.calls.includes('manage'));
 await page.getByRole('button',{name:'Restore purchases',exact:true}).click();await page.waitForFunction(()=>fixture.calls.includes('finish'));
 await page.getByRole('button',{name:'Share Continuum',exact:true}).click();await page.waitForFunction(()=>fixture.calls.includes('share'));
 await page.getByRole('switch',{name:'Optional AI services'}).check();assert.equal(await page.evaluate(()=>localStorage.getItem('continuumNativeAIConsent:v1:native-qa')),'yes');
 await page.locator('.settings-danger-section>summary').click();await page.getByRole('button',{name:'Request account deletion',exact:true}).click();assert.equal(await page.getByLabel('Confirm your password').getAttribute('required'),'');await page.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await page.getByLabel('Confirm your password').count(),0);
 const guide=page.locator('.premium-guide');assert.ok((await guide.boundingBox()).height<480,'Premium invitation stays compact with approved hero finish');await page.locator('.premium-guide-details>summary').click();assert.equal(await guide.locator('article').count(),8);await page.locator('.premium-guide-details>summary').click();
 for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'native settings overflow '+width);assert.ok(await page.locator('.settings-toggle').evaluateAll(rows=>rows.every(r=>r.getBoundingClientRect().height>=44)));assert.equal(await page.getByRole('button',{name:'Manage subscription',exact:true}).evaluate(b=>getComputedStyle(b).boxShadow),'none');}
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'.media-build/app-polish/native-settings.png',fullPage:true});
 for(const locale of ['ja','ar']){await page.goto(base+'/__polish?locale='+locale,{waitUntil:'domcontentloaded',timeout:60000});await page.locator('.settings-time input').waitFor();await page.setViewportSize({width:320,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),locale+' native overflow');await page.screenshot({path:'.media-build/app-polish/native-'+locale+'.png',fullPage:true});}
 assert.deepEqual(errors,[]);console.log('PASS WebKit: native reminder save/disable/denial/error, immediate push switches/rollback, whole-row manage/verified restore/share, AI consent, guarded deletion, compact Premium with all benefits; EN/JA/AR 320–768px.');
}finally{await browser?.close();await vite.close()}
