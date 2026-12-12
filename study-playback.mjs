// Detached Audio instances are not found by querySelector('audio'). Keep a
// tiny in-memory activity signal; no timer, heartbeat, identity or persistence.
const playing=new Set();
export function setStudyPlayback(owner,active){if(owner==null)return;if(active)playing.add(owner);else playing.delete(owner)}
export const studyPlaybackActive=()=>playing.size>0;

// A spoken example and a local lesson film share one listening channel.
// Keep the film's position so the learner can resume it explicitly.
let lessonFilm=null;
export function startLessonFilm(element){
 if(lessonFilm!==element)pauseLessonFilm();
 lessonFilm=element;
}
export function pauseLessonFilm(){
 const element=lessonFilm;
 lessonFilm=null;
 element?.pause();
}
export function releaseLessonFilm(element){
 if(element===lessonFilm)lessonFilm=null;
}
