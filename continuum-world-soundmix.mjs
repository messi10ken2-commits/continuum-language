import {foleyBuffer} from './continuum-world-foley.mjs';

// At most seven continuous sources (air, rain, crowd, river, transit, car,
// driver) and three transients, regardless of population. No setInterval or
// independent audio clock: while the engine sleeps no events are scheduled.
export function createStreetMix(context,bus){
  const buffers=new Map(),loops=new Map(),hits=new Set(),next=new Map();
  let active=false,prior=null,sceneKey=null,stepPhase=0,left=false,variation=0;
  function voice(kind,loop,gain,pan=0,rate=1) {
    if(!buffers.has(kind))buffers.set(kind,foleyBuffer(context,kind));
    const source=context.createBufferSource(),level=context.createGain();
    const stereo=context.createStereoPanner?.();
    source.buffer=buffers.get(kind);
    source.loop=loop;
    source.connect(level);
    if(stereo){stereo.pan.value=pan;level.connect(stereo);stereo.connect(bus);}
    else level.connect(bus);
    if(source.playbackRate)source.playbackRate.value=rate;
    level.gain.value=loop?0:gain;
    const item={kind,source,level,stereo,last:context.currentTime};
    source.onended=()=>{hits.delete(item);disconnect(item);};
    source.start();
    return item;
  }
  function disconnect({source,level,stereo}){
    source.onended=null;source.disconnect();level.disconnect();stereo?.disconnect();
  }
  function stop(item){
    item.source.stop();disconnect(item);
  }
  function layers(beds){
    const now=context.currentTime;
    for(const [id,item] of loops){
      const target=beds[id];
      if(!target){
        if(now-item.last>.72){stop(item);loops.delete(id);}
        else item.level.gain.setTargetAtTime(0,now,.11);
      }else if(target.kind!==item.kind){stop(item);loops.delete(id);}
    }
    for(const [id,p] of Object.entries(beds)){
      if(!loops.has(id))loops.set(id,voice(p.kind,true,0,p.pan,p.rate));
      const item=loops.get(id);
      item.last=now;
      item.level.gain.setTargetAtTime(p.gain,now,.11);
      item.stereo?.pan.setTargetAtTime(p.pan,now,.072);
      item.source.playbackRate?.setTargetAtTime(p.rate,now,.09);
    }
  }
  function hit(p){
    if(hits.size>=3)return;
    hits.add(voice(p.kind,false,p.gain,p.pan,p.rate));
  }
  function reset(){
    for(const v of hits)stop(v);
    for(const v of loops.values())stop(v);
    hits.clear();loops.clear();prior=null;stepPhase=0;
  }
  return {
    setActive(wanted){
      if(active===wanted)return;
      active=wanted;
      if(active)layers({air:{kind:'air',gain:.12,pan:0,rate:1}});
      else reset();
    },
    frame(f,ducked){
      if(!active)return;
      const key=f.city+':'+f.scene;
      if(key!==sceneKey){if(prior)reset();next.clear();sceneKey=key;}
      layers(f.beds);
      const now=context.currentTime;
      // No stale sounds on resume. A bus or tram cues exactly once on
      // arrival, not on every tick of the three-second dwell.
      if(!ducked)for(const p of f.events){
        if((p.kind==='brake'||p.kind==='tramBell')&&(!prior||prior.dwell))continue;
        if((next.get(p.kind)||0)>now)continue;
        const jitter=Math.sin(++variation*5.71);
        next.set(p.kind,now+p.gap*(1+.16*jitter));
        hit({...p,rate:p.rate*(1+.024*jitter)});
      }
      // Integrate supported displacement, not a walking timer. No sound on
      // collision, camera rotation, parking, restoring a save or teleport.
      if(!prior||ducked||prior.drive||f.drive||f.time<prior.time)stepPhase=0;
      else{
        const delta=Math.hypot(prior.x-f.x,prior.z-f.z);
        // Match the two planted feet per 1.25–2.6 m cycle of the skinned rig.
        const run=Math.max(0,Math.min(1,(f.speed-2)/1.8));
        const stride=.625+.675*run*run*(3-2*run);
        if(delta>1.5)stepPhase=0;
        else if(f.speed>.22)stepPhase+=delta/stride;
        if(stepPhase>=1){
          stepPhase%=1;left=!left;
          hit({kind:f.step,gain:f.indoor?.26:.39,pan:left?-.13:.13,rate:(left?.95:1.04)+Math.sin(f.time*4)*.05});
        }
      }
      prior=f;
    },
    dispose(){active=false;reset();buffers.clear();next.clear();},
  };
}
