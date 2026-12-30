import test from 'node:test';
import assert from 'node:assert/strict';
import {hasTokyoDrive,makeDrive,advanceDrive,canEnterCar,homeBay,dismount,containsCar,safePose} from './continuum-world-drive.mjs';
import {clearWorldSegment,worldNavigation,isWorldWalkable,worldScenes,worldFloorHeight,restoreWorldState,moveWorldActor} from './continuum-world-model.mjs';

const tokyo=worldNavigation('ja','outdoors');
const straight={x:0,z:-1},reverse={x:0,z:1},release={x:0,z:0};
test('unknown languages do not gain expanded bounds or vehicle persistence',()=>{
 const p={x:2,z:109};
 assert.equal(isWorldWalkable(tokyo,p),true);
 assert.ok(tokyo.plan.lots.length+tokyo.plan.blocks.length>=50);
 assert.equal(hasTokyoDrive('ja','osaka'),false);
 assert.equal(hasTokyoDrive('ja','tokyo_cafe'),false);
 for(const language of ['fr',undefined]){
   const nav=worldNavigation(language,'outdoors');
   assert.equal(nav,'outdoors');assert.equal(isWorldWalkable(nav,p),false);
   const restored=restoreWorldState({scene:'outdoors',position:p,parkedCar:homeBay},language);
   assert.deepEqual(restored.position,worldScenes.outdoors.spawn);
   assert.equal(restored.parkedCar,undefined);
 }
 assert.equal(worldFloorHeight('outdoors',{x:15,z:42}),-.03);
 assert.equal(worldFloorHeight(tokyo,{x:0,z:42}),.022);
 assert.equal(worldFloorHeight(tokyo,{x:7,z:42}),.075);
});
test('seam at the original boundary is continuous on foot and behind the wheel',()=>{
 const from={x:1.9,z:28},to={x:1.9,z:158};
 assert.equal(clearWorldSegment(tokyo,from,to),true);
 assert.ok(moveWorldActor(tokyo,from,{x:0,z:20}).z>47);
 assert.equal(clearWorldSegment(tokyo,{x:22,z:63},{x:22,z:112}),true);
 assert.ok(tokyo.plan.lots.every(l=>!isWorldWalkable(tokyo,l)));
 const car=makeDrive();
 assert.ok(canEnterCar(car,worldScenes.outdoors.spawn,(a,b)=>clearWorldSegment(tokyo,a,b)));
 for(let i=0;i<60;i++){advanceDrive(car,straight,.1);assert.ok(safePose(car));}
 assert.ok(car.z>65);
 assert.equal(canEnterCar(car,worldScenes.outdoors.spawn,()=>true),false);
});
test('the loop is connected in both directions, including the diagonal crossing',()=>{
 const clear=driveSurface(tokyo);
 for(const s of tokyo.plan.segments.filter(s=>s.width>=8)){
   for(const dir of [-1,1]){
     const t=dir===1?.2:.8;
     const pose={x:s.a.x+s.tx*s.length*t,z:s.a.z+s.tz*s.length*t,
       yaw:Math.atan2(-dir*s.tx,-dir*s.tz)};
     assert.ok(safePose(pose,[],clear),s.id+' initial pose');
     const car=makeDrive(pose,clear);
     for(let i=0;i<12;i++)advanceDrive(car,straight,.1,[],clear);
     assert.ok(Math.abs(car.speed)>4,s.id);assert.ok(safePose(car,[],clear));
   }
 }
 const car=makeDrive({x:2,z:112,yaw:Math.PI});car.speed=5;
 for(let i=0;i<15;i++)advanceDrive(car,{x:1,z:-.5},.1);
 assert.ok(car.yaw<1.8&&car.x<0&&car.z>115);
});
test('brakes for people and edges, cannot tunnel, can reverse and park safely',()=>{
 const car=makeDrive(),person={x:car.x,z:32};
 for(let i=0;i<100;i++){advanceDrive(car,straight,5,[person]);assert.ok(!containsCar(car,person,.65));}
 assert.ok(car.z<30&&car.z>28);assert.equal(car.speed,0);
 const old=car.z;for(let i=0;i<6;i++)advanceDrive(car,reverse,.1,[person]);
 assert.ok(car.z<old);for(let i=0;i<10;i++)advanceDrive(car,release,.1);assert.equal(car.speed,0);
 for(let i=0;i<240;i++)advanceDrive(car,straight,.1);
 assert.ok(safePose(car));assert.equal(car.speed,0);
 const exit=dismount(car,p=>isWorldWalkable(tokyo,p));assert.ok(exit&&!containsCar(car,exit));
 const oldState={scene:'outdoors',position:exit,parkedCar:{...car,driving:true,speed:10}};
 const saved=restoreWorldState(oldState,'ja');assert.equal(saved.parkedCar.driving,false);assert.equal(saved.parkedCar.speed,0);
 assert.deepEqual(saved.position,exit);assert.equal(saved.parkedCar.z,car.z);
 for(const bad of [{x:Infinity,z:0,yaw:0},{x:124,z:-15,yaw:Math.PI},{x:2,z:90,yaw:NaN}])assert.deepEqual(makeDrive(bad),makeDrive());
});

