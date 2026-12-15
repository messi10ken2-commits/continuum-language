import * as THREE from 'three';
import {createStreetProgram} from './continuum-world-street-program.mjs';
import {streetMotion,marketOpen} from './continuum-world-street-motion.mjs';
import {streetBatch,streetShadows} from './continuum-world-street-craft.mjs';
import {drawResident} from './continuum-world-street-pose.mjs';
import {makePlaza} from './continuum-world-street-plaza.mjs';

// Ambient only. These residents have no conversation prompts or progression
// state. Updating camera visibility never changes their journey or identity.
export function makeStreetLife(options){
  const {physical=true,mobile=false}=options;
  const program=createStreetProgram(options);
  const {actors,ground,district}=program;
  const advance=streetMotion(program);
  const root=new THREE.Group();
  root.name='Residents of '+district;
  root.userData.movingActor=true;
  const light=mobile||!physical;
  const capacity=light?36:52;
  const maxTris=light?19800:29700;
  const maxVertices=light?23600:34400;
  const bodies=streetBatch('Moving residents',maxVertices,physical);
  const shadows=streetShadows(capacity+24);
  const rig={look:{height:1},x:0,z:0,y:0,yaw:0,distanceSq:0};
  const plaza=makePlaza(district,ground,physical);
  root.add(bodies.mesh,shadows.mesh);
  if(plaza)root.add(plaza.mesh);
  const projection=new THREE.Matrix4();
  const visible=new THREE.Frustum();
  const volume=new THREE.Sphere(new THREE.Vector3(),1.89);
  const near=[],contacts=[];
  let disposed=false;
  const stats={district,total:actors.length,active:0,rendered:0,detail:0,mid:0,triangles:0,draws:0};
  function update(dt,time,state){
    if(disposed)return;
    const {camera,reduced,paint=true,hour=15,position={x:0,z:0}}=state;
    const elapsed=advance(dt,state,time);
    if(paint)plaza?.update(marketOpen(hour));
    if(paint&&camera?.isPerspectiveCamera){
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      visible.setFromProjectionMatrix(projection);
    }
    near.length=contacts.length=0;
    stats.active=0;
    for(const p of actors){
      if(!p.active)continue;
      stats.active++;
      const d2=(p.x-position.x)**2+(p.z-position.z)**2;
      if(d2<58*58||state.vehicles?.some(v=>v.vehicle&&(p.x-v.x)**2+(p.z-v.z)**2<24*24)){
        p.contact??={x:p.x,z:p.z,radius:p.radius};
        p.contact.x=p.x;p.contact.z=p.z;p.contact.pace=p.motion?.signal?Math.max(1.67,p.pace):p.pace;
        if(p.motion?.crossing&&!p.motion.retreat&&!(p.motion.blocked>0)&&p.speed>=.25&&!p.evading){
          p.contact.motion??={crossing:true,to:{}};
          p.contact.motion.waiting=p.motion.waiting;
          p.contact.motion.to.x=p.motion.to.x;
          p.contact.motion.to.z=p.motion.to.z;
        }else p.contact.motion=null;
        contacts.push(p.contact);
      }
      if(!paint||d2>(light?55:71)**2)continue;
      if(camera?.isPerspectiveCamera&&d2>16){
        volume.center.set(p.x,p.y+.92,p.z);
        if(!visible.intersectsSphere(volume))continue;
      }
      p.distanceSq=d2;
      near.push(p);
    }
    // Non-paint ticks still publish current people to steering and transit.
    if(!paint)return;
    stats.rendered=stats.detail=stats.mid=0;
    near.sort((a,b)=>a.distanceSq-b.distanceSq);
    bodies.reset();shadows.reset();
    // Fixed outdoor sun used in continuum-world-engine. No moving shadow
    // maps, and no midday streaks under umbrellas, rain or night lighting.
    const sunHeight=hour>=6&&hour<19&&!state.wet?(district==='osaka'?27:23):0;
    // Use the same projected sun lobes on the close skinned rigs and the
    // learner, even on a phone with no realtime shadow map. In rain and
    // darkness only the near-field contact remains. Never burn the
    // shadow into a water panel or a neighbouring terrace.
    if(state.casters)for(let i=0;i<state.casters.length&&i<24;i++){
      const o=state.casters[i];
      if(!o?.visible)continue;
      rig.x=o.position.x;rig.z=o.position.z;rig.y=o.position.y;rig.yaw=o.rotation.y;
      rig.distanceSq=(position.x-rig.x)**2+(position.z-rig.z)**2;
      if(rig.distanceSq<24*24)shadows.add(rig,sunHeight,ground,true);
    }
    for(const p of near){
      const count=stats.rendered;
      const used=bodies.triangles+shadows.triangles+(plaza?.triangles||0);
      if(count>=capacity||used>maxTris-248||bodies.vertices>=maxVertices-2400)break;
      // Reserve one distant silhouette and contact per remaining resident,
      // rather than dropping a whole queue whenever the camera moves closer.
      const reserve=Math.max(0,Math.min(capacity,near.length)-count-1)*248;
      const available=maxTris-used-reserve;
      const detail=stats.detail<(light?6:9)&&p.distanceSq<(light?9.3:12)**2&&available>=3210;
      const mid=!detail&&stats.mid<(light?13:22)&&p.distanceSq<(light?23:28)**2&&available>=1030;
      if(detail)stats.detail++;
      if(mid)stats.mid++;
      drawResident(bodies,p,elapsed,detail?2:mid?1:0,reduced,ground);
      shadows.add(p,sunHeight,ground,detail||mid);
      stats.rendered++;
    }
    bodies.finish();shadows.finish();
    stats.triangles=bodies.triangles+shadows.triangles+(plaza?.triangles||0);
    stats.draws=(stats.rendered?2:0)+(plaza?1:0);
  }
  return {
    root,update,
    // Tiny aggregate diagnostics only; never record learner positions.
    report:()=>[stats.total,stats.active,stats.rendered,stats.triangles].join(':'),
    get stats(){return {...stats};},
    hazards:()=>contacts,
    dispose(){
      if(disposed)return;
      disposed=true;
      near.length=contacts.length=0;
      bodies.dispose();shadows.dispose();plaza?.dispose();
      root.removeFromParent();
    },
  };
}
