import test from'node:test';import assert from'node:assert/strict';import * as THREE from'three';
import {worldStock,worldEvents,experienceView,cleanExperience,experienceContext}from'./continuum-world-experience.mjs';
import {worldWeather,customerRoute}from'./continuum-world-life.mjs';
import {worldLifeCopy}from'./continuum-world-life-copy.mjs';
import {worldLocations,isWorldWalkable}from'./continuum-world-model.mjs';
import {worldRailAnnouncements}from'./continuum-world-announcements.mjs';
import {allowedSpeech}from'./speech-api.mjs';
test('authored collections, story dependencies and announcements are bounded, localized and independent of learning evidence',()=>{
 assert.equal(new Set(worldStock.map(s=>s.id)).size,worldStock.length);
 for(const s of worldStock){assert.ok(worldLocations.some(l=>l.id===s.place));assert.ok(worldLifeCopy[s.title]);assert.ok(s.options.length>=2);}
 for(const event of worldEvents)assert.ok(worldStock.some(s=>s.id===event.requiresItem));
 for(const value of Object.values(worldLifeCopy))for(const lang of ['ja','es','pt','zh','fr','ko','id','ru','ar'])assert.ok(value[lang]?.trim());
 for(const a of Object.values(worldRailAnnouncements))for(const text of Object.values(a))assert.equal(allowedSpeech(text,'ja-JP'),true);
 const empty=cleanExperience({items:[null,{id:'secret',option:'private'}],events:[null],trips:[null],destinations:['private']});assert.equal(empty.items.length,0);
 const items=['city-notebook','osaka-postcard','house-coffee','takoyaki','short-stories'].map(id=>({id,option:worldStock.find(s=>s.id===id).options[0][0]}));
 const view=experienceView({items,events:worldEvents.map(e=>({id:e.id})),destinations:['osaka','tokyo']});assert.equal(view.stamps.length,3);
 assert.equal(experienceView({items:[items[1]]}).stories[0].steps[2].done,false,'later item does not skip earlier story steps');
 assert.ok(experienceContext(view).instruction.includes('not personal memories'));assert.equal(experienceContext(view).stamps.length,3);
 assert.equal('xp' in view,false);assert.equal('level' in view,false);
});
test('customers queue and browse within real aisles; reduced motion and nearby learners stop them',()=>{
 for(const scene of ['tokyo_cafe','tokyo_konbini','tokyo_bookshop','osaka_takoyaki','osaka_arcade'])for(let index=0;index<2;index++){
  const actor={root:new THREE.Group(),animate(){}};const routine=customerRoute(actor,index,scene);assert.ok(routine,scene);
  const phases=new Set();for(let i=0;i<3000;i++){routine.update(1/60,i/60,false);phases.add(routine.phase);assert.ok(isWorldWalkable(scene,{x:actor.root.position.x,z:actor.root.position.z},.3));}
  assert.ok(phases.has('queuing'));const before=actor.root.position.clone();routine.update(.1,60,true);assert.deepEqual(actor.root.position.toArray(),before.toArray());
  routine.update(.1,61,false,[{x:before.x,z:before.z}]);assert.deepEqual(actor.root.position.toArray(),before.toArray());
 }
});
test('weather is a controllable World effect and rejects hostile restoration values',()=>{
 assert.equal(worldWeather('rain'),'rain');assert.equal(worldWeather('clear'),'clear');assert.equal(worldWeather('auto','day'),'clear');assert.equal(worldWeather('auto','night'),'clear');
 assert.ok(['rain','clear'].includes(worldWeather('__proto__')));
});
