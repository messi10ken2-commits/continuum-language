// Playable, independently drawn street plans, not a geographic survey. The
// Gran Vía axis is rotated for the existing entry; blocks are compressed.
// https://www.madrid.es/UnidadesDescentralizadas/UDCMedios/noticias/2010/05Mayo/11Martes/NotasPrensa/VillanuevaMapaGranV%C3%ADa/ficheros/Plano%20GV.PDF
// https://ajuntament.barcelona.cat/comerc/sites/default/files/2024-02/%5BPDF%5D%20Barcelona%2C%20ciutat%20i%20comer%C3%A7_CAT_compressed.pdf#page=69
// https://ajuntament.barcelona.cat/eixample/ca/coneixeu-el-districte/interiors-dilla
// https://www.barcelonaturisme.com/files/5445-7577-Imagen/arc-triomf-barcelona-pf-c1.jpg
// All geometry and paint are original. No map tiles or photographs at runtime.
const road=(id,width,points)=>({id,width,points});
const zone=(x,z,width,depth,turn=0)=>({x,z,width,depth,turn});
const lot=(kind,x,z,width,depth,height,turn=0)=>({kind,...zone(x,z,width,depth,turn),height});
const pin=(id,b)=>({id,...zone(b.x,b.z,b.width,b.depth,b.turn)});
const sides=[-1,1];

// Three bearings: Plaza de España > Callao > Red de San Luis > Alcalá.
// The fan on the west side leads to a small, open square; it is not another
// cross-street grid. Corner houses address the actual tangent of the avenue.
const granVia=[[0,34],[0,47],[-19,85],[-10,138],[-43,185]];
const ronda=[[-43,185],[-8,194],[24,183],[58,163],[66,126],[56,82],[40,59],[0,47]];
function frontage(kind,segment,t,side,width,depth,height){
 const [ax,az]=granVia[segment],[bx,bz]=granVia[segment+1];
 const dx=bx-ax,dz=bz-az,offset=side*(10+depth/2)/Math.hypot(dx,dz);
 return lot(kind,ax+t*dx+offset*dz,az+t*dz-offset*dx,width,depth,height,Math.atan2(-side*dz,side*dx));
}
const madridBlocks=[
 frontage('cine-callao',1,.602,1,12.7,10,17),
 frontage('reloj',2,.62,1,17,12,24),
 frontage('cupula',3,.62,1,12.9,10,19),
 frontage('miradores',1,.53,-1,13,9,15),
 frontage('miradores',2,.31,-1,10,8,17),
 frontage('miradores',2,.57,-1,16.4,9,15.8),
 frontage('miradores',3,.32,1,17.4,11,17),
 frontage('miradores',3,.48,-1,17,11,16),
];
const callaoTrees=[[-40,79],[-40,85],[-35,75.8]];
const madrid={
 park:{x:-2.4,z:18.4,yaw:Math.PI},
 roads:[
  road('gran-via',13,granVia),road('ronda',9,ronda),
  road('cuesta-de-santo-domingo',8,[[0,47],[-44,43],[-69,74],[-72,101],[-63,126]]),
  road('cuesta-de-sol',8,[[-19,85],[-42,95],[-53,104],[-63,126],[-62,155],[-43,185]]),
  road('montera',7,[[-63,126],[-10,138],[24,129],[66,126]]),
  road('san-bernardo',7,[[-19,85],[20,96],[56,82]]),
  road('fuencarral',7,[[40,59],[20,96],[24,129],[24,183]]),
  road('chueca',6,[[24,129],[44,144],[58,163]]),
 ],
 loop:[...granVia.slice(1),...ronda.slice(1,-1)],
 blocks:madridBlocks,
 landmarks:[pin('callao',madridBlocks[0]),pin('telefonica',madridBlocks[1]),pin('alcala',madridBlocks[2])],
 surfaces:[{...zone(-34,82,15,10),y:.077}],
 noBuild:[zone(-34,82,19,14),zone(-52,126,9,17)],
 exclusions:[...callaoTrees.map(([x,z])=>zone(x,z,.65,.65)),
  ...sides.flatMap(s=>[9,17,26].map(z=>zone(s*5.5,z,1,1))),
  ...sides.flatMap(s=>[-9,8,27].map(z=>zone(s*6,z,.13,.13)))],
};

export const barcelonaCourt={
 // The market is an open-sided hall, not a building-sized box collider.
 marketAisles:[-29,-22,-15],
 get marketPosts(){return this.marketAisles.flatMap(x=>sides.map(s=>zone(x+s*3.3,25.2,.37,.4)));},
 // Split the middle stand so the tiled plaza has a direct walk-in aisle.
 get marketCounters(){return this.marketAisles.flatMap(x=>x===-22?
  sides.map(side=>zone(x+side*1.77,26.24,1.8,.91)):[zone(x,26.24,5.34,.91)]);},
 marketGlass:zone(-22,33.42,20.9,.56),
 // Keep the diagonal from the entry spawn to the driver's door clear.
 benches:sides.flatMap(s=>[-19,-7,s<0?13.25:7,19].map(z=>zone(s*6,z,1.02,2.7))),
 seats:Array.from({length:15},(_,i)=>{
  const turn=(i/14-.5)*Math.PI;
  return zone(-16+Math.sin(turn)*2.6,15+Math.cos(turn)*2.6,.69,.8,turn);
 }),
 pots:sides.map(s=>zone(-16+s*3.45,14.1,1.28,1.28)),
};

