import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {serviceWings} from './continuum-world-yard-data.mjs';
import {worldNavigation,isWorldWalkable} from './continuum-world-model.mjs';
import {lotCorners,intersectLots} from './continuum-world-parcels.mjs';
import {playableDistricts} from './continuum-world-layout.mjs';

for(const l of Object.keys(playableDistricts))for(const scene of ['outdoors','osaka']){
 const nav=worldNavigation(l,scene),p=nav.plan;
 test(p.district+': secondary facades neither close streets nor fill protected landmarks',()=>{
   assert.equal(p.courts.length,serviceWings[p.district].length,'rebuild the offline C++ wing data');
   assert.ok(p.courts.length>=14&&p.courts.length<=60);
   for(const [i,q] of p.courts.entries()){
     assert.ok(!isWorldWalkable(nav,q));
     assert.ok(lotCorners(q).every(v=>v.z>34.6&&v.z<206.7&&Math.abs(v.x)<86.7));
     for(const s of p.segments)assert.equal(intersectLots(q,s.box,2.5),false,'footway conflict');
     for(const o of [...p.noBuild,...p.water,...p.bridges,...p.landmarks,...p.lots,...p.courts.slice(i+1)])
        assert.equal(intersectLots(q,o,1.2),false,'no service access for '+JSON.stringify(q));
     const from=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),q.turn);
     const street=p.segments[serviceWings[p.district][i][4]];
     assert.ok((street.box.x-q.x)*from.x+(street.box.z-q.z)*from.z>0,'door faces away from its street');
   }
 });
}
