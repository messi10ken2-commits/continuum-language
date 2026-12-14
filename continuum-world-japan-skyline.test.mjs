import {test} from 'node:test';
import assert from 'node:assert/strict';
import {japanSkylinePlan} from './continuum-world-japan-skyline.mjs';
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
