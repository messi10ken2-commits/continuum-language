import test from 'node:test';
import assert from 'node:assert/strict';
import {directionExplanationCopy} from './direction-explanation-copy.mjs';
import {reviewedTranslation} from './reviewed-interface-copy.mjs';
import {translationSource,protectSource,translationKey} from './localization-corpus.mjs';
import {keepsLocalizedInstructions} from './learning-text-protection.mjs';
import {handleLocalization,translateBatch} from './localization-api.mjs';
import {lessonTranslationState,setInterfaceLanguage} from './interface-runtime.mjs';
const locales=['ja','es','pt','zh','fr','ko','id','ru','ar'];
const reported=[
 'Siga reto e vire à direita. — The listener should go straight and then turn right. Listen for vire and the direction. Direita means right; esquerda means left. Depois marks a following action.',
 'Passe pela tells you to pass the landmark. The bank is the stopping point.'
];
test('direction explanation bundle covers nine display translations and preserves authored learning text',()=>{
 for(const [text,translations] of Object.entries(directionExplanationCopy)){
  assert.deepEqual(Object.keys(translations),locales);
  const source=translationSource(text,'pt');assert.ok(source,text);
  for(const locale of locales){const value=reviewedTranslation(text,locale);assert.ok(value?.trim(),locale+': '+text);assert.notEqual(value,text);
   assert.ok(keepsLocalizedInstructions({text,protection:protectSource(source)},value),locale+': '+text);
  }
 }
});
test('reported Light and Standard explanations are ready without cache or network',async()=>{
 for(const locale of locales){
  setInterfaceLanguage(locale,{persist:false});
  for(const text of reported){const state=lessonTranslationState(text,'pt',{explanation:true});assert.equal(state.status,'ready');assert.equal(state.text,directionExplanationCopy[text][locale]);}
  let response;
  await handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool:{query(){throw Error('Bundled notes must not need a cache');}},required:async()=>({id:'synthetic'}),json:async()=>({locale,items:reported.map(text=>({text,language:'pt'}))}),send:(_r,status,data)=>{assert.equal(status,200);response=data;},fail:(status,message)=>{throw Error(status+': '+message)},limited(){throw Error('No provider quota needed');},translate(){throw Error('No provider needed');}});
  assert.deepEqual(response.translations,reported.map(text=>({id:translationKey(text,'pt'),text:directionExplanationCopy[text][locale]})));
 }
 setInterfaceLanguage('en',{persist:false});
});
test('live explanation translations request a strict string-array schema and still reject lost learning text',async()=>{
 const previous={openai:process.env.OPENAI_API_KEY,gemini:process.env.GEMINI_API_KEY};process.env.OPENAI_API_KEY='synthetic';delete process.env.GEMINI_API_KEY;
 const source={text:'Use esquerda here.',language:'pt',protectedValues:['esquerda']};
 try{
  for(const locale of locales){const translated=await translateBatch([source],locale,{fetchImpl:async(_url,init)=>{
   const body=JSON.parse(init.body),format=body.response_format;
   assert.equal(format.type,'json_schema');assert.equal(format.json_schema.strict,true);
   assert.deepEqual(format.json_schema.schema.required,['translations']);assert.equal(format.json_schema.schema.properties.translations.items.type,'string');assert.equal(format.json_schema.schema.additionalProperties,false);
   return Response.json({choices:[{message:{content:JSON.stringify({translations:['訳: ⟦KEEP_0⟧']})}}]});
  }});assert.deepEqual(translated,['訳: esquerda']);}
  await assert.rejects(translateBatch([source],'ja',{fetchImpl:async()=>Response.json({choices:[{message:{content:'{"translations":["左を使います。"]}'}}]})}),e=>e.translationFormat&&e.formatReason==='protected_text');
  await assert.rejects(translateBatch([source],'ja',{fetchImpl:async()=>Response.json({choices:[{message:{content:'{"翻訳":["訳文"]}'}}]})}),e=>e.translationFormat&&e.formatReason==='entries');
 }finally{for(const [key,value] of [['OPENAI_API_KEY',previous.openai],['GEMINI_API_KEY',previous.gemini]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
