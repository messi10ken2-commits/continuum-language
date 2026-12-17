// Heights are absolute metres, not offsets. The same query is used by walkers,
// companions, crowds, wheel contacts, conversation cameras and wayfinding.
// Keep this module independent of Three: the shared model also runs on Node.
import {stationSurfaces} from './continuum-world-station-layout.mjs';
const surfaces = new WeakMap();
const tile = 8;
const key = (x,z) => Math.floor(x / tile) * 4096 + Math.floor(z / tile);
const approach = .17;
function add(table, x,z,width,depth,y, c=1,s=0) {
  if (![x,z,width,depth,y,c,s].every(Number.isFinite) || width<=0 || depth<=0) return;
  const w=width/2, d=depth/2;
  const dx=Math.abs(c)*w+Math.abs(s)*d+approach, dz=Math.abs(s)*w+Math.abs(c)*d+approach;
  // Reserve contact sampling for tiles within a stride of a raised edge.
  // Normal streets keep the cheaper flat-ground gait.
  if(y>.085){
    for(let i=Math.floor((x-dx-1)/tile);i<=Math.floor((x+dx+1)/tile);i++)
      for(let j=Math.floor((z-dz-1)/tile);j<=Math.floor((z+dz+1)/tile);j++)
        table.treads.add(i*4096+j);
  }
  const surface={x,z,w,d,y,c,s};
  for(let i=Math.floor((x-dx)/tile);i<=Math.floor((x+dx)/tile);i++){
    for(let j=Math.floor((z-dz)/tile);j<=Math.floor((z+dz)/tile);j++){
      const k=i*4096+j;
      if(!table.has(k))table.set(k,[]);
      table.get(k).push(surface);
    }
  }
}
function build(plan){
  const table=new Map();
  table.treads=new Set();
  for(const p of [...stationSurfaces(plan.district),...(plan.bridges||[]),...(plan.steps||[]),...(plan.surfaces||[])]){
    add(table,p.x,p.z,p.width,p.depth,p.y,Math.cos(p.turn||0),-Math.sin(p.turn||0));
  }
  // Same ribbon union as streetwork.mjs. Only query streets touching this
  // 8m tile instead of raycasting the city or scanning every storefront.
  table.streets=new Map();
  for(const segment of plan.segments||[]){
    const {a,b,width}=segment,pad=width/2+(plan.pavement??2.5)+approach;
    for(let i=Math.floor((Math.min(a.x,b.x)-pad)/tile);i<=Math.floor((Math.max(a.x,b.x)+pad)/tile);i++){
      for(let j=Math.floor((Math.min(a.z,b.z)-pad)/tile);j<=Math.floor((Math.max(a.z,b.z)+pad)/tile);j++){
        const k=i*4096+j;
        if(!table.streets.has(k))table.streets.set(k,[]);
        table.streets.get(k).push(segment);
      }
    }
  }
  surfaces.set(plan,table);
  return table;
}

// Opt in only for narrow steps that the broad-floor heuristic intentionally
// excludes. Store their local shape on the surviving parent before batching.
export function walkTread(box){
  const {x,y,z}=box.position,{x:width,y:height,z:depth}=box.scale;
  (box.parent.userData.walkTreads??=[]).push({x,y:y+height/2,z,width,depth});
}

