import {defineConfig,loadEnv} from 'vite';
import {nativeLocalizationSnapshot} from './native-localization-build.mjs';
import {prepareNativePromotions} from './native-promotion-build.mjs';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {validatedAPIOrigin} from './native-policy.mjs';
import {rewriteNativeMediaLists} from './native-media-build.mjs';
export default defineConfig(({mode})=>{
 const native=mode==='native',origin=validatedAPIOrigin(process.env.CONTINUUM_API_ORIGIN);
 // Local Xcode builds have no Railway environment. Include World by default
 // in the native bundle; explicit build opt-outs and server pauses still apply.
 const worldFlag=native?(process.env.VITE_CONTINUUM_WORLD_TOKYO_BETA??loadEnv(mode,process.cwd(),'VITE_').VITE_CONTINUUM_WORLD_TOKYO_BETA??'true'):undefined;
 const roots=readdirSync(new URL('./public/',import.meta.url)).filter(s=>!s.includes('.')&&!['fonts','flags'].includes(s));
 const rootPattern=new RegExp('(["\'`])/(?:'+roots.join('|')+')(?=/|[^a-zA-Z0-9_-])','g');
 return {resolve:{alias:native?[{find:/^\.\/promotion-media\.mjs$/,replacement:fileURLToPath(new URL('./native-promotion-media.mjs',import.meta.url))}]:[]},publicDir:native?false:'public',build:{outDir:native?'dist-native':'dist',target:native?(process.env.CONTINUUM_NATIVE_TARGET==='android'?'chrome120':'safari17.4'):undefined},define:{...(native?{'import.meta.env.VITE_CONTINUUM_WORLD_TOKYO_BETA':JSON.stringify(worldFlag)}:{}),__CONTINUUM_API_ORIGIN__:JSON.stringify(origin),__CONTINUUM_REMOTE_ROOTS__:JSON.stringify(roots)},plugins:native?[{name:'continuum-native-promotion-audio',async buildStart(){await prepareNativePromotions();}},nativeLocalizationSnapshot(),{
  name:'continuum-bundled-native-shell',enforce:'pre',
  transformIndexHtml:{order:'pre',handler(html){return html.replace('src="/main.jsx"','src="/native-entry.mjs"').replace('initial-scale=1.0','initial-scale=1.0, viewport-fit=cover');}},
  transform(code,id){if(!/\.(?:jsx?|mjs|json|css)(?:\?|$)/.test(id)||id.includes('/node_modules/')||/native-(?:policy|transport|runtime|platform)\.mjs/.test(id))return;
   return rewriteNativeMediaLists(code.replace(rootPattern,s=>s[0]+origin+s.slice(1)),{origin,roots}).replace(/(["'`])\/api\/lesson-video\//g,(_,q)=>q+origin+'/api/lesson-video/').replace(/url\((['"]?)\/(?!\/)([^)]+)\)/g,(match,q,p)=>roots.some(root=>p.startsWith(root+'/'))?'url('+q+origin+'/'+p+')':match);
  }
 }]:[]};
});

