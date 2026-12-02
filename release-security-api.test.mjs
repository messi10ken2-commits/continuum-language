import assert from 'node:assert/strict';
process.env.NODE_ENV='development';delete process.env.OPENAI_API_KEY;delete process.env.GEMINI_API_KEY;
const {testServer,db}=await import('./test-server.mjs'),base='http://127.0.0.1:'+testServer.address().port;
async function call(path,{cookie,method='GET',body,headers={}}={}){return fetch(base+path,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{}),...headers},body:body?JSON.stringify(body):undefined})}
try{
 const people={};for(const role of ['learner','teacher']){const r=await call('/api/auth/register',{method:'POST',body:{name:'Secret '+role,email:'private-'+role+'@example.test',password:'synthetic-security-password',role,adult:true}});assert.equal(r.status,200);people[role]={...(await r.json()),cookie:r.headers.get('set-cookie').split(';')[0]};}
 assert.equal((await call('/api/owner/reliability')).status,401);for(const p of Object.values(people))assert.equal((await call('/api/owner/reliability?userId='+people.learner.user.id,{cookie:p.cookie})).status,403);
 process.env.CONTINUUM_OWNER_USER_ID=people.learner.user.id;
 const owner=await call('/api/owner/reliability',{cookie:people.learner.cookie});assert.equal(owner.status,200);assert.equal(owner.headers.get('cache-control'),'no-store');const diagnostics=JSON.stringify(await owner.json());assert.ok(!diagnostics.includes('@example.test'));assert.ok(!diagnostics.includes('userId='));
 assert.equal((await call('/api/auth/login',{method:'POST',headers:{Origin:'https://untrusted.example.test'},body:{email:'private-learner@example.test',password:'synthetic-security-password'}})).status,403);
 assert.equal((await call('/api/auth/logout',{method:'POST',cookie:people.learner.cookie,headers:{Origin:'capacitor://localhost'},body:{}})).status,403,'native writes cannot authenticate via cookie alone');
 const login=await call('/api/auth/login',{method:'POST',headers:{Origin:'capacitor://localhost','X-Continuum-Client':'ios'},body:{email:'private-learner@example.test',password:'synthetic-security-password'}});assert.equal(login.status,200);const bearer=(await login.json()).sessionToken;assert.ok(bearer);
 assert.equal((await call('/api/owner/reliability',{headers:{Origin:'capacitor://localhost',Authorization:'Bearer '+bearer}})).status,200);
 assert.equal((await call('/api/auth/logout',{method:'POST',headers:{Origin:'capacitor://localhost',Authorization:'Bearer '+bearer},body:{}})).status,200);
 assert.equal((await call('/api/owner/reliability',{headers:{Origin:'capacitor://localhost',Authorization:'Bearer '+bearer}})).status,401,'logged-out bearer cannot read owner diagnostics');
 const publicReceipt=await call('/api/health/release-readiness');assert.equal(publicReceipt.status,200);assert.equal((await publicReceipt.json()).status,'not-configured');
 console.log('PASS: owner-only diagnostics, identity-free aggregates, cross-origin rejection, native cookie denial and revoked bearer sessions.');
}finally{delete process.env.CONTINUUM_OWNER_USER_ID;await new Promise(r=>testServer.close(r));await db.close()}
