import {coachPanels,coachFinish,coachContact} from './continuum-world-coach-panels.mjs';
import {cabinRiders,serviceTailLamp} from './continuum-world-cabin-riders.mjs';
import * as THREE from 'three';
import {makeLisboaTram} from './continuum-world-lisboa-tram.mjs';

// Fictional services. Liveries and destination blinds belong to their own
// district, so they remain legible without a brand logo or a floating HUD.
const liveries={
  tokyo:      [0xe6e5d5,0x287459,'渋12　駅前循環'],
  osaka:      [0xf2eee1,0x1b8c90,'なんば　道頓堀'],
  'new-york': [0xdcdfe0,0x23598c,'M5 · FIFTH AV'],
  london:     [0xb92d27,0x6d2023,'24 · RIVERSIDE'],
  madrid:     [0x286d9b,0xc6e5ef,'46 · GRAN VÍA'],
  barcelona:  [0xe0dfdf,0xb73129,'V19 · EIXAMPLE'],
  'sao-paulo':[0xced8d7,0x227a70,'875 · PAULISTA'],
  lisboa:     [0xe6b421,0x6b4835,'28 · CENTRO'],
};

export const busAxles=Object.freeze({front:1.08,rear:2.15});

export function makeCityVehicle(meshes,city){
  const root=new THREE.Group(),double=city.id==='london',tram=city.id==='lisboa';
  const [color,stripe,title]=liveries[city.id];
  const boarding=['tokyo','osaka','london'].includes(city.id)?1:-1; // +Z nose, +X left
  root.name=double?'London double decker':city.id+' · local bus';
  root.userData.movingActor=true;
  const b=(m,p,s,parent=root)=>meshes.shape(parent,'box',m,p,s);
  const {paint,glass}=coachFinish(meshes,city.id,color);
  const cream=meshes.special('local-vehicle-cream',{color:0xe6decc,roughness:.5});
  const dark=meshes.special('local-vehicle-cabin',{color:0x293735,roughness:.85});
  const trim=meshes.surface('metal',2,0x777f7b),seat=0x455770;
  const frontLamp=meshes.special('service-headlamp',{color:0xf6efcf,emissive:0xffe1ad,emissiveIntensity:.15});
  frontLamp.userData.tokyoNight={day:.15,night:1.3};
  if(tram)return makeLisboaTram(meshes,{paint,cream,dark,glass,trim,frontLamp,title});
  const tail=serviceTailLamp(meshes,root);
  const panels=coachPanels(meshes,root,city.id,color,stripe,title);
  const height=double?4.10:2.94;
  b(dark,[0,.425,0],[2.25,.15,6.7]);
  // The open door reveals a recessed vestibule, not a painted wall.
  const spans=(side,length)=>side===boarding?[[-length/2,1.54],[2.68,length/2]]:[[-length/2,length/2]];
  b(dark,[-boarding*.19,.63,0],[1.91,.30,6.96]);
  b(paint,[-boarding*1.105,.89,0],[.08,.806,6.96]);
  for(const [a,z] of spans(boarding,6.96))b(paint,[boarding*1.105,.89,(a+z)/2],[.08,.806,z-a]);
  function band(side,mat,x,y,h,length){
    for(const [a,z] of spans(side,length)){
      const strip=meshes.shape(root,'plane',mat,[side*x,y,(a+z)/2],[z-a,h,1]);
      strip.rotation.y=side*Math.PI/2;
    }
  }
  if(double)b(dark,[0,2.72,0],[2.32,.12,6.97]);

  // Transparent glazing looks through to the opposite street, seats, seated
  // figures and the driver's cabin. Nobody stands in the boarding doorway.
  const seats=[];
  for(const side of [-1,1]){
    b(dark,[side*.71,.927,side===boarding?-1.01:-.39],[.24,.34,side===boarding?4.06:5.22]);
    for(const z of [-3.46,-2.23,-.99,.25,1.49,2.73,3.46]){
      b(dark,[side*1.16,1.94,z],[.085,1.3,.074]);
      if(double)b(paint,[side*1.16,3.45,z],[.085,1.05,.074]);
    }
    for(const [i,z] of [-2.845,-1.61,-.37,.87,2.11,3.095].entries()){
      const entry=side===boarding&&i===4;
      const span=i===5?.655:1.16;
      if(!entry)b(glass,[side*1.176,1.94,z],[.025,1.14,span]);
      if(double)b(glass,[side*1.176,3.45,z],[.025,.91,span]);
      for(const y of (double?[1.14,2.825]:[1.14])){
        if(i>4||(entry&&y<2))continue;
        const x=side*.71;
        b(seat,[x,y,z],[.58,.18,.58]);b(seat,[x,y+.25,z-.26],[.58,.57,.12]);
        if((i===0&&side===1)||(i===2&&side===-1)||(i===4&&side===-boarding&&y<2)){
          seats.push({x,y:y+.065,z,driver:i===4});
        }
      }
    }
    band(side,dark,1.18,1.31,.08,6.97);
    for(const [a,z] of spans(side,6.94))panels.side(side,a,z);
    band(side,trim,1.1835,.63,.043,6.93);
    b(paint,[side*1.16,2.64,0],[.12,.22,7]);
    for(const z of [-3.18,-1.29,.25,3.14])b(0xe5a54a,[side*1.19,.61,z],[.035,.068,.15]);
    if(double){b(paint,[side*1.16,2.86,0],[.12,.23,7]);b(paint,[side*1.16,4.015,0],[.12,.14,7]);}
  }
  for(const end of [-1,1]){
    b(paint,[0,.895,end*3.48],[2.35,.89,.16]);
    b(glass,[0,1.94,end*3.49],[2.23,1.18,.035]);
    b(paint,[0,2.66,end*3.49],[2.37,.29,.12]);
    b(trim,[0,.55,end*3.6],[2.25,.13,.13]);b(dark,[0,.95,end*3.575],[.70,.26,.025]);
    b(cream,[0,.945,end*3.598],[.50,.135,.016]);
    panels.face(end);
    for(const x of [-.83,.83]){
      const lamp=meshes.shape(root,'cylinder',end===1?frontLamp:tail.material,[x,.88,end*3.58],[.115,.07,.115]);
      lamp.rotation.x=Math.PI/2;
      b(0xe5a54a,[x,1.14,end*3.58],[.3,.056,.052]);
    }
    if(double){b(glass,[0,3.45,end*3.49],[2.22,.91,.035]);b(paint,[0,2.87,end*3.49],[2.36,.22,.13]);}
  }
  const roof=meshes.custom(root,new THREE.CylinderGeometry(1.19,1.19,7.05,20,1,false,-Math.PI/2,Math.PI)
      .rotateX(-Math.PI/2).scale(1,.2,1),paint);
  roof.position.y=height-.08;
  b(paint,[0,height-.08,0],[2.38,.13,7.05]);
  if(!double){
    b(trim,[0,height+.17,-.45],[1.62,.28,3.42]);
    for(let i=0;i<9;i++)b(dark,[0,height+.317,-1.87+i*.32],[1.33,.025,.069]);
  }
  for(const x of [-1.29,1.29]){
    b(trim,[x,2.45,3.45],[.30,.05,.06]);b(dark,[x,2.276,3.50],[.16,.36,.08]);
  }
  for(const x of [-.55,.55]){
    const blade=b(dark,[x,1.58,3.525],[.81,.032,.028]);blade.rotation.z=.19;
  }
  const boardY=double?2.755:2.687;
  b(dark,[0,boardY,3.575],[2.12,.334,.054]);
  meshes.sign(root,title,[0,boardY,3.615],2.01,'#142021','#ffdb8a',{height:.296});
  const wheels=[];
  for(const side of [-1,1])for(const z of [-busAxles.rear,busAxles.front]){
    wheels.push(panels.wheel(side,z));
  }
  b(dark,[boarding*.47,.643,2.11],[.61,.286,1.135]);
  b(0xe5a54a,[boarding*.778,.764,2.11],[.022,.048,1.10]);
  b(trim,[boarding*.642,1.69,1.604],[.045,1.81,.045]);
  b(trim,[boarding*1.197,.49,2.11],[.092,.066,1.15]);
  const doors=[];
  for(const half of [-1,1]){
    const g=new THREE.Group();g.name='Service door';root.add(g);
    g.position.set(boarding*1.218,1.504,2.11+half*.275);
    panels.door(g);
    b(glass,[0,.416,0],[.025,1.112,.54],g);
    b(dark,[0,0,-half*.258],[.039,1.94,.031],g);
    g.traverse(o=>{o.userData.worldBatch=false;});
    doors.push({g,half});
  }
  cabinRiders(meshes,root,seats);
  coachContact(meshes,root,[-busAxles.rear,busAxles.front]);
  // Keep the following contact under the wheels, out of the cached sunlight.
  // No opacity ramp: the route itself is continuous, including at its seam.
  root.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  meshes.batch(root);
  root.traverse(o=>{o.userData.worldBatch=false;});
  return {root,update(dt,time,reduced,pose,travel=0){
    if(reduced||!pose)return;
    tail.update(dt,pose);
    root.position.set(pose.x,pose.y,pose.z);
    root.rotation.y=pose.yaw+Math.PI;
    for(const wheel of wheels)wheel.rotateY(-travel/.39);
    const opening=Math.max(0,Math.min(1,(3.2-pose.dwell)/.48,pose.dwell/.48));
    for(const {g,half} of doors)g.position.z=2.11+half*(.275+.495*opening);
  }};
}
