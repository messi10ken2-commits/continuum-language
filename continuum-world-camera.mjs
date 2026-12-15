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

// Keep a straight perspective projection on both a narrow phone and a wide
// desktop. At 16:9 this is 98° across; in portrait cap the *vertical* angle
// rather than stretching a full landscape field through the phone.
export function bodyFieldOfView(aspect) {
  const landscape=2*Math.atan(Math.tan(49*Math.PI/180)/Math.max(.01,aspect))*180/Math.PI;
  return Math.min(84,landscape);
}

export function worldCameraMode(settings,driving) {
  if(settings.talking)return 'conversation';
  if(driving)return 'chase';
  return settings.bodyCamera===true?'body':'follow';
}

// Body height follows the walkable point, never a reaching shoe, the orbit's
// swept arm or the GLB's head. No horizontal inertia, roll, FOV kick or noise.
// The only gait is a 6 mm vertical shift per stride; it stops with the player.
export function makeBodyRig() {
  let floor,phase=0;
  return {
    reset(){floor=undefined;phase=0;},
    pose(eye,target,position,ground,yaw,pitch,speed,dt,reduced){
      if(floor===undefined||reduced)floor=ground;
      else floor=ground+Math.min(.065,Math.max(-.065,(floor-ground)*Math.exp(-dt/.055)));
      const moving=!reduced&&speed>.05;
      if(moving)phase=(phase+dt*speed*2*Math.PI/1.68)%(2*Math.PI);
      const sway=moving?.006*Math.sin(phase)*Math.min(1,speed/1.4):0;
      const y=floor+1.58+sway,h=Math.cos(pitch);
      eye.set(position.x,y,position.z);
      target.set(position.x-Math.sin(yaw)*h,y-Math.sin(pitch),position.z-Math.cos(yaw)*h);
    },
  };
}
