import React,{useEffect,useRef,useState} from 'react';
import {t,tf} from './interface-runtime.mjs';
import {Native} from './native-runtime.mjs';
import {createApplePurchaseClient} from './apple-purchase-client.mjs';
export default function AppleSubscriptionPurchase({user,premium=false}){
 const [state,setState]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),client=useRef(null);
 useEffect(()=>{let live=true;const request=async(method='GET',body)=>{const r=await fetch('/api/billing/apple',{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error('Store verification is temporarily unavailable. Please try again.');return d;};
  const current=createApplePurchaseClient({native:Native,request,userId:user.id,isCurrent:()=>live,onChange:()=>window.dispatchEvent(new Event('continuum-membership-changed'))});client.current=current;
  const load=()=>current.load().then(d=>{if(live){setState(d);if(d.enabled)void current.recover().catch(()=>{});}}).catch(()=>{if(live){setState(null);setFailed(true);setMessage('Store verification is temporarily unavailable. Please try again.');}});
  void load();const recover=()=>{void current.recover().catch(()=>{});};let listener;
  void Native.addListener('storeTransactionUpdated',recover).then(handle=>{if(live)listener=handle;else void handle.remove();});
  window.addEventListener('continuum-native-resume',recover);window.addEventListener('online',recover);
  return()=>{live=false;client.current=null;void listener?.remove();window.removeEventListener('continuum-native-resume',recover);window.removeEventListener('online',recover)};
 },[user.id]);
 const run=async action=>{if(busy)return;setBusy(true);setMessage('');setFailed(false);try{const result=await action();setMessage(result.managed?'':result.cancelled?'Purchase cancelled.':result.pending?'Payment is pending approval. Premium will activate after verification.':result.transactionIds?.length===0?'No purchases to restore.':result.active===false?'Purchase verified. No active subscription was found.':'Purchases verified.');}catch{setFailed(true);setMessage('Purchase verification is incomplete. Please try again.');}finally{setBusy(false)}};
 return <section className="apple-purchase-panel" aria-label={t('App Store')} aria-busy={busy}>
  {message&&<p role={failed?'alert':'status'}>{t(message)}</p>}
  {!premium&&<>{state?.purchasesEnabled&&state.products.length?state.products.map(product=><div className="apple-purchase-plan" key={product.id}>
   <h4>{t(product.months===1?'Monthly':'Yearly')}</h4><p className="apple-purchase-price">{product.price} / {t(product.months===1?'Monthly':'Yearly')}</p>
   {product.trialDays>0&&<p>{tf('Eligible free trial: {0} days. Then {1} per billing period.',[product.trialDays,product.price])}</p>}
   <button className="primary" disabled={busy} onClick={()=>run(()=>client.current.purchase(product.id))}>{t('Subscribe with Apple')}</button>
  </div>):<p>{t('Store purchases are not available yet.')}</p>}
  <p className="settings-help">{t('Payment is charged to your Apple Account. Subscriptions renew automatically unless cancelled at least 24 hours before the current period ends. Manage or cancel in App Store settings.')}</p></>}
  <div className="settings-group"><button className="outline-button" disabled={busy||!state?.enabled} onClick={()=>run(()=>client.current.restore())}>{t('Restore purchases')}</button><button className="text-button" disabled={busy} onClick={()=>run(()=>Native.manageSubscriptions().then(()=>({managed:true})))}>{t('Manage subscription')}</button><button className="text-button" disabled={busy} onClick={()=>run(async()=>{const d=await client.current.load();setState(d);return client.current.recover()})}>{t('Refresh membership')}</button></div>
 </section>;
}
