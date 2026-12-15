import test from 'node:test';
import assert from 'node:assert/strict';
import {springStep} from './tactile-interface.mjs';

test('press spring settles monotonically and preserves velocity on a rapid reversal',()=>{
 let value=1,velocity=0,previous=1;
 for(let i=0;i<12;i++){({value,velocity}=springStep(value,velocity,.975,1/120));assert.ok(value<=previous&&value>=.975);previous=value;}
 assert.ok(velocity<0);
 const reversed=springStep(value,velocity,1,1/120);
 assert.ok(Math.abs(reversed.value-value)<.003,'re-target without jumping to the resting position');
 for(let i=0;i<180;i++)({value,velocity}=springStep(value,velocity,1,1/120));
 assert.ok(Math.abs(value-1)<.000001);assert.ok(Math.abs(velocity)<.000001);
});
test('closed-form spring reaches the same presentation at different frame rates',()=>{
 const run=hz=>{let state={value:1,velocity:0};for(let n=0;n<hz/2;n++)state=springStep(state.value,state.velocity,.975,1/hz);return state;};
 assert.ok(Math.abs(run(60).value-run(120).value)<1e-12);
 assert.ok(Math.abs(run(60).velocity-run(120).velocity)<1e-12);
});
