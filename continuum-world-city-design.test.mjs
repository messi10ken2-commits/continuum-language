import test from 'node:test';
import assert from 'node:assert/strict';
import {cityPlan,dressLocalStreets} from './continuum-world-layout.mjs';
import {worldMeshes} from './continuum-world-scenes.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {makeInternationalCity,makeInternationalInterior} from './continuum-world-international-scenes.mjs';
import {worldScenario} from './continuum-world-missions.mjs';
import {worldScenes,worldPath,isWorldWalkable,clearWorldCameraSegment,worldCameraBoom} from './continuum-world-model.mjs';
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

import {makeAirportBoarding} from './continuum-world-airport.mjs';
import {makeEuropeanBoarding} from './continuum-world-european-rail.mjs';
import {makeExpansionInterior} from './continuum-world-expansion-interiors.mjs';
import {makeStationBoarding} from './continuum-world-transit.mjs';
test('all four boarding connectors bury their end caps within the lobby wall, eliminating coplanar joints',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{for(const language of ['ja','en','es','pt']){
  const m=worldMeshes({quality:'low'}),raw={...m,batch:r=>r};
  try{const root=new THREE.Group();if(language==='ja')makeStationBoarding(root,raw);else(language==='es'?makeEuropeanBoarding:makeAirportBoarding)(root,raw,worldCatalog(language).routes[0]);
   let count=0;root.updateMatrixWorld(true);root.traverse(o=>{if(o.name.startsWith('boarding-connector-')){count++;const bounds=new THREE.Box3().setFromObject(o);assert.ok(bounds.max.z< -6.09&&bounds.max.z> -6.3,language+' cap inside .3m lobby wall');}});assert.equal(count,3);
   for(const scene of ['tokyo_station_hall','osaka_station_hall']){const lobby=language==='ja'?makeExpansionInterior(scene,raw):makeInternationalInterior(raw,language,scene);lobby.updateMatrixWorld(true);
   const left=new THREE.Box3().setFromObject(lobby.getObjectByName('boarding-lobby-wall')),right=new THREE.Box3().setFromObject(lobby.getObjectByName('boarding-lobby-right')),header=new THREE.Box3().setFromObject(lobby.getObjectByName('boarding-lobby-header'));
   assert.ok(header.min.x>=left.max.x-1e-6&&header.max.x<=right.min.x+1e-6,language+' '+scene+' header never overlaps the coplanar wall faces');
   assert.equal(isWorldWalkable(scene,{x:4.8,z:-8}),true);assert.equal(isWorldWalkable(scene,{x:6.4,z:-8}),false,'actors cannot enter the visible right wall');
   assert.equal(clearWorldCameraSegment(scene,{x:4.8,z:-8},{x:6.7,z:-8}),false,'camera cannot cross the visible connector wall');
   assert.equal(clearWorldCameraSegment(scene,{x:0,z:0},{x:12,z:0}),false,'camera stays inside the concourse wall');
   assert.equal(clearWorldCameraSegment(scene,{x:0,z:0},{x:0,z:-4.8}),true,'camera still clears low service furniture');
   assert.equal(clearWorldCameraSegment(scene,{x:4.8,z:-4.2},{x:4.8,z:-11.7}),true,'open corridor remains clear');
   assert.equal(clearWorldCameraSegment(scene,{x:8,z:-11.7},{x:8,z:-16.5}),true,'open boarding doorway remains clear');
   const pivot={x:4.8,y:1.25,z:-8},desired={x:10.6,y:2.4,z:-8},arm=worldCameraBoom(scene,pivot,desired);
   assert.ok(clearWorldCameraSegment(scene,pivot,arm));assert.ok(arm.x>6.29&&arm.x<=6.3,'boom stops at the wall without a coarse gap');
   assert.ok(Math.abs((arm.y-pivot.y)/(arm.x-pivot.x)-(desired.y-pivot.y)/(desired.x-pivot.x))<1e-8,'retraction preserves the viewing angle');
   assert.equal(clearWorldCameraSegment(scene,pivot,{...arm,x:arm.x+.012}),false,'boom cannot extend through the wall');}
  }finally{m.dispose();}
 }}finally{globalThis.document=previous;}
});
test('aircraft have curved open shells, swept wings and transverse engine axes; Iberian train has short cab and pantograph',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{for(const language of ['en','es','pt']){
  const m=worldMeshes({quality:'low'});try{const root=new THREE.Group();(language==='es'?makeEuropeanBoarding:makeAirportBoarding)(root,{...m,batch:r=>r},worldCatalog(language).routes[0]);root.updateMatrixWorld(true);
   if(language==='es'){const cab=root.getObjectByName('intercity-short-cab');assert.ok(new THREE.Box3().setFromObject(cab).getSize(new THREE.Vector3()).x<5);assert.ok(root.getObjectByName('intercity-pantograph'));assert.equal(root.getObjectByName('aircraft-swept-wing'),undefined);}
   else{const shell=root.getObjectByName('aircraft-fuselage'),g=shell.geometry;assert.ok(new Set(Array.from(g.attributes.position.array).filter((_,i)=>i%3===1).map(y=>y.toFixed(2))).size>15);const wing=root.getObjectByName('aircraft-swept-wing');assert.ok(new THREE.Box3().setFromObject(wing).getSize(new THREE.Vector3()).z>10);assert.ok(root.getObjectByName('aircraft-fin'));const engine=root.getObjectByName('aircraft-engine');assert.ok(Math.abs(engine.rotation.z-Math.PI/2)<.001);}
   // Raycast authored solids, not just the logical collision map: no skin spans the open door.
   const ray=new THREE.Raycaster(new THREE.Vector3(8,1.2,-13),new THREE.Vector3(0,0,-1),0,3.4);
   assert.equal(ray.intersectObject(root,true).length,0,language+' physically open doorway');
   const aisle=new THREE.Raycaster(new THREE.Vector3(-4.2,1.2,-16.2),new THREE.Vector3(1,0,0),0,24);
   assert.equal(aisle.intersectObject(root,true).length,0,language+' cabin aisle clear of nose, coupling and tail geometry');
   // Actual door gap and flush threshold remain clear across every vehicle.
   assert.ok(worldPath('tokyo_station_hall',{x:4.8,z:-5},{x:8,z:-15.8}).length);
  }finally{m.dispose();}
 }}finally{globalThis.document=previous;}
});
test('secondary districts place their constructed landmarks on the appropriate shore or pedestrian court',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{for(const [language,landmarks]of [['en',['elizabeth-tower','tower-bridge','london-eye']],['es',['sagrada-familia','sagrada-bell-tower','boqueria-market','arc-de-triomf']],['pt',['rua-augusta-arch','belem-tower','Tejo west crossing']]]){
  const m=worldMeshes({quality:'low'});try{const root=makeInternationalCity({...m,batch:r=>r},language,'osaka');
   const plan=cityPlan(language,'osaka');
   if(language==='pt')dressLocalStreets({meshes:m,root,THREE,plan,district:plan.district,environment:root});
   root.updateMatrixWorld(true);for(const name of landmarks){const object=root.getObjectByName(name);assert.ok(object,name);const box=new THREE.Box3().setFromObject(object);assert.ok(box.max.y>3,name+' has architectural height');assert.ok(box.max.z< -25||box.min.z>24,name+' clear of the core court');}
   if(language==='es'){const arch=root.getObjectByName('arc-de-triomf'),direction=new THREE.Vector3(0,0,1);assert.equal(new THREE.Raycaster(new THREE.Vector3(0,3,60),direction,0,10).intersectObject(arch).length,0,'triumphal arch has a genuinely open portal');assert.ok(new THREE.Raycaster(new THREE.Vector3(0,11,60),direction,0,10).intersectObject(arch).length>0);}
   assert.ok(worldPath('osaka',{x:-7,z:6},{x:17,z:20.5}).length);
  }finally{m.dispose();}
 }}finally{globalThis.document=previous;}
});

