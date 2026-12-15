import * as THREE from 'three';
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
 if(!osaka&&!plan)plan=cityPlan('ja','outdoors');
 const legacy=osaka?[-1,1].flatMap(side=>[-17,-5,16].map(z=>({
  x:side*15,z,width:8,depth:7,height:9,bank:side
 }))):[];
 // A geometric shadow must originate at the rendered footprint, including
 // rotated frontage and the open space at bridgeheads, not the former grid.
 const lots=plan?[
  ...(osaka?legacy:[]),
  ...[...plan.lots,...(plan.blocks||[]).filter(b=>!b.open&&!b.auto)].map(p=>({
   ...p,bank:osaka?Math.sign(p.x):undefined,
  })),
 ]:legacy;
 if(profile?.core)lots.push(...profile.core);
 return lots.map(p=>{
  const points=[],c=Math.cos(p.turn||0),s=Math.sin(p.turn||0);
  for(const dx of [-p.width/2,p.width/2])for(const dz of [-p.depth/2,p.depth/2])
   for(const h of [0,p.height])points.push({x:p.x+c*dx+s*dz+h*25/sunY,z:p.z-s*dx+c*dz-h*18/sunY});
  return {bank:p.bank,points:hull(points)};
 });
}

// Static, soft-edged ground contact only: no new light or shadow map on mobile.
export function createJapanDayShade(osaka,profile,plan){
 const positions=[],colors=[];
 const vertex=(p,a)=>{positions.push(p.x,profile&&p.z<34?.082:.053,p.z);colors.push(1,1,1,a);};
 const alpha=osaka?.125:.215;
 for(const {bank,points} of japanShadeFootprints(osaka,profile,plan)){
  const mx=points.reduce((n,p)=>n+p.x,0)/points.length,mz=points.reduce((n,p)=>n+p.z,0)/points.length;
  const outer=points.map(({x,z})=>({x:x+(x-mx)*.065,z:z+(z-mz)*.065}));
  const triangle=(a,aa,b,ba,c,ca)=>{
   const poly=bank?clip([a,b,c],'x',bank*4.9,bank):[a,b,c];
   // Keep the edge on shore. Rare clipped segments fade rather than shading water.
   const opacity=p=>p===a?aa:p===b?ba:p===c?ca:0;
   for(let j=1;j+1<poly.length;j++)for(const p of [poly[0],poly[j],poly[j+1]])vertex(p,opacity(p));
  };
  for(let i=1;i+1<points.length;i++)triangle(points[0],alpha,points[i],alpha,points[i+1],alpha);
  for(let i=0;i<points.length;i++){
   const j=(i+1)%points.length;
   triangle(points[i],alpha,outer[i],0,outer[j],0);
   triangle(points[i],alpha,outer[j],0,points[j],alpha);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
 const material=new THREE.MeshBasicMaterial({color:0x26384b,vertexColors:true,transparent:true,
   depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1});
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='Japanese daylight · soft projected shade';
 mesh.userData.worldDayShade=true;mesh.visible=false;
 return {mesh,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}

