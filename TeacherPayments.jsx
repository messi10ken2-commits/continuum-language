import React,{useEffect,useState} from 'react';
import TeacherTaxSetup from './TeacherTaxSetup.jsx';
import {t} from './interface-runtime.mjs';
import {classPaymentRequest,openClassPayment,usdPrice} from './class-payment-client.mjs';
export default function TeacherPayments(){
 const [data,setData]=useState(null),[price25,set25]=useState(''),[price50,set50]=useState(''),[country,setCountry]=useState('JP'),[accepted,setAccepted]=useState(false),[paid,setPaid]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const load=async()=>{const d=await classPaymentRequest('/teacher');setData(d);const p25=d.draftAllowed?d.draft?.price25:(d.profile?.price25||d.draft?.price25),p50=d.draftAllowed?d.draft?.price50:(d.profile?.price50||d.draft?.price50);set25(p25?(p25/100).toFixed(2):'');set50(p50?(p50/100).toFixed(2):'');setCountry(d.profile?.country||d.countries[0]||'JP');setPaid(d.profile?.enabled||false);setAccepted(false)};
 useEffect(()=>{void load().catch(()=>setMessage('Payment settings could not be loaded.'));},[]);
 const run=async action=>{if(busy)return;setBusy(true);setMessage('');try{await action();await load()}catch(e){setMessage(e.message)}finally{setBusy(false)}};
 if(!data)return <p role="status">{t(message||'Loading payment settings…')}</p>;
 return <section className="panel teacher-payments" aria-busy={busy}><h3>{t('Lesson prices and payouts')}</h3>
  {message&&<p role="status">{t(message)}</p>}
  {!data.enabled?<p>{t('Class payments are not enabled for this environment.')}</p>:<>
   <p>{t('Set separate USD prices for 25 and 50 minute one-to-one lessons. Stripe processing fees are paid from Continuum’s commission.')}</p>
   <form className="class-form" onSubmit={e=>{e.preventDefault();void run(async()=>{await classPaymentRequest('/teacher','PUT',{price25:Math.round(Number(price25)*100),price50:Math.round(Number(price50)*100),enabled:paid,policyVersion:data.policy.version});setMessage('Payment settings saved.');})}}>
    <label>{t('25 minute lesson · USD')}<input type="number" inputMode="decimal" min="1" max="1000" step="0.01" required value={price25} onChange={e=>set25(e.target.value)}/></label>
    <label>{t('50 minute lesson · USD')}<input type="number" inputMode="decimal" min="1" max="1000" step="0.01" required value={price50} onChange={e=>set50(e.target.value)}/></label>
    <label><input type="checkbox" checked={paid} disabled={!data.profile?.transfersActive&&!paid} onChange={e=>setPaid(e.target.checked)}/>{t('Accept paid lesson bookings')}</label>
    <p>{t('Commission falls with completed paid teaching hours: 30% below 20 hours, 25% from 20 hours, 20% from 100 hours, and 15% from 400 hours. Free pilot lessons do not count.')}</p>
    <label><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{t('I accept the class payment and cancellation policy.')}</label>
    <p>{t('Full refund for learner cancellation at least 12 hours before class or any teacher cancellation. Late learner cancellations and no-shows have no automatic refund. Disputes and teacher no-shows can be reviewed.')}</p>
    <button className="primary" disabled={busy||!accepted}>{t('Save payment settings')}</button>
   </form>
  </>}
  {data.draftAllowed&&<form className="class-form teacher-price-draft" onSubmit={e=>{e.preventDefault();void run(async()=>{await classPaymentRequest('/teacher/price-draft','PUT',{price25:Math.round(Number(price25)*100),price50:Math.round(Number(price50)*100),accepted,policyVersion:data.policy.version,revision:data.draft.revision});setMessage('Price draft saved. Paid bookings remain closed.');});}}>
    <h4>{t('Prepare lesson prices before launch')}</h4><p>{t('Save draft prices and accept the payment policy. This does not open paid bookings or activate your listing.')}</p>
    <label>{t('25 minute lesson · USD')}<input type="number" inputMode="decimal" min="1" max="1000" step="0.01" required value={price25} onChange={e=>set25(e.target.value)}/></label>
    <label>{t('50 minute lesson · USD')}<input type="number" inputMode="decimal" min="1" max="1000" step="0.01" required value={price50} onChange={e=>set50(e.target.value)}/></label>
    <p>{t('Commission falls with completed paid teaching hours: 30% below 20 hours, 25% from 20 hours, 20% from 100 hours, and 15% from 400 hours. Free pilot lessons do not count.')}</p>
    <p>{t('Applicable tax is added at checkout. Review the total before paying.')}</p>
    <p>{t('Full refund for learner cancellation at least 12 hours before class or any teacher cancellation. Late learner cancellations and no-shows have no automatic refund. Disputes and teacher no-shows can be reviewed.')}</p>
    <label><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{t('I accept the class payment and cancellation policy.')}</label>
    <button className="primary" disabled={busy||!accepted}>{t('Save price draft')}</button>{data.draft?.acceptedAt&&<p>{t('Draft policy consent recorded')}: {new Date(data.draft.acceptedAt).toLocaleDateString()}</p>}
   </form>}
  {(data.enabled||data.onboardingEnabled)&&<>
   {!data.enabled&&<p>{t('You can complete payout onboarding before paid bookings open.')}</p>}
   <div className="class-actions"><label>{t('Teacher payout country')}<select value={country} disabled={busy||data.profile?.connected} onChange={e=>setCountry(e.target.value)}>{data.countries.map(c=><option key={c} value={c}>{c}</option>)}</select></label><button className="outline-button" disabled={busy} onClick={()=>run(async()=>{const d=await classPaymentRequest('/teacher/onboarding','POST',{country});await openClassPayment(d.url)})}>{t('Set up teacher payouts')}</button><button className="outline-button" disabled={busy||!data.profile?.connected} onClick={()=>run(()=>classPaymentRequest('/teacher/refresh','POST',{}))}>{t('Refresh payout status')}</button><button className="text-button" disabled={busy||!data.profile?.connected} onClick={()=>run(async()=>{const d=await classPaymentRequest('/teacher/dashboard','POST',{});await openClassPayment(d.url)})}>{t('Open payout dashboard')}</button></div>
   <p role="status">{t('Saved payout status (not freshly checked)')}: {t(data.profile?.transfersActive?'Recorded':'Incomplete')}</p>
  </>}
  <TeacherTaxSetup setup={data.taxSetup} connected={data.profile?.connected} onReviewedChange={()=>void load().catch(e=>setMessage(e.message))}/>
  <dl className="teacher-payment-totals"><div><dt>{t('Transferred to Stripe')}</dt><dd>{usdPrice(data.totals.transferred)}</dd></div><div><dt>{t('Paid classes awaiting review or completion')}</dt><dd>{usdPrice(data.totals.awaiting_completion)}</dd></div><div><dt>{t('Lesson tax transferred')}</dt><dd>{usdPrice(data.totals.tax_transferred||0)}</dd></div></dl>
  <p><a href="/class-payment-policy" target="_blank" rel="noopener noreferrer">{t('Class payment policy')}</a></p><p>{t('Teacher earnings are released after the class and owner review. A Stripe transfer is separate from a bank payout.')}</p>
 </section>;
}
