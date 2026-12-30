import {cityPlan,onCityRoad} from './continuum-world-layout.mjs';
import {inFootprint,isCityWater} from './continuum-world-parcels.mjs';
import {cityGround,nearTread} from './continuum-world-ground.mjs';
import {hasStationStreet,stationDrive} from './continuum-world-station-service.mjs';
import {hasCityDrive, cityBay, tokyoBounds, makeDrive} from './continuum-world-drive.mjs';
import {stationBoarding,worldRailRoutes} from './continuum-world-transit.mjs';
import {expansionLocations,expansionScenes,worldDistricts,districtForScene,outdoorForLocation} from './continuum-world-districts.mjs';
export {worldDistricts,districtForScene,outdoorForLocation} from './continuum-world-districts.mjs';
import { hoshiInteriorFixtures } from "./continuum-world-konbini-layout.mjs";
import { parkBenches, parkTrees, stationLayout } from "./continuum-world-station-layout.mjs";

// World coordinates are metres. This prototype stores exploration only, never course progress.
export const WORLD_ID = "tokyo";
export const WORLD_VERSION = 1;
export const PLAYER_RADIUS = 0.4;
export const worldLocations = [
  {
    id: "tokyo_cafe",
    title: "Komorebi Café",
    sign: "こもれび珈琲",
    x: -17,
    z: -13,
    width: 15,
    depth: 13,
    height: 9,
    door: { x: -17, z: -5 },
    interior: true,
    color: 0xc89579,
    npc: {
      id: "aoi",
      name: "葵",
      role: "カフェ店員",
      personality: "穏やかで好奇心がある",
      speech: "親しみやすい丁寧語",
      goal: "飲み物を注文する",
      x: 0,
      z: -4.8,
      line: "いらっしゃいませ。窓際の席へどうぞ。",
    },
  },
  {
    id: "tokyo_konbini",
    title: "Hoshi Market",
    sign: "ほしマート",
    x: 17,
    z: -13,
    width: 15,
    depth: 13,
    height: 7,
    door: { x: 17, z: -5 },
    interior: true,
    color: 0xbfcbbf,
    npc: {
      id: "ren",
      name: "蓮",
      role: "コンビニ店員",
      personality: "気さくで手際がよい",
      speech: "簡潔な丁寧語",
      goal: "買い物をする",
      x: 0,
      z: -4.8,
      line: "こんにちは。お弁当は左手の冷蔵ケースにありますよ。",
    },
  },
  {
    id: "tokyo_station",
    title: "Station information",
    sign: "あさひ駅",
    x: 0,
    z: -32,
    width: 15,
    depth: 8,
    height: 5.2,
    door: { x: 0, z: -26.5 },
    color: 0xc9c7b9,
    npc: {
      id: "yui",
      name: "結衣",
      role: "駅の案内係",
      personality: "丁寧で頼りになる",
      speech: "明瞭な丁寧語",
      goal: "道順を尋ねる",
      x: 3,
      z: -26.5,
      line: "こんにちは。駅の入口はこちらです。",
    },
  },
  {
    id: "tokyo_park",
    title: "Sakura pocket park",
    sign: "さくら公園",
    x: 19,
    z: 16,
    width: 19,
    depth: 17,
    door: { x: 12, z: 14 },
    color: 0x7eaa7d,
    npc: {
      id: "haru",
      name: "春",
      role: "近所の住民",
      personality: "朗らかで散歩が好き",
      speech: "やさしい日常の丁寧語",
      goal: "自己紹介する",
      x: 18,
      z: 15,
      line: "こんにちは。今日は散歩にぴったりですね。",
    },
  },
];
worldLocations.push(...expansionLocations);
export const locationsForScene=scene=>worldLocations.filter(l=>(l.district||'tokyo')===districtForScene(scene));
export const isOutdoorScene=scene=>navigations.has(scene)||worldDistricts.some(d=>d.scene===scene);
const outdoorBuildings = worldLocations
  .filter(l=>(l.district||'tokyo')==='tokyo'&&l.id!=='tokyo_park'&&l.model!==false)
  .map(l=>({x:l.x,z:l.z,width:l.rotation?l.depth:l.width,depth:l.rotation?l.width:l.depth}));