test('every existing shop keeps arches and canopies clear of its complete sign band',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{for(const language of['en','es','pt']){
  const world=worldCatalog(language),m=worldMeshes({quality:'low'});
  try{for(const place of world.locations.filter(p=>p.model!==false&&p.width&&p.id!=='tokyo_park')){
   const root=makeCityBuilding({...m,batch:r=>r},new THREE.Group(),place,world.city(place.district==='osaka'?'osaka':'outdoors'));
   const sign=root.getObjectByName('shop-fascia');assert.ok(sign,place.id);
   // In building-local space: yaw/location must not hide the height collision.
   const min=sign.position.y-sign.scale.y/2;
   root.traverse(o=>{if(['storefront-arch','storefront-arch-pier','storefront-canopy'].includes(o.name)){
    o.updateMatrix();o.geometry.computeBoundingBox();const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrix);
    assert.ok(box.max.y<min-.06,language+' '+place.id+' '+o.name+' clears fascia');
   }});
  }}finally{m.dispose();}
 }}finally{globalThis.document=previous;}
});

import {makeTokyoTower} from './continuum-world-tokyo-tower.mjs';
test('Tokyo Tower is an open lattice beyond the walking boundary with two proportioned observatories',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 const m=worldMeshes({quality:'low'});
 try{const root=new THREE.Group(),tower=makeTokyoTower(m,root);root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(tower);assert.ok(box.max.z< -80);assert.ok(box.max.y>=58);
  assert.equal(tower.userData.mainDeckRatio,150/333);assert.equal(tower.userData.topDeckRatio,250/333);
  assert.equal(new THREE.Raycaster(new THREE.Vector3(3,2,-105),new THREE.Vector3(0,0,-1),0,30).intersectObject(tower,true).length,0,'air remains between the four structural legs');
  assert.ok(metrics(tower).triangles<7500,'distant lattice has a bounded mobile cost');
 }finally{m.dispose();globalThis.document=previous;}
});

