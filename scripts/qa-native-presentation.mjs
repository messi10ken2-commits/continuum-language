// Render real app components with native CSS arriving before the global styles,
// as in the bundled app. Xcode XCTest covers the complete account and tabs.
import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';import {webkit} from 'playwright';
const dir=new URL('../.media-build/native-presentation/',import.meta.url);await mkdir(dir,{recursive:true});
await writeFile(new URL('index.html',dir),'<!doctype html><html class="continuum-native"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><div id="root"></div><script type="module" src="./entry.jsx"></script></html>');
await writeFile(new URL('entry.jsx',dir),`
import React from 'react';import {createRoot} from 'react-dom/client';
import '../../native-ios.css';
import '../../journey.css';import '../../illustrated-world.css';import '../../styles.css';import '../../features.css';import '../../rpg-world.css';import '../../reference-layout.css';import '../../quest-continuity.css';import '../../approved-illustrated.css';import '../../continuum-ui.css';import '../../light-learning.css';
import SentenceAudio from '../../SentenceAudio.jsx';import {JourneyLayoutContext} from '../../JourneyLayout.jsx';import Membership from '../../Membership.jsx';import {AppHeader} from '../../AppHeader.jsx';import {LearningShortcuts} from '../../LearnerNavigation.jsx';import QuestionPrompt from '../../QuestionPrompt.jsx';import {setInterfaceLanguage,t} from '../../interface-runtime.mjs';import {revealNativeEditor} from '../../native-presentation.mjs';
const root=createRoot(document.getElementById('root'));const data={membership:{premium:false},tickets:[],courses:[],ticketProgrammeAvailable:false};
window.renderNative=(locale,layout,sequence)=>{setInterfaceLanguage(locale,{persist:false});document.documentElement.dir=locale==='ar'?'rtl':'ltr';root.render(<JourneyLayoutContext.Provider value={{layout,setLayout:()=>{}}}><div data-case={sequence} className={'app journey-app learner-journey continuum-ui ui-'+layout+(layout==='illustrated'?' illustrated-world approved-illustrated quest-continuity':'')}><main><AppHeader user={{id:'demo'}} language="en" onLanguage={()=>{}} onAccount={()=>{}}/><div className="content"><LearningShortcuts onNavigate={()=>{}}/><section className="panel light-town"><QuestionPrompt question={{prompt:'Choose the meaning.\\nMy name is Elena.'}} lesson={{language:'en',locale:'en-US'}}/><div className="light-game-choices"><button>私の名前はエレナです。</button><button>彼女の名前はマヤです。</button></div><SentenceAudio text="My name is Elena." lang="en-US" compact/><label>Practice<textarea aria-label="Practice"/></label><button className="primary">{t('Continue')}</button></section><Membership key={sequence} user={{id:'demo',role:'learner'}} initialData={data}/><dialog className="native-test-sheet"><button onClick={e=>e.currentTarget.closest('dialog').close()}>Close</button><label>Message<textarea/></label></dialog></div><nav className="mobile-nav" style={{gridTemplateColumns:'repeat(5,minmax(0,1fr))'}}>{['Overview','Learn','Practice','Classes','Account'].map(n=><button key={n} className={n==='Account'?'active':''}><span>{t(n)}</span></button>)}</nav></main></div></JourneyLayoutContext.Provider>);};window.revealNativeEditor=()=>revealNativeEditor(document);window.renderNative('en','photo',0);
`);
const vite=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});await vite.listen();
let browser;const results=[];
try{
 browser=await webkit.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/billing',route=>route.fulfill({json:{membership:{premium:false},tickets:[],courses:[],ticketProgrammeAvailable:false}}));
 await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/.media-build/native-presentation/index.html');await page.waitForFunction(()=>typeof window.renderNative==='function');
 let sequence=0;
 for(const [width,height] of [[320,740],[390,844],[430,932],[844,390],[956,440]])for(const layout of ['photo','illustrated'])for(const locale of ['en','ja','ar']){
  sequence++;await page.setViewportSize({width,height});await page.evaluate(args=>window.renderNative(...args),[locale,layout,sequence]);await page.waitForFunction(n=>document.querySelector('[data-case]')?.dataset.case===String(n),sequence);await page.evaluate(()=>document.fonts.ready);
  const geometry=await page.evaluate(()=>{
   const visible=element=>element.getBoundingClientRect().width>0;const targets=[...document.querySelectorAll('.continuum-header button,.continuum-header select,.mobile-nav button,.light-game-choices button,.sentence-audio button,.primary')].filter(visible);
   const short=targets.filter(e=>e.getBoundingClientRect().height<43.5||e.getBoundingClientRect().width<43.5).map(e=>e.outerHTML.slice(0,100));
   const headerNode=document.querySelector('.continuum-header'),header=headerNode.getBoundingClientRect(),parts=[...headerNode.children].map(e=>e.getBoundingClientRect()),headerOverlap=parts.some((a,i)=>parts.slice(i+1).some(b=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)),bar=document.querySelector('.mobile-nav').getBoundingClientRect();
   const overlaps=[...document.querySelectorAll('.store-plan-features li')].some(row=>{const a=row.querySelector(':scope>span')?.getBoundingClientRect(),b=row.querySelector(':scope>strong')?.getBoundingClientRect();return a&&b&&Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1});
   return {short,overlaps,overflow:document.documentElement.scrollWidth>innerWidth+1,headerHeight:header.height,headerOverlap,navBottom:bar.bottom};
  });assert.deepEqual(geometry.short,[],JSON.stringify({width,height,layout,locale,...geometry}));assert.equal(geometry.overflow,false,JSON.stringify({width,layout,locale}));assert.equal(geometry.overlaps,false);assert.equal(geometry.headerOverlap,false,JSON.stringify({width,height,layout,locale,...geometry}));assert.ok(Math.abs(geometry.navBottom-height)<2);
  await page.evaluate(()=>{document.documentElement.classList.add('native-keyboard-open');document.querySelector('textarea').focus();window.revealNativeEditor();});assert.equal(await page.locator('.mobile-nav').isVisible(),false,'Tab bar must hide for the resized keyboard viewport');
  await page.evaluate(()=>document.documentElement.classList.remove('native-keyboard-open'));
  await page.locator('dialog').evaluate(dialog=>dialog.showModal());const sheet=await page.locator('dialog').boundingBox();assert.ok(sheet.height<=height&&sheet.y>=0);await page.locator('dialog button').click();
  if(width===390&&locale==='en'){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:new URL(layout+'-iphone.png',dir).pathname,fullPage:true});}
  results.push({width,height,layout,locale,pass:true});
 }
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.primary').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s');assert.deepEqual(errors,[]);
 await writeFile(new URL('results.json',dir),JSON.stringify(results,null,2));console.log('PASS: 30 native WebKit layouts; Photo/Illustration, EN/JA/RTL, small/large/landscape phones, 44pt controls, membership, keyboard, dialogs and reduced motion.');
}finally{await browser?.close();await vite.close();}
