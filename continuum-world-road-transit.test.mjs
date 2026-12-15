import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {playableDistricts} from './continuum-world-layout.mjs';
import {intersectLots,streetDistance,inFootprint} from './continuum-world-parcels.mjs';
import {cityGround,registerCityGround} from './continuum-world-ground.mjs';
import {compileRoadLoop,roadDriver,tokyoCrossing} from './continuum-world-road-transit.mjs';
import {makeFleet} from './continuum-world-fleet.mjs';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {canEnterCar,carsTouch,containsCar,dismount,safePose} from './continuum-world-drive.mjs';
import {
  clearWorldSegment,driveSurface,isWorldWalkable,moveWorldActor,
  worldCompanionSpawn,worldFloorHeight,worldNavigation,
} from './continuum-world-model.mjs';

const cities=Object.keys(playableDistricts).flatMap(language=>
  ['outdoors','osaka'].map(scene=>worldNavigation(language,scene)));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('Curb-to-curb clearance on every road circuit, including mirrors and corner overhang',()=>{
  for(const nav of cities)for(const direction of [1,-1]){
    const plan=nav.plan,route=compileRoadLoop(plan,direction),clear=driveSurface(nav);
    const width=direction<0?1.94:plan.district==='lisboa'?2.54:2.88;
    const depth=direction<0?4.26:plan.district==='lisboa'?8.385:7.5;
    assert.equal(route.side,['tokyo','osaka','london'].includes(plan.district)?-1:1);
    assert.ok(route.length>250);
    const seam=route.at(route.length-.001),next=route.at(.001);
    assert.ok(dist(seam,next)<.00201 && Math.cos(seam.yaw-next.yaw)>.99999);
    if(direction>0)assert.ok(route.stops.length>=3);
    for(const stop of route.stops){
      assert.ok(isWorldWalkable(nav,stop));
      assert.ok(streetDistance(plan,stop.x,stop.z)>.7);
      const gap=dist(stop,{x:stop.laneX,z:stop.laneZ})-1.18-1.19;
      assert.ok(gap>.34&&gap<1,'boarding gap at '+plan.district);
      assert.ok(!plan.bridges.some(b=>inFootprint(b,stop.x,stop.z,.8)));
      assert.ok(dist(route.at(stop.d),{x:stop.laneX,z:stop.laneZ})<.001);
    }
    for(let d=0;d<route.length;d+=.32){
      const p=route.at(d),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      const box={x:p.x,z:p.z,width,depth,turn:p.yaw};
      const label=plan.district+' '+direction+' @ '+d.toFixed(2);
      assert.ok(safePose(p,[],clear),label);
      assert.ok(!plan.obstructions.some(o=>intersectLots(o,box)),label);
      for(const w of [-width/2,width/2])for(const l of [-depth/2,-depth*.28,0,depth*.28,depth/2]){
        const x=p.x+c*w+s*l,z=p.z-s*w+c*l;
        assert.ok(streetDistance(plan,x,z)<=.001,label);
        assert.ok(isWorldWalkable(nav,{x,z},.005),label);
      }
    }
  }
});

test('Bridges reach dry, accessible approaches; no driving on the pedestrian footbridge',()=>{
  let count=0;
  for(const nav of cities)for(const b of nav.plan.bridges){
    const east=nav.plan.district==='osaka',half=(east?b.width:b.depth)/2;
    const clear=driveSurface(nav);
    for(let t=-half-1;t<=half+1;t+=.25){
      const p={x:b.x+(east?t:0),z:b.z+(east?0:t),yaw:east?-Math.PI/2:Math.PI};
      assert.ok(isWorldWalkable(nav,p));
      if(!b.pedestrian)assert.ok(safePose(p,[],clear));
      else if(Math.abs(t)<half-2)assert.ok(!safePose(p,[],clear));
      if(Math.abs(t)<=half)assert.ok(worldFloorHeight(nav,p)>=b.y-.0001);
    }
    count++;
  }
  assert.ok(count>=7);
});

