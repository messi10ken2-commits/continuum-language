export async function worldRequest(path,body,method=body?'POST':'GET',signal){
 const controller=new AbortController(),abort=()=>controller.abort();if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,20000);
 try{const response=await fetch('/api/world'+path,{method,credentials:'same-origin',headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:controller.signal});const d=await response.json();if(!response.ok)throw Object.assign(Error(d.error||'World is temporarily unavailable.'),{status:response.status});return d;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
const worldRequests=new Map();
export function worldRequestFor(language='ja'){
 if(!['ja','en','es','pt'].includes(language))throw Error('Unsupported World language');
 if(!worldRequests.has(language))worldRequests.set(language,(path,body,method,signal)=>worldRequest(path+(language==='ja'?'':(path.includes('?')?'&':'?')+'language='+language),body,method,signal));
 return worldRequests.get(language);
}
