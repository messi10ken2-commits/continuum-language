import * as THREE from 'three';
import {shopBuilding} from './continuum-world-scenes.mjs';
import {makeStreetTree} from './continuum-world-street-art.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {worldThemeMeshes} from './continuum-world-theme.mjs';
import {stationLayout} from './continuum-world-station-layout.mjs';
import {makeCafeInterior} from './continuum-world-cafe.mjs';
import {makeHoshiInterior} from './continuum-world-konbini.mjs';
import {makeExpansionInterior} from './continuum-world-expansion-interiors.mjs';
function cityMaterials(meshes,city){
 const brick=meshes.canvasMaterial('city-masonry-'+city.id,(c,n)=>{c.fillStyle='#b18e75';c.fillRect(0,0,n,n);const h=n/20,w=n/8;for(let row=0;row<20;row++)for(let col=-1;col<9;col++){c.fillStyle=['#a37c63','#ae896f','#98705d','#b39179'][(row*7+col+12)%4];c.fillRect(col*w+(row%2)*w/2+3,row*h+3,w-6,h-6);}}, {roughness:.87});
 const tile=meshes.canvasMaterial('city-tiles-'+city.id,(c,n)=>{c.fillStyle='#eee8d5';c.fillRect(0,0,n,n);for(let x=0;x<8;x++)for(let y=0;y<8;y++){const u=x*n/8,v=y*n/8,s=n/8;c.strokeStyle='#346e96';c.lineWidth=4;c.strokeRect(u+3,v+3,s-6,s-6);c.beginPath();c.arc(u+s/2,v+s/2,s*.32,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(u+s/2,v+10);c.lineTo(u+s-10,v+s/2);c.lineTo(u+s/2,v+s-10);c.lineTo(u+10,v+s/2);c.closePath();c.stroke();}}, {roughness:.48});
 const light=meshes.special('city-window-light-'+city.id,{color:0xebd9ab,emissive:0xf8d89b,emissiveIntensity:.1,roughness:.44});light.userData.tokyoNight={day:.08,night:.85};
 const neon=meshes.special('city-sign-light-'+city.id,{color:0xd0b776,emissive:0xf5bb7e,emissiveIntensity:.12,roughness:.38});neon.userData.tokyoNight={day:.1,night:1.1};neon.userData.tokyoFlicker=city.id.length;
 return {brick,tile,light,neon};
}
function facadeDetails(root,meshes,place,city,mats){
 const {shape,surface}=meshes,g=new THREE.Group();g.position.set(place.x,0,place.z);g.rotation.y=place.rotation||0;root.add(g);const face=place.depth/2+.38,w=place.width,h=place.height;
 for(let y=5.4;y<h-1;y+=3)for(let x=-w/2+1.3;x<w/2-.6;x+=2.4){
  shape(g,'box',0x334e57,[x,y,face],[1.65,1.65,.08]);shape(g,'box',mats.light,[x,y,face+.05],[1.48,1.49,.025]);
  for(const dx of [-.83,.83])shape(g,'box',0xb9b6a6,[x+dx,y,face+.11],[.075,1.8,.1]);
  shape(g,'box',0x5a635e,[x,y,face+.12],[.045,1.6,.06]);shape(g,'box',0xc1b8a1,[x,y-.92,face+.18],[1.95,.12,.42]);
  if(['plaza','modernisme','azulejo'].includes(city.motif)){
   shape(g,'box',0x5f655c,[x,y-.78,face+.45],[2,.09,.7]);for(const dx of [-.9,-.45,0,.45,.9])shape(g,'box',0x344b47,[x+dx,y-.42,face+.78],[.035,.7,.035]);shape(g,'box',0x344b47,[x,y-.08,face+.78],[1.95,.045,.05]);
  }
 }
 for(const y of [4.65,h-.35])shape(g,'box',surface('stone',3,0xb6ad98),[0,y,face-.1],[w+.18,.18,.55]);
 if(['brownstone','brick'].includes(city.motif)){
  for(const side of [-1,1])shape(g,'box',mats.brick,[side*(w/2-.55),(h+4.6)/2,face-.18],[.6,h-4.6,.2]);
  for(let y=6;y<h-1;y+=3){shape(g,'box',0x293d3c,[-w/2+1.8,y,face+.75],[2.3,.12,1.3]);for(let j=0;j<5;j++)shape(g,'box',0x293d3c,[-w/2+.8+j*.5,y+.43,face+1.25],[.035,.85,.035]);shape(g,'box',0x293d3c,[-w/2+1.8,y+.88,face+1.25],[2.3,.04,.04]);}
  if(city.motif==='brownstone'){shape(g,'cylinder',surface('wood',4,0x6c5745),[1,h+2.4,0],[1.1,2.6,1.1]);shape(g,'cone',0x4b5e61,[1,h+4,0],[1.3,.65,1.3]);for(const x of [.15,1.85])shape(g,'box',0x3c4c4e,[x,h+.7,0],[.08,1.4,.08]);}
 }
 if(city.motif==='azulejo')for(const side of [-1,1])shape(g,'box',mats.tile,[side*(w/2-1),2.1,face-.02],[1.25,2.8,.025]);
 if(city.motif==='modernisme')for(const x of [-w*.3,w*.3])for(const y of [5.7,8.7])if(y<h){const ring=meshes.custom(g,new THREE.TorusGeometry(.75,.08,4,16),0xc5b994);ring.position.set(x,y,face+.15);ring.scale.y=1.3;}
 shape(g,'box',mats.neon,[0,4.24,face-.06],[w-.4,.035,.06]);
}
function landmark(root,meshes,city){
 const {shape,surface,sign}=meshes,b=(m,p,s)=>shape(root,'box',m,p,s),stone=surface('stone',5,0xb9ae96),metal=surface('metal',3,0x4c616a);
 if(city.id==='new-york'){
  const x=-28,z=-55;for(const [y,w,d]of[[18,18,14],[38,13,10],[51,8,7]])b(stone,[x,y,z],[w,y===18?36:14,d]);b(metal,[x,66,z],[.5,18,.5]);
  for(let y=5;y<54;y+=3)for(let dx=-6;dx<=6;dx+=2)b(0x405b67,[x+dx,y,z+7.1],[.8,1.4,.04]);
  sign(root,'HUDSON · NEW YORK',[-16,11,-6.01],10,'#263b45');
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
  for(let i=0;i<7;i++){const x=-47+i*14,h=26+(i%4)*11;b(surface('concrete',8,city.palette[i%3]),[x,h/2,-70],[10,h,12]);for(let y=4;y<h;y+=3)b(0x466674,[x,y,-63.9],[9,.9,.08]);}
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
 const vehicle=new THREE.Group();root.add(vehicle);const color=city.id==='london'?0xa6382d:0xdbb344,b=(m,p,s)=>meshes.shape(vehicle,'box',m,p,s);
 b(color,[0,1.5,0],[2.4,2.7,7]);b(0x284b5d,[0,1.75,3.54],[1.9,1.15,.03]);for(const side of [-1,1])for(let z=-2.4;z<3;z+=1.25)b(0x486875,[side*1.21,1.85,z],[.03,1,1]);
 if(city.id==='london'){b(color,[0,3.35,0],[2.4,1.2,7]);for(const side of [-1,1])for(let z=-2.4;z<3;z+=1.25)b(0x486875,[side*1.21,3.4,z],[.03,.8,1]);}
 for(const x of [-1.1,1.1])for(const z of [-2,2])meshes.shape(vehicle,'sphere',0x293b3f,[x,.35,z],[.22,.35,.35]);
 meshes.sign(vehicle,city.id==='london'?'CITY 24':'ELÉTRICO 28',[0,2.7,3.56],1.8,'#253b42');const paints=new Set();vehicle.traverse(o=>{if(o.isMesh){const source=o.material;o.material=meshes.special('city-vehicle-'+city.id+'-'+source.uuid,{color:source.color,map:source.map||null,emissive:source.emissive||0,roughness:.5,transparent:true,opacity:1});paints.add(o.material);}});meshes.batch(vehicle);vehicle.traverse(o=>{o.userData.worldBatch=false;});vehicle.position.x=30;
 root.userData.updateWorldCity=(dt,time,reduced)=>{if(!reduced)vehicle.position.z=-35+(time*1.1%70);const fade=Math.max(0,Math.min(1,(vehicle.position.z+35)/4,(35-vehicle.position.z)/4));paints.forEach(m=>m.opacity=fade);};
}
export function makeInternationalCity(meshes,language,scene='outdoors'){
 const world=worldCatalog(language),city=world.city(scene),m=worldThemeMeshes(meshes,world,scene),root=new THREE.Group(),{shape,surface,sign}=m,mats=cityMaterials(meshes,city),secondary=scene==='osaka';root.name=city.name+' · '+city.area;root.userData.worldCity=city.id;root.userData.worldLanguage=language;
 const b=(mat,p,s)=>shape(root,'box',mat,p,s);
 if(!secondary){
  b(surface('paving',[45,50],0xa7aaa0),[0,-.18,-3],[90,.3,100]);b(surface('asphalt',[3,28],0x4f5a5c),[0,-.005,-3],[8,.06,86]);b(surface('asphalt',[28,3],0x4f5a5c),[0,.002,0],[86,.06,8]);
  for(const side of [-1,1]){b(0xbfbeb0,[side*4.15,.045,11.5],[.15,.1,49]);b(0xbfbeb0,[0,.045,side*4.15],[78,.1,.15]);for(let i=0;i<7;i++)b(0xe5dfc7,[-3+i,.043,side*6.6],[.5,.015,3]);}
  b(surface('tile',12,0xbbb49d),[0,-.01,-20.5],[22,.14,15]);const island=shape(root,'cylinder',surface('stone',4,0xb9b49e),[0,.3,-20.5],[2.8,.5,2]);island.scale.z=2/2.8;
  for(const p of stationLayout.shelters){b(metalMaterial(meshes),[p.x,1.35,p.z],[p.width,2.7,.12]);b(0x536e73,[p.x,2.8,p.z],[p.width,.12,p.depth]);}
  for(const p of stationLayout.streetTrees)makeStreetTree(meshes,root,p.x,p.z,Math.abs(p.x));
  b(surface('tile',12,0xd2c5a4),[19,-.01,16],[19,.16,17]);for(const x of [24,27])for(const z of [10,22])makeStreetTree(meshes,root,x,z,x+z);
 }else{
  for(const side of [-1,1])b(surface('paving',24,city.id==='lisboa'?0xd3c9b0:0xa6aaa1),[side*17,-.01,0],[26,.14,58]);
  if(city.id==='barcelona'){b(surface('concrete',8,0x788b68),[0,.12,-14.5],[8,.24,21]);b(surface('concrete',8,0x788b68),[0,.12,14.5],[8,.24,21]);for(const z of [-22,-14,-8,8,14,22])makeStreetTree(meshes,root,0,z,z+50);}
  else{b(meshes.special('city-river-'+city.id,{color:city.id==='london'?0x496d73:0x458b99,roughness:.22,metalness:.48}),[0,-.18,0],[8,.08,56]);for(const side of [-1,1])for(const z of [-16,16])b(surface('stone',8,0x7d8982),[side*4.1,.15,z],[.2,.6,24]);}
  b(surface('tile',6,0xc9bda1),[0,-.04,0],[8,.2,8]);
  for(const z of [-3.9,3.9]){b(0x4b6464,[0,1.08,z],[8,.08,.08]);for(let x=-3.8;x<4;x+=.4)b(0x4b6464,[x,.65,z],[.04,.8,.04]);}
  for(const side of [-1,1])for(const z of [-16,-10,10,16,22]){b(0x4b6464,[side*4.35,.55,z],[.08,1.1,.08]);b(0x4b6464,[side*4.35,1.1,z],[.05,.06,5.8]);}
 }
 const places=world.locations.filter(p=>(p.district||'tokyo')===(secondary?'osaka':'tokyo')&&p.id!=='tokyo_park'&&p.model!==false);
 for(const [i,p]of places.entries()){const place={...p,international:true,color:city.palette[i%3]};shopBuilding(worldThemeMeshes(meshes,world,p.id),root,place);facadeDetails(root,meshes,place,city,mats);}
 if(!secondary){const terminal=world.locations.find(p=>p.id==='tokyo_station_hall');sign(root,terminal.sign,[0,4.5,-27.8],12,city.accent);}
 for(let i=0;i<9;i++){const x=-46+i*11,z=secondary?-42:-60,h=16+(i%4)*5;b(surface('concrete',5,city.palette[i%3]),[x,h/2,z],[9,h,10]);for(let y=4;y<h;y+=3)for(const dx of[-2.4,0,2.4])b(mats.light,[x+dx,y,z+5.03],[1.3,1.6,.035]);}
 for(const x of secondary?[-6,6]:[-6,6])for(const z of secondary?[-5,9,20]:[-9,8,27]){b(metalMaterial(meshes),[x,2.8,z],[.08,5.6,.08]);shape(root,'box',mats.light,[x,5.5,z],[.45,.15,.45]);const lamp=new THREE.PointLight(0xffdfaa,0,13,2);lamp.position.set(x,5.2,z);lamp.userData.worldLamp=true;lamp.userData.worldLampIntensity=34;lamp.userData.worldLampDistance=13;root.add(lamp);}
 landmark(root,meshes,city);movingCityTransport(root,meshes,city);return meshes.batch(root);
}
function metalMaterial(meshes){return meshes.surface('metal',1,0x4c6163);}
export function makeInternationalInterior(meshes,language,scene){
 const world=worldCatalog(language),place=world.locations.find(p=>p.id===scene),m=worldThemeMeshes(meshes,world,scene),city=world.city(scene);if(!place)throw Error('Unknown World interior');
 const names=language==='en'?['City walks','Short stories','Local life','Music','Cooking','Architecture','Poetry','Neighbourhoods']:language==='es'?['Paseos','Relatos','Vida local','Música','Cocina','Arquitectura','Poesía','Barrios']:['Passeios','Contos','Vida local','Música','Cozinha','Arquitetura','Poesia','Bairros'];
 const local={...place,transportMode:world.definition.mode,route:world.routes.find(r=>r.scene===scene),retailLabels:{names,publisher:place.sign}};
 const root=scene==='tokyo_cafe'?makeCafeInterior(m):scene==='tokyo_konbini'?makeHoshiInterior(m):makeExpansionInterior(scene,m,local);root.name=place.title;root.userData.worldCity=city.id;root.userData.worldLanguage=language;
 const mats=cityMaterials(meshes,city);
 if(city.motif==='azulejo')for(const side of[-1,1]){const panel=meshes.shape(root,'box',mats.tile,[side*6.88,1.1,-4.5],[.035,1.5,2.2]);}
 if(place.style==='food'){
  const pastry=language==='pt';for(let i=0;i<8;i++){const x=-2.9+i*.75;meshes.shape(root,'cylinder',0xd1aa69,[x,1.19,-3.25],[.2,.08,.2]);meshes.shape(root,'cylinder',pastry?0xe8bd5d:0x8a9b60,[x,1.24,-3.25],[.15,.03,.15]);}
 }
 return meshes.batch(root);
}
