// Run from the Continuum checkout. No upload, app deletion or signing edits.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,mkdtempSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=process.cwd();
const read=file=>readFileSync(file,'utf8');
const output=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8'}).trim();
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'});
const web=resolve('ios/App/App/public');
const staging='https://unique-contentment-staging.up.railway.app';
const production='https://continuum-language-production.up.railway.app';
const appID='com.continuum.language';

export function inspect(directory,origin,revision){
 const info=JSON.parse(read(join(directory,'build-info.json')));
 assert.equal(info.revision,revision,'Old native revision');
 assert.equal(info.sourceModified,false,'Unexpected local frontend edits');
 const dir=join(directory,'assets'),files=readdirSync(dir);
 const chunk=pattern=>{
  const matches=files.filter(name=>pattern.test(name));
  assert.equal(matches.length,1,'Missing or duplicate asset: '+pattern);
  return read(join(dir,matches[0]));
 };
 const css=chunk(/^main-.*\.css$/),js=chunk(/^main-.*\.js$/);
 assert.ok(css.includes('#06665f')&&css.includes('.milestone-choices')&&chunk(/^native-runtime-.*\.css$/).includes('.lesson-milestone:not(.lesson-milestone-premium)'),'Missing updated Photo or fullscreen styles');
 assert.ok(js.includes('milestone-choices')&&!js.includes('milestone-ad-meta'),'Old ad footer');
 assert.ok(files.filter(f=>/^native-runtime-.*\.js$/.test(f)).some(f=>read(join(dir,f)).includes(origin)),'Unexpected API origin');
}
export function compare(source,dest){
 for(const entry of readdirSync(source,{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue;
  const path=join(entry.parentPath,entry.name);
  assert.ok(readFileSync(path).equals(readFileSync(join(dest,path.slice(source.length+1)))),'Mismatched Xcode asset: '+entry.name);
 }
}
async function main(){
 const [mode,number]=process.argv.slice(2);
 assert.ok(['testflight','device','check'].includes(mode),'Choose testflight BUILD, device, or check');
 const isTest=mode==='testflight',origin=mode==='device'?production:staging;
 if(mode!=='check'){
  assert.equal(process.platform,'darwin','Requires macOS with Xcode');
  if(isTest)assert.match(number||'',/^[1-9][0-9]{0,3}$/,'Provide an unused Apple build number');
  process.env.CONTINUUM_API_ORIGIN=origin;
  run('node','scripts/update-iphone.mjs','--no-open');
 }
 const rev=output('git','rev-parse','HEAD');
 assert.equal(rev,output('git','rev-parse','origin/main'),'Local branch diverged from main');
 const {verifyNativeBundle}=await import(pathToFileURL(resolve('scripts/check-native-bundle.mjs')));
 const result=await verifyNativeBundle(root);
 inspect(web,origin,rev);
 console.log('Verified Photo and ad update',rev,origin,result.filesVerified,'files');
 if(mode==='check')return;
 const project='ios/App/App.xcodeproj';
 const teams=new Set(Array.from(read(project+'/project.pbxproj').matchAll(/DEVELOPMENT_TEAM = "?([A-Z0-9]{10})"?;/g),m=>m[1]));
 const team=process.env.CONTINUUM_TEAM_ID||(teams.size===1?[...teams][0]:null);
 assert.match(team||'',/^[A-Z0-9]{10}$/,'Select your paid Team in Xcode or set CONTINUUM_TEAM_ID');
 const id=isTest?appID:appID+'.dev';
 const work=mkdtempSync(join(tmpdir(),'continuum-'));
 const archive=join(work,'Continuum.xcarchive');
 const products=join(work,'Products');
 run('xcodebuild','-project',project,'-scheme','App','-destination','generic/platform=iOS','-derivedDataPath',join(work,'DerivedData'),
  '-configuration',isTest?'Release':'Debug','DEVELOPMENT_TEAM='+team,'PRODUCT_BUNDLE_IDENTIFIER='+id,
  ...(isTest?['CURRENT_PROJECT_VERSION='+number,'-archivePath',archive,'archive']:['CONFIGURATION_BUILD_DIR='+products,'build']));
 const folder=isTest?join(archive,'Products/Applications'):products;
 const applications=readdirSync(folder).filter(f=>f.endsWith('.app'));
 assert.equal(applications.length,1,'Expected one application in Xcode output');
 const app=join(folder,applications[0]);
 const plist=key=>output('/usr/libexec/PlistBuddy','-c','Print :'+key,join(app,'Info.plist'));
 assert.equal(plist('CFBundleIdentifier'),id);
 if(isTest)assert.equal(plist('CFBundleVersion'),number);
 const bundled=join(app,'public');
 inspect(bundled,origin,rev);
 compare(web,bundled);
 console.log('VERIFIED',id,plist('CFBundleShortVersionString'),'build',plist('CFBundleVersion'),rev);
 if(isTest){
  const dir=join(homedir(),'Library/Developer/Xcode/Archives',new Date().toISOString().slice(0,10));
  mkdirSync(dir,{recursive:true});
  const saved=join(dir,'Continuum-'+number+'-'+Date.now()+'.xcarchive');
  run('ditto',archive,saved);
  compare(web,join(saved,'Products/Applications',applications[0],'public'));
  console.log('Verified archive:',saved);
  run('open',saved);
 }else{
  console.log('Development app:',app);
  if(process.env.CONTINUUM_DEVICE_ID)run('xcrun','devicectl','device','install','app','--device',process.env.CONTINUUM_DEVICE_ID,app);
  else run('open','-R',app);
 }
}
if(process.argv[1]==='-'||(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href))main().catch(e=>{console.error(e.message);process.exitCode=1});
