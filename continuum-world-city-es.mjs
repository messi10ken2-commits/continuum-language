// Original procedural art. Gran Vía's pale projecting cornices and the darker,
// shuttered Eixample street wall are studied independently, not photo textures.
export const tenants={
 madrid:['Librería Norte','Casa del Pan','Café del Sol','Frutería','Papelería','Galería Once','La Terraza','Mercería','Teatro del Sur','Floristería','El Rastro','La Bodega','Centro →','← Estación','Plaza Mayor ↑','Museos →'],
 barcelona:['Forn de Pa','Llibreria','Cafè del Mar','Fruiteria','Papereria','Galeria Nord','La Terrassa','Merceria','Teatre Nou','Floristeria','La Rambla','El Celler','Centre →','← Estació','Mercat ↑','Passeig →']
};

function streetWall(c,n,bcn){
 const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const limestone=bcn?'#ba987e':'#dbc9ae',trim=bcn?'#e0c4a1':'#f8edd7';
 fill(limestone,0,0,n,n);
 // Staggered rustication and leakage beneath coping stones.
 for(let i=0;i<42;i++){
  const y=i*25;
  fill('#53433736',0,y,n,1.8);
  fill('#fff5db60',0,y+2,n,1.2);
  for(let x=i%2*64;x<n;x+=128)fill('#5742353c',x,y,1.5,25);
 }
 for(let j=0;j<430;j++)fill(j%3?'#4934280b':'#ffedd918',j*337%n,j*699%n,1+j%7,15+j%63);
 for(let row=0;row<3;row++){
  const top=row*226;
  fill('#4f3c3266',0,top,n,19);fill('#42382e26',0,top+19,n,9);
  for(let col=0;col<4;col++){
   const x=col*256+128,y=top+43,open=(row*3+col)%4;
   fill('#58443880',x-73,y-8,154,164);
   fill(trim,x-77,y-11,149,165);fill('#56463d',x-67,y-5,129,149);
   fill(['#5f7178','#3c4549','#807767','#31434d'][open],x-60,y+3,120,141);
   fill('#131e294d',x-60,y+4,120,23);
   fill('#fff6d540',x-59,y+36,116,4);
   fill('#393a35',x-2,y+3,5,141);
   if(bcn){
    const h=[36,91,138,6][open];
    fill('#3d5245',x-64,y,128,h);
    for(let s=4;s<h;s+=6)fill('#142f2c89',x-64,y+s,128,2);
   }else{
    fill('#9f8566',x-88,y-17,174,8);fill(trim,x-90,y-20,178,6);
    fill(trim,x-15,y-23,30,20);
   }
   fill('#302f2d',x-87,y+95,174,5);
   for(let k=-80;k<=80;k+=10)fill('#2d3132',x+k,y+97,3,50);
   fill('#472c2470',x-85,y+149,182,21);fill(trim,x-91,y+146,182,9);
  }
 }
 fill('#67524396',0,674,n,42);fill(trim,0,672,n,11);
 for(let col=0;col<4;col++){
  const x=col*256+20;
  fill('#53473b',x,749,216,275);fill('#222f33',x+10,762,196,250);
  for(let k=0;k<3;k++){
   fill(['#4c5d60','#6a6960','#575954'][(k+col)%3],x+16+k*62,775,57,211);
   fill('#f2bd7250',x+16+k*62,809,57,21);
   fill('#cec7a945',x+16+k*62,915,57,14);
  }
  fill('#2c312e',x+8,837,200,7);
  fill(bcn?'#375e53':'#743e35',x-4,724,224,44);
  fill('#2d221e66',x-4,768,224,18);
 }
}

