import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import ffmpeg from 'ffmpeg-static';
import manifest from './bundled-audio-editorial-manifest.json' with {type:'json'};
import {bundledRecording} from './bundled-audio.mjs';
import {serveStudioSpeech} from './speech-api.mjs';
import {pcmHasSpeechSignal} from './speech-audio-quality.mjs';
const sha=data=>createHash('sha256').update(data).digest('hex');

test('all 72 replacement identities and pack keys retain their original lesson contract',()=>{
 const identities=manifest.map(r=>Object.fromEntries(['text','locale','key','pack','collection'].map(k=>[k,r[k]])));
 assert.equal(manifest.length,72);
 assert.equal(sha(JSON.stringify(identities)),'d58ae5f675528830698179f44b7452e3a7cbca2b96db628bfc5817b0dbcbe089');
 assert.equal(manifest.filter(r=>r.engine==='Supertonic 3').length,69);
 assert.equal(manifest.filter(r=>r.engine==='Kokoro 82M v1.0').length,3);
 for(const pack of new Set(manifest.map(r=>r.pack))){
  const data=JSON.parse(readFileSync(new URL(`./bundled-audio-data-${pack}.json`,import.meta.url)));
  assert.deepEqual(Object.keys(data).sort(),manifest.filter(r=>r.pack===pack).map(r=>r.key).sort());
 }
 for(const r of manifest){
  assert.doesNotMatch(JSON.stringify(r),/microsoft\.com\/edge|Microsoft Neural TTS/);
  assert.equal(r.kind,'studio');assert.equal(r.speed,1);assert.equal(r.sampleRate,24000);
  if(r.locale==='zh-CN'){assert.equal(r.engine,'Kokoro 82M v1.0');assert.equal(r.voice,'zf_xiaobei');assert.equal(r.license,'Apache-2.0');}
  else{assert.equal(r.engine,'Supertonic 3');assert.equal(r.voice,'F3');assert.equal(r.steps,8);assert.equal(r.modelRevision,'724fb5abbf5502583fb520898d45929e62f02c0b');assert.ok(Number.isInteger(r.seed));}
 }
});

test('every editorial override plays complete decodable bytes before any live service or database',async()=>{
 const temp=mkdtempSync(join(tmpdir(),'editorial-audio-'));
 const forbidden=()=>assert.fail('Editorial playback must use the bundled replacement');
 try{for(const r of manifest){
  let body,headers;
  await serveStudioSpeech({req:{},res:{writeHead:(status,h)=>{assert.equal(status,200);headers=h},end:b=>body=b},pool:{query:forbidden},text:r.text,locale:r.locale,privateAudio:true,limited:forbidden,synthesize:forbidden,fail:forbidden});
  assert.equal(headers['X-Audio-Delivery'],'bundled');assert.equal(headers['X-Audio-Source'],'AI-generated studio voice');assert.equal(headers['Cache-Control'],'private, no-store');
  assert.equal(sha(body),r.audioSha256);assert.deepEqual(body,bundledRecording(r.text,r.locale).audio);
  const file=join(temp,r.key+'.mp3');writeFileSync(file,body);
  const pcm=execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-i',file,'-f','s16le','-ac','1','-ar','24000','-'],{maxBuffer:10_000_000});
  assert.ok(pcmHasSpeechSignal(pcm),r.key);assert.ok(Math.abs(pcm.length/48000-r.durationSeconds)<.002,r.key);
 }}finally{rmSync(temp,{recursive:true,force:true})}
});
