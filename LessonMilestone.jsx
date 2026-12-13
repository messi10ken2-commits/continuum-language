import React,{useEffect,useId,useRef,useState} from 'react';
import {ArrowRight,Flag,Sparkles,Volume2,VolumeX,X} from 'lucide-react';
import {createPortal} from 'react-dom';
import {billingRequest} from './Membership.jsx';
import {playRewardSound} from './feedback-sound.mjs';
import {t} from './interface-runtime.mjs';
import './lesson-milestone.css';
import PremiumAdScene from './PremiumAdScene.jsx';
import {consumeLessonPromotion,currentLessonPromotion,mascotPromotion,prepareLessonPromotion,promotionAfterCompletion,restoreLessonPromotion} from './lesson-promotion.mjs';
import {isAppHidden} from './native-platform.mjs';

function MilestoneDialog({kind,label,title,art,children,onClose}){
 const dialog=useRef(null),titleId=useId();
 useEffect(()=>{
  const element=dialog.current;
  element.showModal();
  element.querySelector('[data-milestone-focus]')?.focus({preventScroll:true});
  return()=>element.close();
 },[]);
 return createPortal(<dialog ref={dialog} className={`lesson-milestone lesson-milestone-${kind}`} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose?.()}}>
  <div className="milestone-content">
   <span className="milestone-label"><Sparkles size={18} aria-hidden="true"/>{label}</span>
   <h2 id={titleId}>{title}</h2>
   <div className="milestone-art">{art}</div>
   {children}
  </div>
 </dialog>,document.body);
}

const completionEvent='continuum-lesson-completed';

export default function LessonMilestone({user,completionId,reward,visible=true}){
 const [rewardSeen,setRewardSeen]=useState(false);
 const playedReward=useRef(false);
 const waitingForReward=!!reward&&!rewardSeen;
 useEffect(()=>{
  if(!visible||!waitingForReward||playedReward.current)return;
  playedReward.current=true;
  void playRewardSound();
 },[visible,waitingForReward]);
 useEffect(()=>{
  if(!visible||waitingForReward||user?.role!=='learner'||!completionId)return;
  window.dispatchEvent(new CustomEvent(completionEvent,{detail:{userId:user.id,id:completionId}}));
 },[visible,waitingForReward,user?.id,user?.role,completionId]);

 if(!visible||!waitingForReward)return null;
 return <MilestoneDialog kind="reward" label={t('New reward unlocked')} title={reward.title} art={reward.art} onClose={()=>setRewardSeen(true)}>
  <p>{reward.description}</p>
  <button className="milestone-primary" data-milestone-focus onClick={()=>setRewardSeen(true)}>{t('Continue')}<ArrowRight size={18} aria-hidden="true"/></button>
 </MilestoneDialog>;
}

