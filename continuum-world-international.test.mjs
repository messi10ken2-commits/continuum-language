import test from 'node:test';import assert from 'node:assert/strict';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {worldAvailable,worldStorageKey,worldPath,worldScenes,worldInteraction} from './continuum-world-model.mjs';
import {worldScenario,availableWorldMissions} from './continuum-world-missions.mjs';
import {worldStory,allowedWorldChoice} from './continuum-world-story.mjs';
import {worldDayFor,worldHour} from './continuum-world-international-data.mjs';
import {allowedSpeech} from './speech-api.mjs';
import {worldOrderLine} from './continuum-world-experience.mjs';
import {authorizeWorldSpeaking} from './continuum-world-api.mjs';
const expected={en:['New York','London','flight','en-US','en-GB'],es:['Madrid','Barcelona','train','es-ES','es-ES'],pt:['São Paulo','Lisboa','flight','pt-BR','pt-PT']};
for(const [language,[from,to,mode,firstLocale,lastLocale]]of Object.entries(expected))test(language+': complete city pair, native content, language-scoped progression and reachable return transport',()=>{
 const w=worldCatalog(language);assert.equal(w.definition.cities[0].name,from);assert.equal(w.definition.cities[1].name,to);assert.equal(w.locations.length,11);assert.equal(w.locations.filter(p=>p.interior).length,9);assert.equal(w.missions.filter(m=>m.type==='main').length,10);assert.equal(w.stock.length,13);assert.equal(w.stock.reduce((n,s)=>n+s.options.length,0),27);assert.equal(w.events.length,2);assert.equal(w.experience({}).stories.length,3);
 assert.ok(w.routes.every(r=>r.mode===mode));assert.equal(w.locale('outdoors'),firstLocale);assert.equal(w.locale('osaka'),lastLocale);assert.notEqual(worldStorageKey('owner',language),worldStorageKey('owner','ja'));
 for(const p of w.locations){assert.ok(p.npc.id.startsWith(language+'-'));assert.ok(!/[\u3040-\u30ff\u3400-\u9fff]/.test(p.npc.line+p.sign));assert.ok(worldPath(p.district==='osaka'?'osaka':'outdoors',worldScenes[p.district==='osaka'?'osaka':'outdoors'].spawn,p.door).length);}
 let awards=[];for(const m of w.missions.filter(m=>m.type==='main')){assert.equal(availableWorldMissions(awards,worldDayFor(language),language).find(x=>x.id===m.id).locked,false,m.id);const scenario=worldScenario('world-'+m.id);assert.equal(scenario.language,language);assert.ok(scenario.opening[language]);assert.equal(scenario.locale,w.locale(m.location));awards.push({mission_id:m.id,day:'once',xp:m.xp});}
 const unlocked=worldStory(awards,{},false,language);assert.ok(unlocked.places.every(p=>p.unlocked));assert.ok(unlocked.districts.every(d=>d.unlocked));assert.equal(worldStory(awards,{},false,'ja').districts[1].unlocked,false);assert.equal(allowedWorldChoice('reading','travel',awards,language),true);assert.equal(allowedWorldChoice('reading','travel',awards,'ja'),false);
 for(const r of w.routes){assert.equal(worldInteraction(r.scene,{x:8,z:-15.8}).district,r.to);assert.ok(worldPath(r.scene,worldScenes[r.scene].spawn,{x:8,z:-15.8}).length);for(const stage of ['depart','arrive'])assert.ok(allowedSpeech(w.announcements[r.to][stage],stage==='arrive'?w.locale(w.districts.find(d=>d.id===r.to).scene):r.locale));}
 for(const item of w.stock){assert.ok(item.native&&item.detail);assert.ok(!/[\u3040-\u30ff\u3400-\u9fff]/.test(worldOrderLine(item,item.options[0][0])));}
});
test('city-local clocks cross day and hour boundaries without mixing regional locales',()=>{
 const at=new Date('2026-11-29T02:30:00Z');assert.equal(worldDayFor('en',+at),'2026-11-28');assert.equal(worldDayFor('pt',+at),'2026-11-28');assert.equal(worldDayFor('es',+at),'2026-11-29');assert.equal(worldHour('en','osaka',at),2);assert.equal(worldHour('pt','osaka',at),2);assert.equal(worldHour('pt','outdoors',at),23);
 assert.equal(worldAvailable({user:{id:'one',role:'learner'},language:'fr',layout:'illustrated',enabled:true}),false);assert.throws(()=>worldCatalog('__proto__'));assert.equal(worldScenario(123),null);
});
test('World speaking rejects a mismatched target language before accepting a visit',async()=>{
 process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';await assert.rejects(authorizeWorldSpeaking({query(){throw Error('must reject before query');}},'owner',{language:'es',startKey:'00000000-0000-4000-8000-000000000001'},worldScenario('world-en-cafe-order')),e=>e.status===400);
});

import {worldMeshes} from './continuum-world-scenes.mjs';
import * as THREE from 'three';
test('shared static batches merge rounded and indexed primitives safely',()=>{
 const meshes=worldMeshes({quality:'low'}),root=new THREE.Group();
 meshes.shape(root,'rounded',0x50798b,[0,0,0],[1,1,1]);
 meshes.shape(root,'box',0x50798b,[2,0,0],[1,1,1]);
 meshes.batch(root);assert.equal(root.children.length,1);
 assert.ok(root.children[0].geometry.getAttribute('position').count>0);
 meshes.dispose();
});
