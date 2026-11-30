import * as THREE from 'three';
import {cityCraft,makeCityBuilding} from './continuum-world-city-craft.mjs';
// Compressed city panoramas, authored outside the existing walkable boundary.
// Small street furnishings stay inside the two solid, planted medians.
export function makeDistrictLandmarks(root,meshes,city){
 const c=cityCraft(meshes,root,city),{b,bar,arch,d,glass}=c;
 const masonry=meshes.surface('stone',5,0xffffff),stone=meshes.special('landmark-floodlit-stone-'+city.id,{color:city.id==='barcelona'?0xc6ad81:0xc7bc9f,map:masonry.map,roughness:.85,emissive:0xd8b680,emissiveIntensity:0});
 stone.userData.tokyoNight={day:0,night:.24};
 const named=(o,name)=>(o.name=name,o);
 const cone=(m,p,s)=>meshes.shape(root,'cone',m,p,s);
 const window=(x,y,z,w=1,h=2)=>b(glass,[x,y,z],[w,h,.08]);
 const vistaStart=root.children.length;
 const deepenVista=()=>{for(const o of root.children.slice(vistaStart))o.position.z-=34;};
 function columns(x,z,w,h,count,paint=stone){for(let i=0;i<count;i++){const xx=x-w/2+w*i/(count-1);b(paint,[xx,h/2,z],[.35,h,.5]);b(paint,[xx,h,z],[.7,.28,.8]);}}
 function clock(x,y,z,r){const face=c.c(c.glow,[x,y,z],[r,.1,r]);face.rotation.x=Math.PI/2;for(let n=0;n<12;n++){const a=n*Math.PI/6;const tick=b(0x334345,[x+Math.sin(a)*r*.8,y+Math.cos(a)*r*.8,z+.07],[.07,.2,.04]);tick.rotation.z=-a;}bar(0x334345,[x,y,z+.12],[x+.6*r,y+.2*r,z+.12],.09);bar(0x334345,[x,y,z+.13],[x-.15*r,y+.65*r,z+.13],.065);}
 if(city.id==='london'){
  named(b(stone,[0,5.8,-47],[35,11.6,7]),'westminster-palace');
  for(let x=-16;x<=16;x+=2){window(x,6,-43.44,.8,4);b(stone,[x,10,-43.1],[.24,4,.6]);cone(0x68776c,[x,13,-43.1],[.45,2,.45]);}
  for(const x of[-16,16]){b(stone,[x,7,-47],[3,14,5]);cone(0x596c64,[x,16,-47],[2.2,4,2.2]);}
  named(b(stone,[0,10,-41],[4.8,20,4.8]),'elizabeth-tower');
  for(const y of[2,6,10,14,18])b(0xa89977,[0,y,-41],[5,.23,5]);
  for(const x of[-1.8,1.8])b(stone,[x,12,-38.47],[.35,23,.4]);
  clock(0,18,-38.5,1.6);b(0x56675d,[0,21.3,-41],[4.6,1,4.6]);cone(0x56675d,[0,24,-41],[3.4,5,3.4]);bar(0xb3a165,[0,26,-41],[0,28,-41],.1);
  deepenVista();const riverStart=root.children.length;
  // Eye: an open wheel with individual capsules, not a solid billboard.
  const wheel=new THREE.Group();wheel.name='london-eye';wheel.position.set(-19,14,43);root.add(wheel);
  const eyeLight=meshes.special('eye-architectural-light',{color:0xd1d7d0,emissive:0x799fc8,emissiveIntensity:.04});eyeLight.userData.tokyoNight={day:.04,night:.8};
  const ring=meshes.custom(wheel,new THREE.TorusGeometry(12,.16,6,64),eyeLight);ring.name='eye-rim';
  for(let i=0;i<24;i++){const a=i*Math.PI/12,x=Math.cos(a)*12,y=Math.sin(a)*12;const spoke=meshes.shape(wheel,'box',0xa2b6b2,[x/2,y/2,0],[.035,12,.035]);spoke.rotation.z=a-Math.PI/2;meshes.shape(wheel,'sphere',0x72959c,[x,y,0],[.75,.5,.4]);}
  b(stone,[-19,-.3,43],[15,.6,6]);
  bar(0xd2d6ce,[-24,0,44],[-19,14,43],.5);bar(0xd2d6ce,[-13,0,44],[-19,14,43],.5);
  // Keep the rotating assembly separate from static material batches.
  meshes.batch(wheel);wheel.traverse(o=>o.userData.worldBatch=false);
  root.userData.updateWorldDistrict=(dt,time,reduced)=>{if(!reduced)wheel.rotation.z=time*.015;};
  named(b(0x81958e,[19,4.2,45],[34,.6,6]),'tower-bridge');
  for(const x of[8,30]){b(stone,[x,-.35,45],[6,.7,7]);b(stone,[x,8,45],[4,16,5]);window(x,10,47.55,1.4,4);for(const dx of[-1.6,1.6])cone(0x63766c,[x+dx,18,45],[1.1,4,1.1]);}
  b(0x85a6a9,[19,13.8,45],[23,.65,2]);for(const x of[8,30])for(const end of[-1,1])bar(0x8db3b4,[x,14,45],[x+end*12,4.5,45],.16);
  for(const o of root.children.slice(riverStart))o.position.z+=35;
  // Red kiosk and telephone box occupy the blocked median.
  named(b(0xa5362c,[-2.4,1.5,-10],[1.15,3,1.15]),'red-telephone-box');
  for(const x of[-2.65,-2.15])for(const y of[.6,1.3,2])window(x,y,-9.4,.36,.48);
  b(0xa5362c,[-2.4,3.1,-10],[1.35,.22,1.35]);meshes.sign(root,'TELEPHONE',[-2.4,2.65,-9.37],1,'#7e2924');
  kiosk(c,'BOOKS & FLOWERS',1.2,13,0x405b4e);
 }else if(city.id==='barcelona'){
  // Sagrada Família: portal façade, rose, perforated bell towers, central cross.
  named(b(stone,[0,5,-44],[20,10,8]),'sagrada-familia');
  for(const x of[-6,0,6]){window(x,3,-39.94,3.1,5);arch(x,5,-39.82,1.55,stone);for(const dx of[-1.8,1.8])b(stone,[x+dx,3,-39.75],[.4,6,.6]);}
  const rose=meshes.custom(root,new THREE.TorusGeometry(1.7,.24,6,24),stone);rose.position.set(0,8.2,-39.6);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;bar([0x769e8c,0xb37555,0xb8a25e][i%3],[0,8.2,-39.63],[Math.cos(a)*1.5,8.2+Math.sin(a)*1.5,-39.63],.12);}
  const towers=[[-8,-40,18],[-3,-40,21],[3,-40,21],[8,-40,18],[-8,-47,17],[-4,-50,19],[4,-50,19],[8,-47,17],[-8,-54,16],[-3,-56,18],[3,-56,18],[8,-54,16],[-4,-45,24],[4,-45,24],[-4,-52,24],[4,-52,24],[0,-54,26],[0,-47,29]];
  for(const [x,z,h]of towers){
   const radius=x===0?1.4:1;
   const tower=meshes.shape(root,'taper',stone,[x,5,z],[radius,10,radius]);tower.name='sagrada-bell-tower';
   // Open upper belfry: stone ribs and collars let the sky show through.
   for(let n=0;n<8;n++){
    const a=n*Math.PI/4,rr=radius*.9;
    bar(stone,[x+Math.sin(a)*rr,10,z+Math.cos(a)*rr],[x+Math.sin(a)*rr*.5,h,z+Math.cos(a)*rr*.5],.14);
   }
   for(let y=11;y<h;y+=2.4){const r=radius*(.9-(y-10)/(h-10)*.4),ring=meshes.custom(root,new THREE.TorusGeometry(r,.12,5,12),stone);ring.rotation.x=Math.PI/2;ring.position.set(x,y,z);}
   cone(stone,[x,h+1.3,z],[radius*.72,2.6,radius*.72]);c.ball([0x7f9a63,0xc38d45,0xb56445][Math.abs(Math.round(x))%3],[x,h+2.6,z],[.46,.7,.46]);
  }
  for(const x of[-9,-6,-3,0,3,6,9]){
   b(stone,[x,7,-39.7],[.28,9,.8]);cone(stone,[x,12,-39.7],[.65,2.2,.65]);
   for(let y=2;y<10;y+=1.7)c.ball(stone,[x,y,-39.2],[.24,.35,.2]);
  }
  for(const x of[-6,0,6])for(const radius of[1.8,2.05]){const ring=meshes.custom(root,new THREE.TorusGeometry(radius,.13,5,18,Math.PI),stone);ring.position.set(x,5,-39.3);ring.scale.y=1.3;}

  bar(0xe0d2aa,[-1.2,33,-47],[1.2,33,-47],.3);bar(0xe0d2aa,[0,31.5,-47],[0,34.4,-47],.3);
  deepenVista();
  // Market canopy and Modernista mosaic court frame the street.
  named(b(0x54726b,[-22,8,30],[17,.3,9]),'boqueria-market');
  for(const x of[-29,-22,-15]){arch(x,6.5,25.2,3.3,0x3a625b);for(const side of[-1,1])b(0x3a625b,[x+side*3.3,3.2,25.2],[.2,6.4,.2]);}
  const marketSign=meshes.sign(root,'MERCAT · FLORS I FRUITA',[-22,10.8,25],10,'#3e5a48','#faf4e5',{height:.8});marketSign.rotation.y=Math.PI;marketSign.name='market-fascia';for(const x of[-28,-16])b(0x3a625b,[x,9.4,27],[.09,2.8,.09]);
  for(let i=0;i<15;i++){const a=(i/14-.5)*Math.PI,x=Math.sin(a)*2.6,z=14+Math.cos(a)*2.6;const bench=b([0x478f9b,0xe1c377,0xc57a58,0x689863][i%4],[x,.65,z],[.7,.36,.8]);bench.rotation.y=a;b(c.tile,[x,1,z],[.65,.6,.22]).rotation.y=a;}
  // Arc de Triomf closes the reverse vista instead of exposing an empty map edge.
  const archBrick=meshes.special('barcelona-triumphal-brick',{map:c.brick.map,color:0xe4a078,roughness:.9,emissive:0xa86440,emissiveIntensity:0});archBrick.userData.tokyoNight={day:0,night:.15};
  const outline=new THREE.Shape();outline.moveTo(-6,0);outline.lineTo(6,0);outline.lineTo(6,14);outline.lineTo(-6,14);outline.closePath();
  const opening=new THREE.Path();opening.moveTo(-3,0);opening.lineTo(-3,6);opening.absarc(0,6,3,Math.PI,0,true);opening.lineTo(3,0);opening.closePath();outline.holes.push(opening);
  const triumph=meshes.custom(root,new THREE.ExtrudeGeometry(outline,{depth:3,bevelEnabled:false,curveSegments:20}),archBrick);triumph.position.z=64;triumph.name='arc-de-triomf';
  b(stone,[0,14.1,65.5],[13,.5,3.6]);b(stone,[0,12.7,63.85],[10.5,.65,.18]);
  const archBand=meshes.custom(root,new THREE.TorusGeometry(3.2,.18,6,32,Math.PI),stone);archBand.position.set(0,6,63.75);
  for(const x of[-4.8,4.8]){b(stone,[x,.5,65.5],[2.8,1,3.7]);b(archBrick,[x,6,63.78],[.6,11,.3]);c.ball(stone,[x,10.9,63.6],[.65,.65,.1]);for(const z of[64.2,66.8]){c.c(archBrick,[x,15.2,z],[.65,2,.65]);c.c(stone,[x,16.3,z],[.85,.25,.85]);cone(archBrick,[x,17.2,z],[.8,1.6,.8]);}}
  for(let x=-4;x<=4;x+=1)c.ball(stone,[x,12.7,63.7],[.32,.23,.08]);
  const archTitle=meshes.sign(root,'BARCELONA',[0,11.4,63.7],5.7,'#985e45','#faf4e5',{height:.7});archTitle.rotation.y=Math.PI;
  kiosk(c,'FLORS · RAMBLA',0,-13,0x497d65);
  for(const x of[-1.6,1.6]){c.c(0xb57c55,[x,.5,8],[.42,.9,.42]);c.ball(0x4e7b4c,[x,1.4,8],[.8,.7,.8]);}
 }else if(city.id==='lisboa'){
  // Praça do Comércio: yellow arcades and an open triumphal arch in the vista.
  for(const x of[-14,14]){named(b(0xd6ad50,[x,6,-44],[18,12,7]),'comercio-frontage');b(stone,[x,3.6,-40.4],[18,.5,.6]);for(let dx=-7;dx<=7;dx+=3.5){window(x+dx,8,-40.44,1.3,2.5);window(x+dx,2,-40.44,2.3,3);arch(x+dx,3,-40.28,1.15,stone);}}
  for(const x of[-4.4,4.4]){named(b(stone,[x,6,-42],[2.6,12,5]),'rua-augusta-arch');b(stone,[x,1,-39.3],[3.2,2,1]);}
  arch(0,8,-39.2,3.1,stone);b(stone,[0,12,-42],[11.5,2.2,5]);for(const x of[-4.4,4.4])columns(x,-39.2,1.6,11,2);b(stone,[0,14,-42],[12.6,.8,5.7]);
  clock(0,13,-39.1,.85);for(const x of[-4.4,0,4.4]){c.c(stone,[x,16,-42],[.4,2,.4]);c.ball(stone,[x,17.3,-42],[.45,.45,.45]);}cone(stone,[0,18.1,-42],[1.7,1.7,1.3]);
  deepenVista();const riverStart=root.children.length;
  // Belém's crenellations, loggia and corner turrets look back across the river.
  b(stone,[-22,-.4,38],[14,.8,15]);
  named(b(stone,[-22,7,39],[7,14,7]),'belem-tower');b(stone,[-22,2.5,35],[12,5,9]);
  for(const x of[-27,-22,-17])arch(x,4.1,30.4,1.3,stone);
  for(const x of[-25.5,-18.5])for(const z of[35.5,42.5]){c.c(stone,[x,13,z],[.7,5,.7]);cone(0x97937c,[x,16,z],[.9,1,.9]);}
  for(let x=-25;x<=-19;x+=1)b(stone,[x,14.6,35.4],[.5,1,.6]);for(const y of[6,10])for(const x of[-24,-20])window(x,y,35.44,1,1.8);
  named(b(0xa65543,[13,7,55],[66,.6,4]),'tagus-suspension-bridge');
  for(const x of[-5,31]){b(stone,[x,-.4,55],[2,.8,5]);for(const z of[53.2,56.8])b(0xa65543,[x,14,z],[.6,28,.6]);for(const y of[8,17,24])b(0xa65543,[x,y,55],[.5,.5,4]);}
  const suspensionHeight=x=>x< -5?8+(x+18)/13*19:x<=31?10+17*((x-13)/18)**2:27-(x-31)/14*19;
  for(const z of[53.2,56.8])for(let x=-18;x<44;x+=2){const h=suspensionHeight(x);bar(0xa65543,[x,7.3,z],[x,h,z],.045);bar(0xa65543,[x,h,z],[x+2,suspensionHeight(x+2),z],.09);}
  for(const o of root.children.slice(riverStart))o.position.z+=35;
  kiosk(c,'QUIOSQUE · CAFÉ',0,12,0x397b68);
  for(let n=0;n<7;n++)b(c.tile,[0,.12+n*.12,-18-n*.6],[5,.24+n*.24,.7]);
  for(const x of[-2,2])bar(d.metal,[x,1,-18],[x,2,-22],.06);
 }
 // Dense façades beyond the map bounds; the tram/bus road at X=30 stays clear.
 const shops=city.id==='london'?['TEA & RECORDS','RIVERSIDE BOOKS']:city.id==='barcelona'?['FORN · CAFÈ','ART I DISSENY']:['PASTELARIA','AZULEJOS & LIVROS'];
 for(const side of[-1,1])for(const[i,z]of[-24,-12,0,12,24].entries())makeCityBuilding(meshes,root,{id:'scenic-'+side+'-'+i,x:side*37,z,width:10,depth:7,height:12+i%3*3,rotation:side===-1?Math.PI/2:-Math.PI/2,sign:shops[i%2]},city);
 root.userData.landmark=city.id;root.userData.districtLandmarks=true;
}
function kiosk(c,title,x,z,paint){
 const {b}=c;b(paint,[x,1.2,z],[2.6,2.4,2.3]);for(const side of[-1,1])b(c.glass,[x+side*.7,1.5,z+1.18],[.9,1.3,.06]);const roof=c.meshes.shape(c.root,'cone',paint,[x,3,z],[2.25,1,2.25]);roof.rotation.y=Math.PI/4;c.meshes.sign(c.root,title,[x,2.35,z+1.25],2.4,'#315b4b');for(const xx of[-.7,.7]){b(0xa77d56,[x+xx,.5,z+1.7],[.7,1,.6]);for(let i=0;i<7;i++){const px=x+xx+(i%3-1)*.19,pz=z+1.7+(Math.floor(i/3)-1)*.16;c.bar(0x547a48,[px,.9,pz],[px,1.3+(i%2)*.17,pz],.03);c.ball(title.includes('FLOR')?[0xbb726d,0xd4b368,0x9b85a5][i%3]:0x557a51,[px,1.35+(i%2)*.17,pz],[.13,.12,.12]);}}
}
