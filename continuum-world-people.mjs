import {fitClothing,dressMaterial} from './continuum-world-tailoring.mjs';
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

import { makeGroundedGait } from "./continuum-world-gait.mjs";
import { worldPeopleAssets } from "./continuum-world-people-assets.mjs";
export { worldPeopleAssets };

// Only immutable public model bytes are retained (two known URLs, <4.1 MB).
// Skeletons, decoded images and GPU resources still belong to each World.
const publicModelBytes=new Map();
// Pool ownership is deliberately local to one World, never the account or app.
export function createWorldPeoplePool({fetchAsset=fetch,parseAsset=(bytes)=>new GLTFLoader().parseAsync(bytes,'')}={}) {
 const cache=new Map(),loaded=new Set(),controller=new AbortController();let disposed=false,decodes=0;
 const release=scene=>{
  const resources=new Set(),rigs=new Set(),images=new Set();
  scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.skeleton)rigs.add(o.skeleton);for(const m of [o.material].flat().filter(Boolean)){resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v);}});
  rigs.forEach(r=>r.dispose());resources.forEach(r=>{if(r.isTexture&&r.source?.data&&!images.has(r.source.data)){images.add(r.source.data);r.source.data.close?.();}r.dispose();});
 };
 const load=variant=>{
  if(disposed)return Promise.reject(new Error('World people pool is closed'));
  if(!Object.hasOwn(worldPeopleAssets,variant))return Promise.reject(new Error('Unknown World person'));
  if(!cache.has(variant)){
   const pending=(async()=>{
    const url=worldPeopleAssets[variant];let bytes=fetchAsset===fetch?publicModelBytes.get(url):null;
    if(!bytes){const response=await fetchAsset(url,{signal:controller.signal,credentials:'omit'});if(!response.ok)throw Error('World model unavailable');bytes=await response.arrayBuffer();if(fetchAsset===fetch&&!controller.signal.aborted&&bytes.byteLength<2_050_000)publicModelBytes.set(url,bytes);}
    if(disposed)throw Error('World people pool is closed');
    const gltf=await parseAsset(bytes);decodes++;
    if(disposed){release(gltf.scene);throw Error('World people pool is closed');}
    gltf.scene.traverse(o=>{if(o.isMesh)fitClothing(o,variant);if(o.isMesh&&(/shirt|trousers|shoes|backpack/.test(o.material?.name)||!o.geometry.attributes.normal))o.geometry.computeVertexNormals();});
    loaded.add(variant);return gltf;
   })();cache.set(variant,pending);pending.catch(()=>{if(cache.get(variant)===pending)cache.delete(variant);});
  }
  return cache.get(variant);
 };
 return {load,get decodes(){return decodes;},get warmReady(){return loaded.size===2;},warm:()=>Promise.all(['traveller','resident'].map(load)).then(()=>true,()=>false),dispose(){if(disposed)return;disposed=true;controller.abort();loaded.clear();for(const promise of cache.values())void promise.then(g=>release(g.scene),()=>{});cache.clear();}};
}
export function upgradeWorldPeople(
  actors,
  {
    signal,
    physical = false,
    fabric = null,
    pool = null,
    onStatus = () => {},
    fetchAsset = fetch,
    parseAsset = (bytes) => new GLTFLoader().parseAsync(bytes, ""),
  } = {},
) {
  const resources = new Set(),
    originals = [],
    skeletons = new Set(),
    controller = new AbortController();
  let disposed = false;
  const track = (scene, owned = resources, rigs = skeletons, assets = true) =>
    scene.traverse((o) => {
      if (assets && o.geometry) owned.add(o.geometry);
      for (const m of [o.material].flat().filter(Boolean)) {
        owned.add(m);
        for (const value of Object.values(m))
          if (assets && value?.isTexture) owned.add(value);
      }
      if (o.skeleton) rigs.add(o.skeleton);
    });
  const release = (owned, rigs) => {
    const images = new Set();
    rigs.forEach((s) => s.dispose());
    owned.forEach((r) => {
      if (r.isTexture && r.source?.data && !images.has(r.source.data)) {
        images.add(r.source.data);
        r.source.data.close?.();
      }
      r.dispose();
    });
    owned.clear();
    rigs.clear();
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    controller.abort();
    signal?.removeEventListener("abort", dispose);
    originals.forEach((o) => o.removeFromParent());
    release(resources, skeletons);
    originals.length = 0;
  };
  signal?.addEventListener("abort", dispose, { once: true });
  if (signal?.aborted) dispose();
  let upgraded = 0;
  const deadline = setTimeout(() => controller.abort(), 30000);
  const ready = Promise.all(
    Object.entries(worldPeopleAssets).map(async ([variant, url]) => {
      const selected = actors.filter(
        (a) => (a.variant || "traveller") === variant,
      );
      if (!selected.length || disposed) return;
      try {
        let gltf;
        if(pool)gltf=await pool.load(variant);
        else {
        let bytes=fetchAsset===fetch?publicModelBytes.get(url):null;
        if(!bytes){
          const response=await fetchAsset(url,{signal:controller.signal,credentials:'omit'});
          if(!response.ok)throw new Error('World model unavailable');
          bytes=await response.arrayBuffer();
          if(fetchAsset===fetch && !controller.signal.aborted && bytes.byteLength<2_050_000)publicModelBytes.set(url,bytes);
        }
        if (disposed || controller.signal.aborted) return;
        gltf = await parseAsset(bytes);
        }
        if (disposed || controller.signal.aborted) {
          // parseAsync itself cannot be aborted; release a late result immediately.
          const late = new Set(),
            rigs = new Set();
          if(!pool){track(gltf.scene, late, rigs);release(late, rigs);}
          return;
        }
        // Cloth normals are identical for every clone: calculate once per decode.
        if(!pool)gltf.scene.traverse(o=>{if(o.isMesh)fitClothing(o,variant);if(o.isMesh && (/shirt|trousers|shoes|backpack/.test(o.material?.name)||!o.geometry.attributes.normal))o.geometry.computeVertexNormals();});
        if(!pool)track(gltf.scene);
        for (const actor of selected) {
          const body = clone(gltf.scene);
          const wardrobe=actors.indexOf(actor);
          body.name = "Tokyo clothed skinned " + variant;
          originals.push(body);
          body.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = false;
            o.receiveShadow = true;
            // Conservative skinned bounds avoid disappearing arms/feet during a turn.
            o.frustumCulled = false;
            const old = o.material;
            const Material = physical
              ? THREE.MeshStandardMaterial
              : THREE.MeshLambertMaterial;
            const material = new Material({
              color:
                old.name === "World shirt"
                  ? actor.color || 0x638d89
                  : old.color,
              map: old.map || null,
              side: THREE.FrontSide,
              ...(physical
                ? { roughness: /skin/i.test(old.name) ? .63 : /eye/i.test(old.name) ? .15 : /hair/i.test(old.name) ? .68 : .87, metalness: 0,
                    ...(/shirt|trousers|backpack/.test(old.name) && o.geometry.attributes.uv && fabric?.map ? {bumpMap:fabric.map,bumpScale:.002}: {}) }
                : {}),
            });
            material.name = old.name;
            if(wardrobe>0){
              if(old.name==='World hair')material.color.set([0x32241c,0x231e1e,0x543d30,0x352b27][wardrobe%4]);
              if(old.name==='World trousers')material.color.set([0x37404a,0x484339,0x33445a,0x3a3636][wardrobe%4]);
            }
            dressMaterial(material,variant);
            o.material = material;
            resources.add(material);

          });
          track(body,resources,skeletons,!pool);
          const animate = worldPersonPose(body);
          // Existing root/contact shadow and location remain unchanged on arrival.
          actor.root.children[0].visible = false;
          actor.root.add(body);
          actor.animate = animate;
          actor.root.userData.worldPerson = "skinned";
          upgraded++;
        }
        onStatus(upgraded, actors.length);
      } catch (error) {
        if (!disposed) onStatus(upgraded, actors.length);
        // A failed optional art asset never removes the current playable person.
      }
    }),
  ).finally(() => clearTimeout(deadline));
  return { ready, dispose };
}

