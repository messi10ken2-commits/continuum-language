import {classPaymentCopy} from './class-payment-copy.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {classCommission,classQuote,refundableClass,classPaymentSettings,classPayoutCapabilities} from './class-payment-policy.mjs';
test('commission boundaries use completed paid minutes and cent rounding preserves total',()=>{for(const [minutes,bps]of [[0,3000],[1199,3000],[1200,2500],[5999,2500],[6000,2000],[23999,2000],[24000,1500]]){assert.equal(classCommission(minutes),bps);const quote=classQuote(1999,minutes);assert.equal(quote.commissionMinor+quote.teacherMinor,1999);}assert.throws(()=>classQuote(1,0));assert.throws(()=>classQuote(100.5,0));assert.throws(()=>classCommission(-1));});
test('12 hour boundary and teacher cancellation refunds are exact',()=>{const now=Date.now(),at=n=>new Date(now+n*3600000).toISOString();assert.equal(refundableClass({actor:'learner',startsAt:at(12),now}),true);assert.equal(refundableClass({actor:'learner',startsAt:at(11.999),now}),false);assert.equal(refundableClass({actor:'teacher',startsAt:at(-1),now}),true);});
test('sandbox, production, tax and country rollout gates fail closed',()=>{const env={CLASS_STRIPE_SECRET_KEY:'sk_test_synthetic',CLASS_STRIPE_WEBHOOK_SECRET:'whsec_fixture',BILLING_PUBLIC_URL:'https://example.test',CLASS_PAYMENTS_ENABLED:'true',CLASS_PAYMENT_PLATFORM_COUNTRY:'JP',CLASS_PAYMENT_TEACHER_COUNTRIES:'JP,BR',CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'self'};assert.equal(classPaymentSettings(env).enabled,true);assert.deepEqual(classPaymentSettings(env).countries,['JP']);assert.equal(classPaymentSettings({...env,NODE_ENV:'production'}).enabled,false);assert.equal(classPaymentSettings({...env,CLASS_STRIPE_SECRET_KEY:'sk_live_synthetic'}).enabled,false);assert.equal(classPaymentSettings({...env,RAILWAY_ENVIRONMENT_NAME:'production',CLASS_STRIPE_SECRET_KEY:'rk_live_synthetic',CLASS_PAYMENTS_LIVE_APPROVED:'true',CLASS_PAYMENT_TAX_REVIEWED:'true',CLASS_PAYMENT_TAX_LIABILITY:'account'}).enabled,false);assert.equal(classPaymentSettings({...env,RAILWAY_ENVIRONMENT_NAME:'production',CLASS_STRIPE_SECRET_KEY:'rk_live_synthetic',CLASS_PAYMENTS_LIVE_APPROVED:'true',CLASS_PAYMENT_TAX_REVIEWED:'true',CLASS_PAYMENT_TAX_LIABILITY:'account',CLASS_PAYMENT_MERCHANT_MODEL:'teacher'}).enabled,true);});

test('missing tax configuration never opens new sales',()=>{for(const env of [{},{CLASS_PAYMENT_TAX_CODE:'txcd_20060045'},{CLASS_PAYMENT_TAX_LIABILITY:'self'}])assert.equal(classPaymentSettings(env).enabled,false);});

test('teacher-account mode is explicit and unknown liability is rejected',()=>{assert.equal(classPaymentSettings({CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'account'}).taxConfigured,true);assert.equal(classPaymentSettings({CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'teacher'}).taxConfigured,false);});


test('teacher onboarding can open independently without enabling payments or relaxing test isolation',()=>{
 const env={RAILWAY_ENVIRONMENT_NAME:'production',CLASS_STRIPE_SECRET_KEY:'rk_live_synthetic',CLASS_STRIPE_WEBHOOK_SECRET:'whsec_fixture',BILLING_PUBLIC_URL:'https://example.test',CLASS_PAYMENT_ONBOARDING_ENABLED:'true',CLASS_PAYMENTS_ENABLED:'false',CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'account',CLASS_PAYMENT_MERCHANT_MODEL:'teacher'};
 assert.equal(classPaymentSettings(env).onboardingEnabled,true);assert.equal(classPaymentSettings(env).enabled,false);
 assert.equal(classPaymentSettings({...env,CLASS_PAYMENT_ONBOARDING_ENABLED:'false'}).onboardingEnabled,false);
 assert.equal(classPaymentSettings({...env,CLASS_STRIPE_SECRET_KEY:'rk_test_synthetic',NODE_ENV:'production',RAILWAY_ENVIRONMENT_NAME:'production'}).onboardingEnabled,false);
 assert.equal(classPaymentSettings({...env,CLASS_STRIPE_SECRET_KEY:'rk_test_synthetic',NODE_ENV:'production',RAILWAY_ENVIRONMENT_NAME:'billing-staging'}).onboardingEnabled,true);
 assert.equal(classPaymentSettings({...env,BILLING_PUBLIC_URL:'http://example.test'}).onboardingEnabled,false);
});