export function addCityDetail({district,meshes,root,THREE}){
 if(!['madrid','barcelona'].includes(district))return;
 const bcn=district==='barcelona';
 const wall=meshes.canvasMaterial('es-bays-'+district,(c,n)=>streetWall(c,n,bcn));
 const trim=bcn?0xd7b793:0xe6d5b7,iron=0x354341;
 const box=(p,m,x,y,z,w,h,d)=>meshes.shape(p,'box',m,[x,y,z],[w,h,d]);
 // Dress previously blank flanks of the actual shops. Use the closed part
 // of the footprint only; leave entrance recesses and diagonal corners free.
 for(const [x,z,depth,width,height,label] of bcn?
  [[-17,-14,10,11,13,'CARRER DEL MERCAT'],[17,-14,10,11,13,'PASSEIG DEL SOL'],[17,14,10,11,13,'PLAÇA DE L’ESTACIÓ']]:
  [[-17,-13,13,15,11,'CALLE DEL PRADO'],[17,-13,13,15,11,'PLAZA DEL MERCADO']]){
  const side=Math.sign(x),span=depth-(bcn?2:1.2),group=new THREE.Group();
  group.name=district+' · '+label;
  group.rotation.y=-side*Math.PI/2;
  group.position.set(x-side*width/2,0,z-(depth-span)/2+.12);
  root.add(group);
  const face=meshes.custom(group,new THREE.PlaneGeometry(span,height-.14),wall);
  face.position.set(0,height/2+.045,.024);
  for(let level=0;level<3;level++){
   const base=height*(.35+level*.22);
   box(group,trim,0,base,.19,span,.14,.41);
   box(group,iron,0,base+.55,.36,span,.055,.055);
   for(let j=0;j<=12;j++)box(group,iron,span*(j/12-.5),base+.27,.36,.04,.54,.04);
  }
  box(group,trim,0,height,.2,span+.2,.21,.62);
  box(group,trim,0,height-.36,.1,span,.1,.36);
  meshes.sign(group,label,[0,height*.307,.055],span*.64,bcn?'#30483e':'#243a5c','#fff2db',{height:.51});
  if(bcn){
   // A planted roof terrace and broken parapet, not another pitched roof.
   box(group,trim,0,height+.51,-.24,span,.55,.35);
   for(const u of [-.37,-.19,.18,.32]){
    box(group,iron,u*span,height+.91,-.36,.86,.32,.44);
    meshes.shape(group,'detail',0x586e44,[u*span,height+1.17,-.36],[.58,.25,.33]);
   }
  }else{
   // Paired rooftop belvederes with differentiated heights on Gran Vía.
   const cx=x-side*4,cy=height+1.2,h=side>0?4.1:2.5;
   const drum=(m,y,r,t)=>meshes.shape(root,'cylinder',m,[cx,y,z],[r,t,r]);
   drum(trim,cy+h/2,2.14,h);
   for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    box(root,iron,cx+Math.sin(a)*2.105,cy+h*.56,z+Math.cos(a)*2.105,.78,h*.66,.13).rotation.y=a;
   }
   drum(trim,cy+h,2.42,.33);
   meshes.shape(root,'sphere',iron,[cx,cy+h+.15,z],[2.14,1.77,2.14]);
   drum(trim,cy+h+2,.28,.56);drum(iron,cy+h+2.8,.055,1.4);
  }
 }
}

