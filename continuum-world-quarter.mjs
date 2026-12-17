// All eight city plans share the renderer, not a hard-coded street layout.
import * as T from 'three';
import {markStationBay} from './continuum-world-station-service.mjs';
import {makeFleet} from './continuum-world-fleet.mjs';
import {occupiedGlass} from './continuum-world-bays.mjs';
import {makeStreetTree} from './continuum-world-street-art.mjs';
import {makeCourtyardTree} from './continuum-world-groves.mjs';
import {makeStreetSurfaces} from './continuum-world-streetwork.mjs';
import {makeFrontages} from './continuum-world-streetfronts.mjs';
import {dressLocalStreets} from './continuum-world-layout.mjs';
import {worldRandom} from './continuum-world-materials.mjs';
import {containsCar,evadeCar} from './continuum-world-drive.mjs';
import {isWorldWalkable,worldFloorHeight} from './continuum-world-model.mjs';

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
// Secondary avenues use a small canopy rather than a solid green sphere.
// Stems and leaves share two draw calls across the whole district.
function streetFurniture(m,root,plan,profile){
  const glow=m.special('quarter-light',{color:0xffeac8,emissive:0xffcf87,roughness:.48});
  glow.userData.tokyoNight={day:.13,night:1.8};
  const steel=m.surface('metal',1,0x536067),foliage=m.foliage(),bark=m.surface('bark',2);
  const rainIron=m.surface('metal',1,0x64645e);
  const lights=profile?.lights??[0xffe3b9,0xbce7ff,0xffbc84];
  for(const [index,p] of plan.furniture.entries()) {
    const base=new T.Group();
    base.position.set(p.x,.075,p.z);base.rotation.y=p.turn;root.add(base);
    const rng=worldRandom(p.seed);
    if(p.grove){
      base.position.y=p.lawn?(plan.district==='sao-paulo'?.041:.058):.006;
      makeCourtyardTree(m,base,p,rng,{foliage,bark,rainIron});
      continue;
    }
    if(p.kind==='light'){
      const h=5.9+rng()*1.15;
      m.shape(base,'box',steel,[0,h/2,0],[.115,h,.115]);
      m.shape(base,'box',steel,[0,h-.14,.69],[.11,.115,1.44]);
      m.shape(base,'box',steel,[0,h-.19,1.32],[.48,.125,.72]);
      m.shape(base,'box',glow,[0,h-.27,1.32],[.39,.042,.57]);
      const spot=new T.PointLight(lights[index%lights.length],0,19,2);
      spot.position.set(0,h-.3,1.36);
      Object.assign(spot.userData,{worldLamp:true,worldLampDistance:19,worldLampIntensity:100});
      base.add(spot);
    }else{
      const height=5.6+1.95*rng(),extent=1.01+1.24*rng(),density=m.physical?60:28;
      m.shape(base,'box',rainIron,[0,.006,0],[.85,.014,.88]).castShadow=false;
      m.shape(base,'branch',bark,[0,height*.4,0],[.155,height*.8,.155]);
      for(let n=0;n<5;n++){
        const a=2.4*n+index;
        const branch=m.shape(base,'branch',bark,[Math.sin(a)*.34,height*.72,Math.cos(a)*.34],[.071,1.63,.071]);
        branch.rotation.set(Math.cos(a)*.52,0,-Math.sin(a)*.52);
      }
      for(let n=0;n<density;n++) {
        const angle=6.28*rng(),dy=2*rng()-1;
        const r=extent*Math.sqrt(rng()*(1-dy*dy));
        const leaf=m.shape(base,'plane',foliage,
          [Math.sin(angle)*r,height+dy*1.54,Math.cos(angle)*r],[1.86+rng(),1.49+rng(),1]);
        leaf.rotation.set((rng()-.5)*2.45,angle,(rng()-.5)*1.05);
        // Trim roadside crowns for the top deck: +Z is the facing edge,
        // and the trunk is .55m behind the curb. Keep low leaves at the rear.
        leaf.updateMatrix();
        const e=leaf.matrix.elements;
        const overhang=leaf.position.z+(Math.abs(e[2])+Math.abs(e[6]))*.5;
        if(overhang>.42)leaf.position.y=Math.max(leaf.position.y,(plan.district==='lisboa'?6.82:4.65)+(Math.abs(e[1])+Math.abs(e[5]))*.5);
        leaf.castShadow=n%3===0;
      }
    }
  }
}
// Keep full animation rigs near the busiest sidewalks, in addition to the
// lower-cost independent routines populating farther streets and plazas.
function streetWalkers(m,makePerson,nav,root,ground){
  const plan=nav.plan;
  const links=plan.sidewalkPairs.filter(q=>Math.hypot(q.b.x-q.a.x,q.b.z-q.a.z)>6);
  const used=[];
  const walkers=[];
  const palette=[0x805c52,0x818d99,0xb59c78,0x73877c,0x965e52,0x547987];
  for(let i=0;i<(m.physical?6:4);i++){
    const nearby=plan.crossings[i%Math.max(1,plan.crossings.length)]||{x:0,z:120};
    const target={x:nearby.x*.38,z:i===0?43:55+i*22};
    const score=l=>Math.hypot(l.a.x-target.x,l.a.z-target.z);
    const link=links.filter(l=>!used.some(p=>Math.hypot(p.a.x-l.a.x,p.a.z-l.a.z)<6)).sort((a,b)=>score(a)-score(b))[0];
    if(!link)break;
    used.push(link);
    const actor=makePerson(m,{color:palette[i],npc:true});
    actor.variant=i%2?'traveller':'resident';actor.color=palette[i];
    const p=link.a;
    actor.root.position.set(p.x,ground(p.x,p.z),p.z);
    actor.root.userData.movingActor=true;root.add(actor.root);
    walkers.push({actor,from:link.a,to:link.b,hold:i*.65});
  }
  const hazards=()=>walkers.filter(w=>w.actor.root.visible).map(w=>w.actor.root.position);
  function update(dt,time,reduced,driver,player,vehicles,people) {
    for(const [i,p] of walkers.entries()){
      const body=p.actor.root,loc=body.position;
      const nearby=Math.hypot(loc.x-player.x,loc.z-player.z)<(m.physical?56:52);
      const occupied=q=>containsCar(driver,q,.74)||vehicles.some(v=>containsCar(v,q,.66));
      // Keep the detailed walkers and the ambient residents in one queue.
      // Wait behind someone, not on top of them, even when returning from LOD.
      const meets=q=>people.some(v=>(q.x-v.x)**2+(q.z-v.z)**2<.69**2);
      // Let the nearby contact set catch up after a city/camera jump.
      body.visible=nearby&&(body.visible||(p.inRange&&!occupied(loc)&&!meets(loc)));
      p.inRange=nearby;
      if(!body.visible)continue;
      const dodge=!reduced&&evadeCar(loc,driver,dt,q=>isWorldWalkable(nav,q,.38)&&!vehicles.some(v=>containsCar(v,q,.82)));
      if(dodge){
        body.rotation.y=Math.atan2(dodge.x-loc.x,dodge.z-loc.z);
        loc.set(dodge.x,ground(dodge.x,dodge.z),dodge.z);p.actor.animate(time+i,3.8,reduced);continue;
      }
      const dx=p.to.x-loc.x,dz=p.to.z-loc.z,length=Math.hypot(dx,dz);
      if(length<.08){[p.to,p.from]=[p.from,p.to];p.hold=1+i%3;continue;}
      p.hold=Math.max(0,p.hold-dt);
      let step=p.hold||reduced?0:Math.min(length,(1.03+.12*(i%3))*dt);
      const next={x:loc.x+dx/length*step,z:loc.z+dz/length*step};
      if(!isWorldWalkable(nav,next,.35)||occupied(next)||Math.hypot(next.x-player.x,next.z-player.z)<1.1)step=0;
      if(step&&meets(next)){
        p.held=(p.held||0)+dt;
        if(p.held>1.2){[p.to,p.from]=[p.from,p.to];p.hold=.42;p.held=0;}
        step=0;
      }else p.held=0;
      if(step)loc.set(next.x,ground(next.x,next.z),next.z);
      else loc.y=ground(loc.x,loc.z);
      const delta=Math.atan2(dx,dz)-body.rotation.y;
      body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(reduced?1:1-Math.exp(-dt*4));
      p.actor.animate(time+i,step/Math.max(dt,.0001),reduced);
    }
  }
  return {actors:walkers.map(w=>w.actor),hazards,update};
}

