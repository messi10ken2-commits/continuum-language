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
  assert.equal(r.interfaceStatus({visibleTexts:['翻訳済み：「'+candidates[0]+'」']}).failed,false);
  r.setInterfaceLanguage('fr',{persist:false});
  assert.equal(r.interfaceStatus().failed,false);
 }finally{globalThis.fetch=oldFetch;if(oldStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=oldStorage;}
});

test('feedback models never imply an English fallback in any learning/display pair',async()=>{
 const {clientTranslationEntries}=await import('./localization-corpus.mjs');
 const {learningLanguageIds}=await import('./languages.mjs');
 const {interfaceLanguages}=await import('./interface-languages.mjs');
 const entries=clientTranslationEntries(),oldFetch=globalThis.fetch;
 const ui=await import('./interface-runtime.mjs?feedback-language-matrix');
 globalThis.fetch=async path=>path==='/api/interface-language'?Response.json({language:'en'}):new Response(null,{status:400});
 try{
  await ui.bindInterfaceAccount({id:'matrix'});
  for(const {id} of interfaceLanguages){
   ui.setInterfaceLanguage(id,{persist:false});
   for(const lang of learningLanguageIds){
    const scope='feedback:'+lang;
    const [,model]=entries.find(([kind,text])=>kind===scope&&text.length>8);
    ui.answerMeaningState(model,scope);
    await new Promise(resolve=>setImmediate(resolve));
    const state=ui.answerMeaningState(model,scope);
    assert.equal(!!state.failureKey,lang!==id,lang+' → '+id);
    assert.equal(ui.interfaceStatus({visibleTexts:[model]}).failed,false);
    assert.equal(ui.translationFailures().plain.size,0);
   }
  }
 }finally{await ui.bindInterfaceAccount(null);globalThis.fetch=oldFetch;}
});

test('an abandoned locale cannot fail or overwrite its replacement after switching away and back',async()=>{
 const {dynamicTranslationSources:[source]}=await import('./translation-test-fixtures.mjs');
 const oldFetch=globalThis.fetch,ui=await import('./interface-runtime.mjs?locale-generation');
 const requests=[];
 globalThis.fetch=async (path,init)=>path==='/api/interface-language'?Response.json({language:'ja'}):
  new Promise(resolve=>requests.push({resolve,signal:init.signal}));
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  await ui.bindInterfaceAccount({id:'test'});
  ui.t(source);await tick();
  ui.setInterfaceLanguage('fr',{persist:false});ui.setInterfaceLanguage('ja',{persist:false});
  ui.t(source);await tick();
  assert.equal(requests.length,2);assert.ok(requests[0].signal.aborted);
  const translated='適切な返答では、まず提案を受け止めてから具体的な懸念を伝えます。';
  requests[1].resolve(Response.json({translations:[{id:translationKey(source),text:translated}]}));await tick();
  requests[0].resolve(new Response(null,{status:400}));await tick();
  assert.equal(ui.t(source),translated);
  assert.equal(ui.interfaceStatus().failed,false);
  assert.equal(ui.translationFailures().marked.size,0);
  assert.equal(ui.interfaceStatus().running,false);
 }finally{await ui.bindInterfaceAccount(null);globalThis.fetch=oldFetch;}
});
