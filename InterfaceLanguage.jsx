import React,{useEffect,useSyncExternalStore} from 'react';
import {interfaceLanguages,interfaceDirection} from './interface-languages.mjs';
import {t,subscribeInterface,interfaceSnapshot,interfaceLanguage,interfaceStatus,translationFailures,chooseInterfaceLanguage,bindInterfaceAccount,retryInterfaceTranslations} from './interface-runtime.mjs';
import './interface-language.css';
export function useInterfaceLanguage(){useSyncExternalStore(subscribeInterface,interfaceSnapshot,()=>0);const language=interfaceLanguage();useEffect(()=>{if(typeof document!=='undefined'){document.documentElement.lang=language==='zh'?'zh-Hans':language;document.documentElement.dir=interfaceDirection(language)}},[language]);return language;}
export function useInterfaceAccount(user){useEffect(()=>{void bindInterfaceAccount(user)},[user?.id]);}
export function InterfaceLanguagePicker({compact=false}){
 const language=useInterfaceLanguage(),status=interfaceStatus();
 return <section className={compact?'interface-picker compact':'panel interface-picker'}><label><span>{t('Display language')}</span><select aria-label={t('Display language')} value={language} disabled={status.saving} onChange={e=>void chooseInterfaceLanguage(e.target.value)}>{interfaceLanguages.map(l=><option key={l.id} value={l.id} lang={l.id}>{l.name}</option>)}</select></label>{!compact&&<p>{t('Choose the language for menus and explanations. Your learning language stays the same.')}</p>}{status.saving&&<small role="status">{t('Saving…')}</small>}{status.preferenceError&&<small role="alert">{t('Could not save. Please try again.')}</small>}</section>;
}
// Both notice positions share one observer. Install it only while a real
// failure could be visible, and coalesce changes after React commits.
const watchers=new Set();
let visible=new Set(),stopWatching=null;
function publish(next){
 if(visible.size===next.size&&[...visible].every(place=>next.has(place)))return;
 visible=next;
 for(const notify of watchers)notify();
}
function rendered(el){
 if(!el||el.closest('[hidden],[inert],[aria-hidden="true"],template,script,style,.interface-translation-status,[data-lesson-translation-anchor]'))return false;
 if(!el.getClientRects().length)return false;
 if(el.checkVisibility)return el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true});
 for(let p=el;p;p=p.parentElement){
  const style=getComputedStyle(p);
  if(style.visibility!=='visible'||style.opacity==='0')return false;
 }
 return true;
}
function watchFailures(){
 let frame=0,observer=null,active=true;
 let candidates;
 const inspect=()=>{
  frame=0;
  if(!active)return;
  const {marked,plain}=candidates,next=new Set();
  for(const el of document.querySelectorAll('[data-translation-fallback]')){
   if(!marked.has(el.dataset.translationFallback)||!rendered(el))continue;
   const anchor=el.closest('.study-lesson')?.querySelector('[data-lesson-translation-anchor]');
   next.add(anchor||null);
  }
  // Legacy t() returns strings, not components. Only exact non-lesson UI
  // text qualifies; never infer a missing explanation from a tile or model.
  if(plain.size&&!next.has(null)){
   const walker=document.createTreeWalker(document.body,4);
   for(let node;node=walker.nextNode();){
    if(!plain.has(node.textContent.trim()))continue;
    const el=node.parentElement;
    if(!el||el.closest('.study-lesson,.lesson-translation,body [lang],[translate="no"],[contenteditable],input,textarea,code,pre,option')||!rendered(el))continue;
    next.add(null);break;
   }
  }
  publish(next);
 };
 const schedule=()=>{if(active&&!frame)frame=requestAnimationFrame(inspect);};
 const update=()=>{
  candidates=translationFailures();
  if(!candidates.marked.size){
   observer?.disconnect();observer=null;
   cancelAnimationFrame(frame);frame=0;publish(new Set());return;
  }
  if(!observer){
   observer=new MutationObserver(schedule);
   observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','inert','aria-hidden','open','class','style','lang','data-translation-fallback']});
  }
  schedule();
 };
 const recover=()=>{if(interfaceStatus().failed)retryInterfaceTranslations();};
 const unsubscribe=subscribeInterface(update);
 window.addEventListener('online',recover);window.addEventListener('continuum-native-resume',recover);
 window.addEventListener('resize',schedule);
 update();
 return ()=>{
  active=false;unsubscribe();observer?.disconnect();cancelAnimationFrame(frame);
  window.removeEventListener('online',recover);window.removeEventListener('continuum-native-resume',recover);
  window.removeEventListener('resize',schedule);
 };
}
function subscribeFailures(notify){
 watchers.add(notify);
 if(!stopWatching)stopWatching=watchFailures();
 return ()=>{watchers.delete(notify);if(!watchers.size){stopWatching();stopWatching=null;visible=new Set();}};
}
export function useVisibleTranslationFailure(anchor){
 return useSyncExternalStore(subscribeFailures,()=>anchor?!!anchor.current&&visible.has(anchor.current):visible.has(null),()=>false);
}
export function InterfaceTranslationStatus(){const language=useInterfaceLanguage(),visibleFailure=useVisibleTranslationFailure(),s=interfaceStatus();if(language==='en')return null;return <div className="interface-translation-status" role="status">{visibleFailure?<><span>{t('Some explanations are still shown in English. Retry translation.')}</span><button className="text-button" onClick={retryInterfaceTranslations}>{t('Try again')}</button></>:s.running?t('Preparing translations…'):null}</div>;}
export function TranslationNote(){const language=useInterfaceLanguage();return language==='en'?null:<p className="reference-hint">{t('AI-translated explanations; learning examples and audio keep their original language.')}</p>;}
