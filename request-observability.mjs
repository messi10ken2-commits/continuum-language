// Bounded, process-local aggregates. Never retain URLs, headers, identities,
// prompts, transcripts, query strings or individual request logs.
export function requestCategory(path){
 path=String(path).split(/[?#]/,1)[0];
 if(path.startsWith('/api/health'))return 'health';
 if(path==='/api/localization')return 'translation';
 if(path==='/api/speech'||path.startsWith('/api/immersive/audio/'))return 'speech';
 if(path.startsWith('/api/speaking'))return 'conversation';
 if(path.startsWith('/api/skills'))return 'assessment';
 if(path.startsWith('/api/classroom'))return 'classroom';
 if(path.startsWith('/api/world'))return 'world-api';
 if(path.startsWith('/world-')||path.startsWith('/world/'))return 'world-assets';
 if(path.startsWith('/api/auth'))return 'authentication';
 return path.startsWith('/api/')?'other-api':'static';
}
export function createRequestMetrics({now=Date.now,maxSamples=300,windowMs=900000}={}){
 const groups=new Map(),startedAt=now();
 function record(category,{durationMs,status,aborted=false}){
  if(!['health','translation','speech','conversation','assessment','classroom','world-api','world-assets','authentication','other-api','static'].includes(category))return;
  let rows=groups.get(category)||[];rows=rows.filter(r=>now()-r.at<windowMs);rows.push({at:now(),ms:Math.max(0,Math.min(3600000,Number(durationMs)||0)),status,aborted});groups.set(category,rows.slice(-maxSamples));
 }
 function snapshot(){return {scope:'this-process',startedAt:new Date(startedAt).toISOString(),windowSeconds:windowMs/1000,maxSamplesPerCategory:maxSamples,categories:[...groups].map(([category,values])=>{const rows=values.filter(r=>now()-r.at<windowMs),times=rows.map(r=>r.ms).sort((a,b)=>a-b),percentile=p=>times.length?Math.round(times[Math.max(0,Math.ceil(times.length*p)-1)]):null;return {category,samples:rows.length,p50Ms:percentile(.5),p95Ms:percentile(.95),serverErrors:rows.filter(r=>r.status>=500).length,rejected:rows.filter(r=>r.status>=400&&r.status<500).length,aborted:rows.filter(r=>r.aborted).length}})};}
 function observe(req,res,path){const start=performance.now();let recorded=false;const finish=aborted=>{if(recorded)return;recorded=true;record(requestCategory(path),{durationMs:performance.now()-start,status:res.statusCode,aborted})};res.once('finish',()=>finish(false));res.once('close',()=>finish(!res.writableFinished));}
 return {record,snapshot,observe};
}
