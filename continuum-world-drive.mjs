// Right-handed Three.js coordinates, metres; +Z is south. The Japanese scene
// opts into these bounds explicitly: other locales reuse the legacy outdoor ID.
export const hasTokyoDrive = (language, scene) => language === 'ja' && scene === 'outdoors';
export const tokyoBounds = {minX:-87, maxX:87, minZ:-40, maxZ:207};
export const avenues = [-64, 0, 64];
export const streets = [58, 120, 182];
export const scramble = {x:0, z:120};
export const homeBay = {x:-2.4, z:18.4, yaw:Math.PI};
export const tokyoLots = [];
// Group towers into short shop rows separated by narrow pedestrian alleys.
for (const side of [-1,1]) {
  for (const x of [16, 29, 44, 78]) {
    for (const z of [42, 74, 88, 104, 136, 150, 166, 198]) {
      if (z===42 && x===78) continue;
      const facesRoad=x===16||x===78;
      const turn = facesRoad ? -side*Math.PI/2 : [42,88,104,150,166].includes(z) ? 0 : Math.PI;
      const variant=(z===104||z===136) && x===16 ? (side>0?0:2) : (x+z+side+3)%3;
      tokyoLots.push({x:x*side,z,width:facesRoad?10:12,depth:facesRoad?12:10,turn,variant});
    }
  }
}
export const tokyoObstacles = [
  // Unchanged boundaries around the station and the background skyline.
  ...[-1,1].map(side=>({x:side*61.5,z:-3,width:51,depth:74})),
  ...tokyoLots,
  ...[-1,1].flatMap(s=>[
    ...[39,98,146].map(z=>({x:s*9,z,width:.2,depth:.2})),
    ...[109,131].map(z=>({x:s*8.9,z,width:.18,depth:.18})),
    ...Array.from({length:9},(_,i)=>42+i*18).filter(z=>streets.every(c=>Math.abs(z-c)>=8)).map(z=>({x:s*9.38,z,width:.16,depth:.16})),
  ]),
];
export const roads = [
  {x:0,z:25,width:8,depth:30},
  {x:0,z:111,width:13,depth:146},
  ...[-64,64].map(x=>({x,z:120,width:10,depth:134})),
  ...streets.map(z=>({x:0,z,width:138,depth:z===120?13:10})),
];
export function onTokyoRoad(x,z) {
  return roads.some(r => Math.abs(x-r.x)<=r.width/2 && Math.abs(z-r.z)<=r.depth/2);
}
const clamp = v=>Math.max(-1,Math.min(1,v));
export function containsCar(car,p,padding=.45) {
  const dx=p.x-car.x, dz=p.z-car.z, s=Math.sin(car.yaw), c=Math.cos(car.yaw);
  return Math.abs(dx*c-dz*s)<.94+padding && Math.abs(dx*s+dz*c)<2.13+padding;
}
export const hasCityDrive=(language,scene)=>hasJapanDrive(language,scene)||
  (['en','es','pt'].includes(language)&&['outdoors','osaka'].includes(scene));
export const cityBay=(language,scene)=>scene!=='osaka'?homeBay:
  language==='ja'?osakaBay:{x:-2.4,z:10,yaw:Math.PI};
export const osakaBay={x:-8,z:1.45,yaw:-Math.PI/2};
export const hasJapanDrive=(language,scene)=>hasTokyoDrive(language,scene)||(language==='ja'&&scene==='osaka');

// SAT tests both oriented chassis, so a side swipe is not a head-on hit.
export function carsTouch(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dx)>5||Math.abs(dz)>5)return false;
  const ac=Math.cos(a.yaw),as=Math.sin(a.yaw),bc=Math.cos(b.yaw),bs=Math.sin(b.yaw);
  const dot=Math.abs(ac*bc+as*bs),cross=Math.abs(ac*bs-as*bc);
  const width=.97*(1+dot)+2.13*cross, length=2.13*(1+dot)+.97*cross;
  return Math.abs(dx*ac-dz*as)<width&&Math.abs(dx*as+dz*ac)<length&&
         Math.abs(dx*bc-dz*bs)<width&&Math.abs(dx*bs+dz*bc)<length;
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
export function dismount(car,walkable,hazards=[]) {
  // Try both doors first. Prefer a sidewalk over the adjacent driving lane.
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
  let fallback;
  for (const d of [1.65,2.4,3.2]) for(const side of [1,-1]) {
    const p={x:car.x+d*side*c,z:car.z-d*side*s};
    if(!walkable(p)||hazards.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<(q.radius??.65)+.5)) continue;
    if(!onTokyoRoad(p.x,p.z))return p;
    fallback??=p;
  }
  return fallback;
}
export function canEnterCar(car,position,clear) {
  const dx=position.x-car.x,dz=position.z-car.z;
  return Math.hypot(dx,dz)<=6.25 && clear(position,car);
}
export function makeDrive(saved,clear,bay=homeBay) {
  const start=Number.isFinite(saved?.x)&&Number.isFinite(saved?.z)&&Number.isFinite(saved?.yaw)&&safePose(saved,[],clear)?saved:bay;
  return {x:start.x,z:start.z,yaw:start.yaw,speed:0,driving:false,stopped:false};
}
// Sweep short steps to avoid tunnelling. Only chassis contact produces an impact.
export function advanceDrive(car, input, seconds, hazards=[],clear) {
  const dt=Math.max(0,Math.min(.1,seconds)), throttle=clamp(-input.z),steer=clamp(input.x);
  car.cooldown=Math.max(0,(car.cooldown||0)-dt);
  // The pedal drives forward independently of the steering stick. Reverse always wins.
  const pedal=input.accelerate && throttle>=0;
  const limit=throttle<0?3.2:onTokyoRoad(car.x,car.z)?(pedal?15:10):(pedal?8:5);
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
