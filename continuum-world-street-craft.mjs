import * as THREE from 'three';
import {streetHeads} from './continuum-world-street-heads.mjs';

// One dynamic draw for the whole crowd, not one draw per sleeve. Templates
// contain only object-space positions, vertex normals and connectivity. No
// extra texture downloads, skeletons, materials or live geometries per person.
function template(shape) {
  if (!shape.attributes.normal) shape.computeVertexNormals();
  const result = {p:shape.attributes.position.array, n:shape.attributes.normal.array, i:shape.index.array};
  shape.dispose();
  return result;
}

function rings(sides, bands) {
  const p=[], i=[];
  for (const [y, rx, rz=rx, shift=0] of bands) {
    const row=p.length/3;
    for(let k=0;k<sides;k++) {
      const angle=k*Math.PI*2/sides;
      p.push(Math.sin(angle)*rx, y, Math.cos(angle)*rz+shift);
      if(row){
        const a=row+k, b=row+(k+1)%sides;
        i.push(a-sides,b-sides,a,b-sides,b,a);
      }
    }
  }
  const top=p.length/3-sides;
  for(let k=1;k<sides-1;k++) i.push(0,k+1,k,top,top+k,top+k+1);
  return template(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p,3)).setIndex(i));
}

function readParts(encoded) {
  const raw=atob(encoded);
  let pos=0;
  const word=()=>raw.charCodeAt(pos++) | (raw.charCodeAt(pos++) << 8);
  const coord=()=>((word()<<16)>>16)*.001;
  return [0,1,2].map(part=>{
    const vertices=word(), triangles=word();
    const p=Float32Array.from({length:vertices*3},coord);
    const i=Array.from({length:triangles*3},word);
    const shape=template(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(p,3)).setIndex(i));
    // Soft occlusion under the chin, brows and hairline. Tint only model
    // vertices; nothing is sampled from a camera, image or external service.
    shape.tone=new Float32Array(vertices);
    for(let j=0;j<vertices;j++){
      const x=Math.abs(p[j*3]),y=p[j*3+1],z=p[j*3+2];
      const brow=z>.044&&x<.064&&x>.013&&Math.abs(y-.006)<.016;
      const cheek=z>.049&&x>.031&&y<-.019&&y>-.039;
      shape.tone[j]=part===0?(y>.058||z<-.052&&y>-.035?.32:
        y<-.102?.69:brow?.65:cheek?.92:.99):part===1?.81+.15*Math.sin(x*439+y*89):.72;
    }
    return shape;
  });
}

let library;
export function streetPrimitives() {
  return library ??= {
    heads:streetHeads.map(readParts),
    box:template(new THREE.BoxGeometry()),
    dot:template(new THREE.SphereGeometry(1,6,4)),
    bead:template(new THREE.SphereGeometry(1,5,3)),
    cup:rings(8,[[0,.78],[.88,1],[1,1.02]]),
    cylinder:rings(8,[[0,1],[1,1]]),
    pole:rings(5,[[0,1],[1,1]]),
    canopy:rings(10,[[0,1],[.31,.92],[.77,.55],[1,.026]]),
    jacket:rings(12,[[0,1.091,1.16],[.049,1.086,1.14],[.16,1.022,1.054],[.38,.87,.92],[.56,.924,.978,.03],[.74,1,1,.029],[.866,1.036,.949],[.932,.94,.81],[.974,.749,.658],[1,.414,.482]]),
    knit:rings(8,[[0,1.063,1.038],[.239,.988,.996],[.44,.91,.93],[.76,1,1],[.9,1,.861],[1,.529,.576]]),
    waist:rings(8,[[0,.78,.74],[.32,.91,.83],[.69,.998,.93],[1,.913,.923]]),
    thigh:rings(8,[[0,.59],[.166,.85],[.51,.938],[.8,.797],[.94,.738],[1,.726]]),
    shin:rings(8,[[0,.902],[.12,.998],[.293,1.064],[.64,.873],[.79,.814],[.918,.88],[.974,.819],[1,.829]]),
    arm:rings(8,[[0,.599],[.086,.942],[.22,1.026],[.46,.965],[.752,.875],[.971,.827],[1,.774]]),
    forearm:rings(7,[[0,.85],[.21,1.13],[.41,1.036],[.89,.66],[1,.65]]),
    sleeve:rings(7,[[0,.87],[.118,1.007],[.234,.983],[.63,.822],[.85,.821],[.938,.76],[1,.752]]),
    boot:rings(7,[[0,.98,1],[.26,1,1],[.55,.96,.86,-.07],[.9,.81,.63,-.23],[1,.71,.47,-.32]]),
    sole:rings(7,[[0,.93,.98],[1,1,1]]),
    bag:rings(7,[[0,.77,.78],[.09,.96,.98],[.71,1,1],[.93,.93,.94],[1,.65,.74]]),
    fastTorso:rings(6,[[0,1,1],[.78,1,1],[1,.46,.62]]),
    fastLimb:rings(5,[[0,1],[1,.78]]),
    head:rings(6,[[-.113,.64,.59,.05],[-.048,1,.95],[.028,.99,1],[.092,.68,.8]]),
    hair:rings(6,[[-.019,.9,.78,-.21],[.047,1,1],[.096,.79,.86],[.126,.41,.47]]),
  };
}