// The ring is built from the same jamb-to-jamb segments used for collision.
// Four open courtyards, each reached through a broad slot in the street wall;
// the diagonal corner cuts are real passages, not rectangular invisible walls.
function court(x,z,height){
 const block={...lot('illa',x,z,28,29,height),open:true};
 const half=14,deep=14.5,cut=6,back=Math.sign(x),end=half-cut,d=deep-cut;
 const path=[[half, -d],[half,d],[end,deep],[-end,deep],[-half,d],[-half,2.6],[-half,-2.6],[-half,-d],[-end,-deep],[end,-deep],[half,-d]];
 const walls=[];
 for(let i=1;i<path.length;i++){
  if(i===6)continue;
  const [u,v]=path[i-1],[p,q]=path[i],dx=back*(p-u),dz=q-v;
  const normalX=dz/Math.hypot(dx,dz)*back,normalZ=-dx/Math.hypot(dx,dz)*back;
  const depth=4.8,faceX=x+(u+p)*back/2,faceZ=z+(v+q)/2;
  const b=zone(faceX-normalX*depth/2,faceZ-normalZ*depth/2,Math.hypot(dx,dz),depth,Math.atan2(normalX,normalZ));
  walls.push({...b,faceX,faceZ,corner:!!(dz&&dx),gate:i===5||i===7});
 }
 return {...block,walls};
}
const illes=[court(-36.5,78,16),court(36.5,78,18),court(-36.5,170,18.7),court(36.5,170,16.9)];
const passeigPalms=sides.flatMap(s=>[74,83,92].map(z=>[s*7.3,z]));
const patioTrees=illes.map((b,i)=>[b.x+Math.sign(b.x)*3,b.z+(i%2?-2.4:2.4)]);
const grove=sides.flatMap(s=>[161,170,179].map(z=>[s*5.7,z]));
const arcPiers=sides.map(s=>zone(s*4.6,65.5,3.2,3.8));
const avenue=s=>[[0,39],[s*14,55],[s*14,101],[s*14,147],[s*14,193]];
const diagonalZ=x=>124+x*23/59;
const barcelona={
 park:{x:-2.4,z:10,yaw:Math.PI},
 roads:[
  road('passeig-de-sant-joan',8.5,[[0,34],...avenue(-1)]),
  road('lluis-companys',8.5,avenue(1)),
  road('consell-de-cent',7.8,[[-59,55],[59,55]]),
  road('gran-via-de-les-corts-catalanes',10,[[-59,101],[59,101]]),
  road('arago',9,[[-59,147],[59,147]]),
  road('valencia',7.8,[[-59,193],[59,193]]),
  road('roger-de-flor',8,[[-59,55],[-59,193]]),
  road('bailen',8,[[59,55],[59,193]]),
  road('avinguda-diagonal',12,[[-59,101],[59,147]]),
 ],
 loop:[[-14,55],[-14,101],[-59,101],[-59,147],[-59,193],[59,193],[59,147],[14,diagonalZ(14)],[14,55]],
 blocks:illes,
 landmarks:[{id:'arc-de-triomf',...zone(0,65.5,12.4,3.8),open:true}],
 surfaces:[{...zone(0,77.25,17.8,36.4),y:.077},{...zone(0,170,17,33),y:.077},
  ...illes.map(b=>({...zone(b.x,b.z,16.8,17.8),y:.077}))],
 noBuild:[zone(0,49,8,12),zone(0,77.5,19,39),zone(0,171,18,35),...illes],
 exclusions:[...barcelonaCourt.benches,
  ...barcelonaCourt.marketPosts,...barcelonaCourt.marketCounters,barcelonaCourt.marketGlass,
  ...sides.flatMap(s=>[-5,9,21].map(z=>zone(s*(z===-5?9:6),z,.13,.13))),
  ...barcelonaCourt.seats,...barcelonaCourt.pots,...arcPiers,
  ...[...passeigPalms,...patioTrees,...grove].map(([x,z])=>zone(x,z,.68,.68)),
  ...illes.flatMap(b=>b.walls)],
};
export const plans={madrid,barcelona};

