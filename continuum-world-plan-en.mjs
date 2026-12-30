// Local coordinates in metres, +Z south. Distances are compressed, not a GIS
// survey. Routes/sightlines were studied from NYC DOT's Flatiron plaza plans,
// TfL's central London cycle map, Queen's Walk and Tower Bridge photography.
// No imagery, map tiles, meshes or external requests are used at run time.
// https://www.nyc.gov/html/dot/downloads/pdf/flatiron-major-concession-ulurp-land-use-app-feb2026.pdf
// https://content.tfl.gov.uk/central-london-cycleways-map-a3.pdf
// https://southbank.london/see-and-do/queens-walk
// https://www.towerbridge.org.uk/stories/history
const road=(id,width,points)=>({id,width,points});
const rect=(x,z,width,depth)=>({x,z,width,depth});
const lot=(kind,x,z,width,depth,height,turn=0)=>({kind,x,z,width,depth,height,turn});
const anchor=(id,x,z,width,depth)=>({id,turn:0,...rect(x,z,width,depth)});
const lawnTrees=[[15,61],[22,62],[39,62],[47,63],[53,60],[26,81],[40,80],[48,80],[54,79]];
const signs=[[-8.42,100.6],[8.58,83]];
const cafe=[[12,80],[18,80],[13,64]];
const quayTrees=[[-64,130],[-58,131],[-38,132],[-7,133],[4,133],[14,134],[43,128.5],[54,128.5],[66,128.5]];
const railAbutments=[-49,28];
const southBank=[[-49,145],[-32,161],[-5,168],[19,190],[54,194],[70,177],[55,152],[28,142]];
const northBank=[[-49,65],[-20,68],[3,73],[28,73]];
// Broadway's slanted edge is real geometry. A thin stack of independently
// clipped footprints lets people walk the diagonal instead of hitting an AABB.
const wedge=[];
for(let i=0;i<15;i++){
 const right=10.3+(i+1)*1.6;
 wedge.push(rect((7.95+right)/2,118+2*i,right-7.95,2));
}
export const plans={
 'new-york':{
  roads:[
   road('fifth-avenue',11.2,[[0,34],[0,49],[0,92],[0,155],[0,192]]),
   road('sixth-avenue',10.5,[[-63,49],[-63,92],[-63,155],[-63,192]]),
   road('park-avenue-south',11,[[64,49],[64,92],[64,155],[64,172],[64,192]]),
   road('broadway',8.5,[[-34.4,49],[0,92],[50.4,155],[64,172]]),
   road('26th-street',10,[[-63,49],[-34.4,49],[0,49],[64,49]]),
   road('23rd-street',11,[[-63,92],[0,92],[64,92]]),
   road('20th-street',9,[[-63,155],[0,155],[50.4,155],[64,155]]),
   road('18th-street',10,[[-63,192],[0,192],[64,192]]),
  ],
  loop:[[-63,49],[64,49],[64,92],[0,92],[0,155],[64,155],[64,192],[-63,192]],
  blocks:[
   lot('iron-loft',-14.7,107,11.8,12.2,26,Math.PI/2),
   lot('iron-loft',-14.7,120.1,11.8,12.2,19.7,Math.PI/2),
   lot('iron-loft',-14.7,133.2,11.8,12.2,22.85,Math.PI/2),
   lot('iron-loft',-28.5,107,12.2,11.8,29.15,Math.PI),
   lot('iron-loft',-42.2,107,12.2,11.8,19.7,Math.PI),
   lot('iron-loft',49.8,107,11.8,12.2,26,-Math.PI/2),
   lot('iron-loft',49.8,120.1,11.8,12.2,19.7,-Math.PI/2),
  ],
  // The park's transverse lane and the triangular apron remain traversable.
  noBuild:[rect(32,71,51,32),rect(21.9,123.5,29,49),rect(-15,75,18,17)],
  landmarks:[anchor('flatiron',12,134,7,22)],
  exclusions:[...wedge,rect(35,62,4.1,4.1),...signs.map(([x,z])=>rect(x,z,.23,.23)),...lawnTrees.map(([x,z])=>rect(x,z,.73,.73)),
   ...cafe.map(([x,z])=>rect(x,z,2.35,2.35))],
 },
 london:{
  roads:[
   road('station-link',9,[[0,34],[0,48],[-20,68]]),
   road('tower-hill',8.5,[[0,48],[28,48],[45,41],[70,49],[74,68],[54,78],[28,73]]),
   road('victoria-embankment',10,[[-82,49],[-61,48],...northBank]),
   road('westminster-bridge',10,[[-49,65],[-49,86],[-49,124],[-49,145]]),
   road('tower-bridge',10,[[28,48],[28,73],[28,86],[28,124],[28,142]]),
   road('borough-high-street',10,southBank),
   road('southwark-street',8,[[-49,145],[-21,147],[6,150],[28,142]]),
   road('york-road',9,[[-49,145],[-70,158],[-65,185],[-32,191],[-32,161]]),
  ],
  loop:[...northBank,...[...southBank].reverse()],
  water:[rect(0,105,174,38)],
  bridges:railAbutments.map(x=>({...rect(x,105,14,38),y:.08})),
  landmarks:[anchor('westminster-palace',-71,71,27.6,6.6),
   anchor('elizabeth-tower',-61.5,76.7,4.3,4.3),anchor('london-eye',-21,134.5,15,5)],
  blocks:[lot('market-viaduct',46,134.5,16,7,7.3),
   lot('market-viaduct',62,134.5,16,7,7.3),lot('market-viaduct',78,134.5,16,7,7.3),
   lot('riverside-warehouse',-48.8,172,12.2,11.8,11.5,Math.PI),
   lot('riverside-warehouse',12,60.35,12.2,11.8,14.65),
   lot('riverside-warehouse',42,60,12.2,11.8,11.5),
   lot('riverside-warehouse',55.5,60,12.2,11.8,17.8)],
  noBuild:[rect(0,107,174,55),rect(-71,71,30,20),rect(-21,134.5,27,7)],
  exclusions:[rect(-71,71,27.6,6.6),rect(-61.5,76.7,4.3,4.3),rect(-21,134.5,15,5),
   ...quayTrees.map(([x,z])=>rect(x,z,.8,.8))],
 },
};

