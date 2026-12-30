import {tokyoCrossing} from './continuum-world-road-transit.mjs';
import {radius} from './continuum-world-street-program.mjs';

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const point=(x,z)=>({x,z});
const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const cell=(x,z)=>(Math.floor(x/2)+128)*512+Math.floor(z/2)+128;
const neighbors=[-513,-512,-511,-1,0,1,511,512,513];
const quiet=(hour)=>hour<6||hour>=23;
export const marketOpen=hour=>hour>=8&&hour<19;

function present(p,hour) {
  switch(p.schedule){
    case 'market': return marketOpen(hour);
    case 'cafe': return hour>=7&&hour<23;
    case 'day': return hour>=6&&hour<19;
    case 'commuters': return hour>=6&&hour<21 && (hour<10||hour>=16||p.style<.55);
    default:
      if(p.origin==='pair')return !quiet(hour)||p.group%3===0;
      return !quiet(hour)||p.style<.47;
  }
}

function body(v,player=false) {
  const yaw=v.yaw||0;
  return {player,x:v.x,z:v.z,fx:-Math.sin(yaw),fz:-Math.cos(yaw),
    half:(v.width||1.9)*.5, tip:(v.length||4.26)*.5, speed:v.speed||0,curve:v.curve||0,
    transit:v.kind==='tram'||v.kind==='bus', dwelling:v.dwell>0};
}

function inside(v,p,margin=.34) {
  const dx=p.x-v.x,dz=p.z-v.z;
  return Math.abs(dx*v.fx+dz*v.fz)<v.tip+margin&&Math.abs(dz*v.fx-dx*v.fz)<v.half+margin;
}

// Slab intersection in the moving vehicle's local frame, over the entire
// proposed crossing. A long bus or a reversing player needs a different gap
// from a compact car. No teleport across a lane, even in reduced-motion mode.
function intersects(v,p,q,duration) {
  const a=p.x-v.x,b=p.z-v.z;
  const dx=q.x-p.x-v.fx*v.speed*duration,dz=q.z-p.z-v.fz*v.speed*duration;
  let near=0,far=1;
  const clip=(value,slope,limit)=>{
    if(Math.abs(slope)<1e-6)return Math.abs(value)<limit;
    const u=(-limit-value)/slope, w=(limit-value)/slope;
    near=Math.max(near,Math.min(u,w));
    far=Math.min(far,Math.max(u,w));
    return near<far;
  };
  return clip(a*v.fx+b*v.fz,dx*v.fx+dz*v.fz,v.tip+1.08)&&
    clip(b*v.fx-a*v.fz,dz*v.fx-dx*v.fz,v.half+.69);
}
export function crossingClear(from,to,speed,vehicles) {
  const duration=.35+Math.sqrt(sq(from,to))/Math.max(.91,speed);
  return !vehicles.some(v=>intersects(v,from,to,duration));
}

function sideStep(p,traffic,clear,dt) {
  // React while there is still a full second of approach. A seat sits
  // inside a reserved furniture footprint and cannot be driven through.
  let nearest=Infinity, threat,dir;
  for(const v of traffic) {
    const dx=p.x-v.x,dz=p.z-v.z;
    const forward=(dx*v.fx+dz*v.fz)*(v.speed<0?-1:1);
    const lateral=dz*v.fx-dx*v.fz;
    // Transit follows a curved lane. Infinite straight-line prediction from
    // a bend would gratuitously shove someone off their kerb into a road.
    const crossing=p.motion?.crossing&&!p.motion.waiting;
    if(!v.player&&!crossing&&forward>v.tip+.74)continue;
    const turning=crossing&&Math.abs(v.speed)<.64;
    // During a turn the tail sweeps beyond the axle. Give its outside
    // flank a little room even if the driver is stopped, or a pedestrian
    // behind the body and the driver can wait on each other indefinitely.
    const edge=Math.abs(v.curve)>.01?.91:.56;
    const flank=turning&&forward>=-v.tip-1.25&&forward<=v.tip+.54&&Math.abs(lateral)<v.half+edge;
    if(turning&&!flank&&forward<v.tip+.36)continue;
    if(!flank&&(forward<-v.tip-.53||forward>v.tip+(turning?1.21:.59)+Math.abs(v.speed)*1.22||
       Math.abs(lateral)>v.half+.66))continue;
    const score=forward/Math.max(1,Math.abs(v.speed));
    if(score<nearest){
      nearest=score;threat=v;
      const side=turning&&(!flank||Math.abs(lateral)<.42)?(p.motion.to.z-v.z)*v.fx-(p.motion.to.x-v.x)*v.fz:lateral;
      dir=side<0?-1:1;
    }
  }
  if(!threat)return null;
  const dx=-threat.fz*dir,dz=threat.fx*dir;
  const span=Math.min(.39,dt*3.9);
  // Stay on the usable bank/sidewalk. Never choose a wall as an escape.
  for(const s of [1,.72,.52,.28,.13,-1]){
    const goal=point(p.x+dx*s*span,p.z+dz*s*span);
    if(!clear(goal)||traffic.some(v=>v!==threat&&inside(v,goal,.57)))continue;
    if(s<0&&threat.speed<.64&&!threat.player)continue;
    if(inside(threat,goal,.46)&&(!inside(threat,p,.46)||s<0))continue;
    return goal;
  }
  return null;
}

