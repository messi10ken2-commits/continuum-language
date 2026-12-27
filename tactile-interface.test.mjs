import test from 'node:test';
import assert from 'node:assert/strict';
import {springStep,installTactileInterface} from './tactile-interface.mjs';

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

// Model the interval before the cached MediaQueryList delivers its change event,
// while a new matchMedia query already observes the current preference.
function staleMotionDocument(initial){
 let current=initial,first=true,frames=0;const attrs=new Map(),events=new Map(),cached={matches:initial,addEventListener(){},removeEventListener(){}};
 const element={closest:selector=>selector==='button,a[href],summary,[role="button"]'||selector==='.continuum-ui,.native-privacy-sheet'?element:null,matches:()=>false,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),style:{setProperty(){},removeProperty(){}},isConnected:true};
 const view={matchMedia(){if(first){first=false;return cached;}return {matches:current};},requestAnimationFrame(){return ++frames;},cancelAnimationFrame(){},addEventListener(){},removeEventListener(){}};
 const doc={defaultView:view,addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name),querySelectorAll:()=>[element]};
 return {doc,attrs,frames:()=>frames,change:value=>{current=value;},press:()=>events.get('pointerdown')({target:element,pointerId:1,button:0,isPrimary:true,clientX:0,clientY:0}),release:()=>events.get('pointerup')({pointerId:1}),keyDown:()=>events.get('keydown')({target:element,key:' ',repeat:false}),keyUp:()=>events.get('keyup')({key:' '})};
}
test('a newly reduced preference prevents motion before cached change delivery',()=>{
 const f=staleMotionDocument(false),dispose=installTactileInterface(f.doc);try{f.change(true);f.press();assert.equal(f.attrs.has('data-ui-pressed'),true);assert.equal(f.attrs.has('data-ui-touch'),false);assert.equal(f.frames(),0);f.release();assert.equal(f.attrs.has('data-ui-pressed'),false);f.keyDown();assert.equal(f.attrs.has('data-ui-pressed'),true);assert.equal(f.attrs.has('data-ui-touch'),false);assert.equal(f.frames(),0);f.keyUp();assert.equal(f.attrs.has('data-ui-pressed'),false);}finally{dispose();}
});
test('normal touch motion resumes when reduced motion is disabled before cached delivery',()=>{
 const f=staleMotionDocument(true),dispose=installTactileInterface(f.doc);try{f.change(false);f.press();assert.equal(f.attrs.has('data-ui-pressed'),true);assert.equal(f.attrs.has('data-ui-touch'),true);assert.equal(f.frames(),1);f.release();assert.equal(f.attrs.has('data-ui-pressed'),false);}finally{dispose();}
});
