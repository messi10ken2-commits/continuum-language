import {plainMeaning} from './plain-meanings.mjs';
import {displayLanguageOptions} from './answer-language.mjs';
import {plainImmersionQuestion} from './plain-immersion-questions.mjs';
import {tableAnnotation} from './table-audio.mjs';
import {languageInfo} from './languages.mjs';
import {authoredCurriculum} from './international-authored.mjs';

export const legacyPlainLessonSeed = lesson => 'v9-' + (lesson.exerciseVersion ? lesson.exerciseVersion + '-' : '');

export const plainLessonSeed = lesson => 'v10-' + (lesson.exerciseVersion ? lesson.exerciseVersion + '-' : '');

const sentenceHeaders = /^(Example|Statement|Negative|Question|Short answer|Result|Simple perfect|Continuous perfect)$/i;
const descriptionHeaders = /^(Meaning|Interpretation|Appropriate interpretation|Strength|Focus|Function|Purpose|Reason|Difference|Time|Time order|Reference|Limit|Status|Ending sound)$/i;
const instruction = {
 fill: 'Complete the sentence.',
 order: 'Put the words in order.',
 meaning: 'Choose the meaning.',
 listen: 'Listen and choose.',
 reply: 'Choose a reply.',
 correct: 'Choose the correct sentence.',
 change: 'Change the word or phrase.',
 dictation: 'Listen and write.'
};

function present(question, kind, text = '', extra = {}) {
 const {promptTranslations, presentation: previous, ...source} = question;
 const prompt = instruction[kind] + (text ? '\n' + text : '');
 return {...source, prompt, presentation: {instruction: instruction[kind], body: text, learningText: true}, ...extra};
}

function wordOrder(question, sentence, lesson) {
 const language = lesson.language || 'es';
 let tokens = ['ja', 'zh'].includes(language)
  ? [...new Intl.Segmenter(language, {granularity: 'word'}).segment(sentence)].map(part => part.segment).filter(Boolean)
  : sentence.split(/\s+/);
 if (sentence.length > 150) return null;
 if (tokens.length < 2 && ['ja','zh'].includes(language)) tokens = Array.from(sentence);
 if (tokens.length < 2) return present(question, 'dictation', '', {type: 'text', mode: 'recall', tokens: undefined, options: null, answer: sentence, accepted: [sentence], audio: sentence, audioSpeech: sentence, audioLocale: lesson.locale, note: sentence});
 const {options, optionsRole, mistakeFeedback, ...source} = question;
 return present(source, 'order', '', {
  type: 'text', mode: 'order', options: null, answer: sentence, accepted: [sentence],
  tokens: tokens.toReversed(), joiner: ['ja', 'zh'].includes(language) ? '' : ' ',
  optionsLang: lesson.locale || languageInfo(language).locale,
  startWord: tokens[0], note: sentence
 });
}

