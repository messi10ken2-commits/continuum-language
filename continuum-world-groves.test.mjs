import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {worldNavigation,isWorldWalkable,clearWorldSegment,driveSurface} from './continuum-world-model.mjs';
import {makeCourtyardTree} from './continuum-world-groves.mjs';
import {inFootprint,streetDistance} from './continuum-world-parcels.mjs';
import {createStreetProgram} from './continuum-world-street-program.mjs';
import {compileRoadLoop} from './continuum-world-road-transit.mjs';
import {worldRandom} from './continuum-world-materials.mjs';
const ctx=new Proxy({measureText:t=>({width:String(t).length*28})},{
 get:(o,key)=>o[key]||(key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}),
 set:()=>true,
});
for(const lang of ['ja','en','es','pt'])for(const scene of ['outdoors','osaka']){
 const navigation=worldNavigation(lang,scene),plan=navigation.plan,district=plan.district;
 const groves=plan.furniture.filter(p=>p.grove);
 test(district+': mature trees stay out of active roads, water, sidewalks and live routes',()=>{
  assert.ok(groves.length>=16&&groves.length<=24);
  const props=[...plan.water,...plan.bridges,...plan.steps??[],...plan.courts,...plan.lots,...plan.blocks];
  const stops=compileRoadLoop(plan).stops;
  const activity=createStreetProgram({plan,navigation,stops});
  for(const [i,p] of groves.entries()){
   assert.ok(streetDistance(plan,p.x,p.z)>p.crown+.6);
   assert.ok(!isWorldWalkable(navigation,p)&&!driveSurface(navigation)(p,1.22));
   assert.ok(props.every(o=>!inFootprint(o,p.x,p.z,.6)));
   assert.ok(groves.slice(0,i).every(o=>Math.hypot(o.x-p.x,o.z-p.z)>=4.33));
   assert.ok(activity.actors.every(o=>Math.hypot(o.home.x-p.x,o.home.z-p.z)>1.75));
   assert.ok(stops.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>4.5));
  }
  for(const {a,b} of [...plan.crossings,...plan.sidewalkPairs])
   assert.ok(clearWorldSegment(navigation,a,b,.39));
 });
 test(district+': mature trees reuse the atlas with a bounded render and full shade-height clearance',()=>{
  const old=globalThis.document;
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
  try{for(const quality of ['low','auto']){
   const m=worldMeshes({quality}),root=new THREE.Group();
   try{
    const foliage=m.foliage(),bark=m.surface('bark',2),rainIron=m.surface('metal',1,0x64645e);
    for(const p of groves){
     const tree=new THREE.Group();root.add(tree);
     makeCourtyardTree(m,tree,p,worldRandom(p.seed),{foliage,bark,rainIron});
     tree.updateMatrixWorld(true);
     tree.traverse(o=>{
      if(o.material!==foliage)return;
      const e=o.matrixWorld.elements;
      for(const u of [-.5,.5])for(const v of [-.5,.5]){
       assert.ok(Math.hypot(e[12]+u*e[0]+v*e[4],e[14]+u*e[2]+v*e[6])<=p.crown+.00001);
       assert.ok(e[13]+u*e[1]+v*e[5]>4.45);
      }
     });
    }
    m.batch(root);
    let triangles=0,draws=0;
    root.traverse(o=>{
     if(!o.isMesh)return;
     draws++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)*(o.count||1)/3;
    });
    assert.ok(draws<=4&&triangles<=3500,JSON.stringify({district,draws,triangles}));
   }finally{m.dispose();}
  }}finally{globalThis.document=old;}
 });
}


test('the actual Tokyo quarter renderer never changes its shared street plan during art setup',async()=>{
 const {makeQuarter}=await import('./continuum-world-quarter.mjs');
 const {makeWorldPerson,makeOutdoorWorld}=await import('./continuum-world-scenes.mjs');
 const navigation=worldNavigation('ja','outdoors'),plan=navigation.plan;
 const copy=JSON.stringify(plan.furniture);
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 const m=worldMeshes({quality:'low'});
 let quarter;
 try{
  const env=makeOutdoorWorld(m);
  quarter=makeQuarter(m,makeWorldPerson,navigation,env);
  assert.equal(JSON.stringify(plan.furniture),copy);
  const lamps=plan.furniture.filter(p=>p.kind==='light').length;
  let generatedLamps=0;
  quarter.root.traverse(o=>{if(o.userData.worldLamp&&o.parent?.position.z>=34)generatedLamps++;});
  assert.equal(lamps,generatedLamps);
 }finally{quarter?.dispose();m.dispose();globalThis.document=previous;}
});