// Repeat richly shaded windows in façade space so long and angled sides retain
// individual bays. No mesh-per-pane cost at the upper occupied storeys.
// Reflections remain translucent over recognisable shelves, pendants and
// counters even in the low-quality renderer. Shared by the market arches,
// iron street fronts and Broadway. A store on the corner never gets a blank
// false door just because the camera turns onto its side.
function displayGlass(meshes,district){
 const ny=district==='new-york';
 const mat=meshes.canvasMaterial('street-display-'+district,(c,n)=>{
  let seed=573;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fill=(ink,x,y,w,h)=>{c.fillStyle=ink;c.fillRect(x,y,w,h);};
  const g=c.createLinearGradient(0,0,0,n);
  g.addColorStop(0,'#353a38');g.addColorStop(.22,ny?'#967252':'#ae8059');
  g.addColorStop(1,'#232729');fill(g,0,0,n,n);
  fill('#202324',39,211,946,536);
  for(let row=0;row<4;row++){
   const y=318+row*122;
   for(let x=60;x<951;){
    const w=14+rand()*34,h=34+rand()*60;
    fill(['#9b6b49','#a7a268','#99765f','#bd9160','#875540','#775032','#555e45'][Math.floor(rand()*7)],x,y-h,w,h);
    fill('#d9b76b80',x,y-h+2,w,5);fill('#d7c393a0',x,y-14,w,7);
    fill('#32231682',x,y-h,4,h);x+=w+4;
   }
   fill('#6f5541',40,y,944,16);fill('#c3926b',41,y,942,3);
  }
  fill('#22242386',0,164,n,592);
  fill('#38362e',0,706,n,200);fill('#bd9061',0,681,n,25);
  fill('#583d2d',0,706,n,17);
  for(const x of [160,850]){
   fill('#202120',x-4,0,8,188);
   const light=c.createRadialGradient(x,201,15,x,191,190);
   light.addColorStop(0,'#ffdf9cbe');light.addColorStop(1,'#ffe6c300');
   fill(light,x-190,11,380,380);
   fill('#253031',x-53,153,106,38);fill('#ffe7b2',x-47,190,94,14);
  }
  const sky=c.createLinearGradient(0,0,0,n);
  sky.addColorStop(0,'#b9d2d8c9');sky.addColorStop(.31,'#80a1a97e');sky.addColorStop(.84,'#46505e5e');sky.addColorStop(1,'#212127c2');
  fill(sky,0,0,n,n);
  for(let j=0;j<8;j++){
   const x=j*128,y=180+rand()*200;
   fill('#1a2a303f',x,y,126,720-y);
   for(let i=0;i<4;i++)fill('#b2b3ab2d',x+18,y+29+76*i,87,48);
  }
  c.save();c.transform(1,0,-.34,1,325,0);
  for(const x of [12,48,465,801])fill('#c8edfa20',x,0,x===48?182:18,n);c.restore();
  fill('#24282175',0,0,n,33);fill('#24282163',0,925,n,99);
  for(let j=0;j<650;j++)fill('#fffddd12',rand()*n,rand()*n,rand()*3,rand()*5);
 },{color:0xeef4fb,roughness:.3,metalness:.14,emissive:0xffd99d,emissiveIntensity:.1});
 mat.emissiveMap=mat.map;mat.userData.tokyoNight={day:.1,night:.85};
 return mat;
}

