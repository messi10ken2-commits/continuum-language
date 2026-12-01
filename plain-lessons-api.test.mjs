import assert from 'node:assert/strict';
import {testServer, db} from './test-server.mjs';
import {lessonList, getLessonVariant} from './course.mjs';
import {plainLessonSeed} from './plain-lesson-questions.mjs';
const base = 'http://127.0.0.1:' + testServer.address().port;
async function call(path, method, body, cookie) {
 const response = await fetch(base + '/api' + path, {method,
  headers: {'Content-Type': 'application/json', ...(cookie ? {cookie} : {})},
  ...(body ? {body: JSON.stringify(body)} : {})});
 return {status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0]};
}
try {
 const person = await call('/auth/register', 'POST', {name: 'Plain practice', email: 'plain-practice@example.test', password: 'synthetic-test-password', role: 'learner', adult: true});
 assert.equal(person.status, 200);
 for (const language of ['en', 'es', 'pt', 'ja', 'fr', 'de', 'it', 'zh', 'ko', 'ar']) {
  const lesson = lessonList.find(item => (item.language || 'es') === language && item.level === 'A1' && item.skill === 'Grammar');
  const seed = plainLessonSeed(lesson) + 'api-regression-123456789';
  const current = getLessonVariant(lesson.id, seed);
  const answers = current.questions.map(question => question.answer);
  assert.equal((await call('/learning/' + lesson.id, 'PUT', {answers: answers.slice(0, 1), seed}, person.cookie)).status, 200);
  const drafts = await call('/learning', 'GET', null, person.cookie);
  const draft = drafts.data.drafts.find(item => item.lesson === lesson.id);
  assert.equal(draft.seed, seed);
  assert.deepEqual(draft.answers, answers.slice(0, 1));
  const submission = {lesson: lesson.id, answers, seed, submissionKey: crypto.randomUUID()};
  const result = await call('/practice', 'POST', submission, person.cookie);
  assert.equal(result.status, 201, JSON.stringify(result.data));
  assert.equal(result.data.attempt.score, 100);
  assert.equal(result.data.attempt.total, current.questions.length);
  const retry = await call('/practice', 'POST', submission, person.cookie);
  assert.equal(retry.data.attempt.id, result.data.attempt.id, 'a retry cannot create a second attempt');
 }
 const lesson = lessonList.find(item => item.immersive && item.level === 'C1' && item.immersive.stage === 'reading');
 const seed = plainLessonSeed(lesson) + 'api-regression-123456789';
 const current = getLessonVariant(lesson.id, seed);
 assert.equal((await call('/learning/' + lesson.id, 'PUT', {answers: [], seed}, person.cookie)).status, 200);
 assert.equal((await call('/practice', 'POST', {lesson: lesson.id, answers: current.questions.map(question => question.answer), seed, submissionKey: crypto.randomUUID()}, person.cookie)).status, 201);
 console.log('PASS plain Standard API: ten languages, save/resume, authoritative grading, retry consistency and C1 source-based lessons.');
} finally {
 await new Promise(resolve => testServer.close(resolve));
 await db.close();
}
