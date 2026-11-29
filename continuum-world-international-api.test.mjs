import assert from 'node:assert/strict';import crypto from 'node:crypto';
import {worldCatalog} from './continuum-world-catalog.mjs';
process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';process.env.GEMINI_API_KEY='synthetic-world-languages';delete process.env.OPENAI_API_KEY;
const realFetch=globalThis.fetch;let lastContext;
globalThis.fetch=async(url,options)=>{
 if(!String(url).startsWith('https://generativelanguage.googleapis.com/'))return realFetch(url,options);
 const data=JSON.parse(options.body),system=data.systemInstruction?.parts?.[0]?.text||'',c=JSON.parse(data.contents?.[0]?.parts?.[0]?.text||'{}');let value={items:[]};
 if(system.startsWith('Review this')){const q=c.messages.filter(m=>m.role==='user');value={summary:'You explained a preference and confirmed the plan.',strengths:['Relevant responses'],corrections:[],goals:c.goals.map((_,i)=>({achieved:i<2,evidence:i<2?q[i]?.text||'':''})),nextStep:'Try a follow-up question.',ratings:[3,3,3,3],scoreTurnIds:['L1','L2','L1','L2'],communicationAssessable:true};}
 else if(system.startsWith('You are a supportive')){lastContext=c.worldContext;const locale=c.worldContext?.npc?.locale;value={reply:locale?.startsWith('pt')?'Claro. Que opção prefere?':locale?.startsWith('es')?'Claro. ¿Qué opción prefieres?':'Of course. Which option would you prefer?'};}
 return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(value)}]}}]});
};
const {testServer,db}=await import('./test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
const api=async(path,method='GET',body,cookie)=>{const r=await realFetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return{status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
try{
 const other=await api('/auth/register','POST',{email:'world-languages-other@example.test',name:'Other',password:'synthetic-world-languages',adult:true,role:'learner'});
 assert.equal((await api('/world/profile?language=en')).status,401);
 for(const language of ['en','es','pt']){
  const w=worldCatalog(language),account=await api('/auth/register','POST',{email:'world-'+language+'@example.test',name:'World '+language,password:'synthetic-world-languages',adult:true,role:'learner'}),uid=account.data.user.id;
  await db.query("INSERT INTO billing_memberships(user_id,status,paid_until) VALUES($1,'active',now()+interval '1 day')",[uid]);
  const call=(path,method='GET',body)=>api(path.startsWith('/world')?path+(path.includes('?')?'&':'?')+'language='+language:path,method,body,account.cookie),profile=async()=>(await call('/world/profile')).data;
  assert.equal((await call('/world/profile')).data.language,language);assert.equal((await call('/world/travel','POST',{district:'osaka',accessible:true})).status,409);
  assert.equal((await call('/world/visits','POST',{startKey:crypto.randomUUID(),missionId:'cafe-order',level:'B1',classContext:false,accessible:true})).status,400,'Japanese IDs cannot start another language World');
  assert.equal((await call('/world/settings','PUT',{onboarded:true,aiConsent:true,classContext:false,level:'B1'})).status,200);
  const consent=await call('/world/memory-consent','PUT',{enabled:true,version:0});assert.equal(consent.status,200);let firstSession;
  for(const m of w.missions.filter(m=>m.type==='main')){
   assert.equal((await profile()).missions.find(x=>x.id===m.id).locked,false,m.id);
   const visit=await call('/world/visits','POST',{startKey:crypto.randomUUID(),missionId:m.id,level:'B1',classContext:false,accessible:true,time:'day'});assert.equal(visit.status,201,JSON.stringify(visit.data));
   const started=await call('/speaking','POST',{...visit.data,language,level:'B1',displayLanguage:'en',aiConsent:true});assert.equal(started.status,201,JSON.stringify(started.data));let session=started.data.session;
   assert.ok(!/[\u3040-\u30ff\u3400-\u9fff]/.test(session.messages[0].text));
   for(const text of language==='en'?['Could you explain the options, please?','I would prefer the quieter option, thank you.']:language==='es'?['¿Puedes explicarme las opciones, por favor?','Prefiero la opción más tranquila, gracias.']:['Pode explicar as opções, por favor?','Prefiro a opção mais tranquila, obrigado.']){
    const r=await call('/speaking/'+session.id+'/turn','POST',{text,revision:session.revision,turnKey:crypto.randomUUID(),aiConsent:true});assert.equal(r.status,200,JSON.stringify(r.data));session=r.data.session;assert.equal(lastContext.npc.locale,w.locale(m.location));
   }
   const reviewed=await call('/speaking/'+session.id+'/review','POST',{revision:session.revision,aiConsent:true});assert.equal(reviewed.status,200,JSON.stringify(reviewed.data));
   if(!firstSession)firstSession=session;
   if(m.id.endsWith('cafe-order')||m.id.endsWith('osaka-order')){const audio=await call('/speaking/'+session.id+'/audio/0?format=text');assert.equal(audio.status,200,JSON.stringify(audio.data));assert.equal(audio.data.locale,w.locale(m.location));}
  }
  const p=await profile();assert.equal(p.xp,800);assert.equal(p.achievements.length,10);assert.equal(p.records.length,10);assert.ok(p.records.every(r=>r.language===language));assert.ok(p.journey.places.every(p=>p.unlocked));
  const collect=await call('/world/experience','POST',{kind:'order',id:'house-coffee',option:'iced',scene:'tokyo_cafe',position:{x:0,z:0}});assert.equal(collect.status,200);assert.equal(collect.data.received,true);assert.ok(!/[\u3040-\u30ff\u3400-\u9fff]/.test(collect.data.reply));
  for(const otherLanguage of ['ja','en','es','pt'].filter(l=>l!==language)){const untouched=await api('/world/profile?language='+otherLanguage,'GET',null,account.cookie);assert.equal(untouched.data.xp,0);assert.equal(untouched.data.experience.items.length,0);assert.equal(untouched.data.records.length,0);}
  const outbound=await call('/world/travel','POST',{district:'osaka',scene:'tokyo_station_hall',position:{x:8,z:-15.8}});assert.equal(outbound.status,200);assert.equal(outbound.data.route.mode,w.definition.mode);assert.equal(outbound.data.route.toName,w.definition.cities[1].name);
  const inbound=await call('/world/travel','POST',{district:'tokyo',scene:'osaka_station_hall',position:{x:8,z:-15.8}});assert.equal(inbound.status,200);assert.equal(inbound.data.route.toName,w.definition.cities[0].name);assert.equal(inbound.data.experience.trips.length,2);
  assert.equal((await call('/world/travel','POST',{district:'osaka',scene:'outdoors',position:{x:0,z:0}})).status,409);
  const memory=await call('/world/npc-memories','POST',{sessionId:firstSession.id,version:p.consent.version,confirm:true});assert.equal(memory.status,201,JSON.stringify(memory.data));assert.ok(memory.data.memory.npc_id.startsWith(language+'-'));
  assert.equal((await db.query('SELECT language FROM world_npc_memories WHERE session_id=$1',[firstSession.id])).rows[0].language,language);
  const foreign=await api('/world/profile?language='+language,'GET',null,other.cookie);assert.equal(foreign.data.xp,0);assert.equal(foreign.data.memories.length,0);
  const learning=await call('/world/learning');assert.equal(learning.data.records.length,10);assert.ok(learning.data.records.every(r=>r.language===language));
  const login=await api('/auth/login','POST',{email:'world-'+language+'@example.test',password:'synthetic-world-languages'});assert.equal((await api('/world/profile?language='+language,'GET',null,login.cookie)).data.experience.items.length,1);
  await db.query('DELETE FROM speaking_daily_allowance WHERE user_id=$1',[uid]);await db.query('DELETE FROM billing_memberships WHERE user_id=$1',[uid]);await db.query('DELETE FROM users WHERE id=$1',[uid]);assert.equal((await db.query('SELECT count(*)::int n FROM world_language_profiles WHERE user_id=$1',[uid])).rows[0].n,0);
  console.log('PASS',language,'earned ten missions, native conversation and regional audio locale, independent XP/inventory/records, saved memory, login persistence, physical round trip and deletion');
 }
}finally{globalThis.fetch=realFetch;await new Promise(r=>testServer.close(r));await db.close();}
