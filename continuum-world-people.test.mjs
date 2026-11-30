import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import * as THREE from "three";
import {
  upgradeWorldPeople,
  createWorldPeoplePool,
  worldPeopleAssets,
} from "./continuum-world-people.mjs";

test("shipped people are bounded, clothed, self-contained CC0 derivatives with real skeletons", async () => {
  const root = new URL("./public/world-tokyo/people/", import.meta.url),
    manifest = JSON.parse(
      await readFile(new URL("manifest.json", root), "utf8"),
    );
  assert.equal(manifest.license, "CC0-1.0");
  let bytes = 0;
  for (const file of manifest.files) {
    const data = await readFile(new URL(file.name + ".glb", root));
    assert.equal(data.readUInt32LE(0), 0x46546c67);
    assert.equal(data.readUInt32LE(8), data.length);
    assert.equal(data.length, file.bytes);
    assert.equal(createHash("sha256").update(data).digest("hex"), file.sha256);
    const url = new URL(worldPeopleAssets[file.name], "https://app.example");
    assert.equal(url.origin, "https://app.example");
    assert.equal(url.pathname, "/world-tokyo/people/" + file.name + ".glb");
    assert.equal(url.searchParams.get("v"), file.sha256.slice(0, 16));
    const g = JSON.parse(
      data.subarray(20, 20 + data.readUInt32LE(12)).toString(),
    );
    assert.equal(g.asset.extras.clothed, true);
    assert.equal(
      g.asset.extras.sourceArchiveSha256,
      manifest.sourceArchiveSha256,
    );
    assert.ok(g.skins[0].joints.length > 50);
    assert.ok(g.images.every((i) => i.bufferView !== undefined && !i.uri));
    assert.ok(g.buffers.every((b) => !b.uri));
    const binaryStart = 20 + data.readUInt32LE(12) + 8;
    const component = (index, vertex, lane, arity = 4) => {
      const a = g.accessors[index],
        view = g.bufferViews[a.bufferView],
        size = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4,
        offset =
          binaryStart +
          (view.byteOffset || 0) +
          (a.byteOffset || 0) +
          vertex * (view.byteStride || size * arity) +
          lane * size;
      return a.componentType === 5121
        ? data.readUInt8(offset)
        : a.componentType === 5123
          ? data.readUInt16LE(offset)
          : data.readFloatLE(offset);
    };
    for (const m of g.meshes)
      for (const p of m.primitives) {
        const joints = p.attributes.JOINTS_0,
          weights = p.attributes.WEIGHTS_0;
        for (let i = 0; i < g.accessors[joints].count; i++) {
          let total = 0;
          for (let lane = 0; lane < 4; lane++) {
            assert.ok(
              component(joints, i, lane) < g.skins[0].joints.length,
              "every packed joint index addresses a real bone",
            );
            const weight = component(weights, i, lane);
            assert.ok(Number.isFinite(weight) && weight >= 0 && weight <= 1);
            total += weight;
          }
          assert.ok(
            Math.abs(total - 1) < 0.001,
            "skin weights remain normalized after export",
          );
        }
      }
    const neckY = file.name === "traveller" ? 1.54 : 1.48;
    const scaleY = file.name === "traveller" ? 1 : .96;
    const pelvis = g.skins[0].joints.findIndex(i => g.nodes[i].name === "pelvis");
    let neckConnected = false, waistVertices = 0;
    for (const mesh of g.meshes) for (const p of mesh.primitives) {
      const material = g.materials[p.material].name, position = p.attributes.POSITION;
      for (let i = 0; i < g.accessors[position].count; i++) {
        const x = component(position, i, 0, 3), y = component(position, i, 1, 3);
        if (material === "World skin" && Math.abs(x) < .18 && Math.abs(y - neckY) < .001)
          neckConnected = true;
        if (material === "World trousers" && y > 1.02 * scaleY) {
          waistVertices++;
          let anchored = false;
          for (let lane = 0; lane < 4; lane++)
            if (component(p.attributes.JOINTS_0, i, lane) === pelvis && component(p.attributes.WEIGHTS_0, i, lane) > .99)
              anchored = true;
          assert.ok(anchored, "the shared waist stays on the pelvis while either leg swings");
        }
      }
    }
    assert.ok(neckConnected, "clipped neck triangles reach inside the collar without a floating head");
    assert.ok(waistVertices >= 40, "both trouser legs join the shared waist");
    const used = new Set(
      g.meshes.flatMap((m) =>
        m.primitives.map((p) => g.materials[p.material].name),
      ),
    );
    for (const garment of ["World shirt", "World trousers", "World shoes"])
      assert.ok(used.has(garment));
    assert.ok(g.meshes.reduce((n, m) => n + m.primitives.length, 0) <= 8);
    assert.ok(file.triangles < 14000);
    bytes += data.length;
  }
  assert.equal(manifest.files.length, 2);
  assert.ok(bytes < 4_100_000);
});

