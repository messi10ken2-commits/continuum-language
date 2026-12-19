import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {SignedDataVerifier} from '@apple/app-store-server-library';
import {syntheticAppleSigner} from './test-fixtures/apple-signing.mjs';
import {appleStoreSettings,inspectExpiredSandboxTransaction,handleAppleStore} from './apple-store-api.mjs';
const env={NODE_ENV:'test',RAILWAY_ENVIRONMENT_NAME:'billing-staging',APPLE_STORE_SERVER_ENABLED:'true',APPLE_STORE_ENVIRONMENT:'Sandbox',APPLE_STORE_BUNDLE_ID:'com.continuum.synthetic',APPLE_STORE_ISSUER_ID:'test-issuer',APPLE_STORE_KEY_ID:'test-key',APPLE_STORE_PRIVATE_KEY:'synthetic-unused-key',APPLE_STORE_PRODUCT_IDS:'com.continuum.premium.monthly'};
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
function fixture(){
 const user=randomUUID(),other=randomUUID(),signer=syntheticAppleSigner(),settings=appleStoreSettings(env);
 let tx={bundleId:settings.bundle,environment:'Sandbox',appAccountToken:other,productId:'com.continuum.premium.monthly',originalTransactionId:'1001',transactionId:'1002',type:'Auto-Renewable Subscription',inAppOwnershipType:'PURCHASED',expiresDate:Date.now()-1000,signedDate:Date.now()};
 const state={status:2};
 const services={settings,verifier:new SignedDataVerifier(signer.roots,false,'Sandbox',settings.bundle),client:{getTransactionInfo:async()=>({signedTransactionInfo:signer.jws(tx)}),getAllSubscriptionStatuses:async()=>({bundleId:settings.bundle,environment:'Sandbox',data:[{lastTransactions:[{status:state.status,signedTransactionInfo:signer.jws(tx)}]}]})}};
 return {user,other,tx,services,state};
}
test('expired Sandbox receipt can be identified without granting or transferring membership',async()=>{
 const f=fixture(),prior={};for(const [k,v]of Object.entries(env)){prior[k]=process.env[k];process.env[k]=v;}
 const queries=[];const pool={query:async(sql)=>{queries.push(sql);return {rows:[]}},connect:()=>{throw Error('Recovery must never write membership')}};
 let result,status;
 try{
  await handleAppleStore({route:'/api/billing/apple',req:{method:'POST'},res:{},pool,required:async()=>({id:f.user}),json:async()=>({transactionId:'1002'}),send:(_res,s,d)=>{status=s;result=d},fail,limited:()=>{},services:f.services});
  assert.equal(status,200);assert.deepEqual(result,{verified:true,active:false,accessUntil:null,expiredTransaction:true});assert.ok(queries.every(sql=>/^SELECT /.test(sql)));
 }finally{for(const [k,v]of Object.entries(prior)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
test('active or grace-period account mismatch cannot use expiry recovery',async()=>{
 const f=fixture();f.tx.expiresDate=Date.now()+60000;
 assert.equal((await inspectExpiredSandboxTransaction('1002',f.user,f.services)).expired,false);
 const grace=fixture();grace.state.status=4;assert.equal((await inspectExpiredSandboxTransaction('1002',grace.user,grace.services)).expired,false,'expired billing period in grace cannot be finished through this recovery');
 const renewed=fixture();renewed.state.status=1;assert.equal((await inspectExpiredSandboxTransaction('1002',renewed.user,renewed.services)).expired,false,'current active status prevents cleanup of an older expired receipt');
 const old={};for(const [k,v]of Object.entries(env)){old[k]=process.env[k];process.env[k]=v;}
 try{await assert.rejects(handleAppleStore({route:'/api/billing/apple',req:{method:'POST'},res:{},pool:{query:()=>{throw Error('No membership read or write expected')}},required:async()=>({id:f.user}),json:async()=>({transactionId:'1002'}),send:()=>assert.fail('Active foreign receipt must not be accepted'),fail,limited:()=>{},services:f.services}),e=>e.status===422);}
 finally{for(const [k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
test('recovery requires the exact signed transaction, app, environment, product and purchased ownership',async()=>{
 for(const [key,value]of [['transactionId','9999'],['bundleId','com.other.app'],['environment','Production'],['productId','unregistered.product'],['inAppOwnershipType','FAMILY_SHARED'],['expiresDate',null]]){
  const f=fixture();f.tx[key]=value;await assert.rejects(inspectExpiredSandboxTransaction('1002',f.user,f.services));
 }
 const f=fixture();f.services.client.getTransactionInfo=async()=>({signedTransactionInfo:'invalid.signature.payload'});await assert.rejects(inspectExpiredSandboxTransaction('1002',f.user,f.services));
 const production=fixture();production.services.settings={...production.services.settings,environment:'Production'};await assert.rejects(inspectExpiredSandboxTransaction('1002',production.user,production.services),e=>e.status===422);
});
test('a legacy missing token can only finish after expiry, and no owner identifier is disclosed',async()=>{
 const f=fixture();delete f.tx.appAccountToken;const r=await inspectExpiredSandboxTransaction('1002',f.user,f.services);assert.deepEqual(r,{expired:true,accountToken:'missing'});
 f.tx.appAccountToken=f.other;const other=await inspectExpiredSandboxTransaction('1002',f.user,f.services,{env:{APPLE_STORE_SANDBOX_TESTER_IDS:[f.user,f.other].join(',')}});assert.equal(other.accountToken,'other_designated_tester');assert.ok(!JSON.stringify(other).includes(f.other));
});

test('existing purchase client finishes recovered expired transaction without claiming active access',async()=>{
 const {createApplePurchaseClient}=await import('./apple-purchase-client.mjs');
 const user=randomUUID(),finished=[];
 const client=createApplePurchaseClient({userId:user,native:{localStoreKitStatus:async()=>({enabled:false}),purchase:async()=>({transactionId:'1002',environment:'Sandbox'}),finishTransaction:async({transactionId})=>finished.push(transactionId)},request:async method=>method==='POST'?{verified:true,active:false,accessUntil:null,expiredTransaction:true}:{enabled:true,purchasesEnabled:true,appleAccountToken:user,productIds:['com.continuum.premium.monthly']}});
 const result=await client.purchase('com.continuum.premium.monthly');
 assert.equal(result.active,false);assert.deepEqual(finished,['1002']);
});
