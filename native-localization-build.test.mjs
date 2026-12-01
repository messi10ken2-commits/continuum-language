import test from 'node:test';
import assert from 'node:assert/strict';
import {clientTranslationEntries,translationSource,protectSource} from './localization-corpus.mjs';
import {snapshotModule,nativeLocalizationSnapshot} from './native-localization-build.mjs';

test('native snapshot preserves every published source and exact learning-text protection',async()=>{
 const entries=clientTranslationEntries();
 const snapshot=await import('data:text/javascript;base64,'+Buffer.from(snapshotModule(entries).replace(/from "([^"\n]+)"/,(_,path)=>'from '+JSON.stringify('file://'+path))).toString('base64'));
 assert.ok(entries.length>60000);
 for(const [language,text] of entries){
  const original=protectSource(translationSource(text,language)),packed=snapshot.protectSource(snapshot.translationSource(text,language));
  assert.equal(packed.text,original.text,text);
  assert.deepEqual(packed.values,original.values,text);
  assert.equal(packed.restore(packed.text),original.restore(original.text));
 }
 assert.equal(snapshot.translationSource('PRIVATE unknown learner text'),undefined);
 assert.equal(snapshot.translationSource(entries[0][1],'unsupported'),translationSource(entries[0][1],'unsupported')===undefined?undefined:snapshot.translationSource(entries[0][1],''));
});
test('snapshot replaces only the native interface runtime corpus import',()=>{
 const plugin=nativeLocalizationSnapshot();
 assert.ok(plugin.resolveId('./localization-corpus.mjs','/app/interface-runtime.mjs'));
 assert.equal(plugin.resolveId('./localization-corpus.mjs','/app/server.mjs'),undefined);
 assert.equal(plugin.resolveId('./unrelated.mjs','/app/interface-runtime.mjs'),undefined);
});
