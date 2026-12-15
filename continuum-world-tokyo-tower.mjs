import * as THREE from 'three';
// City-scale composition with the real 150/250/333 deck proportions.
// The lattice remains open geometry; it is not an orange cone or a billboard.
export function makeTokyoTower(meshes,parent){
 const root=new THREE.Group();root.name='Tokyo Tower';root.position.set(0,0,-120);parent.add(root);
 const orange=meshes.special('tokyo-tower-international-orange',{color:0xd95b28,roughness:.53,metalness:.48,emissive:0xf39c43,emissiveIntensity:0}),white=meshes.special('tokyo-tower-aviation-white',{color:0xe7e4d8,roughness:.49,metalness:.32,emissive:0xffd8a0,emissiveIntensity:0}),glass=meshes.special('tokyo-tower-observatory-glass',{color:0x536d78,roughness:.18,metalness:.4,emissive:0xffd59b,emissiveIntensity:.02});
 for(const m of[orange,white])m.userData.tokyoNight={day:0,night:m===orange?.38:.2};glass.userData.tokyoNight={day:.02,night:.62};
 const b=(m,p,s)=>meshes.shape(root,'box',m,p,s),beam=(a,z,w=.13,material=null)=>{
  const pa=new THREE.Vector3(...a),pz=new THREE.Vector3(...z),y=(a[1]+z[1])/2,paint=material||(y>25&&Math.floor(y/4)%2?white:orange),part=b(paint,pa.clone().add(pz).multiplyScalar(.5).toArray(),[w,pa.distanceTo(pz),w]);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),pz.sub(pa).normalize());return part;
 };
 const levels=[[.2,7.2],[6,5.7],[12,4.2],[18,2.8],[22.7,1.9],[25,1.65],[30,1.2],[35,.95],[39,.7]];
 for(let n=0;n<levels.length-1;n++){
  const[y,r]=levels[n],[yy,rr]=levels[n+1],width=n<4?.22:.12;
  for(const sx of[-1,1])for(const sz of[-1,1])beam([sx*r,y,sz*r],[sx*rr,yy,sz*rr],width);
  for(const side of[-1,1]){
   beam([-r,y,side*r],[r,y,side*r],.11);beam([side*r,y,-r],[side*r,y,r],.11);
   if(n>0){beam([-r,y,side*r],[rr,yy,side*rr],.085);beam([r,y,side*r],[-rr,yy,side*rr],.085);beam([side*r,y,-r],[side*rr,yy,rr],.085);beam([side*r,y,r],[side*rr,yy,-rr],.085);}
   if(n<5){const my=(y+yy)/2,mr=(r+rr)/2;beam([-mr,my,side*mr],[mr,my,side*mr],.07);beam([side*mr,my,-mr],[side*mr,my,mr],.07);}
  }
 }
 for(const side of[-1,1]){
  const arch=meshes.custom(root,new THREE.TorusGeometry(7,.16,5,32,Math.PI),orange);arch.position.set(0,.2,side*6.9);arch.scale.y=1.05;
  const cross=meshes.custom(root,new THREE.TorusGeometry(7,.16,5,32,Math.PI),orange);cross.position.set(side*6.9,.2,0);cross.rotation.y=Math.PI/2;cross.scale.y=1.05;
 }
 for(const x of[-7.2,7.2])for(const z of[-7.2,7.2])b(meshes.surface('concrete',2,0x92968d),[x,.04,z],[1.7,.6,1.7]);
 b(white,[0,11.2,0],[.48,22,.48]);
 // Paired walkway girders and a service cage behind the main trusses.
 for(const side of [-1,1]){
  for(const x of [-.54,.54])b(orange,[x,14,side*.54],[.085,17,.085]);
  for(const y of [8,11,14,17,20]){
   beam([-.54,y,side*.54],[.54,y+1.5,side*.54],.065,white);
   beam([.54,y+1.5,side*.54],[-.54,y+3,side*.54],.065,white);
  }
  for(const [y,r] of levels.slice(1,5)){
   b(orange,[0,y+.29,side*r],[r*2,.085,.09]);
   b(orange,[side*r,y+.29,0],[.09,.085,r*2]);
  }
 }
 function deck(y,r,h){
  const ring=(material,yy,rr,hh)=>{const o=meshes.custom(root,new THREE.CylinderGeometry(rr,rr,hh,8),material);o.position.y=yy;return o;};
  ring(white,y-h/2-.1,r+.18,.18);ring(glass,y,r,h);ring(orange,y+h/2+.12,r+.2,.18);
  // Two stacked glazing bands, underslung braces and an inset plant penthouse.
  ring(white,y-.08,r+.025,.075);
  ring(white,y+h/2+.32,r*.74,.24);
  ring(orange,y-h/2-.31,r*.79,.19);
  for(let n=0;n<8;n++){
   const a=n*Math.PI/4, x=Math.sin(a)*r,z=Math.cos(a)*r;
   const mid=a+Math.PI/8;
   b(white,[x,y,z],[.08,h+.08,.08]);
   b(white,[Math.sin(mid)*r*.924,y,Math.cos(mid)*r*.924],[.06,h+.08,.06]);
   beam([x*.48,y-h/2-r*.46,z*.48],[x,y-h/2-.15,z],.105,orange);
  }
 }
 deck(52*150/333,4.25,1.25);deck(52*250/333,1.72,1.1);
 for(let n=0;n<9;n++){const y=40+n*1.35,r=.37-n*.036;const mast=meshes.shape(root,'cylinder',n%2?orange:white,[0,y,0],[r,1.4,r]);mast.name='Tokyo Tower antenna';if(n<7)for(const side of[-1,1])beam([0,y,0],[side*(.6-n*.055),y+.25,0],.04,white);}
 const beacon=meshes.special('tokyo-tower-warning-light',{color:0xf19d69,emissive:0xff4930,emissiveIntensity:.2});beacon.userData.tokyoNight={day:.2,night:1.5};
 meshes.shape(root,'sphere',beacon,[0,52,0],[.09,.09,.09]);
 for(const x of[-3.1,3.1])for(const z of[-3.1,3.1])meshes.shape(root,'sphere',beacon,[x,24.35,z],[.08,.08,.08]);
 root.userData={landmark:'tokyo-tower',realism:'open-steel-lattice',mainDeckRatio:150/333,topDeckRatio:250/333};
 parent.userData.landmark='tokyo-tower';return root;
}
