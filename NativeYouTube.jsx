import React,{useEffect,useRef} from 'react';
import {defaultAPIOrigin} from './native-policy.mjs';
import {stopSentenceAudio} from './SentenceAudio.jsx';
import {startLessonFilm,releaseLessonFilm} from './study-playback.mjs';
// The HTTPS document gives YouTube a real HTTP Referer in WKWebView.
export default function NativeYouTube({youtubeId,title,clip,autoPlay=false,replay=0,onError}){
 const frame=useRef(null);
 // Public, stateless player hosting is shared by staging and production apps.
 const origin=defaultAPIOrigin;
 const url=new URL('/youtube-player.html',origin);
 url.search=new URLSearchParams({id:youtubeId,title,start:String(clip?.start||0),...(clip?{end:String(clip.end)}:{}),autoplay:autoPlay?'1':'0'}).toString();
 useEffect(()=>{
  const owner={pause:()=>frame.current?.contentWindow?.postMessage({type:'continuum-player-pause'},origin)};
  const message=event=>{
   if(event.source!==frame.current?.contentWindow||event.origin!==origin)return;
   if(event.data?.type==='continuum-player-error')onError?.();
   if(event.data?.type==='continuum-player-playing'){stopSentenceAudio();startLessonFilm(owner)}
  };
  const pause=()=>{if(document.hidden)owner.pause()};
  window.addEventListener('message',message);document.addEventListener('visibilitychange',pause);
  return()=>{owner.pause();releaseLessonFilm(owner);window.removeEventListener('message',message);document.removeEventListener('visibilitychange',pause)};
 },[origin,youtubeId,clip?.start,clip?.end,replay]);
 return <iframe ref={frame} key={url.href+'-'+replay} className="conversation-embed" title={title} src={url.href} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={clip?{aspectRatio:'16 / 11'}:undefined}/>;
}
