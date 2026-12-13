import {gzipSync} from 'node:zlib';
// Generate the published-source allowlist while building, not on the phone.
// The server still validates every translation request against the full corpus.
export function snapshotModule(entries){
 const texts=[],indices=new Map();
 const index=text=>{if(!indices.has(text)){indices.set(text,texts.length);texts.push(text);}return indices.get(text);};
 const rows=entries.map(([language,text,protectedValues])=>[language,index(text),protectedValues.map(index)]);
 const packed=gzipSync(JSON.stringify([texts,rows]),{level:9}).toString('base64');
 return `import {translationKey,protectSource} from ${JSON.stringify(new URL('./localization-protection.mjs',import.meta.url).pathname)};
export {translationKey,protectSource};
const bytes=Uint8Array.from(atob(${JSON.stringify(packed)}),c=>c.charCodeAt(0));
const [texts,rows]=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
const corpus=new Map(rows.map(([language,index,protectedIndices])=>{const text=texts[index];return [translationKey(text,language),{language,text,protectedValues:protectedIndices.map(index=>texts[index])}];}));
export const translationSource=(text,language='')=>corpus.get(translationKey(text,language))||(!language.startsWith('feedback:')?corpus.get(translationKey(text,'')):undefined);`;
}
export function nativeLocalizationSnapshot(){
 const id='\0continuum-native-localization';
 return {name:'continuum-native-localization',enforce:'pre',
  resolveId(source,importer){if(source==='./localization-corpus.mjs'&&importer?.endsWith('/interface-runtime.mjs'))return id;},
  async load(source){if(source!==id)return;const {clientTranslationEntries}=await import('./localization-corpus.mjs');return snapshotModule(clientTranslationEntries());}
 };
}
