import * as THREE from 'three';
import {worldRandom} from './continuum-world-materials.mjs';
import {cityPlan} from './continuum-world-layout.mjs';

const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
function hull(points){
 points.sort((a,b)=>a.x-b.x||a.z-b.z);
 const half=ps=>{
  const result=[];
  for(const p of ps){
   while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=0)result.pop();
   result.push(p);
  }
  return result.slice(0,-1);
 };
 return [...half(points),...half([...points].reverse())];
}

function clip(poly,axis,edge,sign){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  const sa=(a[axis]-edge)*sign,sb=(b[axis]-edge)*sign;
  if(sa>=0)out.push(a);
  if((sa<0)!==(sb<0)){
   const t=sa/(sa-sb);
   out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  }
 }
 return out;
}

// Direction matches the world sun at (-25,23,18) in Tokyo and (-25,27,18) in Osaka. Shorter effective
// heights avoid piling shadows from three closely spaced stylized towers.
export function japanShadeFootprints(osaka,profile,plan){
 const sunY=osaka?27:23;
 const full=!!plan;
 if(!osaka&&!plan)plan=cityPlan('ja','outdoors');
 const legacy=osaka?[-1,1].flatMap(side=>[-17,-5,16].map(z=>({
  x:side*15,z,width:8,depth:7,height:9,bank:side
 }))):[];
 // A geometric shadow must originate at the rendered footprint, including
 // rotated frontage and the open space at bridgeheads, not the former grid.
 const lots=plan?[
  ...(osaka?legacy:[]),
  ...[...plan.lots,...(full?plan.courts||[]:[]),...(plan.blocks||[]).filter(b=>!b.open&&!b.auto)].map(p=>({
   ...p,bank:osaka?Math.sign(p.x):undefined,
  })),
 ]:legacy;
 if(profile?.core)lots.push(...profile.core);
 return lots.map(p=>{
  const points=[],c=Math.cos(p.turn||0),s=Math.sin(p.turn||0);
  for(const dx of [-p.width/2,p.width/2])for(const dz of [-p.depth/2,p.depth/2])
   for(const h of [0,p.height])points.push({x:p.x+c*dx+s*dz+h*25/sunY,z:p.z-s*dx+c*dz-h*18/sunY});
  return {bank:p.bank,points:hull(points),x:p.x,z:p.z,castHeight:p.height};
 });
}

// Keep horizontal shadows on their originating shore. These canals span
// the entire axis, including the view beyond the playable boundary.
function shore(p,source,osaka,plan){
 if(osaka)return clip(p,'x',(Math.sign(source.x)||1)*4.9,Math.sign(source.x)||1);
 for(const q of plan?.water||[]){
  const axis=q.width>q.depth?'z':'x',half=(axis==='z'?q.depth:q.width)/2;
  const bank=Math.sign(source[axis]-q[axis]);
  if(!bank)return [];
  p=clip(p,axis,q[axis]+bank*(half+.025),bank);
 }
 return p;
}

// Static penumbrae and tree crowns use one merged vertex stream. The tint
// vanishes at night, and is lighter when a local hardware shadow is available.
export function createJapanDayShade(osaka,profile,plan){
 const positions=[],colors=[];
 const vertex=(p,a)=>{
  // The real kerb and sidewalk are at .075; the old layer at .053 was
  // entirely underneath the pedestrian crossing points and broad footways.
  positions.push(p.x,plan ? .082 : .053,p.z);colors.push(1,1,1,a);
 };
 const triangle=(a,aa,b,ba,c,ca)=>{vertex(a,aa);vertex(b,ba);vertex(c,ca);};
 const alpha=osaka?.215:.255;
 for(const source of japanShadeFootprints(osaka,profile,plan)){
  const {points}=source;
  const inner=shore(points,source,osaka,plan);
  if(inner.length<3)continue;
  const mx=inner.reduce((n,p)=>n+p.x,0)/inner.length,mz=inner.reduce((n,p)=>n+p.z,0)/inner.length;
  const penumbra=.024+Math.min(1,source.castHeight/26)*.034;
  const outer=inner.map(({x,z})=>({x:x+(x-mx)*penumbra,z:z+(z-mz)*penumbra}));
  for(let i=1;i+1<inner.length;i++)triangle(inner[0],alpha,inner[i],alpha,inner[i+1],alpha);
  for(let i=0;i<inner.length;i++){
   const j=(i+1)%inner.length;
   // Clipping each fringe wedge is cheap, and keeps the mesh out of water
   // even where a shadow abuts one angled corner at the edge of a quay.
   for(const tri of [[inner[i],outer[i],outer[j]],[inner[i],outer[j],inner[j]]]){
    const q=shore(tri,source,osaka,plan),opacity=p=>p===inner[i]||p===inner[j]?alpha:0;
    for(let k=1;k+1<q.length;k++)triangle(q[0],opacity(q[0]),q[k],opacity(q[k]),q[k+1],opacity(q[k+1]));
   }
  }
 }
 if(plan)for(const t of plan.furniture){
  if(t.kind!=='tree')continue;
  const rng=worldRandom(t.seed),sunY=osaka?27:23;
  const angle=rng()*Math.PI*2;
  const height=t.grove?6.65+t.crown/3.22*.97+rng()*.9:5.6+1.95*angle/(Math.PI*2);
  const radius=t.grove?t.crown:1.01+1.24*rng();
  const dx=height*25/sunY,dz=-height*18/sunY;
  const root={x:t.x,z:t.z},centre={x:t.x+dx,z:t.z+dz};
  const radial=(theta,r)=>({x:centre.x+Math.cos(theta)*r*1.34,z:centre.z+Math.sin(theta)*r*1.14});
  const ring=Array.from({length:12},(_,k)=>radial(angle+k*Math.PI/6,radius*(.76+.49*rng())));
  const visible=shore(ring,t,osaka,plan);
  if(visible.length>=3&&shore([centre],t,osaka,plan).length)
    for(let i=0;i<visible.length;i++){
     const b=visible[i],c=visible[(i+1)%visible.length];
     triangle(centre,.26+.055*rng(),b,.013,c,.013);
    }
  const stem=shore([root,{x:t.x+.164,z:t.z+.164},{x:centre.x+.15,z:centre.z+.15},centre],t,osaka,plan);
  for(let i=1;i+1<stem.length;i++)triangle(stem[0],.20,stem[i],.14,stem[i+1],.11);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
 const material=new THREE.MeshBasicMaterial({color:0x23354b,vertexColors:true,transparent:true,
   depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1});
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='District daylight · soft projected shade';
 mesh.userData.worldDayShade=true;mesh.visible=false;
 return {mesh,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