function castWindows(meshes,THREE){
 const mat=meshes.canvasMaterial('flatiron-limestone',(c,n)=>{
  let seed=23493;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fill=(tone,x,y,w,h)=>{c.fillStyle=tone;c.fillRect(x,y,w,h);};
  fill('#d6bea0',0,0,n,n);
  for(let j=0;j<40;j++)for(let i=-1;i<10;i++){
   const v=Math.round(rand()*12);
   fill('rgb('+(203+v)+','+(184+v)+','+(158+v)+')',(i+j%2*.5)*n/10,j*n/40,n/10-1,n/40-1.5);
  }
  for(let i=0;i<16;i++){
   c.save();c.translate((i%4)*256,Math.floor(i/4)*256);
   fill('#6a544a77',24,40,214,205);fill('#f0dfc7',22,28,212,204);
   fill('#93816d',27,32,202,194);fill('#333738',38,44,180,177);
   const g=c.createLinearGradient(64,42,176,216);
   g.addColorStop(0,'#85949a');g.addColorStop(.5,'#465057');g.addColorStop(1,'#22282b');
   fill(g,43,49,170,165);
   for(let k=0;k<6;k++){const h=32+rand()*50;fill('#232b33aa',43+28.3*k,214-h,28.5,h);}
   if(rand()>.2)fill('#efd2a5bc',43,49,170,rand()*85+2);
   fill('#171b1c6b',43,49,170,12);
   for(const x of [94,158])fill('#26292c',x,50,5,166);
   fill('#302e2a',42,120,175,7);
   fill('#685442',17,225,226,11);fill('#e7d3b0',13,223,230,8);
   fill('#f4e5c8',49,18,158,6);fill('#886f5f',43,26,170,6);
   fill('#f1deb9',117,12,22,29);
   c.restore();
  }
  for(let i=0;i<2200;i++)fill(i%3?'#3325190a':'#f4e4c21d',rand()*n,rand()*n,1+rand()*4,1+rand()*21);
 },{roughness:.72});
 mat.map.wrapS=mat.map.wrapT=THREE.RepeatWrapping;mat.map.needsUpdate=true;
 mat.emissiveMap=mat.map;mat.emissive.setHex(0xf4cf8c);mat.userData.tokyoNight={day:0,night:.17};
 return mat;
}

