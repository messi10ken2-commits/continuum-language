import React from 'react';
import LessonText from './LessonText.jsx';
import {interfaceLanguage} from './interface-runtime.mjs';
import {explanationParagraphs} from './lesson-prose.mjs';
export default function LessonExplanation({text,language}){
 return <LessonText text={text} language={language}>{value=>explanationParagraphs(value,interfaceLanguage()).map((paragraph,i)=><span className="lesson-explanation-paragraph" key={i}>{paragraph}</span>)}</LessonText>;
}
