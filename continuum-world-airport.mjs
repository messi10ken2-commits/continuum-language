import * as THREE from 'three';
// All families retain the measured, level gate → lounge → doorway route.
export function makeAirportBoarding(root,meshes,route){
 const portuguese=route.language==='pt',accent=portuguese?0x287367:0x25465e,seat=portuguese?0x5c796d:0x3f546c;
 const {shape,surface,sign}=meshes,steel=surface('metal',2,0x8a989e),wall=surface('concrete',4,0xd9e0dc),b=(m,p,s,name)=>{const o=shape(root,'box',m,p,s);if(name)o.name=name;return o;};
 b(surface('tile',8,0xc5d0cc),[4.8,-.1,-8],[3.4,.2,4]);
 // Caps finish inside the lobby wall thickness, never on its front face.
 for(const x of [3,6.58])b(wall,[x,2.4,-8.12],[.2,4.8,4],'boarding-connector-wall');
 b(wall,[4.8,4.85,-8.12],[3.8,.1,4],'boarding-connector-roof');
 for(const x of [3.55,6.05]){b(steel,[x,.52,-7.4],[.48,1.04,1.8]);b(accent,[x,1.08,-7.1],[.32,.06,.38]);const gate=b(0x4c928b,[x+(x<4.8?.35:-.35),.7,-7.1],[.55,.45,.06]);gate.userData.worldGate={side:x<4.8?1:-1,home:gate.position.x};gate.userData.worldBatch=false;}
 sign(root,route.platform+' →',[4.8,3.4,-6.4],3,'#24485c');
 b(surface('tile',8,0xb3c1c2),[7,-.15,-12],[28,.3,4]);
 // A glazed departure lounge replaces the railway platform and tracks.
 const glass=meshes.special('airport-gate-glass',{color:0x85a7b1,transparent:true,opacity:.2,roughness:.15,depthWrite:false});
 for(const[x,w]of[[-1,16],[15,12]]){b(glass,[x,2,-14],[w,4,.06]);b(steel,[x,.3,-13.94],[w,.15,.12]);b(steel,[x,4,-13.94],[w,.1,.12]);}
 for(const x of [-6,-2,2,6,10,14,18,20])b(steel,[x,2.5,-13.94],[.09,5,.12]);
 b(wall,[7,5.1,-12],[28,.2,4]);
 for(const x of [-2,14]){shape(root,'box',0xf4f2df,[x,4.96,-12],[5,.04,.5],true);sign(root,route.toName,[x,3.9,-13.82],3.6,'#24485c');}
 sign(root,portuguese?'PORTA E8 · EMBARQUE':'GATE E8 · BOARDING',[8,3.65,-13.8],3.2,'#24485c');
 b(surface('concrete',16,0x929d99),[7,-2.55,-27],[70,.2,30]);
 for(const x of[-10,26])for(let z=-37;z<-16;z+=4)b(0xd6c36b,[x,-2.44,z],[.14,.02,2]);
 const skin=meshes.special('aircraft-skin-'+route.language,{color:portuguese?0xf0eee1:0xe8eeee,roughness:.3,metalness:.24}),inner=meshes.special('aircraft-cabin-'+route.language,{color:0xe3ded1,side:THREE.BackSide,roughness:.7});
 // Rounded fuselage, with a genuinely open door section. Axis X, nose left.
 const radius=portuguese?2.23:2.35,cy=1.5,cz=-16.45;
 function shell(x0,x1,a0,a1,mat,r,name){
  const points=[],normals=[],uv=[],indices=[],segments=Math.round((a1-a0)/(Math.PI/32));
  const power=v=>Math.sign(v)*Math.pow(Math.abs(v),.55),cross=a=>[cy+(2.4-(radius-r))*power(Math.cos(a)),cz+r*power(Math.sin(a))];
  for(const x of[x0,x1])for(let j=0;j<=segments;j++){const a=a0+(a1-a0)*j/segments;const [y,z]=cross(a),before=cross(a-.0001),after=cross(a+.0001),normal=new THREE.Vector3(0,after[1]-before[1],before[0]-after[0]).normalize();points.push(x,y,z);normals.push(...normal.toArray());uv.push((x-x0)/(x1-x0),j/segments);}
  for(let j=0;j<segments;j++){const a=j,b=j+segments+1;indices.push(a,a+1,b,a+1,b+1,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));const o=meshes.custom(root,g,mat);o.name=name;return o;
 }
 for(const[x0,x1,a0,a1]of[[-4.7,6.9,0,Math.PI*2],[9.1,20.7,0,Math.PI*2],[6.9,9.1,-Math.PI,0],[6.9,9.1,0,Math.PI/4],[6.9,9.1,Math.PI*23/32,Math.PI]]){
  shell(x0,x1,a0,a1,skin,radius,'aircraft-fuselage');shell(x0,x1,a0,a1,inner,radius-.075,'aircraft-cabin-liner');
 }
 b(surface('carpet',5,0x586768),[8,-.06,-16.2],[25.4,.12,4.3]);
 for(const z of[-14.55,-18.12])b(skin,[8,2.8,z],[24,.36,.5]);
 shape(root,'box',0xf4e8cd,[8,3.68,-16.45],[24,.05,.38],true);
 for(const x of[0,15]){const light=new THREE.PointLight(0xffedcf,16,13,1.5);light.position.set(x,2.9,-16.45);root.add(light);}
 for(const x of[-3.5,-1.3,.9,3.1,5.3,10.5,12.7,14.9,17.1,19.3]){
  // Raised oval frames sit centimetres above the curved skin; no coplanar decals.
  for(const side of[-1,1])for(const inside of[false,true]){const a=side*1.53,r=inside?radius-.12:radius,z=cz+r*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.55,y=cy+2.4*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.55,offset=side*(inside?-1:1);const frame=shape(root,'sphere',0xb3bfc0,[x,y,z],[.4,.52,.04]);frame.rotation.x=-side*.02;const pane=shape(root,'sphere',0x3b657b,[x,y,z+offset*.035],[.3,.4,.02]);pane.rotation.x=-side*.02;}
 }
 // Seat pods face forward along the fuselage, within the existing seat footprints.
 for(const x of[-2,1,4,12,15,18]){b(steel,[x,.23,-17.4],[.9,.4,.65]);shape(root,'rounded',seat,[x,.56,-17.4],[1,.22,.68]);shape(root,'rounded',seat,[x+.48,1.08,-17.4],[.2,1,.72]);b(0xd4c5a5,[x+.35,1.52,-17.4],[.16,.18,.59]);for(const z of[-17.77,-17.03])b(accent,[x,.85,z],[1.2,.12,.06]);}
 for(const x of[6.96,9.04])b(steel,[x,1.55,-14.42],[.12,3.1,.38]);b(steel,[8,.025,-14.25],[2,.05,.8]);
 for(const x of[6.98,9.02])for(let z=-14.1;z>-14.6;z-=.12)b(0x707c7d,[x,1.65,z],[.08,3.3,.055]);
 sign(root,portuguese?'SAÍDA':'EXIT',[8,2.9,-14.26],1.3,'#245f53');
 // Tapered cockpit, swept wings, nacelles and empennage are structural geometry.
 function taperedEnd(start,direction,length,name){
  const points=[],uv=[],indices=[],rings=10,segments=64,power=v=>Math.sign(v)*Math.abs(v)**.55;
  for(let i=0;i<=rings;i++){const a=i/rings*Math.PI/2,scale=Math.cos(a);for(let j=0;j<=segments;j++){const t=j/segments*Math.PI*2;points.push(start+direction*length*Math.sin(a),cy+2.4*power(Math.cos(t))*scale,cz+radius*power(Math.sin(t))*scale);uv.push(i/rings,j/segments);}}
  for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){const a=i*(segments+1)+j,b=a+segments+1;indices.push(...(direction===1?[a,a+1,b,a+1,b+1,b]:[a,b,a+1,a+1,b,b+1]));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();const o=meshes.custom(root,g,skin);o.name=name;
 }
 taperedEnd(-4.7,-1,portuguese?2.1:3.3,'aircraft-nose');taperedEnd(20.7,1,6.3,'aircraft-tailcone');
 const cockpit=shape(root,'sphere',0x263c48,[-6.1,2.75,cz+.35],[.9,.36,1.4]);cockpit.name='aircraft-cockpit';
 for(const side of[-1,1]){
  const s=new THREE.Shape();s.moveTo(1.5,0);s.lineTo(13,0);s.lineTo(17,side*11);s.lineTo(14.8,side*11);s.lineTo(6.5,side*2);s.closePath();
  const wing=meshes.custom(root,new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:false}),skin);wing.rotation.x=-Math.PI/2;wing.position.set(0,-.65,cz);wing.name='aircraft-swept-wing';
  const engine=shape(root,'cylinder',steel,[10,-1.05,cz+side*6.5],[.9,2.8,.9]);engine.rotation.z=Math.PI/2;engine.name='aircraft-engine';
  const intake=shape(root,'cylinder',0x253c44,[8.55,-1.05,cz+side*6.5],[.73,.055,.73]);intake.rotation.z=Math.PI/2;
  const stabilizer=b(accent,[24.2,1.4,cz+side*3],[3.6,.16,6]);stabilizer.rotation.y=side*.3;stabilizer.name='aircraft-tailplane';
  if(portuguese){const tip=b(accent,[16.1,1,cz+side*10.8],[1.7,1.8,.13]);tip.rotation.z=-.2;}
 }
 for(const x of[-3,16])for(const z of[-15.6,-18]){b(steel,[x,-1.4,z],[.12,1.4,.12]);const tyre=shape(root,'cylinder',0x293a3c,[x,-2.12,z],[.32,.25,.32]);tyre.rotation.x=Math.PI/2;}
 const tailShape=new THREE.Shape();tailShape.moveTo(21,1.3);tailShape.lineTo(26,1.3);tailShape.lineTo(portuguese?25:26,8.4);tailShape.lineTo(23.5,7.8);tailShape.closePath();const fin=meshes.custom(root,new THREE.ExtrudeGeometry(tailShape,{depth:.2,bevelEnabled:false}),accent);fin.position.z=cz-.1;fin.name='aircraft-fin';
 sign(root,route.toName,[8,2,-18.24],3,'#24485c');
 root.userData.transportMode='flight';root.userData.vehicleModel=portuguese?'lusophone-twinjet':'atlantic-widebody';
}
