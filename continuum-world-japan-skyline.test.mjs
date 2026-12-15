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
