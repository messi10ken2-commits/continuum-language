// Secondary service buildings and regional bays share one indexed mesh.
// On narrow or far streets the depth comes from setbacks and roofs, not a
// different geometry and material for every little sash and downpipe.
import {worldRandom} from './continuum-world-materials.mjs';

import {regionalElevations,loadElevations} from './continuum-world-elevations.mjs';

export function backstreetBrush({m,plan,root,writer}) {
 const id=plan.district,iberia=id==='barcelona'||id==='madrid'||id==='lisboa';
 const london=id==='london',ny=id==='new-york',brick=london||ny;
 const japan=id==='tokyo'||id==='osaka',paulista=id==='sao-paulo';
 const mat=m.canvasMaterial('backstreet-elevations-'+id,(c,n)=>{
   const rng=worldRandom(17121+(id.length*257));
   const rect=(paint,x,y,w,h)=>{c.fillStyle=paint;c.fillRect(x,y,w,h);};
   c.save();c.scale(n/512,n/512);
   for(let col=0;col<4;col++){
     const ox=col*128;
     // 8 upper rows plus one legible, darker service door at the bottom.
     c.save();c.translate(ox,0);
     rect('#d4d3cd',0,0,128,450);
     if(brick)for(let row=0;row<106;row++)for(let x=-8;x<128;x+=10){
       rect(rng()>.4?'#ffffff9d':'#ccc4bd70',x+row%2*5,row*4.1,9,3.5);
     }
     for(let f=0;f<8;f++){
       const y=392-f*49;
       const bands=col===1&&(!brick||ny)||paulista&&col===3;
       if(col===2&&japan||col===3&&iberia){
         rect('#3d4b584f',0,y-4,128,40);rect('#f1f2ef',0,y+29,128,6);
         for(let x=1;x<128;x+=5)rect('#545657',x,y+17,1,12);
       }
       const count=col===3?5:4,step=120/count;
       for(let b=0;b<count;b++){
         const w=bands?step-1:step*(brick?.56:iberia?.59:.73);
         const x=4+(b+.5)*step-w*.5,h=bands?25:iberia?30:24;
         if(!bands&&rng()<.06)continue;
         rect('#f6f4ec',x-2,y-1,w+4,h+4);
         rect('#3d4043',x-1,y-1,w+2,h+2);
         const g=c.createLinearGradient(0,y,0,y+h);
         const blue=rng()>.31;
         g.addColorStop(0,blue?'#8196a1':'#586c77');g.addColorStop(.56,blue?'#525e68':'#344048');
         g.addColorStop(1,rng()>.63?'#29333e':'#41474a');
         rect(g,x,y,w,h);
         if(rng()>.64)rect(rng()>.3?'#c4c3b6b3':'#e8d6acbb',x,y,w,h*(.23+rng()*.7));
         rect('#2d363c',x+w*.5,y,1,h);
         if(brick)rect('#373737',x,y+h*.52,w,1);
         if(iberia&&col!==3){
           rect('#263537',x-2,y+h-9,w+4,1.7);
           for(let j=0;j<w;j+=3)rect('#304043',x+j,y+h-8,1,10);
         }
       }
       if(bands||col===1){rect('#999998',0,y+32,128,1.5);rect('#ededed',0,y+35,128,2.4);}
     }
     rect('#a39f95',0,431,128,81);rect('#42474a',0,431,128,5);
     rect('#d4d2cc',0,437,128,2);rect('#696a65',4,443,120,63);
     rect('#383c3f',8,448,28,56);rect('#979994',10,451,24,51);
     rect('#455766',13,454,18,20);rect('#c1b8a1',30,480,3,5);
     if(col%2){
       rect('#303942',40,448,79,56);
       for(let y=451;y<502;y+=3)rect('#898e8d',42,y,75,2.35);
     }else{
       for(let b=0;b<3;b++){
         rect('#33383e',41+b*26,448,24,40);rect('#6a7a7f',43+b*26,449,20,33);
         rect('#414a4c',43+b*26,465,20,1);
       }
     }
     rect('#585951',124,0,3,512);rect('#e1ddd4',124,0,1,500);
     for(let i=0;i<600;i++)rect(i%3?'#2930370c':'#fffcf11d',1+rng()*121,rng()*490,1+rng(),3+rng()*8);
     c.restore();
   }
   c.restore();
 },{vertexColors:true,roughness:.68},regionalElevations?(m.physical?1024:768):512);
 loadElevations(m,mat,id);
 return writer(m,root,mat,'Backstreets · doorways, offices and service courts');
}

