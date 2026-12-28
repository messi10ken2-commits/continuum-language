// Merchant identity for paid classes is immutable after quote creation.
// Existing rows are platform-MoR; only explicitly selected teacher-MoR is a
// live new-sale option. This is a technical Stripe gate, not legal clearance.
const id=value=>typeof value==='string'?value:value?.id;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export function classMerchantModel(env,mode){
 if(env.CLASS_PAYMENT_MERCHANT_MODEL==='teacher')return 'teacher';
 if(mode==='test'&&(!env.CLASS_PAYMENT_MERCHANT_MODEL||env.CLASS_PAYMENT_MERCHANT_MODEL==='platform'))return 'platform';
 return null;
}
export function classSellerLabel(value){
 if(typeof value!=='string'||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value))return null;
 const label=value.normalize('NFC').trim().replace(/\s+/gu,' ');
 return label.length>=2&&label.length<=80?label:null;
}
// Account.display_name is a Stripe Dashboard label, not a verified legal name, customer-facing receipt identity or statement descriptor. Matching it to the approved public teacher label is only a consistency check; actual merchant/disclosure review remains an independent launch prerequisite.
export function classMerchantReady(account,model,label){
 if(model==='platform')return true;
 return model==='teacher'&&Array.isArray(account?.applied_configurations)&&account.applied_configurations.includes('merchant')&&account.applied_configurations.includes('recipient')&&account.configuration?.merchant?.capabilities?.card_payments?.status==='active'&&!!classSellerLabel(label)&&classSellerLabel(account.display_name)===classSellerLabel(label);
}
export function classMerchantReview(account,model){
 if(model!=='teacher')return null;
 return {model,displayName:classSellerLabel(account?.display_name),merchant:account?.applied_configurations?.includes?.('merchant')===true,cardPayments:account?.configuration?.merchant?.capabilities?.card_payments?.status??null};
}
export function recordedClassMerchant(row){
 const model=row?.merchant_model??'platform';
 if(!['teacher','platform'].includes(model))fail(422,'Unknown class merchant model.');
 if(model==='teacher'&&(!/^acct_[A-Za-z0-9]+$/.test(row.account_id||'')||!classSellerLabel(row.seller_label)||classSellerLabel(row.seller_label)!==row.seller_label))fail(422,'Class seller identity is not recorded.');
 return model;
}
export function classNewSaleModelMatches(row,settings){return recordedClassMerchant(row)===settings.merchantModel;}
export function classMerchantCheckout(row){
 const teacher=recordedClassMerchant(row)==='teacher';
 const metadata=teacher?{classPayment:row.id,classMerchantModel:'teacher',classSellerAccount:row.account_id}:{classPayment:row.id};
 return {metadata,paymentIntentData:{metadata,transfer_group:'class_'+row.id,...(teacher?{on_behalf_of:row.account_id}:{})},productName:teacher?'Live one-to-one class · Seller: '+row.seller_label:'Continuum live one-to-one class',sellerDisclosure:teacher?'The teacher named above sells the lesson. Continuum facilitates booking and payment and administers refunds under the class payment policy. ':''};
}
export function assertClassMerchantMetadata(row,metadata){
 if(recordedClassMerchant(row)==='teacher'&&(metadata?.classMerchantModel!=='teacher'||metadata?.classSellerAccount!==row.account_id))fail(422,'Class seller metadata does not match the quote.');
}
export function assertClassMerchantObject(row,object){
 const expected=recordedClassMerchant(row)==='teacher'?row.account_id:null;
 if(!object||((object.on_behalf_of==null?null:id(object.on_behalf_of))!==expected))fail(422,'Class payment merchant does not match the quote.');
}
