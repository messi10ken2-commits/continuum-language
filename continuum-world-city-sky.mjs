import * as THREE from 'three';
import {worldRandom} from './continuum-world-materials.mjs';
// Scene-owned static panoramas: no network request, video or per-frame canvas work.
export function makeCitySkyBackdrops(meshes,district=""){
 const tokyo=["tokyo","new-york","london","sao-paulo"].includes(district), osaka=["osaka","madrid","barcelona","lisboa"].includes(district);
 const result={};
 for(const night of[false,true]){
  const material=meshes.canvasMaterial('city-sky-'+night+(!night&&district?'-'+district:''),(c,n)=>{
   const g=c.createLinearGradient(0,0,0,n);
   for(const[p,color]of(night?[[0,'#070f21'],[.35,'#142439'],[.5,'#293c4a'],[1,'#28323a']]:tokyo?[[0,'#365c91'],[.28,'#8fb7d3'],[.411,'#ccc9d8'],[.485,'#ffdeb9'],[.53,'#ddd2c7'],[1,'#b7c3c5']]:osaka?[[0,'#41638a'],[.30,'#8eb4c8'],[.405,'#d4bac0'],[.465,'#ffca96'],[.51,'#b9b6b2'],[1,'#a9aaa4']]:[[0,'#4485b6'],[.28,'#8eb9d0'],[.5,'#c6d7e0'],[1,'#b7c3c5']]))g.addColorStop(p,color);
   c.fillStyle=g;c.fillRect(0,0,n,n);const random=worldRandom(832);
   if(night){for(let i=0;i<90;i++){c.fillStyle='#e4edf3'+(i%3?'50':'80');c.fillRect(random()*n,random()*n*.34,1,1);}}
   else {
    if(tokyo||osaka){
     // Sun azimuth/elevation from the directional light. Wrap the halo across u=0.
     const u=.5+Math.atan2(18,-25)/(2*Math.PI), v=.5-Math.atan2(osaka?27:23,Math.hypot(25,18))/Math.PI;
     for(const offset of [0,-1]){
      c.save();c.translate((u+offset)*n,v*n);c.scale(.62,1);
      const r=.31*n, haze=c.createRadialGradient(0,0,0,0,0,r);
      haze.addColorStop(0,'#fffce4');haze.addColorStop(.06,'#fff0bfe0');
      haze.addColorStop(.43,'#ffd4a76c');haze.addColorStop(1,'#ffc19800');
      c.fillStyle=haze;c.fillRect(-r,-r,r*2,r*2);c.restore();
     }
    }
    // Soft haze near the skyline and layered cloud banks share the sky map.
    for(let i=0;i<18;i++){
     const x=n*(.06+.88*random()),y=n*(.29+.16*random()),w=n*(.026+random()*.05);
     for(let j=-2;j<=2;j++){
      const r=w*(.48+random()*.45),cx=x+j*w*.4,cy=y+Math.abs(j)*w*.038;
      c.save();c.translate(cx,cy);c.scale(1,.21);
      const bank=c.createRadialGradient(0,0,0,0,0,r);
      bank.addColorStop(0,'#fff9eec0');bank.addColorStop(.45,'#f2f5f963');bank.addColorStop(1,'#eef5ff00');
      c.fillStyle=bank;c.fillRect(-r,-r,2*r,2*r);c.restore();
     }
    }
    for(let i=0;i<26;i++){
    const x=random()*n,y=n*(.12+random()*.22),w=n*(.05+random()*.13),h=w*.16;
    const cloud=c.createRadialGradient(x,y,0,x,y,w);cloud.addColorStop(0,'#ffffff26');cloud.addColorStop(1,'#ffffff00');c.fillStyle=cloud;
    c.save();c.translate(x,y);c.scale(1,h/w);c.fillRect(-w,-w,w*2,w*2);c.restore();
   }
   }
  });
  material.map.mapping=THREE.EquirectangularReflectionMapping;result[night?'night':'day']=material.map;
 }
 return result;
}
