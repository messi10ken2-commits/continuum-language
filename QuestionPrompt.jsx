import {questionLearningText} from './learning-text-protection.mjs';
import LessonText from './LessonText.jsx';
import {isInstructionContext} from './exercise-context.mjs';
import React from 'react';
import {questionContext,t,tf,interfaceLanguage} from './interface-runtime.mjs';
import {questionPromptSource,questionResponseFormat,visibleQuestionContext} from './question-presentation.mjs';
import './question-prompt.css';
export default function QuestionPrompt({question,lesson={},showCourseContext=false,children}){
 const language=lesson.language||lesson.locale?.slice(0,2)||'es',parts=questionPromptSource(question);
 const responseFormat=questionResponseFormat(question),excerpt=visibleQuestionContext(question,showCourseContext);
 const direction=isInstructionContext(excerpt),translated=direction?questionContext(question):null;
 const context=excerpt?<blockquote lang={direction?undefined:lesson.locale} dir="auto">{direction?<LessonText text={excerpt} translated={translated!==excerpt?translated:undefined}/>:excerpt}</blockquote>:null;
 if(!parts)return <div className="question-prompt"><h1><LessonText text={question.prompt} language={language} translated={question.promptTranslations?.[interfaceLanguage()]}/></h1>{context}{children}</div>;
 const authored=question.promptTranslations?.[interfaceLanguage()],models=questionLearningText(question,language);
 const authoredBody=authored&&parts.translatedLines?authored.split('\n').slice(1).join('\n'):undefined;
 const renderBody=(body,translate=false)=>{const lines=body.split('\n');if(lines[0]===lesson.title||lines[0]===t(lesson.title,language))lines.shift();return lines.filter(Boolean).map((line,i)=>{const model=models.includes(line.trim());return <p dir="auto" lang={model?lesson.locale:undefined} className={/_{2,}|＿{2,}/.test(line)?'question-cloze':undefined} key={i}>{translate&&!model?<LessonText text={line} language={language}/>:line}</p>})};
 return <div className="question-prompt"><h1>{t(parts.instruction)}</h1>{responseFormat&&<p className="question-prompt-hint">{t(responseFormat)}</p>}{question.cue&&<p className="question-prompt-hint"><LessonText text={question.cue} language={language}/></p>}{question.meaningCue&&<p className="question-prompt-hint question-meaning-cue"><LessonText text={question.meaningCue}/></p>}{question.wordToUse&&<p className="question-prompt-hint">{t('Use this word. Change it to fit the sentence.')} <strong lang={lesson.locale} dir="auto">{question.wordToUse}</strong></p>}{question.gapStart&&<p className="question-prompt-hint">{tf('Start the gap with: {0}',[question.gapStart])}</p>}{question.startWord&&<p className="question-prompt-hint">{tf('Start with: {0}',[question.startWord])}</p>}{parts.hint&&<p className="question-prompt-hint">{t(parts.hint)}</p>}{parts.context&&<p className="question-prompt-hint">{<LessonText text={parts.context} language={language}/>}</p>}{context}{children}{parts.body&&<div className="question-prompt-context" lang={parts.learningText?lesson.locale:undefined}>{authoredBody?renderBody(authoredBody):renderBody(parts.body,!parts.learningText)}</div>}{question.wordBank?.length>1&&<div className="question-word-bank"><p>{t('Use one word or phrase from this list.')}</p><ul lang={lesson.locale} dir="auto">{question.wordBank.map(word=><li key={word}>{word}</li>)}</ul></div>}</div>;
}
