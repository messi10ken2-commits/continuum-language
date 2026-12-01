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

import {statusSurfaceChanged} from './native-presentation.mjs';
test('World HUD changes do not trigger native status-bar layout measurements',()=>{
 const ordinary={nodeType:1,matches:()=>false,querySelector:()=>null};
 assert.equal(statusSurfaceChanged([{type:'childList',addedNodes:[ordinary,{nodeType:3}],removedNodes:[]}]),false);
 assert.equal(statusSurfaceChanged([{type:'attributes',target:ordinary}]),false);
});
test('entering/leaving a dark surface and opening its dialog refresh the status bar',()=>{
 const surface={nodeType:1,matches:()=>true};
 const dialog={nodeType:1,matches:()=>false,querySelector:()=>surface};
 for(const record of [{type:'childList',addedNodes:[dialog],removedNodes:[]},{type:'childList',addedNodes:[],removedNodes:[surface]},{type:'attributes',target:dialog}])assert.equal(statusSurfaceChanged([record]),true);
});