test('Parked cars have room to board, open a door and walk away in every city',()=>{
  for(const nav of cities){
    const car=nav.plan.park,clear=driveSurface(nav),label=nav.plan.district;
    assert.ok(safePose(car,[],clear),label);
    const sight=(a,b)=>clearWorldSegment(nav,a,b,.18);
    assert.ok(canEnterCar(car,nav.spawn,sight),label);
    const exit=dismount(car,p=>isWorldWalkable(nav,p)&&clearWorldSegment(nav,car,p),[],clear.onRoad);
    assert.ok(exit&&!containsCar(car,exit)&&canEnterCar(car,exit,sight),label);
    // The former mosaic semicircle reached z=16.6 in front of the hatch.
    if(label==='barcelona')for(let z=car.z;z<=24;z+=.2)assert.ok(safePose({...car,z},[],clear));
  }
});

test('Lisboa quay: feet, spawn and companion follow each tread walking both ways',()=>{
  const nav=worldNavigation('pt','osaka');
  for(const x of [-17,17]){
    let p={x,z:21.18};
    for(const [z,y] of [[21.18,.06],[21.96,.22],[22.3,.38],[22.82,.54],[25.68,.38],[26.04,.22],[26.43,.06]]){
      p=moveWorldActor(nav,p,{x:0,z:z-p.z});
      assert.ok(Math.abs(p.z-z)<.0001);
      assert.ok(Math.abs(worldFloorHeight(nav,p)-y)<.0001);
    }
    p=moveWorldActor(nav,p,{x:0,z:23.3-p.z});
    assert.equal(worldFloorHeight(nav,p),.54);
    assert.equal(worldFloorHeight(nav,worldCompanionSpawn(nav,p)),.54);
  }
});

test('Lisboa: return treads close both exposed ends including diagonal corner entries',()=>{
  const nav=worldNavigation('pt','osaka');
  for(const x of [-17,17])for(const side of [-1,1])for(const end of [-1,0,1]){
    const at=d=>({x:x+side*(5.5+d),z:24+end*(1.5+d)});
    let p=at(1.02);
    for(const [d,y] of [[1.02,.06],[.54,.22],[.18,.38],[-.14,.54],[.18,.38],[.54,.22],[1.02,.06]]){
      const next=at(d);
      assert.ok(clearWorldSegment(nav,p,next,.42),'quay approach blocked');
      p=moveWorldActor(nav,p,{x:next.x-p.x,z:next.z-p.z});
      assert.ok(dist(next,p)<.0001);
      assert.ok(Math.abs(worldFloorHeight(nav,p)-y)<.0001,'missing return step at '+JSON.stringify(p));
    }
  }
});

test('Ground resolves rotated batched floors but not seats or moving meshes',()=>{
  const plan={},group=new THREE.Group();
  group.position.set(8,0,2);group.rotation.y=Math.PI/2;
  const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(4,.2,1),new THREE.MeshBasicMaterial(),2);
  batch.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,.1,0));
  batch.setMatrixAt(1,new THREE.Matrix4().makeTranslation(6,.1,0));
  group.add(batch);
  const seat=new THREE.Mesh(new THREE.BoxGeometry(4,.12,2));
  seat.position.y=.5;group.add(seat);
  const vehicle=new THREE.Mesh(new THREE.BoxGeometry(5,.45,2));
  vehicle.position.y=.225;vehicle.userData.movingActor=true;group.add(vehicle);
  registerCityGround(plan,group);
  assert.ok(Math.abs(cityGround(plan,8,.5)-.2)<.0001);
  assert.ok(Math.abs(cityGround(plan,8,-4)-.2)<.0001);
  assert.equal(cityGround(plan,9,2),0);
  assert.ok(cityGround(plan,8.58,2)>0&&cityGround(plan,8.58,2)<.2);
});

test('Shibuya scramble: no vehicle enters during red or occupies a protected walk',()=>{
  const plan=worldNavigation('ja','outdoors').plan;
  for(const dir of [1,-1]){
    const lane=compileRoadLoop(plan,dir),gate=lane.signal;
    const length=dir===1?7.5:4.26;
    assert.equal(gate.axis,dir===1?'ns':'ew');
    for(let start=0;start<60;start+=2.5){
      const motion=roadDriver(lane,{start:gate.d-26,length,kind:dir===1?'bus':'car',cruise:dir===1?6.25:6.6});
      let crossed=false;
      for(let frame=0;frame<610;frame++){
        const time=start+.1*frame,phase=tokyoCrossing(time);
        motion.advance(.1,()=>false,time);
        const nose=motion.state.d+length/2-gate.d;
        if(nose<=.0001)continue;
        if(!crossed)assert.equal(phase[gate.axis],'green');
        crossed=true;
        if(nose-length<19.9)assert.equal(phase.walk,false);
        else break;
      }
      assert.ok(crossed,'service resumed on green');
    }
  }
});

