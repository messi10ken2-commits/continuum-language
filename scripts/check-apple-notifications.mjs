// Uses server environment credentials in memory; never prints a key, JWT or signed payload.
import {AppStoreServerAPIClient,Environment} from '@apple/app-store-server-library';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export async function checkAppleNotifications({env=process.env,request=false,token,makeClient=(...args)=>new AppStoreServerAPIClient(...args),pause=ms=>new Promise(r=>setTimeout(r,ms)),attempts=6}={}){
 if(env.APPLE_STORE_ENVIRONMENT!=='Sandbox')throw Error('This diagnostic requires APPLE_STORE_ENVIRONMENT=Sandbox; production is refused.');
 const required=['APPLE_STORE_PRIVATE_KEY','APPLE_STORE_KEY_ID','APPLE_STORE_ISSUER_ID','APPLE_STORE_BUNDLE_ID'];
 const missing=required.filter(k=>!env[k]);if(missing.length)throw Error('Missing settings: '+missing.join(', '));
 if(!request&&!token)throw Error('Use --request to send one Sandbox TEST notification, or --token=<test token> to check an existing test.');
 const client=makeClient(env.APPLE_STORE_PRIVATE_KEY,env.APPLE_STORE_KEY_ID,env.APPLE_STORE_ISSUER_ID,env.APPLE_STORE_BUNDLE_ID,Environment.SANDBOX);
 const testToken=request?(await client.requestTestNotification()).testNotificationToken:token;
 if(typeof testToken!=='string'||!testToken)throw Error('Apple did not return a test notification token.');
 let sendAttempts=[];
 for(let i=0;i<attempts;i++){
  try{const status=await client.getTestNotificationStatus(testToken);sendAttempts=status.sendAttempts||[];}catch(e){if(e.httpStatusCode!==404)throw e;}
  if(sendAttempts.some(x=>x.sendAttemptResult==='SUCCESS'))return {environment:'Sandbox',status:'delivered',testToken,sendAttempts:sendAttempts.map(({attemptDate,sendAttemptResult})=>({attemptDate,sendAttemptResult})),note:'Apple TEST uses V2 regardless of the configured event version. This proves TEST delivery, not renewal/expiry handling.'};
  if(i+1<attempts)await pause(2000);
 }
 return {environment:'Sandbox',status:sendAttempts.length?'delivery_failed':'pending',testToken,sendAttempts:sendAttempts.map(({attemptDate,sendAttemptResult})=>({attemptDate,sendAttemptResult}))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const args=process.argv.slice(2);if(args.some(x=>x!=='--request'&&!x.startsWith('--token=')))throw Error('Only --request or --token=<test token> is supported.');
  const result=await checkAppleNotifications({request:args.includes('--request'),token:args.find(x=>x.startsWith('--token='))?.slice(8)});console.log(JSON.stringify(result,null,2));if(result.status!=='delivered')process.exitCode=2;
 }catch(e){
  // Do not serialize provider error bodies, request headers, keys or signed data.
  if(Number.isInteger(e.httpStatusCode))console.error(JSON.stringify({status:'apple_api_error',httpStatus:e.httpStatusCode,apiError:Number.isInteger(e.apiError)?e.apiError:null}));
  else if(/^(This diagnostic requires|Missing settings:|Use --request|Apple did not return|Only --request)/.test(e.message||''))console.error(e.message);
  else console.error('Apple notification diagnostic failed. Check credentials and connectivity in secure server settings.');
  process.exitCode=1;
 }
}
