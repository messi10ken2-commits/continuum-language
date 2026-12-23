// The riverfront is built once. It starts with the secondary district so core
// inspection, day/night and NPC systems can see it, and moves to the extension
// group's visibility budget when that district is mounted.
import {plans} from './continuum-world-plan-en.mjs';

// English-bond masonry with water staining, mineral veins and fine, recessed
// pointing. Face-space metre UVs keep stones the same size across each pier.
function cutStone(m,T,name){
 const mat=m.canvasMaterial(name,(c,n)=>{
  let seed=8123;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fill=(ink,x,y,w,h)=>{c.fillStyle=ink;c.fillRect(x,y,w,h);};
  fill('#887f73',0,0,n,n);
  for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
   const x=(i+j%2*.5)*128,y=j*64;
   const d=Math.round(random()*25);
   fill('rgb('+(176+d)+','+(174+d)+','+(159+d)+')',x+1,y+1,124,60);
   fill('#31281856',x+2,y,124,4);fill('#fff7e067',x+1,y+59,124,2.4);
   fill('#24191421',x+123,y+2,3,59);fill('#fff5d837',x+2,y+3,2.4,58);
   for(let k=0;k<13;k++)fill('#231d141a',x+3+random()*115,y+random()*58,random()*7,random()*4);
  }
  for(let i=0;i<17000;i++){
   const x=random()*n,y=random()*n;
   fill(i%2?'#2a24181d':'#fffbd832',x,y,.8+random()*2.8,.8+random()*2.2);
   if(i%47===0)fill('#382e200d',x,y,.8+random()*4,4+random()*73);
  }
 },{roughness:.88,emissive:0xe7c797,emissiveIntensity:0});
 mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;mat.map.needsUpdate=true;
 mat.emissiveMap=mat.map;mat.userData.tokyoNight={day:0,night:.34};
 return mat;
}
function dial(m){
 return m.canvasMaterial('parliament-clock-enamel',(c,n)=>{
  const r=n/2;c.save();c.translate(r,r);
  c.fillStyle='#f8e4b3';c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
  for(const [radius,w,colour] of [[504,19,'#463623'],[484,16,'#ce9a48'],[465,14,'#233e45'],
    [416,9,'#254449'],[296,12,'#28454a'],[282,8,'#c39241'],[155,7,'#2d4e52'],[63,13,'#977232']]){
   c.strokeStyle=colour;c.lineWidth=w;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
  }
  c.fillStyle='#203841';c.textAlign='center';c.textBaseline='middle';
  for(let k=0;k<60;k++){
   c.save();c.rotate(k*Math.PI/30);c.fillRect(-4,-463,k%5===0?12:6,k%5===0?47:28);
   if(k%5===0){
    const number=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][k/5];
    c.font='bold 99px serif';c.fillText(number,0,-354,160);
    c.fillStyle='#46717a';c.fillRect(-3,-281,6,213);
   }
   c.restore();
  }
  c.restore();
 },{color:0xfffbef,emissive:0xffdba7,emissiveIntensity:.24});
}

