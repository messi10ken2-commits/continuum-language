// Segment against the actual rotated vehicle box. A truck passing between a
// walker and the camera must not turn the entire display into a bus sidewall.
// Width and length come from the same fleet poses that protect pedestrians.
export function clearCameraFraction(from,to,traffic,parked=null) {
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  let result=1;
  function check(v){
    const x=from.x-v.x,z=from.z-v.z;
    if(Math.abs(x)>15||Math.abs(z)>15)return;
    const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
    let enter=0,leave=result;
    const slab=(origin,delta,lo,hi)=>{
      if(Math.abs(delta)<1e-8)return origin>=lo&&origin<=hi;
      const u=(lo-origin)/delta,w=(hi-origin)/delta;
      enter=Math.max(enter,Math.min(u,w));leave=Math.min(leave,Math.max(u,w));
      return leave>=enter;
    };
    const w=(v.width??1.94)*.5+.24,l=(v.length??4.26)*.5+.24;
    if(!slab(x*c-z*s,dx*c-dz*s,-w,w)||!slab(x*s+z*c,dx*s+dz*c,-l,l))return;
    const h=v.kind==='bus'?4.32:v.kind==='tram'?3.78:1.67;
    const ground=v.y??0;
    if(!slab(from.y-ground,dy,-.1,h))return;
    result=Math.min(result,Math.max(.01,enter-.015));
  }
  for(const v of traffic)if(v.vehicle)check(v);
  if(parked&&!parked.driving)check(parked);
  return result;
}
