import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {getLesson} from './course.mjs';
import {lightActivities,lightLessonVersion} from './light-learning-model.mjs';
import {isAnswerEcho,questionAnswerMeaning} from './answer-meaning.mjs';
import {handleLocalization} from './localization-api.mjs';
import {translationSource,translationKey} from './localization-corpus.mjs';

const model='El camino es más largo; sin embargo, es más seguro.';
const anotherModel='Llovía mucho. Sin embargo, salimos a pasear.';
const japanese='その道は遠回りですが、より安全です。';
const scope='feedback:es';
test('only model echoes are translated, without mistaking an explanation for duplicated copy',()=>{
 assert.equal(isAnswerEcho('<strong>「'+model+'」</strong>',model),true);
 assert.equal(isAnswerEcho('**'+model.slice(0,-1)+'**',model),true);
 assert.equal(isAnswerEcho(model+' Sin embargo shows contrast.',model),false);
 assert.equal(isAnswerEcho(model.replace('más','mas'),model),false);
 assert.equal(questionAnswerMeaning({type:'choice',answer:0,options:[model],note:model},'es').scope,scope);
 assert.equal(questionAnswerMeaning({type:'choice',answer:0,options:[model],note:model+' The contrast is explicit.'},'es'),null);
 assert.ok(translationSource(model,scope));
 assert.ok(translationSource(anotherModel,scope));
 assert.equal(translationSource('Sign in',scope),undefined);
});
test('the actual connectors lesson Light feedback renders the localized meaning, not a repeated answer',async()=>{
 const lesson=getLesson('connectors');
 const activity=lightActivities(lesson,0,lightLessonVersion).find(a=>a.type==='build'&&a.model===model);
 assert.ok(activity,'reported exercise exists inside its real lesson');
 const vite=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
 try{
  const {LightAnswerDetails}=await vite.ssrLoadModule('/LightLesson.jsx');
  const {CorrectLessonFeedback}=await vite.ssrLoadModule('/LessonText.jsx');
  const runtime=await vite.ssrLoadModule('/interface-runtime.mjs');
  const render=(item=activity)=>renderToStaticMarkup(createElement(LightAnswerDetails,{activity:item,language:'es'}));
  runtime.setInterfaceLanguage('ja',{persist:false});
  assert.match(render(),new RegExp('lang="ja"[^>]*>'+japanese));
  assert.ok(!render().includes(model));
  const feedback=renderToStaticMarkup(createElement(CorrectLessonFeedback,{question:{type:'text',answer:model,note:model},language:'es'}));
  assert.ok(feedback.includes(japanese));
  const authored=render({...activity,guidance:'Sin embargo contrasts the two facts.'});
  assert.ok(authored.includes(model));
  assert.ok(!authored.includes(japanese));
  runtime.setInterfaceLanguage('es',{persist:false});
  assert.ok(render().includes(model));
  assert.ok(!render().includes(japanese));
  runtime.setInterfaceLanguage('en',{persist:false});
  assert.ok(render().includes('The route is longer, but it is safer.'));
  runtime.setInterfaceLanguage('ko',{persist:false});
  assert.ok(render({...activity,model:anotherModel,audio:anotherModel}).includes(anotherModel),'offline fallback preserves answer');
 }finally{await vite.close();}
});
test('answer meanings reuse the bounded authenticated endpoint, including translation to English',async()=>{
 let calls=0;
 const pool={async query(){return {rows:[]}}};
 async function handle(locale,text){
  let response;
  await handleLocalization({route:'/api/localization',req:{method:'POST'},res:{},pool,required:async()=>({id:'synthetic-learner'}),
   json:async()=>({locale,items:[{text,language:scope}]}),send:(_r,status,data)=>{response={status,data}},fail(status,msg){throw Object.assign(new Error(msg),{status});},
   limited(){},async translate(sources,target){calls++;assert.equal(target,'en');assert.equal(sources[0].language,scope);return ['It was raining heavily. Even so, we went out for a walk.'];}});
  return response;
 }
 assert.deepEqual((await handle('ja',model)).data.translations,[{id:translationKey(model,scope),text:japanese}]);
 assert.deepEqual((await handle('es',anotherModel)).data.translations,[{id:translationKey(anotherModel,scope),text:anotherModel}]);
 assert.equal((await handle('en',anotherModel)).data.translations[0].text,'It was raining heavily. Even so, we went out for a walk.');
 await assert.rejects(handle('en','Unpublished learner response'),{status:400});
 assert.equal(calls,1);
});