function flatiron({meshes,root,THREE},b,glass,iron,trim){
 const blade=new THREE.Group();blade.name='flatiron';root.add(blade);
 const tile=castWindows(meshes,THREE);
 // Chamfered nose and the real 0.8:1 Broadway slope. Preserve the apron,
 // sight line down Fifth and the triangular Broadway-side walk.
 const outline=[[8.25,118.05],[8.55,117.52],[9.05,117.29],[9.68,117.46],[10.08,117.81],[32.93,146.59],[8.25,146.59]];
 const shape=new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x,-z)));
 const limestone=meshes.surface('concrete',[3,15],0xc5ad91);
 const volume=meshes.custom(blade,new THREE.ExtrudeGeometry(shape,{depth:43.2,bevelEnabled:false}),limestone);
 volume.rotation.x=-Math.PI/2;
 for(const [i,[x,z]] of outline.entries()){
  const [x2,z2]=outline[(i+1)%outline.length],length=Math.hypot(x2-x,z2-z);
  const g=new THREE.Group();g.rotation.y=Math.atan2(z2-z,x-x2);
  g.position.set((x+x2)/2,0,(z+z2)/2);blade.add(g);
  const bays=Math.max(1,Math.round(length/2.25));
  const geo=new THREE.PlaneGeometry(length,37.71),uv=geo.attributes.uv;
  for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*bays/4,uv.getY(k)*14/4);
  meshes.custom(g,geo,length<1?trim:tile).position.set(0,23.155,.017);
  for(const [y,h,d] of [[.36,.26,.24],[4.31,.36,.31],[5.02,.33,.42],[10.68,.19,.32],
     [34.91,.26,.42],[40.22,.21,.46],[42.23,.35,.62],[42.69,.42,1.18],[43.1,.23,1.42]]){
   b(g,trim,0,y,d*.25,length+.15,h,d);
  }
  if(length<1){
   // The nose cannot take a whole tiled bay; turn the vertical flutes and
   // recessed black window bands around it one ray at a time.
   const frame=Math.min(.057,length*.1);
   b(g,limestone,-length/2,22.56,.032,.096,36.62,.124);
   for(let row=0;row<14;row++){
    const y=6.65+2.694*row;
    b(g,glass,0,y,.049,length-frame,.98*1.86,.044);
    b(g,iron,0,y+.39,.078,length-frame,.058,.03);
    b(g,trim,0,y-.97,.065,length,.116,.18);
   }
   b(g,glass,0,2.13,.086,length-frame,3.18,.087);
   b(g,iron,0,2.93,.149,length-frame,.092,.06);
   continue;
  }
  for(let k=0;k<bays;k++){
   const xp=length*((k+.5)/bays-.5),w=length/bays;
   b(g,glass,xp,2.16,.08,w-.18,3.34,.107);
   b(g,iron,xp,2.09,.141,.057,3.33,.074);
   b(g,iron,xp,3.11,.147,w-.12,.087,.074);
   b(g,trim,xp,41.97,.32,.29,.44,.53);
   const pier=xp-w/2;
   b(g,trim,pier,2.45,.051,.24,4.8,.37);
   b(g,trim,pier,4.02,.13,.39,.27,.43);
   if(k%2===0){
    b(g,trim,pier,37.72,.091,.22,5.54,.36);
    b(g,limestone,pier,7.8,.11,.41,5.32,.39);
   }
  }
  for(const sign of [-1,1]){
   const xp=sign*(length/2-.49);
   b(g,trim,xp,23.05,.058,.29,37.93,.34);
  }
  const pitch=Math.floor((length-2)/6.5),width=6;
  for(let k=0;k<pitch;k++){
    const dx=(k-(pitch-1)*.5)*6.5;
    const awning=b(g,iron,dx,3.57,.59,width,.093,1.12);awning.rotation.x=.22;
    b(g,iron,dx,3.38,1.12,width,.27,.1);
  }
  meshes.sign(g,i===4?'BROADWAY':i===6?'FIFTH AVENUE':'WEST 22nd ST',[0,4.61,.29],6.15,'#29433d','#f5e4c3',{height:.51});
 }
 const marquee=meshes.shape(blade,'cylinder',iron,[9.23,3.59,118.03],[1.56,.24,1.47]);
 marquee.name='flatiron-corner-canopy';
 meshes.shape(blade,'cylinder',0xb39468,[9.23,3.48,118.03],[1.56,.052,1.47]);
 // Cornice brackets and two brass rails, kept over the occupied wedge.
 for(const x of [8.51,9.73]){
  b(blade,iron,x,3.26,117.68,.11,.73,.48);
  b(blade,0xc59960,x,1.56,117.41,.044,.61,.044);
  for(const y of [1.26,1.86])b(blade,0xc59960,x,y,117.54,.045,.045,.29);
 }

}

