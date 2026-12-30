import {agePavers} from './continuum-world-arrivals.mjs';
import * as THREE from 'three';
import {walkTread} from './continuum-world-ground.mjs';
import {addCitySurfaceDetail,paintOccupiedWindow,dressCityStorefront} from './continuum-world-city-detail.mjs';
import {cityDesigns} from './continuum-world-city-design.mjs';
export function cityCraft(meshes,root,city,{interior=false}={}){
 const d=cityDesigns[city.id],b=(m,p,s)=>{
  if(m!==brick&&m!==tile&&m!==floor)return meshes.shape(root,'box',m,p,s);
  // UVs are measured in metres: masonry/tiles never stretch over a whole façade.
  const size=m===brick?2.4:m===tile?1.2:city.id==='lisboa'?3.2:4;
  const geometry=new THREE.BoxGeometry(...s),uv=geometry.attributes.uv,normals=geometry.attributes.normal;
  for(let i=0;i<uv.count;i++){const nx=Math.abs(normals.getX(i)),ny=Math.abs(normals.getY(i));uv.setXY(i,uv.getX(i)*(nx>.5?s[2]:s[0])/size,uv.getY(i)*(ny>.5?s[2]:s[1])/size);}
  const mesh=meshes.custom(root,geometry,m);mesh.position.set(...p);return mesh;
 },c=(m,p,s)=>meshes.shape(root,'cylinder',m,p,s),ball=(m,p,s)=>meshes.shape(root,'sphere',m,p,s);
 const bar=(m,a,z,width=.055)=>{const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...z),mesh=b(m,va.clone().add(vb).multiplyScalar(.5).toArray(),[width,va.distanceTo(vb),width]);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vb.sub(va).normalize());return mesh;};
 const arch=(x,y,z,r,material=d.trim)=>{const mesh=meshes.custom(root,new THREE.TorusGeometry(r,.095,5,18,Math.PI),material);mesh.position.set(x,y,z);return mesh;};
 const glow=meshes.special('identity-light-'+city.id,{color:0xffdfab,emissive:0xffcf8d,emissiveIntensity:.2,roughness:.5});glow.userData.tokyoNight={day:.15,night:1.05};
 const glass=meshes.canvasMaterial('identity-glass-'+city.id,(ctx,n)=>paintOccupiedWindow(ctx,n,city),{color:0xd0d9d4,roughness:.23,metalness:.28,emissive:0xd6b883,emissiveIntensity:0});glass.emissiveMap=glass.map;glass.userData.tokyoNight={day:0,night:.18};
 const brick=meshes.canvasMaterial('identity-masonry-'+city.id,(ctx,n)=>{ctx.fillStyle='#b9a58c';ctx.fillRect(0,0,n,n);for(let row=0;row<24;row++)for(let col=-1;col<9;col++){ctx.fillStyle=city.id==='london'?['#914c36','#a86043','#b67351'][(row+col+10)%3]:['#7e4937','#945c43','#a67352'][(row+col+10)%3];ctx.fillRect((col+(row%2)/2)*n/8+2,row*n/24+2,n/8-4,n/24-4);}}, {roughness:.92});
 const tile=meshes.canvasMaterial('identity-azulejo-'+city.id,(ctx,n)=>{ctx.fillStyle=city.id==='madrid'?'#e7d3a7':'#f0ece0';ctx.fillRect(0,0,n,n);for(let i=0;i<8;i++)for(let j=0;j<8;j++){const x=i*n/8,y=j*n/8,s=n/8;ctx.strokeStyle=city.id==='madrid'?'#7d392c':'#2a6897';ctx.lineWidth=3;ctx.strokeRect(x+2,y+2,s-4,s-4);ctx.beginPath();for(let k=0;k<8;k++){const a=k*Math.PI/4,r=k%2?s*.17:s*.4;const px=x+s/2+Math.cos(a)*r,py=y+s/2+Math.sin(a)*r;if(!k)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.stroke();}}, {roughness:.45});
 const floor=meshes.canvasMaterial((interior?'identity-room-floor-':'identity-pavement-')+city.id,(ctx,n)=>{
  if(interior&&city.id==='london'){
   ctx.fillStyle='#8e6a46';ctx.fillRect(0,0,n,n);for(let row=0;row<18;row++){ctx.fillStyle=['#89613d','#a17b50','#987147'][row%3];ctx.fillRect(0,row*n/18+2,n,n/18-4);ctx.strokeStyle='#654d35';ctx.lineWidth=1;for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(0,row*n/18+5+i*6);ctx.bezierCurveTo(n*.3,row*n/18+2+i*6,n*.7,row*n/18+8+i*6,n,row*n/18+5+i*6);ctx.stroke();}}return;
  }
  if(interior&&['lisboa','barcelona'].includes(city.id)){
   for(let x=0;x<12;x++)for(let y=0;y<12;y++){const s=n/12;ctx.fillStyle=(x+y)%2?(city.id==='lisboa'?'#54747b':'#758c76'):'#e7ddbf';ctx.fillRect(x*s,y*s,s,s);ctx.strokeStyle='#b7ae94';ctx.lineWidth=2;ctx.strokeRect(x*s,y*s,s,s);}return;
  }
  if(interior&&city.id==='new-york'){
   ctx.fillStyle='#c5c0ad';ctx.fillRect(0,0,n,n);for(let i=0;i<2400;i++){ctx.fillStyle=['#7b7a6c','#f0e6cc','#aea58c'][i%3];ctx.fillRect((i*137)%n,(i*293)%n,2+i%5,2+i%4);}return;
  }
  ctx.fillStyle=city.id==='lisboa'?'#e7e0cd':city.id==='madrid'?'#b97b55':city.id==='barcelona'?'#c7bca4':city.id==='sao-paulo'?'#c9c7b7':'#aaa99c';ctx.fillRect(0,0,n,n);
  if(city.id==='lisboa'){ctx.strokeStyle='#414b48';ctx.lineWidth=n/11;for(let row=-1;row<4;row++){ctx.beginPath();for(let x=0;x<=n;x+=8){const y=row*n/3+Math.sin(x/n*Math.PI*2)*n/12;if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}ctx.strokeStyle='#b3afa0';ctx.lineWidth=1;for(let x=0;x<n;x+=n/32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,n);ctx.stroke();}}
  else if(city.id==='barcelona'){ctx.strokeStyle='#8b8c7c';ctx.lineWidth=2;for(let i=0;i<8;i++)for(let j=0;j<8;j++){const s=n/8,x=i*s,y=j*s;ctx.strokeRect(x,y,s,s);for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.beginPath();ctx.arc(x+s/2+Math.cos(a)*s*.17,y+s/2+Math.sin(a)*s*.17,s*.2,0,Math.PI*2);ctx.stroke();}}}
  else if(city.id==='sao-paulo'){for(let i=0;i<1700;i++){ctx.fillStyle=['#797f73','#e5dfc8','#aaa78e'][i%3];ctx.fillRect((i*137)%n,(i*293)%n,3+(i%5),2+(i%4));}}
  else {ctx.strokeStyle=city.id==='madrid'?'#e4c29a':'#787e74';ctx.lineWidth=2;for(let r=0;r<16;r++)for(let col=-1;col<9;col++)ctx.strokeRect((col+(r%2)*.5)*n/8,r*n/16,n/8,n/16);}
  if(!interior)agePavers(ctx,n,city.id);
 },{roughness:.88});
 for(const material of [brick,tile,floor]){material.map.wrapS=material.map.wrapT=THREE.RepeatWrapping;material.map.needsUpdate=true;}
 addCitySurfaceDetail(meshes,city,{brick,tile,floor,glass},interior);
 const tag=(kind)=>{root.userData.cityFeatures=[...new Set([...(root.userData.cityFeatures||[]),kind])];};
 return {d,b,c,ball,bar,arch,glow,glass,brick,tile,floor,tag,meshes,root};
}
function roof(c,w,depth,height){
 const {d,b,bar}=c;
 if(['victorian','pombaline','castilian'].includes(d.facade)){
  for(const side of[-1,1]){const m=b(d.roof,[0,height+.85,side*depth*.25],[w+.5,.15,Math.hypot(depth/2,1.8)]);m.rotation.x=side*Math.atan2(1.8,depth/2);}
  if(d.facade==='victorian')for(const x of[-w*.33,w*.33]){b(c.brick,[x,height+2,-depth*.2],[.8,2.1,1]);for(const dx of[-.2,.2])c.c(d.wall,[x+dx,height+3.2,-depth*.2],[.15,.5,.15]);}
 }else{b(d.trim,[0,height+.12,0],[w+.3,.24,depth+.3]);if(d.facade==='brownstone'){c.c(0x765b43,[1,height+2.3,-1],[1.1,2.3,1.1]);c.meshes.shape(c.root,'cone',d.roof,[1,height+3.7,-1],[1.3,.6,1.3]);for(const x of[.2,1.8])b(d.metal,[x,height+.7,-1],[.08,1.4,.08]);}}
}
export function makeCityBuilding(meshes,parent,place,city){
 const root=new THREE.Group();root.position.set(place.x,0,place.z);root.rotation.y=place.rotation||0;parent.add(root);root.name=city.id+':'+place.id;
 const c=cityCraft(meshes,root,city),{d,b,bar,arch,glass,glow}=c,w=place.width,depth=place.depth,height=place.height||10,z=depth/2;
 const stone=meshes.surface('stone',6,d.wall),wood=meshes.surface('wood',4,d.accent),metal=meshes.surface('metal',2,d.metal);
 if(d.facade==='modernista'){
  const cut=Math.min(1.8,w*.13),shape=new THREE.Shape();const points=[[-w/2,-depth/2],[w/2,-depth/2],[w/2,depth/2-cut],[w/2-cut,depth/2],[-w/2+cut,depth/2],[-w/2,depth/2-cut]];points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const volume=meshes.custom(root,new THREE.ExtrudeGeometry(shape,{depth:height-4.4,bevelEnabled:false}),stone);volume.rotation.x=-Math.PI/2;volume.position.y=4.4;b(stone,[0,2.2,-.8],[w,4.4,depth-1.6]);for(const side of[-1,1])b(stone,[side*(w/2-.3),2.2,-.45],[.6,4.4,depth-.9]);
 }else{const paint=['brownstone','victorian'].includes(d.facade)?c.brick:stone;b(paint,[0,(height+4.4)/2,0],[w,height-4.4,depth]);b(paint,[0,2.2,-.75],[w,4.4,depth-1.5]);for(const side of[-1,1])b(paint,[side*(w/2-.2),2.2,0],[.4,4.4,depth]);}
 // Recessed retail ground floor; no Tokyo shell, convenience fascia or menu atlas.
 b(wood,[0,1.9,z-1.35],[w-.25,3.8,.09]);
 const clear=dressCityStorefront(meshes,root,place,city,z);
 for(const side of[-1,1]){const x=side*w*.28;b(clear,[x,1.75,z+.09],[w*.31,2.75,.04]);b(glow,[x,2.55,z+.12],[w*.25,.035,.035]);for(const dx of[-1,1])b(d.trim,[x+dx*w*.16,1.75,z+.16],[.1,2.9,.12]);b(d.trim,[x,.32,z+.17],[w*.34,.2,.25]);}
 b(clear,[0,1.45,z+.12],[1.6,2.9,.04]);for(const x of[-.87,.87])b(d.trim,[x,1.5,z+.17],[.12,3,.15]);if(d.facade!=='castilian')b(d.trim,[0,3.02,z+.17],[1.85,.12,.15]);b(metal,[.55,1.3,z+.22],[.04,.45,.05]);
 const fascia=meshes.sign(root,place.sign,[0,3.8,z+.42],Math.min(w-.7,10),city.accent,'#faf4e5',{height:.65});fascia.name='shop-fascia';
 b(wood,[0,3.8,z+.28],[Math.min(w-.5,10.2),.82,.26]).name='shop-fascia-backing';
 if(d.facade==='modernist'){
  b(0xc2c4b8,[0,4.35,z+.45],[w+.9,.5,2]);for(const x of[-w*.43,w*.43])b(0xb3b9ad,[x,2,0],[.55,4,depth+.5]);
  for(let y=5.8;y<height-1;y+=3){b(glass,[0,y,z+.035],[w-.7,2.05,.07]);for(let x=-w/2+.6;x<w/2;x+=.65)b(d.trim,[x,y,z+.4],[.16,2.6,.65]);b(d.trim,[0,y+1.25,z+.25],[w+.3,.2,.6]);}
 }else{
  const usable=d.facade==='modernista'?w-2*Math.min(1.8,w*.13)-.5:w-1.2,bays=d.facade==='brownstone'?3:Math.max(2,Math.floor(usable/3.1)),step=usable/bays;
  for(let row=0,y=5.6;y<height-1;y+=3.15,row++)for(let col=0;col<bays;col++){
   const x=-usable/2+step*(col+.5),ww=Math.min(1.75,step-.5),projection=d.facade==='victorian'&&col%2===0?.48:0;
   b(d.trim,[x,y,z+.08+projection],[ww+.22,2.18,.18]);b(glass,[x,y,z+.19+projection],[ww,1.95,.06]);b(glow,[x,y+.55,z+.23+projection],[ww-.18,.035,.035]);b(d.trim,[x,y,z+.26+projection],[.065,2,.08]);b(d.trim,[x,y-.97,z+.36+projection],[ww+.4,.12,.5]);
   b(d.trim,[x,y+.48,z+.25+projection],[ww,.046,.054]);
   b(d.trim,[x,y+1.045,z+.21+projection],[ww+.26,.072,.27]);
   if(d.facade==='brownstone'){b(d.wall,[x,y+1.2,z+.28],[ww+.65,.3,.45]);if(col===bays-1){b(metal,[x,y-1.04,z+.8],[ww+.6,.09,1.2]);for(let n=0;n<5;n++)b(metal,[x-ww/2+n*ww/4,y-.57,z+1.36],[.035,.85,.035]);b(metal,[x,y-.12,z+1.36],[ww+.6,.05,.05]);if(row>0){bar(metal,[x-ww/2,y-1,z+.8],[x+ww/2,y-4.15,z+.8],.05);for(let n=0;n<8;n++)b(metal,[x-ww/2+n*ww/8,y-1-n*3.15/8,z+.8],[.48,.055,.58]);}}}
   if(d.facade==='castilian'||d.facade==='pombaline'){
    b(d.accent,[x-ww*.62,y,z+.25],[.3,2,.12]);b(d.accent,[x+ww*.62,y,z+.25],[.3,2,.12]);b(d.trim,[x,y-1.05,z+.55],[ww+.7,.12,.85]);for(let n=0;n<6;n++)b(metal,[x-ww*.65+n*ww*.26,y-.55,z+.96],[.035,.95,.035]);b(metal,[x,y-.08,z+.96],[ww+.7,.06,.06]);
   }
   if(d.facade==='modernista'){
    arch(x,y+.4,z+.3,ww*.6,d.trim);const balcony=meshes.custom(root,new THREE.TorusGeometry(ww*.66,.09,5,16,Math.PI),metal);balcony.rotation.x=Math.PI/2;balcony.position.set(x,y-.22,z+.23);b(d.trim,[x,y-1.04,z+.5],[ww+1,.18,.85]);for(let n=0;n<7;n++){const a=n*Math.PI/6;b(metal,[x+Math.cos(a)*ww*.66,y-.64,z+.23+Math.sin(a)*ww*.66],[.04,.85,.04]);}b(c.tile,[x,y+1.23,z+.16],[ww+1,.3,.04]);
   }
  }
 }
 if(d.facade==='castilian')for(const x of[-w*.34,0,w*.34]){const r=w*.145,portal=arch(x,1.8,z+.44,r);portal.scale.y=1.1/r;portal.name='storefront-arch';for(const side of[-1,1])b(d.trim,[x+side*r,.9,z+.45],[.22,1.8,.35]).name='storefront-arch-pier';}
 if(d.facade==='pombaline'){for(const side of[-1,1])b(c.tile,[side*w*.43,2.1,z+.18],[w*.1,2.5,.035]);for(const side of[-1,1])b(c.tile,[side*w*.43,(height+4.6)/2,z+.09],[w*.1,Math.max(.2,height-4.6),.035]);}
 if(d.facade==='victorian'){for(const x of[-w*.42,w*.42])b(d.trim,[x,1.65,z+.28],[.32,3.3,.5]).name='storefront-arch-pier';for(let y=4.6;y<height;y+=3.15)b(d.trim,[0,y,z+.15],[w+.2,.15,.38]);const canopy=b(d.accent,[0,2.95,z+.72],[w-.5,.1,1.3]);canopy.rotation.x=.22;canopy.name='storefront-canopy';}
 // Three ordinary 16 cm risers, preserving the old street-side limit.
 if(d.facade==='brownstone')for(const side of [-1,1])for(let i=0;i<3;i++){
   const front=.725-.24*i,h=.16*(i+1);
   walkTread(b(stone,[side*w*.43,h/2,z+front/2],[.7,h,front]));
 }
 roof(c,w,depth,height);
 for(const side of[-1,1]){b(0x5f6962,[side*(w/2-.15),height/2,z+.28],[.07,height,.08]);}
 root.userData.cityArchitecture=d.facade;return root;
}
