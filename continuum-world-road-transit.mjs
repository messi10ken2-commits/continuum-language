// All distances in metres. A route is a closed, directed lane *on* cityPlan's
// street centreline, not a second set of hand-tuned per-city coordinates.
// The signed normal (-dz, dx) points right in our east / south XZ plane.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mod=(d,l)=>(d%l+l)%l;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=([x,z])=>({x,z});
const leftHand=new Set(['tokyo','osaka','london']);
function segment(a,b,width){
  const length=distance(a,b),tx=(b.x-a.x)/length,tz=(b.z-a.z)/length;
  if(!Number.isFinite(length)||length<.01)throw new Error('Degenerate transit link');
  return {a,b,length,tx,tz,width};
}
function separation(p,s){
  const x=p.x-s.a.x,z=p.z-s.a.z;
  const t=clamp(x*s.tx+z*s.tz,0,s.length);
  return Math.hypot(x-t*s.tx,z-t*s.tz);
}
function roadSegments(plan){
  return plan.segments||plan.roads.flatMap(road=>road.points.slice(1)
    .map((v,i)=>segment(point(road.points[i]),point(v),road.width)));
}
function drawLane(plan,direction,streets){
  const nodes=plan.loop.map(point);
  if(nodes.length<3)throw new Error('A transit loop needs at least three junctions');
  if(direction<0)nodes.reverse();
  const side=leftHand.has(plan.district)?-1:1;
  const spans=nodes.map((a,i)=>{
    const b=nodes[(i+1)%nodes.length], s=segment(a,b);
    // A loop can pass several collinear junctions in a single link. Match the
    // travelled street rather than a wide arterial crossing it at the midpoint.
    const widths=[];
    for(const t of [.21,.5,.79]){
      const p={x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)};
      const street=streets.find(r=>Math.abs(r.tx*s.tx+r.tz*s.tz)>.995&&separation(p,r)<.2);
      if(!street)throw new Error('Transit link is not on a street: '+[plan.district,a.x,a.z,b.x,b.z]);
      widths.push(street.width);
    }
    s.width=Math.min(...widths);
    return s;
  });
  const turns=nodes.map((p,i)=>{
    const a=spans[(i+spans.length-1)%spans.length], b=spans[i];
    const turn=Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz);
    const sign=Math.sign(turn),tan=Math.tan(Math.abs(turn)/2);
    const cut=Math.min(6.4*tan,.43*a.length,.43*b.length);
    const radius=tan>1e-5?cut/tan:6.4;
    const width=Math.min(a.width,b.width);
    const offset=side*Math.min(2.50,width*.221,sign===side?Math.max(.6,radius-1.7):Infinity);
    return {p,a,b,turn,cut,radius,sign,width,offset};
  });
  const points=[];
  function push(x,z,tx,tz,width,offset,curve){
    const p={x:x-tz*offset,z:z+tx*offset,tx,tz,width,offset,curve};
    if(!points.length||distance(points.at(-1),p)>.00001)points.push(p);
  }
  for(const [i,v] of turns.entries()){
    const {p,a,b,turn,sign,radius,cut,offset,width}=v;
    const next=turns[(i+1)%turns.length];
    if(Math.abs(turn)>.0001){
      // Exact circular centreline fillet; concentric lane offsets keep both
      // directions separated through corners and preserve heading at the seam.
      const cx=p.x-a.tx*cut-a.tz*radius*sign,cz=p.z-a.tz*cut+a.tx*radius*sign;
      const n=Math.ceil(Math.abs(turn)/.075);
      for(let k=0;k<=n;k++){
        const theta=k*turn/n,c=Math.cos(theta),s=Math.sin(theta);
        const tx=a.tx*c-a.tz*s,tz=a.tz*c+a.tx*s;
        push(cx+tz*radius*sign,cz-tx*radius*sign,tx,tz,width,offset,1/Math.max(1,radius-sign*offset));
      }
    }
    // Pull towards the boarding side on long straight links. A quarter-
    // width offset through the whole street could leave a three-metre gap
    // to the kerb and intrude onto the median cycle track on Paulista.
    // With a short link and no room for a safe return, change width once
    // instead. Eased tangents keep the turns continuous at both ends.
    const length=b.length-cut-next.cut,n=Math.ceil(length/.94);
    const ramp=Math.min(12,length/2),allowance=ramp*ramp/(6*7.5);
    const low=Math.max(Math.abs(offset),Math.abs(next.offset))-allowance;
    const high=Math.min(Math.abs(offset),Math.abs(next.offset))+allowance;
    const kerb=b.width>=12?2.12:1.96;
    const target=high>low&&(direction>0||b.width>=13)
      ?side*clamp(Math.max(1.45,b.width/2-kerb),low,high):null;
    for(let k=0;k<n;k++){
      const along=length*k/n,d=cut+along,x=p.x+b.tx*d,z=p.z+b.tz*d;
      const entry=target===null||along<length/2,base=entry?offset:next.offset;
      const run=target===null?length:ramp,delta=(target??next.offset)-base;
      const t=Math.min(1,(entry?along:length-along)/run);
      const lateral=base+delta*t*t*(3-2*t);
      push(x,z,b.tx,b.tz,b.width,lateral,0);
      if(k>0&&t<1){
        const slope=delta*6*t*(1-t)*(entry?1:-1)/run,h=Math.hypot(1,slope);
        const q=points.at(-1);
        q.tx=(b.tx-b.tz*slope)/h;
        q.tz=(b.tz+b.tx*slope)/h;
        q.slope=slope;
        q.bend=Math.abs(delta*6*(1-2*t)/(run*run*h*h*h));
      }
    }
  }
  let length=0;
  for(const [i,p] of points.entries()){
    p.d=length;
    length+=distance(p,points[(i+1)%points.length]);
  }
  return {length,points,side};
}
function stationSites(plan,route,streets){
  const {length,points,side}=route;
  const objects=[...(plan.obstructions||[...(plan.blocks||[]),...(plan.exclusions||[])]),...(plan.landmarks||[]),
    ...(plan.bridges||[]),...(plan.water||[])];
  const candidates=[];
  for(const p of points){
    if(p.curve||Math.abs(p.slope||0)>.041||route.at(p.d-6).turn||route.at(p.d+6).turn)continue;
    const curb=side*(p.width/2+1.18)-p.offset;
    const x=p.x-p.tz*curb,z=p.z+p.tx*curb;
    if(objects.some(o=>{
      const c=Math.cos(o.turn||0),s=Math.sin(o.turn||0),u=x-o.x,v=z-o.z;
      const margin=o.kind==='light'||o.kind==='tree'?2.1:.85;
      return Math.abs(u*c-v*s)<=o.width/2+margin&&Math.abs(u*s+v*c)<=o.depth/2+margin;
    }))continue;
    if(plan.crossings?.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<7.2))continue;
    if(streets.some(s=>separation({x,z},s)<s.width/2+.7||
        (Math.abs(p.tx*s.tx+p.tz*s.tz)<.985&&separation(p,s)<s.width/2+5)))continue;
    candidates.push({x,z,laneX:p.x,laneZ:p.z,yaw:Math.atan2(-p.tx,-p.tz),d:p.d,side:side>0?'right':'left'});
  }
  const stops=[],count=clamp(Math.round(length/108),3,6);
  for(let i=0;i<count;i++){
    const target=(i+.45)*length/count;
    const candidatesByDistance=candidates.filter(c=>stops.every(s=>Math.min(Math.abs(c.d-s.d),length-Math.abs(c.d-s.d))>45));
    candidatesByDistance.sort((a,b)=>Math.abs(a.d-target)-Math.abs(b.d-target));
    if(candidatesByDistance.length)stops.push(candidatesByDistance[0]);
  }
  return stops.sort((a,b)=>a.d-b.d);
}
// One clock drives the physical signal lenses, transit and pedestrian starts.
// Three or four seconds of all-red separate movements; diagonal walkers have
// their own protected phase, followed by a two-second clearance interval.
export function tokyoCrossing(seconds){
  const t=mod(seconds,60);
  return {
    ns:t<14?'green':t<17?'amber':'red',
    ew:t<20||t>=37?'red':t<34?'green':'amber',
    walk:t>=41&&t<58,
    remaining:[14,17,20,34,37,41,58,60].find(end=>end>t)-t,
  };
}
function signalLine(plan,route,direction){
  if(plan.district!=='tokyo'||!plan.crossings)return;
  const axis=direction===1?'ns':'ew',forward=axis==='ns'?'z':'x';
  const crossing=plan.crossings.find(q=>axis==='ns'
    ? Math.abs(q.x)<.1&&q.z<120&&q.z>108
    : Math.abs(q.z-120)<.1&&q.x<0&&q.x> -12);
  if(!crossing)return;
  const line=crossing[forward]-2.75;
  for(const [i,a] of route.points.entries()){
    const b=route.points[(i+1)%route.points.length];
    if(a[forward]>line||b[forward]<=line||distance(a,crossing)>9)continue;
    const t=(line-a[forward])/(b[forward]-a[forward]);
    return {axis,d:a.d+t*distance(a,b)};
  }
}
export function compileRoadLoop(plan,direction=1){
  const streets=roadSegments(plan);
  const route=drawLane(plan,direction,streets);
  const {length,points}=route;
  route.at=distance=>{
    const d=mod(distance,length);
    let lo=0,hi=points.length;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(points[mid].d<=d)lo=mid;else hi=mid;}
    const a=points[lo],b=points[hi%points.length],t=(d-a.d)/((hi===points.length?length:b.d)-a.d);
    const turn=a.curve+(b.curve-a.curve)*t;
    return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,
      yaw:Math.atan2(-(a.tx+(b.tx-a.tx)*t),-(a.tz+(b.tz-a.tz)*t)),
      turn,curve:Math.max(turn,(a.bend||0)*(1-t)+(b.bend||0)*t)};
  };
  route.stops=direction===1?stationSites(plan,route,streets):[];
  route.signal=signalLine(plan,route,direction);
  return route;
}

