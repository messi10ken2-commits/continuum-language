import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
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
