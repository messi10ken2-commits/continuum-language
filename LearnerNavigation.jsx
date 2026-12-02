import {SettingsAction} from './SettingsControls.jsx';
import {HelpCircle} from 'lucide-react';
import React from 'react';
import {NotebookPen,Award,ChevronRight} from 'lucide-react';
import {t} from './interface-runtime.mjs';
export const learnerNavigation=['Overview','Learn','Practice Studio','My classes','Account'];
export function learnerPrimaryTab(tab){if(['Learning memory','Level test','Full report'].includes(tab))return 'Overview';if(['Support','Profile','Admin','Review teachers'].includes(tab))return 'Account';if(tab==='AI conversation')return 'Practice Studio';return tab;}
export function LearningShortcuts({onNavigate}){return <section className="learner-shortcuts" aria-label={t('Learning tools')}><button className="panel" onClick={()=>onNavigate('Learning memory')}><NotebookPen size={24}/><span><b>{t('Learning memory')}</b><small>{t('Review your learning history and recurring patterns.')}</small></span><ChevronRight size={18}/></button><button className="panel" onClick={()=>onNavigate('Level test')}><Award size={24}/><span><b>{t('Level test')}</b><small>{t('Check your level and see your skill report.')}</small></span><ChevronRight size={18}/></button></section>}
export function AccountSupport({onOpen,unread=0}){return <section className="account-support"><SettingsAction label="Open Support" description="Contact the Continuum team and check your replies." Icon={HelpCircle} onClick={onOpen} value={unread>0?<span className="support-unread">{unread}</span>:undefined}/></section>}