function mockCanvas(){
  const noop=()=>{},gradient=()=>({addColorStop:noop});
  const ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:gradient,
    createRadialGradient:gradient,getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},
    {get:(target,key)=>target[key]||noop});
  return {createElement:()=>({getContext:()=>ctx})};
}

test('Live fleets complete at least two circuits, serve every stop and never pop out',t=>{
  const previous=globalThis.document;
  globalThis.document=mockCanvas();
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  for(const nav of cities){
    const plan=nav.plan,label=plan.district,meshes=worldMeshes({quality:'low'});
    const fleet=makeFleet(meshes,label==='osaka',null,plan,(x,z)=>worldFloorHeight(nav,{x,z}));
    const bus=fleet.root.getObjectByName(fleet.vehicleModel);
    const service=fleet.hazards()[0];
    const route=compileRoadLoop(plan),trucks=[];
    if(label==='lisboa'){
      const rails=fleet.root.getObjectByName('Tram rails').geometry.attributes.position;
      const gauge=Math.hypot(rails.getX(1)-rails.getX(rails.count/2),rails.getZ(1)-rails.getZ(rails.count/2));
      assert.ok(Math.abs(gauge-.9)<.00001);
      assert.equal(service.length,8.385);
      bus.traverse(o=>{if(o.name==='Elétrico axle')trucks.push(o);});
      assert.equal(trucks.length,2);
    }
    assert.equal(service.kind,label==='lisboa'?'tram':'bus');
    const player=nav.spawn,driver={...plan.park,driving:false},served=new Set();
    let before=fleet.hazards();
    fleet.update(.1,0,true,driver,player,false,false,0);
    assert.deepEqual(fleet.hazards(),before);
    const materials=new Set();
    bus.traverse(o=>{if(o.isMesh)materials.add(o.material);});
    assert.ok(materials.size>4);
    for(let frame=0;frame<3000;frame++){
      fleet.update(.1,.1*frame,false,driver,player,false,false,0);
      const next=fleet.hazards(),vehicle=next[0];
      assert.ok(bus.visible&&dist(bus.position,vehicle)<.0001,label);
      assert.ok([...materials].every(m=>m.opacity>0),label);
      if(trucks.length&&vehicle.curve>0){
        bus.updateMatrixWorld(true);
        for(const [i,axle] of trucks.entries()){
          const expected=route.at(vehicle.d+(i?1:-1)*1.115);
          const actual=axle.getWorldPosition(new THREE.Vector3());
          assert.ok(dist(expected,actual)<.002,'axle stays on the rail centre in bends');
        }
      }
      if(vehicle.dwell>0){
        const stop=fleet.stops.find(s=>Math.abs(s.d-vehicle.d)<.001);
        assert.ok(stop&&vehicle.speed===0,label);
        served.add(stop);
      }
      for(const [i,item] of next.entries()){
        assert.ok(dist(before[i],item)<.67,label);
        for(let j=0;j<i;j++)assert.ok(!carsTouch(item,next[j]),label);
      }
      before=next;
    }
    assert.equal(served.size,fleet.stops.length,label);
    assert.ok(before.every(item=>item.lap>=2),label);
    fleet.dispose();
    // Restoring the learner on the starting vehicle path mustn't pin them.
    const restored=makeFleet(meshes,false,null,plan);
    const [learner,companion,parked]=restored.hazards();
    restored.update(0,0,true,parked,learner,false,false,0,[companion]);
    const clear=restored.hazards();
    for(const [i,v] of clear.entries()){
      assert.ok(!containsCar(v,learner)&&!containsCar(v,companion)&&!carsTouch(v,parked));
      assert.ok(!clear.some((q,j)=>i!==j&&carsTouch(v,q)));
    }
    restored.update(.1,1,true,parked,learner,false,false,0,[companion]);
    assert.deepEqual(restored.hazards(),clear);
    restored.dispose();meshes.dispose();
  }
});
