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
