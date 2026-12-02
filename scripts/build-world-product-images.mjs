import {createServer} from 'vite';
import {webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {worldStockFor} from '../continuum-world-experience.mjs';
const output=new URL('../.media-build/products/',import.meta.url);await mkdir(output,{recursive:true});
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4187,strictPort:true},appType:'custom'});
server.middlewares.use('/__product-studio',(_,res)=>{res.setHeader('Content-Type','text/html');res.end('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="margin:0"><script type="module" src="/scripts/world-product-studio.mjs"></script></body></html>');});
await server.listen();let browser;
try{browser=await webkit.launch({headless:true});const page=await browser.newPage();page.on('pageerror',error=>{console.error(error.message);});await page.goto('http://127.0.0.1:4187/__product-studio');await page.waitForFunction(()=>window.studioReady,{timeout:120000});
 for(const language of ['ja','en','es','pt']){
  for(const item of process.argv.includes('--rooms-only')?[]:worldStockFor(language)){const url=await page.evaluate(async({item,language})=>window.renderShopProduct(item,language),{item,language});await writeFile(new URL(language+'-'+item.id+'.png',output),Buffer.from(url.split(',')[1],'base64'));}
  for(const scene of ['tokyo_cafe','tokyo_konbini','tokyo_bookshop','osaka_takoyaki','osaka_arcade']){const url=await page.evaluate(async({language,scene})=>window.renderShopRoom(language,scene),{language,scene});await writeFile(new URL(language+'-'+scene+'.png',output),Buffer.from(url.split(',')[1],'base64'));}
  console.log(language+': '+(process.argv.includes('--rooms-only')?0:worldStockFor(language).length)+' shared-model product images and five shop interiors rendered');
 }
}finally{await browser?.close();await server.close();}
