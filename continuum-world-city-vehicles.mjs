import * as THREE from 'three';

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
  lisboa:     [0xd8aa35,0x6b4835,'28 · CENTRO'],
};

export function makeCityVehicle(meshes,city){
  const root=new THREE.Group(),double=city.id==='london',tram=city.id==='lisboa';
  const [color,stripe,title]=liveries[city.id];
  const boarding=['tokyo','osaka','london'].includes(city.id)?1:-1; // +Z nose, +X left
  root.name=double?'London double decker':tram?'Lisboa electric tram':city.id+' · local bus';
  root.userData.movingActor=true;
  const b=(m,p,s,parent=root)=>meshes.shape(parent,'box',m,p,s);
  const paint=meshes.special('local-vehicle-paint-'+city.id,{color,roughness:.32,metalness:.31});
  const cream=meshes.special('local-vehicle-cream',{color:0xe6decc,roughness:.5});
  const dark=meshes.special('local-vehicle-cabin',{color:0x293735,roughness:.85});
  const glass=meshes.special('local-vehicle-glass',{color:0x85a7b1,transparent:true,opacity:.36,depthWrite:false,roughness:.14,metalness:.3});
  const trim=meshes.surface('metal',2,0x777f7b),seat=tram?0x896142:0x455770;
  const frontLamp=meshes.special('service-headlamp',{color:0xf6efcf,emissive:0xffe1ad,emissiveIntensity:.15});
  frontLamp.userData.tokyoNight={day:.15,night:1.3};
  const height=double?4.10:tram?3.09:2.94;
  const roofPaint=tram?cream:paint;
  b(dark,[0,.425,0],[2.25,.15,6.7]);
  b(paint,[0,.89,0],[2.29,.806,6.96]);
  b(dark,[0,1.31,0],[2.36,.08,6.97]);
  if(double)b(dark,[0,2.72,0],[2.32,.12,6.97]);

  // Transparent glazing looks through to the opposite street, seats, seated
  // figures and the driver's cabin. Nobody stands in the boarding doorway.
  const passengers=({x,y,z},j)=>{
    b(j%2?seat:stripe,[x,y+.28,z],[.38,.51,.30]);
    meshes.shape(root,'sphere',j%2?0xa67354:0xd6a37d,[x,y+.65,z+.03],[.13,.162,.128]);
    meshes.shape(root,'hair',dark,[x,y+.71,z+.02],[.137,.129,.135]);
  };
  for(const side of [-1,1]){
    for(const z of [-3.46,-2.23,-.99,.25,1.49,2.73,3.46]){
      if(!(side===boarding&&z===2.73))b(tram?cream:dark,[side*1.16,1.94,z],[.085,1.3,.074]);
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
          passengers({x,y,z},i+(side===1?1:0));
        }
      }
    }
    b(stripe,[side*1.157,.90,0],[.036,.32,6.94]);
    b(trim,[side*1.162,.63,0],[.043,.043,6.93]);
    b(roofPaint,[side*1.16,2.64,0],[.12,.22,7]);
    for(const z of [-3.18,-1.29,.25,3.14])b(0xe5a54a,[side*1.19,.61,z],[.035,.068,.15]);
    if(double){b(paint,[side*1.16,2.86,0],[.12,.23,7]);b(paint,[side*1.16,4.015,0],[.12,.14,7]);}
    if(tram)for(let i=0;i<16;i++)b(stripe,[side*1.177,1.126,-3.26+i*.42],[.024,.13,.027]);
  }
  for(const end of [-1,1]){
    b(paint,[0,.895,end*3.48],[2.35,.89,.16]);
    b(glass,[0,1.94,end*3.49],[2.23,1.18,.035]);
    b(roofPaint,[0,2.66,end*3.49],[2.37,.29,.12]);
    b(trim,[0,.55,end*3.6],[2.25,.13,.13]);b(dark,[0,.95,end*3.575],[.70,.26,.025]);
    b(cream,[0,.945,end*3.598],[.50,.135,.016]);
    for(const x of [-.83,.83]){
      const lamp=meshes.shape(root,'cylinder',end===1?frontLamp:0xb74937,[x,.88,end*3.58],[.115,.07,.115]);
      lamp.rotation.x=Math.PI/2;
      b(0xe5a54a,[x,1.14,end*3.58],[.3,.056,.052]);
    }
    if(double){b(glass,[0,3.45,end*3.49],[2.22,.91,.035]);b(paint,[0,2.87,end*3.49],[2.36,.22,.13]);}
  }
  const roof=meshes.custom(root,new THREE.CylinderGeometry(1.19,1.19,7.05,20,1,false,-Math.PI/2,Math.PI)
      .rotateX(-Math.PI/2).scale(1,.2,1),roofPaint);
  roof.position.y=height-.08;
  b(roofPaint,[0,height-.08,0],[2.38,.13,7.05]);
  if(!tram&&!double){
    b(trim,[0,height+.17,-.45],[1.62,.28,3.42]);
    for(let i=0;i<9;i++)b(dark,[0,height+.317,-1.87+i*.32],[1.33,.025,.069]);
  }
  if(tram){
    const pole=b(trim,[0,4.4,-.55],[.055,3.3,.055]);pole.rotation.x=.38;
    b(trim,[0,5.93,.063],[.79,.052,.06]);
    for(const x of [-.6,.6])b(0x8d6945,[x,.76,3.6],[.8,.09,.3]);
    b(cream,[0,1.94,3.51],[.054,1.16,.04]);
  }else{
    for(const x of [-1.29,1.29]){
      b(trim,[x,2.45,3.45],[.30,.05,.06]);b(dark,[x,2.276,3.50],[.16,.36,.08]);
    }
  }
  for(const x of [-.55,.55]){
    const blade=b(dark,[x,1.58,3.525],[.81,.032,.028]);blade.rotation.z=.19;
  }
  const boardY=double?2.755:2.687;
  b(dark,[0,boardY,3.575],[2.12,.334,.054]);
  meshes.sign(root,title,[0,boardY,3.615],2.01,'#142021','#ffdb8a',{height:.296});
  const wheels=[];
  for(const side of [-1,1])for(const z of [-2.15,2.1]){
    const tire=meshes.shape(root,'cylinder',0x23282a,[side*1.15,.39,z],[.39,.24,.39]);
    tire.rotation.z=Math.PI/2;tire.userData.worldBatch=false;wheels.push(tire);
    const rim=meshes.shape(root,'cylinder',trim,[side*1.285,.39,z],[.235,.025,.235]);rim.rotation.z=Math.PI/2;
    const hub=meshes.shape(root,'cylinder',dark,[side*1.313,.39,z],[.096,.026,.096]);hub.rotation.z=Math.PI/2;
  }
  b(dark,[boarding*1.183,1.487,2.11],[.042,2.08,1.14]);
  b(trim,[boarding*1.197,.49,2.11],[.092,.066,1.15]);
  const doors=[];
  for(const half of [-1,1]){
    const g=new THREE.Group();g.name='Service door';root.add(g);
    g.position.set(boarding*1.218,1.504,2.11+half*.275);
    b(stripe,[0,0,0],[.036,1.94,.54],g);
    b(glass,[boarding*.024,.247,0],[.025,1.285,.451],g);
    b(dark,[boarding*.025,-.652,0],[.02,.105,.35],g);
    g.traverse(o=>{o.userData.worldBatch=false;});
    doors.push({g,half});
  }
  const contact=meshes.contact(root,0,0,2.98,7.8);contact.position.y=.012;
  // Keep the following contact under the wheels, out of the cached sunlight.
  // No opacity ramp: the route itself is continuous, including at its seam.
  root.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  meshes.batch(root);
  root.traverse(o=>{o.userData.worldBatch=false;});
  return {root,update(dt,time,reduced,pose,travel=0){
    if(reduced||!pose)return;
    root.position.set(pose.x,pose.y,pose.z);
    root.rotation.y=pose.yaw+Math.PI;
    for(const wheel of wheels)wheel.rotateY(-travel/.39);
    const opening=Math.max(0,Math.min(1,(3.2-pose.dwell)/.48,pose.dwell/.48));
    for(const {g,half} of doors)g.position.z=2.11+half*(.275+.495*opening);
  }};
}
