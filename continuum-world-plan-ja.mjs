import {tokyoCrossing} from './continuum-world-road-transit.mjs';

// Independently drawn street plans. Dimensions are compressed for play, not survey data.
// Tokyo: the Dogenzaka/Bunkamura fork, narrow connecting streets, station to the east.
// https://files.city.shibuya.tokyo.jp/assets/12995aba8b194961be709ba879857f70/49635f65522c41099d085d3a6058b5ba/000070408.pdf#page=27
// Osaka: rotate the Dotonbori axis into the existing canal. The broad plaza at
// Ebisubashi and the timber footbridge with warm lanterns are deliberately distinct.
// https://www.city.osaka.lg.jp/chuo/cmsfiles/contents/0000024/24018/36emisu.pdf
// https://www.city.osaka.lg.jp/chuo/cmsfiles/contents/0000024/24018/35tazaemon.pdf
// Pure data: this module is shared by the browser and server-side position restore.
const rect=(x,z,width,depth)=>({x,z,width,depth});
// The hand-authored plots below give their street-plan (world) extents.
// Rotation always uses local +Z as the front; pass local extents to the compiler.
function lot(kind,x,z,width,depth,height,turn=0) {
 const side=Math.abs(Math.sin(turn))>.5;
 return {kind,...rect(x,z,side?depth:width,side?width:depth),height,turn};
}
const road=(id,width,points)=>({id,width,points});
const tokyoSpine=[[0,34],[0,57],[0,120],[0,158],[12,176],[30,193]];
const dogenzaka=[[0,120],[-12,120],[-49,138],[-62,150],[-69,169],[-60,185],[-39,191],[-10,183],[12,176]];
const eastLoop=[[12,176],[41,165],[62,150],[68,126],[65,86],[55,67],[35,58],[0,57]];
const bunkamura=[[-12,120],[-45,99],[-58,98],[-74,104],[-74,133],[-62,150]];
const tokyoBlocks=[
 lot('screen-corner',-44,118,10,9.6,24),
 lot('rail-concourse',35,100,14,20,12),
 lot('rail-concourse',35,140,14,20,12,Math.PI),
 lot('lantern-lane',14,84,7.4,23,8.6,Math.PI/2),
 lot('lantern-lane',-18,80,10,17,9.4,Math.PI/2),
 lot('yokocho-stalls',25.25,90.5,3.15,33,7.8,-Math.PI/2),
];
const signalPads=[-6.67,6.67].flatMap(x=>[109.6,130.4].map(z=>rect(x,z,.34,.34)));
// Roadside drink machines now stand behind the pair of 4.12/4.35 m kerbs.
// The front faces the passing walker, not the wall of the property behind.
export const tokyoVending=[-27,27].map(x=>rect(x,4.96,.94,.82));
export const tokyoBoards=[-22,-12,12,22].map(x=>rect(x,-5.11,.83,.33));
const tokyo={
 roads:[
  road('jinnan',12,tokyoSpine),road('dogenzaka',10,dogenzaka),
  road('meiji',11,eastLoop),road('bunkamura',9,bunkamura),
  road('koen-dori',8,[[0,57],[-30,53],[-58,64],[-70,80],[-74,104]]),
  road('hyakkendana',4.2,[[-58,64],[-51,80],[-58,98],[-56,119],[-49,138]]),
  road('east-underpass',10,[[0,120],[45,120],[68,126]]),
  road('sakuragaoka',6,[[-49,138],[-31,149],[0,158]]),
  road('rail-east',5,[[55,67],[50,90],[50,120],[52,145],[41,165]]),
 ],
 loop:[[0,57],...dogenzaka,...eastLoop.slice(1,-1)],
 landmarks:tokyoBlocks.slice(0,3).map((b,i)=>({...b,id:['dogenzaka-corner','shibuya-north','shibuya-south'][i]})),
 blocks:tokyoBlocks,exclusions:[...signalPads,...tokyoVending,...tokyoBoards],
 // Reserve an unobstructed yokocho alongside the high street and the
 // span above the east underpass. The lane is walkable, not a walled-off lot.
 noBuild:[rect(22,89,7,60),rect(35,120,16,21),rect(2,120,31,21)],
};
// Include both approach aprons in each new bridge footprint: a vehicle
// must clear the bank with its rear axle before reaching the wet channel.
const canalCrossings=[
 {id:'ebisu',...rect(0,0,8,8),y:.06,core:true},
 {id:'nippon',...rect(0,60,15,16.4),y:.08},
 {id:'tazaemon',...rect(0,109,15,6),y:.08,pedestrian:true},
 {id:'higashi',...rect(0,174,15,16.4),y:.08},
];
const westCity=[[-24,60],[-55,60],[-61,70],[-61,97],[-61,129],[-62,156],[-48,174],[-24,174]];
const eastCity=[[24,174],[49,174],[58,163],[58,137],[65,114],[65,82],[54,60],[24,60]];
const osakaBlocks=[
 lot('gondola-wheel',12.5,87,7.2,23,11,-Math.PI/2),
 lot('canal-ryotei',-12,80,7,14,7.6,Math.PI/2),
 lot('canal-ryotei',-12,96,7,13,11.2,Math.PI/2),
 lot('canal-ryotei',-12,133,7,22,10.3,Math.PI/2),
 lot('canal-ryotei',12.5,126,7.2,15,7.4,-Math.PI/2),
 lot('canal-ryotei',12.5,151,7.2,17,11.7,-Math.PI/2),
 ...[-1,1].flatMap(s=>[83,135].map((z,i)=>lot('shotengai',-42+s*7,z,6.4,24,8.5+(s+1)*.7+i*2,-s*Math.PI/2))),
];
// Roads and sidewalks use the two abutments, never the central canal as a
// shortcut. Leave the wooden crossing off the transit loop and open to walkers.
function quaySections(spans,endZ){
 return [[25,spans[0].z-spans[0].depth/2],
  ...spans.map((b,i)=>[b.z+b.depth/2,i+1<spans.length?spans[i+1].z-spans[i+1].depth/2:endZ])];
}
const newSpans=canalCrossings.filter(b=>!b.core);
const osaka={
 roads:[
  ...[-1,1].map(s=>road(s<0?'sennichimae':'soemon',10,[
   [s*11.5,24],[s*11.5,34],[s*20,46],[s*24,60],[s*24,109],[s*24,174],[s*24,197],
  ])),
  road('nipponbashi',10,[[-24,60],[24,60]]),
  road('higashi-bashi',10,[[-24,174],[24,174]]),
  road('namba',10,westCity),road('shinsaibashi',10,eastCity),
  road('sakaimachi',6,[[-61,97],[-53,109],[-24,109]]),
  road('mitsudera',6,[[24,109],[45,109],[65,114]]),
  road('soyokaze',5,[[24,174],[39,194],[63,193],[77,175],[76,143],[65,114]]),
 ],
 loop:[...westCity,...eastCity],
 blocks:osakaBlocks,landmarks:[{...osakaBlocks[0],id:'canal-wheel'}],
 // The existing core banks and original bridge finish at z=25. Leave both
 // promenades clear all the way from the station to the end of the new reach.
 noBuild:[rect(0,119,16.5,190),rect(0,109,43,10),rect(-42,114,7.1,98)],
 bridges:canalCrossings,
 water:[rect(0,134.5,8,219)],
 exclusions:[...[-1,1].flatMap(s=>[
  ...quaySections(newSpans,207).map(([a,b])=>rect(s*4.21,(a+b)/2,.12,b-a)),
  ...newSpans.map(b=>rect(0,b.z+s*(b.depth/2-.14),8.64,.25)),
 ])],
};
export const plans={tokyo,osaka};

