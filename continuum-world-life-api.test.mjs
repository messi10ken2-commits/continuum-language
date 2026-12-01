import assert from'node:assert/strict';import crypto from'node:crypto';
process.env.CONTINUUM_WORLD_PHASE2_ENABLED='true';process.env.GEMINI_API_KEY='synthetic-life';delete process.env.OPENAI_API_KEY;
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>String(url).startsWith('https://generativelanguage.googleapis.com/')?Response.json({candidates:[{content:{parts:[{text:JSON.stringify({reply:'いらっしゃいませ。',items:[]})}]}}]}):realFetch(url,options);
const{testServer,db}=await import('./test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
const api=async(path,method='GET',body,cookie)=>{const r=await realFetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return{status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
try{
 const reg=name=>api('/auth/register','POST',{email:name+'@example.test',name,password:'synthetic-life-password',adult:true,role:'learner'}),a=await reg('life-owner'),b=await reg('life-other'),call=(p,m='GET',d)=>api(p,m,d,a.cookie);
 const action=(id,option,extra={})=>call('/world/experience','POST',{kind:'order',id,option,accessible:true,...extra});
 assert.equal((await api('/world/experience','POST',{kind:'order',id:'house-coffee',option:'hot',accessible:true})).status,401);
 assert.equal((await action('city-notebook','tokyo')).status,409);
 assert.equal((await action('house-coffee','forged')).status,400);
 assert.equal((await action('__proto__','hot')).status,400);
 assert.equal((await action('house-coffee','hot',{accessible:false,scene:'outdoors',position:{x:0,z:0}})).status,409);
 let result=await action('house-coffee','hot',{accessible:false,scene:'tokyo_cafe',position:{x:0,z:0}});assert.equal(result.status,200);assert.equal(result.data.received,true);
 const duplicate=await Promise.all([action('house-coffee','hot'),action('house-coffee','hot')]);assert.ok(duplicate.every(r=>r.status===200&&!r.data.received));
 assert.equal((await call('/world/profile')).data.experience.items.length,1);assert.equal((await api('/world/profile','GET',null,b.cookie)).data.experience.items.length,0);
 const visit=await call('/world/visits','POST',{startKey:crypto.randomUUID(),missionId:'cafe-order',level:'B1',classContext:false,accessible:true});assert.equal(visit.status,201);
 const session=await call('/speaking','POST',{...visit.data,language:'ja',level:'B1',displayLanguage:'en',aiConsent:true});assert.equal(session.status,201,JSON.stringify(session.data));
 // Earned-award fixtures isolate action authorization; grading is covered by
 // the existing Phase 3 API test, which earns the full chain through reviews.
 for(const id of ['station-route','park-meet','book-find','music-rehearse','station-journey'])await db.query('INSERT INTO world_awards(user_id,mission_id,day,session_id,xp) VALUES($1,$2,\'once\',$3,80)',[a.data.user.id,id,session.data.session.id]);
 assert.equal((await call('/world/experience','POST',{kind:'event',id:'community-gathering',accessible:true})).status,409);
 assert.equal((await action('city-notebook','tokyo')).status,200);
 result=await call('/world/experience','POST',{kind:'event',id:'community-gathering',accessible:false,scene:'tokyo_asahi',position:{x:0,z:0}});assert.equal(result.status,200);assert.equal(result.data.received,true);
 assert.equal((await call('/world/experience','POST',{kind:'event',id:'community-gathering',accessible:true})).data.received,false);
 assert.equal((await action('osaka-postcard','night')).status,403);
 await db.query("INSERT INTO billing_memberships(user_id,status,paid_until) VALUES($1,'active',now()+interval '1 day')",[a.data.user.id]);
 assert.equal((await action('osaka-postcard','night')).status,200);
 assert.ok((await call('/world/profile')).data.experience.stamps.includes('Community stamp'));
 const outbound=await call('/world/travel','POST',{district:'osaka',scene:'tokyo_station_hall',position:{x:8,z:-15.8}});assert.equal(outbound.status,200);assert.equal(outbound.data.route.to,'osaka');
 await action('takoyaki','dashi');const back=await call('/world/travel','POST',{district:'tokyo',scene:'osaka_station_hall',position:{x:8,z:-15.8}});assert.equal(back.status,200);assert.equal(back.data.route.to,'tokyo');
 assert.ok(back.data.experience.stamps.includes('Two-city food stamp'));assert.equal(back.data.experience.trips.length,2);
 await call('/world/travel','POST',{district:'tokyo',accessible:true});assert.equal((await call('/world/profile')).data.experience.trips.length,2,'retry does not duplicate the same journey');
 const profile=(await call('/world/profile')).data;assert.equal(profile.consent.enabled,false);assert.equal(profile.records.length,0);assert.equal(profile.xp,400,'game purchases do not create assessed language awards');
 assert.equal((await db.query('SELECT count(*)::int n FROM world_learning_events WHERE user_id=$1',[a.data.user.id])).rows[0].n,0);
 const login=await api('/auth/login','POST',{email:'life-owner@example.test',password:'synthetic-life-password'});assert.equal((await api('/world/profile','GET',null,login.cookie)).data.experience.stamps.length,2);
 await db.query('DELETE FROM billing_memberships WHERE user_id=$1',[a.data.user.id]);
 await db.query('DELETE FROM speaking_daily_allowance WHERE user_id=$1',[a.data.user.id]);
 await db.query('DELETE FROM users WHERE id=$1',[a.data.user.id]);assert.equal((await db.query('SELECT count(*)::int n FROM world_profiles WHERE user_id=$1',[a.data.user.id])).rows[0].n,0);
 console.log('PASS World life: authorized stock, atomic collection, story dependencies, physical round trip, account persistence, ownership and deletion; no assessed evidence fabricated.');
}finally{globalThis.fetch=realFetch;await new Promise(r=>testServer.close(r));await db.close();}
