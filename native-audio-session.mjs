// Serialize OS audio transitions; background music must never replace a live mic.
export function createNativeAudioSession({Native,isActive=()=>true,onPlaybackReady=()=>{}}){
 let chain=Promise.resolve(),captures=0,playbackWanted=false;
 const run=action=>{const task=chain.catch(()=>{}).then(action);chain=task;return task;};
 const preparePlayback=()=>{playbackWanted=true;return run(()=>{if(!captures&&isActive())return Native.preparePlayback();});};
 async function capture(getMedia,constraints){
  captures++;let released=false,stream;
  const release=()=>{if(released)return Promise.resolve();released=true;captures--;return run(async()=>{if(captures)return;await Native.releaseAudio();if(playbackWanted&&isActive()){await Native.preparePlayback();onPlaybackReady();}});};
  try{
   await run(()=>Native.prepareAudio());stream=await getMedia(constraints);const remaining=new Set(stream.getAudioTracks());
   if(!remaining.size)await release();
   for(const track of remaining){const ended=()=>{remaining.delete(track);if(!remaining.size)void release().catch(()=>{});},stop=track.stop.bind(track);track.stop=()=>{stop();ended();};track.addEventListener('ended',ended,{once:true});}
   return stream;
  }catch(error){stream?.getAudioTracks().forEach(track=>track.stop());await release().catch(()=>{});throw error;}
 }
 return {preparePlayback,capture};
}
