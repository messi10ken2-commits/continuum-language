import * as T from 'three';
import {stationRoute,dressTaxi} from './continuum-world-station-service.mjs';
import {createTokyoHatch} from './tokyo-blender-assets.mjs';
import {carsTouch,containsCar} from './continuum-world-drive.mjs';
import {compileRoadLoop,roadDriver} from './continuum-world-road-transit.mjs';
import {tramScale} from './continuum-world-lisboa-tram.mjs';
import {busAxles,makeCityVehicle} from './continuum-world-city-vehicles.mjs';
import {makeTransitStreet} from './continuum-world-transit-street.mjs';

// Legacy standalone Akari Canal preview: its service hatch makes a stadium
// turn on the original street. Playable cities always provide the full plan.
function canalShuttle(){
  const r=1.45,arc=Math.PI*r,length=80+arc*2;
  return {length,at(distance){
    const t=distance%length;
    if(t<40)return {x:20-t,z:-r,yaw:Math.PI/2};
    if(t<40+arc){
      const a=(t-40)/r;return {x:-20-r*Math.sin(a),z:-r*Math.cos(a),yaw:Math.PI/2+a};
    }
    if(t<80+arc)return {x:t-60-arc,z:r,yaw:-Math.PI/2};
    const a=(t-80-arc)/r;
    return {x:20+r*Math.sin(a),z:r*Math.cos(a),yaw:-Math.PI/2+a};
  }};
}

