import {collectedClassAmount,teacherClassTransferMinor} from './class-payment-tax.mjs';
const invalid=message=>{throw Object.assign(Error(message),{status:409})};
export function classSettlementTransfer(payment,charge){
 if(!Number.isSafeInteger(payment.amount_minor)||payment.amount_minor<=0||!Number.isSafeInteger(payment.teacher_minor)||payment.teacher_minor<=0||payment.teacher_minor>payment.amount_minor)invalid('Invalid class payment allocation.');
 if(charge?.amount!==collectedClassAmount(payment)||charge.currency!==payment.currency)invalid('Class charge does not match its quote.');
 const balance=charge.balance_transaction;
 if(!balance||typeof balance!=='object'||!balance.id||!Number.isSafeInteger(balance.amount)||balance.amount<=0||! /^[a-z]{3}$/.test(balance.currency||''))invalid('Stripe settlement is not available for release.');
 const converted=BigInt(balance.amount)*BigInt(teacherClassTransferMinor(payment))/BigInt(collectedClassAmount(payment));
 if(converted<=0n||converted>BigInt(Number.MAX_SAFE_INTEGER))invalid('Teacher settlement amount is invalid.');
 return {amount:Number(converted),currency:balance.currency,balanceTransactionId:balance.id};
}