function tableQuestion(lesson, question) {
 const match = /^table:(\d+):(\d+):(\d+)$/.exec(question.coverage || '');
 if (!match) return null;
 const table = lesson.breakdown?.tables?.[Number(match[1])];
 const row = table?.rows?.[Number(match[2])];
 const column = Number(match[3]);
 if (!row) return null;
 const sentenceIndex = table.headers.findIndex((header, i) => sentenceHeaders.test(header) && row[i]?.length > 8 && row[i] !== '—');
 const sentence = row[sentenceIndex];
 const answer = question.type === 'text' ? question.answer : question.options?.[question.answer];
 // A table's descriptive column is reference material. Practise its actual
 // example instead of asking learners to match grammatical descriptions.
 if (descriptionHeaders.test(table.headers[column]) || tableAnnotation(answer) || /\s\+\s/.test(answer || '')) {
  const nativeColumn = table.headers.findIndex(header => /^(Wording|Expression|Past)$/.test(header));
  const model = sentence || (nativeColumn >= 0 ? row[nativeColumn] : null) || lesson.breakdown.examples?.[Number(match[2]) % lesson.breakdown.examples.length]?.[0];
  return model ? wordOrder(question, model, lesson) : null;
 }
 if (question.mode === 'order') return wordOrder(question, question.answer, lesson);
 if (sentence && answer && sentence !== answer && sentence.includes(answer)) {
  const base = table.headers[0] === 'Base' ? row[0] : lesson.id === 'en-a1-v2-lesson-5' && /^(do|does)$/i.test(answer) ? 'do' : undefined;
  const forms = [...new Set(table.rows.map(values => values[column]).filter(value => typeof value === 'string' && value !== '—' && !tableAnnotation(value) && !/[+→]/.test(value)))];
  // A bare gap can fit many verbs or tenses. Keep its source word and a
  // bounded set of the forms being practised, rather than a grammar riddle.
  const wordBank = [...new Set([answer, ...forms.filter(value => value.length < 65)])].sort();
  return present(question, 'fill', sentence.replace(answer, '____'), {
   context: undefined, displayContext: false,
   ...(base ? {wordToUse: base} : {}),
   ...(column !== sentenceIndex && wordBank.length > 1 ? {wordBank} : {}),
   ...(row[0] === 'negative' ? {cue: 'Say no.'} : {})
  });
 }
 if (question.type === 'text' && typeof answer === 'string') {
  const order = wordOrder(question, answer, lesson);
  if (order) return order;
  const references = row.filter((value, i) => i !== column && value !== '—' && !tableAnnotation(value) && !descriptionHeaders.test(table.headers[i]));
  const reference = references.find(value => !/[+→/]/.test(value)) || references[0];
  const label = {
   Past: 'Say it about the past.', 'Past negative': 'Say it did not happen.',
   Negative: 'Say no.', Polite: 'Say it politely.', Dictionary: 'Use the dictionary form.',
   Stem: 'Remove the ending.', Passive: 'Say what happened to someone.',
   Causative: 'Have someone do it.', 'Conversational form': 'Use the shorter spoken form.',
   'Full form': 'Use the full form.', 'With possibility': 'Say it may happen.',
   Positive: 'Say yes.', Nonpast: 'Talk about now or later.', 'Short answer': 'Give a short reply.'
  }[table.headers[column]] || table.headers[column];
  return present(question, 'change', (reference || row[0]) + ' → ____', {cue: label, context: undefined, displayContext: false});
 }
 return null;
}

function internationalQuestion(lesson, question) {
 const match = /^([a-z]+)-([abc][12])-v2-lesson-(\d+)$/.exec(lesson.id);
 if (!match || !question.id?.includes('-practice-')) return null;
 const row = authoredCurriculum[match[1]]?.[match[2].toUpperCase()]?.[Number(match[3]) - 1];
 if (!row) return null;
 const target = row.example.match(/\[([^\]]+)\]/)?.[1];
 const sentence = row.example.replace(/[\[\]]/g, '');
 if (question.id.endsWith('-meaning')) {
  return present(question, 'fill', row.example.replace(/\[[^\]]+\]/, '____'), {
   options: [target, ...row.distractors], answer: 0, optionsRole: 'utterance',
   optionsLang: lesson.locale, context: undefined, displayContext: false,
   audio: undefined, audioSpeech: undefined, note: sentence
  });
 }
 if (question.id.endsWith('-response')) return present(question, 'correct', '', {context: undefined, note: sentence});
 return null;
}

