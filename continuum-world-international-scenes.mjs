import * as en from './continuum-world-city-en.mjs';
import * as es from './continuum-world-city-es.mjs';
import * as pt from './continuum-world-city-pt.mjs';

const profiles={
 'new-york':[1.27,[0xaf7867,0xd8cab5,0xc8cfd5],[0xefbc62,0xda6d4d,0xaacffa]],
 london:[.61,[0xb77357,0xf3e4cf,0xb6b1a9],[0xffd39b,0xd8ae75,0x95b5cb]],
 madrid:[.53,[0xf6cc99,0xd9a177,0xe6d5c5],[0xffcd73,0xf9e6b2,0xc68d65]],
 barcelona:[.57,[0xe4c5a6,0xe2ab85,0xd6c4a8],[0xfaa077,0xe9d695,0x8dc6cd]],
 'sao-paulo':[1.18,[0xc5c9bc,0xe0d7c7,0xb8d1cd],[0xa6d9c0,0xe3b970,0xf3cc9a]],
 lisboa:[.43,[0xffcf81,0xf0b5a5,0xa5cadb],[0xf2bf67,0x9dddec,0xffc994]],
};
import {makeBackgroundBuilding} from './continuum-world-background-buildings.mjs';
import {makeCityVehicle} from './continuum-world-city-vehicles.mjs';
import * as THREE from 'three';
import {makeStreetTree} from './continuum-world-street-art.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {cityDesigns} from './continuum-world-city-design.mjs';
import {cityCraft,makeCityBuilding} from './continuum-world-city-craft.mjs';
import {makeCityInterior} from './continuum-world-city-interiors.mjs';
import {makeDistrictLandmarks} from './continuum-world-district-landmarks.mjs';
import {stationLayout} from './continuum-world-station-layout.mjs';
function landmark(root,meshes,city){
 const {shape,surface,sign}=meshes,b=(m,p,s)=>shape(root,'box',m,p,s),stone=surface('stone',5,0xb9ae96),metal=surface('metal',3,0x4c616a);
 if(city.id==='new-york'){
  const x=-28,z=-55;for(const [base,height,width,depth]of[[0,31,18,14],[31,13,13,10],[44,14,8,7]])makeBackgroundBuilding(meshes,root,{x,z,base,height,width,depth,city:city.id,color:0xb9ae96});b(metal,[x,66,z],[.5,18,.5]);
 }else if(city.id==='london'){
  b(stone,[-33,15,-25],[6,30,6]);for(const y of [4,10,16,23])b(0x596668,[-33,y,-21.92],[3.7,2.4,.05]);
  const clock=shape(root,'cylinder',0xe7dfbd,[-33,29,-21.84],[2.1,.09,2.1]);clock.rotation.x=Math.PI/2;b(0x263a3d,[-33,29.55,-21.72],[.08,1.2,.06]);const hand=b(0x263a3d,[-32.55,28.9,-21.7],[.95,.08,.06]);hand.rotation.z=-.2;
  shape(root,'cone',0x536861,[-33,36,-25],[4,9,4]);
  for(const side of [-1,1]){b(stone,[side*13,11,35],[4,22,5]);shape(root,'cone',0x58616a,[side*13,25,35],[3,6,3]);}b(metal,[0,5,35],[32,.6,5]);
 }else if(city.id==='madrid'){
  b(surface('concrete',6,0xb97c5d),[-27,11,-51],[30,22,10]);for(const x of [-39,-33,-27,-21,-15])for(const y of [3,8,13,18])b(0x344c53,[x,y,-45.94],[1.8,2.5,.07]);
  b(stone,[-27,26,-51],[6,9,6]);shape(root,'cone',0x6b6861,[-27,33,-51],[4,6,4]);
  const clock=shape(root,'cylinder',0xe4d7b7,[-27,27,-47.9],[1.5,.08,1.5]);clock.rotation.x=Math.PI/2;
 }else if(city.id==='barcelona'){
  for(const [i,x]of[-36,-31,-26,-21].entries()){const h=25+(i%2)*9;shape(root,'cylinder',stone,[x,h/2,-38],[1.6,h,1.6]);shape(root,'cone',0xb8ab8d,[x,h+4,-38],[1.9,8,1.9]);for(let y=5;y<h;y+=4)b(0x45595e,[x,y,-36.42],[.8,1.6,.06]);}
  for(const x of [-24,24]){const arch=meshes.custom(root,new THREE.TorusGeometry(2.5,.3,6,24,Math.PI),stone);arch.position.set(x,7,28);}
 }else if(city.id==='sao-paulo'){
  b(0xb32c2a,[-27,10,-52],[32,1.1,1.4]);for(const x of [-41.5,-12.5])b(0xb32c2a,[x,5,-52],[1.1,10,1.4]);b(0x405860,[-27,7.4,-52],[29,5,11]);
  for(let i=0;i<7;i++){const x=-47+i*14,h=26+(i%4)*11;makeBackgroundBuilding(meshes,root,{x,z:-70,width:10,depth:12,height:h,city:city.id,color:city.palette[i%3]});}
 }else if(city.id==='lisboa'){
  for(const side of [-1,1])b(0x9b5140,[side*16,14,36],[1.1,28,1.1]);b(0x9b5140,[0,8,36],[45,.45,3.5]);for(let x=-20;x<=20;x+=2){const cable=b(0x9b5140,[x,15-Math.cos(x/22)*5,36],[.045,10,.045]);}
  shape(root,'cylinder',stone,[-30,16,-30],[.4,32,.4]);shape(root,'box',0xe5d8b0,[-30,35,-30],[2,6,1.2]);
 }
 root.userData.landmark=city.id;
}
function movingCityTransport(root,meshes,city){
 if(!['london','lisboa'].includes(city.id))return;
 meshes.shape(root,'box',meshes.surface('asphalt',14,0x5f6d70),[30,.01,0],[6,.16,78]);
 if(city.id==='lisboa'){for(const x of [29.3,30.7])meshes.shape(root,'box',meshes.surface('metal',2,0x99a9a8),[x,.105,0],[.07,.03,76]);for(const z of [-28,-12,12,28])meshes.shape(root,'box',0x4c6264,[32.4,3,z],[.07,6,.07]);meshes.shape(root,'box',0x4c6264,[30,6,0],[.025,.025,76]);}
 const vehicle=makeCityVehicle(meshes,city);root.add(vehicle.root);
 root.userData.updateWorldCity=vehicle.update;
}
function palm(c,x,z){c.c(0x8c7958,[x,3,z],[.15,6,.15]);for(let n=0;n<8;n++){const a=n*Math.PI/4,leaf=c.ball(0x54764b,[x+Math.sin(a)*1.1,5.9,z+Math.cos(a)*1.1],[.3,.2,1.9]);leaf.rotation.y=a;leaf.rotation.z=.18;}}
function foreground(c,city,secondary){
 const {b,d,bar}=c;
 if(!secondary){
  if(city.id==='new-york'||city.id==='sao-paulo'){
   const road=c.meshes.surface('asphalt',[3,28],city.id==='new-york'?0x454a48:0x61675f);b(road,[0,-.005,11],[8,.06,46]);b(road,[0,.002,0],[78,.06,8]);
   for(const side of[-1,1]){for(let z=5;z<31;z+=5)b(city.id==='new-york'?0xdbb45c:0xe1ddc4,[side*.18,.035,z],[.07,.015,2]);for(let i=0;i<7;i++)b(0xe3e0cc,[-3+i,.043,side*6.6],[.5,.015,3]);}
   if(city.id==='new-york'){for(const x of[-7,7]){b(0xd2af42,[x,2.8,5],[.15,5.6,.15]);b(0xd2af42,[x,5.55,3.5],[.12,.12,3]);b(0x39443c,[x,5.2,2.1],[.5,1,.4]);}c.c(0x9f4937,[-7,.45,10],[.2,.8,.2]);b(0x9f4937,[-7,.75,10],[.7,.18,.2]);}
   else{for(const z of[8,19,29]){b(0x8e9a86,[6,.3,z],[1.6,.6,3.2]);palm(c,6,z);}for(const x of[-33,33])palm(c,x,6);}
  }else{
   // Madrid's primary district is a pedestrian plaza, not Tokyo's road cross.
   for(const x of[-4.1,4.1])b(d.trim,[x,.02,10],[.1,.04,43]);
   for(const side of[-1,1])for(const z of[9,17,26]){b(d.trim,[side*5.5,.42,z],[1,.84,1]);c.ball(0x526a43,[side*5.5,1.25,z],[.8,.8,.8]);}
   for(const x of[-32,32])for(const z of[-8,3,14,25]){c.arch(x,3.3,z,2.3,d.trim);for(const side of[-1,1])b(d.trim,[x+side*2.3,1.65,z],[.25,3.3,.25]);}
  }
  const basin=c.c(d.trim,[0,.35,-20.5],[2.7,.6,1.9]);basin.scale.z=1.9/2.7;
  if(city.id==='madrid'){c.c(0x497d81,[0,.68,-20.5],[2.45,.035,1.65]);c.c(d.trim,[0,1.3,-20.5],[.22,1.4,.22]);c.c(d.trim,[0,1.85,-20.5],[1,.16,1]);}
  else if(city.id==='sao-paulo'){for(const x of[-1.5,0,1.5])c.ball(0x536d44,[x,.85,-20.5],[.7,.6,.8]);}
  else{b(d.metal,[-5.8,2.3,-19.5],[.3,4,.3]);c.meshes.sign(c.root,'HUDSON',[-5.8,3.8,-19.3],3.2,'#2b4944');}
  for(const p of stationLayout.streetTrees)makeStreetTree(c.meshes,c.root,p.x,p.z,Math.abs(p.x));
  for(const p of stationLayout.shelters){b(d.metal,[p.x,1.35,p.z],[p.width,2.7,.12]);b(d.roof,[p.x,2.8,p.z],[p.width,.12,p.depth]);}
  // The established pocket-park interaction remains clear, with city-owned planting.
  b(c.floor,[19,-.02,16],[19,.1,17]);for(const x of[24,27])for(const z of[10,22])city.id==='sao-paulo'?palm(c,x,z):makeStreetTree(c.meshes,c.root,x,z,x+z);
  for(const side of[-1,1]){b(d.accent,[22,.47,16+side*2.2],[3.6,.12,.7]);for(const x of[20.5,23.5])b(d.metal,[x,.2,16+side*2.2],[.1,.4,.5]);}
 }else{
  // The old Osaka canal is removed. Blocked medians become planted courts;
  // the river is a broad skyline element beyond the river-side street.
  for(const z of[-14.5]){b(city.id==='barcelona'?0xb8b39b:d.trim,[0,.18,z],[8,.36,21]);for(const zz of[z-7,z,z+7]){if(city.id==='barcelona')makeStreetTree(c.meshes,c.root,0,zz,zz+50);else{b(0x577b51,[0,.46,zz],[6,.25,3]);for(const x of[-2,2])c.ball(0x617c53,[x,.8,zz],[.8,.5,1]);}}}
  if(city.id!=='barcelona'){
   const river=c.meshes.special('identity-river-'+city.id,{color:city.id==='london'?0x517b80:0x518e9d,roughness:.22,metalness:.4});b(river,[0,-.55,74],[170,.1,95]);
   for(let x=-38;x<=38;x+=1.4){if(Math.abs(x)<6)continue;b(d.metal,[x,.65,27],[.055,1.3,.055]);}for(const side of[-1,1])b(d.metal,[side*22.5,1.3,27],[33,.08,.08]);
   if(city.id==='lisboa'){for(const x of[-17,17])b(d.trim,[x,.3,24],[11,.48,3]);}
  }else{
   for(const side of[-1,1])for(const z of[-19,-7,7,19]){const wood=c.meshes.surface('wood',2,0x967c58);for(let n=0;n<5;n++)b(wood,[side*6-.4+n*.2,.51,z],[.15,.1,2.7]);for(const zz of[z-1,z+1])b(d.metal,[side*6,.28,zz],[.75,.46,.1]);for(let n=0;n<3;n++)b(wood,[side*6+side*.46,.76+n*.16,z],[.09,.12,2.7]);}
  }
 }
 for(const sideX of[-6,6])for(const z of secondary?[-5,9,21]:[-9,8,27]){const x=secondary&&z===-5?Math.sign(sideX)*9:sideX;b(d.metal,[x,2.7,z],[.075,5.4,.075]);if(city.id==='madrid'||city.id==='london'){b(d.metal,[x,5.2,z],[.6,.8,.6]);b(c.glow,[x,5.2,z],[.48,.62,.48]);c.meshes.shape(c.root,'cone',d.metal,[x,5.9,z],[.5,.5,.5]);}else b(c.glow,[x,5.4,z],[.65,.13,.45]);const lamp=new THREE.PointLight(0xffdba9,0,13,2);lamp.position.set(x,5,z);lamp.userData.worldLamp=true;lamp.userData.worldLampIntensity=35;lamp.userData.worldLampDistance=13;c.root.add(lamp);}
}
function skyline(c,city,secondary){
 const {b,d}=c;
 for(let i=0;i<11;i++){
  const x=-62+i*12,z=secondary?-110:-61;let h=city.id==='sao-paulo'?27+(i%4)*12:city.id==='new-york'?18+(i%4)*9:city.id==='barcelona'?15+(i%3)*4:11+(i%4)*2;
  const paint=city.id==='lisboa'?[0xe5c46d,0xd7c4af,0xd6ae91][i%3]:city.palette[i%3];makeBackgroundBuilding(c.meshes,c.root,{x,z,width:10,depth:10,height:h,city:city.id,color:paint});
  if(['london','lisboa','madrid'].includes(city.id))for(const side of[-1,1]){const roof=b(d.roof,[x,h+.9,z+side*2.5],[10.6,.15,5.3]);roof.rotation.x=side*.35;}
  if(city.id==='sao-paulo')for(let y=5;y<h;y+=5)b(d.trim,[x,y,z+5.12],[10.3,.22,.3]);
 }
}
export function makeInternationalCity(meshes,language,scene='outdoors'){
 const world=worldCatalog(language),city=world.city(scene),d=cityDesigns[city.id],root=new THREE.Group(),c=cityCraft(meshes,root,city),secondary=scene==='osaka';
 root.name=city.name+' · '+city.area;root.userData={worldCity:city.id,worldLanguage:language,cityDesign:d.revision,cityArchitecture:d.facade,cityFeatures:[...d.features],streetProgram:d.street};
 const waterfront=secondary&&city.id!=='barcelona';
 c.b(c.floor,[0,secondary?-.04:-.1,secondary?-43:-9.5],[100,.2,secondary?140:87]);
 if(!secondary)c.b(c.floor,[0,-.037,-20.5],[22,.2,15]);
 foreground(c,city,secondary);
 const places=world.locations.filter(p=>(p.district||'tokyo')===(secondary?'osaka':'tokyo')&&p.id!=='tokyo_park'&&p.model!==false);
 for(const p of places){const baseHeight=p.height||10,height=city.id==='new-york'?Math.max(12,baseHeight):city.id==='sao-paulo'?Math.max(16,baseHeight*1.3):city.id==='madrid'?Math.max(11,Math.min(19,baseHeight)):city.id==='lisboa'?Math.max(12,baseHeight):Math.max(13,baseHeight);const facade=p.id==='tokyo_station'?{...p,sign:world.locations.find(l=>l.id==='tokyo_station_hall').sign}:p;makeCityBuilding(meshes,root,{...facade,height},city);}
 skyline(c,city,secondary);if(secondary)makeDistrictLandmarks(root,meshes,city);else landmark(root,meshes,city);movingCityTransport(root,meshes,city);
 const details={en,es,pt}[language];
 const [height,palette,lights]=profiles[city.id];
 root.userData.streetProfile={addBoulevard:details.addBoulevard,pavement:language==="pt"?pt.pavement:null,core:places.map(p=>({x:p.x,z:p.z,width:p.rotation?p.depth:p.width,depth:p.rotation?p.width:p.depth,height:Math.min(14,p.height||10)})),district:city.id,tenants:details.tenants[city.id],height,finishes:[0xffffff,...palette],lights};
 if(secondary){
   c.b(c.floor,[0,-.06,30.5],[12,.2,7.02]);
   c.b(meshes.surface('asphalt',[3,18],0x77797a),[0,.064,21],[8,.012,34]);
   for(const side of[-1,1]){
     c.b(d.metal,[side*5.93,.65,29.6],[.12,1.3,9]);
     c.b(d.trim,[side*4.2,.09,21],[.16,.05,34]);
   }
 }
 details.addCityDetail({district:city.id,meshes,root,THREE});
 return meshes.batch(root);
}
export const makeInternationalInterior=makeCityInterior;
