// Fixed atlas budget, readable lettering: fit glyphs, never squash a long name.
const rgb=hex=>{const value=String(hex).replace('#','');const s=value.length===3?[...value].map(c=>c+c).join(''):value;if(!/^[0-9a-f]{6}(?:ff)?$/i.test(s))return null;return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255);};
const luminance=color=>color.map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
export function signContrast(a,b){const x=rgb(a),y=rgb(b);if(!x||!y)return Infinity;const l=[luminance(x),luminance(y)].sort((a,b)=>b-a);return (l[0]+.05)/(l[1]+.05);}
export function readableSignInk(background,foreground){if(signContrast(background,foreground)>=4.5)return foreground;return signContrast(background,'#fffdf4')>=signContrast(background,'#102b2a')?'#fffdf4':'#102b2a';}
export function signLettering(text,measure,width=470){
 const label=String(text).trim(),words=label.split(/\s+/u),candidates=[[label]];
 for(let i=1;i<words.length;i++)candidates.push([words.slice(0,i).join(' '),words.slice(i).join(' ')]);
 // Japanese signage often has no spaces. Preserve complete Unicode glyphs.
 if(words.length===1&&/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(label)&&[...label].length>7){const glyphs=[...label],middle=Math.ceil(glyphs.length/2);candidates.push([glyphs.slice(0,middle).join(''),glyphs.slice(middle).join('')]);}
 let best;
 for(const lines of candidates){const cap=lines.length===1?([...label].length===1?100:84):46,extent=Math.max(...lines.map(line=>measure(line,cap)),1),size=Math.min(cap,cap*width/extent);if(!best||size>best.size)best={lines,size};}
 return best;
}
