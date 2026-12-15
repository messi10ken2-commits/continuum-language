import {londonCrossingZ} from './continuum-world-station-layout.mjs';

// Observational studies only: Picture This Photography's SoHo fire escapes;
// Cogent Heritage's Southwark Street study. Every pixel here is procedural.
export const tenants = {
  'new-york': ['LENOX DELI','CANAL PRINT','WATER ST BOOKS','DAILY BAGELS','VILLAGE VINYL','RIVER BAKERY','GRAND FLOWERS','THE LOFT','CORNER SLICE','HUDSON HARDWARE','BEAN & RYE','EAST COFFEE','UPTOWN ↑','← WEST SIDE','DOWNTOWN ↓','RIVER WALK →'],
  london: ['RIVER PRESS','THE COPPER FOX','MILL BOOKS','BRIDGE TEAS','LANE RECORDS','ARCH BAKERY','STATIONERY','SOUTH POTTERY','THE WEAVER','MARKET GREENS','LANTERN COFFEE','FLOWER STALL','← RIVERSIDE','CITY ↑','MARKET →','SOUTH BANK ↓']
};

// One repeated elevation shared by the previously blank gables and party walls.
// Four bays by four storeys, with varying occupancy and reflections.
function elevation(c,n,ny){
  let seed=ny?295:725;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const rect=(ink,...args)=>{c.fillStyle=ink;c.fillRect(...args);};
  rect(ny?'#a77b64':'#ad9278',0,0,n,n);
  for(let j=0;j<112;j++)for(let i=-1;i<40;i++){
    const tone=Math.floor(rand()*19);
    rect('rgb('+(130+tone)+','+((ny?72:91)+tone)+','+((ny?54:65)+tone)+')',(i+(j%2)*.5)*25.6,j*n/112,25,8.4);
  }
  for(let i=0;i<180;i++)rect('rgba(47,32,27,.055)',rand()*n,rand()*n,1+rand()*10,rand()*80);
  for(let y=0;y<n;y+=256){
    rect('#342b2766',0,y+5,n,11);rect('#dac7a6',0,y,n,7);
    for(let x=0;x<n;x+=256){
      c.save();c.translate(x,y);
      const trim=ny?'#d6c9af':'#e3d7bf';
      rect('#362c2b99',57,48,154,179);rect(trim,52,40,152,175);
      c.beginPath();c.arc(128,85,76,Math.PI,Math.PI*2);c.fill();
      rect('#282a29',64,53,128,152);
      const pane=c.createLinearGradient(71,56,178,200);
      pane.addColorStop(0,'#94a9ae');pane.addColorStop(.45,'#536773');pane.addColorStop(1,'#242e32');
      rect(pane,69,59,118,142);
      for(let k=0;k<4;k++){const h=rand()*65;rect('#19262970',69+29*k,201-h,29,h);}
      if(rand()>.5)rect('#dfb88799',70,60,116,rand()*65+8);
      rect('#151d2055',68,55,120,12);rect(trim,125,56,5,149);
      rect(trim,65,122,124,6);rect('#443d3577',43,219,172,13);rect(trim,40,211,176,9);
      if(ny){for(const xx of[23,225]){rect('#523d3288',xx+5,14,13,237);rect(trim,xx,17,9,230);rect(trim,xx-4,12,17,10);}}
      else{rect('#f2ead9',119,11,18,27);rect('#655d51',68,82,122,3);}
      c.restore();
    }
  }
}

