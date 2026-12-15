import {makeThames} from './continuum-world-en-thames.mjs';
import * as THREE from 'three';
import {barcelonaCourt} from './continuum-world-plan-es.mjs';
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
  makeThames(root,meshes,THREE,c);
  // Both kiosks occupy the raised, blocked median, not the car approach.
  const medianStart=root.children.length;
  named(b(0xa5362c,[-2.4,1.5,-10],[1.15,3,1.15]),'red-telephone-box');
  for(const x of[-2.65,-2.15])for(const y of[.6,1.3,2])window(x,y,-9.4,.36,.48);
  b(0xa5362c,[-2.4,3.1,-10],[1.35,.22,1.35]);meshes.sign(root,'TELEPHONE',[-2.4,2.65,-9.37],1,'#7e2924');
  kiosk(c,'BOOKS & FLOWERS',1.2,-18.6,0x405b4e);
  for(const part of root.children.slice(medianStart))part.position.y+=.36;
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
  // A continuous iron truss ties each of the three market arches to the roof.
  // Leave the aisles open between the produce stands and glass wall.
  const green=0x36574f;
  named(b(green,[-22,6.46,29.55],[20.95,.24,8.76]),'boqueria-market');
  b(c.glass,[-22,3.29,33.49],[20.66,6.34,.31]);
  for(let x=-32;x<=-12;x+=2)b(green,[x,3.22,33.24],[.14,6.44,.18]);
  for(const {x,z,width,depth} of barcelonaCourt.marketCounters){
   named(b(0x614834,[x,.31,z],[width-.14,.61,depth-.11]),'mercat-counter');
   b(0xae7c4b,[x,.585,z],[width,.08,depth]);
  }
  for(const x of barcelonaCourt.marketAisles){
   arch(x,6.5,25.2,3.3,green);
   for(const side of[-1,1]){
    b(green,[x+side*3.3,3.25,25.2],[.24,6.5,.24]);
    b(green,[x+side*3.3,3.25,33.57],[.24,6.5,.24]);
    for(const y of[.41,5.9,6.32])b(green,[x+side*3.3,y,25.2],[.37,.24,.4]);
    const roof=b(0x587369,[x+side*1.75,8.33,29.9],[5.1,.14,7.9]);
    roof.rotation.z=-side*.807;
    for(const z of[25.33,29.64,33.73])bar(green,[x,10.16,z],[x+side*3.52,6.49,z],.18);
    for(let i=0;i<3;i++){
     const px=x+side*(.45+i*.88);
     b(green,[px,7.1,25.27],[.075,1.3,.09]);
     if(x===-22&&i===0)continue; // main public passage below the centre arch
     b(0x9a6544,[px,.91,26.24],[.84,.64,.83]);
     b([0xc48e39,0x77954d,0xb55235][i],[px,1.31,26.24],[.76,.17,.67]);
    }
   }
   b(green,[x,10.18,29.55],[.24,.18,8.65]);
   b(c.glow,[x,5.93,26.45],[2.83,.11,.37]);
  }
  for(const x of[-26.62,-17.38])b(green,[x,8.63,25.11],[.13,4.36,.13]);
  named(b(green,[-22,10.72,25.05],[10.35,1,.2]),'mercat-fascia-frame');
  const marketSign=meshes.sign(root,'MERCAT · FLORS I FRUITA',[-22,10.72,24.9],10,'#3e5a48','#faf4e5',{height:.8});
  marketSign.rotation.y=Math.PI;marketSign.name='market-fascia';
  // Trencadís seating faces the flower stalls, on the west pedestrian court.
  // The seat, back, supports, pots and collision footprints share one survey.
  for(const [i,{x,z,turn}] of barcelonaCourt.seats.entries()){
   const dx=Math.sin(turn),dz=Math.cos(turn);
   const seat=b([0x478f9b,0xe1c377,0xc57a58,0x689863][i%4],[x,.43,z],[.69,.24,.8]);
   seat.rotation.y=turn;seat.name='mercat-mosaic-seat';
   b(c.tile,[x+dx*.285,.85,z+dz*.285],[.65,.66,.2]).rotation.y=turn;
   b(stone,[x,.19,z],[.6,.33,.46]).rotation.y=turn;
  }
  for(const {x,z} of barcelonaCourt.pots){
   c.c(0xb57c55,[x,.5,z],[.42,.9,.42]);c.c(0xd98965,[x,.91,z],[.49,.14,.49]);
   c.ball(0x4e7b4c,[x,1.42,z],[.75,.7,.75]);
   for(let j=0;j<5;j++)c.ball(0xdb9e4a,[x+Math.cos(j*2)*.61,1.41+.34*Math.sin(4*j),z+Math.sin(j*2)*.61],[.095,.096,.09]);
  }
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
  const medianStart=root.children.length;
  kiosk(c,'FLORS · RAMBLA',0,-11,0x497d65);
  for(const part of root.children.slice(medianStart))part.position.y+=.36;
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
  // Belém geometry sits off the new west bank approach; the bridge is owned by the plan.
  for(const o of root.children.slice(riverStart)){o.position.x-=56;o.position.z+=112;}
  kiosk(c,'QUIOSQUE · CAFÉ',-18,12,0x397b68);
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
