import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';
import {updateIPhone} from './scripts/update-iphone.mjs';
import {nativeBuildInfo} from './native-build-info.mjs';
import {verifyNativeBundle} from './scripts/check-native-bundle.mjs';
test('iPhone updater preserves signing, backs up only lockfile and stops before Xcode on any failure',()=>{
 const calls=[];const run=(cmd,args)=>{calls.push([cmd,...args]);if(args.join(' ')==='branch --show-current')return 'main';if(args.includes('diff')&&args.at(-1)==='package-lock.json')return 'package-lock.json';if(args.join(' ')==='rev-parse HEAD')return 'a'.repeat(40);if(cmd==='npm'&&args.join(' ')==='run ios:sync')throw Error('sync failed');return ''};
 assert.throws(()=>updateIPhone({run,log(){}}),/sync failed/);assert.ok(calls.some(c=>c.includes('stash')&&c.at(-1)==='package-lock.json'));assert.ok(!calls.some(c=>c.includes('reset')||c.includes('clean')||c.includes('ios:open')));assert.ok(calls.some(c=>c.includes('--ff-only')));
 assert.throws(()=>updateIPhone({run:(cmd,args)=>args.includes('branch')?'feature':'',log(){}}),/Switch to main/);
});
test('native build proof rejects stale commits, mutated copied assets and extra stale chunks',async()=>{
 const root=await mkdtemp(join(tmpdir(),'continuum-native-proof-'));const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe',encoding:'utf8'}).trim();
 try{
  git('init');git('config','user.email','synthetic@example.test');git('config','user.name','Synthetic');await writeFile(join(root,'source.txt'),'source');git('add','.');git('commit','-m','fixture');const info=nativeBuildInfo({cwd:root});assert.match(info.revision,/^[a-f0-9]{40}$/);
  for(const dir of ['dist-native','ios/App/App/public']){await mkdir(join(root,dir),{recursive:true});await writeFile(join(root,dir,'build-info.json'),JSON.stringify(info));await writeFile(join(root,dir,'index.html'),'fresh')}
  await writeFile(join(root,'ios/App/App/public/cordova.js'),'');assert.equal((await verifyNativeBundle(root)).filesVerified,2);await writeFile(join(root,'ios/App/App/public/cordova.js'),'stale bridge');await assert.rejects(verifyNativeBundle(root),/Unexpected Cordova/);await writeFile(join(root,'ios/App/App/public/cordova.js'),'');await writeFile(join(root,'ios/App/App/public/index.html'),'old');await assert.rejects(verifyNativeBundle(root),/differs/);await writeFile(join(root,'ios/App/App/public/index.html'),'fresh');await writeFile(join(root,'ios/App/App/public/old.js'),'stale');await assert.rejects(verifyNativeBundle(root),/stale/);await rm(join(root,'ios/App/App/public/old.js'));
  await writeFile(join(root,'dist-native/build-info.json'),JSON.stringify({...info,revision:'0'.repeat(40)}));await assert.rejects(verifyNativeBundle(root),/predates/);
 }finally{await rm(root,{recursive:true,force:true})}
});
