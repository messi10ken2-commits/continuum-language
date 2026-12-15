import * as THREE from 'three';
// Asahi Spire: a fictional copper diagrid with a narrow waist, a flared
// glazed lantern and two unequal broadcast fins. Preserve the scene key.
export function makeTokyoTower(meshes,parent){
 const root=new THREE.Group();root.name='あさひ光塔 / Asahi Spire';root.position.set(0,0,-120);parent.add(root);
 const copper=meshes.special('asahi-brushed-copper',{color:0xb76338,roughness:.53,metalness:.48,emissive:0xf39c43,emissiveIntensity:0}),steel=meshes.special('asahi-gunmetal',{color:0x364c56,roughness:.49,metalness:.32,emissive:0x5ebaca,emissiveIntensity:0}),glass=meshes.special('asahi-lantern-glass',{color:0x2b5962,roughness:.18,metalness:.4,emissive:0xa2f6fa,emissiveIntensity:.02});
 for(const m of[copper,steel])m.userData.tokyoNight={day:0,night:m===copper?.38:.2};glass.userData.tokyoNight={day:.02,night:.62};
 const b=(m,p,s)=>meshes.shape(root,'box',m,p,s),beam=(a,z,w=.13,material=null)=>{
  const pa=new THREE.Vector3(...a),pz=new THREE.Vector3(...z),y=(a[1]+z[1])/2,paint=material||(y>36?steel:copper),part=b(paint,pa.clone().add(pz).multiplyScalar(.5).toArray(),[w,pa.distanceTo(pz),w]);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),pz.sub(pa).normalize());return part;
 };
 const levels=[[.2,7.2],[6,5.6],[12,3.4],[18,2.2],[23,1.48],[28,1.12],[33,1.42],[37,2.13],[41,3.1]];
 for(let n=0;n<levels.length-1;n++){
  const[y,r]=levels[n],[yy,rr]=levels[n+1],width=n<4?.22:.12;
  for(const sx of[-1,1])for(const sz of[-1,1])beam([sx*r,y,sz*r],[sx*rr,yy,sz*rr],width);
  for(const side of[-1,1]){
   beam([-r,y,side*r],[r,y,side*r],.11);beam([side*r,y,-r],[side*r,y,r],.11);
   if(n>0){beam([-r,y,side*r],[rr,yy,side*rr],.085);beam([r,y,side*r],[-rr,yy,side*rr],.085);beam([side*r,y,-r],[side*rr,yy,rr],.085);beam([side*r,y,r],[side*rr,yy,-rr],.085);}
   if(n<5){const my=(y+yy)/2,mr=(r+rr)/2;beam([-mr,my,side*mr],[mr,my,side*mr],.07);beam([side*mr,my,-mr],[side*mr,my,mr],.07);}
  }
 }
 for(const x of[-7.2,7.2])for(const z of[-7.2,7.2])b(meshes.surface('concrete',2,0x92968d),[x,.04,z],[1.7,.6,1.7]);
 b(steel,[0,20.6,0],[.62,41,.62]);
 // Paired walkway girders and a service cage behind the main trusses.
 for(const side of [-1,1]){
  for(const x of [-.54,.54])b(copper,[x,14,side*.54],[.085,17,.085]);
  for(const y of [8,11,14,17,20]){
   beam([-.54,y,side*.54],[.54,y+1.5,side*.54],.065,steel);
   beam([.54,y+1.5,side*.54],[-.54,y+3,side*.54],.065,steel);
  }
  for(const [y,r] of levels.slice(1,5)){
   b(copper,[0,y+.29,side*r],[r*2,.085,.09]);
   b(copper,[side*r,y+.29,0],[.09,.085,r*2]);
  }
 }
 function deck(y,r,h){
  const ring=(material,yy,rr,hh)=>{const o=meshes.custom(root,new THREE.CylinderGeometry(rr,rr,hh,8),material);o.position.y=yy;return o;};
  ring(steel,y-h/2-.1,r+.18,.18);ring(glass,y,r,h);ring(copper,y+h/2+.12,r+.2,.18);
  // Two stacked glazing bands, underslung braces and an inset plant penthouse.
  ring(steel,y-.08,r+.025,.075);
  ring(steel,y+h/2+.32,r*.74,.24);
  ring(copper,y-h/2-.31,r*.79,.19);
  for(let n=0;n<8;n++){
   const a=n*Math.PI/4, x=Math.sin(a)*r,z=Math.cos(a)*r;
   const mid=a+Math.PI/8;
   b(steel,[x,y,z],[.08,h+.08,.08]);
   b(steel,[Math.sin(mid)*r*.924,y,Math.cos(mid)*r*.924],[.06,h+.08,.06]);
   beam([x*.48,y-h/2-r*.46,z*.48],[x,y-h/2-.15,z],.105,copper);
  }
 }
 deck(28,2.8,1.05);deck(41,4.55,2.1);
 // Slender split masts are supported by the cap of the sky lantern.
 for(const side of [-1,1]){
  const h=side===1?9.4:6.2;
  b(steel,[side*1.18,42.6+h*.5,0],[.29,h,.31]);
  for(const z of [-1.7,1.7])beam([side*2.6,42.5,z],[side*1.18,46,0],.14,copper);
  for(let i=0;i<4;i++)b(glass,[side*1.18,43.5+i*1.31,0],[.45,.16,.48]);
 }
 const beacon=meshes.special('tokyo-tower-warning-light',{color:0xf19d69,emissive:0xff4930,emissiveIntensity:.2});beacon.userData.tokyoNight={day:.2,night:1.5};
 meshes.shape(root,'sphere',beacon,[1.18,52,0],[.09,.09,.09]);
 for(const x of[-3.1,3.1])for(const z of[-3.1,3.1])meshes.shape(root,'sphere',beacon,[x,42.28,z],[.08,.08,.08]);
 root.userData={landmark:'tokyo-tower',realism:'open-steel-lattice',identity:'asahi-spire',mainDeckRatio:28/52,topDeckRatio:41/52};
 parent.userData.landmark='tokyo-tower';return root;
}
