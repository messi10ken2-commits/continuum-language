import test from 'node:test';import assert from 'node:assert/strict';
import {appliedScenarios} from './applied-scenarios.mjs';import {translationKey,translationSource,protectSource} from './localization-corpus.mjs';
const wait=async predicate=>{for(let i=0;i<100&&!predicate();i++)await new Promise(r=>setTimeout(r,3));assert.ok(predicate());};
test('a slow translation does not hold up unrelated visible lesson text; at most two small batches run',async()=>{
 const originalFetch=globalThis.fetch,originalStorage=globalThis.localStorage;let release,active=0,max=0,calls=0;
 const gate=new Promise(r=>{release=r;});globalThis.localStorage={getItem:()=>null,setItem(){}};
 globalThis.fetch=async(url,init)=>{
  if(url==='/api/interface-language')return {ok:true,json:async()=>({language:'ja'})};
  const {items}=JSON.parse(init.body);assert.ok(items.length<=4);const number=++calls;max=Math.max(max,++active);if(number===1)await gate;
  active--;return {ok:true,json:async()=>({translations:items.map(item=>{const p=protectSource(translationSource(item.text,item.language));return {id:translationKey(item.text,item.language),text:p.restore('訳文 '+p.values.map((_,i)=>`⟦KEEP_${i}⟧`).join(' '))};})})};
 };
 try{
  const runtime=await import('./interface-runtime.mjs?progressive-batches');await runtime.bindInterfaceAccount({id:'test'});
  const rows=Object.values(appliedScenarios).flat().slice(0,12),lang=q=>['pt','ja','en'].find(language=>q.sourceLesson.startsWith(language+'-'))||'es';
  for(const q of rows)runtime.t(q.prompt,lang(q));
  await wait(()=>calls>=2);assert.equal(runtime.lessonTranslationState(rows[4].prompt,lang(rows[4])).status,'ready');assert.equal(runtime.lessonTranslationState(rows[0].prompt,lang(rows[0])).status,'pending');assert.equal(max,2);
  release();await wait(()=>!runtime.interfaceStatus().running);assert.equal(runtime.interfaceStatus().failed,false);
 }finally{release();globalThis.fetch=originalFetch;if(originalStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=originalStorage;}
});
