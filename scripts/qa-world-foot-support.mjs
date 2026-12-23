import * as T from 'three';
import { worldMeshes, makeOutdoorWorld } from '../continuum-world-scenes.mjs';
import { makeOsakaWorld } from '../continuum-world-osaka.mjs';
import { makeInternationalCity } from '../continuum-world-international-scenes.mjs';
import { registerCityGround } from '../continuum-world-ground.mjs';
import { worldNavigation, worldFloorHeight, isWorldWalkable } from '../continuum-world-model.mjs';
import { playableDistricts } from '../continuum-world-layout.mjs';
import { makeQuarter } from '../continuum-world-quarter.mjs';

// Usage: node scripts/qa-world-foot-support.mjs [district] [--physical]
// CPU only; real static scene meshes, transforms, collision bounds & floor lookup.
// This samples horizontal, opaque tops (including small stoops, not inclines)
// rather than material pixels. A low table or bench must not be walkable.
const noop = () => {}, gradient = () => ({ addColorStop:noop });
const ctx = new Proxy({
  measureText:() => ({ width:100 }), createLinearGradient:gradient, createRadialGradient:gradient,
  getImageData:() => ({ data:new Uint8ClampedArray(1024 * 1024 * 4) }),
}, { get:(target,key) => target[key] || noop });
const args = process.argv.slice(2), physical = args.includes('--physical');
const target = args.find(a => a !== '--physical');
if (target && !Object.values(playableDistricts).flat().includes(target)) throw new Error('Unknown city: ' + target);
globalThis.document = { createElement:() => ({ getContext:() => ctx }) };

const step = .19, gap = .065, radius = .38;
for (const lang in playableDistricts) for (const scene of ['outdoors','osaka']) {
  const nav = worldNavigation(lang,scene), plan = nav.plan, district = plan.district;
  if (target && district !== target) continue;
  const meshes = worldMeshes({ quality:physical ? 'auto' : 'low' });
  const core = lang === 'ja'
    ? scene === 'osaka' ? makeOsakaWorld(meshes) : makeOutdoorWorld(meshes)
    : makeInternationalCity(meshes,lang,scene);
  const block = makeQuarter(meshes, () => ({root:new T.Group()}), nav, core);
  registerCityGround(plan,core,block.root);
  const tri = new T.Triangle(), {a,b,c} = tri, p = new T.Vector3(), normal = new T.Vector3();
  const inst = new T.Matrix4(), src = new T.Matrix4();
  const minX = Math.ceil(nav.bounds.minX/step), maxX = Math.floor(nav.bounds.maxX/step);
  const minZ = Math.ceil(nav.bounds.minZ/step), maxZ = Math.floor(nav.bounds.maxZ/step);
  // One sample of padding for the sole straddling a step edge.
  const stride = maxZ - minZ + 3;
  const tops = new Float32Array((maxX-minX+3) * stride);
  const cell = (u,w) => (u-minX+1)*stride + w-minZ+1;
  function rasterize(node) {
    if (node.userData.movingActor || !node.visible) return;
    if (node.isMesh && !node.material?.transparent) {
      const g = node.geometry, pos = g.attributes.position, idx = g.index;
      if (!g.boundingBox) g.computeBoundingBox();
      const count = node.isInstancedMesh ? node.count : 1;
      for (let j = 0; j < count; j++) {
        if (node.isInstancedMesh) {
          node.getMatrixAt(j,inst);
          src.multiplyMatrices(node.matrixWorld,inst);
        } else src.copy(node.matrixWorld);
        const extent = g.boundingBox.clone().applyMatrix4(src);
        if (extent.min.y > .79 || extent.max.y < .01) continue;
        for (let i = 0; i < (idx ? idx.count : pos.count); i += 3) {
          a.fromBufferAttribute(pos,idx ? idx.getX(i) : i).applyMatrix4(src);
          if (a.y < .01 || a.y > .79) continue;
          b.fromBufferAttribute(pos,idx ? idx.getX(i+1) : i+1).applyMatrix4(src);
          c.fromBufferAttribute(pos,idx ? idx.getX(i+2) : i+2).applyMatrix4(src);
          if (Math.abs(b.y-a.y) > .001 || Math.abs(c.y-a.y) > .001 ||
            tri.getNormal(normal).y < .998 || tri.getArea() < .009) continue;
          const x1 = Math.max(minX,Math.ceil(Math.min(a.x,b.x,c.x)/step));
          const x2 = Math.min(maxX,Math.floor(Math.max(a.x,b.x,c.x)/step));
          const z1 = Math.max(minZ,Math.ceil(Math.min(a.z,b.z,c.z)/step));
          const z2 = Math.min(maxZ,Math.floor(Math.max(a.z,b.z,c.z)/step));
          for (let u=x1; u<=x2; u++) for (let w=z1; w<=z2; w++) {
            p.set(u*step,a.y,w*step);
            if (!tri.containsPoint(p)) continue;
            const index = cell(u,w);
            tops[index] = Math.max(tops[index],a.y);
          }
        }
      }
    }
    for (const child of node.children) rasterize(child);
  }
  for (const obj of [core,block.root]) rasterize(obj);
  const issues = [], stats = {district,walkable:0,raised:0,clip:0,float:0};
  for (let u=minX; u<=maxX; u++) for (let w=minZ; w<=maxZ; w++) {
    p.set(u*step,0,w*step);
    if (!isWorldWalkable(nav,p,radius)) continue;
    stats.walkable++;
    const y = worldFloorHeight(nav,p), top = tops[cell(u,w)];
    let failure;
    if (!Number.isFinite(y) || top-y > gap) failure = 'clip';
    // On approach, a leading sole can already be above the next riser.
    // Require an actual support within the 3x3 sole neighbourhood.
    if (y > gap) {
      stats.raised++;
      let highest = top;
      for (let du=-1; du<=1; du++) for (let dw=-1; dw<=1; dw++)
        highest = Math.max(highest,tops[cell(u+du,w+dw)]);
      if (y-highest > gap) failure = 'float';
    }
    if (failure) {
      stats[failure]++;
      if (issues.length < 6) issues.push({failure,x:p.x,z:p.z,y,top});
    }
  }
  console.log(JSON.stringify(stats));
  if (!stats.walkable || !stats.raised || issues.length) {
    console.error(district,'foot support audit failed',issues);
    process.exitCode = 1;
  }
  block.dispose();
  meshes.dispose();
}