export function makeQuarter(m,makePerson,navigation,environment){
  const {plan}=navigation,{district}=plan,profile=environment.userData.streetProfile;
  const root=new T.Group(),staticArt=new T.Group(),resources=new Set();
  root.name=district+' · street network';root.add(staticArt);
  const glass=occupiedGlass(m),sign=makeTenantAtlas(m,profile);
  m.setChannel?.(plan);
  makeStreetSurfaces(T,m,staticArt,plan);
  markStationBay(m,staticArt,plan);
  makeFrontages({m,root:staticArt,plan,sign,glass,resources});
  streetFurniture(m,staticArt,plan,profile);
  const local=dressLocalStreets({meshes:m,root:staticArt,THREE:T,plan,district,profile,
    environment,makeStreetTree,glass});
  m.batch(staticArt);
  const ground=(x,z)=>worldFloorHeight(navigation,{x,z});
  const fleet=makeFleet(m,district==='osaka',!['tokyo','osaka','london'].includes(district),plan,ground);
  fleet.root.userData.movingActor=true;root.add(fleet.root);
  const walkers=streetWalkers(m,makePerson,navigation,root,ground);
  return {
    root,actors:walkers.actors,count:fleet.count,stops:fleet.stops||[],
    vehicleModel:fleet.vehicleModel,sidewalkPairs:plan.sidewalkPairs,
    hazards:()=>[...walkers.hazards(),...fleet.hazards()],
    update(dt,time,reduced,driver,player,wet,night,travel,people){
      local?.update?.(dt,time,reduced);
      walkers.update(dt,time,reduced,driver,player,fleet.hazards(),people);
      fleet.update(dt,time,reduced,driver,player,wet,night,travel,[...people,...walkers.hazards()]);
    },
    dispose(){
      local?.dispose?.();fleet.dispose();
      resources.forEach(r=>r.dispose());resources.clear();root.removeFromParent();
    },
  };
}
