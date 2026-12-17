// Four original, unbranded reference crops in one local image. They are used
// only as a CPU source while composing the existing service-wing texture:
// there is no additional sampler, GPU image, material, draw, or network API.
// Each floor is rebuilt from independently selected bays. Purpose-built
// landmarks, shopfronts, doors, rooflines and the main glass towers stay 3D.
export const regionalElevations=import.meta.env?.VITE_WORLD_ELEVATIONS!=='false';

// Cell intervals avoid crossing from one surface family into its neighbour.
// The two truncated lower rows are intentionally excluded from the choices.
const ceramic={xs:[14,169,314,459,617],ys:[9,170,328,486,621]};
const ochre={xs:[637,791,946,1098,1244],ys:[5,184,350,509]};
const brick={xs:[10,168,317,470,616],ys:[635,807,973,1123]};
const ribbon={xs:[638,793,945,1096,1246],ys:[638,805,974,1135,1247]};

function families(id){
  switch(id){
    case 'new-york':case 'london':return [brick,brick,ribbon,brick];
    case 'madrid':case 'barcelona':case 'lisboa':return [ochre,ochre,ochre,ribbon];
    case 'sao-paulo':return [ribbon,ceramic,ribbon,ribbon];
    default:return [ceramic,ribbon,ceramic,ribbon];
  }
}
export function paintElevations(canvas,source,id){
  if(source.naturalWidth!==1254||source.naturalHeight!==1254)return false;
  const c=canvas.getContext('2d'),sw=canvas.width,sh=canvas.height;
  const rows=families(id);
  c.save();
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  for(const [col,surface] of rows.entries()){
    // Retain the original Pombaline service façades on the Tejo quays;
    // postwar stone ribbons are out of place under those terracotta hips.
    if(id==='lisboa'&&col===3)continue;
    const {xs,ys}=surface,span=sw/4,left=col*span;
    const bays=col%2?3:4;
    // Keep the old service doors and plinth below y=434. At most eight
    // floors above; fill the head margin to prevent mip bleed at rooflines.
    for(let row=0;row<8;row++){
      const base=Math.round(sh*(434-row*49)/512),top=Math.round(sh*(385-row*49)/512);
      for(let k=0;k<bays;k++){
        const i=(k+col+Math.floor(row/3))%4,j=(row+col*2+(k%3===1?1:0))%(ys.length-1);
        const x0=left+Math.round(k*span/bays),x1=left+Math.round((k+1)*span/bays);
        c.drawImage(source,xs[i],ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j],x0,top,x1-x0,base-top);
        // Encode occupancy into the unused alpha channel. Front-wall paint,
        // railings and reveals must never glow. Separate two half-panes so
        // that the central mullion remains opaque at night.
        const pick=(3+col*17+row*31+k*29+k*row*5)%17;
        if(pick<7){
          const [l,r,t,b]=surface===ceramic?[.155,.855,.205,.824]:
            surface===ochre?[.289,.704,.183,.621]:
            surface===brick?[.222,.79,.24,.826]:[.177,.821,.221,.741];
          const dx=x1-x0,dy=base-top,mid=(l+r)/2;
          c.globalCompositeOperation='destination-out';
          c.fillStyle='rgba(0,0,0,'+(.31+pick*.071)+')';
          c.fillRect(x0+dx*l,top+dy*t,dx*(mid-l)-1,dy*(b-t));
          c.fillRect(x0+dx*mid+1,top+dy*(pick%3===2?t+.12:t),dx*(r-mid)-1,dy*(b-t-(pick%3===2?.12:0)));
          c.globalCompositeOperation='source-over';
        }
      }
      // Glass-set lintels and footing seams. A faint wash counteracts the
      // repeating pigment more subtly than recolouring each individual pane.
      c.fillStyle=['#40362d0e','#ffecd619','#8d9faa1c','#31485f16'][col];
      c.fillRect(left,top,span,base-top);
      c.fillStyle='#352e2733';c.fillRect(left,top,span,2);
      if(row===7){c.fillStyle='#aca598';c.fillRect(left,0,span,top);}
    }
    c.fillStyle='#1c242838';c.fillRect(left,0,2,sh*.84);
    c.fillStyle='#fcf4e529';c.fillRect(left+span-2,0,2,sh*.84);
  }
  c.restore();
  return true;
}
export function loadElevations(m,material,id){
  if(!regionalElevations||!m.paintSurface)return;
  const map=material.map;
  material.emissive.setHex(0xffce91);material.emissiveIntensity=0;
  material.userData.tokyoNight={day:0,night:.81};
  material.customProgramCacheKey=()=>'district-room-strips-v1';
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      float occupancy = 1. - diffuseColor.a;
      totalEmissiveRadiance *= occupancy * (vec3(.24) + 2.52*diffuseColor.rgb);
      diffuseColor.a = 1.;
    `);
  };
  const url=new URL('./continuum-world-elevations.jpg',import.meta.url).href;
  m.paintSurface(map,'district-elevations',url,(canvas,source)=>paintElevations(canvas,source,id));
}

export function reliefTier(id,lotIndex,variant,modern){
  // Deliberately leave glass walls and projecting porches in each block.
  const score=(lotIndex*47+variant*17)%100;
  const target=modern?(id==='sao-paulo'?42:25):61;
  return score<target;
}
export function upperBand(faces,{index,variant,side,floor,length,z,low,high}){
  const spans=Math.max(1,Math.round(length/9.25));
  const x0=-length/2,step=length/spans;
  const dye=[0xfff8f1,0xbabdc1,0xe0ede9,0xe8d4b8,0xfbfaf7,0xcbd7dc];
  const color=dye[(index+variant*7)%dye.length];
  for(let i=0;i<spans;i++){
    const left=x0+step*i,right=left+step;
    const strip=((index+variant+side+i)*2+(step<8.25?1:0))%4;
    const row=(floor+2*index+side+i)%8;
    // Inside guard texels on all sides, including next to the ground floor.
    faces.face(color,[[left,low,z],[right,low,z],[right,high,z],[left,high,z]],
      (strip+.013)*.25,(79+row*49)/512,(strip+.987)*.25,(126+row*49)/512);
  }
}
