import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {bodyFieldOfView,makeBodyRig,worldCameraMode} from './continuum-world-camera.mjs';
import {worldFloorHeight,worldNavigation,worldScenes} from './continuum-world-model.mjs';
import {continuumWorldCopy} from './continuum-world-copy.mjs';

test('follow stays default; conversation and driving take temporary control of the walking lens',()=>{
  const choice={bodyCamera:true};
  assert.equal(worldCameraMode({}),'follow');
  assert.equal(worldCameraMode({bodyCamera:'true'}),'follow');
  assert.equal(worldCameraMode(choice),'body');
  assert.equal(worldCameraMode(choice,true),'chase');
  assert.equal(worldCameraMode({...choice,talking:{x:2,z:1}}),'conversation');
  assert.equal(worldCameraMode(choice,false),'body');
  for(const id of ['ja','es','pt','zh','fr','ko','id','ru','ar']){
    assert.ok(continuumWorldCopy['First-person view'][id].length>2);
    for(const mark of ['1P','V'])assert.equal(continuumWorldCopy[mark][id],mark);
  }
});

test('wide rectilinear body lens stays within a comfortable cone in either orientation',()=>{
  for(const aspect of [320/768,390/844,1,4/3,1.7,16/9,2.39,3.5]){
    const vertical=bodyFieldOfView(aspect);
    const horizontal=2*Math.atan(Math.tan(vertical*Math.PI/360)*aspect)*180/Math.PI;
    assert.ok(horizontal>=40&&horizontal<=98.001);
    assert.ok(vertical<=84&&vertical>=35);
  }
});

test('a body lens cannot lag across a wall, inherit a head roll or drift when the user stops',()=>{
  const rig=makeBodyRig(),eye=new Vector3(),aim=new Vector3();
  for(let i=0;i<250;i++){
    const yaw=i*.31,pitch=Math.sin(i*.08)*1.13,p={x:1.2*Math.sin(yaw),z:i*.12};
    rig.pose(eye,aim,p,.075,yaw,pitch,4,.04,false);
    assert.equal(eye.x,p.x);assert.equal(eye.z,p.z);
    assert.ok(Math.abs(eye.y-1.655)<=.00601);
    assert.ok(Math.abs(aim.distanceTo(eye)-1)<1e-12);
    assert.ok(Math.abs(aim.y-eye.y+Math.sin(pitch))<1e-12);
    assert.ok(Math.abs(aim.x-eye.x+Math.sin(yaw)*Math.cos(pitch))<1e-12);
    assert.ok(Math.abs(aim.z-eye.z+Math.cos(yaw)*Math.cos(pitch))<1e-12);
  }
  for(let i=0;i<100;i++){
    rig.pose(eye,aim,{x:0,z:0},.075,0,0,0,.016,false);
    assert.ok(Math.abs(eye.y-1.655)<1e-12);
  }
});

test('terrain support drives body height on both Lisbon stairs and all indoor/outdoor spawns, including reduced motion',()=>{
  const rig=makeBodyRig(),eye=new Vector3(),aim=new Vector3();
  const nav=worldNavigation('pt','osaka');
  for(const reduced of [true,false]){
    rig.reset();
    let peak=0;
    for(let n=0;n<205;n++){
      const p={x:17,z:21+n*.029};
      const ground=worldFloorHeight(nav,p);
      rig.pose(eye,aim,p,ground,.5,.01,1.75,.017,reduced);
      if(reduced)assert.equal(eye.y,ground+1.58);
      assert.ok(Math.abs(eye.y-ground-1.58)<=.07101);
      peak=Math.max(peak,ground);
    }
    assert.ok(peak>=.54);
  }
  for(const lang of ['ja','en','pt','es'])for(const [id,scene] of Object.entries(worldScenes)){
    const p=scene.spawn;
    if(!p)continue;
    const y=worldFloorHeight(worldNavigation(lang,id),p);
    rig.reset();rig.pose(eye,aim,p,y,0,0,0,0,false);
    assert.ok(Number.isFinite(eye.y));
    assert.equal(eye.y,y+1.58);
  }
});
