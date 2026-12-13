import {promotionMedia} from './promotion-media.mjs';
import {cityPromotionFor,randomCityPromotionIds} from './premium-city-pv.mjs';

export const promotionDurationSeconds=15;
export const mascotPromotion=Object.freeze({id:'mascot',city:'Capybara',src:promotionMedia('mascot'),seconds:promotionDurationSeconds});
export const lessonPromotionCreative=id=>id==='mascot'?mascotPromotion:cityPromotionFor(id);

export function restoreLessonPromotion(value){
 const recent=Array.isArray(value?.recent)?value.recent.filter(id=>typeof id==='string').slice(-40):[];
 const count=value?.count===1?1:0;
 const pending=Number.isSafeInteger(value?.pending)&&value.pending>=0?value.pending:0;
 const slot=[0,1,2].includes(value?.slot)?value.slot:0;
 const last=randomCityPromotionIds.includes(value?.last)?value.last:null;
 const bag=Array.isArray(value?.bag)?[...new Set(value.bag.filter(id=>randomCityPromotionIds.includes(id)))]:[];
 return {recent,count,pending,slot,bag,last};
}

export function promotionAfterCompletion(state,id){
 if(typeof id!=='string'||!id||state.recent.includes(id))return state;
 const count=state.count+1;
 return {...state,recent:[...state.recent.slice(-39),id],count:count%2,pending:state.pending+Math.floor(count/2)};
}

export function prepareLessonPromotion(state,random=Math.random){
 if(state.slot!==2||state.bag.length)return state;
 const bag=[...randomCityPromotionIds];
 for(let i=bag.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [bag[i],bag[j]]=[bag[j],bag[i]];
 }
 // Never repeat the last city across a shuffle boundary.
 if(bag[0]===state.last)[bag[0],bag[1]]=[bag[1],bag[0]];
 return {...state,bag};
}

export function currentLessonPromotion(state){
 if(!state.pending)return undefined;
 if(state.slot===2)return cityPromotionFor(state.bag[0]);
 return state.slot===1?cityPromotionFor('ja'):mascotPromotion;
}

export function consumeLessonPromotion(state){
 if(!currentLessonPromotion(state))return state;
 return {...state,pending:state.pending-1,slot:(state.slot+1)%3,
  ...(state.slot===2?{bag:state.bag.slice(1),last:state.bag[0]}:{})
 };
}