test('sales and payout onboarding require a serviceable environment even with all approvals',()=>{
 const flags={CLASS_STRIPE_WEBHOOK_SECRET:'whsec_fixture',BILLING_PUBLIC_URL:'https://example.test',
  CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_TAX_LIABILITY:'account',
  CLASS_PAYMENTS_LIVE_APPROVED:'true',CLASS_PAYMENT_TAX_REVIEWED:'true',CLASS_PAYMENT_MERCHANT_MODEL:'teacher'};
 for(const name of ['billing-staging','staging','production','preview',undefined])
 for(const node of ['production','test',undefined])
 for(const mode of ['live','test'])
 for(const sales of [true,false])
 for(const onboarding of [true,false]){
  const settings=classPaymentSettings({...flags,RAILWAY_ENVIRONMENT_NAME:name,NODE_ENV:node,
   CLASS_STRIPE_SECRET_KEY:'rk_'+mode+'_synthetic',CLASS_PAYMENTS_ENABLED:String(sales),
   CLASS_PAYMENT_ONBOARDING_ENABLED:String(onboarding)});
  const allowed=mode==='live'?(name?name==='production':node==='production'):
   (name?['staging','billing-staging'].includes(name):node!=='production');
  assert.deepEqual([settings.enabled,settings.onboardingEnabled,settings.servicingEnabled],
    [allowed&&sales,allowed&&(sales||onboarding),allowed]);
 }
});

test('live teacher sales require connected account liability even after owner signoff',()=>{
 const live={RAILWAY_ENVIRONMENT_NAME:'production',CLASS_STRIPE_SECRET_KEY:'rk_live_synthetic',
  CLASS_STRIPE_WEBHOOK_SECRET:'whsec_fixture',BILLING_PUBLIC_URL:'https://example.test',
  CLASS_PAYMENT_PLATFORM_COUNTRY:'JP',CLASS_PAYMENT_TEACHER_COUNTRIES:'JP',
  CLASS_PAYMENTS_ENABLED:'true',CLASS_PAYMENT_ONBOARDING_ENABLED:'true',
  CLASS_PAYMENTS_LIVE_APPROVED:'true',CLASS_PAYMENT_TAX_REVIEWED:'true',CLASS_PAYMENT_TAX_CODE:'txcd_20060045',CLASS_PAYMENT_MERCHANT_MODEL:'teacher'};
 for(const liability of ['self','',undefined,'teacher','account']){
  const settings=classPaymentSettings({...live,CLASS_PAYMENT_TAX_LIABILITY:liability});
  assert.equal(settings.enabled,liability==='account');
  assert.equal(settings.servicingEnabled,true);
  assert.equal(settings.onboardingEnabled,liability==='account');
 }
});

test('new paid-class readiness requires independently active transfer and payout capabilities',()=>{
 const values=[undefined,null,'pending','restricted','unsupported','rejected','inactive','future_unknown','active'];
 const capability=(v)=>v===undefined?undefined:{status:v};
 for(const transfers of values)for(const payouts of values){
  const account={configuration:{recipient:{capabilities:{stripe_balance:{stripe_transfers:capability(transfers),payouts:capability(payouts)}}}}};
  assert.deepEqual(classPayoutCapabilities(account),{transfersActive:transfers==='active',payoutsActive:payouts==='active',payoutsReady:transfers==='active'&&payouts==='active'});
 }
 for(const account of [undefined,null,{},'invalid',{configuration:{recipient:{capabilities:{stripe_balance:null}}}},{configuration:{recipient:{capabilities:{stripe_balance:{stripe_transfers:{status:'active'},payouts:null}}}}}])assert.equal(classPayoutCapabilities(account).payoutsReady,false);
});

test('payment copy does not override canonical global status labels',()=>{
 assert.equal(Object.hasOwn(classPaymentCopy,'Current'),false);
 assert.equal(Object.hasOwn(classPaymentCopy,'Incomplete'),false);
});
