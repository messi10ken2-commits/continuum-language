// All shop shells use a 14 x 12 m footprint. Keep detailing tight to the
// side walls, leaving the entry, transit passages and back signs clear.
export function finishRoom(root,meshes,{height,trim,accent,compact=false,open=false}){
  const edge=compact?6.84:6.94;
  const box=(m,x,y,z,w,h,d)=>meshes.shape(root,'box',m,[x,y,z],[w,h,d]);
  for(const side of [-1,1]){
    const x=side*edge;
    box(trim,x,.088,0,.093,.17,11.86);
    if(!compact)box(accent,x-side*.015,.19,0,.105,.032,11.87);
    if(open)continue;
    box(trim,x,height-.14,0,.19,.18,11.88);
    if(compact)continue;
    box(accent,x-side*.052,height-.24,0,.14,.034,11.86);
    // Recessed ventilation strips and their slats, above the display bays.
    for(const z of [-3.4,3.4]){
      box(trim,x,height-.395,z,.085,.225,1.48);
      for(let i=0;i<4;i++)box(accent,x-side*.051,height-.47+i*.05,z,.024,.019,1.39);
    }
  }
  // Draw the grounding of furniture in one instanced batch. Ignore hanging
  // objects, narrow wall panels, oversized floors and off-room scenery.
  root.updateMatrixWorld(true);
  const feet=[];
  root.traverse(o=>{
    if(!o.isMesh||o.geometry.type!=='BoxGeometry'||o.material.transparent)return;
    const e=o.matrixWorld.elements,w=Math.hypot(e[0],e[2]),d=Math.hypot(e[8],e[10]);
    if(Math.abs(e[13]-Math.abs(e[5])*.5)>.05||Math.abs(e[5])<.22||
       Math.abs(e[4])+Math.abs(e[6])>.01||Math.abs(e[12])>6.8||Math.abs(e[14])>5.9||
       Math.min(w,d)<.035||Math.max(w,d)>5.5||feet.length>=160)return;
    feet.push([e[12],e[14],w,d,Math.atan2(-e[2],e[0])]);
  });
  for(const [x,z,w,d,angle] of feet){
    const shade=meshes.contact(root,x,z,w*1.45+.26,d*1.45+.26);
    shade.position.y=.009;
    shade.rotation.order='YXZ';shade.rotation.y=angle;
    shade.userData.worldBatch=true;
  }
}

// A single view spans neighbouring panes. The glazing and mullions in front
// still move relative to it as the learner walks through the room.
export function streetView(meshes,city='tokyo'){
  const material=meshes.canvasMaterial('street-view-'+city,(ctx,n)=>{
    const brick=['london','new-york'].includes(city);
    const plaster=['madrid','barcelona','lisboa'].includes(city);
    const walls=brick?['#965f4a','#845d52','#ad8266']:plaster?['#dcbf89','#d4a078','#e8d7bc']:['#98a5a8','#bfbdb5','#bbc6c4'];
    const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
    const sky=ctx.createLinearGradient(0,0,0,n);
    sky.addColorStop(0,'#90afc2');sky.addColorStop(.54,'#ebe6d7');sky.addColorStop(1,'#c0bbaa');
    rect(sky,0,0,n,n);
    for(let i=0;i<6;i++){
      const x=i*180-20,y=[78,145,18,90,125,52][i];
      rect(walls[i%3],x,y,178,810-y);
      rect('#504f4f70',x,y,12,810-y);
      rect('#595954',x,y-8,178,12);
      for(let row=0;row<3;row++)for(let j=0;j<3;j++){
        const u=x+21+j*51,v=460-row*139;
        rect('#e4ddc7',u-3,v-4,40,99);
        rect('#40535d',u,v,34,90);
        rect('#8299a0',u+2,v+3,30,39);
        rect('#d5cbba',u+16,v,2,90);
        rect('#373c4140',u-4,v+96,42,10);
      }
      rect('#2b3e45',x+9,626,160,175);
      rect(['#774638','#386160','#a88452'][i%3],x+4,600,170,55);
      for(let j=0;j<5;j++)rect('#e4cca3',x+14+j*31,677,24,84);
    }
    rect('#aba9a0',0,808,n,46);rect('#ece1c7',0,850,n,8);
    rect('#515a61',0,858,n,114);rect('#bbb7a7',0,972,n,52);
    for(let i=0;i<9;i++)rect('#d5d5bb',i*132,916,74,6);
    for(const x of [95,430,875]){
      rect('#574c3f',x,440,11,396);
      for(let i=0;i<90;i++){
        ctx.fillStyle=['#344f40','#516945','#687f54','#8c9d64'][i%4];
        ctx.beginPath();ctx.ellipse(x+Math.sin(i*3.9)*68,425+Math.cos(i*5.8)*119,18+i%17,35+i%23,0,0,Math.PI*2);ctx.fill();
      }
    }
  },{color:0x737c82,roughness:1,emissive:0xffffff});
  material.emissiveMap=material.map;
  material.userData.tokyoNight={day:.76,night:.09};
  return material;
}
