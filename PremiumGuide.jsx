import React,{useEffect,useState} from 'react';
import {MessageCircle,Target,ClipboardCheck,Ticket,Video,PawPrint,ShieldCheck,BookOpenCheck,ChevronRight} from 'lucide-react';
import {t,tf} from './interface-runtime.mjs';
export default function PremiumGuide({user,onAccount,compact=false,premium:initialPremium,courses,language='en',ticketProgrammeAvailable,showUpcomingTicket=false}){
 const [billing,setBilling]=useState(null);
 useEffect(()=>{
  if(!user||initialPremium!==undefined)return;
  let live=true;
  fetch('/api/billing',{credentials:'same-origin'}).then(r=>r.ok?r.json():null)
   .then(data=>{if(live)setBilling(data)}).catch(()=>{});
  return()=>{live=false};
 },[user?.id,initialPremium]);
 const premium=initialPremium??billing?.membership.premium;
 const courseCount=(courses??billing?.courses)?.filter(course=>course.language===language).length;
 const ticketsAvailable=ticketProgrammeAvailable??billing?.ticketProgrammeAvailable;
 const benefits=[
  [MessageCircle,'More room to speak','Longer AI conversations with up to 48 replies per session.'],
  [Target,'Practise for real life','Practise listening, writing and speaking for interviews, work, travel and life abroad.'],
  [ClipboardCheck,'Understand your next step','Get detailed skill feedback, corrections and personalised practice suggestions.'],
  [Video,'Exclusive courses','Explore regional varieties, idioms and academic language.'],
  [PawPrint,'Explore more cities','Visit the second city in each Continuum World language with Premium. The first city is free for everyone.'],
  [PawPrint,'More companions','Choose a capybara, guinea pig, quokka or panda as your learning companion.'],
  [BookOpenCheck,'Vocabulary and expression review','Revisit words and phrases from your lessons as they come up for review.'],
  ...(ticketsAvailable||showUpcomingTicket?[[Ticket,'Meet a teacher',showUpcomingTicket?'One introductory class ticket will be available after your first successful paid store subscription.':'One introductory class ticket after your first successful paid subscription.']]:[]),
  [ShieldCheck,'Learn without interruptions','No Continuum ads. YouTube may still show its own ads.']
 ];
 const renderBenefits=items=><div className="premium-guide-benefits">{items.map(([Icon,title,copy])=><article key={title}><Icon size={21} aria-hidden="true"/><div><h3>{t(title)}</h3><p>{Icon===Video&&courseCount>0&&<>{tf('{0} lessons in your learning language.',[courseCount])} </>}{t(copy)}</p></div></article>)}</div>;
 return <section className={'premium-guide panel '+(compact?'compact':'')}>
  <div className="premium-guide-hero">
   <img src="/companions-v2/capybara-head-happy.webp" alt="" width="56" height="56" loading="lazy"/>
   <div><span className="eyebrow">CONTINUUM</span><h2>{t('Premium')}</h2><p>{t(premium?'Make your Premium time count':'Make more room for real-life practice.')}</p></div>
   {onAccount&&<button className="outline-button premium-guide-action" onClick={onAccount}>{t(premium?'Manage membership':'Explore Premium')}<ChevronRight size={18} aria-hidden="true"/></button>}
  </div>
  {compact?<><ul className="premium-guide-highlights">{[benefits[0],benefits[4]].map(([Icon,title])=><li key={title}><Icon size={18} aria-hidden="true"/>{t(title)}</li>)}</ul><details className="premium-guide-details"><summary>{t('Premium benefits')}<ChevronRight size={18} aria-hidden="true"/></summary>{renderBenefits(benefits)}
   <p className="premium-guide-note"><strong>{t('Free')}</strong> · {t('Standard and Light lessons, Word Town and one AI conversation a day for up to seven minutes.')}</p>
  </details></>:<>{renderBenefits(benefits)}<p className="premium-guide-note"><strong>{t('Free')}</strong> · {t('Standard and Light lessons, Word Town and one AI conversation a day for up to seven minutes.')}</p></>}
  {ticketsAvailable&&<small className="premium-guide-ticket-note">{t('The introductory ticket is granted once, not on renewal. Participating teachers and duration limits apply. Tester invitations include a ticket only when specified.')}</small>}
 </section>;
}
