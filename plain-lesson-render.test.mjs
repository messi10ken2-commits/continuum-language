import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';

test('new questions render short translated instructions and intact learning text in both modes', async () => {
 const vite = await createServer({configFile: false, server: {middlewareMode: true, watch: null, hmr: false}, appType: 'custom'});
 try {
  const {default: Prompt} = await vite.ssrLoadModule('/QuestionPrompt.jsx');
  const {LightChallengePrompt} = await vite.ssrLoadModule('/LightLesson.jsx');
  const {setInterfaceLanguage} = await vite.ssrLoadModule('/interface-runtime.mjs');
  const {getLesson} = await vite.ssrLoadModule('/course.mjs');
  const {plainLesson} = await vite.ssrLoadModule('/plain-lesson-questions.mjs');
  const {plainLessonCopy} = await vite.ssrLoadModule('/plain-lesson-copy.mjs');
  const lesson = getLesson('en-a1-v2-lesson-1');
  const question = plainLesson(lesson).questions[0];
  for (const locale of ['ja','es','pt','zh','fr','ko','id','ru','ar']) {
   setInterfaceLanguage(locale, {persist: false});
   for (const node of [
    React.createElement(Prompt, {question, lesson}),
    React.createElement(LightChallengePrompt, {activity: {question}, lesson, language: 'en'})
   ]) {
    const html = renderToStaticMarkup(node);
    assert.ok(html.includes(plainLessonCopy['Complete the sentence.'][locale]));
    assert.ok(html.includes('My name ____ Elena.'));
    assert.ok(!html.includes('The speaker gives her name.'));
    assert.ok(!html.includes('>Complete the sentence.<'));
   }
  }
  const empty = renderToStaticMarkup(React.createElement(Prompt, {lesson, question: {prompt: 'Put the words in order.', presentation: {instruction: 'Put the words in order.', body: '', learningText: true}}}));
  assert.ok(!empty.includes('class="question-prompt-context"'), 'instructions do not create an empty explanation card');
 } finally {
  await vite.close();
 }
});

test('fridge cues and native word lists render in Standard and Light in all nine display languages',async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
 try{
  const {default:Prompt}=await vite.ssrLoadModule('/QuestionPrompt.jsx');
  const {LightChallengePrompt}=await vite.ssrLoadModule('/LightLesson.jsx');
  const {setInterfaceLanguage}=await vite.ssrLoadModule('/interface-runtime.mjs');
  const {getLesson,getLessonVariant}=await vite.ssrLoadModule('/course.mjs');
  const {plainLessonSeed}=await vite.ssrLoadModule('/plain-lesson-questions.mjs');
  const {plainLessonCopy}=await vite.ssrLoadModule('/plain-lesson-copy.mjs');
  const lesson=getLesson('en-a1-v2-lesson-7'),question=getLessonVariant(lesson.id,plainLessonSeed(lesson)+'render-123456789').questions.find(q=>q.coverage==='entry:3:context');
  for(const locale of ['ja','es','pt','zh','fr','ko','id','ru','ar']){
   setInterfaceLanguage(locale,{persist:false});
   for(const node of [React.createElement(Prompt,{question,lesson}),React.createElement(LightChallengePrompt,{activity:{question},lesson,language:'en'})]){
    const html=renderToStaticMarkup(node);
    assert.ok(html.includes(plainLessonCopy[question.meaningCue][locale]),locale);
    assert.ok(html.includes(plainLessonCopy['Use one word or phrase from this list.'][locale]),locale);
    assert.ok(html.includes('There is ____ in the fridge.'));
    assert.ok(html.includes('<li>a carton of milk</li>'));
    assert.ok(!html.includes('Preparing lesson translation'),'critical cue needs no network');
    assert.ok(html.indexOf('question-cloze')<html.indexOf('question-word-bank'),'sentence precedes its word list');
   }
  }
 }finally{await vite.close();}
});
