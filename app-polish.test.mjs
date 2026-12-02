import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import {appInterfaceCopy} from './app-interface-copy.mjs';
import {reviewedTranslation} from './reviewed-interface-copy.mjs';
import {translationSource} from './localization-corpus.mjs';

test('new utility labels are reviewed and registered for every display locale',()=>{
 for(const [source,values] of Object.entries(appInterfaceCopy)){
  assert.ok(translationSource(source));
  for(const locale of ['ja','es','pt','zh','fr','ko','id','ru','ar'])assert.equal(reviewedTranslation(source,locale),values[locale]);
 }
});
test('settings use one semantic row target; Premium disclosure keeps all benefit details',async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'});
 try{
  const {SettingsAction,SettingsToggle}=await vite.ssrLoadModule('/SettingsControls.jsx'),{default:PremiumGuide}=await vite.ssrLoadModule('/PremiumGuide.jsx');
  const row=renderToStaticMarkup(React.createElement(SettingsAction,{label:'Restore purchases',description:'App Store',onClick(){},disabled:true}));
  assert.equal((row.match(/<button/g)||[]).length,1);assert.match(row,/<button[^>]*type="button"[^>]*disabled/);assert.match(row,/Restore purchases/);
  const link=renderToStaticMarkup(React.createElement(SettingsAction,{label:'Privacy Policy',href:'/privacy'}));assert.match(link,/<a[^>]*href="\/privacy"/);assert.doesNotMatch(link,/<button/);
  const toggle=renderToStaticMarkup(React.createElement(SettingsToggle,{label:'Learning reminder',description:'Reminder time',checked:true,onChange(){}}));assert.match(toggle,/role="switch"/);assert.match(toggle,/checked=""/);assert.match(toggle,/aria-describedby=/);assert.match(toggle,/<label[^>]*for=/);
  for(const premium of [false,true]){
   const html=renderToStaticMarkup(React.createElement(PremiumGuide,{user:{id:'test'},compact:true,premium,onAccount(){}}));
   assert.match(html,/<details class="premium-guide-details">/);assert.equal((html.match(/<article/g)||[]).length,8);assert.match(html,/up to 48 replies/);assert.match(html,/The first city is free for everyone/);assert.match(html,/class="outline-button premium-guide-action"/);assert.doesNotMatch(html,/premium-flow-v1|checkout.stripe.com/);
  }
 }finally{await vite.close()}
});
