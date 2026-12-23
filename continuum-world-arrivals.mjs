// Street-level finish for the existing international mission quarters. No
// changes to door planes, walk volumes, destination names or interaction pins.
import * as T from 'three';
import {barcelonaCourt} from './continuum-world-plan-es.mjs';
import {worldRandom} from './continuum-world-materials.mjs';
import {parkBenches,parkTrees,stationLayout} from './continuum-world-station-layout.mjs';

export function agePavers(c,n,id){
  // Work on the original canvas only. Keep each district's local motifs;
  // never replace the Portuguese calçada or the Barcelona panot engraving.
  if(!c.canvas?.width||typeof c.getImageData!=='function')return;
  const image=c.getImageData(0,0,n,n);
  if(!image?.data||image.data.length!==4*n*n)return;
  const data=image.data,rand=worldRandom(1623+id.charCodeAt(0)*79);
  const block=new Float32Array(16*16);
  for(let i=0;i<block.length;i++)block[i]=rand()*14-9;
  const warm=id==='madrid'||id==='lisboa'||id==='barcelona';
  const a=new Float32Array(n),b=new Float32Array(n);
  for(let j=0;j<n;j++){
    a[j]=Math.sin(2*Math.PI*j*3/n)*2+Math.sin(2*Math.PI*j*9/n)*1.7;
    b[j]=Math.sin(2*Math.PI*j*2/n)*2+Math.sin(2*Math.PI*j*7/n)*2;
  }
  for(let j=0;j<n;j++){
    const row=Math.floor(j*16/n),phase=id==='barcelona'?0:row%2;
    for(let i=0;i<n;i++){
      const col=Math.floor(i*8/n+phase*.5)%8;
      const k=(j*n+i)*4;
      const strata=id==='lisboa'?0:block[row*8+col];
      const dark=(rand()-.63)*21+(rand()<.016?-34:0)+a[i]+b[j]+strata;
      data[k]+=dark;data[k+1]+=dark+(warm?0:2);data[k+2]+=dark+(warm?-1:4);
    }
  }
  c.putImageData(image,0,0);
}

function shopBackdrop(c,n,id){
  const rng=worldRandom(387+id.charCodeAt(0)),w=n/2,h=n/2;
  const rect=(paint,x,y,width,height)=>{c.fillStyle=paint;c.fillRect(x,y,width,height);};
  for(let i=0;i<4;i++){
    c.save();c.translate(i%2*w,Math.floor(i/2)*h);c.scale(w/512,h/512);
    const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,'#231e19');
    g.addColorStop(.17,['#957756','#86634d','#956d4c','#625c47'][i]);
    g.addColorStop(1,'#2f2923');rect(g,0,0,512,512);
    for(let x=4;x<512;x+=5)rect(x%2?'#98664035':'#1e150c16',x,0,1,512);
    for(let k=0;k<4;k++){
      const y=150+k*84;
      rect('#151719ae',0,y,512,27);rect('#b88655',0,y-2,512,5);
      rect('#5c3a26',0,y+3,512,8);
      let x=6;
      while(x<475){
        const size=i===1?8+rng()*8:18+rng()*23;
        const ht=24+rng()*40;
        const pigment=['#635f47','#c49b67','#884232','#dae1ca','#6f846b','#60727c'][Math.floor(6*rng())];
        if(rng()<.06)x+=23;
        if(x+size>=510)break;
        rect('#221b1373',x+4,y-ht+2,size,ht-3);rect(pigment,x,y-ht,size-1,ht-3);
        rect('#fff7cc5a',x+1,y-ht+1,2,ht-4);
        if(i===1){rect('#e7dab9',x+2,y-ht+4,size-4,2);rect('#d6ccb1',x+2,y-11,size-4,1);}
        else{
          rect('#d9cead',x+3,y-ht*.62,size-6,ht*.31);
          rect('#59463e',x+4,y-ht*.5,size-9,2);
          rect('#81725c',x+2,y-ht-2,size-4,4);
        }
        x+=size+2+rng()*(i===1?3:10);
      }
    }
    for(const x of [0,130,336,497]){rect('#34251b',x,14,15,493);rect('#906742',x,21,4,484);}
    for(const x of[96,268,414]){
      const bloom=c.createRadialGradient(x,75,7,x,75,123);
      bloom.addColorStop(0,'#fff4caad');bloom.addColorStop(1,'#ffb45100');
      rect(bloom,0,0,512,208);rect('#fff4b8',x-23,46,46,5);
    }
    c.restore();
  }
}

