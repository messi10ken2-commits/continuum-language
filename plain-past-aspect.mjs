import {pastAspectLessons,pastAspectCheckpointQuestions} from './past-aspect-lessons.mjs';
const ids=new Set(pastAspectLessons.map(l=>l.id));
// New revisions practise sentences. Historical v9 questions remain unchanged.
export function everydayPastLesson(lesson){
 const questions=lesson.questions.map(question=>{
  const source=pastAspectLessons.find(l=>l.id===(question.sourceLesson||lesson.id));if(!source)return question;
  const pt=source.language==='pt',original=source.questions.findIndex(q=>q.prompt===question.prompt),checkpoint=pastAspectCheckpointQuestions(source.language).findIndex(q=>q.prompt===question.prompt);
  const reading=pt?'Eu lia quando ela chegou.':'Yo leía cuando ella llegó.',progressive=pt?'Eu estava lendo quando ela chegou.':'Yo estaba leyendo cuando ella llegó.';
  const choose=(body,options,note,kind='meaning')=>{const answer=question.answer;return {...question,prompt:(kind==='meaning'?'Choose the meaning.':'Choose a reply.')+'\n'+body,presentation:{instruction:kind==='meaning'?'Choose the meaning.':'Choose a reply.',body,learningText:true},context:undefined,displayContext:false,options:options.map((_,i)=>options[(i-answer+options.length)%options.length]),answer,optionsRole:kind==='meaning'?'meaning':'utterance',optionsLang:kind==='meaning'?'en-US':source.locale,note,promptTranslations:undefined};};
  const fill=(body,note,cue)=>({...question,prompt:'Complete the sentence.\n'+body,presentation:{instruction:'Complete the sentence.',body,learningText:true},context:undefined,displayContext:false,note,...(cue?{cue}:{}),promptTranslations:undefined});
  if(original>=0)switch(original){
   case 0:return choose(pt?'Eu comia comida japonesa quando era criança.':'Yo comía comida japonesa cuando era niño.',['I used to eat Japanese food when I was a child.','I ate Japanese food once yesterday.','I will eat Japanese food tomorrow.'],'This was something I often did as a child.');
   case 1:return choose(reading+'\n'+progressive,['I was reading when she arrived.','I finished reading before she arrived.','I will read after she arrives.'],'Both sentences can describe reading that was happening when she arrived.');
   case 2:return fill(pt?'Quando era criança, eu ____ aqui.':'Cuando era niño, yo ____ aquí.',pt?'Quando era criança, eu comia aqui.':'Cuando era niño, yo comía aquí.','comer');
   case 3:return fill(pt?'Às oito, eu ____ (estudar).':'A las ocho, yo ____ (estudiar).',pt?'Às oito, eu estava estudando.':'A las ocho, yo estaba estudiando.');
   case 4:return choose(pt?'Eu estava comendo quando você me ligou.':'Yo estaba comiendo cuando me llamaste.',['I was eating when you called me.','I finished eating before you called me.','I will eat after you call me.'],'The eating was happening when the call came.');
   case 5:return fill(pt?'Eu ____ quando ela chegou.':'Yo ____ cuando ella llegó.',pt?'Both lia and estava lendo fit here.':'Both leía and estaba leyendo fit here.',pt?'ler':'leer');
   case 6:return choose(pt?'Eu comi às oito.':'Yo comí a las ocho.',['I ate at eight.','I will eat at eight.','I used to eat here as a child.'],pt?'Eu comi às oito.':'Yo comí a las ocho.');
   case 7:return choose(pt?'O que ela estava fazendo às oito?':'¿Qué estaba haciendo ella a las ocho?',[pt?'Ela estava estudando.':'Ella estaba estudiando.',pt?'Ela está estudando agora.':'Ella está estudiando ahora.',pt?'Ela vai estudar amanhã.':'Ella va a estudiar mañana.'],pt?'Ela estava estudando às oito da noite.':'Ella estaba estudiando a las ocho de la noche.','reply');
   case 8:return fill(pt?'Nós ____ comendo.':'Nosotros ____ comiendo.',pt?'Nós estávamos comendo.':'Nosotros estábamos comiendo.');
   case 9:return fill(pt?'Eu estava ____ quando ela chegou.':'Yo estaba ____ cuando ella llegó.',progressive,pt?'ler':'leer');
   case 10:return fill(pt?'Eu estava ____ a porta.':'Yo estaba ____ la puerta.',pt?'Eu estava abrindo a porta.':'Yo estaba abriendo la puerta.','abrir');
   case 11:return choose(pt?'Eu morava perto da escola.':'Yo vivía cerca de la escuela.',['I used to live near the school.','I moved away from the school today.','I will live near the school.'],'This describes where I lived in the past.');
   case 12:return choose(pt?'O que você estava fazendo naquela semana?':'¿Qué estabas haciendo aquella semana?',[pt?'Eu estava trabalhando até tarde todos os dias.':'Yo estaba trabajando hasta tarde todos los días.',pt?'Eu vou trabalhar amanhã.':'Yo voy a trabajar mañana.',pt?'Eu estou trabalhando agora.':'Yo estoy trabajando ahora.'],'This describes work that kept happening during that week.','reply');
   case 13:return choose(pt?'O que você estava fazendo quando ela chegou?':'¿Qué estabas haciendo cuando ella llegó?',[pt?'Eu estava lendo.':'Yo estaba leyendo.',pt?'Eu estou lendo agora.':'Yo estoy leyendo ahora.',pt?'Eu vou ler amanhã.':'Yo voy a leer mañana.'],progressive,'reply');
  }
  switch(checkpoint){
   case 0:return choose(pt?'Todo verão, quando era criança, eu nadava no rio.':'Todos los veranos, cuando era niño, yo nadaba en el río.',['I used to swim in the river every summer as a child.','I swam in the river only once.','I will swim in the river next summer.'],'This was something I did every summer.');
   case 1:return fill(pt?'Às nove, nós ____ (cozinhar).':'A las nueve, nosotros ____ (cocinar).',pt?'Às nove, nós estávamos cozinhando.':'A las nueve, nosotros estábamos cocinando.');
   case 2:return fill(pt?'Eu ____ (escrever) quando meu amigo chegou.':'Yo ____ (escribir) cuando mi amigo llegó.',pt?'Both escrevia and estava escrevendo fit here.':'Both escribía and estaba escribiendo fit here.');
   case 3:return choose(pt?'Às sete, eu estava preparando o jantar.':'A las siete, yo estaba preparando la cena.',['I was preparing dinner at seven.','I finished preparing dinner before seven.','I will prepare dinner at seven.'],'At seven, the dinner preparation was still happening.');
  }
  return question;
 });
 if(!ids.has(lesson.id))return {...lesson,questions};
 const pt=lesson.language==='pt',source=pastAspectLessons.find(l=>l.id===lesson.id);
 const examples=source.breakdown.examples.map(([sentence],i)=>[sentence,['I used to eat Japanese food when I was a child.','I was reading when she arrived.','I was reading when she arrived.','I was eating when you called me.','I ate and then left.'][i]]);
 return {...lesson,questions,plainPastAspect:true,explanation:pt?'Eu comia can describe something you often did in the past. Eu estava comendo clearly says you were eating at that time. Sometimes both forms fit the same situation. Eu comi says that you ate. Practise these sentences in everyday situations.':'Yo comía can describe something you often did in the past. Yo estaba comiendo clearly says you were eating at that time. Sometimes both forms fit the same situation. Yo comí says that you ate. Practise these sentences in everyday situations.',breakdown:{...lesson.breakdown,examples,steps:[pt?'Eu comia aqui quando era criança. = I used to eat here as a child.':'Yo comía aquí cuando era niño. = I used to eat here as a child.',pt?'Eu estava comendo quando você me ligou. = I was eating when you called me.':'Yo estaba comiendo cuando me llamaste. = I was eating when you called me.',pt?'Eu lia quando ela chegou. / Eu estava lendo quando ela chegou. Both can mean: I was reading when she arrived.':'Yo leía cuando ella llegó. / Yo estaba leyendo cuando ella llegó. Both can mean: I was reading when she arrived.',pt?'Eu comi e depois saí. = I ate and then left.':'Yo comí y después salí. = I ate and then left.'],pitfall:'More than one form can fit the same situation. Check the whole sentence before changing it.'}};
}
