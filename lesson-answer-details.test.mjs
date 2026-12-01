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
