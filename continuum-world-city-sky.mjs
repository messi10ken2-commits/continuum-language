import * as THREE from 'three';
import {worldRandom} from './continuum-world-materials.mjs';
// Scene-owned static panoramas: no network request, video or per-frame canvas work.
export function makeCitySkyBackdrops(meshes){
 const result={};
 for(const night of[false,true]){
  const material=meshes.canvasMaterial('city-sky-'+night,(c,n)=>{
   const g=c.createLinearGradient(0,0,0,n);
   for(const[p,color]of(night?[[0,'#070f21'],[.35,'#142439'],[.5,'#293c4a'],[1,'#28323a']]:[[0,'#4485b6'],[.28,'#8eb9d0'],[.5,'#c6d7e0'],[1,'#b7c3c5']]))g.addColorStop(p,color);
   c.fillStyle=g;c.fillRect(0,0,n,n);const random=worldRandom(832);
   if(night){for(let i=0;i<90;i++){c.fillStyle='#e4edf3'+(i%3?'50':'80');c.fillRect(random()*n,random()*n*.34,1,1);}}
   else for(let i=0;i<26;i++){
    const x=random()*n,y=n*(.12+random()*.22),w=n*(.05+random()*.13),h=w*.16;
    const cloud=c.createRadialGradient(x,y,0,x,y,w);cloud.addColorStop(0,'#ffffff26');cloud.addColorStop(1,'#ffffff00');c.fillStyle=cloud;
    c.save();c.translate(x,y);c.scale(1,h/w);c.fillRect(-w,-w,w*2,w*2);c.restore();
   }
  });
  material.map.mapping=THREE.EquirectangularReflectionMapping;result[night?'night':'day']=material.map;
 }
 return result;
}
