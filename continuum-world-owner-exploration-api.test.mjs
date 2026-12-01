import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {worldCatalog} from './continuum-world-catalog.mjs';
process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';
delete process.env.GEMINI_API_KEY;delete process.env.OPENAI_API_KEY;
const previousOwner=process.env.CONTINUUM_OWNER_USER_ID;
const {testServer,db}=await import('./test-server.mjs');
const base='http://127.0.0.1:'+testServer.address().port;
async function api(path,method='GET',body,account){
 const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(account?{cookie:account.cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function register(name,role='learner'){
 const r=await api('/auth/register','POST',{name,email:name+'@example.test',password:'synthetic-owner-world-password',adult:true,role});assert.equal(r.status,200);return {...r.data.user,cookie:r.cookie};
}
try{
 const owner=await register('world-preview-owner'),learner=await register('world-preview-learner'),reviewer=await register('world-preview-reviewer'),teacher=await register('world-preview-teacher','teacher');
 await db.query('INSERT INTO platform_reviewers(user_id) VALUES($1)',[reviewer.id]);
 process.env.CONTINUUM_OWNER_USER_ID=owner.id;
 assert.equal((await api('/world/profile')).status,401);
 for(const language of ['ja','en','es','pt']){
  const world=worldCatalog(language),call=(account,path,method='GET',body)=>api('/world'+path+(path.includes('?')?'&':'?')+'language='+language,method,body,account);
  const profile=await call(owner,'/profile');assert.equal(profile.status,200);const p=profile.data;
  assert.equal(p.unrestrictedExploration,true);assert.equal(p.xp,0);assert.deepEqual(p.achievements,[]);assert.deepEqual(p.records,[]);
  assert.ok(p.journey.places.every(x=>x.unlocked));assert.ok(p.journey.districts.every(x=>x.unlocked));assert.ok(p.journey.choices.every(x=>x.unlocked));assert.ok(p.missions.every(x=>!x.locked&&!x.completed));assert.equal(p.consent.enabled,false);
  for(const person of [learner,reviewer]){
   const ordinary=(await call(person,'/profile?unrestrictedExploration=true')).data;assert.equal(ordinary.unrestrictedExploration,false);assert.equal(ordinary.journey.districts[1].unlocked,false);assert.ok(ordinary.missions.some(m=>m.locked));
  }
  assert.equal((await call(teacher,'/profile')).status,403);
  const spoof={unrestrictedExploration:true,owner:true,isOwner:true,role:'admin'};
  assert.equal((await call(learner,'/travel','POST',{district:'osaka',accessible:true,...spoof})).status,403);
  assert.equal((await call(owner,'/travel','POST',{district:'osaka',scene:'outdoors',position:{x:0,z:0}})).status,409,'owner still has to board in physical mode');
  for(const route of world.routes){const trip=await call(owner,'/travel','POST',{district:route.to,scene:route.scene,position:{x:8,z:-15.8}});assert.equal(trip.status,200,JSON.stringify(trip.data));assert.equal(trip.data.scene,route.to==='osaka'?'osaka':'outdoors');}
  assert.equal((await call(owner,'/travel','POST',{district:'osaka',accessible:true})).status,200);
  assert.equal((await call(owner,'/travel','POST',{district:'invented',accessible:true})).status,400);
  // Three later NPCs per language, without creating any artificial awards.
  for(const id of ['book-find','osaka-order','osaka-return']){
   const mission=world.missions.find(m=>m.id===(language==='ja'?'':language+'-')+id);assert.ok(mission);
   const visit={startKey:crypto.randomUUID(),missionId:mission.id,level:'B1',classContext:false,scene:mission.location,position:{x:0,z:-2.1}};
   const r=await call(owner,'/visits','POST',visit);assert.equal(r.status,201,JSON.stringify(r.data));assert.equal(r.data.scenario,'world-'+mission.id);
   assert.equal((await call(learner,'/visits','POST',{...visit,startKey:crypto.randomUUID(),...spoof})).status,id.startsWith('osaka')?403:409);
  }
  const book=world.stock.find(s=>s.id==='city-notebook'),event=world.events.find(e=>e.requiresItem===book.id);
  const missingItem=await call(owner,'/experience','POST',{kind:'event',id:event.id,accessible:true});assert.equal(missingItem.status,409);assert.match(missingItem.data.error,/story item/i);
  const order={kind:'order',id:book.id,option:book.options[0][0],scene:book.place,position:{x:0,z:0}};
  assert.equal((await call(learner,'/experience','POST',{...order,...spoof})).status,409);
  const collected=await call(owner,'/experience','POST',order);assert.equal(collected.status,200,JSON.stringify(collected.data));assert.equal(collected.data.received,true);
  assert.equal((await call(owner,'/experience','POST',{...order,option:'invented'})).status,400);
  for(const choice of world.choices){assert.equal((await call(owner,'/journey-choice','PUT',{choiceId:choice.id,optionId:choice.options[0].id})).status,200);assert.equal((await call(learner,'/journey-choice','PUT',{choiceId:choice.id,optionId:choice.options[0].id,...spoof})).status,409);}
  assert.equal((await call(owner,'/journey-choice','PUT',{choiceId:'reading',optionId:'invented'})).status,409);
  const unchanged=(await call(owner,'/profile')).data;assert.equal(unchanged.xp,0);assert.deepEqual(unchanged.achievements,[]);assert.deepEqual(unchanged.records,[]);assert.equal(unchanged.consent.enabled,false);
 }
 assert.equal(Number((await db.query('SELECT count(*) AS n FROM world_awards WHERE user_id=$1',[owner.id])).rows[0].n),0);
 assert.equal(Number((await db.query('SELECT count(*) AS n FROM world_learning_events WHERE user_id=$1',[owner.id])).rows[0].n),0);
 // Fail closed when owner configuration is removed. No unlocks were persisted.
 delete process.env.CONTINUUM_OWNER_USER_ID;
 for(const language of ['ja','en','es','pt']){const p=(await api('/world/profile?language='+language,'GET',null,owner)).data;assert.equal(p.unrestrictedExploration,false);assert.equal(p.journey.districts[1].unlocked,false);assert.ok(p.journey.places.some(x=>!x.unlocked));assert.equal(p.xp,0);}
 process.env.CONTINUUM_OWNER_USER_ID=teacher.id;
 assert.equal((await api('/world/profile','GET',null,teacher)).status,403);
 assert.equal((await api('/world/profile','GET',null,owner)).data.unrestrictedExploration,false);
 console.log('PASS: only authenticated configured owner explores every language without awards; ordinary/reviewer/teacher isolation, forged flags, boarding, item requirements, valid choices and revocation enforced.');
}finally{
 if(previousOwner===undefined)delete process.env.CONTINUUM_OWNER_USER_ID;else process.env.CONTINUUM_OWNER_USER_ID=previousOwner;
 await new Promise(r=>testServer.close(r));await db.close();
}
