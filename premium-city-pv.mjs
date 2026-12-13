const cities={
 ja:'Tokyo',es:'Barcelona',pt:'São Paulo',fr:'Paris',ko:'Seoul',zh:'Shanghai',
 en:'New York',it:'Rome',de:'Berlin',ar:'Saudi Arabia'
};

// The path's literal prefix is rewritten to the configured HTTPS origin in
// the bundled native build. Browsers use the same-origin public media route.
export const cityPromotionDurationSeconds=30;
export const cityPromotions=Object.freeze(Object.fromEntries(Object.entries(cities).map(([id,city])=>
 [id,Object.freeze({id,city,src:`/premium-city-pv/${id}.mp4`,seconds:cityPromotionDurationSeconds})]
)));
export const randomCityPromotionIds=Object.freeze(['pt','fr','ko','zh','en','it','de','ar']);
export const cityPromotionFor=language=>Object.hasOwn(cityPromotions,language)?cityPromotions[language]:undefined;
