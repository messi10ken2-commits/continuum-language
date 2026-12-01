import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {authorizeWorldSpeaking} from './continuum-world-api.mjs';
process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';
delete process.env.GEMINI_API_KEY;delete process.env.OPENAI_API_KEY;
const previousOwner=process.env.CONTINUUM_OWNER_USER_ID;
const {testServer,db}=await import('./test-server.mjs');
const origin='http://127.0.0.1:'+testServer.address().port;
async function api(path,method='GET',body,user){const r=await fetch(origin+'/api'+path,{method,headers:{'Content-Type':'application/json',...(user?{cookie:user.cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
async function register(name){const r=await api('/auth/register','POST',{email:name+'@example.test',name,password:'synthetic-free-preview-password',adult:true,role:'learner'});assert.equal(r.status,200);return {...r.data.user,cookie:r.cookie};}
try{
 const owner=await register('city-preview-owner'),free=await register('city-preview-free');process.env.CONTINUUM_OWNER_USER_ID=owner.id;
 await db.query("INSERT INTO billing_memberships(user_id,status,paid_until) VALUES($1,'active',now()+interval '1 day')",[owner.id]);
 const preview=async mode=>{const r=await api('/billing/access/preview','POST',{mode},owner);assert.equal(r.status,200);};
 assert.equal((await api('/billing/access/preview','POST',{mode:'premium'},free)).status,403);
 const saved=[];
 await preview('premium');
 for(const language of ['ja','en','es','pt']){
  const w=worldCatalog(language),call=(path,method='GET',body,user=owner)=>api('/world'+path+'?language='+language,method,body,user);
  const premium=(await call('/profile')).data;assert.equal(premium.unrestrictedExploration,true);assert.equal(premium.journey.districts[1].unlocked,true);
  const mission=w.missions.find(m=>m.location==='osaka_takoyaki'),startKey=crypto.randomUUID();
  assert.equal((await call('/visits','POST',{startKey,missionId:mission.id,level:'A1',classContext:false,accessible:true})).status,201);
  const sessionId=crypto.randomUUID();await db.query("INSERT INTO speaking_sessions(id,user_id,language,level,scenario,start_key) VALUES($1,$2,$3,'A1',$4,$5)",[sessionId,owner.id,language,'world-'+mission.id,startKey]);
  saved.push({language,mission,startKey,sessionId});
 }
 await preview('free');
 const billing=(await api('/billing','GET',null,owner)).data.membership;assert.equal(billing.premium,false);assert.equal(billing.previewMode,'free');assert.equal(billing.billingPremium,true,'Free preview overrides actual paid access without changing it');
 for(const {language,mission,startKey,sessionId} of saved){
  const w=worldCatalog(language),call=(path,method='GET',body,user=owner)=>api('/world'+path+'?language='+language,method,body,user);
  const p=(await call('/profile')).data;assert.equal(p.unrestrictedExploration,false);assert.equal(p.access.premium,false);assert.equal(p.journey.districts[0].unlocked,true);assert.equal(p.journey.districts[1].unlocked,false);assert.equal(p.journey.districts[1].premiumRequired,true);assert.equal(p.xp,0);
  assert.equal(p.journey.places.find(l=>l.id==='osaka_takoyaki').unlocked,false);assert.ok(p.missions.filter(m=>m.location==='osaka_takoyaki').every(m=>m.locked));
  const forged={owner:true,premium:true,unrestrictedExploration:true,previewMode:'premium'};
  assert.equal((await call('/travel','POST',{district:'osaka',accessible:true,...forged})).status,403);
  assert.equal((await call('/travel','POST',{district:'osaka',scene:'tokyo_station_hall',position:{x:8,z:-15.8},...forged})).status,403);
  assert.equal((await call('/visits','POST',{startKey:crypto.randomUUID(),missionId:mission.id,level:'A1',classContext:false,accessible:true,...forged})).status,403);
  const stock=w.stock.find(s=>s.place==='osaka_takoyaki');assert.equal((await call('/experience','POST',{kind:'order',id:stock.id,option:stock.options[0][0],accessible:true,...forged})).status,403);
  await assert.rejects(authorizeWorldSpeaking(db,owner.id,{language,startKey,level:'A1'},{language,missionId:mission.id,worldLocation:mission.location}),e=>e.status===403);
  assert.equal((await api('/speaking/'+sessionId+'/activity','POST',{active:true},owner)).status,403,'an active second-city session is gated after changing to Free');
  assert.equal((await api('/speaking/'+sessionId+'/turn','POST',{text:'Test',aiConsent:true,turnKey:crypto.randomUUID()},owner)).status,403);
  assert.equal((await call('/travel','POST',{district:'tokyo',accessible:true})).status,200,'Free preview can return from a saved second-city position');
  const first=w.missions.find(m=>m.type==='main'&&!m.requires);assert.equal((await call('/visits','POST',{startKey:crypto.randomUUID(),missionId:first.id,level:'A1',classContext:false,accessible:true})).status,201);
  const ordinary=(await call('/profile','GET',null,free)).data;assert.equal(ordinary.access.premium,false);assert.equal(ordinary.unrestrictedExploration,false);
 }
 for(const mode of ['premium','actual']){
  await preview(mode);
  for(const language of ['ja','en','es','pt']){const p=(await api('/world/profile?language='+language,'GET',null,owner)).data;assert.equal(p.unrestrictedExploration,true);assert.equal(p.journey.districts[1].unlocked,true);assert.equal((await api('/world/travel?language='+language,'POST',{district:'osaka',accessible:true},owner)).status,200);assert.equal(p.xp,0);}
 }
 console.log('PASS: selecting Free overrides owner exploration and paid membership in all four World languages; direct/physical trips, activities, saved visits and active turns denied; first city, return journey and real owner/Premium exploration retained.');
}finally{if(previousOwner===undefined)delete process.env.CONTINUUM_OWNER_USER_ID;else process.env.CONTINUUM_OWNER_USER_ID=previousOwner;await new Promise(r=>testServer.close(r));await db.close();}
