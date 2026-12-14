import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright';
const dir=new URL('../.media-build/word-tiles/',import.meta.url);
await mkdir(dir,{recursive:true});
await writeFile(new URL('entry.jsx',dir),`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import WordTileBank from '../../WordTileBank.jsx';import {tileDirection} from '../../word-tile-order.mjs';import '../../styles.css';
const samples=[
 ['pt-BR',['Ela','estava','comendo.'],' '],['pt-BR','A casa tinha duas janelas e ficava perto do rio.'.split(' '),' '],
 ['en-US','I would like a coffee please.'.split(' '),' '],['es-ES','Ayer visité un museo con una amiga.'.split(' '),' '],
 ['fr-FR','Je voudrais un café sans sucre.'.split(' '),' '],['de-DE','Ich möchte heute einen Kaffee trinken.'.split(' '),' '],
 ['it-IT','Vorrei un caffè per favore.'.split(' '),' '],['ko-KR','저는 오늘 친구와 커피를 마셔요.'.split(' '),' '],
 ['ar-SA','أريد قهوة من فضلك اليوم.'.split(' '),' '],['ja-JP',['私','は','今日','水','を','飲みます','。'],''],['zh-CN',['我','今天','想','喝','一杯','茶','。'],''],
 ['pt-BR','Eu gosto de chá e de café.'.split(' '),' ']
];
let nonce=0;Object.defineProperty(crypto,'randomUUID',{value:()=> 'word-bank-ui-'+nonce++});
function Fixture(){const [caseIndex,setCase]=useState(0),[attempt,setAttempt]=useState(0),[selected,setSelected]=useState([]),[locked,setLocked]=useState(false);const [locale,canonical,joiner]=samples[caseIndex],tokens=canonical.toReversed();
return <div className="app continuum-ui"><main dir={caseIndex%2?'rtl':'ltr'}><select aria-label="Case" value={caseIndex} onChange={e=>{setCase(Number(e.target.value));setSelected([]);setLocked(false);}}>{samples.map((s,i)=><option key={i} value={i}>{s[0]}</option>)}</select><div className="word-builder"><output dir={tileDirection(locale)}>{selected.map(i=>tokens[i]).join(joiner)}</output><WordTileBank key={caseIndex+':'+attempt} tokens={tokens} answer={canonical.join(joiner)} joiner={joiner} locale={locale} selected={selected} disabled={locked} onChoose={i=>setSelected([...selected,i])}/></div><button onClick={()=>setSelected([])}>Clear bank</button><button onClick={()=>setSelected(selected.slice(0,-1))}>Undo</button><button onClick={()=>{setAttempt(attempt+1);setSelected([]);}}>New attempt</button><button onClick={()=>setLocked(!locked)}>Lock</button><span data-testid="correct">{String(selected.map(i=>tokens[i]).join(joiner)===canonical.join(joiner))}</span></main></div>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
`);
await writeFile(new URL('index.html',dir),'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="./entry.jsx"></script></body></html>');
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();let browser;
try{
 for(const name of (process.env.QA_BROWSERS||'chromium,webkit').split(',')){
  browser=await ({chromium,webkit})[name].launch({headless:true,...(name==='chromium'?{executablePath:process.env.QA_BROWSER_EXECUTABLE,args:['--no-sandbox']}:{})});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/.media-build/word-tiles/index.html');
  for(let n=0;n<12;n++){
   await page.getByLabel('Case').selectOption(String(n));
   const bank=page.locator('.word-builder-tiles'),buttons=bank.locator('button');
   const before=await buttons.allTextContents(),indexes=await buttons.evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.tokenIndex)));
   assert.deepEqual([...indexes].sort((a,b)=>a-b),indexes.map((_,i)=>i));
   // Inputs deliberately reverse the answer. Neither readable direction can
   // reveal it; repeated words remain separate buttons with stable identities.
   const reverseIndexes=indexes.map((_,i)=>i).reverse();
   assert.notDeepEqual(indexes,reverseIndexes,'bank must not reveal the answer');
   assert.notDeepEqual(indexes,indexes.map((_,i)=>i),'bank must not simply reverse the answer');
   assert.equal(await bank.getAttribute('dir'),n===8?'rtl':'ltr');
   await buttons.first().click();assert.deepEqual(await buttons.allTextContents(),before);
   assert.equal(await buttons.first().isDisabled(),true);
   await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal(await buttons.first().isDisabled(),false);assert.deepEqual(await buttons.allTextContents(),before);
   for(const index of reverseIndexes)await bank.locator('button[data-token-index="'+index+'"]').click();
   assert.equal(await page.getByTestId('correct').textContent(),'true');
   await page.getByRole('button',{name:'Clear bank',exact:true}).click();assert.deepEqual(await buttons.allTextContents(),before);
   await page.getByRole('button',{name:'Lock',exact:true}).click();assert.equal(await bank.locator('button:enabled').count(),0);
   await page.getByRole('button',{name:'Lock',exact:true}).click();
   if(n===0){const orders=new Set();for(let i=0;i<8;i++){orders.add((await buttons.allTextContents()).join('|'));await page.getByRole('button',{name:'New attempt'}).click();}assert.ok(orders.size>1,'new attempts must have different arrangements');}
  }
  assert.deepEqual(errors,[]);await page.screenshot({path:new URL(name+'.png',dir).pathname});
  await browser.close();browser=null;console.log('PASS '+name+': reported sentences, all ten learning languages, duplicate tiles, stable selection/undo/clear, disabled state, varied attempts and RTL direction.');
 }
}finally{await browser?.close();await server.close();}
