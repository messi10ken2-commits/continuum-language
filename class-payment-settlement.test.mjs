import assert from 'node:assert/strict';
import {test} from 'node:test';
import {classSettlementTransfer} from './class-payment-settlement.mjs';
const p={amount_minor:1500,teacher_minor:1050,currency:'usd'};
const charge=balance=>({amount:1500,currency:'usd',balance_transaction:{id:'txn_fixture',...balance}});
test('same-currency teacher allocation preserves the agreed share',()=>assert.deepEqual(classSettlementTransfer(p,charge({amount:1500,currency:'usd'})),{amount:1050,currency:'usd',balanceTransactionId:'txn_fixture'}));
test('USD class uses the gross JPY settlement for the teacher share',()=>assert.equal(classSettlementTransfer(p,charge({amount:2250,currency:'jpy'})).amount,1575));
test('fractional payout minor units round down without exceeding gross allocation',()=>assert.equal(classSettlementTransfer(p,charge({amount:2201,currency:'jpy'})).amount,1540));
test('missing settlement and mismatched charge are held for review',()=>{
 assert.throws(()=>classSettlementTransfer(p,{amount:1500,currency:'usd'}),e=>e.status===409);
 assert.throws(()=>classSettlementTransfer(p,{...charge({amount:2250,currency:'jpy'}),amount:1499}),e=>e.status===409);
});
test('unsafe or negative allocations are rejected',()=>{
 for(const teacher_minor of [-1,0,1501,1.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>classSettlementTransfer({...p,teacher_minor},charge({amount:2250,currency:'jpy'})),e=>e.status===409);
});
