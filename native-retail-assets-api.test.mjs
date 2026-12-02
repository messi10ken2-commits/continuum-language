import test from 'node:test';import assert from 'node:assert/strict';import {shopSurfaceAtlas} from './continuum-world-product-catalog.mjs';
process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
test('actual static responses allow native product textures, vary cached origins and reject unrelated origins',async()=>{
 const {testServer,db}=await import('./test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
 try{
  assert.match(shopSurfaceAtlas,/\?v=retail-v2-cors1$/,'new URL bypasses earlier immutable non-CORS responses');
  for(const path of [shopSurfaceAtlas,...['ja','en','es','pt'].map(l=>'/world-products/retail-v2-'+l+'.webp')]){
   for(const method of ['GET','HEAD']){const r=await fetch(base+path,{method,headers:{Origin:'capacitor://localhost'}});assert.equal(r.status,200,path);assert.equal(r.headers.get('access-control-allow-origin'),'capacitor://localhost',path);assert.match(r.headers.get('vary'),/Origin/);assert.match(r.headers.get('content-type'),/image\/webp/);assert.ok(Number(r.headers.get('content-length'))>0);await r.arrayBuffer();}
   const other=await fetch(base+path,{headers:{Origin:'https://unrelated.example.test'}});assert.equal(other.status,200);assert.equal(other.headers.get('access-control-allow-origin'),null);assert.match(other.headers.get('vary'),/Origin/);await other.arrayBuffer();
  }
  const policy=await fetch(base+'/legal.css',{headers:{Origin:'capacitor://localhost'}});assert.equal(policy.headers.get('access-control-allow-origin'),null,'static allowlist remains limited to named World assets');await policy.arrayBuffer();
 }finally{await new Promise(r=>testServer.close(r));await db.close();}
});