import {hasJapanDrive,osakaBay,carsTouch,evadeCar} from './continuum-world-drive.mjs';
import {driveSurface} from './continuum-world-model.mjs';
test('Japanese cars climb the curb but stay out of shops, railings and canal water',()=>{
  const clear=driveSurface(tokyo),osaka=driveSurface('osaka');
  assert.equal(hasJapanDrive('ja','osaka'),true);
  for(const language of ['en','es','pt'])assert.equal(hasJapanDrive(language,'osaka'),false);
  const car=makeDrive({x:3,z:84,yaw:-Math.PI/2},clear);
  for(let i=0;i<18;i++)advanceDrive(car,straight,.1,[],clear);
  assert.ok(car.x>6.5&&car.x<10&&car.stopped);
  assert.equal(safePose({...car,x:16},[],clear),false);
  const bridge=makeDrive(null,osaka,osakaBay);
  for(let i=0;i<42;i++)advanceDrive(bridge,straight,.1,[],osaka);
  assert.ok(bridge.x>9);
  assert.equal(safePose({x:0,z:6,yaw:0},[],osaka),false);
  assert.equal(safePose({x:0,z:3.5,yaw:Math.PI/2},[],osaka),false);
  assert.equal(safePose({x:17,z:14,yaw:0},[],osaka),false);
  const restored=restoreWorldState({scene:'osaka',parkedCar:bridge},'ja');
  assert.equal(restored.parkedCar.x,bridge.x);
});
test('oncoming cars stop short and trigger one impact; a person never triggers the effect',()=>{
  const car=makeDrive(),other={vehicle:true,x:car.x,z:31,yaw:0};
  for(let i=0;i<30&&!car.impact;i++)advanceDrive(car,straight,.1,[other]);
  assert.ok(car.impact?.strength>.5);assert.equal(car.speed,0);
  assert.equal(carsTouch(car,other),false);
  car.impact=null;
  for(let i=0;i<25;i++)advanceDrive(car,straight,.1,[other]);
  assert.equal(car.impact,null);
  const person={x:car.x,z:car.z+3};
  for(let i=0;i<10;i++)advanceDrive(car,straight,.1,[person]);
  assert.equal(car.impact,null);assert.ok(!containsCar(car,person,.65));
});
test('walkers clear the predicted route in either direction, or hold when blocked',()=>{
  for(const sign of [1,-1]){
    const car={x:0,z:0,yaw:0,driving:true,speed:sign*6};
    let p={x:.01,z:-8*sign};
    assert.equal(evadeCar(p,car,.05,()=>false),null);
    for(let i=0;i<15;i++)p=evadeCar(p,car,.05,()=>true)||p;
    assert.ok(p.x>2);
  }
});

import {makeFleet} from './continuum-world-fleet.mjs';
test('Tokyo and Osaka impact particles are pooled, expire and respect reduced motion',()=>{
  for(const osaka of [false,true]){
    const fleet=makeFleet({contact:()=>({position:{}})},osaka);
    const burst=fleet.root.children.find(c=>c.isPoints);
    const car=makeDrive(null,undefined,osaka?osakaBay:homeBay);
    const impact={x:2,z:4,strength:1};
    const frame=reduced=>fleet.update(.05,0,reduced,car,car,false,false,0);
    car.impact=impact;frame(false);assert.ok(burst.visible);
    assert.ok(burst.geometry.attributes.position.array.every(Number.isFinite));
    for(let i=0;i<10;i++)frame(false);
    assert.equal(burst.visible,false);
    car.impact=impact;frame(true);assert.equal(burst.visible,false);
    assert.ok(fleet.hazards().every(h=>h.vehicle));
    fleet.dispose();
  }
});

