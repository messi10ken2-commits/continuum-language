import test from 'node:test';
import assert from 'node:assert/strict';
import {createGooglePlayRestore} from './google-play-restore.mjs';
const id='a'.repeat(64),other='b'.repeat(64);
const row=(token,state='purchased',accountId=id)=>({token,state,accountId});
function fixture(purchases,options={}){
 let posts=[],queries=0,changes=0;
 const client=createGooglePlayRestore({
  native:{queryTestSubscriptions:async({accountId})=>{queries++;assert.equal(accountId,id);return {purchases};}},
  request:async(method,body)=>{if(method==='GET')return {googleRestoreEnabled:true,googleObfuscatedAccountId:id};posts.push(body);return {active:true};},
  onChange:()=>changes++,...options,
 });
 return {client,posts,queries:()=>queries,changes:()=>changes};
}
test('only purchased, matching, unique tokens reach the authenticated server',async()=>{
 const f=fixture([row('one'),row('one'),row('pending','pending'),row('someone','purchased',other),row('bad token'),row('unknown','unspecified')]);
 assert.deepEqual(await f.client.restore(),{verified:1,pending:1,ignored:3,failed:0,active:true});
 assert.deepEqual(f.posts,[{provider:'google',purchase:'one'}]);assert.equal(f.changes(),1);
});
test('disabled QA endpoint fails closed before Play is queried',async()=>{
 const f=fixture([row('one')],{request:async()=>{throw Error('disabled')}});
 assert.equal(await f.client.available(),false);
 await assert.rejects(f.client.restore(),/disabled/);
 assert.equal(f.queries(),0);
});
test('account switch during query submits no tokens',async()=>{
 let current=id;
 const f=fixture([],{request:async(method)=>{assert.equal(method,'GET');return {googleRestoreEnabled:true,googleObfuscatedAccountId:current}},native:{queryTestSubscriptions:async()=>{current=other;return {purchases:[row('one')]}}}});
 await assert.rejects(f.client.restore(),/account changed/);
});
test('pending, stale and failed server verification never grant access locally',async()=>{
 const f=fixture([row('one'),row('two'),row('pending','pending')],{request:async(method,body)=>{if(method==='GET')return {googleRestoreEnabled:true,googleObfuscatedAccountId:id};if(body.purchase==='one')throw Error('not a test purchase');return {active:false}}});
 assert.deepEqual(await f.client.restore(),{verified:1,pending:1,ignored:0,failed:1,active:false});
 assert.equal(f.changes(),1);
});
test('blocks concurrent restoration and stale component responses',async()=>{
 let finish,live=true,posts=0;
 const f=fixture([],{isCurrent:()=>live,native:{queryTestSubscriptions:()=>new Promise(r=>finish=r)},request:async(method)=>{if(method==='GET')return {googleRestoreEnabled:true,googleObfuscatedAccountId:id};posts++;return {active:true}}});
 const pending=f.client.restore();await new Promise(r=>setImmediate(r));
 await assert.rejects(f.client.restore(),/already in progress/);
 live=false;finish({purchases:[row('one')]});
 await assert.rejects(pending,/account changed/);assert.equal(posts,0);
});

test('configured identity alone does not enable Google restore',async()=>{
 const f=fixture([row('one')],{request:async()=>({googleObfuscatedAccountId:id})});
 assert.equal(await f.client.available(),false);
 await assert.rejects(f.client.restore(),/not configured/);assert.equal(f.queries(),0);
});
