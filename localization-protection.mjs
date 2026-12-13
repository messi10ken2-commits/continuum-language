// Shared exact learning-text protection; no course generation or browser state.
export const translationKey=(text,language='')=>JSON.stringify([language,text]);
export function protectSource(source){
 let text=source.text;const values=[];
 if(source.language?.startsWith('feedback:'))return {text,values,restore(translated){
  if(typeof translated!=='string'||!translated.trim()||translated.length>Math.max(1000,text.length*8)||/⟦KEEP_\d+⟧/.test(translated))throw Error('Invalid translation');
  return translated.trim();
 }};
 const candidates=[...source.protectedValues,...(source.text.match(/\{\d+\}/g)||[]),...(source.text.match(/\/[^\s/]+\//gu)||[])];
 if(source.language==='en'){
  for(const match of text.matchAll(/[“"]([^”"\n]+)[”"]/g))candidates.push(match[1]);
  if(/_{2,}/.test(text)&&text.includes(':')&&(!text.includes('\n')||text.indexOf(':')<text.indexOf('\n')))candidates.push(text.slice(text.indexOf(':')+1).trim().split(/\s+(?:Write (?:only|the|a|both)|Use |Begin |Add |Give |Subject:)/)[0].trim());
 }
 // Longest first; word boundaries prevent protecting 'ir' inside 'first'.
 for(const value of [...new Set(candidates)].sort((a,b)=>b.length-a.length)){
  if(!value||!text.includes(value))continue;
  const escaped=value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  text=text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,'gu'),()=>{const id=values.push(value)-1;return `⟦KEEP_${id}⟧`;});
 }
 return {text,values,restore(translated){if(typeof translated!=='string'||!translated.trim()||translated.length>Math.max(1000,source.text.length*8))throw Error('Invalid translation');for(let i=0;i<values.length;i++){const token=`⟦KEEP_${i}⟧`;if(translated.split(token).length!==2)throw Error('Translation changed learning content');translated=translated.replace(token,values[i]);}if(/⟦KEEP_\d+⟧/.test(translated))throw Error('Unknown translation token');return translated;}};
}
