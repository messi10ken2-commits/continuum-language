import * as THREE from 'three';
import {cityCraft} from './continuum-world-city-craft.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {makeAirportBoarding} from './continuum-world-airport.mjs';
import {makeEuropeanBoarding} from './continuum-world-european-rail.mjs';
const text={
 'new-york':{coffee:'ESPRESSO · FILTER · BAGELS',market:'DELI COUNTER · FRESH PRODUCE',books:'USED BOOKS · CITY ESSAYS',music:'JAZZ · LISTEN · PLAY',community:'BOOK SWAP · NEIGHBOURHOOD ARTS',exit:'EXIT',cash:'ORDER · PICK UP',shelves:['LOCAL STORIES','ESSAYS','FICTION'],food:'COFFEE TO GO'},
 london:{coffee:'TEA · COFFEE',market:'PRODUCE · LOCAL MAKERS',books:'FICTION · READING ROOM',music:'LISTENING ROOM',community:'COMMUNITY ASSEMBLY',exit:'EXIT',cash:'PLEASE ORDER AT THE BAR',shelves:['PROVISIONS','LOCAL GIFTS','BAKERY'],food:'FISH & CHIPS · VEGETABLE PIE'},
 madrid:{coffee:'CAFÉ CON LECHE · TOSTADAS',market:'BOCADILLOS · FRUTA · CONSERVAS',books:'RELATOS · TERTULIA',music:'GUITARRA · RITMO · TALLER',community:'LECTURA · ENCUENTRO VECINAL',exit:'SALIDA',cash:'PEDIDOS · CAJA',shelves:['LITERATURA','VIAJES','POESÍA'],food:'TORTILLA · QUESO · PAN'},
 barcelona:{coffee:'CAFÈ · PA AMB TOMÀQUET',market:'FRUITA · CERÀMICA · PRODUCTES LOCALS',books:'LLIBRES · ART',music:'MÚSICA · TALLER',community:'CENTRE CÍVIC',exit:'SORTIDA',cash:'COMANDES · CAIXA',shelves:['FRUITA','CONSERVES','CERÀMICA'],food:'TAPES · VERDURES · PEIX'},
 'sao-paulo':{coffee:'CAFÉ COADO · PÃO DE QUEIJO',market:'FRUTA · CAFÉ · SANDUÍCHES',books:'LITERATURA · ARQUITETURA',music:'VIOLÃO · PERCUSSÃO',community:'LEITURA · MÚSICA · COMUNIDADE',exit:'SAÍDA',cash:'PEDIDOS · RETIRADA',shelves:['LITERATURA','CULTURA','ARQUITETURA'],food:'PADARIA · FORNO DO DIA'},
 lisboa:{coffee:'CAFÉ · CHÁ · PASTÉIS DE NATA',market:'FRUTA · CONSERVAS · CERÂMICA',books:'ALFARRABISTA',music:'MÚSICA DO BAIRRO',community:'ASSOCIAÇÃO DO BAIRRO',exit:'SAÍDA',cash:'PEDIDOS AO BALCÃO',shelves:['FRUTA','CONSERVAS','CERÂMICA'],food:'PASTÉIS DE NATA · CANELA'}
};
function frameWindow(c,x,y,z,w=2.3,h=2.8){const {b,d,glass}=c;b(d.trim,[x,y,z],[w+.2,h+.2,.15]);b(glass,[x,y,z+.1],[w,h,.05]);for(const dx of[-w/2,0,w/2])b(d.trim,[x+dx,y,z+.17],[.055,h,.06]);b(d.trim,[x,y,z+.17],[w,.055,.06]);}
function display(c,x,z,type='bread',rows=3){
 const {b,d,ball}=c;b(d.metal,[x,.75,z],[1.05,1.5,2.7]);for(let row=0;row<rows;row++){const y=.3+row*.48;b(d.trim,[x,y,z],[1.12,.055,2.7]);for(let n=0;n<7;n++){
  const zz=z-1.08+n*.34;
  if(type==='books'){b([0x8b4436,0x476b61,0xcea974,0x3e5368][n%4],[x,y+.18,zz],[.7,.34,.2]);b(0xe8dfc7,[x+.36,y+.18,zz],[.015,.26,.14]);}
  else if(type==='fruit')ball([0xc78335,0x91a447,0xb65337][(n+row)%3],[x,y+.13,zz],[.16,.14,.16]);
  else if(type==='pantry'){c.c([0x9f8050,0x69816a,0x9c674b][n%3],[x,y+.15,zz],[.12,.28,.12]);b(0xe7d7ad,[x+.125,y+.15,zz],[.015,.14,.16]);}
  else if(type==='coffee'){b(0xa68a5c,[x,y+.18,zz],[.5,.36,.25]);b(0xe6d9b9,[x+.255,y+.18,zz],[.012,.18,.18]);}
  else if(type==='ceramics'){c.c([0xc9c3ae,0x438594,0xa55d3f][n%3],[x,y+.16,zz],[.12,.28,.12]);}
  else{ball(type==='bread'?0xc4914e:0x6e8867,[x,y+.12,zz],[.28,.12,.14]);}
 }}
}
function table(c,x,z,style='wood'){
 const {b,d}=c,mat=style==='marble'?0xe3d9c2:style==='zinc'?d.metal:0x8f6345;
 if(style==='round')c.c(0xaa754e,[x,.79,z],[.65,.1,.65]);else b(mat,[x,.79,z],[1.8,.1,.65]);for(const dx of[-.7,.7])b(d.metal,[x+dx,.38,z],[.07,.76,.8]);
 for(const side of[-1,1]){b(d.accent,[x,.45,z+side*.52],[1.7,.1,.3]);b(d.accent,[x,.8,z+side*.68],[1.7,.65,.08]);}
 c.c(0xe6ddbf,[x+.4,.96,z],[.095,.24,.095]);b(d.trim,[x-.3,.86,z],[.55,.02,.35]);
}
function guitar(c,x,y,z){const {ball,b}=c;ball(0xa86d39,[x,y,z],[.35,.43,.11]);ball(0xa86d39,[x,y+.48,z],[.27,.33,.1]);b(0x684a34,[x,y+1.05,z],[.1,.95,.08]);ball(0x2c332d,[x,y+.28,z+.105],[.12,.12,.015]);for(const dx of[-.025,0,.025])b(0xd9c49a,[x+dx,y+.7,z+.12],[.007,1.3,.008]);}
function counter(c,kind,labels){
 const {b,d,glass}=c,top=kind==='taberna'?0xd4c3a0:kind==='pub'?0x765236:kind==='bakery'?0xd7c9ae:0x697b76;
 if(kind==='music'){
  b(0x596357,[0,.14,-3.6],[8,.28,1.4]);for(const side of[-1,1]){b(d.metal,[side*3.2,.75,-3.6],[1.2,1.5,1.1]);for(const y of[.4,1.1])c.ball(0x1c2b2a,[side*3.2,y,-3.04],[.28,.28,.035]);}return;
 }
 const small=kind==='culture',width=small?4.5:8;
 b(kind==='bakery'?0xd3c9b1:kind==='pub'?0x4c3b2d:small?0x8f7051:d.accent,[0,.54,-3.6],[width,1.08,1.4]);b(top,[0,1.12,-3.6],[width+.15,.09,1.52]);
 if(small)for(const side of[-1,1]){b(0x8f7051,[side*3.2,.42,-3.6],[1.4,.84,1.4]);for(let i=0;i<5;i++)b([d.accent,0xb38a57,0x657c70][i%3],[side*3.2-.5+i*.25,.92,-3.6],[.2,.18,.7]);}
 if(kind==='taberna'||kind==='pastelaria')b(c.tile,[0,.55,-2.885],[7.8,.8,.035]);
 if(['deli','bakery','pastelaria','tapas'].includes(kind)){
  b(0xb8b9a8,[-1.2,1.18,-3.3],[4.1,.05,1]);
  // Actual glass showcase with no opaque fascia hiding the native food.
  const clear=c.meshes.special('identity-vitrine',{color:0xc8e2de,transparent:true,opacity:.19,roughness:.12,depthWrite:false});
  b(clear,[-1.2,1.5,-2.96],[4.2,.6,.025]);b(clear,[-1.2,1.8,-3.3],[4.2,.025,.7]);for(const x of[-3.3,.9])b(d.metal,[x,1.5,-2.94],[.025,.62,.04]);
  for(let i=0;i<12;i++){const x=-2.95+(i%6)*.65,z=-3.42+Math.floor(i/6)*.34;
   if(kind==='pastelaria'){c.c(0xbd8540,[x,1.27,z],[.21,.1,.21]);c.c(0xeac567,[x,1.33,z],[.17,.025,.17]);c.ball(0x97522e,[x+.03,1.35,z],[.06,.008,.07]);}
   else if(kind==='deli'){const ring=c.meshes.custom(c.root,new THREE.TorusGeometry(.15,.07,5,12),0xb48348);ring.rotation.x=Math.PI/2;ring.position.set(x,1.3,z);}
   else if(kind==='tapas'){b(0xe1dcc6,[x,1.24,z],[.45,.025,.25]);c.ball([0x8b9b51,0xd5ae5f,0x8b6043][i%3],[x,1.32,z],[.16,.07,.1]);}
   else c.ball(0xc79550,[x,1.32,z],[.2,.13,.17]);
  }
 }
 b(0x273f43,[2.8,1.48,-3.6],[.7,.6,.13]);b(0x91a5a0,[2.8,1.48,-3.52],[.58,.41,.025]);b(0x263c3f,[2.1,1.2,-3.1],[.25,.12,.35]);b(0xe8ddc7,[3.4,1.3,-3.4],[.35,.32,.4]);
 c.meshes.sign(c.root,labels.cash,[0,.6,-2.85],3.6,'#'+d.accent.toString(16).padStart(6,'0'));
}
function foodRoom(c,city,place,labels){
 const {b,d,glass}=c,ny=city.id==='new-york',madrid=city.id==='madrid',paulista=city.id==='sao-paulo',london=city.id==='london',lisboa=city.id==='lisboa';
 const kind=ny?'deli':madrid?'taberna':paulista?'bakery':london?'pub':lisboa?'pastelaria':'tapas';counter(c,kind,labels);
 const menu=place.id==='tokyo_cafe'?labels.coffee:labels.food;
 c.meshes.sign(c.root,menu,[-4.3,3.9,-5.91],2.5,'#293b35');
 if(madrid){b(0xb7b4a1,[0,2.9,-5.93],[3.1,1.8,.05]);for(const x of[-1.65,1.65])b(d.trim,[x,2.9,-5.87],[.12,2,.12]);for(const y of[1.95,3.85])b(d.trim,[0,y,-5.87],[3.4,.12,.12]);}
 else if(ny||paulista||lisboa)c.meshes.sign(c.root,place.sign,[0,4.75,-5.91],5,city.accent);
 if(london){
  for(const x of[-4.6,4.6]){b(0x62442e,[x,1.3,-5.8],[2.6,2.6,.18]);for(let row=0;row<3;row++){b(0x845f3f,[x,.6+row*.7,-5.55],[2.8,.07,.55]);for(let n=0;n<9;n++)c.c([0x477b53,0x89623d,0x987c42][n%3],[x-1+n*.25,.83+row*.7,-5.53],[.065,.35,.065]);}}
  b(0x3b332a,[5.8,1.55,0],[1.2,3.1,3]);b(0x241f1a,[5.14,.9,0],[.025,1.2,1.5]);b(0xb49363,[5.1,1.6,0],[.18,.15,1.9]);b(c.glow,[5.1,.7,0],[.035,.24,.8]);
  for(const x of[-3.6,3.6])table(c,x,1.4);for(const z of[-1.5,1.5])frameWindow(c,-4.5,2.9,-5.88,2.4,2.5);
 }else{
  const espresso=paulista?0xaeb7ad:0x85938e;b(espresso,[1.7,1.45,-5.35],[1.65,.85,.7]);b(0x273c3d,[1.7,1.28,-4.96],[1.4,.12,.16]);for(const x of[1.2,1.7,2.2]){b(0x314c4a,[x,1.48,-4.94],[.08,.18,.18]);c.c(0xeee6d1,[x,1.15,-4.95],[.1,.16,.1]);}
  for(const x of[-4.65,4.65])for(const z of[-.9,1.55])table(c,x,z,ny?'zinc':madrid||lisboa?'marble':'wood');
  if(madrid||lisboa){for(const x of[-5.7,5.7])b(c.tile,[x,1.2,-5.9],[2.3,2.35,.08]);}
  if(paulista){for(const x of[-5.65,5.65]){b(0x758680,[x,1.5,-5.45],[2,3,1]);for(let row=0;row<5;row++){b(0x334b4c,[x,.35+row*.55,-4.92],[1.85,.06,.7]);for(let n=0;n<5;n++)c.ball(0xc7904c,[x-.7+n*.35,.48+row*.55,-4.75],[.14,.1,.2]);}}}
  if(ny){for(const x of[-4.8,4.8])b(0xe1dec9,[x,1.3,-5.5],[2.4,.1,.7]);b(0x313f3f,[-3.5,2.4,-5.87],[2.1,1.1,.07]);c.meshes.sign(c.root,'BAGELS · FRESH DAILY',[-3.5,2.4,-5.81],1.95,'#263f3e');}
 }
 if(lisboa){b(0x515f5a,[-4.7,1.6,-5.5],[2.3,2.9,.8]);for(const y of[.8,1.55,2.3])b(0x273f40,[-4.7,y,-5.06],[1.95,.5,.03]);}
}
function shopRoom(c,city,place,labels){
 const {d,b,bar}=c,market=place.id==='osaka_arcade';counter(c,city.id==='new-york'?'deli':'grocer',{...labels,cash:city.id==='london'?'MARKET · CHECKOUT':city.id==='lisboa'?'PRODUTOS · CAIXA':labels.cash});
 for(const side of[-1,1])for(const z of[-1.6,1.6])display(c,side*5.8,z,market&&side>0?'ceramics':city.id==='madrid'?'pantry':city.id==='sao-paulo'&&side>0?'coffee':'fruit',market?3:4);
 if(market){for(const x of[-3.6,3.6]){b(d.accent,[x,.6,1.4],[2,1.2,1.4]);for(let n=0;n<15;n++)c.ball([0x9eb153,0xcf8e35,0xb6513e][n%3],[x-.7+(n%5)*.35,1.3,1.1+Math.floor(n/5)*.3],[.16,.13,.16]);b(d.trim,[x,2.8,1.4],[2.7,.1,2]);for(const dx of[-1.1,1.1])b(d.metal,[x+dx,1.4,1.4],[.06,2.8,.06]);}
  for(const z of[-4,0,4]){for(const side of[-1,1])bar(d.metal,[side*6.7,3.7,z],[0,6.4,z],.13);bar(d.metal,[-6.7,3.7,z],[6.7,3.7,z],.12);}const banner=c.meshes.sign(c.root,labels.market,[0,5.55,-3.9],8,city.accent);banner.scale.y*=.45;for(const x of[-3.5,3.5])b(d.metal,[x,6.4,-3.92],[.025,.8,.025]);
 }else{
  // Stock stays inside the established aisle collision envelopes.
  for(const side of[-1,1]){display(c,side*4.4,-.2,city.id==='new-york'?'bread':city.id==='madrid'?'pantry':side>0?'coffee':'fruit',3);}
  c.meshes.sign(c.root,labels.market,[0,3.85,-5.92],8,city.accent);
  for(const side of(city.id==='madrid'?[]:[-1])){b(d.metal,[side*6.7,1.2,-.2],[.3,2.4,5]);b(c.glass,[side*6.5,1.4,-.2],[.04,1.7,4.7]);}
 }
 for(const side of[-1,1])c.meshes.sign(c.root,labels.shelves[side<0?0:2],[side*4.8,3.3,-5.92],2.6,city.accent);
}
function cultureRoom(c,city,place,labels){
 const {d,b,bar}=c,books=place.style==='books',music=place.style==='music';
 const cultureCash=city.id==='new-york'||city.id==='london'?(books?'BOOKS · CHECKOUT':'COMMUNITY DESK'):city.id==='madrid'||city.id==='barcelona'?(books?'LIBROS · CAJA':'ACTIVIDADES DEL BARRIO'):(books?'LIVROS · CAIXA':'RECEPÇÃO · ATIVIDADES');
 counter(c,music?'music':'culture',{...labels,cash:cultureCash});
 const title=c.meshes.sign(c.root,books?labels.books:music?labels.music:labels.community,[0,5,-5.91],4,city.accent);title.scale.y*=.4;
 if(books){
  for(const x of[-3.6,3.6]){
   b(0x795b40,[x,2.35,-5.8],[4.5,4.3,.2]);
   for(let row=0;row<5;row++){const y=.65+row*.75;b(d.trim,[x,y,-5.5],[4.6,.06,.65]);for(let n=0;n<15;n++){b([0x775640,0x657e65,0xab7045,0x405e69][(n+row)%4],[x-2+n*.285,y+.3,-5.45],[.2,.58,.32]);b(0xdfd1a6,[x-2+n*.285,y+.41,-5.275],[.14,.02,.025]);}}
   if(city.id==='madrid')c.arch(x,3.3,-5.15,1.9,d.trim);
  }
 }else if(music){
  for(const x of[-4,0,4]){b(0x58655a,[x,2.9,-5.92],[1.5,2.6,.08]);for(let i=0;i<8;i++)b(0x907856,[x-.65+i*.18,2.9,-5.84],[.065,2.4,.07]);}
  if(city.id==='new-york'){b(0x273433,[2.5,1.5,-5.3],[2.5,.9,.85]);for(let n=0;n<18;n++)b(n%7===2?0x1c2827:0xe4d8ba,[1.35+n*.13,1.14,-4.81],[.11,.04,.35]);for(const x of[1.5,3.5])b(0x273433,[x,.5,-5.3],[.12,1,.12]);}
 }else if(city.id!=='madrid'){
  for(const [index,x]of[-3.8,0,3.8].entries()){
   b(d.trim,[x,2.95,-5.88],[2.8,2.9,.08]);b([0x537d86,0xbc734f,0x8d9a5e][index],[x,2.95,-5.82],[2.55,2.65,.035]);
   b([0xdab66b,0x54775f,0xd6ba94][index],[x-.3,2.8,-5.79],[1.1,1.5,.018]);c.c(0xe7d9b4,[x+.6,3.4,-5.76],[.4,.02,.4]).rotation.x=Math.PI/2;
  }
 }
 if(books){for(const side of[-1,1])for(const z of[-1.6,1.6])display(c,side*5.8,z,'books',6);for(const x of[-3.6,3.6]){table(c,x,1.4,city.id==='madrid'?'round':'wood');for(let i=0;i<6;i++)b([0x885b41,0x476857,0xc4aa78][i%3],[x-.5+i*.19,.9+i*.035,1.4],[.55,.04,.65]);}
  if(city.id==='new-york'){for(const x of[-6,6])b(d.metal,[x,3.3,-4.8],[.1,6.6,.1]);for(const z of[-4.5,0,4.5])bar(d.metal,[-7,6,z],[7,6,z],.17);}
  if(city.id==='sao-paulo'){b(0xb1b4a5,[0,5.6,-4.85],[14,.35,2]);for(const x of[-5.8,5.8])b(0x9ca79c,[x,2.8,-4.85],[.6,5.6,.6]);for(let x=-6.7;x<=6.7;x+=.6)b(d.accent,[x,6,-3.8],[.035,.7,.04]);}
 }else if(music){
  if(city.id==='new-york'){
   for(const side of[-1,1]){b(0x263637,[side*5.8,1.3,0],[1.1,2.6,2.5]);for(const z of[-.7,.7])c.c(0x172729,[side*5.2,1.4,z],[.4,.08,.4]).rotation.z=Math.PI/2;}
   for(const [x,y,z,r]of[[-2.5,.9,-5.1,.55],[-3.3,1.5,-5.2,.32],[-1.7,1.5,-5.2,.32]]){const drum=c.c(0x794a36,[x,y,z],[r,.35,r]);drum.rotation.x=Math.PI/2;}
   c.c(0xc5a760,[-3.7,2,-5],[.65,.035,.65]);b(d.metal,[-3.7,1,-5],[.04,2,.04]);
  }else{for(const x of[-5.5,5.5])for(const z of[-1.5,1.5])guitar(c,x,1,z);b(d.accent,[-4.4,.45,-5.3],[1,.9,.6]);for(let n=0;n<4;n++)c.c(0xaf8250,[3.4+n*.5,.7,-5.3],[.2,1.1,.2]);}
  b(0x2e3c3b,[0,1.55,-5.6],[3,.15,.6]);for(let n=0;n<22;n++)b(n%7===2?0x253130:0xe0d9bd,[-1.4+n*.13,1.66,-5.4],[.11,.06,.35]);
 }else{
  for(const x of[-3.6,3.6]){table(c,x,1.4);b(0xe9dcc1,[x,.9,1.4],[.8,.02,.6]);}
  for(const side of[-1,1]){b(d.trim,[side*6.1,2.2,-4.5],[1.1,2.6,.15]);b([d.accent,0xb68857][side<0?0:1],[side*6.1,2.2,-4.39],[.85,2.3,.03]);}
  if(city.id==='madrid'){
   for(const x of[-5.5,0,5.5]){c.arch(x,4.5,-6.1,2,d.trim);for(const side of[-1,1])b(d.trim,[x+side*2,2.25,-6.1],[.23,4.5,.25]);}b(c.floor,[0,-.05,-9.5],[14,.1,7]);c.c(d.trim,[0,.4,-9],[1.5,.8,1.5]);c.c(0x508b8e,[0,.85,-9],[1.3,.04,1.3]);
  }else if(city.id==='sao-paulo'){for(const x of[-6.2,6.2]){b(0xa3ada3,[x,2.9,-4.5],[.65,5.8,.65]);}b(0xb54334,[0,5.8,-5],[14,.7,1]);b(c.glass,[0,3.3,-6.02],[11,4.2,.04]);}
 }
}
export function makeCityInterior(meshes,language,scene){
 const world=worldCatalog(language),place=world.locations.find(p=>p.id===scene),city=world.city(scene),root=new THREE.Group(),c=cityCraft(meshes,root,city,{interior:true}),{d,b}=c,labels=text[city.id];
 root.name=place.title;root.userData={worldCity:city.id,worldLanguage:language,cityDesign:d.revision,cityArchitecture:d.facade,roomProgram:place.style||'cafe',cityLight:{color:city.id==='london'?0xffd6a6:city.id==='sao-paulo'?0xf0f1d7:city.id==='madrid'?0xffe1b4:0xffe9cc,power:city.id==='london'?23:26},cityFeatures:[...d.features]};
 const station=place.style==='station',market=place.style==='arcade',courtyard=place.style==='community'&&city.id==='madrid';const h=market||station||city.id==='sao-paulo'?6.8:city.id==='new-york'?6.2:5.5;
 const wall=city.id==='new-york'||city.id==='london'?c.brick:meshes.surface('concrete',5,city.id==='madrid'?0xe9c99e:city.id==='sao-paulo'?0xb8beb2:0xe6dfc8);
 b(c.floor,[0,-.1,0],[14,.2,12]);
 if(station){b(wall,[-1.75,h/2,-6.15],[10.5,h,.3]).name='boarding-lobby-wall';b(wall,[6.75,h/2,-6.15],[.5,h,.3]).name='boarding-lobby-right';b(wall,[5,(h+4.1)/2,-6.15],[3,h-4.1,.3]).name='boarding-lobby-header';}
 else if(!courtyard)b(wall,[0,h/2,-6.15],[14.3,h,.3]);
 for(const side of[-1,1]){b(wall,[side*7.15,h/2,0],[.3,h,12]);
  if(scene==='tokyo_cafe'||scene==='tokyo_konbini'){
   const clear=meshes.special('city-entry-glass-'+city.id,{color:0xc7dddb,transparent:true,opacity:.09,roughness:.15,depthWrite:false});b(clear,[side*4.1,2.65,6.1],[6,4.7,.04]);b(d.trim,[side*4.1,.18,6.1],[6,.36,.15]);b(d.trim,[side*6.9,2.65,6.1],[.15,5.3,.18]);b(d.trim,[side*4.1,5.1,6.1],[6,.2,.18]);
  }else b(wall,[side*4.1,h/2,6.15],[6,h,.3]);b(d.accent,[side*7.0,.65,0],[.06,1.3,11.95]);}
 // A broad open entry always matches the shared accessible exit.
 for(const x of[-1.05,1.05])b(d.trim,[x,1.7,6.05],[.15,3.4,.15]);b(d.trim,[0,3.45,6.05],[2.25,.15,.15]);
 const roofless=courtyard||market;
 if(!roofless)b(d.ceiling,[0,h+.1,0],[14,.2,12]);
 if(market){b(c.glass,[0,h+.45,0],[14,.08,12]);}
 if(city.id==='new-york'||city.id==='london')for(const z of[-4.6,0,4.6]){b(d.roof,[0,h-.1,z],[14,.2,.18]);for(const side of[-1,1])b(d.roof,[side*6.8,h/2,z],[.16,h,.16]);}
 if(city.id==='madrid'||city.id==='lisboa')for(const side of[-1,1])b(c.tile,[side*6.97,1.25,0],[.035,2.45,11.9]);
 for(const x of[-4,4])for(const z of[-2.5,2.7]){c.c(d.metal,[x,h-.35,z],[.025,.7,.025]);c.meshes.shape(root,'cone',city.id==='sao-paulo'?0xe3d8bd:d.accent,[x,h-.85,z],[.45,.45,.45]);b(c.glow,[x,h-1.08,z],[.6,.04,.6]);}
 for(const side of[-1,1]){const plant=new THREE.Group();plant.position.set(side*6.3,0,-4.8);root.add(plant);meshes.shape(plant,'cylinder',d.accent,[0,.38,0],[.33,.75,.33]);meshes.shape(plant,'cylinder',0x536e46,[0,1,0],[.025,1.2,.025]);for(let n=0;n<6;n++){const leaf=meshes.shape(plant,'sphere',0x54764b,[Math.sin(n)*.25,.9+n*.14,Math.cos(n)*.2],[.55,.08,.22]);leaf.rotation.y=n*1.2;leaf.rotation.z=n%2?.3:-.3;}}
 if(station){
  counter(c,'terminal',{...labels,cash:language==='en'?'DEPARTURES · INFORMATION':language==='es'?'INFORMACIÓN · TRENES':'INFORMAÇÕES · EMBARQUE'});const departures=meshes.sign(root,place.sign,[0,4.95,-5.94],8,city.accent);departures.scale.y*=.4;
  meshes.sign(root,world.definition.mode==='flight'?language==='pt'?'EMBARQUE →':'BOARDING →':'ANDENES →',[4.8,3.25,-6.08],3,city.accent);
  for(const side of[-1,1]){b(d.accent,[side*5.75,1.1,1.4],[1.4,.12,2.7]);b(d.accent,[side*6.2,1.5,1.4],[.15,.8,2.7]);for(const z of[.6,2.2])b(d.metal,[side*5.75,.5,z],[.6,1,.06]);b(d.metal,[side*5.8,1.25,-2],[1.2,2.5,.65]);b(c.glass,[side*5.8,1.55,-1.65],[.9,1.4,.03]);}
  const route=world.routes.find(r=>r.scene===scene);
  if(world.definition.mode==='flight')makeAirportBoarding(root,meshes,route);else makeEuropeanBoarding(root,meshes,route);
  if(city.id==='madrid'){for(const z of[-4,0,4]){const a=c.arch(0,3.9,z,6.8,d.metal);a.scale.y=.35;}for(const x of[-5.2,-2.7,0,2.7])frameWindow(c,x,3,-5.93,1.8,2.3);}
  if(city.id==='barcelona')for(const z of[-4,0,4]){c.bar(d.metal,[-7,4,z],[0,6.6,z],.12);c.bar(d.metal,[0,6.6,z],[7,4,z],.12);}
 }else if(scene==='tokyo_cafe'||place.style==='food')foodRoom(c,city,place,labels);
 else if(scene==='tokyo_konbini'||market)shopRoom(c,city,place,labels);
 else cultureRoom(c,city,place,labels);
 meshes.sign(root,labels.exit,[0,3.72,6],1.8,city.accent).rotation.y=Math.PI;
 return meshes.batch(root);
}
