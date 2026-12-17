import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {playableDistricts} from './continuum-world-layout.mjs';
import {compileRoadLoop,tokyoCrossing} from './continuum-world-road-transit.mjs';
import {containsCar} from './continuum-world-drive.mjs';
import {streetDistance} from './continuum-world-parcels.mjs';
import {makeFleet} from './continuum-world-fleet.mjs';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {worldNavigation,isWorldWalkable,worldFloorHeight,worldCompanionSpawn} from './continuum-world-model.mjs';
import {plazaFootprints} from './continuum-world-plaza.mjs';
import {createStreetProgram} from './continuum-world-street-program.mjs';
import {streetMotion} from './continuum-world-street-motion.mjs';
import {streetBatch,streetShadows} from './continuum-world-street-craft.mjs';
import {drawResident,footfall} from './continuum-world-street-pose.mjs';
import {makeStreetLife} from './continuum-world-dailylife.mjs';

const cities=Object.keys(playableDistricts).flatMap(language=>['outdoors','osaka'].map(scene=>{
  const navigation=worldNavigation(language,scene),plan=navigation.plan;
  return {navigation,plan,stops:compileRoadLoop(plan).stops};
}));
const find=id=>cities.find(c=>c.plan.district===id);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const coordinates=people=>people.map(p=>[p.x,p.y,p.z,p.yaw,p.step]);
const label=(id,p)=>id+': '+p.role+' '+p.id;

test('Eight local walking graphs connect real pavements, marked crossings and reserved furniture',()=>{
  const sceneRoles={
    tokyo:'greet',osaka:'snack','new-york':'talk',london:'vendor',madrid:'talk',
    barcelona:'select','sao-paulo':'chess',lisboa:'read',
  };
  assert.equal(cities.length,Object.keys(sceneRoles).length);
  for(const options of cities){
    const {plan,navigation,stops}=options,id=plan.district;
    const {actors,nodes,clear}=createStreetProgram(options);
    const repeated=createStreetProgram(options);
    assert.deepEqual(coordinates(actors),coordinates(repeated.actors),id);
    assert.ok(actors.length>=80&&nodes.length>80,id);
    const roles=new Set(actors.map(p=>p.role));
    assert.ok(roles.size>=10&&roles.has(sceneRoles[id]),id);
    for(const origin of ['local','viewpoint','sidewalk','stop','pair','zebra']){
      assert.ok(actors.some(p=>p.origin===origin),id+': '+origin);
    }
    for(const site of plazaFootprints(id))assert.ok(!isWorldWalkable(navigation,site,.1),id);
    for(const actor of actors){
      if(actor.seatY===undefined)assert.ok(clear(actor),label(id,actor));
      else assert.ok(actor.seatY>actor.y+.19&&actor.seatY<actor.y+.72,label(id,actor));
      if(actor.z>34&&!actor.motion?.crossing)assert.ok(streetDistance(plan,actor.x,actor.z)>.18,label(id,actor));
      assert.ok(!containsCar(plan.park,actor,.27),label(id,actor));
    }
    for(const [i,s] of stops.entries()){
      assert.ok(actors.some(p=>p.stop===i&&distance(p,s)<1.5),id+' stop '+i);
    }
    for(const a of nodes)for(const {to:b,crossing} of a.links){
      if(a.key>=b.key)continue;
      assert.ok(b.links.some(e=>e.to===a&&e.crossing===crossing),id);
      for(let k=0;k<=8;k++){
        const x=a.x+(b.x-a.x)*k/8,z=a.z+(b.z-a.z)*k/8;
        assert.ok(isWorldWalkable(navigation,{x,z},.27),id+' edge '+a.key+' to '+b.key);
        if(!crossing&&a.z>34&&b.z>34)assert.ok(streetDistance(plan,x,z)>=0,id+' unmarked crossing');
      }
    }
  }
});

