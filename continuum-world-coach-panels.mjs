import * as T from 'three';

// Original fictitious lines. The enamel, panel art, windows and rolling
// tread are deterministic at creation, shared within the scene and disposed
// by worldMeshes. Nothing is repainted as the traffic moves.
const hex = c => '#' + c.toString(16).padStart(6,'0');
const colours = {
  tokyo:['#edaa41','A-812'], osaka:['#c5d960','N-062'], 'new-york':['#f7ba45','5821'],
  london:['#f7dbc0','R 248'], madrid:['#ee7388','4618'], barcelona:['#f1b944','V-197'],
  'sao-paulo':['#94c872','85 721'],
};
function gradient(c,y,h,stops) {
  const f=c.createLinearGradient(0,y,0,y+h);
  for(const [at,tint] of stops)f.addColorStop(at,tint);
  return f;
}
function scuff(c,x,y,w,h) {
  // Specks and short vertical water marks collect mostly by the sill.
  let seed=21767;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let i=0;i<w*2;i++){
    c.fillStyle=i%3?'#362c2018':'#ffffff2d';
    c.fillRect(x+rnd()*w,y+h*(1-rnd()**3),rnd()*1.4+.3,-rnd()*3);
  }
}
export function coachFinish(m,id,color) {
  const paint=m.canvasMaterial('local-vehicle-paint-'+id,(c,n)=>{
    c.fillStyle=gradient(c,0,n,[[0,'#c6cccf'],[.12,'#f9fafc'],[.36,'#ffffff'],[.8,'#f6f1ed'],[1,'#a7a49f']]);
    c.fillRect(0,0,n,n);
    scuff(c,0,0,n,n);
  },{color,roughness:.34,metalness:.18},64);
  const glass=m.canvasMaterial('local-vehicle-glass',(c,n)=>{
    c.fillStyle=gradient(c,0,n,[[0,'#445561'],[.15,'#c2d8e2'],[.47,'#88aebd'],[.61,'#526e80'],[1,'#273b42']]);
    c.fillRect(0,0,n,n);
    c.fillStyle='#f5fcff25';c.beginPath();c.moveTo(8,0);c.lineTo(17,0);c.lineTo(51,n);c.lineTo(47,n);c.fill();
    c.fillStyle='#1d2d3852';c.fillRect(0,0,n,2);c.fillRect(0,0,1,n);
  },{transparent:true,opacity:.36,depthWrite:false,roughness:.14,metalness:.3},64);
  return {paint,glass};
}

function atlas(c,id,color,stripe,title){
  const [accent,number]=colours[id];
  const rect=(ink,x,y,w,h)=>{c.fillStyle=ink;c.fillRect(x,y,w,h);};
  const disc=(ink,x,y,r)=>{c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();};
  const label=(ink,text,x,y,size,span)=>{
    c.fillStyle=ink;c.font='bold '+size+'px sans-serif';
    c.textBaseline='middle';c.textAlign='center';c.fillText(text,x,y,span);
  };
  rect('#2e3031',0,0,512,512);
  for(const [i,side] of [1,-1].entries()){
    const y=i*68;
    rect(color,0,y,512,66);
    rect(stripe,0,y+16,512,25);
    rect(accent,0,y+41,512,2);
    rect('#273840',0,y+61,512,4);
    // Map forward to the appropriate end. Lettering always reads upright.
    const xAt=z=>256-side*z*506/6.94;
    for(const z of [-2.69,-1.57,-.67,1.54,2.68,3.21]){
      const x=Math.round(xAt(z));
      rect('#04161c7a',x,y+2,1,60);rect('#ffffff65',x+1,y+2,1,60);
      rect('#484e48',x+3,y+6,6,1.5);rect('#ffffffcb',x+3,y+7.5,6,.7);
    }
    const rear=xAt(-3.07);
    for(let j=0;j<8;j++)rect('#293335',rear-21,y+6+j*3,42,1.6);
    const shade=gradient(c,y,66,[[0,'#1c293ba8'],[.18,'#ffffff2f'],[.61,'#152a3500'],[1,'#231b13a6']]);
    rect(shade,0,y,512,66);
    for(const z of [-2.15,1.08]){
      const x=xAt(z);
      disc('#979d9e',x,y+70,35);disc('#1c2425',x,y+70,33);
    }
    const ink=id==='madrid'?'#122f42':'#fff8eb';
    label(ink,title,256,y+29,14,92);
    label(id==='london'||id==='madrid'?'#ede5d3':'#29373c',number,xAt(-1.17),y+9,8,42);
    scuff(c,1,y+5,507,55);
  }
  for(const x of [2,250]){
    rect(color,x,139,245,94);
    rect(stripe,x,166,245,5);rect(accent,x,171,245,2);
    rect(gradient(c,140,90,[[0,'#0b1c2775'],[.2,'#ffffff27'],[.7,'#19222a09'],[1,'#151e28a0']]),x,140,245,91);
    const centre=x+122;
    for(let j=0;j<4;j++)rect('#283637',centre-54,153+j*3,108,1.4);
    rect('#1d2425',centre-54,197,108,12);
    for(let j=-4;j<=4;j++)rect('#4d5254',centre+j*11,198,2,10);
    for(const side of [-1,1]){
      const spot=centre+84*side;
      rect('#2e383c',spot-21,169,42,33);
      rect('#748289',spot-19,172,38,25);
      disc('#1d2326',spot,186,14);
      rect('#434c54',spot-20,202,40,4);
    }
    scuff(c,x+3,157,238,66);
  }
  // Each moving half retains its black seal, lower safety strip and paint.
  rect('#17262a',265,328,84,110);
  rect(color,270,333,74,100);rect(stripe,270,354,74,44);rect(accent,270,398,74,4);
  rect('#202b30',270,422,74,11);rect('#f7cf63',270,420,74,3);
  rect('#2a3839',284,341,47,5);
  rect(gradient(c,328,110,[[0,'#21313955'],[.3,'#b1d3ed27'],[1,'#15192444']]),265,328,84,110);
  scuff(c,270,336,73,92);
  rect('#f4f1d9',265,245,226,72);
  rect(stripe,266,245,23,72);
  label('#192220',number,388,282,45,174);
  const radial=c.createRadialGradient(112,342,2,112,342,101);
  for(const [at,tint] of [[0,'#454952'],[.29,'#7c8287'],[.34,'#333842'],[.48,'#b7c0c0'],[.51,'#727975'],[.57,'#e3e6e2'],[.6,'#535b5a'],[.61,'#141719'],[.73,'#3b3f41'],[.91,'#292927'],[.97,'#16191d'],[1,'#252627']])radial.addColorStop(at,tint);
  disc(radial,112,342,103);
  for(let i=0;i<12;i++){
    const x=Math.cos(Math.PI*i/6),y=Math.sin(Math.PI*i/6);
    disc('#20282c',112+x*44,342+y*44,5);
    disc('#c5c7c2',112+x*23,342+y*23,2.5);
  }
  disc('#b2b9ba',112,342,16);disc('#4f5553',112,342,13);
  rect('#272727',0,448,512,64);
  for(let k=0;k<4;k++)rect('#121413',0,457+k*15,512,3);
  for(let k=0;k<64;k++)for(let j=0;j<5;j++)rect('#15191b',k*8+j%2*4,448+j*15,1,9);
}

