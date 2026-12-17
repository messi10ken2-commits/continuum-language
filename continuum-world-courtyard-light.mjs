// Lightweight sky-view and sun-occlusion field. Built once from the same
// rotated parcels as navigation. Its only output is per-vertex RGB in the
// existing architecture stream. No extra texture, fragment work or frame cost.
// One metre cells over the playable district. Never shade a skywell as a slab.
const width=192,height=204,minX=-96,minZ=16;
export function courtyardLight(plan){
 const field=new Uint8Array(width*height);
 for(const p of [...plan.lots,...plan.courts,...plan.blocks]){
  if(p.open||p.kind==='illa'||p.kind==='market-viaduct')continue;
  const a=p.width*.5,b=p.depth*.5,r=Math.ceil(Math.hypot(a,b));
  const c=Math.cos(p.turn||0),s=Math.sin(p.turn||0),h=Math.round(p.height);
  for(let z=Math.max(0,Math.floor(p.z-minZ-r));z<height&&z<=p.z-minZ+r;z++){
    const dz=z+minZ-p.z;
    for(let x=Math.max(0,Math.floor(p.x-minX-r));x<width&&x<=p.x-minX+r;x++){
      const dx=x+minX-p.x;
      if(Math.abs(dx*c-dz*s)<a&&Math.abs(dx*s+dz*c)<b)
        field[z*width+x]=Math.max(field[z*width+x],h);
    }
  }
 }
 const skyline=new Uint8Array(field.length),backdrop=new Uint8Array(field.length);
 const rise=(plan.district==='osaka'?27:23)/25;
 // Incident sunlight is from (-25,+18), matching the actual key light.
 // Neighbouring rooflines also dim the blue ambient bounce in deep courtyards.
 for(let z=0;z<height;z++)for(let x=0;x<width;x++){
  const i=z*width+x;
  let sun=0,cover=0;
  for(let dx=1;dx<=Math.min(x,48);dx++){
   const zz=z+Math.round(dx*.72);if(zz>=height)break;
   const other=field[zz*width+x-dx]-dx*rise;
   if(other>sun)sun=other;
  }
  for(let r=3;r<16;r+=4){
   const w=x>=r?field[i-r]:0,e=x+r<width?field[i+r]:0;
   const n=z>=r?field[i-r*width]:0,s=z+r<height?field[i+r*width]:0;
   cover=Math.max(cover,(w+e+n+s)*.47-r*.46);
  }
  skyline[i]=Math.min(255,Math.round(sun));backdrop[i]=Math.min(255,Math.round(cover));
 }
 return function exposure(x,y,z){
  const ax=Math.round(x)-minX,az=Math.round(z)-minZ;
  if(ax<0||ax>=width||az<0||az>=height)return 1;
  const i=ax+az*width;
  const occluded=Math.min(1,Math.max(0,(skyline[i]-y+1.2)/4.3));
  const canyon=Math.min(1,Math.max(0,(backdrop[i]-y)/15));
  return 1.14-.32*occluded-.135*canyon;
 };
}