export function drawBackstreets({faces,plan,palette,coping,wall,roofs}) {
 const id=plan.district,iberia=id==='barcelona'||id==='madrid'||id==='lisboa';
 const london=id==='london',japan=id==='tokyo'||id==='osaka';
 const neutral=iberia?0xede9df:0xe8e8e4;
 for(const p of plan.courts){
   const {x,z,turn,height:H,variant:v}=p,w=p.width-.05,d=p.depth-.05;
   const base=palette[(v+Math.abs(Math.round(x)))%palette.length];
   const gabled=(iberia&&(v%3!==0||id==='lisboa'))||(london&&v%3!==0);
   const eave=gabled?.1:.22,half=w/2,front=d/2;
   const rows=Math.max(1,Math.min(8,Math.round(H/3.1)-1));
   for(let i=0;i<4;i++){
     const width=i%2?d:w,offset=i%2?half:front;
     const strip=id==='lisboa'&&p.z>165&&x<-63?3:(v+i)%4;
     const periodWing=id==='lisboa'&&(p.z>165||strip===3);
     const color=regionalElevations&&!periodWing?[0xf9f8f4,0xc1cacf,0xd3bfa9,0xe8e4da][(v+strip)%4]:i===2&&japan?neutral:base;
     faces.origin(x,z,turn+i*Math.PI/2);
     const repeats=width>10.4?2:1;
     for(let j=0;j<repeats;j++){
       const left=width*(j/repeats-.5),right=left+width/repeats;
       faces.face(color,[[left,0,offset],[right,0,offset],[right,H,offset],[left,H,offset]],
         (strip+.013)*.25,.006,(strip+.987)*.25,(77+rows*49)/512);
     }
   }
   coping.origin(x,z,turn);wall.origin(x,z,turn);roofs.origin(x,z,turn);
   if(gabled){
     const ridge=H+Math.min(2.34,.25*d);
     for(const sign of [-1,1]){
       const l=-sign*(half+.04),r=-l,k=sign*(front+.05);
       roofs.pitch((london?12:14)+(v%2),0,sign>0?H:ridge,k/2,w+.08,Math.abs(k),sign>0?ridge:H);
       wall.face(base,[[r,H,k],[r,H,-k],[r,ridge,0],[r,ridge,0]]);
     }
     coping.box(london?0x9b6d55:0xc2b3a1,-w*.23,ridge+.35,-.26,.59,1.34,.78);
     coping.box(0x646562,-w*.23,ridge+1.04,-.26,.7,.09,.88);
   }else{
     coping.box(base,0,H,0,w+.12,eave,d+.12,true);
     const roof=H+eave*.5+.018;
     roofs.pitch((v+2)%8,0,roof,0,w,d);
     const rise=(v%3===1?2.1:1.02),a=w*.18,b=d*.11;
     coping.box(0x9d9e9c,a,roof+rise*.5,b,w*.42,rise,d*.33);
     coping.box(0x717878,a,roof+rise+.05,b,w*.46,.14,d*.37);
     roofs.pitch(v%3===0?10:9,a,roof+rise+.14,b,w*.41,d*.31);
     if(v%2===0&&w>5){
       coping.box(0xe2e3dd,-w*.27,roof+.36,-d*.13,1.16,.72,1.67);
       roofs.pitch(8,-w*.27,roof+.74,-d*.13,1.04,1.57);
     }
     if(v===7)coping.box(0x4d5559,-w*.32,roof+1.4,d*.27,.086,2.8,.086);
   }
 }
 faces.flush();
}
