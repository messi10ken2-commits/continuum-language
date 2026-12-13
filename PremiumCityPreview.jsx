import React,{useEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {Play,X} from 'lucide-react';
import {cityPromotionFor} from './premium-city-pv.mjs';
import {isAppHidden} from './native-platform.mjs';
import {t} from './interface-runtime.mjs';
import './premium-city-preview.css';

export default function PremiumCityPreview({language}){
 const creative=cityPromotionFor(language);
 return creative?<CityPreview key={creative.id} creative={creative}/>:null;
}

function CityPreview({creative}){
 const [open,setOpen]=useState(false),[failed,setFailed]=useState(false);
 const video=useRef(null),opener=useRef(null);
 useEffect(()=>{
  const pauseWhenHidden=()=>{if(isAppHidden())video.current?.pause();};
  const pauseForLessonAd=()=>video.current?.pause();
  document.addEventListener('visibilitychange',pauseWhenHidden);
  window.addEventListener('continuum-native-visibility',pauseWhenHidden);
  window.addEventListener('continuum-lesson-ad-open',pauseForLessonAd);
  return()=>{
   document.removeEventListener('visibilitychange',pauseWhenHidden);
   window.removeEventListener('continuum-native-visibility',pauseWhenHidden);
   window.removeEventListener('continuum-lesson-ad-open',pauseForLessonAd);
  };
 },[]);
 useEffect(()=>{const element=video.current;return()=>element?.pause();},[open,failed]);
 const play=()=>{
  // Native Safari can require play() to happen inside this same user gesture.
  // Until the gesture there is no video element and no media request.
  flushSync(()=>{setFailed(false);setOpen(true)});
  video.current?.focus();
  void video.current?.play().catch(()=>{}); // Native player retains its own Play control.
 };
 const close=()=>{
  video.current?.pause();
  flushSync(()=>{setOpen(false);setFailed(false)});
  opener.current?.focus();
 };
 return <section className="premium-city-preview" aria-label={t('Premium city preview')}>
  <div className="premium-city-preview-heading">
   <div><span className="eyebrow">{t('Premium city preview')}</span><h3>{creative.city}</h3></div>
   {open
    ?<button type="button" className="outline-button" onClick={close}><X size={18} aria-hidden="true"/>{t('Close video')}</button>
    :<button ref={opener} type="button" className="outline-button" onClick={play}><Play size={18} aria-hidden="true"/>{t('Watch the 30-second preview')}</button>}
  </div>
  {open&&(failed?<p role="status">{t('Video could not be loaded.')} <button type="button" className="text-button" onClick={play}>{t('Try again')}</button></p>
   :<video ref={video} src={creative.src} aria-label={creative.city+' · '+t('Premium city preview')} tabIndex={0} controls playsInline preload="none" onError={()=>setFailed(true)}/>)}
 </section>;
}