import {makeOsakaWorld} from './continuum-world-osaka.mjs';
test('Osaka side fascia clears the top window bays as well as the front signs',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};const m=worldMeshes({quality:'low'});
 try{const root=makeOsakaWorld({...m,batch:r=>r});let count=0;root.traverse(o=>{if(o.name==='osaka-side-fascia'){count++;assert.ok(o.position.y-o.scale.y/2>6.5);}});assert.equal(count,3);}
 finally{m.dispose();globalThis.document=previous;}
});

import {makeCityVehicle} from './continuum-world-city-vehicles.mjs';
test('moving street vehicles retain glazing transparency and carry their shadow without entering the cached architecture map',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{for(const language of['en','pt']){const m=worldMeshes({quality:'auto'});
  try{const vehicle=makeCityVehicle(m,worldCatalog(language).city('osaka'));let glazing=0,contact=0;
   const pose={x:11,y:.075,z:35,yaw:.2,dwell:0};
   vehicle.update(.1,35/1.1,false,pose,.3);
   const position=vehicle.root.position.clone(),opacities=new Map();
   assert.deepEqual(position.toArray(),[11,.075,35]);
   vehicle.root.traverse(o=>{if(!o.isMesh)return;assert.equal(o.castShadow,false,'a moving object must not freeze into the cached sun map');if(o.material.opacity===.36)glazing++;if(o.geometry.type==='PlaneGeometry'&&o.position.y>0&&o.position.y<.03)contact++;opacities.set(o,o.material.opacity);});
   assert.ok(glazing>0,'fully visible windows keep their authored transparency');assert.ok(contact>0,'a shadow plane follows the vehicle root');
   vehicle.update(.1,100,true,{...pose,z:-18},.3);assert.deepEqual(vehicle.root.position,position,'reduced motion keeps the vehicle still');
   const door=vehicle.root.getObjectByName('Service door'),closed=door.position.z;
   vehicle.update(.1,0,false,{...pose,z:35.3,dwell:1.7},.3);
   assert.ok(Math.abs(door.position.z-closed)>.45,'passenger doors open at a stop');
   assert.equal(vehicle.root.position.z,35.3,'crossing the old reset plane does not move the bus to the other side');
   vehicle.root.traverse(o=>{if(o.isMesh){assert.ok(opacities.get(o)>0);assert.equal(o.material.opacity,opacities.get(o),'continuous service never fades out');}});
  }finally{m.dispose();}
 }}finally{globalThis.document=previous;}
});