// The main boulevard has street-height cornices, joined corner façades and
// landmark profiles driven by each place, rather than international recolors.
export function addBoulevard({meshes,root,THREE,district,lots}){
 if(!['madrid','barcelona'].includes(district))return;
 const bcn=district==='barcelona';
 const paint=meshes.canvasMaterial('es-boulevard-bays-'+district,(c,n)=>streetWall(c,n,bcn));
 const clay=bcn?0xb38f74:0xf1e0c3,trim=bcn?0xd2ba99:0xe1caac,metal=0x33423c;
 const treetop=0x607347;
 const b=(p,m,x,y,z,w,h,d)=>meshes.shape(p,'box',m,[x,y,z],[w,h,d]);
 const walls=[[-6,-8.9],[6,-8.9],[6,-2.5],[3.65,0],[-3.65,0],[-6,-2.5]];
 const foot=new THREE.Shape();
 walls.forEach(([u,v],i)=>i?foot.lineTo(u,-v):foot.moveTo(u,-v));foot.closePath();
 const mass=new THREE.ExtrudeGeometry(foot,{depth:1,bevelEnabled:false});
 mass.rotateX(-Math.PI/2);
 const dome=new THREE.SphereGeometry(1,12,6,0,Math.PI*2,0,Math.PI/2);
 const face=(g,x,y,z,width,height,angle=0)=>{
  const f=meshes.custom(g,new THREE.PlaneGeometry(width,height),paint);
  f.position.set(x,y,z);f.rotation.y=angle;f.castShadow=false;
 };
 const pillar=(g,x,z,height)=>b(g,trim,x,height/2,z,.23,height,.19);
 const fronts=[['FARMACIA','TEATRO','CAFÉ','LIBRERÍA','GALERÍA','TABERNA','PANADERÍA','FLORISTERÍA'],['FARMÀCIA','TEATRE','CAFÈ','LLIBRERIA','GALERIA','CELLER','FORN DE PA','FLORISTERIA']][+bcn];
 for(const [i,lot] of lots.entries()){
  const [x,z]=Array.isArray(lot)?lot:[lot.x,lot.z],s=Math.sign(x),corner=z===104||z===136;
  const g=new THREE.Group();
  g.name=(bcn?'Eixample xamfrà ':'Gran Vía terrace ')+z;g.position.set(s*11,0,z);
  g.rotation.y=-s*Math.PI/2;root.add(g);
  const h=bcn?13.4+(i%3)*1.55:15.6+(i%3)*2.15;
  meshes.custom(g,mass,clay).scale.y=h;
  face(g,0,h/2,.027,7.17,h-.12);
  for(const side of [-1,1]){
   face(g,side*4.825,h/2,-1.23,3.36,h-.12,side*.815);
   face(g,side*6.025,h/2,-5.7,6.25,h-.12,side*Math.PI/2);
   pillar(g,side*3.61,.075,h);
  }
  const bands=bcn?[.28,.53,.76,1]:[.325,.57,.81,1];
  for(const fraction of bands){
   const y=h*fraction,large=fraction===1;
   b(g,trim,0,y,-.09,7.45,large?.44:.17,large?.62:.45);
   for(const side of [-1,1]){
    b(g,trim,side*4.835,y,-1.21,3.64,large?.42:.15,.42).rotation.y=side*.815;
    b(g,trim,side*6,y,-5.7,.45,large?.42:.15,6.47);
   }
   if(!large){
    b(g,metal,0,y+.58,.27,7.25,.064,.07);
    for(let n=-3;n<=3;n++)b(g,metal,n*1.08,y+.325,.27,.037,.53,.047);
   }
  }
  meshes.sign(g,fronts[Math.floor(i/2)%8],[0,2.9,.062],4.5,bcn?'#24433d':'#743b27','#fff3dd',{height:.49});
  b(g,bcn?metal:0x714237,0,2.65,.2,5.2,.12,.55).rotation.x=-.12;
  if(bcn){
   // Deep green planted roof and flat penthouse, framed by street plane trees.
   b(g,trim,0,h+.62,-3.9,8.4,1.25,4.8);
   b(g,metal,0,h+1.25,-3.9,8.65,.12,5);
   b(g,clay,0,h+.25,-.24,7.32,.5,.27);
   if(i%2===0||corner){
    const u=z===104?4.9:-4.9,t=-.39;
    b(g,0x736251,u,.19,t,1.15,.31,.64);
    meshes.shape(g,'cylinder',0x74614a,[u,1.82,t],[.13,3.44,.13]);
    for(const [dx,y] of [[-.46,3.4],[.48,3.6],[.04,4.23]])
     meshes.shape(g,'detail',treetop,[u+dx,y,t],[.92,.9,.59]);
   }
  }else{
   b(g,clay,0,h+.65,-3.8,10.6,1.3,6.1);
   b(g,trim,0,h+1.33,-3.8,10.9,.22,6.4);
   if(corner||z===74||z===166){
    const rr=corner?2.55:1.8,dd=corner?3.1:2.5;
    const cy=h+1.18,cz=-1.95,cx=z<120?1.12:-1.12;
    const dr=(m,y,r,d)=>meshes.shape(g,'cylinder',m,[cx,y,cz],[r,d,r]);
    dr(trim,cy+dd/2,rr,dd);
    for(let n=0;n<10;n++){
     const a=n*Math.PI/5;
     b(g,metal,cx+Math.sin(a)*rr*.983,cy+dd*.59,cz+Math.cos(a)*rr*.983,rr*.31,dd*.55,.074).rotation.y=a;
    }
    dr(trim,cy+dd,rr*1.09,.23);
    const cupola=meshes.custom(g,dome,0x52605d);cupola.position.set(cx,cy+dd,cz);cupola.scale.set(rr*1.08,rr*.94,rr*1.08);
    dr(trim,cy+dd+rr*1.01,rr*.14,.36);dr(metal,cy+dd+rr*1.17,.055,rr*.28);
   }
  }
 }
}
