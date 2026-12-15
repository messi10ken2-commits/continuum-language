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

export function addCityDetail({district,meshes,root,THREE}){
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
    // Directional kerb markings along the existing Southbank bus corridor.
    for(const x of[27.18,27.32,32.68,32.82])box(root,0xc9ab50,x,.102,0,.055,.012,76);
    for(let i=-6;i<=6;i++)box(root,0xe0ddcf,30,.102,i*5.8,.1,.012,2.5);
    for(const [x,z]of[[-6,9],[6,21]])meshes.sign(root,'SOUTH BANK  SE1',[x,3.38,z+.1],2.54,'#f3eee1','#252634',{height:.42});
  }
}
