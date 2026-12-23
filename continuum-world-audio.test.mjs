import test from "node:test";
import assert from "node:assert/strict";
import { createWorldAmbience, prepareWorldAudio, configureWorldPlayback } from "./continuum-world-audio.mjs";
import {citySoundField} from "./continuum-world-soundfield.mjs";
import {foleyBuffer} from "./continuum-world-foley.mjs";
import {worldCatalog} from "./continuum-world-catalog.mjs";
import {worldNavigation,worldScenes,districtForScene} from "./continuum-world-model.mjs";
import {compileRoadLoop,roadDriver} from "./continuum-world-road-transit.mjs";
import {stationRoute} from "./continuum-world-station-service.mjs";

function audioFixture() {
  const contexts = [];
  class Context {
    constructor() {
      contexts.push(this);
      this.state = "suspended";
      this.sampleRate = 8;
      this.currentTime = 0;
      this.destination = {};
      this.stops = 0;
      this.gains=[];
      this.closed = 0;
    }
    createGain() {
      const node={
        gain: {
          value: 0,
          setTargetAtTime: (value) => {
            node.level = value;
          },
        },
        connect() {},
        disconnect() {},
      };this.gains.push(node);return node;
    }
    createBuffer(_, length) {
      return { getChannelData: () => new Float32Array(length) };
    }
    createBiquadFilter() {
      return { frequency: { value: 0 }, connect() {}, disconnect() {} };
    }
    createBufferSource() {
      return {
        connect() {},
        disconnect() {},
        start() {},
        stop: () => {
          this.stops++;
        },
      };
    }
    async resume() {
      this.state = "running";
    }
    async suspend() {
      this.state = "suspended";
    }
    async close() {
      this.state = "closed";
      this.closed++;
    }
  }
  return { Context, contexts };
}
async function withAudio(Audio, run) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "AudioContext"),
    webkit = Object.getOwnPropertyDescriptor(globalThis, "webkitAudioContext");
  Object.defineProperty(globalThis, "AudioContext", {
    value: Audio,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "webkitAudioContext", {
    value: undefined,
    configurable: true,
    writable: true,
  });
  try {
    await run();
  } finally {
    if (previous) Object.defineProperty(globalThis, "AudioContext", previous);
    else delete globalThis.AudioContext;
    if (webkit) Object.defineProperty(globalThis, "webkitAudioContext", webkit);
    else delete globalThis.webkitAudioContext;
  }
}
test("ambient sound is opt-in, honours volume and suspends while hidden or disabled", async () => {
  const { Context, contexts } = audioFixture();
  await withAudio(Context, async () => {
    const sound = createWorldAmbience();
    sound.setEnabled(false);
    assert.equal(contexts.length, 0);
    sound.setEnabled(true, 0.5);
    await Promise.resolve();
    assert.equal(contexts.length, 1);
    assert.equal(contexts[0].state, "running");
    assert.equal(contexts[0].gains[0].level, 0.04);
    sound.setActive(false);
    await Promise.resolve();
    assert.equal(contexts[0].state, "suspended");
    assert.equal(contexts[0].gains[0].level, 0);
    sound.setActive(true);
    await Promise.resolve();
    assert.equal(contexts[0].state, "running");
    sound.setEnabled(false);
    await new Promise(r=>setTimeout(r,300));
    assert.equal(contexts[0].state, "suspended");
    sound.dispose();
  });
});
test("disposing during a pending resume stops the source once and cannot restart audio", async () => {
  const { Context, contexts } = audioFixture();
  await withAudio(Context, async () => {
    const sound = createWorldAmbience();
    sound.setEnabled(true);
    sound.dispose();
    sound.dispose();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(contexts[0].state, "closed");
    assert.equal(contexts[0].stops, 1);
    assert.equal(contexts[0].closed, 1);
    assert.equal(sound.setEnabled(true), false);
    sound.setActive(true);
    assert.equal(contexts.length, 1);
  });
});
test("unsupported audio does not allocate resources or prevent exploration", async () => {
  await withAudio(undefined, async () => {
    const sound = createWorldAmbience();
    assert.equal(sound.setEnabled(true), false);
    sound.setActive(false);
    sound.dispose();
  });
});

