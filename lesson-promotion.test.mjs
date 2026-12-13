import assert from 'node:assert/strict';
import test from 'node:test';
import {consumeLessonPromotion,currentLessonPromotion,prepareLessonPromotion,promotionAfterCompletion,promotionDurationSeconds,restoreLessonPromotion} from './lesson-promotion.mjs';
import {cityPromotionFor,randomCityPromotionIds} from './premium-city-pv.mjs';

test('every two new completions share one ad across Standard and Light',()=>{
 let state={recent:[],count:0,pending:0};
 state=promotionAfterCompletion(state,'standard:first');
 assert.equal(state.pending,0);
 const restored=JSON.parse(JSON.stringify(state));
 state=promotionAfterCompletion(restored,'light:second');
 assert.equal(state.pending,1);
 assert.equal(state.count,0);
 assert.equal(promotionAfterCompletion(state,'light:second'),state);
 state={...state,pending:0};
 state=promotionAfterCompletion(state,'standard:third');
 state=promotionAfterCompletion(state,'standard:fourth');
 assert.equal(state.pending,1);
 assert.equal(promotionDurationSeconds,15);
});

test('rotates mascot, Tokyo, and each of eight globally shuffled cities only when an ad is consumed',()=>{
 let state=restoreLessonPromotion({recent:[],count:0,pending:0});
 const selected=[];
 for(let i=0;i<27;i++){
  state=promotionAfterCompletion(state,'standard-'+i);
  assert.equal(currentLessonPromotion(state),undefined);
  state=promotionAfterCompletion(state,'light-'+i);
  state=prepareLessonPromotion(state,()=>.5);
  const choice=currentLessonPromotion(state);
  assert.ok(choice);
  assert.equal(choice.seconds,choice.id==='mascot'?15:30);
  assert.equal(currentLessonPromotion(restoreLessonPromotion(JSON.parse(JSON.stringify(state)))).id,choice.id);
  state=consumeLessonPromotion(state);
  assert.equal(currentLessonPromotion(state),undefined);
  selected.push(choice.id);
 }
 assert.deepEqual(selected.filter((_,i)=>i%3===0),Array(9).fill('mascot'));
 assert.deepEqual(selected.filter((_,i)=>i%3===1),Array(9).fill('ja'));
 const random=selected.filter((_,i)=>i%3===2);
 assert.deepEqual(new Set(random.slice(0,8)),new Set(randomCityPromotionIds));
 assert.notEqual(random[7],random[8]);
});

test('a bag refills without immediately repeating the most recent city',()=>{
 const first=prepareLessonPromotion({slot:2,bag:[],last:null},()=>.1);
 const next=prepareLessonPromotion({...first,bag:[],last:first.bag[0]},()=>.1);
 assert.notEqual(next.bag[0],first.bag[0]);
 assert.deepEqual(new Set(next.bag),new Set(randomCityPromotionIds));
});

test('the same catalog links ten 30-second language previews; Barcelona is preview only',()=>{
 for(const lang of ['ja','es','pt','fr','ko','zh','en','it','de','ar']){
  assert.equal(cityPromotionFor(lang).src,`/premium-city-pv/${lang}.mp4`);
  assert.equal(cityPromotionFor(lang).seconds,30);
 }
 assert.equal(cityPromotionFor('ja').city,'Tokyo');
 assert.equal(cityPromotionFor('es').city,'Barcelona');
 assert.equal(cityPromotionFor('__proto__'),undefined);
 assert.ok(!randomCityPromotionIds.includes('es')&&!randomCityPromotionIds.includes('ja'));
});

test('legacy and invalid local records do not corrupt the rotation or cadence',()=>{
 const legacy=restoreLessonPromotion({recent:['last'],count:1,pending:2});
 assert.deepEqual(legacy,{recent:['last'],count:1,pending:2,slot:0,bag:[],last:null});
 assert.equal(promotionAfterCompletion(legacy,'last'),legacy);
 assert.equal(currentLessonPromotion(legacy).id,'mascot');
 assert.equal(currentLessonPromotion(restoreLessonPromotion()),undefined);
 const invalid=restoreLessonPromotion({recent:[false,'s',{}],count:2,pending:-1,slot:9,bag:['en','en','es','ja'],last:'__proto__'});
 assert.deepEqual(invalid,{recent:['s'],count:0,pending:0,slot:0,bag:['en'],last:null});
});
