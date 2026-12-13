import test from 'node:test';import assert from 'node:assert/strict';
import {lessonList,authoredTransferQuestions} from './course.mjs';import {translationSource,translationKey,protectSource} from './localization-corpus.mjs';import {reviewedTranslation} from './reviewed-interface-copy.mjs';import {interfaceCopy} from './interface-copy.mjs';
const candidates=[...new Set(lessonList.flatMap(l=>authoredTransferQuestions(l.id).map(q=>q.prompt)))].filter(text=>translationSource(text,'es')&&!reviewedTranslation(text,'ja')&&!interfaceCopy[text]?.ja).slice(0,6);
test('a failed phrase is isolated to one request while other lesson translations become ready',async()=>{
 const oldFetch=globalThis.fetch,oldStorage=globalThis.localStorage,requests=[];assert.equal(candidates.length,6);globalThis.localStorage={getItem:()=>null,setItem(){}};
 globalThis.fetch=async(url,init)=>{if(url==='/api/interface-language')return {ok:true,json:async()=>({language:'ja'})};const {items}=JSON.parse(init.body);requests.push(items);if(items.some(i=>i.text===candidates[0]))return {ok:false,status:503};return {ok:true,json:async()=>({translations:items.map(item=>{const source=translationSource(item.text,item.language),p=protectSource(source);return {id:translationKey(item.text,item.language),text:p.restore('訳文 '+p.values.map((_,i)=>`⟦KEEP_${i}⟧`).join(' '))}})})};};
 try{const r=await import('./interface-runtime.mjs?lesson-delivery-isolation');await r.bindInterfaceAccount({id:'local-test'});for(const text of candidates)r.t(text,'es');for(let i=0;i<100&&r.interfaceStatus().running;i++)await new Promise(done=>setTimeout(done,3));assert.equal(r.lessonTranslationState(candidates[0],'es').status,'unavailable');for(const text of candidates.slice(1))assert.equal(r.lessonTranslationState(text,'es').status,'ready');assert.ok(requests.some(items=>items.length===1));assert.ok(requests.every(items=>items.length<=4));assert.ok(requests.length<=8,'retries must remain bounded');}
 finally{globalThis.fetch=oldFetch;if(oldStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=oldStorage;}
});

test('a warning describes only visible untranslated copy and transient network errors retry once',async()=>{
 const oldFetch=globalThis.fetch,oldStorage=globalThis.localStorage;let attempts=0;
 globalThis.localStorage={getItem:()=>null,setItem(){}};
 globalThis.fetch=async(url,init)=>{
  if(url==='/api/interface-language')return {ok:true,json:async()=>({language:'ja'})};
  attempts++;if(attempts===1)throw new TypeError('Network interrupted');
  return {ok:false,status:503};
 };
 try{
  const r=await import('./interface-runtime.mjs?visible-translation-failure');await r.bindInterfaceAccount({id:'test'});
  r.t(candidates[0],'es');
  for(let i=0;i<100&&r.interfaceStatus().running;i++)await new Promise(done=>setTimeout(done,3));
  assert.equal(attempts,2);
  assert.equal(r.interfaceStatus({visibleTexts:['翻訳済みの画面です。']}).failed,false);
  assert.equal(r.interfaceStatus({visibleTexts:[candidates[0]]}).failed,true);
  r.setInterfaceLanguage('fr',{persist:false});
  assert.equal(r.interfaceStatus().failed,false);
 }finally{globalThis.fetch=oldFetch;if(oldStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=oldStorage;}
});
