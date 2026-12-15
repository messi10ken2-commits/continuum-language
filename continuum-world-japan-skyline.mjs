import * as THREE from 'three';

// Backdrop only: no walk targets, collisions, shadows, or per-frame transforms.
export function japanSkylinePlan(osaka,streetProfile,water=[]) {
 const blocks=[], random=(()=>{let n=osaka?154219:48751;return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;})();
 // Both districts extend to z=207. Do not place the former canal backdrop
 // in the expanded Osaka roads or across the southern bridge approaches.
 const centerZ=64,left=105,front=157;
 for(let row=-12;row<=12;row++)for(let col=-12;col<=12;col++){
  const x=col*14+random()*3-1.5, z=row*14+random()*3-1.5+centerZ;
  if(Math.abs(x)<left&&Math.abs(z-centerZ)<front)continue;
  if(col%5===0||row%6===0||random()<.12)continue;
  const depth=Math.max(Math.abs(x)/left,Math.abs(z-centerZ)/front);
  if(depth>3.4)continue;
  const width=6+random()*5, length=6+random()*5;
  const height=5+Math.pow(random(),2.35)*(osaka?32:54)+Math.min(depth,2.8)*1.2;
  blocks.push({x,z,width,length,height,family:Math.floor(random()*4),roof:height>13&&random()<.62});
 }
 // The standard panorama leaves the centre column and every sixth row free.
 // Frame the three southbound vanishing points behind the pedestrian boundary.
 if(!streetProfile){
  // Three staggered planes instead of an empty stripe where the former
  // col=0 skyline omission met the Shibuya street axis. Keep the channel
  // itself unobstructed; both riverbanks recede independently.
  for(let row=0;row<3;row++)for(let i=-7;i<=7;i++){
   const x=i*13.45+(row===1?5.8:-.4)+random()*1.9;
   if(osaka&&Math.abs(x)<10.8||row===0&&i%4===3)continue;
   const z=220+row*16+random()*2.5;
   const height=osaka?9+row*6+random()*16:11+row*11+Math.pow(random(),1.6)*26;
   blocks.push({x,z,width:9+random()*3.45,length:8+random()*3,height,
     family:(i+11+row)%4,roof:random()<.66});
  }
 }
 if(streetProfile){
   for(let row=0;row<2;row++)for(let i=-8;i<=8;i++){
     const x=i*12+row*6,z=222+row*16+random()*2;
     if(row===0&&streetProfile.district==='new-york'&&Math.abs(x)<44&&Math.abs(x)>7)continue;
     blocks.push({x,z,width:11+random(),length:9,height:10+row*14+random()*21,
       family:(i+8+row)%4,roof:(i+row)%3!==0});
   }
 }
 // Keep the far continuation of tidal rivers open past the player boundary.
 // A horizon tower or tree through distant water is still visible from its banks.
 return blocks.filter(b=>
   // Lisbon builds its own low, terraced opposite shore behind the bridge.
   (streetProfile?.district!=='lisboa'||b.z+b.length*.5<171)&&
   !overChannel(b.x,b.z,b.width,b.length,water));
}

function overChannel(x,z,w,d,water){
 return water.some(q=>q.width>=q.depth
  ? Math.abs(z-q.z)<(d+q.depth)/2+1.3
  : Math.abs(x-q.x)<(w+q.width)/2+1.3&&z>=q.z-q.depth/2);
}

// Canvas pixels are original facade patterns. Atlas is shared by all four
// families; no separate per-lot texture or network request.
function makeAtlas() {
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d');
 const tones=[['#aaa69b','#35474f','#7b9aab'],['#777c77','#2f4046','#90a6b2'],['#80736a','#30383f','#6a818e'],['#546572','#344552','#99afbd']];
 for(let f=0;f<4;f++){
  const x=f*64,[wall,shadow,glass]=tones[f];
  ctx.fillStyle=wall;ctx.fillRect(x,0,64,128);
  for(let y=4;y<94;y+=11){
   for(let j=0;j<4;j++){
    const xx=x+4+j*14;
    ctx.fillStyle=shadow;ctx.fillRect(xx,y,12,8);
    const g=ctx.createLinearGradient(0,y,0,y+8);
    g.addColorStop(0,glass);g.addColorStop(1,shadow);
    ctx.fillStyle=g;ctx.fillRect(xx+1,y+1,10,6);
    if((f+y+3*j)%5===0){ctx.fillStyle='#d2cbbb';ctx.fillRect(xx+2,y+1,1,5);}
   }
   ctx.fillStyle='#a9a8a073';ctx.fillRect(x+3,y+9,58,1);
  }
  ctx.fillStyle='#77756d';ctx.fillRect(x+2,104,60,22);
 }
 const atlas=new THREE.CanvasTexture(canvas);atlas.colorSpace=THREE.SRGBColorSpace;
 atlas.anisotropy=2;return atlas;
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
 const blocks=japanSkylinePlan(osaka,streetProfile,water), atlas=makeAtlas();
 const material=new THREE.MeshStandardMaterial({map:atlas,color:0xe2e6e4,roughness:.91,metalness:0});
 const matrix=new THREE.Matrix4(), geometries=[], materials=[material];
 const set=(mesh,i,x,y,z,w,h,d)=>{matrix.makeScale(w,h,d);matrix.setPosition(x,y,z);mesh.setMatrixAt(i,matrix);};
 for(let family=0;family<4;family++){
  const lots=blocks.filter(b=>b.family===family), roofs=lots.filter(b=>b.roof);
  if(!lots.length)continue;
  const geometry=new THREE.BoxGeometry(1,1,1), uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++){
   const isRoof=i>=8&&i<16;
   uv.setXY(i,(family*64+3+58*uv.getX(i))/256,isRoof?.03+.14*uv.getY(i):.27+.70*uv.getY(i));
  }
  geometries.push(geometry);geometry.clearGroups();
  const mesh=new THREE.InstancedMesh(geometry,material,lots.length+roofs.length);
  lots.forEach((b,i)=>set(mesh,i,b.x,b.height/2-.1,b.z,b.width,b.height,b.length));
  roofs.forEach((b,i)=>set(mesh,lots.length+i,b.x+b.width*.16,b.height+.65,b.z,b.width*.42,1.5,b.length*.33));
  mesh.computeBoundingSphere();root.add(mesh);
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

