import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonList,getLesson,getLessonVariant,isCorrect} from './course.mjs';
import {plainLessonSeed,plainLesson} from './plain-lesson-questions.mjs';
import {lightActivities,lightLessonVersion,lightCorrect} from './light-learning-model.mjs';
import {translationSource} from './localization-corpus.mjs';
import {plainLessonCopy} from './plain-lesson-copy.mjs';

const variant=(id,seed='clarity-regression-123456789')=>getLessonVariant(id,plainLessonSeed(getLesson(id))+seed);
test('the reported fridge gap specifies milk in a carton and bounds the vocabulary without changing marking',()=>{
 const l=variant('en-a1-v2-lesson-7'),q=l.questions.find(q=>q.coverage==='entry:3:context');
 assert.equal(q.presentation.body,'There is ____ in the fridge.');
 assert.equal(q.meaningCue,'Milk in one paper carton.');
 assert.deepEqual(q.accepted,['a carton of milk']);
 assert.equal(q.answer,'a carton of milk');
 assert.ok(q.wordBank.includes(q.answer));
 assert.ok(q.wordBank.length>1&&q.wordBank.length<=6);
 assert.ok(isCorrect(q,'A carton of milk'));
 assert.ok(!isCorrect(q,'a bottle of water'));
 assert.equal(plainLessonCopy[q.meaningCue].ja,'紙パック1本に入った牛乳。');
});

test('lexical gaps have a meaning and bounded choices across shuffled Standard sets; grammar gaps retain a base, situation or pattern',()=>{
 let total=0;
 for(const l of lessonList)for(const seed of ['first-123456789','second-123456789']){
  const current=variant(l.id,seed);
  for(const q of current.questions){
   if(!q.presentation?.body?.includes('____')||q.type!=='text'||q.audio||q.audioSpeech)continue;
   if(/^entry:\d+:/.test(q.coverage||'') && (current.expressions||current.vocabulary)?.[Number(q.coverage.split(':')[1])]?.meaning){
    assert.ok(q.meaningCue||q.cue,l.id+': '+q.prompt);
    if(q.meaningCue)assert.ok(translationSource(q.meaningCue),l.id+': unregistered meaning '+q.meaningCue);
    if(q.wordBank){assert.ok(q.wordBank.includes(q.answer));assert.equal(new Set(q.wordBank).size,q.wordBank.length);}
    total++;
   }
   assert.ok(q.meaningCue||q.wordToUse||q.cue||q.wordBank||q.displayContext||/→|\([^()]+\)/.test(q.presentation.body),l.id+': unanchored '+q.prompt);
  }
 }
 assert.ok(total>800);
});

test('form practice identifies the word to change and synonymous Portuguese phrases have distinct gap starts',()=>{
 const q=variant('en-a1-v2-lesson-3').questions.find(q=>q.coverage==='table:0:0:1');
 assert.equal(q.wordToUse,'work');assert.equal(q.answer,'works');
 const synonyms=variant('pt-b1-v2-lesson-9').questions.filter(q=>q.meaningCue==='in other words');
 assert.equal(synonyms.length,2);
 assert.deepEqual(new Set(synonyms.map(q=>q.gapStart)),new Set(['ou','Em']));
 for(const q of synonyms){assert.ok(q.answer.startsWith(q.gapStart+' '));assert.ok(q.wordBank.filter(word=>word.startsWith(q.gapStart+' ')).length===1);}
 for(const id of ['es-a2-past-aspect-v1','pt-a2-past-aspect-v1']){
  for(const q of variant(id).questions.filter(q=>q.type==='text')){assert.ok(q.cue);assert.ok(q.wordToUse);}
 }
});

test('Light remains anchored to a recording, meaning, sentence or finite word tiles in every course',()=>{
 for(const l of lessonList){
  if((l.checkpoint&&!l.immersive)||l.summaryTest)continue;
  for(const a of lightActivities(l,0,lightLessonVersion)){
   const answer=a.type==='build'?a.model:a.meaning;
   assert.ok(lightCorrect(a,answer),l.id);
   if(a.options)assert.equal(new Set(a.options.map(x=>a.optionsNative?x.trim():x.trim().toLocaleLowerCase())).size,a.options.length,l.id);
   if(a.question){const q=a.question;assert.ok(q.prompt||q.presentation?.instruction,l.id);}
   else assert.ok(a.audio||a.type==='meaning'||a.promptMeaning||a.tokens?.length,l.id+': unanchored Light');
  }
 }
});

test('presentation fixes preserve authored text answers, alternative answers and input data',()=>{
 const l={id:'fixture',language:'en',vocabulary:[{meaning:'a drink',example:'I want water.'}],questions:[{id:'saved-id',type:'text',mode:'cloze',coverage:'entry:0:context',prompt:"Complete the model with the lesson's wording.\nI want ____.\nMeaning: a drink",answer:'water',accepted:['water','some water']}]};
 const before=JSON.stringify(l),q=plainLesson(l).questions[0];
 assert.equal(q.id,'saved-id');assert.equal(q.answer,'water');assert.deepEqual(q.accepted,['water','some water']);assert.equal(JSON.stringify(l),before);
 assert.ok(isCorrect(q,'some water'));
});

test('legacy choice prompts ask about everyday meanings and situations instead of linguistic labels',()=>{
 const ids=['balanced-argument','formal-register','synthesis','c1-register-checkpoint','c1-precision-checkpoint','a2-past-lab-checkpoint','c1-summary-test'];let changed=0;
 for(const id of ids)for(const q of variant(id).questions){
  assert.doesNotMatch(q.prompt,/introduces a concession|explicit evidence limit|counterfactual consequence|restrained formal|Choose the background/);
  const copy=plainLessonCopy[q.presentation?.instruction];
  if(copy){for(const locale of ['ja','es','pt','zh','fr','ko','id','ru','ar'])assert.ok(copy[locale]);changed++;}
  assert.ok(isCorrect(q,q.answer),id);
 }
 assert.ok(changed>=9);
});

test('standalone vocabulary recall keeps a concrete meaning and offers the lesson phrases',()=>{
 let checked=0;
 for(const l of lessonList)for(const q of variant(l.id).questions){
  if(q.presentation?.instruction!=='Write the matching word or phrase.')continue;
  assert.ok(q.meaningCue,l.id);
  assert.ok(translationSource(q.meaningCue),q.meaningCue);
  assert.ok(q.wordBank?.includes(q.answer),l.id);
  assert.doesNotMatch(q.meaningCue,/concessive noun phrase|possible ambiguity|blanket judgment|considered jointly/);
  checked++;
 }
 assert.ok(checked>=10);
 for(const id of ['introductions','formal-register']){
  const qs=variant(id).questions.filter(q=>q.wordBank&&q.type==='text'&&!q.presentation?.body);
  assert.ok(qs.length);
  for(const q of qs)assert.ok(q.wordBank.includes(q.answer));
 }
});
