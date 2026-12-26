import {createHmac} from 'node:crypto';

export const teacherTaxStatementVersion='teacher-tax-statement-v1';
export const teacherTaxBases=['registrations_recorded','none_required'];
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export function teacherTaxPublishableKey(settings,env=process.env){
 const key=env.CLASS_STRIPE_PUBLISHABLE_KEY||'';
 return settings.taxLiability==='account'&&settings.onboardingEnabled&&new RegExp('^pk_'+settings.mode+'_[A-Za-z0-9]+$').test(key)?key:null;
}
// Read the actual connected account only. Keep raw tax address/registration data
// in memory; persist a keyed digest, never private addresses or tax numbers.
export async function readTeacherTaxSnapshot(stripe,{accountId,mode,taxCode,merchantReview=null,secret=process.env.CLASS_STRIPE_WEBHOOK_SECRET}){
 if(!/^acct_[A-Za-z0-9]+$/.test(accountId||'')||!['live','test'].includes(mode)||!/^txcd_[0-9]{8}$/.test(taxCode||'')||!secret)fail(503,'Teacher tax review is not configured.');
 const opts={stripeAccount:accountId},live=mode==='live';
 let settings,records=[];
 try{
  settings=await stripe.tax.settings.retrieve({},opts);
  let cursor;for(let page=0;page<20;page++){
   const r=await stripe.tax.registrations.list({limit:100,...(cursor?{starting_after:cursor}:{})},opts);
   if(!Array.isArray(r?.data)||typeof r.has_more!=='boolean')throw Error('Invalid registration list');records.push(...r.data);
   if(!r.has_more)break;cursor=r.data.at(-1)?.id;if(!cursor||page===19)throw Error('Incomplete registration list');
  }
 }catch{fail(503,'Teacher tax settings and registrations cannot be verified. Check Stripe Tax read access.');}
 if(settings?.livemode!==live||!['active','pending'].includes(settings?.status)||records.some(r=>r.livemode!==live||!r.id||!r.country||!['active','expired','scheduled'].includes(r.status)))fail(409,'Teacher tax account returned an unexpected mode or status.');
 const active=records.filter(r=>r.status==='active'),country=settings.head_office?.address?.country||null;
 if(settings.status==='active'&&!/^[A-Z]{2}$/i.test(country||'')||records.some(r=>!/^([A-Z]{2})$/i.test(r.country))||new Set(records.map(r=>r.id)).size!==records.length)fail(503,'Teacher Tax information is incomplete or changed during verification.');
 // The digest binds the account, mode, selected service tax code, address,
 // defaults and complete registration details (including scheduled changes).
 const snapshot={accountId,mode,taxCode,...(merchantReview?{merchantReview}:{}),status:settings.status,headOffice:settings.head_office||null,defaults:settings.defaults||null,registrations:records.map(r=>({id:r.id,status:r.status,country:r.country,active_from:r.active_from??null,expires_at:r.expires_at??null,country_options:r.country_options??null})).sort((a,b)=>a.id.localeCompare(b.id))};
 const fingerprint=createHmac('sha256',secret).update(JSON.stringify(canonical(snapshot))).digest('hex');
 return {fingerprint,mode,status:settings.status,headOfficeCountry:country,activeRegistrations:active.length,activeCountries:[...new Set(active.map(r=>r.country))].sort(),scheduledRegistrations:records.filter(r=>r.status==='scheduled').length};
}
export function validTaxBasis(basis,snapshot){return snapshot.status==='active'&&(basis==='registrations_recorded'?snapshot.activeRegistrations>0:basis==='none_required'&&snapshot.activeRegistrations===0);}
export function teacherStatementCurrent(row,snapshot){return row?.tax_statement_version===teacherTaxStatementVersion&&row.tax_statement_mode===snapshot.mode&&!!row.tax_statement_at&&row.tax_statement_fingerprint===snapshot.fingerprint&&validTaxBasis(row.tax_statement_basis,snapshot);}
export function teacherReviewRecorded(row,mode){return !!(row?.tax_reviewed&&['test','live'].includes(row.tax_review_mode)&&row.tax_review_mode===row.tax_statement_mode&&(!mode||row.tax_review_mode===mode)&&row.tax_reviewed_at&&row.tax_reviewed_by&&row.tax_review_fingerprint&&row.tax_review_fingerprint===row.tax_statement_fingerprint&&row.tax_statement_at&&row.tax_statement_version===teacherTaxStatementVersion&&teacherTaxBases.includes(row.tax_statement_basis));}
export function teacherReviewCurrent(row,snapshot){return teacherReviewRecorded(row,snapshot.mode)&&teacherStatementCurrent(row,snapshot)&&row.tax_review_fingerprint===snapshot.fingerprint;}
export function teacherTaxReviewView(row,snapshot){return {...snapshot,statementCurrent:teacherStatementCurrent(row,snapshot),reviewCurrent:teacherReviewCurrent(row,snapshot),statementBasis:row.tax_statement_basis||null,statementAt:row.tax_statement_at||null,reviewedAt:row.tax_reviewed_at||null};}
export function validateReviewNote(note){if(typeof note!=='string'||note.trim().length<12||note.trim().length>1000)fail(400,'Enter a review reason of 12–1000 characters without private tax numbers.');return note.trim();}
