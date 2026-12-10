import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {authorizeWorldSpeaking} from './continuum-world-api.mjs';
import {renderPublicDocument} from './public-documents.mjs';
process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';
delete process.env.GEMINI_API_KEY;delete process.env.OPENAI_API_KEY;
const {testServer,db}=await import('./test-server.mjs');
const base='http://127.0.0.1:'+testServer.address().port;
async function api(path,method='GET',body,user){const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(user?{cookie:user.cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
async function register(name,role='learner'){const r=await api('/auth/register','POST',{email:name+'@example.test',name,role,password:'synthetic-audit-password',adult:true});assert.equal(r.status,200);return {...r.data.user,cookie:r.cookie};}
try{
 const owner=await register('audit-admin'),free=await register('audit-free'),other=await register('audit-other'),teacher=await register('audit-teacher','teacher');
 process.env.CONTINUUM_OWNER_USER_ID=owner.id;
 for(const endpoint of ['/owner/documents','/owner/world','/owner/privacy']){
  assert.equal((await api(endpoint)).status,401);for(const user of [free,teacher])assert.equal((await api(endpoint,'GET',null,user)).status,403);assert.equal((await api(endpoint,'GET',null,owner)).status,200);
 }
 const docs=(await api('/owner/documents','GET',null,owner)).data.documents;
 assert.deepEqual(docs.map(d=>d.page).sort(),['classPayments','help','privacy','privacySettings','terms']);
 for(const original of docs){
  const document={title:'Reviewed '+original.page,intro:'Plain text for '+original.page,sections:[['First section','<script>alert(1)</script> Safe text & detail.']]};
  const path='/owner/documents/'+original.page,reason='Synthetic document review';
  assert.equal((await api(path,'PUT',{action:'save',revision:0,document,reason},free)).status,403);
  assert.equal((await api(path,'PUT',{action:'save',revision:0,document,reason},owner)).status,200);
  assert.equal((await api(path,'PUT',{action:'save',revision:0,document,reason},owner)).status,409);
  let record=(await api('/owner/documents','GET',null,owner)).data.documents.find(d=>d.page===original.page);
  assert.deepEqual(record.published,original.published,'saving does not publish');
  const before=await fetch(base+'/'+(original.page==='privacySettings'?'api/privacy/notice':original.page==='classPayments'?'class-payment-policy':original.page));assert.ok(!(await before.text()).includes('Reviewed '+original.page));
  assert.equal((await api(path,'PUT',{action:'publish',revision:record.revision,reason},owner)).status,200);
  const published=await fetch(base+'/'+(original.page==='privacySettings'?'api/privacy/notice':original.page==='classPayments'?'class-payment-policy':original.page));assert.equal(published.status,200);const text=await published.text();assert.ok(text.includes(document.title));
  if(original.page!=='privacySettings'){assert.ok(!text.includes('<script>alert(1)</script>'));assert.ok(text.includes('&lt;script&gt;'));}
  assert.equal((await api(path,'PUT',{action:'publish',revision:record.revision,reason},owner)).status,409);
 }
 assert.ok(!renderPublicDocument('terms','',{title:'<script>title</script>',intro:'test',sections:[]}).includes('<script>title'));
 const pdoc=docs[0];assert.equal((await api('/owner/documents/'+pdoc.page,'PUT',{action:'save',revision:2,reason:'Invalid shape',document:{title:'t',intro:'i',sections:[['bad']]}},owner)).status,400);
 const sid=crypto.randomUUID();await db.query("INSERT INTO speaking_sessions(id,user_id,language,level,scenario) VALUES($1,$2,'ja','A1','world-cafe-order')",[sid,free.id]);
 for(const language of ['ja','en','es','pt']){
  const w=worldCatalog(language),call=(path,method='GET',body)=>api('/world'+path+'?language='+language,method,body,free);
  let p=(await call('/profile')).data;assert.equal(p.access.premium,false);assert.equal(p.journey.districts[0].unlocked,true);assert.equal(p.journey.districts[1].premiumRequired,true);
  assert.equal((await call('/travel','POST',{district:'tokyo',accessible:true})).status,200);
  assert.equal((await call('/travel','POST',{district:'osaka',accessible:true,premium:true,owner:true})).status,403);
  const first=w.missions.find(m=>!m.requires&&m.type==='main'),second=w.missions.find(m=>m.location==='osaka_takoyaki');assert.ok(first&&second);
  const visit=mission=>({startKey:crypto.randomUUID(),missionId:mission.id,level:'A1',classContext:false,accessible:true});
  assert.equal((await call('/visits','POST',visit(first))).status,201,'first-city NPC available without Premium');
  assert.equal((await call('/visits','POST',visit(second))).status,403,'list mode cannot bypass Premium');
  const product=w.stock.find(s=>s.place==='osaka_takoyaki');assert.ok(product);
  const order={kind:'order',id:product.id,option:product.options[0][0],accessible:true};assert.equal((await call('/experience','POST',order)).status,403);
  for(const m of w.missions.filter(m=>m.type==='main'))await db.query("INSERT INTO world_awards(user_id,mission_id,day,session_id,xp) VALUES($1,$2,'once',$3,80) ON CONFLICT DO NOTHING",[free.id,m.id,sid]);
  p=(await call('/profile')).data;assert.equal(p.journey.districts[1].unlocked,false,'missions alone do not grant Premium');
  await db.query("INSERT INTO billing_memberships(user_id,status,paid_until,cancel_at_period_end) VALUES($1,'active',now()+interval '1 day',true) ON CONFLICT(user_id) DO UPDATE SET status='active',paid_until=now()+interval '1 day'",[free.id]);
  p=(await call('/profile')).data;assert.equal(p.access.premium,true);assert.equal(p.journey.districts[1].unlocked,true);
  assert.equal((await call('/travel','POST',{district:'osaka',accessible:true})).status,200);
  const v=await call('/visits','POST',visit(second));assert.equal(v.status,201);assert.equal((await call('/experience','POST',order)).status,200);
  await db.query("UPDATE billing_memberships SET paid_until=now()-interval '1 minute' WHERE user_id=$1",[free.id]);
  p=(await call('/profile')).data;assert.equal(p.journey.districts[1].unlocked,false);assert.ok(p.xp>0);
  assert.equal((await call('/travel','POST',{district:'osaka',scene:'tokyo_station_hall',position:{x:8,z:-15.8}})).status,403,'physical boarding follows entitlement');
  assert.equal((await call('/travel','POST',{district:'tokyo',accessible:true})).status,200,'expired member can return');
  const scenario={worldLocation:second.location,missionId:second.id,language};
  await assert.rejects(authorizeWorldSpeaking(db,free.id,{startKey:v.data.startKey,language,level:'A1'},scenario),e=>e.status===403,'a saved visit cannot start a second-city conversation after expiry');
 }
 const settings=(await api('/owner/settings','GET',null,owner)).data.features;
 const pause=async(key)=>{const f=settings.find(f=>f.key===key);assert.equal((await api('/owner/settings','PUT',{key,enabled:false,revision:f.revision,reason:'Synthetic privacy maintenance'},owner)).status,200);};
 await pause('continuumWorld');assert.equal((await api('/world/profile','GET',null,free)).status,503);assert.equal((await api('/world/profile','GET',null,owner)).status,200);
 assert.equal((await api('/world/learning','GET',null,free)).status,200);assert.equal((await api('/world/npc-memories','DELETE',null,free)).status,200);assert.equal((await api('/privacy/settings','GET',null,free)).status,200);
 await pause('worldMemory');const consent=(await api('/privacy/settings','GET',null,other)).data.worldNpcMemory;
 assert.equal((await api('/world/memory-consent','PUT',{enabled:true,version:consent.version},other)).status,503);
 assert.equal((await api('/world/memory-consent','PUT',{enabled:false,version:consent.version},other)).status,200);
 const audit=(await api('/owner/audit','GET',null,owner)).data.events;assert.equal(audit.filter(e=>e.kind==='document_published').length,docs.length);
 const privacy=(await api('/owner/privacy','GET',null,owner)).data;assert.ok(!JSON.stringify(privacy).includes('summary'));
 console.log('PASS: owner-only document drafts/publication, stale edits, escaped HTML, four-language Free/Premium/expiry and forged-flag boundaries, physical boarding, saved-visit expiry, return journeys, owner preview and privacy withdrawal during maintenance.');
}finally{delete process.env.CONTINUUM_OWNER_USER_ID;await new Promise(r=>testServer.close(r));await db.close();}
