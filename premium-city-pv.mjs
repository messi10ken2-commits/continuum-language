import {promotionMedia} from './promotion-media.mjs';
const cities={
 ja:'Tokyo',es:'Barcelona',pt:'São Paulo',fr:'Paris',ko:'Seoul',zh:'Shanghai',
 en:'New York',it:'Rome',de:'Berlin',ar:'Saudi Arabia'
};

// Preview and lesson ads share the native bundle's local video URLs.
export const cityPromotionDurationSeconds=30;
export const cityPromotions=Object.freeze(Object.fromEntries(Object.entries(cities).map(([id,city])=>
 [id,Object.freeze({id,city,src:promotionMedia(id),seconds:cityPromotionDurationSeconds})]
)));
export const randomCityPromotionIds=Object.freeze(['pt','fr','ko','zh','en','it','de','ar']);
export const cityPromotionFor=language=>Object.hasOwn(cityPromotions,language)?cityPromotions[language]:undefined;