export function addCityDetail({district,meshes,root,THREE,glass,glow}){
  const ny=district==='new-york';
  if(!ny&&district!=='london')return;
  const wall=meshes.canvasMaterial('street-bays-'+district,(c,n)=>elevation(c,n,ny),{roughness:.79});
  wall.map.wrapS=wall.map.wrapT=THREE.RepeatWrapping;wall.map.needsUpdate=true;
  const iron=ny?0x263b3e:0x273f3d, limestone=ny?0xd2b98f:0xe0d3ae;
  const box=(parent,m,x,y,z,w,h,d)=>meshes.shape(parent,'box',m,[x,y,z],[w,h,d]);
  // Mirror each elevation's outward normal, keeping visible surfaces inside
  // the building's collision margin. Height/width follow the live place model.
  const lots=ny?[['tokyo_cafe',15,13,12],['tokyo_konbini',15,13,12],['tokyo_bookshop',18,22,18],['tokyo_music',8,12,25],['tokyo_asahi',10,12,22]]:
    [['osaka_station_hall',11,10,13],['osaka_takoyaki',11,10,13],['osaka_arcade',11,10,13],
     ...[-1,1].flatMap(s=>Array.from({length:5},(_,i)=>['scenic-'+s+'-'+i,10,7,12+i%3*3]))];
  for(const [name,w,d,h] of lots){
    const lot=root.getObjectByName(district+':'+name);
    if(!lot)continue;
    const scenic=name.startsWith('scenic-');
    for(const s of[-1,1]){
      const panel=new THREE.PlaneGeometry(d-.1,h-4.46);
      const uv=panel.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.round(d/2.8)/4,uv.getY(i)*Math.round((h-4.46)/3.15)/4);
      const face=meshes.custom(lot,panel,wall);
      face.position.set(s*(w/2+.018),(h+4.4)/2,0);face.rotation.y=s*Math.PI/2;
      if(!scenic){
        box(lot,limestone,s*(w/2+.07),4.39,0,.19,.18,d);
        box(lot,iron,s*(w/2+.06),2.13,-d*.36,.09,4.22,.1);
      }
    }
    if(scenic)continue;
    if(name==='osaka_station_hall'&&glass&&glow){
      // Seen head-on from the South Bank crossing. The real entrance is on
      // the next face, so use a route board, not another non-working door.
      // Everything sits within 20 cm of the wall and reuses the shop atlas.
      const flank=new THREE.Group();flank.name='southbank-terminal-approach';
      flank.position.set(-w/2,0,0);flank.rotation.y=-Math.PI/2;lot.add(flank);
      box(flank,limestone,0,.28,.047,d-.03,.38,.11);
      for(const x of [-3.15,3.15]){
        box(flank,iron,x,2.1,.035,2.26,2.92,.094);
        box(flank,glass,x,2.10,.089,2.05,2.70,.029);
        box(flank,iron,x,2.1,.118,.064,2.75,.031);
        box(flank,iron,x,2.83,.12,2.12,.066,.04);
        box(flank,limestone,x,.64,.081,2.47,.16,.206);
        box(flank,limestone,x,3.59,.067,2.49,.17,.192);
      }
      // Keep the bottom line above the avatar in the straight-on phone view.
      box(flank,limestone,0,3.125,.045,3.35,2.026,.103);
      box(flank,iron,0,3.125,.105,3.19,1.902,.056);
      box(flank,iron,0,4.164,.095,3.51,.124,.188);
      box(flank,glow,0,4.078,.137,2.86,.049,.045);
      meshes.sign(flank,'DEPARTURES →',[0,3.742,.147],3,'#182f34','#ffe4ac',{height:.58});
      meshes.sign(flank,'NEW YORK',[0,3.104,.147],3,'#182f34','#fff7e4',{height:.56});
      meshes.sign(flank,'Check-in →',[0,2.518,.147],3,'#284640','#fff7e4',{height:.46});
    }
    const front=d/2;
    box(lot,iron,0,h-.39,front+.09,w,.12,.22);
    box(lot,limestone,0,h-.2,front+.19,w+.36,.26,.47);
    for(let i=0;i<w-1;i++)box(lot,limestone,i-(w-2)/2,h-.53,front+.17,.15,.23,.32);
    if(ny){
      // Riveted side stays under the existing fire-escape landings.
      const x=(w-1.2)/3;
      for(let y=4.56;y<h-2;y+=3.15)for(const sign of[-1,1]){
        const stay=box(lot,iron,x+sign*.99,y-.29,front+.68,.055,.055,1.27);
        stay.rotation.x=-.48;
      }
      for(const y of[1.32,2.16,3.26])meshes.shape(lot,'cylinder',iron,[1,h+y,-1],[1.124,.052,1.124]);
    }else{
      for(const x of[-w*.43,w*.43]){
        box(lot,limestone,x,h+.38,0,.34,.77,d);
        for(const y of[4.7,7.85,11])box(lot,limestone,x,y,front+.23,.5,.29,.49);
      }
    }
  }
  if(ny){
    for(const x of[-7,7]){
      for(let i=0;i<3;i++){
        const lens=meshes.shape(root,'cylinder',[0xc44932,0x775938,0x345749][i],[x,5.5-i*.29,2.32],[.1,.06,.1]);
        lens.rotation.x=Math.PI/2;
      }
      meshes.sign(root,x<0?'Hudson St':'West Broadway',[x,4.34,5.12],2.45,'#245441','#f0efe6',{height:.45});
    }
  }else{
    for(const [x,z]of[[-6,9],[6,21]])meshes.sign(root,'SOUTH BANK  SE1',[x,4.054,z+.1],2.54,'#f3eee1','#252634',{height:.42});
    // The station door opens at z=20.5. Ground messages face people stepping
    // off either kerb, rather than motorists. The arms reuse the forecourt
    // lamp columns at x=±6: no new posts on the path or in the road.
    const paint=meshes.surface('concrete',1,0xfff9df),yellow=meshes.surface('concrete',1,0xfcc66b);
    const line=(x,z,w,d,finish=paint)=>{
      const mark=box(root,finish,x,.073,z,w,.004,d);mark.castShadow=false;return mark;
    };
    // The lamp standards at z=21 belong beside, not in, the zebra.
    const crossing=londonCrossingZ;
    for(const x of [-2.5,-1.5,-.5,.5,1.5,2.5])line(x,crossing,.49,2.73);
    const amber=meshes.special('station-beacon-en',{color:0xefb347,emissive:0xf99322,emissiveIntensity:.26,roughness:.37});
    amber.userData.tokyoNight={day:.26,night:.95};
    for(const side of [-1,1]){
      const caution=meshes.sign(root,'LOOK RIGHT →',[side*3.41,.079,crossing],2.67,'#00000000','#f4f2dc',{height:.47});
      caution.rotation.set(-Math.PI/2,0,side*Math.PI/2);
      for(const sign of [-1,1]){
        const stride=sign<0?1.40:1.53;
        for(let i=0;i<(sign<0?3:4);i++){
          const zig=line(side*3.59,crossing+sign*(2.67+i*stride),.097,stride*1.045);
          zig.rotation.y=side*sign*(i%2?.242:-.242);
        }
        if(side===-sign)line(side*1.93,crossing+sign*1.81,3.03,.12);
        for(const x of [3.73,3.89])line(side*x,sign>0?30.69:5.44,.057,sign>0?6.54:2.72,yellow);
      }
      box(root,iron,side*5.37,2.73,21,1.29,.085,.105);
      for(let k=0;k<5;k++)box(root,k%2?paint:iron,side*4.75,2.755+.121*k,21,.085,.122,.089);
      meshes.shape(root,'sphere',amber,[side*4.75,3.46,21],[.164,.164,.164]);
    }
    // Keep the red learner car in its bay, clear of double-yellow lines.
    for(const z of [7.37,12.63])line(-2.55,z,2.38,.073);
    for(const z of [8.3,11.2,14.1,27.6,30.5,33.4])line(0,z,.083,1.09);
  }
}

