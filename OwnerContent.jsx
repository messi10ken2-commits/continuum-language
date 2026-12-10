import React,{useEffect,useState} from 'react';
import {opsRequest} from './ops-client.mjs';
import {t} from './interface-runtime.mjs';
export default function OwnerContent({page}){
 const [record,setRecord]=useState(null),[draft,setDraft]=useState(null),[reason,setReason]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const load=async()=>{const d=await opsRequest('/api/owner/documents'),r=d.documents.find(d=>d.page===page);setRecord(r);setDraft(r.draft);};
 useEffect(()=>{load().catch(e=>setError(e.message))},[page]);
 const save=async action=>{setBusy(true);setError('');setNotice('');try{await opsRequest('/api/owner/documents/'+page,'PUT',{action,revision:record.revision,document:draft,reason});await load();setNotice(action==='publish'?'Page published.':'Draft saved.');setReason('');}catch(e){setError(e.message)}finally{setBusy(false)}};
 const dirty=!!record&&JSON.stringify(draft)!==JSON.stringify(record.draft);
 return <section className="panel"><h2>{t(({terms:'Terms of Service',classPayments:'Class payment policy',privacy:'Privacy Policy',help:'Help',privacySettings:'Privacy Settings'})[page])}</h2><p>{t('Save a draft, review the preview, then publish it to update the live page.')}</p><p>{t('Published content is plain text. Keep policy statements consistent with the actual service and notify users of material changes.')}</p>{error&&<p role="alert">{t(error)}</p>}{notice&&<p role="status">{t(notice)}</p>}{record&&draft&&<>
 <p>{t('Published revision')} · {record.publishedRevision} · {record.publishedAt?new Date(record.publishedAt).toLocaleString():t('Original version')}</p>
 <form className="ops-document" onSubmit={e=>{e.preventDefault();save('save')}}>
 <label>{t('Title')}<input required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
 <label>{t('Page introduction')}<textarea required maxLength={3000} rows={4} value={draft.intro} onChange={e=>setDraft({...draft,intro:e.target.value})}/></label>
 {draft.sections.map(([heading,body],i)=><fieldset key={i}><label>{t('Section heading')}<input required maxLength={160} value={heading} onChange={e=>setDraft({...draft,sections:draft.sections.map((s,n)=>n===i?[e.target.value,s[1]]:s)})}/></label><label>{t('Section text')}<textarea required maxLength={10000} rows={6} value={body} onChange={e=>setDraft({...draft,sections:draft.sections.map((s,n)=>n===i?[s[0],e.target.value]:s)})}/></label><button type="button" className="text-button" disabled={busy} onClick={()=>setDraft({...draft,sections:draft.sections.filter((s,n)=>n!==i)})}>{t('Remove section')}</button></fieldset>)}
 <button type="button" className="outline-button" disabled={busy||draft.sections.length>=40} onClick={()=>setDraft({...draft,sections:[...draft.sections,['','']]})}>{t('Add section')}</button>
 <label>{t('Reason for change')}<input required minLength={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <div className="ops-actions"><button className="outline-button" disabled={busy}>{t('Save draft')}</button><button className="primary" type="button" disabled={busy||dirty||record.revision===0||reason.trim().length<3} onClick={()=>save('publish')}>{t('Publish saved draft')}</button><a href={page==='privacySettings'?'/privacy-settings':page==='classPayments'?'/class-payment-policy':'/'+page} target="_blank" rel="noopener noreferrer">{t('View live page')}</a></div>
 </form><details><summary>{t('Preview')}</summary><article className="public-document"><h2>{draft.title}</h2><p>{draft.intro}</p>{draft.sections.map(([heading,body],i)=><section key={i}><h3>{heading}</h3><p style={{whiteSpace:'pre-wrap'}}>{body}</p></section>)}</article></details>
 </>}</section>;
}
export function OwnerWorld(){
 const [data,setData]=useState(null),[error,setError]=useState('');useEffect(()=>{opsRequest('/api/owner/world').then(setData).catch(e=>setError(e.message))},[]);
 return <section className="panel"><h2>{t('Continuum World')}</h2>{error&&<p role="alert">{t(error)}</p>}{data&&<><div className="ops-status-row"><span>{t('Players')} · {data.profiles.players}</span><span>{t('NPC visits')} · {data.visits.total}</span><span>{t('Visits in the last 7 days')} · {data.visits.recent}</span><span>{t('NPC memories')} · {data.memories}</span></div><p>{t('The first city is available to everyone. The second city requires Premium and the preceding missions. Owner exploration remains available.')}</p><div className="ops-services">{data.worlds.map(w=><article className="panel" key={w.language}><h3>{w.language.toUpperCase()}</h3>{w.districts.map(d=><p key={d.id}>{t(d.title)} · {t(d.access==='all'?'All members':'Premium')}</p>)}<p>{t('Buildings')} · {w.places} · {t('Missions')} · {w.missions}</p><p>{t('Completed conversations')} · {data.events.find(e=>e.language===w.language)?.total||0}</p></article>)}</div></>}</section>;
}
export function OwnerPrivacy(){
 const [data,setData]=useState(null),[error,setError]=useState('');useEffect(()=>{opsRequest('/api/owner/privacy').then(setData).catch(e=>setError(e.message))},[]);
 return <section className="panel"><h2>{t('Privacy operations')}</h2>{error&&<p role="alert">{t(error)}</p>}<p>{t('These totals show current permissions. Only learners can enable their own optional sharing and memory choices.')}</p>{data&&<><p>{t('Learners')} · {data.sharing.learners}</p><p>{t('Self-study sharing enabled')} · {data.sharing.sharing}</p><p>{t('NPC memory enabled')} · {data.memory.enabled}</p><h3>{t('Optional AI pattern analysis')}</h3>{data.patterns.map(p=><p key={p.language}>{p.language} · {p.enabled}</p>)}</>}<a href="/privacy-settings" target="_blank" rel="noopener noreferrer">{t('Open Privacy Settings')}</a></section>;
}
