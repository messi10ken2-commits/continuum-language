import {answerMeaningLanguage,isAnswerEcho,reviewedAnswerMeaning,questionAnswerMeaning} from './answer-meaning.mjs';
import {explanationAfterModel} from './lesson-answer-details.mjs';
import {immersiveHeadingTranslation} from './immersive/heading-copy.mjs';
import {isInstructionContext,exerciseContextCopy} from './exercise-context.mjs';
import {displayLanguageOptions} from './answer-language.mjs';
import {keepsLocalizedInstructions} from './learning-text-protection.mjs';
import {reviewedInterfaceCopy,reviewedTranslation,translationRevision} from './reviewed-interface-copy.mjs';
import {feedbackParts} from './localized-feedback.mjs';
import {interfaceCopy} from './interface-copy.mjs';
import {detectedInterfaceLanguage,validInterfaceLanguage,interfaceDirection} from './interface-languages.mjs';
import {translationKey,translationSource,protectSource} from './localization-corpus.mjs';
let locale='en';
try{locale=localStorage.getItem('continuumInterfaceLanguage')||detectedInterfaceLanguage(navigator.languages||[navigator.language]);if(!validInterfaceLanguage(locale))locale='en';}catch{}
const protections=new WeakMap();
function protectionFor(source){if(!source)return null;if(!protections.has(source))protections.set(source,protectSource(source));return protections.get(source);}
const listeners=new Set(),cache=new Map(),queue=new Map(),failed=new Map(),inFlight=new Map();
let explaining=0;
let version=0,scheduled=false,running=0,account=null,binding=0,saving=false,preferenceError=false,selectionRevision=0;
try{const stored=JSON.parse(localStorage.getItem('continuumInterfaceTranslations:'+translationRevision)||'[]');for(const [key,value] of stored)if(typeof key==='string'&&typeof value==='string')cache.set(key,value);}catch{}
const emit=()=>{version++;for(const fn of listeners)fn();};
export const subscribeInterface=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
export const interfaceSnapshot=()=>version;
export const interfaceLanguage=()=>locale;
// A failed provider request is not by itself a reason to display a warning.
// Use the active locale + source scope for marked lesson fallbacks. Plain UI
// strings must match an entire source, never a substring of a translation.
function unresolved(key,item){
 if(!item||item.locale!==locale||item.prefetch||cache.has(key))return false;
 const {text,language}=item,sourceLocale=answerMeaningLanguage(language);
 if(sourceLocale)return sourceLocale!==locale&&!reviewedAnswerMeaning(text,language,locale);
 return locale!=='en'&&!reviewedTranslation(text,locale)&&!interfaceCopy[text]?.[locale]&&!immersiveHeadingTranslation(text,locale);
}
export const interfaceStatus=({visibleTexts}={})=>{
 const shown=visibleTexts&&new Set(visibleTexts.map(text=>text.trim()));
 const failure=[...failed].some(([key,item])=>unresolved(key,item)&&(!shown||!answerMeaningLanguage(item.language)&&shown.has(item.text)));
 return {running:explaining>0||running>0||queue.size>0,failed:failure,saving,preferenceError};
};
let reviewedOutputs;
export function translationFailures(){
 const marked=new Set(),plain=new Set();
 for(const [key,item] of failed){
  if(!unresolved(key,item)||answerMeaningLanguage(item.language))continue;
  marked.add(key);
  // A study-language string has no reliable identity without a renderer marker.
  if(!item.language)plain.add(item.text);
 }
 if(plain.size){
  for(const [key,value] of cache)if(key.startsWith(locale+':'))plain.delete(value.trim());
  if(reviewedOutputs?.locale!==locale){
   const values=new Set(Object.values(reviewedInterfaceCopy[locale]||{}));
   for(const row of Object.values(interfaceCopy))values.add(row[locale]);
   reviewedOutputs={locale,values};
  }
  for(const text of plain)if(reviewedOutputs.values.has(text))plain.delete(text);
 }
 return {marked,plain};
}
// A → B → A is not the original request, even with the same account and locale.
let generation=new AbortController();
function resetRequests(){
 generation.abort();generation=new AbortController();
 failed.clear();queue.clear();inFlight.clear();running=0;explaining=0;
}
export function setInterfaceLanguage(id,{persist=true}={}){if(!validInterfaceLanguage(id))return;if(id!==locale)resetRequests();locale=id;if(typeof document!=='undefined'){document.documentElement.lang=id==='zh'?'zh-Hans':id;document.documentElement.dir=interfaceDirection(id)}if(persist)try{localStorage.setItem('continuumInterfaceLanguage',id)}catch{}emit();}
export async function bindInterfaceAccount(user){
 const token=++binding,selectionAtStart=selectionRevision;resetRequests();account=user?.id||null;preferenceError=false;
 emit();if(!account)return;
 try{const r=await fetch('/api/interface-language',{credentials:'same-origin'});if(!r.ok)throw Error();const d=await r.json();if(token!==binding||selectionAtStart!==selectionRevision)return;
  if(d.language)setInterfaceLanguage(d.language);
  else{const language=locale;const saved=await fetch('/api/interface-language',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({language})});if(!saved.ok)throw Error();}
 }catch{if(token===binding){preferenceError=true;emit();}}
 if(token===binding){emit();schedule();}
}
export async function chooseInterfaceLanguage(id){
 if(!validInterfaceLanguage(id)||saving)return;const token=binding;selectionRevision++;saving=true;preferenceError=false;emit();
 try{if(account){const r=await fetch('/api/interface-language',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:id})});if(!r.ok)throw Error();}if(token===binding)setInterfaceLanguage(id);}
 catch{if(token===binding)preferenceError=true;}
 finally{saving=false;emit();}
}
export function t(value,learningLanguage=''){
 if(typeof value==='string'){const heading=immersiveHeadingTranslation(value.trim(),locale);if(heading)return value.replace(value.trim(),heading);}
 if(typeof value!=='string'||!value.trim()||locale==='en'||['Continuum','Learn with Flow'].includes(value.trim()))return value;
 const text=value.trim(),prefix=value.slice(0,value.indexOf(text)),suffix=value.slice(value.indexOf(text)+text.length);
 const source=translationSource(text,learningLanguage),protection=protectionFor(source);
 if(protection&&/^⟦KEEP_\d+⟧$/.test(protection.text))return value;
 const exact=reviewedTranslation(text,locale)||interfaceCopy[text]?.[locale];if(exact){failed.delete(locale+':'+translationKey(text,learningLanguage));return prefix+exact+suffix;}
 const id=translationKey(text,learningLanguage),key=locale+':'+id;
 if(cache.has(key)){if(!protection||keepsLocalizedInstructions({text,protection},cache.get(key))){failed.delete(key);return prefix+cache.get(key)+suffix;}cache.delete(key);}
 if(account&&translationSource(text,learningLanguage)&&!failed.has(key)&&!inFlight.has(key)&&!queue.has(key)){queue.set(key,{locale,id,text,language:learningLanguage});schedule();}
 return value;
}
// Report delivery separately from source text so lessons never mistake an English
// fallback for a completed translation. Only published strings can enter the queue.
export function lessonTranslationState(value,learningLanguage='',{explanation=false}={}){
 if(typeof value==='string'&&value.trim())activateExplanation(locale+':'+translationKey(value.trim(),learningLanguage));
 const rendered=t(value,learningLanguage);
 if(explanation&&typeof value==='string')activateExplanation(locale+':'+translationKey(value.trim(),learningLanguage),true);
 if(typeof value!=='string'||!value.trim()||locale==='en'||immersiveHeadingTranslation(value.trim(),locale))return {status:'ready',text:rendered};
 const source=translationSource(value.trim(),learningLanguage),protection=protectionFor(source);
 if(rendered!==value||protection&&/^⟦KEEP_\d+⟧$/.test(protection.text))return {status:'ready',text:rendered};
 if(reviewedTranslation(value.trim(),locale)||interfaceCopy[value.trim()]?.[locale])return {status:'ready',text:rendered};
 const key=locale+':'+translationKey(value.trim(),learningLanguage);
 if(cache.has(key)&&(!protection||keepsLocalizedInstructions({text:value.trim(),protection},cache.get(key))))return {status:'ready',text:rendered};
 if(unresolved(key,failed.get(key)))return {status:'unavailable',text:rendered,failureKey:key};
 return {status:!source||!account?'unavailable':'pending',text:rendered};
}
// Unlike ordinary display copy, a model answer can have a non-English source.
export function answerMeaningState(text,scope,{prefetch=false}={}){
 const sourceLocale=answerMeaningLanguage(scope);
 if(!sourceLocale||sourceLocale===locale)return {status:'unavailable'};
 const exact=reviewedAnswerMeaning(text,scope,locale);
 if(exact)return {status:'ready',text:exact};
 const id=translationKey(text,scope),key=locale+':'+id;
 const source=translationSource(text,scope);
 if(!source)return {status:'unavailable'};
 const cached=cache.get(key);
 if(cached&&!isAnswerEcho(cached,text))return {status:'ready',text:cached};
 if(!prefetch)activateExplanation(key);
 if(!account||failed.has(key))return unresolved(key,failed.get(key))?{status:'unavailable',failureKey:key}:{status:'unavailable'};
 const existing=inFlight.get(key)||queue.get(key);
 if(!existing){queue.set(key,{locale,id,text,language:scope,explanation:true,prefetch});schedule();}
 return {status:'pending'};
}
// Only prefetch the same published explanation the feedback component would render.
export function primeExplanation(meaning,note,language,{priority=false}={}){
 if(meaning){answerMeaningState(meaning.text,meaning.scope,{prefetch:true});const item=queue.get(locale+':'+translationKey(meaning.text,meaning.scope));if(item)item.priority=priority;}
 if(!note)return;
 const key=locale+':'+translationKey(note.trim(),language),queued=queue.has(key);
 t(note,language);
 const item=queue.get(key);
 if(item){item.explanation=true;item.priority=priority;if(!queued)item.prefetch=true;}
}
export function primeLessonQuestion(question,language,{includeExplanation=true,priority=true}={}){
 if(!question)return;
 const prime=(text,scope='')=>{t(text,scope);const item=queue.get(locale+':'+translationKey(text?.trim(),scope));if(item)item.priority=true;};
 prime(question.presentation?.instruction||question.prompt,language);prime(question.meaningCue);
 if(includeExplanation){
  const meaning=questionAnswerMeaning(question,question.type!=='text'&&displayLanguageOptions(question,{language})?'en':language);
  primeExplanation(meaning,meaning?null:question.note,language,{priority});
 }
 if(displayLanguageOptions(question,{language}))for(const value of question.options||[])prime(value);
}
// Each explanation has its own request. A slow next-question prediction must
// not delay the current feedback, even when both ordinary UI slots are busy.
function schedule(){
 if(scheduled||!account||!queue.size)return;
 scheduled=true;
 queueMicrotask(()=>{
  scheduled=false;
  if(!account)return;
  const waiting=[...queue.entries()];
  const explanations=waiting.filter(([,item])=>item.explanation).sort((a,b)=>Number(!b[1].prefetch)-Number(!a[1].prefetch)||Number(!!b[1].priority)-Number(!!a[1].priority));
  while(explaining<2&&explanations.length)flush(explanations,true);
  const normal=waiting.filter(([,item])=>!item.explanation).sort((a,b)=>Number(!!b[1].priority)-Number(!!a[1].priority));
  while(running<2&&normal.length)flush(normal,false);
 });
}
function activateExplanation(key,promote=false){
 // A failed prediction isn't a visible failure. On Check request it again.
 if(failed.get(key)?.prefetch)failed.delete(key);
 const item=inFlight.get(key)||queue.get(key);
 if(item){item.prefetch=false;if(promote){item.explanation=true;item.priority=true;}schedule();}
}
async function flush(waiting,explanation){
 const {signal}=generation,requestLocale=locale,items=[];
 let length=0,responseStatus=0;
 while(waiting.length){
  const [key,item]=waiting[0];
  if(items.length&&(items.length>=(explanation?1:4)||items[0].singleBatch||item.singleBatch||length+item.text.length>14000))break;
  waiting.shift();
  if(queue.get(key)!==item)continue;
  queue.delete(key);
  if(item.locale!==requestLocale)continue;
  const sent={...item,key};
  items.push(sent);inFlight.set(key,sent);length+=item.text.length;
 }
 if(!items.length)return;
 if(explanation)explaining++;else running++;
 emit();
 try{const r=await fetch('/api/localization',{signal,method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({locale:requestLocale,items:items.map(({text,language})=>({text,language}))})});responseStatus=r.status;if(!r.ok)throw Error();const d=await r.json();const returned=new Map((d.translations||[]).map(x=>[x.id,x.text]));for(const item of items){if(signal.aborted)return;const text=returned.get(item.id);if(typeof text!=='string'||(answerMeaningLanguage(item.language)?isAnswerEcho(text,item.text):!keepsLocalizedInstructions({text:item.text,protection:protectionFor(translationSource(item.text,item.language))},text))){if(items.length>1&&!item.singleBatch)queue.set(item.key,{...item,singleBatch:true});else failed.set(item.key,item);continue;}failed.delete(item.key);cache.set(item.key,text);}
  while(cache.size>3500)cache.delete(cache.keys().next().value);
  try{localStorage.setItem('continuumInterfaceTranslations:'+translationRevision,JSON.stringify([...cache]))}catch{}
 }catch{if(responseStatus===429&&items.every(item=>(item.busyAttempts||0)<2))await new Promise(resolve=>setTimeout(resolve,1000*(1+(items[0]?.busyAttempts||0))));if(!signal.aborted){for(const item of items){if(responseStatus===429&&(item.busyAttempts||0)<2){queue.set(item.key,{...item,busyAttempts:(item.busyAttempts||0)+1});continue;}if(responseStatus===503&&explanation&&!item.prefetch&&!item.transportRetried){queue.set(item.key,{...item,transportRetried:true});continue;}if((responseStatus===503||explanation&&responseStatus===400)&&items.length>1&&!item.singleBatch)queue.set(item.key,{...item,singleBatch:true});else if((!responseStatus||[502,504].includes(responseStatus))&&!item.transportRetried)queue.set(item.key,{...item,transportRetried:true});else failed.set(item.key,item);}}}
 finally{if(!signal.aborted){for(const item of items)inFlight.delete(item.key);if(explanation)explaining--;else running--;emit();schedule();}}
}
export function retryInterfaceTranslations(){for(const [key,item] of failed)if(item.locale===locale&&!item.prefetch)queue.set(key,{...item,busyAttempts:0,transportRetried:false});failed.clear();emit();schedule();}
export function tf(source,values){return t(source).replace(/\{(\d+)\}/g,(token,index)=>index<values.length?String(values[index]):token);}

export function localizedFeedback(q,answer,language){const {source,values,displayNote,expected,original}=feedbackParts(q,answer);if(!values.length)return t(original,language);return tf(source,values)+explanationAfterModel(t(displayNote,language),expected);}

export function optionText(q,value,lesson){return displayLanguageOptions(q,lesson)?t(value):value;}

export function questionText(q,language){return q.promptTranslations?.[locale]||t(q.prompt,language);}

// Only authored directions translate; quotations and answer-bearing models stay verbatim.
export function questionContext(q){return isInstructionContext(q.context)?exerciseContextCopy[q.context]?.[locale]||t(q.context):q.context;}
