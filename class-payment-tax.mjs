// Provider totals are authoritative; lesson allocation always excludes collected tax.
const fail=message=>{throw Object.assign(Error(message),{status:422})};
export function collectedClassAmount(payment){
 if(payment.tax_mode==='stripe_exclusive'&&payment.total_minor==null)fail('Verified class tax total is missing.');
 const total=payment.total_minor??payment.amount_minor;
 if(!Number.isSafeInteger(total)||total<payment.amount_minor||!Number.isSafeInteger(payment.tax_minor??0)||(payment.total_minor!=null&&total!==payment.amount_minor+(payment.tax_minor??0)))fail('Invalid stored class payment total.');
 return total;
}
export function classTaxCheckout(payment){
 if(payment.tax_mode!=='stripe_exclusive')return {};
 if(!/^txcd_[0-9]{8}$/.test(payment.tax_code||'')||!['self','account'].includes(payment.tax_liability))fail('Class tax configuration needs review.');
 if(payment.tax_liability==='account'&&!/^acct_[A-Za-z0-9]+$/.test(payment.account_id||''))fail('Class teacher tax account is invalid.');
 const liability=payment.tax_liability==='account'?{type:'account',account:payment.account_id}:{type:'self'};
 return {automatic_tax:{enabled:true,liability},billing_address_collection:'required'};
}
export function verifiedClassTotal(payment,session){
 if(payment.tax_mode!=='stripe_exclusive'){
  if(session.amount_total!==payment.amount_minor)fail('Class payment does not match its quote.');
  return {total:payment.amount_minor,tax:0};
 }
 const expected=classTaxCheckout(payment).automatic_tax.liability;
 const received=session.automatic_tax?.liability,receivedAccount=typeof received?.account==='string'?received.account:received?.account?.id;
 if(expected.type==='account'&&receivedAccount!==expected.account)fail('Class teacher tax account does not match its quote.');
 const tax=session.total_details?.amount_tax,total=session.amount_total;
 if(session.automatic_tax?.enabled!==true||session.automatic_tax.status!=='complete'||session.automatic_tax.liability?.type!==payment.tax_liability||session.amount_subtotal!==payment.amount_minor||!Number.isSafeInteger(tax)||tax<0||!Number.isSafeInteger(total)||total!==payment.amount_minor+tax||(session.total_details.amount_discount??0)!==0||(session.total_details.amount_shipping??0)!==0)fail('Class tax calculation is incomplete or does not match its quote.');
 if(payment.total_minor!=null&&(payment.total_minor!==total||payment.tax_minor!==tax))fail('Class payment tax snapshot changed.');
 return {total,tax};
}

// Read only: never create registrations, certify liability or fall back to platform tax.
export async function verifyTeacherClassTax(stripe,payment){
 if(payment.tax_mode!=='stripe_exclusive'||payment.tax_liability!=='account')return;
 classTaxCheckout(payment);
 let settings;
 try{settings=await stripe.tax.settings.retrieve({},{stripeAccount:payment.account_id});}
 catch{throw Object.assign(Error('Teacher tax settings cannot be verified. Complete Stripe Tax setup and check Tax read access.'),{status:503});}
 if(settings.livemode!==(payment.mode==='live')||settings.status!=='active')throw Object.assign(Error('This teacher must complete Stripe Tax setup before accepting paid classes.'),{status:409});
}
export function teacherClassTransferMinor(payment){
 const total=collectedClassAmount(payment);
 const amount=payment.teacher_minor+(payment.tax_mode==='stripe_exclusive'&&payment.tax_liability==='account'?(payment.tax_minor??0):0);
 if(!Number.isSafeInteger(amount)||amount<=0||amount>total)fail('Invalid teacher earnings and tax allocation.');
 return amount;
}
