import {plainMeaning} from './plain-meanings.mjs';
import {expandedExercises, hasExpandedExercises} from './exercise-variants.mjs';
import {displayLanguageOptions} from './answer-language.mjs';
import {languageInfo} from './languages.mjs';
import {plainLesson} from './plain-lesson-questions.mjs';
import {isInstructionalExample} from './lesson-copy-roles.mjs';

export function plainLightActivities(lesson,{avoidEquivalentMeanings=false}={}) {
 const locale = lesson.locale || languageInfo(lesson.language || 'es').locale;
 const current = plainLesson(hasExpandedExercises(lesson.id) ? expandedExercises(lesson, 'v8-plain-light-123456789') : lesson);
 const candidates = [], models = new Map();
 const addModel = (model, meaning = '', extra = {}) => {
  if (typeof model !== 'string' || !model.trim() || /_{2,}|https?:/.test(model)) return;
  const text = model.trim();
  if (!models.has(text)) models.set(text, {model: text, meaning: extra.meaningNative ? meaning : plainMeaning(meaning), locale, ...extra});
 };
 // Grammar annotations are not sentence translations. The six newer course
 // packs explicitly author translations beside every model.
 const translatedExamples = lesson.curriculumVersion === 3 || lesson.plainPastAspect;
 for (const [model, meaning] of lesson.breakdown?.examples || []) addModel(model, translatedExamples ? meaning : '');
 for (const item of [...(lesson.vocabulary || []), ...(lesson.expressions || [])]) {
  const translated = lesson.curriculumVersion !== 2 || ['Vocabulary', 'Expressions'].includes(lesson.skill);
  addModel(item.example || item.phrase || item.term, translated ? item.translation || '' : '');
 }
 for (const item of lesson.characters || []) addModel(item.glyph, item.meaning || item.reading || '', {
  audio: item.audio || (lesson.language === 'ja' ? item.glyph : item.meaning ? item.reading : item.glyph) || item.glyph,
  meaningNative: !item.meaning || lesson.language === 'ko' && /^[\u3130-\u318f\u1100-\u11ff\s+]+$/u.test(item.meaning || '')
 });
 if (!isInstructionalExample(lesson)) addModel(lesson.example);
 const baseQuestions = plainLesson(lesson).questions.filter(question => question.id?.includes('-practice-'));
 for (const question of [...baseQuestions, ...current.questions]) {
  if (question.options?.length > 1 && Number.isInteger(question.answer)) {
   candidates.push({type: lesson.conversation ? 'video' : 'context', question,
    model: question.options[question.answer], meaning: question.options[question.answer],
    options: [...question.options], optionsNative: !displayLanguageOptions(question, lesson),
    locale: question.optionsLang || locale, audio: question.audioSpeech || question.audio,
    audioLocale: question.audioLocale || locale, source: 'question'});
  }
  if (question.mode === 'order' && question.tokens?.length > 1 && question.tokens.length <= 20) {
   candidates.push({type: 'build', model: question.answer, meaning: '', question: {...question, presentation: {instruction: 'Put the words in order.', body: '', learningText: true}},
    tokens: [...question.tokens], joiner: question.joiner, locale, source: 'model', audio: question.answer});
  }
  if (!displayLanguageOptions(question, lesson) && question.options?.[question.answer]?.length > 6) addModel(question.options[question.answer]);
  if (question.audio && question.audioLocale?.split('-')[0] === (lesson.language || 'es')) addModel(question.audioSpeech || question.audio);
 }
 if (lesson.conversation && candidates.length < 5) {
  for (const question of current.questions) {
   if (!question.options?.length) continue;
   candidates.push({type: 'video-confirm', question, statement: question.options[question.answer],
    statementNative: !displayLanguageOptions(question, lesson), optionsNative: false,
    options: ['Fits the recording', 'Does not fit the recording'], meaning: 'Fits the recording',
    model: question.options[question.answer], locale, source: 'question'});
  }
 }
 const pairs = [...models.values()];
 for (const pair of pairs) {
  const others = pairs.filter(other => other.model !== pair.model);
  if (others.length) candidates.push({...pair, type: 'listen', meaning: pair.model,
   options: [pair.model, ...others.slice(0, 2).map(other => other.model)], optionsNative: true, audio: pair.audio || pair.model, source: 'model'});
  const translated = others.filter(other => other.meaning && other.meaning !== pair.meaning);
  if (pair.meaning && translated.length) {
   candidates.push({...pair, type: 'meaning', options: [pair.meaning, ...translated.slice(0, 2).map(other => other.meaning)], source: 'model'});
   const translationOthers=avoidEquivalentMeanings?others.filter(other=>other.meaning!==pair.meaning):others;
   if(translationOthers.length)candidates.push({...pair, type: 'translate', promptMeaning: pair.meaning, meaning: pair.model,
    options: [pair.model, ...translationOthers.slice(0, 2).map(other => other.model)], optionsNative: true, source: 'model'});
  }
  const tokens = ['ja', 'zh'].includes(lesson.language)
   ? [...new Intl.Segmenter(lesson.language, {granularity: 'word'}).segment(pair.model)].map(part => part.segment).filter(Boolean)
   : pair.model.split(/\s+/);
  if (tokens.length > 1 && tokens.length <= 20) candidates.push({...pair, type: 'build', audio: pair.audio || pair.model,
   tokens: tokens.toReversed(), joiner: ['ja', 'zh'].includes(lesson.language) ? '' : ' ', source: 'model'});
 }
 const selected = [], used = new Map(), formats = new Map(), seen = new Set();
 const targetFor = activity => activity.question?.presentation?.body?.includes('____')
  ? activity.question.presentation.body.replace('____', activity.meaning)
  : activity.audio || activity.model;
 while (selected.length < 6) {
  const available = candidates.filter(candidate => {
   const target = targetFor(candidate);
   const key = candidate.type + '\0' + (candidate.question?.prompt || candidate.model);
   return !seen.has(key) && (used.get(target) || 0) < 2;
  });
  available.sort((a, b) => (used.get(targetFor(a)) || 0) - (used.get(targetFor(b)) || 0)
   || (formats.get(a.type) || 0) - (formats.get(b.type) || 0));
  const activity = available[0];
  if (!activity) break;
  seen.add(activity.type + '\0' + (activity.question?.prompt || activity.model));
  const target = targetFor(activity);
  used.set(target, (used.get(target) || 0) + 1);
  formats.set(activity.type, (formats.get(activity.type) || 0) + 1);
  const item = {...activity, id: lesson.id + '-plain-light-' + selected.length};
  if (item.options) {
   item.options = [...new Set(item.options)];
   const offset = (selected.length + 1) % item.options.length;
   item.options = [...item.options.slice(offset), ...item.options.slice(0, offset)];
  }
  selected.push(item);
 }
 return selected;
}
