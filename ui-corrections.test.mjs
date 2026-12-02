import test from 'node:test';import assert from 'node:assert/strict';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {createServer} from 'vite';
test('audio transport uses an icon and accessible playback label in both sizes',async()=>{
 const vite=await createServer({configFile:false,cacheDir:'.media-build/ui-corrections-vite',server:{middlewareMode:true,hmr:false},appType:'custom'});
 try{const {default:Audio}=await vite.ssrLoadModule('/SentenceAudio.jsx');for(const compact of [true,false]){const html=renderToStaticMarkup(React.createElement(Audio,{text:'Buenos días',lang:'es-ES',compact}));assert.match(html,/aria-label="Listen to this text"/);assert.match(html,/lucide-play/);assert.doesNotMatch(html,/<span>Listen<\/span>/);}}finally{await vite.close()}
});
test('Photo account renders actual identity, flags, course-level steps and saved languages without invented scores',async()=>{
 const vite=await createServer({configFile:false,cacheDir:'.media-build/ui-corrections-vite',server:{middlewareMode:true,hmr:false},appType:'custom'});
 try{const {default:Settings}=await vite.ssrLoadModule('/AccountSettings.jsx');const {JourneyLayoutContext}=await vite.ssrLoadModule('/JourneyLayout.jsx');const {ActivityContext}=await vite.ssrLoadModule('/LearningActivity.jsx');const user={id:'qa',role:'learner',name:'QA learner',email:'qa@example.test'};
 const render=language=>renderToStaticMarkup(React.createElement(JourneyLayoutContext.Provider,{value:{layout:'photo'}},React.createElement(ActivityContext.Provider,{value:{data:{studyDays:9,studyMs:6300000}}},React.createElement(Settings,{user,language,learnerProfile:{languages:['es','ja'],primaryLanguage:'es',level:'B1'},onProfile(){}}))));
 const html=render('es');assert.match(html,/qa@example.test/);assert.match(html,/src="\/flags\/es.svg"/);assert.equal((html.match(/class="filled"/g)||[]).length,3);assert.match(html,/1.8/);assert.match(html,/hours studied/);assert.match(html,/src="\/flags\/jp.svg"/);assert.equal((render('ja').match(/class="filled"/g)||[]).length,0,'a Spanish profile must not establish a Japanese level');
 }finally{await vite.close()}
});
test('Portuguese scenario copy reaches both the shared prompt and the exclusive lesson player',async()=>{
 const vite=await createServer({configFile:false,cacheDir:'.media-build/ui-corrections-vite',server:{middlewareMode:true,hmr:false},appType:'custom'});
 try{const runtime=await vite.ssrLoadModule('/interface-runtime.mjs');runtime.setInterfaceLanguage('pt',{persist:false});const {default:Prompt}=await vite.ssrLoadModule('/QuestionPrompt.jsx');const {ExclusiveCoursePlayer}=await vite.ssrLoadModule('/PremiumLessons.jsx');const {premiumCourses}=await vite.ssrLoadModule('/premium-courses.mjs');const course=premiumCourses.find(c=>c.id==='es-premium-varieties-v1');const q=course.questions.find(q=>q.context==='You ask a group whether they want a drink.');const translated='Você pergunta a um grupo se quer tomar alguma coisa.';
 const prompt=renderToStaticMarkup(React.createElement(Prompt,{question:{...q,displayContext:true},lesson:{language:'es',locale:'es-ES'}}));assert.ok(prompt.includes(translated));assert.ok(!prompt.includes(q.context));
 const player=renderToStaticMarkup(React.createElement(ExclusiveCoursePlayer,{course:{...course,questions:[{...q,answer:undefined}]},user:{id:'qa'},initialDraft:{answers:[],checks:{},key:'scenario-qa'},onExit(){}}));assert.ok(player.includes(translated));assert.ok(!player.includes('>'+q.context+'<'));assert.ok(player.includes('¿Ustedes quieren tomar algo?'),'Spanish answer choices must remain Spanish');runtime.setInterfaceLanguage('en',{persist:false});
 }finally{await vite.close()}
});
test('the C1 English meaning question renders its target sentence before the answer choices',async()=>{
 const vite=await createServer({configFile:false,cacheDir:'.media-build/ui-corrections-vite',server:{middlewareMode:true,hmr:false},appType:'custom'});
 try{
  const {LessonPlayer}=await vite.ssrLoadModule('/SelfStudy.jsx');
  const {getLesson,getLessonVariant}=await vite.ssrLoadModule('/course.mjs');
  const {setInterfaceLanguage}=await vite.ssrLoadModule('/interface-runtime.mjs');
  setInterfaceLanguage('en',{persist:false});
  const lesson=getLesson('en-c1-everyday-idioms-1'),seed='v8-context-audit-123456789';
  const questions=getLessonVariant(lesson.id,seed).questions;
  const index=questions.findIndex(q=>q.prompt==='Choose the meaning in this situation.'&&q.context?.includes('off the cuff'));
  assert.ok(index>=0);
  const html=renderToStaticMarkup(React.createElement(LessonPlayer,{lesson,language:'en',initialAnswers:questions.slice(0,index).map(q=>q.answer),initialSeed:seed,onDraft(){},onExit(){},onComplete(){}}));
  const quote=renderToStaticMarkup(React.createElement('blockquote',{lang:'en-US',dir:'auto'},questions[index].context));
  assert.ok(html.includes(quote));
  assert.ok(html.indexOf(quote)<html.indexOf('class="answers"'));
  assert.doesNotMatch(html,/<figure class="page-scene/);
 }finally{await vite.close()}
});