// One daylight atlas and a second map with only lit pixels. Each street face
// starts at a different bay. The stone remains dark when the shops light up.
function paintBays(c,n,bcn,night){
 const r=(color,...box)=>{c.fillStyle=color;c.fillRect(...box);};
 const gradient=(x,y,h,stops)=>{
  const g=c.createLinearGradient(x,y,x,y+h);
  for(const [p,color] of stops)g.addColorStop(p,color);
  return g;
 };
 const stone=bcn?'#d0b699':'#e9dbbf',trim=bcn?'#eedec6':'#fff2d8',iron=bcn?'#294139':'#302f33';
 r(night?'#000':stone,0,0,n,n);
 if(!night){
  for(let y=0;y<816;y+=17){
   r('#513b2738',0,y,n,1);r('#fffae261',0,y+1,n,1);
   for(let x=(y%34?32:0);x<n;x+=64)r('#6f574827',x,y,1,17);
  }
  // Deterministic mineral variation and rain runs below the cornices.
  let seed=bcn?371:828;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<13500;i++)r(i%2?'#331a1011':'#fff5cf26',rnd()*n,rnd()*816,1+rnd()*3,i%9?1+rnd()*2:13+rnd()*65);
 }
 for(let row=0;row<6;row++)for(let j=0;j<8;j++){
  const seed=(row*29+j*43+row*j*11)%71,lit=seed%4===0||(row===5&&j%3===1);
  const x=j*128,y=row*136;
  c.save();c.translate(x,y);
  if(!night){
   r(gradient(0,0,28,[[0,'#21180e64'],[1,'#39251400']]),0,0,128,28);
   r('#46362172',25,15,84,108);r(trim,20,12,84,105);
   r('#705946',25,16,75,97);r('#392e27',29,18,70,94);
   if(!bcn){
    r('#795845',14,12,98,5);r(trim,13,7,100,6);r('#f4e4c6',55,5,17,17);
   }
  }
  if(!night||lit){
   const tone=night?[['#d38e47','#ffde99','#734328'],['#a7967b','#e6d7bd','#543a29']][seed%2]:
    [['#9aacaf','#415361','#263136'],['#a6acad','#696867','#303639'],['#869ba5','#2e4853','#252828']][seed%3];
   r(gradient(0,21,90,[[0,tone[0]],[.47,tone[1]],[1,tone[2]]]),31,21,65,90);
   if(!night)for(let k=0;k<6;k++){
    const top=44+(seed*3+k*17)%22;r('#202a337d',31+k*10.75,top,10.8,111-top);
    r('#d6d4ba38',33+k*10.75,top+4,4,5);
   }
   if(seed%5<2)r(night?'#82502e':'#e3d6be73',32,24,13,84);
   if(lit)r(night?'#fffbc8':'#ffdb9c',50,33,22,2);
   const framework=night?'#000':iron;
   r(framework,62,21,4,90);r(framework,31,47,65,3);r(framework,31,83,65,2);
   if(bcn){
    const drop=[4,23,41,84,12,34][seed%6];
    r(night?'#000':'#365147',29,17,69,drop);
    if(!night)for(let k=20;k<17+drop;k+=4)r('#111e1c83',30,k,67,1.65);
   }
   for(let k=17;k<116;k+=6)r(framework,k,81,1.6,32);
   r(framework,15,79,101,3);r(framework,15,102,101,1);
   if(!night&&seed%6===0){
    r('#955240',31,101,34,10);
    for(let k=0;k<12;k++)r(k%3?'#536139':'#6f8457',28+3*k,93-(k*7)%13,5,11);
   }
  }
  if(!night){r('#5b473563',13,116,107,10);r(trim,12,111,104,6);}
  c.restore();
 }
 const labels=bcn?['FORN DE PA','TALLER','CAFÈ','LLIBRERIA','FLORS','CELLER','FRUITA','TEIXITS']:
  ['LIBRERÍA','PANADERÍA','TEATRO','GALERÍA','FRUTERÍA','CAFÉ','FLORES','TABERNA'];
 const fascias=bcn?['#59392a','#254036','#214c4a','#5a343b','#644524','#31413a','#486248','#304354']:
  ['#2d4254','#77432c','#602f2c','#504740','#4a5c38','#593633','#314941','#683328'];
 for(let j=0;j<8;j++){
  c.save();c.translate(j*128,816);
  if(!night){
   r(j%2?'#73675a':'#554739',0,0,128,208);
   for(const x of[0,119])r(stone,x,0,9,208);
   r(iron,9,42,110,166);r('#363233',0,188,128,20);
  }
  const glazed=!night||j%5!==1;
  if(glazed){
   r(gradient(0,49,135,[[0,night?'#7c4726':'#758995'],[.48,night?'#d9a762':'#534d3e'],[1,night?'#261712':'#1f272d']]),14,48,100,135);
   for(let k=0;k<3;k++){
    const x=25+30*k;
    r('#302c2a',x+4,48,1,16+k%2*8);r(night?'#fff3bc':'#ffcf7b',x,64+k%2*8,10,5);
   }
   // Shop goods belong to the sign above the glass, including after dark.
   const label=labels[j];
   if(/FLOR|FRUIT|FRUT/.test(label)){
    for(let k=0;k<18;k++){
     const bx=17+k%9*10,by=140-Math.floor(k/9)*14;
     r('#80644a',bx,by-9,10,9);
     r(['#a44338','#d2aa51','#8f5138','#658049'][(k+j)%4],bx+1,by-13,8,7);
     if(/FLOR/.test(label))r('#375635',bx+4,by-7,2,6);
    }
   }else if(/LLIBR|LIBR/.test(label)){
    for(let shelf=0;shelf<2;shelf++)for(let k=0;k<18;k++){
     const h=8+(7*k+j)%14;
     r(['#754229','#bd9360','#6e6b56','#76452c','#41484b'][(k+j)%5],17+k*5.2,139-h-23*shelf,4.7,h);
    }
    r('#422e21',15,116,98,3);
   }else if(/TEATRO|GALERÍA|TEIXITS|TALLER/.test(label)){
    for(const bx of[21,54,87]){
     r('#bc9c74',bx,100,19,34);r(bx===54?'#355268':'#824839',bx+2,102,15,22);
     r('#4e3e37',bx+3,128,13,2);
    }
   }else{
    for(let k=0;k<11;k++){
     const h=8+(7*k+j)%12,bx=18+k*8.35;
     r(['#755030','#af8052','#606a52','#72432b','#455143'][(k+j)%5],bx,139-h,6.3,h);
     r('#7d8267',bx+1.5,132-h,3,7);r('#d2be96',bx+1,134,5,3);
    }
   }
   r(night?'#150e0c':'#332826',15,139,98,5);
   r(night?'#362a23':'#937152',15,149,98,19);
   for(const x of [44,82])r('#171b1d',x,47,4,137);
   r('#171b1d',14,86,100,5);
   r('#d4e2e42a',17,62,21,113);r('#e9ece22a',50,106,26,2);
  }
  r(night?'#161615':fascias[j],6,8,116,33);
  if(!night)for(const y of[11,37])r('#ffebc95e',10,y,108,1);
  c.font='bold 15px serif';c.fillStyle=night?'#ffcf77':'#fff4d5';c.textAlign='center';
  c.fillText(labels[j],64,29,106);
  if(!night){r('#130e0873',6,41,116,7);r(trim,0,0,128,6);}
  c.restore();
 }
}
function pave(c,n,bcn){
 const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args);};
 rect(bcn?'#9f806e':'#9f9285',0,0,n,n);
 const colors=bcn?['#c39d84','#c69679','#caa68e','#bc957e']:['#b6ab9b','#b6ac9c','#c6bca9','#b7a99b'];
 for(let j=0;j<64;j++)for(let k=-1;k<32;k++){
  const x=k*32+(j%2)*16,z=j*16;
  rect(colors[Math.abs((j*71+k*41+j*k*7)%4)],x,z,31,15);
  rect('#fff2da3d',x,z,30,.8);
 }
 for(const x of [80,944]){
  rect('#ebd6b7',x-21,0,42,n);rect('#595653',x-16,0,32,n);
  for(let k=0;k<32;k++){c.save();c.translate(x,k*32+16);c.rotate(Math.PI/4);rect('#e6d4bb',-7,-7,14,14);c.restore();}
 }
 let seed=83;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 for(let j=0;j<14500;j++)rect(j%2?'#201e2615':'#f3efdc22',rnd()*n,rnd()*n,1+j%5,1+j%3);
}

