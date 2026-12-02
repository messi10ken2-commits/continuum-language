import {shopSurfaceAtlas} from './continuum-world-product-catalog.mjs';
// CPU image only: successive rooms reuse one decode, never a disposed GPU texture.
const images=new Map();
export function loadRetailSurface(url=shopSurfaceAtlas){
 if(typeof Image==='undefined')return Promise.resolve(null);
 if(!images.has(url))images.set(url,new Promise(resolve=>{
  const image=new Image();image.crossOrigin='anonymous';image.decoding='async';
  image.onload=()=>resolve(image);image.onerror=()=>{images.delete(url);resolve(null);};image.src=url;
 }));
 return images.get(url);
}
