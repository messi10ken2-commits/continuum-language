import test from 'node:test';import assert from 'node:assert/strict';
import {classMerchantModel,classSellerLabel,classMerchantReady,classMerchantReview,recordedClassMerchant,classNewSaleModelMatches,classMerchantCheckout,assertClassMerchantMetadata,assertClassMerchantObject} from './class-payment-merchant.mjs';
const row={id:'synthetic-class',merchant_model:'teacher',seller_label:'架空 講師',account_id:'acct_SyntheticTeacher'};
test('live merchant mode has no fallback to platform; test legacy mode is explicit',()=>{
 for(const value of [undefined,'','platform','unknown'])assert.equal(classMerchantModel({CLASS_PAYMENT_MERCHANT_MODEL:value},'live'),null);
 assert.equal(classMerchantModel({CLASS_PAYMENT_MERCHANT_MODEL:'teacher'},'live'),'teacher');
 assert.equal(classMerchantModel({},'test'),'platform');assert.equal(classMerchantModel({CLASS_PAYMENT_MERCHANT_MODEL:'unknown'},'test'),null);
});
test('teacher seller requires both configs, active card payments, matching approved label',()=>{
 const fixture={applied_configurations:['merchant','recipient'],display_name:row.seller_label,configuration:{merchant:{capabilities:{card_payments:{status:'active'}}}}};
 assert.equal(classMerchantReady(fixture,'teacher',row.seller_label),true);
 for(const status of [null,undefined,'pending','restricted','inactive','unsupported','future_status'])assert.equal(classMerchantReady({...fixture,configuration:{merchant:{capabilities:{card_payments:{status}}}}},'teacher',row.seller_label),false);
 for(const conf of [[],['recipient'],['merchant'],null,undefined])assert.equal(classMerchantReady({...fixture,applied_configurations:conf},'teacher',row.seller_label),false);
 assert.equal(classMerchantReady(fixture,'teacher','別の先生'),false);assert.equal(classMerchantReady(fixture,'teacher',null),false);
 assert.equal(classMerchantReady({},'platform',null),true);
 assert.equal(classMerchantReview(fixture,'platform'),null);assert.equal(classMerchantReview(fixture,'teacher').cardPayments,'active');
});
test('public seller names remain Unicode, never controls, empty, bidi overrides or unbounded',()=>{
 assert.equal(classSellerLabel('  架空   講師  '),row.seller_label);
 for(const n of [null,undefined,{},'', 'A','A\nB','A\u202eB','A\u0000B','a'.repeat(81)])assert.equal(classSellerLabel(n),null);
});
test('immutable teacher MoR quote drives OBO and truthful seller disclosure; legacy unchanged',()=>{
 const opt=classMerchantCheckout(row);
 assert.equal(opt.paymentIntentData.on_behalf_of,row.account_id);assert.equal(opt.paymentIntentData.transfer_group,'class_'+row.id);
 assert.equal(opt.metadata.classSellerAccount,row.account_id);assert.equal(opt.paymentIntentData.metadata.classMerchantModel,'teacher');
 assert.ok(opt.productName.includes(row.seller_label));assert.match(opt.sellerDisclosure,/Continuum facilitates/);assert.equal(opt.paymentIntentData.transfer_data,undefined);
 const legacy={...row,merchant_model:'platform',seller_label:null};
 assert.deepEqual(classMerchantCheckout(legacy).paymentIntentData,{metadata:{classPayment:row.id},transfer_group:'class_'+row.id});
 assert.equal(classMerchantCheckout(legacy).productName,'Continuum live one-to-one class');
 assert.equal(classNewSaleModelMatches(legacy,{merchantModel:'teacher'}),false);assert.equal(classNewSaleModelMatches(row,{merchantModel:'teacher'}),true);
 assert.equal(recordedClassMerchant({id:'archived'}),'platform');assert.throws(()=>recordedClassMerchant({...row,merchant_model:'bogus'}));assert.throws(()=>recordedClassMerchant({...row,seller_label:null}));assert.throws(()=>recordedClassMerchant({...row,seller_label:' '+row.seller_label}));
});
test('provider PI/Charge and metadata must match immutable teacher account; legacy cannot be reclassified',()=>{
 for(const object of [{on_behalf_of:row.account_id},{on_behalf_of:{id:row.account_id}}])assert.doesNotThrow(()=>assertClassMerchantObject(row,object));
 for(const object of [null,{}, {on_behalf_of:null},{on_behalf_of:'acct_Other'}, {on_behalf_of:{id:'acct_Other'}}])assert.throws(()=>assertClassMerchantObject(row,object),e=>e.status===422);
 for(const m of [undefined,{}, {classMerchantModel:'platform',classSellerAccount:row.account_id},{classMerchantModel:'teacher',classSellerAccount:'acct_Other'}])assert.throws(()=>assertClassMerchantMetadata(row,m),e=>e.status===422);
 assert.doesNotThrow(()=>assertClassMerchantMetadata(row,{classMerchantModel:'teacher',classSellerAccount:row.account_id}));
 const old={merchant_model:'platform',account_id:row.account_id};assert.doesNotThrow(()=>assertClassMerchantObject(old,{}));assert.doesNotThrow(()=>assertClassMerchantObject(old,{on_behalf_of:null}));assert.throws(()=>assertClassMerchantObject(old,{on_behalf_of:row.account_id}),e=>e.status===422);
});
