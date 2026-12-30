// The legacy station forecourt has a through street only in these cities.
// A small local taxi joins it to the widened southern approach; the turns
// stay short of the rotary island and the first transverse service lanes.
const stations={
  tokyo:{north:-8.15,south:43,side:1,paint:'#203343'},
  'new-york':{north:-8.15,south:38,side:-1,paint:'#e9a91f'},
  'sao-paulo':{north:-8.15,south:45.35,side:-1,paint:'#f5f3e6'},
};
export const hasStationStreet=plan=>Object.hasOwn(stations,plan?.district);
export const stationBay=Object.freeze({x:-5.03,z:18.4,yaw:Math.PI+.076});
export function stationDrive(plan,p,r){
  if(p.z>=34+r)return true;
  if(Math.abs(p.z)<=3.8-r&&Math.abs(p.x)<=34-r)return true;
  if(p.z>=-13+r&&Math.abs(p.x)<=4-r)return true;
  if(p.z<10+r||Math.abs(p.x)>=8.5-r)return false;
  // The parking apron and shoulders remain usable; exclude the physical
  // streetlights, hydrant and planters instead of blocking both sidewalks.
  const pole=plan.district==='tokyo'?6.4:6;
  if(Math.hypot(Math.abs(p.x)-pole,p.z-27)<r+.14)return false;
  if(plan.district==='new-york'&&Math.hypot(p.x+7,p.z-10)<r+.38)return false;
  if(plan.district==='sao-paulo'&&Math.abs(p.x-6)<.8+r&&
    [8,19,29].some(z=>Math.abs(p.z-z)<1.6+r))return false;
  if(plan.district==='tokyo'&&Math.hypot(p.x-8,p.z-27)<r+.44)return false;
  return true;
}
export function stationRoute(plan){
  if(!hasStationStreet(plan))return;
  const {north,south,side,paint}=stations[plan.district];
  const radius=2.365,arc=Math.PI*radius,straight=south-north,length=2*(straight+arc);
  return {length,paint,width:1.74,depth:3.66,stops:[],at(d){
    const t=(d%length+length)%length;
    if(t<straight)return {x:side*radius,z:north+t,yaw:Math.PI,curve:0};
    if(t<straight+arc){
      const a=(t-straight)/radius;
      return {x:side*radius*Math.cos(a),z:south+radius*Math.sin(a),
        yaw:Math.atan2(side*Math.sin(a),-Math.cos(a)),curve:1/radius};
    }
    if(t<2*straight+arc)return {x:-side*radius,z:south-(t-straight-arc),yaw:0,curve:0};
    const a=(t-2*straight-arc)/radius;
    return {x:-side*radius*Math.cos(a),z:north-radius*Math.sin(a),
      yaw:Math.atan2(-side*Math.sin(a),Math.cos(a)),curve:1/radius};
  }};
}

// A continuous drop kerb at the entrance, not an obstacle on the carriageway.
// Retain a 2.7 m pedestrian route to the shops beyond the western bay edge.
export function markStationBay(m,root,plan){
  if(!hasStationStreet(plan))return;
  const slab=m.surface('asphalt',[1,4],0x615f5e);
  const base=.026;
  const box=(mat,x,y,z,w,h,d)=>{
    const part=m.shape(root,'box',mat,[x,y,z],[w,h,d]);
    part.castShadow=false;
    return part;
  };
  box(slab,-5.235,base-.024,18.4,2.53,.048,8.8);
  const paint=0xe3ddc5;
  for(const z of [15.1,21.7])box(paint,-5.23,base+.003,z,2.35,.006,.083);
  box(paint,-6.4,base+.003,18.4,.083,.006,6.62);
  for(let z=15.5;z<21.6;z+=.9)box(paint,-4.03,base+.003,z,.084,.006,.48);
}

export function dressTaxi(m,body,district){
  body.name=district+' · station taxi';
  body.scale.set(.93,.96,.864);
  const block=(color,x,y,z,w,h,d)=>{
    const o=m.shape(body,'box',color,[x,y,z],[w,h,d]);
    o.castShadow=false;
    return o;
  };
  const cream=0xf6e6b6,ink=0x283337;
  const light=m.special('local-taxi-glow',{color:0xeed285,emissive:0xffd273,emissiveIntensity:.4});
  light.userData.tokyoNight={day:.4,night:1.5};
  block(ink,0,1.535,.02,.675,.048,.285);
  block(light,0,1.647,.02,.596,.191,.222);
  for(const side of [-1,1]){
    const stripe=district==='tokyo'?cream:district==='sao-paulo'?0x44779c:ink;
    block(stripe,side*.89,.818,0,.022,.105,2.18);
    for(let i=-2;i<=2;i++)block(i%2?cream:ink,side*.908,.816,i*.122,.018,.102,.118);
  }
  m.batch(body);
}