function actor(variant = "traveller") {
  const root = new THREE.Group(),
    fallback = new THREE.Group();
  root.position.set(3, 0, -2);
  root.add(fallback);
  return { root, variant, animate() {} };
}
function source() {
  const scene = new THREE.Group(),
    bone = new THREE.Bone(),
    knee = new THREE.Bone();
  bone.name = "thigh_l";
  knee.name = "calf_l";
  bone.add(knee);
  scene.add(bone);
  const geometry = new THREE.BoxGeometry(0.2, 1, 0.2);
  const count = geometry.attributes.position.count;
  geometry.setAttribute(
    "skinIndex",
    new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4),
  );
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) weights[i * 4] = 1;
  geometry.setAttribute(
    "skinWeight",
    new THREE.Float32BufferAttribute(weights, 4),
  );
  const material = new THREE.MeshStandardMaterial();
  material.name = "World shirt";
  const mesh = new THREE.SkinnedMesh(geometry, material);
  scene.add(mesh);
  mesh.bind(new THREE.Skeleton([bone, knee]));
  return { scene, mesh };
}

test("one decode is reused with independent skeletons, preserving location and reduced motion", async () => {
  const people = [actor(), actor()],
    original = source();
  let fetches = 0,
    status;
  const manager = upgradeWorldPeople(people, {
    fetchAsset: async () => {
      fetches++;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    },
    parseAsset: async () => original,
    onStatus: (loaded, total) => {
      status = [loaded, total];
    },
  });
  await manager.ready;
  assert.equal(fetches, 1);
  assert.deepEqual(status, [2, 2]);
  assert.deepEqual(people[0].root.position.toArray(), [3, 0, -2]);
  assert.equal(people[0].root.children[0].visible, false);
  const rigs = people.map((a) => {
    let rig;
    a.root.traverse((o) => {
      if (o.isSkinnedMesh) rig = o.skeleton;
    });
    return rig;
  });
  assert.notEqual(rigs[0], rigs[1]);
  people[0].animate(0.1, 3, false);
  people[0].animate(0.2, 3, false);
  assert.notEqual(rigs[0].bones[0].quaternion.x, rigs[1].bones[0].quaternion.x);
  people[0].animate(0.3, 0, true);
  assert.equal(people[0].root.children[1].position.y, 0);
  manager.dispose();
  manager.dispose();
  assert.equal(people[0].root.children.length, 1);
});

test("art failures and scene abort retain the playable fallback without reporting success", async () => {
  const person = actor(),
    controller = new AbortController();
  const manager = upgradeWorldPeople([person], {
    signal: controller.signal,
    fetchAsset: async () => {
      throw new Error("offline");
    },
  });
  await manager.ready;
  assert.equal(person.root.children[0].visible, true);
  assert.equal(person.root.userData.worldPerson, undefined);
  controller.abort();
  manager.dispose();
  let fetched = false;
  const stopped = upgradeWorldPeople([person], {
    signal: controller.signal,
    fetchAsset: async () => {
      fetched = true;
    },
  });
  await stopped.ready;
  assert.equal(fetched, false);
});

test("a model decoded after exit is released once and never attached", async () => {
  let finish, started;
  const parsing = new Promise((r) => {
      started = r;
    }),
    person = actor(),
    original = source();
  let disposed = 0,
    closed = 0;
  original.mesh.geometry.addEventListener("dispose", () => disposed++);
  original.mesh.material.map = new THREE.Texture({
    close() {
      closed++;
    },
  });
  const duplicate = new THREE.Mesh(
    original.mesh.geometry,
    original.mesh.material,
  );
  original.scene.add(duplicate);
  const manager = upgradeWorldPeople([person], {
    fetchAsset: async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(1),
    }),
    parseAsset: () => {
      started();
      return new Promise((r) => {
        finish = r;
      });
    },
  });
  await parsing;
  manager.dispose();
  finish(original);
  await manager.ready;
  assert.equal(disposed, 1);
  assert.equal(closed, 1);
  assert.equal(person.root.children.length, 1);
  assert.equal(person.root.children[0].visible, true);
});

