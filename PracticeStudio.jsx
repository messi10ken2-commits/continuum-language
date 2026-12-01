import {prepareWorldAudio} from './continuum-world-audio.mjs';
import PracticeCompanion from './PracticeCompanion.jsx';
import {IllustratedStudioResume} from './IllustratedDesign.jsx';
import {lessonList} from './course.mjs';
import {useJourneyLayout,illustratedScene} from './JourneyLayout.jsx';
import {LessonImage} from './LessonMedia.jsx';
import {FeaturePaused} from './PlatformAccess.jsx';
import React,{lazy,Suspense,useState,useEffect,useLayoutEffect,useRef} from 'react';
import {worldAvailable,worldStorageKey} from './continuum-world-model.mjs';
import {revealPracticeSection} from './lesson-scroll.mjs';
import {MessageCircle,RotateCcw,Sparkles,Headphones,Mic,Users,LockKeyhole} from 'lucide-react';
import {t} from './interface-runtime.mjs';
import PremiumLessons from './PremiumLessons.jsx';
import SkillsWorkshop from './SkillsWorkshop.jsx';
import ReviewPool from './ReviewPool.jsx';
import {billingRequest} from './Membership.jsx';
import PremiumGuide from './PremiumGuide.jsx';
const ContinuumWorld=lazy(()=>import('./ContinuumWorld.jsx'));
export default function PracticeStudio({user,attempts=[],language,onSpeaking,onAccount,features={},onSupport,onPractice,onClasses}){
 const {layout}=useJourneyLayout();
 const worldEnabled=worldAvailable({user,language,layout,enabled:features.continuumWorldTokyoBeta===false?false:import.meta.env?.VITE_CONTINUUM_WORLD_TOKYO_BETA});
 const screen=useRef(null),opened=useRef(false);

 const [selectedView,setView]=useState(()=>{try{const key='continuumPracticeDestination:'+user?.id,value=sessionStorage.getItem(key);sessionStorage.removeItem(key);return value==='review'?'review':'home'}catch{return 'home'}}),[level,setLevel]=useState(()=>{try{return localStorage.getItem('continuumCourseLevel'+(language==='es'?'':':'+language))||'A1'}catch{return 'A1'}});
 const view=selectedView==='world'&&!worldEnabled?'home':selectedView;
 useLayoutEffect(()=>{if(opened.current){revealPracticeSection(screen.current)}opened.current=true},[view]);
 const [premium,setPremium]=useState(null);
 useEffect(()=>{
  let active=true;
  billingRequest().then(({membership})=>{if(active)setPremium(membership.premium)}).catch(()=>{if(active)setPremium(false)});
  return()=>{active=false};
 },[user?.id]);
 useEffect(()=>{if(selectedView==='world'&&!worldEnabled)setView('home')},[selectedView,worldEnabled]);
 const blocked=id=>features[{conversation:'aiConversation',review:'review',courses:'exclusiveCourses',focus:'focusedPractice',pronunciation:'selfStudy'}[id]]===false;
 const choices=[['conversation','AI conversation','Keep a natural conversation going and review your performance.',MessageCircle],['review','Vocabulary review','Revisit the words and expressions you missed.',RotateCcw],['courses','Exclusive courses','Explore practical situations with richer language and mixed exercises.',Sparkles],['focus','Focused practice','Train listening, writing or speaking for a specific situation.',Headphones]];
 const menu=[choices[0],['pronunciation','Pronunciation','Listen, record and compare.',Mic],choices[1],choices[3],['classes','From your classes','Assignments and teacher-guided practice.',Users],choices[2]];
 if(worldEnabled)menu.push(['world','Continuum World',language==='ja'?'Walk through Tokyo with your companion.':'Explore a city with your companion.',Sparkles]);
 const open=id=>{if(id==='world'){prepareWorldAudio(worldStorageKey(user.id,language));void import('./continuum-world-engine.mjs').catch(()=>{});}if(blocked(id)){setView(id);return}if(id==='conversation')return onSpeaking();if(id==='classes')return onClasses?.();if(id==='pronunciation'){const lessons=lessonList.filter(l=>(l.language||'es')===language&&l.skill==='Pronunciation');const lesson=lessons.find(l=>l.level===level)||lessons[0];if(lesson)return onPractice?.(lesson.id);return}setView(id)};
 if(view==='world'&&worldEnabled)return <Suspense fallback={<p role="status">{t(language==='ja'?'Loading Tokyo…':'Loading the World…')}</p>}><ContinuumWorld key={language} language={language} user={user} onBack={()=>setView('home')}/></Suspense>;
 return <div className="practice-studio" data-view={view} ref={screen} tabIndex={-1}>{view==='home'&&<><span className="eyebrow">CONTINUUM</span><h1>{t('Practice Studio')}</h1><p>{t('Choose how to put your language into practice. Your main course stays in Learn.')}</p>{layout==='illustrated'&&<IllustratedStudioResume user={user} language={language} attempts={attempts} onPractice={onPractice}/>}<div className="studio-menu">{menu.map(([id,title,description,Icon])=><div className={'studio-choice studio-'+id} key={id}><button type="button" className="studio-choice-open" aria-label={t(title)} aria-pressed={view===id} onClick={()=>open(id)}/>{layout==='illustrated'?<img className="studio-card-photo" src={illustratedScene(language,id)} alt="" width={640} height={360} loading="lazy"/>:<LessonImage lesson={{language,id:'studio-'+id,title:({conversation:'Café conversation',review:'Book review',courses:'Academic library',focus:'Work and study'})[id]}} className="studio-card-photo"/>}{layout==='illustrated'&&id==='conversation'&&<PracticeCompanion user={user} language={language}/>}<div className="studio-choice-copy"><div className="studio-choice-heading"><Icon size={24}/><strong>{t(layout==='illustrated'?({review:'Vocabulary & expressions',focus:'Listening & video'})[id]||title:title)}</strong></div><span className="studio-choice-description">{t(description)}</span>{id==='review'&&premium!==true&&<span className="studio-choice-premium"><LockKeyhole size={16} aria-hidden="true"/> {t('Premium')}</span>}</div>{<div className="illustrated-card-action">{t(({conversation:'Start talking',pronunciation:'Practise',review:'Review',focus:'Watch',classes:'Assignments',courses:'Explore',world:language==='ja'?'Explore Tokyo':'Explore the city'})[id])} →</div>}</div>)}</div>{layout==='illustrated'&&<aside className="panel illustrated-practice-encouragement"><strong>{t('A little further each day')}</strong><p>{t('Consistent practice builds real progress over time.')}</p></aside>}</>}{view!=='home'&&blocked(view)?<><button className="back" onClick={()=>setView('home')}>{t('Back to Practice Studio')}</button><FeaturePaused onSupport={onSupport}/></>:view==='home'?<PremiumGuide user={user} language={language} onAccount={onAccount}/>:<><button className="back" onClick={()=>setView('home')}>{t('Back to Practice Studio')}</button>{view==='focus'&&layout==='illustrated'&&<button className="outline-button" onClick={()=>setView('courses')}>{t('Listening & video')} · {t('Exclusive courses')} →</button>}{view==='review'?(premium===true?<ReviewPool user={user} language={language} onBack={()=>setView('home')}/>:<section className="panel"><h2>{t('Vocabulary and expression review')}</h2><p>{t('Vocabulary and expression review requires Premium.')}</p><button className="primary" onClick={onAccount}>{t('Explore Premium')}</button></section>):view==='courses'?<PremiumLessons user={user} language={language} showLocked onAccount={onAccount}/>:<><label className="studio-level">{t('Practice level')}<select aria-label={t('Practice level')} value={level} onChange={e=>setLevel(e.target.value)}>{['A1','A2','B1','B2','C1'].map(l=><option key={l}>{l}</option>)}</select></label><SkillsWorkshop level={level} language={language} user={user}/></>}</>}</div>;
}
