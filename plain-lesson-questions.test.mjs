import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonList, getLesson, getLessonVariant, gradeLesson, isCurrentLessonDraft, isCorrect} from './course.mjs';
import {plainLesson, plainLessonSeed} from './plain-lesson-questions.mjs';
import {lightActivities, lightLessonVersion, lightCorrect, validLightState} from './light-learning-model.mjs';
import {questionLearningText} from './learning-text-protection.mjs';
import {plainLessonCopy} from './plain-lesson-copy.mjs';
import {allowedSpeech} from './speech-api.mjs';
import {speechParts} from './sentence-audio.mjs';

const languages = ['en', 'es', 'pt', 'ja', 'fr', 'de', 'it', 'zh', 'ko', 'ar'];
test('new Standard questions grade and resume across every language and level, including checkpoints', () => {
 const covered = new Set();
 for (const lesson of lessonList) {
  const before = JSON.stringify(lesson);
  const seed = plainLessonSeed(lesson) + 'regression-123456789';
  const current = getLessonVariant(lesson.id, seed);
  assert.equal(current.questionStyle, 'plain-v1');
  assert.deepEqual(current, getLessonVariant(lesson.id, seed));
  assert.ok(isCurrentLessonDraft(lesson.id, [], seed), lesson.id);
  for (const question of current.questions) {
   if (question.mode === 'order') {
    assert.deepEqual([...question.tokens.join('').replace(/\s/g,'')].sort(), [...question.answer.replace(/\s/g,'')].sort(), lesson.id);
    assert.notEqual(question.tokens.join(question.joiner), question.answer, lesson.id + ' tiles must be mixed');
   }
   else if (question.type !== 'text') {
    assert.ok(question.options.length >= 2);
    assert.equal(new Set(question.options).size, question.options.length, lesson.id);
    assert.equal(typeof question.options[question.answer], 'string', lesson.id);
   }
  }
  assert.equal(gradeLesson(lesson.id, current.questions.map(question => question.answer), seed).score, 100, lesson.id);
  assert.equal(JSON.stringify(lesson), before, 'saved content is immutable');
  covered.add((lesson.language || 'es') + ':' + lesson.level);
 }
 for (const language of languages) for (const level of ['A1', 'A2', 'B1', 'B2', 'C1']) assert.ok(covered.has(language + ':' + level));
});

test('reported English examples practise native sentences without treating grammar notes as meanings', () => {
 const lesson = getLesson('en-a1-v2-lesson-2');
 const questions = getLessonVariant(lesson.id, plainLessonSeed(lesson) + 'regression-123456789').questions;
 assert.ok(questions.some(question => question.answer === 'My brother is an engineer.'));
 assert.ok(questions.every(question => !/singular job|locates people|Invert be/.test(question.prompt)));
 const light = lightActivities(lesson, 0, lightLessonVersion);
 assert.ok(light.some(activity => activity.model === 'My brother is an engineer.'));
 for (const activity of light) {
  assert.doesNotMatch(activity.question?.prompt || '', /model communicates|singular job|locates people|Invert be/);
  for (const option of activity.options || []) assert.doesNotMatch(option, /singular job|locates people|Invert be/);
 }
 const introductory = plainLesson(getLesson('en-a1-v2-lesson-1'));
 assert.ok(!introductory.questions.some(question => question.options?.includes('The speaker gives her name.')));
});

test('new Light sessions have five or six answerable questions and never read grammar annotations aloud', () => {
 for (const lesson of lessonList) {
  if ((lesson.checkpoint && !lesson.immersive) || lesson.summaryTest) continue;
  const activities = lightActivities(lesson, 0, lightLessonVersion);
  assert.ok(activities.length >= 5 && activities.length <= 6, lesson.id);
  const steps = [];
  for (const activity of activities) {
   const answer = activity.type === 'build' ? activity.model : activity.meaning;
   assert.ok(lightCorrect(activity, answer), lesson.id);
   steps.push({answer, hint: false, missed: false});
   if (activity.options) {
    assert.equal(new Set(activity.options).size, activity.options.length);
    assert.ok(activity.options.includes(answer), lesson.id);
   }
   const spoken = activity.audio || (activity.type === 'build' || activity.type === 'listen' ? activity.model : null);
   if (spoken && !lesson.conversation && !lesson.immersive) {
    for (const part of speechParts(spoken, activity.audioLocale || activity.locale, activity.locale)) assert.ok(allowedSpeech(part.text, part.lang), lesson.id + ' unregistered audio ' + part.text);
   }
  }
  assert.ok(validLightState(activities, {version: lightLessonVersion, round: 0, steps, choice: null, hint: false, checked: false}), lesson.id);
 }
});

test('concise instructions are reviewed in nine display languages and native sentences remain protected', () => {
 for (const copy of Object.values(plainLessonCopy)) for (const language of ['ja','es','pt','zh','fr','ko','id','ru','ar']) assert.ok(copy[language]);
 const question = {prompt: 'Complete the sentence.\nMy brother ____ an engineer.', presentation: {instruction: 'Complete the sentence.', body: 'My brother ____ an engineer.', learningText: true}};
 assert.ok(questionLearningText(question, 'en').includes('My brother ____ an engineer.'));
});