test('Time, weather and arriving transit change activities while reduced motion holds place',()=>{
  for(const options of cities){
    const id=options.plan.district;
    const program=createStreetProgram(options),advance=streetMotion(program),actors=program.actors;
    const count=()=>actors.filter(p=>p.active).length;
    advance(0,{hour:8});
    const morning=count();
    const start=coordinates(actors);
    for(let i=0;i<10;i++)advance(.1,{hour:8,wet:true,reduced:true},i*.1);
    assert.deepEqual(coordinates(actors),start,id);
    assert.ok(actors.some(p=>p.active&&p.umbrella),id);
    assert.ok(!actors.some(p=>p.umbrella&&(p.seatY!==undefined||p.role==='jog')),id);
    const s=options.stops[0];
    advance(0,{hour:8,vehicles:[{vehicle:true,kind:'bus',x:s.laneX,z:s.laneZ,yaw:s.yaw,dwell:2}]});
    assert.ok(actors.some(p=>p.stop===0&&p.action==='wait'&&p.attention===1),id);
    advance(.1,{hour:15});const day=count();
    advance(.1,{hour:23});const night=count();
    assert.ok(morning>day&&day>70&&night>10&&night<day*.6,id);
    const afterHours=()=>actors.filter(p=>p.active&&['market','day','cafe','commuters'].includes(p.schedule));
    // Someone halfway over a crossing can finish, but never starts a new one.
    assert.ok(afterHours().every(p=>p.motion?.crossing&&!p.motion.waiting),id);
    for(let i=0;i<160;i++)advance(.1,{hour:23});
    assert.equal(afterHours().length,0,id);
    for(let i=0;i<120;i++)advance(.1,{hour:15});
    assert.ok(actors.filter(p=>p.active&&p.travelled>3).length>25,id);
  }
});

test('The Shibuya scramble waits at red, then both diagonals finish before the next vehicle phase',()=>{
  const program=createStreetProgram(find('tokyo')),advance=streetMotion(program);
  const crossed=new Set();let previous=new Set();
  for(let i=0;i<1200;i++){
    const t=i*.1;
    advance(.1,{hour:15},t);
    const walkers=program.actors.filter(p=>p.active&&p.motion?.signal&&!p.motion.waiting);
    for(const p of walkers){
      const {to,from}=p.motion;
      if(!previous.has(p.id))assert.ok(tokyoCrossing(t).walk,'no entry against the signal');
      assert.ok(t%60>=41&&t%60<60,'the last walker clears before traffic resumes');
      if(Math.abs(to.x-from.x)>11&&Math.abs(to.z-from.z)>11)
        crossed.add(Math.sign((to.x-from.x)*(to.z-from.z)));
    }
    previous=new Set(walkers.map(p=>p.id));
  }
  assert.equal(crossed.size,2);
});

test('Lisbon stair walkers and the planted foot follow the same elevation as the player',()=>{
  const options=find('lisboa');
  const program=createStreetProgram(options),advance=streetMotion(program);
  const p=program.actors.find(a=>a.motion&&(a.motion.from.z===21.38||a.motion.to.z===21.38));
  assert.ok(p);
  let low=Infinity,high=-Infinity,last=p.y;
  for(let i=0;i<240;i++){
    advance(.1,{hour:15},i*.1);
    assert.equal(p.y,worldFloorHeight(options.navigation,p));
    assert.ok(Math.abs(p.y-last)<=.18);
    low=Math.min(low,p.y);high=Math.max(high,p.y);last=p.y;
  }
  assert.ok(high-low>.45);
  const contact=footfall(.12,1),next=footfall(.22,1);
  assert.equal(contact.lift,0);assert.equal(next.lift,0);
  assert.ok(Math.abs(contact.z-next.z-.119)<1e-6);
  assert.ok(footfall(.76,1).lift>.085);
  const batch=streetBatch('tread test',4096,true);
  let calls=0;
  drawResident(batch,p,1,2,false,q=>{calls++;return program.ground(q);});
  assert.equal(calls,4);
  batch.dispose();
});

test('A learner or reversing car gets priority and does not turn an extra into an obstacle',()=>{
  for(const dir of [1,-1]){
    const program=createStreetProgram(find('osaka'));
    const actor=program.actors.find(p=>p.role==='phone');
    program.actors=[actor];
    Object.assign(actor,{x:0,z:0,yaw:0,home:{x:0,z:0,yaw:0},schedule:'all',motion:null});
    program.clear=()=>true;
    program.ground=()=>.13;
    const advance=streetMotion(program);
    const car={x:0,z:12*dir,yaw:0,speed:10*dir,driving:true,length:4.26,width:1.94};
    let avoided=false;
    for(let i=0;i<29;i++){
      advance(.05,{hour:15,car},i*.05);
      avoided||=actor.evading;
      car.z-=car.speed*.05;
      assert.equal(actor.y,.13);
      assert.ok(!containsCar(car,actor,.28));
    }
    assert.ok(avoided&&Math.abs(actor.x)>1.1);
    for(let i=0;i<100;i++)advance(.05,{hour:15,position:{x:0,z:0}});
    assert.ok(distance(actor,actor.home)>.55);
    for(let i=0;i<75;i++)advance(.05,{hour:15});
    assert.ok(distance(actor,actor.home)<.05);
  }
});

