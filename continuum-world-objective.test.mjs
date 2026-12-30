import test from 'node:test';
import assert from 'node:assert/strict';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {availableWorldMissions} from './continuum-world-missions.mjs';
import {worldStory} from './continuum-world-story.mjs';
import {continuumWorldCopy} from './continuum-world-copy.mjs';
import {worldObjective} from './continuum-world-objective.mjs';

function account(language,awards=[]){
  const world=worldCatalog(language), locations=world.locations;
  const profile={enabled:true, missions:availableWorldMissions(awards,'2026-12-14',language),
    journey:worldStory(awards,{},false,language)};
  const objective=(selection,where=locations[0].id)=>worldObjective(profile,locations,selection,where);
  return {world,locations,profile,objective};
}

test('HUD uses the same unlocked, incomplete objective as NPCs, without accepting anything on behalf of the player',()=>{
  for(const lang of ['ja','en','es','pt']){
    const {locations,profile,objective}=account(lang),before=structuredClone(profile);
    const first=objective(null);
    assert.equal(first.mission,profile.missions[0]); assert.equal(first.place,locations[0]);
    assert.equal(first.selected,false);
    const side=profile.missions.find(m=>m.location===locations[0].id&&m.type==='side');
    assert.equal(objective(side.id).mission,side);
    assert.equal(objective(side.id).selected,true);
    const other=objective(null,locations[1].id);
    assert.equal(other.mission.location,locations[1].id);assert.equal(other.mission.locked,false);
    assert.notEqual(other.mission,side);
    assert.deepEqual(profile,before);
  }
});

test('district transfers retain an explicitly tracked mission, not the intermediate station',()=>{
  for(const lang of ['ja','en','es','pt']){
    const world=worldCatalog(lang);
    const awards=world.missions.filter(m=>m.type==='main').map(m=>({mission_id:m.id}));
    const {objective,profile,locations}=account(lang,awards);
    const target=locations.find(l=>l.district==='osaka'&&profile.missions.some(m=>m.location===l.id&&!m.locked&&!m.completed));
    const mission=profile.missions.find(m=>m.location===target.id&&!m.locked&&!m.completed);
    const current=objective(mission.id,world.districts[0].station);
    assert.equal(current.mission,mission); assert.equal(current.selected,true);
    assert.equal(current.place,target); assert.equal(profile.journey.places.find(p=>p.id===target.id).unlocked,true);
    assert.equal(objective(null,target.id).mission,mission);
  }
});

test('unavailable profiles, completed, locked, stale and unknown locations never produce an active task',()=>{
  const {profile,locations,objective}=account('ja');
  assert.equal(worldObjective(null,locations,null,'tokyo_cafe'),null);
  assert.equal(worldObjective({enabled:true},locations,null,'tokyo_cafe'),null);
  assert.equal(objective('expired-daily','unknown'),null);
  const locked=profile.missions.find(m=>m.locked);
  assert.equal(objective(locked.id,'unknown'),null);
  assert.equal(objective('cafe-order').selected,true);
  profile.missions[0].completed=true;
  const next=objective('cafe-order');
  assert.equal(next.selected,false); assert.notEqual(next.mission.id,'cafe-order');
  profile.journey.places[0].unlocked=false;
  assert.equal(objective(null),null);
  profile.journey.places[0].unlocked=true;
  profile.enabled=false; assert.equal(objective(null),null);
  profile.enabled=true;
  for(const m of profile.missions)m.completed=true;
  assert.equal(objective('cafe-order'),null);
});

test('objective labels are translated independently of learning language',()=>{
  for(const label of ['Current mission','Next mission']){
    for(const id of ['ja','es','pt','zh','fr','ko','id','ru','ar']){
      assert.ok(continuumWorldCopy[label][id]?.length>1);
      assert.notEqual(continuumWorldCopy[label][id],label);
    }
  }
});
