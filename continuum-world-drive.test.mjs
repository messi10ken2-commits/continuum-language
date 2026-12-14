import test from 'node:test';
import assert from 'node:assert/strict';
import {hasTokyoDrive,makeDrive,advanceDrive,canEnterCar,homeBay,dismount,containsCar,safePose,roads,tokyoLots} from './continuum-world-drive.mjs';
import {clearWorldSegment,worldNavigation,isWorldWalkable,worldScenes,worldFloorHeight,restoreWorldState,moveWorldActor} from './continuum-world-model.mjs';

const tokyo=worldNavigation('ja','outdoors');
const straight={x:0,z:-1},reverse={x:0,z:1},release={x:0,z:0};
test('only Japanese outdoor Tokyo expands, not shared outdoor IDs or gated interiors',()=>{
 const p={x:2,z:109};
 assert.equal(isWorldWalkable(tokyo,p),true);
 assert.ok(tokyoLots.length>=60);
 assert.equal(hasTokyoDrive('ja','osaka'),false);
 assert.equal(hasTokyoDrive('ja','tokyo_cafe'),false);
 for(const language of ['es','en','pt','fr',undefined]){
   const nav=worldNavigation(language,'outdoors');
   assert.equal(nav,'outdoors');assert.equal(isWorldWalkable(nav,p),false);
   const restored=restoreWorldState({scene:'outdoors',position:p,parkedCar:homeBay},language);
   assert.deepEqual(restored.position,worldScenes.outdoors.spawn);
   assert.equal(restored.parkedCar,undefined);
 }
 assert.equal(worldFloorHeight('outdoors',{x:15,z:42}),-.03);
 assert.equal(worldFloorHeight(tokyo,{x:15,z:42}),.025);
});
test('seam at the original boundary is continuous on foot and behind the wheel',()=>{
 const from={x:1.9,z:28},to={x:1.9,z:180};
 assert.equal(clearWorldSegment(tokyo,from,to),true);
 assert.ok(moveWorldActor(tokyo,from,{x:0,z:20}).z>47);
 assert.equal(clearWorldSegment(tokyo,{x:22,z:63},{x:22,z:112}),true);
 assert.ok(tokyoLots.every(l=>!isWorldWalkable(tokyo,l)));
 const car=makeDrive();
 assert.ok(canEnterCar(car,worldScenes.outdoors.spawn,(a,b)=>clearWorldSegment(tokyo,a,b)));
 for(let i=0;i<60;i++){advanceDrive(car,straight,.1);assert.ok(safePose(car));}
 assert.ok(car.z>65);
 assert.equal(canEnterCar(car,worldScenes.outdoors.spawn,()=>true),false);
});
test('the loop is connected in both directions, including the diagonal crossing',()=>{
 for(const r of roads.slice(1)){
   const vertical=r.depth>r.width;
   for(const sign of [-1,1]){
     const car=makeDrive({x:r.x+(vertical?sign*1.8:0),z:r.z+(vertical?0:sign*1.8),yaw:vertical?(sign>0?Math.PI:0):sign*Math.PI/2});
     for(let i=0;i<22;i++)advanceDrive(car,straight,.1);
     assert.ok(Math.abs(car.speed)>4);assert.ok(safePose(car));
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
