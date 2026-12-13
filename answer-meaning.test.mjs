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
