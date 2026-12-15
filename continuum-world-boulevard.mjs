// International avenues use the same collision graph but their own street section.
// Surface-only treatments: never introduce a bollard in a walkable lane.
import * as THREE from 'three';
export function dressBoulevard(m,root,profile,lots){
 const {district,addBoulevard}=profile;
 addBoulevard({meshes:m,root,THREE,district,lots});
 const ny=district==='new-york',london=district==='london',madrid=district==='madrid',
   bcn=district==='barcelona',paulista=district==='sao-paulo',lisboa=district==='lisboa';
 const street=m.canvasMaterial('avenue-road-'+district,(c,n)=>{
   let seed=1413;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
   const rect=(paint,x,z,w,d)=>{c.fillStyle=paint;c.fillRect(x,z,w,d);};
   // Broad footways along the Eixample and stone-set paving down to the Tagus.
   const edge=london?226:lisboa?254:madrid?155:bcn?216:ny?102:138;
   rect(london?'#555655':ny?'#494e51':lisboa?'#827c73':'#636564',0,0,n,n);
   if(lisboa){
     for(let j=0;j<92;j++)for(let i=-1;i<64;i++)
       rect(['#908a7e','#857e71','#938e82','#99938a'][Math.floor(rand()*4)],16*i+(j%2)*8,j*11.2,15,10.4);
   }else{
     for(let i=0;i<8;i++)rect('rgba(39,36,31,.11)',edge+rand()*(n-2*edge-78),rand()*900,32+rand()*48,30+rand()*123);
     for(const f of [.32,.43,.57,.68]){
       const g=c.createLinearGradient(n*f-28,0,n*f+28,0);
       g.addColorStop(0,'#221f1d00');g.addColorStop(.5,'#221f1d30');g.addColorStop(1,'#221f1d00');
       rect(g,n*f-28,0,56,n);
     }
   }
   for(const sign of [-1,1]){
     c.save(); if(sign===1){c.translate(n,0);c.scale(-1,1);}
     const paint=ny?'#b5afa4':london?'#b8b2a3':bcn?'#afa89a':lisboa?'#ebe2c8':madrid?'#c1ad95':'#b5b1ac';
     rect(paint,0,0,edge,n);
     const w=edge/(bcn?9:6),d=n/(bcn?32:16);
     for(let i=0;i<edge-.5;i+=w)for(let j=0;j<n;j+=d){
       rect('rgba(50,44,33,.21)',i,j,1.5,d);rect('rgba(50,44,33,.25)',i,j,w,1.6);
       if(lisboa&&Math.abs((j/d)%8-4)+Math.abs(i/w-3)<2)rect('#4f514b',i,j,w,d);
       if(bcn){c.strokeStyle='#777367';c.lineWidth=1;c.beginPath();c.arc(i+w/2,j+d/2,w*.29,0,Math.PI*2);c.stroke();}
     }
     rect('#58544f',edge-3,0,4,n);rect('#d1cdbf',edge-10,0,7,n);
     for(let i=0;i<16;i++)rect('#484641',edge+6,105+i*4,14,2.4);
     if(london)for(const d of [8,16])rect('#ecbe49',edge+d,0,4,n);
     if(bcn||ny){
       rect(bcn?'#727e69':'#577969',edge+3,0,72,n);
       rect('#e4dcca',edge+75,0,5,n);
       for(let i=0;i<4;i++)rect('#f3e2c5',edge+82,i*256+46,12,116);
     }
     if(madrid){rect('#994f43',edge+1,0,119,n);rect('#e5d9bd',edge+120,0,5,n);}
     c.restore();
   }
   if(ny)for(const x of[503,516])rect('#e9bf5c',x,0,5,n);
   else if(!lisboa&&!paulista)for(let i=0;i<4;i++)rect('#e8e5d6',509,i*256,6,124);
   if(london){
     c.save();c.translate(642,500);c.rotate(Math.PI);c.scale(1,2);c.fillStyle='#f2eddd';c.font='bold 45px sans-serif';c.textAlign='center';c.fillText('SLOW',0,0);c.restore();
   }
   for(let i=0;i<17000;i++)rect(i%2?'#ffffff15':'#17192224',rand()*n,rand()*n,rand()*4,1+rand()*2);
 },{roughness:.94});
 street.map.wrapT=THREE.RepeatWrapping;
 function surface(material,x,z,w,d,y,repeat){
   const geo=new THREE.PlaneGeometry(w,d);geo.rotateX(-Math.PI/2);
   const uv=geo.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*repeat);
   const mesh=m.custom(root,geo,material);mesh.castShadow=false;mesh.position.set(x,y,z);
 }
 const special=profile.pavement?m.canvasMaterial('pt-street-'+district,(c,n)=>profile.pavement(c,n,lisboa)):null;
 if(special)special.map.wrapT=THREE.RepeatWrapping;
 for(const [a,b] of [[38,52],[64,111],[129,176],[188,205]]){
   const z=(a+b)/2,d=b-a;
   surface(street,0,z,20,d,.036,d/17);
   if(paulista)surface(special,0,z,2.45,d,.042,d/7);
   if(lisboa)for(const x of[-7.65,7.65])surface(special,x,z,4.46,d,.042,d/4.46);
 }
 // Put reflected sky in the stone and metal rather than a uniform bright stripe.
 if(lisboa)for(const x of[-2.82,-1.47,1.47,2.82]){
   m.shape(root,'box',0x434542,[x,.043,121.5],[.092,.01,167]).castShadow=false;
   m.shape(root,'box',0xbbb6aa,[x+.023,.05,121.5],[.036,.003,167]).castShadow=false;
 }
}
