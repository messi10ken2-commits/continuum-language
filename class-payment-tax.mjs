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
 if(!/^txcd_[0-9]{8}$/.test(payment.tax_code||'')||payment.tax_liability!=='self')fail('Class tax configuration needs review.');
 return {automatic_tax:{enabled:true,liability:{type:'self'}},billing_address_collection:'required'};
}
export function verifiedClassTotal(payment,session){
 if(payment.tax_mode!=='stripe_exclusive'){
  if(session.amount_total!==payment.amount_minor)fail('Class payment does not match its quote.');
  return {total:payment.amount_minor,tax:0};
 }
 const tax=session.total_details?.amount_tax,total=session.amount_total;
 if(session.automatic_tax?.enabled!==true||session.automatic_tax.status!=='complete'||session.automatic_tax.liability?.type!==payment.tax_liability||session.amount_subtotal!==payment.amount_minor||!Number.isSafeInteger(tax)||tax<0||!Number.isSafeInteger(total)||total!==payment.amount_minor+tax||(session.total_details.amount_discount??0)!==0||(session.total_details.amount_shipping??0)!==0)fail('Class tax calculation is incomplete or does not match its quote.');
 if(payment.total_minor!=null&&(payment.total_minor!==total||payment.tax_minor!==tax))fail('Class payment tax snapshot changed.');
 return {total,tax};
}
