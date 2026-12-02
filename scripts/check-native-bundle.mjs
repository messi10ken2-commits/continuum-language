import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function verifyNativeBundle(root=process.cwd()){
 const built=join(root,'dist-native'),copied=join(root,'ios/App/App/public');
 const files=async(dir,prefix='')=>(await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?files(join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]))).flat();
 const head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 const info=JSON.parse(await readFile(join(built,'build-info.json'),'utf8'));
 assert.equal(info.revision,head,'Native build predates the checked-out commit. Re-run ios:sync.');
 const all=await files(built),actual=await files(copied);
 // Capacitor adds empty Cordova compatibility bridges even with no Cordova plugins.
 for(const name of ['cordova.js','cordova_plugins.js'])if(!all.includes(name)&&actual.includes(name)){assert.equal((await readFile(join(copied,name))).length,0,'Unexpected Cordova bridge content');actual.splice(actual.indexOf(name),1)}
 assert.deepEqual(actual.sort(),all.sort(),'Native copy contains missing or stale files');
 for(const file of all){const hash=async p=>createHash('sha256').update(await readFile(p)).digest('hex');assert.equal(await hash(join(built,file)),await hash(join(copied,file)),'Native copy differs: '+file)}
 return {revision:head,sourceModified:info.sourceModified,builtAt:info.builtAt,filesVerified:all.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await verifyNativeBundle()));
