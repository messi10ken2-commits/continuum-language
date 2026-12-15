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
