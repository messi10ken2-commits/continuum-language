import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeFetch} from './native-transport.mjs';
import {androidOrigin,nativeOrigins} from './native-policy.mjs';
import {readFile} from 'node:fs/promises';
const api='https://qa.example.test',token='q'.repeat(43);
test('Android uses the shared backend without cookies or leaking the account token',async()=>{
 let saved,call;
 const native=createNativeFetch({origin:api,platform:'android',vault:{
  readSession:async({origin})=>{assert.equal(origin,api);return {token:saved}},
  saveSession:async({origin,token})=>{assert.equal(origin,api);saved=token},
  clearSession:async()=>{saved=undefined}
 },fetchImpl:async(req,opts)=>{
  call={req,opts};
  return Response.json(req.url?.endsWith('/login')?{user:{id:'shared-account'},sessionToken:token}:{ok:true});
 }});
 const login=await (await native(androidOrigin+'/api/auth/login',{method:'POST',body:'{}'})).json();
 assert.equal(login.user.id,'shared-account');assert.equal(login.sessionToken,undefined);assert.equal(saved,token);
 assert.equal(call.req.url,api+'/api/auth/login');assert.equal(call.opts.credentials,'omit');
 assert.equal(call.opts.redirect,'error');assert.equal(call.req.headers.get('X-Continuum-Client'),'android');
 await native(androidOrigin+'/api/auth/me');
 assert.equal(call.req.headers.get('Authorization'),'Bearer '+token);
 await native('https://outside.example/api/auth/me');
 assert.equal(call.req,'https://outside.example/api/auth/me');assert.equal(call.opts,undefined);
 await native('capacitor://localhost/api/auth/me');assert.equal(call.opts,undefined);
 await native(api+'/api/auth/logout',{method:'POST',body:'{}'});assert.equal(saved,undefined);
});
test('Android CORS is opt-in, only on its exact origin, with bearer-only writes',async()=>{
 assert.equal(nativeOrigins.has(androidOrigin),false);
 process.env.CONTINUUM_ANDROID_ENABLED='true';
 try{
  const {nativeSessionRequest,handleNativeOrigin,nativeOrigins}=await import('./native-policy.mjs?android-test');
  assert.ok(nativeOrigins.has(androidOrigin));
  const headers={},res={setHeader:(k,v)=>headers[k]=v,writeHead(){},end(){}},fail=(s,m)=>{throw Object.assign(Error(m),{status:s})};
  const base={origin:androidOrigin,'x-continuum-client':'android'};
  assert.ok(nativeSessionRequest({headers:base}));
  assert.equal(nativeSessionRequest({headers:{...base,origin:'https://evil.example'}}),false);
  assert.equal(nativeSessionRequest({headers:{...base,origin:undefined}}),false);
  assert.equal(nativeSessionRequest({headers:{...base,'x-continuum-client':'ios'}}),false);
  assert.equal(handleNativeOrigin({method:'OPTIONS',headers:{origin:androidOrigin,'access-control-request-headers':'authorization, x-continuum-client, content-type'}},res,'/api/auth/login',fail),true);
  assert.equal(headers['Access-Control-Allow-Origin'],androidOrigin);
  assert.throws(()=>handleNativeOrigin({method:'POST',headers:{...base,cookie:'continuum_session=abc'}},res,'/api/practice',fail),{status:403});
  assert.throws(()=>handleNativeOrigin({method:'GET',headers:{...base,'x-continuum-client':'ios'}},res,'/api/auth/me',fail),{status:403});
  assert.equal(handleNativeOrigin({method:'POST',headers:base},res,'/api/auth/login',fail),false);
  assert.equal(handleNativeOrigin({method:'POST',headers:{...base,authorization:'Bearer '+token}},res,'/api/practice',fail),false);
 }finally{delete process.env.CONTINUUM_ANDROID_ENABLED}
});
test('Android settings do not display Apple purchase controls and build is QA-only',async()=>{
 const settings=await readFile(new URL('NativeAccountTools.jsx',import.meta.url),'utf8');
 assert.match(settings,/isNativeIOS\(\)&&user.role==='learner'&&<LocalStoreKitTools/);
 assert.match(settings,/isNativeIOS\(\)&&user.role==='learner'&&<><h3>\{t\('App Store'\)/);
 const build=await readFile(new URL('scripts/prepare-android-review.mjs',import.meta.url),'utf8');
 assert.match(build,/api!==defaultAPIOrigin/);assert.match(build,/targetSdkVersion = 36/);assert.match(build,/android:allowBackup="false"/);
});