test('music is quiet, ducks for NPC interaction, pauses when hidden and resumes without duplicate players',async()=>{
 const {Context,contexts}=audioFixture();let starts=0,disposed=0;const activities=[];
 await withAudio(Context,async()=>{
  const sound=createWorldAmbience({musicFactory:()=>{starts++;return {setActive:v=>activities.push(v),dispose:()=>disposed++};}});
  sound.setMusicEnabled(true,.2);await Promise.resolve();assert.equal(contexts.length,1);assert.equal(starts,1);
  assert.equal(contexts[0].gains[1].level,.1);
  sound.setDucked(true);assert.ok(Math.abs(contexts[0].gains[1].level-.01)<.000001);
  sound.setActive(false);await Promise.resolve();assert.equal(contexts[0].state,'suspended');assert.equal(activities.at(-1),false);
  sound.setActive(true);sound.setDucked(false);await Promise.resolve();assert.equal(contexts[0].state,'running');assert.equal(starts,1);
  sound.setMusicEnabled(true,.5);assert.equal(contexts[0].gains[1].level,.25);assert.equal(starts,1);
  sound.setMusicEnabled(false);await new Promise(r=>setTimeout(r,300));assert.equal(contexts[0].state,'suspended');
  sound.dispose();sound.dispose();assert.equal(disposed,1);assert.equal(contexts[0].closed,1);
 });
});
test('the trusted World opening gesture primes one reusable context and respects a saved music mute',async()=>{
 const {Context,contexts}=audioFixture(),old=globalThis.localStorage;
 try{await withAudio(Context,async()=>{
  globalThis.localStorage={getItem:()=>JSON.stringify({music:false,sound:false})};assert.equal(prepareWorldAudio('world'),false);assert.equal(contexts.length,0);
  globalThis.localStorage={getItem:()=>null};assert.equal(prepareWorldAudio('world'),true);assert.equal(contexts.length,1);
  const sound=createWorldAmbience({musicFactory:()=>({setActive(){},dispose(){}})});sound.setMusicEnabled(true);assert.equal(contexts.length,1);
  sound.dispose();assert.equal(contexts[0].closed,1);
 });}finally{globalThis.localStorage=old;}
});
test('a running Web Audio context still reactivates native playback after an OS-session interruption',async()=>{
 const {Context,contexts}=audioFixture();let prepares=0;
 configureWorldPlayback(async()=>{prepares++});
 try{await withAudio(Context,async()=>{
  const sound=createWorldAmbience({musicFactory:()=>({setActive(){},dispose(){}})});sound.setMusicEnabled(true,.3);await new Promise(r=>setImmediate(r));assert.equal(contexts[0].state,'running');const before=prepares;
  assert.equal(sound.unlock(),true);await new Promise(r=>setImmediate(r));assert.ok(prepares>before,'reactivate OS playback even when Web Audio reports running');
  sound.setActive(false);await new Promise(r=>setImmediate(r));assert.equal(contexts[0].state,'suspended');sound.dispose();
 });}finally{configureWorldPlayback();}
});

