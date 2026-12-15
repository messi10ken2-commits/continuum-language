import * as THREE from 'three';
import {worldRandom} from './continuum-world-materials.mjs';
// Zenith, low sky, haze (also the fog colour), sunlight, skylight, ground bounce.
// The district changes the air, not just the windows. Warm directional light is
// balanced by cool shade. Equal day/night settings still mean equal local time.
const air={
 tokyo:      ['#325f91','#87b2d5','#cbd6dd',0xffe2bf,0xc1e0ff,0xb9a291],
 osaka:      ['#37688d','#9abcd6','#d6dadd',0xffd6ac,0xc6def1,0xb79786],
 'new-york': ['#305e95','#7fafd9','#cddce0',0xffebce,0xc9e3fc,0xb8a595],
 london:     ['#536d88','#a6bfd4','#d9dfdf',0xffefdc,0xc9def4,0xb2aba2],
 madrid:     ['#265e9b','#73b0df','#e1ddd5',0xffdfa9,0xc7e0f6,0xc6a680],
 barcelona:  ['#2562a0','#77b7df','#d9e1de',0xffe1ae,0xc2e2f8,0xbda88d],
 'sao-paulo':['#355d8e','#91b1ca','#cfd9df',0xffe7bc,0xc1e0ef,0xa5a28b],
 lisboa:     ['#2c649b','#79b6db','#d9dfdb',0xffe4b8,0xc0dff5,0xc8ae92],
};
export function cityAir(district){
 const [zenith,low,horizon,sun,fill,ground]=air[district]||air.tokyo;
 return {zenith,low,horizon,sun,fill,ground};
}
// Scene-owned static panoramas: no network request, video or per-frame canvas work.
export function makeCitySkyBackdrops(meshes,district=""){
 const {zenith,low,horizon}=cityAir(district);
 const result={};
 for(const night of[false,true]){
  const material=meshes.canvasMaterial('city-sky-'+night+(!night&&district?'-'+district:''),(c,n)=>{
   const g=c.createLinearGradient(0,0,0,n);
   const keyframes=night?[[0,'#070f21'],[.35,'#142439'],[.5,'#293c4a'],[1,'#28323a']]
     :[[0,zenith],[.30,low],[.43,low],[.505,horizon],[1,'#b7c3c5']];
   for(const[p,color]of keyframes)g.addColorStop(p,color);
   c.fillStyle=g;c.fillRect(0,0,n,n);const random=worldRandom(832+Object.keys(air).indexOf(district)*1171);
   if(night){for(let i=0;i<90;i++){c.fillStyle='#e4edf3'+(i%3?'50':'80');c.fillRect(random()*n,random()*n*.34,1,1);}}
   else {
    if(air[district]){
     // Sun azimuth/elevation from the directional light. Wrap the halo across u=0.
     const u=.5+Math.atan2(18,-25)/(2*Math.PI), v=.5-Math.atan2(district==="osaka"?27:23,Math.hypot(25,18))/Math.PI;
     for(const offset of [0,-1]){
      c.save();c.translate((u+offset)*n,v*n);c.scale(.62,1);
      const r=.31*n, haze=c.createRadialGradient(0,0,0,0,0,r);
      haze.addColorStop(0,'#fffce4');haze.addColorStop(.06,'#fff0bfe0');
      haze.addColorStop(.43,'#ffd4a76c');haze.addColorStop(1,'#ffc19800');
      c.fillStyle=haze;c.fillRect(-r,-r,r*2,r*2);c.restore();
     }
    }
    // Soft haze near the skyline and layered cloud banks share the sky map.
    for(let i=0;i<(district==="london"?38:district==="madrid"?10:21);i++){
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
