import React,{useEffect,useState} from 'react';
import TeacherTaxOperations from './TeacherTaxOperations.jsx';
import {classPaymentRequest,usdPrice} from './class-payment-client.mjs';
import {t} from './interface-runtime.mjs';
export default function ClassPaymentOperations(){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState(null);
 const load=async()=>{const policy=await classPaymentRequest('/policy');if(!policy.servicingEnabled){setData(null);return;}setData({...await classPaymentRequest('/admin'),salesEnabled:policy.enabled});};
 useEffect(()=>{void load().catch(e=>setError(e.message));},[]);
 const act=async()=>{if(busy||!selected)return;setBusy(true);setError('');try{await classPaymentRequest('/admin/'+selected.id+'/'+selected.action,'POST',{});setSelected(null);await load()}catch(e){setError(e.message)}finally{setBusy(false)}};
 if(!data)return <><TeacherTaxOperations/>{error&&<p role="alert">{t(error)}</p>}</>;
 return <><TeacherTaxOperations/><section className="panel"><h3>{t('Class payments')}</h3><p>{t('Review payments, refunds and teacher transfers. Bank payouts are managed in Stripe.')}</p>
  {!data.salesEnabled&&<p>{t("New paid bookings are closed. Existing payments can still be reviewed.")}</p>}{error&&<p role="alert">{t(error)}</p>}
  <button className="outline-button" disabled={busy} onClick={()=>void load().catch(e=>setError(e.message))}>{t('Refresh payment status')}</button>
  {data.payments.map(p=><article key={p.id} className="class-payment-disclosure"><p><b>{usdPrice(p.amount_minor)}</b> · {t(p.state)}</p>{p.total_minor!=null&&<p>{t('Tax')}: {usdPrice(p.tax_minor)} · {t('Total paid')}: {usdPrice(p.total_minor)}</p>}<p>{t('Teacher share')}: {usdPrice(p.teacher_minor)}</p>{p.refund_status&&<p>{t('Refund status')}: {t(p.refund_status)}</p>}<small>{p.booking_id}</small><div className="class-actions"><button className="outline-button" disabled={busy||p.state!=='paid'||p.disputed} onClick={()=>setSelected({id:p.id,action:'release'})}>{t('Review teacher transfer')}</button><button className="outline-button" disabled={busy||p.disputed||!['paid','transferred','refund_pending'].includes(p.state)} onClick={()=>setSelected({id:p.id,action:'refund'})}>{t('Review full refund')}</button></div></article>)}
  {selected&&<div role="group" aria-label={t('Confirm payment action')} className="class-payment-disclosure"><p>{t(selected.action==='release'?'Confirm that the class took place and there is no unresolved complaint before transferring the teacher share.':'Queue a full refund to the original payment method. An existing teacher transfer will be reversed first.')}</p><button className="primary" disabled={busy} onClick={act}>{t('Confirm payment action')}</button><button className="text-button" disabled={busy} onClick={()=>setSelected(null)}>{t('Cancel')}</button></div>}
 </section></>;
}
