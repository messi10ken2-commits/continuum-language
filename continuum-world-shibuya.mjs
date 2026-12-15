// A fictional Tokyo neighbourhood, not a map or a recreation of a game.
import {dressBoulevard} from './continuum-world-boulevard.mjs';
import * as T from 'three';
import {makeFleet} from './continuum-world-fleet.mjs';
import {createTokyoTower} from './tokyo-blender-assets.mjs';
import {tokyoLots,streets,avenues,roads,containsCar,evadeCar} from './continuum-world-drive.mjs';

import {occupiedGlass,glazeTower} from './continuum-world-bays.mjs';

function makeTenantAtlas(m,profile){
 const mat=m.canvasMaterial('shibuya-tenant-atlas',(ctx,size)=>{
   const names=profile?.tenants||['みらい書房','渋谷通り','星空レコード','映画館','花の市場','珈琲店','青空カメラ','ラーメン',
     '旅行案内所','たこ焼き','夜の喫茶室','いろは薬局','東口 →','← 西口','↑ あさひ駅','渋谷中央通り'];
   names.forEach((name,i)=>{
     const x=i%2*512,y=Math.floor(i/2)*128;
     ctx.fillStyle=['#132839','#902435','#25534e','#222238','#443125','#1f3739'][i%6];
     if(i>=12)ctx.fillStyle='#ffcf3c';
     ctx.fillRect(x,y,512,128);
     ctx.fillStyle=i>=12?'#142130':i%2?'#ffe6bd':'#eefbf8';
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 65px "Noto Sans CJK JP",sans-serif';
     ctx.fillText(name,x+256,y+64,486);
   });
 },{color:0xffffff,emissive:0xffffff,roughness:.62});
 mat.emissiveMap=mat.map;mat.userData.tokyoNight={day:.19,night:1.22};
 return (root,index,x,y,z,w,h,yaw=0)=>{
   const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
   for(let i=0;i<4;i++)uv.setXY(i,(index%2+.01+uv.getX(i)*.98)/2,(7-Math.floor(index/2)+.02+uv.getY(i)*.96)/8);
   const face=m.custom(root,g,mat);face.userData.worldBatch=true;
   face.position.set(x,y,z);face.rotation.y=yaw;face.castShadow=false;
 };
}
export function makeShibuya(m,makePerson,profile){
 const root=new T.Group(),staticArt=new T.Group(),rainGlints=new T.Group(),resources=new Set();
 root.name=profile?.district||'Shibuya · South Loop';root.add(staticArt,rainGlints);
 const box=(color,x,y,z,w,h,d,group=staticArt)=>{
   const obj=m.shape(group,'box',color,[x,y,z],[w,h,d]);obj.castShadow=false;return obj;
 };
 const batches=[];let lodCell=null;
 // Far lots still have floor divisions and a broken window rhythm. Share one
 // texture instead of adding geometry per storey to every distant block.
 const distantFacade=profile&&m.canvasMaterial('district-far-'+profile.district,(ctx,n)=>{
   const rows=Math.max(5,Math.round(profile.height*12));
   ctx.fillStyle='#'+profile.finishes[1].toString(16).padStart(6,'0');ctx.fillRect(0,0,n,n);
   for(let j=0;j<rows;j++)for(let i=0;i<5;i++){
     const x=(i+.09)*n/5,y=(j+.12)*n/rows;
     ctx.fillStyle='#434647';ctx.fillRect(x,y,n*.16,n*.73/rows);
     ctx.fillStyle=['#718189','#89989d','#bab4a5','#57646d'][(j*3+i*11+j*i)%4];
     ctx.fillRect(x+n*.008,y+n*.07/rows,n*.143,n*.61/rows);
   }
 });

 const dark=0x26333c,white=0xe4e3d2,yellow=0xe0b54c,steel=0x58656a;
 const pavement=m.surface('paving',[88,90],0xbabbbc);
 box(pavement,0,-.089,122,188,.2,176);
 if(profile){
   box(pavement,0,-.09,226,200,.2,32);
   for(const side of [-1,1])box(pavement,side*110,-.09,122,32,.2,176);
 }
 const asphalt=m.surface('asphalt',[4,40],0xc2c9d0);
 for(const [i,r] of roads.entries()){
   if(!i)continue;
   const horizontal=r.width>r.depth;
   box(horizontal?m.surface('asphalt',[36,4],0xc2c9d0):asphalt,r.x,horizontal?.017:.014,r.z,r.width,.014,r.depth);
 }
 // Partly abraded paint along the two tire tracks. Leave unbroken strips
 // between the tracks and batch the repairs with the regular stripes.
 const stripe=(arm,i,major,side)=>{
   const length=major?3.1:1.65, x=i*.82, z=major?7.9:5.5;
   if(!major||![2,4].includes(Math.abs(i)))return box(white,x,.031,z,.43,.012,length,arm);
   const wear=.5+.4*Math.sin(i*17+side*4),gap=.045+.11*wear;
   const first=length*(.3+.32*wear),last=length-first-gap;
   box(white,x,.031,z-(length-first)/2,.43,.012,first,arm);
   box(white,x,.031,z+(length-last)/2,.43,.012,last,arm);
   box(white,x+Math.sign(i)*.128,.031,z-length/2+first+gap/2,.14,.012,gap,arm);
 };
 // Zebra crossings and twin diagonal paths through the principal intersection.
 for(const x of avenues)for(const z of streets){
   const major=x===0&&z===120;
   for(const turn of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
     const arm=new T.Group();arm.position.set(x,0,z);arm.rotation.y=turn;staticArt.add(arm);
     for(let i=-5;i<=5;i++)stripe(arm,i,major,turn);
   }
   if(major&&!profile)for(const angle of [Math.PI/4,-Math.PI/4]){
     const arm=new T.Group();arm.position.set(x,0,z);arm.rotation.y=angle;staticArt.add(arm);
     for(let i=-10;i<=10;i++)if(Math.abs(i)>1)box(white,0,.034,i*.81,2.45,.012,.4,arm);
   }
 }
 for(const x of avenues){
   if(profile&&x===0)continue;
   for(let z=39;z<180;z+=5){
     if((x&&z<58)||streets.some(c=>Math.abs(z-c)<11))continue;
     box(white,x,.033,z,.105,.01,2.6);
     for(const side of [-1,1]){
       box(white,x+side*(x?4.7:6.1),.032,z,.08,.008,4.98);
       box(yellow,x+side*(x?6.3:8.3),.028,z,.31,.016,4.98);
     }
   }
 }
 for(const z of streets)for(let x=-63;x<64;x+=5){
   if(avenues.some(c=>Math.abs(x-c)<11))continue;
   box(white,x,.033,z,2.6,.01,.105);
   for(const s of [-1,1])box(yellow,x,.028,z+s*(z===120?8.3:6.3),4.98,.014,.31);
 }
 if(profile)dressBoulevard(m,staticArt,profile,tokyoLots.filter(l=>Math.abs(l.x)===16));
 const sign=makeTenantAtlas(m,profile),glass=occupiedGlass(m);
 const register=group=>group.traverse(obj=>{if(obj.userData.tokyoAsset){resources.add(obj.geometry);resources.add(obj.material);}});
 // One batch per mesh per design, reusing Blender geometry. Background towers
 // have no independent materials/shadows or per-frame matrix updates.
 for(let variant=0;variant<3;variant++){
   const tower=createTokyoTower(T,variant),lots=tokyoLots.filter(l=>l.variant===variant&&(!profile||Math.abs(l.x)!==16));
   glazeTower(tower.children.find(mesh=>mesh.name.endsWith('.glass')),variant,glass);
   register(tower);
   const matrices=lots.map(({x,z,turn},i)=>{
     const pivot=new T.Group();pivot.position.set(x,.015,z);pivot.rotation.y=turn;
     const sy=.76+((i*5+variant)%7)*.08;pivot.scale.y=sy*(profile?.height??1);
     staticArt.add(pivot);
     sign(pivot,(i*5+variant*4)%12,0,3.45,5.025,7.65,.8);
     // Small shops on the lane: layered eaves, frosted edge, split entrance,
     // spotlit display, bicycle racks, rainwater pipe and recessed doorway.
     if(variant===1||i%4===0){
       box(dark,0,2.97,5.31,8.3,.12,.81,pivot);
       box(0xe0b178,0,2.88,5.61,8,.07,.07,pivot);
       for(const s of [-1,1]){
         box(steel,s*4.45,1.65,5.01,.08,3.3,.12,pivot);
         box(0x574538,s*4.3,.24,5.27,.72,.45,.48,pivot);
         m.shape(pivot,'sphere',0x476d51,[s*4.3,.59,5.28],[.45,.31,.32]).castShadow=false;
       }
     }
     pivot.updateMatrix();return pivot.matrix.clone();
   });
   const close=[];
   const finishes=(profile?.finishes??[0xffffff,0xd8c6af,0xabc4d5,0xb4b6bb]).map(c=>new T.Color(c));
   const finish=i=>finishes[((Math.imul(lots[i].x|0,37)^Math.imul(lots[i].z|0,83))>>>0)%finishes.length];
   tower.children.forEach(mesh=>{
     const instanced=new T.InstancedMesh(mesh.geometry,mesh.material,lots.length);
     matrices.forEach((matrix,i)=>{instanced.setMatrixAt(i,matrix);instanced.setColorAt(i,mesh.name.endsWith('.lit')?finishes[0]:finish(i));});instanced.computeBoundingSphere();
     instanced.userData.uncolored=mesh.name.endsWith('.lit');
     instanced.receiveShadow=true;resources.add(instanced);root.add(instanced);close.push(instanced);
   });
   const lowGeometry=new T.BoxGeometry(12,[38,21,55][variant],10);
   lowGeometry.translate(0,[19,10.5,27.5][variant],0);
   const far=new T.InstancedMesh(lowGeometry,distantFacade||m.material([0x81949e,0x8a8079,0x677c8b][variant]),lots.length);
   resources.add(lowGeometry);resources.add(far);root.add(far);
   batches.push({lots,matrices,close,far,finish,neutral:finishes[0]});
 }
 // Restrained neon, lit at the source with narrow broken wet-road glints.
 const colors=profile?.lights??[0x72deed,0xf76b8f,0xffc26f];
 const tubes=colors.map((color,i)=>{
   const material=m.special('shibuya-tube-'+i,{color,emissive:color,roughness:.36});
   material.userData.tokyoNight={day:.08,night:1.75};return material;
 });
 for(const s of [-1,1]){
   for(const [n,z] of [42,74,88,104,136,150,166,198].entries()){
     const x=s*10.9;
     const spill=new T.PointLight(colors[n%3],0,17,2);
     spill.position.set(s*6.5,4.5,z);spill.userData.worldLamp=true;
     spill.userData.worldLampIntensity=91;spill.userData.worldLampDistance=17;root.add(spill);
     if(!profile)box(tubes[n%3],x,7.3,z,.08,.19,10.7);
     if(!profile)box(tubes[n%3],x,10.25,z+5,.08,5.8,.19);
     const highlight=m.special('shibuya-glow-'+n%3,{color:colors[n%3],emissive:colors[n%3],emissiveIntensity:1.08,roughness:.2,transparent:true,opacity:.47,depthWrite:false});
     for(let j=0;j<11;j++)box(highlight,s*(4.35+.08*(j%3)),.039,z-2+j*.46,.12+(j*7%11)*.15,.003,.07+(j*13%5)*.027,rainGlints);
   }
   // Distant silhouettes are provided by the textured Japanese skyline layer.
   if(profile)continue;
   for(let i=0;i<9;i++){
     const x=s*9.38,z=42+i*18;
     if(streets.some(c=>Math.abs(z-c)<8))continue;
     box(steel,x,3.66,z,.13,7.3,.13);box(steel,x-s*.55,6.2,z,1.25,.14,.24);
     box(tubes[2],x-s*.95,6.085,z,.67,.06,.22);
     if(i<8)box(dark,x,7.08,z+9,.036,.036,18);
   }
   for(const z of [109,131]){
     const x=s*8.9;box(steel,x,3.06,z,.16,6.12,.16);
     box(steel,x-s*1.65,5.87,z,3.4,.14,.14);
     box(dark,x-s*2.5,5.58,z,1.48,.5,.24);
     for(const k of [-1,0,1])m.shape(staticArt,'sphere',k===1?tubes[2]:dark,[x-s*2.5+k*.43,5.59,z+(z>120?.14:-.14)],[.155,.155,.07]).castShadow=false;
   }
   const arrow=new T.Group();arrow.position.set(s*12.5,5.5,110.5);arrow.rotation.y=Math.PI;staticArt.add(arrow);
   box(steel,s*3.3,0,.05,1.3,.19,.16,arrow);
   box(dark,0,0,0,6.6,1.18,.22,arrow);
   sign(arrow,s>0?12:13,0,0,.115,6.4,1.05);
   sign(arrow,s>0?13:12,0,0,-.115,6.4,1.05,Math.PI);
   const lamp=new T.PointLight(0xffdfae,0,18,2);lamp.position.set(s*4.5,5.8,120);
   lamp.userData.worldLamp=true;lamp.userData.worldLampDistance=19;lamp.userData.worldLampIntensity=130;root.add(lamp);
 }
 if(!profile)for(const z of [39,98,146]){
   for(const x of [-9,9])box(steel,x,3.5,z,.19,7,.19);
   box(steel,0,7,z,18.2,.2,.35);
   box(dark,0,6.4,z,7.6,1.26,.21);
   sign(staticArt,15,0,6.4,z-.112,7.4,1.15,Math.PI);
   sign(staticArt,14,0,6.4,z+.112,7.4,1.15);
 }
 // A dry, narrow backstreet with a few discontinuous pools of reflected light.
 box(0x515253,22,.015,88,1.99,.01,46);
 const amber=m.special('alley-amber',{color:0xf9ce87,emissive:0xffa251,roughness:.63});
 amber.userData.tokyoNight={day:.03,night:.87};
 const glint=m.special('alley-pool',{color:0x876344,emissive:0xe89e5f,roughness:.22});
 glint.userData.tokyoNight={day:0,night:.24};
 for(const [i,z] of [74,88,104].entries()){
   const s=i===1?-1:1,x=22-s;
   box(dark,x,1.45,z,.15,2.9,7);
   box(amber,x+s*.09,1.6,z,.04,1.3,4.6);
   for(let k=-5;k<=5;k++)box(0x714838,x+s*.13,1.6,z+k*.45,.05,1.45,.047);
   box(dark,x+s*.23,2.52,z,.63,.15,6.2);
   box(steel,x+s*.09,2,z+3.1,.12,4,.11);
   box(0x905940,x+s*.19,.22,z+2.45,.28,.39,.67);
   for(const k of [-1,0,1])m.shape(staticArt,'sphere',0x406645,[x+s*.2,.52+.07*k,z+2.45+k*.19],[.14,.24,.15]).castShadow=false;
   box(0xaaaa9e,22+s*.84,2.95,z,.4,.82,1.15);
   for(let k=-3;k<=3;k++)box(dark,22+s*.63,2.95+k*.09,z,.026,.035,.92);
   for(const j of [-1,1])box(dark,22+j*.5,4.8,z+j*.22,1.06,.025,.025).rotation.z=j*.17;
   for(let k=0;k<11;k++)box(glint,22-s*.26+Math.sin(k)*.16,.026,z+k*.16-1,.28+Math.sin(k*1.3)*.24,.004,.06+(k%4)*.02,rainGlints);
   const lamp=new T.PointLight(0xffb466,0,7,2);lamp.position.set(x+s*.45,1.91,z);
   Object.assign(lamp.userData,{worldLamp:true,worldLampDistance:7,worldLampIntensity:13});root.add(lamp);
 }
 m.batch(staticArt);m.batch(rainGlints);rainGlints.visible=false;
 const fleet=makeFleet(m,false,!!profile&&profile.district!=='london');root.add(fleet.root);
 const walkers=[
   [-9,-9,9,9],[-9,9,9,-9],[-8,-38,-8,-15],[8,15,8,42],[-53,-8,-16,-8],[18,8,49,8],
 ].slice(0,m.physical?6:4).map(([x0,z0,x1,z1],i)=>{
   const actor=makePerson(m,{color:[0x805c52,0x818d99,0xb59c78,0x73877c,0x965e52,0x547987][i],npc:true});
   actor.variant=i%2?'traveller':'resident';actor.color=[0xb47e56,0x668993,0x71677d][i%3];
   actor.root.position.set(x0,.025,z0+120);root.add(actor.root);
   return {actor,from:{x:x0,z:z0+120},to:{x:x1,z:z1+120},hold:i*1.7};
 });
 return {
   root,actors:walkers.map(w=>w.actor),
   count:fleet.count,
   hazards:()=>[...walkers.map(w=>w.actor.root.position),...fleet.hazards()],
   update(dt,time,reduced,driver,player,wet,night,travel,people,clear){
     const cell=Math.floor(player.x/6)+100*Math.floor(player.z/6);
     if(lodCell!==cell){
       lodCell=cell;
       for(const {lots,matrices,close,far,finish,neutral} of batches){
         let count=0,distant=0;
         for(let i=0;i<lots.length;i++){
           const lot=lots[i];
           const dx=lot.x-player.x,dz=lot.z-player.z;
           if(dx*dx+dz*dz<(m.physical?83*83:63*63)){
             for(const mesh of close){
               mesh.setMatrixAt(count,matrices[i]);
               mesh.setColorAt(count,mesh.userData.uncolored?neutral:finish(i));
             }
             count++;
           }else far.setMatrixAt(distant++,matrices[i]);
         }
         far.count=distant;
         for(const mesh of close){mesh.count=count;mesh.instanceColor.needsUpdate=true;}
         for(const mesh of [...close,far]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
       }
     }
     const vehicles=fleet.hazards();
     rainGlints.visible=wet&&night;
     for(const [i,p] of walkers.entries()){
       const loc=p.actor.root.position;
       p.actor.root.visible=Math.hypot(loc.x-player.x,loc.z-player.z)<(m.physical?69:48);
       if(!p.actor.root.visible)continue;
       const dodge=!reduced&&evadeCar(loc,driver,dt,q=>clear(q,.38)&&!vehicles.some(v=>containsCar(v,q,.8)));
       if(dodge){
         p.actor.root.rotation.y=Math.atan2(dodge.x-loc.x,dodge.z-loc.z);
         loc.set(dodge.x,.025,dodge.z);p.actor.animate(time+i,3.8,reduced);continue;
       }
       const dx=p.to.x-loc.x,dz=p.to.z-loc.z,length=Math.hypot(dx,dz);
       if(length<.05){[p.to,p.from]=[p.from,p.to];p.hold=1+i%3;continue;}
       p.hold=Math.max(0,p.hold-dt);
       let step=p.hold||reduced?0:Math.min(length,(1.03+.12*(i%3))*dt);
       const next={x:loc.x+dx/length*step,z:loc.z+dz/length*step};
       if(!clear(next,.35)||vehicles.some(v=>containsCar(v,next,.8))||containsCar(driver,next,.92)||Math.hypot(next.x-player.x,next.z-player.z)<1.12)step=0;
       if(step)loc.set(next.x,.025,next.z);
       const delta=Math.atan2(dx,dz)-p.actor.root.rotation.y;
       p.actor.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(reduced?1:1-Math.exp(-dt*4));
       p.actor.animate(time+i,step/Math.max(dt,.0001),reduced);
     }
     fleet.update(dt,time,reduced,driver,player,wet,night,travel,[...people,...walkers.map(w=>w.actor.root.position)]);
   },
   dispose(){fleet.dispose();resources.forEach(r=>r.dispose());resources.clear();root.removeFromParent();},
 };
}
