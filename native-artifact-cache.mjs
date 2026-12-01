import {createHash} from 'node:crypto';import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';import {join} from 'node:path';
// Published checksums from ionic-team/capacitor-swift-pm, tag 8.6.2 Package.swift.
export const capacitorArtifacts=[
 {name:'Capacitor',checksum:'584538bf09d52adb2a86ecabac495c151896d60b28e0cccc286280f2c7ed7e87'},
 {name:'Cordova',checksum:'63f4ec1c21340f7caf7df7263618ee262c8bc8a18bb91b9d9716602e6fda3fa3'}
].map(artifact=>({...artifact,url:`https://github.com/ionic-team/capacitor-swift-pm/releases/download/8.6.2/${artifact.name}.xcframework.zip`}));
// SwiftPM uses the original URL mangled to a C99 identifier as its cache key.
// These pinned URLs are ASCII and start with a letter.
export const artifactCacheKey=url=>{if(!/^https:\/\/[\x20-\x7e]+$/.test(url))throw Error('Expected an ASCII HTTPS artifact URL');return url.replace(/[^a-zA-Z0-9_]/g,'_');};
export async function cacheVerifiedArtifact({source,cacheDirectory,url,checksum}){
 const bytes=await readFile(source);
 if(createHash('sha256').update(bytes).digest('hex')!==checksum)throw Error('Artifact checksum mismatch; refusing to cache');
 await mkdir(cacheDirectory,{recursive:true});const destination=join(cacheDirectory,artifactCacheKey(url)),temporary=destination+'.'+process.pid+'.tmp';
 await writeFile(temporary,bytes);await rename(temporary,destination);return destination;
}
