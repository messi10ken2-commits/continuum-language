// The system LaunchScreen remains static. This overlay plays in the live,
// bundled WebView while React/session bootstrap continues underneath it.
const labels={
 en:['Skip','Play sound','Mute'],ja:['スキップ','音声をオン','ミュート'],
 es:['Saltar','Activar sonido','Silenciar'],pt:['Pular','Ativar som','Silenciar'],
 fr:['Passer','Activer le son','Couper le son'],ko:['건너뛰기','소리 켜기','음소거'],
 zh:['跳过','打开声音','静音'],ar:['تخطي','تشغيل الصوت','كتم الصوت'],
 ru:['Пропустить','Включить звук','Выключить звук'],id:['Lewati','Aktifkan suara','Bisukan'],
 de:['Überspringen','Ton einschalten','Stummschalten'],it:['Salta','Attiva audio','Disattiva audio']
};
const INTRO_LIMIT_MS=9000;
export function showLaunchIntro(src){
 const boot=document.getElementById('continuum-boot'),root=document.getElementById('root');
 // Do not hide the actual destination behind a promo when opening a reset link;
 // reduced-motion users keep the existing static, accessible loading surface.
 if(!boot||!root||document.hidden||location.pathname!=='/'||location.search
  ||matchMedia('(prefers-reduced-motion: reduce)').matches)return ()=>{};
 try{
  if(sessionStorage.getItem('continuumLaunchIntroPlayed'))return ()=>{};
  sessionStorage.setItem('continuumLaunchIntroPlayed','yes');
 }catch{}
 let locale='en';try{locale=localStorage.getItem('continuumInterfaceLanguage')||'en'}catch{}
 const [skipText,enableSound,muteSound]=labels[locale.split('-')[0]]||labels.en;
 const video=document.createElement('video'),controls=document.createElement('div');
 const skip=document.createElement('button'),sound=document.createElement('button');
 video.muted=true;video.defaultMuted=true;video.playsInline=true;
 video.preload='auto';video.setAttribute('aria-hidden','true');
 skip.type=sound.type='button';skip.textContent=skipText;sound.textContent=enableSound;
 controls.className='native-intro-controls';controls.hidden=true;controls.append(sound,skip);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let done=false;
 const finish=()=>{
  if(done)return;done=true;clearTimeout(deadline);
  document.removeEventListener('visibilitychange',onVisibility);
  window.removeEventListener('continuum-native-visibility',onNativeVisibility);
  window.removeEventListener('pagehide',finish);
  motion.removeEventListener('change',onMotion);
  video.pause();video.removeAttribute('src');video.load();
  controls.remove();video.remove();delete boot.dataset.intro;
  root.inert=false;
  if(boot.dataset.appRendered==='true')boot.remove();
 };
 const onVisibility=()=>{if(document.hidden)finish()};
 const onNativeVisibility=()=>{if(document.documentElement.classList.contains('native-inactive'))finish()};
 const onMotion=()=>{if(motion.matches)finish()};
 const deadline=setTimeout(finish,INTRO_LIMIT_MS);
 video.addEventListener('playing',()=>{if(!done){boot.dataset.intro='playing';controls.hidden=false;}},{once:true});
 video.addEventListener('ended',finish,{once:true});
 video.addEventListener('error',finish,{once:true});
 skip.addEventListener('click',finish);
 sound.addEventListener('click',()=>{
  video.muted=!video.muted;sound.textContent=video.muted?enableSound:muteSound;
  // Unmuting is a direct user gesture (required on some iOS configurations).
  if(video.paused&&!video.ended)video.play().catch(finish);
 });
 document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('continuum-native-visibility',onNativeVisibility);
 window.addEventListener('pagehide',finish,{once:true});
 motion.addEventListener('change',onMotion);
 boot.dataset.intro='starting';root.inert=true;boot.append(video,controls);
 video.src=src;video.play().catch(finish);
 return finish;
}