export const worldScenes = {
  ...expansionScenes,
  outdoors: {
    bounds: { minX: -36, maxX: 36, minZ: -40, maxZ: 34 },
    spawn: { x: -8, z: 19 },
    obstacles: [
      ...outdoorBuildings,
      {...stationLayout.island, type:"ellipse"},
      {...stationLayout.railSite},
      ...stationLayout.shelters,
      ...stationLayout.streetTrees.map(p => ({...p,type:"ellipse",rx:.46,rz:.28})),
    ],
  },
  tokyo_cafe: {
    bounds: { minX: -7, maxX: 7, minZ: -6, maxZ: 6 },
    spawn: { x: 0, z: 4 },
    obstacles: [
      { x: 0, z: -3.6, width: 8, depth: 1.4 },
      ...[-1,1].flatMap(side=>[-.9,1.55].map(z=>({x:side*4.65,z,width:3.5,depth:1.05}))),
    ],
  },
  tokyo_konbini: {
    bounds: { minX: -7, maxX: 7, minZ: -6, maxZ: 6 },
    spawn: { x: 0, z: 4 },
    obstacles: [
      ...hoshiInteriorFixtures,
      { x: 0, z: -3.6, width: 8, depth: 1.4 },
      { x: -4.4, z: -0.2, width: 1.5, depth: 5 },
      { x: 4.4, z: -0.2, width: 1.5, depth: 5 },
    ],
  },
};
// Bind a trusted navigation to each plan. The same storage ID ("osaka")
// denotes four different secondary cities; never share their blockers.
const navigationCache=new WeakMap(), navigations=new WeakSet();
const cellKey=(x,z)=>Math.floor(x/10)*1024+Math.floor(z/10);
function indexObstacles(obstacles) {
  const cells=new Map();
  for(const o of obstacles){
    const c=Math.abs(Math.cos(o.turn||0)),s=Math.abs(Math.sin(o.turn||0));
    const pad=2*(c+s);
    const w=(o.rx??(o.width*c+o.depth*s)/2)+pad,d=(o.rz??(o.depth*c+o.width*s)/2)+pad;
    for(let x=Math.floor((o.x-w)/10);x<=Math.floor((o.x+w)/10);x++){
      for(let z=Math.floor((o.z-d)/10);z<=Math.floor((o.z+d)/10);z++){
        const k=x*1024+z;
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(o);
      }
    }
  }
  return cells;
}
export function worldNavigation(language,scene){
  const plan=cityPlan(language,scene);
  if(!plan)return scene;
  if(navigationCache.has(plan))return navigationCache.get(plan);
  const original=worldScenes[scene];
  const secondary=scene==='osaka', canal=plan.district==='osaka';
  const core=secondary&&!canal?original.obstacles.filter(o=>o.x!==0||o.z<0):original.obstacles;
  const bounds={...tokyoBounds,minZ:original.bounds.minZ};
  const end=canal?25:34, width=87-original.bounds.maxX;
  const edges=[-1,1].map(side=>{
    const limit=side<0&&plan.district==='barcelona'?25:end;
    return {x:side*(87-width*.5),z:(limit+bounds.minZ)/2,width,depth:limit-bounds.minZ,edge:true};
  });
  if(plan.district==='barcelona')edges.push({x:-60,z:29.5,width:54,depth:9,edge:true});
  // International second-city courts extend continuously across the full 52m
  // station frontage. Retiring the old funnel also opens both Lisbon landings.
  if(canal) for(const side of [-1,1])edges.push({x:side*56.5,z:29.5,width:61,depth:9,edge:true});
  const obstacles=[...core,...parkBenches(plan.district),...parkTrees(plan.district),...edges,...plan.obstructions];
  const nav={scene,plan,spawn:original.spawn,bounds,obstacles,cells:indexObstacles(obstacles)};
  navigationCache.set(plan,nav);
  navigations.add(nav);
  return nav;
}
const osakaPosts=[...[-5.5,5.5].flatMap(x=>[-5,9,20].map(z=>({x,z}))),
  ...[-23,23].flatMap(x=>[6,18].map(z=>({x,z}))),{x:11.2,z:-8},{x:22.8,z:-8}];
