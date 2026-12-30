// Equirectangular low and high cloud layers. Generated once, composited onto
// the existing day map only. Periodic in azimuth to cross the panorama seam.
import {worldRandom} from './continuum-world-materials.mjs';
export function scatterSky(c,n,id){
 if(typeof document==='undefined'||!c.canvas?.width)return;
 const texture=document.createElement('canvas');
 texture.width=768;texture.height=176;
 const ctx=texture.getContext('2d');
 const data=ctx?.createImageData?.(texture.width,texture.height);
 if(!data?.data)return;
 const random=worldRandom(57+Array.from(id).reduce((a,v)=>a+v.charCodeAt(0),0)*1343);
 const ranks=new Float32Array(256*128);
 for(let i=0;i<ranks.length;i++)ranks[i]=random();
 const smooth=f=>f*f*(3-2*f);
 function value(s,t,scale){
  const x=s*scale,y=t*scale;
  const u=Math.floor(x),v=Math.floor(y),dx=smooth(x-u),dy=smooth(y-v);
  const a=u&(scale-1),b=(u+1)&(scale-1),j=(v&127)*256,k=((v+1)&127)*256;
  return (ranks[j+a]*(1-dx)+ranks[j+b]*dx)*(1-dy)+(ranks[k+a]*(1-dx)+ranks[k+b]*dx)*dy;
 }
 const d=data.data,bias=id==='london'?.33:id==='sao-paulo'?.41:id==='madrid'?.554:.475;
 const saturate=x=>Math.max(0,Math.min(1,x));
 for(let y=0;y<texture.height;y++){
   const v=y/texture.height;
   const lower=smooth(saturate((1-v)*5.4)),upper=smooth(saturate(v*6));
   for(let x=0;x<texture.width;x++){
    const u=x/texture.width,t=.12*v+.085*v**3+.032*v**9;
    const a=value(u,t,16),b=value(u,t*1.32,32),f=value(u,t*1.6,64);
    const density=.36*a+.26*b+.2*f+.13*value(u,t*2,128)+.05*value(u,t*2.3,256);
    const k=4*(y*texture.width+x),shade=Math.max(0,(.49-b)*.24+(.5-f)*.13);
    d[k]=252-256*shade;d[k+1]=252-208*shade;d[k+2]=251-151*shade;
    d[k+3]=192*lower*upper*smooth(saturate((density-bias)*4.6));
   }
 }
 ctx.putImageData(data,0,0);
 c.drawImage(texture,0,.114*n,n,.386*n);texture.width=texture.height=1;
}
