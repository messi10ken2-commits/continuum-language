import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {isWorldWalkable,worldNavigation,clearWorldSegment,driveSurface,worldFloorHeight} from './continuum-world-model.mjs';
import {safePose} from './continuum-world-drive.mjs';
import {intersectLots} from './continuum-world-parcels.mjs';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {makeInternationalCity} from './continuum-world-international-scenes.mjs';
import {makeStreetSurfaces} from './continuum-world-streetwork.mjs';

const ny=worldNavigation('en','outdoors'),ldn=worldNavigation('en','osaka');
for(const nav of [ny,ldn])test(nav.plan.district+': vehicle sweep, curb continuity and physical setbacks',()=>{
 const clear=driveSurface(nav),p=nav.plan;
 for(const s of p.segments){
  const n=Math.ceil(s.length/.5);
  for(let i=0;i<=n;i++){
   const x=s.a.x+(s.b.x-s.a.x)*i/n,z=s.a.z+(s.b.z-s.a.z)*i/n;
   assert.ok(safePose({x,z,yaw:Math.atan2(s.tx,s.tz)},[],clear),s.id+' '+x+','+z);
  }
 }
 for(const {a,b,street} of p.sidewalkPairs)assert.ok(clearWorldSegment(nav,a,b,.39),street+' has a blocked sidewalk');
 for(const [i,ob] of p.obstructions.entries()){
  assert.ok(!p.obstructions.slice(i+1).some(q=>intersectLots(ob,q,-.015)),'intruding lot at '+ob.x+','+ob.z);
 }
});
test('Manhattan: diagonal Broadway cuts across Fifth at 23rd; follow either face of the Flatiron',()=>{
 const sixWay=ny.plan.junctions.find(j=>j.x===0&&j.z===92);
 assert.equal(sixWay?.arms.length,6);
 assert.ok(clearWorldSegment(ny,{x:6.8,z:108},{x:6.8,z:149},.34));
 assert.ok(clearWorldSegment(ny,{x:12.85,z:117},{x:36.05,z:146},.34));
 assert.ok(clearWorldSegment(ny,{x:10,z:69},{x:54,z:69},.42));
 assert.equal(isWorldWalkable(ny,{x:15,z:134}),false);
 assert.equal(isWorldWalkable(ny,{x:25,z:121}),true,'the tapered lot has no invisible rectangular wing');
});
test('No forecourt tree obstructs the original cross street or promenade in any first district',()=>{
 for(const language of ['en','pt','ja','es']){
  const nav=worldNavigation(language,'outdoors');
  for(const x of [-26,-11,11,26]){
   assert.equal(isWorldWalkable(nav,{x,z:-5.15}),false,language+' checked at the rendered tree position');
  }
  for(const z of [-3.72,-2.7,0,2.7,3.72]){
   assert.ok(clearWorldSegment(nav,{x:-28,z},{x:28,z},.4),language+' clear across both lanes');
  }
 }
});
test('City-specific arrival slabs align before a renderer exists, including dropped kerbs',()=>{
 for(const language of ['en','pt','es']){
  const nav=worldNavigation(language,'outdoors'),road=language!=='es';
  assert.equal(worldFloorHeight(nav,{x:14,z:1}),road?.032:0);
  assert.equal(worldFloorHeight(nav,{x:0,z:13}),road?.025:0);
  assert.equal(worldFloorHeight(nav,{x:16,z:14}),.03);
  assert.equal(worldFloorHeight(nav,{x:3,z:-26.5}),.063);
  assert.equal(worldFloorHeight(nav,{x:8,z:11}),0);
 }
 for(const side of [-1,1]){
  const x=4.2*side;
  assert.equal(worldFloorHeight(ldn,{x,z:12}),.115);
  assert.equal(worldFloorHeight(ldn,{x,z:19.15}),.06);
  assert.equal(worldFloorHeight(ldn,{x,z:36}),.022);
 }
});
test('London: both Thames portals have continuous footways, bus clearance and physical decks',()=>{
 // A renderer-free canvas double. No pixel claims: these assertions measure
 // actual THREE batch transforms and road surfaces, not just plan rectangles.
 const noop=()=>{};
 const gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},{get:(o,k)=>o[k]||noop});
 const before=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 const m=worldMeshes({quality:'low'});
 try{
  const core=makeInternationalCity(m,'en','osaka');
  const river=core.getObjectByName('thames-waterfront'),streets=new T.Group();
  assert.ok(river?.getObjectByName('tower-bridge'));
  assert.ok(river?.getObjectByName('westminster-bridge'));
  makeStreetSurfaces(T,m,streets,ldn.plan);streets.add(river);
  streets.updateMatrixWorld(true);core.updateMatrixWorld(true);
  const shoot=(obj,x,y,z,dx,dy,dz,distance)=>{
   const r=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,distance);
   return r.intersectObject(obj,true)[0];
  };
  for(const x of [-2.4,0,2.4]){
   assert.ok(!shoot(core,x,1.32,6,0,0,1,27.95),'no stall in the station approach');
  }
  for(const [x,z] of [[-4.2,12],[4.2,12],[-4.2,19.15],[4.2,19.15],[1,14],[1,36]]){
   const hit=shoot(z<34?core:streets,x,1,z,0,-1,0,1.1);
   assert.ok(hit&&Math.abs(hit.point.y-worldFloorHeight(ldn,{x,z}))<.006,'actual station surface '+x+','+z);
  }
  assert.ok(!shoot(core,11.02,1.4,8,0,0,1,11.4),'station vitrine clears the western approach');
  assert.ok(!shoot(core,17,1.4,20.5,0,0,1,4),'terminal exit remains unobstructed');
  assert.equal(ldn.plan.bridges.length,2);
  for(const {x:centre} of ldn.plan.bridges){
   for(const dx of [-5.92,-3.7,0,3.7,5.92]){
    const x=centre+dx;
    assert.ok(clearWorldSegment(ldn,{x,z:82},{x,z:128},.35));
    for(const y of [.25,1.75,4.26]){
     assert.ok(!shoot(streets,x,y,82,0,0,1,46),'portal or rail intruded at '+x+','+y);
    }
    for(const z of [84,86.25,95,105,116,123.75,126]){
     const hit=shoot(streets,x,1,z,0,-1,0,1.2);
     assert.ok(hit&&Math.abs(hit.point.y-worldFloorHeight(ldn,{x,z}))<.018,'deck mismatch at '+x+','+z);
    }
   }
  }
  for(const x of [-61,-29,0,18,44,73]){
   assert.ok(!isWorldWalkable(ldn,{x,z:105}),'no crossing beside the deck');
  }
  const surface=shoot(streets,0,5,105,0,-1,0,9);
  assert.ok(surface&&surface.point.y< -1,'actual river channel below the decks, not a paved level crossing');
  const wheel=river.getObjectByName('eye-rotor');
  core.userData.updateWorldDistrict(.1,46,false);
  const angle=wheel.rotation.z;
  assert.ok(angle>0);
  core.userData.updateWorldDistrict(.1,87,true);
  assert.equal(wheel.rotation.z,angle,'reduced motion holds the wheel');
 }finally{
  m.dispose();
  if(before===undefined)delete globalThis.document;
  else globalThis.document=before;
 }
});