export function driveSurface(nav){
  const plan=nav?.plan;
  const clear=(p,r=0)=>{
    if(!isWorldWalkable(nav,p,r))return false;
    if(nav==='osaka'||plan?.district==='osaka'){
      if(p.z>=24+r)return !plan?.bridges.some(b=>b.pedestrian&&inFootprint(b,p.x,p.z,r));
      return !(Math.abs(p.x)<4.4+r&&Math.abs(p.z)>3.78-r)&&
        !osakaPosts.some(o=>(o.x-p.x)**2+(o.z-p.z)**2<(r+.27)**2);
    }
    if(hasStationStreet(plan))return stationDrive(plan,p,r);
    if(plan?.scene==='osaka')return p.z>=34+r||(p.z>=4+r&&Math.abs(p.x)<=5.4-r);
    return p.z>=10+r&&(p.z>=34+r||Math.abs(p.x)<8.5-r);
  };
  if(plan)clear.onRoad=(x,z)=>onCityRoad(plan,x,z);
  return clear;
}
export function worldAvailable({
  user,
  language,
  layout,
  enabled = import.meta.env?.VITE_CONTINUUM_WORLD_TOKYO_BETA,
}) {
  return (
    (enabled === true || enabled === "true") &&
    typeof user?.id === "string" &&
    user.id.length > 0 &&
    user?.role === "learner" &&
    ["ja","en","es","pt"].includes(language) &&
    layout === "illustrated"
  );
}
export function worldCompanionSpawn(scene, position) {
  const offsets =
    isOutdoorScene(scene)
      ? [
          [0.7, 0.7],
          [-0.7, 0.7],
          [0.7, -0.7],
          [-0.7, -0.7],
        ]
      : [
          [0.4, -0.6],
          [-0.4, -0.6],
          [0.6, 0.6],
          [-0.6, 0.6],
        ];
  return (
    offsets
      .map(([x, z]) => ({ x: position.x + x, z: position.z + z }))
      .find((p) => isWorldWalkable(scene, p)) || { ...position }
  );
}
export function isWorldWalkable(scene, position, radius = PLAYER_RADIUS) {
  const definition = navigations.has(scene) ? scene : worldScenes[scene];
  if (
    !definition ||
    !Number.isFinite(position?.x) ||
    !Number.isFinite(position?.z)
  )
    return false;
  const b = definition.bounds;
  const local = definition.cells && radius<=2
    ? definition.cells.get(cellKey(position.x,position.z))||[] : definition.obstacles;
  return (
    position.x >= b.minX + radius &&
    position.x <= b.maxX - radius &&
    position.z >= b.minZ + radius &&
    position.z <= b.maxZ - radius &&
    (!definition.plan || !isCityWater(definition.plan,position,radius)) &&
    !local.some(
      (o) => o.type === "ellipse"
        ? ((position.x-o.x)/(o.rx+radius))**2 + ((position.z-o.z)/(o.rz+radius))**2 < 1
        : inFootprint(o,position.x,position.z,radius),
    )
  );
}
export function moveWorldActor(scene, position, delta, radius = PLAYER_RADIUS) {
  const next = { ...position },
    steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / 0.18));
  for (let i = 0; i < Math.min(steps, 1000); i++) {
    const x = next.x + delta.x / steps,
      z = next.z + delta.z / steps;
    if (isWorldWalkable(scene, { x, z: next.z }, radius)) next.x = x;
    if (isWorldWalkable(scene, { x: next.x, z }, radius)) next.z = z;
  }
  return next;
}
export function movementVector(input, yaw, seconds, running = false) {
  const length = Math.hypot(input.x, input.z),
    scale =
      (1 / Math.max(1, length)) *
      (running ? 4.2 : 1.55) *
      Math.min(0.1, Math.max(0, seconds));
  return {
    x: (input.x * Math.cos(yaw) + input.z * Math.sin(yaw)) * scale,
    z: (-input.x * Math.sin(yaw) + input.z * Math.cos(yaw)) * scale,
  };
}
export function clearWorldSegment(scene, from, to, radius = PLAYER_RADIUS) {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.25),
  );
  for (let i = 0; i <= steps; i++)
    if (
      !isWorldWalkable(
        scene,
        {
          x: from.x + ((to.x - from.x) * i) / steps,
          z: from.z + ((to.z - from.z) * i) / steps,
        },
        radius,
      )
    )
      return false;
  return true;
}
// The store camera can look through its entrance from the rendered apron.
// Player navigation remains bounded to the room and other walls still block it.
export function clearWorldCameraSegment(scene, from, to, radius=.18) {
  if(isOutdoorScene(scene))return clearWorldSegment(scene,from,to,radius);
  const bounds=worldScenes[scene]?.bounds;if(!bounds)return false;
  // Indoor camera sits above low furniture: ground-level actor collision was
  // pulling it into the character in front of every shelf/table.
  if(to.x<bounds.minX+radius||to.x>bounds.maxX-radius||to.z<bounds.minZ+radius)return false;
  // Transit rooms have a concourse, narrow connector and a separate cabin.
  // Their overall rectangle is not a licence to move the camera through walls.
  // Furniture stays excluded so shelves/seats do not pull the view into actors.
  const walls=worldScenes[scene].obstacles.filter(o=>o.cameraSolid);
  if(walls.length){
    const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.15));
    for(let i=0;i<=steps;i++){
      const x=from.x+(to.x-from.x)*i/steps,z=from.z+(to.z-from.z)*i/steps;
      if(walls.some(o=>x>o.x-o.width/2-radius&&x<o.x+o.width/2+radius&&z>o.z-o.depth/2-radius&&z<o.z+o.depth/2+radius))return false;
    }
  }
  if(to.z<=bounds.maxZ-radius)return true;
  if(to.z>10.2||Math.abs(to.x)>1.02||to.z<=from.z)return false;
  const t=(6-radius-from.z)/(to.z-from.z),x=from.x+(to.x-from.x)*t;
  return t>=0&&t<=1&&Math.abs(x)<=1.02;
}
// Resolve the longest clear boom continuously; coarse 8% steps caused jumps
// beside walls. Interpolate height too, retaining the viewing angle as it retracts.
export function worldCameraBoom(scene,from,to,radius=.18){
 let fraction=1;
 if(!clearWorldCameraSegment(scene,from,to,radius)){
  let low=0,high=1;
  for(let i=0;i<10;i++){
   const middle=(low+high)/2,point={x:from.x+(to.x-from.x)*middle,z:from.z+(to.z-from.z)*middle};
   if(clearWorldCameraSegment(scene,from,point,radius))low=middle;else high=middle;
  }
  fraction=low;
 }
 return {x:from.x+(to.x-from.x)*fraction,y:from.y+(to.y-from.y)*fraction,z:from.z+(to.z-from.z)*fraction,fraction};
}
// Expanded districts have far more than 6,500 walkable grid cells. A FIFO
// frontier used up the whole frame budget near the start and returned an
// empty route to reachable banks and streets. Restrict best-first search to
// known outdoor navigation objects; indoor quarter-metre aisles stay exact.
function outdoorPath(scene,start,goal,to) {
  // The original station court and its narrow gate are north of every
  // extension. Starting on that side avoids flooding a whole waterfront in
  // search of the gate on the way back. Trace in the requested direction.
  const returning=goal.z<34&&start.z>=34;
  if(returning)[start,goal]=[goal,start];
  const stride=Math.ceil(scene.bounds.maxZ-scene.bounds.minZ)+3;
  const key=(x,z)=>x*stride+z;
  const best=new Map(),heap=[];
  function offer(x,z,steps,parent) {
    const id=key(x,z);
    if((best.get(id)??Infinity)<=steps)return;
    if(parent&&!clearWorldSegment(scene,parent,{x,z}))return;
    const h=Math.abs(goal.x-x)+Math.abs(goal.z-z);
    // A one-step cost difference always wins; favour progress on tied routes.
    const node={x,z,id,steps,parent,rank:steps+h+h*.0001};
    best.set(id,steps);
    let i=heap.length;
    while(i){
      const p=(i-1)>>1;
      if(heap[p].rank<=node.rank)break;
      heap[i]=heap[p];i=p;
    }
    heap[i]=node;
  }
  offer(start.x,start.z,0,null);
  for(let visited=0;heap.length&&visited<6500;visited++){
    const node=heap[0],tail=heap.pop();
    if(heap.length){
      let i=0;
      while(2*i+1<heap.length){
        let c=2*i+1;
        if(c+1<heap.length&&heap[c+1].rank<heap[c].rank)c++;
        if(heap[c].rank>=tail.rank)break;
        heap[i]=heap[c];i=c;
      }
      heap[i]=tail;
    }
    if(best.get(node.id)!==node.steps)continue;
    const {x,z,steps}=node;
    if(x===goal.x&&z===goal.z){
      const route=[];
      for(let p=node;p;p=p.parent)route.push({x:p.x,z:p.z});
      if(!returning)route.reverse();
      route.push(to);
      return route;
    }
    offer(x+1,z,steps+1,node);offer(x-1,z,steps+1,node);
    offer(x,z+1,steps+1,node);offer(x,z-1,steps+1,node);
  }
  return [];
}
// Bounded grid search is used only when the companion's direct path is obstructed.
export function worldPath(scene, from, to) {
  if (!isWorldWalkable(scene, from) || !isWorldWalkable(scene, to)) return [];
  if (clearWorldSegment(scene, from, to)) return [to];
  // Quarter-metre cells resolve narrow retail aisles without increasing the
  // outdoor search cost. Search remains bounded to the small room.
  const step=["tokyo_konbini",...worldRailRoutes.map(r=>r.scene)].includes(scene)?.25:1;
  const gridPoint = (position) => {
    const candidates = [];
    for (
      let x = Math.round(position.x/step) - 1;
      x <= Math.round(position.x/step) + 1;
      x++
    )
      for (
        let z = Math.round(position.z/step) - 1;
        z <= Math.round(position.z/step) + 1;
        z++
      )
        if (clearWorldSegment(scene, position, { x:x*step, z:z*step }))
          candidates.push({ x:x*step, z:z*step });
    return candidates.sort(
      (a, b) =>
        Math.hypot(a.x - position.x, a.z - position.z) -
        Math.hypot(b.x - position.x, b.z - position.z),
    )[0];
  };
  const start = gridPoint(from),
    goal = gridPoint(to);
  if (!start || !goal) return [];
  if(navigations.has(scene)){
    // On opposite sides of a river, search via an actual crossing rather
    // than expanding a dense north-bank maze to reach the far shoreline.
    // Each leg keeps the same checked, bounded A* and can fall back to the
    // ordinary search if every bridge centre has been closed in a scene.
    for(const water of scene.plan.water){
      const axis=water.width>water.depth?'z':'x';
      const limit=(axis==='z'?water.depth:water.width)*.5;
      if(Math.min(start[axis],goal[axis])>=water[axis]-limit||
        Math.max(start[axis],goal[axis])<=water[axis]+limit)continue;
      const cost=({x,z})=>Math.hypot(x-start.x,z-start.z)+Math.hypot(x-goal.x,z-goal.z);
      for(const bridge of [...scene.plan.bridges].sort((a,b)=>cost(a)-cost(b))){
        if(!inFootprint(water,bridge.x,bridge.z))continue;
        const mid={x:Math.round(bridge.x),z:Math.round(bridge.z)};
        if(!isWorldWalkable(scene,mid))continue;
        const first=outdoorPath(scene,start,mid,mid);
        if(!first.length)continue;
        const second=outdoorPath(scene,mid,goal,to);
        if(second.length)return [...first,...second];
      }
    }
    return outdoorPath(scene,start,goal,to);
  }
  const key = (p) => p.x + "," + p.z,
    queue = [start],
    parents = new Map([[key(start), null]]);
  for (let i = 0; i < queue.length && i < 6500; i++) {
    const point = queue[i];
    if (point.x === goal.x && point.z === goal.z) {
      const result = [to];
      let cursor = point;
      while (cursor) {
        result.unshift(cursor);
        cursor = parents.get(key(cursor));
      }
      if(step===1)return result;
      const sparse=[];let anchor=from,index=0;
      while(index<result.length) {
        let end=result.length-1;
        while(end>index && !clearWorldSegment(scene,anchor,result[end]))end--;
        sparse.push(result[end]);anchor=result[end];index=end+1;
      }
      return sparse;
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = { x: point.x + dx*step, z: point.z + dz*step };
      if (!parents.has(key(next)) && clearWorldSegment(scene, point, next)) {
        parents.set(key(next), point);
        queue.push(next);
      }
    }
  }
  return [];
}
export function worldInteraction(scene, position) {
  const distance = (p) => Math.hypot(p.x - position.x, p.z - position.z);
  if (!isOutdoorScene(scene)) {
    const route=worldRailRoutes.find(r=>r.scene===scene);
    if(route&&distance(stationBoarding)<1.3)return {type:'board',district:route.to};
    if (distance({ x: 0, z: 5 }) < 2.1) return { type: "exit" };
    const location = worldLocations.find((l) => l.id === scene);
    return location && distance(location.npc) < 3
      ? { type: "talk", location }
      : null;
  }
  // At the station the doorway and information guide are neighbours. Choose
  // the nearest eligible target so neither masks the other within its radius.
  let nearest=null,best=Infinity;
  for(const location of locationsForScene(scene)){
    const d=distance(location.interior?location.door:location.npc);
    if(d<(location.interior?2.7:3)&&d<best){best=d;nearest={type:location.interior?'enter':'talk',location};}
  }
  return nearest;
}
// Outdoor information points lead to the person; enterable shops lead to a door.
export function worldDestinationPoint(id) {
  const location = worldLocations.find((location) => location.id === id);
  if (!location) return null;
  const point = location.interior ? location.door : location.npc;
  return { x: point.x, z: point.z };
}
export const worldStorageKey = (userId,language="ja") => "continuumWorld:"+(language==="ja"?"tokyo":language)+":v1:"+userId;
export function restoreWorldState(value, language) {
  const state = value && typeof value === "object" ? value : {},
    scene = Object.hasOwn(worldScenes, state.scene) ? state.scene : "outdoors";
  return {
    version: WORLD_VERSION,
    scene,
    ...(hasCityDrive(language,scene) && state.parkedCar ? {parkedCar: makeDrive(state.parkedCar,driveSurface(worldNavigation(language,scene)),cityBay(language,scene))} : {}),
    position: isWorldWalkable(worldNavigation(language,scene), state.position)
      ? { x: state.position.x, z: state.position.z }
      : { ...worldScenes[scene].spawn },
    yaw: Number.isFinite(state.yaw) ? state.yaw % (Math.PI * 2) : 0,
    quality: ["auto", "low", "medium", "high"].includes(state.quality)
      ? state.quality
      : "auto",
    weather: ["auto","clear","rain"].includes(state.weather)?state.weather:"clear",
    time: ["auto", "day", "night"].includes(state.time) ? state.time : "auto",
    sound: state.sound === true,
    music: state.music !== false,
    volume: Number.isFinite(state.volume)
      ? Math.min(1, Math.max(0, state.volume))
      : 0.2,
    reduced: state.reduced === true,
  };
}

