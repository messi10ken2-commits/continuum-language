// A two-row section of the two actual banks (one per side). Each column
// encodes the nearest wall setback, height and pigment; the fourth channel
// is a precise deck-width mask. Camera-projected and ripple-distorted in
// the existing water draw. This is not a second scene render or a skybox.
import * as T from 'three';
import {lotCorners} from './continuum-world-parcels.mjs';
const samples=512;

export function bankSection(plan){
 if(!plan.water?.length)return null;
 const water=plan.water[0],horizontal=water.width>water.depth;
 const axis=horizontal?'x':'z',normal=horizontal?'z':'x';
 const across=horizontal?water.depth:water.width,centre=water[normal],half=across*.5;
 const start=horizontal?-154:-102,span=horizontal?308:348;
 const street=[...plan.lots,...plan.courts,...plan.blocks].filter(p=>!p.open);
 const bytes=new Uint8Array(samples*2*4);
 for(let k=0;k<samples;k++){
   const a=start+span*(k+.5)/samples;
   const deck=plan.bridges.some(d=>Math.abs(a-d[axis])<(horizontal?d.width:d.depth)*.5);
   for(let s=0;s<2;s++){
     const idx=(k+s*samples)*4;
     bytes[idx]=255;
     bytes[idx+3]=deck?255:0;
   }
 }
 for(const [index,p] of street.entries()){
  const c=lotCorners(p),lo=Math.min(...c.map(q=>q[axis])),hi=Math.max(...c.map(q=>q[axis]));
  const k0=Math.max(0,Math.floor((lo-start)*samples/span)),k1=Math.min(samples,Math.ceil((hi-start)*samples/span));
  for(let k=k0;k<k1;k++){
    const a=start+span*(k+.5)/samples;
    for(let e=0;e<4;e++){
      const u=c[e],v=c[(e+1)%4];
      if((u[axis]>a)===(v[axis]>a))continue;
      const f=(a-u[axis])/(v[axis]-u[axis]),d=u[normal]+(v[normal]-u[normal])*f-centre;
      const idx=(k+(d>0?samples:0))*4;
      const gap=Math.round(Math.max(0,Math.abs(d)-half)*4);
      if(gap>=bytes[idx])continue;
      bytes[idx]=gap;bytes[idx+1]=Math.max(1,Math.min(255,Math.round(p.height*4)));
      bytes[idx+2]=(index*37+23)%255;
    }
  }
 }
 const strip=new T.DataTexture(bytes,samples,2,T.RGBAFormat);
 strip.minFilter=strip.magFilter=T.LinearFilter;
 strip.name='Riverbanks · measured section';strip.needsUpdate=true;
 return {strip,frame:new T.Vector4(start,1/span,centre,half),horizontal};
}

export function bankOptics(shader,profile,night){
 shader.uniforms.districtBank={value:profile.strip};
 shader.uniforms.districtBankFrame={value:profile.frame};
 shader.uniforms.districtBankNight=night;
 shader.fragmentShader=`
 uniform sampler2D districtBank;
 uniform vec4 districtBankFrame;
 uniform float districtBankNight;
 `+shader.fragmentShader.replace('#include <opaque_fragment>',`
  // Reflect the view ray about the water plane. Only buildings which are
  // actually on that side of this channel can appear. A bounded secondary
  // lookup compensates for a deep riverside plaza or offset frontage.
  vec2 bankPoint=weatherPoint.${profile.horizontal?'xz':'zx'};
  vec3 bankView=weatherPoint-cameraPosition;
  vec2 bankRay=bankView.${profile.horizontal?'xz':'zx'};
  float side=bankRay.y<0.?-1.:1.;
  float relative=(bankPoint.y-districtBankFrame.z)*side;
  float bankDistance=max(.01,districtBankFrame.w-relative);
  float depthInv=1./max(abs(bankRay.y),.13);
  float alongBank=clamp(bankRay.x*depthInv,-18.,18.);
  float vertical=max(.001,-bankView.y)*depthInv;
  float waviness=.12*wave+.064*crossWave;
  float bankPosition=bankPoint.x+bankDistance*alongBank;
  vec2 coord=vec2((bankPosition-districtBankFrame.x)*districtBankFrame.y,.5+side*.25);
  vec4 structure=texture2D(districtBank,coord);
  float gap=structure.r*63.75;
  bankPosition+=clamp(gap*alongBank,-19.,19.)+waviness*(1.+bankDistance*.22);
  coord.x=(bankPosition-districtBankFrame.x)*districtBankFrame.y;
  structure=texture2D(districtBank,coord);
  float reflectedY=weatherPoint.y+vertical*(bankDistance+63.75*structure.r)+waviness*2.4;
  float wall=1.-smoothstep(-.5,.8,reflectedY-structure.g*63.75);
  float subwall=1.-smoothstep(-.17,.45,weatherPoint.y+vertical*bankDistance);
  vec2 sashes=abs(fract(vec2(bankPosition*.42,reflectedY*.32))-.5);
  float pane=(1.-smoothstep(.22,.41,max(sashes.x,sashes.y)))*wall;
  float glow=step(.62,fract(structure.b*9.+floor(bankPosition*.42)*.31+floor(reflectedY*.32)*.52));
  vec3 neon=(vec3(.4,.145,.047)+structure.b*vec3(.14,.24,.34))*glow*pane;
  vec3 walls=mix((vec3(.082,.11,.13)+structure.b*vec3(.13,.085,.065))*(1.-pane*.61),
    vec3(.009,.015,.022)+neon,districtBankNight);
  vec3 sky=mix(vec3(.37,.53,.63),vec3(.014,.033,.061),districtBankNight);
  vec3 reflection=mix(sky,walls,wall);
  float under=texture2D(districtBank,vec2((bankPoint.x-districtBankFrame.x)*districtBankFrame.y,.25)).a;
  float grazes=1.-clamp(abs(bankView.y)/max(.5,length(bankView)),0.,1.);
  float reflectivity=.128+.46*grazes;
  outgoingLight=mix(outgoingLight,reflection,reflectivity*(.87+waviness*.68));
  outgoingLight*=1.-max(.66*under,.59*subwall);
  #include <opaque_fragment>
 `);
}
