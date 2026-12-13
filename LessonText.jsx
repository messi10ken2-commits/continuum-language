import {questionAnswerMeaning} from './answer-meaning.mjs';
import {useVisibleTranslationFailure} from './InterfaceLanguage.jsx';
import {explanationAfterModel} from './lesson-answer-details.mjs';
import React,{useRef,useState,useSyncExternalStore} from 'react';
import {t,tf,interfaceLanguage,subscribeInterface,interfaceSnapshot,answerMeaningState,interfaceStatus,lessonTranslationState,retryInterfaceTranslations} from './interface-runtime.mjs';
import {displayLanguageOptions} from './answer-language.mjs';
import {feedbackParts} from './localized-feedback.mjs';
// Models, answer keys and private notes are never passed through this component.
export default function LessonText({text,language='',translated,values,children,interactive=true,explanation=false}){
 useSyncExternalStore(subscribeInterface,interfaceSnapshot,()=>0);
 const [original,setOriginal]=useState(null),key=interfaceLanguage()+':'+text;
 const state=translated!==undefined?{status:'ready',text:translated}:lessonTranslationState(text,language,{explanation});
 const fill=value=>values?value.replace(/\{(\d+)\}/g,(token,i)=>i<values.length?String(values[i]):token):value;
 const render=value=>typeof children==='function'?children(value):value;
 if(state.status==='ready')return render(fill(state.text));
 // Unpublished or signed-out copy has no retryable request.
 if(state.status==='unavailable'&&!state.failureKey)return render(fill(state.text));
 if(!interactive)return <span className="lesson-translation" data-translation-fallback={state.failureKey} data-translation-state={state.status}><span role="status">{t(state.status==='pending'?'Preparing lesson translation…':'Translation unavailable. Try again.')}</span>{state.status==='unavailable'&&<span lang="en">{fill(text)}</span>}</span>;
 return <span className="lesson-translation" data-translation-state={state.status}>
  <span role="status">{t(state.status==='pending'?'Preparing lesson translation…':'Translation unavailable. Try again.')}</span>
  {state.status==='unavailable'&&<><button type="button" className="text-button" onClick={retryInterfaceTranslations}>{t('Try again')}</button><button type="button" className="text-button" aria-expanded={original===key} onClick={()=>setOriginal(original===key?null:key)}>{t(original===key?'Hide original text':'Show original text')}</button>{original===key&&<span lang="en" className="lesson-original">{fill(text)}</span>}</>}
 </span>;
}
export function AnswerMeaning({meaning,fallback=null,children}){
 useSyncExternalStore(subscribeInterface,interfaceSnapshot,()=>0);
 const result=meaning?answerMeaningState(meaning.text,meaning.scope):null;
 // Feedback is not an English UI string. Keep its original model and offer
 // a local retry only when this exact source/locale has a real provider failure.
 if(result?.failureKey)return <>{fallback}<span className="lesson-translation" data-translation-state="unavailable"><span role="status">{t('Translation unavailable. Try again.')}</span> <button type="button" className="text-button" onClick={retryInterfaceTranslations}>{t('Try again')}</button></span></>;
 if(result?.status!=='ready')return fallback;
 return children?children(result.text,interfaceLanguage()):<span lang={interfaceLanguage()} dir="auto">{result.text}</span>;
}

export function CorrectLessonFeedback({question,language}){
 const meaning=questionAnswerMeaning(question,question.type!=='text'&&displayLanguageOptions(question,{language})?'en':language);
 return meaning?<AnswerMeaning meaning={meaning}/>:<LessonText text={question.note} language={language} explanation/>;
}
export function LessonFeedback({question,answer,language}){
 const {source,values,displayNote,expected,original,note}=feedbackParts(question,answer);
 const meaning=questionAnswerMeaning(question,question.type!=='text'&&displayLanguageOptions(question,{language})?'en':language);
 return values.length?<><LessonText text={source} values={values}/>{meaning&&note?<AnswerMeaning meaning={meaning}/>:<LessonText text={displayNote} language={language} explanation>{value=>explanationAfterModel(value,expected)}</LessonText>}</>:<LessonText text={original} language={language} explanation/>;
}

export function LessonOption({question,value,lesson}){return displayLanguageOptions(question,lesson)?<LessonText text={value} interactive={false}/>:value;}

export function LessonTranslationNotice(){
 const anchor=useRef(null),visible=useVisibleTranslationFailure(anchor);
 return <div ref={anchor} data-lesson-translation-anchor="" hidden={!visible} className={visible?'lesson-translation-notice':undefined} role="status">
  {visible&&<>{t('Translation unavailable. Try again.')}<button type="button" className="text-button" onClick={retryInterfaceTranslations}>{t('Try again')}</button></>}
 </div>;
}
