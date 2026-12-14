import test from 'node:test';
import assert from 'node:assert/strict';
import {createJapanDayShade,japanShadeFootprints} from './continuum-world-japan-daylight.mjs';

for (const osaka of [false,true]) test('static daylight geometry is bounded: '+(osaka?'Osaka':'Tokyo'),()=>{
 const footprints=japanShadeFootprints(osaka);
 assert.ok(footprints.length>5&&footprints.length<64);
 for(const p of footprints)assert.ok(p.points.length>=4&&p.points.length<=8);
 const {mesh,dispose}=createJapanDayShade(osaka),p=mesh.geometry.getAttribute('position'),rgba=mesh.geometry.getAttribute('color');
 assert.equal(mesh.userData.worldDayShade,true);
 assert.equal(mesh.visible,false);
 assert.equal(p.count,rgba.count);
 assert.ok(p.count>100&&p.count/3<1300);
 assert.ok(p.array.every(Number.isFinite));
 assert.ok(rgba.array.every(a=>a>=0&&a<=1));
 if(osaka)for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getX(i))>=4.899);
 assert.equal(mesh.material.depthWrite,false);
 assert.equal(mesh.material.forceSinglePass,true);
 const disposed=[];
 mesh.geometry.addEventListener('dispose',()=>disposed.push('geometry'));
 mesh.material.addEventListener('dispose',()=>disposed.push('material'));
 dispose();assert.deepEqual(disposed,['geometry','material']);
});