test('real shipped rigs plant support feet, clear swing feet and remain heading independent',async()=>{
  const {GLTFLoader}=await import('three/examples/jsm/loaders/GLTFLoader.js');
  const {worldPersonPose}=await import('./continuum-world-people.mjs');
  const oldSelf=globalThis.self,oldBitmap=globalThis.createImageBitmap;
  globalThis.self=globalThis;
  // CPU kinematics only: embedded images are not needed to measure the real bones.
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  try {
    for(const variant of Object.keys(worldPeopleAssets)) {
      const bytes=await readFile(new URL('./public/world-tokyo/people/'+variant+'.glb',import.meta.url));
      const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      const root=new THREE.Group();root.rotation.y=1.2;root.add(scene);root.updateMatrixWorld(true);
      const feet=[];scene.traverse(o=>{if(/^foot_[lr]$/.test(o.name))feet.push(o);});
      const restY=feet.map(f=>f.getWorldPosition(new THREE.Vector3()).y);
      const shoes=[];
      scene.traverse(mesh=>{if(mesh.isSkinnedMesh && mesh.material?.name==='World shoes')shoes.push(mesh);});
      const soleHeights=()=>{
        const minima=[Infinity,Infinity];
        for(const mesh of shoes)for(let n=0;n<mesh.geometry.attributes.position.count;n++) {
          const joint=mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(n)].name;
          const foot=joint.endsWith('_l')?0:1;
          const p=mesh.getVertexPosition(n,new THREE.Vector3());mesh.localToWorld(p);
          minima[foot]=Math.min(minima[foot],p.y);
        }
        return minima;
      };
      const soleRest=soleHeights();
      assert.ok(soleRest.every(Number.isFinite),'test measures the actual shipped shoe vertices');
      const animate=worldPersonPose(scene);
      const eyes=[];scene.traverse(o=>{if(o.isMesh&&o.material?.name==='World eyes')eyes.push(o);});assert.ok(eyes.length);let blinkFrames=0;
      let maximumLift=0,stationarySteps=0,flightFrames=0,previous;
      const handReach=()=>['l','r'].map(side=>['index','middle','ring','pinky'].reduce((sum,finger)=>{
        const hand=scene.getObjectByName('hand_'+side),tip=scene.getObjectByName(finger+'_03_'+side);
        return sum+hand.worldToLocal(tip.getWorldPosition(new THREE.Vector3())).length();
      },0)/4);
      scene.updateMatrixWorld(true);const restHands=handReach();
      let t=0;
      for(const speed of [1.55,4.2,1.55])for(let i=0;i<120;i++) {
        t+=1/60;
        root.position.x+=Math.sin(root.rotation.y)*speed/60;
        root.position.z+=Math.cos(root.rotation.y)*speed/60;
        animate(t,speed,false);root.updateMatrixWorld(true);
        if(eyes.some(e=>e.morphTargetInfluences[0]>.5))blinkFrames++;
        for(const e of eyes)assert.ok(e.morphTargetInfluences[0]>=0&&e.morphTargetInfluences[0]<=1);
        const positions=feet.map(f=>f.getWorldPosition(new THREE.Vector3()));
        positions.forEach((p,n)=>{
          assert.ok(p.toArray().every(Number.isFinite));
          assert.ok(p.y>=restY[n]-.003,'soles do not sink through the ground');
          maximumLift=Math.max(maximumLift,p.y-restY[n]);
          if(speed<2 && i>25 && previous && Math.abs(p.y-restY[n])<.00001 && Math.abs(previous[n].y-restY[n])<.00001) {
            assert.ok(p.distanceTo(previous[n])<.008,'support foot stays planted rather than skating '+JSON.stringify({speed,i,d:p.distanceTo(previous[n])}));stationarySteps++;
          }
        });
        if(speed>4 && i>25)handReach().forEach((reach,n)=>assert.ok(reach<restHands[n]*.995,'running hands are relaxed and cupped rather than spread flat'));
        const soles=soleHeights();
        soles.forEach((y,n)=>assert.ok(y>=soleRest[n]-.003,'actual shoe soles do not sink through the floor: '+JSON.stringify({variant,speed,i,y,rest:soleRest[n]})));
        if(speed>4 && i>25 && soles.every((y,n)=>y>soleRest[n]+.012))flightFrames++;
        previous=positions;
        if(speed<2 && i>25)assert.ok(positions.some((p,n)=>Math.abs(p.y-restY[n])<.003),'walk always has a grounded support leg');
      }
      assert.ok(maximumLift>.32 && maximumLift<.50, String(maximumLift));
      assert.ok(flightFrames>8,"running has a real flight phase with both shoes off the ground");
      assert.ok(stationarySteps>100);assert.ok(blinkFrames>0&&blinkFrames<25,'brief natural blinks, not a repetitive closed-eye pose');
      for(let i=0;i<120;i++){t+=1/60;animate(t,0,false);}
      animate(t+.1,0,true);root.updateMatrixWorld(true);
      eyes.forEach(e=>assert.equal(e.morphTargetInfluences[0],0,'reduced motion keeps eyes open'));
      feet.forEach((f,n)=>assert.ok(Math.abs(f.getWorldPosition(new THREE.Vector3()).y-restY[n])<.00001));
      handReach().forEach((reach,n)=>assert.ok(Math.abs(reach-restHands[n])<.00001,'reduced motion restores the resting hand pose'));
    }
  }finally{globalThis.self=oldSelf;globalThis.createImageBitmap=oldBitmap;}
});

