// City streets are built as a union of carriageway ribbons with a second,
// wider ribbon cut away at every intersecting road. No floating sidewalk over
// a T-junction, no overlapping raised road slabs, no asphalt over a river.
import {inFootprint,lotCorners,pointOn,segmentDistance} from './continuum-world-parcels.mjs';
const TAU=Math.PI*2;
const rect=(x,z,width,depth,turn=0)=>lotCorners({x,z,width,depth,turn});
const disk=(p,r,n=16)=>Array.from({length:n},(_,i)=>({
  x:p.x+r*Math.cos(i*TAU/n),z:p.z+r*Math.sin(i*TAU/n),
}));
function envelope(poly) {
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const p of poly){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);}
  return {x0,x1,z0,z1,poly};
}
const overlaps=(a,b)=>a.x0<b.x1-1e-6&&b.x0<a.x1-1e-6&&a.z0<b.z1-1e-6&&b.z0<a.z1-1e-6;
function cut(poly,from,to) {
  const inside=[],outside=[];
  const dx=to.x-from.x,dz=to.z-from.z;
  const side=p=>dx*(p.z-from.z)-dz*(p.x-from.x);
  let last=poly[poly.length-1],s=side(last);
  for(const p of poly){
    const d=side(p);
    if((s>0&&d<0)||(s<0&&d>0)){
      const t=s/(s-d),q={x:last.x+t*(p.x-last.x),z:last.z+t*(p.z-last.z)};
      inside.push(q);outside.push(q);
    }
    if(d>=0)inside.push(p);
    if(d<=0)outside.push(p);
    s=d;last=p;
  }
  return [inside,outside];
}
// Both inputs have positive winding in the x/z plane. The pieces are convex,
// so triangulation needs only a fan (no map server, GIS runtime or dependencies).
function minus(a,b) {
  if(!overlaps(a,b))return [a];
  let rest=a.poly;
  const pieces=[];
  for(let i=0;i<b.poly.length;i++){
    const [inside,outside]=cut(rest,b.poly[i],b.poly[(i+1)%b.poly.length]);
    if(inside.length<3)return [a];
    if(outside.length>=3)pieces.push(envelope(outside));
    rest=inside;
  }
  return pieces;
}
function subtract(p,blockers) {
  let pieces=[p];
  for(const q of blockers)if(overlaps(p,q)){
    pieces=pieces.flatMap(r=>minus(r,q));
    if(!pieces.length)break;
  }
  return pieces;
}
function ribbons(plan,extra) {
  const caps=new Map(),polys=[];
  for(const s of plan.segments){
    const radius=s.width/2+extra;
    polys.push(envelope(lotCorners({...s.box,width:2*radius})));
    for(const end of [s.a,s.b]){
      const k=end.x+':'+end.z;
      if(!caps.has(k)||caps.get(k).radius<radius)caps.set(k,{end,radius});
    }
  }
  for(const {end,radius} of caps.values())polys.push(envelope(disk(end,radius)));
  return polys;
}
function unite(patches,holes){
  const result=[];
  for(const p of patches){
    result.push(...subtract(p,holes).map(r=>r.poly));
    holes.push(p);
  }
  return result;
}
export function streetPatches(plan){
  const south=plan.district==='osaka'?24:34;
  const water=plan.water.map(p=>envelope(lotCorners(p.width>=174?{...p,width:258}:p)));
  const decks=plan.bridges.filter(p=>!p.core).map(p=>envelope(lotCorners(p)));
  const openWater=water.flatMap(q=>subtract(q,decks));
  const limits=[envelope(rect(0,south-50,300,100))];
  const base=[envelope(rect(0,139,258,210))];
  if(south===24)base.push(envelope(rect(0,29,52,10)));
  const asphalt=ribbons(plan,0),curb=ribbons(plan,.23),walks=ribbons(plan,plan.pavement);
  return {
    base:base.flatMap(p=>subtract(p,water)).map(q=>q.poly),
    asphalt:unite(asphalt,[...limits,...openWater]),
    curb:unite(curb,[...limits,...openWater,...asphalt]),
    walks:unite(walks,[...limits,...openWater,...curb]),
  };
}
function deckY(plan,p){
  for(const d of plan.bridges)if(!d.core&&inFootprint(d,p.x,p.z,.0001))return d.y;
  return 0;
}
// Roads crossing long decks split exactly at both banks. Use the same plane
// seal on ramp paint, curb and sidewalk so tires never cross a floating stripe.
function splitDeck(plan,polygon,emit) {
  let pieces=[envelope(polygon)];
  for(const deck of plan.bridges){
    if(deck.core)continue;
    const e=envelope(lotCorners(deck));
    const next=[];
    for(const p of pieces){
      if(!overlaps(p,e)){next.push(p);continue;}
      let inner=p.poly;
      for(let i=0;i<4&&inner.length>=3;i++) {
        const [yes,no]=cut(inner,e.poly[i],e.poly[(i+1)%4]);
        if(no.length>=3)next.push(envelope(no));
        inner=yes;
      }
      if(inner.length>=3)emit(inner,deck.y);
    }
    pieces=next;
  }
  for(const p of pieces)emit(p.poly,0);
}
function meshWriter(T,m,root,material,name,uvStep=4) {
  const positions=[],tex=[],faces=[];
  function vertex(p,y) {
    positions.push(p.x,y,p.z);tex.push(p.x/uvStep,-p.z/uvStep);
  }
  function patch(poly,y,skirt=false){
    const n=positions.length/3;
    for(const p of poly)vertex(p,y);
    for(let i=1;i<poly.length-1;i++)faces.push(n,n+i+1,n+i);
    if(skirt)for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],k=positions.length/3;
      vertex(a,y);vertex(a,y-.072);vertex(b,y);vertex(b,y-.072);
      faces.push(k,k+1,k+2,k+2,k+1,k+3);
    }
  }
  const flush=()=>{
    if(!faces.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    g.setIndex(faces);g.computeVertexNormals();
    const obj=m.custom(root,g,material);
    obj.name=name;obj.castShadow=false;
    obj.userData.worldBatch=false;
    obj.userData.walkSurface=false;
  };
  return {patch,flush};
}
function ribeiraCalçada(T,m){
 const tiled=m.canvasMaterial('ribeira-calcada-setts',(c,n)=>{
  c.fillStyle='#9a9387';c.fillRect(0,0,n,n);
  const cells=26,d=n/cells;
  const limestone=['#e7ddc5','#dcd3be','#eee4d1','#d6cbb5','#e0d9ca'];
  const basalt=['#535457','#5d5d57','#4f5151','#575a56','#62635e'];
  for(let z=0;z<cells;z++)for(let x=0;x<cells;x++){
   const diagonal=Math.min((x+z)%cells,(x-z+2*cells)%cells);
   const ridge=Math.abs(x-12.5)+Math.abs(z-12.5), dark=(diagonal===0||ridge>20);
   c.fillStyle=(dark?basalt:limestone)[(x*7+z*11+x*z)%5];
   const left=x*d,right=left+d,top=z*d,end=top+d;
   const inset=d*(.04+((x*13+z*7)%4)*.009);
   c.beginPath();c.moveTo(left+inset+1,top+inset);c.lineTo(right-inset,top+inset+1);
   c.lineTo(right-inset-1,end-inset);c.lineTo(left+inset,end-inset+1);c.fill();
  }
 },{roughness:.88});
 tiled.map.wrapS=tiled.map.wrapT=T.RepeatWrapping;
 return tiled;
}
export function makeStreetSurfaces(T,m,root,plan) {
  const pavement=plan.district==='lisboa'?0xf1e4c9:plan.district==='barcelona'?0xd3c3af:0xc4c2b9;
  const floor=meshWriter(T,m,root,m.surface('paving',1,0xbdb9ae),'Court paving',3.5);
  const road=meshWriter(T,m,root,m.surface('asphalt',1,0xc4c7c8),'Carriageways',6);
  const curb=meshWriter(T,m,root,m.surface('concrete',1,0xc3bfb2),'Kerb stones',1.6);
  const walks=meshWriter(T,m,root,plan.district==='lisboa'?ribeiraCalçada(T,m):m.surface('paving',1,pavement),'Pedestrian footways',2.5);
  const paint=meshWriter(T,m,root,m.surface('concrete',1,0xfff9df),'Street paint',1.5);
  const yellow=meshWriter(T,m,root,m.surface('concrete',1,0xfcc66b),'Lane separation',1.3);
  const drain=meshWriter(T,m,root,m.surface('metal',1,0x54595a),'Drain grates and access covers',1);
  const cycle=plan.cycleway&&meshWriter(T,m,root,m.surface('concrete',1,0xbb5142),'Paulista red cycleway',2.5);
  const patches=streetPatches(plan);
  for(const p of patches.base)floor.patch(p,.005);
  for(const p of patches.asphalt)splitDeck(plan,p,(q,h)=>road.patch(q,h?h+.003:.022));
  for(const [writer,polys] of [[curb,patches.curb],[walks,patches.walks]])
    for(const p of polys)splitDeck(plan,p,(q,h)=>writer.patch(q,h?h+.045:.075,true));
  const lane=plan.district==='new-york'||plan.district==='sao-paulo'?yellow:paint;
  for(const s of plan.segments) {
    const width=s.width;
    // Keep joint paint out of intersections; it resumes on the other side.
    const setback=p=>plan.junctions.some(j=>Math.hypot(p.x-j.x,p.z-j.z)<Math.max(8,j.arms[0].s.width/2+5))||
      plan.crossings.some(j=>Math.hypot(p.x-j.x,p.z-j.z)<2.8);
    const stroke=(writer,t,side,w,d,y=.004)=>{
      const p=pointOn(s,t,side);
      if(p.z<(plan.district==='osaka'?24:34)+d/2 || setback(p))return;
      if(s!==undefined&&side && plan.segments.some(q=>q.id!==s.id&&segmentDistance(q,p.x,p.z)<q.width/2+.48))return;
      const h=deckY(plan,p);
      writer.patch(rect(p.x,p.z,w,d,s.box.turn),h?h+.003+y:.022+y);
    };
    if(cycle&&s.id===plan.cycleway.roadId){
      const w=plan.cycleway.width;
      // One near-continuous red bidirectional strip, broken correctly at zebra
      // crossings/junctions. Paint geometry doesn't create a curb or collision.
      for(let t=.75;t<s.length-.75;t+=1.5){
        stroke(cycle,t,0,w,1.499,.005);
        for(const side of [-1,1])stroke(paint,t,side*(w*.5-.11),.055,1.499,.006);
        if(Math.round((t-.75)/1.5)%4===0)stroke(yellow,t,0,.075,1.22,.006);
      }
    }else if(width>=6.5)for(let i=2;i<s.length-1;i+=5.35){
      if(lane===yellow&&width>=10) {
        stroke(lane,i,-.105,.085,2.95);stroke(lane,i,.105,.085,2.95);
      }else stroke(lane,i,0,.115,2.65);
    }
    if(width>=7.5)for(let i=1.35;i<s.length-1.3;i+=2.7)for(const side of [-1,1]){
      stroke(paint,i,side*(width/2-.31),.082,2.68);
    }
    if(s.length>14){
      const p=pointOn(s,s.length*.41,width*.3);
      if(!deckY(plan,p)&&!setback(p))drain.patch(disk(p,.28,12),.0245);
      for(const side of [-1,1]){
        const q=pointOn(s,s.length*.53,side*(width/2-.16));
        if(!deckY(plan,q)&&!setback(q))drain.patch(rect(q.x,q.z,.21,.55,s.box.turn),.025);
      }
    }
  }
  const stripe=(x,z,width,turn,length)=>{
    const n=Math.floor(width/.82),c=Math.cos(turn),s=Math.sin(turn);
    for(let i=0;i<n;i++) {
      const f=(i-(n-1)*.5)*.82;
      const q={x:x+c*f,z:z-s*f};
      const h=deckY(plan,q);
      paint.patch(rect(q.x,q.z,.43,length,turn),h?h+.008:.027);
    }
  };
  for(const p of plan.crossings)stripe(p.x,p.z,p.width-.4,p.turn,2.7);
  if(plan.district==='tokyo') {
    // Two pedestrian diagonals at the heart of the Shibuya-inspired crossing.
    for(const turn of [Math.PI/4,-Math.PI/4])stripe(0,120,14.1,turn,2.12);
  }
  for(const writer of [floor,road,curb,walks,paint,yellow,drain,cycle])writer?.flush();
}