export function plainQuestion(lesson, question) {
 const connectorMeanings = {
  'Cause.': 'It was raining heavily, so we stayed at home.',
  'Contrast.': 'It was raining heavily, but we went out.',
  'Sequence.': 'We went out before it started raining.'
 };
 if (lesson.id === 'connectors' && question.options?.length === 3 && question.options.every(option => Object.hasOwn(connectorMeanings, option))) {
  return present(question, 'meaning', 'Llovía mucho. Sin embargo, salimos.', {
   options: question.options.map(option => connectorMeanings[option]), optionsRole: 'meaning', optionsLang: 'en-US'
  });
 }
 const table = tableQuestion(lesson, question);
 if (table) return table;
 const international = internationalQuestion(lesson, question);
 if (international) return international;
 if (question.mode === 'order' && question.type === 'text') return wordOrder(question, question.answer, lesson) || question;
 const prompt = question.prompt || '';
 // Keep the sentence and the necessary situation, omitting template machinery
 // and commentary that was previously presented as a sentence translation.
 const model = /^Complete the model with the lesson's wording\.\n([^\n]+)/.exec(prompt);
 if (model) return present(question, 'fill', model[1]);
 const express = /^Complete the sentence to express:\s*([^\n]+)\n([\s\S]+)$/.exec(prompt);
 if (express) return present(question, 'fill', express[2], {cue: express[1].replace(/[“”]/g, '')});
 const form = /^Choose the form that fits this meaning:\s*([\s\S]+)$/.exec(prompt);
 if (form) return present(question, 'fill', question.context || '', {cue: form[1], context: undefined, displayContext: false});
 const recall = /^Recall the (?:expression|word or phrase) taught in this lesson:\s*[“"]([^”"]+)[”"]/.exec(prompt);
 if (recall) {
  const entry = /^entry:(\d+):/.exec(question.coverage || '');
  const item = entry && (lesson.expressions || lesson.vocabulary)?.[Number(entry[1])];
  const answer = String(question.answer);
  if (item?.example?.includes(answer)) return present(question, 'fill', item.example.replace(answer, '____'), {audio: undefined, audioSpeech: undefined});
  return {...question, prompt: 'Write the word or phrase.\n' + recall[1], promptTranslations: undefined};
 }
 const meaning = /^What does this mean\?\s*([\s\S]+)$/.exec(prompt);
 if (meaning) return present(question, 'meaning', meaning[1], {optionsRole: question.optionsRole || 'meaning'});
 if (/^Choose the intended meaning in (?:this new )?context\.$/.test(prompt)) return present(question, 'meaning', question.context || '', {context: undefined, displayContext: false});
 if (/^Listen(?: again)?\. Which (?:sentence|word or phrase) did you hear\?$/.test(prompt)) return present(question, 'listen');
 if (/^Which model communicates this\?/.test(prompt)) {
  const meaning = prompt.replace(/^Which model communicates this\?\s*/, '').replace(/^[“"]|[”"]$/g, '');
  return present(question, question.audio || question.audioSpeech ? 'listen' : 'correct', '', {
   ...(meaning ? {meaningCue: plainMeaning(meaning)} : {}), context: undefined
  });
 }
 return question;
}

function clarifyGap(lesson, question, questions) {
 if (question.type !== 'text' || question.audio || question.audioSpeech || !question.presentation?.body?.includes('____')) return question;
 const match = /^entry:(\d+):/.exec(question.coverage || '');
 if (!match) return question;
 const item = (lesson.expressions || lesson.vocabulary)?.[Number(match[1])];
 if (!item?.meaning) return question;
 // Only offer the exact phrases needed by this lesson's gaps. This bounds
 // free-text recall without changing saved answers, accepted variants or IDs.
 const wordBank = [...new Set(questions.filter(q => q.type === 'text' && /^entry:\d+:/.test(q.coverage || '') && q.presentation?.body?.includes('____')).map(q => q.answer))].sort();
 const meaningCue = lesson.id === 'en-a1-v2-lesson-7' && Number(match[1]) === 3
  ? 'Milk in one paper carton.' : plainMeaning(item.meaning);
 return {...question, meaningCue, ...(wordBank.length > 1 ? {wordBank} : {}),
  ...(lesson.id === 'pt-b1-v2-lesson-9' ? {gapStart: String(question.answer).split(/\s+/)[0]} : {})};
}

export function plainLesson(lesson) {
 const questions = lesson.questions.map((question, index) => {
  const updated = plainQuestion(lesson, lesson.immersive ? plainImmersionQuestion(lesson, question, index) : question);
  return {...updated, ...(updated.cue ? {cue: plainMeaning(updated.cue)} : {}),
   ...(displayLanguageOptions(updated, lesson) ? {options: updated.options.map(plainMeaning)} : {})};
 });
 return {...lesson, questions: questions.map(question => clarifyGap(lesson, question, questions)), questionStyle: 'plain-v1'};
}