// A dedicated 2×8 typography sheet leaves the learner-facing sign atlas untouched.
// Each sign stays legible in both directions without a large emissive billboard.
function japanSigns(meshes,THREE,district){
 const osaka=district==='osaka';
 const labels=osaka?[
  '日本橋','太左衛門橋','東横堀','川沿いの散歩道',
  '手打ちうどん','炉ばた焼','豆の喫茶店','うなぎ処',
  '大阪串かつ','だし巻き','とんぼり横丁','道具屋筋',
  '商店街','あかり青果店','和菓子','川の広場',
 ]:[
  '渋谷中央通り','道玄坂','文化村通り','東口連絡通路',
  '深夜ラジオ','味噌らーめん','喫茶ひかり','小さな書店',
  'レコード店','珈琲とパン','渋谷横丁','映画劇場',
  '灯りの市場','高架下商店街','駅前広場','百軒店',
 ];
 const latin=osaka?['NIPPOMBASHI','TAZAEMONBASHI','HIGASHI','RIVER WALK']:['SHIBUYA CHUO','DOGENZAKA','BUNKAMURA DORI','EAST PASSAGE'];
 const blades=osaka?['お好み焼','串かつ','煮込み','純喫茶','商い中','たこ焼','道具屋','天ぷら']:
  ['映画館','古本市','らーめん','純喫茶','百貨店','美術館','楽器店','書籍'];
 const inks=['#164363','#943728','#205c6e','#162f50','#982d20','#904814','#245044','#562929'];
 const mat=meshes.canvasMaterial('jp-district-signs-'+district,(ctx,n)=>{
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [i,text] of labels.entries()){
   const x=i%2*n*3/8,y=Math.floor(i/2)*n/8,w=n*3/8;
   ctx.fillStyle=i===3?'#fbd550':inks[i%inks.length];ctx.fillRect(x,y,w,n/8);
   ctx.strokeStyle=i<4?'#d7d4b9':'#eedcc1';ctx.lineWidth=2;
   ctx.strokeRect(x+8,y+8,w-16,n/8-16);
   ctx.fillStyle=i===3?'#152227':'#fff3d9';
   ctx.font=(i===1&&osaka?'bold 60px serif':'bold 57px "Noto Sans CJK JP",sans-serif');
   ctx.fillText(text,x+w/2,y+(i<4?46:66),w-35);
   if(i<4){ctx.font='bold 27px sans-serif';ctx.fillText(latin[i],x+w/2,y+94,w-34);}
  }
  // The final quarter of the same texture stores eight upright projecting
  // signs. Glyphs are individually upright rather than rotated Latin text.
  for(const [i,text] of blades.entries()){
   const x=n*.75+i%4*64,y=Math.floor(i/4)*512,bg=i%3===2?'#ffefe1':inks[i];
   ctx.fillStyle=bg;ctx.fillRect(x,y,64,512);
   ctx.fillStyle=i%3===2?inks[i]:'#ffeed3';
   ctx.fillRect(x+8,y+13,48,9);ctx.fillRect(x+8,y+490,48,9);
   ctx.font='bold 51px "Noto Sans CJK JP",sans-serif';
   [...text].forEach((char,j)=>ctx.fillText(char,x+32,y+256+(j-(text.length-1)/2)*96,54));
  }
 },{color:0xffffff,emissive:0xffffff,roughness:.45});
 mat.emissiveMap=mat.map;mat.userData.tokyoNight={day:.09,night:1.1};
 return (group,index,x,y,z,w,h,turn=0)=>{
  const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;
  for(let i=0;i<4;i++){
   const u=uv.getX(i),v=uv.getY(i);
   if(index>=16)uv.setXY(i,.75+((index-16)%4+.022+.956*u)/16,(1-Math.floor((index-16)/4)+.008+.984*v)/2);
   else uv.setXY(i,(index%2+.008+.984*u)*3/8,(7-Math.floor(index/2)+.022+.956*v)/8);
  }
  const panel=meshes.custom(group,geo,mat);
  panel.position.set(x,y,z);panel.rotation.y=turn;panel.castShadow=false;
  return panel;
 };
}
function projectingSigns(a,root,plan){
 const {group,box,sign,iron,light}=a;
 const osaka=plan.district==='osaka';
 const fronts=osaka?plan.blocks.filter(p=>p.kind==='canal-ryotei'):
  plan.lots.filter(p=>p.shop&&p.height>=9&&p.width>=6&&Math.abs(p.x)<42&&p.z>38&&p.z<176);
 for(const [i,p] of fronts.entries()){
  const h=Math.min(7.1,p.height-4.6),x=(osaka&&i%2?1:-1)*(p.width/2-.88),z=p.depth/2;
  const g=group(root,'tenant-blade',p.x,p.z,p.turn);
  const mid=4.45+h*.5;
  // Individual brackets touch the wall; overhang is only above head height.
  for(const level of [mid-h*.38,mid+h*.38])box(g,light,x,level,z+.62,.13,.1,1.55);
  box(g,iron,x,mid,z+1.11,.23,h+.17,1.2);
  for(const side of [-1,1])
   sign(g,16+i%8,x+side*.131,mid,z+1.11,.99,h,side*Math.PI/2);
 }
}
function japanArtwork(meshes,THREE,district,glass){
 const sign=japanSigns(meshes,THREE,district);
 const group=(parent,name,x=0,z=0,angle=0)=>{
  const g=new THREE.Group();g.name=name;g.position.set(x,0,z);g.rotation.y=angle;parent.add(g);return g;
 };
 const form=(parent,type,mat,x,y,z,w,h,d,shadow=false)=>{
  const m=meshes.shape(parent,type,mat,[x,y,z],[w,h,d]);m.castShadow=shadow;return m;
 };
 const box=(p,...args)=>form(p,'box',...args);
 const beam=(parent,mat,a,b,width)=>{
  const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const m=box(parent,mat,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,v.length(),width);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return m;
 };
 const stone=meshes.surface('concrete',4,0xc6bdab),iron=meshes.surface('metal',2,0x444f50);
 const light=meshes.surface('metal',3,0xa8afab),oak=meshes.surface('wood',3,0x855b40);
 const slate=meshes.surface('tile',3,0x686762),cedar=meshes.surface('wood',2,0x54352a);
 const amber=meshes.special('jp-shop-warm',{color:0xffdc94,emissive:0xffac54,roughness:.46});
 amber.userData.tokyoNight={day:.06,night:1.3};
 const fabric=meshes.surface('fabric',2,0x982b25);
 const pane=(g,x,y,z,w,h,ix,iy)=>{
  if(!glass)return box(g,0x37515d,x,y,z,w,h,.04);
  const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;
  for(let i=0;i<4;i++)
   uv.setXY(i,(ix%8+.014+.972*uv.getX(i))/8,(7-iy%8+.014+.972*uv.getY(i))/8);
  const m=meshes.custom(g,geo,glass);m.position.set(x,y,z);m.castShadow=false;
  return m;
 };
 return {THREE,meshes,group,box,beam,form,pane,sign,stone,iron,light,oak,slate,cedar,amber,fabric};
}
// Keep the active service side and the secondary street plausible. The
// ground floor has real recesses, transoms and a narrow awning over the sill;
// tilt, rain cut-outs and roof equipment break the top edge at street height.
function merchantRow(a,root,p,index){
 const {group,box,form,sign,pane,stone,iron,light,oak,slate,cedar,amber,fabric}=a;
 const g=group(root,p.kind,p.x,p.z,p.turn);
 const w=p.width,h=p.height,d=p.depth,face=d/2;
 const canal=p.kind==='canal-ryotei',covered=p.kind==='shotengai';
 const shell=canal&&index%2?slate:stone;
 box(g,shell,0,(h+3.55)/2,0,w,h-3.55,d,true);
 box(g,cedar,0,1.79,-.34,w,3.58,d-.68,true);
 const shops=Math.max(2,Math.round(w/(covered?6:5.5))),step=w/shops;
 for(let i=0;i<shops;i++){
  const x=-w/2+(i+.5)*step,odd=(i+index)%2;
  const material=odd?oak:iron;
  pane(g,x,1.53,face-.63,step-.34,2.64,(index+i*5)%8,0);
  box(g,material,x,2.9,face-.3,step-.05,.17,.6);
  box(g,material,x,.19,face-.28,step-.08,.31,.55);
  for(const side of [-1,1]){
   box(g,material,x+side*(step/2-.08),1.58,face-.24,.16,3.16,.5);
   box(g,material,x+side*step*.158,1.53,face-.53,.07,2.65,.12);
  }
  box(g,light,x,1.07,face-.45,step*.28,.045,.09);
  if(odd||canal){
   for(let j=-2;j<=2;j++)box(g,odd?fabric:cedar,x+j*step*.16,2.43,face-.09,step*.155,.67,.039);
   box(g,oak,x,2.81,face-.1,step*.9,.075,.09);
  }
  box(g,iron,x,3.46,face+.12,step-.04,.91,.21);
  sign(g,4+(index*3+i)%12,x,3.46,face+.237,step-.22,.79);
  box(g,odd?slate:iron,x,4.05,face+.28,step-.05,.12,.84).rotation.x=.13;
  box(g,amber,x,3.92,face+.56,step-.66,.055,.06);
  if(i%2===0){
   const lx=x+step*.34;
   box(g,iron,lx,2.88,face+.17,.04,.34,.04);
   form(g,'detail',amber,lx,2.53,face+.17,.18,.28,.18);
   box(g,cedar,lx,2.26,face+.17,.18,.055,.18);
  }
 }
 const floors=Math.max(1,Math.floor((h-3.55)/2.7)),sill=(h-3.9)/floors;
 for(let row=0;row<floors;row++){
  const y=3.9+sill*(row+.5),bays=shops*2,pitch=w/bays;
  for(let i=0;i<bays;i++){
   const x=-w/2+pitch*(i+.5);
   pane(g,x,y,face+.025,pitch-.15,sill*.65,(i+index)%8,1+(index+row*3)%7);
   box(g,canal?cedar:iron,x,y,face+.075,.058,sill*.65,.07);
   pane(g,-x,y,-face-.024,pitch-.32,sill*.58,i%8,1+(i+row)%7).rotation.y=Math.PI;
  }
  box(g,iron,0,y-sill*.34,face+.095,w-.24,.082,.22);
  if(canal){
   box(g,oak,0,y-.14,face+.24,w-.08,.088,.1);
   for(let s=0;s<shops*4;s++)
    box(g,cedar,((s+.5)/(shops*4)-.5)*w,y-.47,face+.24,.046,.66,.05);
  }
 }
 for(const side of [-1,1]){
  // Narrow return windows on the corner facing the approaching walker.
  const end=group(g,'return',side*w/2,0,side*Math.PI/2);
  for(const row of [0,1])for(const s of [-1,1]){
   pane(end,s*d*.21,1.67+row*3.75,.036,d*.35,1.83,index%8,2+row);
   box(end,iron,s*d*.21,.71+row*3.75,.1,d*.36,.085,.22);
  }
  box(g,light,side*(w/2-.21),h*.5,face+.13,.097,h,.097);
 }
 box(g,iron,0,h+.095,0,w+.08,.19,d+.23);
 box(g,light,w*.22,h+.55,-d*.2,2.15,.76,1.4);
 for(let j=0;j<4;j++)box(g,iron,w*.22,h+.33+j*.14,-d*.2+.72,1.85,.06,.05);
}

