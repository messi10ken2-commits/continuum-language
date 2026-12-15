import * as THREE from 'three';

// Original canal festival poster and inflated fugu. No remote images.
export function makeDotonboriLandmarks(root,meshes){
 const {shape,surface,sign}=meshes;
 const box=(m,p,s)=>shape(root,'box',m,p,s),metal=surface('metal',1,0x596465);
 const lantern=meshes.canvasMaterial('suito-taiko',(c,n)=>{
  const blue='#0636a0',cream='#fff8dc',red='#ff3b22',gold='#ffcd47';
  const sky=c.createLinearGradient(0,120,0,n);
  sky.addColorStop(0,'#002881');sky.addColorStop(.62,'#0067c9');sky.addColorStop(1,'#031d69');
  c.fillStyle=sky;c.fillRect(0,0,n,n);
  const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();};
  const stroke=(color,w,...p)=>{
   c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
   c.strokeStyle=color;c.lineWidth=w;c.stroke();
  };
  c.lineCap='round';c.lineJoin='round';
  // Bursts of light, a festival drummer in profile and an offset lacquer drum.
  for(let i=0;i<26;i++){
   const a=i*2*Math.PI/26,r=242+i%4*30;
   stroke(i%3?'#80daff':gold,7,[500+Math.cos(a)*r,557+Math.sin(a)*r],[500+Math.cos(a)*449,557+Math.sin(a)*346]);
  }
  stroke(cream,72,[355,641],[241,729],[139,873]);
  stroke(cream,74,[364,642],[529,715],[533,869]);
  stroke(cream,97,[418,464],[346,626]);
  stroke(cream,48,[409,472],[240,406],[253,302]);
  stroke(gold,22,[238,309],[462,211]);
  stroke(cream,54,[426,480],[482,528],[620,480]);
  stroke(gold,22,[607,476],[754,565]);
  disc(452,367,70,cream);
  stroke(red,25,[381,350],[516,337]);
  stroke(red,25,[389,351],[341,323],[315,331]);
  stroke(red,39,[286,563],[427,602]);
  stroke(blue,17,[431,440],[408,490],[359,448]);
  for(const x of [675,850])stroke(gold,30,[765,739],[x,881]);
  disc(770,683,167,blue);disc(770,683,151,red);disc(770,683,120,cream);
  for(let i=0;i<18;i++)disc(770+135*Math.cos(i*Math.PI/9),683+135*Math.sin(i*Math.PI/9),6,gold);
  c.fillStyle=cream;c.fillRect(0,0,n,178);
  c.textAlign='center';c.fillStyle=red;c.font='900 155px sans-serif';c.fillText('浪花太鼓',512,149);
  c.fillStyle=cream;c.font='bold 78px sans-serif';c.fillText('OSAKA  /  TAIKO',512,981);
  c.strokeStyle=cream;c.lineWidth=23;c.strokeRect(11,11,n-22,n-22);
  c.fillStyle='#0c20351c';
  for(let i=0;i<n;i+=5)c.fillRect(0,i,n,1);
  for(let i=0;i<n;i+=128)c.fillRect(i,0,2,n);
 },{emissive:0xffffff,emissiveIntensity:.39,roughness:.6});
 lantern.emissiveMap=lantern.map;lantern.userData.tokyoNight={day:.39,night:1.52};
 // Set back from the movement bounds; clear of the two enterable shops.
 box(surface('concrete',6,0x958c80),[5,9,-28],[9.5,18,5]);
 box(metal,[5,12,-25.38],[8,12.5,.3]);
 const panel=meshes.custom(root,new THREE.PlaneGeometry(7.7,12.2),lantern);panel.name='浪花太鼓 / Osaka Taiko';panel.position.set(5,12,-25.2);
 // Galvanised maintenance rails, panel returns, roof supports and storefront glazing.
 for(const side of [-1,1]){
  box(metal,[5+side*4.07,12,-25.39],[.11,12.65,.58]);
  for(let j=0;j<7;j++)box(metal,[5+side*4.25,6.2+j*1.9,-25.41],[.42,.085,.23]);
 }
 for(const y of [5.71,18.31]){
  box(metal,[5,y,-25.25],[8.6,.12,.85]);
  box(metal,[5,y+.41,-24.89],[8.55,.04,.04]);
  for(let j=0;j<=8;j++)box(metal,[.76+j*1.06,y+.2,-24.89],[.04,.4,.04]);
 }
 for(let j=0;j<3;j++){
  box(metal,[2+j*2.8,18.48,-27.8],[2,.96,1.7]);
  for(let k=0;k<4;k++)box(0x263d42,[2+j*2.8,18.2+k*.18,-26.925],[1.73,.08,.055]);
 }
 for(let j=0;j<6;j++){
  box(0x263d42,[1.25+j*1.5,2,-25.42],[1.42,3.7,.14]);
  box(metal,[1.25+j*1.5,2.89,-25.32],[1.44,.06,.08]);
 }
 sign(root,'道頓堀 / DOTONBORI',[5,4.7,-25.15],7.6,'#285363');
 // Dense, individually framed commercial fronts along both walking banks.
 const labels=[['串かつ','揚げたて いらっしゃい'],['らーめん','自家製麺 ・ 濃厚だし'],['お好み焼','大阪の味'],['居酒屋','本日おすすめ'],['喫茶','珈琲と甘いもの']];
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const g=new THREE.Group();g.position.set(side*28,0,-20+i*10);g.rotation.y=-side*Math.PI/2;root.add(g);
  const b=(m,p,s)=>shape(g,'box',m,p,s),[name,sub]=labels[(i+(side>0?2:0))%5];
  b(surface('concrete',4,[0x796b59,0xa19c89,0x6e7c78][i%3]),[0,4.7,-1.8],[8.8,9.4,3.6]);
  b(0x263d42,[0,1.5,.04],[7.6,2.8,.08]);
  for(const x of [-3.8,0,3.8])b(metal,[x,1.6,.13],[.1,3.2,.18]);
  b(surface('fabric',2,[0x963e30,0x345951,0xc29a56][i%3]),[0,3.35,.7],[8.5,.16,1.6]);
  sign(g,name,[0,4.4,.13],7.6,['#8d332c','#1e5354','#9c772b'][i%3],'#fff5df',{height:.65});
  sign(g,sub,[0,2.7,.19],6.2,'#e0c598','#443729',{height:.4});
  for(const x of [-2.8,-1.4,1.4,2.8]){
   const lantern=shape(g,'sphere',0xe4b676,[x,2,.8],[.22,.36,.22],true);lantern.material.userData.tokyoNight={day:.12,night:.7};
  }
  for(const x of [-2.5,2.5]){
   b(0x363f3e,[x,.5,.45],[1.5,1,.6]);b(0xc09b63,[x,1.02,.45],[1.6,.06,.7]);
   for(let k=0;k<5;k++)shape(g,'cylinder',0x7c915e,[x-.5+k*.25,1.2,.45],[.08,.3,.08]);
  }
  for(const y of [6.1,8])for(const x of [-2.8,0,2.8])b(0x40545c,[x,y,.05],[1.9,1.1,.08]);
  b(metal,[3.4,6.7,.45],[1.1,.65,.6]);
 }
 // Fugu balloon over the food shop: pale belly, dorsal spikes, eyes, fins,
 // open puckered mouth and wire suspension rather than a featureless sphere.
 const fish=new THREE.Group();fish.position.set(-16,6.8,-7);root.add(fish);
 shape(fish,'sphere',0xc7c3a4,[0,0,0],[1.55,1.25,1]);
 shape(fish,'sphere',0xeee5c7,[0,-.35,.12],[1.38,.85,.95]);
 for(const side of [-1,1]){
  shape(fish,'sphere',0xefdfb6,[side*1.45,-.05,0],[.4,.13,.5]);
  shape(fish,'sphere',0xe8e5d7,[side*.65,.4,.79],[.29,.29,.17]);
  shape(fish,'sphere',0x1e3032,[side*.65,.4,.94],[.12,.15,.06]);
 }
 shape(fish,'sphere',0xbcb18a,[0,-.05,1],[.33,.28,.16]);
 shape(fish,'sphere',0x4c5142,[0,-.04,1.14],[.15,.12,.025]);
 for(let i=0;i<9;i++){
  const a=i*.7;shape(fish,'sphere',0x797e66,[Math.cos(a)*1.3,.3+Math.sin(a)*.65,-.45],[.09,.12,.09]);
 }
 shape(fish,'sphere',0xa4aa88,[0,1.18,-.05],[.55,.22,.5]);
 for(const x of [-1,1])shape(fish,'cylinder',metal,[x,1.8,0],[.015,1.5,.015]);
 sign(root,'ふぐ料理',[-16,5.1,-6.95],2.8,'#24494e');
 // Small signs stay in their own facade bands, separate from shop name signs.
 shape(root,'box',0x47585b,[-11.5,5.3,-24],[.1,10.6,.12]);
 shape(root,'box',0x47585b,[-8.8,10.75,-24],[5.6,.09,.15]);
 for(const x of [-10.8,-6.8])box(metal,[x,10.42,-24.13],[.085,.72,.08]);
 box(metal,[-8.8,10,-24.12],[5.18,1,.16]);
 sign(root,'くいだおれの街',[-8.8,10,-24],5,'#943b30');
 for(const x of[13.5,18.5]){
  box(metal,[x,11.32,-21],[.12,2.76,.12]);
  box(metal,[x,10.01,-19.6],[.12,.12,3]);
  box(metal,[x,12.3,-21.12],[.07,.8,.08]);
 }
 shape(root,'box',0x47585b,[16,12.7,-21],[5.2,.09,.15]);
 sign(root,'道頓堀',[16,12,-21],4.5,'#a34b2d');
}
