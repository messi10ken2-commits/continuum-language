import * as THREE from 'three';
export function makeEuropeanBoarding(root,meshes,route){
if(!route)throw Error('Unknown station');
 const {shape,surface,sign}=meshes,steel=surface('metal',1,0x8d999b),wall=surface('concrete',3,0xd6d8cf);
 const b=(m,p,s)=>shape(root,'box',m,p,s);
 b(surface('tile',8,0xc6cbc7),[4.8,-.1,-8],[3.4,.2,4]);
 for(const x of [3,6.58])b(wall,[x,2.4,-8.12],[.2,4.8,4]).name='boarding-connector-wall';
 b(wall,[4.8,4.85,-8.12],[3.8,.1,4]).name='boarding-connector-roof';
 // Ticket gates flank a clear 1.5 m aisle rather than a fake impassable bar.
 for(const x of [3.55,6.05]){
  b(steel,[x,.52,-7.4],[.48,1.04,1.8]);b(0x254c63,[x,1.06,-7.1],[.32,.04,.38]);
  b(0x72bc94,[x,1.1,-6.75],[.18,.05,.14]);
  const gate=b(0x4e8d88,[x+(x<4.8?.35:-.35),.7,-7.1],[.55,.45,.06]);gate.userData.worldGate={side:x<4.8?1:-1,home:gate.position.x};gate.userData.worldBatch=false;
 }
 sign(root,'TRENES · ANDENES →',[4.8,3.5,-6.4],3,'#224b65');
 for(const z of [-8,-10])b(0xd6b651,[4.8,.008,z],[.6,.016,1.8]);
 // Platform is flush with the room floor. The track sits below it, beyond
 // continuous barriers; there is no unsupported step across the walking route.
 b(meshes.special('station-platform',{color:0xb2bbb5,roughness:.9,emissive:0x28352f,emissiveIntensity:.3}),[7,-.15,-12],[28,.3,4]);
 b(0xc9aa43,[7,.008,-13.35],[27,.016,.45]);
 b(0x374b51,[7,-.6,-16.2],[28,.2,4.4]);
 for(const z of [-15.25,-17.15])b(steel,[7,-.32,z],[28,.12,.09]);
 for(let x=-6;x<21;x+=.8)b(0x69736f,[x,-.43,-16.2],[.15,.12,3]);
 for(const x of [-6,0,16,20]){
  b(steel,[x,2.5,-10.4],[.2,5,.2]);
  b(0x343d42,[x,4.65,-12],[.15,.15,4]);
 }
 b(steel,[7,5,-12],[28,.12,5]);
 for(const x of [-2,6,14]){
  shape(root,'box',0xf4f0d4,[x,4.86,-12],[4,.04,.35],true);
  sign(root,route.platform,[x,3.6,-12.5],3.6,'#173f58');
 }
 // Fictional Spanish intercity carriage, with a real level boarding gap.
 const white=meshes.special('iberian-rail-enamel',{color:0xe9eded,roughness:.3,metalness:.18,emissive:0x263439,emissiveIntensity:.16}),blue=0x853e68;
 b(white,[8,-.06,-16.2],[25.4,.12,4.3]);
 const roof=shape(root,'rounded',white,[8,3.35,-16.2],[25.4,.7,4.4]);roof.name='intercity-rounded-roof';
 b(white,[8,1.75,-18.45],[25.4,3.5,.18]);
 for(const [x,w]of [[1.1,11.8],[14.9,11.8]]){
  b(white,[x,.65,-14],[w,1.3,.18]);b(blue,[x,.8,-13.86],[w,.4,.045]);b(0x263e49,[x,2.03,-13.88],[w,1.25,.06]);
  b(white,[x,3.1,-14],[w,.6,.18]);
 }
 for(let x=-3.8;x<20;x+=2.2){
  if(x>6.5&&x<9.5)continue;
  b(white,[x+1.05,2.05,-14],[.3,1.5,.18]);
  b(0x3a5d6d,[x,2.05,-13.82],[1.45,.86,.065]);
  b(0x3a5d6d,[x,2.05,-18.32],[1.45,.86,.065]);
 }
 b(steel,[8,.025,-14.02],[1.9,.05,.4]);
 for(const x of [7,9])b(steel,[x,1.65,-14],[.12,3.3,.22]);
 sign(root,'COCHE 8',[8,3.12,-13.87],1.5,'#244b68');
 for(const x of [-2,1,4,12,15,18]){
  b(steel,[x,.22,-17.4],[.8,.4,.6]);shape(root,'rounded',0x794353,[x,.54,-17.4],[1.1,.2,.7]);
  shape(root,'rounded',0x794353,[x+.5,1.05,-17.4],[.18,1,.74]);b(0xe8ddd0,[x+.39,1.43,-17.4],[.1,.25,.59]);
  for(const z of [-17.76,-17.04])b(steel,[x,.8,z],[1.2,.08,.055]);
 }
 shape(root,'box',0xf4edd9,[8,2.96,-16.2],[24,.04,.32],true);
 for(const x of[0,15]){const light=new THREE.PointLight(0xfff2d9,14,13,1.5);light.position.set(x,2.7,-16.2);root.add(light);}
 b(steel,[8,2.7,-17.8],[24,.08,.7]);
 const cab=shape(root,'rounded',white,[-6.75,1.55,-16.2],[3.7,3.2,4.15]);cab.rotation.z=-.08;cab.name='intercity-short-cab';
 b(0x263e49,[-8.55,2.05,-16.2],[.12,1.25,3.1]).rotation.z=-.15;
 for(let x=-5.4;x< -4.79;x+=.2)b(0x38454b,[x,1.65,-16.2],[.08,3.2,4.3]).name='intercity-articulation';
 for(const x of [1,2.5]){const arm=b(steel,[x,4.15,-16.2],[1.9,.08,.08]);arm.rotation.z=x===1?.55:-.55;arm.name='intercity-pantograph';}b(steel,[1.75,4.7,-16.2],[2.2,.07,.55]);
 root.userData.vehicleModel='iberian-intercity';root.userData.transportMode='train';
 b(0x853e68,[-4.85,1.55,-16.2],[.1,3.2,4.2]);b(0x853e68,[20.7,1.55,-16.2],[.2,3.2,4.2]);
 sign(root,route.boarding,[8,2,-18.3],3,'#244b68');
}
