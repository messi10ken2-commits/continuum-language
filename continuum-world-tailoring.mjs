// Work in the two shipped rigs' rest coordinates, before skinning. Each
// decoded garment is shared by the crowd, so fit it just once.
const fitted = new WeakSet();
export function fitClothing(mesh,variant){
  const g=mesh.geometry, name=mesh.material.name;
  if(fitted.has(g)||!g.attributes.uv||!mesh.isSkinnedMesh)return;
  fitted.add(g);
  const p=g.attributes.position, [sx,sy,sz]=variant==='resident'?[.88,.96,.92]:[1,1,1];
  for(let i=0;i<p.count;i++){
    let x=p.getX(i)/sx,y=p.getY(i)/sy,z=p.getZ(i)/sz;
    const side=Math.sign(x),ax=Math.abs(x);
    if(name==='World skin' && ax>.32 && ax<.44){
      // Tuck the hidden end of the upper arm inside the sleeve opening.
      const fit=.72+.28*Math.max(0,(ax-.365)/.075);
      y=1.4555+(y-1.4555)*fit;
      z=-.067+(z+.067)*fit;
    }else if(name==='World shirt'){
      // Flare the short sleeves around the upper arm during elbow flexion.
      if(ax>.25){
        const factor=1+Math.min(1,(ax-.25)/.09)*.17;
        y=1.4555+(y-1.4555)*factor;
        z=-.067+(z+.067)*factor;
      }else if(y<1.3){
        const fold=.004*Math.sin(24*x+42*y)*Math.sin(35*y);
        z+=Math.sign(z+.025)*fold;
      }
    }else if(name==='World backpack'){
      if(ax>.1255){
        // Straps curve inwards over the shoulders and join the pack.
        x=side*(.114+(ax-.14)*1.25);
        if(y>1.45){y=1.515;z=-.02;}
        else if(y>1.39 && z>0){y=1.455;z=.115;}
        else if(z>0)z-=.014;
      }else{
        if(y<1.06)y-=.012;
        if(y>1.39)x*=1.28;
      }
    }else if(name==='World shoes'){
      // Lower the toe box, keep the heel and the measured soles planted.
      if(y>.03)y-=(y-.03)*.42*Math.max(0,Math.min(1,z/.095));
    }else if(name==='World trousers'&&y<.8){
      const crease=.004*Math.sin(59*y+32*x);
      z+=crease*Math.sign(z+.04);
    }else continue;
    p.setXYZ(i,x*sx,y*sy,z*sz);
  }
}

// The detail coordinates deform with the garment. Feather stitch edges by
// their projected pixel footprint to avoid flickering from a distance.
const details={
 shirt:`
  float cuff = max(step(.406,ax),step(p.y,1.027));
  float collar = step(1.516,p.y)*step(ax,.115);
  cloth *= 1.0-.34*max(cuff,collar);
  cloth *= 1.0-.18*lineAt(p.y-1.033,.002);
  if(p.z>.035 && ax<.19 && p.y>1.04){
    cloth *= 1.0-.22*lineAt(p.x,.008);
    float button=length(vec2(p.x,mod(p.y-1.10,.078)-.039));
    cloth=mix(cloth,vec3(.83,.79,.68),lineAt(button,.005));
    vec2 pocket=abs(p.xy-vec2(.093,1.342))-vec2(.049,.054);
    float edge=max(pocket.x,pocket.y);
    cloth *= 1.0-.26*lineAt(edge,.002)-.12*(1.0-smoothstep(-.004,.004,edge));
  }
  cloth *= 1.0+.055*sin(64.0*p.y+5.0*sin(15.0*p.x))*(1.-smoothstep(.04,.18,abs(p.y-1.12)));
 `,
 trousers:`
  float seam=lineAt(ax-.201,.005);
  cloth *= 1.0-.33*seam-.24*lineAt(p.y-.151,.008);
  cloth *= 1.0+.09*sin(95.0*p.y+12.0*p.x)*exp(-16.0*abs(p.y-.48));
  if(p.z<-.09 && p.y>.72){
    vec2 pocket=abs(vec2(ax-.102,p.y-.864))-vec2(.061,.068);
    cloth *= 1.0-.35*lineAt(max(pocket.x,pocket.y),.003);
  }
 `,
 backpack:`
  cloth*=vec3(.58,.72,.77);
  if(p.z<-.20 && ax<.111){
    vec2 d=abs(p.xy-vec2(0.,1.171))-vec2(.079,.048);
    float pocket=length(max(d,0.))+min(max(d.x,d.y),0.)-.019;
    cloth*=1.0+.36*(1.0-smoothstep(-.005,.005,pocket))-.48*lineAt(pocket,.005);
    cloth*=1.0-.72*lineAt(p.y-1.217,.006);
    cloth=mix(cloth,vec3(.72,.48,.22),lineAt(p.x-.056,.005)*lineAt(p.y-1.202,.016));
    cloth=mix(cloth,vec3(.56,.31,.14),lineAt(p.x,.025)*lineAt(p.y-1.307,.019));
  }else{
    cloth*=.59+.32*lineAt(ax-.114,.01);
    if(p.z>.05)cloth=mix(cloth,vec3(.23,.24,.23),lineAt(p.y-1.245,.012));
  }
 `,
 shoes:`
  cloth=mix(vec3(.51,.49,.43),cloth,smoothstep(.022,.027,p.y));
  if(p.z>.008 && p.z<.088 && p.y>.057){
    float lace=lineAt(mod(p.z+abs(ax-.114)*.32,.021)-.0105,.003);
    cloth=mix(cloth,vec3(.46,.44,.39),lace*lineAt(ax-.114,.036));
  }
 `
};
export function dressMaterial(material,variant){
  const type=material.name.slice(6);
  if(!Object.hasOwn(details,type))return;
  material.customProgramCacheKey=()=> 'tailoring-'+type+'-'+variant;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 garment;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngarment=position/'+(variant==='resident'?'vec3(.88,.96,.92)':'vec3(1.)')+';');
    shader.fragmentShader=`varying vec3 garment;
      float lineAt(float d,float width){
        float aa=max(.0003,.5*fwidth(d));
        return (1.-smoothstep(width-aa,width+aa,abs(d)))*min(1.,width/aa);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      {
        vec3 p=garment,cloth=diffuseColor.rgb;
        float ax=abs(p.x);
        ${details[type]}
        diffuseColor.rgb=cloth;
      }`);
  };
}
