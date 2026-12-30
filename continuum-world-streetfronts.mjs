import {commercialRises,commercialTower} from './continuum-world-parcels.mjs';
import {courtyardLight} from './continuum-world-courtyard-light.mjs';
// One vertex stream per finish, not one material or draw call per building.
// Physical fronts, party walls and roof plant are positioned in the same OBB
// as navigation. Street pitch, climate and construction vary by district.
import * as T from 'three';
import {worldRandom} from './continuum-world-materials.mjs';
import {createTokyoTower} from './tokyo-blender-assets.mjs';
import {addGlassOptics} from './continuum-world-glass.mjs';
import {backstreetBrush,drawBackstreets} from './continuum-world-courtyards.mjs';
import {regionalElevations,reliefTier,upperBand} from './continuum-world-elevations.mjs';
import {roofBrush,dressSpecialRoofs} from './continuum-world-rooftops.mjs';
import {glazeTower} from './continuum-world-bays.mjs';

const palettes={
  tokyo:       [0xe4e5dc,0x9ea5a6,0xbdc0b8,0xd0c2af,0x7c8b94,0x777b7c],
  osaka:       [0xdacfc0,0x787e81,0xbdb4a5,0x8d7666,0xc9c1b9,0x717c82],
  'new-york':  [0xb0785e,0x875349,0xa38270,0xe2d3be,0xceae91,0x9e8b7c],
  london:      [0xa56149,0xc28e69,0xb99b7c,0x99785e,0xdacdbd,0xb38f73],
  madrid:      [0xf3d6a2,0xecd9c4,0xf0e0ce,0xcda588,0xc09378,0xaf8070],
  barcelona:   [0xe2b78d,0xd6ab88,0xe9d3b1,0xd1ad9c,0xb5987b,0xb09171],
  'sao-paulo': [0xc3c9ca,0xdedacd,0xd8d9cd,0x979991,0xb6ab98,0xb0b2ad],
  lisboa:      [0xecc983,0xf2d48c,0xf1dfc4,0x9fbbb8,0xf3c5a2,0xecc7b6],
};
const tintCache=new Map();
function tint(c){
  if(!tintCache.has(c))tintCache.set(c,new T.Color(c));
  return tintCache.get(c);
}
const grey=0x58636a, dark=0x2e3742, stone=0xd8d3c7, lead=0x666d72;
function positionWriter(m,root,material,name,shadows=true,exposure=null) {
  const pos=[],indices=[],uv=[],colors=[];
  let sine=0,cosine=1,ox=0,oz=0;
  function origin(x,z,turn){
    ox=x;oz=z;sine=Math.sin(turn);cosine=Math.cos(turn);
  }
  function point(x,y,z,u,v,color){
    const wx=ox+x*cosine+z*sine,wz=oz-x*sine+z*cosine;
    pos.push(wx,y,wz);
    uv.push(u,v);
    if(material.vertexColors){
      // Street-level ambient occlusion under eaves, lifting gradually to
      // diffuse sky light at the roofline, without multiplying draw calls.
      const openSky=Math.min(1,Math.max(0,y/12));
      const bounce=(.83+openSky*.24)*(exposure?exposure(wx,y,wz):1);
      colors.push(color.r*bounce,color.g*bounce,color.b*(bounce+.014));
    }
  }
  function face(c,coords,u=0,v=0,u2=1,v2=1) {
    const i=pos.length/3,a=tint(c);
    point(...coords[0],u,v,a);point(...coords[1],u2,v,a);
    point(...coords[2],u2,v2,a);point(...coords[3],u,v2,a);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function panel(c,x,y,z,w,h,atlasX,atlasY) {
    const x0=x-w/2,x1=x+w/2, y0=y-h/2,y1=y+h/2;
    const q=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
    if(atlasX!==undefined)face(c,q,(atlasX+.014)/8,(7-atlasY+.016)/8,(atlasX+.986)/8,(7-atlasY+.984)/8);
    else face(c,q,0,0,w/3.8,h/3.8);
  }
  function box(c,x,y,z,w,h,d,underside=false) {
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
    face(c,[[a,l,f],[b,l,f],[b,t,f],[a,t,f]],0,0,w/3.8,h/3.8);
    face(c,[[b,l,n],[a,l,n],[a,t,n],[b,t,n]],0,0,w/3.8,h/3.8);
    face(c,[[b,l,f],[b,l,n],[b,t,n],[b,t,f]],0,0,d/3.8,h/3.8);
    face(c,[[a,l,n],[a,l,f],[a,t,f],[a,t,n]],0,0,d/3.8,h/3.8);
    face(c,[[a,t,f],[b,t,f],[b,t,n],[a,t,n]],0,0,w/3.8,d/3.8);
    if(underside)face(c,[[a,l,n],[b,l,n],[b,l,f],[a,l,f]],0,0,w/3.8,d/3.8);
  }
  function flush(){
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=m.custom(root,g,material);mesh.userData.worldBatch=false;
    mesh.castShadow=shadows;mesh.name=name;
  }
  return {origin,face,box,panel,flush};
}
function masonry(m,id){
  const brick=id==='london'||id==='new-york',tile=id==='lisboa';
  if(!brick&&!tile){
    const mat=m.surface('concrete',1);
    return m.special('front-stone',{vertexColors:true,map:mat.map,roughness:.85});
  }
  const mat=m.canvasMaterial('masonry-'+id,(ctx,n)=>{
    const rng=worldRandom(4737),cells=tile?16:36,w=n/(tile?16:15),h=n/cells;
    ctx.fillStyle=brick?'#979b9c':'#d4d6d2';ctx.fillRect(0,0,n,n);
    for(let row=0;row<cells;row++)for(let col=-1;col<=16;col++){
      const x=(col+(brick&&row%2?.5:0))*w,y=row*h;
      const value=brick?205+Math.floor(rng()*50):240+Math.floor(rng()*15);
      ctx.fillStyle='rgb('+value+','+(value-2)+','+(value-3)+')';
      ctx.fillRect(x+1.1,y+1.4,w-1.8,h-2.2);
      if(tile){
        ctx.fillStyle='#46759980';ctx.beginPath();
        ctx.moveTo(x+w/2,y+3);ctx.lineTo(x+w-3,y+h/2);ctx.lineTo(x+w/2,y+h-3);ctx.lineTo(x+3,y+h/2);ctx.fill();
        ctx.fillStyle='#fbfce8';ctx.beginPath();ctx.arc(x+w/2,y+h/2,9,0,2*Math.PI);ctx.fill();
      }
    }
    for(let i=0;i<3500;i++){
      ctx.fillStyle=i%3?'#54514b0d':'#fff4e915';ctx.fillRect(rng()*n,rng()*n,1+rng()*3,1+rng()*11);
    }
  },{vertexColors:true,roughness:.81});
  mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;
  return mat;
}
function towerBlocks(m,root,glass,placements,resources){
  for(let variant=0;variant<3;variant++){
    const lots=placements.filter(p=>p.variant%3===variant);
    if(!lots.length)continue;
    const asset=createTokyoTower(T,variant);
    const pane=asset.children.find(mesh=>mesh.name.endsWith('.glass'));
    const oldMaterial=pane.material;glazeTower(pane,variant,glass);
    resources.add(oldMaterial);
    for(const src of asset.children) {
      const inst=new T.InstancedMesh(src.geometry,src.material,lots.length);
      const pivot=new T.Object3D();
      lots.forEach((p,i)=>{
        pivot.position.set(p.x,.009,p.z);pivot.rotation.y=p.turn;
        pivot.scale.set((p.width-.1)/12,p.height/commercialRises[variant],(p.depth-.1)/10);
        pivot.updateMatrix();inst.setMatrixAt(i,pivot.matrix);
      });
      inst.name='Shibuya commercial towers · '+src.name;inst.receiveShadow=true;
      inst.castShadow=src!==pane&&!src.name.endsWith('.lit');inst.computeBoundingSphere();
      root.add(inst);resources.add(inst);resources.add(src.geometry);
      if(src.material!==glass)resources.add(src.material);
    }
  }
}
export function makeFrontages({m,root,plan,sign,glass,resources}){
  const id=plan.district, palette=palettes[id];
  const exposure=courtyardLight(plan);
  const writer=(m,root,material,name,shadows)=>positionWriter(m,root,material,name,shadows,exposure);
  const japan=id==='tokyo'||id==='osaka',iberia=plan.language==='es'||id==='lisboa';
  const ny=id==='new-york', london=id==='london', brazil=id==='sao-paulo';
  const wall=writer(m,root,masonry(m,id),'Local masonry and party walls');
  const coping=writer(m,root,m.special('streetfront-trim',{vertexColors:true,roughness:.68,metalness:.16}),
    'Cornices, vents and metalwork');
  const windows=writer(m,root,glass,'Recessed occupied bays',false);
  const shader=m.special('commercial-mirror',{map:glass.map,vertexColors:true,emissive:0xd6f3ff,
    emissiveMap:glass.map,metalness:.44,roughness:.21});
  shader.userData.tokyoNight={day:.05,night:.56};
  addGlassOptics(shader,true);
  const curtain=writer(m,root,shader,'Blue and bronze office glazing',false);
  const roofs=roofBrush(m,root,writer);
  const brushes=[wall,coping,windows,curtain,roofs],set=(p,turn=p.turn||0)=>brushes.forEach(b=>b.origin(p.x,p.z,turn));
  const faces=backstreetBrush({m,plan,root,writer});
  const towers=[];
  for(const [i,p] of plan.lots.entries()){
    const rng=worldRandom((p.x*1117+p.z*887+i*67)>>>0);
    const w=p.width-.05,d=p.depth-.05,H=p.height||12,v=p.variant??i%7;
    const base=palette[(i+v)%palette.length];
    const occupied=p.shop!==false;
    const modern=(brazil&&v!==1)||(japan&&v%3===0)||(ny&&v===6)||(london&&v===5);
    const front=d/2,top=modern?3.92:3.62;
    set(p);
    if(commercialTower(id,p.width,p.height,v)){
      towers.push(p);
      // The original Blender towers modelled a glazed entrance but blank
      // returns. Here kiosks meet cross-streets, so finish all three other
      // faces in the same wall / glass draws as adjacent frontage. Local
      // dimensions account for the 12 x 10 metre Blender plinth recesses.
      const vh=H/commercialRises[v%3];
      // Roof slab and housing offsets are the local Blender bounds, not
      // the beacon's top. Keep the raised perimeter frame and set-back.
      const sx=(p.width-.1)/12,sz=(p.depth-.1)/10;
      // A narrow metal reveal caps the original illuminated box, and a
      // tenant panel faces exactly along its normal. Do not stretch the
      // glyphs over the entire width of the entrance.
      const tenant=new T.Group();
      tenant.position.set(p.x,.009,p.z);tenant.rotation.y=p.turn||0;root.add(tenant);
      const fascia=9.42*sx,label=Math.min(4.12*vh,fascia*.76),cy=3.447*vh;
      sign(tenant,(i*5+v)%12,0,cy,4.943*sz,label,.846*vh);
      for(const side of [-1,1]){
        const mid=side*(fascia+label)*.25;
        coping.panel(0x273843,mid,.009+cy,4.936*sz,(fascia-label)*.5+.03,.85*vh);
        for(const y of [-.15,0,.15])coping.panel(0x7e9096,mid,.009+cy+y*vh,4.945*sz,
          (fascia-label)*.5-.25,.037);
      }
      const deck=.009+H-2.718*vh;
      roofs.pitch((i+v)%8,0,deck+.03,0,sx*[9.20,10.4,8.72][v%3],sz*[7.07,8.3,6.53][v%3]);
      roofs.pitch(9,0,deck+1.668*vh+.026,-1.07*sz,4.13*sx,2.69*sz);
      const dx=sx*(v%3===2?2.5:3.15);
      for(const side of [-1,1]){
        coping.box(0xa6adac,side*dx,deck+.29,1.91*sz,1.43*sx,.57,1.37*sz);
        roofs.pitch(8,side*dx,deck+.596,1.91*sz,1.36*sx,1.31*sz);
      }
      for(const side of [1,2,3]){
        const back=side===2;
        const span=back?(p.width-.1)*.89:(p.depth-.1)*.84;
        const z=back?(p.depth-.1)*.453:(p.width-.1)*.487;
        const count=Math.max(2,Math.round(span/2)),step=span/count;
        set(p,(p.turn||0)+side*Math.PI/2);
        coping.box(grey,0,1.78*vh,z-.075,span,3.12*vh,.19);
        for(let k=0;k<count;k++){
          const x=(k+.5-count/2)*step;
          if(back&&k===1){
            coping.panel(lead,x,1.55*vh,z+.045,step*.88,3*vh);
            for(let slat=0;slat<5;slat++)
              coping.panel(dark,x,(2.15+.09*slat)*vh,z+.052,step*.62,.045*vh);
          }else{
            windows.panel(0xffffff,x,1.61*vh,z+.045,step-.11,2.6*vh,(k+3*i+side)%8,back?5:0);
            coping.panel(0x929693,x,1.1*vh,z+.055,step-.11,.062*vh);
          }
        }
        coping.box(dark,0,3.18*vh,z+.09,span+.04,.19*vh,.31,true);
        coping.box(0xc4c4ba,0,.18*vh,z+.015,span+.06,.33*vh,.14);
      }
      continue;
    }
    wall.box(base,0,H/2,0,w,H,d);
    coping.box(v%3===0?lead:stone,0,.19,0,w+.02,.38,d+.02);
    const levels=Math.max(1,Math.round((H-top)/3.12));
    const levelHeight=(H-top)/levels;
    const relief=regionalElevations&&reliefTier(id,i,v,modern);
    for(const side of [0,1,2,3]){
      const frontage=side===0, length=side%2?d:w,z=(side%2?w:d)/2;
      const count=Math.max(2,Math.round(length/(modern?2.05:ny||london?2.25:2.57)));
      const interval=(length-.44)/count;
      set(p,(p.turn||0)+side*Math.PI/2);
      if(relief)faces.origin(p.x,p.z,(p.turn||0)+side*Math.PI/2);
      for(let j=0;j<levels;j++){
        const y=top+(j+.5)*levelHeight;
        const h=levelHeight*(modern?.86:iberia?.75:.62);
        if(relief){
          upperBand(faces,{index:i,variant:v,side,floor:j,length,z:z+.034,
            low:top+j*levelHeight,high:top+(j+1)*levelHeight});
        }else for(let n=0;n<count;n++){
          const row=1+(j*13+i*3+side*5+Math.floor(n/2)*3+((n+j+i)%3===1?2:0))%7;
          const x=(n+.5-count/2)*interval,width=interval*(modern?.974:london?.59:iberia?.62:.77);
          if(!modern&&side!==0&&(j+3*n+v)%13===1)continue;
          if(modern){
            curtain.panel([0xadc6d1,0x86a4ad,0x9db1b8,0x879aab][(j+v+side)%4],x,y,z+.019,width,h,(n+v+side)%8,row);
          }else {
            coping.panel(v%2?dark:grey,x,y,z+.015,width+.15,h+.17);
            windows.panel(0xffffff,x,y,z+.031,width,h,(i+3*n+side)%8,row);
            if(frontage&&london){
              coping.panel(stone,x,y,z+.056,width+.035,.06);
              coping.panel(stone,x,y,z+.056,.055,h);
            } else if(frontage&&iberia&&v%2===1) {
              for(const dir of [-1,1])coping.panel(v===1?0x53706b:0x3a4842,x+dir*(width+.3)/2,y,z+.062,.24,h+.12);
            }
          }
        }
        if(frontage){
          const ledge=!relief&&(iberia||brazil||japan&&v%2===1);
          const depth=ledge?.57:.19;
          coping.box(iberia?stone:modern?grey:base,0,top+j*levelHeight+.09,z+depth*.42,
            length-.2,.17,depth,true);
          if(ledge&&j%2===v%2){
            const y0=top+j*levelHeight;
            coping.box(dark,0,y0+.96,z+.48,length-.35,.061,.047,true);
            for(let x=.35-length/2;x<length/2-.22;x+=.48)
              coping.panel(0x3f4548,x,y0+.53,z+.48,.038,.83);
            if(j===0&&iberia)coping.box(0x936444,-length*.22,y0+.27,z+.25,1.22,.23,.28);
          }
        }
      }
      if(!frontage){
        // Rear service entrances and side glazing at eye level.
        for(let k=0;k<count;k++) {
          const x=(k+.5-count/2)*interval;
          if(side===2&&k===0)coping.panel(lead,x,1.31,z+.035,1.25,2.62);
          else windows.panel(0xffffff,x,1.77,z+.02,interval*.7,1.64,(v+k)%8,4);
        }
      }
    }
    set(p);
    // Ground-floor bay divisions, deep reveals and bevel-like contrasting
    // bands give glazing visible thickness when seen along a street.
    const bays=Math.max(2,Math.round(w/2.3)),pitch=(w-.48)/bays;
    for(let k=0;k<bays;k++){
      const x=(k+.5-bays/2)*pitch;
      windows.panel(0xffffff,x,1.6,front+.037,pitch-.12,2.62,
        japan?(k+i)%8:1+3*((k+i)%2)+(v%2),occupied?0:3);
      coping.box(v%2?dark:grey,x-pitch/2,1.64,front+.062,.11,2.75,.18);
    }
    coping.box(lead,0,3.03,front+.078,w-.16,.18,.26,true);
    if(occupied){
      const entry=new T.Group();
      entry.position.set(p.x,.005,p.z);entry.rotation.y=p.turn||0;root.add(entry);
      sign(entry,(i*5+v)%12,0,3.355,front+.057,w*.79,.65);
      if(i%3!==0){
        const awning=ny?0x355e49:london?0x672f32:iberia?0x984e43:brazil?0x3b666b:0x474d54;
        coping.box(awning,0,2.92,front+.39,w*.9,.09,.92,true);
        coping.box(awning,0,2.79,front+.83,w*.91,.22,.073,true);
      }
      if(japan&&i%4===0){
        coping.box(0x49525e,w*.43,5.17,front+.64,.12,3.62,.98,true);
        for(const side of [-1,1])sign(entry,(i+3)%12,w*.43+side*.067,5.22,front+.63,.925,.51,side*Math.PI/2);
      }
    }
    // Stepped parapets, HVAC plinths, extract housings and alternate roof
    // profiles break repetitive rooflines both at street level and from above.
    const gable=id==='lisboa'||london&&v%2===0;
    if(gable){
      const rise=Math.min(2.4,d*.18),topY=H+rise,cell=(london?12:14)+(i%4===0?1:0);
      const l=-w*.51,r=w*.51;
      roofs.pitch(cell,0,H,(front+.11)/2,r-l,front+.11,topY);
      roofs.pitch(london?12:14,0,topY,-(front+.11)/2,r-l,front+.11,H);
      for(const side of [-1,1]){
        const x=w*.5*side;
        wall.face(base,[[x,H,side*front],[x,H,-side*front],[x,topY,0],[x,topY,0]]);
      }
      coping.box(london?base:stone,-w*.32,topY-.16,0,.66,2.36,.64);
      coping.box(lead,-w*.32,topY+1.07,0,.81,.16,.77);
    }else{
      coping.box(v%2?lead:base,0,H+.08,0,w+.18,.2,d+.18,true);
      roofs.pitch((3*v+i)%8,0,H+.215,0,w-.14,d-.14);
      if((v+i)%3!==0){
        // A raised, open roof coping; retain the recessed deck between it.
        const height=i%2?.32:.5;
        for(const side of [-1,1]){
          coping.box(v%3?base:stone,side*(w*.5-.012),H+.18+height*.5,0,.136,height,d+.085);
          coping.box(v%3?base:stone,0,H+.18+height*.5,side*d*.5,w-.16,height,.136);
        }
      }
      const plant=(v===1||v===6?2.05:1.35)*(i%3===0?1.3:1);
      coping.box(0x979a95,-w*.15,H+plant*.5+.22,-d*.1,w*.38,plant,d*.34);
      coping.box(lead,-w*.15,H+plant+.24,-d*.1,w*.4,.14,d*.36);
      roofs.pitch(v%3===1?10:9,-w*.15,H+plant+.33,-d*.1,w*.36,d*.32);
      if(w>6){
        coping.box(0xc1bfb8,w*.24,H+.67,d*.14,1.8,.89,1.25);
        roofs.pitch(8,w*.24,H+1.14,d*.14,1.65,1.17);
        for(let n=0;n<4;n++)coping.panel(grey,w*.24,H+.43+n*.15,d*.14+.64,1.58,.077);
      }
      if(v%2===0&&d>6){
        const thickness=.15;
        coping.box(0x6e7579,-w*.161,H+.22+thickness*.5,d*.282,w*.415,thickness,d*.206);
        roofs.pitch(i%3?10:11,-w*.161,H+.226+thickness,d*.282,w*.407,d*.201);
      }
      if((v+i)%4===0){
        coping.box(grey,-w*.31,H+plant+1.51,-d*.19,.074,3.5,.074);
        coping.box(grey,-w*.31,H+plant+2.7,-d*.19,1.01,.058,.067);
      }
    }
  }
  drawBackstreets({faces,plan,palette,coping,wall,roofs});
  dressSpecialRoofs(plan,roofs,coping);
  brushes.forEach(b=>b.flush());
  towerBlocks(m,root,glass,towers,resources);
}
