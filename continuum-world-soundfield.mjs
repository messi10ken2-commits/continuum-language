// Metres, X east / Z south. Sample the same traffic and active residents as
// the renderer. No audio timers, GPS, speech, or player data leave the scene.
import {plazaFurniture} from './continuum-world-plaza.mjs';
import {tokyoCrossing} from './continuum-world-road-transit.mjs';
import {marketOpen} from './continuum-world-street-motion.mjs';
import {inFootprint,streetDistance} from './continuum-world-parcels.mjs';
import {stationLayout,parkTrees} from './continuum-world-station-layout.mjs';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Crowd pitch, street-bed pitch, café counter foley. A venue is always
// addressed through the city's actual plan, NOT the shared save-slot name.
const voices={
  tokyo:       [1.01, .96, 'ceramic'],
  osaka:       [1.04, .87, 'grill'],
  'new-york':  [ .96,1.12, 'steam'],
  london:      [ .91, .81, 'glass'],
  madrid:      [1.06, .93, 'ceramic'],
  barcelona:   [ .98,1.01, 'glass'],
  'sao-paulo': [1.09,1.06, 'steam'],
  lisboa:      [ .94, .89, 'ceramic'],
};

export function citySoundField({scene,city,plan,locations,position,yaw,wet,hour,time,reduced,
  speed,car,traffic=[],residents=[],people=[]}) {
  const [voicesRate,airRate,counter]=voices[city];
  const {x,z}=position,rx=Math.cos(yaw),rz=-Math.sin(yaw);
  const indoor=!plan,night=hour<6||hour>=19,quiet=hour<6||hour>=23;
  const drive=!!car?.driving,muted=drive?.63:1;
  const near=(p,radius)=>{
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
    const t=clamp(1-d/radius,0,1);
    return {gain:t*t*(3-2*t),pan:.84*(dx*rx+dz*rz)/Math.max(3,d),distance:d};
  };
  const beds={},events=[];
  const bed=(slot,kind,gain,pan=0,rate=1)=>{
    if(gain>.003)beds[slot]={kind,gain,pan,rate};
  };
  const cue=(kind,point,radius,level,gap,rate=1)=>{
    if(!point)return;
    const {gain,pan}=near(point,radius);
    if(gain<=.075)return;
    const event={kind,gain:gain*level*muted,pan,rate,gap};
    const i=events.findIndex(e=>e.kind===kind);
    if(i===-1)events.push(event);
    else if(event.gain>events[i].gain)events[i]=event;
  };
  const place=(id)=>locations.find(p=>p.id===id);
  const road=indoor?0:clamp(1-streetDistance(plan,x,z)/19,0,1);
  const street=quiet?.43:night?.68:1;
  const room=scene==='tokyo_bookshop'||scene==='tokyo_music';
  bed('air','air',indoor?(room?.15:.25):(.405+.245*road)*street*muted,0,airRate);
  if(wet)bed('rain','rain',indoor?.08:.43*muted,0,indoor?.65:1);

  // An aggregate point source follows the audible crowd, including people
  // outside the camera frustum but not absent vendors or hidden commuters.
  let weight=0,balance=0;
  for(const group of [traffic,residents,people])for(const p of group){
    if(p.vehicle)continue;
    const {gain,pan}=near(p,indoor?9:14);
    weight+=gain;balance+=gain*pan;
  }
  if(weight)bed('crowd','murmur',Math.min(.94,.28*Math.sqrt(weight))*muted*
    (indoor?(room?.18:.71):street),balance/weight,voicesRate);
  const cafe=scene==='tokyo_cafe'||scene==='osaka_takoyaki';
  const open=hour>=7&&hour<23;
  if(indoor){
    const staff=place(scene)?.npc;
    if(staff&&cafe)cue(counter,staff,17,.54,10,airRate);
    if(staff&&scene==='osaka_arcade')cue('crate',staff,15,.48,12);
    if(staff&&scene==='tokyo_bookshop')cue('paper',staff,13,.32,14);
  }else{
    if(open)cue(counter,place(scene==='outdoors'?'tokyo_cafe':'osaka_takoyaki')?.door,15,.62,11,airRate);
    for(const site of plazaFurniture[city]||[]){
      if(open&&site.kind==='cafe')cue(counter,site,12,.74,9,airRate);
      if(marketOpen(hour)&&site.kind==='produce')cue('crate',site,14,.79,8);
      if(marketOpen(hour)&&site.kind==='books')cue('paper',site,9,.51,10);
    }
    // Distance to the bank, not the centre of a river. The original Akari
    // canal continues north of the extension; Madrid's basin is in the plaza.
    const water=city==='osaka'&&z<25?{x:0,z:-37.5,width:8,depth:125}:
      city==='madrid'?{...stationLayout.island,width:4.9,depth:3.3}:plan.water[0];
    if(water){
      const shore=near({
        x:water.x+clamp(x-water.x,-water.width/2,water.width/2),
        z:water.z+clamp(z-water.z,-water.depth/2,water.depth/2),
      },city==='madrid'?13:19);
      bed('water','lapping',shore.gain*.69*muted,shore.pan,city==='madrid'?1.38:city==='osaka'?1.09:.83);
    }
    if(city==='tokyo'){
      if(!reduced&&!night&&tokyoCrossing(time).walk){
        cue('signal',{x:x<0?-6.67:6.67,z:z<120?109.6:130.4},23,.24,2.8);
      }
      if(open)cue('grill',plan.blocks.find(p=>p.kind==='yokocho-stalls'),19,.55,10);
    }
    if(city==='london'&&!night)cue('toll',plan.landmarks.find(p=>p.id==='elizabeth-tower'),86,.81,110);
    if(city==='sao-paulo'&&!night&&!wet){
      for(const tree of parkTrees(city))cue('bird',tree,17,.23,14);
      const park=plazaFurniture[city].find(p=>p.kind==='chess');
      cue('bird',park,23,.28,12,.94);
    }
  }
  // The posted stop/vehicle poses are the physical ones, including delays
  // for pedestrians. No second synthetic timetable or offscreen honking.
  let nearest=null,dwell=false;
  if(!indoor&&!reduced)for(const p of traffic){
    if(!p.vehicle)continue;
    const heavy=p.kind==='tram'||p.kind==='bus',tram=p.kind==='tram';
    const {distance,gain,pan}=near(p,heavy?35:25);
    const v=clamp(p.speed/6,0,1.2);
    const closing=p.speed*((p.x-x)*Math.sin(p.yaw)+(p.z-z)*Math.cos(p.yaw))/Math.max(2,distance);
    const rate=(.69+.43*v)*(1+closing/343);
    if(heavy){
      dwell=p.dwell>0;
      bed('service',tram?'tram':'motor',gain*muted*(tram?v:.32+.66*v),pan,rate*(tram?1:.8));
      if(dwell)cue(tram?'tramBell':'brake',p,22,.86,5);
    }else if(!nearest||distance<nearest.distance){
      nearest={distance,gain:gain*(.16+.59*v),pan,rate};
    }
    if(city==='new-york'&&p.kind==='taxi'&&!night&&closing>1.6)cue('horn',p,18,.46,34);
  }
  if(nearest)bed('car','motor',nearest.gain*muted,nearest.pan,nearest.rate);
  if(drive){
    const v=clamp(Math.abs(car.speed)/15,0,1);
    bed('driver','motor',.47+.45*v,0,.65+.86*v);
  }
  const timber=city==='osaka'&&!indoor&&plan.bridges.some(b=>b.pedestrian&&inFootprint(b,x,z));
  const step=wet&&!indoor?'splash':timber||room?'wood':'foot';
  return {scene,city,x,z,time,speed,step,drive,indoor,dwell,beds,events};
}