// The two car bays sit in existing, very different contexts: dressed granite
// on the edge of a Madrid plaza vs worn asphalt in front of Barcelona market.
// A single decal carries the lane seams, gutter slots and bay, not new objects.
function approach(c,n,bcn){
 const rect=(ink,...args)=>{c.fillStyle=ink;c.fillRect(...args);};
 const day=bcn?'#535658':'#ab9d8d',line=bcn?'#dfdbc9':'#efe3c9';
 let seed=bcn?8843:13691;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 rect(day,0,0,n,n);
 if(bcn){
  // Faded road patches and tire tracks.
  for(const x of [89,329,596,889]){
   const g=c.createLinearGradient(x-90,0,x+90,0);
   g.addColorStop(0,'#1e151100');g.addColorStop(.5,'#16151442');g.addColorStop(1,'#1e151100');
   rect(g,x-90,0,180,n);
  }
  for(let i=0;i<23;i++)rect(i%3?'#26282918':'#d2ccc014',rng()*840,rng()*n,18+rng()*333,13+rng()*111);
  for(const y of[14,489])for(let x=53;x<n-52;x+=116)rect(line,x,y,59,66);
  for(let y=103;y<n;y+=141)if(y<440||y>560)rect(line,505,y,13,62);
 }else{
  for(let j=0;j<100;j++)for(let i=-1;i<16;i++){
   const x=64*i+(j%2)*32,y=j*10.24;
   rect(['#b5a793','#b6a593','#ac9c8a','#b2a493'][Math.floor(rng()*4)],x,y,63,10);
   rect('#6b6159a1',x,y,64,.7);rect('#f2e7d658',x,y+1,64,.61);
   rect('#574f465a',x,y,.97,10);
  }
  for(const x of[83,933])rect('#746a61',x,0,9,n);
 }
 const top=bcn?95:233,bottom=bcn?270:483;
 for(const x of[35,373]){
  rect(bcn?'#709db7':'#d9cbb0',x,top,9,bottom-top);
  for(const y of [top,bottom])rect(line,x===35?x:x-66,y,74,4.1);
 }
 for(const x of [8,995]){
  rect(bcn?'#272c2d':'#6c655e',x,0,21,n);
  for(let y=0;y<n;y+=29)rect('#b7b6ac8a',x,y,21,1);
  for(const y of[348,718]){
   const u=x===8?x+24:x-41;
   rect('#454643',u,y,41,26);for(let k=0;k<8;k++)rect('#191b1d',u+4,y+1+k*3,33,1.5);
  }
 }
 for(let i=0;i<27000;i++)rect(i%2?'#10121928':'#fff6e532',rng()*n,rng()*n,1+rng()*4,.38+rng()*1.6);
}

