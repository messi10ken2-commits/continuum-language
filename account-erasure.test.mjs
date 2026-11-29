import test from 'node:test';import assert from 'node:assert/strict';
import {erasurePreview,fulfilAccountErasure} from './account-erasure.mjs';import {drainMailOutbox} from './transactional-mail.mjs';
process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
test('owner preview/reauthentication, schema drift and stale-plan guards; actual account/content erasure and encrypted completion',async()=>{
 const {testServer,db}=await import('./test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
 const keys=['CONTINUUM_OWNER_USER_ID','ACCOUNT_DELETION_ENABLED','ACCOUNT_DELETION_POLICY_PUBLISHED','ACCOUNT_DELETION_POLICY_VERSION','ACCOUNT_DELETION_PROCESSING_DAYS','ACCOUNT_DELETION_RETENTION_DAYS','ACCOUNT_DELETION_BACKUP_DAYS','AUTH_MAIL_PROVIDER','AUTH_SMTP_HOST','AUTH_SMTP_USER','AUTH_SMTP_PASSWORD','AUTH_MAIL_FROM','MAIL_OUTBOX_KEY','READINESS_MAINTENANCE_ENABLED'];const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const password='synthetic-erasure-password-123';
 const api=async(path,method='GET',body,user)=>{let r;try{r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',Connection:'close',...(user?{Cookie:user.cookie}:{})},...(body?{body:JSON.stringify(body)}:{})})}catch(error){throw new Error(method+' '+path+' failed',{cause:error})}return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
 const register=async(name,role='learner')=>{const r=await api('/auth/register','POST',{name,email:name+'@example.test',role,password,adult:true});assert.equal(r.status,200);return {...r.data.user,cookie:r.cookie}};
 const query=async(sql,args)=>{const r=await db.query(sql,args);return {...r,rowCount:r.affectedRows||r.rows.length||0}};const pool={query,connect:async()=>({query,release(){}})};
 try{
  const owner=await register('erasure-owner'),learner=await register('erase-learner'),teacher=await register('erase-teacher','teacher'),other=await register('untouched-learner');process.env.CONTINUUM_OWNER_USER_ID=owner.id;
  const thread=(await db.query("INSERT INTO class_threads(teacher_id,learner_id,language) VALUES($1,$2,'en') RETURNING id",[teacher.id,learner.id])).rows[0].id;
  await db.query("INSERT INTO teacher_links(teacher_id,learner_id,languages) VALUES($1,$2,ARRAY['en'])",[teacher.id,learner.id]);
  const slot=(await db.query("INSERT INTO class_availability(teacher_id,starts_at,ends_at,timezone,client_key) VALUES($1,now()+interval '1 day',now()+interval '1 day 25 minutes','UTC','slot') RETURNING id",[teacher.id])).rows[0].id;
  const booking=(await db.query("INSERT INTO class_bookings(thread_id,teacher_id,learner_id,proposed_by,language,starts_at,ends_at,proposed_timezone,topic,client_key,input_hash,status,meeting_url,slot_id) VALUES($1,$2,$3,$3,'en',now()+interval '1 day',now()+interval '1 day 25 minutes','Asia/Tokyo','private class topic','booking','private-hash','confirmed','https://private.example.test/call',$4) RETURNING id",[thread,teacher.id,learner.id,slot])).rows[0].id;
  const attempt=(await db.query("INSERT INTO practice_attempts(user_id,lesson_id,score,total,source) VALUES($1,'synthetic-private-lesson',1,1,'exercise') RETURNING id",[learner.id])).rows[0].id;
  const note=(await db.query("INSERT INTO class_notes(learner_id,teacher_id,focus,note,language) VALUES($1,$2,'private focus','private learning note','en') RETURNING id",[learner.id,teacher.id])).rows[0].id;
  const assignment=(await db.query("INSERT INTO class_assignments(thread_id,teacher_id,learner_id,language,title,instructions,response,feedback,client_key,input_hash,practice_attempt_id,note_id) VALUES($1,$2,$3,'en','private assignment','private instructions','private response','private feedback','assignment','test-hash',$4,$5) RETURNING id",[thread,teacher.id,learner.id,attempt,note])).rows[0].id;
  await db.query("INSERT INTO class_events(thread_id,actor_id,assignment_id,kind,detail) VALUES($1,$2,$3,'assignment','{\"private\":\"learner evidence\"}')",[thread,learner.id,assignment]);
  await db.query("INSERT INTO class_messages(thread_id,author_id,body,client_key) VALUES($1,$2,'private learner message','first'),($1,$3,'private teacher message','second')",[thread,learner.id,teacher.id]);
  await db.query("INSERT INTO learner_profiles(user_id,data) VALUES($1,'{\"private\":\"profile\"}'),($2,'{\"untouched\":true}')",[learner.id,other.id]);
  await db.query("INSERT INTO world_language_profiles(user_id,language,experience_state) VALUES($1,'en','{\"items\":[{\"id\":\"house-coffee\",\"option\":\"iced\"}]}'),($2,'es','{}')",[learner.id,other.id]);
  await db.query("INSERT INTO billing_invoices(id,user_id,subscription_id,amount_paid,currency) VALUES('synthetic-invoice',$1,'synthetic-subscription',100,'usd')",[learner.id]);
  await db.query("INSERT INTO speech_cache(cache_key,audio,provider,model,owner_id) VALUES('owned',decode('0102','hex'),'synthetic','test',$1),('unrelated',decode('0304','hex'),'synthetic','test',$2),('legacy',decode('0506','hex'),'synthetic','test',NULL)",[learner.id,other.id]);
  await api('/account/deletion-request','POST',{password,confirm:true},owner);const ownerRequestId=(await api('/account/deletion-request','GET',null,owner)).data.request.id;assert.equal((await api('/owner/deletion-requests/'+ownerRequestId+'/preview','GET',null,owner)).status,409,'the only platform owner cannot delete their own account');
  const requested=await api('/account/deletion-request','POST',{password,confirm:true},learner);assert.equal(requested.status,200);
  const status=await api('/account/deletion-request','GET',null,learner);const requestId=status.data.request.id;
  assert.equal((await api('/owner/deletion-requests/'+requestId+'/preview','GET',null,learner)).status,403);
  const first=await api('/owner/deletion-requests/'+requestId+'/preview','GET',null,owner);assert.equal(first.status,200);assert.deepEqual(first.data.unknownSchema,[]);assert.equal(first.data.legacyAudio,1);
  const acknowledgements={confirm:requestId,password,externalDataHandled:true,backupsPolicyApplied:true,retentionApproved:true,sharedHistoryApproved:true,notificationAddressVerified:true,userNotifiedOfPolicy:true,clearLegacySharedAudioCache:true};
  assert.equal((await api('/owner/deletion-requests/'+requestId+'/fulfil','POST',{...acknowledgements,fingerprint:first.data.fingerprint},owner)).status,503);
  Object.assign(process.env,{ACCOUNT_DELETION_ENABLED:'true',ACCOUNT_DELETION_POLICY_PUBLISHED:'true',ACCOUNT_DELETION_POLICY_VERSION:'synthetic-policy-v1',ACCOUNT_DELETION_PROCESSING_DAYS:'7',ACCOUNT_DELETION_RETENTION_DAYS:'30',ACCOUNT_DELETION_BACKUP_DAYS:'14',AUTH_MAIL_PROVIDER:'smtp',AUTH_SMTP_HOST:'smtp.example.test',AUTH_SMTP_USER:'test',AUTH_SMTP_PASSWORD:'test-only',AUTH_MAIL_FROM:'support@example.test',MAIL_OUTBOX_KEY:'2'.repeat(64),READINESS_MAINTENANCE_ENABLED:'true'});
  let preview=await erasurePreview(pool,requestId);const input=()=>({...acknowledgements,fingerprint:preview.fingerprint,policyVersion:preview.policy.version});
  assert.equal((await api('/owner/deletion-requests/'+requestId+'/fulfil','POST',{...input(),password:'incorrect'},owner)).status,401);
  await db.query("INSERT INTO practice_attempts(user_id,lesson_id,score,total,source) VALUES($1,'new-synthetic',1,1,'exercise')",[learner.id]);
  await assert.rejects(fulfilAccountErasure(pool,requestId,owner,input()),e=>e.status===409);
  await db.exec('CREATE TABLE synthetic_erasure_drift(user_id uuid REFERENCES users(id));');preview=await erasurePreview(pool,requestId);assert.ok(preview.unknownSchema.includes('synthetic_erasure_drift.user_id'));
  await assert.rejects(fulfilAccountErasure(pool,requestId,owner,input()),e=>e.status===409);assert.equal((await db.query('SELECT id FROM users WHERE id=$1',[learner.id])).rows.length,1);
  await db.exec('DROP TABLE synthetic_erasure_drift');
  await db.exec('ALTER TABLE learner_profiles DROP CONSTRAINT learner_profiles_user_id_fkey');preview=await erasurePreview(pool,requestId);assert.ok(preview.unknownSchema.includes('missing:learner_profiles.user_id'));await assert.rejects(fulfilAccountErasure(pool,requestId,owner,input()),e=>e.status===409);await db.exec('ALTER TABLE learner_profiles ADD CONSTRAINT learner_profiles_user_id_fkey FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE');
  preview=await erasurePreview(pool,requestId);
  await assert.rejects(fulfilAccountErasure(pool,requestId,owner,input(),{journal:async()=>{throw Object.assign(Error('Journal unavailable'),{status:503})}}),e=>e.status===503);
  assert.equal((await db.query('SELECT id FROM users WHERE id=$1',[learner.id])).rows.length,1,'failed independent journal cannot delete the account');
  const beforeErasureBackup=await db.dumpDataDir(); // Actual synthetic PostgreSQL data-directory export.
  const result=await api('/owner/deletion-requests/'+requestId+'/fulfil','POST',input(),owner);assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.completed,true);
  assert.equal((await api('/owner/deletion-requests/'+requestId+'/fulfil','POST',input(),owner)).data.receiptId,result.data.receiptId,'repeat fulfilment is idempotent');
  for(const table of ['users','practice_attempts','learner_profiles','world_language_profiles','sessions','account_recovery_tokens','speaking_sessions','speech_cache']){const column=table==='users'?'id':table==='speech_cache'?'owner_id':'user_id';assert.equal((await db.query('SELECT count(*)::int AS n FROM '+table+' WHERE '+column+'=$1',[learner.id])).rows[0].n,0,table);}
  assert.equal((await db.query('SELECT count(*)::int AS n FROM class_messages WHERE thread_id=$1',[thread])).rows[0].n,0);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM class_assignments WHERE thread_id=$1',[thread])).rows[0].n,0);
  const kept=(await db.query('SELECT * FROM class_bookings WHERE id=$1',[booking])).rows[0];assert.equal(kept.status,'cancelled');assert.equal(kept.topic,'');assert.equal(kept.meeting_url,'');assert.notEqual(kept.learner_id,learner.id);
  assert.equal((await db.query('SELECT system_actor FROM users WHERE id=$1',[kept.learner_id])).rows[0].system_actor,true);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM billing_invoices WHERE id='synthetic-invoice'")).rows[0].n,1);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM speech_cache WHERE cache_key='unrelated'")).rows[0].n,1);
  assert.equal((await(await api('/auth/me','GET',null,learner)).data.user),null);
  const outbox=(await db.query('SELECT payload FROM transactional_mail_outbox')).rows[0];assert.ok(outbox.payload&&!outbox.payload.includes(learner.email));let sent;
  const delivered=await drainMailOutbox(pool,{deliver:async message=>sent=message,now:new Date(Date.now()+1000)});assert.equal(delivered.delivered,1);assert.equal(sent.to,learner.email);assert.ok(sent.text.includes(result.data.receiptId));
  // A pre-erasure backup really contains the deleted identity. Reapply the separately
  // retained deletion request before a restored environment is exposed to any traffic.
  const {PGlite}=await import('@electric-sql/pglite');
  const restored=await PGlite.create({loadDataDir:beforeErasureBackup});
  try{
   const restoredQuery=async(sql,args)=>{const r=await restored.query(sql,args);return {...r,rowCount:r.affectedRows||r.rows.length||0}};
   const restoredPool={query:restoredQuery,connect:async()=>({query:restoredQuery,release(){}})};
   assert.equal((await restored.query('SELECT id FROM users WHERE id=$1',[learner.id])).rows.length,1,'restoring an old backup resurrects the old identity until replay');
   assert.ok((await restored.query('SELECT user_id FROM sessions WHERE user_id=$1',[learner.id])).rows.length>0,'old sessions also require cleanup');
   const restoredPreview=await erasurePreview(restoredPool,requestId);
   const journalPhases=[];
   await fulfilAccountErasure(restoredPool,requestId,owner,{...acknowledgements,policyVersion:restoredPreview.policy.version,fingerprint:restoredPreview.fingerprint},{journal:async record=>{journalPhases.push(record.phase);assert.equal(record.userId,learner.id);assert.equal('email' in record,false)}});
   assert.deepEqual(journalPhases,['prepared','committed']);
   for(const table of ['users','sessions','learner_profiles','world_language_profiles'])assert.equal((await restored.query('SELECT count(*)::int AS n FROM '+table+' WHERE '+(table==='users'?'id':'user_id')+'=$1',[learner.id])).rows[0].n,0);
   assert.equal((await restored.query('SELECT id FROM users WHERE id=$1',[other.id])).rows.length,1);
   const replay=await drainMailOutbox(restoredPool,{deliver:async()=>{},now:new Date(Date.now()+1000)});assert.equal(replay.delivered,1);
  }finally{await restored.close()}
  const requestTeacher=await api('/account/deletion-request','POST',{password,confirm:true},teacher);assert.equal(requestTeacher.status,200);const teacherId=(await api('/account/deletion-request','GET',null,teacher)).data.request.id;const teacherPreview=await erasurePreview(pool,teacherId);
  await fulfilAccountErasure(pool,teacherId,owner,{...acknowledgements,confirm:teacherId,policyVersion:teacherPreview.policy.version,fingerprint:teacherPreview.fingerprint});assert.equal((await db.query('SELECT id FROM users WHERE id=$1',[teacher.id])).rows.length,0);
  assert.equal((await db.query('SELECT id FROM users WHERE id=$1',[other.id])).rows.length,1);
  const ownerUsers=await api('/owner/users','GET',null,owner);assert.equal(ownerUsers.status,200);assert.ok(ownerUsers.data.users.every(u=>!u.name.startsWith('Deleted account')));
 }finally{for(const [k,v]of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}await new Promise(r=>testServer.close(r));await db.close()}
});
