/* Public HTTPS player. No app cookies, credentials or account data are passed to YouTube. */
(()=>{
 const params=new URLSearchParams(location.search),id=params.get('id');
 const status=document.getElementById('status'),seek=document.getElementById('seek'),timeline=document.getElementById('timeline'),time=document.getElementById('time');
 if(!/^[A-Za-z0-9_-]{11}$/.test(id||'')){status.textContent='Invalid video';return}
 const start=Math.max(0,Number(params.get('start'))||0),rawEnd=Number(params.get('end')),end=Number.isFinite(rawEnd)&&rawEnd>start?rawEnd:null;
 const tell=type=>parent.postMessage({type},'capacitor://localhost');
 const iframe=document.createElement('iframe');
 iframe.title=params.get('title')||'Continuum lesson video';iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;
 iframe.src='https://www.youtube-nocookie.com/embed/'+id+'?'+new URLSearchParams({playsinline:'1',rel:'0',enablejsapi:'1',origin:location.origin,start:String(start),...(end?{end:String(end)}:{}),autoplay:params.get('autoplay')==='1'?'1':'0'});
 document.getElementById('video').replaceWith(iframe);
 let player,timer;
 if(end){timeline.hidden=false;seek.min=start;seek.max=end;seek.value=start}
 const format=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 window.onYouTubeIframeAPIReady=()=>{
  player=new YT.Player(iframe,{events:{
   onReady:()=>{seek.disabled=false;timer=setInterval(()=>{
    const value=player.getCurrentTime();if(!Number.isFinite(value))return;
    if(end){seek.value=Math.max(start,Math.min(end,value));time.textContent=format(value)+' / '+format(end);if(value>=end&&player.getPlayerState()===1)player.pauseVideo()}
   },250)},
   onStateChange:event=>{if(event.data===1)tell('continuum-player-playing')},
   onError:()=>{status.textContent='The video could not load. Open the original video from the lesson.';tell('continuum-player-error')},
   onAutoplayBlocked:()=>{status.textContent='Press play in the video to start this scene.'}
  }});
 };
 seek.addEventListener('input',()=>player?.seekTo(Number(seek.value),true));
 window.addEventListener('message',event=>{
  if(event.source===parent&&event.origin==='capacitor://localhost'&&event.data?.type==='continuum-player-pause')player?.pauseVideo();
 });
 window.addEventListener('pagehide',()=>{clearInterval(timer);player?.destroy()});
 const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{status.textContent='Use the video’s own playback controls.'};document.head.append(script);
})();
