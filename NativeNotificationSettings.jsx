import {SettingsAction,SettingsToggle} from './SettingsControls.jsx';
import {BellOff} from 'lucide-react';
import React,{useEffect,useState} from 'react';import {remotePushManager} from './native-push.mjs';import {t} from './interface-runtime.mjs';
export default function NativeNotificationSettings(){
 const [ready,setReady]=useState(false),[selected,setSelected]=useState(()=>remotePushManager()?.preferences()||[]),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{let live=true;remotePushManager()?.configuration().then(d=>{if(live)setReady(d.enabled)}).catch(()=>{});return()=>{live=false}},[]);
 const update=async(enabled,categories=selected)=>{if(busy)return;setBusy(true);setNotice('');try{if(enabled)await remotePushManager().enable(categories);else await remotePushManager().disable();setSelected(enabled?categories:[]);setNotice('Notification settings saved.')}catch{setSelected(remotePushManager()?.preferences()||[]);setNotice('Notification settings could not be saved. Try again.')}finally{setBusy(false)}};
 return <section className="native-notification-settings"><h3>{t('Remote notifications')}</h3>{!ready&&<p className="settings-help">{t('Notifications are in preparation. Existing learning reminders still work.')}</p>}<div className="settings-group">
 {[["classes","Class updates"],["messages","Class messages"],["learning","Practice updates"]].map(([value,label])=><SettingsToggle key={value} label={label} checked={selected.includes(value)} disabled={busy||!ready} onChange={enabled=>{const next=enabled?[...new Set([...selected,value])]:selected.filter(x=>x!==value);void update(next.length>0,next)}}/>)}
 <SettingsAction label="Turn off notifications" Icon={BellOff} disabled={busy} onClick={()=>void update(false)}/>
 </div>{notice&&<p className="settings-notice" role="status">{t(notice)}</p>}</section>;
}
