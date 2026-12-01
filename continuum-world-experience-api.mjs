import {premiumWorldScene,worldPremiumMessage} from './continuum-world-access.mjs';
import {worldState,writeWorldState} from './continuum-world-state.mjs';
import {worldLocationsFor} from './continuum-world-international-data.mjs';
import {worldStockFor,worldEventsFor} from './continuum-world-experience.mjs';
import {internationalReceipt} from './continuum-world-international-experience.mjs';
import {billingTransaction} from './billing-api.mjs';
import {worldStock,worldEvents,cleanExperience,experienceView,worldBrowsePoint} from './continuum-world-experience.mjs';
import {worldLocations,isWorldWalkable} from './continuum-world-model.mjs';
export async function worldExperienceAction({pool,userId,data,fail,language='ja',unrestrictedExploration=false,premium=false}){
 const worldStock=worldStockFor(language),worldEvents=worldEventsFor(language),worldLocations=worldLocationsFor(language);
 if(!data||typeof data!=='object'||Array.isArray(data)||!['order','event'].includes(data.kind))fail(400,'Choose a valid World activity');
 const action=data.kind==='order'?worldStock.find(s=>s.id===data.id):worldEvents.find(e=>e.id===data.id);
 if(!action||data.kind==='order'&&!action.options.some(o=>o[0]===data.option))fail(400,'Choose a valid World activity');
 const place=worldLocations.find(l=>l.id===action.place);
 if(premiumWorldScene(place.id)&&!premium&&!unrestrictedExploration)fail(403,worldPremiumMessage);
 if(data.accessible!==true&&(data.scene!==place.id||!isWorldWalkable(data.scene,data.position)||Math.hypot(data.position.x-worldBrowsePoint.x,data.position.z-worldBrowsePoint.z)>3.2))fail(409,'Approach the display to browse');
 return billingTransaction(pool,async c=>{
  const p=await worldState(c,userId,language,true);
  const awards=(await c.query('SELECT mission_id FROM world_awards WHERE user_id=$1',[userId])).rows;
  if(!unrestrictedExploration&&place.requires&&!awards.some(a=>a.mission_id===place.requires))fail(409,'Complete the preceding mission first');
  const state=cleanExperience(p.experience_state,language),at=new Date().toISOString();let received=false;
  if(data.kind==='order'){
   if(!state.items.some(i=>i.id===action.id&&i.option===data.option)){state.items.push({id:action.id,option:data.option,at});received=true;}
  }else{
   if(!state.items.some(i=>i.id===action.requiresItem))fail(409,'Find the story item first');
   if(!state.events.some(e=>e.id===action.id)){state.events.push({id:action.id,at});received=true;}
  }
  await writeWorldState(c,userId,language,'experience_state',state);
  return {received,experience:experienceView(state,language),reply:data.kind==='event'?action.reply:language==='ja'?`ありがとうございます。${action.ja}をどうぞ。`:internationalReceipt(language,action)};
 });
}
export async function recordWorldTrip(pool,userId,to,language='ja'){
 return billingTransaction(pool,async c=>{
  await c.query('INSERT INTO world_profiles(user_id) VALUES($1) ON CONFLICT DO NOTHING',[userId]);
  const p=await worldState(c,userId,language,true),state=cleanExperience(p.experience_state,language);
  const previous=state.trips.at(-1),now=Date.now();
  if(!previous||previous.to!==to||now-Date.parse(previous.at)>30000)state.trips.push({id:globalThis.crypto.randomUUID(),to,at:new Date(now).toISOString()});
  state.trips=state.trips.slice(-20);state.destinations=[...new Set([...state.destinations,to])];
  await writeWorldState(c,userId,language,'experience_state',state);
  return experienceView(state,language);
 });
}
