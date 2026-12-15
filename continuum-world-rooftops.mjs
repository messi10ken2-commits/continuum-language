// Compact roof finish library shared by the commercial street and its rear
// courts. Indexed, opaque strips on actual slabs, no off-site image requests,
// no transparent puddles or per-building materials. Variants are generated
// once per scene and the canvas is freed by the same pool as the facades.
import {worldRandom} from './continuum-world-materials.mjs';

function roofAtlas(c,n){
 const random=worldRandom(78117);
 const rect=(colour,x,y,w,h)=>{c.fillStyle=colour;c.fillRect(x,y,w,h);};
 const circle=(colour,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=colour;c.fill();};
 const roofTone=['#c2c6c5','#c1b9aa','#dde0dc','#8e9294','#888b8c','#aaa8a4','#c6c6bf','#e3e4e2'];
 c.save();c.scale(n/512,n/512);
 for(let k=0;k<16;k++){
  c.save();c.translate((k%4)*128,Math.floor(k/4)*128);
  if(k<8){
   rect(roofTone[k],0,0,128,128);
   // Surface seams, patched membrane, stone pavers, parapet scuppers.
   const pitch=k%3===0?12:20;
   for(let x=4;x<127;x+=pitch){
    rect('#26363a40',x,0,.87,128);rect('#ffffff48',x+1,0,1,128);
    for(let y=(k%2?9:3);y<126;y+=pitch*(k%2?2:1)){
     rect('#2029332e',0,y,128,.68);
     if(x+pitch<124&&y+pitch<124&&random()<.4)
      rect(random()<.4?'#fffaf220':'#32373915',x+2,y+1,pitch-2,pitch-1);
    }
   }
   for(let i=0;i<280;i++)rect(i%3?'#30343b19':'#ffffff35',2+121*random(),2+121*random(),1+1.6*random(),1+2*random());
   if(k%2){
    rect('#42494e',11,18,4,80);rect('#e2e1dc',11,18,2.5,80);
    rect('#363b40a8',11,96,63,3.4);rect('#fffdf5',11,96,62,1.9);
   }
   for(const i of [0,1,2,3]){
    c.save();c.translate(64,64);c.rotate(i*Math.PI/2);
    rect('#1b22284d',-62,-62,124,7);rect('#30363b30',-58,-55,116,3);
    rect('#e6e4ddc4',-62,-62,124,2);
    rect('#272b2f',20,-59,7,2);
    c.restore();
   }
   if(k%3===1||k===2){
    rect('#333a4380',69,11,45,24);
    for(let j=0;j<4;j++){
     rect('#d5dcd7',67+11*j,9,10,23);rect('#314356',68+11*j,10,8,21);
     rect('#5f7a89',69+11*j,11,6,8);rect('#82959b',69+11*j,22,6,7);
    }
   }
  } else if(k<12){
   // Circular heat exchanger, slotted louvre, panel array and skylight.
   rect('#3e494f',0,0,128,128);rect('#c5ccc9',4,4,120,120);
   if(k===8){
    circle('#344044',64,64,51);circle('#60686a',64,64,48);
    for(let j=0;j<12;j++){
     c.save();c.translate(64,64);c.rotate(Math.PI*j/6);
     rect('#243034',-1,6,2.2,42);
     c.beginPath();c.moveTo(0,7);c.lineTo(8,26);c.lineTo(5,43);c.lineTo(15,37);c.lineTo(17,28);c.fillStyle='#374248';c.fill();c.restore();
    }
    for(let j=12;j<=48;j+=6){
     c.strokeStyle='#adb9b682';c.lineWidth=1.5;
     c.beginPath();c.arc(64,64,j,0,Math.PI*2);c.stroke();
    }
    circle('#d3d9d8',64,64,10);
   } else if(k===9){
    for(let y=11;y<119;y+=7){rect('#3b464b',9,y,110,4.5);rect('#edf0ee',10,y+4.5,108,1);}
    rect('#969e9c',62,10,4,108);
   } else{
    const xCount=k===10?4:3,step=112/xCount;
    for(let j=0;j<xCount;j++)for(let row=0;row<2;row++){
     const x=7+j*step,y=8+row*56;
     rect('#263b4e',x,y,step-1,54);
     rect(k===10?'#33546a':'#82a2ac',x+2,y+2,step-5,50);
     if(k===10)for(let y0=7;y0<54;y0+=7)rect('#c2d0d1a6',x+2,y+y0,step-5,1);
     else rect('#c4d6db80',x+3,y+3,4,45);
    }
   }
  }else{
   const slate=k<14;
   rect(slate?'#505962':'#84452e',0,0,128,128);
   for(let row=0;row<20;row++)for(let j=0;j<18;j++){
    const x=j*8-4+(slate&&row%2?4:0),y=row*6.4;
    rect(slate?(random()<.5?'#677179':'#72777a'):(random()<.5?'#c36c47':'#b8633e'),x,y,7.5,5.4);
    rect(slate?'#afb0ac60':'#f19c68',x+.8,y,1.3,5.6);
   }
   if(k%2===1)for(const x of [21,75]){
    rect('#202932a6',x+1,38,26,41);rect('#c3c3b8',x,34,25,41);
    rect('#3d4d56',x+2,36,21,37);rect('#7e9298',x+3,37,19,16);
    rect('#61747e',x+3,55,19,16);
   }
  }
  c.restore();
 }
 c.restore();
}

export function roofBrush(m,root,writer){
 const mat=m.canvasMaterial('district-roof-plant',roofAtlas,{vertexColors:true,roughness:.72},512);
 const batch=writer(m,root,mat,'Roof membranes, slates, air exchangers and solar banks',false);
 function pitch(cell,x,y,z,width,length,top=y){
  const u=(cell%4)*.25,v=(3-Math.floor(cell/4))*.25;
  const left=x-width/2,right=x+width/2,near=z+length/2,far=z-length/2;
  batch.face(0xffffff,[[left,y,near],[right,y,near],[right,top,far],[left,top,far]],
   u+.004,v+.004,u+.246,v+.246);
 }
 return {...batch,pitch};
}
