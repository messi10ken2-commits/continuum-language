import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {build} from 'vite';
import configure from './vite.config.mjs';
const flag='VITE_CONTINUUM_WORLD_TOKYO_BETA';
async function withFlag(value,run){const before=process.env[flag];if(value===undefined)delete process.env[flag];else process.env[flag]=value;try{return await run()}finally{if(before===undefined)delete process.env[flag];else process.env[flag]=before;}}
test('native builds enable World without Railway variables and preserve explicit build opt-outs',async()=>{
 await withFlag(undefined,()=>assert.equal(configure({mode:'native'}).define['import.meta.env.'+flag],'"true"'));
 for(const value of ['false','true'])await withFlag(value,()=>assert.equal(configure({mode:'native'}).define['import.meta.env.'+flag],JSON.stringify(value)));
 await withFlag(undefined,()=>assert.equal(Object.hasOwn(configure({mode:'production'}).define,'import.meta.env.'+flag),false,'Web deployments retain their existing Vite environment gate'));
});
test('real native Vite compilation exposes World in four illustrated learning languages without bypassing access gates',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'native-world-build-'));
 try{
  const entry=join(dir,'world.mjs');await writeFile(entry,'export {worldAvailable} from '+JSON.stringify(new URL('./continuum-world-model.mjs',import.meta.url).pathname)+';');
  for(const value of [undefined,'false'])await withFlag(value,async()=>{
   const result=await build({configFile:new URL('./vite.config.mjs',import.meta.url).pathname,mode:'native',logLevel:'silent',build:{write:false,minify:false,lib:{entry,formats:['es'],fileName:'world'}}});
   const code=(Array.isArray(result)?result[0]:result).output.find(asset=>asset.type==='chunk'&&asset.isEntry).code;
   const {worldAvailable}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
   const user={id:'native-world-learner',role:'learner'};
   for(const language of ['ja','en','es','pt'])assert.equal(worldAvailable({user,language,layout:'illustrated'}),value!=='false',language);
   assert.equal(worldAvailable({user,language:'ja',layout:'illustrated',enabled:false}),false,'The server can still pause World');
   assert.equal(worldAvailable({user,language:'ja',layout:'photo'}),false);
   assert.equal(worldAvailable({user:{...user,role:'teacher'},language:'ja',layout:'illustrated'}),false);
   assert.equal(worldAvailable({language:'ja',layout:'illustrated'}),false);
   assert.equal(worldAvailable({user,language:'fr',layout:'illustrated'}),false);
  });
 }finally{await rm(dir,{recursive:true,force:true});}
});