export function addLocalFeatures({meshes:m,root,THREE:T,plan,district}){
 const bcn=district==='barcelona';
 const stone=m.surface('concrete',3,bcn?0xd0b598:0xf2dec2),trim=bcn?0xe1c9aa:0xe9d4ae,
  iron=bcn?0x30443f:0x383a3b,shade=bcn?0x426451:0x713a36;
 const box=(g,color,x,y,z,w,h,d)=>m.shape(g,'box',color,[x,y,z],[w,h,d]);
 const group=(parent,name,x,z,turn=0)=>{
  const g=new T.Group();g.name=name;g.position.set(x,0,z);g.rotation.y=turn;parent.add(g);return g;
 };
 const atlas=m.canvasMaterial('es-stone-'+district,(c,n)=>paintBays(c,n,bcn,false),{roughness:.72,emissive:0xffffff});
 atlas.emissiveMap=m.canvasMaterial('es-interiors-'+district,(c,n)=>paintBays(c,n,bcn,true)).map;
 for(const texture of [atlas.map,atlas.emissiveMap]){
  texture.wrapS=T.RepeatWrapping;texture.needsUpdate=true;
 }
 atlas.userData.tokyoNight={day:0,night:.64};
 // World-size bays, instead of stretching a fixed number of repeated floors.
 // Split first storeys off so shop signs stay at walking scale on taller façades.
 function face(parent,x,z,turn,w,h,seed,detail=0){
  const g=group(parent,'Street frontage',x,z,turn);
  const floors=Math.min(6,Math.max(1,Math.round((h-3.7)/3.18)));
  const columns=Math.max(1,Math.round(w/2.9));
  const rise=(h-3.7)/floors;
  function band(y,t,v0,v1){
   const geo=new T.PlaneGeometry(w,t),uv=geo.attributes.uv;
   for(let i=0;i<uv.count;i++){
    uv.setXY(i,(seed%8+uv.getX(i)*columns)/8,(v0+(v1-v0)*uv.getY(i))/1024);
   }
   const f=m.custom(g,geo,atlas);f.position.set(0,y+t/2,.023);f.castShadow=false;
  }
  band(.04,3.66,.6,207.5);band(3.7,h-3.7,208.4,207.6+136*floors);
  if(!detail)return;
  box(g,trim,0,h,.035,w+.09,.31,.46);
  box(g,trim,0,3.72,.09,w+.04,.15,.39);
  if(detail===1)return;
  // Real projecting stone sills and iron rails cast relief in the slant view.
  for(let i=0;i<floors;i++){
   const y=3.7+i*rise+.14*rise;
   box(g,trim,0,y,.14,w-.1,.115,.42);
   box(g,iron,0,y+.69,.34,w-.14,.065,.054);
   for(let k=0;k<=columns;k++)box(g,iron,(k/columns-.5)*(w-.2),y+.34,.34,.044,.68,.045);
  }
  if(seed%3!==2){
   const awning=box(g,shade,0,2.68,.49,w*.85,.085,1.05);
   awning.rotation.x=.26;
   box(g,shade,0,2.45,.992,w*.85,.17,.07);
  }
  for(const s of sides)box(g,trim,s*(w/2-.11),h/2,.05,.24,h,.21);
 }
 const bay=m.canvasMaterial('es-approach-'+district,(c,n)=>approach(c,n,bcn),
  {roughness:.91,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const entrance=m.shape(root,'plane',bay,[0,bcn?.073:.024,bcn?21:22],[8,bcn?34:24,1]);
 entrance.rotation.x=-Math.PI/2;entrance.name='Plaza approach · '+district;
 const paving=m.canvasMaterial('es-court-'+district,(c,n)=>pave(c,n,bcn),{roughness:.92});
 for(const {x,z,width,depth,y} of plan.surfaces||[]){
  const slab=m.shape(root,'plane',paving,[x,y,z],[width,depth,1]);
  slab.rotation.x=-Math.PI/2;slab.name=bcn?'Passeig de Lluís Companys':'Plaza del Callao';
 }
 // Shared bark and cutout leaves batch with the avenue furniture. Street
 // trees cost ~180 triangles instead of duplicating the full hero-tree rig.
 const bark=m.surface('bark',2),foliage=m.foliage();
 function patioTree(x,z,seed){
  const h=4.3+(seed*7%5)*.36,canopy=1.82+(seed%4)*.12;
  const base=group(root,bcn?'Plàtan del pati':'Plátano de sombra',x,z,seed);
  box(base,iron,0,.081,0,1.18,.018,1.18).castShadow=false;
  for(let j=0;j<6;j++){
   const a=j*1.047;
   const fern=m.shape(base,'plane',foliage,[Math.cos(a)*.32,.203,Math.sin(a)*.32],[.69,.32,1]);
   fern.rotation.set(-.32,a,Math.cos(a)*.21);
  }
  m.shape(base,'branch',bark,[0,h*.43,0],[.172,h*.86,.172]);
  for(let j=0;j<4;j++){
   const a=1.57*j+.13;
   const arm=m.shape(base,'branch',bark,[Math.sin(a)*.56,h*.72,Math.cos(a)*.56],[.088,1.76,.088]);
   arm.rotation.set(Math.cos(a)*.73,0,-Math.sin(a)*.73);
  }
  for(let j=0;j<41;j++){
   const a=j*2.4+seed,dy=Math.sin(j*1.282),r=canopy*(.49+(j%5)*.1)*Math.sqrt(1-dy*dy);
   const leaf=m.shape(base,'plane',foliage,[Math.sin(a)*r,h+dy*1.23,Math.cos(a)*r],[1.66+j%4*.16,1.5+j%3*.1,1]);
   leaf.rotation.set(dy,a,Math.cos(a)*.64);leaf.castShadow=j%2===0;
  }
 }
 if(!bcn){
  for(const [i,b] of madridBlocks.entries()){
   const {width:w,depth:d,height:h,turn,kind}=b;
   const g=group(root,'Gran Vía · '+kind,b.x,b.z,turn);
   box(g,stone,0,h/2,0,w,h,d);
   for(const s of sides){
    face(g,0,s*d/2,s===1?0:Math.PI,w,h,i+s+11,s===1?2:1);
    face(g,s*w/2,0,s*Math.PI/2,d,h,i+s+6,1);
   }
   box(g,trim,0,h+.16,0,w+.29,.23,d+.26);
   box(g,iron,0,h+.3,0,w-.59,.08,d-.61);
   if(kind==='reloj'){
    // Receding limestone tiers, a narrow lantern and four readable clock faces.
    for(const [j,[w2,d2,h2,y]] of [[12,8.7,5,h],[8.7,7,4,h+5],[5.6,5,3.3,h+9]].entries()){
     box(g,stone,0,y+h2/2,0,w2,h2,d2);
     box(g,trim,0,y+h2,0,w2+.52,.4,d2+.52);
     for(let a=0;a<4;a++){
      const length=a%2?d2:w2,depth=a%2?w2:d2;
      const q=group(g,'Gran Vía · ático',0,0,a*Math.PI/2);
      if(j===2){
       const dial=m.shape(q,'cylinder',0xf4dfad,[0,y+1.68,depth/2+.08],[1.16,.16,1.16]);
       dial.rotation.x=Math.PI/2;
       box(q,iron,.25,y+1.95,depth/2+.18,.08,.93,.04).rotation.z=-.74;
       box(q,iron,-.29,y+1.68,depth/2+.18,.63,.09,.04);
      }else for(let k=-2;k<=2;k++){
       box(q,iron,k*length*.17,y+h2*.51,depth/2+.035,.78,h2*.67,.09);
       box(q,trim,k*length*.17,y+h2*.51,depth/2+.11,.09,h2*.67,.08);
      }
     }
    }
    m.shape(g,'cone',iron,[0,h+13.9,0],[2.78,3.1,2.78]);
    box(g,iron,0,h+16,0,.085,5.4,.085);
   }else if(kind==='cupula'){
    const drum=(paint,y,r,height)=>m.shape(g,'cylinder',paint,[-w*.19,y,d*.14],[r,height,r]);
    drum(stone,h+2.15,3.26,4.3);
    for(let k=0;k<14;k++){
     const angle=k*Math.PI/7;
     box(g,iron,-w*.19+Math.sin(angle)*3.19,h+2.2,d*.14+Math.cos(angle)*3.19,1.03,3.2,.15).rotation.y=angle;
    }
    drum(trim,h+4.2,3.55,.41);drum(iron,h+4.56,3.35,.23);
    const crown=m.custom(g,new T.SphereGeometry(3.28,20,8,0,Math.PI*2,0,Math.PI/2),iron);
    crown.position.set(-w*.19,h+4.61,d*.14);crown.scale.y=1.16;
    for(let k=0;k<6;k++){
     const rib=m.custom(g,new T.TorusGeometry(3.3,.052,4,14,Math.PI),trim);
     rib.position.copy(crown.position);rib.scale.y=1.16;rib.rotation.y=k*Math.PI/6;
    }
    drum(trim,h+8.57,.37,.57);drum(iron,h+9.68,.081,1.93);
   }else if(kind==='cine-callao'){
    const tower=group(g,'Cinema lantern',-w*.25,d*.16);
    box(tower,stone,0,h+2.55,0,5,5.1,4.5);
    for(const y of[1,2.3,3.6,5])box(tower,trim,0,h+y,0,5.6,.29,5.1);
    for(let k=-2;k<=2;k++)box(tower,iron,k*.81,h+2.5,2.32,.38,3.52,.18);
    const marquee=box(g,shade,0,4.79,d/2+.35,w-.35,1.47,1.1);
    marquee.name='Callao marquee';
    // A continuous ticket lobby across all four bays hides the default
    // unrelated tenant signs beneath the cinema's projecting canopy.
    box(g,shade,0,3.257,d/2+.066,w-.09,.65,.072);
    const entry=m.sign(g,'TAQUILLA     ·     ENTRADA     ·     SALAS     ·     SALIDA',
     [0,3.257,d/2+.114],w-.16,'#502325','#ffefc3',{height:.613});
    entry.name='Callao box office';
    for(const y of [4.06,5.53])box(g,trim,0,y,d/2+.47,w-.19,.09,1.19);
    m.sign(g,'CINE  ·  CALLAO',[0,4.82,d/2+.94],w-.48,'#602f2c','#fce1ab',{height:1.32});
   }else{
    const soffit=box(g,shade,0,h+.8,0,w*.73,1.29,d*.59);
    box(g,trim,0,h+1.47,0,soffit.scale.x+.26,.14,soffit.scale.z+.26);
    for(const x of [-.3,.26])box(g,stone,x*w,h+1.79,0,.68,1.32,.62);
   }
  }
  for(const [i,[x,z]] of callaoTrees.entries())patioTree(x,z,i+42);
  return;
 }

 // Closed roof outline with a gap at street level: an Eixample block can be
 // entered from its inner frontage and walked around, not just seen in plan.
 for(const [n,b] of illes.entries()){
  const back=Math.sign(b.x),h=b.height;
  const g=group(root,'Illa · pati obert',b.x,b.z),inset=4.8*(Math.SQRT2-1);
  const edge=[[-14,2.6],[-14,8.5],[-8,14.5],[8,14.5],[14,8.5],[14,-8.5],[8,-14.5],[-8,-14.5],[-14,-8.5],[-14,-2.6]];
  const inner=[[-9.2,-2.6],[-9.2,-8.5+inset],[-8+inset,-9.7],[8-inset,-9.7],[9.2,-8.5+inset],[9.2,8.5-inset],[8-inset,9.7],[-8+inset,9.7],[-9.2,8.5-inset],[-9.2,2.6]];
  const ring=new T.Shape([...edge,...inner].map(([u,v])=>new T.Vector2(back*u,-v)));
  ring.closePath();
  const mesh=m.custom(g,new T.ExtrudeGeometry(ring,{depth:h,bevelEnabled:false}),stone);
  mesh.rotation.x=-Math.PI/2;
  for(const [j,w] of b.walls.entries()){
   const streetX=w.faceX-b.x,streetZ=w.faceZ-b.z;
   face(g,streetX,streetZ,w.turn,w.width,h,n*2+j,w.corner||w.gate?2:1);
   if(w.corner){
    const bay=group(g,'Xamfrà',streetX,streetZ,w.turn);
    box(bay,shade,0,h-.81,.11,w.width+.11,.31,.44);
    box(bay,trim,0,h+.31,-.17,w.width,.67,.26);
    for(const side of sides){
     box(bay,iron,side*2.2,h+.64,-1.1,2.35,.84,.77);
     for(const a of[-.76,.76]){
      const leaf=m.shape(bay,'plane',foliage,[side*2.2+a*.53,h+1.19,-1.1],[1.8,1.02,1]);
      leaf.rotation.y=a;leaf.castShadow=true;
     }
    }
   }else if(!w.gate){
    // Roof terraces are set back from the cornice and vary from block to block.
    const terrace=group(g,'Àtic',streetX,streetZ,w.turn);
    const width=w.width*(.58+.08*(j%3)),rise=(n+j)%2?1.91:2.47;
    box(terrace,trim,0,h+rise/2,-2.61,width,rise,3.3);
    box(terrace,shade,0,h+rise,-2.61,width+.48,.15,3.61);
    for(let k=-2;k<=2;k++)box(terrace,iron,k*width*.177,h+.96,-.945,width*.127,1.34,.084);
   }
  }
  for(let k=1;k<inner.length;k++){
   const [ax,az]=inner[k-1],[bx,bz]=inner[k];
   const u=(ax+bx)/2,v=(az+bz)/2,dx=bx-ax,dz=bz-az;
   face(g,u*back,v,Math.atan2(-dz*back,dx),Math.hypot(dx,dz),h,n+k);
  }
  // Deep reveals through to the courtyard. No invisible obstacle in the opening.
  for(const v of sides)face(g,-11.6*back,2.6*v,v===1?Math.PI:0,4.8,h,n+4,1);
 }
 for(const [i,[x,z]] of [...patioTrees,...grove].entries())patioTree(x,z,107+i);

 // A small cutout separates the pinnae of each curved palm leaf. It replaces
 // hundreds of narrow triangles per crown, with no transparent sorting.
 const leafPaint=m.canvasMaterial('passeig-leaves-0',c=>{
  c.canvas.width=128;c.canvas.height=256;
  c.fillStyle='#75713b';c.fillRect(62,0,4,256);
  for(const side of sides)for(let j=0;j<27;j++){
   const y=j*8.85,w=side*(61-((j*7+side)%9));
   c.beginPath();c.moveTo(64,y);c.lineTo(64+w*.6,y+6);
   c.lineTo(64+w,y+13+j*.15);c.lineTo(64+w*.48,y+11);
   c.lineTo(64,y+9);c.closePath();
   c.fillStyle=['#637041','#738046','#515f36','#7a8443'][j%4];c.fill();
  }
 },{side:T.DoubleSide,roughness:.94,alphaTest:.42});
 const leaves=[leafPaint,m.special('passeig-leaves-1',{color:0xccdaaa,map:leafPaint.map,side:T.DoubleSide,roughness:.94,alphaTest:.42})];
 const frond=new T.PlaneGeometry(1,1,2,5),p=frond.attributes.position;
 for(let i=0;i<p.count;i++){
  const t=.5-p.getY(i),u=p.getX(i)*2;
  p.setXYZ(i,u*(.03+.39*Math.sin(Math.PI*t)),Math.sin(Math.PI*t)*.82-t*t*.79-Math.abs(u)*.14,2.22*t);
 }
 frond.computeVertexNormals();
 for(const [i,[x,z]] of passeigPalms.entries()){
  const h=6.8+(i*7%5)*.39;
  const g=group(root,'Palmera',x,z);
  m.shape(g,'taper',bark,[0,h/2,0],[.26,h,.26]);
  m.shape(g,'detail',iron,[0,h-.3,0],[.43,.69,.43]);
  box(g,iron,0,.082,0,1.05,.02,1.05);
  for(let j=0;j<16;j++){
   const f=m.custom(g,frond,leaves[j%2]);f.position.y=h+(j%3)*.18;
   f.rotation.order='YXZ';f.rotation.y=j*2.4+i;f.rotation.x=.53-(j%7)*.26;
   f.scale.z=.89+((i+j)*3%4)*.076;
  }
 }
 // Deepen the existing Arc without placing supports or statues in the walk line.
 const brick=m.surface('brick',3,0xc58058);

 // Projecting engaged columns and inset bands break up the arch's broad rear.
 // The carved ornament is our own abstract floral motif, not copied relief.
 const relief=m.canvasMaterial('es-stone-relief',(c,n)=>{
  const fill=(ink,...args)=>{c.fillStyle=ink;c.fillRect(...args);};
  const gradient=c.createLinearGradient(0,0,0,n);
  for(const [t,color] of [[0,'#522625'],[.1,'#d19660'],[.2,'#7b4a37'],[.9,'#b87856'],[1,'#e7b47b']])gradient.addColorStop(t,color);
  fill(gradient,0,0,n,n);
  for(const y of [44,155,868,936]){
   fill('#f2c88b',0,y,n,22);fill('#563224',0,y+24,n,30);
  }
  for(let i=0;i<13;i++){
   const x=(i+.5)*n/13;
   for(const dx of [2,-1]){
    c.save();c.translate(x+dx,524+dx*17);c.scale(1,5.6);
    c.fillStyle=dx>0?'#522d1d':'#e5ba80';
    for(let j=0;j<8;j++){c.rotate(Math.PI/4);c.beginPath();c.ellipse(0,21,5,14,0,0,Math.PI*2);c.fill();}
    c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fill();c.restore();
   }
   fill('#6f3d27',x-37,234,2.5,596);fill('#d5ab72',x-34,234,1.5,596);
  }
 });
 const panel=m.shape(root,'plane',relief,[0,11.67,67.042],[8.78,2.45,1]);
 panel.name='Arc · frieze';
 for(const s of sides){
  const z=65.5+s*1.73;
  // Relieved intrados follows the stone spring line on both approaches.
  if(s>0){
   const band=m.custom(root,new T.TorusGeometry(3.13,.145,5,26,Math.PI),trim);
   band.position.set(0,6,z);
  }
  for(let i=0;i<21;i++){
   const a=(i+.5)*Math.PI/21;
   const archStone=box(root,i%3?brick:trim,Math.cos(a)*3.57,6+Math.sin(a)*3.57,z,.61,.5,.32);
   archStone.rotation.z=a;
  }
  box(root,trim,0,10.09,z,12.35,.21,.29);
  for(const u of sides){
   const x=4.6*u;
   for(const y of[1.13,5.85,9.85,13.61])box(root,trim,x,y,z,2.78,.22,.32);
   for(const dx of[-.9,.9]){
    const col=x+dx;
    m.shape(root,'cylinder',brick,[col,7.45,z-s*.12],[.279,12.45,.279]);
    for(const y of[1.36,5.53,13.13])box(root,trim,col,y,z,.71,.32,.51);
   }
   for(let j=0;j<7;j++)box(root,brick,x,1.56+j*.55,z-.075*s,1.23,.48,.27);
   const boss=m.shape(root,'detail',trim,[x,11.62,z],[.55,.84,.25]);
   boss.name='Arc · rosette';
   // Keep the original pinnacle inside the vertical profile of a rounded cap.
   const cup=m.custom(root,new T.SphereGeometry(.79,10,5,0,Math.PI*2,0,Math.PI/2),brick);
   cup.position.set(u*4.8,16.41,65.5+s*1.3);cup.scale.y=1.56;
   box(root,trim,u*4.8,17.71,65.5+s*1.3,.39,.16,.39);
  }
  for(let k=-9;k<=9;k++)box(root,k%2?trim:brick,k*.63,13.56,z,.41,.44,.39);
 }
}
