// Presentation only: never changes question IDs, seeds, answers or grading.
const rules=[
 [/^Choose the form that fits this meaning:\s*/,'Choose the matching word or phrase.'],
 [/^Put the words in order to express:\s*/,'Put the words in order.'],
 [/^Complete this part of the lesson's comparison[.:]\s*/,'Complete the missing form.'],
 [/^Choose the interpretation in this comparison[.:]\s*/,'Choose the meaning.'],
 [/^Match this lesson entry to its meaning or use[.:]\s*/,'Choose the meaning or use.'],
 [/^Recall the expression taught in this lesson:\s*/,'Write the word or phrase.',"Use this lesson’s wording."],
 [/^Write the full sentence in polite Japanese\.\n/,'Write the full sentence in polite Japanese.'],
 [/^Complete the sentence\. Type only the missing word or phrase\.\n/,'Complete the sentence.'],
 [/^Use the information below to produce the requested form\. Type only that form, not its grammatical name\.\n/,'Complete the missing form.'],
 [/^Choose the interpretation supported by this expression\.\n/,'Choose the meaning.'],
 [/^Complete the model with the lesson's wording\.\n/,'Complete the model.',"Use this lesson’s wording."],
 [/^Complete the sentence to express:\s*/,'Complete the sentence.'],
 [/^Rebuild the model for:\s*/,'Put the words in order.'],
 [/^Recall the word or phrase taught in this lesson:\s*/,'Write the word or phrase.'],
 [/^What does this mean\?\s*/,'What does this mean?']
];
export function questionPromptSource(q){
 if(q.presentation)return q.presentation;
 for(const [pattern,instruction,hint] of rules){const match=pattern.exec(q.prompt||'');if(match&&q.prompt.slice(match[0].length).trim())return {instruction,hint,body:q.prompt.slice(match[0].length),learningText:instruction==='What does this mean?',translatedLines:match[0].endsWith('\n')};}
 // Separate a scenario instruction from its cloze, retaining both verbatim.
 // Only explicit Complete: tasks qualify; other colon-delimited tasks stay put.
 const cloze=q.type==='text'&&/^(.*?\bComplete(?: the sentence)?):\s*([^\n]*_{2,}[^\n]*)$/s.exec(q.prompt||'');
 if(cloze)return {instruction:'Complete the sentence.',context:cloze[1].replace(/\bComplete(?: the sentence)?$/,'').trim(),body:cloze[2],learningText:true};
 return null;
}

// A full model may be stored as context for listening or cloze exercises.
// Only authored visible contexts or the existing Exclusive Course contexts
// are shown as additional material.
export function visibleQuestionContext(question,showCourseContext=false){
 const context=question.context?.trim();
 return context&&(question.displayContext||showCourseContext)&&!question.prompt.includes(context)?context:null;
}


// Clarify the expected response without changing the prompt, answer or saved ID.
export function questionResponseFormat(question){
 const parts=questionPromptSource(question);
 return question.type==='text'&&question.mode!=='order'&&
  ['Complete the sentence.','Complete the model.','Complete the missing form.'].includes(parts?.instruction)&&
  /_{2,}|＿{2,}/u.test(parts.body||'')?'Write only the missing word or phrase.':null;
}