export function makeThames(root,meshes,THREE,craft){
 const stone=cutStone(meshes,THREE,'thames-ashlar');
 const edgings=meshes.surface('concrete',3,0x989d98);
 const river=new THREE.Group();
 river.name='thames-waterfront';
 root.add(river);
 const {glass,glow}=craft;
 const metal=meshes.surface('metal',3,0x2e4147);
 const slate=meshes.surface('metal',4,0x455562);
 const green=meshes.surface('metal',2,0x557e73);
 const blue=meshes.surface('metal',3,0x4699bd);
 // The painted steel stays dark. Thin cold light strips pick out the span
 // and suspension runs after dusk, not over the whole face of each tower.
 const ice=meshes.special('thames-architectural-strip',{color:0x9dbcc5,emissive:0x7eccff,emissiveIntensity:0,roughness:.42});
 ice.userData.tokyoNight={day:0,night:1.22};
 const flood=meshes.special('thames-architectural-wash',{color:0x568398,emissive:0x2d84cb,emissiveIntensity:0,roughness:.6});
 flood.userData.tokyoNight={day:0,night:.67};
 const trim=meshes.surface('concrete',3,0xe3dbc3);
 const lining=meshes.surface('concrete',4,0x988e79);
 const gold=0xc4a25c;
 const paint=0xe0e2d6;
 function group(parent,name,x=0,y=0,z=0){
  const g=new THREE.Group();g.position.set(x,y,z);g.name=name;parent.add(g);return g;
 }
 function box(g,m,x,y,z,w,h,l){
  if(m!==stone)return meshes.shape(g,'box',m,[x,y,z],[w,h,l]);
  const geo=new THREE.BoxGeometry(w,h,l);
  const {uv,normal}=geo.attributes;
  for(let i=0;i<uv.count;i++){
   const across=Math.abs(normal.getX(i))>.5,top=Math.abs(normal.getY(i))>.5;
   uv.setXY(i,((across?l:w)*(uv.getX(i)-.5)+(across?z:x))/5.7,
    ((top?l:h)*(uv.getY(i)-.5)+(top?z:y))/5.7);
  }
  const o=meshes.custom(g,geo,m);o.position.set(x,y,z);return o;
 }
 const cylinder=(g,m,x,y,z,r,h)=>meshes.shape(g,'cylinder',m,[x,y,z],[r,h,r]);
 function strut(g,m,a,b,w=.075){
  const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const o=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,v.length(),w);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o;
 }
 // Streetwork subtracts the entire water polygon. The channel can sit
 // below the street without adding a hidden floor or a steep deck ramp.
 const waterY=-1.52;
 // Glints are modulated by the common weather shader. Night/day, rain and
 // reduced motion follow the game's clock, not an extra animation loop.
 const thames=meshes.canvasMaterial('identity-river-thames',(c,n)=>{
  const sky=c.createLinearGradient(0,0,0,n);
  for(const [v,tone] of [[0,'#364e4a'],[.22,'#627f81'],[.52,'#799597'],[.84,'#627777'],[1,'#344b47']])sky.addColorStop(v,tone);
  c.fillStyle=sky;c.fillRect(0,0,n,n);
  let seed=8913;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Broken, soft reflected bands under the bridges, the west-bank tower
  // and the moored launch. World-space shader waves continue across them.
  for(let j=0;j<n;j++){
   const z=86+j*38/n;
   const tidal=(x,w,opacity,colour='19,38,41')=>{
    const shift=(rand()-.5)*.87;
    const a=(x+150+shift)*n/300,b=w*n/300;
    const g=c.createLinearGradient(a-b,0,a+b,0);
    g.addColorStop(0,'rgba('+colour+',0)');
    g.addColorStop(.26,'rgba('+colour+','+opacity+')');
    g.addColorStop(.74,'rgba('+colour+','+opacity+')');
    g.addColorStop(1,'rgba('+colour+',0)');
    c.fillStyle=g;c.fillRect(a-b,j,b*2,1);
   };
   tidal(-49.3,12.5,.66);
   tidal(28,12.5,.69);
   if(z<97)tidal(-73,14,.47*(97-z)/11);
   if(z>116)tidal(-4.1,11.35,.5*Math.min(1,(z-116)/3));
   if(z>120)tidal(-3,7.1,.32,'228,216,198');
   const mask=Math.max(0,1-Math.min(z-86,124-z)/3);
   if(mask){c.fillStyle='rgba(19,31,31,'+.53*mask+')';c.fillRect(0,j,n,1);}
  }
  for(let i=0;i<8200;i++){
   c.fillStyle=i%3?'rgba(217,222,207,.13)':'rgba(27,44,39,.24)';
   const x=rand()*n,y=rand()*n,w=.25+rand()*6.5;
   c.fillRect(x,y,w,.4+rand()*1.8);
   if(x+w>n)c.fillRect(x-n,y,w,.7);
  }
 },{roughness:.25,metalness:.23});
 thames.emissiveMap=thames.map;thames.emissive.setHex(0x6c9fae);thames.userData.tokyoNight={day:.06,night:.21};
 const {z,depth}=plans.london.water[0];
 const water=meshes.shape(river,'plane',thames,[0,waterY,z],[300,depth+.18,1]);
 water.name='river-thames';water.rotation.x=-Math.PI/2;water.castShadow=false;
 // All railing stretches terminate at, not across, the two deck openings.
 const [west,east]=plans.london.bridges;
 const sections=[[-112,west.x-west.width/2],[west.x+west.width/2,east.x-east.width/2],[east.x+east.width/2,112]];
 for(const side of [-1,1]){
  const zz=z+side*(depth/2-.12);
  // Continuous ashlar wall behind rails and both abutments. The dark
  // strips at the tidal mark are below pavement and never snag a foot.
  box(river,stone,0,-.79,zz,258,1.6,.35);
  box(river,0x434b40,0,-1.38,zz,258,.36,.365);
  box(river,edgings,0,-.21,zz,258,.13,.435);
  for(let i=-15;i<=15;i++){
   if(Math.abs(i*7.6-west.x)<7||Math.abs(i*7.6-east.x)<7)continue;
   box(river,lining,i*7.6,-.79,zz,.44,1.55,.55);
   box(river,metal,i*7.6,-1.23,zz,.45,.51,.57);
  }
  for(const [a,b] of sections){
   const w=b-a,mid=(a+b)/2;
   box(river,lining,mid,.11,zz,w,.22,.33);
   box(river,trim,mid,.23,zz,w,.055,.38);
   for(const y of [.49,.87,1.15])box(river,metal,mid,y,zz,w,.042,.05);
   const count=Math.ceil(w/2.34);
   for(let i=0;i<=count;i++){
    const x=a+w*i/count;
    box(river,metal,x,.72,zz,.068,.98,.068);
    if(i%6===3){
     box(river,metal,x,2.1,zz,.12,4.1,.12);
     box(river,metal,x,.51,zz,.24,.95,.24);
     for(const dx of [-.32,.32]){
      strut(river,metal,[x,3.35,zz],[x+dx,3.89,zz],.065);
      box(river,glow,x+dx,4.04,zz,.26,.43,.26);
      box(river,metal,x+dx,4.27,zz,.37,.075,.37);
     }
    }
   }
  }
 }
 // The deck and road share the same y datum; footways and zebra / lane
 // markings are issued by the common road renderer, not a floating asset.
 for(const deck of plans.london.bridges){
  const tower=deck===east,iron=tower?blue:green;
  const bridge=group(river,tower?'tower-bridge':'westminster-bridge',deck.x,0,deck.z);
  const span=deck.depth/2, edge=deck.width/2-.04;
  box(bridge,lining,0,deck.y-.085,0,deck.width,.17,deck.depth).name='bank-to-bank-deck';
  for(const side of [-1,1]){
   const x=edge*side;
   box(bridge,iron,x,-.083,0,.19,.28,deck.depth);
   box(bridge,trim,x,-.223,0,.2,.048,deck.depth);
   if(!tower){
    // Three shallow cast-iron arches and two tidal piers at Westminster.
    const w=deck.depth/3;
    for(let i=0;i<3;i++){
     const point=k=>[x,-1.25+.95*Math.sin(k*Math.PI/12),-span+w*(i+k/12)];
     for(let k=0;k<12;k++){
      const a=point(k),b=point(k+1);
      strut(bridge,green,a,b,.128);
      strut(bridge,green,a,[x,-.12,a[2]],.072);
     }
     if(i===2)continue;
     const zz=-span+(i+1)*w;
     box(bridge,green,x,-.18,zz,.37,.56,.83);
     if(side===1)box(bridge,stone,0,-.93,zz,deck.width+.61,1.35,1.13);
    }
   }
   box(bridge,iron,x,.28,0,.16,.32,deck.depth);
   box(bridge,paint,x,.45,0,.19,.05,deck.depth);
   box(bridge,iron,x,1.23,0,.14,.13,deck.depth);
   box(bridge,tower?ice:gold,x,1.302,0,.16,.024,deck.depth);
   if(tower){
    box(bridge,flood,x+side*.121,.27,0,.066,.28,deck.depth);
    box(bridge,ice,x+side*.106,.038,0,.079,.064,deck.depth);
   }
   for(let i=0;i<=32;i++){
    const zz=-span+i*deck.depth/32;
    box(bridge,iron,x,.86,zz,.1,.82,.086);
    if(i<32){
     const next=zz+deck.depth/32;
     strut(bridge,iron,[x,.48,zz],[x,1.18,next],.044);
     strut(bridge,iron,[x,1.18,zz],[x,.48,next],.044);
    }
    if(i%8===0&&(!tower||i===16)){
     box(bridge,iron,x,2.18,zz,.129,4.1,.129);
     box(bridge,iron,x,1.22,zz,.26,1.2,.26);
     for(const dz of [-.48,0,.48]){
      const y=Math.abs(dz)>0?4.08:4.5;
      strut(bridge,iron,[x,3.2,zz],[x,y-.18,zz+dz],.08);
      box(bridge,glow,x,y,zz+dz,.28,.42,.28);
      box(bridge,iron,x,y+.24,zz+dz,.39,.09,.39);
      box(bridge,iron,x,y-.24,zz+dz,.33,.07,.33);
     }
    }
   }
   // Thames-side sandstone piers frame the deck. Never put a column or
   // collision footprint on a lane: inner faces start OUTSIDE the rail.
   if(tower)for(const dir of [-1,1]){
    const xx=side*8.7,zz=dir*10.8;
    box(bridge,stone,side*7.76,-.13,dir*18.29,1.32,3.02,1.39);
    box(bridge,edgings,side*7.76,1.38,dir*18.29,1.36,.17,1.46);
    box(bridge,blue,side*7.76,1.54,dir*18.43,.81,.23,1.14);
    const pier=group(bridge,'tower-bridge-pier',xx,0,zz);
    box(pier,stone,side*.31,-.14,0,3.92,2.88,6.6);
    box(pier,edgings,side*.31,.94,0,3.99,.19,6.71);
    box(pier,0x4c534a,side*.31,-1.29,0,3.96,.63,6.65);
    box(pier,stone,0,8.8,0,3.25,17.6,4.9);
    for(const x of [-1.18,1.18])for(const z of [-2.43,2.43]){
     box(pier,edgings,x,8.68,z,.25,16.96,.19);
     box(pier,trim,x,8.74,z,.167,17.46,.23);
    }
    for(const y of [1.33,2.04,8.95,13.51,17.67])box(pier,edgings,0,y,0,3.44,.12,5.14);
    for(const y of [6.35,10.85,14.42,16.52]){
     for(const sign of [-1,1])for(const x of [-.53,.53]){
      box(pier,trim,x,y+(y<12?1.22:.59),sign*2.48,.65,.1,.09);
      box(pier,trim,x,y-(y<12?1.22:.59),sign*2.48,.65,.1,.12);
     }
    }
    for(const y of [1.9,4.2,8.8,13.4,15.45,17.4])box(pier,trim,0,y,0,3.44,.25,5.18);
    for(const y of [1.76,13.26,17.26])box(pier,ice,0,y,0,3.46,.058,5.19);
    for(const dx of [-1.2,1.2])for(const dz of [-2,2]){
     box(pier,trim,dx,9.5,dz,.65,18.8,.69);
     box(pier,lining,dx,18.45,dz,.83,.18,.87);
     const spire=meshes.shape(pier,'cone',slate,[dx,19.89,dz],[.66,2.62,.66]);spire.rotation.y=Math.PI/4;
     box(pier,gold,dx,21.3,dz,.059,.72,.059);
    }
    for(const sign of [-1,1]){
     for(const y of [6.35,10.85,14.42,16.52]){
      for(const xx0 of [-.53,.53]){
       box(pier,glass,xx0,y,sign*2.467,.52,y<12?2.3:1.06,.056);
       box(pier,trim,xx0,y,sign*2.50,.041,y<12?2.4:1.13,.04);
      }
      for(const dz of [-1.01,0,1.01])box(pier,glass,sign*1.648,y,dz,.054,y<12?2.3:1.04,.53);
     }
    }
    const roof=meshes.custom(pier,new THREE.ConeGeometry(2.48,4.76,4).rotateY(Math.PI/4),slate);
    roof.position.set(0,19.87,0);roof.scale.z=1.42;
    box(pier,gold,0,22.32,0,.1,.92,.1);
    box(pier,glow,0,22.8,0,.119,.148,.119);
    // Backstays terminate in the outer suspension shoes, not adjacent shops.
    const end=(u)=>[side*7.69,1.45+13.4*(1-u)**2,dir*(10.8+u*8.2)];
    for(let k=0;k<9;k++){
     const a=end(k/9),b=end((k+1)/9);
     strut(bridge,blue,a,b,.27);
     strut(bridge,ice,[a[0]+side*.144,a[1],a[2]],[b[0]+side*.144,b[1],b[2]],.087);
     if(k>2){
      // Short riveted outriggers connect the hangers to the deck edge.
      // The chain runs outboard, so stopping a hanger at rail height
      // leaves a 73 cm gap visible from the Queen's Walk.
      strut(bridge,blue,a,[a[0],.21,a[2]],.074);
      strut(bridge,blue,[a[0],.21,a[2]],[side*6.985,.21,a[2]],.16);
      strut(bridge,blue,[a[0],.21,a[2]],[side*6.985,-.169,a[2]],.084);
      box(bridge,edgings,a[0],.24,a[2],.19,.18,.18);
     }
    }
   }
  }
  if(!tower)continue;
  // The Gothic arch springing and suspended upper walks leave the entire
  // 10-metre bus carriageway and both footways clear to at least 5.45m.
  for(const dir of [-1,1]){
   const zz=dir*10.8;
   box(bridge,stone,0,14.22,zz,14.4,5.8,4.78);
   box(bridge,trim,0,17.02,zz,14.6,.38,5.1);
   for(const ff of [-1,1]){
    const front=zz+ff*2.43;
    for(let i=-5;i<=5;i++){
     box(bridge,glass,i*1.16,14.47,front,.85,2.24,.07);
     box(bridge,trim,i*1.16,14.47,front+ff*.062,.048,2.32,.064);
     box(bridge,trim,i*1.16,17.44,front,.56,.65,.35);
    }
    box(bridge,trim,0,12.92,front,14,.21,.32);
   }
   // One continuous elliptical underside including the spandrels. Sliced
   // blocks left diagonal seams and daylight leaks from the driver's view.
   const section=new THREE.Shape();
   const ellipse=i=>[7.19*Math.cos(i*Math.PI/24),5.62+5.65*Math.sin(i*Math.PI/24)];
   section.moveTo(-7.19,11.41);section.lineTo(7.19,11.41);
   for(let k=0;k<=24;k++)section.lineTo(...ellipse(k));
   section.closePath();
   const skin=new THREE.ExtrudeGeometry(section,{depth:4.64,bevelEnabled:false});
   const uv=skin.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/5.7,uv.getY(i)/5.7);
   const opening=meshes.custom(bridge,skin,stone);opening.position.z=zz-2.32;
   for(let k=0;k<24;k++){
    const a=ellipse(k),b=ellipse(k+1);
    for(const f of [-2.36,2.36])strut(bridge,trim,[...a,zz+f],[...b,zz+f],.32);
    for(const f of [-1.63,1.63])strut(bridge,blue,[...a,zz+f],[...b,zz+f],.21);
    if(k%3===0)strut(bridge,blue,[...a,zz-1.63],[...a,zz+1.63],.15);
   }
   for(const face of [-1,1]){
    const z0=zz+face*2.47;
    for(const x of [-6.81,6.81]){
     box(bridge,metal,x,4.84,z0,.23,.47,.27);
     box(bridge,glow,x*.98,4.84,z0,.24,.38,.26);
    }
    box(bridge,trim,0,11.77,z0,.78,1.17,.32);
    box(bridge,blue,0,11.89,z0+face*.18,.54,.62,.07);
    box(bridge,gold,0,11.89,z0+face*.23,.51,.083,.03);
    box(bridge,gold,0,11.89,z0+face*.23,.083,.55,.03);
   }
   box(bridge,blue,0,12.25,zz,14.8,.46,5.02);
  }
  for(const sign of [-1,1]){
   const x=sign*7.72;
   box(bridge,blue,x,13.5,0,1.03,.34,17.1);
   box(bridge,ice,x,15.03,0,1.07,.145,17.1);
   box(bridge,flood,x,14.15,0,.81,1.16,17.1);
   box(bridge,ice,x+sign*.529,13.51,0,.083,.09,17.1);
   for(let i=0;i<14;i++){
    const z0=-8.45+i*1.208;
    const edge=x+.455*sign;
    strut(bridge,blue,[edge,13.54,z0],[edge,14.97,z0+1.208],.11);
    strut(bridge,blue,[edge,14.97,z0],[edge,13.54,z0+1.208],.11);
   }
  }
 }
 // The palace's eastern clock tower lines up with the western bridgehead,
 // leaving Victoria Embankment, the walkway and view across the water free.
 const parliament=group(river,'westminster-palace',-71,0,71);
 box(parliament,stone,0,6.1,0,27.2,12.2,6.4);
 for(const face of [-1,1]){
  for(let i=-11;i<=11;i++){
   const x=i*1.11;
   for(const y of [3.2,8.42]){
    box(parliament,glass,x,y,face*3.22,.77,3.9,.084);
    box(parliament,trim,x,y,face*3.30,.061,4.07,.08);
   }
   box(parliament,trim,x+.55,7.25,face*3.31,.136,11.9,.24);
   meshes.shape(parliament,'cone',stone,[x+.55,13.7,face*3.31],[.21,1.08,.21]);
  }
 }
 for(const x of [-12.3,0,12.3]){
  box(parliament,stone,x,7.45,0,2.25,14.9,6.56);
  box(parliament,trim,x,14.8,0,2.38,.24,6.73);
  for(const side of [-1,1])meshes.shape(parliament,'cone',slate,[x,16.3,side*2.7],[1,3,1]);
 }
 const clock=group(river,'elizabeth-tower',-61.5,0,76.7);
 box(clock,stone,0,11,0,4.1,22,4.1);
 const faceGeo=new THREE.CircleGeometry(1.56,48);
 const clockDial=dial(meshes);clockDial.emissiveMap=clockDial.map;
 clockDial.userData.tokyoNight={day:.16,night:.92};
 for(let i=0;i<4;i++){
  const panel=group(clock,'clock-face');
  panel.rotation.y=i*Math.PI/2;
  for(const x of [-1.77,1.77])box(panel,trim,x,11.46,2.06,.23,22.9,.21);
  for(let j=-2;j<=2;j++)for(const y of [3.15,8.8,14.3])box(panel,lining,.52*j,y,2.073,.22,4.48,.068);
  const face=meshes.custom(panel,faceGeo,clockDial);
  face.position.set(0,19,2.102);
  for(const x of [-1.83,1.83])box(panel,gold,x,19,2.192,.055,4.2,.043);
  for(const y of [17.14,21.07])box(panel,gold,0,y,2.157,3.62,.052,.07);
  strut(panel,metal,[0,19,2.16],[-.72,19.51,2.16],.107);
  strut(panel,metal,[0,19,2.18],[1.04,19.6,2.18],.079);
 }
 for(const y of [5.98,11.64,16.9,21.56,22.23])box(clock,trim,0,y,0,4.47,.26,4.47);
 const pitched=meshes.custom(clock,new THREE.CylinderGeometry(1.5,3.22,3.85,4).rotateY(Math.PI/4),slate);
 pitched.position.y=24;
 for(const side of [-1,1]){
  for(const off of [-1,1]){
   strut(clock,gold,[side*2.13,22.23,off*2.13],[side*1.04,25.9,off*1.04],.08);
  }
 }
 box(clock,gold,0,26,0,2.35,.19,2.35);box(clock,stone,0,26.59,0,1.84,1.2,1.84);
 const apex=meshes.custom(clock,new THREE.ConeGeometry(1.66,4,4).rotateY(Math.PI/4),slate);
 apex.position.y=29.2;box(clock,gold,0,31.42,0,.087,1.45,.087);

 // On the other bank the wheel cantilevers over a continuous promenade.
 // Its stand occupies a reserved plinth, not the path below the capsules.
 const eye=group(river,'london-eye',-21,0,134.5);
 const wheel=group(eye,'eye-rotor',0,15,-.72);
 const white=meshes.special('eye-architectural-light',{color:0xe1e1d7,emissive:0x799fc8,emissiveIntensity:.04});
 white.userData.tokyoNight={day:.04,night:.75};
 box(eye,stone,0,.25,0,15,.5,5);
 for(const s of [-1,1]){
  strut(eye,paint,[s*6.54,.5,1.8],[0,15,-.72],.58);
  strut(eye,white,[s*6.54,.5,-1.8],[0,15,-.72],.16);
  const rim=meshes.custom(wheel,new THREE.TorusGeometry(12,.1,5,80),white);
  rim.position.z=s*.22;rim.name='eye-rim';
 }
 const hub=cylinder(wheel,white,0,0,0,.91,2.7);hub.rotation.x=Math.PI/2;
 for(let k=0;k<32;k++){
  const a=k*Math.PI/16,x=12*Math.cos(a),y=12*Math.sin(a);
  strut(wheel,paint,[0,0,k%2?1:-1],[x,y,0],.054);
  strut(wheel,white,[x,y,.22],[12*Math.cos(a+.18),12*Math.sin(a+.18),-.22],.054);
  const pod=meshes.shape(wheel,'sphere',glass,[x*1.04,y*1.04,0],[.57,.57,.89]);
  pod.castShadow=false;
 }
 meshes.batch(wheel);wheel.traverse(o=>o.userData.worldBatch=false);

 // Kept on its own berth between crossings. The boat is tied to the quay,
 // not a traffic actor that could clip the low compressed decks.
 const boat=group(river,'thames-riverboat',-4,0,120.3);
 box(boat,metal,0,.45,0,12.8,.86,3.05);box(boat,paint,0,.86,0,12.87,.46,3.14);
 box(boat,blue,0,.94,0,12.95,.15,3.18);box(boat,paint,.53,1.77,0,9.1,1.59,2.62);
 for(const s of [-1,1]){
  for(let i=-3;i<=4;i++)box(boat,glass,i*1.03,1.97,s*1.326,.9,.83,.08);
  for(let i=-5;i<=5;i++)box(boat,metal,i*1.1,1.45,s*1.5,.035,.66,.036);
  box(boat,metal,0,1.78,s*1.5,11,.051,.051);
  const mooring=-4+s*6.77;
  strut(river,metal,[-4+s*5.2,waterY+1.14,121.8],[mooring,.35,123.8],.048);
  cylinder(river,metal,mooring,.28,123.8,.063,.2);
  box(river,metal,mooring,.38,123.8,.29,.051,.093);
 }
 box(boat,paint,.46,2.61,0,9.5,.16,2.9);
 box(boat,paint,-2.8,3.12,0,2,1.04,2.41);
 box(boat,glass,-3.83,3.17,0,.08,.68,2.1);
 for(const s of [-1,1])box(boat,glass,-2.84,3.16,s*1.23,1.5,.7,.061);
 box(boat,paint,-2.75,3.68,0,2.3,.108,2.56);
 boat.position.y=waterY;
 meshes.batch(boat);boat.traverse(o=>o.userData.worldBatch=false);
 meshes.batch(river);river.traverse(o=>o.userData.worldBatch=false);
 root.userData.updateWorldDistrict=(dt,time,reduced)=>{
  if(!reduced){
   wheel.rotation.z=time*Math.PI/900;
   boat.position.y=waterY+Math.sin(time*.88)*.048;
   boat.rotation.x=Math.sin(time*.67)*.014;
  }
 };
 return river;
}
