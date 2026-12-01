import {membership} from './billing-api.mjs';
import {isPlatformOwner} from './profiles-api.mjs';
import {districtForScene} from './continuum-world-districts.mjs';
export const worldPremiumMessage='Premium is required to visit the second city. You can keep exploring the first city for free.';
export const premiumWorldScene=scene=>districtForScene(scene)==='osaka';
export async function worldAccess(pool,user){
 // A deliberately selected Free preview must exercise the real Free boundary,
 // including for the owner. Actual-plan and Premium exploration keep the
 // account-bound owner bypass; request payloads cannot change this mode.
 if(isPlatformOwner(user)){
  const preview=(await pool.query('SELECT mode FROM owner_membership_preview WHERE user_id=$1',[user.id])).rows[0];
  const unrestrictedExploration=preview?.mode!=='free';
  return {premium:unrestrictedExploration,unrestrictedExploration};
 }
 return {premium:(await membership(pool,user.id)).premium,unrestrictedExploration:false};
}
export async function requireWorldAccess(pool,user,scene,fail){
 if(premiumWorldScene(scene)&&!(await worldAccess(pool,user)).premium)fail(403,worldPremiumMessage);
}
export async function requireWorldUserAccess(pool,userId,scene,fail){
 if(!premiumWorldScene(scene))return;
 const user=(await pool.query('SELECT id,role FROM users WHERE id=$1',[userId])).rows[0];
 await requireWorldAccess(pool,user,scene,fail);
}
