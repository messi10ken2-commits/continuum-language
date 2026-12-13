import test from 'node:test';
import assert from 'node:assert/strict';
import {questionPromptSource,questionResponseFormat} from './question-presentation.mjs';
import {explanationParagraphs} from './lesson-prose.mjs';
import {premiumSkillTasks} from './premium-skills.mjs';
import {translationSource} from './localization-corpus.mjs';
test('shortened directions preserve the complete task and explicit gap response format',()=>{
 for(const prompt of [
  'Choose the form that fits this meaning: an action that is already complete.',
  'Put the words in order to express: “We live in Madrid.”\nBegin with “Vivimos”.',
  "Complete this part of the lesson's comparison.\nSubject: tú\nhablar: ____",
  'Recall the expression taught in this lesson: “ask for help”.'
 ]){
  const q={type:'text',prompt,answer:'unchanged',accepted:['unchanged'],id:'saved'},before=structuredClone(q);
  const parts=questionPromptSource(q);assert.ok(parts);assert.ok(prompt.endsWith(parts.body));assert.deepEqual(q,before);
 }
 assert.equal(questionResponseFormat({type:'text',prompt:'Complete the sentence.\nI ____ here.',presentation:{instruction:'Complete the sentence.',body:'I ____ here.',learningText:true}}),'Write only the missing word or phrase.');
 assert.equal(questionResponseFormat({type:'text',prompt:'Write the full sentence in polite Japanese.\nSay “I eat bread.” Use the verb 食べる.'}),null);
});
test('long explanations preserve every character across paragraph boundaries',()=>{
 for(const locale of ['en','ja','ar','zh']){
  const text=('Use the form in context. 新しい本。 Keep “había” unchanged. ').repeat(25);
  const paragraphs=explanationParagraphs(text,locale);
  assert.ok(paragraphs.length>1);assert.equal(paragraphs.join(''),text);
 }
});
test('all focused listening levels use specific registered feedback instead of a generic replay instruction',()=>{
 for(const task of premiumSkillTasks.filter(t=>t.skill==='Listening')){
  for(const q of task.questions){
   assert.ok(q.note?.trim(),task.id);
   assert.doesNotMatch(q.note,/^(Compare the detail you chose|Check the recording for the stated condition|Check the conditions and the limits)/);
   assert.ok(translationSource(q.note,task.language),task.id+': '+q.note);
  }
 }
});

test('wrong translated Practice answers remain readable React content',async()=>{
 const {createServer}=await import('vite'),{renderToStaticMarkup}=await import('react-dom/server'),React=await import('react');
 const vite=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
 try{
  const {ListeningAnswerFeedback}=await vite.ssrLoadModule('/SkillsWorkshop.jsx');
  const runtime=await vite.ssrLoadModule('/interface-runtime.mjs');runtime.setInterfaceLanguage('en',{persist:false});
  const question={prompt:'When is the interview?',options:['Tuesday at ten','Thursday at two'],answer:0,note:'The interview is on Tuesday at ten.',optionsRole:'meaning'};
  const html=renderToStaticMarkup(React.createElement(ListeningAnswerFeedback,{question,task:{premium:true,language:'en',locale:'en-US'},answer:1}));
  assert.ok(html.includes('Tuesday at ten'));assert.ok(html.includes('Correct answer:'));assert.ok(!html.includes('[object Object]'));
 }finally{await vite.close()}
});

test('interview production requirements remain relevant to an interview at every level',()=>{
 for(const task of premiumSkillTasks.filter(t=>t.scene==='interview'&&t.skill!=='Listening')){
  if(!/-b[12]$|-c1$/.test(task.id))continue;
  assert.doesNotMatch(task.prompt,/agree on a fallback|reason for your preference/);
  assert.match(task.prompt,task.level==='C1'?/own contribution/:/experience fits the role/);
  assert.doesNotMatch(task.model,/I prefer this arrangement|confirmed before travelling|my preference applies to everyone/);
 }
});
