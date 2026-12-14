import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium, webkit} from 'playwright';
import {lessonList, getLessonVariant} from '../course.mjs';
import {plainLessonSeed} from '../plain-lesson-questions.mjs';
import {lightActivities, lightLessonVersion} from '../light-learning-model.mjs';
const directory = new URL('../.media-build/plain-lessons/', import.meta.url);
await mkdir(directory, {recursive: true});
await writeFile(new URL('entry.jsx', directory), `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {LessonPlayer} from '../../SelfStudy.jsx';
import {getLesson} from '../../course.mjs';
import {plainLessonSeed} from '../../plain-lesson-questions.mjs';
import {JourneyLayoutContext} from '../../JourneyLayout.jsx';
import '../../styles.css';
const params = new URLSearchParams(location.search), lesson = getLesson(params.get('lesson'));
const key = 'plain-qa:' + lesson.id;
const saved = JSON.parse(localStorage.getItem(key) || 'null');
localStorage.setItem('continuumLearningMode:guest:' + (lesson.language || 'es'), params.get('mode'));
createRoot(document.getElementById('root')).render(<JourneyLayoutContext.Provider value={{layout:'illustrated'}}>
 <div className="app journey-app learner-journey continuum-ui ui-illustrated illustrated-world approved-illustrated quest-continuity"><main><div className="content"><LessonPlayer lesson={lesson} user={null}
 initialAnswers={saved?.answers || []} initialSeed={saved?.seed || plainLessonSeed(lesson) + 'browser-123456789'}
 lightAutoStart onExit={()=>{}} onComplete={async result=>{window.qaResult=result;return result}}
 onDraft={async (answers,seed)=>localStorage.setItem(key,JSON.stringify({answers,seed}))}/></div></main></div>
</JourneyLayoutContext.Provider>);
`);
await writeFile(new URL('index.html', directory), '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="./entry.jsx"></script></body></html>');
const server = await createServer({configFile: false, server: {host: '127.0.0.1', port: 0, hmr: false}});
let browser;
const results = [];
try {
 await server.listen();
 const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/.media-build/plain-lessons/index.html';
 for (const name of (process.env.QA_BROWSERS || 'chromium,webkit').split(',')) {
  browser = await ({chromium, webkit})[name].launch({headless: true, ...(name === 'chromium' ? {executablePath: process.env.QA_BROWSER_EXECUTABLE, args: ['--no-sandbox']} : {})});
  for (const language of ['en','es','pt','ja','fr','de','it','zh','ko','ar']) for (const [level, width] of [['A1',390],['C1',1280]]) {
   const lesson = lessonList.find(lesson => (lesson.language || 'es') === language && lesson.level === level && lesson.skill === 'Grammar' && !lesson.specialist);
   const context = await browser.newContext({viewport: {width, height: 900}, hasTouch: width === 390});
   const page = await context.newPage(), errors = [];
   page.on('pageerror', error => errors.push(error.message));
   await context.route('**/api/**', route => route.fulfill({status: 503, json: {}}));
   await page.addInitScript(() => localStorage.setItem('continuumInterfaceLanguage','en'));
   const seed = plainLessonSeed(lesson) + 'browser-123456789';
   const standard = getLessonVariant(lesson.id, seed);
   await page.goto(base + '?lesson=' + lesson.id + '&mode=standard');
   for (let index = 0; index < 2; index++) {
    await page.locator('.standard-lesson-pane .question-card').waitFor();
    const question = standard.questions[index];
    if (question.mode === 'order') {
     const selected = new Set();
     const tokens = question.joiner ? question.answer.split(question.joiner) : question.tokens.toReversed();
     for (const token of tokens) {
      const position = question.tokens.findIndex((value, i) => value === token && !selected.has(i));
      selected.add(position);
      await page.locator(`.standard-lesson-pane .word-builder-tiles button[data-token-index="${position}"]`).click();
     }
    } else if (question.type === 'text') await page.locator('#written-answer').fill(question.answer);
    else await page.locator('.standard-lesson-pane .answers .answer-with-audio>button').nth(question.answer).click();
    await page.locator('.standard-lesson-pane .question-card>.primary').click();
    await page.locator('.standard-lesson-pane .feedback.good').waitFor();
    await page.locator('.standard-lesson-pane .question-card>.primary').click();
    await page.locator('.standard-lesson-pane .feedback').waitFor({state:'detached'});
   }
   const draft = await page.evaluate(id => JSON.parse(localStorage.getItem('plain-qa:' + id)), lesson.id);
   assert.deepEqual(draft.answers, standard.questions.slice(0,2).map(question => question.answer));
   await page.reload();
   await page.locator('.standard-lesson-pane .question-card').waitFor();
   assert.ok((await page.locator('.standard-lesson-pane .practice-top>span').innerText()).startsWith('3/'));
   const light = lightActivities(lesson, 0, lightLessonVersion);
   await page.goto(base + '?lesson=' + lesson.id + '&mode=light');
   for (let index = 0; index < 2; index++) {
    await page.locator('.light-game-board').waitFor();
    const activity = light[index];
    if (activity.type === 'build') {
     const selected = new Set(), tokens = activity.tokens.toReversed();
     for (const token of tokens) {
      const position = activity.tokens.findIndex((value, i) => value === token && !selected.has(i));
      selected.add(position);
      await page.locator(`.light-lesson-pane .word-builder-tiles button[data-token-index="${position}"]`).click();
     }
    } else await page.locator('.light-game-choices>button').nth(activity.options.indexOf(activity.meaning)).click();
    await page.locator('.light-game-footer>.primary').click();
    await page.locator('.town-question-card[data-feedback="correct"]').waitFor();
    await page.locator('.light-game-footer>.primary').click();
    await page.locator('.town-question-card[data-feedback="idle"]').waitFor();
   }
   await page.reload();
   await page.locator('.light-game-board').waitFor();
   assert.equal((await page.locator('.town-round-progress>b').innerText()).split('/')[0], '3');
   assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), language + ' horizontal overflow');
   if (language === 'en') await page.screenshot({path: new URL(name + '-' + width + '-light.png', directory).pathname, fullPage: true});
   assert.deepEqual(errors, []);
   results.push({browser:name, language, level, width, standardResume:true, lightResume:true});
   console.log('PASS plain practice', name, language, level, width);
   await context.close();
  }
  await browser.close(); browser = null;
 }
 await writeFile(new URL('results.json', directory), JSON.stringify(results, null, 2));
 console.log('PASS plain practice browser sessions', results.length);
} catch (error) {
 const page = browser?.contexts()[0]?.pages()[0];
 if (page) await page.screenshot({path: new URL('failure.png', directory).pathname, fullPage: true}).catch(() => {});
 await writeFile(new URL('results.json', directory), JSON.stringify({completed: results, error: String(error)}, null, 2));
 throw error;
} finally {
 await browser?.close();
 await server.close();
}
