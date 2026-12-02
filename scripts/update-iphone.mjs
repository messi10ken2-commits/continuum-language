import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
// Fully loaded before git changes this file; do not read a changing shell file.
export function updateIPhone({cwd=fileURLToPath(new URL('../',import.meta.url)),open=true,run=(command,args,{capture=false}={})=>execFileSync(command,args,{cwd,encoding:'utf8',stdio:capture?['ignore','pipe','inherit']:'inherit'}),log=console.log}={}){
 const git=(...args)=>(run('git',args,{capture:true})||'').trim();
 if(git('branch','--show-current')!=='main')throw Error('Switch to main before updating your iPhone. No files were changed.');
 const changed=git('diff','HEAD','--name-only','--','.',':!package-lock.json',':!ios/App/App.xcodeproj/project.pbxproj',':!ios/App/CapApp-SPM/Package.swift');
 if(changed)throw Error('Save these source changes before updating:\n'+changed);
 if(git('diff','HEAD','--name-only','--','package-lock.json'))run('git',['stash','push','-m','Continuum lockfile backup before iPhone update '+new Date().toISOString(),'--','package-lock.json']);
 run('git',['fetch','origin','main']);run('git',['merge','--ff-only','origin/main']);
 const revision=git('rev-parse','HEAD');log('Building Continuum commit '+revision);
 run('npm',['ci']);run('npm',['run','ios:sync']);run('npm',['run','ios:check']);run(process.execPath,['scripts/check-native-bundle.mjs']);
 log('Fresh native assets verified. Personal signing settings retained.');
 if(open)run('npm',['run','ios:open']);
 log('Select your physical iPhone in Xcode and press Run. Device installation is not confirmed by this command.');
 return {revision};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))try{updateIPhone({open:!process.argv.includes('--no-open')})}catch(error){console.error(error.message);process.exitCode=1}