test('new immersion checkpoints keep shuffled questions attached to their original source windows', () => {
 const lesson = lessonList.find(lesson => lesson.immersive?.key === 'heat' && lesson.immersive.stage === 'checkpoint');
 const a = getLessonVariant(lesson.id, plainLessonSeed(lesson) + 'first-123456789');
 const b = getLessonVariant(lesson.id, plainLessonSeed(lesson) + 'second-123456789');
 assert.notDeepEqual(a.questions.map(q => q.id), b.questions.map(q => q.id));
 for (const q of a.questions) {
  const matching = b.questions.find(other => other.id === q.id);
  assert.equal(q.prompt, matching.prompt);
  assert.equal(q.options[q.answer], matching.options[matching.answer]);
  assert.deepEqual(q.immersiveSource, matching.immersiveSource);
 }
});

test('replacing abstract comparison labels still practises each taught expression', () => {
 for (const id of ['en-c1-v2-lesson-3','pt-c1-v2-lesson-3']) {
  const base = getLesson(id), lesson = getLessonVariant(id, plainLessonSeed(base) + 'regression-123456789');
  for (const question of lesson.questions.filter(q => q.coverage?.startsWith('table:0:'))) {
   const row = Number(question.coverage.split(':')[2]);
   assert.equal(question.answer, base.breakdown.tables[0].rows[row][0]);
  }
 }
});

test('script questions retain their authored character recordings and native readings', () => {
 for (const lesson of lessonList.filter(lesson => lesson.characters?.length)) {
  for (const activity of lightActivities(lesson, 0, lightLessonVersion)) {
   const character = lesson.characters.find(character => character.glyph === activity.model);
   if (!character || activity.source !== 'model') continue;
   const audio = character.audio || (lesson.language === 'ja' ? character.glyph : character.meaning ? character.reading : character.glyph) || character.glyph;
   assert.equal(activity.audio, audio, lesson.id + ' ' + character.glyph);
  }
 }
});

test('Spanish connectors ask about the message instead of naming a logical relationship', () => {
 const base = getLesson('connectors');
 for (const question of getLessonVariant(base.id, plainLessonSeed(base) + 'regression-123456789').questions) {
  assert.ok(!question.options?.some(option => ['Cause.','Contrast.','Sequence.'].includes(option)));
 }
 assert.ok(getLessonVariant(base.id, 'v8-regression-123456789').questions.some(question => question.options?.includes('Contrast.')), 'saved answer keys are retained');
});

test('advanced meaning choices describe the message directly while keeping saved versions reproducible', () => {
 const base = getLesson('it-visual-v1-c1-checkpoint');
 const current = getLessonVariant(base.id, plainLessonSeed(base) + 'last-label-review-123456789');
 const question = current.questions.find(q => q.id === 'it-c1-core-v3-lesson-7-transfer-1-meaning');
 assert.ok(question);
 assert.equal(question.options[question.answer], 'This is what the clues suggest.');
 assert.ok(question.prompt.includes('A giudicare dagli indizi, la procedura è cambiata.'));
 const old = getLessonVariant(base.id, 'v1-last-label-review-123456789');
 assert.ok(old.questions.some(q => q.options?.includes('The inference is based on available indications.')));
});

test('past-time comparisons practise everyday sentences while historical Standard and Light sets stay reproducible',async()=>{
 const {pastAspectLessons,pastAspectCheckpointQuestions}=await import('./past-aspect-lessons.mjs');
 const {plainLightActivities}=await import('./plain-light-activities.mjs');
 const {legacyPlainLessonSeed}=await import('./plain-lesson-questions.mjs');
 for(const base of pastAspectLessons){
  const old=getLessonVariant(base.id,legacyPlainLessonSeed(base)+'historical-123456789');assert.deepEqual(old,plainLesson(base));
  assert.deepEqual(lightActivities(base,0,'light-v7'),plainLightActivities(base));
  const current=getLessonVariant(base.id,plainLessonSeed(base)+'new-audit-123456789');
  assert.equal(current.questions.length,14);assert.equal(gradeLesson(base.id,current.questions.map(q=>q.answer),plainLessonSeed(base)+'new-audit-123456789').score,100);
  for(const q of current.questions){assert.match(q.prompt,/^(Choose the meaning\.|Choose a reply\.|Complete the sentence\.)/);assert.ok(!/viewpoint|imperfect|gerund|clause|progressive|concession/.test(q.prompt));assert.ok(!q.options?.some(o=>/viewpoint|imperfect|gerund|clause|progressive/.test(o)));if(q.optionsRole==='utterance')for(const option of q.options)assert.ok(allowedSpeech(option,base.locale),option);}
  const overlap=current.questions.find(q=>q.accepted?.length===2);assert.ok(overlap);for(const answer of overlap.accepted)assert.ok(isCorrect(overlap,answer));
  const light=lightActivities(base,0,lightLessonVersion);assert.ok(light.length>=5);assert.ok(light.every(a=>!a.question||!/Must the first sentence|Which statement is accurate/.test(a.question.prompt)));
  assert.equal(pastAspectCheckpointQuestions(base.language).length,4);
 }
});
