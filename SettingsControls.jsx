import React,{useId} from 'react';
import {ChevronRight} from 'lucide-react';
import {t} from './interface-runtime.mjs';

// A single, full-width target. Icons and chevrons are decorative, never nested
// buttons; labels may wrap without truncating the action in another language.
export function SettingsAction({label,description,Icon,onClick,href,disabled=false,danger=false,value,children,...rest}){
 const Tag=href?'a':'button';
 return <Tag className={'settings-action'+(danger?' settings-action-danger':'')} {...(href?{href}:{type:'button',disabled,onClick})} {...rest}>
  {Icon&&<Icon size={20} aria-hidden="true"/>}<span className="settings-action-copy"><span>{t(label)}</span>{description&&<small>{t(description)}</small>}{children}</span>{value&&<span className="settings-action-value">{value}</span>}<ChevronRight className="settings-action-chevron" size={18} aria-hidden="true"/>
 </Tag>;
}
export function SettingsToggle({label,description,Icon,checked,onChange,disabled=false}){
 const id=useId();
 return <div className="settings-toggle-wrap"><label className="settings-toggle" htmlFor={id}>
  {Icon&&<Icon size={20} aria-hidden="true"/>}<span>{t(label)}</span><input id={id} className="settings-switch" type="checkbox" role="switch" aria-label={t(label)} aria-describedby={description?id+'-help':undefined} checked={!!checked} disabled={disabled} onChange={event=>onChange(event.target.checked)}/>
 </label>{description&&<p id={id+'-help'} className="settings-help">{t(description)}</p>}</div>;
}
