// Generated topology stays local and synchronous, including in a Capacitor webview.
// Each draw uses one material per surface type, not one per window or wheel spoke.
import {tokyoMeshes} from './tokyo-blender-meshes.mjs';

const caches = new WeakMap();
function decode(T, name) {
  let cache = caches.get(T);
  if (!cache) caches.set(T, cache = new Map());
  if (cache.has(name)) return cache.get(name);
  const [unit, rgb, data] = tokyoMeshes[name];
  const raw = atob(data);
  const view = new DataView(Uint8Array.from(raw, ch => ch.charCodeAt(0)).buffer);
  const count = view.getUint16(0, true), triangles = view.getUint16(2, true);
  const positions = new Float32Array(triangles * 9);
  const colors = new Uint8Array(positions.length);
  const palette = rgb.map(v => new T.Color(v).toArray().map(c => Math.round(c * 255)));
  let offset = 4 + count * 6;
  for (let face = 0; face < triangles; ++face, offset += 7) {
    const color = palette[view.getUint8(offset + 6)];
    for (let k = 0; k < 3; ++k) {
      const src = 4 + view.getUint16(offset + k * 2, true) * 6;
      const dst = face * 9 + k * 3;
      for (let i = 0; i < 3; ++i) positions[dst+i] = view.getInt16(src + i*2, true) / unit;
      colors.set(color, dst);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3, true));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  cache.set(name, geometry);
  return geometry;
}

function add(T, group, name, finish, paint) {
  const props = {vertexColors:true};
  let material;
  if (finish === 'lit') {
    material = new T.MeshBasicMaterial({...props, toneMapped:false});
  } else {
    const [roughness, metalness] = finish === 'glass' ? [.19,.38] :
      finish === 'paint' ? [.26,.32] : [.73,.1];
    material = new T.MeshStandardMaterial({...props, color:paint ?? 0xffffff, roughness, metalness});
  }
  const mesh = new T.Mesh(decode(T,name), material);
  mesh.name = name;
  mesh.userData.tokyoAsset = true;
  mesh.userData.worldBatch = false;
  mesh.receiveShadow = finish !== 'lit';
  mesh.castShadow = false;
  group.add(mesh);
  return mesh;
}

// Origin at the middle of the contact patch, +Y up, nose points along -Z.
// Scroll the wheels around local X by -distance / 0.318 while driving.
export function createTokyoHatch(THREE, paint = '#cf3e30') {
  const root = new THREE.Group();
  root.name = 'Tokyo · Kōyō hatch';
  add(THREE,root,'hatch.paint','paint',paint);
  add(THREE,root,'hatch.frame');
  add(THREE,root,'hatch.glass','glass');
  add(THREE,root,'hatch.lamps','lit');
  const wheels = [];
  for (const x of [-.784,.784]) for (const z of [-1.30,1.30]) {
    const wheel = add(THREE,root,'hatch.wheel');
    wheel.position.set(x,.318,z);
    if (x < 0) wheel.scale.x = -1;
    wheels.push(wheel);
  }
  // Keep object references out of enumerable userData for safe Three.js serialization.
  Object.defineProperty(root.userData, 'wheels', {value:wheels});
  return root;
}

// Centred 12 × 10 m pad. Shopfront faces +Z; bounds are for collision geometry.
export function createTokyoTower(THREE, variant = 0) {
  const name = ['arc','lane','sky'][Math.abs(Math.trunc(variant)) % 3] || 'arc';
  const root = new THREE.Group();
  root.name = 'Tokyo · ' + name;
  add(THREE, root, name+'.stone').castShadow = true;
  add(THREE, root, name+'.glass','glass');
  add(THREE, root, name+'.lit','lit');
  return root;
}

// Shared geometry for instancing traditional Osaka window bays.
export function riverRoofGeometry(THREE) {
  return decode(THREE,'lane.river-roof');
}

export function machiyaBayGeometry(THREE) {
  return decode(THREE,'lane.machiya');
}
