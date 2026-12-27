import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {PGlite} from '@electric-sql/pglite';
import {classPaymentSettings,classPaymentPolicy} from './class-payment-policy.mjs';
import {reconcileClassSession,classStripe,handleClassPaymentWebhook,migrateClassPayments,handleClassPayments,maintainClassPayments,releaseClassPayment} from './class-payment-api.mjs';
const base={CLASS_STRIPE_SECRET_KEY:'rk_test_synthetic',CLASS_STRIPE_WEBHOOK_SECRET:'whsec_synthetic',BILLING_PUBLIC_URL:'https://continuum.example.test',CLASS_PAYMENTS_ENABLED:'false',CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'account',CLASS_PAYMENT_PLATFORM_COUNTRY:'JP',CLASS_PAYMENT_TEACHER_COUNTRIES:'JP',RAILWAY_ENVIRONMENT_NAME:'billing-staging'};
test('sales-off servicing is mode/environment bound, without activating onboarding or sales',()=>{
 const t=classPaymentSettings(base);assert.equal(t.servicingEnabled,true);assert.equal(t.enabled,false);assert.equal(t.onboardingEnabled,false);
 assert.equal(classPaymentSettings({...base,RAILWAY_ENVIRONMENT_NAME:'production'}).servicingEnabled,false);
 assert.equal(classPaymentSettings({...base,CLASS_STRIPE_SECRET_KEY:'rk_live_synthetic'}).servicingEnabled,false);
 const live=classPaymentSettings({...base,CLASS_STRIPE_SECRET_KEY:'rk_live_synthetic',RAILWAY_ENVIRONMENT_NAME:'production'});assert.equal(live.servicingEnabled,true);assert.equal(live.enabled,false);
 assert.equal(classPaymentSettings({...base,CLASS_STRIPE_SECRET_KEY:'invalid'}).servicingEnabled,false);
});
test('existing settled payments remain serviceable, new sales fail closed',async t=>{
 const prior={...process.env};Object.assign(process.env,base);
 const db=new PGlite(),pool={query:(sql,args)=>!args&&sql.includes('CREATE TABLE')?db.exec(sql):db.query(sql,args),connect:async()=>({query:(sql,args)=>db.query(sql,args),release(){}})};
 try{
  await db.exec(`CREATE TABLE users(id uuid PRIMARY KEY,role text);CREATE TABLE teacher_profiles(user_id uuid PRIMARY KEY,status text);CREATE TABLE class_bookings(id uuid PRIMARY KEY,teacher_id uuid,learner_id uuid,price_minor integer CHECK(price_minor>=0),status text,revision integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now(),starts_at timestamptz,ends_at timestamptz);`);await migrateClassPayments(pool);
  const actor=async role=>{const id=randomUUID();await db.query('INSERT INTO users VALUES($1,$2)',[id,role]);return{id,role};};
  const owner=await actor('learner'),teacher=await actor('teacher'),learner=await actor('learner'),unrelated=await actor('learner');process.env.CONTINUUM_OWNER_USER_ID=owner.id;
  const sessions=new Map(),charges=new Map(),pis=new Map(),transfers=new Map(),ref=new Map(),calls=[];
  let badRecipient=false,badTransfer=false;
  const stripe={checkout:{sessions:{retrieve:async id=>sessions.get(id),expire:async id=>{calls.push(['expire',id]);const q=sessions.get(id);assert.equal(q.payment_status,'unpaid');q.status='expired';return q;},create:async()=>{throw Error('new checkout forbidden');}}},v2:{core:{accounts:{retrieve:async id=>({id:badRecipient?'acct_other':id,livemode:false,identity:{country:'jp'},configuration:{recipient:{capabilities:{stripe_balance:{stripe_transfers:{status:'active'}}}}}})}}},charges:{retrieve:async id=>charges.get(id)},paymentIntents:{retrieve:async id=>pis.get(id)},transfers:{create:async(q,o)=>{calls.push(['transfer',o.idempotencyKey]);const r={id:'tr_'+q.metadata.classPayment,livemode:badTransfer,currency:q.currency,amount:q.amount,destination:q.destination,source_transaction:q.source_transaction,metadata:q.metadata,reversed:false,amount_reversed:0};transfers.set(r.id,r);return r;},retrieve:async id=>transfers.get(id),createReversal:async(id,q,o)=>{calls.push(['reverse',o.idempotencyKey]);const r=transfers.get(id);r.reversed=true;r.amount_reversed=q.amount;return{id:'trr_'+id};}},refunds:{create:async(q,o)=>{calls.push(['refund',o.idempotencyKey]);const pi=pis.get(q.payment_intent);pi.latest_charge.amount_refunded+=q.amount;const r={id:'re_'+q.metadata.classPayment,livemode:false,amount:q.amount,currency:'usd',payment_intent:pi.id,charge:pi.latest_charge.id,metadata:q.metadata,status:'succeeded'};ref.set(r.id,r);return r;},retrieve:async id=>ref.get(id)}};
  stripe.refunds.list=async({charge})=>({data:[...ref.values()].filter(r=>r.charge===charge),has_more:false});
  async function fixture(state='paid',mode='test',hasSession=true){const id=randomUUID(),booking=randomUUID(),session='cs_'+id,pi='pi_'+id,charge='ch_'+id;
   await db.query("INSERT INTO class_bookings(id,teacher_id,learner_id,price_minor,status,starts_at,ends_at) VALUES($1,$2,$3,2000,$4,now()-interval '2 hours',now()-interval '1 hour')",[booking,teacher.id,learner.id,state==='pending'?'requested':'completed']);
   await db.query("INSERT INTO class_payments(id,booking_id,original_booking_id,teacher_id,learner_id,account_id,amount_minor,currency,commission_bps,commission_minor,teacher_minor,policy_version,mode,state,session_id,payment_intent,charge_id,hold_until,tax_mode,tax_liability,tax_minor,total_minor) VALUES($1,$2,$2,$3,$4,'acct_fixture',2000,'usd',3000,600,1400,$5,$6,$7,$8,$9,$10,now()+interval '1 hour','stripe_exclusive','account',200,2200)",[id,booking,teacher.id,learner.id,classPaymentPolicy.version,mode,state,hasSession?session:null,state==='pending'?null:pi,state==='pending'?null:charge]);
   // The real reconciliation transaction closes verified paid Checkout sessions.
   if(state!=='pending')await db.query('UPDATE class_payments SET checkout_closed=true WHERE id=$1',[id]);
   if(hasSession)sessions.set(session,{id:session,livemode:mode==='live',mode:'payment',client_reference_id:id,metadata:{classPayment:id},currency:'usd',status:state==='pending'?'open':'complete',payment_status:state==='pending'?'unpaid':'paid'});
   const c={id:charge,paid:true,payment_intent:pi,livemode:mode==='live',amount:2200,currency:'usd',amount_refunded:0,disputed:false,balance_transaction:{id:'txn_'+id,amount:3300,currency:'jpy'}};charges.set(charge,c);pis.set(pi,{id:pi,livemode:mode==='live',status:'succeeded',amount_received:2200,currency:'usd',metadata:{classPayment:id},latest_charge:c});
   return{id,booking,session,pi,charge};
  }
  async function call(path,user,method='POST'){let data;await handleClassPayments({route:'/api/class-payments'+path,req:{method},res:{},pool,stripe,required:async()=>user,json:async()=>({}),send:(_r,_s,d)=>data=d,limited:()=>{}});return data;}
  const state=async id=>(await db.query('SELECT * FROM class_payments WHERE id=$1',[id])).rows[0],reject=(p,s)=>assert.rejects(p,e=>e.status===s);
  const p=await fixture(),wrong=await fixture('paid','live'),unpaid=await fixture('pending','test',false),open=await fixture('pending');
  await reject(call('/admin',unrelated,'GET'),403);assert.ok((await call('/admin',owner,'GET')).payments.some(q=>q.id===p.id));
  await reject(call('/bookings/'+p.booking+'/checkout',learner),503);await reject(call('/teacher',teacher,'PUT'),503);await reject(call('/bookings/'+p.booking+'/refresh',unrelated),404);
  await reject(releaseClassPayment(pool,p.id,teacher.id,{stripe}),403);await reject(releaseClassPayment(pool,wrong.id,owner.id,{stripe}),404);await reject(releaseClassPayment(pool,unpaid.id,owner.id,{stripe}),409);
  await reject(call('/admin/'+wrong.id+'/refund',owner),409);await reject(call('/admin/'+unpaid.id+'/refund',owner),409);
  charges.get(p.charge).disputed=true;await reject(releaseClassPayment(pool,p.id,owner.id,{stripe}),409);await reject(call('/admin/'+p.id+'/refund',owner),409);charges.get(p.charge).disputed=false;
  badRecipient=true;await reject(releaseClassPayment(pool,p.id,owner.id,{stripe}),409);badRecipient=false;
  await releaseClassPayment(pool,p.id,owner.id,{stripe});await releaseClassPayment(pool,p.id,owner.id,{stripe});assert.equal(calls.filter(c=>c[0]==='transfer').length,1);assert.equal((await state(p.id)).transfer_amount_minor,2400);
  await call('/admin/'+p.id+'/refund',owner);assert.equal((await call('/admin/'+p.id+'/refund',owner)).alreadyQueued,true);
  assert.equal((await maintainClassPayments(pool,{stripe})).failed,0);assert.equal((await state(p.id)).state,'refunded');assert.equal((await state(unpaid.id)).state,'expired');assert.equal((await state(open.id)).state,'expired');assert.equal((await state(wrong.id)).state,'paid');
  await maintainClassPayments(pool,{stripe});assert.equal(calls.filter(c=>c[0]==='refund').length,1);assert.equal(calls.filter(c=>c[0]==='reverse').length,1);assert.equal(calls.filter(c=>c[0]==='expire').length,1);
  assert.equal((await call('/admin/'+p.id+'/refund',owner)).alreadyRefunded,true);
  // The SDK's Refund shape lacks livemode. Intent and charge still bind the mode.
  const create=stripe.refunds.create;
  let disconnect=false;
  stripe.refunds.create=async(...args)=>{
   const r=await create(...args);
   delete r.livemode;
   if(disconnect){
    r.status='pending';
    throw Error('Synthetic disconnect after acceptance');
   }
   return r;
  };
  stripe.refunds.list=async({charge})=>({
   data:[...ref.values()].filter(r=>r.charge===charge),has_more:false
  });
  const queued=async()=>{
   const row=await fixture();
   await call('/admin/'+row.id+'/refund',owner);
   return row;
  };
  const retry=async row=>{
   await db.query('UPDATE class_payments SET next_retry_at=now() WHERE id=$1',[row.id]);
   return maintainClassPayments(pool,{stripe});
  };
  await t.test('accept SDK refund without livemode after verifying the intent and charge',async()=>{
   const realShape=await queued();
   assert.equal((await maintainClassPayments(pool,{stripe})).failed,0,'refund without livemode');
   assert.equal((await state(realShape.id)).state,'refunded');
  });
  await t.test('recover accepted refund after disconnect, reject contradictory receipts and poll once settled',async()=>{
   // A lost response after acceptance leaves a full charge aggregate and no recorded refund ID.
   const lost=await queued(),count=calls.filter(c=>c[0]==='refund').length;
   disconnect=true;
   assert.equal((await maintainClassPayments(pool,{stripe})).failed,1);
   assert.equal((await state(lost.id)).refund_id,null);
   assert.equal((await retry(lost)).failed,0);
   const pending=await state(lost.id);
   assert.equal(pending.state,'refund_pending','charge total is not final refund evidence');
   assert.equal(pending.refund_required,true);
   assert.equal(pending.refund_id,'re_'+lost.id);
   assert.equal(pending.refund_status,'pending');
   const recovered=ref.get(pending.refund_id);
   recovered.status='succeeded';
   for(const invalid of [{livemode:true},{charge:'ch_other'},{payment_intent:'pi_other'},
    {metadata:{classPayment:randomUUID()}},{currency:'jpy'},{id:''},{amount:1}]){
    stripe.refunds.retrieve=async()=>({...recovered,...invalid});
    assert.equal((await retry(lost)).failed,1,JSON.stringify(invalid));
    assert.equal((await state(lost.id)).refund_required,true);
   }
   stripe.refunds.retrieve=async id=>ref.get(id);
   assert.equal((await retry(lost)).failed,0);
   assert.equal((await state(lost.id)).state,'refunded');
   assert.equal(calls.filter(c=>c[0]==='refund').length,count+1,'no replacement after recovery');
  });
  await t.test('retain failed refund after disconnect even if the aggregate returns to zero',async()=>{
   disconnect=true;
   const row=await queued(),before=calls.filter(c=>c[0]==='refund').length;
   assert.equal((await maintainClassPayments(pool,{stripe})).failed,1);
   ref.get('re_'+row.id).status='failed';
   charges.get(row.charge).amount_refunded=0;
   assert.equal((await retry(row)).failed,0);
   assert.equal((await retry(row)).failed,0);
   const payment=await state(row.id);
   assert.equal(payment.refund_status,'failed');
   assert.equal(payment.refund_required,true);
   assert.equal(payment.state,'refund_pending');
   assert.equal(calls.filter(c=>c[0]==='refund').length,before+1);
  });
  await t.test('require complete, distinct successful receipts before accepting external coverage',async()=>{
   // External charge totals require a complete list of distinct successful refunds.
   disconnect=false;
   const external=await queued(),before=calls.filter(c=>c[0]==='refund').length;
   charges.get(external.charge).amount_refunded=2200;
   const receipt={id:'re_external',payment_intent:external.pi,charge:external.charge,
    currency:'usd',status:'succeeded',amount:2200,metadata:{}};
   for(const page of [{data:[],has_more:false},{data:[receipt],has_more:true},
    {data:[{...receipt,status:'pending'}],has_more:false},
    {data:[{...receipt,amount:1100},{...receipt,amount:1100}],has_more:false},
    {data:[{...receipt,charge:'ch_other'}],has_more:false}]){
    stripe.refunds.list=async()=>page;
    assert.equal((await retry(external)).failed,1);
    assert.equal((await state(external.id)).state,'refund_pending');
    assert.equal((await state(external.id)).refund_required,true);
   }
   stripe.refunds.list=async()=>({data:[receipt],has_more:false});
   assert.equal((await retry(external)).failed,0);
   assert.equal((await state(external.id)).state,'refunded');
   assert.equal(calls.filter(c=>c[0]==='refund').length,before);
  });
  // External refund notices are signed. Only current provider reads establish success.
  stripe.webhooks=classStripe().webhooks;
  const notice=async(type,q,id='evt_'+randomUUID())=>{
   const object=type==='charge.refunded'?{id:q.charge}:{id:'re_'+q.id,charge:q.charge};
   const payload=JSON.stringify({type,id,livemode:false,data:{object}});
   const signature=stripe.webhooks.generateTestHeaderString({payload,secret:base.CLASS_STRIPE_WEBHOOK_SECRET});
   const req=Object.assign((async function*(){yield Buffer.from(payload)})(),
    {method:'POST',headers:{'stripe-signature':signature}});
   let response;
   await handleClassPaymentWebhook({route:'/api/class-payments/webhook',req,res:{},pool,stripe,
    send:(_res,_status,data)=>response=data});
   return response;
  };
  const externalReceipt=(q,status='pending',amount=2200)=>{
   const r={id:'re_'+q.id,charge:q.charge,payment_intent:q.pi,amount,currency:'usd',status,metadata:{}};
   ref.set(r.id,r);
   return r;
  };
  const listReceipts=async({charge})=>({data:[...ref.values()].filter(r=>r.charge===charge),has_more:false});
  stripe.refunds.list=listReceipts;
  const priorCreates=calls.filter(c=>c[0]==='refund').length;
  await t.test('pending external charge stays held through duplicate events and settles by polling',async()=>{
   const q=await fixture(),r=externalReceipt(q),charge=charges.get(q.charge);
   charge.amount_refunded=2200;
   await db.query("UPDATE class_bookings SET status='confirmed' WHERE id=$1",[q.booking]);
   await notice('charge.refunded',q,'evt_pending_external');
   assert.equal((await notice('charge.refunded',q,'evt_pending_external')).duplicate,true);
   const held=await state(q.id);
   assert.equal(held.state,'refund_pending');
   assert.equal(held.refunded_minor,0);
   assert.equal(held.refund_required,false);
   assert.ok(Date.parse(held.next_retry_at)>Date.now());
   assert.equal((await db.query('SELECT status FROM class_bookings WHERE id=$1',[q.booking])).rows[0].status,'cancelled');
   await reject(releaseClassPayment(pool,q.id,owner.id,{stripe}),409);
   await reject(call('/admin/'+q.id+'/refund',owner),409);
   assert.equal((await retry(q)).failed,0);
   assert.equal((await state(q.id)).state,'refund_pending');
   r.status='succeeded';
   assert.equal((await retry(q)).failed,0);
   assert.equal((await state(q.id)).state,'refunded');
   assert.equal((await state(q.id)).refunded_minor,2200);
   await notice('refund.created',q);
   assert.equal((await state(q.id)).state,'refunded');
  });
  await t.test('zero aggregate cannot release a transfer or trigger a second refund',async()=>{
   const q=await fixture(),r=externalReceipt(q,'requires_action');
   const before=calls.filter(c=>c[0]==='transfer').length;
   await reject(releaseClassPayment(pool,q.id,owner.id,{stripe}),409);
   assert.equal(calls.filter(c=>c[0]==='transfer').length,before);
   await notice('refund.created',q);
   assert.equal((await state(q.id)).state,'refund_pending');
   r.status='failed';
   await notice('refund.failed',q);
   assert.equal((await state(q.id)).refund_status,'failed');
   await retry(q);
   await reject(releaseClassPayment(pool,q.id,owner.id,{stripe}),409);
   assert.equal((await state(q.id)).refund_required,false);
  });
  await t.test('stale or unreadable receipts schedule retries without overwriting a dispute',async()=>{
   const q=await fixture(),r=externalReceipt(q,'succeeded');
   charges.get(q.charge).amount_refunded=2200;
   stripe.refunds.list=async()=>{throw Error('Synthetic service outage')};
   await notice('charge.refunded',q);
   assert.equal((await state(q.id)).state,'refund_pending');
   for(const page of [{has_more:true,data:[r]},{has_more:false,data:[r,r]},
    {has_more:false,data:[{...r,livemode:true}]},{has_more:false,data:[{...r,charge:'ch_unrelated'}]},
    {has_more:false,data:[{...r,amount:2100}]},{has_more:false,data:[]}]){
    stripe.refunds.list=async()=>page;
    await retry(q);
    assert.equal((await state(q.id)).state,'refund_pending');
    assert.equal((await state(q.id)).refunded_minor,0);
   }
   stripe.refunds.list=listReceipts;
   charges.get(q.charge).disputed=true;
   await notice('refund.updated',q);
   charges.get(q.charge).disputed=false;
   await notice('refund.updated',q);
   assert.equal((await state(q.id)).state,'disputed');
  });
  await t.test('only settled portions count and a later update can complete a split refund',async()=>{
   const q=await fixture(),r=externalReceipt(q,'succeeded',500);
   const extra={...r,id:'re_other_'+q.id,amount:1700,status:'pending'};
   ref.set(extra.id,extra);
   charges.get(q.charge).amount_refunded=2200;
   await notice('refund.updated',q);
   assert.equal((await state(q.id)).refunded_minor,500);
   assert.equal((await state(q.id)).state,'refund_pending');
   extra.status='succeeded';
   await notice('refund.updated',q);
   assert.equal((await state(q.id)).state,'refunded');
   assert.equal((await state(q.id)).refunded_minor,2200);
  });
  await t.test('refund before checkout delivery blocks confirmation even at zero aggregate',async()=>{
   const q=await fixture('pending'),r=externalReceipt(q);
   await db.query("UPDATE class_payments SET tax_code='txcd_20060045' WHERE id=$1",[q.id]);
   await notice('refund.created',q);
   Object.assign(sessions.get(q.session),{payment_status:'paid',status:'complete',payment_intent:pis.get(q.pi),
    amount_subtotal:2000,amount_total:2200,total_details:{amount_tax:200},
    automatic_tax:{enabled:true,status:'complete',liability:{type:'account',account:'acct_fixture'}}});
   assert.equal((await reconcileClassSession(pool,q.session,{stripe})).paid,false);
   assert.equal((await state(q.id)).state,'refund_pending');
   assert.equal((await state(q.id)).refund_required,false);
   assert.equal((await db.query('SELECT status FROM class_bookings WHERE id=$1',[q.booking])).rows[0].status,'cancelled');
   charges.get(q.charge).amount_refunded=2200;
   await reconcileClassSession(pool,q.session,{stripe});
   assert.equal((await state(q.id)).state,'refund_pending');
   r.status='succeeded';
   await reconcileClassSession(pool,q.session,{stripe});
   assert.equal((await state(q.id)).state,'refunded');
  });
  await t.test('a transferred payment reverses once after completed external reimbursement',async()=>{
   const q=await fixture(),before=calls.filter(c=>c[0]==='reverse').length;
   await releaseClassPayment(pool,q.id,owner.id,{stripe});
   const r=externalReceipt(q);
   charges.get(q.charge).amount_refunded=2200;
   await notice('charge.refunded',q);
   await retry(q);
   assert.equal(calls.filter(c=>c[0]==='reverse').length,before);
   r.status='succeeded';
   await notice('refund.updated',q);
   await maintainClassPayments(pool,{stripe});
   await notice('refund.updated',q);
   await retry(q);
   assert.equal(calls.filter(c=>c[0]==='reverse').length,before+1);
   assert.equal((await state(q.id)).transfer_reversed,true);
  });
  await t.test('a queued refund cannot duplicate a separate pending provider refund',async()=>{
   const q=await queued(),r=externalReceipt(q);
   assert.equal((await retry(q)).failed,1);
   assert.equal((await state(q.id)).refund_required,true);
   r.status='succeeded';
   charges.get(q.charge).amount_refunded=2200;
   assert.equal((await retry(q)).failed,0);
   assert.equal((await state(q.id)).state,'refunded');
  });
  assert.equal(calls.filter(c=>c[0]==='refund').length,priorCreates);
 }finally{await db.close();for(const k of Object.keys(process.env))if(!(k in prior))delete process.env[k];Object.assign(process.env,prior);}
});
