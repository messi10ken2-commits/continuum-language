import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedClassTotal,collectedClassAmount,classTaxCheckout} from './class-payment-tax.mjs';
import {classSettlementTransfer} from './class-payment-settlement.mjs';
const p={amount_minor:1500,teacher_minor:1050,currency:'usd',tax_mode:'stripe_exclusive',tax_code:'txcd_20060045',tax_liability:'self'};
const session={amount_subtotal:1500,amount_total:1650,total_details:{amount_tax:150,amount_discount:0,amount_shipping:0},automatic_tax:{enabled:true,status:'complete',liability:{type:'self'}}};
test('verified tax is additional to the lesson price and zero tax remains valid',()=>{
 assert.deepEqual(verifiedClassTotal(p,session),{total:1650,tax:150});
 assert.deepEqual(verifiedClassTotal(p,{...session,amount_total:1500,total_details:{amount_tax:0}}),{total:1500,tax:0});
 assert.deepEqual(classTaxCheckout(p),{automatic_tax:{enabled:true,liability:{type:'self'}},billing_address_collection:'required'});
});
test('failed, missing, negative, discounted, mismatched and changed tax totals fail closed',()=>{
 for(const patch of [{automatic_tax:{enabled:true,status:'failed'}},{automatic_tax:{enabled:true,status:'requires_location_inputs'}},{automatic_tax:{enabled:false}},{amount_subtotal:1499},{amount_total:1500},{total_details:{amount_tax:-1}},{total_details:{amount_tax:150,amount_discount:1}},{total_details:{amount_tax:150,amount_shipping:1}},{total_details:{amount_tax:1.5}}])assert.throws(()=>verifiedClassTotal(p,{...session,...patch}),e=>e.status===422);
 assert.throws(()=>verifiedClassTotal({...p,total_minor:1600,tax_minor:100},session),e=>e.status===422);
 assert.throws(()=>classTaxCheckout({...p,tax_liability:'account'}),e=>e.status===422);
});
test('tax stays outside teacher allocation in USD and JPY',()=>{
 const payment={...p,total_minor:1650,tax_minor:150};
 for(const [gross,currency,expected] of [[1650,'usd',1050],[2475,'jpy',1575]])assert.equal(classSettlementTransfer(payment,{amount:1650,currency:'usd',balance_transaction:{id:'txn_fixture',amount:gross,currency}}).amount,expected);
 assert.equal(collectedClassAmount(payment),1650);
});
test('legacy payments retain their original total and corrupt stored totals are rejected',()=>{
 assert.deepEqual(verifiedClassTotal({amount_minor:1500},{amount_total:1500}),{total:1500,tax:0});
 assert.deepEqual(classTaxCheckout({}),{});
 assert.equal(collectedClassAmount({amount_minor:1500}),1500);
 assert.throws(()=>collectedClassAmount({...p,total_minor:1600,tax_minor:150}));
});