function sample(language,scene,x,z,extra={}){
 const world=worldCatalog(language),city=world.city(scene)?.id||districtForScene(scene);
 return citySoundField({scene,city,plan:worldNavigation(language,scene).plan,locations:world.locations,
   position:{x,z},yaw:0,hour:15,time:0,speed:0,...extra});
}
const has=(f,kind)=>f.events.some(p=>p.kind===kind);
test('real landmarks and opening hours, not just the reused Tokyo and Osaka save IDs',()=>{
 const scramble=extra=>sample('ja','outdoors',5,111,extra);
 assert.ok(has(scramble({time:44}),'signal'));
 for(const state of [{time:40},{time:45,reduced:true},{time:44,hour:22}])assert.ok(!has(scramble(state),'signal'));
 assert.ok(has(sample('ja','outdoors',22,89),'grill'));
 assert.ok(has(sample('ja','osaka',-17,-7.5),'grill'));
 assert.ok(has(sample('en','osaka',-29,83.2),'toll'));
 assert.ok(has(sample('es','outdoors',-32,82),'ceramic'));
 assert.ok(has(sample('es','osaka',-20,19),'crate'));
 assert.ok(!has(sample('es','osaka',-20,19,{hour:22}),'crate'));
 assert.ok(has(sample('pt','outdoors',-40,106),'bird'));
 assert.ok(!has(sample('pt','outdoors',-40,106,{wet:true}),'bird'));
 assert.ok(has(sample('pt','osaka',-12,143),'ceramic'));
 const taxi=roadDriver(stationRoute(worldNavigation('en','outdoors').plan),{kind:'taxi',start:9});
 for(let n=0;n<16;n++)taxi.advance(.1,()=>false,n*.1);
 const options={traffic:[taxi.state]};
 assert.ok(has(sample('en','outdoors',-6,8,options),'horn'));
 assert.ok(!has(sample('ja','outdoors',-6,8,options),'horn'));
 assert.ok(!has(sample('en','outdoors',-6,8,{...options,hour:22}),'horn'));
 assert.ok(!has(sample('en','outdoors',-6,8,{...options,reduced:true}),'horn'));
});
test('water tracks each bank; crowd and traffic move with listener heading, distance and speed',()=>{
 for(const [lang,scene,x,z,gain] of [['ja','osaka',-6,3,.67],['ja','osaka',-6,95,.67],['en','osaka',-24,82,.61],
   ['es','outdoors',3,-20,.69],['pt','osaka',-10,166,.57]]){
   assert.ok(Math.abs(sample(lang,scene,x,z).beds.water.gain-gain)<.01);
   assert.ok(!sample(lang,scene,62,42).beds.water);
 }
 const local={residents:[{x:-26,z:80},{x:-27,z:82}],traffic:[{vehicle:true,kind:'bus',x:-34,z:82,yaw:0,speed:4}]};
 const f=sample('en','osaka',-29,82,local),turned=sample('en','osaka',-29,82,{...local,yaw:Math.PI});
 assert.ok(f.beds.crowd.pan>0&&turned.beds.crowd.pan<0);
 assert.ok(f.beds.service.pan<0&&turned.beds.service.pan>0);
 assert.ok(!sample('en','osaka',50,50,local).beds.service);
 assert.ok(!sample('en','osaka',50,50,local).beds.crowd);
 const drive=speed=>sample('es','osaka',-7,8,{car:{driving:true,speed}}).beds.driver;
 assert.ok(drive(15).rate>drive(2).rate&&drive(15).gain>drive(2).gain);
 const day=sample('ja','outdoors',0,60).beds.air,late=sample('ja','outdoors',0,60,{hour:2}).beds.air;
 assert.ok(late.gain<day.gain*.5);
 assert.equal(sample('ja','osaka',0,109).step,'wood');
 assert.equal(sample('ja','osaka',0,109,{wet:true}).step,'splash');
 assert.equal(sample('ja','osaka',0,60).step,'foot');
});
test('all real rooms keep their city, attenuate weather and street, and never inherit outside traffic',()=>{
 for(const lang of ['en','ja','pt','es'])for(const scene of Object.keys(worldScenes)){
  if(scene==='outdoors'||scene==='osaka')continue;
  const outside=sample(lang,districtForScene(scene)==='osaka'?'osaka':'outdoors',0,0,{wet:true});
  const f=sample(lang,scene,0,0,{wet:true,traffic:[{vehicle:true,kind:'car',x:1,z:0,yaw:0,speed:3}]});
  assert.equal(f.city,outside.city);
  assert.ok(f.indoor&&f.beds.air.gain<outside.beds.air.gain&&f.beds.rain.gain<outside.beds.rain.gain);
  assert.ok(!f.beds.car&&!f.beds.water&&!f.beds.service);
 }
});
test('all local sounds fit a bounded PCM cache and one-shots terminate without clicks',()=>{
 const ctx={createBuffer:(_,n)=>{const samples=new Float32Array(n);return {getChannelData:()=>samples};}};
 const loops=['air','murmur','lapping','rain','motor','tram'];
 const sounds=[...loops,'signal','tramBell','brake','horn','toll','grill','ceramic','glass','steam','crate','paper','bird','foot','splash','wood'];
 let bytes=0;
 for(const kind of sounds){
   const a=foleyBuffer(ctx,kind).getChannelData(0);
   bytes+=a.byteLength;
   const rms=Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length);
   assert.ok(rms>.03&&rms<.4&&a.every(v=>Math.abs(v)<.92),kind);
   if(!loops.includes(kind))assert.ok(Math.abs(a.at(-1))+Math.abs(a[0])<.004,kind);
 }
 assert.ok(bytes<2.5*1024*1024);
});
function spatialFixture(){
 const {Context,contexts}=audioFixture();
 class Audio extends Context{
   active=new Set();starts=[];buffers=0;
   createBuffer(...args){this.buffers++;return super.createBuffer(...args);}
   createStereoPanner(){return {connect(){},disconnect(){},pan:{value:0,setTargetAtTime(){}}};}
   createBufferSource(){
     const node={connect(){},disconnect(){},playbackRate:{value:1,setTargetAtTime(){}},
       start:()=>{this.active.add(node);this.starts.push(node);},
       stop:()=>{assert.ok(this.active.delete(node),'source stopped only once');},
     };
     return node;
   }
 }
 return {Audio,contexts};
}
test('live bus/tram dwell is edge-triggered; pause, OS interruption, speech and disposal preserve one context',async()=>{
 const {Audio,contexts}=spatialFixture();
 await withAudio(Audio,async()=>{
  const audio=createWorldAmbience({musicFactory:()=>({setActive(){},dispose(){}})});
  audio.setScene('osaka');audio.setEnabled(true,0);audio.setMusicEnabled(false,0);
  assert.equal(contexts.length,0);assert.equal(audio.unlock(),false);
  audio.setEnabled(true,.4);audio.setMusicEnabled(true,.4);
  const ctx=contexts[0];
  for(const language of ['pt','en']){
   const route=compileRoadLoop(worldNavigation(language,'osaka').plan);
   const stop=route.stops[0],tram=language==='pt';
   const bus=roadDriver(route,{kind:tram?'tram':'bus',start:stop.d-6.8});
   const before=ctx.starts.length;
   for(let tick=0;tick<64;tick++){
    ctx.currentTime+=.1;bus.advance(.1,()=>false,tick*.1);
    audio.soundFrame(sample(language,'osaka',stop.x,stop.z,{time:tick*.1,traffic:[bus.state]}));
   }
   const arrivals=ctx.starts.slice(before).filter(v=>!v.loop&&v.buffer.getChannelData(0).length===(tram?22720:13280));
   assert.equal(arrivals.length,1);
  }
  const f=sample('en','osaka',-29,83,{wet:true,residents:[{x:-27,z:83}]});
  audio.soundFrame(f);const count=ctx.active.size,allocated=ctx.buffers;
  for(let i=0;i<200;i++){audio.setEnabled(true,.4);audio.setScene('osaka');audio.soundFrame(f);}
  assert.equal(ctx.active.size,count);assert.equal(ctx.buffers,allocated);
  audio.setActive(false);assert.equal(ctx.active.size,0);assert.equal(ctx.state,'suspended');
  audio.soundFrame(f);assert.equal(ctx.active.size,0);assert.equal(audio.unlock(),false);
  audio.setActive(true);audio.setDucked(true);audio.soundFrame(f);
  assert.ok(ctx.gains[0].level<.01);assert.ok([...ctx.active].every(v=>v.loop));
  audio.setDucked(false);assert.equal(ctx.gains[0].level,.032);
  ctx.state='interrupted';assert.ok(audio.unlock());assert.equal(ctx.state,'running');
  audio.setStreetPaused(true);assert.equal(ctx.active.size,0);
  audio.setStreetPaused(false);audio.soundFrame(f);assert.equal(ctx.buffers,allocated);
  audio.setEnabled(false,.4);assert.equal(ctx.active.size,0);assert.equal(ctx.state,'running');
  audio.setEnabled(true,.4);audio.soundFrame(f);assert.equal(contexts.length,1);
  audio.dispose();audio.dispose();assert.equal(ctx.active.size,0);assert.equal(ctx.closed,1);
 });
});
test('distance-driven footsteps do not run on a timer, on teleport, while driving or during a conversation',async()=>{
 const {Audio,contexts}=spatialFixture();
 await withAudio(Audio,async()=>{
   const audio=createWorldAmbience();audio.setEnabled(true,.4);const ctx=contexts[0];
   const emit=(x,drive=false)=>{ctx.currentTime+=.2;audio.soundFrame(sample('ja','outdoors',x,30,
     {time:ctx.currentTime,speed:2,car:{driving:drive,speed:2}}));};
   const hits=()=>ctx.starts.filter(v=>!v.loop).length;
   emit(-2);emit(-2);emit(-2);emit(-1.5);assert.equal(hits(),0);
   emit(-1);assert.equal(hits(),1);
   emit(14);emit(15,true);emit(16,true);emit(17);assert.equal(hits(),1);
   audio.setDucked(true);emit(18);emit(19);assert.equal(hits(),1);
   audio.setDucked(false);
   for(let i=0;i<150;i++)emit(i%3);
   assert.ok(hits()<=3&&ctx.active.size<=10);
   audio.dispose();assert.equal(ctx.active.size,0);
 });
});
test('loading while hidden and rapidly backgrounding a gesture does not revive the native audio session',async()=>{
 const {Audio,contexts}=spatialFixture();let prepares=0;
 configureWorldPlayback(async()=>{prepares++});
 try{await withAudio(Audio,async()=>{
   const audio=createWorldAmbience();
   audio.setActive(false);audio.setEnabled(true,.5);
   assert.equal(contexts.length,0);
   audio.setActive(true);audio.setActive(false);
   await new Promise(r=>setImmediate(r));
   assert.equal(prepares,0);assert.equal(contexts[0].state,'suspended');assert.equal(contexts[0].active.size,0);
   audio.setActive(true);audio.unlock();
   await new Promise(r=>setImmediate(r));
   assert.ok(prepares>0);assert.equal(contexts.length,1);assert.equal(contexts[0].state,'running');
   audio.dispose();assert.equal(contexts[0].active.size,0);
 });}finally{configureWorldPlayback();}
});