// Sample both axles and the centre of the visible chassis, not an unrelated
// fixed outdoor height. A raised crossing lifts the leading axle first.
function poseVehicle(node,p,floor,service=false){
  const half=p.kind==='tram'?tramScale.halfWheelbase:p.kind==='taxi'?1.30*.864:1.30;
  const front=p.kind==='bus'?busAxles.front:half,rear=p.kind==='bus'?busAxles.rear:half;
  const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
  const leading=floor(p.x-dx*front,p.z-dz*front),trailing=floor(p.x+dx*rear,p.z+dz*rear);
  p.y=Math.max((leading*rear+trailing*front)/(front+rear),floor(p.x,p.z));
  node.position.set(p.x,p.y,p.z);
  node.rotation.set((service?-1:1)*Math.atan2(leading-trailing,front+rear),p.yaw+(service?Math.PI:0),0,'YXZ');
}
// A pedestrian who has actually stepped out owns the crossing. Reserve
// their next stride and a half before turning into the next lane, but do
// not block through traffic for people waiting on a kerb or at a stop.
function crossingStrides(people){
  const strides=[];
  for(const p of people){
    if(!p.motion?.crossing||p.motion.waiting||!p.motion.to)continue;
    if(p.motion.retreat||p.motion.blocked>0||p.speed<.25||p.evading)continue;
    const dx=p.motion.to.x-p.x,dz=p.motion.to.z-p.z;
    const d=Math.hypot(dx,dz);
    if(d<.01)continue;
    const t=Math.min(1,(p.pace||1.4)*1.4/d);
    for(const k of [.5,1])strides.push({x:p.x+dx*t*k,z:p.z+dz*t*k});
  }
  return strides;
}
export function makeFleet(m,osaka=false,rightHand=false,plan=null,groundY=null){
  const root=new T.Group(),resources=new Set(),traffic=[];
  root.name='Street vehicles';
  root.userData.movingActor=true;
  const floor=groundY||(()=>osaka?.06:.025);
  function hatch(paint){
    const body=createTokyoHatch(T,paint);
    body.traverse(o=>{if(o.userData.tokyoAsset){resources.add(o.geometry);resources.add(o.material);}});
    root.add(body);m.contact(body,0,0,2.65,5).position.y=.015;
    return body;
  }
  const car=hatch();
  function actor(route,options,service){
    const driver=roadDriver(route,options);
    const node=service?.root||hatch(options.paint);
    if(service)root.add(node);
    if(options.kind==='taxi')dressTaxi(m,node,plan.district);
    poseVehicle(node,driver.state,floor,!!service);
    service?.update(0,0,false,driver.state,0,route);
    traffic.push({driver,node,service,options});
  }
  let stops=[],vehicleModel='';
  if(plan){
    const route=compileRoadLoop(plan),returnLane=compileRoadLoop(plan,-1);
    const tram=plan.district==='lisboa';
    const vehicle=makeCityVehicle(m,{id:plan.district});
    vehicleModel=vehicle.root.name;
    stops=route.stops;
    makeTransitStreet(m,root,route,tram,plan);
    actor(route,{kind:tram?'tram':'bus',start:0,width:tram?tramScale.width:2.88,length:tram?tramScale.length:7.5,cruise:tram?4.9:6.25},vehicle);
    const local=stationRoute(plan);
    if(local)actor(local,{kind:'taxi',width:local.width,length:local.depth,start:9,cruise:5.4,paint:local.paint});
    else actor(route,{start:route.length*.58,cruise:6.1,paint:'#547e9b'});
    actor(returnLane,{start:returnLane.length*.26,cruise:6.6,paint:'#d1b375'});
    actor(returnLane,{start:returnLane.length*.72,cruise:6.6,paint:'#407588'});
  }else if(osaka){
    actor(canalShuttle(),{start:4,cruise:2.6,paint:'#407588'});
  }
  // Single pooled burst. No camera shake, strobe, or repeated allocation.
  const geometry=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(36),3);
  geometry.setAttribute('position',points);
  const paint=new T.PointsMaterial({color:0xffca65,size:.115,transparent:true,depthWrite:false});
  const sparks=new T.Points(geometry,paint);sparks.visible=false;sparks.frustumCulled=false;
  resources.add(paint);resources.add(geometry);root.add(sparks);
  let age=1,force=0;
  const states=traffic.map(item=>item.driver.state);
  const hazards=()=>states.map(p=>({...p}));
  // A saved walker may be standing where the first bus starts, or a saved
  // car may be parked in its lane. Resolve that once, before the first frame
  // (including reduced motion), never re-seed a bus in view while playing.
  let firstFrame=!!plan;
  function reserveSpawn(driver,player,people){
    for(const [i,item] of traffic.entries()){
      const {route,state}=item.driver;
      const occupied=p=>carsTouch(p,driver)||containsCar(p,player,.9)||
        states.some((q,j)=>j!==i&&carsTouch(p,q))||people.some(q=>containsCar(p,q,.68));
      if(!occupied(state))continue;
      for(let k=1;k<route.length;k+=3){
        const d=(state.d+k+route.length)%route.length;
        const next={...state,...route.at(d)};
        if(occupied(next))continue;
        item.driver=roadDriver(route,{...item.options,start:d});
        states[i]=item.driver.state;
        poseVehicle(item.node,states[i],floor,!!item.service);
        item.service?.update(0,0,false,states[i],0,route);
        break;
      }
    }
  }
  return {
    root,hazards,actors:[],count:traffic.length,stops,vehicleModel,
    update(dt,time,reduced,driver,player,wet,night,travel,people=[]){
      if(firstFrame){
        reserveSpawn(driver,player,people);
        firstFrame=false;
      }
      poseVehicle(car,{x:driver.x,z:driver.z,yaw:driver.yaw},floor);
      for(const wheel of car.userData.wheels)wheel.rotation.x-=travel/.318;
      if(driver.impact){
        const {x,z,strength}=driver.impact;
        driver.impact=null;age=0;force=.45+strength;
        sparks.position.set(x,floor(x,z)+.54,z);
      }
      age+=dt;
      sparks.visible=!reduced&&age<.42;
      if(sparks.visible){
        paint.opacity=1-age/.42;
        for(let i=0;i<points.count;i++){
          const r=age*(2+i%4)*force;
          points.setXYZ(i,Math.sin(i*2.4)*r,age*(1.3+i%4)-6*age*age,Math.cos(i*2.4)*r);
        }
        points.needsUpdate=true;
        car.rotation.x+=Math.sin(age*16)*paint.opacity*.052*force;
      }
      if(reduced)return;
      const strides=crossingStrides(people);
      for(const {driver:motion,node,service} of traffic){
        const p=motion.state;
        const step=motion.advance(dt,next=>{
          next.width=p.width;next.length=p.length;
          return carsTouch(next,driver)||containsCar(next,player,.55)||
            states.some(q=>q!==p&&carsTouch(next,q))||
            people.some(q=>containsCar(next,q,.48))||strides.some(q=>containsCar(next,q,.69));
        },time);
        poseVehicle(node,p,floor,!!service);
        if(service)service.update(dt,time,false,p,step,motion.route);
        else for(const wheel of node.userData.wheels)wheel.rotation.x-=step/.318;
      }
    },
    dispose(){resources.forEach(r=>r.dispose());resources.clear();root.removeFromParent();},
  };
}
