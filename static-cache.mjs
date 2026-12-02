// Immutable caching is reserved for URLs that change with the asset version.
// Mutable public files revalidate after one hour; shell/manifest updates revalidate
// immediately. API responses never pass through this public-file policy.
export function staticCacheControl(route,requestURL,{index=false}={}){
 if(index||route==='/legal.css'||route.endsWith('.json'))return 'no-cache';
 const version=new URL(requestURL,'http://localhost').searchParams.get('v');
 const versioned=/^[a-zA-Z0-9._-]{6,128}$/.test(version||'');
 const fingerprinted=/^\/assets\/[^/]+-[a-zA-Z0-9_-]{8,}\.[a-z0-9]+$/.test(route)||/(?:[-_.])[a-f0-9]{12,64}\.[a-z0-9]+$/i.test(route);
 return versioned||fingerprinted?'public, max-age=31536000, immutable':'public, max-age=3600, must-revalidate';
}
export function staticValidators(info,encoding='identity'){
 return {ETag:`W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}-${encoding}"`,'Last-Modified':new Date(info.mtimeMs).toUTCString()};
}
export function staticNotModified(headers,validators){
 if(headers['if-none-match']!==undefined){
  const normalize=s=>s.trim().replace(/^W\//,'');
  return String(headers['if-none-match']).split(',').some(s=>s.trim()==='*'||normalize(s)===normalize(validators.ETag));
 }
 const since=Date.parse(headers['if-modified-since']);
 return Number.isFinite(since)&&Date.parse(validators['Last-Modified'])<=since;
}
