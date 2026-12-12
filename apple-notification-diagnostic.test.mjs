import test from 'node:test';import assert from 'node:assert/strict';
import {checkAppleNotifications} from './scripts/check-apple-notifications.mjs';
const env={APPLE_STORE_ENVIRONMENT:'Sandbox',APPLE_STORE_PRIVATE_KEY:'synthetic-private-key',APPLE_STORE_KEY_ID:'synthetic-key-id',APPLE_STORE_ISSUER_ID:'synthetic-issuer',APPLE_STORE_BUNDLE_ID:'com.example.synthetic'};
test('notification diagnostic refuses production, missing credentials and an implicit test send',async()=>{
 let created=0;const makeClient=()=>{created++;throw Error('should not create')};
 await assert.rejects(checkAppleNotifications({env:{...env,APPLE_STORE_ENVIRONMENT:'Production'},request:true,makeClient}),/production is refused/);
 await assert.rejects(checkAppleNotifications({env:{APPLE_STORE_ENVIRONMENT:'Sandbox'},request:true,makeClient}),/Missing settings/);
 await assert.rejects(checkAppleNotifications({env,makeClient}),/Use --request/);assert.equal(created,0);
});
test('one requested test polls past initial 404 and reports only safe delivery metadata',async()=>{
 let requests=0,polls=0;const makeClient=(...args)=>{assert.deepEqual(args.slice(0,4),[env.APPLE_STORE_PRIVATE_KEY,env.APPLE_STORE_KEY_ID,env.APPLE_STORE_ISSUER_ID,env.APPLE_STORE_BUNDLE_ID]);return {requestTestNotification:async()=>{requests++;return {testNotificationToken:'synthetic-token'}},getTestNotificationStatus:async()=>{if(++polls===1)throw Object.assign(Error('not yet'),{httpStatusCode:404});return {signedPayload:'never-print-this',sendAttempts:[{attemptDate:123,sendAttemptResult:'SUCCESS',extra:'never-print-this'}]}}}};
 const result=await checkAppleNotifications({env,request:true,makeClient,pause:async()=>{}});assert.equal(requests,1);assert.equal(polls,2);assert.equal(result.status,'delivered');assert.ok(!JSON.stringify(result).includes('never-print-this'));assert.match(result.note,/not renewal\/expiry/);
});
test('checking an existing token never sends another test and unsuccessful delivery is not success',async()=>{
 const result=await checkAppleNotifications({env,token:'existing',attempts:1,makeClient:()=>({requestTestNotification:()=>assert.fail('unexpected test send'),getTestNotificationStatus:async token=>{assert.equal(token,'existing');return {sendAttempts:[{sendAttemptResult:'UNSUCCESSFUL_HTTP_RESPONSE_CODE'}]}}})});assert.equal(result.status,'delivery_failed');
 const pending=await checkAppleNotifications({env,token:'existing',attempts:1,makeClient:()=>({getTestNotificationStatus:async()=>({sendAttempts:[]})})});assert.equal(pending.status,'pending');
});
