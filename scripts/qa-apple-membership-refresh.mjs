// Render real Membership/StoreKit UI at the fragment boundary used by App.
// Apple responses and StoreKit are synthetic; no real account or purchase is touched.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright';
const source=await readFile(new URL('../main.jsx',import.meta.url),'utf8');
const key=source.match(/<React\.Fragment key=\{([^}]+)\}>/);
assert.ok(key&&key[1].includes('membershipRevision'),'Locate the actual App membership refresh boundary');
const userId='d723bf91-43dc-498c-aab9-06016eb6fc63';
const native=`window.Capacitor.isNativePlatform=()=>true;window.Capacitor.getPlatform=()=>"ios";window.appleFixture={pending:0,finished:0,restored:0};export const Native={
 localStoreKitStatus:async()=>({enabled:false}),products:async()=>({products:[{id:'com.continuum.premium.monthly',months:1,price:'$9.99',trialDays:3}]}),
 pendingPurchases:async()=>{window.appleFixture.pending++;return {transactionIds:['1002']}},finishTransaction:async()=>{window.appleFixture.finished++},restore:async()=>{window.appleFixture.restored++;return {transactionIds:['1002']}},addListener:async()=>({remove:async()=>{}}),manageSubscriptions:async()=>{}
};`;
const entry=`import React,{useState,useEffect} from 'react';import{createRoot}from'react-dom/client';import Membership from '/Membership.jsx';
window.Capacitor.isNativePlatform=()=>true;window.Capacitor.getPlatform=()=>"ios";
function Fixture(){const [membershipRevision,setMembershipRevision]=useState(0),[tab,setTab]=useState('Account');const user={id:'${userId}',role:'learner'};
 useEffect(()=>{const changed=()=>setMembershipRevision(n=>n+1);window.addEventListener('continuum-membership-changed',changed);return()=>window.removeEventListener('continuum-membership-changed',changed)},[]);
 return React.createElement(React.Fragment,{key:${key[1]}},React.createElement('input',{'aria-label':'Unsaved account note'}),React.createElement(Membership,{user}));
}createRoot(document.getElementById('root')).render(React.createElement(Fixture));`;
const server=await createServer({configFile:false,publicDir:false,plugins:[{name:'apple-refresh-fixture',enforce:'pre',resolveId(id){if(id.endsWith('/native-runtime.mjs'))return '\0synthetic-storekit';if(id==='virtual:apple-refresh')return '\0apple-refresh.jsx';},load(id){if(id==='\0synthetic-storekit')return native;if(id==='\0apple-refresh.jsx')return entry;}}],server:{host:'127.0.0.1',port:0,hmr:false},appType:'custom'});
server.middlewares.use('/__apple-refresh',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<html><body><div id="root"></div><script>window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>"ios"};localStorage.setItem("continuumInterfaceLanguage","en");</script><script type="module" src="/@id/virtual:apple-refresh"></script></body></html>')});
let browser;
try{
 await server.listen();const name=process.env.QA_BROWSER||'chromium';browser=await({chromium,webkit})[name].launch({headless:true,...(name==='chromium'?{executablePath:process.env.QA_BROWSER_EXECUTABLE,args:['--no-sandbox']}:{} )});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let premium=true,verifications=0,billingReads=0;
 await page.route('**/api/billing',r=>{billingReads++;return r.fulfill({json:{membership:{premium,adFree:premium,status:premium?'active':'free',source:premium?'apple_sandbox':'free',paidUntil:premium?'2030-01-01T00:00:00Z':null},tickets:[],courses:[],ticketProgrammeAvailable:false}})});
 await page.route('**/api/billing/apple',r=>{if(r.request().method()==='POST'){verifications++;return r.fulfill({json:{verified:true,active:premium,accessUntil:premium?'2030-01-01T00:00:00Z':null}})}return r.fulfill({json:{enabled:true,purchasesEnabled:true,appleAccountToken:userId,productIds:['com.continuum.premium.monthly']}})});
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__apple-refresh');await page.waitForFunction(()=>window.appleFixture?.finished>0,null,{timeout:60000});
 await page.waitForTimeout(750);assert.equal(verifications,1,'Account remount must not restart automatic Apple verification');
 await page.getByLabel('Unsaved account note').fill('Keep this draft');
 const beforeReads=billingReads;await page.evaluate(()=>window.dispatchEvent(new Event('continuum-membership-changed')));
 await page.waitForTimeout(250);assert.ok(billingReads>beforeReads,'Membership must still reload server data');assert.equal(verifications,1);assert.equal(await page.getByLabel('Unsaved account note').inputValue(),'Keep this draft');
 const purchasePanel=page.locator('.apple-purchase-panel');
 await purchasePanel.getByRole('button',{name:'Refresh membership',exact:true}).click();await page.waitForFunction(()=>window.appleFixture.finished>=2);assert.equal(verifications,2,'Explicit refresh still verifies');
 await purchasePanel.getByRole('button',{name:'Restore purchases',exact:true}).click();await page.waitForFunction(()=>window.appleFixture.finished>=3);assert.equal(verifications,3);assert.equal(await page.evaluate(()=>window.appleFixture.restored),1);
 premium=false;await purchasePanel.getByRole('button',{name:'Refresh membership',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.membership-panel')&&!document.querySelector('.membership-panel').classList.contains('premium-active'));
 await page.waitForTimeout(500);assert.ok(verifications>=4&&verifications<=5,'Expiry settles instead of restarting recovery indefinitely');assert.deepEqual(errors,[]);
 console.log('PASS '+name+': App fragment preserves Account state; real Membership reloads and explicit Apple refresh/restore/expiry settle without a recovery loop.');
}finally{await browser?.close();await server.close()}
