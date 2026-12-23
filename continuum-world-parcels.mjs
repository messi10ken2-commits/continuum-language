// Metres, +Z south. Geometry shared by navigation, curb dressing, crossings,
// transit, building footprints and the map. A rotation is THREE.rotation.y.
import {serviceWings} from './continuum-world-yard-data.mjs';
import {groveSites} from './continuum-world-groves.mjs';
const clamp01 = n => Math.max(0, Math.min(1, n));
const pavement = 2.5;
const key = p => Math.round(p.x*100) + ':' + Math.round(p.z*100);
export function pointOn(s, distance, lateral = 0) {
  return {x:s.a.x + distance*s.tx + lateral*s.nx, z:s.a.z + distance*s.tz + lateral*s.nz};
}
export function segmentDistance(s,x,z) {
  const dx=x-s.a.x, dz=z-s.a.z, t=clamp01((dx*s.tx+dz*s.tz)/s.length)*s.length;
  return Math.hypot(dx-t*s.tx,dz-t*s.tz);
}
export function streetDistance(plan,x,z) {
  let nearest=Infinity;
  for (const s of plan.segments) nearest=Math.min(nearest,segmentDistance(s,x,z)-s.width*.5);
  return nearest;
}
export function inFootprint(o,x,z,pad=0) {
  const dx=x-o.x,dz=z-o.z;
  if(!o.turn)return Math.abs(dx)<o.width/2+pad && Math.abs(dz)<o.depth/2+pad;
  const c=Math.cos(o.turn),s=Math.sin(o.turn);
  return Math.abs(c*dx-s*dz)<o.width*.5+pad && Math.abs(s*dx+c*dz)<o.depth*.5+pad;
}
export function lotCorners(o) {
  const c=Math.cos(o.turn||0),s=Math.sin(o.turn||0);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
    const a=u*o.width*.5,b=v*o.depth*.5;
    return {x:o.x+a*c+b*s,z:o.z-a*s+b*c};
  });
}
// SAT rather than the axis-aligned bounding box of tilted fronts. A broad
// phase rejects distant pairs, then all four face normals are tested.
export function intersectLots(a,b,pad=0) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const bound=(a.width+a.depth+b.width+b.depth)*.5+pad;
  if(Math.abs(dx)>bound||Math.abs(dz)>bound)return false;
  const ac=Math.cos(a.turn||0),as=Math.sin(a.turn||0),bc=Math.cos(b.turn||0),bs=Math.sin(b.turn||0);
  const dot=Math.abs(ac*bc+as*bs),cross=Math.abs(ac*bs-as*bc);
  return Math.abs(dx*ac-dz*as)<(a.width+b.width*dot+b.depth*cross)*.5+pad &&
         Math.abs(dx*as+dz*ac)<(a.depth+b.depth*dot+b.width*cross)*.5+pad &&
         Math.abs(dx*bc-dz*bs)<(b.width+a.width*dot+a.depth*cross)*.5+pad &&
         Math.abs(dx*bs+dz*bc)<(b.depth+a.depth*dot+a.width*cross)*.5+pad;
}
export function isCityWater(plan,p,r=0) {
  // Erode only the *side* edges of each deck by the actor's radius. Eroding
  // its ends would seal both approaches whenever a bridge meets a bank flush.
  for(const w of plan.water){
    if(!inFootprint(w,p.x,p.z,r))continue;
    const onDeck=plan.bridges.some(b=>{
      if(w.width>w.depth && b.depth >= w.depth-.01)
        return Math.abs(p.x-b.x)<b.width*.5-r && Math.abs(p.z-b.z)<b.depth*.5+r;
      if(w.depth>=w.width && b.width >= w.width-.01)
        return Math.abs(p.x-b.x)<b.width*.5+r && Math.abs(p.z-b.z)<b.depth*.5-r;
      return inFootprint(b,p.x,p.z,-r);
    });
    if(!onDeck)return true;
  }
  return false;
}
export function compileSegments(roads) {
  return roads.flatMap(({id,width,points}) => points.slice(1).map(([x,z],i)=>{
    const [ax,az]=points[i], length=Math.hypot(x-ax,z-az);
    if(!(length>0 && width>0))throw new RangeError('Degenerate street: '+id+' section '+i);
    const tx=(x-ax)/length,tz=(z-az)/length;
    return {id,i,a:{x:ax,z:az},b:{x,z},tx,tz,nx:tz,nz:-tx,length,width,
      box:{x:(x+ax)*.5,z:(z+az)*.5,width,depth:length,turn:Math.atan2(tx,tz)}};
  }));
}
// Count the arms of T-junctions and crossings, including intersections in
// the middle of long, uninterrupted avenues. Keep bends out of this list.
function junctions(segments) {
  const nodes = new Map();
  const add=(s,t)=>{
    const p=pointOn(s,t);
    let entry=nodes.get(key(p));
    if(!entry)nodes.set(key(p),entry={...p,arms:[]});
    for (const dir of [-1,1]) {
      const reach=dir===-1?t:s.length-t;
      if(reach<.05)continue;
      if(entry.arms.some(a=>(a.s.tx*s.tx+a.s.tz*s.tz)*dir*a.dir>.995))continue;
      entry.arms.push({s,t,dir,reach});
    }
  };
  for (const [i,s] of segments.entries()) {
    add(s,0);add(s,s.length);
    for(const q of segments.slice(i+1)) {
      const cross=s.tx*q.tz-s.tz*q.tx;
      if(Math.abs(cross)<.005)continue;
      const dx=q.a.x-s.a.x,dz=q.a.z-s.a.z;
      const t=(dx*q.tz-dz*q.tx)/cross,u=(dx*s.tz-dz*s.tx)/cross;
      if(t<-.001||t>s.length+.001||u<-.001||u>q.length+.001)continue;
      add(s,t);add(q,u);
    }
  }
  return [...nodes.values()].filter(j=>j.arms.length>=3);
}
function randomFor(id){
  let n=0x9826b83d;
  for(const c of id)n=Math.imul(n^c.codePointAt(0),16777619);
  return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;
}
// Frontage pitch, typical bay depth, minimum storeys, range and spacing.
// The street geometry, not a tiled XY grid or texture swap, subdivides land.
const frontage={
  tokyo:      [9.4,10.1,3,7,.6],
  osaka:      [7.3,9.8,2,5,.42],
  'new-york': [12.2,15.3,5,10,.45],
  london:     [9.2,12.5,3,3,.4],
  madrid:     [10.4,11.8,3,4,.48],
  barcelona:  [12.5,13,4,3,.42],
  'sao-paulo':[12.2,13.5,3,10,1.9],
  lisboa:     [8.4,10.4,2,4,.37],
};
// The three commercial shells are baked with occupied entrance doors and
// full-height shop fascias. Vary their storey heights within a human range
// rather than compressing a 55m model into a six-storey parcel.
export const commercialRises=[38,21,55];
export function commercialTower(district,width,height,variant){
  return district==='tokyo'&&height>17&&width>8.15&&variant%2===0;
}
function parcelize(plan) {
  const {district,segments}=plan;
  const rng=randomFor(district);
  const [pitch,depth,minFloors,range,gap]=frontage[district];
  const reserved=[...plan.blocks,...plan.exclusions,...plan.noBuild,...plan.water,...plan.bridges,...plan.landmarks];
  const lots=[];
  const caps=segments.flatMap(s=>[s.a,s.b].map(p=>({...p,width:s.width,depth:s.width})));
  const streetBoxes=segments.map(s=>s.box).concat(caps);
  const valid=lot=>lotCorners(lot).every(p=>p.z>34.5&&p.z<206.7&&Math.abs(p.x)<86.7) &&
    !streetBoxes.some(o=>intersectLots(lot,o,pavement-.02)) &&
    !reserved.some(o=>intersectLots(lot,o,.4)) &&
    !lots.some(o=>intersectLots(lot,o,gap-.02));
  // Primary frontage gets first choice of corner plots. Narrower second
  // passes fit apartment stair-cores and shophouses into residual wedges.
  const priority=[...segments].sort((a,b)=>b.width-a.width||b.length-a.length);
  for (const pass of [0,1,2]) for(const s of priority)for (const side of [-1,1]) {
    const turn=Math.atan2(-side*s.nx,-side*s.nz);
    const size=pass===2?1.22:pass===1?.66:1;
    for(let start=0;start<s.length-3;) {
      const width=Math.max(4.8,pitch*size*(.76+rng()*.46));
      const d=depth*size*(.8+rng()*.38);
      const offset=s.width/2+pavement+.19 + (pass===2?depth+2.75:0);
      const center=pointOn(s,start+width/2,side*(offset+d/2));
      const lot={...center,width,depth:d,turn};
      if(!valid(lot)){start+=1.8;continue;}
      const variant=Math.floor(rng()*7),floors=minFloors+Math.floor(rng()*range);
      const rise=(s.width<8||pass===1)?.74:1;
      const target=3.65+3.05*Math.max(1,Math.round(floors*rise)-1);
      const height=commercialTower(district,width,target,variant)
        ? commercialRises[variant%3]*(.93+clamp01((target-18)/11)*.10) : target;
      lots.push({...lot,variant,height,kind:'infill',street:s.id,shop:pass!==2});
      start+=width+gap+rng()*.42;
    }
  }
  return lots;
}
function crossings(plan) {
  const result=[];
  for (const j of plan.junctions) {
    const edge=Math.max(...j.arms.map(a=>a.s.width/2))+1.64;
    for (const {s,t,dir,reach} of j.arms) {
      if(reach < edge+1.8)continue;
      const offset=t+dir*edge;
      const center=pointOn(s,offset),w=s.width/2;
      const a=pointOn(s,offset,-w-1.48),b=pointOn(s,offset,w+1.48);
      if([a,b].some(p=>streetDistance(plan,p.x,p.z)<.88||isCityWater(plan,p,.48)||
            plan.obstructions.some(o=>inFootprint(o,p.x,p.z,.6))))continue;
      if(result.some(q=>Math.hypot(center.x-q.x,center.z-q.z)<4.5))continue;
      result.push({...center,a,b,width:s.width,turn:s.box.turn,street:s.id});
    }
  }
  return result;
}
function furniture(plan) {
  const rng=randomFor('furniture:'+plan.district);
  const chosen=[];
  // A narrow furnishing band on the traffic side of the footway leaves a
  // clear 1.5 m walking line behind the lamps and the tree pits.
  for(const s of plan.segments)for(const side of [-1,1]){
    for(let i=5+rng()*6;i<s.length-4;i+=13.2+rng()*6.7){
      const p=pointOn(s,i,side*(s.width/2+.55));
      if(p.z<36||p.z>205||Math.abs(p.x)>85||streetDistance(plan,p.x,p.z)<.53)continue;
      if(chosen.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<7.5))continue;
      if(plan.crossings.some(q=>[q.a,q.b].some(e=>Math.hypot(e.x-p.x,e.z-p.z)<2.5)))continue;
      if([...plan.obstructions,...plan.water,...plan.bridges,...plan.noBuild].some(o=>inFootprint(o,p.x,p.z,1.1)))continue;
      const tree=rng()<(plan.district==='sao-paulo'?.76:.54);
      chosen.push({...p,width:tree?.37:.16,depth:tree?.37:.16,kind:tree?'tree':'light',
        turn:Math.atan2(-side*s.nx,-side*s.nz),seed:Math.floor(rng()*1000)});
    }
  }
  return chosen;
}
function sidewalks(plan) {
  const pairs=[];
  for (const s of plan.segments) for(const side of [-1,1]) {
    const at=t=>pointOn(s,t,side*(s.width/2+1.58));
    let start;
    const step=.55;
    for(let t=.5;t<s.length+step;t+=step){
      const p=at(t);
      if(t<s.length-.3&&p.z>=34.5&&p.z<=206&&Math.abs(p.x)<86&&
          streetDistance(plan,p.x,p.z)>.89&&!isCityWater(plan,p,.51)&&
          !plan.obstructions.some(o=>inFootprint(o,p.x,p.z,.53))) {
        start??=t;
      } else if(start!==undefined){
        if(t-start>=4.6)pairs.push({a:at(start),b:at(t-step),side,street:s.id});
        start=undefined;
      }
    }
  }
  return pairs;
}
// Recheck authored no-build zones, street widths and clear passages at load
// time too: if a street definition changes before the next offline bake,
// reject affected secondary buildings rather than letting a road hit a wall.
function courtWings(plan) {
  const keep=[...plan.water,...plan.bridges,...plan.noBuild,...plan.landmarks,
    ...plan.obstructions,...plan.blocks];
  const levels={tokyo:[2,5],osaka:[2,3],'new-york':[4,5],london:[2,4],
    madrid:[3,3],barcelona:[3,4],'sao-paulo':[3,6],lisboa:[2,3]};
  const [floor,span]=levels[plan.district]||[2,2];
  const wings=[];
  for(const [x,z,width,depth,index,side] of serviceWings[plan.district]||[]){
    const s=plan.segments[index];
    if(!s)continue;
    const variant=Math.abs(Math.round(x*157+z*209))%8;
    const height=(floor+variant%span)*3.1+.45;
    const plot={x,z,width,depth,turn:s.box.turn-side*Math.PI/2,height,
      variant,street:s.id,kind:'court-wing'};
    if(plan.segments.some(l=>intersectLots(l.box,plot,2.54))||
      keep.some(o=>intersectLots(o,plot,1.2))||wings.some(o=>intersectLots(o,plot,1.2)))continue;
    wings.push(plot);
  }
  return wings;
}
// Published groves are chosen around the existing routes. Keep a second
// geometric gate: if an authored building/paving changes, omit that tree.
function reserveCourtyardTrees(plan){
 const placed=[];
 const giveWay=[...plan.water,...plan.bridges,...plan.steps??[],...plan.landmarks,...plan.blocks];
 const pathRuns=[...plan.sidewalkPairs,...plan.crossings].map(({a,b})=>({
  a,b,tx:(b.x-a.x)/Math.hypot(b.x-a.x,b.z-a.z),
  tz:(b.z-a.z)/Math.hypot(b.x-a.x,b.z-a.z),length:Math.hypot(b.x-a.x,b.z-a.z),
 }));
 for(const [index,[x,z,crown,lawn]] of (groveSites[plan.district]||[]).entries()){
  const tree={x,z,width:.52,depth:.52,kind:'tree',grove:true,crown,
   turn:0,lawn:!!lawn,seed:4933+83*index+Math.round(Math.abs(x*z*5.83))};
  if(Math.abs(x)>86-crown||z>206-crown||z<34+crown||
    streetDistance(plan,x,z)<crown+.6||giveWay.some(o=>inFootprint(o,x,z,crown+.2))||
    plan.obstructions.some(o=>inFootprint(o,x,z,.73))||
    !tree.lawn&&plan.noBuild.some(o=>inFootprint(o,x,z,.71))||
    pathRuns.some(s=>segmentDistance(s,x,z)<1.12)||
    placed.some(g=>Math.hypot(x-g.x,z-g.z)<4.33))continue;
  placed.push(tree);
 }
 return placed;
}
export function compileCity(source,{district,scene,language,park,plazas=[]}) {
  const plan={blocks:[],exclusions:[],noBuild:[],landmarks:[],water:[],bridges:[],
    ...source,district,id:district,language,scene,park:source.park||park,pavement};
  plan.segments=compileSegments(plan.roads);
  plan.junctions=junctions(plan.segments);
  plan.exclusions=[...plan.exclusions,...plazas];
  plan.lots=[...plan.blocks.filter(o=>o.auto),...parcelize(plan)];
  plan.obstructions=[...plan.exclusions,...plan.blocks.filter(o=>!o.auto&&!o.open),...plan.lots];
  plan.courts=courtWings(plan);
  plan.obstructions.push(...plan.courts);
  plan.crossings=crossings(plan);
  plan.furniture=furniture(plan);
  plan.obstructions.push(...plan.furniture);
  plan.sidewalkPairs=sidewalks(plan);
  const trees=reserveCourtyardTrees(plan);
  plan.furniture.push(...trees);plan.obstructions.push(...trees);
  return plan;
}
