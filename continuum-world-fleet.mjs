import * as T from 'three';
import {createTokyoHatch} from './tokyo-blender-assets.mjs';
import {carsTouch,containsCar} from './continuum-world-drive.mjs';

// A single pooled burst. No strobe, camera shake, sound or per-contact mesh allocation.
export function makeFleet(m,osaka=false,rightHand=false){
  const root=new T.Group(),resources=new Set();
  function hatch(x,z,yaw,paint){
    const body=createTokyoHatch(T,paint);
    body.traverse(o=>{if(o.userData.tokyoAsset){resources.add(o.geometry);resources.add(o.material);}});
    root.add(body);body.position.set(x,osaka ? .06 : .025,z);body.rotation.y=yaw;
    m.contact(body,0,0,2.65,5).position.y=.015;
    return body;
  }
  const car=hatch(0,0,0);
  const traffic=osaka?[hatch(16,-1.45,Math.PI/2,'#407588')]:
    [hatch(rightHand?-66:-62,67,Math.PI,'#547e9b'),hatch(rightHand?66:62,166,0,'#d1b375')];
  const geometry=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(36),3);
  geometry.setAttribute('position',points);
  const paint=new T.PointsMaterial({color:0xffca65,size:.115,transparent:true,depthWrite:false});
  const sparks=new T.Points(geometry,paint);sparks.visible=false;sparks.frustumCulled=false;
  resources.add(paint);resources.add(geometry);root.add(sparks);
  let age=1,force=0;
  const hazards=()=>traffic.map(node=>({vehicle:true,x:node.position.x,z:node.position.z,yaw:node.rotation.y,radius:2.35}));
  return {
    root,hazards,actors:[],count:traffic.length,
    update(dt,time,reduced,driver,player,wet,night,travel,people=[]){
      car.position.x=driver.x;car.position.z=driver.z;car.rotation.y=driver.yaw;
      for(const wheel of car.userData.wheels)wheel.rotation.x-=travel/.318;
      if(driver.impact){
        const {x,z,strength}=driver.impact;
        driver.impact=null;age=0;force=.45+strength;
        sparks.position.set(x,.54,z);
      }
      age+=dt;
      sparks.visible=!reduced&&age<.42;
      if(sparks.visible){
        paint.opacity=1-age/.42;
        for(let i=0;i<points.count;i++){
          const r=age*(2+i%4)*force;
          points.setXYZ(i,Math.sin(i*2.4)*r,age*(1.3+i%4)-6*age*age,Math.cos(i*2.4)*r);
        }
        points.needsUpdate=true;
      }
      car.rotation.x=sparks.visible?Math.sin(age*16)*paint.opacity*.052*force:0;
      if(reduced)return;
      for(const [i,node] of traffic.entries()){
        const p=node.position,step=dt*(osaka?2.6:5.8);
        const next={x:p.x,z:p.z,yaw:node.rotation.y};
        if(osaka){
          // A stadium-shaped service route. Commit phase only
          // after checking clearance so the hatch never jumps past a queue.
          const r=1.45,arc=Math.PI*r,loop=80+arc*2;
          const t=((node.userData.routeDistance??4)+step)%loop;
          next.distance=t;
          if(t<40){next.x=20-t;next.z=-r;next.yaw=Math.PI/2;}
          else if(t<40+arc){
            const angle=(t-40)/r;
            next.x=-20-r*Math.sin(angle);next.z=-r*Math.cos(angle);next.yaw=Math.PI/2+angle;
          }else if(t<80+arc){next.x=t-60-arc;next.z=r;next.yaw=-Math.PI/2;}
          else{
            const angle=(t-80-arc)/r;
            next.x=20+r*Math.sin(angle);next.z=r*Math.cos(angle);next.yaw=-Math.PI/2+angle;
          }
        }else{
          next.z+=i?-step:step;
          if(next.z>179||next.z<61){
            if(Math.hypot(p.x-player.x,p.z-player.z)<45)continue;
            next.z=i?179:61;
            if(Math.hypot(next.x-player.x,next.z-player.z)<45)continue;
          }
        }
        if(carsTouch(next,driver)||containsCar(next,player,.8)||people.some(q=>containsCar(next,q,.8)))continue;
        if(osaka)node.userData.routeDistance=next.distance;
        p.x=next.x;p.z=next.z;node.rotation.y=next.yaw;
        for(const wheel of node.userData.wheels)wheel.rotation.x-=Math.abs(step)/.318;
      }
    },
    dispose(){resources.forEach(r=>r.dispose());resources.clear();root.removeFromParent();},
  };
}
