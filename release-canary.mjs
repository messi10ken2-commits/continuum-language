import {adultProviderHold,adultProviderHoldError} from './adult-provider-hold.mjs';
import {requestConversation} from './conversation-provider.mjs';
import {synthesizeSpeech} from './speech-service.mjs';
import {voiceTurnSpeaking} from './speaking-ai.mjs';
import {translateBatch} from './localization-api.mjs';
import {spawn} from 'node:child_process';
import {withAIUsage} from './ai-metering.mjs';
const samples=[['en','en-US','I would like a coffee, please.'],['es','es-ES','Quisiera un café, por favor.'],['pt','pt-BR','Eu gostaria de um café, por favor.'],['ja','ja-JP','コーヒーを一杯ください。'],['zh','zh-CN','请给我一杯咖啡。'],['ko','ko-KR','커피 한 잔 주세요.'],['fr','fr-FR','Je voudrais un café, s’il vous plaît.'],['de','de-DE','Ich hätte gern einen Kaffee, bitte.'],['ar','ar-SA','أريد كوب قهوة من فضلك.'],['it','it-IT','Vorrei un caffè, per favore.']];
const scriptOK=(s,lang)=>typeof s==='string'&&s.trim().length>0&&s.length<=500&&({ja:/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,zh:/\p{Script=Han}/u,ko:/\p{Script=Hangul}/u,ar:/\p{Script=Arabic}/u}[lang]?.test(s)??/\p{Letter}/u.test(s));
export function boundedCanaryFetch(fetchImpl=fetch,{maxRequests=30,timeoutMs=12000,totalMs=180000,now=Date.now}={}){
 const deadline=now()+totalMs,requests=[];
 const call=async(url,options={})=>{
  if(adultProviderHold())throw adultProviderHoldError();
  const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443')||!['api.openai.com','generativelanguage.googleapis.com'].includes(u.hostname))throw Error('CANARY_PROVIDER_DENIED');
  if(requests.length>=maxRequests||now()>=deadline)throw Error('CANARY_BUDGET_EXHAUSTED');
  const body=JSON.parse(options.body||'{}');if(body.generationConfig)body.generationConfig.maxOutputTokens=Math.min(body.generationConfig.maxOutputTokens||512,1800);
  if(body.max_output_tokens)body.max_output_tokens=Math.min(body.max_output_tokens,1800);if(body.max_tokens)body.max_tokens=Math.min(body.max_tokens,1800);
  const row={provider:u.hostname==='api.openai.com'?'openai':'gemini',startedAt:now(),status:null,milliseconds:null};requests.push(row);
  const signal=AbortSignal.any([AbortSignal.timeout(Math.max(1,Math.min(timeoutMs,deadline-now()))),...(options.signal?[options.signal]:[])]);
  try{const r=await fetchImpl(url,{...options,body:JSON.stringify(body),redirect:'error',signal});row.status=r.status;const reader=r.body?.getReader(),chunks=[];let size=0;if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4*1024*1024){await reader.cancel();throw Error('CANARY_RESPONSE_TOO_LARGE')}chunks.push(value)}return new Response(Buffer.concat(chunks),{status:r.status,headers:r.headers});}finally{row.milliseconds=now()-row.startedAt;}
 };
 return {fetchImpl:call,summary:()=>requests.map(({provider,status,milliseconds})=>({provider,status,milliseconds}))};
}
export async function decodeCanaryAudio(bytes,provider){
 if(bytes.subarray(0,4).toString()!=='RIFF')throw Error('CANARY_AUDIO_CONTAINER');
 const {ffmpegBinary,validateAudioSignal}=await import('./ai-assessment.mjs');
 const output=await new Promise((resolve,reject)=>{const child=spawn(ffmpegBinary,['-nostdin','-loglevel','error','-protocol_whitelist','pipe','-f','wav','-i','pipe:0','-t','15','-vn','-ac','1','-ar','16000','-c:a','pcm_s16le','-f','wav','pipe:1'],{stdio:['pipe','pipe','ignore'],timeout:15000});const chunks=[];let size=0;child.stdout.on('data',chunk=>{size+=chunk.length;if(size>500000){child.kill();reject(Error('CANARY_AUDIO_SIZE'))}else chunks.push(chunk)});child.on('error',()=>reject(Error('CANARY_AUDIO_DECODER')));child.on('close',code=>code===0?resolve(Buffer.concat(chunks)):reject(Error('CANARY_AUDIO_DECODER')));child.stdin.on('error',()=>{});child.stdin.end(bytes)});
 validateAudioSignal(output);return output.toString('base64');
}
export async function runReleaseCanary({env=process.env,fetchImpl=fetch,conversation=requestConversation,synthesize=synthesizeSpeech,voice=voiceTurnSpeaking,translate=translateBatch,decode=decodeCanaryAudio,now=Date.now}={}){
 if(adultProviderHold()||adultProviderHold(env))throw adultProviderHoldError();
 const startedAt=now(),bounded=boundedCanaryFetch(fetchImpl,{now}),checks=[],recordings=new Map();
 async function check(kind,language,work){const start=now();try{const detail=await work();checks.push({kind,language,ok:true,milliseconds:now()-start,...detail})}catch(e){checks.push({kind,language,ok:false,milliseconds:now()-start,code:/^CANARY_[A-Z_]+$/.test(e.message)?e.message:e.name==='TimeoutError'?'TIMEOUT':'PROVIDER_OR_VALIDATION_FAILED'})}}
 for(const [language,locale,text] of samples){
  await check('conversation',language,async()=>{const r=await conversation('You are a cafe conversation partner. Reply in the requested target language in one short sentence. Return JSON only: {"reply":"one short sentence"}.',JSON.stringify({language,utterance:text}),{env,fetchImpl:bounded.fetchImpl,maxTokens:256,timeoutMs:12000,interactive:true});if(!scriptOK(r.value?.reply,language))throw Error('CANARY_WRONG_LANGUAGE_OR_EMPTY');return {provider:r.provider}});
  await check('speech',language,async()=>{const r=await synthesize(text,locale,{env,fetchImpl:bounded.fetchImpl,backoff:null});const bytes=Buffer.from(r.audio);if(bytes.length<100||bytes.length>2*1024*1024)throw Error('CANARY_AUDIO_SIZE');
   // Production synthesizeSpeech already rejects silent PCM. The decoder below
   // independently checks decodability and bounded duration, in memory only.
   const encoded=await decode(bytes,r.provider);recordings.set(language,{audio:'data:audio/wav;base64,'+encoded});return {provider:r.provider,bytes:bytes.length}});
 }
 for(const language of ['en','ja'])if(recordings.has(language))await check('voice-roundtrip',language,async()=>{const result=await voice({language,level:'A1',scenario:'cafe',messages:[],display_language:'en'},recordings.get(language),{env,fetchImpl:bounded.fetchImpl,backoff:null});if(!scriptOK(result.transcript,language)||!scriptOK(result.reply,language))throw Error('CANARY_WRONG_LANGUAGE_OR_EMPTY');return {audible:true}});
 await check('translation','ja',async()=>{const result=await translate([{text:'Choose a time for your next class.',language:'',protectedValues:[]}],'ja',{fetchImpl:bounded.fetchImpl});if(!scriptOK(result[0],'ja'))throw Error('CANARY_WRONG_LANGUAGE_OR_EMPTY');return {items:result.length}});
 return {format:1,status:checks.every(c=>c.ok)&&checks.length===23?'passed':'failed',startedAt:new Date(startedAt).toISOString(),finishedAt:new Date(now()).toISOString(),requestLimit:30,totalDeadlineSeconds:180,checks,requests:bounded.summary(),qualityLimit:'Script/shape/signal checks do not certify pronunciation or semantic correctness; Latin-language identity needs human review.'};
}
export async function migrateReleaseChecks(pool){await pool.query(`CREATE TABLE IF NOT EXISTS release_checks(run_id text PRIMARY KEY,revision text NOT NULL,status text NOT NULL,report jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz)`)}
export async function launchConfiguredCanary(pool,{env=process.env,run=runReleaseCanary}={}){
 if(adultProviderHold()||adultProviderHold(env))return;
 const id=env.READINESS_CANARY_RUN_ID;if(env.READINESS_CANARY_ENABLED!=='true'||!id)return;
 if(!/^[A-Za-z0-9_-]{8,80}$/.test(id))throw Error('CANARY_RUN_ID_INVALID');
 const revision=env.RAILWAY_GIT_COMMIT_SHA||env.CONTINUUM_RELEASE_REVISION||'unknown';
 const claim=await pool.query("INSERT INTO release_checks(run_id,revision,status) VALUES($1,$2,'running') ON CONFLICT DO NOTHING RETURNING run_id",[id,revision]);if(!claim.rows.length)return;
 try{const report=await withAIUsage(pool,'release-canary',()=>run({env}),{operationId:id});await pool.query('UPDATE release_checks SET status=$2,report=$3::jsonb,finished_at=now() WHERE run_id=$1',[id,report.status,JSON.stringify(report)]);console.info('RELEASE_CANARY_COMPLETED',JSON.stringify({runId:id,status:report.status,checks:report.checks.length,requests:report.requests.length}));}
 catch{await pool.query("UPDATE release_checks SET status='failed',report='{\"code\":\"CANARY_RUN_FAILED\"}',finished_at=now() WHERE run_id=$1",[id]);console.warn('RELEASE_CANARY_FAILED');}
}
export async function canaryReceipt(pool,id){if(adultProviderHold())return {status:'held',report:{checks:[],requests:[],reason:'ADULT_PROVIDER_HOLD'}};if(!id)return {status:'not-configured'};const row=(await pool.query('SELECT revision,status,report,created_at,finished_at FROM release_checks WHERE run_id=$1',[id])).rows[0];return row||{status:'not-started'}}
