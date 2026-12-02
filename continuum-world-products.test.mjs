import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {readFile,stat}from'node:fs/promises';import{createHash}from'node:crypto';
import {worldCatalog}from'./continuum-world-catalog.mjs';import{worldMeshes}from'./continuum-world-scenes.mjs';import{makeCityInterior}from'./continuum-world-city-interiors.mjs';import{makeWorldInterior}from'./continuum-world-interiors.mjs';import{shopProductFactory}from'./continuum-world-shop-products.mjs';import{shopProductIds,worldProductModel,worldProductSlot,worldProductImage}from'./continuum-world-product-catalog.mjs';
import {dressCityStorefront} from './continuum-world-city-detail.mjs';
const ctx=new Proxy({measureText:text=>({width:String(text).length*10})},{get:(o,k)=>o[k]||(k.startsWith('create')?()=>({addColorStop(){}}):()=>{}),set:(o,k,v)=>(o[k]=v,true)});
function withCanvas(run){const previous=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};try{return run();}finally{globalThis.document=previous;}}
test('shop windows use the same item IDs and models as the room and browse catalogue',()=>withCanvas(()=>{
 for(const language of ['en','es','pt']){const catalog=worldCatalog(language),meshes=worldMeshes();for(const place of catalog.locations){const stock=catalog.stock.filter(item=>item.place===place.id);if(!stock.length)continue;const root=new THREE.Group();dressCityStorefront(meshes,root,{...place,width:12},catalog.city(place.id),0);const products=[];root.traverse(o=>{if(o.userData.worldItem)products.push(o)});assert.ok(products.length,language+' '+place.id);for(const product of products){const item=stock.find(item=>item.id===product.userData.worldItem);assert.ok(item);assert.equal(product.userData.productModel,worldProductModel(item,language));}}meshes.dispose();}
}));
test('all 48 browsable products use the matching local model and a unique sheet slot',()=>withCanvas(()=>{
 for(const language of['ja','en','es','pt']){const catalog=worldCatalog(language),meshes=worldMeshes(),goods=shopProductFactory(meshes,language),slots=new Set();
  for(const item of catalog.stock){const key=worldProductModel(item,language),root=new THREE.Group(),model=goods(root,key,[0,0,0]);assert.equal(model.userData.productModel,key);slots.add(worldProductSlot(item));assert.ok(worldProductImage(item,language).endsWith('-'+language+'.webp'));
   const size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());for(const axis of size)assert.ok(Number.isFinite(axis)&&axis>0&&axis<.5,item.id);
   root.traverse(o=>{if(o.isMesh)for(const attr of Object.values(o.geometry.attributes))for(const value of attr.array)assert.ok(Number.isFinite(value));});
  }
  assert.equal(slots.size,catalog.stock.length);assert.equal(goods,shopProductFactory(meshes,language));meshes.dispose();
 }
}));
test('every shop in all eight cities carries its browsable items without changing their IDs or options',()=>withCanvas(()=>{
 for(const language of['ja','en','es','pt']){const catalog=worldCatalog(language),meshes=worldMeshes();for(const place of catalog.locations){const expected=catalog.stock.filter(s=>s.place===place.id).map(s=>s.id);if(!expected.length)continue;const root=language==='ja'?makeWorldInterior(place.id,meshes):makeCityInterior(meshes,language,place.id);assert.deepEqual(root.userData.retailItems,expected);let used=0;root.traverse(o=>{if(o.isMesh)used++;});assert.ok(used>0);}
  assert.equal(catalog.stock.reduce((n,s)=>n+s.options.length,0),language==='ja'?19:27);meshes.dispose();
 }
}));
test('browse sheets are small, versioned and reproducible from the shared model recipe',async()=>{
 const manifest=JSON.parse(await readFile('public/world-products/manifest.json','utf8'));assert.deepEqual(manifest.items,shopProductIds);const hash=createHash('sha256');for(const path of manifest.recipe)hash.update(await readFile(path));assert.equal(hash.digest('hex'),manifest.recipeSha256,'rerender the product sheets after changing their models');
 let bytes=(await stat('public/world-products/organic-surfaces-v1.webp')).size;for(const f of manifest.files){const data=await readFile('public'+f.path);assert.equal(createHash('sha256').update(data).digest('hex'),f.sha256);assert.equal(data.toString('ascii',8,12),'WEBP');bytes+=data.length;}assert.ok(bytes<1100000,'all languages together should stay under 1.1 MB');
});
