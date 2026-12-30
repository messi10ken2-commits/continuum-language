import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {paintElevations,loadElevations,upperBand} from './continuum-world-elevations.mjs';
import {makeWorldSurfaces} from './continuum-world-materials.mjs';
import {worldNavigation} from './continuum-world-model.mjs';
import {dressSpecialRoofs} from './continuum-world-rooftops.mjs';
import * as THREE from 'three';

function target(n){
 const images=[],panes=[];
 const ctx={save(){},restore(){},drawImage(_, ...args){images.push(args);},fillRect(...args){
  if(this.globalCompositeOperation==='destination-out')panes.push(args);
 }};
 return {width:n,height:n,getContext:()=>ctx,images,panes};
}
const source={naturalWidth:1254,naturalHeight:1254};
test('Original regional walls: the crop chart matches one local JPEG, not an external image',async()=>{
 const image=await readFile(new URL('./continuum-world-elevations.jpg',import.meta.url));
 assert.ok(image.length<512*1024);
 assert.equal(createHash('sha1').update('blob '+image.length+'\0').update(image).digest('hex'),
    '157c397d9a3908f382fb015d592073db2ea6b20c');
});
test('A different rhythm per region, including the protected south Portuguese quay',()=>{
 for(const n of [768,1024])for(const id of ['tokyo','osaka','new-york','london','madrid','barcelona','sao-paulo','lisboa']){
  const canvas=target(n);
  assert.equal(paintElevations(canvas,{...source,naturalWidth:512},id),false);
  assert.equal(canvas.images.length,0);
  assert.ok(paintElevations(canvas,source,id));
  assert.equal(canvas.images.length,id==='lisboa'?88:112);
  for(const [x,y,w,h,dx,dy,dw,dh] of canvas.images){
   assert.ok(x>=4&&y>=4&&x+w<=1250&&y+h<=1250);
   assert.equal(x<627,x+w<627,'avoid the vertical material seam');
   assert.equal(y<627,y+h<627,'avoid the horizontal material seam');
   assert.ok(dw>0&&dh>0&&dx>=0&&dy>=0&&dx+dw<=n&&dy+dh<=434/512*n,'door chart stays intact');
   if(id==='lisboa')assert.ok(x>627&&y<627&&dx+dw<=.75*n);
  }
  assert.ok(canvas.panes.length>25&&canvas.panes.length<canvas.images.length*1.4);
  assert.equal(canvas.panes.length%2,0,'two independently clipped lights per occupied room');
  for(const [x,y,w,h] of canvas.panes)assert.ok(w>0&&h>0&&y>0&&y+h<n*.85&&x>0&&x+w<n);
 }
});
test('Region atlas preserves the underlying canvas on failure, recycled scene, and after successful painting',t=>{
 const requests=[];
 const imageProperty=Object.getOwnPropertyDescriptor(globalThis,'Image');
 t.after(()=>{if(imageProperty)Object.defineProperty(globalThis,'Image',imageProperty);else delete globalThis.Image;});
 globalThis.Image=class {constructor(){requests.push(this);}};
 const m=makeWorldSurfaces(()=>{}),canvas=target(768);
 const material=new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(canvas)});
 const register=()=>loadElevations(m,material,'madrid');
 register();
 assert.equal(m.pending,1);assert.equal(requests[0].crossOrigin,'anonymous');
 requests[0].onerror();assert.equal(m.pending,0);assert.equal(m.loaded,0);
 assert.equal(material.map.image,canvas);assert.equal(canvas.panes.length,0);
 register();Object.assign(requests[1],source);requests[1].onload();
 assert.equal(m.pending,0);assert.equal(m.loaded,1);assert.ok(canvas.panes.length);
 register();const late=requests[2].onload;
 const count=canvas.panes.length;
 Object.assign(requests[2],source);m.dispose();late();
 assert.equal(requests[2].onload,null);assert.equal(canvas.panes.length,count);
 assert.equal(m.pending,0);assert.equal(m.loaded,0);assert.equal(material.map.image,canvas);
 material.map.dispose();material.dispose();
});
test('Upper-floor UVs stay clear of the door band, cross-region seams and neighbouring storey',()=>{
 let count=0;
 const faces={face(_,points,u,v,u2,v2){
   assert.ok(v>78/512&&v2<1&&v2>v);
   assert.equal(Math.floor(4*u),Math.floor(4*u2));
   assert.equal(Math.floor((512*v-78)/49),Math.floor((512*v2-78)/49));
   assert.ok(points[0][0]<points[1][0]);count++;
 }};
 for(let index=0;index<20;index++)for(let floor=0;floor<14;floor++)
  upperBand(faces,{index,variant:index%7,side:index%4,floor,length:4+index,z:4,low:4,high:7});
 assert.ok(count>300);
});
test('Bespoke roofs are finite and above grade, never covering an Eixample skywell',()=>{
 for(const l of ['ja','en','es','pt'])for(const scene of ['outdoors','osaka']){
  const {plan}=worldNavigation(l,scene);
  let count=0,anchor;
  dressSpecialRoofs(plan,{origin(...a){anchor=a;},pitch(i,x,y,z,w,d,top=y){
    assert.ok(Number.isInteger(i)&&i>=0&&i<16);
    assert.ok([...anchor,x,y,z,w,d,top].every(Number.isFinite));
    assert.ok(y>3.95&&top>3.95&&w>0&&d>0);
    if(plan.district==='barcelona'){
      const [u,v,a]=anchor;
      for(const b of plan.blocks){
       const tx= (b.x-u)*Math.cos(a)-(b.z-v)*Math.sin(a);
       const tz= (b.x-u)*Math.sin(a)+(b.z-v)*Math.cos(a);
       assert.ok(Math.abs(tx-x)>w/2+4||Math.abs(tz-z)>d/2+4);
      }
    }
    count++;
  }},{origin(){},box(){}});
  assert.ok(count>=4,plan.district);
 }
});