// Only horizontal floors, thresholds and broad, ground-supported risers.
// Don't stand on low tables, bench seats, signs, awnings, or moving vehicles.
// Use local instance matrices to retain step heights after draw-call batching.
export function registerCityGround(plan,...roots) {
  if(!plan)return;
  const table=build(plan);
  function visit(node) {
    if(!node||node.userData?.movingActor||node.userData?.walkSurface===false)return;
    if(node.userData?.walkTreads){
      const e=node.matrixWorld.elements,axis=Math.hypot(e[0],e[2]),deep=Math.hypot(e[8],e[10]);
      for(const p of node.userData.walkTreads){
        add(table,e[12]+e[0]*p.x+e[8]*p.z,e[14]+e[2]*p.x+e[10]*p.z,
          axis*p.width,deep*p.depth,e[13]+e[5]*p.y,e[0]/axis,e[2]/axis);
      }
    }
    const geometry=node.geometry;
    const box=geometry?.type==='BoxGeometry', plane=geometry?.type==='PlaneGeometry';
    if((box||plane)&&node.isMesh&&node.visible!==false&&!node.material?.transparent) {
      const p=geometry.parameters, parent=node.matrixWorld;
      let temp;
      const count=node.isInstancedMesh?node.count:1;
      for(let i=0;i<count;i++){
        if(node.isInstancedMesh){
          temp??=parent.clone();
          node.getMatrixAt(i,temp);
          temp.premultiply(parent);
        }
        const e=(temp||parent).elements, j=plane?4:8;
        if(Math.abs(e[1])>.0001||Math.abs(e[j+1])>.0001)continue;
        const h=box?Math.abs(e[5])*p.height:0;
        const y=e[13]+h/2;
        if(y<-.05||y>.62||y-h>.15)continue;
        const axis=Math.hypot(e[0],e[2]), width=axis*p.width;
        const depth=Math.hypot(e[j],e[j+2])*(box?p.depth:p.height);
        if(Math.min(width,depth)<.18||Math.max(width,depth)<1.35||width*depth<.7)continue;
        if(y>.30 && Math.max(width,depth)<2.35)continue;
        add(table,e[12],e[14],width,depth,y,e[0]/axis,e[2]/axis);
      }
    }
    for(const child of node.children||[])visit(child);
  }
  for(const root of roots){
    root?.updateMatrixWorld?.(true);
    visit(root);
  }
}

function streetHeight(plan,segments,x,z,baseline){
  if(!segments||z<(plan.district==='osaka'?24:34))return baseline;
  let edge=Infinity;
  for(const s of segments){
    const dx=x-s.a.x,dz=z-s.a.z;
    const t=Math.min(s.length,Math.max(0,dx*s.tx+dz*s.tz));
    edge=Math.min(edge,Math.hypot(dx-t*s.tx,dz-t*s.tz)-s.width/2);
  }
  // Avoid a one-pixel drop at decimal kerb limits (e.g. x=-68.4 on
  // Lisbon's 7.8 m street) and prepare a step up from the outside, too.
  const outer=edge-(plan.pavement??2.5);
  if(outer>=approach)return baseline;
  const deck=plan.bridges?.find(b=>!b.core&&Math.abs(x-b.x)<=b.width/2&&Math.abs(z-b.z)<=b.depth/2);
  const road=deck?deck.y+.003:.022,curb=deck?deck.y+.045:.075;
  if(outer>0){
    const t=1-outer/approach;
    return baseline+(curb-baseline)*t*t*(3-2*t);
  }
  if(edge>=0)return curb;
  if(edge<=-approach)return road;
  const t=1+edge/approach;
  return road+(curb-road)*t*t*(3-2*t);
}

export function nearTread(plan,x,z){
  return !!plan&&(surfaces.get(plan)||build(plan)).treads.has(key(x,z));
}

// Leading sole prepares on approach. The support plane is never below the
// actual step once its edge is crossed, even at slow frame rates or when
// restored directly onto a platform. Descending follows the inverse profile.
export function cityGround(plan,x,z,baseline=0,lead=approach){
  if(!plan)return baseline;
  const table=surfaces.get(plan)||build(plan),k=key(x,z);
  const local=table.get(k);
  let floor=streetHeight(plan,table.streets.get(k),x,z,baseline);
  if(!local)return floor;
  for(const p of local){
    if(p.y<=floor)continue;
    const dx=x-p.x, dz=z-p.z;
    const edge=Math.max(Math.abs(dx*p.c+dz*p.s)-p.w,Math.abs(dz*p.c-dx*p.s)-p.d);
    if(edge<=0)floor=p.y;
  }
  if(lead<=0)return floor;
  let result=floor;
  for(const p of local){
    if(p.y<=floor)continue;
    const dx=x-p.x, dz=z-p.z;
    const edge=Math.max(Math.abs(dx*p.c+dz*p.s)-p.w,Math.abs(dz*p.c-dx*p.s)-p.d);
    if(edge<lead){
      const t=1-Math.max(0,edge)/lead;
      result=Math.max(result,floor+(p.y-floor)*t*t*(3-2*t));
    }
  }
  return result;
}
