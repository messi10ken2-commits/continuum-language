import {execFileSync,spawn} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const controls={
 authentication:['security-hardening.test.mjs','request-validation.test.mjs'],
 nativeSessions:['native-api.test.mjs','native-policy.test.mjs'],
 authorization:['teacher-language-api.test.mjs','owner-support-api.test.mjs','release-security-api.test.mjs'],
 privacyRecovery:['account-erasure.test.mjs','erasure-journal.test.mjs'],
 uploadsAndProfiles:['profiles-api.test.mjs'],
 mediaBoundaries:['native-retail-assets-api.test.mjs','regional-audio-api.test.mjs'],
 providerAndOperationalBounds:['release-readiness.test.mjs','ai-operations-api.test.mjs']
};
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean),findings=[];
const patterns=[['openai',/sk-(?:proj-)?[A-Za-z0-9_-]{40,}/g],['github',/(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,})/g],['aws',/AKIA[0-9A-Z]{16}/g],['google',/AIza[0-9A-Za-z_-]{35}/g],['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\s]{100,}/g]];
for(const file of tracked){
 if(!/\.(?:[cm]?js|jsx|ts|tsx|json|py|sh|ya?ml|md|plist|swift)$/.test(file))continue;
 let text=await readFile(file,'utf8');
 // These known data packs contain only key -> base64 audio. Scan metadata/keys,
 // never mistake random encoded sound bytes for an embedded API credential.
 if(/^bundled-audio-data.*\.json$/.test(file)){
  const data=JSON.parse(text);if(!Object.entries(data).every(([k,v])=>/^[A-Za-z0-9_-]+$/.test(k)&&typeof v==='string'&&/^[A-Za-z0-9+/=]+$/.test(v)))throw Error('Unexpected bundled-audio data shape: '+file);
  text=JSON.stringify(Object.keys(data));
 }
 for(const [kind,pattern] of patterns)for(const match of text.matchAll(pattern))findings.push({file,kind,line:text.slice(0,match.index).split('\n').length});
}
await mkdir('.media-build/security',{recursive:true});
const report={baseline:'OWASP ASVS 5.0 control categories (scoped review, not certification)',controls,trackedTextSecretFindings:findings,limits:'No infrastructure penetration test, provider account audit, legal certification or guarantee of complete vulnerability coverage.'};
await writeFile('.media-build/security/review.json',JSON.stringify(report,null,2));
if(findings.length){console.error(JSON.stringify({secretCandidates:findings}));process.exit(1)}
for(const files of Object.values(controls))for(const file of files)await readFile(file);
console.log(JSON.stringify({trackedTextSecrets:'none detected',controlCategories:Object.keys(controls),testFiles:new Set(Object.values(controls).flat()).size}));
if(!process.argv.includes('--scan-only')){
 const child=spawn(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap',...new Set(Object.values(controls).flat())],{stdio:'inherit'});child.on('error',()=>{process.exitCode=1});child.on('exit',code=>{process.exitCode=code??1});
}
