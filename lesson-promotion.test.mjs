import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {isNativeIOS} from './native-platform.mjs';
import {promotionAfterCompletion,promotionDurationSeconds} from './lesson-promotion.mjs';

test('every two new completions share one ad across Standard and Light',()=>{
 let state={recent:[],count:0,pending:0};
 state=promotionAfterCompletion(state,'standard:first');
 assert.equal(state.pending,0);
 const restored=JSON.parse(JSON.stringify(state));
 state=promotionAfterCompletion(restored,'light:second');
 assert.equal(state.pending,1);
 assert.equal(state.count,0);
 assert.equal(promotionAfterCompletion(state,'light:second'),state);
 state={...state,pending:0};
 state=promotionAfterCompletion(state,'standard:third');
 state=promotionAfterCompletion(state,'standard:fourth');
 assert.equal(state.pending,1);
 assert.equal(promotionDurationSeconds,15);
});

test('ad policy applies to native iOS, not iPhone browsers or native Android',()=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'Capacitor');
 try{
  delete globalThis.Capacitor;
  assert.equal(isNativeIOS(),false);
  for(const [platform,native,disabled] of [['ios',true,true],['ios',false,false],['web',false,false],['android',true,false]]){
   globalThis.Capacitor={getPlatform:()=>platform,isNativePlatform:()=>native};
   assert.equal(isNativeIOS(),disabled,platform+' native='+native);
  }
 }finally{
  if(descriptor)Object.defineProperty(globalThis,'Capacitor',descriptor);
  else delete globalThis.Capacitor;
 }
});

test('both iOS ad entry points stay unmounted before billing or promotion listeners run',()=>{
 const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const lesson=source('./LessonMilestone.jsx');
 const membership=source('./Membership.jsx');
 assert.match(lesson,/export function LessonPromotion\(\{user\}\)\{[^]*?return isNativeIOS\(\)\?null:<EligibleLessonPromotion user=\{user\}\/>;/);
 assert.match(membership,/export function MembershipAd\(\{user\}\)\{[^]*?return isNativeIOS\(\)\?null:<EligibleMembershipAd user=\{user\}\/>;/);
 assert.match(lesson,/export default function LessonMilestone/);
});
