// Test-only adapter: runs the actual server source against an in-memory PostgreSQL engine.
// No production database or account is touched. Requires @electric-sql/pglite.
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
let source=await fs.readFile(new URL('./server.mjs',import.meta.url),'utf8');
source=source.replace(/from '(\.\/[^']+)'/g,(_,name)=>'from '+JSON.stringify(new URL(name,import.meta.url).href));
source=source.replace("import pg from 'pg';",`import {PGlite} from '${import.meta.resolve('@electric-sql/pglite')}';
const db=new PGlite();
// PGlite is one connection: serialize checkouts so simultaneous HTTP requests
// cannot execute BEGIN inside another request's transaction.
let poolGate=Promise.resolve();
async function acquire(){const previous=poolGate;let release;poolGate=new Promise(r=>release=r);await previous;return release;}
async function directQuery(sql,args){if(!args&&sql.includes('CREATE TABLE'))return db.exec(sql);const r=await db.query(sql,args);return {...r,rowCount:r.rows.length||r.affectedRows||0};}
const pg={Pool:class{async query(sql,args){const release=await acquire();try{return await directQuery(sql,args)}finally{release()}}async connect(){const release=await acquire();return {query:directQuery,release}}}};`)
 .replace("const root=path.dirname(fileURLToPath(import.meta.url));",`const root=${JSON.stringify(root)};`)
 .replace("const dist=path.join(root,'dist');",`const dist=${JSON.stringify(process.env.CONTINUUM_TEST_DIST||root+'dist')};`)
 .replaceAll("'./speech-api.mjs'",JSON.stringify(new URL('./speech-api.mjs',import.meta.url).href))
 .replaceAll("'./patterns-api.mjs'",JSON.stringify(new URL('./patterns-api.mjs',import.meta.url).href))
 .replaceAll("'./learning-patterns.mjs'",JSON.stringify(new URL('./learning-patterns.mjs',import.meta.url).href))
 .replaceAll("'./course.mjs'",JSON.stringify(new URL('./course.mjs',import.meta.url).href))
 .replaceAll("'./ai-assessment.mjs'",JSON.stringify(new URL('./ai-assessment.mjs',import.meta.url).href))
 .replaceAll("'./skills-api.mjs'",JSON.stringify(new URL('./skills-api.mjs',import.meta.url).href))
 .replaceAll("'./assessment-api.mjs'",JSON.stringify(new URL('./assessment-api.mjs',import.meta.url).href))
 .replace("if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');",'')
 .replace('http.createServer((req,res)=>','const testServer=http.createServer((req,res)=>')
 .replace(".listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Continuum API ready'));",".listen(0,'127.0.0.1');\nawait new Promise(r=>testServer.on('listening',r));\nexport {testServer,db};");
const runtime=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
export const testServer=runtime.testServer,db=runtime.db;