// A curved operator's building sits in the wedge between the two streets,
// rather than using a billboard suspended arbitrarily over either route.
function screenCorner(a,root,p){
 const {group,form,box,pane,sign,iron,light,stone,amber,fabric}=a;
 const g=group(root,p.kind,p.x,p.z,Math.PI/2);
 const cylinder=(m,y,r,h)=>form(g,'cylinder',m,0,y,0,r,h,r,true);
 cylinder(stone,11.9,4.41,23.65);
 cylinder(iron,23.82,4.67,.24);
 cylinder(fabric,22.33,4.5,2.6);
 cylinder(iron,3,4.73,.31);
 for(let i=0;i<12;i++){
  const band=group(g,'faceted-wrap',0,0,(i+.5)*Math.PI/6);
  box(band,light,-1.12,12,4.305,.092,23.5,.18);
  pane(band,0,1.56,4.322,2.13,2.58,(i*3)%8,0);
  for(let j=0;j<6;j++){
   const y=4.65+j*2.89;
   pane(band,0,y,4.318,2.12,2.29,(i*3+j)%8,1+(i+j*2)%7);
   box(band,iron,0,y-1.2,4.34,2.22,.106,.24);
  }
  if(i%3===0)box(band,amber,0,3.29,4.43,1.85,.083,.1);
 }
 // The convex ribbon is a cylinder; the flat display and bracket are set
 // against its tangent, with no coplanar planes or clipping into the ribbon.
 const ad=group(g,'theatre-display');
 box(ad,iron,0,12.51,4.5,6.24,8.3,.31);
 for(let i=0;i<2;i++){
  const y=11.1+i*3.26;
  box(ad,i?fabric:light,0,y,4.72,5.99,3.02,.17);
  sign(ad,i?11:4,0,y,4.84,5.89,1.6);
 }
 for(const s of [-1,1]){
  const edge=group(g,'fork-wayfinding',0,0,s*.82);
  box(edge,iron,0,5.21,4.57,4.2,1.18,.28);
  sign(edge,s<0?2:1,0,5.21,4.73,4.05,1.05);
 }
 box(ad,iron,0,22.23,4.63,6.72,1.88,.28);
 sign(ad,0,0,22.23,4.8,6.55,1.68);
 for(const x of [-1.6,1.6])box(ad,light,x,24.63,0,2.42,1.53,2.8);
}
function railwayArcade(a,root,p){
 const {group,box,pane,sign,stone,iron,light,amber}=a;
 const g=group(root,p.kind,p.x,p.z,p.turn);
 box(g,stone,0,3.62,-.28,p.width,7.24,p.depth-.56,true);
 box(g,iron,0,8.68,-.25,13.64,3.34,19.5,true);
 box(g,stone,0,11.3,0,14,.52,19.96,true);
 box(g,light,0,11.81,0,14.24,.48,20.23);
 for(const x of [-5,5]){
  box(g,light,x,12.62,0,2.9,1.16,8.5);
  for(let i=0;i<7;i++)box(g,iron,x,12.35+i*.1,4.28,2.8,.053,.12);
 }
 for(let i=0;i<4;i++){
  const facade=group(g,'concourse-bay',0,0,i*Math.PI/2);
  const side=i%2===1,face=side?7:i===0?9.44:10,w=side?20:14,bays=side?7:5;
  for(let k=0;k<bays;k++){
   const x=(k+.5)*w/bays-w/2;
   for(const [j,y] of [1.65,5.4,8.9].entries()){
    const z=face+(j===2?(side?-.12:.34):.025);
    pane(facade,x,y,z,w/bays-.14,j?2.08:2.72,(i+k)%8,j?(j+k)%7+1:0);
   }
   box(facade,light,x,1.62,face+.1,.07,2.72,.13);
   box(facade,iron,x-w/bays*.46,5.59,face+.11,.13,10.99,.21);
  }
  box(facade,iron,0,3.49,face+.18,w,.85,.32);
  box(facade,amber,0,3.04,face+.37,w-.55,.055,.09);
  box(facade,light,0,4.09,face+.27,w-.05,.21,.95);
  sign(facade,side?13:14,0,3.49,face+.365,3.47,.72);
  // The return at the portal joint meets a real suspended passage, not
  // a bridge protruding through a wall at ground level.
  if(!side&&i===0)for(const x of [-5.42,5.42])
   box(facade,stone,x,5.55,face+.29,.56,11.1,.55);
 }
}
function eastConcourse(a,root){
 const {group,box,beam,pane,sign,stone,iron,light,amber}=a;
 const g=group(root,'east-station-passage',35,120);
 // 7.1 metres clear over both traffic lanes. An enclosed transfer gallery
 // between station buildings, with its girders retained on the upper storeys.
 box(g,iron,0,7.32,0,6.94,.42,20.48,true);
 box(g,stone,0,10.73,0,7,.26,20.56,true);
 box(g,iron,0,10.94,0,7.12,.17,20.74);
 for(let i=-5;i<=5;i++){
  box(g,iron,0,7.08,i*1.99,6.85,.13,.21);
  box(g,amber,0,6.998,i*1.99,3.92,.03,.09);
 }
 for(const s of [-1,1]){
  const f=group(g,'glazed-passage',s*3.4,0,s*Math.PI/2);
  for(let i=0;i<10;i++){
   const x=i*2-9;
   pane(f,x,9.05,.01,1.97,3.08,(i*3)%8,2+i%5);
   box(f,iron,x-1,9.05,.085,.11,3.11,.11);
   beam(f,light,[x-1,i%2?10.5:7.6,.145],[x+1,i%2?7.6:10.5,.145],.135);
  }
  box(f,iron,0,7.68,.18,20.51,.36,.15);
  box(f,iron,0,8.89,.23,7.68,1.6,.14);
  sign(f,3,0,8.89,.309,7.43,1.36);
 }
}
// A narrow, backlit shopping street: shops carry their own equipment and
// overhead wiring. No free-standing props in the walking/driver clearance.
function lanternLane(a,root){
 const {group,box,beam,iron,light,amber,sign}=a;
 const g=group(root,'shibuya-lane',22,92);
 for(const offset of [-.62,0,.76]){
  for(let i=0;i<6;i++){
   const h=j=>5.6+.38*Math.cos(j*Math.PI/3)+offset*.4;
   beam(g,iron,[-4.52+i*1.05,h(i),offset],[-4.52+(i+1)*1.05,h(i+1),offset],.03);
  }
 }
 for(const side of [-1,1]){
  const x=side<0?-4.52:1.78;
  box(g,iron,x,5.28,0,.12,2.1,.12);
  box(g,light,x,5.94,0,.15,.1,2.11);
  box(g,amber,x-side*.17,4.82,0,.43,.09,.91);
 }
 box(g,iron,-1.37,4.97,0,3.9,1.23,.1);
 for(const i of [-1,1]){
  sign(g,10,-1.37,4.97,i*.078,3.74,1.08,i<0?Math.PI:0);
 }
 for(const x of [-2.87,.13])box(g,iron,x,5.65,0,.06,.95,.06);
}

