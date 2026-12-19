import {trialEnabled} from './ai-model-migration.mjs';
import {everydayPastLesson} from './plain-past-aspect.mjs';
import {internationalAnnouncements} from './continuum-world-international-experience.mjs';
import {worldRailAnnouncements} from './continuum-world-announcements.mjs';
import {lightAudioTargets} from './light-learning-model.mjs';
import {ordinaryLessonAudioTargets} from './lesson-audio-targets.mjs';
import {expandedExerciseBank} from './expanded-language-catalog.mjs';
import {idiomExercises} from './c1-idioms.mjs';
import {everydayQuestions} from './everyday-expressions.mjs';
import {qualityQuestions} from './question-quality.mjs';
import {bundledRecordingInfo,serveBundledRecording} from './bundled-audio.mjs';
import {publicHumanRecordings} from './bundled-human-public.mjs';
import {learningLanguageIds} from './languages.mjs';
import {wavHasSpeechSignal} from './speech-audio-quality.mjs';
import {appliedQuestionBank} from './applied-exercises.mjs';
import {practicalFormQuestions} from './practical-form-questions.mjs';
import practicalBank from './practical-exercises.json' with {type:'json'};
import nativeWordAudio from './native-words.json' with {type:'json'};
import {nativeWordEntry,nativeWordRecordings} from './native-word-map.mjs';
import nativeKanaAudio from './native-kana.json' with {type:'json'};
import {nativeKanaKey} from './native-kana-map.mjs';
import {lessonList} from './course.mjs';
import {skillTasks} from './skills-content.mjs';
import {assessmentItems,assessmentFormCount} from './assessment-bank.mjs';
import exerciseBank from './lesson-exercises.json' with {type:'json'};
import {speechParts,cleanSpeech,speechPronunciation} from './sentence-audio.mjs';
import {synthesizeSpeech,speechKey,speechLocales,speechVersion} from './speech-service.mjs';
// Only authored public curriculum may reach a paid speech provider. No arbitrary
// user text, private class notes, or learner recordings enter this endpoint.
const catalog=new Set();
function collect(value){
 if(typeof value==='string'){
  const text=cleanSpeech(value).normalize('NFC').trim();if(text.length&&text.length<=1800)catalog.add(text);
  for(const locale of speechLocales)for(const part of speechParts(value,'auto',locale)){const s=part.text.normalize('NFC').trim();if(s&&s.length<=1800)catalog.add(s);}
 }else if(Array.isArray(value))value.forEach(collect);else if(value&&typeof value==='object')Object.values(value).forEach(collect);
}
for(const row of lightAudioTargets(lessonList))if(row.text.length<=1800)catalog.add(row.text);
for(const lesson of lessonList)if(/^(es|pt)-a2-past-aspect-v1$/.test(lesson.id))collect(everydayPastLesson(lesson));
collect(worldRailAnnouncements);collect(internationalAnnouncements);collect(appliedQuestionBank);collect(practicalFormQuestions);collect(lessonList);collect(skillTasks);collect(exerciseBank);collect(practicalBank);
// The player exposes the complete versioned pools, not just each base lesson's
// initial questions. Include derived feedback forms as well as authored examples.
collect(expandedExerciseBank);collect(idiomExercises);
for(const lesson of lessonList){
 collect(everydayQuestions(lesson));
 for(const bank of [exerciseBank,practicalBank,expandedExerciseBank,idiomExercises])if(bank[lesson.id])collect(qualityQuestions(lesson,bank[lesson.id]));
}
// Register the actual rendered speech parts, including checkpoint transfer pools.
for(const row of ordinaryLessonAudioTargets())if(row.text.length<=1800)catalog.add(row.text);
for(const recording of [...nativeWordRecordings,...publicHumanRecordings])collect(recording.text);
for(const lang of learningLanguageIds)for(let form=0;form<assessmentFormCount;form++){
 for(const v of [1,2,3,4])try{collect(assessmentItems(form,lang+'-diagnostic-'+v));}catch{/* Unsupported historical form is not in the public catalog. */}
}
export const allowedSpeech=(text,locale)=>typeof text==='string'&&speechLocales.includes(locale)&&catalog.has(text.normalize('NFC').trim());
export async function migrateSpeech(pool){await pool.query(`CREATE TABLE IF NOT EXISTS speech_cache (cache_key text PRIMARY KEY, audio bytea NOT NULL, provider text NOT NULL, model text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()); ALTER TABLE speech_cache ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES users(id) ON DELETE CASCADE; CREATE TABLE IF NOT EXISTS speech_daily_budget (day date PRIMARY KEY, generated integer NOT NULL DEFAULT 0);`);}
const inFlight=new Map();let active=0;
export async function handleSpeech({route,req,res,pool,json,send,fail,limited,synthesize=synthesizeSpeech}){
 if(route!=='/api/speech')return false;
 if(req.method!=='POST')fail(405,'Use POST for speech');
 const data=await json(req),text=typeof data.text==='string'?data.text.normalize('NFC').trim():null,locale=data.locale;
 if(!allowedSpeech(text,locale))fail(400,'This text is not available as a studio recording.');
 return serveStudioSpeech({req,res,pool,text,locale,send,fail,limited,synthesize});
}
// Call only after the caller has authorized the exact server-owned text.
export async function serveStudioSpeech({req,res,pool,text,locale,send,fail,limited,synthesize=synthesizeSpeech,privateAudio=false,voiceProfile='default',validateAudio=true,ownerId=null,cacheGuard=null}){
 const cacheControl=privateAudio?'private, no-store':null;
 if(cacheGuard)await cacheGuard.read();
 if(typeof text!=='string'||!text.trim()||text.length>1800||!speechLocales.includes(locale))fail(400,'Invalid speech content');
 const word=voiceProfile==='default'?nativeWordEntry(text,locale):null;
 if(word){const bytes=Buffer.from(nativeWordAudio[word.key],'base64');res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':bytes.length,'Cache-Control':cacheControl||'public, max-age=86400','X-Audio-Source':'Human recording','X-Audio-Delivery':'bundled','X-Audio-Version':'native-words-v2'});res.end(bytes);return true;}
 const native=voiceProfile==='default'?nativeKanaKey(text,locale):null;
 if(native){const bytes=Buffer.from(nativeKanaAudio[native],'base64');res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':bytes.length,'Cache-Control':cacheControl||'public, max-age=86400','X-Audio-Source':'Human recording','X-Audio-Delivery':'bundled','X-Audio-Version':'native-kana-v1'});res.end(bytes);return true;}
 const bundledText=cleanSpeech(text),pronounced=speechPronunciation(bundledText,locale);
 // A previously bundled synthetic clock reading cannot mask the corrected input.
 const existingClip=pronounced!==bundledText?bundledRecordingInfo(bundledText,locale):null;
 if(voiceProfile==='default'&&(pronounced===bundledText||existingClip?.kind==='human'||existingClip?.modelText===pronounced)
  &&serveBundledRecording({res,text:bundledText,locale,privateAudio}))return true;
 if(ownerId&&!/^[a-f0-9-]{36}$/i.test(ownerId))fail(400,'Invalid audio owner');
 const key=speechKey(text,locale,voiceProfile,ownerId);const existing=await pool.query('SELECT audio,provider,model FROM speech_cache WHERE cache_key=$1',[key]);
 let result=existing.rows[0];if(result&&validateAudio&&!wavHasSpeechSignal(Buffer.from(result.audio)))result=null;const cached=!!result;
 if(!result){
  limited(req,'studio-speech',180);
  if(!inFlight.has(key)){
   if(active>=4)fail(429,'Studio voice is busy. Please retry in a moment.');
   const task=(async()=>{active++;try{
    const budget=await pool.query(`INSERT INTO speech_daily_budget(day,generated) VALUES(CURRENT_DATE,1) ON CONFLICT(day) DO UPDATE SET generated=speech_daily_budget.generated+1 WHERE speech_daily_budget.generated<$1 RETURNING generated`,[Number(process.env.TTS_DAILY_LIMIT)||1000]);
    if(!budget.rows.length)fail(429,'Today’s new-audio limit has been reached. Saved audio is still available.');
    const generated=await synthesize(text,locale,{voiceProfile});if(validateAudio&&!wavHasSpeechSignal(generated.audio))throw Object.assign(Error('Studio recording contained no audible speech. Please retry.'),{status:503});
    const save=c=>c.query('INSERT INTO speech_cache(cache_key,audio,provider,model,owner_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT(cache_key) DO UPDATE SET audio=EXCLUDED.audio,provider=EXCLUDED.provider,model=EXCLUDED.model,created_at=now()',[key,generated.audio,generated.provider,generated.model,ownerId]);
    if(cacheGuard)await cacheGuard.write(save);else await save(pool);
    // Bound persistent audio storage to the newest 256 MB. Evicted clips can be regenerated.
    await pool.query(`DELETE FROM speech_cache WHERE cache_key IN (SELECT cache_key FROM (SELECT cache_key,SUM(octet_length(audio)) OVER (ORDER BY created_at DESC,cache_key) AS bytes FROM speech_cache) ranked WHERE bytes>268435456)`);return generated;
   }finally{active--;}})();inFlight.set(key,task);
   task.finally(()=>inFlight.delete(key)).catch(()=>{});
  }
  try{result=await inFlight.get(key);}catch(e){if(e.status===503){send(res,503,{error:e.message,...(e.retryAfter?{retryAfter:e.retryAfter}:{})},e.retryAfter?{'Retry-After':String(e.retryAfter)}:{});return true;}throw e;}
 }
 if(cacheGuard)await cacheGuard.read();
 const bytes=Buffer.from(result.audio);res.writeHead(200,{'Content-Type':'audio/wav','Content-Length':bytes.length,'Cache-Control':cacheControl||'private, max-age=86400','X-Audio-Source':'AI-generated studio voice','X-Audio-Locale':locale,'X-Audio-Cache':cached?'hit':'miss','X-Audio-Version':speechVersion,...(trialEnabled()&&typeof result.provider==='string'&&typeof result.model==='string'?{'X-Studio-Provider':result.provider,'X-Studio-Model':result.model}:{})});res.end(bytes);return true;
}
