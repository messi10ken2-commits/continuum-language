// QA-only restore client. Google Play reports purchases; the authenticated server
// decides entitlement and acknowledges eligible test purchases. Never log tokens.
export function createGooglePlayRestore({native,request,isCurrent=()=>true,onChange=()=>{}}){
  let busy=false;
  const check=()=>{if(!isCurrent())throw Error('Store account changed. Please reopen membership.');};
  const account=async()=>{
    check();
    const config=await request('GET');
    check();
    if(config?.googleRestoreEnabled!==true||typeof config?.googleObfuscatedAccountId!=='string'||!/^([a-f0-9]{64})$/.test(config.googleObfuscatedAccountId))
      throw Error('Store verification is not configured for this environment.');
    return config.googleObfuscatedAccountId;
  };
  return {
    available:async()=>{try{await account();return true}catch{return false}},
    restore:async()=>{
      if(busy)throw Error('A store operation is already in progress.');
      busy=true;
      try{
        const id=await account();
        const result=await native.queryTestSubscriptions({accountId:id});
        check();
        if(!Array.isArray(result?.purchases))throw Error('Store verification is incomplete. Please try again.');
        // An account can change even if the component has not yet unmounted.
        if(await account()!==id)throw Error('Store account changed. Please reopen membership.');
        const verified=new Set();
        let pending=0,ignored=0,failed=0,active=false;
        for(const p of result.purchases){
          check();
          if(p?.accountId!==id){ignored++;continue}
          if(p.state==='pending'){pending++;continue}
          if(p.state!=='purchased'||typeof p.token!=='string'||!/^[\x21-\x7e]{1,4096}$/.test(p.token)){ignored++;continue}
          if(verified.has(p.token))continue;
          if(await account()!==id)throw Error('Store account changed. Please reopen membership.');
          verified.add(p.token);
          // Only test purchases accepted by the existing server can affect access.
          let server;
          try{server=await request('POST',{provider:'google',purchase:p.token})}
          catch{check();failed++;continue}
          check();
          if(typeof server?.active!=='boolean'){failed++;continue}
          active=server.active;
          onChange();
        }
        return {verified:verified.size-failed,pending,ignored,failed,active};
      }finally{busy=false}
    }
  };
}
