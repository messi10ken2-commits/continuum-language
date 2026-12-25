import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {testServer,db} from './test-server.mjs';
import {classPaymentPolicy} from './class-payment-policy.mjs';
import {handleClassPayments,reconcileClassSession,maintainClassPayments,releaseClassPayment,handleClassPaymentWebhook,teacherPaymentQuote} from './class-payment-api.mjs';
const pool={query:(sql,args)=>db.query(sql,args),connect:async()=>({query:(sql,args)=>db.query(sql,args),release(){}})};
const origin='http://127.0.0.1:'+testServer.address().port;
const key=()=>randomUUID();let serial=0;
const sessions=new Map(),charges=new Map(),transfers=new Map(),refunds=[],calls=[];
let payoutStatus='active',transferStatus='active';let teacherTaxStatus="active";let refundMode="succeeded";const refundObjects=new Map();
const stripe={v2:{core:{accountLinks:{create:async options=>{assert.ok(['acct_fixture','acct_new_fixture'].includes(options.account));return {url:'https://connect.stripe.com/setup/test-fixture'};}},accounts:{create:async(options,request)=>{assert.equal(options.contact_email,'paymentfreshteacher@example.test');assert.equal(options.identity.country,'jp');assert.equal(options.defaults.responsibilities.fees_collector,'application');assert.match(request.idempotencyKey,/^class-teacher-/);calls.push(['accountCreate',options,request]);return {id:'acct_new_fixture'};},retrieve:async id=>({id,livemode:false,identity:{country:'jp'},configuration:{recipient:{capabilities:{stripe_balance:{stripe_transfers:{status:transferStatus},...(payoutStatus===undefined?{}:{payouts:{status:payoutStatus}})}}}}})}}},
 checkout:{sessions:{create:async(options,request)=>{assert.equal(options.managed_payments?.enabled,false,'Connect class Checkout must opt out of Managed Payments');calls.push(['checkout',options,request]);const result={id:'cs_test_'+(++serial),livemode:false,metadata:options.metadata,client_reference_id:options.client_reference_id,mode:'payment',amount_total:options.line_items[0].price_data.unit_amount,amount_subtotal:options.line_items[0].price_data.unit_amount,total_details:{amount_tax:0,amount_discount:0,amount_shipping:0},automatic_tax:{...options.automatic_tax,status:'complete'},currency:'usd',payment_status:'unpaid',status:'open',url:'https://checkout.stripe.com/test/'+serial};sessions.set(result.id,result);return result;},retrieve:async id=>sessions.get(id),expire:async id=>{const r=sessions.get(id);assert.equal(r.payment_status,'unpaid');r.status='expired';return r;}}},
 tax:{settings:{retrieve:async(_params,options)=>{assert.equal(options.stripeAccount,'acct_fixture');if(teacherTaxStatus==='denied')throw Error('more_permissions_required');return {status:teacherTaxStatus,livemode:false};}}},
 charges:{retrieve:async id=>charges.get(id)},paymentIntents:{retrieve:async id=>[...sessions.values()].find(s=>s.payment_intent?.id===id)?.payment_intent},
 refunds:{
  list:async({charge})=>({data:[...refundObjects.values()].filter(r=>r.charge===charge),has_more:false}),
  retrieve:async id=>refundObjects.get(id),create:async(options,request)=>{if(refundMode==='network_error')throw Error('Synthetic provider outage');refunds.push([options,request]);const pi=[...sessions.values()].find(s=>s.payment_intent?.id===options.payment_intent)?.payment_intent;pi.latest_charge.amount_refunded+=options.amount;const refund={id:'re_'+serial,livemode:false,payment_intent:options.payment_intent,charge:pi.latest_charge.id,metadata:options.metadata,currency:pi.currency,status:refundMode,amount:options.amount};refundObjects.set(refund.id,refund);return refund}},
 transfers:{create:async(options,request)=>{calls.push(['transfer',options,request]);const result={id:'tr_'+serial,livemode:false,currency:options.currency,destination:options.destination,source_transaction:options.source_transaction,metadata:options.metadata,amount:options.amount,reversed:false,amount_reversed:0};transfers.set(result.id,result);return result;},retrieve:async id=>transfers.get(id),createReversal:async(id,options)=>{const t=transfers.get(id);t.reversed=true;t.amount_reversed+=options.amount;return {id:'trr_'+serial}}},
 webhooks:new (await import('stripe')).default('sk_test_synthetic').webhooks
};
async function api(path,method='GET',body,who){const r=await fetch(origin+'/api'+path,{method,headers:{'Content-Type':'application/json',...(who?{cookie:who.cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
function ok(r,status=200){assert.equal(r.status,status,JSON.stringify(r.data));return r.data;}
async function direct(path,who,body={},method='POST'){let data;await handleClassPayments({route:'/api/class-payments'+path,req:{method},res:{},pool,stripe,required:async()=>who,json:async()=>body,send:(_r,_s,d)=>data=d,limited:()=>{}});return data;}
async function user(name,role='learner'){const r=await api('/auth/register','POST',{name,email:name+'@example.test',password:'synthetic-test-password',role,adult:true});ok(r);return {id:r.data.user.id,cookie:r.cookie,role};}
async function paid(sessionId){const session=sessions.get(sessionId),charge={id:'ch_'+session.id,livemode:false,paid:true,disputed:false,amount:session.amount_total,currency:'usd',amount_refunded:0,balance_transaction:{id:'txn_'+session.id,amount:session.amount_total,currency:'usd'},payment_intent:'pi_'+session.id};charges.set(charge.id,charge);session.status='complete';session.payment_status='paid';session.payment_intent={id:charge.payment_intent,livemode:false,status:'succeeded',amount_received:session.amount_total,currency:'usd',metadata:session.metadata,latest_charge:charge};}
try{
 Object.assign(process.env,{CLASS_STRIPE_SECRET_KEY:'sk_test_synthetic',CLASS_STRIPE_WEBHOOK_SECRET:'whsec_synthetic',CLASS_PAYMENTS_ENABLED:'true',BILLING_PUBLIC_URL:'https://continuum.example.test',CLASS_PAYMENT_PLATFORM_COUNTRY:'JP',CLASS_PAYMENT_TEACHER_COUNTRIES:'JP',CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'self'});
 const teacher=await user('PaymentTeacher','teacher'),learner=await user('PaymentLearner'),second=await user('PaymentSecond');process.env.CONTINUUM_OWNER_USER_ID=learner.id;
 await db.query("INSERT INTO teacher_profiles(user_id,data,status) VALUES($1,'{}','approved')",[teacher.id]);await db.query("INSERT INTO class_teacher_payments(teacher_id,account_id,country,price25,price50,enabled,transfers_active) VALUES($1,'acct_fixture','JP',1000,2000,true,true)",[teacher.id]);
 async function connect(person){const share=ok(await api('/share-code','POST',{language:'en'},person),201);ok(await api('/teacher/connect','POST',{code:share.code},teacher));return ok(await api('/classroom/threads','POST',{otherId:teacher.id,language:'en'},person)).threadId;}
 const thread=await connect(learner),thread2=await connect(second);
 async function request(hours=24,threadId=thread){const startsAt=new Date(Math.ceil((Date.now()+hours*3600000)/60000)*60000).toISOString();const slot=ok(await api('/classroom/availability','POST',{local:startsAt.slice(0,16),startsAt,timezone:'UTC',duration:50,weeks:1,clientKey:key()},teacher),201).slots[0];return {threadId,slotId:slot.id,topic:'Paid conversation practice',clientKey:key(),duration:50,paymentPolicyVersion:classPaymentPolicy.version,expectedPriceMinor:2000};}
 const req=await request();assert.equal((await api('/classroom/bookings','POST',{...req,paymentPolicyVersion:null},learner)).status,400);assert.equal((await api('/classroom/bookings','POST',{...req,expectedPriceMinor:1},learner)).status,409);
 const booked=ok(await api('/classroom/bookings','POST',req,learner),201).booking;assert.equal(booked.status,'requested');assert.equal(booked.awaitingPayment,true);assert.equal(booked.priceMinor,2000);assert.equal(booked.meetingUrl,'');
 assert.equal((await api('/classroom/bookings','POST',{...req,threadId:thread2,clientKey:key()},second)).status,409,'pending checkout holds prevent another learner taking the slot');
 assert.equal((await api('/classroom/bookings/'+booked.id+'/status','PUT',{status:'confirmed',revision:0},teacher)).status,409);
 await assert.rejects(direct('/bookings/'+booked.id+'/checkout',second,{amountMinor:2000,policyVersion:classPaymentPolicy.version}),e=>e.status===404);
 const checkoutBody={amountMinor:2000,policyVersion:classPaymentPolicy.version},beforeCheckout=calls.filter(c=>c[0]==='checkout').length;
 for(const status of [undefined,null,'pending','restricted','unsupported','rejected','inactive','future_unknown']){payoutStatus=status;await assert.rejects(direct('/bookings/'+booked.id+'/checkout',learner,checkoutBody),e=>e.status===409);}
 payoutStatus='active';transferStatus='pending';await assert.rejects(direct('/bookings/'+booked.id+'/checkout',learner,checkoutBody),e=>e.status===409);transferStatus='active';
 assert.equal(calls.filter(c=>c[0]==='checkout').length,beforeCheckout);assert.equal((await db.query('SELECT session_id FROM class_payments WHERE booking_id=$1',[booked.id])).rows[0].session_id,null);
 const checkout=await direct('/bookings/'+booked.id+'/checkout',learner,checkoutBody);assert.ok(checkout.url.startsWith('https://checkout.stripe.com/'));
 payoutStatus='pending';await assert.rejects(direct('/bookings/'+booked.id+'/checkout',learner,checkoutBody),e=>e.status===409);payoutStatus='active';
 assert.equal(calls.filter(c=>c[0]==='checkout').length,beforeCheckout+1);
 const p=(await db.query('SELECT * FROM class_payments WHERE booking_id=$1',[booked.id])).rows[0];assert.equal(p.commission_minor,600);assert.equal(p.teacher_minor,1400);
 assert.equal((await reconcileClassSession(pool,p.session_id,{stripe})).paid,false);assert.equal(ok(await api('/classroom/bookings/'+booked.id,'GET',null,learner)).booking.status,'requested');
 await paid(p.session_id);await reconcileClassSession(pool,p.session_id,{stripe});await reconcileClassSession(pool,p.session_id,{stripe});let active=ok(await api('/classroom/bookings/'+booked.id,'GET',null,learner)).booking;assert.equal(active.status,'confirmed');assert.ok(active.meetingUrl);assert.equal((await db.query("SELECT count(*)::int AS n FROM class_events WHERE booking_id=$1 AND kind='payment_confirmed'",[booked.id])).rows[0].n,1);
 assert.equal((await api('/classroom/bookings/'+booked.id+'/status','PUT',{status:'completed',revision:active.revision},teacher)).status,409,'paid class cannot be finished before it ends');
 // Refund policy and replay use current provider state, not a success URL.
 ok(await api('/classroom/bookings/'+booked.id+'/status','PUT',{status:'cancelled',revision:active.revision,reason:'Plans changed'},learner));assert.equal((await maintainClassPayments(pool,{stripe})).failed,0);assert.equal(refunds.length,1);await maintainClassPayments(pool,{stripe});assert.equal(refunds.length,1);await reconcileClassSession(pool,p.session_id,{stripe});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[p.id])).rows[0].state,'refunded');
 // Completed paid minutes are separate from free pilot history; release is owner-only and idempotent.
 const next=ok(await api('/classroom/bookings','POST',await request(28),learner),201).booking;await direct('/bookings/'+next.id+'/checkout',learner,{amountMinor:2000,policyVersion:classPaymentPolicy.version});const nextP=(await db.query('SELECT * FROM class_payments WHERE booking_id=$1',[next.id])).rows[0];await paid(nextP.session_id);await reconcileClassSession(pool,nextP.session_id,{stripe});active=ok(await api('/classroom/bookings/'+next.id,'GET',null,learner)).booking;
 charges.get(nextP.charge_id||'ch_'+nextP.session_id).balance_transaction={id:'txn_jpy',amount:3000,currency:'jpy'};
 await db.query("UPDATE class_bookings SET starts_at=now()-interval '1 hour',ends_at=now()-interval '10 minutes' WHERE id=$1",[next.id]);ok(await api('/classroom/bookings/'+next.id+'/status','PUT',{status:'completed',revision:active.revision},teacher));assert.equal((await teacherPaymentQuote(db,teacher.id,50)).basisPoints,3000);
 await releaseClassPayment(pool,nextP.id,learner.id,{stripe});await releaseClassPayment(pool,nextP.id,learner.id,{stripe});assert.equal(calls.filter(c=>c[0]==='transfer').length,1);assert.equal(calls.find(c=>c[0]==='transfer')[1].amount,2100);assert.equal(calls.find(c=>c[0]==='transfer')[1].currency,'jpy');assert.ok(!('application_fee_amount' in calls.find(c=>c[0]==='checkout')[1].payment_intent_data));
 // A dispute reverses transferred teacher funds and prevents another release.
 const charge=charges.get('ch_'+nextP.session_id);charge.disputed=true;stripe.event={id:'evt_dispute',type:'charge.dispute.created',livemode:false,data:{object:{charge:charge.id}}};
 // Exercise the real SDK signature verifier on each simulated provider event.
 const hook=(kind,fixture=stripe.event)=>{
  const payload=JSON.stringify(fixture),body=Buffer.from(payload);
  const signature=stripe.webhooks.generateTestHeaderString({payload,
   secret:kind==='bad'?'whsec_wrong':process.env.CLASS_STRIPE_WEBHOOK_SECRET,
   timestamp:Math.floor(Date.now()/1000)-(kind==='expired'?900:0)});
  const req=Object.assign((async function*(){yield body.subarray(0,13);yield body.subarray(13)})(),
   {method:'POST',headers:{'stripe-signature':signature}});
  return {route:'/api/class-payments/webhook',req,res:{},pool,stripe,send:()=>{}};
 };
 for(const request of [hook('expired'),hook('valid',{...stripe.event,livemode:true}),
   hook('valid',{...stripe.event,account:'acct_unrelated'})]){
  await assert.rejects(handleClassPaymentWebhook(request),e=>e.status===400);
 }
 assert.equal((await db.query('SELECT id FROM class_payment_events WHERE id=$1',[stripe.event.id])).rows.length,0);
 await assert.rejects(handleClassPaymentWebhook(hook('bad')),e=>e.status===400);await handleClassPaymentWebhook(hook('valid'));await handleClassPaymentWebhook(hook('valid'));await maintainClassPayments(pool,{stripe});assert.equal([...transfers.values()][0].reversed,true);assert.equal([...transfers.values()][0].amount_reversed,2100);await assert.rejects(releaseClassPayment(pool,nextP.id,learner.id,{stripe}),e=>e.status===409);
 // A rescheduled paid lesson keeps its original financial snapshot without charging again.
 const moveReq=await request(36),moveBooking=ok(await api('/classroom/bookings','POST',moveReq,learner),201).booking;
 await direct('/bookings/'+moveBooking.id+'/checkout',learner,{amountMinor:2000,policyVersion:classPaymentPolicy.version});const moveP=(await db.query('SELECT * FROM class_payments WHERE booking_id=$1',[moveBooking.id])).rows[0];await paid(moveP.session_id);await reconcileClassSession(pool,moveP.session_id,{stripe});
 const moved=ok(await api('/classroom/bookings','POST',{...await request(40),replacesId:moveBooking.id},learner),201).booking;assert.equal(moved.status,'confirmed');assert.equal(moved.priceMinor,2000);assert.equal((await db.query('SELECT booking_id FROM class_payments WHERE id=$1',[moveP.id])).rows[0].booking_id,moved.id);assert.equal((await db.query('SELECT count(*)::int AS n FROM class_payments WHERE original_booking_id=$1',[moveBooking.id])).rows[0].n,1);
 // Cancelling a pending Checkout does not strand funds if settlement arrives later.
 const lateBooking=ok(await api('/classroom/bookings','POST',await request(44),learner),201).booking;
 await direct('/bookings/'+lateBooking.id+'/checkout',learner,{amountMinor:2000,policyVersion:classPaymentPolicy.version});const lateP=(await db.query('SELECT * FROM class_payments WHERE booking_id=$1',[lateBooking.id])).rows[0];
 ok(await api('/classroom/bookings/'+lateBooking.id+'/status','PUT',{status:'cancelled',revision:0,reason:'Cancel before payment'},learner));await paid(lateP.session_id);await reconcileClassSession(pool,lateP.session_id,{stripe});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[lateP.id])).rows[0].state,'refund_pending');await maintainClassPayments(pool,{stripe});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[lateP.id])).rows[0].state,'refunded');
 // Delayed payment events never confirm unpaid classes; late success queues a refund.
 async function fixture(hours){const b=ok(await api('/classroom/bookings','POST',await request(hours),learner),201).booking;await direct('/bookings/'+b.id+'/checkout',learner,{amountMinor:2000,policyVersion:classPaymentPolicy.version});return {b,p:(await db.query('SELECT * FROM class_payments WHERE booking_id=$1',[b.id])).rows[0]};}
 async function event(type,id,object){stripe.event={id,type,livemode:false,data:{object}};await handleClassPaymentWebhook(hook('valid'));}
 const asyncF=await fixture(48);sessions.get(asyncF.p.session_id).status='complete';
 await event('checkout.session.completed','evt_async_unpaid',{id:asyncF.p.session_id});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[asyncF.p.id])).rows[0].state,'pending');
 await event('checkout.session.async_payment_failed','evt_async_failed',{id:asyncF.p.session_id});assert.equal(ok(await api('/classroom/bookings/'+asyncF.b.id,'GET',null,learner)).booking.status,'requested');
 await db.query("UPDATE class_payments SET hold_until=now()-interval '1 minute' WHERE id=$1",[asyncF.p.id]);await paid(asyncF.p.session_id);
 await event('checkout.session.async_payment_succeeded','evt_async_late',{id:asyncF.p.session_id});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[asyncF.p.id])).rows[0].state,'refund_pending');await maintainClassPayments(pool,{stripe});
 // A pending provider refund is not proof of completed reimbursement, even if the charge total includes it.
 const pendingF=await fixture(52);await paid(pendingF.p.session_id);await reconcileClassSession(pool,pendingF.p.session_id,{stripe});
 await db.query("UPDATE class_payments SET refund_required=true,state='refund_pending' WHERE id=$1",[pendingF.p.id]);refundMode='pending';const beforePending=refunds.length;
 await maintainClassPayments(pool,{stripe});await maintainClassPayments(pool,{stripe});
 let pendingState=(await db.query('SELECT * FROM class_payments WHERE id=$1',[pendingF.p.id])).rows[0];assert.equal(pendingState.state,'refund_pending','pending Stripe refunds must not be marked completed');assert.equal(pendingState.refund_required,true);assert.equal(refunds.length,beforePending+1,'polling must retrieve the existing refund');
 const pendingRefund=refundObjects.get(pendingState.refund_id);pendingRefund.status='succeeded';await db.query('UPDATE class_payments SET next_retry_at=now() WHERE id=$1',[pendingF.p.id]);await maintainClassPayments(pool,{stripe});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[pendingF.p.id])).rows[0].state,'refunded');
 // A failed refund remains visible for owner review without an automatic replacement refund.
 const failedF=await fixture(54);await paid(failedF.p.session_id);await reconcileClassSession(pool,failedF.p.session_id,{stripe});await db.query("UPDATE class_payments SET refund_required=true,state='refund_pending' WHERE id=$1",[failedF.p.id]);refundMode='failed';const beforeFailed=refunds.length;await maintainClassPayments(pool,{stripe});
 charges.get('ch_'+failedF.p.session_id).amount_refunded=0;await db.query('UPDATE class_payments SET next_retry_at=now() WHERE id=$1',[failedF.p.id]);await maintainClassPayments(pool,{stripe});const failedState=(await db.query('SELECT * FROM class_payments WHERE id=$1',[failedF.p.id])).rows[0];assert.equal(failedState.refund_status,'failed');assert.equal(failedState.state,'refund_pending');assert.equal(failedState.refund_required,true);assert.equal(refunds.length,beforeFailed+1);refundMode='succeeded';
 // A transient provider failure backs off, then safely retries the original refund request.
 const retryF=await fixture(55);await paid(retryF.p.session_id);await reconcileClassSession(pool,retryF.p.session_id,{stripe});await db.query("UPDATE class_payments SET refund_required=true,state='refund_pending' WHERE id=$1",[retryF.p.id]);refundMode='network_error';assert.equal((await maintainClassPayments(pool,{stripe})).failed,1);const retryState=(await db.query('SELECT * FROM class_payments WHERE id=$1',[retryF.p.id])).rows[0];assert.equal(retryState.failure_count,1);assert.equal(retryState.state,'refund_pending');assert.ok(Date.parse(retryState.next_retry_at)>Date.now());refundMode='succeeded';await db.query('UPDATE class_payments SET next_retry_at=now() WHERE id=$1',[retryF.p.id]);await maintainClassPayments(pool,{stripe});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[retryF.p.id])).rows[0].state,'refunded');
 // External partial refunds block delivery/transfer but leave the remaining full-refund action available.
 const partialF=await fixture(56);await paid(partialF.p.session_id);await reconcileClassSession(pool,partialF.p.session_id,{stripe});const partialCharge=charges.get('ch_'+partialF.p.session_id);partialCharge.amount_refunded=500;
 refundObjects.set('re_partial',{id:'re_partial',payment_intent:partialCharge.payment_intent,charge:partialCharge.id,
  currency:'usd',amount:500,metadata:{},status:'succeeded'});
 await event('charge.refunded','evt_partial',{id:partialCharge.id});let partialState=(await db.query('SELECT * FROM class_payments WHERE id=$1',[partialF.p.id])).rows[0];assert.equal(partialState.state,'refund_pending');assert.equal(partialState.refunded_minor,500);assert.equal(partialState.refund_required,false);
 await assert.rejects(releaseClassPayment(pool,partialF.p.id,learner.id,{stripe}),e=>e.status===409);
 await db.query('UPDATE class_payments SET refund_required=true WHERE id=$1',[partialF.p.id]);await maintainClassPayments(pool,{stripe});assert.equal(refunds.at(-1)[0].amount,1500);assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[partialF.p.id])).rows[0].state,'refunded');
 // Closing a dispute never silently restores eligibility or repeats the transfer reversal.
 charge.disputed=false;await event('charge.dispute.closed','evt_dispute_closed',{charge:charge.id});await reconcileClassSession(pool,nextP.session_id,{stripe});await maintainClassPayments(pool,{stripe});assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[nextP.id])).rows[0].state,'disputed');assert.equal([...transfers.values()][0].amount_reversed,2100);
 // A taxed class rejects an incomplete calculation, snapshots totals, and refunds tax too.
 const taxedF=await fixture(58),taxedSession=sessions.get(taxedF.p.session_id);
 const taxedCall=calls.filter(c=>c[0]==='checkout').at(-1)[1];assert.equal(taxedCall.automatic_tax.enabled,true);assert.equal(taxedCall.line_items[0].price_data.tax_behavior,'exclusive');assert.equal(taxedCall.line_items[0].price_data.product_data.tax_code,'txcd_20060045');assert.equal(taxedCall.billing_address_collection,'required');
 taxedSession.amount_total=2200;taxedSession.total_details.amount_tax=200;await paid(taxedF.p.session_id);taxedSession.automatic_tax.status='failed';
 await assert.rejects(reconcileClassSession(pool,taxedF.p.session_id,{stripe}),e=>e.status===422);assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[taxedF.p.id])).rows[0].state,'pending');
 taxedSession.automatic_tax.status='complete';await reconcileClassSession(pool,taxedF.p.session_id,{stripe});const taxedStored=(await db.query('SELECT * FROM class_payments WHERE id=$1',[taxedF.p.id])).rows[0];assert.equal(taxedStored.total_minor,2200);assert.equal(taxedStored.tax_minor,200);assert.equal(taxedStored.teacher_minor,1400);
 taxedSession.amount_total=2300;taxedSession.total_details.amount_tax=300;await assert.rejects(reconcileClassSession(pool,taxedF.p.session_id,{stripe}),e=>e.status===422);taxedSession.amount_total=2200;taxedSession.total_details.amount_tax=200;
 await db.query("UPDATE class_payments SET refund_required=true,state='refund_pending' WHERE id=$1",[taxedF.p.id]);await maintainClassPayments(pool,{stripe});assert.equal(refunds.at(-1)[0].amount,2200);assert.equal((await db.query('SELECT refunded_minor FROM class_payments WHERE id=$1',[taxedF.p.id])).rows[0].refunded_minor,2200);
 // Teacher-account tax refuses unverifiable settings, pins the account and transfers the tax to its owner.
 process.env.CLASS_PAYMENT_TAX_LIABILITY='account';
 const teacherTaxBooking=ok(await api('/classroom/bookings','POST',await request(59),learner),201).booking;
 const teacherCheckout=()=>direct('/bookings/'+teacherTaxBooking.id+'/checkout',learner,{amountMinor:2000,policyVersion:classPaymentPolicy.version});
 teacherTaxStatus='denied';await assert.rejects(teacherCheckout(),e=>e.status===503);teacherTaxStatus='pending';await assert.rejects(teacherCheckout(),e=>e.status===409);
 assert.equal((await db.query('SELECT session_id FROM class_payments WHERE booking_id=$1',[teacherTaxBooking.id])).rows[0].session_id,null);
 teacherTaxStatus='active';await teacherCheckout();const teacherTaxPayment=(await db.query('SELECT * FROM class_payments WHERE booking_id=$1',[teacherTaxBooking.id])).rows[0];assert.equal(teacherTaxPayment.tax_liability,'account');
 const teacherSession=sessions.get(teacherTaxPayment.session_id);assert.deepEqual(teacherSession.automatic_tax.liability,{type:'account',account:'acct_fixture'});teacherSession.amount_total=2200;teacherSession.total_details.amount_tax=200;await paid(teacherSession.id);
 teacherSession.automatic_tax.liability.account='acct_other';await assert.rejects(reconcileClassSession(pool,teacherSession.id,{stripe}),e=>e.status===422);teacherSession.automatic_tax.liability.account='acct_fixture';await reconcileClassSession(pool,teacherSession.id,{stripe});
 await db.query("UPDATE class_bookings SET status='completed',starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' WHERE id=$1",[teacherTaxBooking.id]);
 const teacherTaxCharge=charges.get('ch_'+teacherSession.id);teacherTaxCharge.balance_transaction={id:'txn_teacher_tax',amount:3300,currency:'jpy'};process.env.CLASS_PAYMENTS_ENABLED='false';await assert.rejects(releaseClassPayment(pool,teacherTaxPayment.id,teacher.id,{stripe}),e=>e.status===403);assert.equal((await direct('/policy',learner,{},'GET')).servicingEnabled,true);await assert.rejects(direct('/admin',second,{},'GET'),e=>e.status===403);assert.ok((await direct('/admin',learner,{},'GET')).payments.some(p=>p.id===teacherTaxPayment.id));await releaseClassPayment(pool,teacherTaxPayment.id,learner.id,{stripe});assert.equal(calls.filter(c=>c[0]==='transfer').at(-1)[1].amount,2400);
 await direct('/admin/'+teacherTaxPayment.id+'/refund',learner);assert.equal((await direct('/admin/'+teacherTaxPayment.id+'/refund',learner)).alreadyQueued,true);await maintainClassPayments(pool,{stripe});assert.equal(refunds.at(-1)[0].amount,2200);assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[teacherTaxPayment.id])).rows[0].state,'refunded');assert.equal(transfers.get('tr_'+serial).amount_reversed,2400);
 process.env.CLASS_PAYMENTS_ENABLED='true';const priorKey=process.env.CLASS_STRIPE_SECRET_KEY;const priorEnv=process.env.RAILWAY_ENVIRONMENT_NAME;process.env.RAILWAY_ENVIRONMENT_NAME='production';process.env.CLASS_STRIPE_SECRET_KEY='sk_live_synthetic';process.env.CLASS_PAYMENTS_LIVE_APPROVED='true';process.env.CLASS_PAYMENT_TAX_REVIEWED='true';await assert.rejects(teacherPaymentQuote(db,teacher.id,50),e=>e.status===409&&e.message.includes('individual tax review'));process.env.CLASS_STRIPE_SECRET_KEY=priorKey;if(priorEnv===undefined)delete process.env.RAILWAY_ENVIRONMENT_NAME;else process.env.RAILWAY_ENVIRONMENT_NAME=priorEnv;delete process.env.CLASS_PAYMENTS_LIVE_APPROVED;delete process.env.CLASS_PAYMENT_TAX_REVIEWED;
 process.env.CLASS_PAYMENT_TAX_LIABILITY='self';
 const emergencyPending=await fixture(72);
 // An emergency billing shutoff must never silently turn a paid teacher into free booking.
 process.env.CLASS_PAYMENTS_ENABLED='false';assert.equal((await maintainClassPayments(pool,{stripe})).failed,0);assert.equal(sessions.get(emergencyPending.p.session_id).status,'expired');assert.equal((await db.query('SELECT state FROM class_payments WHERE id=$1',[emergencyPending.p.id])).rows[0].state,'expired');await assert.rejects(teacherPaymentQuote(db,teacher.id,50),e=>e.status===503);
 await assert.rejects(direct('/teacher/onboarding',teacher,{country:'JP'}),e=>e.status===503);
 process.env.CLASS_PAYMENT_ONBOARDING_ENABLED='true';
 const setup=await direct('/teacher',teacher,{},'GET');assert.equal(setup.enabled,false);assert.equal(setup.onboardingEnabled,true);
 assert.equal((await direct('/teacher/onboarding',teacher,{country:'JP'})).url,'https://connect.stripe.com/setup/test-fixture');
 payoutStatus='pending';assert.equal((await direct('/teacher/refresh',teacher)).active,false);
 const blockedPayout=(await db.query('SELECT enabled,transfers_active FROM class_teacher_payments WHERE teacher_id=$1',[teacher.id])).rows[0];assert.equal(blockedPayout.enabled,true);assert.equal(blockedPayout.transfers_active,false);
 await assert.rejects(teacherPaymentQuote(db,teacher.id,50),e=>e.status===503);
 process.env.CLASS_PAYMENTS_ENABLED='true';try{await assert.rejects(teacherPaymentQuote(db,teacher.id,50),e=>e.status===409);}finally{process.env.CLASS_PAYMENTS_ENABLED='false';}
 payoutStatus='active';assert.equal((await direct('/teacher/refresh',teacher)).active,true);
 assert.equal((await direct('/teacher/dashboard',teacher)).url,'https://connect.stripe.com/setup/test-fixture');
 const freshTeacher=await user('PaymentFreshTeacher','teacher');
 const accountCreatesBefore=calls.filter(c=>c[0]==='accountCreate').length;
 await assert.rejects(direct('/teacher/onboarding',freshTeacher,{country:'JP'}),e=>e.status===403);
 assert.equal(calls.filter(c=>c[0]==='accountCreate').length,accountCreatesBefore,'unapproved teachers must not create provider accounts');
 await db.query("INSERT INTO teacher_profiles(user_id,data,status) VALUES($1,'{}','approved')",[freshTeacher.id]);
 assert.equal((await direct('/teacher/onboarding',freshTeacher,{country:'JP',account:'acct_other_teacher'})).url,'https://connect.stripe.com/setup/test-fixture');
 assert.equal((await db.query('SELECT account_id,enabled FROM class_teacher_payments WHERE teacher_id=$1',[freshTeacher.id])).rows[0].account_id,'acct_new_fixture');
 assert.equal((await db.query('SELECT enabled FROM class_teacher_payments WHERE teacher_id=$1',[freshTeacher.id])).rows[0].enabled,false);
 await direct('/teacher/onboarding',freshTeacher,{country:'JP'});
 assert.equal(calls.filter(c=>c[0]==='accountCreate').length,accountCreatesBefore+1,'retry onboarding resumes the same account');

 await assert.rejects(direct('/teacher/onboarding',learner,{country:'JP'}),e=>e.status===403);
 await assert.rejects(direct('/teacher',teacher,{price25:1000,price50:2000,enabled:true,policyVersion:classPaymentPolicy.version},'PUT'),e=>e.status===503);
 await assert.rejects(direct('/bookings/'+booked.id+'/checkout',learner,{amountMinor:2000,policyVersion:classPaymentPolicy.version}),e=>e.status===503);
 await assert.rejects(teacherPaymentQuote(db,teacher.id,50),e=>e.status===503);
 delete process.env.CLASS_PAYMENT_ONBOARDING_ENABLED;process.env.CLASS_PAYMENTS_ENABLED='true';
 // Real Stripe signature verification rejects a modified event body.
 const {default:Stripe}=await import('stripe'),verifier=new Stripe('sk_test_synthetic').webhooks;
 const payload=JSON.stringify({id:'evt_real_signature_fixture',type:'unknown.synthetic',livemode:false,data:{object:{id:'fixture'}}}),signature=verifier.generateTestHeaderString({payload,secret:process.env.CLASS_STRIPE_WEBHOOK_SECRET});
 const signed=body=>({route:'/api/class-payments/webhook',req:Object.assign((async function*(){yield Buffer.from(body)})(),{method:'POST',headers:{'stripe-signature':signature}}),res:{},pool,stripe:{...stripe,webhooks:verifier},send:()=>{}});
 await handleClassPaymentWebhook(signed(payload));await assert.rejects(handleClassPaymentWebhook(signed(payload+' ')),e=>e.status===400);
 console.log('PASS: class policy consent, quote tampering, private Checkout, slot holds, verified settlement, duplicates, refunds, completed hours, transfer release, dispute reversal and webhook signatures. Synthetic provider only.');
}finally{await new Promise(r=>testServer.close(r));await db.close();}
