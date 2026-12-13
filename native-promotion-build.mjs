import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,writeFile,mkdir,rename,rm,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import staticFFmpeg from 'ffmpeg-static';
const run=promisify(execFile),root=new URL('./',import.meta.url);
const ids=['ja','es','pt','fr','ko','zh','en','it','de','ar','mascot'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
// Some edited AAC tracks decode in FFmpeg but stall WebKit at their first
// audio frames. Rebuild AAC frames/timestamps while copying the H.264 bitstream.
export async function prepareNativePromotions(){
 let ffmpeg=staticFFmpeg;
 try{await access(ffmpeg);}catch{ffmpeg='ffmpeg';}
 const {stdout:version}=await run(ffmpeg,['-version'],{timeout:10000});
 const directory=new URL('.media-build/native-promotions/',root);
 await mkdir(directory,{recursive:true});
 const recipe=['-map','0:v:0','-map','0:a:0','-c:v','copy','-c:a','aac','-profile:a','aac_low','-ar','48000','-ac','2','-b:a','128k','-movflags','+faststart'];
 let index=0,prepared=0;
 const worker=async()=>{while(index<ids.length){
  const id=ids[index++],name=id==='mascot'?'premium-promotion-v2':id;
  const source=new URL(id==='mascot'?'public/membership/premium-promotion-v2.mp4':'public/premium-city-pv/'+id+'.mp4',root);
  const target=new URL(name+'.mp4',directory),receipt=new URL(name+'.json',directory);
  const input=sha(await readFile(source));
  const key=sha(JSON.stringify([input,recipe,version.split('\n')[0],id==='mascot'?15:30]));
  try{const saved=JSON.parse(await readFile(receipt,'utf8'));if(saved.key===key&&saved.output===sha(await readFile(target)))continue;}catch{}
  const temporary=new URL(name+'.'+process.pid+'.tmp.mp4',directory);
  try{
   await run(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y','-i',fileURLToPath(source),...recipe,'-t',id==='mascot'?'15':'30',fileURLToPath(temporary)],{timeout:60000});
   const output=sha(await readFile(temporary));
   await rename(temporary,target);
   await writeFile(receipt,JSON.stringify({key,input,output})+'\n');prepared++;
  }finally{await rm(temporary,{force:true});}
 }};
 await Promise.all([worker(),worker()]);
 return {videos:ids.length,prepared};
}