const ink=new Map();
function pigment(hex) {
  if(!ink.has(hex)) {
    const c=new THREE.Color(hex);
    ink.set(hex,[Math.round(c.r*65535),Math.round(c.g*65535),Math.round(c.b*65535)]);
  }
  return ink.get(hex);
}

// Local +Z points out of a person's chest; origin is the pavement between
// both feet. Every limb uses the same coordinate system for props and hands.
export function streetBatch(name, maxVertices, physical, dynamic=true) {
  const geometry=new THREE.BufferGeometry();
  const positions=new Float32Array(maxVertices*3);
  const normals=new Int16Array(maxVertices*3);
  const colors=new Uint16Array(maxVertices*3);
  const indices=new Uint16Array(maxVertices*6);
  const attributes=[
    new THREE.BufferAttribute(positions,3),
    new THREE.BufferAttribute(normals,3,true),
    new THREE.BufferAttribute(colors,3,true),
    new THREE.BufferAttribute(indices,1),
  ];
  if(dynamic) for(const buffer of attributes)buffer.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',attributes[0]).setAttribute('normal',attributes[1]).setAttribute('color',attributes[2]).setIndex(attributes[3]);
  geometry.setDrawRange(0,0);
  const material=physical?
    new THREE.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.83}):
    new THREE.MeshLambertMaterial({vertexColors:true});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  mesh.castShadow=false;

  let vertex=0, index=0, x=0, y=0, z=0, cos=1, sin=0, size=1;
  function local(px,py,pz,yaw=0,scale=1){
    x=px; y=py; z=pz; cos=Math.cos(yaw); sin=Math.sin(yaw); size=scale;
  }
  // Local orthonormal frame plus independent radii. Use inverse scale on
  // normals to retain the specular and diffuse shape of very thin cuffs.
  function put(shape,color,px,py,pz,sx,sy,sz,xx,xy,xz,yx,yy,yz,zx,zy,zz) {
    const base=vertex, {p,n,i,tone}=shape, [r,g,b]=pigment(color);
    vertex+=p.length/3;
    if(vertex>maxVertices||index+i.length>indices.length)throw Error('Street life geometry budget exceeded');
    const ox=x+size*(px*cos+pz*sin),oy=y+size*py,oz=z+size*(pz*cos-px*sin);
    const ax=xx*cos+xz*sin,ay=xy,az=xz*cos-xx*sin;
    const bx=yx*cos+yz*sin,by=yy,bz=yz*cos-yx*sin;
    const cx=zx*cos+zz*sin,cy=zy,cz=zz*cos-zx*sin;
    for(let k=0,j=base*3;k<p.length;k+=3,j+=3) {
      const a=p[k]*sx*size,d=p[k+1]*sy*size,e=p[k+2]*sz*size;
      positions[j]=ox+a*ax+d*bx+e*cx;
      positions[j+1]=oy+a*ay+d*by+e*cy;
      positions[j+2]=oz+a*az+d*bz+e*cz;
      const u=n[k]/sx,v=n[k+1]/sy,w=n[k+2]/sz;
      const m=32767/Math.sqrt(u*u+v*v+w*w||1);
      normals[j]=(u*ax+v*bx+w*cx)*m;
      normals[j+1]=(u*ay+v*by+w*cy)*m;
      normals[j+2]=(u*az+v*bz+w*cz)*m;
      const shade=tone?tone[k/3]:1;
      colors[j]=r*shade;colors[j+1]=g*shade;colors[j+2]=b*shade;
    }
    for(let k=0;k<i.length;k++)indices[index++]=base+i[k];
  }
  function shape(form,color,x,y,z,sx,sy,sz,pitch=0,yaw=0) {
    const c=Math.cos(pitch),s=Math.sin(pitch),a=Math.cos(yaw),b=Math.sin(yaw);
    put(form,color,x,y,z,sx,sy,sz,a,0,-b,b*s,c,a*s,b*c,-s,a*c);
  }
  // A ring form runs from y=0 to y=1; overlap skin and fabric at joints.
  function limb(form,color,ax,ay,az,bx,by,bz,rx,rz=rx,pad=.014) {
    const dx=bx-ax,dy=by-ay,dz=bz-az;
    const length=Math.sqrt(dx*dx+dy*dy+dz*dz);
    if(length<.001)return;
    const x=dx/length,y=dy/length,z=dz/length;
    const l=Math.sqrt(y*y+z*z);
    const fy=l>1e-6?-z/l:0,fz=l>1e-6?y/l:1;
    put(form,color,ax-x*pad,ay-y*pad,az-z*pad,rx,length+pad*2,rz,
      y*fz-z*fy,-x*fz,x*fy, x,y,z, 0,fy,fz);
  }
  return {
    mesh,local,shape,limb,
    reset(){vertex=0;index=0;},
    get vertices(){return vertex;},get triangles(){return index/3;},
    finish(){
      geometry.setDrawRange(0,index);
      mesh.visible=index>0;
      if(!index)return;
      for(const buffer of attributes){
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,buffer===attributes[3]?index:vertex*3);
        buffer.needsUpdate=true;
      }
    },
    dispose(){geometry.dispose();material.dispose();mesh.removeFromParent();},
  };
}

