import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {makeDistrictLandmarks} from './continuum-world-district-landmarks.mjs';
import {addLocalFeatures,ribeiraSteps} from './continuum-world-plan-pt.mjs';
import {worldNavigation,worldFloorHeight,isWorldWalkable,driveSurface} from './continuum-world-model.mjs';
import {streetDistance,lotCorners} from './continuum-world-parcels.mjs';


test('Paulista and Baixa: each loop is continuous on its own authored road graph',()=>{
 const left=worldNavigation('pt','outdoors'),right=worldNavigation('pt','osaka');
 assert.notDeepEqual(left.plan.roads,right.plan.roads);
 assert.equal(left.plan.cycleway.roadId,'avenida-paulista');
 for(const {plan} of [left,right]) {
  for(const [i,[x,z]] of plan.loop.entries()){
   const [b,c]=plan.loop[(i+1)%plan.loop.length];
   for(let k=0;k<=100;k++)assert.ok(streetDistance(plan,x+(b-x)*k/100,z+(c-z)*k/100)<=.001);
  }
  for(const b of plan.blocks)for(const p of lotCorners(b))assert.ok(streetDistance(plan,p.x,p.z)>=1.8,`building within 1.8m of roadway: ${b.kind}`);
 }
});
test('Ribeira: both sides of the quay treads are walkable and match the authored elevation',()=>{
 const nav=worldNavigation('pt','osaka');
 for(const {x,z,y} of ribeiraSteps){
  assert.equal(isWorldWalkable(nav,{x,z},.42),true,`inaccessible tread at ${x},${z}`);
  assert.ok(Math.abs(worldFloorHeight(nav,{x,z})-y)<.0001,`incorrect elevation at ${x},${z}`);
 }
});
test('Tejo: the playable deck reaches opposite dry ground; water next to it stays closed',()=>{
 const nav=worldNavigation('pt','osaka'), clear=driveSurface(nav);
 for(let z=161;z<=203;z+=.2){
  assert.ok(isWorldWalkable(nav,{x:-62,z},.42),`bridge crossing is blocked at z=${z}`);
  assert.ok(clear({x:-62,z},.18),`vehicle crossing is blocked at z=${z}`);
 }
 for(let z=172;z<=190;z+=.2){
  assert.ok(worldFloorHeight(nav,{x:-62,z})>=.08);
  assert.equal(isWorldWalkable(nav,{x:-54,z},.42),false);
  assert.equal(clear({x:-54,z},.18),false);
 }
});
test('Lisboa: no old bridge or kiosk cuts through the city road, and built bridge corridor is empty',()=>{
 const old=globalThis.document,noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({measureText:()=>({width:80}),createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},{get:(o,k)=>o[k]||noop});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 const m=worldMeshes({quality:'low'});
 try{
  const oldArt=new T.Group(),newArt=new T.Group(),nav=worldNavigation('pt','osaka');
  makeDistrictLandmarks(oldArt,m,worldCatalog('pt').city('osaka'));
  assert.equal(oldArt.getObjectByName('tagus-suspension-bridge'),undefined);
  oldArt.updateMatrixWorld(true);
  const arch=oldArt.getObjectByName('rua-augusta-arch');
  const cross=(x,y)=>new T.Raycaster(new T.Vector3(x,y,-69),new T.Vector3(0,0,-1),0,11).intersectObject(arch).length;
  assert.equal(cross(0,2),0,'the Rua Augusta lintel has an open central passage');
  assert.ok(cross(4,2)&&cross(0,11.6),'the portal has two real supports and a head');
  assert.equal(oldArt.children.filter(x=>x.name==='Terreiro arcade').length,12);
  for(const o of oldArt.children.filter(o=>o.isMesh)){
   const box=new T.Box3().setFromObject(o);
   const coreLane=new T.Box3(new T.Vector3(-3.5,.2,4),new T.Vector3(3.5,2.5,24));
   assert.equal(box.intersectsBox(coreLane),false,`legacy object on the roadway: ${o.name}`);
  }
  addLocalFeatures({meshes:m,root:newArt,THREE:T,plan:nav.plan,district:'lisboa'});
  newArt.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const x of [-65,-63.5,-62,-60.5,-59])for(const h of [.32,1.1,2.2]){
   ray.set(new T.Vector3(x,h,159),new T.Vector3(0,0,1));ray.far=45;
   assert.deepEqual(ray.intersectObject(newArt,true),[],`object across the bridge lane x=${x}, h=${h}`);
  }
 }finally{
  m.dispose();
  if(old===undefined)delete globalThis.document;else globalThis.document=old;
 }
});