// A bend can close both sides of a crossing after someone has stepped
// out. A short, visible shuffle along the gap lets the bus swing its tail
// away. Do not teleport to a kerb or displace a person through a vehicle.
function freePinch(p,traffic,clear,dt) {
  const close=traffic.filter(v=>!v.player&&Math.abs(v.speed)<.31&&inside(v,p,1.06));
  if(!close.length)return;
  const space=q=>{
    let gap=Infinity;
    for(const v of traffic){
      const u=q.x-v.x,w=q.z-v.z;
      gap=Math.min(gap,Math.max(Math.abs(u*v.fx+w*v.fz)-v.tip,Math.abs(w*v.fx-u*v.fz)-v.half));
    }
    return gap;
  };
  const margin=space(p);
  let best=margin,bypass;
  for(let i=0;i<16;i++){
    const rad=i*Math.PI/8;
    const q=point(p.x+Math.sin(rad)*dt*1.65,p.z+Math.cos(rad)*dt*1.65);
    const gap=space(q);
    if(gap<.4||gap<best+.001||!clear(q))continue;
    best=gap;bypass=q;
  }
  return bypass;
}

function setNext(p) {
  const route=p.motion, here=route.to;
  let pick, best=-Infinity;
  for(const [i,next] of here.links.entries()){
    if(next.to===route.from&&here.links.length>1)continue;
    const a=Math.atan2(next.to.x-here.x,next.to.z-here.z);
    const straight=Math.cos(a-p.yaw);
    const rank=.56*straight+Math.sin((i+1)*2.87+p.advances*1.94+p.seed);
    if(rank>best){pick=next;best=rank;}
  }
  if(!pick)return;
  const turnBack=pick.to===route.from;
  p.motion={from:here,to:pick.to,crossing:pick.crossing,signal:pick.signal,waiting:pick.crossing};
  p.advances++;
  p.hold=pick.crossing?1.4+2.9*p.style:turnBack?2.12+p.style*2.9:0;
  p.wait=0;
}

function stepTarget(p,traffic,dt,pace,signal,offLane) {
  const path=p.motion;
  if(!path)return p.home;
  p.hold=Math.max(0,p.hold-dt);
  if(path.waiting&&p.hold<=0){
    const duration=Math.sqrt(sq(p,path.to))/pace+1.52;
    if(path.signal&&(!signal.walk||signal.remaining<duration))p.hold=.18;
    else if(!crossingClear(p,path.to,pace,traffic))p.hold=.46;
    else path.waiting=false;
  }
  if(p.hold>0||path.waiting){
    p.wait+=dt;
    return path.from;
  }
  if(path.crossing&&!path.retreat&&!path.signal){
    // A turning vehicle may stop across a zebra after the pedestrian
    // started. Walk back to the accessible kerb rather than oscillating
    // forever against a stopped bus or sliding through its flank.
    const blocked=traffic.some(v=>Math.abs(v.speed)<.64&&intersects(v,p,path.to,.35));
    path.blocked=blocked?(path.blocked||0)+dt:0;
    if(path.blocked>.52){
      p.motion={...path,from:path.to,to:path.from,retreat:true};
      return p.motion.to;
    }
  }
  // Landing on a safe curb, not one exact point shared by an entire queue.
  const landed=path.signal&&!signal.walk&&sq(p,path.to)<1.34**2&&offLane?.(p);
  if(landed||sq(p,path.to)<(path.crossing?.74:.49)**2){
    setNext(p);
    return p.motion.from;
  }
  return path.to;
}

