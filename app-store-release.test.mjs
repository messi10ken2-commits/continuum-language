import test from 'node:test';import assert from 'node:assert/strict';
import {releasePlan,releaseArchiveArgs,verifyReleaseFiles,prepareAppStoreRelease,productionOrigin,stagingOrigin,verifyReleaseSignature,parseReleaseOptions} from './scripts/prepare-app-store-release.mjs';
import {nativeBuildInfo} from './native-build-info.mjs';
const options={bundle:'com.continuum.language',team:'K243P9W6JJ',build:'12',root:'/tmp/continuum-release-test'};
test('release preparation requires explicit distribution identifiers and an unused build supplied by the owner',async()=>{
 for(const bad of [{bundle:'com.continuum.language.dev'},{bundle:'bad'},{team:'missing'},{build:0},{build:'12; command'}])assert.throws(()=>releasePlan({...options,...bad}));
 const plan=await prepareAppStoreRelease({...options,dryRun:true});assert.equal(plan.origin,productionOrigin);assert.equal(plan.upload,false);assert.equal(plan.submit,false);
 const args=releaseArchiveArgs(plan,'/tmp/copy/App.xcodeproj');assert.ok(args.includes('Release'));assert.ok(args.includes('generic/platform=iOS'));assert.ok(args.includes('PRODUCT_BUNDLE_IDENTIFIER=com.continuum.language'));assert.ok(args.includes('CURRENT_PROJECT_VERSION=12'));assert.ok(args.includes('CODE_SIGNING_ALLOWED=YES'));assert.ok(args.includes('CODE_SIGNING_REQUIRED=YES'));assert.ok(plan.signingRequired);assert.equal(plan.signed,undefined);
});
test('release receipts reject a fixture, stale source, wrong app record and a staging backend',()=>{
 const plan=releasePlan(options),files={plan,revision:'reviewed',info:{bundle:plan.bundle,build:plan.build,localStoreKit:'false'},config:{appId:plan.bundle,server:{iosScheme:'capacitor'}},buildInfo:{revision:'reviewed',sourceModified:false,apiOrigin:productionOrigin},scripts:productionOrigin};
 assert.doesNotThrow(()=>verifyReleaseFiles(files));
 for(const bad of [{info:{...files.info,bundle:'com.continuum.language.dev'}},{info:{...files.info,build:'11'}},{info:{...files.info,localStoreKit:'true'}},{config:{...files.config,server:{url:'https://example.test'}}},{buildInfo:{revision:'old'}},{buildInfo:{revision:'reviewed',sourceModified:true}},{scripts:productionOrigin+' https://unique-contentment-staging.up.railway.app'}])assert.throws(()=>verifyReleaseFiles({...files,...bad}));
});

test('Staging requires an explicit CLI target and cannot qualify as an App Store release',async()=>{
 const args=['--bundle-id='+options.bundle,'--team='+options.team,'--build=18'];
 for(const extra of [[],['--target','testflight-staging'],['--targte=testflight-staging'],['--target=unknown'],['--target=testflight-staging','--target=app-store']])assert.throws(()=>releasePlan({...options,...parseReleaseOptions([...args,...extra])}));
 const plan=await prepareAppStoreRelease(parseReleaseOptions([...args,'--target=testflight-staging','--dry-run']));
 assert.equal(plan.origin,stagingOrigin);assert.equal(plan.reviewEligible,false);assert.equal(plan.bundle,options.bundle);assert.equal(plan.submit,false);assert.match(plan.archive,/testflight-staging/);
 const proof=nativeBuildInfo({apiOrigin:stagingOrigin});assert.equal(proof.apiOrigin,stagingOrigin);
 const files={plan,revision:'reviewed',info:{bundle:plan.bundle,build:plan.build,localStoreKit:'false'},config:{appId:plan.bundle},buildInfo:{revision:'reviewed',sourceModified:false,apiOrigin:stagingOrigin},scripts:stagingOrigin+' '+productionOrigin};
 // A public sharing link can legitimately mention Production. The recorded
 // transport origin, not the sharing destination, identifies the backend.
 assert.doesNotThrow(()=>verifyReleaseFiles(files));
 assert.throws(()=>verifyReleaseFiles({...files,buildInfo:{...files.buildInfo,apiOrigin:productionOrigin}}));
 assert.throws(()=>verifyReleaseFiles({...files,plan:releasePlan({...options,build:'18',target:'app-store'})}));
 assert.throws(()=>verifyReleaseFiles({...files,scripts:stagingOrigin+' https://127.0.0.1:9443'}));
});

test('release signature checks reject adhoc and another developer team',()=>{assert.doesNotThrow(()=>verifyReleaseSignature('Authority=Apple Development\nTeamIdentifier=K243P9W6JJ\n','K243P9W6JJ'));for(const signature of ['Signature=adhoc\nTeamIdentifier=K243P9W6JJ','TeamIdentifier=OTHERTEAM1',''])assert.throws(()=>verifyReleaseSignature(signature,'K243P9W6JJ'));});
