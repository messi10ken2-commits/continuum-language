import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {worldPersonPose} from './continuum-world-people.mjs';
import {worldFloorHeight,worldNavigation,worldSoleSampler} from './continuum-world-model.mjs';

// Root-height checks alone cannot detect an extended leg inside the next
// step. Inspect vertices in both shipped shoe meshes, not just ankle bones.
test('Both shipped rigs clear the actual Ribeira steps with a stance foot planted',async t=>{
  const oldSelf=globalThis.self,oldBitmap=globalThis.createImageBitmap;
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  t.after(()=>{globalThis.self=oldSelf;globalThis.createImageBitmap=oldBitmap;});
  const nav=worldNavigation('pt','osaka'),probe=worldSoleSampler(nav);
  assert.equal(worldSoleSampler('tokyo_cafe')({x:0,z:0}),null);
  assert.equal(probe({x:0,z:82}),null,'ordinary street steers clear of extra probes');
  function physicalDeck(x,z){
    let top=.06;
    for(const step of nav.plan.steps)if(Math.abs(x-step.x)<=step.width/2&&Math.abs(z-step.z)<=step.depth/2)
      top=Math.max(top,step.y);
    return top;
  }
  for(const variant of ['traveller','resident']){
    const bytes=await readFile(new URL('./public/world-tokyo/people/'+variant+'.glb',import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const root=new THREE.Group(),p=new THREE.Vector3(),shoes=[];
    root.add(scene);
    scene.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.material?.name==='World shoes')shoes.push(mesh);});
    assert.ok(shoes.length);
    const animate=worldPersonPose(scene);
    let time=0;
    for(const [speed,reduced] of [[0,true],[1.6,false],[4.5,false],[0,false]]){
      for(const [x1,z1,x2,z2] of [[10,24,12.3,24],[12.3,24,10,24],[17,21,17,23.3],[12.3,23.3,10,21]]){
        root.rotation.y=Math.atan2(x2-x1,z2-z1);
        const frames=Math.ceil(Math.hypot(x2-x1,z2-z1)*30/(speed||1.3));
        for(let frame=-24;frame<=frames;frame++){
          const t=Math.max(0,frame/frames),x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
          time+=1/30;
          root.position.set(x,worldFloorHeight(nav,{x,z}),z);
          const sample=probe(root.position);
          assert.equal(typeof sample,'function');
          animate(time,speed,reduced,sample);
          if(frame<0)continue;
          root.updateMatrixWorld(true);
          let lowest=Infinity;
          for(const mesh of shoes)for(let n=0;n<mesh.geometry.attributes.position.count;n++){
            mesh.getVertexPosition(n,p);
            mesh.localToWorld(p);
            lowest=Math.min(lowest,p.y-physicalDeck(p.x,p.z));
          }
          assert.ok(lowest>=-.003,variant+' foot clipped a riser near '+x+','+z);
          if(speed<2)assert.ok(lowest<.035,variant+' has no planted foot near '+x+','+z);
        }
      }
    }
  }
});
