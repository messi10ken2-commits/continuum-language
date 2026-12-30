import * as THREE from 'three';

// Only local, procedurally coloured geometry: no maps, textures or mesh assets copied.
const styles={
 tokyo:{seed:48751,cell:[13,13],size:[7.6,10.5],height:[7,47],bias:2.2,pitch:.06,brick:.06,setback:.32,skip:.12},
 osaka:{seed:154219,cell:[12,12],size:[8.2,10.1],height:[7,33],bias:2.7,pitch:.27,brick:.35,setback:.22,skip:.11},
 'new-york':{seed:260879,cell:[15,12],size:[9.9,10],height:[9,54],bias:1.58,pitch:.025,brick:.49,setback:.71,skip:.09},
 london:{seed:934781,cell:[12,11],size:[8.3,9],height:[10,20],bias:2.4,pitch:.66,brick:.69,setback:.07,skip:.17},
 madrid:{seed:382667,cell:[12,12],size:[8.4,10.1],height:[13,24],bias:2.35,pitch:.73,brick:.48,setback:.09,skip:.12},
 barcelona:{seed:439271,cell:[15,14],size:[11.1,11.4],height:[14,25],bias:1.6,pitch:.32,brick:.36,setback:.02,skip:.075},
 'sao-paulo':{seed:523943,cell:[13,14],size:[7.2,9.8],height:[7,48],bias:1.62,pitch:.13,brick:.15,setback:.24,skip:.13},
 lisboa:{seed:307771,cell:[10,11],size:[7.2,9.1],height:[8,21],bias:2.3,pitch:.87,brick:.52,setback:.02,skip:.09},
};
const skylineId=(osaka,profile)=>styles[profile?.district]?profile.district:osaka?'osaka':'tokyo';

// Backdrop only: the playable district and all its gates remain untouched.
export function japanSkylinePlan(osaka,streetProfile,water=[]) {
 const district=skylineId(osaka,streetProfile),style=styles[district];
 const [sx,sz]=style.cell,[wx,wz]=style.size,[low,high]=style.height;
 let seed=style.seed;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const blocks=[];
 const north=-87,south=215,west=93,east=93;
 for(let row=-15;row<=19;row++)for(let col=-16;col<=16;col++){
  // Groups of narrow lots share a street line with periodic small breaks.
  // The Manhattan and Barcelona rows stay rectilinear; irregular grids
  // elsewhere vary frontage depth without spilling into the playable city.
  const orderly=district==='new-york'||district==='barcelona',stagger=orderly?0:(row%3+3)%3*.87;
  const x=col*sx+(Math.floor(col/4)*2.2)+stagger+(random()-.5)*(orderly?1.15:3.05);
  const z=50+row*sz+(Math.floor(row/4)*1.7)+(random()-.5)*(orderly?.98:1.16);
  const width=Math.min(sx-(orderly?1.55:3.52),wx+(random()-.5)*Math.min(3.08,sx-wx));
  const length=Math.min(sz-1.58,wz+(random()-.5)*Math.min(3.08,sz-wz));
  if(x+width*.5> -west&&x-width*.5<east&&z+length*.5>north&&z-length*.5<south)continue;
  if(Math.abs(x)>200||z< -123||z>301||random()<style.skip)continue;
  if(district==='osaka'&&Math.abs(x)<width*.5+5.5)continue;
  if(district==='lisboa'&&z+length*.5>=171)continue;
  if(overChannel(x,z,width,length,water))continue;
  if(district==='tokyo'&&z<247&&z>215&&Math.abs(x)<9)continue;
  if(district==='new-york'&&z<244&&z>215&&x> -38&&x< -17)continue;
  const k=random(),t=random(),u=random(),r=random();
  const family=t<style.brick?(r<.46?1:3):r<.54?0:2;
  let height=low+(high-low)*Math.pow(k,style.bias);
  // Edges step down toward older streets, with a few business clusters set
  // well back from the horizon rather than unrelated poles at the perimeter.
  const nearRim=Math.min(Math.abs(Math.abs(x)-103),Math.abs(z-223),Math.abs(z+99))<17;
  if(nearRim){
   if(district==='new-york'||district==='sao-paulo')height*=.73+.22*u;
   if(district==='tokyo'&&Math.abs(x)<38)height*=.75;
  }
  if(district==='london'&&water.some(w=>Math.abs(z-w.z)<w.depth*.5+27))height*=.72;
  if(district==='tokyo'||district==='osaka')height=Math.min(height,width*3.2+(family===2?4:0));
  if(district==='madrid'&&r>.965)height+=6;
  const pitched=u<style.pitch;
  const setback=!pitched&&height>low+(high-low)*.36&&(r<style.setback||
   district==='tokyo'&&height>width*2.6);
  const elevation=district==='lisboa'?Math.max(0,2.8*(Math.sin(x*.044)+Math.cos(z*.047))):0;
  blocks.push({x,z,width,length,height,family,elevation,roof:pitched||setback||r<.52,pitched,setback,variation:r});
 }
 return blocks;
}