// The boulevard's navigable footprint is assigned by the expansion plan.
// Vary section, silhouette, and depth within that footprint rather than
// repainting the same generic tower. Put the strongest changes near the crossing.
export function addBoulevard({meshes,root,THREE,district,lots,displayGlass}){
 const ny=district==='new-york'; if(!ny&&district!=='london')return;
 const wall=meshes.canvasMaterial('street-bays-'+district,(c,n)=>elevation(c,n,ny),{roughness:.79});
 wall.map.wrapS=wall.map.wrapT=THREE.RepeatWrapping;
 const brick=ny?0x8b5745:0x966749,trim=ny?0xc2ae94:0xe0c7aa,roof=0x383e40,iron=0x283c3c;
 const glass=displayGlass||meshes.special('boulevard-window-'+district,{color:0x37474c,roughness:.46,emissive:0xe8b57e,emissiveIntensity:.15});
 if(!displayGlass)glass.userData.tokyoNight={day:.05,night:.42};
 const blueGlass=ny?0x657d8c:glass;
 const b=(p,m,x,y,z,w,h,d)=>meshes.shape(p,'box',m,[x,y,z],[w,h,d]);
 const cyl=(p,m,x,y,z,w,h)=>meshes.shape(p,'cylinder',m,[x,y,z],[w,h,w]);
 const archGeo=new THREE.TorusGeometry(1,.095,5,9,Math.PI);
 const quarter=new THREE.CircleGeometry(1,12,0,Math.PI);
 let usedArches=false;
 // Two tints, one atlas. Small occupied rooms reuse the identical UV
 // region as their window, retaining blinds/muntins as the city gets dark.
 // Batching costs two material groups, no per-flat lights and no new maps.
 const sand=meshes.special('warehouse-wash-'+district,{map:wall.map,color:ny?0xd6e2ee:0xddd5c7,roughness:.8});
 const lit=meshes.special('warehouse-rooms-'+district,{map:wall.map,emissiveMap:wall.map,
   emissive:0xff9e50,emissiveIntensity:0,roughness:.52});
 lit.userData.tokyoNight={day:0,night:2.42};
 let seed=ny?327:429;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 let facade=wall;
 const elevationPanel=(p,w,h,z,wscale,hscale,base)=>{
   const g=new THREE.PlaneGeometry(w,h),u=g.attributes.uv;
   const cols=4*wscale,rows=4*hscale,dx=w/cols,dy=h/rows;
   const x0=Math.floor(rand()*4),y0=Math.floor(rand()*4);
   for(let i=0;i<u.count;i++)u.setXY(i,x0/4+u.getX(i)*wscale,y0/4+u.getY(i)*hscale);
   meshes.custom(p,g,facade).position.set(0,base+h/2,z);
   const points=[],uv=[],indices=[];
   for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    if(rand()>.218)continue;
    const i=points.length/3;
    const top=rand()<.4?.659:.768;
    for(const [x,y] of [[.27,.215],[.73,.215],[.73,top],[.27,top]]){
     points.push(-w/2+dx*(col+x),base+dy*(row+y),z+.018);
     uv.push((x0+col+x)/4,(y0+row+y)/4);
    }
    indices.push(i,i+1,i+2,i+2,i+3,i);
   }
   if(!indices.length)return;
   const rooms=new THREE.BufferGeometry();
   rooms.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   rooms.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
   rooms.setIndex(indices);rooms.computeVertexNormals();
   meshes.custom(p,rooms,lit).castShadow=false;
 };
 for(const lot of lots){
   const [x,z]=Array.isArray(lot)?lot:[lot.x,lot.z];
   if(!Number.isFinite(x)||!Number.isFinite(z))continue;
   const p=new THREE.Group();p.position.set(x,0,z);p.rotation.y=lot.turn??(x<0?Math.PI/2:-Math.PI/2);root.add(p);
   const order=Math.round(z/12),variety=(order+(x>0?1:0))%3;
   facade=variety===1?sand:wall;
   const width=11.8,front=4.97,h=lot.height??(ny?15+variety*4.8:9.1+variety*2.9);
   // Reserve the full profile including exterior stairs within the parcel.
   if(lot.kind)p.scale.set((lot.width-.16)/12,1,(lot.depth-.12)/11.9);
   p.name=district+'-boulevard-'+x+'-'+z;
   b(p,brick,0,h/2,0,width,h,9.9);
   elevationPanel(p,width-.16,h-4.05,front+.015,1,(Math.floor((h-4)/3.2))/4,4.03);
   const back=new THREE.Group();p.add(back);back.rotation.y=Math.PI;
   elevationPanel(back,width-.16,h-4.05,front+.012,1,Math.floor((h-4)/3.2)/4,4.03);
   for(const edge of [-1,1]){
     const q=new THREE.Group();p.add(q);q.position.x=edge*(width/2+.017);q.rotation.y=edge*Math.PI/2;
     elevationPanel(q,9.8,h-4.05,0,.75,(Math.floor((h-4)/3.2))/4,4.03);
     // The side wall faces other streets at corner lots; continue the trim
     // and alternate display glazing up to the delivery door.
     b(q,trim,0,3.91,.12,9.89,.19,.23);
     for(let j=-1;j<=1;j++){
       b(q,iron,j*2.82,1.97,.031,2.39,3.15,.116);
       b(q,glass,j*2.82,1.99,.113,2.17,2.86,.069);
       b(q,iron,j*2.82,2.67,.166,2.3,.07,.055);
     }
   }
   b(p,trim,0,4,front+.09,width,.25,.22);
   const sign=tenants[district][lots.indexOf(lot)%12];
   const canopy=ny?0x31473c:0x3a4755;
   b(p,canopy,0,4.38,front+.24,8.94,.68,.23);
   meshes.sign(p,sign,[0,4.38,front+.37],8.59,ny?'#31473c':'#3a4755','#fcf1d2',{height:.62});
   for(const xx of [-2.88,0,2.88])b(p,iron,xx,1.78,front+.12,.12,3.48,.19);
   for(const xx of [-1.4,1.4]){
     b(p,iron,xx,1.6,front+.19,2.22,3.17,.07);
     b(p,glass,xx,1.77,front+.24,2.03,2.54,.06);
     b(p,trim,xx+.76,1.23,front+.32,.042,.44,.04);
   }
   if(ny){
     // Cast-iron shops, tall columns, gridded glazing, balcony silhouette.
     for(const x0 of[-4.4,-1.47,1.47,4.4]){
       b(p,glass,x0,1.94,front+.03,2.52,3.22,.055);
       b(p,iron,x0-1.31,1.95,front+.14,.18,3.67,.31);
       b(p,iron,x0,2.79,front+.10,2.53,.095,.14);
     }
     for(const [y,reach] of [[h-.27,.68],[h,.91]]) b(p,trim,0,y,front+reach*.34,width+.26,.24,reach);
     const fireX=x<0?3.85:-3.85;
     for(let y=5.2,i=0;y<h-2;y+=3.15,i++){
       b(p,iron,fireX,y,front+.44,2.08,.12,.84);
       b(p,iron,fireX,y+.82,front+.83,2.08,.06,.05);
       for(const k of[-1,-.5,0,.5,1])b(p,iron,fireX+k,y+.4,front+.83,.045,.83,.045);
       if(i){const stair=b(p,iron,fireX,y-1.58,front+.54,3.73,.16,.31);stair.rotation.z=i%2?1.02:-1.02;}
     }
     if(variety!==0){
        const waterX=x<0?-2.2:2.2;
        for(const dx of[-.6,.6])b(p,iron,waterX+dx,h+.54,-1,.12,1.05,1.34);
        cyl(p,0x877255,waterX,h+2,-1,1.13,1.95);
        for(const y of[1.24,2.5])cyl(p,iron,waterX,h+y,-1,1.17,.055);
        meshes.shape(p,'cone',roof,[waterX,h+3.18,-1],[1.2,.56,1.2]);
     }
   }else{
     // Southwark warehouse arches and load-bearing piers, then a raised
     // stone cornice and roof valleys. Keep them low enough for open sky.
     for(const xx of[-4,-1.35,1.35,4]){
       b(p,glass,xx,1.44,front+.03,1.99,2.78,.06);
       for(const s of[-1,1]) b(p,trim,xx+s*1.022,1.31,front+.12,.14,2.65,.28);
       const a=meshes.custom(p,archGeo,trim);usedArches=true;
       a.position.set(xx,2.76,front+.16);a.scale.set(1.02,1.02,1);
       b(p,trim,xx,3.8,front+.29,.27,.35,.30);
       const top=meshes.custom(p,quarter,glass);top.position.set(xx,2.74,front+.032);top.scale.set(.976,.961,1);
       top.castShadow=false;
     }
     b(p,trim,0,h-.15,front+.09,width+.17,.27,.54);
     for(const side of[-1,1]){
        const slope=b(p,roof,0,h+.78,side*2.5,width+.21,.16,5.27);
        slope.rotation.x=side*.32;
        b(p,brick,side*4.05,h+1.16,-1.8,.91,2.25,.74);
        b(p,trim,side*4.05,h+2.27,-1.8,1.03,.17,.87);
     }
   }
 }
 if(ny||!usedArches)quarter.dispose();
 if(ny)archGeo.dispose();
 // Multi-layered setbacks rise beyond the southern bound. Lamps and
 // traffic signals are attached to the new route graph, not pre-set XYZs.
 if(ny)for(const [x,z,h] of [[-33,217,32],[30,217,40],[-19,217,43],[16,217,29]]){
    b(root,roof,x,h/2,z,13,h,12);b(root,blueGlass,x,h+3,z,9,6,8);b(root,trim,x,h+8,z,5,4,5);
    for(let f=4;f<h-2;f+=4)b(root,blueGlass,x,f,z-6.02,12.9,.95,.045);
 }
}
