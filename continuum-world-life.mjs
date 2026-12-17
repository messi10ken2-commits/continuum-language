import * as THREE from 'three';
import {isOutdoorScene,clearWorldSegment,worldFloorHeight} from './continuum-world-model.mjs';
export function worldWeather(mode,time='auto',at=new Date(),localHour=null){
 if(mode==='rain'||mode==='clear')return mode;
 const hour=time==='night'?22:time==='day'?15:localHour??at.getHours();return hour%6===0?'rain':'clear';
}
export function customerRoute(actor,index,scene){
 const x=index%2?-.8:.8,route=[{x,z:2.5},{x,z:-1.3}];
 if(!clearWorldSegment(scene,route[0],route[1],.3))return null;
 let target=1,p={...route[0]},hold=index*2,speed=0,phase='browsing';actor.root.position.set(p.x,0,p.z);
 return {actor,get phase(){return phase;},update(dt,time,reduced,nearby=[]){
  dt=Math.min(.1,Math.max(0,dt));hold=Math.max(0,hold-dt);const q=route[target],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
  const blocked=nearby.some(n=>Math.hypot(n.x-p.x,n.z-p.z)<1.05),desired=reduced||blocked||hold>0?0:Math.min(.65,d*1.5);
  speed+=(desired-speed)*(1-Math.exp(-dt/.3));const step=reduced||blocked||hold>0?0:Math.min(d,speed*dt);
  if(d>.001){p.x+=dx/d*step;p.z+=dz/d*step;}
  if(step>.001){const angle=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(angle-actor.root.rotation.y),Math.cos(angle-actor.root.rotation.y));actor.root.rotation.y+=turn*(1-Math.exp(-dt*4));}
  if(d<.04){phase=target===1?'queuing':'browsing';hold=target===1?5+index:3;target=1-target;speed=0;}
  actor.root.position.set(p.x,worldFloorHeight(scene,p),p.z);actor.animate(time+index,step/Math.max(.001,dt),reduced);
 }};
}
export function animateWorldStaff(actor,time,preparing,reduced){
 if(reduced||!preparing||actor.root.userData.worldPerson!=='skinned')return;
 if(!actor.serviceBones)actor.serviceBones=['upperarm_r','lowerarm_r','upperarm_l','lowerarm_l'].map(n=>actor.root.getObjectByName(n));
 const phase=(Math.sin(time*.7)+1)/2,weight=phase*phase*(3-2*phase);
 actor.serviceRotation??=new THREE.Quaternion();actor.serviceAxis??=new THREE.Vector3(1,0,0);
 actor.serviceBones.forEach((bone,i)=>{if(bone)bone.quaternion.multiply(actor.serviceRotation.setFromAxisAngle(actor.serviceAxis,-weight*(i%2?.45:.24)*(i<2?1:.7)));});
}
export function makeWorldLife(sceneId,meshes,{quality='auto',city=null,localTraffic=true}={}){
 const root=new THREE.Group();root.name='World weather and street life';const outdoor=isOutdoorScene(sceneId),low=quality==='low';
 let disposed=false,rain=null,rainGeometry=null,rainMaterial=null;const puddles=[],vehicles=[];
 if(outdoor){
  const count=low?80:240,points=new Float32Array(count*3);
  for(let i=0;i<count;i++){points[i*3]=((i*37)%83)-41;points[i*3+1]=1+(i*17%180)/10;points[i*3+2]=((i*53)%79)-39;}
  rainGeometry=new THREE.BufferGeometry();rainGeometry.setAttribute('position',new THREE.BufferAttribute(points,3));rainMaterial=new THREE.PointsMaterial({color:0xb9ced3,size:.055,transparent:true,opacity:.55,depthWrite:false});rain=new THREE.Points(rainGeometry,rainMaterial);rain.frustumCulled=false;root.add(rain);
  const wet=meshes.special('world-puddle',{color:0x6d8a94,metalness:.65,roughness:.14,transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const spots=sceneId==='osaka'?[[-7,4],[-8,15],[7,5],[9,21]]:[[-1,15],[2,27],[-2,-8],[1,-18],[-1,1],[2,6]];
  if(localTraffic||!meshes.setChannel)for(const [x,z]of spots){const mesh=meshes.custom(root,new THREE.CircleGeometry(1,24),wet);mesh.position.set(x,worldFloorHeight(sceneId,{x,z})+.014,z);mesh.rotation.x=-Math.PI/2;mesh.scale.set(1.1,.45,1);mesh.castShadow=false;puddles.push(mesh);}
  if(localTraffic&&sceneId==='outdoors'&&city!=='madrid')for(const side of [-1,1]){
   const car=new THREE.Group();root.add(car);car.position.set(side*1.9,.03,side<0?30:7);car.rotation.y=side<0?Math.PI:0;
   meshes.shape(car,'box',city==='new-york'?0xd8b13c:side<0?0xa89e87:0x537078,[0,.43,0],[1.4,.6,2.6]);meshes.shape(car,'box',0x2d4953,[0,.92,-.1],[1.2,.55,1.4]);
   for(const x of [-.68,.68])for(const z of [-.82,.82])meshes.shape(car,'sphere',0x263236,[x,.24,z],[.16,.24,.24]);
   for(const x of [-.45,.45])meshes.shape(car,'box',0xe8ddba,[x,.48,1.32],[.3,.14,.03],true);
   const paints=new Set();car.traverse(o=>{if(o.isMesh){const source=o.material;o.material=meshes.special('traffic-'+side+'-'+source.uuid,{color:source.color,emissive:source.emissive||0,emissiveIntensity:source.emissiveIntensity||0,roughness:.5,transparent:true,opacity:1});o.castShadow=false;paints.add(o.material);}});meshes.batch(car);vehicles.push({root:car,side,speed:0,paints});
  }
 }
 return {root,update(dt,time,{weather='auto',time:clock='auto',reduced=false,fps=30,position={x:0,z:0},companion=position,events=[],localHour=null}={}){
  if(disposed)return;const wet=worldWeather(weather,clock,new Date(),localHour)==='rain';
  if(rain){if(!localTraffic)rain.position.set(position.x,0,position.z);rain.visible=wet&&!reduced;rainGeometry.setDrawRange(0,low||fps>0&&fps<20?80:240);if(rain.visible){const p=rainGeometry.attributes.position;for(let i=0;i<p.count;i++){let y=p.getY(i)-dt*8;if(y<.3)y=18;p.setY(i,y);}p.needsUpdate=true;}puddles.forEach(p=>p.visible=wet);}
  for(const car of vehicles){
   let gap=100;for(const p of [position,companion]){const ahead=(p.z-car.root.position.z)*car.side;if(Math.abs(p.x-car.root.position.x)<2.5&&ahead> -1)gap=Math.min(gap,Math.max(0,ahead));}
   const desired=reduced?0:Math.min(4.2,Math.max(0,(gap-3)*1.6));car.speed+=(desired-car.speed)*(1-Math.exp(-dt*3));if(!reduced)car.root.position.z+=Math.min(car.speed*dt,Math.max(0,gap-2.8))*car.side;
   if(car.root.position.z>33)car.root.position.z=5;if(car.root.position.z<5)car.root.position.z=33;const fade=Math.max(0,Math.min(1,(car.root.position.z-5)/2,(33-car.root.position.z)/2));car.paints.forEach(m=>m.opacity=fade);
  }
  root.userData.weather=wet?'rain':'clear';root.userData.traffic=vehicles.length;
 },dispose(){if(disposed)return;disposed=true;rainGeometry?.dispose();rainMaterial?.dispose();root.removeFromParent();}};
}
