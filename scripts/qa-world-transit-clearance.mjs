import * as T from 'three';
import {worldMeshes,makeOutdoorWorld} from '../continuum-world-scenes.mjs';
import {makeOsakaWorld} from '../continuum-world-osaka.mjs';
import {makeInternationalCity} from '../continuum-world-international-scenes.mjs';
import {worldNavigation} from '../continuum-world-model.mjs';
import {playableDistricts} from '../continuum-world-layout.mjs';
import {makeQuarter} from '../continuum-world-quarter.mjs';
import {stationRoute} from '../continuum-world-station-service.mjs';
import {compileRoadLoop} from '../continuum-world-road-transit.mjs';
// Usage: node scripts/qa-world-transit-clearance.mjs [district] [--physical]
// CPU-only geometry check. No screenshots or network resources are required.
// The mock supplies canvas *metrics* only. The scene graph, mesh transforms,
// authored routes, dimensions and rendered triangle buffers are the real ones.
const noop=()=>{},gradient=()=>({addColorStop:noop});
const ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:gradient,
  createRadialGradient:gradient,getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},
  {get:(target,key)=>target[key]||noop});
const args=process.argv.slice(2),physical=args.includes('--physical');
const target=args.find(a=>a!=='--physical');
if(target&&!Object.values(playableDistricts).flat().includes(target))throw new Error('Unknown city: '+target);
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const vec=(x,y,z)=>new T.Vector3(x,y,z);
for(const lang in playableDistricts)for(const scene of ['outdoors','osaka']){
 const nav=worldNavigation(lang,scene),plan=nav.plan,district=plan.district;
 if(target&&district!==target)continue;
 const meshes=worldMeshes({quality:physical?'auto':'low'});
 const legacy=lang==='ja'?scene==='osaka'?makeOsakaWorld(meshes):makeOutdoorWorld(meshes):makeInternationalCity(meshes,lang,scene);
 const block=makeQuarter(meshes,()=>({root:new T.Group()}),nav,legacy);
 // Broad phase over the full closed sweep. Only exact triangle intersections
 // count, never the large bounding boxes of merged or rotated façades.
 const cells=new Map();
 let total=0,checked=0;
 function tiles(extent,f){
   for(let x=Math.floor(extent.min.x/8); x<=Math.floor(extent.max.x/8);x++){
     for(let z=Math.floor(extent.min.z/8); z<=Math.floor(extent.max.z/8);z++)f(x*4096+z);
   }
 }
 function rect(role,x,z,yaw,width,depth,h,low=.16){
   const box=new T.Box3(vec(-width/2,low,-depth/2),vec(width/2,h,depth/2));
   const mat=new T.Matrix4().makeRotationY(yaw).setPosition(x,0,z);
   const extent=box.clone().applyMatrix4(mat);
   const item={box,extent,inv:mat.invert(),role,x,z};
   tiles(extent,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);});
   total++;
 }
 for(const direction of [1,-1]){
   const route=compileRoadLoop(plan,direction),tram=district==='lisboa';
   const vehicles=block.hazards().filter(v=>v.vehicle);
   const {width,length}=vehicles.find(v=>direction===1?v.kind!=='car':v.kind==='car');
   for(let d=0;d<route.length;d+=.6){
    const {x,z,yaw}=route.at(d);
    if(direction===1){
      const height=district==='london'?4.38:3.28;
      rect('service',x,z,yaw,width,length,height);
      if(tram)rect('collector',x,z,yaw,.76,1.95,5.99,3.28);
    }else rect('return',x,z,yaw,width,length,1.68);
   }
 }
 const local=stationRoute(plan);
 if(local){
   for(let d=0;d<local.length;d+=.25){
     const {x,z,yaw}=local.at(d);
     rect('taxi',x,z,yaw,local.width,local.depth,1.8);
   }
   const {x,z,yaw}=plan.park;
   for(let d=0;d<=35;d+=.25)rect('departing',x-Math.sin(yaw)*d,z-Math.cos(yaw)*d,yaw,1.94,4.26,1.8);
 }
 for(const s of plan.segments)rect('road:'+s.id,(s.a.x+s.b.x)/2,(s.a.z+s.b.z)/2,Math.atan2(s.tx,s.tz),s.width-.18,s.length,2);
 // Probe legacy streets, including the four original tree placements in
 // the station cross-street. The forecourt rotary island (z=-20.5) and
 // secondary planted median (z<=-4) are designed refuges, not car lanes.
 if(scene==='outdoors'){
   rect('station approach',0,10.5,0,7.5,47,2);
   rect('cross-street',0,0,Math.PI/2,7.5,district==='madrid'?56:72,2);
 }else{
   rect('old transverse',0,0,Math.PI/2,7.5,48,2);
   if(district==='osaka'){
     for(const x of [-8.25,8.25])rect('old canal bank',x,12.5,0,3.2,25,2);
   }else rect('old access',0,19,0,7.5,30,2);
 }
 const tri=new T.Triangle(),work=new T.Matrix4(),inst=new T.Matrix4(),src=new T.Matrix4(),hits=new Map();
 // Indexed and unindexed BufferGeometry are both emitted by the batcher.
 function overlaps(geom,matrix,box){
   const pos=geom.attributes.position,idx=geom.index;
   for(let i=0;i<(idx?idx.count:pos.count);i+=3){
      tri.a.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(matrix);
      tri.b.fromBufferAttribute(pos,idx?idx.getX(i+1):i+1).applyMatrix4(matrix);
      tri.c.fromBufferAttribute(pos,idx?idx.getX(i+2):i+2).applyMatrix4(matrix);
      if(box.intersectsTriangle(tri))return true;
   }
 }
 function walk(o){
  if(o.userData.movingActor||!o.visible)return;
  if(o.isMesh){
    const cycle=o.name==='Paulista red cycleway'||o.name==='Ciclovia Paulista';
    const geom=o.geometry;if(!geom.boundingBox)geom.computeBoundingBox();
    const n=o.isInstancedMesh?o.count:1;
    for(let i=0;i<n;i++){
      if(o.isInstancedMesh){o.getMatrixAt(i,inst);src.multiplyMatrices(o.matrixWorld,inst);}else src.copy(o.matrixWorld);
      // Project the actual painted geometry up to bumper height to test
      // whether cars drift onto the cycle strip outside marked junctions.
      if(cycle)src.elements[13]+=.5;
      const extent=geom.boundingBox.clone().applyMatrix4(src);
      if(extent.min.y>6.0||extent.max.y<.15||extent.max.z< -14)continue;
      // Optional station/decorative medians are outside the carriageway;
      // never ignore actual route intersections or trim the swept vehicles.
      const candidates=new Set();
      tiles(extent,k=>{for(const item of cells.get(k)||[])if(extent.intersectsBox(item.extent))candidates.add(item)});
      const done=new Set();
      for(const item of candidates){
        if(cycle&&!['service','return','taxi','departing'].includes(item.role))continue;
        if(done.has(item.role))continue;
        checked++;
        work.multiplyMatrices(item.inv,src);
        if(!overlaps(geom,work,item.box))continue;
        done.add(item.role);
        const key=[item.role,o.name||o.parent?.name||geom.type,o.material.name||o.material.color?.getHexString()].join(':');
        if(!hits.has(key))hits.set(key,[]);
        hits.get(key).push([item.x,item.z,extent.min.y,extent.max.y,extent.min.x,extent.max.x,extent.min.z,extent.max.z].map(a=>+a.toFixed(2)));
      }
    }
  }
  for(const c of o.children)walk(c);
 }
 for(const obj of [legacy,block.root]){obj.updateMatrixWorld(true);walk(obj);}
 console.log(district,total,'volumes,',checked,'mesh probes,',hits.size,'conflicts');
 if(hits.size)process.exitCode=1;
 for(const [k,h] of hits)console.log(k,h.length,JSON.stringify(h[0]));
 block.dispose();meshes.dispose();
}