function madisonSquare(ctx,b,iron,trim){
 const {meshes,root,THREE,makeStreetTree}=ctx;
 const park=new THREE.Group();park.name='madison-square';root.add(park);
 const grass=meshes.surface('grass',4,0xa1a290),stone=meshes.surface('paving',4,0xd5c9b2);
 const chair=0x237d86;
 // A clear east-west footpath, two smaller paths to 23rd and 26th,
 // and a narrow ochre cafe terrace in the sun at the Fifth Avenue end.
 b(park,stone,32.5,.022,71,47,.026,26);
 for(const [x,z,w,d] of [[21,61,11,6],[43,61.7,23,7.4],[24.7,80.35,6.4,7.2],[43,80.35,23,7.2]]){
  b(park,grass,x,.045,z,w,.024,d);
  for(const sign of [-1,1])b(park,trim,x,.048,z+sign*d*.5,w,.071,.12);
 }
 for(const [i,[x,z]] of lawnTrees.entries())makeStreetTree(meshes,park,x,z,286+i);
 const base=meshes.shape(park,'cylinder',trim,[35,.28,62],[2.03,.48,2.03]);base.name='stone-basin';
 meshes.shape(park,'cylinder',0x628e93,[35,.53,62],[1.86,.05,1.86]);
 meshes.shape(park,'taper',iron,[35,1.02,62],[.34,1.05,.34]);
 meshes.shape(park,'cylinder',iron,[35,1.48,62],[.94,.17,.94]);
 meshes.shape(park,'taper',iron,[35,1.89,62],[.16,.74,.16]);
 for(const [x,z] of cafe){
  meshes.shape(park,'cylinder',iron,[x,1.19,z],[.034,2.38,.034]);
  meshes.shape(park,'cylinder',chair,[x,.86,z],[.56,.07,.56]);
  const sail=meshes.shape(park,'cone',0xe0a735,[x,2.57,z],[1.58,.54,1.58]);sail.name='sunshade';
  for(const side of [-1,1]){
   b(park,chair,x+side*.83,.49,z,.47,.071,.48);
   b(park,chair,x+side*1.045,.79,z,.065,.28,.47);
   for(const j of [-.17,.17]){
    b(park,chair,x+side*.66,.25,z+j,.044,.47,.044);
    b(park,chair,x+side*1.04,.45,z+j,.042,.84,.042);
   }
  }
 }
 for(const [x,z] of signs){
  const s=Math.sign(x),yellow=0xc98527;
  b(park,iron,x,2.79,z,.13,5.58,.13);
  b(park,iron,x-s*1.68,5.48,z,3.42,.13,.14);
  const head=b(park,yellow,x-s*3.3,4.99,z,.58,1.35,.44);head.name='avenue-signal';
  b(park,iron,x-s*3.3,4.99,z-s*.22,.55,1.3,.05);
  for(const edge of [-1,1])b(park,0xb67b27,x-s*3.3+edge*.186,4.99,z+s*.222,.053,1.05,.052);
  for(const h of [4.64,5.07,5.46])b(park,0xb67b27,x-s*3.3,h,z+s*.23,.44,.028,.043);
  for(let k=0;k<3;k++){
   const lens=meshes.shape(park,'cylinder',[0x99433a,0x93653c,0x448d58][k],[x-s*3.3,5.39-.4*k,z-s*.253],[.137,.079,.137]);
   lens.rotation.x=Math.PI/2;
   b(park,iron,x-s*3.3,5.56-.4*k,z-s*.327,.32,.032,.24);
  }
  const plaque=meshes.sign(park,s<0?'W 23 ST':'BROADWAY',[x,4.11,z-s*.087],2.65,'#244c3d','#f0efe6',{height:.44});
  if(s>0)plaque.rotation.y=Math.PI;
 }
}

