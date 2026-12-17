// Original Foley. All PCM is made locally on demand from noise, resonators and
// damped partials. One mono buffer per timbre per context, never per actor.
// Independent loop periods and a short power crossfade hide the seams.
export const FOLEY_HZ=16000;
const loops={air:5.71,murmur:6.31,lapping:4.29,rain:3.83,motor:1.71,tram:2.21};
const hits={signal:.43,tramBell:1.42,brake:.83,horn:.65,toll:3.45,grill:1.86,
  ceramic:.85,glass:1.1,steam:1.36,crate:.81,paper:.72,bird:1.21,foot:.25,splash:.28,wood:.25};
const rate=FOLEY_HZ,tau=Math.PI*2;
export function foleyBuffer(context,kind) {
  const loop=Object.hasOwn(loops,kind);
  const seconds=loop?loops[kind]:hits[kind],length=Math.round(rate*seconds);
  const overlap=loop?1600:0;
  const y=new Float32Array(length+overlap),duration=y.length/rate;
  let seed=4867+length;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Diffuse noise between two rolloffs. Envelope attack and release overlap
  // for brief grains: heel strikes, rain on glass, paper or cooking oil.
  function noise(at,d,level,lo,hi,a=.01,r=.09){
    const i0=Math.round(at*rate),n=Math.min(Math.round(d*rate),y.length-i0);
    const l=1-Math.exp(-tau*lo/rate),h=1-Math.exp(-tau*hi/rate);
    let bottom=0,top=0;
    for(let i=0;i<n;i++){
      const q=rand()-.5;
      bottom+=(q-bottom)*l;top+=(q-top)*h;
      y[i+i0]+=level*(top-bottom)*Math.min(1,i/(rate*a),(n-i)/(rate*r));
    }
  }
  // Frequency sweeps and inharmonic modes for a struck material. Frequency
  // modulation is in radians; phase stays continuous through pitch changes.
  function tone(at,d,level,hz,end=hz,decay=3,a=.004,fm=0){
    const i0=Math.round(at*rate),n=Math.min(Math.round(d*rate),y.length-i0);
    const factor=Math.exp(-decay/(d*rate));
    let phase=0;
    for(let i=0;i<n;i++){
      phase+=tau/rate*(hz+(end-hz)*i/n);
      y[i+i0]+=Math.sin(phase+(fm?fm*Math.sin(i*.00235):0))*level*Math.min(1,i/(rate*a),(n-i)/140);
      level*=factor;
    }
  }
  function strike(at,d,hz,level,partials){
    noise(at,.019,level*.84,380,5900,.001,.018);
    partials.forEach((k,i)=>tone(at,d,level/(1+i*.64),hz*k,hz*k,4+i,.002));
  }
  switch(kind){
    case 'air':
      noise(0,duration,2.3,44,207);
      noise(0,duration,.36,235,1270);
      for(let j=0;j<6;j++){
        const t=rand()*duration,f=99+rand()*97;
        noise(t,1.91,.53,124,945,.74,1.2);
        tone(t,2.3,.047,f,f*.83,1.5,.9,.21);
      }
      break;
    case 'motor':
    case 'tram':{
      const tram=kind==='tram';
      noise(0,duration,1.03,45,415);
      noise(0,duration,.32,345,2120);
      const base=tram?128:68;
      for(const n of [1,2,3,4,5,9])tone(0,duration,.186/n,base*n,base*n-.25,.025,.005,.22*n);
      if(tram)tone(0,duration,.059,760,747,.13,.03,.67);
      if(tram)for(let t=.08;t<duration;t+=.81){
        strike(t,.16,232,.37,[1,2.7,5.13]);strike(t+.17,.09,318,.31,[1,3.42]);
      }
      break;
    }
    case 'murmur':
      // Overlapping, wordless formant grains. The diffuse component has
      // different centres and syllabic envelopes, not sampled speech or TTS.
      noise(0,duration,.27,137,1046);
      for(let j=0;j<174;j++){
        const t=rand()*duration,d=.11+rand()*.36,f=104+rand()*129;
        const a=2*.975*Math.cos(tau*(344+rand()*434)/rate);
        const b=2*.949*Math.cos(tau*(920+rand()*1100)/rate);
        const s=Math.round(t*rate),n=Math.min(Math.round(d*rate),y.length-s);
        const drift=(rand()-.54)*.55/n;
        let u=0,v=0,w=0,q=0,phase=0;
        for(let i=0;i<n;i++){
          phase+=f*(1+drift*i)/rate;
          const excitation=(phase>1?1:0)-f/rate+(rand()-.5)*.34;
          if(phase>1)phase--;
          const low=excitation+a*u-.975*.975*v,high=excitation+b*w-.949*.949*q;
          v=u;u=low;q=w;w=high;
          y[s+i]+=(low*.019+high*.04)*Math.min(1,i/(n*.28),(n-i)/(n*.51));
        }
      }
      break;
    case 'lapping':
      noise(0,duration,.84,105,485);
      for(let j=0;j<9;j++)noise(rand()*duration,.71+rand()*.62,.91,157,1240,.39,.66);
      for(let j=0;j<53;j++)noise(rand()*duration,.067+rand()*.15,rand()*.88,368,2420,.014,.131);
      for(let j=0;j<154;j++){
        const f=390+rand()*1340;
        tone(rand()*duration,.018+rand()*.045,rand()*.29,f,f*1.12,3.8,.0015);
      }
      break;
    case 'rain':
    case 'grill':
      noise(0,duration,.7,kind==='rain'?240:1700,kind==='rain'?2400:4900,.04,.071);
      for(let j=0;j<duration*157;j++)noise(rand()*duration,.007+rand()*.03,rand()*(kind==='rain'?1:2.1),680,4600,.0012,.027);
      if(kind==='grill')strike(.13,.28,941,.63,[1,1.39,3.74]);
      break;
    case 'toll':
      strike(.014,3.38,314,1,[1,.49,1.011,1.48,2.04,2.63,3.14,4.39]);
      tone(.028,3.34,.52,319,318.71,3.1,.027,.41);
      break;
    case 'tramBell':
      for(const t of [.01,.295])strike(t,1.05,832,1,[1,1.93,2.61,3.91,5.42]);
      break;
    case 'brake':
      noise(.015,.54,1.45,260,3100,.029,.43);
      noise(.23,.51,.72,450,4800,.04,.3);
      strike(.041,.16,175,.38,[1,1.42,3]);
      break;
    case 'horn':
      for(const t of [.01,.26])for(const n of [1,2,3,4])for(const hz of [403,504]){
        tone(t,t<.1?.12:.25,.35/n,hz*n*.993,hz*n*1.002,.27,.017,.38*n);
      }
      break;
    case 'ceramic':
    case 'glass':
      for(const [t,f,l] of [[.01,1,.67],[.082,1.037,.36],[.37,.93,.47],[.45,.92,.29]]){
        if(kind==='glass')strike(t,.61,f*1480,l,[1,1.611,2.493,3.334]);
        else strike(t,.26,f*924,l,[1,2.268,3.184,4.53]);
      }
      break;
    case 'steam':
      noise(.09,1.09,1.52,620,4370,.08,.4);
      noise(.32,1,.82,225,1539,.18,.14);
      tone(.23,.97,.09,680,435,.46,.18,5);
      strike(.016,.14,740,.47,[1,2.83]);
      break;
    case 'crate':
      noise(.014,.42,1.13,146,2480,.25,.11);
      for(const t of [.32,.36,.52,.64]){
        noise(t,.093,1.85,83,1100,.003,.091);
        strike(t,.096,143+rand()*35,.41,[1,1.64,3.46]);
      }
      break;
    case 'paper':
      noise(.013,.43,1,850,5200,.26,.13);
      noise(.22,.39,.86,230,2370,.14,.21);
      noise(.46,.08,.64,490,3500,.002,.06);
      break;
    case 'bird':
      for(const [t,f,f2,d] of [[.01,1630,2190,.11],[.19,1910,1410,.18],[.47,1370,2280,.19],[.68,2250,1310,.25]]){
        tone(t,d,.42,f,f2,.54,.024,1.3);
        tone(t,d,.091,f*2,f2*2,.84,.023,1.2);
      }
      break;
    case 'signal':
      tone(.02,.117,.57,2150,1450,.78,.009);
      tone(.151,.134,.37,1800,980,1.27,.009);
      break;
    case 'wood':
    case 'foot':
    case 'splash':
      for(const [t,l] of [[.003,1],[.104,.53]]){
        noise(t,.099,l*2.55,28,274,.005,.087);
        tone(t,.096,l*.32,127,65,3.3,.003);
        noise(t,.14,l*.52,490,2650,.013,.12);
        for(let j=0;j<8;j++)noise(t+rand()*.068,.023,l*.56,385,2200,.002,.023);
        if(kind==='wood')strike(t,.135,161,l*.39,[1,2.41,4.5]);
        if(kind==='splash')for(let j=0;j<16;j++)noise(t+rand()*.121,.034,l*1.4,1210,4710,.002,.03);
      }
      break;
  }
  // A few short, diffuse first reflections soften close impacts.
  if(!loop)for(const ms of [17,29,54,97]){
    const delay=ms*rate/1000;
    let damp=0;
    for(let i=delay;i<length;i++){
      damp+=.43*(y[i-delay]-damp);
      y[i]+=.148*damp*Math.min(1,(length-i)/500);
    }
  }
  // Start after the leading handle. Its continuation crossfades with the
  // trailing handle so the wrap is continuous without a periodic fade-out.
  const audio=context.createBuffer(1,length,rate),data=audio.getChannelData(0);
  let peak=0;
  for(let i=0;i<length;i++){
    if(i>=length-overlap){
      const j=i+overlap-length,q=j/overlap*Math.PI*.5;
      data[i]=y[i+overlap]*Math.cos(q)+y[j]*Math.sin(q);
    }else data[i]=y[i+overlap];
    peak=Math.max(peak,Math.abs(data[i]));
  }
  const scale=.91/Math.max(peak,.001);
  for(let i=0;i<length;i++)data[i]*=scale;
  return audio;
}