function overChannel(x,z,w,d,water){
 return water.some(q=>q.width>=q.depth
  ? Math.abs(z-q.z)<(d+q.depth)/2+1.3
  : Math.abs(x-q.x)<(w+q.width)/2+1.3);
}
// Primary urban guides: NYC Midtown Zoning pp. 86–89; London View Management
// Framework pp. 32–43; Madrid Destino Miradores; BCN Geoportal Eixample;
// São Paulo Plano de Metas p. 29; Lisboa: Arvoredo, Jardins, Parques p. 194.
// Study references only, original canvas pigments and roof shading.
const tones={
 tokyo:[['#b9b7ac','#48565b','#adbac0','#7e8382'],['#ada599','#61615e','#8c9da0','#746d65'],['#7e939c','#46545c','#adbfcc','#656d75'],['#8e8381','#505355','#9ea9ac','#6e6763']],
 osaka:[['#c8c1ae','#596165','#9fadaa','#8c8271'],['#b1a08d','#63554e','#a09788','#8a746b'],['#a1aca9','#575e5f','#99afb1','#667476'],['#928279','#504f4b','#a39b90','#71534c']],
 'new-york':[['#ccc2ba','#50555a','#a6bcc3','#aaa598'],['#947d6b','#4f4640','#938e86','#6c6460'],['#99a8ad','#485862','#b9c8d0','#84969e'],['#b3a197','#5a514f','#9a948d','#787272']],
 london:[['#c5bdb0','#595853','#9dabb1','#70808a'],['#936c61','#574848','#8f988f','#65676a'],['#b6bfc0','#59636a','#a2b4bc','#6b747a'],['#ac8674','#494448','#969093','#686666']],
 madrid:[['#c7b8a1','#666257','#a9a494','#b68c74'],['#ab8975','#695347','#a59a83','#994d41'],['#b7b3a7','#696359','#a7aeab','#a78c70'],['#ba9b7c','#72564e','#b7a998','#9f6550']],
 barcelona:[['#ccc3ae','#6d6458','#b1ab9d','#a48570'],['#b09986','#775b53','#a9a198','#a2715b'],['#b0b5aa','#686d5f','#9eaca6','#a29782'],['#c9ad94','#705849','#a8a29e','#a38373']],
 'sao-paulo':[['#d4d5c9','#5f6964','#b0bebb','#a49c8d'],['#bcb1a4','#6f6558','#a6afaa','#9d9382'],['#a7b4ba','#4f6268','#bcc7c5','#858f90'],['#c1b9aa','#625b59','#adb1aa','#8f8180']],
 lisboa:[['#d7c9b0','#776e61','#a1a7a4','#a9765f'],['#cdb08e','#81685e','#ad9e87','#a37157'],['#b2c3bf','#707b75','#a6b9b3','#a37465'],['#d6b8a3','#83675e','#b3a79b','#ae725c']],
};
function makeAtlas(district) {
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d');
 const modern=['tokyo','new-york','sao-paulo'].includes(district);
 for(const [f,[wall,shadow,glass,roof]] of tones[district].entries()){
  const x=f*64,strip=f===2&&modern,cap=f===0||f===3;
  ctx.fillStyle=wall;ctx.fillRect(x,0,64,128);
  const grime=ctx.createLinearGradient(x,0,x+64,0);
  grime.addColorStop(0,'#35383b62');grime.addColorStop(.08,'#31313217');
  grime.addColorStop(.29,'#e2e2cd10');grime.addColorStop(.72,'#00000005');grime.addColorStop(1,'#30352e38');
  ctx.fillStyle=grime;ctx.fillRect(x,0,64,94);
  const rows=strip?11:8,dy=86/rows;
  const columns=strip?5:f===0?4:f===1?5:3;
  for(let row=0;row<rows;row++){
   const y=3+row*dy,bays=(64-(cap?8:4))/columns,border=strip?.65:f===1?2.7:2;
   const w=bays-border*2,h=dy*(strip?.82:f===1?.51:.64);
   const reflect=ctx.createLinearGradient(0,y,0,y+h);
   reflect.addColorStop(0,(row+f)%7===2?shadow:glass);
   reflect.addColorStop(.29,glass);
   reflect.addColorStop(.61,shadow);
   reflect.addColorStop(1,shadow);
   if(strip){ctx.fillStyle=shadow;ctx.fillRect(x+2,y,.9*64,h+1);}
   for(let col=0;col<columns;col++){
    const xx=x+border+((64-bays*columns)/2)+col*bays;
    ctx.fillStyle='#302b2841';ctx.fillRect(xx-.6,y-.45,w+1.3,h+1.36);
    ctx.fillStyle=(13*col+row*7+f)%11===1?shadow:reflect;ctx.fillRect(xx,y,w,h);
    if((row+f+col)%3===1){ctx.fillStyle='#343c3e90';ctx.fillRect(xx+w*.48,y,.57,h);}
    ctx.fillStyle='#e4dfcc49';ctx.fillRect(xx-.41,y+h,w+.83,.7);
   }
   if(strip||cap){ctx.fillStyle='#d9d7bf26';ctx.fillRect(x,y+h+1.75,64,.83);}
  }
  ctx.fillStyle=shadow;ctx.fillRect(x,89,64,8);
  ctx.fillStyle=roof;ctx.fillRect(x,101,64,27);
  ctx.fillStyle='#d2cabc96';ctx.fillRect(x+1,102,62,1.4);ctx.fillRect(x+1,125.4,62,1.4);
  ctx.fillRect(x+1,103.4,1.5,22);ctx.fillRect(x+61.5,103.4,1.5,22);
  for(let j=1;j<=4;j++){ctx.fillStyle='#272c2a22';ctx.fillRect(x+2+j*12,103,1,22);}
  ctx.fillStyle='#2f343526';ctx.fillRect(x+17,106,14,8);ctx.fillRect(x+31,118,22,4);
 }
 const atlas=new THREE.CanvasTexture(canvas);atlas.colorSpace=THREE.SRGBColorSpace;
 atlas.anisotropy=2;return atlas;
}

