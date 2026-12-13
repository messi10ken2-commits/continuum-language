import test from 'node:test';
import assert from 'node:assert/strict';
import {clientTranslationEntries,translationKey,translationSource,protectSource} from './localization-corpus.mjs';
import {reviewedAnswerMeaning} from './answer-meaning.mjs';
import {learningLanguageIds} from './languages.mjs';
import {interfaceLanguages} from './interface-languages.mjs';
import {dynamicTranslationSources} from './translation-test-fixtures.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const settle=async check=>{for(let i=0;i<30&&!check();i++)await tick();assert.ok(check());};

test('all learning/display pairs deliver current feedback while the next explanation and UI are blocked',async()=>{
 const previous=globalThis.fetch,entries=clientTranslationEntries();
 const runtime=await import('./interface-runtime.mjs?response-language-matrix');
 let cases=0;
 try{
  for(const {id:locale} of interfaceLanguages)for(const language of learningLanguageIds){
   const scope='feedback:'+language;
   const models=entries.filter(([kind,text])=>kind===scope&&text.length>8&&!reviewedAnswerMeaning(text,scope,locale)).slice(0,2).map(([,text])=>text);
   assert.equal(models.length,2,language);const [current,next]=models;
   let release,calls=0,ordinary=0,maxExplanation=0,explanations=0;
   const blocked=new Promise(resolve=>{release=resolve;});
   globalThis.fetch=async(url,init)=>{
    if(url==='/api/interface-language')return Response.json({language:locale});
    const {items}=JSON.parse(init.body);
    if(items[0].language===scope){
     assert.equal(items.length,1,'each feedback has an independent request');
     maxExplanation=Math.max(maxExplanation,++explanations);calls++;
     if(items[0].text===next)await blocked;
     explanations--;
     return Response.json({translations:[{id:translationKey(items[0].text,scope),text:'Meaning '+locale+' '+language}]});
    }
    ordinary++;await blocked;
    return new Response(null,{status:400});
   };
   try{
    await runtime.bindInterfaceAccount({id:'matrix-test'});
    // Keep the ordinary UI worker occupied before feedback enters the queue.
    if(locale!=='en'){runtime.t(dynamicTranslationSources[0]);await tick();}
    runtime.primeExplanation({text:next,scope},null,language);
    runtime.answerMeaningState(current,scope);
    if(language===locale){assert.equal(runtime.answerMeaningState(current,scope).status,'unavailable');assert.equal(calls,0);}
    else{
     await settle(()=>runtime.answerMeaningState(current,scope).status==='ready');
     assert.equal(runtime.answerMeaningState(current,scope).text,'Meaning '+locale+' '+language);
     assert.equal(calls,2);assert.ok(maxExplanation<=2);
    }
    cases++;
   }finally{await runtime.bindInterfaceAccount(null);release();await tick();}
  }
  assert.equal(cases,learningLanguageIds.length*interfaceLanguages.length);
 }finally{await runtime.bindInterfaceAccount(null);globalThis.fetch=previous;}
});

test('a displayed explanation bypasses ordinary UI work and recovers once from a temporary 503',async()=>{
 const previous=globalThis.fetch,runtime=await import('./interface-runtime.mjs?visible-note-priority');
 const text=dynamicTranslationSources[0];let calls=0;
 globalThis.fetch=async(url,init)=>{
  if(url==='/api/interface-language')return Response.json({language:'ja'});
  const {items}=JSON.parse(init.body);assert.equal(items.length,1);calls++;
  if(calls===1)return new Response(null,{status:503});
  const p=protectSource(translationSource(text));
  return Response.json({translations:[{id:translationKey(text),text:p.restore('訳文 '+p.values.map((_,i)=>`⟦KEEP_${i}⟧`).join(' '))}]});
 };
 try{await runtime.bindInterfaceAccount({id:'test'});runtime.lessonTranslationState(text,'',{explanation:true});await settle(()=>runtime.lessonTranslationState(text,'',{explanation:true}).status==='ready');assert.equal(calls,2);assert.equal(runtime.interfaceStatus().failed,false);}
 finally{await runtime.bindInterfaceAccount(null);globalThis.fetch=previous;}
});
