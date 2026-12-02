// Read only the backup verifier's aggregate receipt over the private network.
export function createRestoreReceipt({env=process.env,fetchImpl=fetch,now=Date.now}={}){
 let cached;
 return async()=>{
  if(cached&&now()-cached.at<30000)return cached.value;
  let value={status:'unavailable',verifiedAt:null,contentFingerprintsMatched:false};
  if(env.ERASURE_JOURNAL_ENABLED==='true'&&/^[a-f0-9]{64}$/i.test(env.ERASURE_JOURNAL_TOKEN||''))try{
   const r=await fetchImpl('http://continuum-operations.railway.internal:8080/backup-receipt',{headers:{Authorization:'Bearer '+env.ERASURE_JOURNAL_TOKEN},redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error();
   const d=await r.json(),stamp=Date.parse(d.verifiedAt);if(!Number.isFinite(stamp)||stamp>now()+300000)throw Error();
   value={status:d.status==='verified'&&now()-stamp<26*3600000?'verified':'stale',verifiedAt:new Date(stamp).toISOString(),contentFingerprintsMatched:d.contentFingerprintsMatched===true,recoverySafe:d.recoverySafe===true};
  }catch{}
  cached={at:now(),value};return value;
 };
}