// Raised masonry seats and riveted steel or timber edge rails. The spans
// extend into both quays with joint strips and contrasting footway aprons.
// No cross-member intrudes into any carriageway or the walking centerline.
function canalBridge(a,root,b,index){
 const {group,box,form,beam,iron,light,oak,slate,cedar,amber,stone,sign}=a;
 const g=group(root,b.id+'-span',b.x,b.z);
 const timber=!!b.pedestrian,deck=timber?oak:slate;
 const material=timber?cedar:index===0?iron:light;
 const end=b.width/2,edge=b.depth/2-.14;
 box(g,deck,0,b.y-.13,0,b.width,.26,b.depth,true);
 for(const side of [-1,1]){
  box(g,stone,side*4.24,-.64,0,.52,1.36,b.depth+.08);
  box(g,material,side*4.18,b.y+.013,0,.09,.022,b.depth-.2);
  box(g,material,0,.37,side*edge,8.5,.085,.11);
  box(g,material,0,1.16,side*edge,8.5,.14,.17);
  box(g,material,0,.12,side*edge,8.5,.16,.22);
  for(let j=0;j<=12;j++){
   const x=-4.2+.7*j;
   box(g,material,x,.64,side*edge,j%3===0?.15:.055,1.15,.11);
   if(!timber&&j<12)
    beam(g,material,[x,j%2?.38:1.13,side*edge],[x+.7,j%2?1.13:.38,side*edge],.044);
  }
  for(const x of [-4.2,4.2]){
   box(g,material,x,.78,side*edge,.27,1.44,.26);
   box(g,deck,x,1.48,side*edge,.37,.1,.36);
   if(timber){
    box(g,cedar,x,1.95,side*edge,.12,1.2,.12);
    box(g,amber,x,2.52,side*edge,.39,.63,.4);
    for(const v of [-1,1])box(g,cedar,x+v*.185,2.52,side*edge,.038,.67,.45);
    form(g,'cone',iron,x,2.978,side*edge,.47,.33,.47);
   }
  }
  // Directional tactile bands at the road edge, framed panel clear of cars.
  if(!timber){
   box(g,0xc9af6f,0,.137,side*6.61,b.width-.08,.015,.31);
   for(let j=-5;j<=5;j++)box(g,iron,j*1.3,.136,side*7.2,.9,.016,.11);
  }
  box(g,iron,0,.745,side*edge,2.67,.68,.16);
  sign(g,index,0,.745,side*(edge-.093),2.53,.57,side<0?0:Math.PI);
  sign(g,index,0,.745,side*(edge+.093),2.53,.57,side>0?0:Math.PI);
 }
 if(timber){
  for(let j=-18;j<=18;j++)
   box(g,cedar,j*.397,b.y+.009,0,.022,.012,b.depth-.27);
  for(const s of [-1,1]){
   box(g,stone,s*(end+4.55),.017,0,9.1,.076,5.96);
   for(let i=0;i<8;i++)
    box(g,slate,s*(end+i*1.12+.4),.061,0,.041,.008,5.84);
  }
 }
}
function akariCanal(a,root,plan){
 const {group,box,iron,light,stone,meshes,THREE,amber}=a;
 const water=meshes.special('osaka-water',{color:0x385e62,roughness:.29,metalness:.40});
 // Keep the sightline alive beyond the playable extent. No glassy flat
 // backdrop or skyline building at the south end of the river.
 box(root,water,0,-1.14,135.5,8,.08,221);
 const spans=plan.bridges.filter(b=>!b.core);
 spans.forEach((b,i)=>canalBridge(a,root,b,i));
 const edges=quaySections(spans,228);
 const points=[],hues=[];
 const tint=[0xe4b783,0xe46b48,0x69b8c7,0xf4d57c].map(c=>new THREE.Color(c));
 for(const [i,[start,end]] of edges.entries()){
  const z=(start+end)/2,len=end-start;
  for(const s of [-1,1]){
   const quay=group(root,'canal-quay',s*4.1,z);
   box(quay,stone,0,-.76,0,.2,1.73,len);
   box(quay,light,s*.078,.128,0,.26,.1,len);
   for(const y of [.5,1.09])box(quay,iron,s*.11,y,0,.061,.072,len);
   const posts=Math.ceil(len/2.86);
   for(let j=0;j<=posts;j++){
    box(quay,iron,s*.11,.586,-len/2+j*len/posts,.09,1.04,.09);
    if(j%4===0){
     const offset=-len/2+j*len/posts;
     box(quay,light,s*.11,1.12,offset,.16,.084,.16);
     box(quay,amber,s*.11,1.24,offset,.119,.16,.121);
     box(quay,iron,s*.11,1.34,offset,.185,.05,.18);
    }
   }
   for(let j=0;j<Math.floor(len/3.8);j++)for(let k=0;k<10;k++){
    const seed=i*23+j*7+k+s;
    const x=s*(3.71-k*.29),zz=start+1.05+j*3.8+Math.sin(seed*22)*.54;
    const w=.07+.03*Math.sin(seed),d=(.26+.19*Math.cos(seed))*(1-k*.055);
    const hue=tint[(i+j+(s<0?1:0))%4];
    for(const [u,v] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
     points.push(x+u*w,-1.092,zz+v*d);
     hues.push(hue.r,hue.g,hue.b);
    }
   }
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(hues,3));geo.computeVertexNormals();
 const mat=meshes.special('akari-wake',{vertexColors:true,transparent:true,opacity:.48,depthWrite:false});
 const glints=meshes.custom(root,geo,mat);glints.castShadow=glints.receiveShadow=false;
}
// A translucent barrel arcade, lit down its unobstructed 7.6 m aisle. At the
// center it breaks into an open public street aligned with the wooden bridge.
function marketCanopy(a,root,z){
 const {box,beam,group,sign,meshes,iron,light,amber}=a;
 const g=group(root,'covered-market',-42,z);
 const roof=meshes.special('canopy-opal',{color:0xcbd9d7,transparent:true,opacity:.56,roughness:.39,depthWrite:false});
 const curve=i=>[i*.975,7.47-.105*i*i];
 for(let i=-4;i<4;i++){
  const [x,y]=curve(i),[x2,y2]=curve(i+1);
  box(g,roof,(x+x2)/2,(y+y2)/2,0,Math.hypot(x2-x,y2-y),.036,23.84).rotation.z=Math.atan2(y2-y,x2-x);
  box(g,light,x,y,0,.071,.13,23.9);
  for(const dz of [-11.9,-6,0,6,11.9])beam(g,iron,[x,y,dz],[x2,y2,dz],.12);
 }
 for(const side of [-1,1]){
  box(g,iron,side*3.8,5.73,0,.36,.29,23.9);
  box(g,amber,side*3.61,5.61,0,.09,.07,23.5);
  box(g,iron,0,5.77,side*11.88,7.68,.27,.24);
  box(g,iron,0,6.35,side*11.94,4.85,1.15,.18);
  sign(g,z<110?10:12,0,6.35,side*12.05,4.69,1.07,side<0?Math.PI:0);
  sign(g,side<0?3:11,0,6.35,side*11.83,4.69,1.07,side<0?0:Math.PI);
 }
}

// A slow, unbranded oval observation wheel facing the river, with level
// suspended cabins rather than spokes rotating straight through the shops.
// Reference to the skyline silhouette only: https://www.donki.com/kanransha/
function riverWheel(a,root,p){
 const {THREE,meshes,group,box,beam,form,sign,stone,iron,light,amber}=a;
 const g=group(root,'canal-wheel',p.x-1.62,p.z,p.turn);
 merchantRow(a,root,p,0);
 const ring=meshes.special('akari-wheel-rim',{color:0xe6a530,emissive:0xe79234,roughness:.43,metalness:.22});
 ring.userData.tokyoNight={day:.04,night:.72};
 const center=15,r1=6.5,r2=9.55,cap=2.55;
 const pos=(angle,offset=0)=>[
  Math.sin(angle)*(r1+offset),center+Math.cos(angle)*(r2+offset),cap,
 ];
 for(let i=0;i<36;i++){
  const u=i*Math.PI/18,v=(i+1)*Math.PI/18;
  beam(g,ring,pos(u,.51),pos(v,.51),.31);
  beam(g,ring,pos(u,-.51),pos(v,-.51),.31);
  beam(g,light,pos(u,-.42),pos(v,.42),.089);
  beam(g,amber,pos(u,.67),pos(v,.67),.063);
 }
 for(const s of [-1,1]){
  beam(g,iron,[s*6.2,10.88,.04],[s*6.2,18,2.53],.34);
  beam(g,light,[s*5.37,10.89,.04],[s*2.95,23.48,2.53],.35);
  beam(g,iron,[s*5.57,10.87,2.45],[s*.81,24.3,2.54],.31);
  beam(g,iron,[s*6.27,15.5,2.61],[s*3.27,22.91,2.61],.13);
  for(let k=0;k<4;k++)beam(g,light,[s*(5.97-.64*k),15.05+k*2,2.56],[s*(3.77-.52*k),15.05+k*2,1.16+.35*k],.09);
 }
 box(g,iron,0,14.37,2.45,11.9,.21,.27);
 box(g,stone,0,15.4,2.46,6,1.9,.69);
 sign(g,15,0,15.42,2.85,5.88,1.57);
 form(g,'cylinder',iron,0,14,2.41,.58,1.44,.58).rotation.x=Math.PI/2;
 // Reuse one registered box geometry; manage instance buffers separately.
 const template=box(g,iron,0,0,0,.1,.1,.1);
 template.removeFromParent();
 const count=14,mat=new THREE.Matrix4();
 const parts=[[0,.94,.13,.75,iron],[.48,1.24,.19,.81,ring],[-.47,1.28,.41,.82,ring],[.06,1.18,.71,.78,iron],[.07,1.07,.55,.87,light]];
 const cabins=parts.map(([, , , , material])=>{
  const m=new THREE.InstancedMesh(template.geometry,material,count);
  m.name='level-gondolas';m.castShadow=false;m.receiveShadow=true;m.userData.worldBatch=false;
  m.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,center,4),12);g.add(m);
  return m;
 });
 let angle=0;
 function place(){
  for(let i=0;i<count;i++){
   const [x,y]=pos(i*Math.PI*2/count+angle);
   for(let j=0;j<parts.length;j++){
    const [dy,w,h,d]=parts[j];
    mat.makeScale(w,h,d).setPosition(x,y+dy,j===0?2.97:3.66);
    cabins[j].setMatrixAt(i,mat);
   }
  }
  for(const m of cabins)m.instanceMatrix.needsUpdate=true;
 }
 place();
 return {
  update(dt,time,reduced){if(!reduced&&dt>0){angle=(angle+Math.min(dt,.12)*.043)%(Math.PI*2);place();}},
  dispose(){for(const m of cabins){m.removeFromParent();m.dispose();}},
 };
}

