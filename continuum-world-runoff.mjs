// Centred on the playable quarter, not the camera. Only allocated on rain.
// One half-metre texel holds wheel paths, gutter runoff and two pools of
// coloured light. No reflection cameras, linked source images or extra draws.
import * as T from 'three';
const width=384,height=512;
export function runoffField(plan){
  const field=new Uint8Array(width*height*4);
  // Rasterize in local coordinates, including diagonal sections. Max blend
  // preserves two intersecting travel directions without a bright crossing.
  function stamp(cx,cz,tx,tz,w,d,callback){
    const dx=Math.abs(tz*w)+Math.abs(tx*d),dz=Math.abs(tx*w)+Math.abs(tz*d);
    const x0=Math.max(0,Math.floor((cx+96-dx)*2)),x1=Math.min(width,(cx+96+dx)*2);
    const z0=Math.max(0,Math.floor((cz+40-dz)*2)),z1=Math.min(height,(cz+40+dz)*2);
    for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
      const x=(i+.5)*.5-96-cx,z=(j+.5)*.5-40-cz;
      const u=x*tz-z*tx,v=x*tx+z*tz;
      if(Math.abs(u)<=w&&Math.abs(v)<=d)callback(u,v,4*(j*width+i));
    }
  }
  function road(a,b,span){
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<1)return;
    const half=span*.5,mid=span*.25;
    stamp(a.x+dx*.5,a.z+dz*.5,dx/len,dz/len,half,len*.5,(u,v,k)=>{
      // A road crown sheds to the edge. The two settled wheel channels in
      // each travelling lane hold a darker, thinner film than standing water.
      const lane=Math.abs(u),tread=Math.abs(Math.abs(lane-mid)-.81);
      const track=Math.max(0,1-tread*1.87),gutter=Math.max(0,1-(half-lane)*.85);
      field[k]=Math.max(field[k],Math.round(255*track*track));
      field[k+1]=Math.max(field[k+1],Math.round(gutter*245));
    });
  }
  for(const r of plan.segments)road(r.a,r.b,r.width);
  for(const r of plan.arrivalWays||[])if(!r.pedestrian){
    let a;
    for(const [x,z] of r.points){const b={x,z};if(a)road(a,b,r.width);a=b;}
  }
  const wash=(k,c,v)=>{field[k+c]=Math.min(255,field[k+c]+Math.max(0,Math.round(v)));};
  for(const p of plan.furniture)if(p.kind==='light'){
    const tx=Math.sin(p.turn),tz=Math.cos(p.turn);
    // Match the lamp heads rather than illuminating their upright poles.
    stamp(p.x+tx*1.36,p.z+tz*1.36,tx,tz,5,5,(u,v,k)=>{
      const r=u*u+v*v;
      if(r<25)wash(k,2,210*(1-r/25)**2/(1+.76*r));
    });
  }
  for(const [i,p] of plan.lots.entries()){
    const variant=p.variant??i%7;
    if(p.shop===false)continue;
    const tx=Math.sin(p.turn||0),tz=Math.cos(p.turn||0);
    const half=(p.width-.05)*.395,front=(p.depth-.05)*.5+.057;
    // Same sign colour family / exact shop width as the tenant atlas.
    const warm=(i*5+variant)%2===1;
    stamp(p.x+tx*front,p.z+tz*front,tx,tz,half+2,4,(u,v,k)=>{
      const overflow=Math.max(0,Math.abs(u)-half);
      const q=overflow*overflow+v*v;
      const light=176*(1+.12*Math.cos(u*2.6))/(1+q*1.9);
      wash(k,warm?2:3,light);wash(k,warm?3:2,light*.18);
    });
  }
  // Japan's hand-placed merchantRow facades are plan.blocks, not plan.lots.
  // Reuse the merchantRow bay widths, local +Z setback and sign ink family.
  // Bake into both existing light channels, without a new pass or sampler.
  if(plan.district==='tokyo'||plan.district==='osaka'){
    for(const [index,p] of (plan.blocks||[]).entries()){
      if(p.auto||!['lantern-lane','yokocho-stalls','canal-ryotei','shotengai','gondola-wheel'].includes(p.kind))continue;
      const tx=Math.sin(p.turn),tz=Math.cos(p.turn);
      const count=Math.max(2,Math.round(p.width/(p.kind==='shotengai'?6:5.5)));
      const pitch=p.width/count,face=p.depth*.5;
      const paint=(x,z,w,d,fn)=>stamp(p.x+x*tz+z*tx,p.z-x*tx+z*tz,tx,tz,w,d,fn);
      for(let i=0;i<count;i++){
        const x=(i+.5)*pitch-p.width*.5;
        const row=p.kind==='gondola-wheel'?0:index;
        const ink=(4+(row*3+i)%12)%8;
        const warm=ink===1||ink===4||ink===5||ink===7;
        // Recessed storefront, split by mullions; do not wash stone piers.
        paint(x,face-.63,pitch*.5-.17,.85,(u,v,k)=>{
          const fill=Math.max(0,1-v*v/.72)*(Math.abs(Math.abs(u)-pitch*.158)<.14?.29:1);
          wash(k,2,58*fill);wash(k,3,16*fill);
        });
        paint(x,face+.237,pitch*.5-.11,.69,(u,v,k)=>{
          const fill=Math.max(0,1-Math.abs(v)/.69)*(.82+.18*Math.cos(u*6));
          wash(k,warm?2:3,92*fill);wash(k,warm?3:2,20*fill);
        });
        if(i%2===0)paint(x+pitch*.34,face+.17,.9,.9,(u,v,k)=>{
          const q=Math.max(0,1-(u*u+v*v)/.81);
          wash(k,2,230*q*q);
        });
      }
    }
    if(plan.district==='tokyo'){
      // The transverse yokocho board and both inset overhead lamps.
      stamp(20.63,92,0,1,1.87,.66,(u,v,k)=>wash(k,3,128*(1-Math.abs(v)/.66)));
      for(const x of [17.65,23.61])stamp(x,92,0,1,.83,1,(u,v,k)=>wash(k,2,168*Math.max(0,1-u*u-v*v)));
    }
  }

  const texture=new T.DataTexture(field,width,height,T.RGBAFormat);
  texture.name='Street runoff · carriageway / light field';
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

