import {uniqueAnswerDetail} from './lesson-answer-details.mjs';
import {displayLanguageOptions} from './answer-language.mjs';
export function lightSpokenText(activity){
 return activity.audio||((activity.type==='listen'||activity.type==='build'&&!activity.promptMeaning)?activity.model:null);
}
export function lightDisplayDetails(a,language){
 const spoken=lightSpokenText(a),answer=uniqueAnswerDetail(a.type==='build'?a.model:a.meaning,spoken);
 const note=uniqueAnswerDetail(a.question?.note||a.guidance,spoken,answer,a.model);
 const nativeAnswer=a.optionsNative||a.meaningNative||a.type==='build'||answer===a.model&&a.question&&!displayLanguageOptions(a.question,{language});
 return {spoken,answer,note,nativeAnswer};
}
