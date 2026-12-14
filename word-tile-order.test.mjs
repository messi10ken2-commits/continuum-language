import test from 'node:test';
import assert from 'node:assert/strict';
import {wordTileOrder,tileDirection} from './word-tile-order.mjs';
import {lightActivities,lightLessonVersion,lightAnswer,lightCorrect} from './light-learning-model.mjs';
import {lessonList} from './course.mjs';
const normal=s=>s.replace(/\s+/gu,' ').trim();
function check(tokens,answer,joiner,seed){
 const before=[...tokens],order=wordTileOrder(tokens,answer,joiner,seed);
 assert.deepEqual([...order].sort((a,b)=>a-b),tokens.map((_,i)=>i));assert.deepEqual(tokens,before);
 assert.deepEqual(order,wordTileOrder(tokens,answer,joiner,seed),'rerenders must not move tiles');
 return order.map(i=>tokens[i]);
}
test('reported three-word and longer banks vary by attempt instead of reversing or rotating the answer',()=>{
 for(const sentence of ['Ela estava comendo.','A casa tinha duas janelas e ficava perto do rio.']){
  const canonical=sentence.split(' '),tokens=canonical.toReversed(),seen=new Set();
  for(let n=0;n<200;n++){
   const bank=check(tokens,sentence,' ','attempt-'+n);seen.add(JSON.stringify(bank));
   assert.notEqual(bank.join(' '),sentence);assert.notEqual(bank.toReversed().join(' '),sentence);
   if(tokens.length>3)for(let i=0;i<tokens.length;i++){const rotated=[...bank.slice(i),...bank.slice(0,i)];assert.notEqual(rotated.join(' '),sentence);assert.notEqual(rotated.toReversed().join(' '),sentence);}
  }
  assert.ok(seen.size>=Math.min(4,tokens.length),sentence+' must have multiple genuinely different arrangements');
 }
});
test('repeated words, Arabic and joined Japanese/Chinese retain every token and can still be solved by original indexes',()=>{
 for(const [tokens,answer,joiner] of [
  [['de','casa','de','perto'],'perto de casa de',' '],
  [['فضلك.','من','قهوة','أريد'],'أريد قهوة من فضلك.',' '],
  [['。','飲みます','を','水','私','は'],'私は水を飲みます。',''],
  [['。','茶','喝','我'],'我喝茶。',''],
  [['go','go'],'go go',' '], [['home.','Go'],'Go home.',' '], [[], '', ' ']
 ])for(let seed=0;seed<20;seed++)check(tokens,answer,joiner,seed);
 assert.equal(tileDirection('ar-SA'),'rtl');for(const locale of ['pt-BR','en-US','ja-JP','zh-CN'])assert.equal(tileDirection(locale),'ltr');
});
test('all ten current Light course languages keep their original token indexes and saved-answer grading',()=>{
 const languages=new Set();let count=0;
 for(const lesson of lessonList)for(const activity of lightActivities(lesson,0,lightLessonVersion))if(activity.type==='build'){
  languages.add(lesson.language||'es');count++;
  const order=wordTileOrder(activity.tokens,activity.model,activity.joiner,activity.id);
  assert.equal(order.length,activity.tokens.length);
  const remaining=activity.tokens.map((text,index)=>({text,index}));
  // Recover the authored answer independently of its rendered order.
  let prefix='';const selected=[];
  while(remaining.length){const i=remaining.findIndex(t=>activity.model.startsWith(prefix+(prefix?activity.joiner:'')+t.text));if(i<0)break;const [t]=remaining.splice(i,1);prefix+=(prefix?activity.joiner:'')+t.text;selected.push(t.index);}
  if(!remaining.length)assert.ok(lightCorrect(activity,lightAnswer(activity,selected)),lesson.id);
  const bank=order.map(i=>activity.tokens[i]);
  // With 3+ distinct tiles, neither direction may simply reveal the answer.
  if(activity.tokens.length>=3&&new Set(activity.tokens).size===activity.tokens.length){assert.notEqual(normal(bank.join(activity.joiner)),normal(activity.model),lesson.id);assert.notEqual(normal(bank.toReversed().join(activity.joiner)),normal(activity.model),lesson.id);}
 }
 assert.deepEqual([...languages].sort(),['ar','de','en','es','fr','it','ja','ko','pt','zh']);assert.ok(count>500);
});
