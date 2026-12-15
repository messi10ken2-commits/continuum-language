import {occupiedGlass,shopPane} from './continuum-world-bays.mjs';
import {machiyaBayGeometry,riverRoofGeometry} from './tokyo-blender-assets.mjs';
import {makeBackgroundBuilding} from './continuum-world-background-buildings.mjs';
import * as THREE from 'three';
import {shopBuilding} from './continuum-world-scenes.mjs';
import {expansionLocations} from './continuum-world-districts.mjs';
import {makeDotonboriLandmarks} from './continuum-world-osaka-landmarks.mjs';
import {makeStreetTree} from './continuum-world-street-art.mjs';

// Akari Canal core. The new canal ward continues the same waterline from z=25.
// Same meshes, resource disposal, navigation, actors and lighting as Tokyo.
export function makeOsakaWorld(meshes){
 const root=new THREE.Group(),{shape,surface,sign,special}=meshes;
 root.name='Osaka · Akari Canal';
 const glass=occupiedGlass(meshes),bay=machiyaBayGeometry(THREE);
 const timber=special('osaka-timber-bays',{vertexColors:true,roughness:.67});
 // A riverside restaurant row at the end of the sightline. Keep its entire
 // footprint outside the playable bank; the street signs remain in front.
 const coping=surface('metal',2,0x445254);
 const riverRoof=riverRoofGeometry(THREE).clone();
 riverRoof.deleteAttribute('color');
 const rp=riverRoof.getAttribute('position'),uv=new Float32Array(rp.count*2);
 for(let i=0;i<rp.count;i++){uv[2*i]=rp.getX(i)+.5;uv[2*i+1]=rp.getZ(i)+.5;}
 riverRoof.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 for(const [i,x] of [-26.7,-17.7,-8.7].entries()){
  const height=[16,10,13][i],z=-26.5-i*.5;
  const front=new THREE.Group();root.add(front);front.position.set(x,0,z);
  shape(front,'box',coping,[0,height/2,-3],[8.82,height,6]);
  const roof=meshes.custom(front,riverRoof,coping);
  roof.userData.worldBatch=true;roof.receiveShadow=true;
  roof.position.set(0,height,-3);roof.scale.set(9,[.68,.36,1.01][i],6.5);
  for(let level=0;level<Math.floor(height/3);level++){
   const y=1.7+3*level;
   shape(front,'box',coping,[0,y-1.03,.1],[8.9,.12,.48]);
   for(let j=0;j<3;j++){
    const dx=(j-1)*2.8;
    shopPane(meshes,front,dx,y,(i+j+level)%8,glass,level?1+(level+i)%7:0);
    // Far bank uses silhouette-only eaves; reserve timber joinery for the walkable shops.
    if(level===0)shape(front,'box',coping,[dx,y+1,.21],[2.4,.12,.45]);
   }
  }
  for(const dx of [-3.9,3.9])shape(front,'box',coping,[dx,height*.5,.2],[.14,height,.24]);
  front.traverse(o=>{if(o.isMesh)o.castShadow=false;});
 }
 // The old z=62 backdrop was inside the new playable waterfront. The
 // background row now faces the original core only, and never plugs the canal.
 const pavement=surface('paving',24,0x8a9189);
 for(const side of [-1,1]){
  shape(root,'box',pavement,[side*26.5,-.22,-33],[45,.14,134]);
  shape(root,'box',pavement,[side*17,-.01,-2],[26,.14,54]);
 }
 for(let i=0;i<7;i++){
  if(i===3)continue;
  const x=-42+i*14,h=15+(i%3)*6;
  makeBackgroundBuilding(meshes,root,{x,z:-62,width:12,depth:10,height:h,city:'osaka',color:[0x9b9b90,0x919f9e,0xb2a18e][i%3]});
 }
 const water=special('osaka-water',{color:0x385e62,roughness:.29,metalness:.40});
 shape(root,'box',water,[0,-1.14,-37.5],[8,.08,125]);
 for(const side of [-1,1]){
  for(const direction of [-1,1]){
   shape(root,'box',surface('concrete',10,0x6e7772),[side*4.1,-.71,direction*14.5],[.2,1.76,21]);
   for(const y of [.58,1.1])shape(root,'box',0x354f53,[side*4.25,y,direction*14.5],[.05,.06,21]);
   for(let i=0;i<8;i++)shape(root,'box',0x354f53,[side*4.25,.55,direction*(4+i*3)],[.08,1.1,.08]);
  }
 }
 // Continue the canal off the north edge of the walkable district. From
 // Ebisu both retaining walls used to end in mid-air below the panel. Set
 // the distant bridge in a clear cross-street between the two restaurant
 // rows, with four stone landings and no building on the water.
 const distant=new THREE.Group();distant.name='North reach · outside promenade';
 root.add(distant);
 const pier=surface('concrete',10,0x6e7772),rail=surface('fabric',2,0x963e30);
 const b=(mat,x,y,z,w,h,d)=>shape(distant,'box',mat,[x,y,z],[w,h,d],mat===0xffd8a3);
 const cross=-42;
 b(pier,0,-.34,cross,12,.34,5);
 for(const s of [-1,1]){
  b(pier,s*4.15,-.83,-62.5,.3,1.35,75);
  for(const side of [-1,1]){
   const z=cross+side*2.42;
   b(pier,s*4.42,-.67,z,.81,1.6,.61);
   b(coping,s*4.42,.89,z,.13,2.07,.13);
   b(0xffd8a3,s*4.42,2.08,z,.44,.55,.39);
   b(coping,s*4.42,2.41,z,.62,.13,.52);
  }
  for(const y of [.15,.94])b(rail,0,y,cross+s*2.34,9,.14,.13);
  for(let i=-5;i<=5;i++)b(rail,i*.8,.39,cross+s*2.34,.092,1.19,.091);
  // Recessed west and east banks frame a real opening, not a wall across it.
  for(const [i,z] of [-47,-74].entries()){
   const floors=i?(s<0?7:10):(s<0?4:6),x=s*(8.6+i*1.6);
   const hall=new THREE.Group();hall.position.set(x,-.15,z);distant.add(hall);
   shape(hall,'box',i?pier:coping,[0,1.48*floors,-3.4],[7.8,2.96*floors,6.8]);
   for(let j=0;j<floors;j++){
    shape(hall,'box',coping,[0,j*2.96+.36,.125],[7.86,.16,.39]);
    for(let k=-1;k<=1;k++)
     shopPane(meshes,hall,k*2.47,j*2.96+1.74,(i+j+k+3)%8,glass,j?1+(j+i)%7:0);
   }
  }
 }
 distant.traverse(o=>{if(o.material===coping)o.castShadow=false;});
 // Ripples catch localized, broken neon reflections between the river banks.
 const wake=new THREE.BufferGeometry(),points=[],hues=[];
 for(const side of [-1,1]){
  const tint=new THREE.Color(side<0?0xffb481:0x70dbea);
  for(const anchor of [-17,-11,12,18])for(let j=0;j<17;j++){
   const k=Math.sin(23*j+anchor);
   const x=side*(3.74-j*.16),z=anchor+k*.34;
   const dx=(.077+k*.024)/2,dz=(.25+.87*(1-j/17)+k*.16)/2;
   for(const [u,v] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
    points.push(x+u*dx,-1.092,z+v*dz);hues.push(tint.r,tint.g,tint.b);
   }
  }
 }
 wake.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 wake.setAttribute('color',new THREE.Float32BufferAttribute(hues,3));
 wake.computeVertexNormals();
 const reflection=special('akari-wake',{vertexColors:true,transparent:true,opacity:.48,depthWrite:false});
 const strip=meshes.custom(root,wake,reflection);strip.castShadow=strip.receiveShadow=false;
 // Walkable bridge matches the gap in the canal collision volumes.
 shape(root,'box',surface('tile',6,0xc8bba2),[0,-.04,0],[8,.2,8]);
 for(const z of [-3.9,3.9]){
  shape(root,'box',0x616d6b,[0,1.08,z],[8,.09,.1]);
  shape(root,'box',0x616d6b,[0,.35,z],[8,.08,.08]);
  for(let x=-3.8;x<=4;x+=.4)shape(root,'box',0x616d6b,[x,.7,z],[.045,.74,.045]);
 }
 // Shared bank/deck top=.06; neither an overlapping paving slab nor a
 // retaining kerb crosses the bridge opening.
 for(const x of [-4.6,4.6])shape(root,'box',0x7f8981,[x,.015,0],[1,.07,7.7]);
 // Joint plates and a continuous band of directional paving lead into the
 // bridge, not into either shop. The eastern station entrance stays unobstructed.
 for(const side of [-1,1]){
  for(const end of [-1,1])shape(root,'box',0x616d6b,[side*4.05,.066,end*3.13],[.1,.012,1.39]);
  for(let i=0;i<6;i++){
   shape(root,'box',0xc09b63,[side*(4.6+i*.5),.068,2.83],[.47,.011,.47]);
   for(let k=-1;k<=1;k++)shape(root,'box',0x405353,[side*(4.6+i*.5),.078,2.83+k*.13],[.38,.012,.048]);
  }
 }
 // Small re-laid pavement bands at the bridge mouths.
 const repaired=surface('concrete',10,0x6e7772);
 for(const side of [-1,1]){
   for(const [offset,z,w,d] of [[5.5,-2.8,.47,1.85],[6.13,2.14,.31,1.35],[7.1,-.7,.6,.9]])
     shape(root,'box',repaired,[side*offset,.062,z],[w,.004,d]);
 }
 for(const p of expansionLocations.filter(l=>l.district==='osaka')){
  shopBuilding(meshes,root,p);
  // The canal sees the side elevations, not only the front door. Give those
  // elevations actual window bays, cornices and utility equipment too.
  const side=p.x<0?1:-1,g=new THREE.Group();g.position.set(p.x+side*p.width/2,0,p.z);g.rotation.y=side*Math.PI/2;root.add(g);
  for(const y of [2,5.6])for(const x of [-3,0,3]){
   shopPane(meshes,g,x,y,(x+3+(y>3?1:0))%8,glass);
   const trim=meshes.custom(g,bay,timber);trim.position.set(x,y,0);trim.castShadow=false;
   for(const dx of [-1,0,1])shape(g,'box',0xa2a495,[x+dx,y,.09],[.045,1.85,.06]);
   shape(g,'box',0xb3b3a1,[x,y-1,.15],[2.2,.1,.35]);
  }
  for(const x of [-4.7,4.7])shape(g,'cylinder',0x626f6c,[x,3.5,.15],[.04,7,.04]);
  sign(g,p.style==='station'?'東京行き ・ 新幹線':p.style==='food'?'たこ焼き ・ 大阪の味':'大阪みやげ ・ 商い',[0,7.3,.13],7,p.style==='food'?'#973c2b':'#34645d','#fff5df',{height:.7}).name='osaka-side-fascia';
 }
 // Lantern-lined covered arcade, red noren, upright original signage.
 for(const x of [-21,-17,-13,13,17,21]){
  const lantern=shape(root,'sphere',0xeebd7d,[x,2.75,-7.85],[.35,.35,.35],true);
  shape(root,'box',0x405353,[x,3.17,-7.85],[.025,.14,.025]);
  lantern.material.userData.tokyoNight={day:.1,night:.7};
  shape(root,'box',surface('fabric',1,0xa24a35),[x,2.7,-8.7],[1.7,.55,.035]);
 }
 const neon=meshes.canvasMaterial('osaka-night-signs',(ctx,size)=>{
  const labels=[['たこ','TAKOYAKI'],['大阪','OSAKA'],['商店','SHOPS'],['喫茶','COFFEE']];
  ctx.fillStyle='#192329';ctx.fillRect(0,0,size,size);
  labels.forEach(([label,sub],i)=>{const x=i*size/4,w=size/4;ctx.strokeStyle=['#ffd68a','#ff8eb3','#80d9db','#f2d2a5'][i];ctx.lineWidth=5;ctx.strokeRect(x+12,12,w-24,size-24);ctx.textAlign='center';ctx.fillStyle=ctx.strokeStyle;ctx.font='600 92px sans-serif';[...label].forEach((glyph,n)=>ctx.fillText(glyph,x+w/2,280+n*190));ctx.font='500 24px sans-serif';ctx.fillText(sub,x+w/2,size-65);});
 },{color:0xffffff,emissive:0xffffff,emissiveIntensity:.1,roughness:.5});
 neon.emissiveMap=neon.map;neon.userData.tokyoNight={day:.1,night:1.6};
 for(const side of [-1,1])for(const [index,z]of [-17,-11].entries()){
  const group=new THREE.Group();group.position.set(side*11.36,5.7,z);group.rotation.y=-side*Math.PI/2;root.add(group);
  shape(group,'box',surface('metal',1,0x354f53),[0,0,-.05],[1.1,3.6,.12]);
  const geometry=new THREE.PlaneGeometry(.95,3.4),uv=geometry.attributes.uv,tile=index+(side===1?2:0);for(let n=0;n<uv.count;n++)uv.setX(n,(tile+uv.getX(n))/4);
  const panel=meshes.custom(group,geometry,neon);panel.position.z=.025;
 }
 // A sheltered shop entrance reads as a small shotengai, with a clear aisle.
 shape(root,'box',surface('metal',1,0x647b76),[17,3.28,-8],[11.8,.15,1.8]);
 for(const x of [11.2,22.8])shape(root,'box',surface('metal',1,0x647b76),[x,1.64,-8],[.12,3.28,.12]);
 sign(root,'戎橋 / EBISUBASHI',[0,.7,-3.82],2.8,'#56635c');
 sign(root,'商店街',[17,5.8,-7.9],4,'#724c37');
 makeDotonboriLandmarks(root,meshes);
 for(const x of [-23,23])for(const z of [6,18])makeStreetTree(meshes,root,x,z,Math.abs(x+z));
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const z=-27+i*11,x=side*35,h=12+(i%3)*5;
  makeBackgroundBuilding(meshes,root,{x,z,width:12,depth:9,height:h,city:'osaka',color:[0x9b9b90,0x919f9e,0xb2a18e][i%3]});
 }
 for(const x of [-5.5,5.5])for(const z of [-5,9,20]){
  shape(root,'cylinder',0x405353,[x,2.5,z],[.06,5,.06]);
  shape(root,'sphere',0xffd8a3,[x,5,z],[.25,.25,.25],true);
  const lamp=new THREE.PointLight(0xffbd81,0,12,2);lamp.position.set(x,4.8,z);lamp.userData.worldLamp=true;lamp.userData.worldLampIntensity=24;root.add(lamp);
 }
 return meshes.batch(root);
}
