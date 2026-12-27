import React,{useEffect,useState} from 'react';
import {classPaymentRequest,usdPrice} from './class-payment-client.mjs';
import {t} from './interface-runtime.mjs';
import {TaxSnapshot} from './TeacherTaxSetup.jsx';

export default function TeacherTaxOperations(){
 const [teachers,setTeachers]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(''),[status,setStatus]=useState(null),[note,setNote]=useState(''),[confirmed,setConfirmed]=useState(false);
 const load=async()=>{const p=await classPaymentRequest('/policy');if(!p.taxReviewEnabled){setTeachers(null);return;}setTeachers((await classPaymentRequest('/admin/teacher-tax')).teachers);};
 useEffect(()=>{void load().catch(e=>setError(e.message));},[]);
 const run=async action=>{if(busy)return;setBusy(true);setError('');try{await action()}catch(e){setError(e.message)}finally{setBusy(false)}};
 const reset=()=>{setStatus(null);setNote('');setConfirmed(false);};
 const path='/admin/teacher-tax/'+selected;
 const teacher=teachers?.find(x=>x.teacherId===selected);
 const update=action=>run(async()=>{await classPaymentRequest(path+'/'+action,'POST',{note,confirmed,...(status?{fingerprint:status.fingerprint}:{})});reset();await load();});
 if(!teachers)return error?<p role="alert">{t(error)}</p>:null;
 return <section className="panel teacher-tax-operations"><h3>{t('Individual teacher tax review')}</h3>
  <p>{t('Review each approved teacher separately. Stripe setup is not a legal determination. Confirm applicable registrations and obligations using real evidence.')}</p>
  <p>{t('Approved teachers')}: {teachers.length} · {t('Connected payout accounts')}: {teachers.filter(x=>x.connected).length}</p>
  {error&&<p role="alert">{t(error)}</p>}
  <button type="button" className="outline-button" disabled={busy} onClick={()=>run(async()=>{reset();await load();})}>{t('Refresh teacher list')}</button>
  {teachers.length>0&&<label>{t('Choose a teacher')}<select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);reset();}}><option value="">{t('Choose a teacher')}</option>{teachers.map(x=><option key={x.teacherId} value={x.teacherId}>{x.name} · {x.country||t('Not connected')}</option>)}</select></label>}
  {teacher&&<><p>{t('Connected payout accounts')}: {t(teacher.connected?'Recorded':'Incomplete')} · {t('Saved payout status (not freshly checked)')}: {t(teacher.transfersActive?'Recorded':'Incomplete')}</p><p>{t('Lesson prices and payouts')}: {usdPrice(teacher.price25)} / {usdPrice(teacher.price50)} · {t('Class payment policy')}: {t(teacher.policyAccepted?'Recorded':'Incomplete')}</p><p>{t('Prepare lesson prices before launch')}: {usdPrice(teacher.draftPrice25)} / {usdPrice(teacher.draftPrice50)} · {t('Draft policy consent recorded')}: {t(teacher.draftPolicyAccepted?'Recorded':'Incomplete')}{teacher.draftAt?' · '+new Date(teacher.draftAt).toLocaleDateString():''}</p><p>{t('Recorded review')}: {t(teacher.reviewRecorded?'Recorded (not freshly checked)':'Review required')}{teacher.reviewedAt?' · '+new Date(teacher.reviewedAt).toLocaleDateString():''}</p>
    {teacher.connected&&<><button type="button" className="outline-button" disabled={busy} onClick={()=>run(async()=>{reset();setStatus(await classPaymentRequest(path+'/status','POST',{}));})}>{t('Check current Stripe Tax status')}</button>
     {status&&<><TaxSnapshot status={status}/><p>{t('Payout readiness')}: {t(status.payoutsReady?'Recorded':'Incomplete')}</p><p>{t('Eligible for final review (not live sales)')}: {t(status.eligibleForFinalReview?'Recorded':'Incomplete')}</p>{status.statementBasis&&<p>{t('Teacher declaration')}: {t(status.statementBasis==='registrations_recorded'?'Required registrations recorded':'No registration declared necessary')}</p>}{status.latestReviewAction&&<p>{t('Latest review action')}: {status.latestReviewAction.action} · {new Date(status.latestReviewAction.createdAt).toLocaleString()} · {status.latestReviewAction.actorId||''} · {status.latestReviewAction.note||''}</p>}</>}
     <form className="class-form" onSubmit={e=>{e.preventDefault();void update('approve');}}><label>{t('Review evidence or revocation reason (no private tax numbers)')}<textarea required minLength={12} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t('I reviewed this teacher’s actual obligations and supporting evidence. The current registration information is appropriate for the applicable service and jurisdictions.')}</label>
      <button className="primary" disabled={busy||!status?.statementCurrent||!status?.payoutsReady||!confirmed||note.trim().length<12}>{t('Approve individual tax review')}</button>
      <button type="button" className="outline-button" disabled={busy||!teacher.reviewRecorded||note.trim().length<12} onClick={()=>void update('revoke')}>{t('Revoke review and queue closure of unpaid Checkout links')}</button>
      <p>{t('Revoking a review stops new paid bookings and queues pending unpaid Checkout links for closure. Existing confirmed payments keep their recorded amounts.')}</p>
     </form>
    </>}
  </>}
 </section>;
}