function rooftopDetails(blocks,district){
 const positions=[],colors=[],roofPalette=tones[district].map(f=>new THREE.Color(f[3]));
 const tri=(a,b,c,color)=>{positions.push(...a,...b,...c);for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);};
 const quad=(a,b,c,d,color)=>{tri(a,b,c,color);tri(a,c,d,color);};
 for(const b of blocks){
  if(!b.roof||b.setback)continue;
  const {x,z,width:w,length:d,variation:r,elevation}=b, h=b.height+elevation;
  const paint=roofPalette[b.family].clone().multiplyScalar(.86+.24*r);
  const left=x-w*.5,right=x+w*.5,front=z-d*.5,back=z+d*.5;
  if(b.pitched){
   const v=[left,h,front],u=[right,h,front],q=[right,h,back],p=[left,h,back];
   const slope=district==='london'?1.7:district==='osaka'?1.12:1.41;
   const apex=h+slope+(w-6)*.12+r*.53;
   const f=[x+(r-.5)*.6,apex,front],g=[f[0],apex,back];
   quad(v,p,g,f,paint);quad(u,f,g,q,paint.clone().multiplyScalar(.9));
   tri(v,f,u,paint);tri(p,q,g,paint);
  }else if(r<.23){
   const y=h+.31+r*.72,p=.16+r*.14;
   // Real parapet silhouette with a thinner pale coping: outer wall and top.
   const o=[[left,y,front],[right,y,front],[right,y,back],[left,y,back]];
   const i=[[left+p,y,front+p],[right-p,y,front+p],[right-p,y,back-p],[left+p,y,back-p]];
   const trim=paint.clone().multiplyScalar(1.23);
   for(let j=0;j<4;j++){
    const k=(j+1)%4,base=[o[j][0],h,o[j][2]],base2=[o[k][0],h,o[k][2]];
    quad(base,o[j],o[k],base2,paint);
    quad(o[j],i[j],i[k],o[k],trim);
   }
  }
 }
 if(!positions.length)return null;
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();return geometry;
}
// Leaf canopies have three irregular lobes to avoid an even row of spheres.
export function japanSkylineTreePositions(osaka,water=[]) {
 const trees=[];
 if(osaka) {
  for(const x of [-43,43])for(const z of [-34,-21,-8,8,21])
   trees.push([x+(z%3)*.47,z]);
  for(const x of [-94,94])for(let i=0;i<9;i++)
   trees.push([x+Math.sin(i)*1.1,42+i*19.5]);
  for(const x of [-72,-50,-29,29,50,72])trees.push([x,214]);
 } else {
  for(const side of [-1,1]) for(let i=0;i<13;i++)
   trees.push([side*(92+(i%3)*1.6),47+i*11.6]);
  for(const x of [-72,-52,-30,-13,13,30,52,72])
   trees.push([x,212+(Math.abs(x)%4)*.5]);
 }
 return trees.filter(([x,z])=>!overChannel(x,z,4,4,water));
}
export function makeJapanSkyline(osaka,streetProfile,water=[]) {
 const root=new THREE.Group();root.name='Japanese skyline · background only';
 const district=skylineId(osaka,streetProfile);
 const blocks=japanSkylinePlan(osaka,streetProfile,water), atlas=makeAtlas(district);
 const material=new THREE.MeshStandardMaterial({map:atlas,color:0xe3e6de,roughness:.88,metalness:0});
 const matrix=new THREE.Matrix4(), geometries=[], materials=[material];
 const base=water.length?-3.9:-.24;
 const set=(mesh,i,x,y,z,w,h,d)=>{matrix.makeScale(w,h,d);matrix.setPosition(x,y,z);mesh.setMatrixAt(i,matrix);};
 const weathered=new THREE.Color();
 for(let family=0;family<4;family++){
  const lots=blocks.filter(b=>b.family===family);
  if(!lots.length)continue;
  const geometry=new THREE.BoxGeometry(1,1,1), uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++){
   const isRoof=i>=8&&i<16;
   uv.setXY(i,(family*64+1.6+60.8*uv.getX(i))/256,isRoof?.023+.178*uv.getY(i):.258+.727*uv.getY(i));
  }
  geometries.push(geometry);geometry.clearGroups();
  const parts=[];
  for(const b of lots){
   const h=b.height+b.elevation,r=b.variation;
   parts.push([b.x,(base+h)*.5,b.z,b.width,h-base,b.length,.83+r*.17]);
   if(b.setback){
    const upper=Math.min(9.2,b.height*(.17+.13*r)), offset=b.width*(r-.23)*.16;
    parts.push([b.x+offset,h+upper*.5,b.z,b.width*.69,upper,b.length*.73,.91+r*.08]);
    if(district==='new-york'&&b.height>24&&r<.46){
     const crown=upper*.66;
     parts.push([b.x+offset,h+upper+crown*.5,b.z,b.width*.43,crown,b.length*.46,.88+r*.09]);
    }
   }else if(!b.pitched&&b.roof&&r<.34){
    const lift=b.height>17?1.31:.78;
    parts.push([b.x+b.width*.13,h+lift*.5,b.z-b.length*.18,b.width*.26,lift,b.length*.29,.83+r*.14]);
   }
  }
  const mesh=new THREE.InstancedMesh(geometry,material,parts.length);
  parts.forEach(([x,y,z,w,h,d,k],i)=>{
   set(mesh,i,x,y,z,w,h,d);
   mesh.setColorAt(i,weathered.setRGB(k,Math.min(1,k*.99+.013),Math.min(1,k*1.025-.019)));
  });
  mesh.computeBoundingSphere();root.add(mesh);
 }
 const roofGeo=rooftopDetails(blocks,district);
 if(roofGeo){
  const finish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87});
  const roof=new THREE.Mesh(roofGeo,finish);roof.name=district+' rooftop silhouettes';root.add(roof);
  geometries.push(roofGeo);materials.push(finish);
 }
 const trees=japanSkylineTreePositions(osaka,water)
   .filter(([,z])=>streetProfile?.district!=='lisboa'||z<169);
 const trunkGeo=new THREE.CylinderGeometry(.72,1,1,5), leafGeo=new THREE.IcosahedronGeometry(1,0);
 const trunkMat=new THREE.MeshStandardMaterial({color:0x625447,roughness:.92});
 const leafMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.88});
 const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,trees.length);
 const crowns=new THREE.InstancedMesh(leafGeo,leafMat,trees.length*3);
 const leafPalette=[0x4b6135,0x556b3a,0x597448,0x41553a].map(c=>new THREE.Color(c));
 trees.forEach(([x,z],i)=>{
  const h=3.5+(i*7%9)*.24;
  set(trunks,i,x,h*.47,z,.16,h,.16);
  for(let j=0;j<3;j++){
   const a=(j*2.094+i*.88),r=.97+(i+j*3)%5*.13;
   set(crowns,i*3+j,x+Math.cos(a)*.72,h+Math.sin(a)*.59,z+Math.sin(a)*.83,
       r*1.36,r*1.14,r*1.19);
   crowns.setColorAt(i*3+j,leafPalette[(i+j)%leafPalette.length]);
  }
 });
 trunks.computeBoundingSphere();crowns.computeBoundingSphere();root.add(trunks,crowns);
 geometries.push(trunkGeo,leafGeo);materials.push(trunkMat,leafMat);
 // Matte ground under the distant blocks keeps sky from showing through at
 // street height. It is lower than every playable surface, including water.
 const groundGeometry=new THREE.PlaneGeometry(530,530);
 const groundMaterial=new THREE.MeshStandardMaterial({color:osaka?0x626761:0x676968,roughness:1});
 const ground=new THREE.Mesh(groundGeometry,groundMaterial);
 ground.rotation.x=-Math.PI/2;ground.position.set(0,water.length?-3.9:-.24,64);
 ground.name='Japanese skyline · terrain backing';root.add(ground);
 geometries.push(groundGeometry);materials.push(groundMaterial);
 return {root,dispose(){root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());atlas.dispose();}};
}