export function worldPersonPose(body) {
  const bones = new Map();
  const eyes=[];
  body.traverse((o) => {
    if (o.isBone) bones.set(o.name, o);
    if(o.isMesh && o.material?.name==='World eyes'){
      const g=o.geometry,p=g.attributes.position;
      if(!g.morphAttributes.position?.length){
        const centers=[{sum:0,count:0},{sum:0,count:0}];
        for(let i=0;i<p.count;i++){const c=centers[p.getX(i)<0?0:1];c.sum+=p.getY(i);c.count++;}
        const delta=new Float32Array(p.count*3);
        for(let i=0;i<p.count;i++){const c=centers[p.getX(i)<0?0:1];delta[i*3+1]=(c.sum/Math.max(1,c.count)-p.getY(i))*.94;}
        g.morphTargetsRelative=true;g.morphAttributes.position=[new THREE.BufferAttribute(delta,3)];
      }
      o.updateMorphTargets();eyes.push(o);
    }
  });
  body.updateMatrixWorld(true);
  for (const [name, bone] of bones) {
    if (/^(index|middle|ring|pinky)_0[123]_[lr]$/.test(name)) {
      const curl = name.includes("_01_") ? 0.08 : 0.24;
      bone.quaternion.multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          curl,
        ),
      );
    }
  }
  const gait=makeGroundedGait(body,bones),offset=(body.uuid.charCodeAt(0)%7)*.43;
  return(time,speed,reduced,soleFloor)=>{
    gait(time,speed,reduced,soleFloor);
    const phase=(time+offset)%4.7,blink=reduced?0:phase<.18?Math.sin(phase/.18*Math.PI):0;
    for(const eye of eyes)eye.morphTargetInfluences[0]=blink;
  };
}
