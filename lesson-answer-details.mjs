const normalize=value=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[.!?。！？]+$/u,'');
// A model answer is practice material, not an English explanation to repeat.
export function uniqueAnswerDetail(note,...shown){
 if(typeof note!=='string'||!note.trim())return '';
 return shown.some(text=>normalize(text)===normalize(note))?'':note;
}