function PromotionDialog({creative,onFinish}){
 const video=useRef(null),lastPlayedPosition=useRef(0);
 const [reduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [videoUnavailable,setVideoUnavailable]=useState(reduced);
 const [muted,setMuted]=useState(true);
 const mascot=creative===mascotPromotion,duration=creative.seconds;
 const [seconds,setSeconds]=useState(reduced&&!mascot?0:duration);
 useEffect(()=>{
  window.dispatchEvent(new Event('continuum-lesson-ad-open'));
 },[]);
 useEffect(()=>{
  const element=video.current;
  // A failed or reduced-motion city video never forces a 30-second wait.
  if(videoUnavailable&&!mascot){setSeconds(0);return;}
  let elapsed=lastPlayedPosition.current*1000,lastTick=performance.now(),lastPosition=0,stalledFor=0,starting=false,active=true;
  const play=()=>{
   if(starting)return;
   starting=true;
   void element.play().catch(error=>{if(active&&error.name!=='AbortError')setVideoUnavailable(true);}).finally(()=>{starting=false});
  };
  const syncPlayback=()=>{
   lastTick=performance.now();
   if(!element)return;
   if(isAppHidden())element.pause();
   else if(!element.ended)play();
  };
  syncPlayback();
  document.addEventListener('visibilitychange',syncPlayback);
  window.addEventListener('continuum-native-visibility',syncPlayback);
  const timer=setInterval(()=>{
   const now=performance.now();
   const delta=now-lastTick;
   lastTick=now;
   if(isAppHidden())return;
   if(element){
    if(element.ended)return;
    if(element.paused)play();
    stalledFor=element.currentTime>lastPosition?0:stalledFor+delta;
    lastPosition=element.currentTime;
    if(stalledFor>=10000)setVideoUnavailable(true);
    return;
   }
   elapsed+=delta;
   const remaining=Math.max(0,Math.ceil(duration-elapsed/1000));
   setSeconds(remaining);
   if(!remaining)clearInterval(timer);
  },250);
  return()=>{
   active=false;
   element?.pause();
   clearInterval(timer);
   document.removeEventListener('visibilitychange',syncPlayback);
   window.removeEventListener('continuum-native-visibility',syncPlayback);
  };
 },[videoUnavailable,mascot,duration]);
 const scene=seconds>11?0:seconds>7?1:seconds>2?2:3;
 const label=t('Advertisement');
 const dismiss=()=>onFinish('skip');
 const report=()=>{
  if(onFinish('report'))window.dispatchEvent(new CustomEvent('continuum-native-navigation',{detail:{type:'report-ad',creativeId:creative.id}}));
 };
 return <MilestoneDialog kind="premium" label={label} title={t('Go further with Premium')} onClose={dismiss} art={videoUnavailable
  ?mascot?<PremiumAdScene key={scene} scene={scene}/>:<div className="milestone-city-fallback"><p>CONTINUUM PREMIUM</p><strong>{creative.city}</strong>{!reduced&&<p role="status">{t('Video could not be loaded.')}</p>}</div>
  :<video
   ref={video}
   className="premium-ad-video"
   src={creative.src}
   aria-label={mascot?label:label+' · '+creative.city}
   autoPlay
   muted={muted}
   playsInline
   disablePictureInPicture
   disableRemotePlayback
   onContextMenu={event=>event.preventDefault()}
   onPlay={({currentTarget})=>{if(isAppHidden())currentTarget.pause()}}
   onSeeking={({currentTarget})=>{
    if(Math.abs(currentTarget.currentTime-lastPlayedPosition.current)>.25)currentTarget.currentTime=lastPlayedPosition.current;
   }}
   onTimeUpdate={({currentTarget})=>{
    if(currentTarget.seeking||currentTarget.ended)return;
    lastPlayedPosition.current=currentTarget.currentTime;
    setSeconds(Math.max(1,Math.ceil(duration-currentTarget.currentTime)));
   }}
   onEnded={()=>setSeconds(0)}
   onError={()=>setVideoUnavailable(true)}
  />
 }>
  <div className="milestone-ad-toolbar" data-promotion-creative={creative.id}>
   <span className="milestone-ad-label">{label}</span>
   <div className="milestone-ad-actions">
    {!videoUnavailable&&<button className="milestone-sound" type="button" aria-label={t('Audio')} aria-pressed={!muted} onClick={()=>setMuted(!muted)}>
     {muted?<VolumeX size={20} aria-hidden="true"/>:<Volume2 size={20} aria-hidden="true"/>}
    </button>}
    <button className="milestone-close" type="button" data-milestone-focus onClick={dismiss}>{t('Skip ad')}<X size={18} aria-hidden="true"/></button>
   </div>
  </div>
  <div className="milestone-ad-footer">
   <progress className="milestone-timer" aria-label={label} value={duration-seconds} max={duration}/>
   {seconds===0&&<div className="milestone-choices">
    <button className="milestone-primary" onClick={()=>onFinish('premium')}>{t('Explore Premium')}<ArrowRight size={18} aria-hidden="true"/></button>
    <button className="milestone-skip" onClick={dismiss}>{t('Continue learning')}</button>
   </div>}
   <button className="milestone-report" type="button" onClick={report}><Flag size={15} aria-hidden="true"/>{t('Report advertisement')}</button>
  </div>
 </MilestoneDialog>;
}

export function LessonPromotion({user}){
 // Membership eligibility is shared by web and native apps.
 return <EligibleLessonPromotion key={user.id} user={user}/>;
}

function EligibleLessonPromotion({user}){
 const key='continuum-lesson-promotion:'+user.id;
 const [offer,setOffer]=useState(null);
 const shown=useRef(null),status=useRef(null),deferPending=useRef(false),state=useRef(restoreLessonPromotion());
 const save=()=>{
  try{localStorage.setItem(key,JSON.stringify(state.current))}catch{}
 };
 const show=()=>{
  if(status.current!=='free'||shown.current||deferPending.current||!state.current.pending)return;
  state.current=prepareLessonPromotion(state.current);
  save(); // Keep an already selected random clip stable across app restarts.
  const creative=currentLessonPromotion(state.current);
  if(creative){shown.current={creative};setOffer(shown.current);}
 };
 useEffect(()=>{
  if(user.role!=='learner')return;
  let active=true,revision=0;
  const queued=[];
  try{state.current=restoreLessonPromotion(JSON.parse(localStorage.getItem(key)))}catch{}
  const record=id=>{
   const next=promotionAfterCompletion(state.current,id);
   if(next===state.current)return;
   state.current=next;
   deferPending.current=false;
   save();
   show();
  };
  const completed=({detail})=>{
   if(detail?.userId!==user.id)return;
   if(status.current==='free')record(detail.id);
   else if(status.current===null)queued.push(detail.id);
  };
  const verify=()=>{
   const token=++revision;
   status.current=null;
   if(shown.current){shown.current=null;setOffer(null);}
   billingRequest().then(({membership})=>{
    if(!active||token!==revision)return;
    status.current=membership?.adFree===false?'free':'premium';
    if(status.current==='premium'){
     if(state.current.pending){state.current={...state.current,pending:0};save()}
     queued.length=0;
     return;
    }
    queued.splice(0).forEach(record);
    show();
   }).catch(()=>{});
  };
  window.addEventListener(completionEvent,completed);
  window.addEventListener('continuum-membership-changed',verify);
  verify();
  return()=>{
   active=false;
   window.removeEventListener(completionEvent,completed);
   window.removeEventListener('continuum-membership-changed',verify);
  };
 },[key,user.id,user.role]);
 if(!offer)return null;
 const finish=action=>{
  if(shown.current!==offer)return false; // One Skip/Report/Explore consumes exactly this offer.
  shown.current=null;
  deferPending.current=true;
  state.current=consumeLessonPromotion(state.current);
  save();
  setOffer(null);
  // Never play another pending ad over the report form or Premium navigation.
  // A remaining offer can be shown after the next new lesson or app launch.
  if(action==='premium')window.dispatchEvent(new Event('continuum-premium-request'));
  return true;
 };
 return <PromotionDialog creative={offer.creative} onFinish={finish}/>;
}
