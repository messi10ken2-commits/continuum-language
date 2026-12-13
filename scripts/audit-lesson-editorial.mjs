// Full published-catalog sweep. Flags are review candidates, not a substitute
// for a language specialist judging every valid paraphrase or regional form.
import fs from 'node:fs';
import {authoredLessonCopy} from './audit-lesson-localization.mjs';
import {localizationLessons} from '../lesson-localization-catalog.mjs';
import {getLessonVariant,authoredTransferQuestions} from '../course.mjs';
import {qualityQuestionBank} from '../question-quality.mjs';
import {lightActivities,lightRoundCount} from '../light-learning-model.mjs';
import {premiumCourses} from '../premium-courses.mjs';
import {skillTasks} from '../skills-content.mjs';
import {premiumSkillTasks} from '../premium-skills.mjs';
import {assessmentItems} from '../assessment-bank.mjs';
import {plainLessonSeed} from '../plain-lesson-questions.mjs';
import {questionPromptSource,questionResponseFormat} from '../question-presentation.mjs';
import {translationSource} from '../localization-corpus.mjs';
const issues=[],seen=new Set(),counts={regularAndHistoricalLessons:localizationLessons.length,exclusiveCourses:premiumCourses.length,practiceTasks:skillTasks.length+premiumSkillTasks.length,assessmentForms:0,questions:0,lightActivities:0,shortenedInstructions:0,explicitGapResponseHints:0},byLanguage={};
const flag=(kind,location)=>issues.push({kind,location});
function question(q,location,language){
 const identity=JSON.stringify([location,q.prompt,q.context,q.options,q.answer]);if(seen.has(identity))return;seen.add(identity);counts.questions++;
 byLanguage[language]=(byLanguage[language]||0)+1;
 if(!q.prompt?.trim())flag('missing-prompt',location);
 if(q.options){
  const options=q.options.map(o=>String(o).normalize('NFKC').trim());
  if(new Set(options).size!==options.length)flag('duplicate-options',location);
  if(!Number.isInteger(q.answer)||!q.options[q.answer])flag('invalid-choice-answer',location);
 }
 const p=questionPromptSource(q);if(p&&!q.presentation&&p.instruction.length<q.prompt.length)counts.shortenedInstructions++;
 if(questionResponseFormat(q))counts.explicitGapResponseHints++;
}
for(const l of localizationLessons){
 const lang=l.language||'es',variants=[l];
 for(const seed of [plainLessonSeed(l)+'editorial-review',...Array.from({length:7},(_,i)=>'v'+(i+2)+'-editorial-review-12345')]){
  try{variants.push(getLessonVariant(l.id,seed))}catch{ /* historical-only catalog entries */ }
 }
 for(const v of variants)for(const q of v.questions||[])question(q,l.id,lang);
 for(const q of [...authoredTransferQuestions(l.id),...qualityQuestionBank(l)])question(q,l.id,lang);
 if(l.questions)for(let round=0;round<lightRoundCount(l);round++)for(const a of lightActivities(l,round)){
  counts.lightActivities++;
  if(!a.id||!a.type)flag('incomplete-light-activity',l.id);
 }
}
for(const c of premiumCourses)for(const q of c.questions)question({...q,options:q.options},'exclusive:'+c.id,c.language);
for(const task of [...skillTasks,...premiumSkillTasks])for(const q of task.questions||[])question(q,'practice:'+task.id,task.language||'es');
for(const language of ['es','en','pt','ja','zh','ko','fr','de','ar','it'])for(let form=0;form<4;form++){
 const items=assessmentItems(form,language+'-diagnostic-4');counts.assessmentForms++;
 for(const q of items)question(q,'assessment:'+language+':'+form,language);
}
const copy=authoredLessonCopy();
const missing=copy.rows.filter(r=>!translationSource(r.text,r.language));for(const r of missing)flag('unregistered-translation',r.locations[0]);
const report={counts:{...counts,uniqueExplanatoryStrings:copy.rows.length},questionCoverageByLanguage:byLanguage,issues};
const output=process.argv.find(a=>a.startsWith('--output='))?.slice(9);
if(output)fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(issues.length)process.exitCode=1;
