// Production mode is strictly serial and fixed to the approved deployment.
// Concurrency is only exercised against the disposable loopback server.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const production=process.argv.includes('--production');
const stats=values=>{const a=[...values].sort((a,b)=>a-b);return {samples:a.length,p50Ms:Math.round(a[Math.floor(a.length*.5)]),p95Ms:Math.round(a[Math.ceil(a.length*.95)-1]),maxMs:Math.round(a.at(-1))}};
let server,db,origin='https://continuum-language-production.up.railway.app',cookie,translations=[];
try{
 if(!production){
  process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
  ({testServer:server,db}=await import('../test-server.mjs'));origin='http://127.0.0.1:'+server.address().port;
  const r=await fetch(origin+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Reliability fixture',email:'reliability@example.test',password:'synthetic-reliability-password',role:'learner',adult:true})});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];await r.arrayBuffer();
  const {translationSource,protectSource}=await import('../localization-corpus.mjs'),{translationRevision,reviewedTranslation}=await import('../reviewed-interface-copy.mjs'),{interfaceCopy}=await import('../interface-copy.mjs'),{default:sources}=await import('../interface-sources.json',{with:{type:'json'}});
  translations=sources.map(text=>translationSource(text)).filter(s=>s&&!protectSource(s).values.length&&!reviewedTranslation(s.text,'ja')&&!interfaceCopy[s.text]?.ja).slice(0,4);assert.equal(translations.length,4);
  for(const s of translations){const key=createHash('sha256').update(JSON.stringify([translationRevision,'ja',s])).digest('hex');await db.query('INSERT INTO interface_translations(cache_key,translated) VALUES($1,$2) ON CONFLICT DO NOTHING',[key,'保存済みの確認用翻訳']);}
 }
 const cases={health:{path:'/api/health'},worldAssetHeaders:{path:'/world-tokyo/people/traveller.glb',options:{method:'HEAD'}},savedAudio:{path:'/api/speech',options:{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({text:'pão',locale:'pt-BR'})}}};
 if(!production)cases.cachedTranslation={path:'/api/localization',options:{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({locale:'ja',items:translations.map(s=>({text:s.text}))})}};
 const results=[];
 for(const concurrency of production?[1]:[1,2,4])for(const [name,request] of Object.entries(cases)){
  const values=[],statuses=[];let index=0;const n=production?3:6;
  await Promise.all(Array.from({length:Math.min(concurrency,n)},async()=>{while(index++<n){const start=performance.now(),r=await fetch(origin+request.path,{...request.options,redirect:'error',signal:AbortSignal.timeout(production?30000:20000)});statuses.push(r.status);assert.equal(r.status,200,name+' status');const bytes=await r.arrayBuffer();if(name==='savedAudio'){assert.match(r.headers.get('content-type'),/^audio\//);assert.ok(bytes.byteLength>100)}values.push(performance.now()-start);if(production)await new Promise(r=>setTimeout(r,250));}}));
  const row={name,concurrency,...stats(values),statuses};results.push(row);console.log(JSON.stringify(row));
 }
 const report={environment:production?'production-external-network':'isolated-loopback-pglite',providers:production?'bundled-audio-only':'disabled',productionConcurrency:1,measuredAt:new Date().toISOString(),results,limits:'Header/media transport and cached requests only. Includes network overhead; does not measure World GPU/render readiness, cold AI generation, production capacity or server-only latency.'};
 await mkdir('.media-build/reliability',{recursive:true});await writeFile('.media-build/reliability/'+(production?'production':'isolated')+'.json',JSON.stringify(report,null,2));
}finally{if(server)await new Promise(r=>server.close(r));await db?.close()}
