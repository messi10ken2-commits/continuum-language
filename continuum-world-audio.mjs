import {createStreetMix} from './continuum-world-soundmix.mjs';
import {startWorldMusic} from './continuum-world-music.mjs';
let primed=null,primeTimer=null;
let preparePlayback=()=>Promise.resolve();
export function configureWorldPlayback(prepare){preparePlayback=prepare||(()=>Promise.resolve());}
function resumePlayback(context,allowed=()=>true){
 // Resume in the trusted gesture too; the native bridge completes asynchronously.
 void context.resume().then(()=>{if(!allowed()&&context.state!=='closed')return context.suspend();}).catch(()=>{});
 void Promise.resolve().then(()=>{if(allowed())return preparePlayback();}).then(()=>{if(allowed())return context.resume();}).catch(()=>{});
}
const audioType=()=>globalThis.AudioContext||globalThis.webkitAudioContext;

// Called by the trusted Explore Tokyo click before the lazy World import. Safari
// can then reuse this already-unlocked context when the screen mounts.
export function prepareWorldAudio(storageKey) {
 try{const state=JSON.parse(localStorage.getItem(storageKey)||'{}');if(state.volume===0||state.music===false&&state.sound!==true)return false;}catch{}
 const Audio=audioType();if(!Audio)return false;
 try{
  if(!primed||primed.state==='closed')primed=new Audio();
  resumePlayback(primed,()=>context.state!=='closed');clearTimeout(primeTimer);
  const context=primed;primeTimer=setTimeout(()=>{if(primed===context){primed=null;void context.close().catch(()=>{});}},10000);
  return true;
 }catch{return false;}
}

// Original ambience and quiet instrumental music share one context and volume
// control. Music stays faint during NPC interaction, including microphone use.
export function createWorldAmbience({musicFactory=startWorldMusic}={}) {
 let context=null,ambientGain=null,musicGain=null,street=null,music=null;
 let soundScene='outdoors',paused=false;
 let disposed=false,enabled=false,musicEnabled=false,active=true,ducked=false,volume=.2,suspendTimer=null;
 const wanted=()=>active&&(enabled||musicEnabled)&&volume>0;
 function ensure(){
  if(context)return true;const Audio=audioType();if(!Audio)return false;
  try{context=primed&&primed.state!=='closed'?primed:new Audio();if(primed===context){primed=null;clearTimeout(primeTimer);}}
  catch{return false;}
  ambientGain=context.createGain();musicGain=context.createGain();ambientGain.gain.value=musicGain.gain.value=0;
  ambientGain.connect(context.destination);musicGain.connect(context.destination);return true;
 }
 function syncStreet(){
  if(!context||disposed)return;
  const audible=enabled&&active&&volume>0&&!paused;
  if(audible&&!street)street=createStreetMix(context,ambientGain);
  street?.setActive(audible);
 }
 function sync(){
  if(disposed)return false;
  if(wanted()&&!ensure())return false;
  if(!context)return true;
  clearTimeout(suspendTimer);
  const current=context,time=context.currentTime;
  ambientGain.gain.setTargetAtTime(enabled&&active?volume*.08*(ducked?.3:1):0,time,.15);
  musicGain.gain.setTargetAtTime(musicEnabled&&active?volume*.5*(ducked ? .10 : 1):0,time,ducked||!musicEnabled||volume===0 ? .10 : .65);
  syncStreet();
  if(wanted()&&musicEnabled&&!music)music=musicFactory(context,musicGain);
  music?.setActive(wanted()&&musicEnabled);
  if(wanted())resumePlayback(current,()=>context===current&&!disposed&&wanted());
  else if(!active)void current.suspend().catch(()=>{});
  else suspendTimer=setTimeout(()=>{if(context===current&&!wanted())void current.suspend().catch(()=>{});},280);
  return true;
 }
 return {
  setScene(scene){
   if(scene===soundScene||disposed)return;
   soundScene=scene;street?.setActive(false);syncStreet();
  },
  setStreetPaused(value){paused=!!value;syncStreet();},
  soundFrame(frame){
   if(!disposed&&enabled&&active&&!paused&&volume>0&&soundScene===frame.scene&&context?.state==='running')street?.frame(frame,ducked);
  },
  cue(kind){if(disposed||!enabled||!active||volume===0||!ensure())return false;const now=context.currentTime;[0,.13,.26].forEach((delay,i)=>{const tone=context.createOscillator(),gain=context.createGain();tone.type='sine';tone.frequency.value=(kind==='train'?440:660)*[1,1.25,1.5][i];gain.gain.setValueAtTime(0,now+delay);gain.gain.linearRampToValueAtTime(.08,now+delay+.015);gain.gain.exponentialRampToValueAtTime(.001,now+delay+.22);tone.connect(gain);gain.connect(ambientGain);tone.start(now+delay);tone.stop(now+delay+.24);tone.onended=()=>{tone.disconnect();gain.disconnect();};});return true;},
  setEnabled(value,level=.2){if(disposed)return false;enabled=!!value;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.2;return sync();},
  setMusicEnabled(value,level=volume){if(disposed)return false;musicEnabled=!!value;volume=Number.isFinite(level)?Math.max(0,Math.min(1,level)):.2;return sync();},
  setDucked(value){if(disposed)return;ducked=!!value;sync();},
  setActive(value){if(disposed)return;active=!!value;sync();},
  unlock(){if(disposed||!wanted())return false;return sync();},
  dispose(){if(disposed)return;disposed=true;clearTimeout(suspendTimer);music?.dispose();street?.dispose();ambientGain?.disconnect();musicGain?.disconnect();if(context)void context.close().catch(()=>{});context=null;street=null;music=null;},
 };
}
