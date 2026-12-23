// Intersect actual rendered, post-batch mesh positions, not navigation
// proxies. No GPU, browser snapshot or network dependency; the 2D canvas
// double only allows the real procedural geometry builders to run on Node.
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeOutdoorWorld,makeWorldPerson,worldMeshes} from '../continuum-world-scenes.mjs';
import {makeInternationalCity} from '../continuum-world-international-scenes.mjs';
import {makeOsakaWorld} from '../continuum-world-osaka.mjs';
import {makeQuarter} from '../continuum-world-quarter.mjs';
import {registerCityGround} from '../continuum-world-ground.mjs';
import {worldNavigation} from '../continuum-world-model.mjs';
import {pointOn} from '../continuum-world-parcels.mjs';
const noop=()=>{},ctx=new Proxy({measureText:()=>({width:100}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),getImageData:()=>({data:new Uint8ClampedArray(128*128*4)})},{get:(target,key)=>target[key]||noop});
globalThis.document={createElement:()=>({width:1024,height:1024,getContext:()=>ctx})};
let total=0,failed=0;
for(const lang of ['ja','en','pt','es'])for(const scene of ['outdoors','osaka']){
 const nav=worldNavigation(lang,scene),plan=nav.plan,d=plan.district,m=worldMeshes({quality:'low'});
 if(process.env.CITIES&&!process.env.CITIES.split(',').includes(d))continue;
 const env=lang==='ja'?scene==='osaka'?makeOsakaWorld(m):makeOutdoorWorld(m):makeInternationalCity(m,lang,scene);
 const quarter=makeQuarter(m,makeWorldPerson,nav,env);
 registerCityGround(plan,env,quarter.root);
 const staticRoots=[env,quarter.root.children[0]];
 for(const obj of staticRoots)obj.updateMatrixWorld(true);
 const ray=new T.Raycaster();
 const blockers=new Map();let probes=0,soft=0,hard=0,hitCount=0;
 const segments=plan.segments.concat(d==='osaka'?[{a:{x:-21,z:0},tx:1,tz:0,nx:0,nz:1,length:42,width:7.2,id:'court'}]:
  [{a:{x:0,z:scene==='osaka'?4.1:10.1},tx:0,tz:1,nx:1,nz:0,length:scene==='osaka'?29.9:23.9,width:8,id:'court'}]);
 for(const s of segments){
  const edge=s.width*.5-.56;
  for(const offset of [-edge,-edge*.54,0,edge*.54,edge])for(const y of [.31,1.25,2.67,3.99]){
    const start=pointOn(s,.001,offset);
    ray.set(new T.Vector3(start.x,y,start.z),new T.Vector3(s.tx,0,s.tz));ray.far=s.length;
    const hits=ray.intersectObjects(staticRoots,true);
    probes++;if(!hits.length)continue;
    hitCount++;
    for(const h of hits){
      const o=h.object;
      const leaf=o.material.alphaTest>0;
      const k=[s.id,leaf?'foliage':'hard',o.name||o.parent?.name||o.geometry.type,o.material.name||o.material.color?.getHexString()].join(' ');
      if(leaf)soft++;else hard++;
      if(!blockers.has(k))blockers.set(k,[h.point.x.toFixed(2),h.point.y.toFixed(2),h.point.z.toFixed(2)]);
    }
  }
 }
 const obs=[...blockers.entries()].filter(([k])=>k.includes(' hard '));
 console.log(d,probes,hitCount,'leaf',soft,'hard',hard,'unique',obs.length);
 for(const [k,v]of obs.slice(0,12))console.log('  ',k,v.join(','));
 total+=probes;failed+=hitCount;quarter.dispose();m.dispose();
}
console.log('Static road probes:',total,'intersections:',failed);
assert.ok(total>0);assert.equal(failed,0);
