import {dressCounters} from './continuum-world-arrivals.mjs';
import {shopProductFactory} from './continuum-world-shop-products.mjs';
import {worldStockFor} from './continuum-world-experience.mjs';
import * as THREE from 'three';
import {worldRandom} from './continuum-world-materials.mjs';
// Small deterministic maps provide joints, grain and occupied windows without
// adding network requests or changing their metre-based UV coordinates.
export function addCitySurfaceDetail(meshes,city,{brick,tile,floor,glass},interior){
 const seed=[...city.id].reduce((n,c)=>n+c.charCodeAt(0),0);
 const relief=(name,columns,rows,depth)=>{
  const map=meshes.canvasMaterial('relief-'+city.id+'-'+name,(ctx,n)=>{
   const random=worldRandom(seed+name.length);ctx.fillStyle='#686868';ctx.fillRect(0,0,n,n);
   for(let y=0;y<rows;y++)for(let x=-1;x<columns;x++){const shift=name==='brick'&&y%2?.5:0,g=Math.round(180+random()*35);ctx.fillStyle=`rgb(${g},${g},${g})`;ctx.fillRect((x+shift)*n/columns+2,y*n/rows+2,n/columns-4,n/rows-4);}
   for(let i=0;i<2800;i++){ctx.fillStyle=i%3?'#ffffff0d':'#00000014';ctx.fillRect(random()*n,random()*n,1+random()*3,1+random()*2);}
  }).map;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.NoColorSpace;return {map,depth};
 };
 if(meshes.physical){
  for(const [material,data]of[[brick,relief('brick',8,24,.018)],[tile,relief('tile',8,8,.006)],[floor,relief('floor',city.id==='lisboa'?32:8,city.id==='lisboa'?32:16,.009)]]){material.bumpMap=data.map;material.bumpScale=data.depth;material.needsUpdate=true;}
  glass.roughness=.23;glass.metalness=.28;
 }
 floor.userData.worldWettable={roughness:floor.roughness??.88};
}
export function paintOccupiedWindow(ctx,n,city){
 const gradient=ctx.createLinearGradient(0,0,n,n);gradient.addColorStop(0,'#77959c');gradient.addColorStop(.38,'#3d555b');gradient.addColorStop(1,'#1e343b');ctx.fillStyle=gradient;ctx.fillRect(0,0,n,n);
 ctx.fillStyle='#c9c2a17a';ctx.fillRect(n*.08,n*.06,n*.15,n*.87);ctx.fillRect(n*.77,n*.06,n*.15,n*.87);
 for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#243c424a':'#e1d7b530';ctx.fillRect(n*(.08+i*.015),n*.07,n*.012,n*.86);ctx.fillRect(n*(.77+i*.015),n*.07,n*.012,n*.86);}
 ctx.fillStyle='#151f2499';ctx.fillRect(n*.25,n*.76,n*.49,n*.12);ctx.fillStyle=city.id==='barcelona'?'#d9a97666':'#e4d4aa66';ctx.fillRect(n*.32,n*.23,n*.36,n*.035);
 ctx.fillStyle='#d8e7df2b';ctx.beginPath();ctx.moveTo(n*.17,0);ctx.lineTo(n*.65,0);ctx.lineTo(n,n*.52);ctx.lineTo(n,n*.7);ctx.closePath();ctx.fill();
}
export function dressCityStorefront(meshes,parent,place,city,z){
 const root=new THREE.Group();root.name='Recessed furnished shop window';parent.add(root);
 const b=(m,p,s)=>meshes.shape(root,'box',m,p,s),wood=meshes.surface('wood',3,0x816d53),metal=meshes.surface('metal',2,0x626e6d),glow=meshes.special('shop-vitrine-lamp',{color:0xffdfaf,emissive:0xffd5a0,emissiveIntensity:.15,roughness:.45});glow.userData.tokyoNight={day:.15,night:.9};
 const language=city.id==='new-york'||city.id==='london'?'en':city.id==='madrid'||city.id==='barcelona'?'es':'pt',stock=worldStockFor(language).filter(item=>item.place===place.id),goods=shopProductFactory(meshes,language);
 const clear=meshes.special('shopfront-clear-glazing',{color:0xb6d3d5,roughness:.15,metalness:.12,transparent:true,opacity:.17,depthWrite:false});
 for(const side of[-1,1]){
  const x=side*place.width*.28,w=place.width*.27;b(wood,[x,.65,z-.58],[w,1.1,.66]);b(metal,[x,1.23,z-.58],[w+.12,.06,.76]);b(glow,[x,2.8,z-.4],[w-.2,.055,.08]);
  const label=(place.id+' '+(place.sign||'')).toLowerCase(),books=/book|asahi|livr|libr|records|art i/.test(label),music=/music|guitarr|records/.test(label),station=/station/.test(place.id);
  if(books){for(let i=0;i<8;i++){const item=stock[i%stock.length],product=goods(root,item?goods.modelFor(item):i%2?'stories':'guide',[x-w*.35+i*w*.1,1.27,z-.42],1.8);if(item)product.userData.worldItem=item.id;}}
  else if(station){b(metal,[x,1.57,z-.6],[w*.55,.7,.4]);b(0x547b82,[x,1.65,z-.38],[w*.44,.44,.025]);}
  else if(music){for(const dx of[-.42,.42]){meshes.shape(root,'sphere',0xa97642,[x+dx,1.7,z-.6],[.24,.34,.08]);b(0x775436,[x+dx,2.13,z-.6],[.06,.65,.06]);meshes.shape(root,'sphere',0x263b3b,[x+dx,1.8,z-.51],[.075,.075,.012]);}}
  else {for(let i=0;i<8&&stock.length;i++){const item=stock[(i+(side>0?4:0))%stock.length],xx=x-w*.36+(i%4)*w*.24,zz=z-.7+Math.floor(i/4)*.32;const product=goods(root,goods.modelFor(item),[xx,1.27,zz],1.2,i*.07);product.userData.worldItem=item.id;}}
 }
 b(wood,[0,.14,z-.7],[place.width-.4,.16,1.3]);b(0xebe3d1,[0,3.2,z-.55],[place.width-.4,.1,1.4]);
 dressCounters(meshes,root,place,city,z);
 return clear;
}
