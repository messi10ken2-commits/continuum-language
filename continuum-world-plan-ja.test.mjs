import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {occupiedGlass} from './continuum-world-bays.mjs';
import {worldNavigation,worldFloorHeight,isWorldWalkable,clearWorldSegment,driveSurface} from './continuum-world-model.mjs';
import {safePose} from './continuum-world-drive.mjs';
import {streetDistance,intersectLots} from './continuum-world-parcels.mjs';
import {japanSkylinePlan,japanSkylineTreePositions} from './continuum-world-japan-skyline.mjs';
import {addLocalFeatures} from './continuum-world-plan-ja.mjs';
const tokyo=worldNavigation('ja','outdoors'),osaka=worldNavigation('ja','osaka');
const pos=([x,z])=>({x,z});
function walk(nav,path){
 for(let i=1;i<path.length;i++)
  assert.ok(clearWorldSegment(nav,pos(path[i-1]),pos(path[i])),path[i-1]+' to '+path[i]);
}
function drive(nav,path,onLoop=false){
 const clear=driveSurface(nav);
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],n=Math.ceil(Math.hypot(u-x,v-z)/.37);
  assert.ok(n>0,'route has no zero-length seam');
  for(let j=0;j<=n;j++){
   const p={x:x+(u-x)*j/n,z:z+(v-z)*j/n,yaw:Math.atan2(u-x,v-z)};
   if(onLoop)assert.ok(streetDistance(nav.plan,p.x,p.z)<.01,'off street '+JSON.stringify(p));
   assert.ok(safePose(p,[],clear),'blocked vehicle '+JSON.stringify(p));
  }
 }
}
for(const nav of [tokyo,osaka]){
 const {plan}=nav;
 test(plan.district+': all parcels leave carriageways and sidewalk lines clear, including the closed loop seam',()=>{
  const buildings=[...plan.blocks,...plan.lots.filter(l=>!l.auto)];
  for(const [i,o] of buildings.entries()){
   assert.ok(!plan.segments.some(s=>intersectLots(s.box,o,2.48)),'encroaching frontage '+JSON.stringify(o));
   assert.ok(!buildings.slice(i+1).some(other=>intersectLots(o,other)),'lot overlap '+JSON.stringify(o));
   assert.ok(!plan.bridges.some(b=>intersectLots(o,b,1.5)),'blocked bridge end');
  }
  assert.ok(plan.sidewalkPairs.length>20);
  for(const p of plan.sidewalkPairs)assert.ok(clearWorldSegment(nav,p.a,p.b,.39),'impassable curb '+p.street);
  drive(nav,[...plan.loop,plan.loop[0]],true);
 });
}
test('Shibuya: through spine, western fork, underpass and lantern lane stay connected',()=>{
 drive(tokyo,[[0,18],[0,120]]);
 walk(tokyo,[[22,63],[22,112],[22,120],[48,120]]);
 const arms=tokyo.plan.junctions.find(j=>j.x===-12&&j.z===120).arms;
 assert.ok(arms.some(a=>a.s.id==='dogenzaka')&&arms.some(a=>a.s.id==='bunkamura'));
});
test('Osaka: both quays connect the original shops and station, no water shortcut',()=>{
 walk(osaka,[[17,-7.5],[9.1,-7.5],[9.1,20.4],[16.9,20.4]]);
 for(const s of [-1,1]){
  walk(osaka,[[s*6.48,5],[s*6.48,205]]);
  drive(osaka,[[s*8.25,0],[s*8.25,23],[s*11.5,29],[s*11.5,34],[s*20,46],[s*24,60],[s*24,174]]);
 }
 const spans=osaka.plan.bridges;
 assert.deepEqual(spans.map(b=>b.z),[0,60,109,174]);
 for(const b of spans){
  const way=[[-8,b.z],[8,b.z]];
  walk(osaka,way);
  if(!b.pedestrian)drive(osaka,way);
  else assert.equal(safePose({x:b.x,z:b.z,yaw:Math.PI/2},[],driveSurface(osaka)),false);
  for(let x=-3;x<=3;x+=.5)
   assert.ok(Math.abs(worldFloorHeight(osaka,{x,z:b.z})-b.y)<.02);
 }
 for(const z of [-20,6,25,39,80,101,115,140,185,205]){
  assert.equal(isWorldWalkable(osaka,{x:0,z}),false);
  assert.equal(clearWorldSegment(osaka,{x:-6.5,z},{x:6.5,z}),false);
 }
});
test('Osaka: the old skyline and tree belt no longer enter the extended ward',()=>{
 for(const b of japanSkylinePlan(true))
  assert.ok(Math.abs(b.x)-b.width/2>87||b.z+b.length/2<-25||b.z-b.length/2>207);
 for(const [x,z] of japanSkylineTreePositions(true))
  assert.ok(Math.abs(x)>90||z>210||z<-28||z<31&&Math.abs(x)>29);
});
// Exercise actual THREE matrices, without requiring an image decoder or DOM.
test('Canal wheel: cabins stay level, pause under reduced motion and release instance buffers',()=>{
 const root=new THREE.Group(),cube=new THREE.BoxGeometry(),mat=new THREE.MeshBasicMaterial();
 const meshes={surface:()=>mat,special:()=>mat,canvasMaterial:()=>mat,
  custom(parent,geometry){const m=new THREE.Mesh(geometry,mat);parent.add(m);return m;},
  shape(parent,type,material,position,scale){const m=this.custom(parent,cube);m.position.set(...position);m.scale.set(...scale);return m;}};
 const handle=addLocalFeatures({meshes,root,THREE,plan:osaka.plan,glass:mat});
 const cabins=[];
 root.traverse(o=>{if(o.isInstancedMesh)cabins.push(o);});
 assert.ok(cabins.length>0&&cabins.every(c=>!c.userData.worldBatch));
 const before=cabins.map(o=>o.instanceMatrix.array.slice());
 handle.update(.1,10,true);
 cabins.forEach((o,i)=>assert.deepEqual(o.instanceMatrix.array,before[i]));
 handle.update(.1,11,false);
 for(const [i,c] of cabins.entries()){
  assert.notDeepEqual(c.instanceMatrix.array,before[i]);
  for(let j=0;j<c.count;j++){
   const m=new THREE.Matrix4();c.getMatrixAt(j,m);
   assert.ok(m.elements.every(Number.isFinite));
   assert.equal(m.elements[1],0);assert.equal(m.elements[9],0);
  }
 }
 handle.dispose();
 assert.ok(cabins.every(o=>!o.parent));
 root.traverse(o=>o.geometry?.dispose());mat.dispose();
});
// Run the real static renderer with a CPU canvas shim; the browser QA captures
// actual shader output. Check every low piece, not just the parcel centers.
for(const nav of [tokyo,osaka])test(nav.plan.district+': built street furniture stays clear of carriageways',()=>{
 const original=globalThis.document;
 const ctx=new Proxy({measureText:text=>({width:String(text).length*30})},{
  get:(o,k)=>o[k]||(['createLinearGradient','createRadialGradient'].includes(k)?()=>({addColorStop(){}}):()=>{}),
  set:()=>true,
 });
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 let meshes,local;
 try{
  const root=new THREE.Group(),lights=new Map();
  meshes=worldMeshes({quality:'auto'});
  const special=meshes.special;
  meshes.special=(name,params)=>{
   const m=special(name,params);
   if(name.startsWith('shibuya-'))lights.set(name.slice(8),m);
   return m;
  };
  const {plan}=nav;
  local=addLocalFeatures({meshes,root,THREE,plan,glass:occupiedGlass(meshes)});
  root.updateMatrixWorld(true);
  root.traverse(node=>{
   if(!node.isMesh)return;
   const bounds=new THREE.Box3().setFromObject(node);
   if(bounds.max.y<.155||bounds.min.y>4.25||bounds.min.z>207)return;
   const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   const footprint={x:center.x,z:center.z,width:size.x,depth:size.z};
   assert.ok(!plan.segments.some(s=>intersectLots(s.box,footprint,.1)),
    node.parent.name+' intrudes on a route at '+JSON.stringify(footprint));
   if(bounds.max.y>.21&&bounds.min.y<1.65){
    assert.ok([...plan.obstructions,...plan.water].some(o=>intersectLots(footprint,o,.27)),
     node.parent.name+' has no physical footprint at '+JSON.stringify(footprint));
   }
  });
  meshes.batch(root);
  let draws=0,triangles=0;
  root.traverse(o=>{
   if(!o.isMesh)return;
   draws++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)*(o.count||1)/3;
  });
  assert.ok(draws<36&&triangles<40000,JSON.stringify({draws,triangles}));
  if(nav===tokyo){
   const lit=()=>[...lights].filter(([,m])=>m.emissiveIntensity>0).map(([key])=>key).sort();
   for(const [t,keys] of [[8,['ns-green','ew-red','walk-red']],
     [15,['ns-amber','ew-red','walk-red']],[25,['ns-red','ew-green','walk-red']],
     [45,['ns-red','ew-red','walk-green']],[59,['ns-red','ew-red','walk-red']]]){
    local.update(.05,t,false);assert.deepEqual(lit(),keys.sort());
   }
   local.update(.1,45,true);assert.deepEqual(lit(),['ew-red','ns-green','walk-red']);
  }
 }finally{
  local?.dispose?.();meshes?.dispose();globalThis.document=original;
 }
});

test('Tokyo café: open cross-street leg still reaches the door without crossing its façade',()=>{
 const nav=worldNavigation('ja','outdoors');
 // The real keyboard route slows before each turn. Verify the entire
 // cross-street corridor, the approach to the café and the real obstruction
 // that must not be crossed even if a browser is slow to release a key.
 for(let i=0;i<=39;i++){
  const z=-2.05-.05*i;
  assert.ok(clearWorldSegment(nav,{x:-8,z},{x:-17.8,z}));
  for(let j=0;j<=98;j++)assert.ok(isWorldWalkable(nav,{x:-8-.1*j,z}));
 }
 for(let i=0;i<=20;i++){
  const x=-16.8-i*.05;
  assert.ok(clearWorldSegment(nav,{x,z:-2.05},{x,z:-6.08}));
 }
 assert.equal(clearWorldSegment(nav,{x:-8,z:-4.48},{x:-17,z:-4.48}),false);
 assert.equal(isWorldWalkable(nav,{x:-17.1,z:-6.6}),false,'the building front remains solid');
 assert.equal(isWorldWalkable(nav,{x:-17.1,z:-5.8}),true,'the cafe approach remains open');
});