export function dressCounters(m,parent,place,city,z){
  if(place.id.includes('station'))return;
  const atlas=m.canvasMaterial('local-shop-counters-'+city.id,(c,n)=>shopBackdrop(c,n,city.id),
    {color:0xf7ecdb,emissive:0xffe5c4,emissiveIntensity:.35,roughness:.72},512);
  atlas.emissiveMap=atlas.map;atlas.userData.tokyoNight={day:.43,night:.83};
  const label=place.id+' '+place.sign;
  for(const s of [-1,1]){
    const index=/book|livr|libr|record|asahi|music/i.test(label)?1:
      /cafe|pastel|takoyaki|bakery|tea/i.test(label)?(s<0?0:2):(s<0?2:3);
    const pane=new T.PlaneGeometry(place.width*.32,2.67),uv=pane.attributes.uv;
    for(let k=0;k<4;k++)uv.setXY(k,(index%2+.01+uv.getX(k)*.98)*.5,
      (1-Math.floor(index/2)+.01+uv.getY(k)*.98)*.5);
    const wall=m.custom(parent,pane,atlas);wall.name='Interior shelving behind display';
    wall.position.set(s*place.width*.28,1.735,z-1.16);
    wall.castShadow=false;
  }
}

// Southwark's Low Line: bays let as small workshops beneath a brick railway
// viaduct. It closes the old empty northern horizon outside the walked area.
export function makeMarketArches(c){
  const {b,brick,d,glass,glow}=c;
  const z=-31.7,span=7.2,base=2.9,r=2.82;
  for(let i=0;i<6;i++){
    const cx=(i-2.5)*span;
    const section=new T.Shape();
    section.moveTo(-span/2,0);section.lineTo(-r,0);section.lineTo(-r,base);
    section.absarc(0,base,r,Math.PI,0,true);section.lineTo(r,0);
    section.lineTo(span/2,0);section.lineTo(span/2,6.72);section.lineTo(-span/2,6.72);section.closePath();
    const g=new T.ExtrudeGeometry(section,{depth:5.5,curveSegments:14,bevelEnabled:false});
    const uv=g.attributes.uv;
    for(let n=0;n<uv.count;n++)uv.setXY(n,uv.getX(n)/2.4,uv.getY(n)/2.4);
    const arch=c.meshes.custom(c.root,g,brick);
    arch.position.set(cx,0,z-5.5);arch.name='Low Line · brick railway arch';
    const ring=new T.TorusGeometry(r+.105,.122,4,21,Math.PI);
    c.meshes.custom(c.root,ring,d.trim).position.set(cx,base,z+.08);
    for(let j=0;j<15;j++){
      const angle=(j+.5)*Math.PI/15;
      const key=b(j===7?d.trim:d.accent,[cx+(r+.32)*Math.cos(angle),base+(r+.32)*Math.sin(angle),z+.06],
        [j===7?.48:.28,.46,.12]);
      key.rotation.z=angle;
    }
    for(const s of[-1,1]){
      b(d.trim,[cx+s*(r+.16),base/2,z+.05],[.25,base,.17]);
      b(d.metal,[cx+s*3.53,3.38,z+.22],[.092,6.74,.13]);
      b(d.trim,[cx+s*3.04,base-.1,z+.14],[.79,.27,.39]);
    }
    b(glass,[cx,2.91,z-1.19],[5.66,5.82,.16]);
    for(let j=-4;j<=4;j++){
      const height=base+Math.sqrt(r*r-(.61*j)**2);
      b(d.metal,[cx+.61*j,height*.5,z-1.04],[.08,height,.09]);
    }
    for(const h of [.79,2.51,3.51,4.19]){
      const width=h<base?5.6:2*Math.sqrt(r*r-(h-base)**2);
      b(d.metal,[cx,h,z-1.035],[width,.082,.13]);
    }
    b(d.accent,[cx,base+.03,z-.97],[5.7,.78,.20]);
    b(glow,[cx,2.47,z-.93],[4.76,.04,.14]);
    if(i!==4)c.meshes.sign(c.root,
      ['POTTERY','RIVER PRESS','COFFEE & BAKES','ANTIQUES','','THE WEAVER'][i],
      [cx,2.94,z-.849],4.85,'#273c34','#f0e6c8',{height:.54});
    else for(let j=0;j<20;j++)b(d.metal,[cx,.14+j*.13,z-.84],[5.34,.119,.08]);
  }
  const width=6*span+.12;
  b(d.metal,[0,7.02,z-2.4],[width,.65,6.1]);
  b(d.trim,[0,6.65,z+.45],[width,.12,.48]);
  for(const y of [7.33,7.53,8.16])b(d.metal,[0,y,z+.49],[width,.065,.12]);
  for(let i=0;i<36;i++){
    const x=(i-17.5)*1.2;
    b(d.metal,[x,7.65,z+.52],[.068,1.07,.085]);
    b(d.trim,[x,7.01,z+.69],[.045,.57,.075]);
  }
}

