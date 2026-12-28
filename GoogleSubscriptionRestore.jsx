import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {t} from './interface-runtime.mjs';
import {createGooglePlayRestore} from './google-play-restore.mjs';
const Play=registerPlugin('ContinuumPlayBilling');
export default function GoogleSubscriptionRestore({user}){
 const [available,setAvailable]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),client=useRef(null);
 useEffect(()=>{
  let live=true;
  setAvailable(false);setBusy(false);setMessage('');setFailed(false);
  const request=async(method='GET',body)=>{
   const response=await fetch('/api/billing/store-sandbox',{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
   if(!response.ok)throw Error('Store verification is temporarily unavailable. Please try again.');
   return response.json();
  };
  const current=createGooglePlayRestore({native:Play,request,isCurrent:()=>live,onChange:()=>window.dispatchEvent(new Event('continuum-membership-changed'))});
  client.current=current;
  void current.available().then(ok=>{if(live)setAvailable(ok)});
  return()=>{live=false;client.current=null};
 },[user.id]);
 if(!available)return null;
 const restore=async()=>{
  const current=client.current;if(!current||busy)return;
  setBusy(true);setMessage('');setFailed(false);
  try{
   const result=await current.restore();if(current!==client.current)return;
   setFailed(result.failed>0);
   setMessage(result.failed?'Purchase verification is incomplete. Please try again.':result.pending?'Payment is pending approval. Premium will activate after verification.':result.verified===0?'No purchases to restore.':result.active?'Purchases verified.':'Purchase verified. No active subscription was found.');
  }catch{if(current===client.current){setFailed(true);setMessage('Purchase verification is incomplete. Please try again.');}}
  finally{if(current===client.current)setBusy(false)}
 };
 return <section className="apple-purchase-panel" aria-label={t('Google Play')} aria-busy={busy}>
  <button className="outline-button" disabled={busy} onClick={restore}>{t('Restore purchases')}</button>
  {message&&<p role={failed?'alert':'status'}>{t(message)}</p>}
 </section>;
}