test('Restored learners and parked cars keep their space; a retried shift cannot spawn through either',()=>{
  const options=find('tokyo');
  const program=createStreetProgram(options);
  const advance=streetMotion(program);
  const p=program.actors.find(a=>a.motion?.signal);
  const position={x:p.x,z:p.z};
  advance(0,{hour:15,position});
  assert.ok(!p.active);
  for(let i=0;i<12;i++)advance(.1,{hour:15,car:{...position,yaw:0}});
  assert.ok(!p.active);
  for(let i=0;i<12;i++)advance(.1,{hour:15});
  assert.ok(p.active);
});

test('Contact shadows touch the separate treads and do not project into a void or darkness',()=>{
  const shadow=streetShadows(1);
  const p={x:8,y:.071,z:10,yaw:0,look:{height:1},distanceSq:5,
    footContacts:[-.09,0,0,0, .09,.35,.155,0]};
  shadow.add(p,23,()=>.071);
  const pose=new THREE.Matrix4();
  assert.equal(shadow.triangles,48);
  shadow.mesh.getMatrixAt(2,pose);
  assert.ok(Math.abs(pose.elements[13]-(p.y+.155+.015))<1e-6);
  for(const [sun,surface] of [[0,.071],[23,-1.1]]){
    shadow.reset();
    shadow.add(p,sun,()=>surface);
    assert.equal(shadow.triangles,24);
  }
  shadow.dispose();
});

