// Prewarm SwiftPM with unchanged, checksum-verified official archives. A fresh
// request avoids expired GitHub release redirects without editing dependencies.
import {execFileSync} from 'node:child_process';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {tmpdir,homedir} from 'node:os';import {join} from 'node:path';
import {capacitorArtifacts,cacheVerifiedArtifact} from '../native-artifact-cache.mjs';
if(process.platform!=='darwin')throw Error('Run the iOS artifact preparation on macOS');
const packageInfo=JSON.parse(await readFile(new URL('../node_modules/@capacitor/ios/package.json',import.meta.url),'utf8'));
if(packageInfo.version!=='8.6.2')throw Error('Update the published checksums when changing Capacitor');
const temporary=await mkdtemp(join(tmpdir(),'continuum-ios-artifacts-')),cacheDirectory=join(homedir(),'Library/Caches/org.swift.swiftpm/artifacts');
try{
 for(const artifact of capacitorArtifacts){
  const source=join(temporary,artifact.name+'.zip');let downloaded=false;
  for(let attempt=0;attempt<3&&!downloaded;attempt++){
   try{execFileSync('curl',['--fail','--location','--silent','--show-error','--connect-timeout','20','--max-time','180','--output',source,artifact.url+'?continuum-cache='+Date.now()+'-'+attempt],{stdio:'inherit'});downloaded=true;}catch(error){if(attempt===2)throw error;}
  }
  await cacheVerifiedArtifact({...artifact,source,cacheDirectory});console.log('Verified and cached official '+artifact.name+' 8.6.2');
 }
}finally{await rm(temporary,{recursive:true,force:true});}