// Only skinned actors need sole contacts. Do not move the camera, root or
// companion when the forward foot reaches the next stair.
export function worldSoleSampler(navigation){
  if(!navigations.has(navigation))return ()=>null;
  const point={x:0,z:0};
  const sample=(x,z,lead)=>{
    point.x=x;point.z=z;
    return worldFloorHeight(navigation,point,lead);
  };
  return p=>nearTread(navigation.plan,p.x,p.z)?sample:null;
}

// Visible walkable surfaces use metre heights; actors and contact shadows follow.
export function worldFloorHeight(scene, {x,z}, lead) {
  if(navigations.has(scene)){
    // First-city international paving starts at y=0. The precise raised
    // road/park/forecourt slabs are registered in the same map as steps.
    const primary=scene.scene==='outdoors'&&scene.plan.district!=='tokyo';
    const baseline=z>=34?.005:primary?0:worldFloorHeight(scene.scene,{x,z});
    return cityGround(scene.plan,x,z,baseline,lead);
  }
  if(scene === 'osaka')return .06;
  if(scene !== 'outdoors') return 0;

  if(Math.abs(x)<=11 && z>=-28 && z<=-13) return .063;
  if((x>=-29 && x<=-7 || x>=7 && x<=29) && Math.abs(z)<=4) return .055;
  if(x>=15.5 && x<=18.5 && z>=7.5 && z<=24.5) return .07;
  if(x>=9.5 && x<=28.5 && z>=7.5 && z<=24.5) return .03;
  if(Math.abs(z)<=4) return .032;
  if(Math.abs(x)<=4) return .025;
  return -.03;
}

// Bounded acceleration keeps start/stop and walk/run changes continuous.
export function worldVelocity(previous, target, seconds) {
  const dx=target.x-previous.x, dz=target.z-previous.z, length=Math.hypot(dx,dz);
  const stopping=Math.hypot(target.x,target.z)<Math.hypot(previous.x,previous.z);
  const amount=Math.min(1,(stopping?22:10)*Math.min(.1,Math.max(0,seconds))/Math.max(length,.000001));
  return {x:previous.x+dx*amount,z:previous.z+dz*amount};
}