// A compact single, non-colliding contact layer for ordinary street objects.
// Soft support just beneath a planter or display reads at night as well; the
// independent directional light projection is responsible for day shadows.
export function seatStreets(c,city,places,secondary){
  const {meshes,root}=c;
  const positions=[],colors=[];
  const vertex=(x,y,z,a)=>{positions.push(x,y,z);colors.push(1,1,1,a);};
  const gradient=(x,z,w,d,spread,alpha=.33)=>{
    const y=secondary?(city.id==='lisboa'&&Math.abs(z)<4?.075:.064):.004;
    const angle=i=>Math.PI*i/8;
    const point=(i,r)=>{
      const sn=Math.sin(angle(i)),cs=Math.cos(angle(i));
      return [x+sn*(w*.5+spread*r),y,z+cs*(d*.5+spread*r)];
    };
    for(let i=0;i<16;i++){
      const a=point(i,0),b=point(i+1,0),u=point(i,1),v=point(i+1,1);
      vertex(x,y,z,alpha);vertex(...a,alpha);vertex(...b,alpha);
      vertex(...a,alpha);vertex(...u,0);vertex(...b,alpha);
      vertex(...u,0);vertex(...v,0);vertex(...b,alpha);
    }
  };
  const apron=(x,z,w,d)=>{
    const y=secondary?.064:.004;
    const corners=r=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([dx,dz])=>[x+dx*(w/2+r),y,z+dz*(d/2+r)]);
    const start=corners(-.23),mid=corners(.51),end=corners(1.77);
    for(const [from,to,a,b] of [[start,mid,.45,.18],[mid,end,.18,0]]){
      for(let k=0;k<4;k++){
        const j=(k+1)%4;
        vertex(...from[k],a);vertex(...to[k],b);vertex(...from[j],a);
        vertex(...to[k],b);vertex(...to[j],b);vertex(...from[j],a);
      }
    }
  };
  for(const p of places)apron(p.x,p.z,p.rotation?p.depth:p.width,p.rotation?p.width:p.depth);
  for(const side of [-1,1]){
    for(const z of secondary?[-5,9,21]:[-9,8,27])gradient(side*((secondary&&z===-5)?9:6),z,.22,.22,.52);
  }
  const rng=worldRandom(855);
  const boxHedge=(x,y,z,w,h)=>{
    // Irregular leaf fringes remain inside the old planter's silhouette.
    const leaves=meshes.foliage();
    for(let i=0;i<31;i++){
      const theta=i*2.39,dy=rng()*1.56-.72,r=Math.sqrt(1-dy*dy)*(.92+.17*rng());
      const frond=meshes.shape(root,'plane',leaves,[x+w*r*Math.sin(theta),y+dy*h,z+w*r*Math.cos(theta)],
        [.58+rng()*.47,.43+rng()*.26,1]);
      frond.rotation.order='YXZ';frond.rotation.set(-dy*1.14,theta+.31*rng(),theta);
      frond.castShadow=false;
    }
  };
  if(secondary){
    apron(0,-14.5,8,21);
    if(city.id!=='barcelona')for(const z of [-21.5,-14.5,-7.5])for(const x of [-2,2])boxHedge(x,.8,z,.79,.54);
    else for(const {x,z} of barcelonaCourt.benches)gradient(x,z,.76,1.96,.61,.28);
  }else{
    for(const p of parkBenches(city.id))gradient(p.x,p.z,p.width,p.depth,.67);
    for(const p of [...stationLayout.streetTrees,...parkTrees(city.id)])gradient(p.x,p.z,.37,.38,1.10,.38);
    if(city.id==='madrid')for(const x of [-5.5,5.5])for(const z of [9,17,26]){
      gradient(x,z,1.18,1.18,.67);boxHedge(x,1.29,z,.73,.77);
      c.b(c.d.accent,[x,.78,z],[1.09,.10,1.09]);
      c.b(c.d.metal,[x,.14,z],[1.045,.042,1.045]);
    }
    if(city.id==='sao-paulo')for(const z of [8,19,29])apron(6,z,1.6,3.2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  g.computeVertexNormals();g.computeBoundingSphere();
  const tint=meshes.special('station-contact',{color:0x16232b,vertexColors:true,
    roughness:.9,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1});
  const layer=meshes.custom(root,g,tint);
  layer.castShadow=layer.receiveShadow=false;layer.userData.worldBatch=false;
  layer.name='Forecourt · stationary contacts';
}
