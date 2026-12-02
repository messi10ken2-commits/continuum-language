import assert from 'node:assert/strict';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {gzipSync} from 'node:zlib';
process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
const {testServer,db}=await import('./test-server.mjs');
const base='http://127.0.0.1:'+testServer.address().port,id=randomUUID(),name='audit-'+id,mutable='/'+name+'-mutable.txt',asset='/assets/'+name+'-abcd1234.js',video='/'+name+'.mp4';
try{
 await mkdir('dist/assets',{recursive:true});await writeFile('dist'+mutable,'version one');await writeFile('dist'+asset,'export const cached = true;');await writeFile('dist'+asset+'.gz',gzipSync('export const cached = true;'));await writeFile('dist'+video,'0123456789');
 const first=await fetch(base+mutable);assert.equal(first.status,200);assert.equal(await first.text(),'version one');const tag=first.headers.get('etag');assert.ok(tag);assert.match(first.headers.get('cache-control'),/max-age=3600/);assert.doesNotMatch(first.headers.get('cache-control'),/immutable/);
 assert.match(first.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(first.headers.get('content-security-policy'),/object-src 'none'/);assert.match(first.headers.get('content-security-policy'),/base-uri 'self'/);
 for(const headers of [{'If-None-Match':tag},{'If-None-Match':'"other", '+tag},{'If-None-Match':'*'},{'If-Modified-Since':first.headers.get('last-modified')}]){const cached=await fetch(base+mutable,{headers});assert.equal(cached.status,304);assert.equal((await cached.arrayBuffer()).byteLength,0);assert.equal(cached.headers.get('etag'),tag);}
 assert.equal((await fetch(base+mutable,{method:'HEAD',headers:{'If-None-Match':tag}})).status,304);
 assert.equal((await fetch(base+mutable,{headers:{'If-None-Match':'"stale"','If-Modified-Since':first.headers.get('last-modified')}})).status,200,'entity tag takes precedence over the date');
 await writeFile('dist'+mutable,'version two changed');const changed=await fetch(base+mutable,{headers:{'If-None-Match':tag}});assert.equal(changed.status,200);assert.notEqual(changed.headers.get('etag'),tag);assert.equal(await changed.text(),'version two changed');
 const identity=await fetch(base+asset,{headers:{'Accept-Encoding':'identity'}}),compressed=await fetch(base+asset,{headers:{'Accept-Encoding':'gzip'}});assert.match(identity.headers.get('cache-control'),/immutable/);assert.equal(compressed.headers.get('content-encoding'),'gzip');assert.notEqual(identity.headers.get('etag'),compressed.headers.get('etag'));assert.match(compressed.headers.get('vary'),/Accept-Encoding/);assert.equal(await identity.text(),await compressed.text());
 const zipped=await fetch(base+asset,{headers:{'Accept-Encoding':'gzip','If-None-Match':compressed.headers.get('etag')}});assert.equal(zipped.status,304);assert.match(zipped.headers.get('vary'),/Accept-Encoding/);
 const partial=await fetch(base+video,{headers:{Range:'bytes=2-5'}});assert.equal(partial.status,206);assert.equal(partial.headers.get('content-range'),'bytes 2-5/10');assert.equal(await partial.text(),'2345');
 const session=await fetch(base+'/api/auth/me');assert.equal(session.headers.get('cache-control'),'no-store');await session.arrayBuffer();
 console.log('PASS static HTTP cache: mutable updates, body-free 304, HEAD, validator precedence, encoding variants, unchanged ranges, public security boundaries and private API no-store.');
}finally{await Promise.all([mutable,asset,asset+'.gz',video].map(p=>rm('dist'+p,{force:true})));await new Promise(r=>testServer.close(r));await db.close()}
