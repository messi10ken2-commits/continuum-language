import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {interfaceLanguages,interfaceDirection} from './interface-languages.mjs';
import {t,subscribeInterface,interfaceSnapshot,interfaceLanguage,interfaceStatus,chooseInterfaceLanguage,bindInterfaceAccount,retryInterfaceTranslations} from './interface-runtime.mjs';
import './interface-language.css';
export function useInterfaceLanguage(){useSyncExternalStore(subscribeInterface,interfaceSnapshot,()=>0);const language=interfaceLanguage();useEffect(()=>{if(typeof document!=='undefined'){document.documentElement.lang=language==='zh'?'zh-Hans':language;document.documentElement.dir=interfaceDirection(language)}},[language]);return language;}
export function useInterfaceAccount(user){useEffect(()=>{void bindInterfaceAccount(user)},[user?.id]);}
export function InterfaceLanguagePicker({compact=false}){
 const language=useInterfaceLanguage(),status=interfaceStatus();
 return <section className={compact?'interface-picker compact':'panel interface-picker'}><label><span>{t('Display language')}</span><select aria-label={t('Display language')} value={language} disabled={status.saving} onChange={e=>void chooseInterfaceLanguage(e.target.value)}>{interfaceLanguages.map(l=><option key={l.id} value={l.id} lang={l.id}>{l.name}</option>)}</select></label>{!compact&&<p>{t('Choose the language for menus and explanations. Your learning language stays the same.')}</p>}{status.saving&&<small role="status">{t('Saving…')}</small>}{status.preferenceError&&<small role="alert">{t('Could not save. Please try again.')}</small>}</section>;
}
export function useVisibleTranslationFailure(){useSyncExternalStore(subscribeInterface,interfaceSnapshot,()=>0);const language=interfaceLanguage(),revision=interfaceSnapshot(),[visibleFailure,setVisibleFailure]=useState(false);
 useEffect(()=>{
  const inspect=()=>{
   const texts=[],walker=document.createTreeWalker(document.body,4);
   for(let node;node=walker.nextNode();){
    const parent=node.parentElement;
    if(!parent||parent.closest('script,style,.interface-translation-status,.lesson-translation-notice,.lesson-translation,[hidden],[aria-hidden="true"]')||!parent.getClientRects().length)continue;
    texts.push(node.textContent);
   }
   setVisibleFailure(interfaceStatus({visibleTexts:texts}).failed);
  };
  const recover=()=>{if(interfaceStatus().failed)retryInterfaceTranslations();};
  window.addEventListener('online',recover);window.addEventListener('continuum-native-resume',recover);
  inspect();const observer=new MutationObserver(inspect);observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  return()=>{observer.disconnect();window.removeEventListener('online',recover);window.removeEventListener('continuum-native-resume',recover);};
 },[language,revision]);
 return visibleFailure;
}
export function InterfaceTranslationStatus(){const language=useInterfaceLanguage(),visibleFailure=useVisibleTranslationFailure(),s=interfaceStatus();if(language==='en')return null;return <div className="interface-translation-status" role="status">{visibleFailure?<><span>{t('Some explanations are still shown in English. Retry translation.')}</span><button className="text-button" onClick={retryInterfaceTranslations}>{t('Try again')}</button></>:s.running?t('Preparing translations…'):null}</div>;}
export function TranslationNote(){const language=useInterfaceLanguage();return language==='en'?null:<p className="reference-hint">{t('AI-translated explanations; learning examples and audio keep their original language.')}</p>;}
