import test from 'node:test';
import assert from 'node:assert/strict';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {makeInternationalCity,makeInternationalInterior} from './continuum-world-international-scenes.mjs';
import {worldScenario} from './continuum-world-missions.mjs';
import {worldScenes,worldPath} from './continuum-world-model.mjs';
// Geometry-only canvas double. Browser evidence is required for painted pixels.
const noop=()=>{},ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),getImageData:()=>({data:new Uint8ClampedArray(1024*1024*4)})},{get:(target,key)=>target[key]||noop});
function metrics(root){let triangles=0,meshes=0;root.traverse(o=>{if(o.isMesh){meshes++;const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);for(const attribute of Object.values(g.attributes))for(const n of attribute.array)assert.ok(Number.isFinite(n));}});return {triangles,meshes};}
for(const language of ['en','es','pt'])test(language+': all authored exteriors/interiors build within mobile geometry budget and retain usable routes',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:1024,height:1024,getContext:()=>ctx})};
 try{const catalog=worldCatalog(language);
  for(const scene of ['outdoors','osaka',...catalog.locations.filter(p=>p.interior).map(p=>p.id)]){
   const m=worldMeshes({quality:'low'});try{
    const root=['outdoors','osaka'].includes(scene)?makeInternationalCity(m,language,scene):makeInternationalInterior(m,language,scene),counts=metrics(root);
    assert.ok(counts.triangles<180000,scene+' '+JSON.stringify(counts));assert.ok(counts.meshes<350,scene+' '+JSON.stringify(counts));assert.equal(root.userData.worldCity,catalog.city(scene).id);
    if(catalog.locations.find(p=>p.id===scene)?.interior){assert.ok(worldPath(scene,worldScenes[scene].spawn,{x:0,z:-2.1}).length);if(scene.includes('station_hall'))assert.ok(worldPath(scene,worldScenes[scene].spawn,{x:8,z:-15.8}).length);}
   }finally{m.dispose();}
  }
 }finally{globalThis.document=previous;}
});
test('native NPC context describes the actual local businesses while preserving saved identities',()=>{
 const en=worldCatalog('en'),es=worldCatalog('es'),pt=worldCatalog('pt');
 assert.match(en.locations.find(p=>p.id==='tokyo_konbini').npc.line,/bagel/);
 assert.match(es.locations.find(p=>p.id==='tokyo_cafe').npc.line,/barra|patio/);
 assert.match(pt.locations.find(p=>p.id==='tokyo_cafe').npc.line,/pão de queijo/);
 assert.match(worldScenario('world-pt-cafe-order').role,/padaria|pão de queijo/);
 assert.match(en.locations.find(p=>p.id==='osaka_takoyaki').npc.line,/pie/);
 assert.equal(en.locations.find(p=>p.id==='tokyo_cafe').npc.id,'en-aoi');
});

import {makeCityBuilding} from './continuum-world-city-craft.mjs';
import * as THREE from 'three';
test('shop fascia stays above the door frame and below the first upper window',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:1024,height:1024,getContext:()=>ctx})};
 try{for(const language of ['en','es','pt'])for(const scene of ['outdoors','osaka']){
  const world=worldCatalog(language),city=world.city(scene),place=world.locations.find(p=>p.city===city.id&&p.id!=='tokyo_park'&&p.model!==false),m=worldMeshes({quality:'low'});
  try{const building=makeCityBuilding(m,new THREE.Group(),place,city),fascia=building.getObjectByName('shop-fascia');assert.ok(fascia.position.y-fascia.scale.y/2>3.02);assert.ok(fascia.position.y+fascia.scale.y/2<4.5);}finally{m.dispose();}
 }}finally{globalThis.document=previous;}
});
