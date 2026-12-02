// Geometry checks for the actual Membership cards in both layouts and all UI locales.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright';
const dir=new URL('../.media-build/membership-layout/',import.meta.url);await mkdir(dir,{recursive:true});
await writeFile(new URL('index.html',dir),'<!doctype html><html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="./entry.jsx"></script></html>');
await writeFile(new URL('entry.jsx',dir),`
import React from 'react';import {createRoot} from 'react-dom/client';
import Membership from '../../Membership.jsx';import {setInterfaceLanguage} from '../../interface-runtime.mjs';
import '../../journey.css';import '../../illustrated-world.css';import '../../styles.css';import '../../features.css';import '../../rpg-world.css';import '../../reference-layout.css';import '../../quest-continuity.css';import '../../approved-illustrated.css';import '../../continuum-ui.css';import '../../app-polish.css';import '../../premium-presentation.css';
const root=createRoot(document.getElementById('root'));
const data={membership:{premium:false},tickets:[],courses:[],ticketProgrammeAvailable:false};
window.renderMembership=(locale,layout,sequence)=>{setInterfaceLanguage(locale,{persist:false});
 root.render(<div data-case={sequence} className={'app app-polished journey-app learner-journey continuum-ui ui-'+layout+(layout==='illustrated'?' illustrated-world approved-illustrated quest-continuity':'')}><main><div className="content"><div className={'account-settings'+(layout==='photo'?' photo-learner-account':'')}><div className="setting-content"><Membership key={sequence} user={{id:'layout-test',role:'learner'}} initialData={data} onLearn={()=>{}}/></div></div></div></main></div>);
};window.renderMembership('en','photo',0);
`);
const vite=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});await vite.listen();
const origin='http://127.0.0.1:'+vite.httpServer.address().port;
const results=[];
try{
 for(const name of (process.env.QA_BROWSERS||'chromium,webkit').split(',')){
  const browser=await({chromium,webkit})[name].launch({headless:true,...(name==='chromium'?{executablePath:process.env.QA_BROWSER_EXECUTABLE,args:['--no-sandbox']}:{} )});
  try{
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
   await page.route('**/api/billing',route=>route.fulfill({json:{membership:{premium:false},tickets:[],courses:[],ticketProgrammeAvailable:false}}));
   await page.goto(origin+'/.media-build/membership-layout/index.html');await page.waitForFunction(()=>typeof window.renderMembership==='function');
   let sequence=0;
   for(const width of [320,390,768,1280])for(const layout of ['photo','illustrated'])for(const locale of ['en','ja','es','pt','zh','fr','ko','id','ru','ar']){
    sequence++;await page.setViewportSize({width,height:1000});await page.evaluate(({locale,layout,sequence})=>window.renderMembership(locale,layout,sequence),{locale,layout,sequence});
    await page.waitForFunction(sequence=>document.querySelector('[data-case]')?.dataset.case===String(sequence),sequence);await page.evaluate(()=>document.fonts.ready);
    const geometry=await page.evaluate(()=>{
     const failures=[];document.querySelector('.premium-offer-details').open=true;
     for(const [index,row] of [...document.querySelectorAll('.store-plan-features li')].entries()){
      const label=row.querySelector(':scope > span'),value=row.querySelector(':scope > strong');if(!label)continue;
      for(const element of [label,value].filter(Boolean))if(element.scrollWidth>element.clientWidth+1)failures.push('text overflow in row '+index);
      if(value){const a=label.getBoundingClientRect(),b=value.getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)failures.push('overlap in row '+index);}
     }
     const world=[...document.querySelectorAll('.store-plan-feature-world')].map(row=>{const a=row.querySelector(':scope > span').getBoundingClientRect(),b=row.querySelector(':scope > strong').getBoundingClientRect();return b.top>=a.bottom;});
     return {failures,world,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert.deepEqual(geometry.failures,[],JSON.stringify({name,width,layout,locale,...geometry}));assert.equal(geometry.overflow,false,JSON.stringify({name,width,layout,locale}));assert.equal(geometry.world.length,2);assert.ok(geometry.world.every(Boolean),'World details must appear below their labels');
    if(width===390&&['en','ja'].includes(locale))await page.screenshot({path:new URL(name+'-'+layout+'-'+locale+'-390.png',dir).pathname,fullPage:true});
    results.push({browser:name,width,layout,locale,plans:2,pass:true});
   }
   assert.deepEqual(errors,[]);console.log('PASS '+name+': 80 layouts, both Free/Premium cards, ten locales and 320/390/768/1280px; no label/value overlap or horizontal text overflow.');
  }finally{await browser.close();}
 }
 await writeFile(new URL('results.json',dir),JSON.stringify(results,null,2));
}finally{await vite.close();}
