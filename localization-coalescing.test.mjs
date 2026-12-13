import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {handleLocalization} from './localization-api.mjs';
import {translationSource,protectSource,translationKey} from './localization-corpus.mjs';
import {reviewedTranslation} from './reviewed-interface-copy.mjs';
import {interfaceCopy} from './interface-copy.mjs';
import uiSources from './interface-sources.json' with {type:'json'};
test('overlapping reordered batches share provider work per public translation',async()=>{
 const db=new PGlite();let calls=0,release,started;
 const gate=new Promise(resolve=>{release=resolve;}),ready=new Promise(resolve=>{started=resolve;});
 const texts=uiSources.filter(text=>{const s=translationSource(text);return s&&!protectSource(s).values.length&&!reviewedTranslation(text,'ja')&&!interfaceCopy[text]?.ja;}).slice(0,2);assert.equal(texts.length,2);
 try{
  await db.exec('CREATE TABLE interface_translations(cache_key text PRIMARY KEY,translated text NOT NULL,created_at timestamptz DEFAULT now())');
  const call=async entries=>{let output;await handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool:{query:(sql,args)=>db.query(sql,args)},required:async()=>({id:'test'}),json:async()=>({locale:'ja',items:entries.map(text=>({text}))}),send:(res,status,data)=>{assert.equal(status,200);output=data;},fail:(status,message)=>{throw Error(status+': '+message);},limited(){},translate:async sources=>{calls++;started();await gate;return sources.map(s=>'確認訳 '+s.text);}});return output;};
  const first=call(texts);await ready;
  const second=call([...texts].reverse());await new Promise(r=>setTimeout(r,40));
  release();const responses=await Promise.all([first,second]);assert.equal(calls,1,'same entries must not invoke another provider batch merely because order differs');
  for(const response of responses){const byId=new Map(response.translations.map(x=>[x.id,x.text]));for(const text of texts)assert.equal(byId.get(translationKey(text)),'確認訳 '+text);}
 }finally{release();await db.close();}
});

test('recent public translations skip repeated database/provider work while authentication still runs',async()=>{
 const db=new PGlite();let reads=0,calls=0,auth=0;
 const text=uiSources.find(text=>{const s=translationSource(text);return s&&!protectSource(s).values.length&&!reviewedTranslation(text,'ja')&&!interfaceCopy[text]?.ja;});assert.ok(text);
 const pool={query:(sql,args)=>{if(sql.startsWith('SELECT cache_key'))reads++;return db.query(sql,args);}};
 const call=async(locale='ja')=>{let response;await handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool,required:async()=>{auth++;return {id:'synthetic'};},json:async()=>({locale,items:[{text}]}),send:(res,status,data)=>{assert.equal(status,200);response=data;},fail:(status,message)=>{throw Error(status+': '+message);},limited(){},translate:async sources=>{calls++;return sources.map(s=>'確認訳 '+s.text);}});return response;};
 try{await db.exec('CREATE TABLE interface_translations(cache_key text PRIMARY KEY,translated text NOT NULL,created_at timestamptz DEFAULT now())');
  const first=await call(),second=await call();assert.deepEqual(second,first);assert.equal(reads,1);assert.equal(calls,1);assert.equal(auth,2);
  await call('fr');assert.equal(reads,2);assert.equal(calls,2);assert.equal(auth,3);
 }finally{await db.close();}
});

test('small translation requests share the former six-provider-worker budget without exceeding it',async()=>{
 const {lessonList,authoredTransferQuestions}=await import('./course.mjs');const locales=['ja','es','pt','zh','fr','ko','ar'];
 const texts=[...new Set(lessonList.flatMap(l=>authoredTransferQuestions(l.id).map(q=>q.prompt)))].filter(text=>translationSource(text,'es')&&locales.every(locale=>!reviewedTranslation(text,locale)&&!interfaceCopy[text]?.[locale])).slice(0,4);assert.equal(texts.length,4);
 let calls=0,release;const gate=new Promise(r=>{release=r;}),pool={query:async()=>({rows:[]})};
 const call=locale=>handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool,required:async()=>({id:'synthetic'}),json:async()=>({locale,items:texts.map(text=>({text,language:'es'}))}),send(){},fail:(status,message)=>{throw Object.assign(Error(message),{status});},limited(){},translate:async sources=>{calls++;await gate;return sources.map(s=>{const p=protectSource(s);return p.restore('訳文 '+p.values.map((_,i)=>`⟦KEEP_${i}⟧`).join(' '));});}});
 const work=locales.slice(0,6).map(call);
 try{for(let i=0;i<100&&calls<6;i++)await new Promise(r=>setTimeout(r,3));assert.equal(calls,6);await assert.rejects(call(locales[6]),{status:429});assert.equal(calls,6);}
 finally{release();await Promise.all(work);}
});

test('provider failure retains reviewed translations from the same response',async()=>{
 const missing=uiSources.find(text=>{const s=translationSource(text);return s&&!protectSource(s).values.length&&!reviewedTranslation(text,'ja')&&!interfaceCopy[text]?.ja;});
 const ready=uiSources.find(text=>translationSource(text)&&(reviewedTranslation(text,'ja')||interfaceCopy[text]?.ja));assert.ok(missing&&ready);
 let result;
 await handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool:{query:async()=>({rows:[]})},required:async()=>({id:'test'}),json:async()=>({locale:'ja',items:[{text:ready},{text:missing}]}),send:(res,status,data)=>{assert.equal(status,200);result=data;},fail:(status,message)=>{throw Error(status+': '+message)},limited(){},translate:async()=>{throw Error('temporary provider failure')}});
 assert.equal(result.translations.length,1);
 assert.equal(result.translations[0].id,translationKey(ready));
});

test('ready translations return before a slow provider finishes another entry',async()=>{
 const missing=uiSources.find(text=>{const s=translationSource(text);return s&&!protectSource(s).values.length&&!reviewedTranslation(text,'ja')&&!interfaceCopy[text]?.ja;});
 const ready=uiSources.find(text=>translationSource(text)&&(reviewedTranslation(text,'ja')||interfaceCopy[text]?.ja));
 let release,started=false,result;
 const gate=new Promise(resolve=>{release=resolve;});
 const pool={query:async()=>({rows:[]})};
 try{
  await handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool,required:async()=>({id:'test'}),json:async()=>({locale:'ja',items:[{text:ready},{text:missing}]}),send:(res,status,data)=>{assert.equal(status,200);result=data;},fail:(status,message)=>{throw Error(status+': '+message);},limited(){},translate:async sources=>{started=true;await gate;return sources.map(s=>'確認訳 '+s.text);}});
  assert.ok(started);assert.deepEqual(result.translations,[{id:translationKey(ready),text:reviewedTranslation(ready,'ja')||interfaceCopy[ready].ja}]);
 }finally{release();await new Promise(resolve=>setImmediate(resolve));}
});
