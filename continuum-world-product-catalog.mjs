// Product identity shared by the room display and its pre-rendered browse image.
// Existing server-owned item IDs/options stay untouched.
export const shopProductRevision='retail-v2';
export function worldProductModel(item,language='ja'){
 if(item.model)return item.model;
 const lang=item.language||language;
 return {cup:'coffee',bottle:lang==='ja'?'tea':'water',snack:'onigiri',cake:lang==='en'?'lemon-loaf':'cake',
  'cheese-bread':'cheese-bread',toast:'toast',bagel:'bagel',sandwich:'sandwich',food:'takoyaki',meal:'fish-chips',tapas:'tapas',pastry:'custard-tart',
  book:item.id==='short-stories'?'stories':'guide',card:'postcard',box:'gift-box'}[item.kind]||'gift-box';
}
export const shopProductIds=['house-coffee','cafe-cake','green-tea','rice-ball','city-notebook','short-stories','takoyaki','osaka-postcard','local-snack','market-fruit','market-pantry','market-bakery','market-craft'];
export const worldProductColumns=4;
export const worldProductSlot=item=>shopProductIds.indexOf(item.id);
export const worldProductImage=(item,language='ja')=>`/world-products/${shopProductRevision}-${item.language||language}.webp`;
export const shopSurfaceAtlas='/world-products/organic-surfaces-v1.webp?v=retail-v2-cors1';
