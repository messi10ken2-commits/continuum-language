import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceDrive,canEnterCar,carsTouch,cityBay,homeBay,makeDrive,safePose} from './continuum-world-drive.mjs';
import {worldNavigation,clearWorldSegment,driveSurface,restoreWorldState} from './continuum-world-model.mjs';
import {stationRoute,stationBay} from './continuum-world-station-service.mjs';
import {compileRoadLoop} from './continuum-world-road-transit.mjs';
const primary=['ja','en','pt'].map(language=>worldNavigation(language,'outdoors'));

test('Only three primary station forecourts have a continuous motor street',()=>{
  for(const lang of ['ja','en','es','pt']){
    assert.equal(stationRoute(worldNavigation(lang,'osaka').plan),undefined);
  }
  assert.equal(stationRoute(worldNavigation('es','outdoors').plan),undefined);
  for(const nav of primary){
    const clear=driveSurface(nav);
    assert.ok(clear({x:0,z:-8},1.22));
    assert.ok(!clear({x:0,z:-16},1.22),'no rotary shortcut');
    assert.ok(!clear({x:0,z:-20.5},1.22),'keep the intentional station refuge');
    assert.ok(!clear({x:10,z:18},1.22),'no driving inside shops');
    assert.ok(!clear({x:-6,z:27},1.22),'respect the lamp');
    for(let x=-29;x<=29;x+=.25){
      assert.ok(safePose({x,z:0,yaw:Math.PI/2},[],clear));
      // Tokyo's transverse promenade keeps the slower sidewalk speed.
      if(Math.abs(x)>4)assert.equal(clear.onRoad(x,0),nav.plan.district!=='tokyo');
    }
  }
});

test('Station taxi U-turns clear the old rotary, parking, cycleway and service routes',()=>{
  for(const nav of primary){
    const plan=nav.plan,clear=driveSurface(nav),route=stationRoute(plan);
    const lane=plan.district==='tokyo'?1:-1;
    assert.equal(Math.sign(route.at(17).x),lane);
    const rest=route.at(0);
    assert.deepEqual(route.at(route.length),rest);
    const neighbours=[];
    for(const dir of [1,-1]){
      const service=compileRoadLoop(plan,dir);
      for(let i=0;i<service.length;i+=.32){
        const p=service.at(i);
        if(p.z<56&&Math.abs(p.x)<11)neighbours.push({...p,width:dir===1?2.88:1.94,length:dir===1?7.5:4.26});
      }
    }
    let north=Infinity,south=-Infinity;
    for(let d=0;d<route.length;d+=.125){
      const a={...route.at(d),width:route.width,length:route.depth},b=route.at(d+.125);
      north=Math.min(a.z,north);south=Math.max(a.z,south);
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<=.126);
      assert.ok(Math.cos(a.yaw-b.yaw)>.997);
      assert.ok(safePose(a,[],clear),plan.district);
      assert.ok(!carsTouch(plan.park,a));
      assert.ok(!neighbours.some(p=>carsTouch(a,p)),plan.district+' route conflict');
      if(plan.district==='sao-paulo'&&a.z>=8.3&&a.z<44)assert.ok(Math.abs(a.x)-a.width/2>1.15);
    }
    assert.ok(north<-10&&south>40);
  }
});

test('Marked bay accepts a direct learner departure, but never migrates manual parking',()=>{
  for(const nav of primary){
    const {language}=nav.plan,clear=driveSurface(nav);
    assert.equal(cityBay(language,'outdoors'),stationBay);
    const car=makeDrive(null,clear,stationBay);
    const saved={...homeBay,x:homeBay.x+.005};
    const restore=parkedCar=>restoreWorldState({scene:'outdoors',parkedCar},language).parkedCar;
    assert.deepEqual(restore(homeBay),car);
    assert.equal(restore(saved).x,saved.x);
    assert.ok(canEnterCar(car,nav.spawn,(a,b)=>clearWorldSegment(nav,a,b,.18)));
    assert.equal(clear.onRoad(car.x,car.z),false);
    for(let frame=0;frame<35;frame++){
      advanceDrive(car,{x:0,z:-1,accelerate:true},.1,[],clear);
      assert.ok(!car.stopped&&safePose(car,[],clear));
      if(language==='pt')assert.ok(car.x+1.15 < -1.15,'learner stays west of the marked cycleway');
    }
    assert.ok(car.z>42&&car.speed>=14,'full road acceleration reached');
  }
});