test('Crowd geometry is finite and pooled across camera moves, weather and disposal',()=>{
  for(const options of cities)for(const mobile of [true,false]){
    const id=options.plan.district;
    const layer=makeStreetLife({...options,mobile,physical:!mobile});
    const parent=new THREE.Group();parent.add(layer.root);
    assert.equal(layer.root.userData.movingActor,true);
    const camera=new THREE.PerspectiveCamera(58,mobile?.48:1.74,.04,240);
    const geometry=layer.root.children[0].geometry;
    const vertices=geometry.attributes.position.array;
    let draws=0;
    for(const [i,position] of [options.navigation.spawn,options.stops[0],{x:0,z:118},options.navigation.spawn].entries()){
      camera.position.set(position.x,2,position.z+4);camera.lookAt(position.x,1,position.z-7);
      layer.update(.05,i*.05,{position,camera,hour:i===1?23:15,wet:!!i,vehicles:[]});
      const stats=layer.stats;
      assert.ok(stats.triangles<=(mobile?19800:29700),id);
      assert.ok(stats.rendered<=(mobile?36:52)&&stats.detail<=(mobile?6:9),id);
      assert.ok(stats.draws<=3&&stats.active<=stats.total,id);
      assert.equal(geometry.attributes.position.array,vertices);
      assert.ok(geometry.drawRange.count<=geometry.index.count);
      draws+=stats.rendered;
      assert.doesNotThrow(()=>JSON.stringify(layer.hazards()));
      assert.ok(layer.hazards().every(p=>!p.vehicle&&Number.isFinite(p.x+p.z)));
    }
    assert.ok(draws>0&&vertices.every(Number.isFinite),id);
    const version=geometry.attributes.position.version;
    const before=JSON.stringify(layer.hazards());
    layer.update(.1,1,{position:options.navigation.spawn,hour:15,paint:false});
    assert.equal(geometry.attributes.position.version,version);
    assert.notEqual(JSON.stringify(layer.hazards()),before);
    layer.dispose();layer.dispose();
    assert.equal(layer.hazards().length,0);assert.equal(parent.children.length,0);
    assert.equal(layer.root.children.length,0);
  }
});
// Default: a short live integration check. Set WORLD_CROWD_STEPS=12000
// for 20 minutes of traffic and pedestrians per city (no browser or clock).
test('Real service fleets and residents share crossings, kerbs and boarding stops',t=>{
  const frames=Number(process.env.WORLD_CROWD_STEPS||165);
  const noop=()=>{},gradient=()=>({addColorStop:noop});
  const ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:gradient,
    createRadialGradient:gradient,getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},
    {get:(target,key)=>target[key]||noop});
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
  for(const options of cities){
    const {plan,navigation}=options,id=plan.district;
    const meshes=worldMeshes({quality:'low'});
    const fleet=makeFleet(meshes,id==='osaka',null,plan,(x,z)=>worldFloorHeight(navigation,{x,z}));
    const position=navigation.spawn,car={...plan.park,driving:false};
    const companion=worldCompanionSpawn(navigation,position);
    const program=createStreetProgram({...options,stops:fleet.stops});
    const advance=streetMotion(program);
    const waits=[0,0,0,0],served=new Set(),seen=new Set();
    let active=[],maxWait=0;
    for(let i=0;i<frames;i++){
      const seconds=i*.1,wet=i>700;
      fleet.update(.1,seconds,false,car,position,wet,false,0,active);
      const vehicles=fleet.hazards();
      advance(.1,{position,car,companion,vehicles,hour:15,wet},seconds);
      active=program.actors.filter(p=>p.active);
      for(const [k,v] of vehicles.entries()){
        waits[k]=v.speed<.04?waits[k]+.1:0;
        maxWait=Math.max(maxWait,waits[k]);
        if(v.dwell>0)served.add(v.d.toFixed(1));
      }
      for(const [j,p] of active.entries()){
        if(p.stop!==undefined&&p.attention===1)seen.add(p.stop);
        if(vehicles.some(v=>containsCar(v,p,.25))||containsCar(car,p,.25))
          assert.fail(label(id,p)+' at '+seconds+'s: passenger inside vehicle');
        if(p.seatY===undefined&&!isWorldWalkable(navigation,p,.28))
          assert.fail(label(id,p)+' at '+seconds+'s: person inside obstacle');
        if(i%7===0)for(let k=0;k<j;k++){
          const q=active[k];
          if((p.x-q.x)**2+(p.z-q.z)**2<.35**2)
            assert.fail(label(id,p)+' at '+seconds+'s: overlap with '+q.id);
        }
      }
    }
    assert.ok(maxWait<(id==='tokyo'?65:25),id+': stopped for '+maxWait.toFixed(1)+'s');
    if(frames>=3000){
      assert.ok(fleet.hazards().every(p=>p.lap>=1),id);
      assert.equal(served.size,fleet.stops.length,id);
      assert.equal(seen.size,fleet.stops.length,id);
    }
    fleet.dispose();meshes.dispose();
  }
});

test('A pedestrian caught between the two turning lanes gives the Lisbon tram room to leave',()=>{
  const program=createStreetProgram(find('lisboa'));
  const p=program.actors.find(p=>p.motion);
  program.actors=[p];
  const motion={crossing:true,retreat:true,waiting:false,from:{x:-54.86,z:149.02},to:{x:-54.86,z:162.98}};
  Object.assign(p,{active:true,x:-54.71915,z:155.81874,yaw:-.02,motion,schedule:'all',hold:0,speed:0});
  const vehicles=[
    {vehicle:true,kind:'tram',width:2.54,length:8.385,x:-52.43954,z:158.03903,yaw:-1.74387,curve:.034},
    {vehicle:true,x:-59.2952,z:156.8292,yaw:-2.04332,curve:.123,width:1.94,length:4.26},
    {vehicle:true,x:-55.20925,z:154.27595,yaw:1.57132,curve:.124,width:1.94,length:4.26},
  ];
  const advance=streetMotion(program);
  let gap=0;
  for(let i=0;i<24;i++){
    const prior={x:p.x,z:p.z};
    advance(.1,{hour:15,vehicles},i*.1);
    assert.ok(distance(prior,p)<.4);
    assert.equal(vehicles.some(v=>containsCar(v,p,.25)),false);
    if(!vehicles.some(v=>containsCar(v,p,.54)))gap++;
  }
  assert.ok(gap>0,'the clearance must allow a vehicle to leave the bend');
});
