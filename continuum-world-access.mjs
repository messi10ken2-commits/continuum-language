import {membership} from './billing-api.mjs';
import {isPlatformOwner} from './profiles-api.mjs';
import {districtForScene} from './continuum-world-districts.mjs';
export const worldPremiumMessage='Premium is required to visit the second city. You can keep exploring the first city for free.';
export const premiumWorldScene=scene=>districtForScene(scene)==='osaka';
export async function worldAccess(pool,user){return {premium:isPlatformOwner(user)||(await membership(pool,user.id)).premium};}
export async function requireWorldAccess(pool,user,scene,fail){
 if(premiumWorldScene(scene)&&!(await worldAccess(pool,user)).premium)fail(403,worldPremiumMessage);
}
export async function requireWorldUserAccess(pool,userId,scene,fail){
 if(!premiumWorldScene(scene))return;
 const user=(await pool.query('SELECT id,role FROM users WHERE id=$1',[userId])).rows[0];
 await requireWorldAccess(pool,user,scene,fail);
}