test('background windows stay on all four faces and each New York setback carries its own elevations',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};const m=worldMeshes({quality:'low'});
 try{const root=makeInternationalCity({...m,batch:r=>r},'en','outdoors'),tiers=[];root.traverse(o=>{if(o.userData.backgroundBuilding&&o.position.x===-28&&o.position.z===-55)tiers.push(o);});
  assert.deepEqual(tiers.map(o=>o.userData.backgroundBuilding.width),[18,13,8]);
  for(const tier of tiers){tier.updateMatrixWorld(true);const body=new THREE.Box3().setFromObject(tier.getObjectByName('background-body'));let count=0;
   tier.traverse(o=>{if(o.name!=='attached-background-facade')return;count++;assert.equal(o.material.map.wrapS,THREE.RepeatWrapping);assert.equal(o.material.map.wrapT,THREE.RepeatWrapping);assert.equal(o.material.emissiveMap.wrapT,THREE.RepeatWrapping);const a=o.userData.attachment,box=new THREE.Box3().setFromObject(o);
    assert.ok(box.min.y>=body.min.y-1e-5&&box.max.y<=body.max.y+1e-5,'windows never extend above their tier');
    if(a.axis==='z'){assert.ok(box.min.x>=body.min.x-1e-5&&box.max.x<=body.max.x+1e-5);assert.ok(Math.abs(Math.abs(box.min.z-tier.position.z)-a.offset*Math.sign(a.offset))<1e-5);}
    else assert.ok(box.min.z>=body.min.z-1e-5&&box.max.z<=body.max.z+1e-5);
   });assert.equal(count,4,'side and rear elevations are populated too');
  }
 }finally{m.dispose();globalThis.document=previous;}
});

test('São Paulo community wall has one visible wall surface between the framed artworks',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};const m=worldMeshes({quality:'auto'});
 try{const room=makeInternationalInterior({...m,batch:r=>r},'pt','tokyo_asahi');room.updateMatrixWorld(true);
  for(const x of[-1.9,1.9]){const hits=new THREE.Raycaster(new THREE.Vector3(x,2.8,-5.3),new THREE.Vector3(0,0,-1),0,1).intersectObject(room,true);
   assert.equal(hits.filter(h=>Math.abs(h.point.z+6)<.005).length,1,'no opaque decorative glass coincides with the concrete wall');}
 }finally{m.dispose();globalThis.document=previous;}
});

test('Japanese shop letters fit their backing and Osaka canopy stays below the complete sign band',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};const m=worldMeshes({quality:'low'});
 try{const raw={...m,batch:r=>r},root=makeOsakaWorld(raw);let count=0;root.traverse(o=>{if(o.name==='japanese-shop-fascia'){count++;assert.equal(o.scale.y,.55);assert.ok(o.position.y-o.scale.y/2>3.5);}});assert.equal(count,3);
  const sign=root.children.find(g=>g.position.x===17&&g.position.z===-14)?.getObjectByName('japanese-shop-fascia');assert.ok(sign);
  root.updateMatrixWorld(true);const target=new THREE.Vector3();sign.getWorldPosition(target);const eye=new THREE.Vector3(17,2,-2),direction=target.clone().sub(eye),distance=direction.length();
  const hits=new THREE.Raycaster(eye,direction.normalize(),0,distance-.03).intersectObject(root,true);
  assert.equal(hits.filter(h=>h.object.geometry?.type==='BoxGeometry'&&h.object.position.y>3).length,0,'canopy cannot cross the sign sight line');
 }finally{m.dispose();globalThis.document=previous;}
});