// One instanced draw, at most six eight-triangle lobes per resident. Feet
// use their sampled treads; a change in pavement height cancels the daylight
// projection rather than letting it hang off a step or a bridge edge.
export function streetShadows(capacity) {
  const p=[0,0,0], c=[.012,.016,.023,.36], i=[], slices=8;
  for(let j=0;j<slices;j++){
    const a=j*2*Math.PI/slices;
    p.push(Math.sin(a),0,Math.cos(a));
    c.push(.024,.029,.036,0);
    i.push(0,1+j,1+(j+1)%slices);
  }
  const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    .setAttribute('color',new THREE.Float32BufferAttribute(c,4)).setIndex(i);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const mesh=new THREE.InstancedMesh(geo,material,capacity*6);
  mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name='Pedestrian contact';
  const matrix=new THREE.Matrix4();
  function lobe(x,y,z,yaw,rx,rz){
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    matrix.set(cos*rx,0,sin*rz,x, 0,1,0,y+.015, -sin*rx,0,cos*rz,z, 0,0,0,1);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  const direction=Math.atan2(25,-18);
  return {
    mesh,
    reset(){mesh.count=0;},
    add(p,sunHeight=0,ground=null,near=true){
      const h=p.look.height;
      lobe(p.x,p.y,p.z,p.yaw,.411*h,.437*h);
      if(!near||p.distanceSq>24*24)return;
      const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
      if(p.footContacts)for(const k of [0,4]){
        const f=p.footContacts;
        if(f[k+3]>.045)continue;
        lobe(p.x+h*(f[k]*cos+f[k+1]*sin),p.y+h*f[k+2],p.z+h*(f[k+1]*cos-f[k]*sin),
          p.yaw,.116*h,.216*h);
      }
      if(!sunHeight||p.sheltered||p.origin==='terrace')return;
      const dx=25*h/sunHeight,dz=-18*h/sunHeight;
      const seated=p.seatY!==undefined;
      const tall=seated?1.29:1.71;
      const end={x:p.x+dx*tall,z:p.z+dz*tall};
      if(ground&&Math.abs(ground(end)-p.y)>.06)return;
      const size=Math.hypot(dx,dz);
      function part(y,width,length){
        lobe(p.x+y*dx,p.y,p.z+y*dz,direction,width*h,size*length);
      }
      part(tall*.28,.158,tall*.36);
      part(tall*.678,.292,tall*.334);
      part(tall*.949,.145,.144);
    },
    get triangles(){return mesh.count*slices;},
    finish(){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.clearUpdateRanges();
      if(mesh.count){
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
        mesh.instanceMatrix.needsUpdate=true;
      }
    },
    dispose(){mesh.dispose();geo.dispose();material.dispose();mesh.removeFromParent();},
  };
}
