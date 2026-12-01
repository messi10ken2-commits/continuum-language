import test from 'node:test';
import assert from 'node:assert/strict';
import {worldAdminCopy} from './world-admin-copy.mjs';
import {t,setInterfaceLanguage} from './interface-runtime.mjs';
import {translationSource} from './localization-corpus.mjs';
test('World membership, admin and privacy controls have bundled translations in every interface language',()=>{
 for(const [source,copy] of Object.entries(worldAdminCopy)){
  assert.ok(translationSource(source),source);
  for(const locale of ['ja','es','pt','zh','fr','ko','id','ru','ar']){assert.ok(copy[locale]?.trim(),source+' '+locale);setInterfaceLanguage(locale,{persist:false});assert.equal(t(source),copy[locale]);}
 }
 setInterfaceLanguage('en',{persist:false});
});
test('public help and policies stay readable during a database outage without exposing a draft',async()=>{
 const {publishedDocument}=await import('./owner-content-api.mjs');
 let online=true;const document={title:'Published help',intro:'Contact support',sections:[]};
 const pool={query:async()=>{if(!online)throw Error('offline');return {rows:[{published:document,published_at:new Date('2026-12-01T00:00:00Z'),published_revision:2}]};}};
 assert.deepEqual((await publishedDocument(pool,'help')).document,document);online=false;assert.deepEqual((await publishedDocument(pool,'help')).document,document);
 const fallback=await publishedDocument(pool,'privacy');assert.equal(fallback.document.title,'Privacy Policy');
});
