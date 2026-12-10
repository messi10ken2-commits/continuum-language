// StoreKit reports transactions; only the authenticated server grants membership.
export function createApplePurchaseClient({native,request,userId,isCurrent=()=>true,onChange=()=>{}}){
 let busy=false;
 const check=()=>{if(!isCurrent())throw Error('Store account changed. Please reopen membership.');};
 const run=async work=>{if(busy)throw Error('A store operation is already in progress.');busy=true;try{check();return await work()}finally{busy=false}};
 const configuration=async(required=true)=>{const config=await request();check();if((required&&!config.enabled)||config.appleAccountToken!==userId)throw Error('Store verification is not configured for this environment.');return config};
 const verify=async id=>{
  check();const result=await request('POST',{transactionId:id});check();
  if(result.verified!==true)throw Error('Purchase verification is incomplete. Please try again.');
  await native.finishTransaction({transactionId:id});check();onChange();return result;
 };
 return {
  load:()=>run(async()=>{const config=await configuration(false);if(!config.enabled)return {...config,products:[]};const local=await native.localStoreKitStatus();check();if(local.enabled)return {...config,purchasesEnabled:false,products:[]};const result=await native.products();check();return {...config,products:result.products.filter(p=>config.productIds.includes(p.id)&&[1,12].includes(p.months))}}),
  purchase:id=>run(async()=>{const config=await configuration();if(!config.purchasesEnabled||!config.productIds.includes(id))throw Error('Store purchases are not available yet.');if((await native.localStoreKitStatus()).enabled)throw Error('Local test purchases cannot activate Premium.');check();const result=await native.purchase({productId:id,accountToken:userId});check();if(result.pending||result.cancelled)return result;if(result.environment==='local-testing'||!result.transactionId)throw Error('Purchase verification is incomplete. Please try again.');return verify(result.transactionId)}),
  recover:()=>run(async()=>{await configuration();const result=await native.pendingPurchases({accountToken:userId});check();for(const id of new Set(result.transactionIds))await verify(id);return result}),
  restore:()=>run(async()=>{await configuration();if((await native.localStoreKitStatus()).enabled)throw Error('Local test purchases cannot activate Premium.');const result=await native.restore();check();for(const id of new Set(result.transactionIds))await verify(id);return result}),
 };
}