test('Osaka traffic makes a continuous turn at both ends and waits for people',()=>{
  const fleet=makeFleet({contact:()=>({position:{}})},true);
  const remote={x:-10,z:12,yaw:0};
  const frame=people=>fleet.update(.1,0,false,remote,remote,false,false,0,people);
  let last=fleet.hazards()[0];
  frame([{x:14,z:-1.45}]);assert.deepEqual(fleet.hazards()[0],last);
  const clear=driveSurface('osaka');
  let west=false,east=false;
  for(let i=0;i<380;i++){
    frame([]);
    const next=fleet.hazards()[0];
    assert.ok(Math.hypot(next.x-last.x,next.z-last.z)<.27);
    assert.ok(safePose(next,[],clear));
    west||=next.x< -21;east||=next.x>21;
    last=next;
  }
  assert.ok(west&&east);
  fleet.dispose();
});

test('pedal ramps above cruise, eases off and yields to reverse on both surfaces',()=>{
  for (const [x,z,cruise,top] of [[0,45,10,15],[24,1,5,8]]) {
    const car={x,z,yaw:Math.PI,speed:0};
    const step=input=>advanceDrive(car,input,.1,[],()=>true);
    for(let i=0;i<20;i++)step({...release,accelerate:true});
    assert.equal(car.speed,top);
    step(straight); assert.ok(car.speed<top && car.speed>cruise);
    for(let i=0;i<10;i++)step(straight);
    assert.equal(car.speed,cruise);
    for(let i=0;i<20;i++)step({...reverse,accelerate:true});
    assert.equal(car.speed,-3.2);
    for(let i=0;i<5;i++)step(release);
    assert.equal(car.speed,0);
  }
});

import {hasCityDrive,cityBay} from './continuum-world-drive.mjs';
for (const language of ['en','es','pt']) for(const scene of ['outdoors','osaka']){
 test(language+' '+scene+' expands, accelerates, and restores a parked vehicle',()=>{
  const nav=worldNavigation(language,scene),clear=driveSurface(nav),bay=cityBay(language,scene);
  assert.ok(hasCityDrive(language,scene));
  assert.equal(nav.plan.language,language);
  assert.ok(nav.plan.segments.every(s=>isWorldWalkable(nav,s.a)&&isWorldWalkable(nav,s.b)),
    'no phantom posts or bridge obstructions on city-specific streets');
  assert.ok(!hasCityDrive(language,'tokyo_cafe'));
  const car=makeDrive(null,clear,bay);
  assert.ok(safePose(car,[],clear));
  assert.ok(canEnterCar(car,worldScenes[scene].spawn,(a,b)=>clearWorldSegment(nav,a,b)));
  let maxSpeed=0;
  for(let i=0;i<88;i++){
    advanceDrive(car,{...straight,accelerate:true},.1,[],clear);
    maxSpeed=Math.max(maxSpeed,car.speed);
    assert.ok(safePose(car,[],clear));
  }
  // A straight trajectory is no longer valid through every city: Barcelona
  // forks at the arch, London hits the Thames, Madrid turns at the plaza.
  assert.ok(car.z>=42&&maxSpeed>=14);
  assert.ok(nav.plan.loop.some(([,z])=>z>140));
  for(const [x,z] of nav.plan.loop)assert.ok(isWorldWalkable(nav,{x,z}));
  const exit=dismount(car,p=>isWorldWalkable(nav,p),[],clear.onRoad);
  assert.ok(exit);
  const restored=restoreWorldState({scene,position:exit,parkedCar:car},language);
  assert.equal(restored.parkedCar.z,car.z);
  assert.deepEqual(restored.position,exit);
  assert.equal(restored.parkedCar.driving,false);
  assert.ok(nav.plan.lots.every(l=>!isWorldWalkable(nav,l)));
  if(scene==='osaka'){
    // The station apron continues flush into the ward, no invisible
    // six-metre bottleneck through the Lisbon stairs or covered market.
    assert.ok(isWorldWalkable(nav,{x:12,z:30}));
    assert.ok(!isWorldWalkable(nav,{x:28,z:30}),'do not walk beyond the physical court');
  }
 });
}
