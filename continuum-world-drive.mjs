import {stationBay} from './continuum-world-station-service.mjs';
import {plans as japan} from './continuum-world-plan-ja.mjs';
import {compileSegments,streetDistance} from './continuum-world-parcels.mjs';
// Metres, +Z south. No GPS data, player coordinates or language state leave
// the device. Callers supply the active city's clear.onRoad classification.
export const hasTokyoDrive = (language, scene) => language === 'ja' && scene === 'outdoors';
export const tokyoBounds = {minX:-87,maxX:87,minZ:-40,maxZ:207};
export const homeBay = {x:-2.4,z:18.4,yaw:Math.PI};
// Retain a pure fallback for the isolated driving preview (no navigation).
const preview={segments:compileSegments(japan.tokyo.roads)};
export function onTokyoRoad(x,z) {
  return z<34?Math.abs(x)<=4&&z>=10:streetDistance(preview,x,z)<=0;
}
const clamp = v=>Math.max(-1,Math.min(1,v));
export function containsCar(car,p,padding=.45) {
  const dx=p.x-car.x, dz=p.z-car.z, s=Math.sin(car.yaw), c=Math.cos(car.yaw);
  return Math.abs(dx*c-dz*s)<(car.width??1.88)/2+padding &&
    Math.abs(dx*s+dz*c)<(car.length??4.26)/2+padding;
}
export const hasCityDrive=(language,scene)=>hasJapanDrive(language,scene)||
  (['en','es','pt'].includes(language)&&['outdoors','osaka'].includes(scene));
export const cityBay=(language,scene)=>{
  if(scene==='outdoors'&&['ja','en','pt'].includes(language))return stationBay;
  if(scene!=='osaka')return homeBay;
  return language==='ja'?osakaBay:{x:-2.4,z:10,yaw:Math.PI};
};
export const osakaBay={x:-8,z:1.45,yaw:-Math.PI/2};
export const hasJapanDrive=(language,scene)=>hasTokyoDrive(language,scene)||(language==='ja'&&scene==='osaka');

// SAT tests both oriented chassis, so a side swipe is not a head-on hit.
export function carsTouch(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const aw=(a.width??1.94)/2,al=(a.length??4.26)/2;
  const bw=(b.width??1.94)/2,bl=(b.length??4.26)/2;
  const bounds=aw+al+bw+bl;
  if(Math.abs(dx)>bounds||Math.abs(dz)>bounds)return false;
  const ac=Math.cos(a.yaw),as=Math.sin(a.yaw),bc=Math.cos(b.yaw),bs=Math.sin(b.yaw);
  const dot=Math.abs(ac*bc+as*bs),cross=Math.abs(ac*bs-as*bc);
  return Math.abs(dx*ac-dz*as)<aw+bw*dot+bl*cross&&Math.abs(dx*as+dz*ac)<al+bl*dot+bw*cross&&
         Math.abs(dx*bc-dz*bs)<bw+aw*dot+al*cross&&Math.abs(dx*bs+dz*bc)<bl+al*dot+aw*cross;
}
export function safePose(car,hazards=[],clear){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
  // Three overlapping discs cover the entire body including corners.
  for(const length of [-1.42,0,1.42]){
    const x=car.x+length*s,z=car.z+length*c;
    if(clear?!clear({x,z},1.22):!onTokyoRoad(x,z))return false;
  }
  return !hazards.some(p=>p.vehicle?carsTouch(car,p):containsCar(car,p,p.radius??.65));
}

// Move laterally across the predicted path. If neither side is navigable,
// the chassis sweep still brakes before reaching the walker.
export function evadeCar(p,car,dt,clear){
  if(!car?.driving)return null;
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw),dx=p.x-car.x,dz=p.z-car.z;
  const ahead=-(dx*s+dz*c)*(car.speed<0?-1:1), lateral=dx*c-dz*s;
  if(ahead<0||ahead>4+Math.abs(car.speed)*1.25||Math.abs(lateral)>2.1)return null;
  const sign=lateral<0?-1:1;
  const step=Math.min(.38,dt*3.8);
  const next={x:p.x+sign*c*step,z:p.z-sign*s*step};
  return clear(next)&&!containsCar(car,next,.52)?next:null;
}
export function dismount(car,walkable,hazards=[],onRoad=onTokyoRoad) {
  // Try both doors first. Prefer a sidewalk over the adjacent driving lane.
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
  let fallback;
  for (const d of [1.65,2.4,3.2]) for(const side of [1,-1]) {
    const p={x:car.x+d*side*c,z:car.z-d*side*s};
    if(!walkable(p)||hazards.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<(q.radius??.65)+.5)) continue;
    if(!onRoad(p.x,p.z))return p;
    fallback??=p;
  }
  return fallback;
}
export function canEnterCar(car,position,clear) {
  const dx=position.x-car.x,dz=position.z-car.z;
  return Math.hypot(dx,dz)<=6.25 && clear(position,car);
}
export function makeDrive(saved,clear,bay=homeBay) {
  // Only the untouched old home pose conflicts with the new station lane.
  // Keep manual parking exactly as saved whenever the position remains safe.
  if(bay===stationBay&&saved?.x===homeBay.x&&saved.z===homeBay.z&&saved.yaw===homeBay.yaw)saved=null;
  const start=Number.isFinite(saved?.x)&&Number.isFinite(saved?.z)&&Number.isFinite(saved?.yaw)&&safePose(saved,[],clear)?saved:bay;
  return {x:start.x,z:start.z,yaw:start.yaw,speed:0,driving:false,stopped:false};
}
// Sweep short steps to avoid tunnelling. Only chassis contact produces an impact.
export function advanceDrive(car, input, seconds, hazards=[],clear) {
  const dt=Math.max(0,Math.min(.1,seconds)), throttle=clamp(-input.z),steer=clamp(input.x);
  car.cooldown=Math.max(0,(car.cooldown||0)-dt);
  // The pedal drives forward independently of the steering stick. Reverse always wins.
  const pedal=input.accelerate && throttle>=0;
  const onRoad=clear?.onRoad??onTokyoRoad;
  const limit=throttle<0?3.2:onRoad(car.x,car.z)?(pedal?15:10):(pedal?8:5);
  const target=pedal?limit:throttle*limit;
  const rate=(target*car.speed<0||Math.abs(target)<Math.abs(car.speed))?9:pedal?8:5;
  car.speed+=Math.sign(target-car.speed)*Math.min(Math.abs(target-car.speed),dt*rate);
  if(Math.abs(car.speed)<.001)car.speed=0;
  const distance=car.speed*dt,n=Math.max(1,Math.ceil(Math.abs(distance)/.14)),step=distance/n;
  car.stopped=false;
  for(let i=0;i<n;i++){
    const yaw=car.yaw-steer*step/Math.max(4.6,Math.abs(car.speed)*.8);
    const next={x:car.x-Math.sin(yaw)*step,z:car.z-Math.cos(yaw)*step,yaw};
    if(!safePose(next,hazards,clear)){
      const other=hazards.find(p=>p.vehicle&&carsTouch(next,p));
      if(other&&!car.cooldown&&Math.abs(car.speed)>1.1){
        car.impact={x:(next.x+other.x)/2,z:(next.z+other.z)/2,strength:Math.min(1,Math.abs(car.speed)/8)};
        car.cooldown=.75;
      }
      car.speed=0;car.stopped=true;return i*step;
    }
    Object.assign(car,next);
  }
  return distance;
}
