const normalize=value=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[.!?。！？]+$/u,'');
// A model answer is practice material, not an English explanation to repeat.
export function uniqueAnswerDetail(note,...shown){
 if(typeof note!=='string'||!note.trim())return '';
 return shown.some(text=>normalize(text)===normalize(note))?'':note;
}

// Translate the complete authored note; remove its repeated model only from
// the displayed result so source allowlisting and learning-text checks hold.
export function explanationAfterModel(text,...shown){
 if(typeof text!=='string')return text;
 const value=text.trim();
 for(const model of shown){if(typeof model!=='string'||!model.trim()||!value.startsWith(model.trim()))continue;
  const rest=value.slice(model.trim().length),match=rest.match(/^\s*[—–:：]\s*([\s\S]+)$/u);
  if(match)return match[1].trim();
 }
 return text;
}
