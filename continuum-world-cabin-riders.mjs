import * as T from 'three';
import {streetBatch,streetPrimitives} from './continuum-world-street-craft.mjs';

// The same near-street figures read at window scale, in a single immutable
// vertex-colour batch. No per-frame skeleton or per-passenger draw call.
export function cabinRiders(meshes,root,seats){
  const batch=streetBatch('Cabin occupants',seats.length*760,meshes.physical,false);
  const {shape,limb,local}=batch;
  const s=streetPrimitives(),ink=0x27343c;
  for(const [i,seat] of seats.entries()){
    const {x,y,z,driver,tram}=seat,reading=!driver&&x<0;
    const skin=[0xd6a57c,0x98634e,0xf0bd98,0xbf8761,0xcd9569][i%5];
    const hair=[0x322724,0x1c232c,0x625345,0x292029,0x766460][i%5];
    const coat=driver?0x304760:[0x9d6455,0x305456,0x526989,0xab7c34,0x456756][i%5];
    const scale=driver?1:(.96+(i%3)*.04),lean=reading?.14:.055;
    const yaw=driver?0:reading?-.13:.45*Math.sign(x);
    local(x,y,z,yaw,scale);
    shape(s.knit,coat,0,0,0,.186,.538,.124,lean);
    shape(s.pole,skin,0,.49,lean*.46,.057,.118,.059,lean);
    const eye=.69-(reading?.026:0),face=.046+lean*.73,pitch=reading?.34:0;
    shape(s.head,skin,0,eye,face,.101,1,.105,pitch);
    shape(s.hair,hair,0,eye,face-.009,.109,1,.121,pitch);
    shape(s.dot,hair,0,eye+.012,face-.058,.101,.104,.079,pitch);
    shape(s.bead,skin,0,eye-.031-pitch*.085,face+.093,.02,.023,.025,pitch);
    for(const side of [-1,1]){
      shape(s.bead,0x3c2a29,side*.039,eye-.006-pitch*.077,face+.094,.013,.006,.006,pitch);
      const elbow=driver?.315:.226,handX=driver?.138:reading?.045:.081;
      const handY=driver?.45:reading?.375:.157,handZ=driver?.396:reading?.354:.302;
      limb(s.fastLimb,coat,.176*side,.457,lean*.46,.20*side,elbow,.166,.076);
      limb(s.fastLimb,coat,.20*side,elbow,.166,handX*side,handY,handZ,.062);
      shape(s.bead,skin,handX*side,handY,handZ,.044,.054,.044);
    }
    if(reading)shape(s.box,ink,0,.397,.371,.093,.15,.016,-.43);
    if(driver){
      shape(s.box,0xd4d9d8,.073,.373,.144,.061,.028,.013);
      if(tram)shape(s.box,ink,0,.402,.427,.327,.036,.087);
      else{
        // Driver is on the side opposite the boarding door.
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4,b=(k+1)*Math.PI/4;
          limb(s.pole,ink,.151*Math.cos(a),.45+.105*Math.sin(a),.405+.093*Math.sin(a),
            .151*Math.cos(b),.45+.105*Math.sin(b),.405+.093*Math.sin(b),.014,.014,.003);
        }
        limb(s.pole,ink,0,.45,.407,0,.096,.612,.036);
        shape(s.box,ink,0,.45,.407,.291,.036,.033);
      }
    }
  }
  batch.finish();
  const compact=new T.BufferGeometry(),source=batch.mesh.geometry;
  for(const [name,attr] of Object.entries(source.attributes)){
    compact.setAttribute(name,new T.BufferAttribute(attr.array.slice(0,batch.vertices*attr.itemSize),attr.itemSize,attr.normalized));
  }
  compact.setIndex(new T.BufferAttribute(source.index.array.slice(0,batch.triangles*3),1));
  batch.dispose();
  const riders=meshes.custom(root,compact,meshes.special('cabin-occupants',{vertexColors:true,roughness:.84}));
  riders.name='Cabin occupants';
  riders.userData.worldBatch=false;
  riders.castShadow=false;
}

// Each moving service owns its lens in the scene's disposable material pool.
// Aim for a soft stop-light transition rather than a binary flash; reduced
// motion never advances this state. No extra meshes, timers or point lights.
export function serviceTailLamp(meshes,root){
  const material=meshes.special('stop-lens-'+root.uuid,{
    color:0x9c3026,emissive:0xe22114,emissiveIntensity:.13,roughness:.34,
  });
  material.name='Service tail lens';
  let previous=0;
  return {material,update(dt,pose){
    if(!(dt>0)||!Number.isFinite(pose.speed))return;
    const braking=pose.dwell>0||pose.speed<.12||pose.speed<previous-.02*dt;
    previous=pose.speed;
    const to=braking?1.14:.13;
    material.emissiveIntensity+=(to-material.emissiveIntensity)*(1-Math.exp(-Math.min(dt,.1)*(braking?6:3.6)));
  }};
}
