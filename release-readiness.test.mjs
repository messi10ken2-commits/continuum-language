import test from 'node:test';import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createRequestMetrics,requestCategory} from './request-observability.mjs';
import {boundedCanaryFetch,runReleaseCanary,launchConfiguredCanary,decodeCanaryAudio} from './release-canary.mjs';
import {createRestoreReceipt} from './restore-receipt.mjs';
test('request diagnostics are bounded, expire, avoid identities and count finish/close only once',()=>{
 let time=100000;const metrics=createRequestMetrics({now:()=>time,maxSamples:3,windowMs:1000});for(let i=0;i<8;i++)metrics.record('translation',{durationMs:i,status:i===7?503:200});metrics.record('attacker@example.test',{durationMs:1,status:200});
 const s=metrics.snapshot();assert.equal(s.categories.length,1);assert.equal(s.categories[0].samples,3);assert.equal(s.categories[0].serverErrors,1);assert.equal(s.categories[0].p95Ms,7);assert.ok(!JSON.stringify(s).includes('attacker'));
 const response=new EventEmitter();response.statusCode=200;response.writableFinished=true;metrics.observe({},response,'/api/speech?email=secret@example.test');response.emit('finish');response.emit('close');assert.equal(metrics.snapshot().categories.find(c=>c.category==='speech').samples,1);assert.ok(!JSON.stringify(metrics.snapshot()).includes('secret'));
 time+=1001;assert.ok(metrics.snapshot().categories.every(c=>c.samples===0));assert.equal(requestCategory('/world-tokyo/private-id.glb'),'world-assets');
});
test('live-provider transport rejects unknown hosts, caps requests, rejects redirects and applies deadlines',async()=>{
 let calls=0,options;const bounded=boundedCanaryFetch(async(u,o)=>{calls++;options=o;return Response.json({ok:true})},{maxRequests:1,timeoutMs:100});
 await assert.rejects(bounded.fetchImpl('http://127.0.0.1/metadata',{body:'{}'}),/DENIED/);assert.equal(calls,0);
 await bounded.fetchImpl('https://api.openai.com/v1/responses',{body:JSON.stringify({max_output_tokens:99999}),headers:{Authorization:'Bearer synthetic-private'}});assert.equal(options.redirect,'error');assert.ok(options.signal);assert.equal(JSON.parse(options.body).max_output_tokens,1800);assert.ok(!JSON.stringify(bounded.summary()).includes('synthetic-private'));
 await assert.rejects(bounded.fetchImpl('https://api.openai.com/v1/responses',{body:'{}'}),/BUDGET_EXHAUSTED/);assert.equal(calls,1);
});
test('provider canary covers ten languages, two real-audio paths and translation without retaining content',async()=>{
 const originals=[];const report=await runReleaseCanary({env:{},conversation:async(system,context)=>{const c=JSON.parse(context);return {value:{reply:c.utterance},provider:'fixture'}},synthesize:async text=>{originals.push(text);return {audio:Buffer.alloc(500,20),provider:'fixture'}},decode:async()=>Buffer.alloc(3200).toString('base64'),voice:async session=>({transcript:session.language==='ja'?'コーヒーをください':'A coffee please',reply:session.language==='ja'?'はい、どうぞ':'Here you are'}),translate:async()=>['次の授業の時間を選んでください。']});assert.equal(report.status,'passed');assert.equal(report.checks.length,23);assert.equal(originals.length,10);assert.ok(originals.every(s=>!JSON.stringify(report).includes(s)));
 const failed=await runReleaseCanary({env:{},conversation:async()=>({value:{reply:''}}),synthesize:async()=>{throw Error('synthetic secret from provider')},translate:async()=>[]});assert.equal(failed.status,'failed');assert.ok(!JSON.stringify(failed).includes('synthetic secret'));
});
test('canary execution is off by default and a persisted run is never charged twice',async()=>{
 let called=0,claimed=false;const pool={query:async sql=>sql.startsWith('INSERT')?{rows:claimed?[]:(claimed=true,[{run_id:'test-run'}])}:{rows:[]}};const run=async()=>{called++;return {status:'passed',checks:[],requests:[]}};
 await launchConfiguredCanary(pool,{env:{},run});assert.equal(called,0);
 const env={READINESS_CANARY_ENABLED:'true',READINESS_CANARY_RUN_ID:'test-run-once'};await launchConfiguredCanary(pool,{env,run});await launchConfiguredCanary(pool,{env,run});assert.equal(called,1);
});
test('restore receipt fails closed, authenticates only to a fixed private service and never exposes source details',async()=>{
 const now=Date.now(),env={ERASURE_JOURNAL_ENABLED:'true',ERASURE_JOURNAL_TOKEN:'a'.repeat(64)};let seen;
 const read=createRestoreReceipt({env,now:()=>now,fetchImpl:async(url,options)=>{seen={url,options};return Response.json({status:'verified',verifiedAt:new Date(now).toISOString(),contentFingerprintsMatched:true,recoverySafe:true,objectKey:'secret-archive-key',rowCount:999})}});const value=await read();assert.equal(value.status,'verified');assert.equal(value.contentFingerprintsMatched,true);assert.equal(seen.options.redirect,'error');assert.ok(seen.url.startsWith('http://continuum-operations.railway.internal:8080/'));assert.ok(!JSON.stringify(value).includes('secret-archive-key'));
 const failed=createRestoreReceipt({env,fetchImpl:async()=>{throw Error('secret-provider-error')}});assert.equal((await failed()).status,'unavailable');
});

test('actual provider WAV output is independently decoded before voice-roundtrip checks',async()=>{
 const {pcmWav}=await import('./speech-service.mjs');const pcm=Buffer.alloc(24000);for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE(Math.round(Math.sin(i*.12)*2000),i*2);
 const result=Buffer.from(await decodeCanaryAudio(pcmWav(pcm),'openai'),'base64');assert.equal(result.subarray(0,4).toString(),'RIFF');assert.ok(result.length>10000);await assert.rejects(decodeCanaryAudio(Buffer.from('not audio'),'openai'),/CONTAINER/);
});
