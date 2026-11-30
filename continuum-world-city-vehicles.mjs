import * as THREE from 'three';
// Hollow cabins, separate glazing and transverse wheels replace the solid boxes.
export function makeCityVehicle(meshes,city){
 const root=new THREE.Group(),bus=city.id==='london',wheels=[];
 root.name=bus?'London double decker':'Lisboa electric tram';
 const b=(m,p,s)=>meshes.shape(root,'box',m,p,s),paint=meshes.special('local-vehicle-paint-'+city.id,{color:bus?0xb92d27:0xd8aa35,roughness:.35,metalness:.28}),cream=meshes.special('local-vehicle-cream',{color:0xe6decc,roughness:.5}),dark=meshes.special('local-vehicle-cabin',{color:0x293735,roughness:.85}),glass=meshes.special('local-vehicle-glass',{color:0x85a7b1,transparent:true,opacity:.36,depthWrite:false,roughness:.14,metalness:.3}),trim=meshes.surface('metal',2,0x777f7b),seat=bus?0x5d4d66:0x896142;
 const h=bus?4.05:3.15;
 b(dark,[0,.5,0],[2.25,.15,6.7]);b(paint,[0,1.03,0],[2.32,.76,6.95]);
 // Window openings have no painted solid behind them.
 for(const side of[-1,1]){
  for(const z of[-3.4,-2.15,-.9,.35,1.6,2.85]){
   b(bus?paint:cream,[side*1.16,1.98,z],[.09,1.28,.085]);
   if(bus)b(paint,[side*1.16,3.43,z],[.09,1.03,.085]);
  }
  for(const z of[-2.78,-1.53,-.28,.97,2.22]){
   b(glass,[side*1.175,1.98,z],[.025,1.04,1.13]);
   if(bus)b(glass,[side*1.175,3.44,z],[.025,.83,1.13]);
   for(const y of(bus?[1.15,2.75]:[1.15])){b(seat,[side*.7,y,z],[.58,.2,.62]);b(seat,[side*.7,y+.27,z-.26],[.58,.65,.12]);}
  }
  b(bus?paint:cream,[side*1.16,2.62,0],[.12,.2,7]);
  if(bus){b(paint,[side*1.16,2.88,0],[.12,.23,7]);b(paint,[side*1.16,3.98,0],[.12,.15,7]);}
 }
 for(const end of[-1,1]){
  b(paint,[0,1.02,end*3.48],[2.33,.77,.16]);
  b(glass,[0,1.98,end*3.49],[2.12,1.06,.035]);b(bus?paint:cream,[0,2.62,end*3.49],[2.36,.21,.12]);
  b(trim,[0,.63,end*3.6],[2.25,.13,.13]);b(dark,[0,1.13,end*3.575],[.7,.26,.025]);
  for(const x of[-.83,.83]){const lamp=meshes.shape(root,'cylinder',end===1?0xf8e5ae:0xb74937,[x,.96,end*3.58],[.12,.07,.12]);lamp.rotation.x=Math.PI/2;}
  if(bus){b(glass,[0,3.44,end*3.49],[2.12,.84,.035]);b(paint,[0,2.92,end*3.49],[2.36,.34,.13]);}
 }
 // Rounded barrel roof with a shallow arch instead of another cuboid.
 const roof=meshes.custom(root,new THREE.CylinderGeometry(1.19,1.19,7.05,20,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2).scale(1,.2,1),bus?paint:cream);
 roof.position.y=h-.08;
 b(bus?paint:cream,[0,h-.08,0],[2.38,.13,7.05]);
 for(const side of[-1,1])for(const z of[-2.15,2.1]){
  const tire=meshes.shape(root,'cylinder',0x262a29,[side*1.15,.48,z],[.39,.24,.39]);tire.rotation.z=Math.PI/2;tire.userData.worldBatch=false;wheels.push(tire);
  const rim=meshes.shape(root,'cylinder',trim,[side*1.285,.48,z],[.22,.025,.22]);rim.rotation.z=Math.PI/2;
 }
 if(bus){
  // Passenger door, mirror arms, driver screen and a restrained destination box.
  b(dark,[-1.185,1.48,2.64],[.035,1.75,.85]);for(const z of[2.43,2.85])b(glass,[-1.21,1.72,z],[.025,1.2,.34]);
  for(const x of[-1.35,1.35]){b(trim,[x,2.5,3.5],[.35,.06,.06]);b(dark,[x,2.3,3.52],[.18,.38,.1]);}
  meshes.sign(root,'24 · RIVERSIDE',[0,2.88,3.58],1.96,'#172623','#eee8cf',{height:.27});
 }else{
  const pole=b(trim,[0,4.4,-.55],[.055,3.3,.055]);pole.rotation.x=.38;
  for(const x of[-.6,.6])b(0x8d6945,[x,.79,3.6],[.8,.09,.3]);
  meshes.sign(root,'28 · CENTRO',[0,2.7,3.58],1.8,'#253a32','#eee3bb',{height:.3});
 }
 // Architecture shadows are cached. Moving vehicles use a following contact
 // shadow instead of baking their first position into that static shadow map.
 const contact=meshes.contact(root,0,0,2.4,6.9);contact.position.y=.112;
 const paints=new Map();root.traverse(o=>{if(o.isMesh){o.castShadow=false;const source=o.material;
  const m=meshes.special('vehicle-fade-'+city.id+'-'+source.uuid,{color:source.color,map:source.map||null,roughness:source.roughness??.6,metalness:source.metalness??0,transparent:true,opacity:source.opacity??1,depthWrite:source.depthWrite});
  o.material=m;paints.set(m,source.opacity??1);
 }});meshes.batch(root);root.traverse(o=>{o.userData.worldBatch=false;});root.position.x=30;
 return {root,update(dt,time,reduced){if(!reduced){root.position.z=-35+(time*1.1%70);for(const wheel of wheels)wheel.rotateY(-dt*1.1/.39);}
  const fade=Math.max(0,Math.min(1,(root.position.z+35)/4,(35-root.position.z)/4));for(const[m,opacity]of paints)m.opacity=opacity*fade;
 }};
}
