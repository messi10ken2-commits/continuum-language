// Shuffle only presentation indexes. Saved selections and server grading continue
// to refer to the original authored token array, including repeated words.
export const tileDirection=locale=>locale?.split('-')[0]==='ar'?'rtl':'ltr';
const normal=text=>String(text).normalize('NFC').replace(/\s+/gu,' ').trim();
function randomFor(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.codePointAt(0),16777619);return ()=>{h+=0x6d2b79f5;let t=h;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
export function wordTileOrder(tokens,answer,joiner=' ',seed=''){
 const original=tokens.map((_,i)=>i),target=normal(answer),random=randomFor(seed+'\0'+JSON.stringify(tokens));
 const readsAnswer=order=>normal(order.map(i=>tokens[i]).join(joiner))===target;
 const simple=order=>readsAnswer(order)||readsAnswer(order.toReversed());
 const cyclic=order=>tokens.length>3&&order.some((_,n)=>{const rotated=[...order.slice(n),...order.slice(0,n)];return simple(rotated);});
 let fallback;
 for(let attempt=0;attempt<64;attempt++){
  const order=[...original];
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  if(simple(order))continue;
  fallback??=order;
  if(!cyclic(order))return order;
 }
 if(fallback)return fallback;
 // Repeated tokens or two-word sentences can have very few distinct orders.
 // Prefer an unsolved bank without losing a word or inventing a distractor.
 for(let i=0;i<original.length;i++)for(let j=i+1;j<original.length;j++){
  const order=[...original];[order[i],order[j]]=[order[j],order[i]];
  if(!simple(order))return order;
  if(!readsAnswer(order))fallback??=order;
 }
 return fallback||original;
}