export function coachPanels(m,root,id,color,stripe,title){
  const material=m.canvasMaterial('Service panels '+id,
    (c,n)=>{
      c.save();c.scale(n/512,n/512);
      atlas(c,id,hex(color),hex(stripe),title);c.restore();
    },{roughness:.58,metalness:.15},m.physical?512:256);
  function panel(x,y,z,width,height,yaw,u,v,w,h){
    const plane=new T.PlaneGeometry(width,height),uv=plane.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(u+w*uv.getX(j))/512,1-(v+h*(1-uv.getY(j)))/512);
    const mesh=m.custom(root,plane,material);
    mesh.position.set(x,y,z);mesh.rotation.y=yaw;
  }
  const tyre=new T.CylinderGeometry(.39,.39,.304,22),{uv,normal}=tyre.attributes;
  for(let j=0;j<uv.count;j++){
    const u=uv.getX(j),v=uv.getY(j);
    if(Math.abs(normal.getY(j))>.99)uv.setXY(j,(12+u*200)/512,1-(242+v*200)/512);
    else uv.setXY(j,(2+u*508)/512,1-(450+v*60)/512);
  }
  return {
    side(s,a,z){
      const front=s===1?z:-a;
      panel(1.155*s,.89,(a+z)/2,z-a,.803,s*Math.PI/2,256-front*506/6.94,s===1?3:71,(z-a)*506/6.94,60);
    },
    face(end){
      const turn=end>0?0:Math.PI;
      panel(0,.895,end*3.567,2.345,.886,turn,end>0?6:254,143,236,84);
      panel(0,.945,end*3.611,.495,.134,turn,269,250,218,61);
    },
    door(group){
      const box=new T.BoxGeometry(.036,.83,.54),uv=box.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,(266+82*uv.getX(j))/512,1-(329+108*(1-uv.getY(j)))/512);
      m.custom(group,box,material).position.y=-.555;
    },
    wheel(side,z){
      const t=m.custom(root,tyre,material);
      t.position.set(side*1.17,.39,z);t.rotation.z=Math.PI/2;
      t.userData.worldBatch=false;t.name='Service rolling tyre';
      return t;
    },
  };
}

// One contact plane, matching the chassis rather than a small circular halo.
// It follows the vehicle (including on bridge decks) outside the sun cache.
export function coachContact(m,root,axles,tram=false){
  const width=tram?3.4:3.78,depth=tram?9.1:8.64;
  const stain=m.canvasMaterial('coach footprint '+(tram?'bogie':'radial'),(c,n)=>{
    const box=(x,z,w,d,opacity)=>{
      c.fillStyle='rgba(6,12,15,'+opacity+')';
      c.save();c.translate(n*(.5+x/width),n*(.5+z/depth));c.scale(n/width,n/depth);
      const r=Math.min(w*.46,d*.46,.72),a=w/2,b=d/2;
      c.beginPath();c.moveTo(-a,-b+r);c.quadraticCurveTo(-a,-b,-a+r,-b);
      c.lineTo(a-r,-b);c.quadraticCurveTo(a,-b,a,-b+r);
      c.lineTo(a,b-r);c.quadraticCurveTo(a,b,a-r,b);
      c.lineTo(-a+r,b);c.quadraticCurveTo(-a,b,-a,b-r);c.fill();c.restore();
    };
    for(let i=0;i<18;i++){
      const border=i*.096;
      box(0,0,width-.09-border,depth-.07-border*1.37,.023);
    }
    for(const side of [-1,1])for(const z of axles){
      for(let i=0;i<12;i++)box(side*(tram?.5:1.17),z,1.12-i*.072,1.18-i*.069,.07);
    }
  },{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2},128);
  const contact=m.shape(root,'plane',stain,[0,tram?.016:.012,0],[width,depth,1]);
  contact.rotation.x=-Math.PI/2;
  contact.castShadow=contact.receiveShadow=contact.userData.worldBatch=false;
}