test('all six por/para Light answers have immediate display-language feedback offline',async()=>{
 const activities=lightActivities(getLesson('porpara'),0,lightLessonVersion);
 assert.equal(activities.length,6);
 assert.equal(activities[2].model,'Voy a la biblioteca para estudiar.');
 const vite=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
 try{
  const {LightAnswerDetails}=await vite.ssrLoadModule('/LightLesson.jsx');
  const runtime=await vite.ssrLoadModule('/interface-runtime.mjs');
  const {interfaceLanguages}=await import('./interface-languages.mjs');
  for(const {id} of interfaceLanguages){
   runtime.setInterfaceLanguage(id,{persist:false});
   const rows=activities.map(activity=>renderToStaticMarkup(createElement(LightAnswerDetails,{activity,language:'es'})));
   for(const row of rows)assert.doesNotMatch(row,/data-translation-state/);
   for(const i of [1,2,4,5]){
    assert.ok(rows[i].includes('lang="'+id+'"')||id==='es');
    assert.equal(rows[i].includes(activities[i].model),id==='es');
   }
   if(id==='ja')assert.ok(rows[2].includes('勉強するために図書館へ行きます。'));
   assert.equal(runtime.interfaceStatus().running,false);
  }
 }finally{await vite.close();}
});
test('explanations can warm up with both interface slots busy; a failed prediction gets a fresh attempt on check',async()=>{
 const {appliedScenarios}=await import('./applied-scenarios.mjs');
 const runtime=await import('./interface-runtime.mjs?feedback-priority');
 const previous=globalThis.fetch;
 let unblock,calls=0,other=0;
 const blocked=new Promise(resolve=>{unblock=resolve});
 const translated='大雨でした。それでも散歩に出かけました。';
 globalThis.fetch=async(url,init)=>{
  if(url==='/api/interface-language')return {ok:true,json:async()=>({language:'ja'})};
  const {items,locale}=JSON.parse(init.body);
  if(items[0].language!==scope){other++;await blocked;return {ok:false,status:400};}
  assert.equal(locale,'ja');assert.deepEqual(items,[{language:scope,text:anotherModel}]);
  if(++calls===1)return {ok:false,status:503};
  return {ok:true,json:async()=>({translations:[{id:translationKey(anotherModel,scope),text:translated}]})};
 };
 try{
  await runtime.bindInterfaceAccount({id:'test'});
  for(const q of Object.values(appliedScenarios).flat().slice(0,8))runtime.t(q.prompt,q.sourceLesson.startsWith('pt-')?'pt':q.sourceLesson.startsWith('ja-')?'ja':q.sourceLesson.startsWith('en-')?'en':'es');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(other,2);
  const question={type:'text',answer:anotherModel,note:anotherModel};
  runtime.primeLessonQuestion(question,'es');
  runtime.primeLessonQuestion(question,'es');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);assert.equal(runtime.interfaceStatus().failed,false);
  assert.equal(runtime.answerMeaningState(anotherModel,scope).status,'pending');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(runtime.answerMeaningState(anotherModel,scope),{status:'ready',text:translated});
  assert.equal(calls,2);
  runtime.setInterfaceLanguage('fr',{persist:false});
  assert.notEqual(runtime.answerMeaningState(anotherModel,scope).text,translated);
 }finally{
  await runtime.bindInterfaceAccount(null);unblock();await new Promise(resolve=>setImmediate(resolve));globalThis.fetch=previous;
 }
});
