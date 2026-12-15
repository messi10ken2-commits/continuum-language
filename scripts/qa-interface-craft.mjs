import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright';
const dir=new URL('../.media-build/interface-craft/',import.meta.url);await mkdir(dir,{recursive:true});
await writeFile(new URL('entry.jsx',dir),`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import '../../styles.css';import '../../owner-console.css';import '../../continuum-ui.css';import '../../app-polish.css';import '../../premium-presentation.css';import '../../apple-interface.css';
import {installTactileInterface} from '../../tactile-interface.mjs';import WordTileBank from '../../WordTileBank.jsx';
window.stopTactile=installTactileInterface(document);
const words=['comendo.','estava','Ela'];
function Demo(){const [count,setCount]=useState(0),[selected,setSelected]=useState([]),[tab,setTab]=useState(0);
return <div className="app journey-app app-polished continuum-ui ui-photo"><aside><h2>Continuum</h2></aside><main><header className="continuum-header"><b>Continuum</b><button className="continuum-account" aria-label="Your account">K</button></header><div className="content"><div className="settings-heading"><h1>Your learning, at your pace.</h1><p>A little progress, every day.</p></div><section className="panel"><h2>Build a sentence</h2><p>Tap the words in order.</p><output>{selected.map(i=>words[i]).join(' ')}</output><WordTileBank tokens={words} answer="Ela estava comendo." locale="pt-BR" selected={selected} onChoose={i=>setSelected([...selected,i])}/><button className="text-button" onClick={()=>setSelected([])}>Clear</button><button className="primary" id="commit" onClick={()=>setCount(count+1)}>Continue</button><output id="count">{count}</output><button className="outline-button" disabled>Unavailable</button><a href="#details" className="text-button">Details</a></section><section className="settings-group" id="details"><h3>Preferences</h3><button className="settings-action">Learning language <span>Português</span></button><button className="settings-action">Display language <span>English</span></button></section><div className="studio-menu"><div className="studio-choice"><button className="studio-choice-open" aria-label="Open practice"/><strong>Practice with your companion</strong></div></div><section className="class-tabs"><button className="selected">Upcoming</button><button>History</button></section><label>Study goal<input aria-label="Study goal" placeholder="Ten minutes a day"/></label><details><summary>More options</summary><p>You can change these anytime.</p></details><div className="cw-world"><button id="world-control">Drive</button></div></div><nav className="mobile-nav learner-primary-nav">{['Home','Learn','Practice','Classes','Account'].map((s,i)=><button key={s} className={tab===i?'active':''} onClick={()=>setTab(i)}><span>{s}</span></button>)}</nav></main></div>;
}createRoot(document.getElementById('root')).render(<Demo/>);
`);
await writeFile(new URL('index.html',dir),'<html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="./entry.jsx"></script></body></html>');
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});await server.listen();
let browser;
try{for(const name of (process.env.QA_BROWSERS||'chromium,webkit').split(',')){
 browser=await ({chromium,webkit})[name].launch({headless:true,...(name==='chromium'?{executablePath:process.env.QA_BROWSER_EXECUTABLE,args:['--no-sandbox']}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/.media-build/interface-craft/index.html');
 const button=page.locator('#commit');await button.waitFor();
 const box=await button.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
 assert.equal(await button.getAttribute('data-ui-pressed'),'');assert.equal(await page.locator('#count').textContent(),'0');
 await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('#commit')).scale)<1,{},{timeout:3000});
 const pressState=await button.evaluate(e=>({scale:getComputedStyle(e).scale,data:{...e.dataset},style:e.getAttribute('style'),reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,hidden:document.hidden}));
 assert.ok(parseFloat(pressState.scale)<1,JSON.stringify({pressState,errors}));
 await page.mouse.up();assert.equal(await page.locator('#count').textContent(),'1');
 await page.mouse.down();assert.equal(await button.getAttribute('data-ui-pressed'),'');await page.mouse.move(box.x+box.width/2,box.y+box.height/2+20);assert.equal(await button.getAttribute('data-ui-pressed'),null);await page.mouse.up();
 // A canceled touch may never receive pointer-up: it must still release visually.
 await button.dispatchEvent('pointerdown',{pointerId:18,pointerType:'touch',isPrimary:true,button:0,clientX:10,clientY:10});assert.equal(await button.getAttribute('data-ui-pressed'),'');
 await button.dispatchEvent('pointercancel',{pointerId:18});assert.equal(await button.getAttribute('data-ui-pressed'),null);
 await button.focus();await page.keyboard.down('Space');assert.equal(await button.getAttribute('data-ui-pressed'),'');await page.keyboard.up('Space');assert.equal(await button.getAttribute('data-ui-pressed'),null);
 await page.getByRole('button',{name:'Unavailable'}).dispatchEvent('pointerdown',{pointerId:19,isPrimary:true,button:0});assert.equal(await page.getByRole('button',{name:'Unavailable'}).getAttribute('data-ui-pressed'),null);
 await page.locator('#world-control').dispatchEvent('pointerdown',{pointerId:20,isPrimary:true,button:0});assert.equal(await page.locator('#world-control').getAttribute('data-ui-pressed'),null);
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 await button.dispatchEvent('pointerdown',{pointerId:21,isPrimary:true,button:0});assert.equal(await button.getAttribute('data-ui-pressed'),'');assert.equal(await button.getAttribute('data-ui-touch'),null);await button.dispatchEvent('pointerup',{pointerId:21});
 await page.getByRole('button',{name:'Open practice'}).dispatchEvent('pointerdown',{pointerId:25,isPrimary:true,button:0});assert.equal(await page.locator('.studio-choice').getAttribute('data-ui-pressed'),'');await page.getByRole('button',{name:'Open practice'}).dispatchEvent('pointercancel',{pointerId:25});assert.equal(await page.locator('.studio-choice').getAttribute('data-ui-pressed'),null);
 const before=await page.locator('.word-builder-tiles button').allTextContents();await page.locator('.word-builder-tiles button').first().click();assert.deepEqual(await page.locator('.word-builder-tiles button').allTextContents(),before);
 await page.getByRole('button',{name:'Clear',exact:true}).click();assert.equal(await page.locator('.word-builder-tiles button:disabled').count(),0);
 for(const language of ['en','es','pt','fr','de','it','ja','ko','zh','ar']){
  await page.evaluate(lang=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr'},language);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow '+language+' '+width);}
 }
 await page.evaluate(()=>{document.documentElement.lang='en';document.documentElement.dir='ltr'});await page.setViewportSize({width:390,height:1000});
 await page.screenshot({path:new URL(name+'-photo.png',dir).pathname,fullPage:true});
 await page.locator('.app').evaluate(e=>{e.classList.replace('ui-photo','ui-illustrated')});await page.screenshot({path:new URL(name+'-illustrated.png',dir).pathname,fullPage:true});
 await page.emulateMedia({contrast:'more'});await page.waitForFunction(()=>getComputedStyle(document.querySelector('.continuum-header')).backdropFilter==='none');assert.equal(await page.locator('.continuum-header').evaluate(e=>getComputedStyle(e).backdropFilter),'none');
 await page.evaluate(()=>window.stopTactile());assert.equal(await page.locator('[data-ui-touch],[data-ui-pressed]').count(),0);assert.deepEqual(errors,[]);
 await context.close();await browser.close();browser=null;console.log('PASS '+name+': press/reversal, scroll cancellation, keyboard, disabled, World isolation, reduced motion/contrast, stable word tiles, ten languages at four widths.');
}}finally{await browser?.close();await server.close();}
