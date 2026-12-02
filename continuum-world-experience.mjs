import {marketStock} from './continuum-world-market-stock.mjs';
import {internationalStock,internationalEvents,internationalStories,internationalOrderLine} from './continuum-world-international-experience.mjs';
// Authored World actions. Collectibles and story stamps are game progress, not
// assessed language evidence or real purchases. IDs/options are server-owned.
export const worldStock=[
 {id:'house-coffee',place:'tokyo_cafe',title:'House coffee',ja:'こもれびブレンド',kind:'cup',color:'#86634b',options:[['hot','ホット'],['iced','アイス']],detail:'まろやかな味わいのコーヒーです。ホットとアイスを選べます。'},
 {id:'cafe-cake',place:'tokyo_cafe',title:'Seasonal cake',ja:'季節のケーキ',kind:'cake',color:'#d9b579',options:[['plain','そのまま'],['tea','紅茶と一緒に']],detail:'季節のケーキです。紅茶と一緒に楽しむのもおすすめです。'},
 {id:'green-tea',place:'tokyo_konbini',title:'Green tea',ja:'緑茶',kind:'bottle',color:'#54846b',options:[['cold','冷たいもの'],['room','常温のもの']],detail:'冷たい緑茶と常温の緑茶があります。'},
 {id:'rice-ball',place:'tokyo_konbini',title:'Rice ball',ja:'おにぎり',kind:'snack',color:'#70846a',options:[['salmon','鮭'],['plum','梅']],detail:'鮭と梅のおにぎりがあります。好みの具を選んでください。'},
 {id:'city-notebook',place:'tokyo_bookshop',title:'Neighbourhood notebook',ja:'街歩きの手帖',kind:'book',color:'#6f8d7a',options:[['tokyo','東京編'],['osaka','大阪編']],detail:'小さなカフェや街の交流会を紹介する手帖です。'},
 {id:'short-stories',place:'tokyo_bookshop',title:'Short stories',ja:'路地の短編集',kind:'book',color:'#a56b53',options:[['easy','やさしい版'],['original','原文版']],detail:'路地の日常を描いた短編集です。やさしい版もあります。'},
 {id:'takoyaki',place:'osaka_takoyaki',title:'Takoyaki',ja:'たこ焼き',kind:'food',color:'#b87340',options:[['sauce','ソース・青のり'],['dashi','だし醤油・ねぎ'],['plain','かつお節なし']],detail:'ソースやだし醤油、トッピングを選べます。'},
 {id:'osaka-postcard',place:'osaka_arcade',title:'Canal postcard',ja:'大阪のポストカード',kind:'card',color:'#568a93',options:[['day','昼の道頓堀'],['night','夜の道頓堀']],detail:'道頓堀の昼と夜を描いたポストカードです。'},
 {id:'local-snack',place:'osaka_arcade',title:'Local snack box',ja:'大阪のお菓子',kind:'box',color:'#b18552',options:[['sweet','甘い味'],['savoury','しょうゆ味']],detail:'商店街で選べるお土産のお菓子です。'},
];
export const worldEvents=[
 {id:'community-gathering',place:'tokyo_asahi',title:'Neighbourhood gathering',ja:'街の交流会',requiresItem:'city-notebook',line:'街歩きの手帖を見て来ました。交流会に参加してもいいですか。',reply:'もちろんです。街のお気に入りを紹介し合いましょう。'},
 {id:'music-workshop',place:'tokyo_music',title:'Music workshop',ja:'路地の音楽体験',requiresItem:'short-stories',line:'短編集に出てきた音楽に興味があります。体験できますか。',reply:'ようこそ。リズムに合わせて、ゆっくり楽しみましょう。'},
];
export const experienceStories=[
 {id:'pages-to-people',title:'From pages to people',reward:'Community stamp',steps:[{item:'city-notebook',place:'tokyo_bookshop',title:'Find a neighbourhood guide'},{event:'community-gathering',place:'tokyo_asahi',title:'Join the neighbourhood gathering'},{item:'osaka-postcard',place:'osaka_arcade',title:'Bring back a canal postcard'}]},
 {id:'taste-of-two-cities',title:'A taste of two cities',reward:'Two-city food stamp',steps:[{item:'house-coffee',place:'tokyo_cafe',title:'Order the café’s house blend'},{trip:'osaka',place:'tokyo_station_hall',title:'Take the train to Osaka'},{item:'takoyaki',place:'osaka_takoyaki',title:'Choose your takoyaki toppings'},{trip:'tokyo',place:'osaka_station_hall',title:'Return to Tokyo'}]},
 {id:'story-to-song',title:'A story becomes a song',reward:'Arts stamp',steps:[{item:'short-stories',place:'tokyo_bookshop',title:'Choose a short-story edition'},{event:'music-workshop',place:'tokyo_music',title:'Visit the music workshop'}]},
];
export const worldStockFor=(language='ja')=>[...internationalStock(language,worldStock),...marketStock(language)];
export const worldEventsFor=(language='ja')=>internationalEvents(language,worldEvents);
export const experienceStoriesFor=(language='ja')=>internationalStories(language,experienceStories);
export function cleanExperience(value,language='ja'){
 const worldStock=worldStockFor(language),worldEvents=worldEventsFor(language);
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 return {destinations:[...new Set([...(Array.isArray(v.destinations)?v.destinations:[]),...(Array.isArray(v.trips)?v.trips.filter(Boolean).map(t=>t.to):[])])].filter(d=>['tokyo','osaka'].includes(d)),items:Array.isArray(v.items)?v.items.filter(i=>i&&worldStock.some(s=>s.id===i.id&&s.options.some(o=>o[0]===i.option))).slice(0,32):[],events:Array.isArray(v.events)?v.events.filter(e=>e&&worldEvents.some(a=>a.id===e.id)).slice(0,8):[],trips:Array.isArray(v.trips)?v.trips.filter(t=>t&&['tokyo','osaka'].includes(t.to)&&typeof t.id==='string').slice(-20):[]};
}
export function experienceView(value,language='ja'){
 const experienceStories=experienceStoriesFor(language),state=cleanExperience(value,language),has=(type,id)=>state[type].some(x=>x.id===id);
 const stories=experienceStories.map(story=>{let preceding=true;const steps=story.steps.map(step=>{const done=preceding&&(step.item?has('items',step.item):step.event?has('events',step.event):state.destinations.includes(step.trip));preceding=done;return {...step,done};});return {...story,steps,complete:steps.every(s=>s.done),next:steps.find(s=>!s.done)||null};});
 return {...state,stories,stamps:stories.filter(s=>s.complete).map(s=>s.reward)};
}
export const worldBrowsePoint={x:0,z:0};
export const worldOrderLine=(item,option)=>{if(item.language&&item.language!=='ja')return internationalOrderLine(item,option);const label=item.options.find(o=>o[0]===option)?.[1]||'';return `${item.ja}を、${label}${label.endsWith('に')?'':'で'}お願いします。`;};
export const experienceContext=(value,language='ja')=>{const v=experienceView(value,language),worldStock=worldStockFor(language),worldEvents=worldEventsFor(language);return{collected:v.items.map(i=>worldStock.find(s=>s.id===i.id)?.ja).slice(-8),events:v.events.map(e=>worldEvents.find(a=>a.id===e.id)?.ja),stamps:v.stamps,instruction:'These are fictional game activities, not personal memories or assessed language ability. You may mention a carried guide or game event; do not claim personal acquaintance from them.'};};