// Four curbside masts, not a wall across the crossing. The same phase
// function governs the lamps, the approaching buses and diagonal walkers.
function scrambleSignals(a,root){
 const {group,box,form,beam,iron,light,sign,meshes}=a;
 const channels=[];
 const tones={red:0xf2412b,amber:0xfdb23b,green:0x25c788};
 function lens(axis,key){
  const color=tones[key];
  const mat=meshes.special('shibuya-'+axis+'-'+key,{color,emissive:color,roughness:.27});
  channels.push({axis,key,mat,color});return mat;
 }
 const ns={},ew={};
 for(const key of Object.keys(tones)){
  ns[key]=lens('ns',key);ew[key]=lens('ew',key);
 }
 const walking=lens('walk','green'),standing=lens('walk','red');
 for(const {x,z} of signalPads){
  const sx=Math.sign(x),sz=Math.sign(z-120),along=sx===sz;
  const g=group(root,'scramble-signal',x,z);
  form(g,'cylinder',iron,0,3.59,0,.092,7.11,.092);
  form(g,'cylinder',light,0,.34,0,.146,.58,.146);
  box(g,iron,0,1.3,0,.32,.64,.28);
  for(let j=0;j<3;j++)box(g,light,0,1.39-j*.06,0,.33,.016,.29);
  const arm=along?[-sx*3.82,5.98,0]:[0,5.98,-sz*6.55];
  beam(g,iron,[0,5.98,0],arm,.122);
  beam(g,light,[0,6.93,0],[arm[0]*.86,6,arm[2]*.86],.061);
  const yaw=along?(sz>0?Math.PI:0):-sx*Math.PI/2;
  const face=group(g,'signal-head',arm[0],arm[2],yaw);
  box(face,iron,0,5.59,0,1.44,.52,.26);
  for(const side of [-1,1])box(face,iron,side*.49,5.89,0,.068,.32,.1);
  for(const [j,key] of ['green','amber','red'].entries()){
   const x=(j-1)*.445;
   form(face,'detail',along?ns[key]:ew[key],x,5.59,.146,.172,.172,.062);
   box(face,iron,x,5.79,.231,.396,.042,.27);
  }
  // Motorists can read the junction plate from either approach. Keep the
  // traffic lenses directional but give their rear shell a galvanised spine.
  box(face,light,0,5.59,-.143,1.36,.095,.052);
  for(const u of [-1,1])box(face,light,u*.49,5.59,-.156,.066,.37,.056);
  if(along){
   const board=group(g,'crossing-plate',arm[0]*.42,0,yaw);
   box(board,iron,0,6.56,0,3.18,.97,.135);
   sign(board,0,0,6.56,.081,3.1,.89);
   sign(board,0,0,6.56,-.081,3.1,.89,Math.PI);
   for(const u of [-1,1])box(board,light,u*1.07,6.05,0,.057,.21,.08);
  }
  const f=group(g,'foot-signal',-sx*.13,-sz*.28,Math.atan2(-sx,-sz));
  box(f,iron,0,2.63,0,.47,.91,.24);
  box(f,iron,0,2.63,-.21,.11,.1,.41);
  box(f,iron,0,3.07,.13,.51,.048,.27);
  for(const [k,mat] of [standing,walking].entries()){
   const y=k?2.4:2.83,step=k?.092:.037;
   form(f,'detail',mat,0,y+.118,.134,.041,.041,.023);
   box(f,mat,0,y+.01,.143,.064,.13,.033);
   for(const side of [-1,1]){
    beam(f,mat,[0,y-.05,.143],[side*step,y-.15,.143],.037);
    beam(f,mat,[0,y+.052,.143],[side*.085,y+(k&&side>0?.063:-.022),.143],.032);
   }
  }
 }
 let prev='';
 function update(dt,time,reduced){
  const phase=tokyoCrossing(reduced?0:time);
  const token=phase.ns+phase.ew+phase.walk;
  if(prev===token)return;prev=token;
  for(const {axis,key,mat,color} of channels){
   const on=axis==='walk'?phase.walk===(key==='green'):phase[axis]===key;
   mat.color.setHex(on?color:0x202d2f);mat.emissiveIntensity=on?1.39:0;
  }
 }
 update(0,0,true);
 return {update};
}

