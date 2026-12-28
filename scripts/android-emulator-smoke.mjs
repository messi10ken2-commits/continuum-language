import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
const app='com.continuum.language';
const adb=process.env.ADB||'adb';
const cmd=(...args)=>execFileSync(adb,args,{encoding:'utf8',timeout:30000}).trim();
const port=Number(cmd('forward','tcp:0','localabstract:webview_devtools_remote_'+cmd('shell','pidof','-s',app)));
const endpoint='http://127.0.0.1:'+port;
let socket;
async function evaluate(page){
 socket=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('WebView debug socket timed out')),5000);
  socket.addEventListener('open',()=>{clearTimeout(timer);resolve()},{once:true});
  socket.addEventListener('error',()=>{clearTimeout(timer);reject(Error('WebView debug socket failed'))},{once:true});
 });
 try{
  const data=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('WebView evaluation timed out')),5000);
   socket.addEventListener('message',event=>{
    const result=JSON.parse(event.data);if(result.id!==1)return;
    clearTimeout(timer);if(result.error||result.result?.exceptionDetails)reject(Error('WebView evaluation failed'));else resolve(result.result?.result?.value);
   });
   socket.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{returnByValue:true,expression:`JSON.stringify({
    origin:location.origin,
    platform:globalThis.Capacitor?.getPlatform?.(),
    root:!!document.getElementById('root')?.firstElementChild,
    buttonCount:document.querySelectorAll('#root button').length,
    startupError:!!document.querySelector('#root > p + button'),
    boot:!!document.getElementById('continuum-boot')
   })`}}));
  });
  return JSON.parse(data);
 }finally{socket.close();socket=undefined}
}
try{
 let proof;
 for(let i=0;i<30;i++){
  try{
   const response=await fetch(endpoint+'/json/list',{signal:AbortSignal.timeout(3000)});
   const pages=await response.json();
   const page=pages.find(p=>p.url?.startsWith('https://continuum.android.localhost/')&&p.webSocketDebuggerUrl);
   if(page){
    const data=await evaluate(page);
    if(data.platform==='android'&&data.root&&data.buttonCount>0&&!data.startupError&&!data.boot){proof=data;break}
   }
  }catch{}
  await sleep(2000);
 }
 assert.ok(proof,'Android WebView did not render the local application shell');
 assert.equal(proof.origin,'https://continuum.android.localhost');
 console.log(JSON.stringify({androidOfflineShell:'passed',...proof}));
}finally{socket?.close();cmd('forward','--remove','tcp:'+port)}
