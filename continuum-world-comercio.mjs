// The southern outlook of the Rua Augusta portal: three sculptural masses,
// stone columns in front of an open passage and recessed arcaded wings.
// Study: Arquivo Municipal de Lisboa, Explorar a Cidade, pp. 11–12.
// A small original, compressed background assembly rather than a survey.
import * as T from 'three';

function archOpening(c,finish,x,z,r,spring,h,d,w,name){
  const path=new T.Shape();
  path.moveTo(-w/2,0);path.lineTo(-r,0);path.lineTo(-r,spring);
  path.absarc(0,spring,r,Math.PI,0,true);
  path.lineTo(r,0);path.lineTo(w/2,0);path.lineTo(w/2,h);path.lineTo(-w/2,h);
  path.closePath();
  const solid=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:false,curveSegments:10});
  const mesh=c.meshes.custom(c.root,solid,finish);
  mesh.position.set(x,0,z-d);mesh.name=name;
  return mesh;
}
export function makeComercio(c){
  const {b,glass,bar,meshes}=c;
  // Do not tint the surrounding tower, market or terminal with the pale
  // limestone used here. Warm spill is baked, not extra spotlights.
  const cream=meshes.special('comercio-limestone',{color:0xe7dfd3,roughness:.82,
    emissive:0xffedca,emissiveIntensity:.11});
  cream.userData.tokyoNight={day:.11,night:.25};
  const honey=meshes.special('comercio-ochre',{color:0xf1b745,roughness:.9,
    emissive:0xe4ad4d,emissiveIntensity:.095});
  const iron=0x3e484b,clay=0xa95039;
  const reveal=meshes.special('comercio-shaded-stone',{color:0xb4a892,roughness:.93,emissive:0xffd298,emissiveIntensity:.04});
  const band=(x,y,z,w,h,d)=>b(cream,[x,y,z],[w,h,d]);
  for(const side of [-1,1]){
    const mid=side*17.55;
    b(honey,[mid,8.35,-44],[22.5,7.7,7]).name='comercio-frontage';
    band(mid,4.55,-40.53,22.7,.32,.84);
    band(mid,9.04,-40.43,22.55,.24,.38);
    band(mid,12.13,-40.62,22.85,.43,1.01);
    b(iron,[mid,12.36,-40.63],[22.74,.08,.85]);
    for(const sign of [-1,1]){
      const tile=b(clay,[mid,12.92,-44+sign*1.87],[22.95,.16,3.96]);
      tile.rotation.x=sign*.324;
    }
    for(let j=0;j<6;j++){
      const x=side*(6.3+3.75*(j+.5));
      archOpening(c,cream,x,-40.24,1.42,2.46,4.54,1.4,3.75,'Terreiro arcade');
      b(glass,[x,1.94,-42.31],[3.74,3.88,.18]);
      band(x-1.875*side,2.43,-40.18,1.06,.3,.31);
      band(x-1.875*side,.43,-40.18,1,.84,.42);
      for(const y of [6.94,10.57]){
        const lower=y<9,h=lower?2.69:1.69;
        band(x,y,-40.36,1.93,h+.34,.32);
        b(glass,[x,y,-40.16],[1.56,h,.11]);
        band(x,y,-40.077,.077,h,.061);
        band(x,y+h*.155,-40.077,1.56,.076,.061);
        band(x,y+h*.5+.23,-40.17,2.14,.21,.46);
        if(lower){
          band(x,5.48,-39.98,2.24,.15,.74);
          for(const dy of [5.62,6.34])b(iron,[x,dy,-39.58],[2.16,.083,.065]);
          for(let k=-3;k<=3;k++)b(iron,[x+k*.34,5.96,-39.6],[.048,.76,.046]);
        }
      }
      if(j%2===1)band(x,13.63,-44,.68,1.27,.69);
    }
    // A shrinking run of walls and upper windows, visible THROUGH the arch.
    b(0xcfb6a1,[side*4.97,5.74,-51.5],[3.42,11.5,14]);
    for(let j=0;j<4;j++)for(const y of [2.6,6.25,9.3]){
      b(glass,[side*3.24,y,-45.7-j*3.45],[.09,2.24,1.22]);
    }
  }
  archOpening(c,reveal,0,-39.1,3.1,7.94,11.82,5.6,12.6,'rua-augusta-arch');
  for(const r of [3.23,3.63])c.arch(0,7.94,-38.97,r,cream);
  for(let j=0;j<=20;j++){
    const a=j*Math.PI/20;
    const key=band(3.45*Math.cos(a),7.94+3.45*Math.sin(a),-38.96,.5,.33,.31);
    key.rotation.z=a+Math.PI/2;
  }
  for(const side of [-1,1]){
    band(side*4.79,1.15,-38.61,3.33,2.3,1.63);
    for(const x of [3.83,5.71]){
      const px=side*x;
      c.c(cream,[px,6.61,-38.72],[.43,8.59,.43]);
      for(const y of [2.3,2.65,10.59,10.89])band(px,y,-38.69,1.13,.27,1.19);
    }
    band(side*4.81,11.2,-38.53,3.66,.41,1.7);
    band(side*5.65,13.86,-39.73,2.72,1.05,2.94);
  }
  band(0,12.4,-40.92,13.63,1.51,6.1);
  band(0,13.3,-40.91,14.05,.52,6.45);
  b(reveal,[0,14.77,-40.83],[8.64,2.47,4.43]);
  band(0,16.17,-40.8,9.18,.36,4.88);
  for(let j=-8;j<=8;j++)band(j*.43,14.79,-38.535,.22,.48,.21);
  // Central medallion faces the square, with low-relief surround.
  for(const y of [13.75,15.83])band(0,y,-38.63,8.5,.17,.41);
  const disc=c.c(cream,[0,12.45,-37.83],[.92,.34,.92]);disc.rotation.x=Math.PI/2;
  c.c(0xad9869,[0,12.45,-37.66],[.58,.15,.58]).rotation.x=Math.PI/2;
  for(const side of [-1,1]){
    bar(cream,[side*.64,12.27,-37.67],[side*1.6,12.8,-37.77],.26);
    bar(cream,[side*.6,12.13,-37.72],[side*1.4,12.46,-37.75],.19);
  }
  // Simplified, clothed limestone silhouettes. Upper group and the side
  // plinths are anchored to the cornice rather than hovering above it.
  function figure(x,base,z,s,lean){
    const robe=meshes.shape(c.root,'taper',cream,[x,base+s*.66,z],[.49*s,1.32*s,.42*s]);
    robe.rotation.z=lean*.08;
    c.c(cream,[x,base+1.42*s,z],[.31*s,.44*s,.29*s]);
    c.ball(cream,[x,base+1.84*s,z],[.22*s,.29*s,.22*s]);
    bar(cream,[x,base+1.53*s,z],[x+lean*.61*s,base+1.82*s,z-.15],.2*s);
  }
  figure(0,16.36,-40.45,1.96,1);
  for(const sign of [-1,1]){
    figure(sign*2.03,16.36,-40.43,1.32,-sign);
    figure(sign*5.55,14.4,-39.54,1.19,sign);
  }
}