// Residents are local and non-interactive. No talk targets, route blockers,
// learner events, memory writes, or navigation graph edits.
export function streetMotion(program) {
  const {actors,clear,ground,offLane}=program;
  const grid=new Map();
  let initialized=false, hourKey=-1;
  let elapsed=0;
  return function advance(deltaTime,{
    position,companion,people=[],vehicles=[],car,hour=15,wet=false,reduced=false,
  },worldTime) {
    const dt=clamp(Number.isFinite(deltaTime)?deltaTime:0,0,.1);
    const h=Number.isFinite(hour)?hour:15;
    const traffic=[], other=people.slice();
    if(car)traffic.push(body(car,true));
    for(const v of vehicles){
      if(v.vehicle)traffic.push(body(v));
      else other.push(v);
    }
    if(position&&!car?.driving)other.push(position);
    if(companion&&!car?.driving)other.push(companion);
    if(!reduced)elapsed+=dt;
    const signal=tokyoCrossing(reduced?0:Number.isFinite(worldTime)?worldTime:elapsed);
    const hourChanged=hourKey!==Math.floor(h);
    hourKey=Math.floor(h);
    grid.clear();
    for(const p of actors) {
      if(hourChanged)p.due=present(p,h);
      // Finish a crossing before leaving the shift. On restoring a save or
      // starting a new shift never materialise under a car or another person.
      if(!p.due&&(!p.motion?.crossing||p.motion.waiting))p.active=false;
      if(!p.active&&p.due){
        if(p.retry>0){p.retry-=dt;continue;}
        const occupied=p.seatY===undefined&&(
          traffic.some(v=>inside(v,p,.53))||other.some(q=>sq(p,q)<.71**2)||
          initialized&&actors.some(q=>q.active&&sq(p,q)<.65**2));
        if(occupied){p.retry=.27;continue;}
        p.active=true;
      }
      if(!p.active)continue;
      const cellId=cell(p.x,p.z);
      p.nextNearby=grid.get(cellId);
      grid.set(cellId,p);
    }
    for(const p of actors){
      if(!p.active)continue;
      p.evading=false;
      const seated=p.seatY!==undefined;
      const motion=p.motion;
      let action=p.role;
      if(p.stop!==undefined) {
        const bus=traffic.find(v=>v.transit&&sq(v,p)<64);
        p.attention=bus?bus.dwelling?1:.5:0;
        const approaching=bus&&!bus.dwelling&&(p.x-bus.x)*bus.fx+(p.z-bus.z)*bus.fz>0;
        const blend=reduced?0:1-Math.exp(-dt*5);
        p.hail=(p.hail||0)+((approaching&&p.role==='wait'?1:0)-(p.hail||0))*blend;
        p.ticket=(p.ticket||0)+((bus?.dwelling?1:0)-(p.ticket||0))*blend;
        if(bus)action='wait';
      }
      // Keep umbrellas folded inside Osaka's covered shopping arcade and
      // in the covered belvedere beneath São Paulo's suspended gallery.
      const sheltered=program.district==='osaka'&&Math.abs(p.x+42)<3.55&&p.z>73&&p.z<99||
        program.district==='sao-paulo'&&p.x>0&&p.x<14&&Math.abs(p.z-83)<4;
      p.sheltered=sheltered;
      p.umbrella=wet&&!sheltered&&p.look.umbrella&&!!motion&&p.role!=='jog';
      if(seated){
        p.action=action;
        if(hourChanged||!initialized)p.y=ground(p);
        continue;
      }
      const pace=(motion?.signal?Math.max(1.67,p.pace):p.pace)*(wet?1.08:1)*(p.schedule==='commuters'&&(h<10||h>=16)?1.06:1);
      const key=cell(p.x,p.z);
      const personalSpace=(candidate,space)=>{
        // Match the clearance offered by full-detail rigs. Allow an exit
        // if an existing neighbour moved closer during this same tick.
        for(const q of vehicles)if(!q.vehicle&&sq(candidate,q)<.48**2&&sq(candidate,q)<sq(p,q))return false;
        for(const offset of neighbors){
          let q=grid.get(key+offset);
          while(q){
            if(q!==p&&sq(candidate,q)<space*space&&sq(candidate,q)<sq(p,q))return false;
            q=q.nextNearby;
          }
        }
        return true;
      };
      const oldX=p.x,oldZ=p.z;
      // A walker passing a stroller or queue never steps blindly into the
      // roadway, even where track, trees and curved kerb run close together.
      const inCrossing=motion?.crossing&&!motion.waiting;
      const legal=q=>clear(q,radius)&&(!offLane||inCrossing||offLane(q)||!offLane(p));
      const canEvade=q=>legal(q)&&personalSpace(q,.47);
      if(inCrossing&&motion.retreat&&p.speed<.04)p.pinch=1.1;
      else if(p.pinch>0)p.pinch-=dt;
      const dodge=dt>0&&((p.pinch>0&&freePinch(p,traffic,canEvade,dt))||sideStep(p,traffic,canEvade,dt));
      const target=motion&&!reduced?stepTarget(p,traffic,dt,pace,signal,offLane):motion?p:p.home;
      const dx=target.x-p.x,dz=target.z-p.z;
      const d=Math.sqrt(dx*dx+dz*dz);
      const moving=motion&&p.hold<=0&&!motion.waiting;
      if(motion&&!moving)action=motion.waiting?'wait':p.role==='shopping'?'browse':p.style>.42?'phone':'wait';
      let heading=motion&&moving&&d>.04?Math.atan2(dx,dz):motion?
        Math.atan2(motion.to.x-p.x,motion.to.z-p.z):p.home.yaw;
      let nx=d>.024?dx/d:0,nz=d>.024?dz/d:0;
      let ux=0,uz=0;
      function yieldTo(q,space) {
        const mx=p.x-q.x,mz=p.z-q.z;
        const lengthSq=mx*mx+mz*mz;
        if(lengthSq>space*space)return;
        const l=Math.sqrt(lengthSq), pressure=(space-l)/space;
        if(l<.001){ux+=1.65;return;}
        const front=nx*mx+nz*mz;
        // Oncoming walkers keep right relative to themselves instead of
        // stopping nose-to-nose. A guest arriving at an NPC always has priority.
        const sidestep=front<0?1.39:0;
        ux+=pressure*(3.22*mx/l+nz*sidestep);
        uz+=pressure*(3.22*mz/l-nx*sidestep);
      }
      for(const q of other)yieldTo(q,1.19);
      for(const offset of neighbors){
        let q=grid.get(key+offset);
        while(q){
          if(q!==p&&!reduced)yieldTo(q,motion?1.16:.83);
          q=q.nextNearby;
        }
      }
      if(dodge){
        p.evading=true;
        const ax=dodge.x-p.x,az=dodge.z-p.z;
        heading=Math.atan2(ax,az);
        p.speed=Math.hypot(ax,az)/dt;
        p.x=dodge.x;p.z=dodge.z;
        action='hurry';
      }else{
        const pressure=ux*ux+uz*uz;
        if(!reduced&&d>.024){
          const speed=motion?(moving?pace:1.02):.96;
          const blend=Math.max(0,Math.cos(heading-p.yaw));
          const velocity=Math.min(speed,d*3.9)*blend;
          nx*=velocity;nz*=velocity;
        }else{nx=0;nz=0;}
        if(pressure>.0025){
          nx+=ux;nz+=uz;
          if(!motion&&pressure>.21)heading=Math.atan2(nx,nz);
        }
        const step=Math.min(1,2.65/(Math.hypot(nx,nz)||1))*dt;
        let vx=nx*step,vz=nz*step;
        if(vx*vx+vz*vz>.00000001){
          const safe=q=>{
            if(!legal(q)||traffic.some(v=>inside(v,q,.54)))return false;
            if(pressure>.001){
              // Never let a faster walker pass straight through another.
              // The right-hand tangent gives head-on pairs a way forward.
              return personalSpace(q,.54);
            }
            return true;
          };
          if(!safe(point(p.x+vx,p.z+vz))){
            if(pressure>.001&&safe(point(p.x+vz,p.z-vx))){const t=vx;vx=vz;vz=-t;}
            else if(safe(point(p.x+vx,p.z)))vz=0;
            else if(safe(point(p.x,p.z+vz)))vx=0;
            else vx=vz=0;
          }
          p.x+=vx;p.z+=vz;
        }
        const speed=Math.hypot(vx,vz)/Math.max(.001,dt);
        p.speed+=(speed-p.speed)*(1-Math.exp(-dt*12));
      }
      if(!reduced||p.evading)p.yaw+=delta(heading,p.yaw)*(1-Math.exp(-dt*(p.evading?14:6)));
      p.y=ground(p);
      if(!reduced||p.evading){
        const stride=Math.sqrt((p.x-oldX)**2+(p.z-oldZ)**2);
        p.travelled+=stride;
        p.step=(p.step+stride/(p.role==='jog'?1.56:1.19)/p.look.height)%1;
      }
      // A turning bus can sweep a kerb before its centre moves. If a
      // pedestrian reaches that corner head-on and cannot step any farther,
      // walk back along the same safe pavement instead of pinning the bus.
      if(motion&&moving&&!motion.crossing&&!reduced&&!p.evading&&
          p.speed<.05&&d>.7&&traffic.some(v=>sq(v,p)<(v.tip+2.6)**2&&Math.abs(v.speed)<.64)){
        p.pinned=(p.pinned||0)+dt;
        if(p.pinned>.75){
          p.motion={from:motion.to,to:motion.from,crossing:false,waiting:false};
          p.pinned=0;
        }
      }else p.pinned=0;
      p.action=action;
    }
    initialized=true;
    return elapsed;
  };
}