test('immutable public model bytes survive scene disposal without retaining skeletons',async()=>{
  const originalFetch=globalThis.fetch;let downloads=0,decodes=0;
  globalThis.fetch=async()=>{downloads++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(16)};};
  try{
    for(let i=0;i<2;i++){
      const person=actor();
      const manager=upgradeWorldPeople([person],{parseAsset:async()=>{decodes++;return source();}});
      await manager.ready;assert.equal(person.root.userData.worldPerson,'skinned');
      manager.dispose();assert.equal(person.root.children.length,1);
    }
    assert.equal(downloads,1,'re-entering does not fetch the same public bytes twice');
    assert.equal(decodes,2,'decoded GPU/skeleton ownership stays isolated per World');
  }finally{globalThis.fetch=originalFetch;}
});

test('World-scoped people pool decodes once across buildings without sharing mutable skeletons or disposing live geometry',async()=>{
 let fetched=0,parsed=0,released=0;const original=source();original.mesh.geometry.addEventListener('dispose',()=>released++);
 const pool=createWorldPeoplePool({fetchAsset:async()=>{fetched++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};},parseAsset:async()=>{parsed++;return original;}});
 const first=actor(),a=upgradeWorldPeople([first],{pool});await a.ready;
 let firstRig;first.root.traverse(o=>{if(o.isSkinnedMesh)firstRig=o.skeleton;});a.dispose();assert.equal(released,0);
 const next=actor(),b=upgradeWorldPeople([next],{pool});await b.ready;
 let secondRig;next.root.traverse(o=>{if(o.isSkinnedMesh)secondRig=o.skeleton;});
 assert.notEqual(firstRig,secondRig);assert.equal(fetched,1);assert.equal(parsed,1);assert.equal(pool.decodes,1);
 next.animate(.2,1,false);b.dispose();assert.equal(released,0);pool.dispose();await Promise.resolve();assert.equal(released,1);pool.dispose();assert.equal(released,1);
 await assert.rejects(pool.load('traveller'),/closed/);
});

test('closing a World during pooled parsing releases the late art once and never retains it',async()=>{
 let finish,started,released=0;const began=new Promise(r=>started=r),original=source();original.mesh.geometry.addEventListener('dispose',()=>released++);
 const pool=createWorldPeoplePool({fetchAsset:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}),parseAsset:()=>{started();return new Promise(resolve=>finish=resolve);}});
 const pending=pool.load('traveller');await began;const rejection=assert.rejects(pending,/closed/);pool.dispose();finish(original);await rejection;await Promise.resolve();assert.equal(released,1);pool.dispose();assert.equal(released,1);
});
