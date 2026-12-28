import {execFileSync} from 'node:child_process';
import {validatedAPIOrigin} from './native-policy.mjs';
export function nativeBuildInfo({cwd=process.cwd(),now=new Date(),apiOrigin=process.env.CONTINUUM_API_ORIGIN}={}){
 const git=(...args)=>{try{return execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return ''}};
 const revision=git('rev-parse','HEAD');
 const changed=git('diff','HEAD','--name-only','--','.',':!ios/App/App.xcodeproj/project.pbxproj',':!ios/App/CapApp-SPM/Package.swift');
 return {format:1,revision:revision||null,sourceModified:!!changed,builtAt:now.toISOString(),target:process.env.CONTINUUM_NATIVE_TARGET==='android'?'android-bundled':'ios-bundled',apiOrigin:validatedAPIOrigin(apiOrigin)};
}

