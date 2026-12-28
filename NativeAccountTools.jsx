import {SettingsAction,SettingsToggle} from './SettingsControls.jsx';
import {Bell,Clock3,Share2,CreditCard,RotateCcw,Trash2,Sparkles,Check} from 'lucide-react';
import LocalStoreKitTools from './LocalStoreKitTools.jsx';
import NativeNotificationSettings from './NativeNotificationSettings.jsx';
import React,{useEffect,useState} from 'react';
import {LocalNotifications} from '@capacitor/local-notifications';import {Share} from '@capacitor/share';
import {isNativeIOS} from './native-platform.mjs';
import {Native} from './native-runtime.mjs';import {t} from './interface-runtime.mjs';
export default function NativeAccountTools({user}){
 const [time,setTime]=useState('20:00'),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [reminderEnabled,setReminderEnabled]=useState(false),[reminderReady,setReminderReady]=useState(false),[savedTime,setSavedTime]=useState(null);
 useEffect(()=>{let live=true;LocalNotifications.getPending().then(({notifications})=>{if(!live)return;const entry=notifications?.find(n=>n.id===9001);setReminderEnabled(!!entry);const on=entry?.schedule?.on;if(Number.isInteger(on?.hour)&&Number.isInteger(on?.minute)){const value=String(on.hour).padStart(2,'0')+':'+String(on.minute).padStart(2,'0');setTime(value);setSavedTime(value);}}).catch(()=>{}).finally(()=>{if(live)setReminderReady(true)});return()=>{live=false}},[user.id]);
 const [deletionStatus,setDeletionStatus]=useState(null);
 useEffect(()=>{let live=true;fetch('/api/account/deletion-request').then(r=>r.ok?r.json():null).then(d=>{if(live)setDeletionStatus(d)}).catch(()=>{});return()=>{live=false}},[user.id]);
 const [ai,setAI]=useState(()=>localStorage.getItem('continuumNativeAIConsent:v1:'+user.id)==='yes');
 const run=async action=>{if(busy)return;setBusy(true);setNotice('');try{await action()}catch(e){setNotice(e.message)}finally{setBusy(false)}};
 const validTime=/^([01]\d|2[0-3]):[0-5]\d$/.test(time);
 const remind=()=>run(async()=>{
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return;
  const permission=await LocalNotifications.requestPermissions();if(permission.display!=='granted')throw Error(t('Notification permission is not enabled.'));
  const [hour,minute]=time.split(':').map(Number);
  await LocalNotifications.cancel({notifications:[{id:9001}]});
  try{await LocalNotifications.schedule({notifications:[{id:9001,title:'Continuum',body:t('Your next chapter awaits'),schedule:{on:{hour,minute},repeats:true},extra:{section:'learn'}}]});}catch(error){setReminderEnabled(false);setSavedTime(null);throw error;}setReminderEnabled(true);setSavedTime(time);setNotice(t('Learning reminder saved.'));
 });
 const removeReminder=()=>run(async()=>{await LocalNotifications.cancel({notifications:[{id:9001}]});setReminderEnabled(false);setNotice(t('Learning reminder removed.'));});
 const deletion=()=>run(async()=>{
  const r=await fetch('/api/account/deletion-request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password,confirm:true})});const data=await r.json();if(!r.ok)throw Error(data.error);
  setPassword('');setConfirm(false);setNotice(t('Your deletion request is saved in Support. The team will confirm completion there.'));
 });
 const restore=()=>run(async()=>{
   const result=await Native.restore();if(!result.transactionIds.length){setNotice(t('No purchases to restore.'));return;}
   const configuration=await fetch('/api/billing/apple').then(r=>r.ok?r.json():({enabled:false}));
   if(!configuration.enabled)throw Error(t('Store verification is not configured for this environment.'));
   for(const id of result.transactionIds){const r=await fetch('/api/billing/apple',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({transactionId:id})});const verified=await r.json();if(!r.ok||verified.verified!==true)throw Error(t('Purchase verification is incomplete. Please try again.'));await Native.finishTransaction({transactionId:id});}
   window.dispatchEvent(new Event('continuum-membership-changed'));setNotice(t('Purchases restored.'));

 });
 return <section className="native-tools native-settings" aria-label={t('App settings')}>
  <h3>{t('App settings')}</h3>{notice&&<p className="settings-notice" role="status">{t(notice)}</p>}
  <div className="settings-group"><SettingsToggle label="Optional AI services" Icon={Sparkles} checked={ai} onChange={allowed=>{setAI(allowed);localStorage.setItem('continuumNativeAIConsent:v1:'+user.id,allowed?'yes':'no');if(!allowed)window.dispatchEvent(new Event('pagehide'));}} description="Allow Continuum to send my submitted text, recorded speech and learning context to OpenAI or Google Gemini for AI conversation and feedback. I can turn this off here. Regular lessons remain available."/></div>
  {isNativeIOS()&&<NativeNotificationSettings/>}
  <h3>{t('Learning reminder')}</h3><div className="settings-group">
   <SettingsToggle label="Learning reminder" Icon={Bell} checked={reminderEnabled} disabled={busy||!reminderReady||(!reminderEnabled&&!validTime)} onChange={enabled=>enabled?remind():removeReminder()}/>
   <label className="settings-time"><Clock3 size={20} aria-hidden="true"/><span>{t('Reminder time')}</span><input aria-label={t('Reminder time')} type="time" value={time} disabled={busy||!reminderReady} onChange={e=>setTime(e.target.value)}/></label>
   {reminderEnabled&&time!==savedTime&&<SettingsAction label="Save reminder" Icon={Check} disabled={busy||!validTime} onClick={remind}/>}
  </div>
  <div className="settings-group settings-sharing"><SettingsAction label="Share Continuum" Icon={Share2} disabled={busy} onClick={()=>run(()=>Share.share({title:'Continuum',text:t('One continuous record—across self-study and every class.'),url:'https://continuum-language-production.up.railway.app'}))}/></div>
  {isNativeIOS()&&user.role==='learner'&&<LocalStoreKitTools user={user}/>}
  {isNativeIOS()&&user.role==='learner'&&<><h3>{t('App Store')}</h3><p className="settings-help">{t('Manage or restore your subscription in the app where you purchased it.')}</p><div className="settings-group">
   <SettingsAction label="Manage subscription" Icon={CreditCard} disabled={busy} onClick={()=>run(()=>Native.manageSubscriptions())}/>
   <SettingsAction label="Restore purchases" Icon={RotateCcw} disabled={busy} onClick={restore}/>
  </div></>}
  <details className="setting-row settings-danger-section"><summary><Trash2 size={20} aria-hidden="true"/><span>{t('Account deletion')}</span></summary><div className="setting-content">
   <p>{t('Deletion removes your account, learning records, private class content and saved audio. Required payment records and minimal shared class history may remain under the published retention policy. Future classes are cancelled when deletion is completed.')}</p>{deletionStatus?.processingDays&&<p>{t('Processing time (days)')}: {deletionStatus.processingDays}</p>}{deletionStatus?.retentionDays&&<p>{t('Retention review (days)')}: {deletionStatus.retentionDays}</p>}<p>{t('Request deletion of your account and personal learning data. Subscription cancellation is separate. The team will confirm the processing time and completion in Support.')}</p>
   {!confirm?<SettingsAction label="Request account deletion" Icon={Trash2} danger onClick={()=>setConfirm(true)}/>:<form onSubmit={e=>{e.preventDefault();deletion()}}><label>{t('Confirm your password')}<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="outline-button native-danger" disabled={busy}>{t('Confirm deletion request')}</button><button type="button" className="text-button" onClick={()=>{setConfirm(false);setPassword('')}}>{t('Cancel')}</button></form>}
  </div></details>
 </section>;
}

