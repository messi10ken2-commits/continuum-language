import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {artifactCacheKey,cacheVerifiedArtifact} from './native-artifact-cache.mjs';
test('artifact cache retains exact verified bytes under SwiftPM original URL key',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'artifact-test-'));try{const source=join(dir,'archive'),bytes=Buffer.from('fixture archive'),url='https://example.test/8.6.2/Capacitor.zip';await writeFile(source,bytes);const path=await cacheVerifiedArtifact({source,cacheDirectory:join(dir,'cache'),url,checksum:createHash('sha256').update(bytes).digest('hex')});assert.equal(artifactCacheKey(url),'https___example_test_8_6_2_Capacitor_zip');assert.deepEqual(await readFile(path),bytes);}finally{await rm(dir,{recursive:true,force:true});}
});
test('damaged or substituted archives never enter the shared artifact cache',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'artifact-test-'));try{const source=join(dir,'archive');await writeFile(source,'damaged');await assert.rejects(cacheVerifiedArtifact({source,cacheDirectory:join(dir,'cache'),url:'https://example.test/a.zip',checksum:'0'.repeat(64)}),/checksum mismatch/);assert.deepEqual(await readdir(dir),['archive']);}finally{await rm(dir,{recursive:true,force:true});}
});
