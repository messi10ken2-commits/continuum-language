import test from 'node:test';import assert from 'node:assert/strict';
import {releasePlan,releaseArchiveArgs,verifyReleaseFiles,prepareAppStoreRelease,productionOrigin,verifyReleaseSignature} from './scripts/prepare-app-store-release.mjs';
const options={bundle:'com.continuum.language',team:'K243P9W6JJ',build:'12',root:'/tmp/continuum-release-test'};
test('release preparation requires explicit distribution identifiers and an unused build supplied by the owner',async()=>{
 for(const bad of [{bundle:'com.continuum.language.dev'},{bundle:'bad'},{team:'missing'},{build:0},{build:'12; command'}])assert.throws(()=>releasePlan({...options,...bad}));
 const plan=await prepareAppStoreRelease({...options,dryRun:true});assert.equal(plan.origin,productionOrigin);assert.equal(plan.upload,false);assert.equal(plan.submit,false);
 const args=releaseArchiveArgs(plan,'/tmp/copy/App.xcodeproj');assert.ok(args.includes('Release'));assert.ok(args.includes('generic/platform=iOS'));assert.ok(args.includes('PRODUCT_BUNDLE_IDENTIFIER=com.continuum.language'));assert.ok(args.includes('CURRENT_PROJECT_VERSION=12'));assert.ok(args.includes('CODE_SIGNING_ALLOWED=YES'));assert.ok(args.includes('CODE_SIGNING_REQUIRED=YES'));assert.ok(plan.signingRequired);assert.equal(plan.signed,undefined);
});
test('release receipts reject a fixture, stale source, wrong app record and a staging backend',()=>{
 const plan=releasePlan(options),files={plan,revision:'reviewed',info:{bundle:plan.bundle,build:plan.build,localStoreKit:'false'},config:{appId:plan.bundle,server:{iosScheme:'capacitor'}},buildInfo:{revision:'reviewed',sourceModified:false},scripts:productionOrigin};
 assert.doesNotThrow(()=>verifyReleaseFiles(files));
 for(const bad of [{info:{...files.info,bundle:'com.continuum.language.dev'}},{info:{...files.info,build:'11'}},{info:{...files.info,localStoreKit:'true'}},{config:{...files.config,server:{url:'https://example.test'}}},{buildInfo:{revision:'old'}},{buildInfo:{revision:'reviewed',sourceModified:true}},{scripts:productionOrigin+' https://unique-contentment-staging.up.railway.app'}])assert.throws(()=>verifyReleaseFiles({...files,...bad}));
});

test('release signature checks reject adhoc and another developer team',()=>{assert.doesNotThrow(()=>verifyReleaseSignature('Authority=Apple Development\nTeamIdentifier=K243P9W6JJ\n','K243P9W6JJ'));for(const signature of ['Signature=adhoc\nTeamIdentifier=K243P9W6JJ','TeamIdentifier=OTHERTEAM1',''])assert.throws(()=>verifyReleaseSignature(signature,'K243P9W6JJ'));});
