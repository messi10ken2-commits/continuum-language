import test from 'node:test';import assert from 'node:assert/strict';
import {revealNativeEditor} from './native-presentation.mjs';
test('typing after a keyboard resize reveals the current editor without moving focus',()=>{
 let options;const field={matches:()=>true,closest:()=>null,scrollIntoView:value=>{options=value}};
 const document={activeElement:field};assert.equal(revealNativeEditor(document),true);
 assert.deepEqual(options,{block:'nearest',inline:'nearest',behavior:'auto'});assert.equal(document.activeElement,field);
});
test('keyboard resize does not scroll inactive controls or a closed sheet',()=>{
 for(const field of [null,{matches:()=>false},{matches:()=>true,disabled:true},{matches:()=>true,closest:()=>({})}])assert.equal(revealNativeEditor({activeElement:field}),false);
});
