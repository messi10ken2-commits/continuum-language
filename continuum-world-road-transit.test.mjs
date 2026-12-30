import {makeCityVehicle} from './continuum-world-city-vehicles.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {playableDistricts} from './continuum-world-layout.mjs';
import {intersectLots,streetDistance,inFootprint} from './continuum-world-parcels.mjs';
import {cityGround,registerCityGround} from './continuum-world-ground.mjs';
import {compileRoadLoop,roadDriver,tokyoCrossing} from './continuum-world-road-transit.mjs';
import {makeFleet} from './continuum-world-fleet.mjs';
import {makeInternationalCity} from './continuum-world-international-scenes.mjs';
import {worldMeshes,makeOutdoorWorld} from './continuum-world-scenes.mjs';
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
    // The fixed rider silhouettes, handsets and operator must replace the
    // old placeholder heads within the same street-vehicle mobile budget.
    const cabin=bus.getObjectByName('Cabin occupants');
    assert.ok(cabin?.isMesh&&cabin.material.vertexColors&&!cabin.castShadow);
    cabin.geometry.computeBoundingBox();
    const bounds=cabin.geometry.boundingBox;
    assert.ok(bounds.max.x<1.17&&bounds.min.x> -1.17);
    assert.ok(bounds.max.y<(label==='london'?3.96:2.57));
    let draws=0,triangles=0;
    bus.traverse(o=>{
      if(!o.isMesh)return;
      draws++;
      const g=o.geometry;
      triangles+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
    });
    const budget=label==='lisboa'?[34,5676]:label==='london'?[24,5024]:[24,3516];
    assert.ok(draws<=budget[0]&&triangles<=budget[1],label+' mobile cabin budget');
    const tram=label==='lisboa',side=['tokyo','osaka','london'].includes(label)?1:-1;
    const beam=(xyz,dir,far)=>{
      bus.updateMatrixWorld(true);
      const start=new THREE.Vector3(...xyz).applyMatrix4(bus.matrixWorld);
      const normal=new THREE.Vector3(...dir).transformDirection(bus.matrixWorld);
      return new THREE.Raycaster(start,normal,0,far).intersectObject(bus,true);
    };
    const door=()=>beam([side*3,1.87,tram?2.98:2.22],[-side,0,0],2.66);
    assert.ok(door().length>0,'door closed while moving');
    const driverView=beam([tram?.43:-side*.71,1.9,6],[0,0,-1],4.2);
    assert.ok(driverView.find(hit=>!hit.object.material.transparent)?.object===cabin,'driver visible through glazing');
    let opened=false;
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
        if(!opened&&vehicle.dwell>1&&vehicle.dwell<2.1){
          assert.equal(door().length,0,'open doors reveal the physical vestibule in '+label);
          if(!tram)for(const z of [1.84,2.11,2.38]){
            const low=beam([side*3,.62,z],[-side,0,0],2.15);
            assert.equal(low.length,0,'wheel clears the first step in '+label);
          }
          opened=true;
        }
      }
      for(const [i,item] of next.entries()){
        assert.ok(dist(before[i],item)<.67,label);
        for(let j=0;j<i;j++)assert.ok(!carsTouch(item,next[j]),label);
      }
      before=next;
    }
    assert.ok(opened,label);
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

test('Rear lens follows only its own service, smoothly and without a reduced-motion flash',t=>{
  const prior=globalThis.document;
  globalThis.document=mockCanvas();
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;});
  for(const quality of ['low','auto'])for(const id of ['tokyo','lisboa']){
    const m=worldMeshes({quality});
    const first=makeCityVehicle(m,{id}),other=makeCityVehicle(m,{id});
    const lens=vehicle=>vehicle.root.getObjectsByProperty('isMesh',true).find(o=>o.material.name==='Service tail lens').material;
    const a=lens(first),b=lens(other);
    assert.notEqual(a,b);
    let disposed=false;
    a.addEventListener('dispose',()=>disposed=true);
    const tick=(speed,reduced=false,dwell=0)=>first.update(.1,0,reduced,{x:0,y:0,z:0,yaw:0,dwell,speed});
    const dim=b.emissiveIntensity;
    tick(4);
    assert.equal(a.emissiveIntensity,dim);
    tick(3.6);
    const slowing=a.emissiveIntensity;
    assert.ok(slowing>dim&&slowing<1);
    for(let i=0;i<6;i++)tick(0,false,2);
    const held=a.emissiveIntensity;
    assert.ok(held>slowing&&held<=1.14);
    for(let i=0;i<10;i++)tick(2,true);
    assert.equal(a.emissiveIntensity,held);
    tick(.16);
    assert.ok(a.emissiveIntensity>dim&&a.emissiveIntensity<held);
    for(let i=0;i<22;i++)tick(.16+i*.18);
    assert.ok(Math.abs(a.emissiveIntensity-dim)<.001);
    assert.equal(b.emissiveIntensity,dim);
    m.dispose();
    assert.ok(disposed);
  }
});