// A tied-up work skiff, mooring lines and fenders sit in the channel, not
// across the promenade. Low enough to fit beneath the flat bridge deck.
function mooring(a,root){
 const {group,box,beam,form,iron,light,oak,fabric,amber}=a;
 const g=group(root,'tied-up-work-skiff',-2.8,86);
 box(g,iron,0,-1.014,0,1.32,.27,3.53);
 box(g,oak,0,-.872,0,1.13,.054,3.23);
 for(const s of [-1,1]){
  box(g,light,s*.626,-.882,0,.112,.39,3.58);
  box(g,iron,s*.632,-.676,0,.148,.067,3.62);
  const side=box(g,light,s*.339,-.896,-2.15,.122,.39,1.01);
  side.rotation.y=s*.634;
  beam(g,iron,[s*.64,-.677,-1.77],[s*.034,-.677,-2.54],.13);
  box(g,oak,0,-.73,s*.88,1.19,.076,.32);
  form(g,'detail',iron,-.68,-.941,s*1.14,.13,.21,.25);
  beam(g,oak,[-.57,-.65,s*1.52],[-1.32,.49,s*2.83],.045);
 }
 box(g,light,0,-.884,1.77,1.22,.39,.12);
 box(g,fabric,-.18,-.607,.89,.43,.19,.29);
 box(g,iron,.22,-.543,1.76,.29,.53,.26);
 for(const z of [86,147]){
  for(const side of [-1,1]){
   const dock=group(root,'quay-reflector',side*4.07,z,side*Math.PI/2);
   // Keep bridge mouths completely clear; only fixed bank walls carry a ladder.
   for(const x of [-.28,.28])box(dock,light,x,-.47,-.19,.06,1.52,.06);
   for(const y of [-.94,-.67,-.4,-.13,.14])box(dock,iron,0,y,-.19,.56,.05,.06);
   box(dock,amber,0,.52,-.119,.21,.22,.11);
  }
 }
}
export function addLocalFeatures({meshes,root,THREE,plan,district=plan.district,glass}){
 const a=japanArtwork(meshes,THREE,district,glass);
 let dynamic;
 for(const [i,p] of plan.blocks.entries()){
  if(p.auto)continue;
  if(p.kind==='screen-corner')screenCorner(a,root,p);
  else if(p.kind==='rail-concourse')railwayArcade(a,root,p);
  else if(p.kind==='gondola-wheel')dynamic=riverWheel(a,root,p);
  else merchantRow(a,root,p,i);
 }
 if(district==='osaka'){
  akariCanal(a,root,plan);mooring(a,root);marketCanopy(a,root,83);marketCanopy(a,root,135);
 }else{
  eastConcourse(a,root);lanternLane(a,root);dynamic=scrambleSignals(a,root);
 }
 projectingSigns(a,root,plan);
 return dynamic;
}
