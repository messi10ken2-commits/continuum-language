import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createTokyoHatch, createTokyoTower } from './tokyo-blender-assets.mjs';

function inspect(root, maxDraws, maxTriangles) {
  const bounds = new T.Box3().setFromObject(root);
  assert.ok(Math.abs(bounds.min.y) < .001);
  let draws = 0, triangles = 0;
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    ++draws;
    assert.equal(mesh.userData.tokyoAsset,true);
    assert.equal(mesh.userData.worldBatch,false);
    const {position, normal, color} = mesh.geometry.attributes;
    assert.ok(position.count>0);
    assert.equal(position.count % 3,0);
    assert.equal(position.count,normal.count);
    assert.equal(position.count,color.count);
    assert.equal(color.normalized,true);
    triangles += position.count / 3;
    assert.ok(position.array.every(Number.isFinite));
    for(let i = 0; i < normal.count; i += 3) {
      assert.ok(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > .99,
        'No collapsed triangles after Blender quantization: '+mesh.name);
    }
  });
  assert.ok(draws <= maxDraws);
  assert.ok(triangles <= maxTriangles);
  return bounds.getSize(new T.Vector3());
}

test('Blender hatch has a forward-facing grille, four independent wheels and a compact road footprint',()=>{
  const car = createTokyoHatch(T);
  const size = inspect(car,8,3800);
  assert.ok(size.z >= 4.17 && size.z <= 4.19);
  assert.ok(size.x <= 1.79 && size.x > 1.74);
  assert.ok(size.y <= 1.54 && size.y > 1.45);
  assert.equal(new Set(car.userData.wheels).size,4);
  const [first,second] = car.userData.wheels;
  assert.equal(first.geometry,second.geometry);
  first.rotation.x = .7;
  assert.equal(second.rotation.x,0);
  assert.doesNotThrow(()=>JSON.stringify(car.toJSON()));
  const other = createTokyoHatch(T,0xffefcf);
  assert.notEqual(car.children[0].material.color.getHex(),other.children[0].material.color.getHex());
  assert.equal(car.children[0].geometry,other.children[0].geometry);
});

test('Tokyo tower variants fit the 12 × 10 m pad and leave room for front signage',()=>{
  for (const [i,height] of [38,21,55].entries()) {
    const root = createTokyoTower(T,i);
    const size = inspect(root,3,2000);
    assert.ok(size.x <= 12 && size.z <= 10);
    assert.ok(Math.abs(size.y-height) < .002);
    const box = new T.Box3().setFromObject(root);
    assert.ok(box.max.z < 4.99);
    const sign = new T.Raycaster(new T.Vector3(0,3.45,5.01),new T.Vector3(0,0,-1));
    assert.ok(sign.intersectObject(root,true)[0]?.distance < .15);
  }
});

test('Japanese occupied glazing fits every Blender elevation and stays in atlas bounds',async()=>{
  const {glazeTower}=await import('./continuum-world-bays.mjs');
  const glass=new T.MeshStandardMaterial();
  for(let i=0;i<3;i++){
    const tower=createTokyoTower(T,i);
    const panes=tower.children.find(m=>m.name.endsWith('.glass'));
    glazeTower(panes,i,glass);
    const {uv,position}=panes.geometry.attributes;
    assert.equal(uv.count,position.count);
    assert.ok(uv.array.every(v=>v>=0&&v<=1));
    assert.equal(panes.material,glass);
    assert.equal(tower.children.length,3);
  }
});

test('Blender Osaka shop bay leaves the pane clear and stays inside the shop frontage',async()=>{
  const {machiyaBayGeometry}=await import('./tokyo-blender-assets.mjs');
  const geo=machiyaBayGeometry(T);
  geo.computeBoundingBox();
  const size=geo.boundingBox.getSize(new T.Vector3());
  assert.ok(size.x<2.5&&size.y<2.15&&size.z<.5);
  assert.ok(geo.attributes.position.count/3<500);
  assert.ok(geo.attributes.position.array.every(Number.isFinite));
  const ray=new T.Raycaster(new T.Vector3(0,0,1),new T.Vector3(0,0,-1));
  assert.equal(ray.intersectObject(new T.Mesh(geo)).length,0);
  assert.equal(geo,machiyaBayGeometry(T));
});

test('Blender Osaka river roof replaces one 12-triangle roof without extending its footprint',async()=>{
 const {riverRoofGeometry}=await import('./tokyo-blender-assets.mjs');
 const g=riverRoofGeometry(T);
 assert.equal(g.getAttribute('position').count,36);
 assert.ok(g.getAttribute('normal').array.every(Number.isFinite));
 g.computeBoundingBox();
 const b=g.boundingBox;
 assert.ok(Math.abs(b.min.y)<.001&&Math.abs(b.max.y-1)<.001);
 assert.ok(b.max.x<=.501&&b.min.x>=-.501&&b.max.z<=.501&&b.min.z>=-.501);
});