// Distance accumulates only after the actual swept pose is accepted. Neither a
// blocked lane nor a background-tab pause can skip a stop or reset a vehicle.
export function roadDriver(route,{kind='car',start=0,cruise=6,width=1.94,length=4.26}={}){
  let distance=mod(start,route.length),speed=0,hold=0;
  const stopList=kind==='car'?[]:route.stops;
  let index=stopList.findIndex(s=>s.d>=distance);
  if(index<0)index=0;
  const state={vehicle:true,kind,width,length,radius:Math.hypot(width,length)/2,
    speed:0,dwell:0,lap:0,d:distance,...route.at(distance)};
  const decel=3.45;
  return {route,state,advance(seconds,blocked,time){
    const dt=clamp(seconds,0,.1);
    if(!dt)return 0;
    if(hold>0){state.dwell=hold=Math.max(0,hold-dt);return 0;}
    const untilStop=stopList.length?mod(stopList[index].d-distance,route.length):Infinity;
    let remaining=untilStop;
    if(route.signal&&Number.isFinite(time)){
      const phase=tokyoCrossing(time);
      const gate=route.signal.d-length/2;
      let gap=mod(gate-distance,route.length);
      if(gap>route.length-.00001)gap=0;
      if(phase[route.signal.axis]!=='green'||(phase.remaining<1.2&&gap>speed*phase.remaining)){
        remaining=Math.min(remaining,gap);
      }
    }
    // Slow into bends, queues and signed passenger stops instead of jumping
    // straight from cruise speed to a complete stop mid-block.
    let limit=Math.min(cruise,Math.sqrt(2*decel*remaining));
    for(const look of [0,1.2,2.5,4.2,6.8,10]){
      const p=look?route.at(distance+look):state;
      if(p.curve>.01)limit=Math.min(limit,Math.sqrt(2.6/p.curve+2*decel*look));
      if(look&&blocked(p)){
        limit=Math.min(limit,Math.sqrt(2*decel*Math.max(0,look-1.55)));
        break;
      }
    }
    speed+=clamp(limit-speed,-4.5*dt,2.35*dt);
    const step=Math.min(remaining,speed*dt),next=route.at(distance+step);
    if(blocked(next)){state.speed=speed=0;return 0;}
    if(distance+step>=route.length)state.lap++;
    distance=mod(distance+step,route.length);
    if(remaining<=step+.00001){
      speed=0;
      if(untilStop<=step+.00001){hold=3.2;index=(index+1)%stopList.length;}
    }
    state.speed=speed;state.dwell=hold;state.d=distance;
    Object.assign(state,next);
    return step;
  }};
}
