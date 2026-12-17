import test from 'node:test';
import assert from 'node:assert/strict';
import {worldNavigation,worldScenes,worldPath,clearWorldSegment,isWorldWalkable} from './continuum-world-model.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
function verify(nav,start,goal){
 const path=worldPath(nav,start,goal);
 assert.ok(path.length,'route missing '+JSON.stringify({start,goal}));
 assert.deepEqual(path.at(-1),goal);
 let anchor=start;
 for(const p of path){
  assert.ok(clearWorldSegment(nav,anchor,p),'walk segment clips an obstacle');
  anchor=p;
 }
}
for(const language of ['ja','en','es','pt']){
 test(language+': walk between every district entrance and the far loop without leaving navigable ground',()=>{
  for(const scene of ['outdoors','osaka']){
   const nav=worldNavigation(language,scene);
   for(const [x,z] of nav.plan.loop)verify(nav,nav.spawn,{x,z});
   if(scene==='outdoors')verify(nav,{x:-8,z:19},{x:29,z:-24});
   const far=nav.plan.loop.reduce((p,q)=>q[1]>p[1]?q:p);
   verify(nav,{x:far[0],z:far[1]},nav.spawn);
   if(language==='en'){
    const reported=scene==='osaka'?[[-43,102],[28,104],[5,127],[-71,83],[-32,192],[76,177]]:
     [[-63,174],[64,193]];
    for(const [x,z] of reported)verify(nav,nav.spawn,{x,z});
   }
   const wall=nav.plan.lots[0];
   assert.equal(isWorldWalkable(nav,wall),false);
   assert.deepEqual(worldPath(nav,nav.spawn,wall),[]);
  }
 });
 test(language+': interior and core short routes still reach doors and station platforms',()=>{
  for(const place of worldCatalog(language).locations){
   const nav=worldNavigation(language,place.district==='osaka'?'osaka':'outdoors');
   verify(nav,nav.spawn,place.door);
   if(place.interior){
    const room=worldScenes[place.id];
    verify(place.id,room.spawn,{x:0,z:-2.1});
   }
  }
  verify('tokyo_station_hall',{x:4.8,z:-5},{x:8,z:-15.8});
 });
}
