import * as T from 'three';
import {tramScale,railOffset} from './continuum-world-lisboa-tram.mjs';

// Mark the actual boarding spaces without dropping a new pole, shelter or
// collision volume in a pedestrian path. No fabric, lettering or map downloads.
export function makeTransitStreet(m,root,route,tram,plan){
  const group=new T.Group();
  group.name='Boarding strips and transit fixtures';root.add(group);
  const yellow=m.special('boarding-ochre',{color:0xe6b54d,roughness:.88});
  const light=m.special('boarding-stone',{color:0xe9dfc3,roughness:.84});
  const door=tram?2.87:2.14,endcap=tram?4.24:3.78;
  for(const stop of route.stops){
    const side=stop.side==='right'?1:-1;
    const g=new T.Group();
    g.position.set(stop.x,0,stop.z);g.rotation.y=stop.yaw;group.add(g);
    const marker=(mat,x,y,z,w,h,d)=>{
      const box=m.shape(g,'box',mat,[side*x,y,z],[w,h,d]);box.castShadow=false;
    };
    // Waiting line, tactile boarding pads and short dashed bay ends.
    marker(yellow,-1.05,.078,0, .148,.004,2*endcap+.24);
    for(const z of [-door,door]){
      marker(light,-.57,.078,z,.78,.004,1.38);
      for(let i=-3;i<=3;i++)marker(yellow,-.57,.082,z+i*.161,.72,.004,.082);
    }
    for(const end of [-1,1])for(let i=0;i<4;i++){
      marker(yellow,-1.92-i*.45,.031,endcap*end,.31,.004,.116);
    }
  }
  if(tram)tramway(m,group,route,plan);
  m.batch(group);
}

function tramway(m,root,route,plan){
  // The tram's centreline, rails, collector and wiring all follow the SAME
  // directed fillets. No unconnected straight tram tracks down another block.
  const {points,length}=route;
  const metal=m.special('streetcar-steel',{color:0x9fa19b,roughness:.31,metalness:.74,side:T.DoubleSide});
  const dark=m.special('streetcar-channel',{color:0x3b4143,roughness:.72,side:T.DoubleSide});
  function sweep(name,material,y,width,offsets,vertical=false){
    const vertices=[],indices=[];
    for(const offset of offsets){
      const start=vertices.length/3;
      for(const [i,p] of points.entries()){
        for(const side of [-1,1]){
          const u=offset+(vertical?0:side*width/2);
          vertices.push(p.x-p.tz*u,y+(vertical?side*width/2:0),p.z+p.tx*u);
        }
        const j=start+i*2,k=start+(i+1)%points.length*2;
        indices.push(j,j+1,k,k,j+1,k+1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const strip=m.custom(root,geometry,material);
    strip.name=name;strip.castShadow=false;strip.userData.worldBatch=false;
  }
  sweep('Tram flangeways',dark,.031,.151,[-railOffset,railOffset]);
  sweep('Tram rails',metal,.035,tramScale.head,[-railOffset,railOffset]);
  sweep('Overhead contact wire',dark,5.953,.035,[0],true);
  sweep('Underside of contact wire',dark,5.954,.028,[0]);
  if(!plan)return;
  // Suspension spans terminate at the nearest actual façades, not free-
  // standing masts in the road. No poles are added to the walkable volume.
  const blocks=[...(plan.blocks||[]),...(plan.lots||[])].filter(b=>b.height>6.4);
  for(let d=0;d<length;d+=21){
    const p=route.at(d);
    for(const side of [-1,1]){
      let nearest=Infinity;
      const dx=side*Math.cos(p.yaw),dz=-side*Math.sin(p.yaw);
      for(const b of blocks){
        const c=Math.cos(b.turn||0),s=Math.sin(b.turn||0);
        const u=(p.x-b.x)*c-(p.z-b.z)*s,v=(p.x-b.x)*s+(p.z-b.z)*c;
        const du=dx*c-dz*s,dv=dx*s+dz*c;
        const a=(-b.width*.5-u)/(du||1e-9),e=(b.width*.5-u)/(du||1e-9);
        const f=(-b.depth*.5-v)/(dv||1e-9),g=(b.depth*.5-v)/(dv||1e-9);
        const entry=Math.max(Math.min(a,e),Math.min(f,g));
        if(entry>0&&entry<=Math.min(Math.max(a,e),Math.max(f,g)))nearest=Math.min(nearest,entry);
      }
      if(nearest>26)continue;
      const dir=new T.Vector3(dx*(nearest+.125),.32,dz*(nearest+.125));
      const cable=m.shape(root,'box',dark,[p.x+dir.x/2,6.113,p.z+dir.z/2],[.032,dir.length(),.032]);
      cable.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());cable.castShadow=false;
    }
  }
}
