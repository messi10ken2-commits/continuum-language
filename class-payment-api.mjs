import Stripe from 'stripe';
import {classTaxCheckout,verifiedClassTotal,collectedClassAmount,verifyTeacherClassTax} from './class-payment-tax.mjs';
import {classSettlementTransfer} from './class-payment-settlement.mjs';
import {randomUUID} from 'node:crypto';
import {classPaymentPolicy,classPaymentSettings,classQuote,refundableClass} from './class-payment-policy.mjs';
import {isPlatformOwner} from './profiles-api.mjs';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const uid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const sid=value=>typeof value==='string'?value:value?.id;
export const classStripe=()=>new Stripe(process.env.CLASS_STRIPE_SECRET_KEY,{apiVersion:'2026-11-18.endive',timeout:12000,maxNetworkRetries:1,httpClient:Stripe.createFetchHttpClient()});
async function transaction(pool,fn){const c=await pool.connect();try{await c.query('BEGIN');const v=await fn(c);await c.query('COMMIT');return v}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
export async function migrateClassPayments(pool){await pool.query(`
 CREATE TABLE IF NOT EXISTS class_teacher_payments(teacher_id uuid PRIMARY KEY REFERENCES users(id),account_id text UNIQUE,country text,price25 integer NOT NULL DEFAULT 0 CHECK(price25 BETWEEN 0 AND 100000),price50 integer NOT NULL DEFAULT 0 CHECK(price50 BETWEEN 0 AND 100000),enabled boolean NOT NULL DEFAULT false,transfers_active boolean NOT NULL DEFAULT false,policy_version text,updated_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS class_payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid UNIQUE NOT NULL REFERENCES class_bookings(id),original_booking_id uuid NOT NULL REFERENCES class_bookings(id),teacher_id uuid NOT NULL REFERENCES users(id),learner_id uuid NOT NULL REFERENCES users(id),account_id text NOT NULL,amount_minor integer NOT NULL CHECK(amount_minor>0),currency text NOT NULL CHECK(currency='usd'),commission_bps integer NOT NULL CHECK(commission_bps IN (1500,2000,2500,3000)),commission_minor integer NOT NULL,teacher_minor integer NOT NULL,policy_version text NOT NULL,mode text NOT NULL CHECK(mode IN ('test','live')),state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','paid','expired','refund_pending','refunded','disputed','transferred')),session_id text UNIQUE,payment_intent text UNIQUE,charge_id text,transfer_id text,hold_until timestamptz NOT NULL,refunded_minor integer NOT NULL DEFAULT 0,disputed boolean NOT NULL DEFAULT false,refund_required boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),CHECK(commission_minor+teacher_minor=amount_minor));
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_reviewed boolean NOT NULL DEFAULT false;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS tax_mode text NOT NULL DEFAULT 'legacy';
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS tax_code text;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS tax_liability text;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS tax_minor integer NOT NULL DEFAULT 0 CHECK(tax_minor>=0);
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS total_minor integer CHECK(total_minor>0);
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS refund_id text;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS refund_status text;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS transfer_amount_minor integer;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS transfer_currency text;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS settlement_transaction_id text;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS transfer_reversed boolean NOT NULL DEFAULT false;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS checkout_closed boolean NOT NULL DEFAULT false;
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS next_retry_at timestamptz NOT NULL DEFAULT now();
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS failure_count integer NOT NULL DEFAULT 0;
 CREATE INDEX IF NOT EXISTS class_payments_teacher ON class_payments(teacher_id,mode,state);
 CREATE INDEX IF NOT EXISTS class_payments_retry ON class_payments(next_retry_at,updated_at);
 CREATE TABLE IF NOT EXISTS class_payment_events(id text PRIMARY KEY,type text NOT NULL,processed_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS class_payment_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),payment_id uuid NOT NULL REFERENCES class_payments(id),actor_id uuid REFERENCES users(id),action text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
 ALTER TABLE class_bookings ADD COLUMN IF NOT EXISTS payment_required boolean NOT NULL DEFAULT false;
 ALTER TABLE class_bookings DROP CONSTRAINT IF EXISTS class_bookings_price_minor_check;
 ALTER TABLE class_bookings ADD CONSTRAINT class_bookings_price_minor_check CHECK(price_minor>=0);
 `)}
async function approvedTeacher(db,id){return (await db.query("SELECT 1 FROM teacher_profiles WHERE user_id=$1 AND status='approved'",[id])).rows.length>0;}
export async function teacherPaymentQuote(db,teacherId,duration){
 const row=(await db.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[teacherId])).rows[0];
 if(!row?.enabled)return null;
 if(!classPaymentSettings().enabled)fail(503,'Class payments are not enabled for this environment.');
 if(![25,50].includes(duration))fail(400,'Choose a 25 or 50 minute paid class.');
 const settings=classPaymentSettings();
 if(!row.account_id||!row.transfers_active||!settings.countries.includes(row.country)||!await approvedTeacher(db,teacherId))fail(409,'This teacher cannot accept paid bookings yet.');
 if(settings.taxLiability==='account'&&settings.mode==='live'&&!row.tax_reviewed)fail(409,'This teacher needs an individual tax review before accepting paid bookings.');
 const taught=(await db.query("SELECT COALESCE(sum(EXTRACT(EPOCH FROM (b.ends_at-b.starts_at))/60),0)::float AS minutes FROM class_payments p JOIN class_bookings b ON b.id=p.booking_id WHERE p.teacher_id=$1 AND p.mode=$2 AND p.state IN ('paid','transferred') AND p.refunded_minor=0 AND NOT p.disputed AND b.status='completed' AND b.ends_at<=now()",[teacherId,settings.mode])).rows[0].minutes;
 return {...classQuote(duration===25?row.price25:row.price50,taught),accountId:row.account_id};
}
export async function reserveClassPayment(c,booking,{useTicket=false,replaces=null,policyVersion,expectedPriceMinor}={}){
 if(replaces){const paid=(await c.query('SELECT * FROM class_payments WHERE booking_id=$1',[replaces.id])).rows[0];if(paid){
  if(Date.parse(booking.starts_at)>Math.min(Date.now()+60*86400000,Date.parse(paid.created_at)+80*86400000))fail(409,'Choose an earlier date for this paid class.');
  if(!['paid','transferred'].includes(paid.state)||paid.disputed||paid.refunded_minor)fail(409,'This payment needs review before rescheduling.');
  if(Date.parse(booking.ends_at)-Date.parse(booking.starts_at)!==Date.parse(replaces.ends_at)-Date.parse(replaces.starts_at))fail(409,'Keep the same duration when rescheduling a paid class.');
  return booking;
 }}
 if(useTicket||replaces)return booking;
 const duration=Math.round((Date.parse(booking.ends_at)-Date.parse(booking.starts_at))/60000),quote=await teacherPaymentQuote(c,booking.teacher_id,duration);
 if(!quote)return booking;
 if(expectedPriceMinor!==quote.amountMinor)fail(409,'This price changed. Review the quote before booking.');
 if(policyVersion!==classPaymentPolicy.version)fail(400,'Review and accept the class payment and cancellation policy.');
 if(Date.parse(booking.starts_at)>Date.now()+60*86400000)fail(409,'Paid classes can be booked up to 60 days ahead.');
 if(Date.parse(booking.starts_at)<Date.now()+45*60000)fail(409,'Paid bookings require at least 45 minutes notice.');
 await c.query(`INSERT INTO class_payments(booking_id,original_booking_id,teacher_id,learner_id,account_id,amount_minor,currency,commission_bps,commission_minor,teacher_minor,policy_version,mode,tax_mode,tax_code,tax_liability,hold_until) VALUES($1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'stripe_exclusive',$12,$13,now()+interval '40 minutes')`,[booking.id,booking.teacher_id,booking.learner_id,quote.accountId,quote.amountMinor,quote.currency,quote.basisPoints,quote.commissionMinor,quote.teacherMinor,quote.policyVersion,classPaymentSettings().mode,classPaymentSettings().taxCode,classPaymentSettings().taxLiability]);
 return (await c.query("UPDATE class_bookings SET status='requested',meeting_url='',payment_required=true,price_minor=$2,rules_version=$3 WHERE id=$1 RETURNING *",[booking.id,quote.amountMinor,quote.policyVersion])).rows[0];
}
export async function moveClassPayment(c,oldId,newId){
 const paid=(await c.query('SELECT * FROM class_payments WHERE booking_id=$1 FOR UPDATE',[oldId])).rows[0];if(!paid)return;
 if(!['paid','transferred'].includes(paid.state)||paid.disputed||paid.refunded_minor)fail(409,'This payment needs review before rescheduling.');
 await c.query('UPDATE class_payments SET booking_id=$2,updated_at=now() WHERE id=$1',[paid.id,newId]);
 await c.query('UPDATE class_bookings SET payment_required=true,price_minor=$2,rules_version=$3 WHERE id=$1',[newId,paid.amount_minor,paid.policy_version]);
}
export async function classPaymentStatusChange(c,booking,user,status){
 const p=(await c.query('SELECT * FROM class_payments WHERE booking_id=$1 FOR UPDATE',[booking.id])).rows[0];if(!p)return;
 if(status==='confirmed'&&(!['paid','transferred'].includes(p.state)||p.refunded_minor||p.disputed))fail(409,'Payment must be verified before confirming this class.');
 if(status==='completed'&&(Date.parse(booking.ends_at)>Date.now()||!['paid','transferred'].includes(p.state)||p.disputed||p.refunded_minor))fail(409,'A paid class can be completed only after it ends and its payment is verified.');
 if(status==='cancelled'||status==='declined'){
  const actor=user.id===booking.teacher_id?'teacher':user.id===booking.learner_id?'learner':'admin';
  const refund=refundableClass({actor,startsAt:booking.starts_at});
  if(p.state==='pending')await c.query("UPDATE class_payments SET state='expired',updated_at=now() WHERE id=$1",[p.id]);
  else if(refund)await c.query("UPDATE class_payments SET refund_required=true,state='refund_pending',updated_at=now() WHERE id=$1",[p.id]);
  await c.query('INSERT INTO class_payment_audit(payment_id,actor_id,action) VALUES($1,$2,$3)',[p.id,user.id,refund?'cancellation_full_refund':'late_learner_cancellation_no_automatic_refund']);
 }
}
async function recipientReady(stripe,accountId){const a=await stripe.v2.core.accounts.retrieve(accountId,{include:['configuration.recipient','identity','requirements']});if(a.livemode!==(classPaymentSettings().mode==='live'))fail(409,'Teacher payment mode mismatch.');return a;}
const transfersActive=a=>a.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status==='active';
function stripeURL(value){let u;try{u=new URL(value)}catch{}if(!u||u.protocol!=='https:'||u.username||u.password||!['checkout.stripe.com','connect.stripe.com','dashboard.stripe.com'].includes(u.hostname))fail(503,'Invalid payment destination.');return u.href;}
export async function handleClassPayments({route,req,res,pool,required,json,send,limited,stripe}){
 if(!route.startsWith('/api/class-payments'))return false;
 const user=await required(req),s=classPaymentSettings(),path=route.slice('/api/class-payments'.length);
 if(path==='/policy'&&req.method==='GET'){send(res,200,{...classPaymentPolicy,enabled:s.enabled,countries:s.countries});return true;}
 if(path==='/teacher'&&req.method==='GET'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');
  const profile=(await pool.query('SELECT price25,price50,enabled,country,account_id,transfers_active FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];
  const totals=(await pool.query("SELECT count(*)::int AS payments,COALESCE(sum(teacher_minor) FILTER(WHERE state='transferred'),0)::int AS transferred,COALESCE(sum(teacher_minor) FILTER(WHERE state='paid' AND NOT disputed AND refunded_minor=0),0)::int AS awaiting_completion,COALESCE(sum(tax_minor) FILTER(WHERE state='transferred' AND tax_liability='account'),0)::int AS tax_transferred FROM class_payments WHERE teacher_id=$1 AND mode=$2",[user.id,s.mode||'test'])).rows[0];
  send(res,200,{enabled:s.enabled,onboardingEnabled:s.onboardingEnabled,policy:classPaymentPolicy,countries:s.countries,profile:profile?{price25:profile.price25,price50:profile.price50,enabled:profile.enabled,country:profile.country,connected:!!profile.account_id,transfersActive:profile.transfers_active}:null,totals});return true;
 }
 const onboardingAction=req.method==='POST'&&['/teacher/onboarding','/teacher/refresh','/teacher/dashboard'].includes(path);
 if(!s.enabled&&!(s.onboardingEnabled&&onboardingAction))fail(503,'Class payments are not enabled for this environment.');
 stripe??=classStripe();limited(req,'class-payments',30);
 if(path==='/teacher'&&req.method==='PUT'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const d=await json(req);classQuote(d.price25,0);classQuote(d.price50,0);
  if(d.policyVersion!==classPaymentPolicy.version||typeof d.enabled!=='boolean')fail(400,'Accept the teacher payment policy.');
  await transaction(pool,async c=>{await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);if(!await approvedTeacher(c,user.id))fail(403,'An approved teacher profile is required.');
   if(d.enabled){const p=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(!p?.account_id)fail(409,'Complete payment onboarding first.');const a=await recipientReady(stripe,p.account_id);if(!transfersActive(a)||!s.countries.includes(a.identity?.country?.toUpperCase()))fail(409,'Complete payment onboarding first.');}
   await c.query('INSERT INTO class_teacher_payments(teacher_id,price25,price50,enabled,policy_version) VALUES($1,$2,$3,$4,$5) ON CONFLICT(teacher_id) DO UPDATE SET price25=EXCLUDED.price25,price50=EXCLUDED.price50,enabled=EXCLUDED.enabled,policy_version=EXCLUDED.policy_version,updated_at=now()',[user.id,d.price25,d.price50,d.enabled,d.policyVersion]);
  });send(res,200,{saved:true});return true;
 }
 if(path==='/teacher/onboarding'&&req.method==='POST'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const d=await json(req);if(!s.countries.includes(d.country))fail(400,'Teacher payouts are not supported in this country yet.');
  const account=await transaction(pool,async c=>{await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);if(!await approvedTeacher(c,user.id))fail(403,'An approved teacher profile is required.');
   const p=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(p?.account_id){if(p.country!==d.country)fail(409,'The connected account country cannot be changed here.');return p.account_id;}
   const person=(await c.query('SELECT name,email FROM users WHERE id=$1',[user.id])).rows[0];
   const a=await stripe.v2.core.accounts.create({contact_email:person.email,display_name:person.name,dashboard:'express',identity:{country:d.country.toLowerCase()},defaults:{responsibilities:{fees_collector:'application',losses_collector:'application'}},configuration:{recipient:{capabilities:{stripe_balance:{stripe_transfers:{requested:true}}}}}},{idempotencyKey:'class-teacher-'+user.id});
   await c.query('INSERT INTO class_teacher_payments(teacher_id,account_id,country) VALUES($1,$2,$3) ON CONFLICT(teacher_id) DO UPDATE SET account_id=EXCLUDED.account_id,country=EXCLUDED.country',[user.id,a.id,d.country]);return a.id;
  });
  const link=await stripe.v2.core.accountLinks.create({account,use_case:{type:'account_onboarding',account_onboarding:{refresh_url:s.base+'/?class_payment=onboarding',return_url:s.base+'/?class_payment=return'}}});
  send(res,200,{url:stripeURL(link.url)});return true;
 }
 if(path==='/teacher/refresh'&&req.method==='POST'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const p=(await pool.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(!p?.account_id)fail(409,'Complete payment onboarding first.');
  const a=await recipientReady(stripe,p.account_id),active=transfersActive(a)&&s.countries.includes(a.identity?.country?.toUpperCase());await pool.query('UPDATE class_teacher_payments SET transfers_active=$2,enabled=enabled AND $2,updated_at=now() WHERE teacher_id=$1',[user.id,active]);send(res,200,{active});return true;
 }
 if(path==='/teacher/dashboard'&&req.method==='POST'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const p=(await pool.query('SELECT account_id FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(!p?.account_id)fail(409,'Complete payment onboarding first.');const link=await stripe.v2.core.accountLinks.create({account:p.account_id,use_case:{type:'account_dashboard',account_dashboard:{refresh_url:s.base+'/?class_payment=dashboard'}}});send(res,200,{url:stripeURL(link.url)});return true;
 }
 const refresh=path.match(/^\/bookings\/([a-f0-9-]{36})\/refresh$/);
 if(refresh&&req.method==='POST'){
  const p=(await pool.query('SELECT * FROM class_payments WHERE booking_id=$1 AND (learner_id=$2 OR teacher_id=$2)',[refresh[1],user.id])).rows[0];if(!p)fail(404,'Payment not found.');
  if(p.session_id)await reconcileClassSession(pool,p.session_id,{stripe});send(res,200,{refreshed:true});return true;
 }
 const checkout=path.match(/^\/bookings\/([a-f0-9-]{36})\/checkout$/);
 if(checkout&&req.method==='POST'){
  if(user.role!=='learner')fail(403,'Learner account required.');const d=await json(req);
  const result=await transaction(pool,async c=>{const p=(await c.query('SELECT * FROM class_payments WHERE booking_id=$1 AND learner_id=$2 FOR UPDATE',[checkout[1],user.id])).rows[0];if(!p)fail(404,'Payment not found.');
   if(p.state!=='pending'||p.mode!==s.mode||Date.parse(p.hold_until)<Date.now()+(p.session_id?0:30*60000)||d.amountMinor!==p.amount_minor||d.policyVersion!==p.policy_version)fail(409,'This quote expired or changed. Please choose the class again.');
   const a=await recipientReady(stripe,p.account_id);if(!transfersActive(a)||!s.countries.includes(a.identity?.country?.toUpperCase()))fail(409,'This teacher cannot accept paid bookings yet.');
   if(p.session_id){const session=await stripe.checkout.sessions.retrieve(p.session_id);if(session.status!=='open')fail(409,'Refresh the class payment status.');return {url:stripeURL(session.url)};}
   await verifyTeacherClassTax(stripe,p);
   const session=await stripe.checkout.sessions.create({mode:'payment',...classTaxCheckout(p),managed_payments:{enabled:false},integration_identifier:'continuum_classes_qmzrxpht',client_reference_id:p.id,metadata:{classPayment:p.id},line_items:[{quantity:1,price_data:{currency:p.currency,unit_amount:p.amount_minor,...(p.tax_mode==='stripe_exclusive'?{tax_behavior:'exclusive'}:{}),product_data:{name:'Continuum live one-to-one class',...(p.tax_mode==='stripe_exclusive'?{tax_code:p.tax_code}:{})}}}],payment_intent_data:{metadata:{classPayment:p.id},transfer_group:'class_'+p.id},expires_at:Math.floor(Date.parse(p.hold_until)/1000),success_url:s.base+'/?class_payment=return',cancel_url:s.base+'/?class_payment=cancel',consent_collection:{terms_of_service:'required'},custom_text:{terms_of_service_acceptance:{message:'I agree to the [Continuum Class Payment Policy]('+s.base+'/class-payment-policy): full refund for learner cancellation at least 12 hours before class or any teacher cancellation. Late learner cancellations/no-shows have no automatic refund.'}}},{idempotencyKey:'class-checkout-'+p.id});
   if(session.livemode!==(s.mode==='live'))fail(503,'Payment mode mismatch.');await c.query('UPDATE class_payments SET session_id=$2,updated_at=now() WHERE id=$1',[p.id,session.id]);return {url:stripeURL(session.url)};
  });send(res,200,result);return true;
 }
 if(path==='/admin'&&req.method==='GET'){
  if(!isPlatformOwner(user))fail(403,'Platform owner only.');const rows=(await pool.query('SELECT id,booking_id,teacher_id,amount_minor,tax_minor,total_minor,tax_mode,tax_liability,teacher_minor,currency,state,refunded_minor,refund_id,refund_status,disputed,refund_required,transfer_id,transfer_amount_minor,transfer_currency,settlement_transaction_id FROM class_payments WHERE mode=$1 ORDER BY created_at DESC LIMIT 100',[s.mode])).rows;send(res,200,{payments:rows});return true;
 }
 const action=path.match(/^\/admin\/([a-f0-9-]{36})\/(refund|release)$/);
 if(action&&req.method==='POST'){
  if(!isPlatformOwner(user))fail(403,'Platform owner only.');if(!uid.test(action[1]))fail(404,'Payment not found.');
  if(action[2]==='refund'){await transaction(pool,async c=>{const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 AND mode=$2 FOR UPDATE',[action[1],s.mode])).rows[0];if(!p?.payment_intent)fail(409,'No settled payment to refund.');await c.query("UPDATE class_payments SET refund_required=true,state='refund_pending' WHERE id=$1",[p.id]);await c.query('INSERT INTO class_payment_audit(payment_id,actor_id,action) VALUES($1,$2,$3)',[p.id,user.id,'owner_refund']);});send(res,200,{queued:true});return true;}
  await releaseClassPayment(pool,action[1],user.id,{stripe});send(res,200,{released:true});return true;
 }
 fail(404,'Payment action not found.');
}

export async function reconcileClassSession(pool,sessionId,{stripe=classStripe()}={}){
 const s=classPaymentSettings();
 const session=await stripe.checkout.sessions.retrieve(sessionId,{expand:['payment_intent.latest_charge']});
 if(!uid.test(session.metadata?.classPayment||''))return {ignored:true};
 const first=(await pool.query('SELECT * FROM class_payments WHERE id=$1',[session.metadata.classPayment])).rows[0];if(!first)return {ignored:true};
 return transaction(pool,async c=>{
  await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[first.teacher_id,first.learner_id]]);
  const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[first.id])).rows[0];
  if(p.mode!==s.mode||session.livemode!==(p.mode==='live')||session.mode!=='payment'||session.client_reference_id!==p.id||session.currency!==p.currency||p.session_id&&p.session_id!==session.id)fail(422,'Class payment does not match its quote.');
  if(session.payment_status!=='paid'){
   if(session.status==='expired'&&['pending','expired'].includes(p.state)){await c.query("UPDATE class_payments SET state='expired',checkout_closed=true,updated_at=now() WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1,updated_at=now() WHERE id=$1 AND status='requested'",[p.booking_id]);}
   return {paid:false};
  }
  const totals=verifiedClassTotal(p,session);
  const pi=session.payment_intent,charge=pi?.latest_charge;
  if(pi?.status!=='succeeded'||pi.amount_received!==totals.total||pi.currency!==p.currency||pi.metadata?.classPayment!==p.id||!charge?.id||charge.amount!==totals.total||charge.currency!==p.currency||charge.livemode!==session.livemode)fail(422,'Class payment is not settled.');
  await c.query('UPDATE class_payments SET tax_minor=$2,total_minor=$3 WHERE id=$1',[p.id,totals.tax,totals.total]);
  p.tax_minor=totals.tax;p.total_minor=totals.total;
  await c.query('UPDATE class_payments SET session_id=$2,payment_intent=$3,charge_id=$4,checkout_closed=true,refunded_minor=GREATEST(refunded_minor,$5),disputed=disputed OR $6,updated_at=now() WHERE id=$1',[p.id,session.id,pi.id,charge.id,charge.amount_refunded||0,!!charge.disputed]);
  if(charge.amount_refunded||charge.disputed){await c.query("UPDATE class_payments SET state=$2 WHERE id=$1",[p.id,charge.disputed||p.disputed?'disputed':p.refund_required||charge.amount_refunded<collectedClassAmount(p)?'refund_pending':'refunded']);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1 WHERE id=$1 AND status IN ('requested','confirmed')",[p.booking_id]);return {paid:false};}
  if(['paid','transferred','refund_pending','refunded','disputed'].includes(p.state))return {paid:p.state==='paid'||p.state==='transferred'};
  const b=(await c.query('SELECT * FROM class_bookings WHERE id=$1 FOR UPDATE',[p.booking_id])).rows[0];
  const available=(await c.query(`SELECT 1 FROM class_availability a JOIN teacher_links l ON l.teacher_id=a.teacher_id AND l.learner_id=$2 WHERE a.id=$1 AND a.active AND $3=ANY(l.languages) AND NOT EXISTS(SELECT 1 FROM class_time_off o WHERE o.teacher_id=a.teacher_id AND o.starts_at<$5 AND o.ends_at>$4)`,[b.slot_id,b.learner_id,b.language,b.starts_at,b.ends_at])).rows.length>0;
  const overlap=(await c.query(`SELECT 1 FROM class_bookings b LEFT JOIN class_payments p ON p.booking_id=b.id WHERE (b.teacher_id=$1 OR b.learner_id=$2) AND b.id<>$3 AND b.starts_at<$5 AND b.ends_at>$4 AND (b.status='confirmed' OR b.status='requested' AND p.state='pending' AND p.hold_until>now()) LIMIT 1`,[b.teacher_id,b.learner_id,b.id,b.starts_at,b.ends_at])).rows.length>0;
  if(p.state!=='pending'||Date.parse(p.hold_until)<=Date.now()||b.status!=='requested'||Date.parse(b.starts_at)<=Date.now()+300000||!available||overlap){await c.query("UPDATE class_payments SET state='refund_pending',refund_required=true WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1 WHERE id=$1 AND status='requested'",[b.id]);return {refundPending:true};}
  await c.query("UPDATE class_payments SET state='paid',updated_at=now() WHERE id=$1",[p.id]);
  await c.query("UPDATE class_bookings SET status='confirmed',meeting_url=$2,revision=revision+1,updated_at=now() WHERE id=$1",[b.id,'https://meet.jit.si/Continuum-'+randomUUID()]);
  await c.query("INSERT INTO class_events(thread_id,booking_id,actor_id,kind,detail) VALUES($1,$2,$3,'payment_confirmed','{}')",[b.thread_id,b.id,b.learner_id]);
  await c.query("INSERT INTO class_messages(thread_id,author_id,kind,body) VALUES($1,$2,'update','Payment verified. Your class is confirmed.')",[b.thread_id,b.learner_id]);
  return {paid:true};
 });
}
async function reconcileClassCharge(pool,chargeId,stripe){
 const charge=await stripe.charges.retrieve(chargeId),s=classPaymentSettings();
 if(charge.livemode!==(s.mode==='live'))fail(422,'Payment mode mismatch.');
 await transaction(pool,async c=>{
  const first=(await c.query('SELECT * FROM class_payments WHERE payment_intent=$1',[sid(charge.payment_intent)])).rows[0];if(!first)return;
  await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[first.teacher_id,first.learner_id]]);
  const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[first.id])).rows[0];
  if(p.mode!==s.mode||collectedClassAmount(p)!==charge.amount||p.currency!==charge.currency)fail(422,'Class charge mismatch.');
  if(!charge.disputed&&!charge.amount_refunded)return;
  // Disputes stay blocked pending owner review, even if a later event closes them.
  await c.query("UPDATE class_payments SET refunded_minor=GREATEST(refunded_minor,$2),disputed=disputed OR $3,state=$4,updated_at=now() WHERE id=$1",[p.id,charge.amount_refunded||0,!!charge.disputed,charge.disputed||p.disputed?'disputed':p.refund_required||charge.amount_refunded<collectedClassAmount(p)?'refund_pending':'refunded']);
  await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1,updated_at=now() WHERE id=$1 AND status IN ('confirmed','requested')",[p.booking_id]);
 });
}
export async function handleClassPaymentWebhook({route,req,res,pool,send,stripe}){
 if(route!=='/api/class-payments/webhook')return false;
 const s=classPaymentSettings();if(!s.configured)fail(503,'Class billing is not configured.');if(req.method!=='POST')fail(405,'Use POST.');stripe??=classStripe();
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1000000)fail(413,'Webhook too large.');chunks.push(chunk);}
 let event;try{event=stripe.webhooks.constructEvent(Buffer.concat(chunks),req.headers['stripe-signature'],process.env.CLASS_STRIPE_WEBHOOK_SECRET)}catch{fail(400,'Invalid webhook signature.');}
 if(event.livemode!==(s.mode==='live')||event.account)fail(400,'Webhook mode or account mismatch.');
 if((await pool.query('SELECT 1 FROM class_payment_events WHERE id=$1',[event.id])).rows.length){send(res,200,{received:true,duplicate:true});return true;}
 const obj=event.data.object;
 if(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired'].includes(event.type))await reconcileClassSession(pool,obj.id,{stripe});
 else if(['charge.refunded','charge.dispute.created','charge.dispute.closed','charge.dispute.updated'].includes(event.type))await reconcileClassCharge(pool,sid(obj.charge)||obj.id,stripe);
 await pool.query('INSERT INTO class_payment_events(id,type) VALUES($1,$2) ON CONFLICT DO NOTHING',[event.id,event.type]);send(res,200,{received:true});return true;
}
export async function releaseClassPayment(pool,id,actorId,{stripe=classStripe()}={}){
 const s=classPaymentSettings();if(!s.enabled)fail(503,'Class payments are not enabled for this environment.');
 const first=(await pool.query('SELECT * FROM class_payments WHERE id=$1',[id])).rows[0];if(!first)fail(404,'Payment not found.');
 return transaction(pool,async c=>{
  await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[first.teacher_id,first.learner_id]]);
  const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[id])).rows[0];if(p.state==='transferred')return;
  const b=(await c.query('SELECT * FROM class_bookings WHERE id=$1 FOR UPDATE',[p.booking_id])).rows[0];
  const late=(await c.query("SELECT 1 FROM class_payment_audit WHERE payment_id=$1 AND action='late_learner_cancellation_no_automatic_refund'",[id])).rows.length>0;
  if(p.mode!==s.mode||p.state!=='paid'||p.refund_required||p.refunded_minor||p.disputed||Date.parse(b.ends_at)>Date.now()||!(b.status==='completed'||b.status==='cancelled'&&late))fail(409,'This payment is not eligible for release.');
  const charge=await stripe.charges.retrieve(p.charge_id,{expand:['balance_transaction']});if(charge.disputed||charge.amount_refunded||!charge.paid||charge.livemode!==(s.mode==='live'))fail(409,'This payment needs review before release.');
  const recipient=await recipientReady(stripe,p.account_id);if(!transfersActive(recipient)||!s.countries.includes(recipient.identity?.country?.toUpperCase()))fail(409,'Teacher payouts are not available.');
  const settlement=classSettlementTransfer(p,charge);
  const transfer=await stripe.transfers.create({amount:settlement.amount,currency:settlement.currency,destination:p.account_id,source_transaction:p.charge_id,transfer_group:'class_'+p.id,metadata:{classPayment:p.id}},{idempotencyKey:'class-transfer-'+p.id});
  await c.query("UPDATE class_payments SET state='transferred',transfer_id=$2,transfer_amount_minor=$3,transfer_currency=$4,settlement_transaction_id=$5,updated_at=now() WHERE id=$1",[p.id,transfer.id,settlement.amount,settlement.currency,settlement.balanceTransactionId]);await c.query('INSERT INTO class_payment_audit(payment_id,actor_id,action) VALUES($1,$2,$3)',[p.id,actorId,'owner_release']);
 });
}
export async function maintainClassPayments(pool,{stripe,limit=10}={}){
 const s=classPaymentSettings();if(!s.configured)return {checked:0,failed:0};stripe??=classStripe();let checked=0,failed=0;
 const rows=(await pool.query("SELECT * FROM class_payments WHERE mode=$1 AND next_retry_at<=now() AND (refund_required OR state='pending' OR session_id IS NOT NULL AND payment_intent IS NULL AND NOT checkout_closed OR transfer_id IS NOT NULL AND NOT transfer_reversed AND (disputed OR refunded_minor>0)) ORDER BY updated_at LIMIT $2",[s.mode,Math.min(20,Math.max(1,limit))])).rows;
 for(const row of rows){try{
  if(row.session_id&&!row.checkout_closed){
   if(row.state==='expired'){const session=await stripe.checkout.sessions.retrieve(row.session_id);if(session.status==='open')await stripe.checkout.sessions.expire(row.session_id);}
   await reconcileClassSession(pool,row.session_id,{stripe});
  }
  await transaction(pool,async c=>{
   await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[row.teacher_id,row.learner_id]]);
   const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[row.id])).rows[0];
   if(p.state==='pending'&&Date.parse(p.hold_until)<Date.now()){await c.query("UPDATE class_payments SET state='expired' WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1 WHERE id=$1 AND status='requested'",[p.booking_id]);}
   if(p.transfer_id&&!p.transfer_reversed&&(p.refund_required||p.disputed||p.refunded_minor)){
    const transfer=await stripe.transfers.retrieve(p.transfer_id);if(!transfer.reversed){await stripe.transfers.createReversal(p.transfer_id,{amount:transfer.amount-(transfer.amount_reversed||0)},{idempotencyKey:'class-reverse-'+p.id});}
    await c.query('UPDATE class_payments SET transfer_reversed=true WHERE id=$1',[p.id]);
   }
   if(p.refund_required&&p.payment_intent){const pi=await stripe.paymentIntents.retrieve(p.payment_intent,{expand:['latest_charge']});const charge=pi.latest_charge;
    if(charge.amount!==collectedClassAmount(p)||charge.currency!==p.currency)fail(422,'Refund charge does not match the verified total.');
    if(charge.disputed)fail(409,'Refund requires dispute review.');
    // Charge totals can include a pending refund. Follow the refund itself before declaring completion.
    const refund=p.refund_id?await stripe.refunds.retrieve(p.refund_id):
     (charge.amount_refunded||0)<collectedClassAmount(p)?await stripe.refunds.create({payment_intent:p.payment_intent,amount:collectedClassAmount(p)-(charge.amount_refunded||0),metadata:{classPayment:p.id}},{idempotencyKey:'class-refund-'+p.id}):null;
    if(refund){
     await c.query('UPDATE class_payments SET refund_id=$2,refund_status=$3,updated_at=now() WHERE id=$1',[p.id,refund.id,refund.status]);
     if(refund.status!=='succeeded'){
      // Failed/cancelled refunds need owner review. Never automatically create a replacement refund.
      await c.query("UPDATE class_payments SET state='refund_pending',next_retry_at=now()+interval '1 minute' WHERE id=$1",[p.id]);return;
     }
    }
    await c.query("UPDATE class_payments SET state='refunded',refunded_minor=COALESCE(total_minor,amount_minor),refund_required=false,updated_at=now() WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1 WHERE id=$1 AND status IN ('requested','confirmed')",[p.booking_id]);
   }else await c.query('UPDATE class_payments SET updated_at=now() WHERE id=$1',[p.id]);
  });checked++;
 }catch{failed++;await pool.query("UPDATE class_payments SET failure_count=failure_count+1,next_retry_at=now()+LEAST(60,power(2,LEAST(failure_count,6))) * interval '1 minute' WHERE id=$1",[row.id]);}}
 return {checked,failed};
}
