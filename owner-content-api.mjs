import {publicDocuments,policyVersion} from './public-documents.mjs';
import {billingTransaction} from './billing-api.mjs';
const defaults={...publicDocuments,privacySettings:{title:'Privacy Settings',intro:'Control optional services in this browser and manage the learning information you share through your account.',sections:[]}};
export const managedPages=Object.keys(defaults);
export async function migrateOwnerContent(pool){await pool.query(`CREATE TABLE IF NOT EXISTS managed_documents(page text PRIMARY KEY,draft jsonb NOT NULL,published jsonb,revision integer NOT NULL DEFAULT 1,published_revision integer NOT NULL DEFAULT 0,updated_by uuid REFERENCES users(id) ON DELETE SET NULL,updated_at timestamptz NOT NULL DEFAULT now(),published_at timestamptz);`);}
const lastPublished=new WeakMap();
export async function publishedDocument(pool,page){
 let cache=lastPublished.get(pool);if(!cache){cache=new Map();lastPublished.set(pool,cache);}
 try{
 const row=(await pool.query('SELECT published,published_at,published_revision FROM managed_documents WHERE page=$1',[page])).rows[0];
 const value={document:row?.published||defaults[page],version:row?.published?String(row.published_at.toISOString?.()||row.published_at).slice(0,10)+' · '+row.published_revision:policyVersion};cache.set(page,value);return value;
 }catch{return cache.get(page)||{document:defaults[page],version:policyVersion};}
}
export async function handleOwnerContent({route,req,res,pool,user,json,send,fail}){
 if(route==='/api/owner/documents'&&req.method==='GET'){
  const rows=(await pool.query('SELECT * FROM managed_documents')).rows;
  send(res,200,{documents:managedPages.map(page=>{const row=rows.find(r=>r.page===page);return {page,draft:row?.draft||defaults[page],published:row?.published||defaults[page],revision:row?.revision||0,publishedRevision:row?.published_revision||0,publishedAt:row?.published_at||null}})});return true;
 }
 const match=route.match(/^\/api\/owner\/documents\/(terms|privacy|help|privacySettings|classPayments)$/);
 if(!match||req.method!=='PUT')return false;
 const page=match[1],d=await json(req);
 if(!Number.isInteger(d.revision)||d.revision<0||!['save','publish'].includes(d.action)||typeof d.reason!=='string'||d.reason.trim().length<3||d.reason.length>500)fail(400,'Choose a current revision and a reason for this change.');
 const document=d.document,validText=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
 if(d.action==='save'&&(!document||!validText(document.title,160)||!validText(document.intro,3000)||!Array.isArray(document.sections)||document.sections.length>40||document.sections.some(s=>!Array.isArray(s)||s.length!==2||!validText(s[0],160)||!validText(s[1],10000))))fail(400,'Enter a title, introduction and valid text sections.');
 await billingTransaction(pool,async c=>{
  let result;
  if(d.action==='save'){
   const clean={title:document.title.trim(),intro:document.intro.trim(),sections:document.sections.map(s=>s.map(v=>v.trim()))};
   if(d.revision===0)result=await c.query('INSERT INTO managed_documents(page,draft,updated_by) VALUES($1,$2::jsonb,$3) ON CONFLICT DO NOTHING RETURNING revision',[page,JSON.stringify(clean),user.id]);
   else result=await c.query('UPDATE managed_documents SET draft=$2::jsonb,revision=revision+1,updated_by=$3,updated_at=now() WHERE page=$1 AND revision=$4 RETURNING revision',[page,JSON.stringify(clean),user.id,d.revision]);
  }else result=await c.query('UPDATE managed_documents SET published=draft,published_revision=revision,revision=revision+1,published_at=now(),updated_by=$3,updated_at=now() WHERE page=$1 AND revision=$2 RETURNING revision',[page,d.revision,user.id]);
  if(!result.rows.length)fail(409,'This page changed. Refresh before saving or publishing.');
  await c.query('INSERT INTO owner_events(actor_id,kind,target,detail) VALUES($1,$2,$3,$4::jsonb)',[user.id,d.action==='save'?'document_draft_saved':'document_published',page,JSON.stringify({reason:d.reason.trim(),revision:result.rows[0].revision})]);
 });send(res,200,{ok:true});return true;
}
