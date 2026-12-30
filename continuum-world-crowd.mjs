import {evadeCar,containsCar} from './continuum-world-drive.mjs';
import {isWorldWalkable,clearWorldSegment,worldFloorHeight} from './continuum-world-model.mjs';

// Sidewalk-only authored routes. They do not create conversations, requests or
// progress events; actor rigs reuse the same two decoded public models.
export const tokyoPedestrianRoutes=[
 [{x:-7.1,z:7},{x:-7.1,z:29}],
 [{x:7.2,z:28},{x:7.2,z:7}],
 // Pass on the shop side of the shared tree and menu-board band.
 [{x:11,z:-5.94},{x:31,z:-5.94}],
 [{x:-31,z:-5.94},{x:-10,z:-5.94}],
];
export function makeTokyoPedestrian(actor,index,scene='outdoors',navigation=scene) {
 const routes=scene==='osaka'?[[{x:-9,z:18},{x:-9,z:-20}],[{x:9,z:-20},{x:9,z:18}],[{x:-24,z:3},{x:-5,z:3}],[{x:5,z:-3},{x:24,z:-3}]]:tokyoPedestrianRoutes;
 const authored=routes[index%routes.length];
 // A new planter or kiosk may split an older sidewalk. Walk its longest
 // accessible part rather than clipping a fixture or failing scene startup.
 const route=clearWorldSegment(navigation,authored[0],authored[1],.35)
   ? authored : openFootpath(navigation,authored,routes);
 let target=1,hold=index*.37,speed=0,pauseAtShop=6+index,looking=false;
 const p={...route[0]};
 actor.root.position.set(p.x,worldFloorHeight(navigation,p),p.z);
 actor.root.rotation.y=Math.atan2(route[1].x-p.x,route[1].z-p.z);
 return {actor,update(dt,time,reduced,nearby=[],car,vehicles=[]) {
  dt=Math.max(0,Math.min(.1,dt));pauseAtShop-=dt;if(pauseAtShop<=0&&hold<=0){hold=3.5+index*.25;pauseAtShop=14+index*2;looking=true;}hold=Math.max(0,hold-dt);
  const safe=q=>isWorldWalkable(navigation,q,.35)&&!vehicles.some(v=>containsCar(v,q,.8));
  const dodge=!reduced&&evadeCar(p,car,dt,safe);
  if(dodge){
    actor.root.rotation.y=Math.atan2(dodge.x-p.x,dodge.z-p.z);
    Object.assign(p,dodge);actor.root.position.set(p.x,worldFloorHeight(navigation,p),p.z);
    actor.animate(time+index*1.71,3.8,reduced);return;
  }
  const goal=route[target],dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz);
  const blocked=nearby.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.25);
  if(hold<=0)looking=false;const targetAngle=Math.atan2(dx,dz)+(looking?(index%2?1:-1)*1.1:0);
  const turn=Math.atan2(Math.sin(targetAngle-actor.root.rotation.y),Math.cos(targetAngle-actor.root.rotation.y));
  if(!reduced)actor.root.rotation.y+=turn*(1-Math.exp(-dt*3.5));
  const desired=reduced||blocked||hold>0?0:Math.min(.92+(index%3)*.13,d*1.8)*Math.max(0,Math.cos(turn));
  speed+=(desired-speed)*(1-Math.exp(-dt/.23));
  const step=reduced||blocked?0:Math.min(d,speed*dt);
  if(d>.001){
    const next={x:p.x+dx/d*step,z:p.z+dz/d*step};
    if(!car||(safe(next)&&!containsCar(car,next,.78)))Object.assign(p,next);
    else speed=0;
  }
  if(d<.035){target=1-target;hold=1.1+index*.21;speed=0;}
  actor.root.position.set(p.x,worldFloorHeight(navigation,p),p.z);
  actor.animate(time+index*1.71,step/Math.max(.001,dt),reduced);
 }};
}

function openFootpath(navigation,authored,routes){
 const [a,b]=authored,span=Math.hypot(b.x-a.x,b.z-a.z);
 const n=Math.ceil(span/.25);
 let first=null,last=null,best=null,length=0;
 for(let i=0;i<=n;i++){
   const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};
   if(!isWorldWalkable(navigation,p,.35)){first=last=null;continue;}
   if(!last||!clearWorldSegment(navigation,last,p,.35))first=p;
   last=p;
   const distance=Math.hypot(p.x-first.x,p.z-first.z);
   if(distance>length){length=distance;best=[first,p];}
 }
 if(length>=2)return best;
 const alternate=routes.find(([p,q])=>clearWorldSegment(navigation,p,q,.35));
 if(alternate)return alternate;
 throw new Error('No accessible sidewalk for pedestrian');
}