// Two nearest moving headlamp pairs. A held still in reduced-motion must
// keep its lenses on the road, but a parked learner car produces no beam.
export function dippedBeams(){
  const lamps={value:[new T.Vector4(),new T.Vector4()]};
  return {lamps,align(origin,vehicles,car){
    let near=27*27,far=near,a=null,b=null;
    function consider(v){
      const d=(v.x-origin.x)**2+(v.z-origin.z)**2;
      if(d>=far)return;
      if(d<near){far=near;b=a;near=d;a=v;}
      else {far=d;b=v;}
    }
    if(origin&&car?.driving)consider(car);
    if(origin&&vehicles)for(const v of vehicles)consider(v);
    for(let i=0;i<2;i++){
      const v=i===0?a:b,p=lamps.value[i];
      if(!v){p.set(0,0,0,0);continue;}
      const x=-Math.sin(v.yaw),z=-Math.cos(v.yaw),offset=(v.length??4.05)*.5;
      p.set(v.x+x*offset,v.z+z*offset,x,z);
    }
  }};
}

export function streetRain(shader,map,afterDark,asphalt,beams){
  shader.uniforms.rainChart=map;
  shader.uniforms.rainNight=afterDark;
  shader.uniforms.streetBeams=beams;
  const header=`uniform sampler2D rainChart;
uniform float rainNight;
uniform vec4 streetBeams[2];
float dippedBeam(vec4 lamp,vec2 point){
  vec2 delta=point-lamp.xy;
  float dist=dot(delta,lamp.zw);
  if(dist<=.0 || dist>=9.)return 0.;
  float off=abs(dot(delta,vec2(-lamp.w,lamp.z)));
  float core=abs(off-.63)/(dist*.27+.28);
  core=max(0.,1.-core*core);
  float power=(1.-dist*.105)*smoothstep(.0,1.8,dist);
  return core*core*power*power;
}
`;
  shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(worldWet>.002&&weatherPoint.y<.25){
      vec2 worldP=weatherPoint.xz;
      vec2 fieldScale=vec2(1./192.,1./256.);
      vec2 address=(worldP+vec2(96.,40.))*fieldScale;
      vec4 bed=texture2D(rainChart,address);
      // Vary micro-pools with the local scanned aggregate and a lower-
      // frequency storm front. Wheel channels interrupt the largest pools.
      float pores=diffuseColor.g;
      vec2 undulation=sin(mat2(.72,-.61,.61,.72)*worldP+cos(worldP.yx*.31));
      float patchiness=undulation.x*.29+undulation.y*.32+
        sin(dot(worldP,vec2(-1.37,1.63)))*.16+sin(dot(worldP,vec2(.59,.25)))*.19;
      float grain=sin(worldP.x*7.6+worldP.y*1.9)*sin(worldP.y*9.4-worldP.x*2.1);
      float pool=smoothstep(.235,.498,patchiness+.55*bed.g-pores*.76-.37*bed.r+grain*.055);
      float streak=bed.r;
      vec3 eye=weatherPoint-cameraPosition;
      float atEdge=1.-clamp(-eye.y/max(length(eye),.12),0.,1.);
      vec2 shift=eye.xz*min(1.6,2.92/max(-eye.y,.35));
      shift*=min(1.,19./max(length(shift),.1));
      vec2 breakUp=undulation*.16+sin(worldP.yx*11.)*.042;
      vec2 lamps=texture2D(rainChart,address+(shift+breakUp)*fieldScale).ba;
      lamps+=texture2D(rainChart,address+(shift*.62+breakUp*1.75)*fieldScale).ba*.42;
      vec3 image=lamps.r*vec3(.75,.32,.095)+lamps.g*vec3(.13,.45,.63);
      vec3 sky=mix(vec3(.22,.31,.39),vec3(.040,.061,.092),rainNight);
      vec3 glow=bed.b*vec3(.084,.044,.018)+bed.a*vec3(.02,.047,.062);
      float film=(.047+.321*pool+.081*streak)*(.31+.99*atEdge);
      film*=.95+.05*grain;
      float head=dippedBeam(streetBeams[0],worldP)+dippedBeam(streetBeams[1],worldP);
      glow+=head*vec3(.37,.35,.292);
      float amount=worldWet*${asphalt?'1.':'.57'};
      outgoingLight*=1.-amount*(.12+.18*streak+.09*pool);
      outgoingLight=mix(outgoingLight,sky+image*rainNight*1.44,film*amount)+
            (glow+.102*image)*amount*rainNight;
    }
    #include <opaque_fragment>
  `);
}
