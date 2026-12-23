// Keep the scene IDs and storage/missions intact. Only these eight explicit
// combinations have a traversable outdoor plan. No rendering imports: this
// registry is also used in server-side restoration and accessibility tests.
import {hasStationStreet} from './continuum-world-station-service.mjs';
import {cityBay} from './continuum-world-drive.mjs';
import {compileCity,streetDistance} from './continuum-world-parcels.mjs';
import {plazaFootprints} from './continuum-world-plaza.mjs';
import * as ja from './continuum-world-plan-ja.mjs';
import * as en from './continuum-world-plan-en.mjs';
import * as es from './continuum-world-plan-es.mjs';
import * as pt from './continuum-world-plan-pt.mjs';

const regions={ja,en,es,pt};
export const playableDistricts=Object.freeze({
  ja:['tokyo','osaka'], en:['new-york','london'], es:['madrid','barcelona'], pt:['sao-paulo','lisboa'],
});
// Match each original district's authored street or promenade, exactly up
// to its junction with the expansion. An axis on the map is not permission
// to drive through a pedestrian square or a station platform.
function arrivalWays(district,secondary) {
  if(district==='osaka')return [{id:'ebisu',width:7.5,points:[[-25,0],[25,0]]}];
  if(secondary)return [{id:'arrival',width:8,points:[[0,4],[0,34]]}];
  if(district==='madrid')return [{id:'paseo',width:8,points:[[0,-11],[0,34]],pedestrian:true}];
  return [{id:'forecourt',width:8,points:[[0,district==='tokyo'?-13:-12],[0,34]]},
          {id:'main-cross',width:8,points:[[-36,0],[36,0]],pedestrian:district==='tokyo'}];
}
const cache=new Map();
export function cityPlan(language,scene){
  if(!Object.hasOwn(playableDistricts,language) || (scene!=='outdoors'&&scene!=='osaka'))return null;
  const district=playableDistricts[language][scene==='outdoors'?0:1];
  if(!cache.has(district)){
    const source=regions[language].plans[district];
    cache.set(district,compileCity({...source,arrivalWays:arrivalWays(district,scene==='osaka')},{district,language,scene,
      park:cityBay(language,scene),plazas:plazaFootprints(district)}));
  }
  return cache.get(district);
}
export function dressLocalStreets(context) {
  return regions[context.plan.language].addLocalFeatures(context);
}
export function onCityRoad(plan,x,z) {
  if (plan.district==='osaka') {
    if(z<24)return Math.abs(z)<3.78;
  } else if(z<34){
    if(hasStationStreet(plan)){
      if(plan.district!=='tokyo'&&Math.abs(z)<=3.8&&Math.abs(x)<=34)return true;
      return Math.abs(x)<=4&&z>=-13;
    }
    return Math.abs(x)<=4 && z>=(plan.scene==='osaka'?4:10);
  }
  return streetDistance(plan,x,z)<=0;
}
