import React,{useEffect,useRef,useState} from 'react';
import {t} from './interface-runtime.mjs';
import {classPaymentRequest} from './class-payment-client.mjs';
import {isNative} from './native-platform.mjs';

export function TaxSnapshot({status}){
 return <dl className="teacher-payment-totals"><div><dt>{t('Stripe Tax business details')}</dt><dd>{t(status.status==='active'?'Recorded':'Incomplete')}</dd></div><div><dt>{t('Active tax registrations')}</dt><dd>{status.activeRegistrations}{status.activeCountries.length?' · '+status.activeCountries.join(', '):''}</dd></div><div><dt>{t('Scheduled tax registrations')}</dt><dd>{status.scheduledRegistrations}</dd></div><div><dt>{t('Teacher statement')}</dt><dd>{t(status.statementCurrent?'Current':'Not confirmed or changed')}</dd></div><div><dt>{t('Individual tax review')}</dt><dd>{t(status.reviewCurrent?'Current':'Review required')}</dd></div></dl>;
}
function StripeTaxComponents({publishableKey,onChanged,onError}){
 const ref=useRef(null),callbacks=useRef({onChanged,onError});callbacks.current={onChanged,onError};
 useEffect(()=>{let active=true,instance,settings,registrations;
  const notifyError=()=>{if(active)callbacks.current.onError(t('Stripe Tax setup could not be opened. Try again or contact support.'));};
  const changed=()=>{if(active)callbacks.current.onChanged();};
  void import('@stripe/connect-js/pure').then(({loadConnectAndInitialize})=>{
   if(!active)return;
   instance=loadConnectAndInitialize({publishableKey,fetchClientSecret:async()=>{
    const d=await classPaymentRequest('/teacher/tax-session','POST',{});if(!active)throw Error('Tax setup closed.');return d.clientSecret;
   },appearance:{overlays:'dialog'}});
   settings=instance.create('tax-settings');settings.setHideProductTaxCodeSelector(true);settings.setOnTaxSettingsUpdated(changed);settings.setOnLoadError(notifyError);
   registrations=instance.create('tax-registrations');registrations.setOnAfterTaxRegistrationAdded(changed);registrations.setOnAfterTaxRegistrationExpired(changed);registrations.setOnLoadError(notifyError);
   ref.current?.replaceChildren(settings,registrations);
  }).catch(notifyError);
  return ()=>{active=false;settings?.remove();registrations?.remove();if(instance)void instance.logout().catch(()=>{});};
 },[publishableKey]);
 return <div className="stripe-tax-components" ref={ref}/>;
}
export default function TeacherTaxSetup({setup,connected,onReviewedChange}){
 const [open,setOpen]=useState(false),[status,setStatus]=useState(null),[basis,setBasis]=useState(''),[accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const request=async action=>{if(busy)return;setBusy(true);setMessage('');try{await action();}catch(e){setMessage(e.message);}finally{setBusy(false);}};
 const refresh=async()=>{const d=await classPaymentRequest('/teacher/tax-status','POST',{});setStatus(d);setBasis('');setAccepted(false);};
 const changed=()=>{setStatus(null);setBasis('');setAccepted(false);void classPaymentRequest('/teacher/tax-changed','POST',{}).then(()=>onReviewedChange?.()).catch(()=>setMessage('Tax setup changed. Refresh actual Stripe status before continuing.'));};
 if(!setup)return null;
 return <section className="class-payment-disclosure teacher-tax-setup"><h4>{t('Teacher tax setup')}</h4>
  <p>{t('Use your own Stripe Tax business details and real registrations. Applicable tax is added at checkout. You remain responsible for determining, reporting and paying taxes that apply to your lessons.')}</p>
  <p>{t('Recorded business details and zero tax do not establish a tax exemption. If you are unsure whether registration is required, seek qualified advice before confirming.')}</p>
  {message&&<p role="status">{t(message)}</p>}
  {!connected?<p>{t('Complete payment onboarding first.')}</p>:<>
   {isNative()?<p>{t('Open the Continuum website to manage Stripe Tax.')}</p>:setup.publishableKey?<button type="button" className="outline-button" onClick={()=>{setMessage('');setOpen(v=>!v);}}>{t(open?'Close Stripe Tax setup':'Open Stripe Tax setup')}</button>:<p>{t('Stripe Tax setup is not configured yet.')}</p>}
   {open&&setup.publishableKey&&!isNative()&&<StripeTaxComponents publishableKey={setup.publishableKey} onChanged={changed} onError={setMessage}/>}
   <button type="button" className="outline-button" disabled={busy} onClick={()=>void request(refresh)}>{t('Check current Stripe Tax status')}</button>
   {status&&<><TaxSnapshot status={status}/>{status.status==='active'&&<form className="class-form" onSubmit={e=>{e.preventDefault();void request(async()=>{await classPaymentRequest('/teacher/tax-statement','POST',{accepted,basis,version:setup.statementVersion,fingerprint:status.fingerprint});await refresh();setMessage('Teacher tax statement recorded. Individual review is separate.');onReviewedChange?.();});}}>
    <label>{t('Applicable registrations')}<select required value={basis} onChange={e=>setBasis(e.target.value)}><option value="">{t('Choose your situation')}</option>{status.activeRegistrations>0?<option value="registrations_recorded">{t('I recorded all required registrations in Stripe.')}</option>:<option value="none_required">{t('I have determined that no registration is required for my lessons.')}</option>}</select></label>
    <label><input required type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{t('I confirm these details are accurate and will update them if my obligations change. I understand that this is my declaration, not a tax exemption or platform approval.')}</label>
    <button className="primary" disabled={busy||!basis||!accepted}>{t('Record my tax statement')}</button>
   </form>}</>}
  </>}
 </section>;
}
