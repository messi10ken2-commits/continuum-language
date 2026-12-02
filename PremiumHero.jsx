import React from 'react';
import {t} from './interface-runtime.mjs';

// Shared by the Studio invitation and the Account offer. Decorative layers never
// cover copy or receive input; all copy stays real, localizable HTML.
export default function PremiumHero({active=false,detail=false,children}){
 const Heading=detail?'h3':'h2';
 return <div className={'premium-celebration '+(detail?'premium-celebration-detail':'premium-celebration-invite')}>
  <div className="premium-celebration-sparkles" aria-hidden="true"><i/><i/><i/><i/><i/></div>
  <span className="premium-celebration-brand">CONTINUUM PREMIUM</span>
  <div className="premium-celebration-content">
   <div className="premium-celebration-copy"><Heading>{detail?t('Premium'):t(active?'Make your Premium time count':'Speak more. Explore further.')}</Heading><p>{t(detail?'Let your words take you further.':'Make more room for real-life practice.')}</p></div>
   <img className="premium-celebration-companion" src="/companions-v2/capybara-head-happy.webp" alt="" width="144" height="144" loading="lazy"/>
  </div>
  {children&&<div className="premium-celebration-footer">{children}</div>}
 </div>;
}
