import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {makeDistrictLandmarks} from './continuum-world-district-landmarks.mjs';
import {barcelonaCourt} from './continuum-world-plan-es.mjs';
import {worldNavigation,isWorldWalkable,worldFloorHeight,moveWorldActor,driveSurface,clearWorldSegment} from './continuum-world-model.mjs';
import {safePose,dismount,canEnterCar} from './continuum-world-drive.mjs';
import {intersectLots,streetDistance} from './continuum-world-parcels.mjs';

const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,`${a} != ${b}`);
test('Barcelona: actual mosaic seats, planters and arch supports leave the parked car approach clear',()=>{
 const nav=worldNavigation('es','osaka'),clear=driveSurface(nav),car=nav.plan.park;
 assert.ok(safePose(car,[],clear));
 assert.ok(canEnterCar(car,nav.spawn,(a,b)=>clearWorldSegment(nav,a,b)));
 assert.ok(dismount(car,p=>isWorldWalkable(nav,p)));
 // Test the built art as well as the abstract graph: the old obstruction had
 // no collision box, so a navigation-only test would not see the regression.
 const previous=globalThis.document,noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},{get:(o,k)=>o[k]||noop});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 let meshes;
 try{
  const root=new THREE.Group();
  meshes=worldMeshes({quality:'low'});
  makeDistrictLandmarks(root,meshes,worldCatalog('es').city('osaka'));
  const apron=new THREE.Box3(new THREE.Vector3(-3.9,.19,5),new THREE.Vector3(3.9,2.5,24));
  const seats=[];
  root.updateMatrixWorld(true);
  root.traverse(o=>{
   if(!o.isMesh)return;
   assert.equal(new THREE.Box3().setFromObject(o).intersectsBox(apron),false,`object on approach: ${o.name}`);
   if(o.name==='mercat-mosaic-seat')seats.push(o);
  });
  const canopy=root.getObjectByName('boqueria-market');
  const sign=root.getObjectByName('market-fascia');
  const support=root.getObjectByName('mercat-fascia-frame');
  assert.ok(canopy&&sign&&support);
  // The board is in front of its frame, not floating several metres away.
  const frameBounds=new THREE.Box3().setFromObject(support);
  const faceBounds=new THREE.Box3().setFromObject(sign);
  assert.ok(faceBounds.max.z<frameBounds.min.z&&frameBounds.min.z-faceBounds.max.z<.1);
  assert.ok(frameBounds.min.x<=faceBounds.min.x&&frameBounds.max.x>=faceBounds.max.x);
  assert.equal(seats.length,15);
  for(const [i,seat] of seats.entries()){
   const b=barcelonaCourt.seats[i];
   close(seat.position.x,b.x);close(seat.position.z,b.z);close(seat.rotation.y,b.turn);
   assert.ok(!isWorldWalkable(nav,seat.position));
  }
  for(const pot of barcelonaCourt.pots)assert.ok(!isWorldWalkable(nav,pot));
  const stands=root.children.filter(o=>o.name==='mercat-counter');
  assert.equal(stands.length,4);
  const aisle=moveWorldActor(nav,{x:-22,z:22},{x:0,z:8});
  close(aisle.z,30);
  close(moveWorldActor(nav,aisle,{x:-9,z:0}).x,-31);
  close(moveWorldActor(nav,aisle,{x:13,z:0}).x,-9);
  const glass=moveWorldActor(nav,aisle,{x:0,z:6});
  assert.ok(glass.z>32&&glass.z<33.2,'the glazed back wall cannot be walked through');
  for(const [i,stand] of stands.entries()){
   close(stand.position.x,barcelonaCourt.marketCounters[i].x);
   close(stand.position.z,barcelonaCourt.marketCounters[i].z);
   assert.ok(!isWorldWalkable(nav,stand.position));
  }
 }finally{
  meshes?.dispose();
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
 }
});

test('The Arc has a walk-through axis and two solid piers. Each Eixample garden has a street entrance.',()=>{
 const nav=worldNavigation('es','osaka');
 close(moveWorldActor(nav,{x:0,z:23},{x:0,z:66}).z,89);
 assert.ok(streetDistance(nav.plan,0,65.5)>3);
 for(const sign of [-1,1]){
  assert.ok(!isWorldWalkable(nav,{x:sign*4.6,z:65.5}));
  for(const z of [78,170]){
   const exit=moveWorldActor(nav,{x:sign*14,z},{x:sign*22.5,z:0});
   close(exit.x,sign*36.5);
   assert.ok(worldFloorHeight(nav,exit)>=.075);
   assert.ok(isWorldWalkable(nav,{x:sign*23,z:z-13}),'cut corner must not be a rectangular obstacle');
   assert.ok(!isWorldWalkable(nav,{x:sign*24,z:z-6}),'adjacent wall is a real barrier');
  }
 }
});

test('Madrid: the three Gran Vía bearings have a drivable axis and accessible landmark fronts',()=>{
 const nav=worldNavigation('es','outdoors'),p=nav.plan,clear=driveSurface(nav);
 const avenue=p.roads.find(r=>r.id==='gran-via');
 const bearings=new Set();
 for(let i=1;i<avenue.points.length;i++){
  const [x,z]=avenue.points[i-1],[x1,z1]=avenue.points[i];
  const yaw=Math.atan2(x-x1,z-z1);
  if(i>1)bearings.add(yaw.toFixed(1));
  for(let j=0;j<=120;j++)assert.ok(safePose({x:x+(x1-x)*j/120,z:z+(z1-z)*j/120,yaw},[],clear));
 }
 assert.equal(bearings.size,3);
 for(const b of p.landmarks){
  assert.ok(!p.segments.some(s=>intersectLots(s.box,b,.75)),b.id);
  const point={x:b.x+Math.sin(b.turn)*(b.depth/2+1.35),z:b.z+Math.cos(b.turn)*(b.depth/2+1.35)};
  assert.ok(isWorldWalkable(nav,point),b.id);
  assert.ok(streetDistance(p,point.x,point.z)>.6,b.id);
 }
});

test('Spanish street furnishings block only their own footprints, not car doors or the route into town',()=>{
 for(const scene of ['outdoors','osaka']){
  const nav=worldNavigation('es',scene),{park}=nav.plan,clear=driveSurface(nav);
  const fixtures=scene==='osaka'?[[6,19],[-6,-7],[-16,17.6]]:[[-5.5,17],[5.5,26]];
  for(const [x,z] of fixtures)assert.ok(!isWorldWalkable(nav,{x,z}));
  for(const s of [-1,1])assert.ok(isWorldWalkable(nav,{x:park.x+1.65*s,z:park.z}));
  for(let z=park.z;z<35;z+=.2)assert.ok(safePose({...park,z},[],clear));
 }
});
