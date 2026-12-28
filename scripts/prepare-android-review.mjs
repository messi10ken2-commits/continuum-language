import {readFile,writeFile,copyFile,mkdir,access} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {validatedAPIOrigin,defaultAPIOrigin,androidOrigin} from '../native-policy.mjs';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const file=p=>new URL(p,root);
const read=p=>readFile(file(p),'utf8'),write=(p,s)=>writeFile(file(p),s);
const run=(cmd,args,env=process.env)=>execFileSync(cmd,args,{cwd:file('.'),env,stdio:'inherit'});
const api=validatedAPIOrigin(process.env.CONTINUUM_API_ORIGIN);
assert.ok(process.env.CONTINUUM_API_ORIGIN&&api!==defaultAPIOrigin,'Set a dedicated HTTPS QA backend. Android distribution is gated pending release review.');
const version=process.env.CONTINUUM_ANDROID_VERSION_NAME||'1.0.0';
const code=process.env.CONTINUUM_ANDROID_VERSION_CODE||'1';
assert.match(version,/^\d+\.\d+\.\d+$/);
assert.match(code,/^[1-9]\d{0,8}$/);
const has=async p=>{try{await access(file(p));return true}catch{return false}};
assert.ok(!await has('android'),'Use a fresh checkout for the generated Android review project.');
const env={...process.env,CONTINUUM_API_ORIGIN:api,CONTINUUM_NATIVE_TARGET:'android'};
run('npm',['run','build:native'],env);
const path='capacitor.config.json',original=await read(path),config=JSON.parse(original);
assert.ok(!config.server?.url);
config.appId='com.continuum.language';config.appName='Continuum';
config.server={...config.server,hostname:new URL(androidOrigin).hostname,androidScheme:'https',cleartext:false};
config.plugins={...config.plugins,PushNotifications:undefined};
try{
 await write(path,JSON.stringify(config,null,2)+'\n');
 run('npx',['--no-install','cap','add','android'],env);
 run('npx',['--no-install','cap','sync','android'],env);
}finally{await write(path,original);}
const main='android/app/src/main/';
const java=main+'java/com/continuum/language/';
await mkdir(file(java),{recursive:true});
for(const name of ['MainActivity.java','ContinuumNative.java','ContinuumPlayBilling.java'])await copyFile(file('docs/android/'+name),file(java+name));
const manifest=main+'AndroidManifest.xml';
let xml=await read(manifest);
assert.ok(xml.includes('android:allowBackup="true"'));
xml=xml.replace('android:allowBackup="true"','android:allowBackup="false" android:usesCleartextTraffic="false"')
 .replace('android:icon="@mipmap/ic_launcher"','android:icon="@drawable/continuum_icon"')
 .replace('android:roundIcon="@mipmap/ic_launcher_round"','android:roundIcon="@drawable/continuum_icon"')
 .replace('</manifest>','    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n</manifest>');
await write(manifest,xml);
await mkdir(file(main+'res/drawable-nodpi'),{recursive:true});
await copyFile(file('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'),file(main+'res/drawable-nodpi/continuum_icon.png'));
const styles=main+'res/values/styles.xml';
await write(styles,(await read(styles)).replace('<item name="android:background">@drawable/splash</item>','<item name="windowSplashScreenBackground">#FFFDFB</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/continuum_icon</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'));
const gradle='android/app/build.gradle',g=await read(gradle);
assert.match(g,/versionCode 1/);assert.match(g,/versionName "1.0"/);
assert.match(g,/dependencies\s*\{/);
await write(gradle,g.replace('versionCode 1','versionCode '+code).replace('versionName "1.0"','versionName "'+version+'"').replace(/dependencies\s*\{/,'dependencies {\n    implementation "com.android.billingclient:billing:9.1.0"'));
const vars=await read('android/variables.gradle');
assert.match(vars,/targetSdkVersion = 36/);
const bundled=JSON.parse(await read(main+'assets/capacitor.config.json'));
assert.equal(bundled.server.hostname,new URL(androidOrigin).hostname);assert.ok(!bundled.server.url);
const proof=JSON.parse(await read(main+'assets/public/build-info.json'));
assert.equal(proof.target,'android-bundled');assert.equal(proof.apiOrigin,api);
console.log('Android review shell generated. No signing or upload performed.');
