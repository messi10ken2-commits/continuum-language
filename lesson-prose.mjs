// Break long explanations at sentence boundaries after translation. Keeping every
// character allows model examples and protected learning forms to stay intact.
export function explanationParagraphs(text,locale='en'){
 if(typeof text!=='string'||text.length<600)return [text];
 const segments=[...new Intl.Segmenter(locale,{granularity:'sentence'}).segment(text)].map(s=>s.segment),paragraphs=[];
 let current='';
 for(const sentence of segments){
  if(current.length>=280){paragraphs.push(current);current='';}
  current+=sentence;
 }
 if(current)paragraphs.push(current);
 return paragraphs;
}
