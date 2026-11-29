import * as THREE from 'three';
// Uses the same measured accessible connector and boarding point as rail halls.
export function makeAirportBoarding(root,meshes,route){
 const {shape,surface,sign}=meshes,steel=surface('metal',2,0x8a989e),wall=surface('concrete',4,0xd9e0dc),box=(m,p,s)=>shape(root,'box',m,p,s);
 box(surface('tile',8,0xc5d0cc),[4.8,-.1,-8],[3.4,.2,4]);
 for(const x of [3,6.6]){box(wall,[x,2.4,-8],[.2,4.8,4]);for(const z of [-7,-8.5])box(0x597b86,[x-.012,2.4,z],[.22,1.8,1.1]);}
 box(wall,[4.8,4.85,-8],[3.8,.1,4]);
 for(const x of [3.55,6.05]){box(steel,[x,.52,-7.4],[.48,1.04,1.8]);box(0x263f49,[x,1.08,-7.1],[.32,.06,.38]);const gate=box(0x4c928b,[x+(x<4.8?.35:-.35),.7,-7.1],[.55,.45,.06]);gate.userData.worldGate={side:x<4.8?1:-1,home:gate.position.x};gate.userData.worldBatch=false;}
 sign(root,route.platform+' →',[4.8,3.4,-6.4],3,'#24485c');
 box(surface('tile',8,0xb3c1c2),[7,-.15,-12],[28,.3,4]);
 for(const x of [-6,0,16,20])box(steel,[x,2.5,-10.4],[.2,5,.2]);
 box(steel,[7,5,-12],[28,.12,5]);
 for(const x of [-2,6,14]){shape(root,'box',0xf4f2df,[x,4.86,-12],[4,.04,.35],true);sign(root,route.toName,[x,3.6,-12.5],3.6,'#24485c');}
 const skin=meshes.special('world-aircraft-skin',{color:0xe8eeee,roughness:.31,metalness:.24}),blue=0x315f7d;
 box(skin,[8,-.06,-16.2],[25.4,.12,4.3]);box(skin,[8,3.5,-16.2],[25.4,.2,4.4]);box(skin,[8,1.75,-18.45],[25.4,3.5,.18]);
 for(const[x,w]of[[1.1,11.8],[14.9,11.8]]){box(skin,[x,.6,-14],[w,1.2,.18]);box(blue,[x,1.12,-13.89],[w,.15,.035]);box(skin,[x,3.1,-14],[w,.6,.18]);}
 for(let x=-3.8;x<20;x+=2.2){if(x>6.5&&x<9.5)continue;box(skin,[x+1.05,2.05,-14],[.3,1.5,.18]);const window=shape(root,'rounded',0x50798b,[x,2.05,-14.015],[1.05,.82,.07]);window.scale.x=.8;box(0x50798b,[x,2.05,-18.32],[.9,.75,.065]);}
 box(steel,[8,.025,-14.02],[1.9,.05,.4]);for(const x of [7,9])box(steel,[x,1.65,-14],[.12,3.3,.22]);
 for(const x of [-2,1,4,12,15,18]){box(0x3d596b,[x,.5,-17.4],[1.5,.2,.8]);box(0x3d596b,[x,.95,-17.75],[1.5,.9,.16]);box(0xd8d8ce,[x,1.4,-17.76],[1.3,.18,.12]);box(steel,[x,.22,-17.4],[.7,.4,.5]);}
 for(const z of [-14.5,-17.8])box(skin,[8,2.9,z],[24,.35,.55]);
 sign(root,route.toName,[8,2,-18.3],3,'#24485c');sign(root,'E8',[8,3.1,-13.87],1.3,'#24485c');
 // Readable aircraft silhouette beyond the passenger cabin, outside walk bounds.
 const nose=shape(root,'sphere',skin,[-7.2,1.6,-16.2],[3.1,1.8,2.05]);
 box(0x233e4b,[-8.3,2.25,-15.5],[1.8,.55,1.1]);
 const wing=box(skin,[10,.45,-22],[11,.18,8]);wing.rotation.y=-.2;
 const fin=box(blue,[20,4.6,-16.3],[3.5,4,.18]);fin.rotation.z=-.3;
 for(const x of [5,14]){const engine=shape(root,'cylinder',steel,[x,-.1,-23],[.85,2.4,.85]);engine.rotation.x=Math.PI/2;shape(root,'sphere',0x263d46,[x,-.1,-21.8],[.62,.62,.08]);}
 root.userData.transportMode='flight';
}
