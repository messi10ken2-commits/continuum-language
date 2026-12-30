import test from 'node:test';
import assert from 'node:assert/strict';
import {cityPlan} from './continuum-world-layout.mjs';
import {courtyardLight} from './continuum-world-courtyard-light.mjs';
import {weatherSurfaces} from './continuum-world-weather-surfaces.mjs';
import {bankSection} from './continuum-world-waterline.mjs';
import {dippedBeams,runoffField} from './continuum-world-runoff.mjs';
import {scatterSky} from './continuum-world-cloudbank.mjs';

const all=['ja','en','es','pt'].flatMap(l=>['outdoors','osaka'].map(s=>cityPlan(l,s)));
test('Sky exposure follows the incident light over an occupied corner, not across an open court',()=>{
  const lot={x:-10,z:107,width:6,depth:6,height:24,turn:.7};
  const plan={district:'tokyo',lots:[lot],blocks:[],courts:[]};
  const exposure=courtyardLight(plan);
  assert.ok(exposure(0,5,100)<.85);
  assert.ok(exposure(0,20,100)>1);
  assert.ok(exposure(0,5,110)>1);
  assert.equal(exposure(200,5,100),1);
  const pass=courtyardLight({...plan,lots:[{...lot,open:true}]});
  assert.equal(pass(0,5,100),pass(0,20,100));
});
test('Only Osaka, London and Lisbon have a measured reflection strip, with every bridge in the correct row',()=>{
  const waterfront=[];
  for(const plan of all){
    const layout=bankSection(plan);
    if(!layout)continue;
    waterfront.push(plan.district);
    const {strip,frame,horizontal}=layout;
    const {width,height,data}=strip.image;
    assert.equal(data.byteLength,4096);
    assert.equal(height,2);
    assert.equal(horizontal,plan.district!=='osaka');
    const axis=horizontal?'x':'z',extent=horizontal?'width':'depth';
    let covered=0;
    for(let i=0;i<width;i++){
      const pos=frame.x+(i+.5)/(frame.y*width);
      const span=plan.bridges.some(b=>Math.abs(b[axis]-pos)<b[extent]/2);
      for(let side=0;side<2;side++){
        const k=4*(side*width+i);
        if(data[k+1])covered++;
        assert.equal(data[k+3],span?255:0);
      }
    }
    assert.ok(covered>100&&covered<width*2,plan.district);
    strip.dispose();
  }
  assert.deepEqual(waterfront,['osaka','london','lisboa']);
});
test('Runoff resolves two measured tyre paths per lane, a gutter and no continuation onto a plaza',()=>{
  const chart=runoffField({segments:[{a:{x:0,z:34},b:{x:0,z:60},width:8}],furniture:[],lots:[]});
  const {width,data}=chart.image;
  const sample=(x,z,c)=>data[(Math.floor((z+40)*2)*width+Math.floor((x+96)*2))*4+c];
  for(const side of [-1,1]){
    assert.ok(sample(side*1.25,55,0)>140&&sample(side*2.75,55,0)>140);
    assert.ok(sample(side*3.75,55,1)>150);
    assert.equal(sample(side*1.25,69,0),0);
    assert.equal(sample(side*4.25,55,1),0);
  }
  chart.dispose();
});
test('Rain chart is lazy, shared and bounded; reduced motion freezes clock, not material transitions',()=>{
  for(const plan of all){
    const effects=weatherSurfaces(),maps=[];
    effects.setChannel(plan,t=>maps.push(t));
    const road=effects.apply({},'asphalt'),paving=effects.apply({},'road');
    const shader=()=>({vertexShader:'#include <project_vertex>',fragmentShader:'#include <map_fragment>\n#include <color_fragment>\n#include <opaque_fragment>',uniforms:{}});
    const a=shader(),b=shader();
    road.onBeforeCompile(a);paving.onBeforeCompile(b);
    effects.update(.3,false,false);
    assert.equal(a.uniforms.rainChart.value,null);
    effects.update(.3,true,true,true);
    const texture=a.uniforms.rainChart.value;
    assert.equal(a.uniforms.worldClock.value,.3);
    assert.equal(b.uniforms.worldWet.value,1);
    assert.equal(b.uniforms.rainNight.value,1);
    assert.equal(texture,b.uniforms.rainChart.value);
    assert.equal(texture.image.data.byteLength,786432);
    const counts=[0,0,0,0];
    texture.image.data.forEach((v,k)=>{if(v>50)counts[k%4]++;});
    assert.ok(counts.every(c=>c>100),plan.district);
    effects.update(1,true,false,false);effects.update(.3,false,true,true);
    assert.equal(texture,a.uniforms.rainChart.value);
    assert.equal(maps.length,plan.water.length?2:1);
    maps.forEach(t=>t.dispose());
  }
});
test('Cloud texture is azimuth-continuous and deterministic and only painted once on its offscreen surface',t=>{
  const film=[];
  const context={
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
    putImageData:img=>film.push(img)
  };
  const previous=globalThis.document;
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  const sky={canvas:{width:1024},drawImage(){}};
  for(const name of ['tokyo','london','tokyo'])scatterSky(sky,1024,name);
  const [a,b,c]=film;
  assert.equal(film.length,3);
  assert.deepEqual(a.data,c.data);
  let occupied=0,overcast=0;
  for(let i=3;i<a.data.length;i+=4){
    occupied+=a.data[i];overcast+=b.data[i];
  }
  assert.ok(overcast>occupied&&occupied>0);
  for(let j=0;j<a.height;j++){
    const start=j*a.width*4+3;
    assert.ok(Math.abs(a.data[start]-a.data[start+(a.width-1)*4])<45);
  }
});

