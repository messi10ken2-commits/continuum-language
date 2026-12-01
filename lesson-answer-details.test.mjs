import test from 'node:test';import assert from 'node:assert/strict';
import {uniqueAnswerDetail} from './lesson-answer-details.mjs';
test('the reported Light model sentence is not repeated as its own explanation',()=>{
 const model='She bought a ticket, then caught the train.';
 assert.equal(uniqueAnswerDetail(model,model),'');
 assert.equal(uniqueAnswerDetail('  She bought a ticket, then caught the train. ',model),'');
 for(const text of ['私は切符を買いました。','Eu comprei um bilhete.','اشتريت تذكرة.'])assert.equal(uniqueAnswerDetail(text,text),'');
});
test('distinct authored explanations and meanings are retained verbatim',()=>{
 const note='Bought is the past form of buy.';assert.equal(uniqueAnswerDetail(note,'She bought a ticket.'),note);
 assert.equal(uniqueAnswerDetail('彼女は切符を買い、それから電車に乗りました。','She bought a ticket, then caught the train.'),'彼女は切符を買い、それから電車に乗りました。');
});

import {explanationAfterModel} from './lesson-answer-details.mjs';
test('translated explanations retain their meaning while dropping a repeated leading model',()=>{
 const model="I'd like two teas, please.";
 assert.equal(explanationAfterModel(model+' — お客様は紅茶を2杯頼んでいます。',model),'お客様は紅茶を2杯頼んでいます。');
 assert.equal(explanationAfterModel(model+' — The customer requests two teas.',model),'The customer requests two teas.');
 assert.equal(explanationAfterModel('Podrías softens a request in the present.','Podrías'),'Podrías softens a request in the present.');
 assert.equal(explanationAfterModel('Bought is the past form of buy.','She bought a ticket.'),'Bought is the past form of buy.');
});
