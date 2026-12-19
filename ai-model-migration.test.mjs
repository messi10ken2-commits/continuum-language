import test from 'node:test';
import assert from 'node:assert/strict';
import {translateBatch} from './localization-api.mjs';
import {assessSkill} from './ai-assessment.mjs';
import {synthesizeSpeech,speechKey} from './speech-service.mjs';
import {wavHasSpeechSignal} from './speech-audio-quality.mjs';
import {requestConversation} from './conversation-provider.mjs';
import {requestPatternBatch} from './pattern-provider.mjs';

const mockEnv={AI_MODEL_MIGRATION_TRIAL:'1',OPENAI_API_KEY:'mock-open',GEMINI_API_KEY:'mock-gemini'};
const pcm=Buffer.alloc(4800);
for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(Math.round(2000*Math.sin(i/15)),i);
const audio=()=>Response.json({steps:[{type:'model_output',content:[{type:'audio',data:pcm.toString('base64')}]}]});
const assessment={assessable:true,ratings:[3,2,3,4],evidence:['a','b','c','d'],feedback:'意味が伝わります。',nextStep:'理由を加えましょう。',strengths:['Clear'],corrections:[],transcript:'',cefr:{level:null,confidence:'low',limitations:'短いサンプル',evidence:[]},pronunciation:{assessable:false,ratings:[0,0,0,0],evidence:['','','',''],feedback:'No audio.'}};
const gemini=value=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify(value)}]}}]});
const luna=value=>Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
const writing={skill:'Writing',level:'A2',prompt:'Write a request.',language:'es',displayLanguage:'ja'};
async function using(env,fn){
 const keys=[...new Set([...Object.keys(mockEnv),'OPENAI_TRANSLATION_MODEL','OPENAI_ASSESSMENT_MODEL','OPENAI_CONVERSATION_MODEL','GEMINI_ASSESSMENT_MODEL'])];
 const prior=keys.map(k=>[k,process.env[k]]);
 try{for(const k of keys){if(env[k]!==undefined)process.env[k]=env[k];else delete process.env[k];}return await fn();}
 finally{for(const [k,v] of prior){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
}
test('trial sends speech directly to Gemini; all ten learning locale sample responses remain valid WAV and cache keys stay stable',async()=>{
 for(const [locale,text] of Object.entries({'ja-JP':'あした十時に会いましょう。','pt-BR':'O pão está na mesa.','es-ES':'Vamos al mercado.','en-US':'Meet me at the station.','zh-CN':'我们明天见。','ko-KR':'내일 만나요.','fr-FR':'On se retrouve demain.','de-DE':'Wir treffen uns morgen.','ar-SA':'نلتقي غدًا.','it-IT':'Ci vediamo domani.'})){
  const prior=speechKey(text,locale);let n=0;
  for(const voiceProfile of ['default','hana']){
   const r=await synthesizeSpeech(text,locale,{env:{...mockEnv,OPENAI_TTS_MODEL:'gpt-4o-mini-tts-2025-12-15'},voiceProfile,fetchImpl:async (url,opts)=>{
    n++;assert.match(url,/generativelanguage\.googleapis\.com/);const b=JSON.parse(opts.body);
    assert.equal(b.generation_config.speech_config[0].voice,voiceProfile==='hana'?'Aoede':'Kore');
    assert.equal(b.store,false);assert.equal(b.response_format.sample_rate,24000);return audio();
   }});assert.ok(wavHasSpeechSignal(r.audio));
  }
  assert.equal(n,2);assert.equal(speechKey(text,locale),prior);
 }
});
test('retiring speech never runs in trial when Gemini is unavailable; trial off preserves legacy request',async()=>{
 await assert.rejects(synthesizeSpeech('Hello.','en-US',{env:{...mockEnv,GEMINI_API_KEY:''},fetchImpl:async()=>assert.fail('no legacy OpenAI traffic')}),e=>e.status===503);
 const result=await synthesizeSpeech('Hello.','en-US',{env:{OPENAI_API_KEY:'mock-open'},fetchImpl:async(url,opts)=>{assert.match(url,/audio\/speech$/);assert.equal(JSON.parse(opts.body).model,'gpt-4o-mini-tts');return new Response(pcm);}});
 assert.equal(result.provider,'openai');
});
test('Luna localization enforces the strict schema and restores protected examples; unmodified default still uses Chat Completions',async()=>{
 for(const trial of [true,false])await using(trial?mockEnv:{OPENAI_API_KEY:'mock-open'},async()=>{
   const out=await translateBatch([{text:'Say “quiero café”.',language:'es',protectedValues:['quiero café']}],'ja',{fetchImpl:async(url,opts)=>{
    const b=JSON.parse(opts.body);const s=JSON.parse((b.input||b.messages)[1].content)[0].text;
    assert.equal(b.store,false);const jsonFormat=b.text?.format||b.response_format?.json_schema;assert.equal(jsonFormat.strict,true);
    const translations={translations:['と発音：'+s]};
    if(trial){assert.match(url,/\/responses$/);assert.equal(b.model,'gpt-6-luna');assert.equal(b.reasoning.effort,'none');assert.equal(b.temperature,undefined);return luna(translations);}
    assert.match(url,/chat\/completions$/);assert.equal(b.model,'gpt-4o-mini');return Response.json({choices:[{message:{content:JSON.stringify(translations)}}]});
   }});
   assert.match(out[0],/quiero café/);
 });
});
test('writing trial is structured and a provider model-not-found uses Gemini; generic 404 never invokes another provider',async()=>{
 await using(mockEnv,async()=>{
  for(const mode of ['success','model_not_found','route_missing']){
   const calls=[];
   const result=assessSkill(writing,'Me gustaría comprar un billete para mañana, por favor.',{fetchImpl:async(url,opts)=>{
    calls.push(url);if(calls.length===2)return gemini(assessment);
    assert.match(url,/\/responses$/);
    const b=JSON.parse(opts.body);assert.equal(b.model,'gpt-6-luna');assert.equal(b.text.format.strict,true);assert.equal(b.reasoning.effort,'none');assert.equal(b.store,false);
    return mode==='success'?luna(assessment):Response.json({error:{code:mode}},{status:404});
   }});
   if(mode==='route_missing'){await assert.rejects(result,/response is saved/);assert.equal(calls.length,1);}
   else{const r=await result;assert.equal(r.score,75);assert.deepEqual(r.corrections,[]);assert.equal(r.model,mode==='success'?'gpt-6-luna':'gemini-2.5-flash');assert.equal(calls.length,mode==='success'?1:2);}
  }
 });
});
test('conversation and OpenAI-only pattern analysis select Luna without changing the Gemini pattern preference',async()=>{
 await using(mockEnv,async()=>{
  const calls=[];
  const opts={fetchImpl:async(url,init)=>{const b=JSON.parse(init.body);calls.push(url);if(url.includes('openai')){assert.equal(b.model,'gpt-6-luna');assert.equal(b.reasoning.effort,'none');return luna({ok:true});}return gemini({ok:true});}};
  assert.equal((await requestConversation('fixture','input',opts)).model,'gpt-6-luna');
  assert.equal((await requestPatternBatch('fixture','input',opts)).provider,'Gemini');
  delete process.env.GEMINI_API_KEY;
  assert.equal((await requestPatternBatch('fixture','input',opts)).model,'gpt-6-luna');
  assert.match(calls[1],/googleapis/);
 });
});
