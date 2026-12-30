import {isWorldWalkable, clearWorldSegment, worldFloorHeight} from './continuum-world-model.mjs';
import {plazaFurniture} from './continuum-world-plaza.mjs';

const TAU = Math.PI*2;
export const radius=.31;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(x,z,a,b)=>Math.atan2(a-x,b-z);
const point=(x,z)=>({x,z});
const lerp=(a,b,t)=>point(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
const skins=[0x8b563b,0xb57858,0xd39a74,0xefbc99,0xc58b69,0x764835,0xe2ae8b];
const hair=[0x2c2521,0x211f22,0x463127,0x564234,0x82523a,0xb08b62,0x272522,0x403536,0x988d7f];
const shirts=[0x475861,0xaf7561,0xcaac84,0x394249,0x5b7471,0x48516c,0x69766f,0xd5d5c4,0x863e42,
  0x263747,0x9c7653,0xc9c3bd,0x8b859b,0xb49250,0x6e815d,0x527186,0x1a2b33,0x997878];
const trousers=[0x273441,0x475565,0x665449,0x344040,0x333339,0x96978b,0x293747,0x525448];
const satchels=[0xa36d44,0x4a4643,0x536447,0x8c4334,0x233a4a,0x293a3b,0x6e6d83];

function rngFor(district){
  let state=89271;
  for(const char of district)state=Math.imul(state^char.charCodeAt(0),16777619)>>>0;
  return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}
function wardrobe(random,role){
  const pick=a=>a[Math.floor(random()*a.length)];
  return {
    model:random()>.52?1:0, height:.903+random()*.151, build:.85+random()*.34,
    skin:pick(skins),hair:pick(hair),coat:pick(shirts),legs:pick(trousers),
    layer:pick(shirts),bag:pick(satchels),shoes:pick([0x342f2d,0x38424d,0x433a31,0xadaba4]),
    jacket:random()<.39, cap:role==='jog'||random()<.13,
    glasses:random()<.16,pack:role==='commute'||role==='stroll'&&random()<.29,
    umbrella:random()<.56,
  };
}

// The activity in each little scene is tied to its actual landmark, seat,
// display or destination. Nothing is selected from a guest's language or skin.
function localScenes({district:id,stand,walk,pair,seat,photo,meeting}) {
  const north=['tokyo','new-york','madrid','sao-paulo'].includes(id);
  const canal=id==='osaka';
  if(north){
    // Keep the mission and companion spawn positions clear. Windows, not doors.
    stand('browse',-12.17,19.25,-Math.PI/2);
    stand('read',-12.08,10.71,-Math.PI/2,'day');
    stand('phone',-10.8,5.16,-1.15);
    stand('cup',-14.09,-4.99,-Math.PI*.94,'day');
    stand('browse',20.2,-4.96,Math.PI,'day');
    stand('shopping',14.96,-4.94,Math.PI);
    meeting(-4.1,-26.17,-2.99,-25.79);
    stand('phone',5.2,-25.43,2.31,'commuters');
    walk('commute',4.65,-23.97,4.65,-6.88,'commuters');
    walk('commute',-4.82,-6.46,-4.9,-23.47);
    walk('shopping',-24.89,-4.88,-18.65,-4.88);
    walk('commute',-10.82,6.45,-10.7,25.6);
    if(id==='madrid')walk('stroll',-5.69,29.36,-5.73,5.1);
    else walk('stroll',5.11,24.01,5.08,11.02);
    walk('stroll',-8.19,6.17,-8.17,24.15);
    walk('shopping',8.96,24.1,8.9,8.94);
    walk('stroll',15.39,8.29,15.35,22.32,'day');
    pair(12.46,10.32,13.53,10.03);
    walk('jog',12.52,23.88,21.08,23.88,'day');
    if(id!=='madrid') {
      // Marked zebra in the existing core, not diagonally across asphalt.
      walk('commute',-5.31,6.23,5.01,6.23,'all',true);
      walk('shopping',5.41,7.07,-5.02,7.07,'day',true);
    }
    if(id==='tokyo'){
      seat('read',23.86,12.93,Math.PI,.508,'day');
      seat('cup',24.32,21.98,Math.PI,.508);
      stand('wait',-8.23,-16.88,-.46,'commuters');
      stand('wait',8.27,-19.58,1.23);
      stand('phone',-2.91,-15.16,2.4,'commuters');
    } else {
      seat('read',21.34,13.78,0,.53,'day');
      seat('phone',22.56,18.17,Math.PI,.53);
    }
  } else {
    const bank=canal?7.26:8.12;
    walk('commute',-bank,-18.37,-bank,-5.85);
    walk('stroll',bank,18.43,bank,6.18);
    walk('shopping',10.38,-18.6,10.41,-5.67);
    walk('shopping',-10.36,-7.28,-10.35,-17.8,'day');
    walk('commute',18.46,21.86,10.64,21.86);
    walk('commute',-22.42,-3.42,-5.59,-3.43);
    walk('shopping',22.31,-3.2,6.84,-3.2);
    stand('browse',14.1,-7.6,Math.PI,'day');
    stand('phone',20.28,20.52,3.77);
    stand('wait',14.55,20.65,2.49,'commuters');
    stand('shopping',19.31,-7.46,Math.PI);
    pair(-10.16,7.72,-10.69,8.68);
    pair(-14.6,-6.79,-13.55,-6.73);
    if(canal){
      stand('snack',-19.21,-7.49,3.27);
      stand('snack',-20.4,-6.18,-.45);
      stand('phone',-5.13,12.09,1.38);
      photo(5.28,-9.14,-4,7);
      walk('stroll',-6.94,7.63,-6.95,21.23);
      walk('stroll',6.84,-20.13,6.86,-5.71);
    }else{
      walk('stroll',7.49,-18.74,7.55,-6.96);
      walk('commute',-7.92,6.02,-7.94,20.05);
      stand('cup',-11.53,10.72,1.53);
    }
  }

  switch(id){
    case 'tokyo':
      // Shibuya rendezvous, commuters and the lantern alley.
      // https://www.gotokyo.org/en/story/walks-and-tours/shibuya/index.html
      // The two diagonal stripes join the same corners as the four
      // perpendicular zebras. All six routes share a protected walk phase.
      walk('commute',-7.5,113.5,7.5,126.5,'all',true);
      walk('stroll',7.5,113.5,-7.5,126.5,'all',true);
      walk('shopping',21.7,69.2,21.77,106.3);
      walk('stroll',22.65,105.23,22.78,73.79);
      pair(21.09,88.52,21.13,89.61);
      stand('browse',20.14,79.7,-1.51);
      stand('cup',23.42,75.31,1.44);
      photo(8.71,111.06,-44,118);
      meeting(24,106.9,25.14,106.93);
      walk('commute',25.6,108.17,25.55,94.69,'commuters');
      break;
    case 'osaka':
      // Dotonbori promenade. The central footbridge is traffic-free.
      // https://osaka-info.jp/experience/en/osaka/spot/476
      for(const s of [-1,1]){
        walk('stroll',s*6.5,70,s*6.5,102.83);
        walk('stroll',s*6.53,158,s*6.5,115.66);
        walk('stroll',s*6.31,27,s*6.34,50.17);
      }
      walk('stroll',-11.74,109.58,10.57,109.58);
      walk('shopping',10.82,108.33,-13.31,108.33);
      photo(-6.16,106.48,13,89);
      photo(2.09,110.89,0,161);
      pair(5.71,136.34,5.73,137.44);
      stand('snack',-5.63,94.11,1.57);
      pair(-44.08,90.09,-43.61,91.19);
      stand('browse',-39.97,92.85,1.56);
      stand('shopping',-40.2,86.46,1.28,'day');
      walk('shopping',-42,74,-42,100.2);
      walk('shopping',-42.1,130,-42.1,152);
      break;
    case 'new-york':
      // Madison Square walk, lunch tables and a view down the wedge.
      // https://www.nyc.gov/html/dot/downloads/pdf/flatiron-major-concession-ulurp-land-use-app-feb2026.pdf#page=9
      photo(15.7,83.7,10.2,117.3);
      seat('read',12-.83,80,Math.PI/2,.526,'day');
      seat('cup',18+.83,80,-Math.PI/2,.526,'cafe');
      seat('talk',18-.83,80,Math.PI/2,.526,'cafe');
      seat('cup',13+.83,64,-Math.PI/2,.526,'cafe');
      walk('jog',10.21,68.71,52,68.72,'day');
      walk('commute',51.24,71.02,10.51,71.03);
      walk('stroll',20.5,73.3,46.97,73.33);
      pair(25.52,74.56,26.21,75.38);
      stand('read',32.9,69.7,-1.19,'day');
      stand('cup',15.61,74.24,2.3,'day');
      break;
    case 'london':
      // Queen's Walk, Thames views and a second-hand book market.
      // https://www.southbankcentre.co.uk/shopping/south-bank-book-market/
      walk('stroll',-40,125.64,18,125.63);
      walk('jog',12.36,129.38,-36.26,129.17,'day');
      walk('stroll',-17.5,127.87,15.6,127.89);
      walk('commute',17.3,82.39,-37.15,82.4);
      photo(9,126.41,28,101);
      photo(-29.22,83.23,-49,104);
      pair(-12.9,129.52,-11.86,129.29);
      stand('read',-19.17,126.79,-.76,'market');
      break;
    case 'madrid':
      // Terrace patrons in the arcaded plaza and a fountain rendezvous.
      // https://www.esmadrid.com/en/restaurants/dcorazon
      walk('stroll',-4.09,2.97,3.63,2.97);
      stand('photo',2.06,-16.82,-2.61);
      meeting(-3.48,-19.31,-3.9,-18.44);
      stand('cup',-30.9,82.29,-1.51);
      pair(-35.54,82.03,-36.58,82.04);
      walk('shopping',-31,85.28,-30.94,78.85);
      photo(-31.66,79.18,-1,78);
      break;
    case 'barcelona':
      // A shopper, a vendor and a shaded seat by the market. A second route
      // passes under the arch instead of through its masonry piers.
      // https://bid.barcelonaturisme.com/wv3/en/page/101/barcelona-s-markets.html
      seat('cup',-16,17.4,Math.PI,.55);
      seat('read',-17.04,17.2,2.74,.55,'day');
      stand('shopping',-20.12,19.22,3.94,'market');
      photo(0,84,0,65.5);
      walk('stroll',-1.52,60.81,-1.5,92.61);
      walk('jog',1.94,94.08,1.87,60.44,'day');
      walk('shopping',3.99,70.45,4.06,91.49);
      pair(-4.91,81.81,-5.48,82.71);
      stand('phone',-4.41,73.35,.73);
      break;
    case 'sao-paulo':
      // Movement stays in the park and pedestrian belvedere, never assuming
      // that a still-open vehicle lane is car-free on a particular Sunday.
      // https://prefeitura.sp.gov.br/web/se/w/noticias/134936
      walk('jog',-48,104.41,-35,104.4,'day');
      walk('stroll',-35.3,105.64,-48.7,105.78);
      walk('commute',1.9,82.1,12.5,82.13);
      pair(7,83.83,8.1,83.55);
      stand('wait',10.07,81.05,-.51);
      stand('phone',-40.21,108.12,-.84,'day');
      photo(5.56,89.12,7,82);
      break;
    case 'lisboa':
      // River views, broad steps and a small esplanade terrace.
      // https://www.visitlisboa.com/en/places/ribeira-das-naus
      walk('stroll',-14.4,166.19,26.45,166.18);
      walk('jog',27.41,164.47,3.4,164.43,'day');
      photo(20,165.56,-62,181);
      pair(13.23,167.35,14.35,167.15);
      stand('cup',24,167.57,.13);
      stand('read',-13.17,143.1,1.36,'day');
      walk('commute',-6.18,148.38,-6.2,135.43);
      walk('stroll',-18.87,21.38,-18.81,24.43);
      break;
  }
}

export function createStreetProgram({plan,navigation,stops=[],sidewalkPairs}) {
  const district=plan.district, random=rngFor(district);
  const actors=[], spines=[], nodes=[];
  const walkable=(p,r=radius)=>isWorldWalkable(navigation,p,r);
  const ground=p=>worldFloorHeight(navigation,p);
  const free=(p,r=.86)=>!actors.some(q=>distance(p,q)<r);
  const visibleCore=['tokyo','new-york','sao-paulo','madrid'].includes(district);
  // Some original lamps and planters were non-colliding scenery. Keep the
  // additional pedestrians clear even before a player or car comes close.
  const details=visibleCore?
    [[-9,10],[-9,25],[8,27],[8,7],[-6.4,9],[6.4,9],[-6.4,27],[6.4,27],
      [-6.4,-22],[6.4,-22],[-7,-19],[-22,-5.74],[-12,-5.74],[12,-5.74],[22,-5.74],
      [-6,-9],[6,-9],[-6,8],[6,8],[-6,27],[6,27],[18,15,.72],[3,-26.5,.68]]:
    [[-5.5,-5],[5.5,-5],[-5.5,9],[5.5,9],[-5.5,20],[5.5,20],[-9,-5],[9,-5],
      [-6,9],[6,9],[-6,21],[6,21]];
  const clear=(p,r=radius)=>walkable(p,r)&&(p.z>33||!details.some(([x,z,b=.19])=>(x-p.x)**2+(z-p.z)**2<(b+r)**2));
  const spawn=({role,x,z,yaw,schedule='all',origin='core',seatY,group,motion})=>{
    const id=actors.length;
    const look=wardrobe(random,role);
    if(role==='commute'&&origin==='local'&&z<0&&Math.abs(x)<10) {
      look.case=true;
      look.pack=false;
    }
    const actor={id,radius:.35,x,z,yaw,y:ground({x,z}),role,schedule,origin,seatY,group,
      home:{x,z,yaw},motion,look,seed:random()*TAU,
      step:random(),pace:(role==='jog'?2.35:role==='commute'?1.45:1.12)*(.91+random()*.2),
      active:false,speed:0,hold:0,wait:0,advances:0,style:random(),attention:0,
      action:role,travelled:0,evading:false};
    actors.push(actor);
    return actor;
  };
  const stand=(role,x,z,yaw,schedule,origin,group)=>{
    if(clear({x,z})&&free({x,z},.78))return spawn({role,x,z,yaw,schedule,origin,group});
  };
  const seat=(role,x,z,yaw,seatY,schedule,origin='bench')=>spawn({role,x,z,yaw,seatY,schedule,origin});
  const photo=(x,z,a,b)=>stand('photo',x,z,angle(x,z,a,b),'all','viewpoint');
  function pair(x,z,a,b,meeting=false) {
    const p={x,z},q={x:a,z:b},group=actors.length+1;
    if(!clear(p)||!clear(q)||!free(p,.78)||!free(q,.78))return;
    stand(meeting?'greet':'chat',x,z,angle(x,z,a,b),'all','pair',group);
    stand('listen',a,b,angle(a,b,x,z),'all','pair',group);
  }
  const meeting=(x,z,a,b)=>pair(x,z,a,b,true);

  function node(p){
    const same=nodes.find(q=>distance(p,q)<.26);
    if(same)return same;
    const n={...p,links:[],key:nodes.length};
    nodes.push(n);return n;
  }
  const signalAt=(a,b)=>district==='tokyo'&&Math.hypot((a.x+b.x)*.5,(a.z+b.z)*.5-120)<14;
  function link(a,b,crossing=false){
    if(a===b||a.links.some(e=>e.to===b))return;
    const signal=crossing&&signalAt(a,b);
    a.links.push({to:b,crossing,signal});b.links.push({to:a,crossing,signal});
  }
  function route(role,a,b,schedule,crossing,origin){
    if(!clearWorldSegment(navigation,a,b,radius))return;
    if(!clear(a)||!clear(b))return;
    if(a.z<34||b.z<34){
      for(let k=1;k<16;k++)if(!clear(lerp(a,b,k/16)))return;
    }
    const n=node(a),m=node(b);
    link(n,m,crossing);
    spines.push({role,a:n,b:m,schedule,crossing,origin});
  }
  function walk(role,x,z,a,b,schedule='all',crossing=false) {
    route(role,point(x,z),point(a,b),schedule,crossing,'local');
  }
  for(const site of plazaFurniture[district]||[]){
    const {x,z,kind}=site;
    if(kind==='cafe'||kind==='chess'){
      const h=ground(site)+.475;
      for(const side of [-1,1]){
        const role=kind==='chess'?'chess':side<0?'cup':'talk';
        const actor=seat(role,x+.78*side,z,-side*Math.PI*.5,h,kind==='chess'?'day':'cafe','terrace');
        actor.group=side;
      }
    } else {
      const books=kind==='books';
      stand('vendor',x+.15,z+.839,Math.PI,'market','stall');
      stand(books?'read':'shopping',x-.76,z-.89,.36,'market','stall');
      stand(books?'browse':'select',x+.79,z-.88,-.21,'market','stall');
    }
  }
  localScenes({district,stand,walk,pair,seat,photo,meeting});
  for(const [i,s] of stops.entries()){
    const side=s.side==='left'?-1:1;
    const tx=-Math.sin(s.yaw),tz=-Math.cos(s.yaw);
    const yaw=Math.atan2(tz*side,-tx*side);
    for (const offset of [-1.12,1.25]){
      const p=stand(offset<0?'wait':'phone',s.x+tx*offset,s.z+tz*offset,yaw,offset<0?'all':'commuters','stop');
      if(p)p.stop=i;
    }
  }

  // Derive walking choices from the same compiled curbs as the renderer.
  // Cross-street travel is only introduced at marked and validated zebras.
  for(const [i,s] of (sidewalkPairs||plan.sidewalkPairs||[]).entries()){
    const role=['commute','stroll','shopping','commute','stroll','stroll','jog'][i%7];
    const slot=i%5;
    route(role,s.a,s.b,slot===0?'day':slot===1?'commuters':'all',false,'sidewalk');
  }
  for(const [i,c] of (plan.crossings||[]).entries()){
    route(i%2?'commute':'stroll',c.a,c.b,i%5===0?'day':'all',true,'zebra');
  }
  if(district==='london')walk('commute',-8.1,19.15,8.1,19.15,'all',true);
  const overStreet=p=>plan.segments?.some(s=>{
    const x=p.x-s.a.x,z=p.z-s.a.z;
    const t=x*s.tx+z*s.tz;
    return t>-.06&&t<s.length+.06&&Math.abs(x*s.tz-z*s.tx)<s.width*.5+.33;
  });
  // Join the two sides of turned pavements and connect kerbs to their routes,
  // but do not invent shortcuts through water, buildings or moving traffic.
  for(let i=0;i<nodes.length;i++){
    const a=nodes[i];if(a.z<34)continue;
    for(let j=i+1;j<nodes.length;j++){
      const b=nodes[j];
      if(b.z<34||Math.abs(a.x-b.x)>7.6||Math.abs(a.z-b.z)>7.6)continue;
      if(distance(a,b)>7.6||a.links.some(e=>e.to===b))continue;
      if(!clearWorldSegment(navigation,a,b,radius+.05))continue;
      if([.05,.2,.4,.6,.8,.95].some(t=>overStreet(lerp(a,b,t))))continue;
      link(a,b);
    }
  }
  // A resident's phase and route live beyond the camera; rendering only
  // chooses the LOD. Re-entering a street cannot reset or clone its walkers.
  for(const route of spines){
    const {a,b,crossing,origin,role,schedule}=route;
    const signal=crossing&&signalAt(a,b);
    if(origin==='zebra'&&!signal&&random()<.19)continue;
    const length=distance(a,b);
    const count=(length>31&&!crossing)||(signal&&length>18)?2:1;
    for(let i=0;i<count;i++){
      const reverse=count===2?i===1:random()<.5;
      const from=reverse?b:a,to=reverse?a:b;
      const t=crossing?0:(random()*.62+.19);
      const p=lerp(from,to,t);
      if(!free(p,signal?.89:1.18)||!clear(p))continue;
      const actor=spawn({role,...p,yaw:angle(p.x,p.z,to.x,to.z),schedule,origin,
        motion:{from,to,crossing,signal,waiting:crossing}});
      actor.hold=crossing?random()*5:0;
    }
  }
  const offLane=p=>p.z<34||!overStreet(p);
  return {actors,clear,ground,district,nodes,offLane};
}
