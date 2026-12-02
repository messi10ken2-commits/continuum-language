import test from 'node:test';import assert from 'node:assert/strict';import {loadRetailSurface} from './continuum-world-retail-textures.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';import {worldProductModel} from './continuum-world-product-catalog.mjs';
test('native retail images set anonymous CORS before src and reuse one decode between rooms',async()=>{
 const prior=globalThis.Image,created=[];
 globalThis.Image=class{constructor(){created.push(this)}set src(value){assert.equal(this.crossOrigin,'anonymous');this.url=value;queueMicrotask(()=>this.onload())}};
 try{const first=loadRetailSurface('https://assets.example.test/retail-test.webp'),second=loadRetailSurface('https://assets.example.test/retail-test.webp');assert.equal(first,second);assert.equal(await first,await second);assert.equal(created.length,1);}finally{globalThis.Image=prior;}
});
test('a failed texture keeps its painted fallback and can retry on the next visit',async()=>{
 const prior=globalThis.Image;let attempts=0;
 globalThis.Image=class{set src(value){attempts++;queueMicrotask(()=>attempts===1?this.onerror():this.onload())}};
 try{const url='https://assets.example.test/retry.webp';assert.equal(await loadRetailSurface(url),null);assert.ok(await loadRetailSurface(url));assert.equal(attempts,2);}finally{globalThis.Image=prior;}
});
test('all new local market items remain server-owned, unique and visually distinct by city',()=>{
 const selections=[];
 for(const language of ['en','es','pt']){const stock=worldCatalog(language).stock,market=stock.filter(i=>i.id.startsWith('market-'));assert.equal(market.length,4);assert.equal(new Set(stock.map(i=>i.id)).size,stock.length);for(const item of market){assert.equal(item.place,'osaka_arcade');assert.equal(item.options.length,2);assert.ok(item.native&&item.detail);assert.equal(worldProductModel(item,language),item.model);}selections.push(market.map(i=>i.model).join(','));}
 assert.equal(new Set(selections).size,3);assert.equal(worldCatalog('ja').stock.length,9);
});