test('Barcelona upper windows stay on the flat frontage between chamfered corners',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};const m=worldMeshes({quality:'low'});
 try{for(const width of[8,10,11,15,18]){const place={id:'scenic-corner',x:0,z:0,width,depth:10,height:16,sign:'ART I DISSENY'},root=makeCityBuilding({...m,batch:r=>r},new THREE.Group(),place,worldCatalog('es').city('osaka'));root.updateMatrixWorld(true);const edge=width/2-Math.min(1.8,width*.13);let count=0;
  root.traverse(o=>{if(o.isMesh&&o.material.name==='identity-glass-barcelona'&&o.position.y>4.4){count++;const box=new THREE.Box3().setFromObject(o);assert.ok(box.min.x>=-edge&&box.max.x<=edge,'no window extends over the chamfered wall edge');}});assert.ok(count>0);
 }}finally{m.dispose();globalThis.document=previous;}
});

test('Hudson street lettering sits in front of its support instead of behind the pole',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:1024,height:1024,getContext:()=>ctx})};
 const m=worldMeshes({quality:'low'});let sign,terminal;
 try{
  const meshes={...m,batch:root=>root,sign:(parent,text,...args)=>{const mesh=m.sign(parent,text,...args);if(text==='HUDSON')sign=mesh;if(String(text).startsWith('DEPARTURES'))terminal=mesh;return mesh;}};
  const root=makeInternationalCity(meshes,'en','outdoors');root.updateMatrixWorld(true);assert.ok(sign);
  const point=sign.getWorldPosition(new THREE.Vector3()),eye=point.clone().add(new THREE.Vector3(0,0,12));
  const ray=new THREE.Raycaster(eye,point.clone().sub(eye).normalize(),0,12.01),hits=ray.intersectObject(root,true);
  assert.equal(hits[0]?.object,sign,'lettering is the first visible surface along its centre sight line');
  assert.ok(terminal);for(const target of [sign,terminal]){const streetEye=new THREE.Vector3(0,1.7,12),aim=target.getWorldPosition(new THREE.Vector3()),direction=aim.clone().sub(streetEye);const sight=new THREE.Raycaster(streetEye,direction.clone().normalize(),0,direction.length()+.01);assert.equal(sight.intersectObject(root,true)[0]?.object,target,'street sign and terminal name remain independently visible from the street');}
 }finally{m.dispose();globalThis.document=previous;}
});

test('grocery category signs face inward on side walls and clear the rear menu in every city',()=>{
 const previous=globalThis.document;globalThis.document={createElement:()=>({width:1024,height:1024,getContext:()=>ctx})};
 try{for(const language of ['en','es','pt']){
  const m=worldMeshes({quality:'low'}),labels=[];
  const tracked={...m,sign:(parent,text,position,width,...args)=>{
   const sign=m.sign(parent,text,position,width,...args);
   labels.push({text,position,width,sign});return sign;
  }};
  try{
   makeInternationalInterior(tracked,language,'tokyo_konbini');
   const categories=labels.filter(x=>Math.abs(x.position[0])===6.88);
   assert.equal(categories.length,2,language);
   for(const label of categories){
    assert.equal(label.sign.rotation.y,-Math.sign(label.position[0])*Math.PI/2);
    assert.ok(label.position[2]-label.width/2>-6,'category clears rear wall');
   }
   if(language==='pt')assert.deepEqual(categories.map(x=>x.text),['FRUTAS','PADARIA']);
  }finally{m.dispose()}
 }}finally{globalThis.document=previous}
});