test('Wet beams follow the two nearest chassis in road space and switch off after parking',()=>{
  const {lamps,align}=dippedBeams();
  const origin={x:10,z:21},car={...origin,yaw:0,length:4,driving:true};
  const next={x:9,z:21,yaw:-Math.PI/2,length:7};
  align(origin,[{x:10,z:-43,yaw:1},{x:10,z:24,yaw:0},next],car);
  assert.equal(lamps.value[0].y,19);
  assert.ok(Math.abs(lamps.value[1].x-12.5)<.00001);
  car.driving=false;
  align(origin,[{...next,z:49}],car);
  assert.equal(lamps.value[0].length()+lamps.value[1].length(),0);
});

test('Rain chart registers Japanese shop pendants and the blue lane board without filling the walkway',()=>{
  for(const [place,x,z] of [['outdoors',23.505,78.62],['osaka',8.73,80.33]]){
    const plan=cityPlan('ja',place),texture=runoffField(plan);
    const {width,data}=texture.image;
    const sample=(x,z,c)=>data[(Math.floor((z+40)*2)*width+Math.floor((x+96)*2))*4+c];
    assert.ok(sample(x,z,2)>180&&sample(x,z,2)>sample(x,z,3),plan.district);
    if(place==='outdoors'){
      assert.ok(sample(20.63,92,3)>55&&sample(20.63,92,3)>sample(20.63,92,2));
      assert.equal(sample(20.63,98,3)+sample(20.63,98,2),0);
    }
    texture.dispose();
  }
});

test('Commercial shells preserve a tall glazed entrance and a painted tenant over their actual Blender lightbox',async()=>{
  const [{makeFrontages},{commercialTower},{occupiedGlass},{worldMeshes},T]=await Promise.all([
    import('./continuum-world-streetfronts.mjs'),import('./continuum-world-parcels.mjs'),
    import('./continuum-world-bays.mjs'),import('./continuum-world-scenes.mjs'),import('three'),
  ]);
  const ctx=new Proxy({measureText:t=>({width:String(t).length*25})},{
    get:(o,k)=>o[k]||(k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}),
    set:()=>true,
  });
  const old=globalThis.document;
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
  const m=worldMeshes({quality:'low'}),resources=new Set(),root=new T.Group();
  try{
    const plan=cityPlan('ja','outdoors');
    const panels=[];
    makeFrontages({m,root,plan,glass:occupiedGlass(m),resources,
      sign(parent,index,x,y,z,w,h){panels.push({parent,index,x,y,z,w,h});}});
    const lots=plan.lots.filter(p=>commercialTower('tokyo',p.width,p.height,p.variant));
    assert.ok(lots.length>6);
    const matches=new Set();
    for(const inst of root.children.filter(o=>o.isInstancedMesh&&o.name.endsWith('.lit'))){
      inst.geometry.computeBoundingBox();
      for(let k=0;k<inst.count;k++){
        const matrix=new T.Matrix4(),point=new T.Vector3(),turn=new T.Quaternion(),size=new T.Vector3();
        inst.getMatrixAt(k,matrix);matrix.decompose(point,turn,size);
        const candidate=panels.find(o=>o.parent.position.distanceTo(point)<.001);
        const lot=lots.find(o=>Math.hypot(point.x-o.x,point.z-o.z)<.001);
        assert.ok(candidate&&lot);
        matches.add(lot);
        // The .lit batch also contains rooftop beacons and interior lighting.
        // Isolate its frontmost lightbox, not the full tower bounding box.
        const box=new T.Box3(),vertices=inst.geometry.attributes.position;
        for(let j=0;j<vertices.count;j++)if(vertices.getZ(j)>inst.geometry.boundingBox.max.z-.003)
          box.expandByPoint(new T.Vector3().fromBufferAttribute(vertices,j));
        assert.ok(box.min.y*size.y>2.6&&box.min.y*size.y<3.15,'no squashed entrance');
        assert.ok(inst.geometry.boundingBox.min.y*size.y>2.3,'clear of the lower canopy lights');
        const gap=candidate.z-box.max.z*size.z;
        assert.ok(gap>.01&&gap<.065,'legible and does not flicker through the luminous box');
        assert.ok(Math.abs(candidate.y-(box.min.y+box.max.y)*.5*size.y)<.02);
        assert.ok(candidate.w/candidate.h<5&&candidate.index>=0&&candidate.index<12);
        assert.ok(candidate.parent.quaternion.angleTo(turn)<.001);
      }
    }
    assert.equal(matches.size,lots.length);
  }finally{
    resources.forEach(x=>x.dispose?.());m.dispose();globalThis.document=old;
  }
});
