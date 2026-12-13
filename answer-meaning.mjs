// Answer meanings have their own published-copy scope and never replace a
// listening transcript, the answer key, or the language in practice tiles.
export const answerMeaningScope=language=>'feedback:'+String(language||'').toLowerCase().split(/[-_]/)[0];
export const answerMeaningLanguage=scope=>scope?.startsWith('feedback:')?scope.slice(9):'';
const comparable=value=>typeof value==='string'?value.normalize('NFKC')
 .replace(/<\/?(?:b|i|strong|em|span|p)(?:\s[^<>]*)?>/gi,'')
 .replace(/&(nbsp|amp|quot|apos|#39);/gi,(_,entity)=>({nbsp:' ',amp:'&',quot:'"',apos:"'",'#39':"'"})[entity.toLowerCase()])
 .replace(/^[\s*_`"'“”‘’「『]+|[\s*_`"'“”‘’」』.!?。！？؟]+$/gu,'')
 .replace(/\s+/g,' ').trim():'';
export function isAnswerEcho(note,answer){
 const model=comparable(answer);
 return !!model&&comparable(note)===model;
}
export function questionAnswerMeaning(question,sourceLanguage){
 const answer=question?.type==='text'?question.answer:question?.options?.[question.answer];
 if(!isAnswerEcho(question?.note,answer))return null;
 return {text:answer.trim(),scope:answerMeaningScope(question.answerLocale||question.optionsLang||sourceLanguage)};
}
export function lightAnswerMeaning(activity,sourceLanguage,{nativeAnswer,spoken,answer}){
 // A listening-only answer in Light may have no note at all, so the transcript
 // would otherwise be the entire feedback. Leave authored explanations alone.
 const note=activity.question?.note||activity.guidance;
 const target=(activity.type==='build'||activity.type==='listen')?activity.model||spoken:answer;
 if(!target||(!nativeAnswer&&activity.type!=='listen')||note?.trim()&&!isAnswerEcho(note,target))return null;
 // An already-authored meaning shown as the answer needs no second translation.
 if(answer&&!isAnswerEcho(answer,target))return null;
 return {text:target.trim(),scope:answerMeaningScope(activity.question?.answerLocale||activity.locale||activity.audioLocale||sourceLanguage)};
}
const reviewed={
 'feedback:es':{
 'Estudio para viajar. Gracias por tu ayuda.':{
  ja:'旅行するために勉強しています。手伝ってくれてありがとう。',en:'I study so I can travel. Thanks for your help.',
  pt:'Estudo para viajar. Agradeço pela sua ajuda.',zh:'我为了旅行而学习。谢谢你的帮助。',fr:'J’étudie pour pouvoir voyager. Merci pour ton aide.',
  ko:'여행하려고 공부해요. 도와줘서 고마워요.',id:'Saya belajar agar bisa bepergian. Terima kasih atas bantuanmu.',
  ru:'Я учусь, чтобы путешествовать. Спасибо за помощь.',ar:'أدرس لكي أسافر. شكرًا لمساعدتك.'
 },
 'Voy a la biblioteca para estudiar.':{
  ja:'勉強するために図書館へ行きます。',en:'I’m going to the library to study.',
  pt:'Vou à biblioteca para estudar.',zh:'我去图书馆学习。',fr:'Je vais à la bibliothèque pour étudier.',
  ko:'공부하러 도서관에 가요.',id:'Saya pergi ke perpustakaan untuk belajar.',
  ru:'Я иду в библиотеку, чтобы позаниматься.',ar:'أذهب إلى المكتبة لأدرس.'
 },
 'El camino es más largo; sin embargo, es más seguro.':{
  en:'The route is longer, but it is safer.',ja:'その道は遠回りですが、より安全です。',
  pt:'O caminho é mais longo, mas é mais seguro.',zh:'这条路更远，但更安全。',
  fr:'Le trajet est plus long, mais il est plus sûr.',ko:'그 길은 더 멀지만 더 안전해요.',
  id:'Rutenya lebih jauh, tetapi lebih aman.',ru:'Этот путь длиннее, но безопаснее.',
  ar:'هذا الطريق أطول، ولكنه أكثر أمانًا.'
 }}
};
export const reviewedAnswerMeaning=(text,scope,locale)=>reviewed[scope]?.[text]?.[locale];
