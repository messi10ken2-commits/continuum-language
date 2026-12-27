import Stripe from 'stripe';
import {classTaxCheckout,verifiedClassTotal,collectedClassAmount,verifyTeacherClassTax} from './class-payment-tax.mjs';
import {classSettlementTransfer} from './class-payment-settlement.mjs';
import {teacherTaxStatementVersion,teacherTaxPublishableKey,readTeacherTaxSnapshot,validTaxBasis,teacherStatementCurrent,teacherReviewRecorded,teacherReviewCurrent,teacherTaxReviewView,validateReviewNote} from './class-teacher-tax-review.mjs';
import {randomUUID} from 'node:crypto';
import {classPaymentPolicy,classPaymentSettings,classQuote,refundableClass,classPayoutCapabilities} from './class-payment-policy.mjs';
import {isPlatformOwner} from './profiles-api.mjs';
import {classSellerLabel,classMerchantReady,classMerchantReview,recordedClassMerchant,classNewSaleModelMatches,classMerchantCheckout,assertClassMerchantMetadata,assertClassMerchantObject} from './class-payment-merchant.mjs';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const uid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const sid=value=>typeof value==='string'?value:value?.id;
export const classStripe=()=>new Stripe(process.env.CLASS_STRIPE_SECRET_KEY,{apiVersion:'2026-11-18.endive',timeout:12000,maxNetworkRetries:1,httpClient:Stripe.createFetchHttpClient()});
async function transaction(pool,fn){const c=await pool.connect();try{await c.query('BEGIN');const v=await fn(c);await c.query('COMMIT');return v}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
export async function migrateClassPayments(pool){await pool.query(`
 CREATE TABLE IF NOT EXISTS class_teacher_payments(teacher_id uuid PRIMARY KEY REFERENCES users(id),account_id text UNIQUE,country text,price25 integer NOT NULL DEFAULT 0 CHECK(price25 BETWEEN 0 AND 100000),price50 integer NOT NULL DEFAULT 0 CHECK(price50 BETWEEN 0 AND 100000),enabled boolean NOT NULL DEFAULT false,transfers_active boolean NOT NULL DEFAULT false,policy_version text,updated_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS class_payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid UNIQUE NOT NULL REFERENCES class_bookings(id),original_booking_id uuid NOT NULL REFERENCES class_bookings(id),teacher_id uuid NOT NULL REFERENCES users(id),learner_id uuid NOT NULL REFERENCES users(id),account_id text NOT NULL,amount_minor integer NOT NULL CHECK(amount_minor>0),currency text NOT NULL CHECK(currency='usd'),commission_bps integer NOT NULL CHECK(commission_bps IN (1500,2000,2500,3000)),commission_minor integer NOT NULL,teacher_minor integer NOT NULL,policy_version text NOT NULL,mode text NOT NULL CHECK(mode IN ('test','live')),state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','paid','expired','refund_pending','refunded','disputed','transferred')),session_id text UNIQUE,payment_intent text UNIQUE,charge_id text,transfer_id text,hold_until timestamptz NOT NULL,refunded_minor integer NOT NULL DEFAULT 0,disputed boolean NOT NULL DEFAULT false,refund_required boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),CHECK(commission_minor+teacher_minor=amount_minor));
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS merchant_ready boolean NOT NULL DEFAULT false;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS merchant_seller_label text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_reviewed boolean NOT NULL DEFAULT false;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_statement_at timestamptz;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_statement_mode text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_statement_version text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_statement_basis text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_statement_fingerprint text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_reviewed_at timestamptz;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_review_mode text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS tax_review_fingerprint text;
 CREATE TABLE IF NOT EXISTS class_teacher_tax_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),teacher_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,actor_id uuid REFERENCES users(id) ON DELETE SET NULL,action text NOT NULL CHECK(action IN ('statement','approve','revoke')),mode text NOT NULL CHECK(mode IN ('test','live')),fingerprint text,basis text,note text,created_at timestamptz NOT NULL DEFAULT now());
 CREATE INDEX IF NOT EXISTS class_teacher_tax_audit_teacher ON class_teacher_tax_audit(teacher_id,created_at);
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS draft_price25 integer NOT NULL DEFAULT 0 CHECK(draft_price25 BETWEEN 0 AND 100000);
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS draft_price50 integer NOT NULL DEFAULT 0 CHECK(draft_price50 BETWEEN 0 AND 100000);
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS draft_policy_version text;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS draft_policy_accepted_at timestamptz;
 ALTER TABLE class_teacher_payments ADD COLUMN IF NOT EXISTS draft_revision integer NOT NULL DEFAULT 0;
 CREATE TABLE IF NOT EXISTS class_teacher_price_draft_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),teacher_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,revision integer NOT NULL,price25 integer NOT NULL,price50 integer NOT NULL,policy_version text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(teacher_id,revision));
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS merchant_model text NOT NULL DEFAULT 'platform' CHECK(merchant_model IN ('platform','teacher'));
 ALTER TABLE class_payments ADD COLUMN IF NOT EXISTS seller_label text CHECK(merchant_model='platform' OR seller_label IS NOT NULL AND length(seller_label) BETWEEN 2 AND 80);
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
async function approvedSellerLabel(db,id){const p=(await db.query("SELECT data->>'name' AS name FROM teacher_profiles WHERE user_id=$1 AND status='approved'",[id])).rows[0];const label=classSellerLabel(p?.name);if(!label)fail(409,'An approved public teacher seller name is required.');return label;}
export async function teacherPaymentQuote(db,teacherId,duration){
 const row=(await db.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[teacherId])).rows[0];
 if(!row?.enabled)return null;
 if(!classPaymentSettings().enabled)fail(503,'Class payments are not enabled for this environment.');
 if(![25,50].includes(duration))fail(400,'Choose a 25 or 50 minute paid class.');
 const settings=classPaymentSettings();
 if(!row.account_id||!row.transfers_active||!settings.countries.includes(row.country)||!await approvedTeacher(db,teacherId))fail(409,'This teacher cannot accept paid bookings yet.');
 const sellerLabel=settings.merchantModel==='teacher'?await approvedSellerLabel(db,teacherId):null;
 if(settings.merchantModel==='teacher'&&(!row.merchant_ready||row.merchant_seller_label!==sellerLabel||row.policy_version!==classPaymentPolicy.version))fail(409,'This teacher needs current Stripe seller verification and payment policy before accepting paid bookings.');
 if(settings.taxLiability==='account'&&settings.mode==='live'&&!teacherReviewRecorded(row,settings.mode))fail(409,'This teacher needs an individual tax review before accepting paid bookings.');
 const taught=(await db.query("SELECT COALESCE(sum(EXTRACT(EPOCH FROM (b.ends_at-b.starts_at))/60),0)::float AS minutes FROM class_payments p JOIN class_bookings b ON b.id=p.booking_id WHERE p.teacher_id=$1 AND p.mode=$2 AND p.state IN ('paid','transferred') AND p.refunded_minor=0 AND NOT p.disputed AND b.status='completed' AND b.ends_at<=now()",[teacherId,settings.mode])).rows[0].minutes;
 return {...classQuote(duration===25?row.price25:row.price50,taught),accountId:row.account_id,merchantModel:settings.merchantModel,sellerLabel};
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
 await c.query(`INSERT INTO class_payments(booking_id,original_booking_id,teacher_id,learner_id,account_id,amount_minor,currency,commission_bps,commission_minor,teacher_minor,policy_version,mode,tax_mode,tax_code,tax_liability,merchant_model,seller_label,hold_until) VALUES($1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'stripe_exclusive',$12,$13,$14,$15,now()+interval '40 minutes')`,[booking.id,booking.teacher_id,booking.learner_id,quote.accountId,quote.amountMinor,quote.currency,quote.basisPoints,quote.commissionMinor,quote.teacherMinor,quote.policyVersion,classPaymentSettings().mode,classPaymentSettings().taxCode,classPaymentSettings().taxLiability,quote.merchantModel,quote.sellerLabel]);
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
async function recipientReady(stripe,accountId){const a=await stripe.v2.core.accounts.retrieve(accountId,{include:['configuration.recipient','configuration.merchant','identity','requirements']});if(a.livemode!==(classPaymentSettings().mode==='live'))fail(409,'Teacher payment mode mismatch.');return a;}
const transfersActive=a=>classPayoutCapabilities(a).transfersActive;
const teacherPayoutReady=a=>classPayoutCapabilities(a).payoutsReady;
const teacherSaleReady=(a,s,label)=>teacherPayoutReady(a)&&classMerchantReady(a,s.merchantModel,label);
async function assertCurrentSeller(db,a,p,s){if(!classNewSaleModelMatches(p,s)||!teacherSaleReady(a,s,p.seller_label)||s.merchantModel==='teacher'&&p.seller_label!==await approvedSellerLabel(db,p.teacher_id))fail(409,'This teacher cannot accept paid bookings yet.');}
async function verifiedTaxRecipient(stripe,row,s){
 if(!row?.account_id||!s.countries.includes(row.country))fail(409,'Complete payment onboarding first.');
 let a;try{a=await recipientReady(stripe,row.account_id);}catch(e){if(e.status===409)throw e;fail(503,'Teacher payout account cannot be verified.');}
 if(a.id!==row.account_id||a.identity?.country?.toUpperCase()!==row.country)fail(409,'Teacher payout account does not match its saved identity.');
 return a;
}
async function teacherTaxSnapshot(stripe,row,s,{requireTransfers=false,sellerLabel=null}={}){
 const a=await verifiedTaxRecipient(stripe,row,s);
 const merchantReady=classMerchantReady(a,s.merchantModel,sellerLabel);
 if(requireTransfers&&(!teacherPayoutReady(a)||!merchantReady))fail(409,'Complete payment and seller verification first.');
 return {...await readTeacherTaxSnapshot(stripe,{accountId:row.account_id,mode:s.mode,taxCode:s.taxCode,merchantReview:s.merchantModel==='teacher'?{...classMerchantReview(a,s.merchantModel),sellerLabel}:null}),...classPayoutCapabilities(a),merchantReady};
}
async function assertLiveTeacherTaxReview(db,stripe,teacherId,accountId,s){
 const row=(await db.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[teacherId])).rows[0];
 if(!row||row.account_id!==accountId||!await approvedTeacher(db,teacherId)||!teacherReviewRecorded(row,s.mode))fail(409,'This teacher needs an individual tax review before accepting paid bookings.');
 const snapshot=await teacherTaxSnapshot(stripe,row,s,{requireTransfers:true,sellerLabel:s.merchantModel==='teacher'?await approvedSellerLabel(db,teacherId):null});
 if(!teacherReviewCurrent(row,snapshot))fail(409,'This teacher needs a new tax review before accepting paid bookings.');
}
async function closeUnpaidTeacherTaxQuotes(c,teacherId,mode){
 const expired=(await c.query("UPDATE class_payments SET state='expired',next_retry_at=now(),updated_at=now() WHERE teacher_id=$1 AND mode=$2 AND tax_liability='account' AND state='pending' RETURNING booking_id",[teacherId,mode])).rows;
 for(const p of expired)await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1,updated_at=now() WHERE id=$1 AND status='requested'",[p.booking_id]);
}
async function teacherTaxAudit(c,id,actor,action,mode,fingerprint,basis,note=null){await c.query('INSERT INTO class_teacher_tax_audit(teacher_id,actor_id,action,mode,fingerprint,basis,note) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,actor,action,mode,fingerprint,basis,note]);}
function stripeURL(value){let u;try{u=new URL(value)}catch{}if(!u||u.protocol!=='https:'||u.username||u.password||!['checkout.stripe.com','connect.stripe.com','dashboard.stripe.com'].includes(u.hostname))fail(503,'Invalid payment destination.');return u.href;}
export async function handleClassPayments({route,req,res,pool,required,json,send,limited,stripe}){
 if(!route.startsWith('/api/class-payments'))return false;
 const user=await required(req),s=classPaymentSettings(),path=route.slice('/api/class-payments'.length);
 if(path==='/policy'&&req.method==='GET'){send(res,200,{...classPaymentPolicy,enabled:s.enabled,servicingEnabled:s.servicingEnabled,countries:s.countries,taxReviewEnabled:s.onboardingEnabled&&s.taxLiability==='account'&&s.taxConfigured});return true;}
 if(path==='/teacher'&&req.method==='GET'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');
  const profile=(await pool.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];
  const totals=(await pool.query("SELECT count(*)::int AS payments,COALESCE(sum(teacher_minor) FILTER(WHERE state='transferred'),0)::int AS transferred,COALESCE(sum(teacher_minor) FILTER(WHERE state='paid' AND NOT disputed AND refunded_minor=0),0)::int AS awaiting_completion,COALESCE(sum(tax_minor) FILTER(WHERE state='transferred' AND tax_liability='account'),0)::int AS tax_transferred FROM class_payments WHERE teacher_id=$1 AND mode=$2",[user.id,s.mode||'test'])).rows[0];
  const approved=await approvedTeacher(pool,user.id);
  const taxSetup=s.taxLiability==='account'&&s.onboardingEnabled&&approved?{publishableKey:teacherTaxPublishableKey(s),statementVersion:teacherTaxStatementVersion,reviewRecorded:teacherReviewRecorded(profile,s.mode)}:null;
  send(res,200,{enabled:s.enabled,onboardingEnabled:s.onboardingEnabled,policy:classPaymentPolicy,countries:s.countries,taxSetup,draftAllowed:approved&&s.onboardingEnabled&&!s.enabled,draft:profile?.draft_policy_accepted_at?{price25:profile.draft_price25,price50:profile.draft_price50,policyVersion:profile.draft_policy_version,acceptedAt:profile.draft_policy_accepted_at,revision:profile.draft_revision}:{price25:0,price50:0,revision:0},profile:profile?{price25:profile.price25,price50:profile.price50,enabled:profile.enabled,country:profile.country,connected:!!profile.account_id,transfersActive:profile.transfers_active}:null,totals});return true;
 }
 const onboardingAction=req.method==='POST'&&['/teacher/onboarding','/teacher/refresh','/teacher/dashboard'].includes(path);
 const priceDraftAction=path==='/teacher/price-draft'&&req.method==='PUT'&&s.onboardingEnabled&&!s.enabled;
 const teacherTaxAction=req.method==='POST'&&['/teacher/tax-status','/teacher/tax-session','/teacher/tax-statement','/teacher/tax-changed'].includes(path);
 const adminTaxAction=path==='/admin/teacher-tax'&&req.method==='GET'||/^\/admin\/teacher-tax\/[a-f0-9-]{36}\/(status|approve|revoke)$/.test(path)&&req.method==='POST';
 const taxReviewEnabled=s.onboardingEnabled&&s.taxLiability==='account'&&s.taxConfigured;
 const serviceAction=(path==='/admin'&&req.method==='GET')||req.method==='POST'&&(/^[\/]admin[\/][a-f0-9-]{36}[\/](refund|release)$/.test(path)||/^[\/]bookings[\/][a-f0-9-]{36}[\/]refresh$/.test(path));
 if(serviceAction&&!s.servicingEnabled)fail(503,'Existing class payment servicing is not configured for this environment.');
 if((teacherTaxAction||adminTaxAction)&&!taxReviewEnabled)fail(503,'Teacher tax review is not enabled for this environment.');
 if(!s.enabled&&!(s.onboardingEnabled&&onboardingAction)&&!(taxReviewEnabled&&(teacherTaxAction||adminTaxAction))&&!priceDraftAction&&!(serviceAction&&s.servicingEnabled))fail(503,'Class payments are not enabled for this environment.');
 stripe??=classStripe();limited(req,'class-payments',30);
 if(path==='/teacher/price-draft'&&req.method==='PUT'){
  if(!priceDraftAction)fail(409,'Price drafts are available only before paid bookings open.');
  if(user.role!=='teacher')fail(403,'Teacher account required.');const d=await json(req);
  try{classQuote(d.price25,0);classQuote(d.price50,0);}catch{fail(400,'Set a USD lesson price from 1.00 to 1,000.00.');}
  if(d.accepted!==true||d.policyVersion!==classPaymentPolicy.version||!Number.isSafeInteger(d.revision)||d.revision<0||d.enabled===true)fail(400,'Review and accept the current class payment policy for this draft.');
  const revision=await transaction(pool,async c=>{
   await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);if(!await approvedTeacher(c,user.id))fail(403,'An approved teacher profile is required.');
   const row=(await c.query('SELECT draft_revision FROM class_teacher_payments WHERE teacher_id=$1 FOR UPDATE',[user.id])).rows[0];
   if((row?.draft_revision||0)!==d.revision)fail(409,'This price draft changed. Refresh it before saving.');const next=d.revision+1;
   await c.query('INSERT INTO class_teacher_payments(teacher_id,draft_price25,draft_price50,draft_policy_version,draft_policy_accepted_at,draft_revision) VALUES($1,$2,$3,$4,now(),$5) ON CONFLICT (teacher_id) DO UPDATE SET draft_price25=EXCLUDED.draft_price25,draft_price50=EXCLUDED.draft_price50,draft_policy_version=EXCLUDED.draft_policy_version,draft_policy_accepted_at=EXCLUDED.draft_policy_accepted_at,draft_revision=EXCLUDED.draft_revision,updated_at=now()',[user.id,d.price25,d.price50,d.policyVersion,next]);
   await c.query('INSERT INTO class_teacher_price_draft_audit(teacher_id,revision,price25,price50,policy_version) VALUES($1,$2,$3,$4,$5)',[user.id,next,d.price25,d.price50,d.policyVersion]);return next;
  });send(res,200,{saved:true,revision});return true;
 }
 if(teacherTaxAction){
  if(user.role!=='teacher'||!await approvedTeacher(pool,user.id))fail(403,'An approved teacher profile is required.');
  if(path==='/teacher/tax-session'){
   const row=(await pool.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];
   if(!teacherTaxPublishableKey(s))fail(503,'Stripe Tax setup is not configured yet.');await verifiedTaxRecipient(stripe,row,s);
   let session;try{session=await stripe.accountSessions.create({account:row.account_id,components:{tax_settings:{enabled:true},tax_registrations:{enabled:true}}});}catch{fail(503,'Stripe Tax setup could not be opened. Check Account Sessions access.');}
   if(session.account!==row.account_id||session.livemode!==(s.mode==='live')||typeof session.client_secret!=='string'||!session.client_secret||session.components?.tax_settings?.enabled!==true||session.components?.tax_registrations?.enabled!==true||Object.entries(session.components||{}).some(([key,component])=>!['tax_settings','tax_registrations'].includes(key)&&component?.enabled))fail(503,'Stripe Tax session did not match the requested account and scope.');
   res.setHeader?.('Cache-Control','no-store');send(res,200,{clientSecret:session.client_secret});return true;
  }
  const d=await json(req);
  const result=await transaction(pool,async c=>{
   await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);if(!await approvedTeacher(c,user.id))fail(403,'An approved teacher profile is required.');
   const row=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1 FOR UPDATE',[user.id])).rows[0];
   if(!row?.account_id)fail(409,'Complete payment onboarding first.');
   if(path==='/teacher/tax-changed'){
    if(row.tax_reviewed||row.tax_statement_fingerprint){await c.query('UPDATE class_teacher_payments SET tax_reviewed=false,tax_statement_fingerprint=NULL,tax_review_fingerprint=NULL,updated_at=now() WHERE teacher_id=$1',[user.id]);await teacherTaxAudit(c,user.id,user.id,'revoke',s.mode,row.tax_review_fingerprint,row.tax_statement_basis,'Teacher reported Stripe Tax changes.');await closeUnpaidTeacherTaxQuotes(c,user.id,s.mode);}
    return {changed:true};
   }
   const snapshot=await teacherTaxSnapshot(stripe,row,s,{sellerLabel:s.merchantModel==='teacher'?await approvedSellerLabel(c,user.id):null});
   if(path==='/teacher/tax-status')return teacherTaxReviewView(row,snapshot);
   if(d.accepted!==true||d.version!==teacherTaxStatementVersion||d.fingerprint!==snapshot.fingerprint||!validTaxBasis(d.basis,snapshot))fail(409,'Review the current Stripe Tax information and confirm your applicable registrations.');
   const unchanged=teacherStatementCurrent(row,snapshot)&&row.tax_statement_basis===d.basis;
   await c.query('UPDATE class_teacher_payments SET tax_statement_at=now(),tax_statement_version=$2,tax_statement_basis=$3,tax_statement_fingerprint=$4,tax_reviewed=tax_reviewed AND $5,tax_statement_mode=$6,updated_at=now() WHERE teacher_id=$1',[user.id,teacherTaxStatementVersion,d.basis,snapshot.fingerprint,unchanged,s.mode]);
   await teacherTaxAudit(c,user.id,user.id,'statement',s.mode,snapshot.fingerprint,d.basis);
   if(!unchanged&&row.tax_reviewed){await teacherTaxAudit(c,user.id,user.id,'revoke',s.mode,row.tax_review_fingerprint,row.tax_statement_basis,'Teacher statement changed; previous review revoked.');await closeUnpaidTeacherTaxQuotes(c,user.id,s.mode);}
   return {saved:true};
  });send(res,200,result);return true;
 }
 if(adminTaxAction){
  if(!isPlatformOwner(user))fail(403,'Platform owner only.');
  if(path==='/admin/teacher-tax'){
   const rows=(await pool.query("SELECT p.user_id AS teacher_id,u.name,t.account_id,t.country,t.transfers_active,t.price25,t.price50,t.enabled,t.policy_version,t.draft_price25,t.draft_price50,t.draft_policy_version,t.draft_policy_accepted_at,t.tax_statement_at,t.tax_statement_basis,t.tax_reviewed_at,t.tax_reviewed_by,t.tax_reviewed,t.tax_statement_version,t.tax_statement_fingerprint,t.tax_review_fingerprint,t.tax_statement_mode,t.tax_review_mode FROM teacher_profiles p JOIN users u ON u.id=p.user_id LEFT JOIN class_teacher_payments t ON t.teacher_id=p.user_id WHERE p.status='approved' ORDER BY p.user_id")).rows;
   send(res,200,{teachers:rows.map(r=>({teacherId:r.teacher_id,name:r.name,connected:!!r.account_id,country:r.country,transfersActive:!!r.transfers_active,price25:r.price25||0,price50:r.price50||0,policyAccepted:r.policy_version===classPaymentPolicy.version,draftPrice25:r.draft_price25||0,draftPrice50:r.draft_price50||0,draftPolicyAccepted:r.draft_policy_version===classPaymentPolicy.version&&!!r.draft_policy_accepted_at,draftAt:r.draft_policy_accepted_at||null,enabled:!!r.enabled,statementAt:r.tax_statement_at||null,statementBasis:r.tax_statement_basis||null,reviewedAt:r.tax_reviewed_at||null,reviewRecorded:teacherReviewRecorded(r,s.mode)}))});return true;
  }
  const [,id,action]=path.match(/^\/admin\/teacher-tax\/([a-f0-9-]{36})\/(status|approve|revoke)$/);if(!uid.test(id))fail(404,'Teacher not found.');const d=await json(req);
  const result=await transaction(pool,async c=>{
   await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[id]);const row=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1 FOR UPDATE',[id])).rows[0];if(!row?.account_id)fail(409,'Complete payment onboarding first.');
   if(action==='revoke'){
    const note=validateReviewNote(d.note);await c.query('UPDATE class_teacher_payments SET tax_reviewed=false,tax_review_fingerprint=NULL,updated_at=now() WHERE teacher_id=$1',[id]);await teacherTaxAudit(c,id,user.id,'revoke',s.mode,row.tax_review_fingerprint,row.tax_statement_basis,note);await closeUnpaidTeacherTaxQuotes(c,id,s.mode);return {revoked:true};
   }
   if(!await approvedTeacher(c,id))fail(403,'An approved teacher profile is required.');const snapshot=await teacherTaxSnapshot(stripe,row,s,{requireTransfers:action==='approve',sellerLabel:s.merchantModel==='teacher'?await approvedSellerLabel(c,id):null});
   if(action==='status'){
    const recent=(await c.query("SELECT actor_id,action,note,created_at FROM class_teacher_tax_audit WHERE teacher_id=$1 AND mode=$2 AND action IN ('approve','revoke') ORDER BY created_at DESC LIMIT 1",[id,s.mode])).rows[0];
    const view=teacherTaxReviewView(row,snapshot),validPrice=(n)=>Number.isSafeInteger(n)&&n>=100&&n<=100000;
    const draftReady=row.draft_policy_version===classPaymentPolicy.version&&!!row.draft_policy_accepted_at&&validPrice(row.draft_price25)&&validPrice(row.draft_price50);
    const currentPriceReady=row.enabled&&row.policy_version===classPaymentPolicy.version&&validPrice(row.price25)&&validPrice(row.price50);
    return {...view,priceConsentReady:!!(draftReady||currentPriceReady),eligibleForFinalReview:view.reviewCurrent&&snapshot.payoutsReady&&snapshot.merchantReady&&!!(draftReady||currentPriceReady),latestReviewAction:recent?{actorId:recent.actor_id,action:recent.action,note:recent.note,createdAt:recent.created_at}:null};
   }
   const note=validateReviewNote(d.note);if(d.confirmed!==true||d.fingerprint!==snapshot.fingerprint||!teacherStatementCurrent(row,snapshot))fail(409,'The teacher statement or Stripe Tax information changed. Check it again before approval.');
   await c.query('UPDATE class_teacher_payments SET tax_reviewed=true,tax_reviewed_at=now(),tax_reviewed_by=$2,tax_review_fingerprint=$3,tax_review_mode=$4,updated_at=now() WHERE teacher_id=$1',[id,user.id,snapshot.fingerprint,s.mode]);await teacherTaxAudit(c,id,user.id,'approve',s.mode,snapshot.fingerprint,row.tax_statement_basis,note);return {approved:true};
  });send(res,200,result);return true;
 }
 if(path==='/teacher'&&req.method==='PUT'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const d=await json(req);classQuote(d.price25,0);classQuote(d.price50,0);
  if(d.policyVersion!==classPaymentPolicy.version||typeof d.enabled!=='boolean')fail(400,'Accept the teacher payment policy.');
  await transaction(pool,async c=>{await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);if(!await approvedTeacher(c,user.id))fail(403,'An approved teacher profile is required.');
   if(d.enabled){const p=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(!p?.account_id)fail(409,'Complete payment onboarding first.');const a=await recipientReady(stripe,p.account_id),label=s.merchantModel==='teacher'?await approvedSellerLabel(c,user.id):null;if(a.id!==p.account_id||!teacherSaleReady(a,s,label)||a.identity?.country?.toUpperCase()!==p.country||!s.countries.includes(p.country))fail(409,'Complete payment and seller verification first.');if(s.mode==='live'&&s.taxLiability==='account')await assertLiveTeacherTaxReview(c,stripe,user.id,p.account_id,s);await c.query('UPDATE class_teacher_payments SET transfers_active=true,merchant_ready=$2,merchant_seller_label=$3 WHERE teacher_id=$1',[user.id,s.merchantModel==='teacher',label]);}
   await c.query('INSERT INTO class_teacher_payments(teacher_id,price25,price50,enabled,policy_version) VALUES($1,$2,$3,$4,$5) ON CONFLICT(teacher_id) DO UPDATE SET price25=EXCLUDED.price25,price50=EXCLUDED.price50,enabled=EXCLUDED.enabled,policy_version=EXCLUDED.policy_version,updated_at=now()',[user.id,d.price25,d.price50,d.enabled,d.policyVersion]);
  });send(res,200,{saved:true});return true;
 }
 if(path==='/teacher/onboarding'&&req.method==='POST'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const d=await json(req);if(!s.countries.includes(d.country))fail(400,'Teacher payouts are not supported in this country yet.');
  const account=await transaction(pool,async c=>{await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);if(!await approvedTeacher(c,user.id))fail(403,'An approved teacher profile is required.');
   const p=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(p?.account_id){if(p.country!==d.country)fail(409,'The connected account country cannot be changed here.');if(s.merchantModel==='teacher'){const a=await recipientReady(stripe,p.account_id),label=await approvedSellerLabel(c,user.id);if(a.id!==p.account_id||a.identity?.country?.toUpperCase()!==p.country||!a.applied_configurations?.includes('merchant')||!a.applied_configurations?.includes('recipient')||classSellerLabel(a.display_name)!==label)fail(409,'Existing Stripe account needs seller configuration review; contact Support.');}return p.account_id;}
   const person=(await c.query('SELECT name,email FROM users WHERE id=$1',[user.id])).rows[0];
   const label=s.merchantModel==='teacher'?await approvedSellerLabel(c,user.id):person.name;
   const a=await stripe.v2.core.accounts.create({contact_email:person.email,display_name:label,dashboard:'express',identity:{country:d.country.toLowerCase()},defaults:{responsibilities:{fees_collector:'application',losses_collector:'application'}},configuration:{recipient:{capabilities:{stripe_balance:{stripe_transfers:{requested:true}}}},...(s.merchantModel==='teacher'?{merchant:{capabilities:{card_payments:{requested:true}}}}:{})}},{idempotencyKey:'class-teacher-'+user.id});
   if(a.livemode!==(s.mode==='live')||s.merchantModel==='teacher'&&(!a.applied_configurations?.includes('merchant')||!a.applied_configurations?.includes('recipient')))fail(503,'Stripe teacher account did not match the requested configuration.');
   await c.query('INSERT INTO class_teacher_payments(teacher_id,account_id,country) VALUES($1,$2,$3) ON CONFLICT(teacher_id) DO UPDATE SET account_id=EXCLUDED.account_id,country=EXCLUDED.country',[user.id,a.id,d.country]);return a.id;
  });
  const link=await stripe.v2.core.accountLinks.create({account,use_case:{type:'account_onboarding',account_onboarding:{refresh_url:s.base+'/?class_payment=onboarding',return_url:s.base+'/?class_payment=return'}}});
  send(res,200,{url:stripeURL(link.url)});return true;
 }
 if(path==='/teacher/refresh'&&req.method==='POST'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const result=await transaction(pool,async c=>{await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);const p=(await c.query('SELECT * FROM class_teacher_payments WHERE teacher_id=$1 FOR UPDATE',[user.id])).rows[0];if(!p?.account_id)fail(409,'Complete payment onboarding first.');
   const a=await recipientReady(stripe,p.account_id),label=s.merchantModel==='teacher'?await approvedSellerLabel(c,user.id):null,correct=a.id===p.account_id&&a.identity?.country?.toUpperCase()===p.country&&s.countries.includes(p.country),active=correct&&teacherPayoutReady(a),merchantReady=correct&&s.merchantModel==='teacher'&&classMerchantReady(a,s.merchantModel,label);await c.query('UPDATE class_teacher_payments SET transfers_active=$2,merchant_ready=$3,merchant_seller_label=$4,updated_at=now() WHERE teacher_id=$1',[user.id,active,merchantReady,merchantReady?label:null]);return {active:active&&(s.merchantModel!=='teacher'||merchantReady),merchantReady};});send(res,200,result);return true;
 }
 if(path==='/teacher/dashboard'&&req.method==='POST'){
  if(user.role!=='teacher')fail(403,'Teacher account required.');const p=(await pool.query('SELECT account_id FROM class_teacher_payments WHERE teacher_id=$1',[user.id])).rows[0];if(!p?.account_id)fail(409,'Complete payment onboarding first.');const link=await stripe.v2.core.accountLinks.create({account:p.account_id,use_case:{type:'account_dashboard',account_dashboard:{refresh_url:s.base+'/?class_payment=dashboard'}}});send(res,200,{url:stripeURL(link.url)});return true;
 }
 const refresh=path.match(/^\/bookings\/([a-f0-9-]{36})\/refresh$/);
 if(refresh&&req.method==='POST'){
  const p=(await pool.query('SELECT * FROM class_payments WHERE booking_id=$1 AND (learner_id=$2 OR teacher_id=$2) AND mode=$3',[refresh[1],user.id,s.mode])).rows[0];if(!p)fail(404,'Payment not found.');
  if(p.session_id)await reconcileClassSession(pool,p.session_id,{stripe});send(res,200,{refreshed:true});return true;
 }
 const checkout=path.match(/^\/bookings\/([a-f0-9-]{36})\/checkout$/);
 if(checkout&&req.method==='POST'){
  if(user.role!=='learner')fail(403,'Learner account required.');const d=await json(req);
  const result=await transaction(pool,async c=>{const p=(await c.query('SELECT * FROM class_payments WHERE booking_id=$1 AND learner_id=$2 FOR UPDATE',[checkout[1],user.id])).rows[0];if(!p)fail(404,'Payment not found.');
   if(p.state!=='pending'||p.mode!==s.mode||!classNewSaleModelMatches(p,s)||Date.parse(p.hold_until)<Date.now()+(p.session_id?0:30*60000)||d.amountMinor!==p.amount_minor||d.policyVersion!==p.policy_version)fail(409,'This quote expired or changed. Please choose the class again.');
   const a=await recipientReady(stripe,p.account_id);if(a.id!==p.account_id||!teacherPayoutReady(a)||!s.countries.includes(a.identity?.country?.toUpperCase()))fail(409,'This teacher cannot accept paid bookings yet.');
   await assertCurrentSeller(c,a,p,s);
   if(p.mode==='live'&&p.tax_liability==='account')await assertLiveTeacherTaxReview(c,stripe,p.teacher_id,p.account_id,s);
    if(p.session_id){const session=await stripe.checkout.sessions.retrieve(p.session_id,recordedClassMerchant(p)==='teacher'?{expand:['payment_intent']}:{});verifyOpenClassCheckout(p,session,s);return {url:stripeURL(session.url)};}
   await verifyTeacherClassTax(stripe,p);
   const merchant=classMerchantCheckout(p);
   const session=await stripe.checkout.sessions.create({mode:'payment',...classTaxCheckout(p),managed_payments:{enabled:false},integration_identifier:'continuum_classes_qmzrxpht',client_reference_id:p.id,metadata:merchant.metadata,line_items:[{quantity:1,price_data:{currency:p.currency,unit_amount:p.amount_minor,...(p.tax_mode==='stripe_exclusive'?{tax_behavior:'exclusive'}:{}),product_data:{name:merchant.productName,...(p.tax_mode==='stripe_exclusive'?{tax_code:p.tax_code}:{})}}}],payment_intent_data:merchant.paymentIntentData,...(recordedClassMerchant(p)==='teacher'?{expand:['payment_intent']}:{}),expires_at:Math.floor(Date.parse(p.hold_until)/1000),success_url:s.base+'/?class_payment=return',cancel_url:s.base+'/?class_payment=cancel',consent_collection:{terms_of_service:'required'},custom_text:{terms_of_service_acceptance:{message:merchant.sellerDisclosure+'I agree to the [Continuum Class Payment Policy]('+s.base+'/class-payment-policy): full refund for learner cancellation at least 12 hours before class or any teacher cancellation. Late learner cancellations/no-shows have no automatic refund.'}}},{idempotencyKey:'class-checkout-'+p.id});
   if(session.livemode!==(s.mode==='live'))fail(503,'Payment mode mismatch.');if(recordedClassMerchant(p)==='teacher')verifyOpenClassCheckout(p,session,s);await c.query('UPDATE class_payments SET session_id=$2,updated_at=now() WHERE id=$1',[p.id,session.id]);return {url:stripeURL(session.url)};
  });send(res,200,result);return true;
 }
 if(path==='/admin'&&req.method==='GET'){
  if(!isPlatformOwner(user))fail(403,'Platform owner only.');const rows=(await pool.query('SELECT id,booking_id,teacher_id,amount_minor,tax_minor,total_minor,tax_mode,tax_liability,teacher_minor,currency,state,refunded_minor,refund_id,refund_status,disputed,refund_required,transfer_id,transfer_amount_minor,transfer_currency,settlement_transaction_id FROM class_payments WHERE mode=$1 ORDER BY created_at DESC LIMIT 100',[s.mode])).rows;send(res,200,{payments:rows});return true;
 }
 const action=path.match(/^\/admin\/([a-f0-9-]{36})\/(refund|release)$/);
 if(action&&req.method==='POST'){
  if(!isPlatformOwner(user))fail(403,'Platform owner only.');if(!uid.test(action[1]))fail(404,'Payment not found.');
  if(action[2]==='refund'){
   const result=await transaction(pool,async c=>{
    const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 AND mode=$2 FOR UPDATE',[action[1],s.mode])).rows[0];
    if(!p?.payment_intent||!p.charge_id||!p.session_id)fail(409,'No settled payment to refund.');
    const total=collectedClassAmount(p);
    if(p.state==='refunded'&&p.refunded_minor===total)return {queued:false,alreadyRefunded:true};
    if(!['paid','transferred','refund_pending'].includes(p.state)||p.disputed||p.refunded_minor>=total)fail(409,'This payment needs review before refund.');
    if(p.state==='refund_pending'&&p.refund_required)return {queued:true,alreadyQueued:true};
    if(p.state==='refund_pending'&&p.refund_status!=='succeeded')fail(409,'This payment needs review before refund.');
    const pi=await stripe.paymentIntents.retrieve(p.payment_intent,{expand:['latest_charge']});const charge=pi?.latest_charge;
    assertClassMerchantObject(p,pi);assertClassMerchantMetadata(p,pi?.metadata);assertClassMerchantObject(p,charge);
    if(pi?.id!==p.payment_intent||pi.livemode!==(s.mode==='live')||pi.status!=='succeeded'||pi.amount_received!==total||pi.currency!==p.currency||pi.metadata?.classPayment!==p.id||!charge?.paid||charge.id!==p.charge_id||sid(charge.payment_intent)!==p.payment_intent||charge.amount!==total||charge.currency!==p.currency||charge.livemode!==(s.mode==='live')||charge.disputed)fail(409,'This payment needs review before refund.');
    await c.query("UPDATE class_payments SET refund_required=true,state='refund_pending',next_retry_at=now(),updated_at=now() WHERE id=$1",[p.id]);await c.query('INSERT INTO class_payment_audit(payment_id,actor_id,action) VALUES($1,$2,$3)',[p.id,user.id,'owner_refund']);return {queued:true};
   });send(res,200,result);return true;
  }
  await releaseClassPayment(pool,action[1],user.id,{stripe});send(res,200,{released:true});return true;
 }
 fail(404,'Payment action not found.');
}

function verifyRecordedClassSession(p,session,s){
 assertClassMerchantMetadata(p,session?.metadata);
 if(p.mode!==s.mode||session.livemode!==(p.mode==='live')||session.mode!=='payment'||session.client_reference_id!==p.id||session.metadata?.classPayment!==p.id||session.currency!==p.currency||p.session_id&&p.session_id!==session.id)fail(422,'Class payment does not match its quote.');
}
function verifyOpenClassCheckout(p,session,s){
 if(!session)fail(422,'Class payment does not match its quote.');
 verifyRecordedClassSession(p,session,s);
 if(recordedClassMerchant(p)==='teacher'&&session.payment_intent){assertClassMerchantObject(p,session.payment_intent);assertClassMerchantMetadata(p,session.payment_intent?.metadata);}
 if(session.status!=='open'||session.payment_status!=='unpaid')fail(409,'Refresh the class payment status.');
 if(session.amount_subtotal!==p.amount_minor)fail(422,'Class payment does not match its quote.');
 if(p.tax_mode==='stripe_exclusive'){
  const received=session.automatic_tax?.liability;
  if(session.automatic_tax?.enabled!==true||received?.type!==p.tax_liability||p.tax_liability==='account'&&sid(received?.account)!==p.account_id)fail(422,'Class teacher tax account does not match its quote.');
 }else if(session.amount_total!==p.amount_minor)fail(422,'Class payment does not match its quote.');
}
export async function reconcileClassSession(pool,sessionId,{stripe}={}){
 const s=classPaymentSettings();if(!s.servicingEnabled)fail(503,'Existing class payment servicing is not configured for this environment.');stripe??=classStripe();
 const session=await stripe.checkout.sessions.retrieve(sessionId,{expand:['payment_intent.latest_charge']});
 if(!uid.test(session.metadata?.classPayment||''))return {ignored:true};
 const first=(await pool.query('SELECT * FROM class_payments WHERE id=$1',[session.metadata.classPayment])).rows[0];if(!first)return {ignored:true};
 return transaction(pool,async c=>{
  await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[first.teacher_id,first.learner_id]]);
  const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[first.id])).rows[0];
  verifyRecordedClassSession(p,session,s);
  if(session.payment_status!=='paid'){
   if(session.status==='expired'&&['pending','expired'].includes(p.state)){await c.query("UPDATE class_payments SET state='expired',checkout_closed=true,updated_at=now() WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1,updated_at=now() WHERE id=$1 AND status='requested'",[p.booking_id]);}
   return {paid:false};
  }
  const totals=verifiedClassTotal(p,session);
  const pi=session.payment_intent,charge=pi?.latest_charge;
  assertClassMerchantObject(p,pi);assertClassMerchantMetadata(p,pi?.metadata);
  if(pi?.status!=='succeeded'||pi.amount_received!==totals.total||pi.currency!==p.currency||pi.metadata?.classPayment!==p.id||!charge?.id||charge.amount!==totals.total||charge.currency!==p.currency||charge.livemode!==session.livemode)fail(422,'Class payment is not settled.');
  await c.query('UPDATE class_payments SET tax_minor=$2,total_minor=$3 WHERE id=$1',[p.id,totals.tax,totals.total]);
  p.tax_minor=totals.tax;p.total_minor=totals.total;
  if(!pi.id||pi.livemode!==session.livemode||p.payment_intent&&p.payment_intent!==pi.id||p.charge_id&&p.charge_id!==charge.id)fail(422,'Class payment is not settled.');
  const firstSettlement=!p.payment_intent;
  p.payment_intent=pi.id;p.charge_id=charge.id;
  verifySettlementCharge(p,charge);
  await c.query('UPDATE class_payments SET session_id=$2,payment_intent=$3,charge_id=$4,checkout_closed=true,updated_at=now() WHERE id=$1',[p.id,session.id,pi.id,charge.id]);
  // A refund notice may have arrived before the payment intent was linked.
  if(charge.amount_refunded||charge.disputed||p.state==='refund_pending'&&!p.refund_required||
     firstSettlement&&(await classRefundReceipts(stripe,p)).length){
   await recordClassRefundNotice(c,stripe,p,charge);
   return {paid:false};
  }
  if(['paid','transferred','refund_pending','refunded','disputed'].includes(p.state))return {paid:p.state==='paid'||p.state==='transferred'};
  const b=(await c.query('SELECT * FROM class_bookings WHERE id=$1 FOR UPDATE',[p.booking_id])).rows[0];
  let taxReviewValid=true;
  if(p.state==='pending'&&p.mode==='live'&&p.tax_liability==='account'){
   try{await assertLiveTeacherTaxReview(c,stripe,p.teacher_id,p.account_id,{...s,merchantModel:recordedClassMerchant(p)});}catch(e){if(e.status!==409&&e.status!==403)throw e;taxReviewValid=false;}
  }
  const available=(await c.query(`SELECT 1 FROM class_availability a JOIN teacher_links l ON l.teacher_id=a.teacher_id AND l.learner_id=$2 WHERE a.id=$1 AND a.active AND $3=ANY(l.languages) AND NOT EXISTS(SELECT 1 FROM class_time_off o WHERE o.teacher_id=a.teacher_id AND o.starts_at<$5 AND o.ends_at>$4)`,[b.slot_id,b.learner_id,b.language,b.starts_at,b.ends_at])).rows.length>0;
  const overlap=(await c.query(`SELECT 1 FROM class_bookings b LEFT JOIN class_payments p ON p.booking_id=b.id WHERE (b.teacher_id=$1 OR b.learner_id=$2) AND b.id<>$3 AND b.starts_at<$5 AND b.ends_at>$4 AND (b.status='confirmed' OR b.status='requested' AND p.state='pending' AND p.hold_until>now()) LIMIT 1`,[b.teacher_id,b.learner_id,b.id,b.starts_at,b.ends_at])).rows.length>0;
  if(p.state!=='pending'||!classNewSaleModelMatches(p,s)||!taxReviewValid||Date.parse(p.hold_until)<=Date.now()||b.status!=='requested'||Date.parse(b.starts_at)<=Date.now()+300000||!available||overlap){await c.query("UPDATE class_payments SET state='refund_pending',refund_required=true WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1 WHERE id=$1 AND status='requested'",[b.id]);return {refundPending:true};}
  await c.query("UPDATE class_payments SET state='paid',updated_at=now() WHERE id=$1",[p.id]);
  await c.query("UPDATE class_bookings SET status='confirmed',meeting_url=$2,revision=revision+1,updated_at=now() WHERE id=$1",[b.id,'https://meet.jit.si/Continuum-'+randomUUID()]);
  await c.query("INSERT INTO class_events(thread_id,booking_id,actor_id,kind,detail) VALUES($1,$2,$3,'payment_confirmed','{}')",[b.thread_id,b.id,b.learner_id]);
  await c.query("INSERT INTO class_messages(thread_id,author_id,kind,body) VALUES($1,$2,'update','Payment verified. Your class is confirmed.')",[b.thread_id,b.learner_id]);
  return {paid:true};
 });
}
function verifySettlementCharge(p,charge){
 assertClassMerchantObject(p,charge);
 if(!p.payment_intent||!p.charge_id||charge?.id!==p.charge_id||!charge.paid||
    sid(charge.payment_intent)!==p.payment_intent||charge.livemode!==(p.mode==='live')||
    charge.amount!==collectedClassAmount(p)||charge.currency!==p.currency||
    !Number.isSafeInteger(charge.amount_refunded)||charge.amount_refunded<0||charge.amount_refunded>charge.amount)
  fail(422,'Class charge mismatch.');
}
async function externalRefundSummary(stripe,p,charge){
 const receipts=await classRefundReceipts(stripe,p);
 if(!receipts.length)refundMismatch();
 let settled=0,active=0,issue=null;
 for(const r of receipts){
  if(r.status==='succeeded')settled+=r.amount;
  else if(r.status==='pending'||r.status==='requires_action')active+=r.amount;
  else if(r.status==='failed'||r.status==='canceled')issue=r.status;
  else refundMismatch();
 }
 // Pending amounts can be included in the charge aggregate. Only verified
 // successes count, and aggregate/list disagreements must be rechecked.
 if(settled+active>charge.amount||charge.amount_refunded<settled||charge.amount_refunded>settled+active)refundMismatch();
 const complete=settled===charge.amount;
 return {settled,status:complete?'succeeded':active?'pending':issue||'succeeded',complete};
}
async function recordClassRefundNotice(c,stripe,p,charge,{retry=false}={}){
 verifySettlementCharge(p,charge);
 if(p.disputed||charge.disputed){
  await c.query("UPDATE class_payments SET disputed=true,state='disputed',updated_at=now() WHERE id=$1",[p.id]);
 }else if(p.refund_required){
  // An already-authorized refund has its own recovery worker and receipt ID.
  await c.query("UPDATE class_payments SET state='refund_pending',updated_at=now() WHERE id=$1",[p.id]);
 }else{
  let summary;
  try{summary=await externalRefundSummary(stripe,p,charge);}
  catch(e){
   // Commit a protective hold even if the first provider read fails. Subsequent
   // failures use the maintenance worker's bounded retry backoff.
   if(retry)throw e;
   summary={settled:p.refunded_minor,status:'pending',complete:false};
  }
  await c.query(`UPDATE class_payments SET state=$2,refunded_minor=$3,refund_status=$4,
   next_retry_at=CASE WHEN $4='succeeded' OR transfer_id IS NOT NULL AND NOT transfer_reversed AND $3>0 THEN now()
    ELSE now()+interval '1 minute' END,updated_at=now() WHERE id=$1`,
   [p.id,summary.complete?'refunded':'refund_pending',summary.settled,summary.status]);
 }
 await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1,updated_at=now() WHERE id=$1 AND status IN ('confirmed','requested')",[p.booking_id]);
}
async function reconcileClassCharge(pool,chargeId,stripe,refundNotice=false){
 const charge=await stripe.charges.retrieve(chargeId),s=classPaymentSettings();
 if(charge.livemode!==(s.mode==='live'))fail(422,'Payment mode mismatch.');
 await transaction(pool,async c=>{
  const first=(await c.query('SELECT * FROM class_payments WHERE payment_intent=$1',[sid(charge.payment_intent)])).rows[0];if(!first)return;
  await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[first.teacher_id,first.learner_id]]);
  const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[first.id])).rows[0];
  if(p.mode!==s.mode||chargeId!==p.charge_id)fail(422,'Class charge mismatch.');
  if(refundNotice||charge.disputed||charge.amount_refunded)await recordClassRefundNotice(c,stripe,p,charge);
 });
}
export async function handleClassPaymentWebhook({route,req,res,pool,send,stripe}){
 if(route!=='/api/class-payments/webhook')return false;
 const s=classPaymentSettings();if(!s.servicingEnabled)fail(503,'Class billing is not configured for this environment.');if(req.method!=='POST')fail(405,'Use POST.');stripe??=classStripe();
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1000000)fail(413,'Webhook too large.');chunks.push(chunk);}
 let event;try{event=stripe.webhooks.constructEvent(Buffer.concat(chunks),req.headers['stripe-signature'],process.env.CLASS_STRIPE_WEBHOOK_SECRET)}catch{fail(400,'Invalid webhook signature.');}
 if(event.livemode!==(s.mode==='live')||event.account)fail(400,'Webhook mode or account mismatch.');
 if((await pool.query('SELECT 1 FROM class_payment_events WHERE id=$1',[event.id])).rows.length){send(res,200,{received:true,duplicate:true});return true;}
 const obj=event.data.object;
 if(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired'].includes(event.type))await reconcileClassSession(pool,obj.id,{stripe});
 else if(['refund.created','refund.updated','refund.failed','charge.refund.updated'].includes(event.type)){
  if(sid(obj.charge))await reconcileClassCharge(pool,sid(obj.charge),stripe,true);
 }else if(['charge.refunded','charge.dispute.created','charge.dispute.closed','charge.dispute.updated'].includes(event.type))await reconcileClassCharge(pool,sid(obj.charge)||obj.id,stripe,event.type==='charge.refunded');
 await pool.query('INSERT INTO class_payment_events(id,type) VALUES($1,$2) ON CONFLICT DO NOTHING',[event.id,event.type]);send(res,200,{received:true});return true;
}
export async function releaseClassPayment(pool,id,actorId,{stripe}={}){
 const s=classPaymentSettings();if(!s.servicingEnabled)fail(503,'Existing class payment servicing is not configured for this environment.');
 const actor=(await pool.query('SELECT id,role FROM users WHERE id=$1',[actorId])).rows[0];if(!isPlatformOwner(actor))fail(403,'Platform owner only.');
 const first=(await pool.query('SELECT * FROM class_payments WHERE id=$1 AND mode=$2',[id,s.mode])).rows[0];if(!first)fail(404,'Payment not found.');stripe??=classStripe();
 return transaction(pool,async c=>{
  await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[first.teacher_id,first.learner_id]]);
  const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[id])).rows[0];if(p.mode!==s.mode||!p.payment_intent||!p.charge_id||!p.session_id)fail(409,'This payment is not eligible for release.');if(p.state==='transferred'&&p.transfer_id&&!p.refund_required&&!p.refunded_minor&&!p.disputed&&!p.transfer_reversed)return;
  const b=(await c.query('SELECT * FROM class_bookings WHERE id=$1 FOR UPDATE',[p.booking_id])).rows[0];
  const late=(await c.query("SELECT 1 FROM class_payment_audit WHERE payment_id=$1 AND action='late_learner_cancellation_no_automatic_refund'",[id])).rows.length>0;
  if(p.state!=='paid'||p.transfer_id||p.refund_required||p.refunded_minor||p.disputed||!b||!Number.isFinite(Date.parse(b.ends_at))||Date.parse(b.ends_at)>Date.now()||!(b.status==='completed'||b.status==='cancelled'&&late))fail(409,'This payment is not eligible for release.');
  const charge=await stripe.charges.retrieve(p.charge_id,{expand:['balance_transaction']});if(charge.id!==p.charge_id||sid(charge.payment_intent)!==p.payment_intent||charge.disputed||charge.amount_refunded||!charge.paid||charge.livemode!==(s.mode==='live'))fail(409,'This payment needs review before release.');
  // The charge aggregate may still be zero before an external refund settles.
  verifySettlementCharge(p,charge);
  if((await classRefundReceipts(stripe,p)).length)fail(409,'This payment needs review before release.');
  const recipient=await recipientReady(stripe,p.account_id);if(recipient.id!==p.account_id||!transfersActive(recipient)||!s.countries.includes(recipient.identity?.country?.toUpperCase()))fail(409,'Teacher payouts are not available.');
  const settlement=classSettlementTransfer(p,charge);
  const transfer=await stripe.transfers.create({amount:settlement.amount,currency:settlement.currency,destination:p.account_id,source_transaction:p.charge_id,transfer_group:'class_'+p.id,metadata:{classPayment:p.id}},{idempotencyKey:'class-transfer-'+p.id});
  if(!transfer?.id||transfer.livemode!==(s.mode==='live')||transfer.amount!==settlement.amount||transfer.currency!==settlement.currency||sid(transfer.destination)!==p.account_id||sid(transfer.source_transaction)!==p.charge_id||transfer.metadata?.classPayment!==p.id)fail(409,'Teacher transfer requires reconciliation before release.');
  await c.query("UPDATE class_payments SET state='transferred',transfer_id=$2,transfer_amount_minor=$3,transfer_currency=$4,settlement_transaction_id=$5,updated_at=now() WHERE id=$1",[p.id,transfer.id,settlement.amount,settlement.currency,settlement.balanceTransactionId]);await c.query('INSERT INTO class_payment_audit(payment_id,actor_id,action) VALUES($1,$2,$3)',[p.id,actorId,'owner_release']);
 });
}
const refundMismatch=()=>fail(409,'Refund requires reconciliation before completion.');
function verifyClassRefund(p,r,{external=false}={}){
 // Refund lacks a required livemode field in the installed SDK. Both linked
 // objects were checked for mode before this call. Reject any explicit conflict.
 if(typeof r?.id!=='string'||!r.id.trim()||r.livemode!==undefined&&r.livemode!==(p.mode==='live')||
    sid(r.payment_intent)!==p.payment_intent||sid(r.charge)!==p.charge_id||r.currency!==p.currency||
    !Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>collectedClassAmount(p)||
    (!external||r.metadata?.classPayment!=null)&&r.metadata?.classPayment!==p.id)refundMismatch();
}
async function classRefundReceipts(stripe,p){
 // Bound provider work under row locks. Never infer a balance from a partial page.
 const page=await stripe.refunds.list({charge:p.charge_id,limit:100});
 if(page?.has_more!==false||!Array.isArray(page.data))refundMismatch();
 const seen=new Set();
 for(const r of page.data){
  verifyClassRefund(p,r,{external:true});
  if(seen.has(r.id))refundMismatch();
  seen.add(r.id);
 }
 return page.data;
}
async function classRefundHistory(stripe,p){
 let own=null,externalTotal=0;
 for(const r of await classRefundReceipts(stripe,p)){
  if(r.metadata?.classPayment===p.id){
   if(own)refundMismatch();
   own=r;
  }else{
   if(r.status!=='succeeded')refundMismatch();
   externalTotal+=r.amount;
  }
 }
 return {own,externalTotal};
}
async function reconcileRequiredRefund(stripe,p,charge){
 const total=collectedClassAmount(p),reported=charge.amount_refunded;
 if(!Number.isSafeInteger(reported)||reported<0||reported>total)refundMismatch();
 if(p.refund_id){
  const r=await stripe.refunds.retrieve(p.refund_id);
  verifyClassRefund(p,r);
  if(r.id!==p.refund_id)refundMismatch();
  if(r.status==='succeeded'&&r.amount!==total){
   const {own,externalTotal}=await classRefundHistory(stripe,p);
   if(own?.id!==r.id||own.amount!==r.amount||own.status!==r.status||externalTotal+r.amount!==total)refundMismatch();
  }
  return r;
 }
 // A create can succeed before its response or the local transaction is lost.
 // Recover our tagged refund instead of treating the charge aggregate as final.
 // A separate pending refund can exist even before the aggregate changes.
 const {own,externalTotal}=await classRefundHistory(stripe,p);
 if(own){
  if(own.amount+externalTotal!==total)refundMismatch();
  return own;
 }
 if(externalTotal!==reported||reported<p.refunded_minor)refundMismatch();
 if(externalTotal===total)return null;
 const amount=total-reported;
 const r=await stripe.refunds.create({payment_intent:p.payment_intent,amount,metadata:{classPayment:p.id}},
  {idempotencyKey:'class-refund-'+p.id});
 verifyClassRefund(p,r);
 if(r.amount!==amount)refundMismatch();
 return r;
}
export async function maintainClassPayments(pool,{stripe,limit=10}={}){
 const s=classPaymentSettings();if(!s.servicingEnabled)return {checked:0,failed:0};stripe??=classStripe();let checked=0,failed=0;
 const rows=(await pool.query("SELECT * FROM class_payments WHERE mode=$1 AND next_retry_at<=now() AND (refund_required AND NOT disputed OR state='pending' OR state='refund_pending' AND refund_status IS DISTINCT FROM 'succeeded' OR session_id IS NOT NULL AND payment_intent IS NULL AND NOT checkout_closed OR transfer_id IS NOT NULL AND NOT transfer_reversed AND (disputed OR refunded_minor>0)) ORDER BY updated_at LIMIT $2",[s.mode,Math.min(20,Math.max(1,limit))])).rows;
 for(const row of rows){try{
  if(row.session_id&&!row.checkout_closed){
   if(row.state==='expired'||(!s.enabled||!classNewSaleModelMatches(row,s))&&row.state==='pending'){
    const session=await stripe.checkout.sessions.retrieve(row.session_id);verifyRecordedClassSession(row,session,s);
    if(session.status==='open'&&session.payment_status!=='paid')await stripe.checkout.sessions.expire(row.session_id);
   }
   await reconcileClassSession(pool,row.session_id,{stripe});
  }
  await transaction(pool,async c=>{
   await c.query('SELECT id FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[row.teacher_id,row.learner_id]]);
   const p=(await c.query('SELECT * FROM class_payments WHERE id=$1 FOR UPDATE',[row.id])).rows[0];
   if(p.state==='pending'&&(Date.parse(p.hold_until)<Date.now()||(!s.enabled||!classNewSaleModelMatches(p,s))&&!p.session_id)){await c.query("UPDATE class_payments SET state='expired' WHERE id=$1",[p.id]);await c.query("UPDATE class_bookings SET status='cancelled',revision=revision+1 WHERE id=$1 AND status='requested'",[p.booking_id]);}
   if(p.transfer_id&&!p.transfer_reversed&&(p.refund_required||p.disputed||p.refunded_minor)){
    if(recordedClassMerchant(p)==='teacher')verifySettlementCharge(p,await stripe.charges.retrieve(p.charge_id));
    const transfer=await stripe.transfers.retrieve(p.transfer_id);if(!transfer||p.mode!==s.mode||transfer.id!==p.transfer_id||transfer.livemode!==(p.mode==='live')||transfer.amount!==p.transfer_amount_minor||transfer.currency!==p.transfer_currency||sid(transfer.destination)!==p.account_id||sid(transfer.source_transaction)!==p.charge_id||transfer.metadata?.classPayment!==p.id)fail(409,'Teacher transfer requires reconciliation before reversal.');if(!transfer.reversed){await stripe.transfers.createReversal(p.transfer_id,{amount:transfer.amount-(transfer.amount_reversed||0)},{idempotencyKey:'class-reverse-'+p.id});}
    await c.query('UPDATE class_payments SET transfer_reversed=true WHERE id=$1',[p.id]);
   }
   if(p.disputed)return;
   if(p.state==='refund_pending'&&!p.refund_required){
    const charge=await stripe.charges.retrieve(p.charge_id);
    await recordClassRefundNotice(c,stripe,p,charge,{retry:true});
    return;
   }
   if(p.refund_required&&p.payment_intent){const pi=await stripe.paymentIntents.retrieve(p.payment_intent,{expand:['latest_charge']});const charge=pi.latest_charge;
    assertClassMerchantObject(p,pi);assertClassMerchantMetadata(p,pi?.metadata);assertClassMerchantObject(p,charge);
    if(p.mode!==s.mode||!p.charge_id||!p.session_id||pi?.id!==p.payment_intent||pi.livemode!==(p.mode==='live')||pi.status!=='succeeded'||pi.amount_received!==collectedClassAmount(p)||pi.currency!==p.currency||pi.metadata?.classPayment!==p.id||!charge?.paid||charge.id!==p.charge_id||sid(charge.payment_intent)!==p.payment_intent||charge.livemode!==(p.mode==='live')||charge.amount!==collectedClassAmount(p)||charge.currency!==p.currency)fail(422,'Refund charge does not match the verified total.');
    if(charge.disputed)fail(409,'Refund requires dispute review.');
    const refund=await reconcileRequiredRefund(stripe,p,charge);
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
