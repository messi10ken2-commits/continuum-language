import {classMerchantModel} from './class-payment-merchant.mjs';
// Approved launch policy. Bookings keep an immutable quote and policy version.
export const classPaymentPolicy={version:'class-usd-tax-v3-teacher-seller',currency:'usd',cancellationHours:12,tiers:[{minutes:0,basisPoints:3000},{minutes:1200,basisPoints:2500},{minutes:6000,basisPoints:2000},{minutes:24000,basisPoints:1500}]};
export function classCommission(completedMinutes){
 if(!Number.isFinite(completedMinutes)||completedMinutes<0)throw Error('Invalid completed teaching minutes');
 return classPaymentPolicy.tiers.findLast(t=>completedMinutes>=t.minutes).basisPoints;
}
export function classQuote(amountMinor,completedMinutes){
 if(!Number.isSafeInteger(amountMinor)||amountMinor<100||amountMinor>100000)throw Error('Set a USD lesson price from 1.00 to 1,000.00.');
 const basisPoints=classCommission(completedMinutes),commissionMinor=Math.round(amountMinor*basisPoints/10000);
 return {amountMinor,basisPoints,commissionMinor,teacherMinor:amountMinor-commissionMinor,currency:'usd',policyVersion:classPaymentPolicy.version};
}
export function refundableClass({actor,startsAt,now=Date.now()}){
 const start=Date.parse(startsAt);if(!Number.isFinite(start))throw Error('Invalid class time');
 return actor==='teacher'||actor==='admin'||actor==='learner'&&start-now>=classPaymentPolicy.cancellationHours*3600000;
}
export function classPaymentSettings(env=process.env){
 const mode=/^(sk|rk)_live_/.test(env.CLASS_STRIPE_SECRET_KEY||'')?'live':/^(sk|rk)_test_/.test(env.CLASS_STRIPE_SECRET_KEY||'')?'test':null;
 const merchantModel=classMerchantModel(env,mode);
 const isolated=env.RAILWAY_ENVIRONMENT_NAME?['staging','billing-staging'].includes(env.RAILWAY_ENVIRONMENT_NAME.toLowerCase()):env.NODE_ENV!=='production';
 const country=env.CLASS_PAYMENT_PLATFORM_COUNTRY||'JP',countries=(env.CLASS_PAYMENT_TEACHER_COUNTRIES||country).split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);
 const base=env.BILLING_PUBLIC_URL||'',configured=!!(mode&&env.CLASS_STRIPE_WEBHOOK_SECRET?.startsWith('whsec_')&&/^https:\/\/[^/?#@]+\/?$/.test(base)&&/^[A-Z]{2}$/.test(country)&&countries.every(c=>/^[A-Z]{2}$/.test(c)));
 const taxCode=env.CLASS_PAYMENT_TAX_CODE||'',taxLiability=env.CLASS_PAYMENT_TAX_LIABILITY||'',taxConfigured=/^txcd_[0-9]{8}$/.test(taxCode)&&['self','account'].includes(taxLiability);
 const liveEnvironment=env.RAILWAY_ENVIRONMENT_NAME?env.RAILWAY_ENVIRONMENT_NAME.toLowerCase()==='production':env.NODE_ENV==='production';
 // Servicing existing obligations is independent of new sales, not independent of the correct Stripe environment.
 const servicingEnabled=configured&&(mode==='live'?liveEnvironment:mode==='test'&&isolated);
 // Opening a sale must also permit servicing its refund in this environment.
 const enabled=!!merchantModel&&(merchantModel!=='teacher'||taxLiability==='account')&&taxConfigured&&servicingEnabled&&env.CLASS_PAYMENTS_ENABLED==='true'&&
  (mode==='test'||(taxLiability==='account'&&env.CLASS_PAYMENTS_LIVE_APPROVED==='true'&&env.CLASS_PAYMENT_TAX_REVIEWED==='true'));
 const onboardingEnabled=!!merchantModel&&(merchantModel!=='teacher'||taxConfigured&&taxLiability==='account')&&servicingEnabled&&(enabled||env.CLASS_PAYMENT_ONBOARDING_ENABLED==='true');
 return {enabled,onboardingEnabled,servicingEnabled,configured,taxConfigured,taxCode,taxLiability,merchantModel,mode,country,countries:countries.filter(c=>c===country||env.CLASS_PAYMENT_CROSS_BORDER_APPROVED==='true'),base:base.replace(/\/$/,'')};
}

// Stripe transfer-to-balance and bank-payout capabilities are distinct.
export function classPayoutCapabilities(account){
 const balance=account?.configuration?.recipient?.capabilities?.stripe_balance;
 const transfersActive=balance?.stripe_transfers?.status==='active';
 const payoutsActive=balance?.payouts?.status==='active';
 return {transfersActive,payoutsActive,payoutsReady:transfersActive&&payoutsActive};
}