test('Rendered small curbs and brownstone stoops lift feet; landmark benches are seats, not floors',t=>{
  const prior=globalThis.document;
  globalThis.document=mockCanvas();
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;});
  for(const language of ['ja','en','es','pt']){
    const nav=worldNavigation(language,'outdoors'),tokyo=language==='ja';
    const meshes=worldMeshes({quality:'low'});
    const oldTown=tokyo?makeOutdoorWorld(meshes):makeInternationalCity(meshes,language,'outdoors');
    const floor=(x,z)=>worldFloorHeight(nav,{x,z});
    registerCityGround(nav.plan,oldTown);
    const bench=tokyo?24:22;
    for(const z of tokyo?[13,22]:[13.8,18.2]){
      assert.ok(!isWorldWalkable(nav,{x:bench,z}),'no walking through the seat');
      assert.ok(isWorldWalkable(nav,{x:bench,z:z-1.2}),'approach bench on foot');
      assert.ok(floor(bench,z)<.08,'no phantom riser below a seated reader');
    }
    if(tokyo){
      assert.ok(floor(4.2,10)>=.095&&floor(5,4.12)>=.095,'vertical and horizontal curb');
      assert.ok(floor(4.2,6.6)<.055,'dropped zebra');
      assert.ok(floor(-4.2,18.4)<.08,'dropped parking access');
    }
    if(language==='en'){
      for(const [x,z] of [[-23.52,-5.88],[-10.5,-5.88],[33.6,-24.36],[-12.38,22.68]]){
        assert.ok(isWorldWalkable(nav,{x,z}));
        assert.ok(floor(x,z)>=.16&&floor(x,z)<.21,'first external riser');
      }
      const step=moveWorldActor(nav,{x:-12.38,z:22.68},{x:-.22,z:0});
      assert.ok(floor(step.x,step.z)>=.32,'rotated brownstone second riser');
    }
    meshes.dispose();
  }
});

test('Local coach panels fit the texture budget, roll by travel and leave no mounted canvases',t=>{
  const prior=globalThis.document;
  globalThis.document=mockCanvas();
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;});
  for(const nav of cities)for(const quality of ['low','auto']){
    const id=nav.plan.district,m=worldMeshes({quality}),bus=makeCityVehicle(m,{id});
    const wheels=[],surfaces=new Set(),paints=new Set();
    let draws=0,triangles=0;
    bus.root.traverse(o=>{
      if(!o.isMesh)return;
      draws++;
      const g=o.geometry;
      triangles+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
      if(o.name==='Service rolling tyre')wheels.push(o);
      const mat=o.material;
      if(mat.name&&mat.map&&mat.map.image.width<=512)surfaces.add(mat.map);
      if(mat.name==='Service panels '+id)paints.add(mat.map);
    });
    const tram=id==='lisboa';
    const [maxDraws,maxTriangles]=tram?[32,5448]:id==='london'?[23,4830]:[23,3486];
    assert.ok(draws<=maxDraws&&triangles<=maxTriangles,'keep prior occupied-vehicle budgets');
    const pixels=[...surfaces].reduce((a,t)=>a+t.image.width*t.image.height,0);
    assert.ok(pixels>0&&pixels<=(quality==='low'?90112:286720),'budget for new surface maps');
    assert.equal(wheels.length,tram?0:4);
    if(!tram){
      assert.equal(paints.size,1,'single cropped livery and wheel atlas');
      assert.equal(new Set(wheels.map(tire=>tire.geometry)).size,1);
      for(const tire of wheels)assert.equal(tire.material.map,[...paints][0]);
      const q=wheels[0].quaternion.clone();
      const update=reduced=>bus.update(.1,1,reduced,{x:0,y:.022,z:0,yaw:0,speed:3.9,dwell:0},.39);
      update(true);
      assert.ok(q.angleTo(wheels[0].quaternion)<1e-6);
      update(false);
      assert.ok(Math.abs(q.angleTo(wheels[0].quaternion)-1)<1e-6);
    }
    m.dispose();
    for(const map of surfaces)assert.equal(map.image,null);
  }
});
