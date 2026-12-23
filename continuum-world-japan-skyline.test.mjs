import {test} from 'node:test';
import assert from 'node:assert/strict';
import {japanSkylinePlan,japanSkylineTreePositions} from './continuum-world-japan-skyline.mjs';
import {tokyoBounds} from './continuum-world-drive.mjs';

for(const osaka of [false,true]) test(`${osaka?'Osaka':'Tokyo'} skyline has bounded deterministic non-playable geometry`,()=>{
 const lots=japanSkylinePlan(osaka),b=osaka?{minX:-36,maxX:36,minZ:-40,maxZ:34}:tokyoBounds;
 assert.deepEqual(lots,japanSkylinePlan(osaka));
 assert.ok(lots.length>120);
 assert.ok(12*(lots.length+lots.filter(x=>x.roof).length)<16000);
 assert.equal(new Set(lots.map(x=>x.family)).size,4);
 for(const p of lots){
   assert.ok(p.x+p.width/2 < b.minX||p.x-p.width/2 > b.maxX||
            p.z+p.length/2 < b.minZ||p.z-p.length/2 > b.maxZ);
 }
});

test('skyline tree belts stay outside both playable grids',()=>{
 for(const osaka of [false,true]){
  const b=osaka?{minX:-36,maxX:36,minZ:-40,maxZ:34}:tokyoBounds;
  const trees=japanSkylineTreePositions(osaka);
  assert.ok(trees.length>5&&trees.length<=36);
  for(const [x,z] of trees) assert.ok(x+3<b.minX||x-3>b.maxX||z+3<b.minZ||z-3>b.maxZ);
 }
});

test('regional roof forms stay disjoint, anchored and inside the same fixed skyline budget',async()=>{
 const {makeJapanSkyline}=await import('./continuum-world-japan-skyline.mjs');
 const {cityPlan}=await import('./continuum-world-layout.mjs');
 const before=globalThis.document;
 const ctx=new Proxy({},{
  get:(_,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},
  set:()=>true,
 });
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 try{
  for(const language of ['ja','en','es','pt'])for(const scene of ['outdoors','osaka']){
   const {district,water}=cityPlan(language,scene),osaka=district==='osaka';
   const profile={district};
   const blocks=japanSkylinePlan(osaka,profile,water);
   assert.ok(blocks.length>280,district+' gets a continuous distant city, not one skirt of boxes');
   assert.deepEqual(blocks,japanSkylinePlan(osaka,profile,water));
   assert.ok(blocks.every(b=>b.width>0&&b.length>0&&b.height>0&&
    (Math.abs(b.x)-b.width*.5>87||b.z-b.length*.5>207||b.z+b.length*.5< -40)));
   for(const [i,a] of blocks.entries())
    assert.ok(!blocks.slice(0,i).some(b=>Math.abs(a.x-b.x)<(a.width+b.width)*.5&&
     Math.abs(a.z-b.z)<(a.length+b.length)*.5),district+' backdrop overlap');
   const pitch=blocks.filter(b=>b.pitched).length/blocks.length;
   if(district==='london'||district==='madrid'||district==='lisboa')assert.ok(pitch>.6);
   if(district==='tokyo'||district==='new-york')assert.ok(pitch<.1);
   if(district==='osaka')assert.ok(blocks.every(b=>Math.abs(b.x)-b.width*.5>5.4));
   if(district==='lisboa')assert.ok(blocks.every(b=>b.z+b.length*.5<171));
   const skyline=makeJapanSkyline(osaka,profile,water);
   let draws=0,triangles=0,checked=0,disposed=0;
   skyline.root.traverse(o=>{
    if(!o.isMesh)return;
    draws++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)*(o.count||1)/3;
    if(o.isInstancedMesh&&o.material.map){
     assert.ok(o.instanceMatrix.array.every(Number.isFinite));
     for(let i=0;i<o.count;i++){
      const a=o.instanceMatrix.array.subarray(i*16,i*16+16);
      if(Math.abs(a[13]-a[5]*.5-(water.length?-3.9:-.24))<.0001)checked++;
     }
    }
    o.geometry.addEventListener('dispose',()=>disposed++);
   });
   assert.equal(checked,blocks.length,district+' each building reaches the backing surface');
   assert.ok(draws<=8&&triangles<16000,JSON.stringify({district,draws,triangles}));
   skyline.dispose();assert.equal(disposed,draws);
  }
 }finally{globalThis.document=before;}
});
