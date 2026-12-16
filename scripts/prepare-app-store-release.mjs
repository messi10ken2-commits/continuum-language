// Create an inspectable App Store archive, never upload or submit for review.
import {execFileSync,spawnSync} from 'node:child_process';
import {access,cp,mkdtemp,mkdir,readFile,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const productionOrigin='https://continuum-language-production.up.railway.app';
export const stagingOrigin='https://unique-contentment-staging.up.railway.app';
export function releasePlan({bundle,team,build,target='app-store',root=process.cwd()}){
 if(!['app-store','testflight-staging'].includes(target))throw Error('Choose --target=app-store or --target=testflight-staging.');
 if(!/^[A-Za-z0-9]+(?:\.[A-Za-z0-9-]+){2,}$/.test(bundle||'')||/\.(?:dev|debug|test)(?:\.|$)/i.test(bundle))throw Error('Supply the production Bundle ID from the App Store Connect app record.');
 if(!/^[A-Z0-9]{10}$/.test(team||''))throw Error('Supply the signing Team ID from your Apple developer account.');
 if(!/^[1-9]\d{0,8}$/.test(String(build||'')))throw Error('Supply the next unused positive App Store Connect build number.');
 return {bundle,team,build:String(build),target,reviewEligible:target==='app-store',origin:target==='app-store'?productionOrigin:stagingOrigin,archive:join(root,'.media-build',target,`Continuum-${build}.xcarchive`),signingRequired:true,upload:false,submit:false};
}
export function releaseArchiveArgs(plan,project){return ['-project',project,'-scheme','App','-configuration','Release','-destination','generic/platform=iOS','-archivePath',plan.archive,'-allowProvisioningUpdates',`PRODUCT_BUNDLE_IDENTIFIER=${plan.bundle}`,`DEVELOPMENT_TEAM=${plan.team}`,`CURRENT_PROJECT_VERSION=${plan.build}`,'CODE_SIGNING_ALLOWED=YES','CODE_SIGNING_REQUIRED=YES','CODE_SIGN_STYLE=Automatic','archive'];}
export function verifyReleaseFiles({info,config,buildInfo,scripts,plan,revision}){
 if(info.bundle!==plan.bundle||String(info.build)!==plan.build||info.localStoreKit!=='false')throw Error('Archive bundle/build or local StoreKit flag does not match the release plan.');
 if(config.appId!==plan.bundle||config.server?.url)throw Error('Archive must use the production app ID and bundled application code.');
 if(buildInfo.revision!==revision||buildInfo.sourceModified)throw Error('Archive was built from stale or modified application source.');
 if(buildInfo.apiOrigin!==plan.origin||!scripts.includes(plan.origin)||scripts.includes('https://127.0.0.1:9443')||(plan.reviewEligible&&scripts.includes(stagingOrigin)))throw Error('Archive API origin does not match the explicit target; App Store releases must use Production.');
}
export function verifyReleaseSignature(text,team){if(!String(text).split(/\r?\n/).includes('TeamIdentifier='+team)||/Signature=adhoc/.test(text))throw Error('Archive must be signed by the selected Apple developer team.');}
export async function prepareAppStoreRelease(options){
 const root=resolve(options.root||fileURLToPath(new URL('../',import.meta.url))),plan=releasePlan({...options,root});
 if(options.dryRun)return plan;
 if(process.platform!=='darwin')throw Error('Archive creation requires your Mac with Xcode. Use --dry-run to inspect the plan here.');
 const run=(command,args,extra={})=>execFileSync(command,args,{cwd:root,encoding:'utf8',stdio:'inherit',...extra});
 const git=(...args)=>run('git',args,{stdio:['ignore','pipe','inherit']}).trim();
 if(git('branch','--show-current')!=='main')throw Error('Switch to the reviewed main branch before preparing a release.');
 if(git('diff','HEAD','--name-only','--','.',':!ios/App/App.xcodeproj/project.pbxproj',':!ios/App/CapApp-SPM/Package.swift')||git('ls-files','--others','--exclude-standard'))throw Error('Commit or save application source changes before preparing a release.');
 try{await access(plan.archive);throw Error('Archive path already exists. Preserve it and choose a new unused build number.');}catch(e){if(e.code!=='ENOENT')throw e;}
 const revision=git('rev-parse','HEAD');
 run('npm',['ci']);
 console.log(`Building ${plan.target}: ${plan.origin}`);
 run('npm',['run','ios:sync'],{env:{...process.env,CONTINUUM_API_ORIGIN:plan.origin}});
 run('npm',['run','ios:check']);run('npm',['run','ios:verify-bundle']);
 const directory=await mkdtemp(join(tmpdir(),'continuum-app-store-'));
 await cp(join(root,'ios'),join(directory,'ios'),{recursive:true,filter:path=>!/(^|\/)(build|DerivedData|xcuserdata)(\/|$)/.test(path)});
 await symlink(join(root,'node_modules'),join(directory,'node_modules'),'dir');
 const app=join(directory,'ios','App','App');
 const configPath=join(app,'capacitor.config.json'),config=JSON.parse(await readFile(configPath,'utf8'));config.appId=plan.bundle;await writeFile(configPath,JSON.stringify(config,null,2)+'\n');
 await mkdir(join(root,'.media-build',plan.target),{recursive:true});
 run('xcodebuild',releaseArchiveArgs(plan,join(directory,'ios','App','App.xcodeproj')));
 const product=join(plan.archive,'Products','Applications','App.app');
 const plist=key=>run('/usr/libexec/PlistBuddy',['-c','Print :'+key,join(product,'Info.plist')],{stdio:['ignore','pipe','inherit']}).trim();
 run('/usr/bin/codesign',['--verify','--deep','--strict',product]);
 const signature=spawnSync('/usr/bin/codesign',['-dv','--verbose=4',product],{encoding:'utf8'});if(signature.status!==0)throw Error('Cannot verify archive signing details.');verifyReleaseSignature(signature.stderr,plan.team);
 const architecture=run('xcrun',['lipo','-archs',join(product,plist('CFBundleExecutable'))],{stdio:['ignore','pipe','inherit']}).trim();if(architecture!=='arm64')throw Error('Archive must be for physical iPhone arm64.');
 const info={bundle:plist('CFBundleIdentifier'),build:plist('CFBundleVersion'),localStoreKit:plist('ContinuumLocalStoreKitTesting')};
 const {readdir}=await import('node:fs/promises');let scripts='';for(const name of await readdir(join(product,'public','assets')))if(name.endsWith('.js'))scripts+=await readFile(join(product,'public','assets',name),'utf8');
 verifyReleaseFiles({info,config:JSON.parse(await readFile(join(product,'capacitor.config.json'),'utf8')),buildInfo:JSON.parse(await readFile(join(product,'public','build-info.json'),'utf8')),scripts,plan,revision});
 if((await readdir(product,{recursive:true})).some(path=>/\.storekit$/i.test(path)))throw Error('Local StoreKit fixtures must not ship.');
 const receipt={...plan,signed:true,architecture,revision,verifiedAt:new Date().toISOString(),next:plan.reviewEligible?'Upload this verified archive using App Store Connect in Xcode Organizer, then select and test that build before App Review.':'Upload to TestFlight only. This build uses the isolated Staging accounts and Sandbox purchase service; do not select it for App Review.'};
 await writeFile(plan.archive+'.json',JSON.stringify(receipt,null,2)+'\n');
 if(!options.noOpen)run('open',[plan.archive]);
 return receipt;
}
export function parseReleaseOptions(argv){
 const args={};
 for(const value of argv){
  if(['--dry-run','--no-open'].includes(value)){args[value.slice(2)]=true;continue;}
  const match=/^--(bundle-id|team|build|target)=(.+)$/.exec(value);
  if(!match||Object.hasOwn(args,match[1]))throw Error('Use --bundle-id=…, --team=…, --build=… and an explicit --target=app-store or --target=testflight-staging.');
  args[match[1]]=match[2];
 }
 if(!args.target)throw Error('Choose --target=app-store or --target=testflight-staging; no backend is selected implicitly.');
 return {bundle:args['bundle-id'],team:args.team,build:args.build,target:args.target,dryRun:!!args['dry-run'],noOpen:!!args['no-open']};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await prepareAppStoreRelease(parseReleaseOptions(process.argv.slice(2))),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