function marketArches(ctx,b,glass,iron,trim){
 const {meshes,root,THREE,plan}=ctx;
 const brick=meshes.surface('concrete',[5,3],0x925c48),rail=0x493730;
 const arches=new THREE.Group();arches.name='southwark-arches';root.add(arches);
 const vault=new THREE.TorusGeometry(2.22,.18,5,18,Math.PI);
 const aperture=new THREE.CircleGeometry(2.13,18,0,Math.PI);
 const fascias=['BAKEHOUSE','FRUIT & VEG','THE ROASTERY','CUT FLOWERS','PAPER & INK','MARKET TAP','FISHMONGER','BREAD & HONEY','PROVISIONS'];
 let shop=0;
 for(const lot of plan.blocks.filter(b=>b.kind==='market-viaduct')){
  const {x,z,width:w}=lot;
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=Math.PI;arches.add(g);
  b(g,brick,0,3.02,-.03,w,6.02,5.97);
  for(const side of [-1,1]){
   b(g,trim,0,5.97,side*3.02,w,.25,.31);
   b(g,iron,0,6.36,side*3.025,w,.57,.34);
   b(g,rail,0,7.22,side*1.55,w,.14,.17);
   b(g,rail,0,7.22,side*2.44,w,.14,.17);
   b(g,iron,0,7.45,side*3.1,w,.071,.068);
  }
  for(let i=0;i<18;i++){
   b(g,rail,w*((i+.5)/18-.5),7.06,0,.22,.18,5.7);
   for(const side of [-1,1])b(g,iron,w*((i+.5)/18-.5),6.95,side*3.1,.056,1.02,.053);
  }
  b(g,liningTone,0,6.78,0,w,.36,6.1);
  for(let i=0;i<3;i++){
   const c=w*((i+.5)/3-.5);
   for(const sign of [-1,1]){
    const front=new THREE.Group();front.position.x=c;front.rotation.y=sign===1?0:Math.PI;g.add(front);
    b(front,glass,0,1.46,3.02,4.28,2.94,.108);
    const opening=meshes.custom(front,aperture,glass);opening.position.set(0,2.91,3.08);
    const arch=meshes.custom(front,vault,trim);arch.position.set(0,2.91,3.14);
    for(const j of [-1,1])b(front,trim,j*2.22,1.44,3.12,.35,2.91,.32);
    for(let j=-2;j<=2;j++){
     const h=Math.sqrt(2.1**2-(j*.8)**2);
     b(front,iron,j*.8,(2.91+h)/2,3.16,.065,2.91+h,.07);
    }
    b(front,iron,0,2.9,3.16,4.3,.075,.07);
    b(front,trim,0,5.16,3.17,.46,.64,.43);
    if(sign===1){
     const color=['#63523c','#245544','#783d32'][i];
     const canopy=b(front,color,0,3.28,3.26,3.92,.085,.47);canopy.rotation.x=.17;
     b(front,color,0,2.97,3.42,4.01,.54,.09);
     meshes.sign(front,fascias[shop++],[0,2.97,3.476],3.8,color,'#f7ecca',{height:.49});
    }
   }
  }
 }
}
const liningTone=0x695541;
export function addLocalFeatures(ctx){
 const {meshes,root,plan,district,profile,environment,makeStreetTree}=ctx;
 const b=(g,m,x,y,z,w,h,d)=>meshes.shape(g,'box',m,[x,y,z],[w,h,d]);
 const iron=meshes.surface('metal',2,0x263a40),trim=meshes.surface('concrete',3,0xd5c6a9);
 const glass=displayGlass(meshes,district);
 profile.addBoulevard({...ctx,displayGlass:glass,lots:plan.blocks.filter(l=>l.kind==='iron-loft'||l.kind==='riverside-warehouse')});
 if(district==='new-york'){
  flatiron(ctx,b,glass,iron,trim);madisonSquare(ctx,b,iron,trim);
 }else if(district==='london'){
  const riverfront=environment.getObjectByName('thames-waterfront');
  if(riverfront)root.add(riverfront);
  marketArches(ctx,b,glass,iron,trim);
  for(const [i,[x,z]] of quayTrees.entries())makeStreetTree(meshes,root,x,z,462+i);
 }
}
