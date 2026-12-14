import * as THREE from 'three';

// Backdrop only: no walk targets, collisions, shadows, or per-frame transforms.
export function japanSkylinePlan(osaka) {
 const blocks=[], random=(()=>{let n=osaka?154219:48751;return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;})();
 const centerZ=osaka?0:64, left=osaka?47:105, front=osaka?48:157;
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
 return blocks;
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
export function makeJapanSkyline(osaka) {
 const root=new THREE.Group();root.name='Japanese skyline · background only';
 const blocks=japanSkylinePlan(osaka), atlas=makeAtlas();
 const material=new THREE.MeshStandardMaterial({map:atlas,color:0xe2e6e4,roughness:.91,metalness:0});
 const matrix=new THREE.Matrix4(), geometries=[];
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
 return {root,dispose(){root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());material.dispose();atlas.dispose();}};
}

