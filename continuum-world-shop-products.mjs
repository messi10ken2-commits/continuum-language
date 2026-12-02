import {loadRetailSurface} from './continuum-world-retail-textures.mjs';
import * as THREE from 'three';
import {worldProductModel,shopProductRevision} from './continuum-world-product-catalog.mjs';
import {worldStockFor} from './continuum-world-experience.mjs';

const factories=new WeakMap();
// Only one organic atlas, shared geometry and a small set of materials per room.
// Products are batched with the fixtures; no per-item animation or WebGL context.
export function shopProductFactory(meshes,language='ja'){
 let languages=factories.get(meshes);if(!languages)factories.set(meshes,languages=new Map());
 if(languages.has(language))return languages.get(language);
 let ready=Promise.resolve(),cancelled=false;
 const atlas=meshes.canvasMaterial('retail-organic-atlas',(ctx,n)=>{
  const colors=['#b84428','#ed9a27','#9f9f48','#b57a3d','#ebd7ab','#56321b','#e6d5b2','#e7ad42','#c58d45'];
  colors.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(i%3*n/3,Math.floor(i/3)*n/3,n/3,n/3);});
  ready=loadRetailSurface().then(image=>{if(image&&!cancelled){ctx.drawImage(image,0,0,n,n);atlas.map.needsUpdate=true;}});
 },{roughness:.65});
 atlas.addEventListener('dispose',()=>{cancelled=true;});
 const cache=new Map(),geometryCache=new Map();
 const mat=(name,color,roughness=.6,metalness=0)=>meshes.special('retail-'+name,{color,roughness,metalness});
 const cream=mat('porcelain',0xf2ece0,.22),metal=mat('brushed-steel',0xb7c1be,.26,.65),leaf=mat('leaves',0x41673b,.7),stem=mat('stem',0x775132,.9),paper=mat('paper-edges',0xe7dcc4,.85),tomato=mat('tomato',0xc74422,.35),cheese=mat('cheese',0xf1cc71,.65),lettuce=mat('lettuce',0x6e8f36,.7),dark=mat('dark',0x25352c,.5),rice=mat('rice',0xf1ecda,.72),sauce=mat('sauce',0x4b2817,.24);
 const photo=(name,tile,roughness=.65)=>({material:meshes.special('retail-photo-'+name,{color:0xffffff,map:atlas.map,roughness,...(meshes.physical?{bumpMap:atlas.map,bumpScale:.002}: {})}),tile});
 const skin=[photo('apple',0,.35),photo('orange',1,.65),photo('pear',2,.56)],crust=photo('bread',3,.8),crumb=photo('crumb',4,.88),coffee=photo('coffee',5,.24),card=photo('card',6,.9),custard=photo('custard',7,.35),pastry=photo('pastry',8,.7);
 function mesh(parent,key,make,material,p=[0,0,0],s=[1,1,1],r=[0,0,0]){
  const tile=material.tile,base=material.material||material,id=key+':'+(tile??'plain');
  if(!geometryCache.has(id)){
   const g=make();const uv=g.attributes.uv;
    if(g.type==='ExtrudeGeometry'){
     g.computeBoundingBox();const lo=g.boundingBox.min,span=g.boundingBox.getSize(new THREE.Vector3()),p=g.attributes.position,n=g.attributes.normal;
     for(let i=0;i<uv.count;i++){const top=Math.abs(n.getY(i))>.5;uv.setXY(i,top?(p.getX(i)-lo.x)/span.x:Math.abs(n.getX(i))>.5?(p.getZ(i)-lo.z)/span.z:(p.getX(i)-lo.x)/span.x,top?(p.getZ(i)-lo.z)/span.z:(p.getY(i)-lo.y)/span.y);}
    }
if(tile!==undefined)for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,(tile%3+.025+u*.95)/3,1-(Math.floor(tile/3)+.025+(1-v)*.95)/3);}
   geometryCache.set(id,g);
  }
  const m=meshes.custom(parent,geometryCache.get(id),base);m.position.set(...p);m.scale.set(...s);m.rotation.set(...r);return m;
 }
 const box=(g,m,p,s)=>mesh(g,'box',()=>new THREE.BoxGeometry(1,1,1),m,p,s);
 const ball=(g,m,p,s,seed=0)=>{const small=Math.max(...s)<.045,segments=m===sauce?[8,4]:small?[12,6]:[12,8];return mesh(g,'organic-'+seed+'-'+segments.join('-'),()=>{const geo=new THREE.SphereGeometry(1,...segments),v=geo.attributes.position;for(let i=0;i<v.count;i++){const x=v.getX(i),y=v.getY(i),z=v.getZ(i),k=1+.035*Math.sin(x*11+z*7+seed)*Math.sin(y*13);v.setXYZ(i,x*k,y*(.98+.025*Math.cos(x*8)),z*k);}geo.computeVertexNormals();return geo;},m,p,s);};
 const cyl=(g,m,p,r,h,rt=r)=>mesh(g,'cylinder-'+rt/r,()=>new THREE.CylinderGeometry(rt/r,1,1,12),m,p,[r,h,r]);
 const ring=(g,m,p,r,t,rot=[Math.PI/2,0,0])=>mesh(g,'ring-'+t/r,()=>new THREE.TorusGeometry(1,t/r,4,16),m,p,[r,r,r],rot);
 const lathe=(g,name,profile,m,p=[0,0,0],s=[1,1,1])=>mesh(g,name,()=>new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),12),m,p,s);
 function fruit(g,key){const i=key==='orange'?1:key==='pear'?2:0;
  if(i===2)lathe(g,'pear',[[0,0],[.06,.015],[.088,.055],[.077,.105],[.045,.15],[.025,.19],[0,.195]],skin[i]);
  else ball(g,skin[i],[0,.078,0],[.083,.077,.08],i);
  cyl(g,stem,[0,i===2?.203:.16,0],.004,.027,.003);
  const l=mesh(g,'leaf',()=>new THREE.SphereGeometry(1,6,4),leaf,[.018,i===2?.209:.17,0],[.032,.003,.013]);l.rotation.z=.25;
 }
 function slice(g,material,p,w,h,d){
  return mesh(g,'bakery-slice',()=>{const s=new THREE.Shape();s.moveTo(-.38,-.5);s.quadraticCurveTo(-.5,-.5,-.5,-.36);s.lineTo(-.5,.24);s.bezierCurveTo(-.5,.68,.5,.68,.5,.24);s.lineTo(.5,-.36);s.quadraticCurveTo(.5,-.5,.38,-.5);s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:5});geo.rotateX(-Math.PI/2);return geo;},material,p,[w,h,d]);
 }
 function tomatoTopping(g,x,y,z,count=8){for(let i=0;i<count;i++){const a=i*2.399,r=.018+.012*(i%3);const piece=box(g,tomato,[x+Math.sin(a)*r,y+.003*(i%2),z+Math.cos(a)*r],[.018,.008,.014]);piece.rotation.y=a;}cyl(g,mat('olive-oil',0xaa963e,.2),[x+.013,y-.004,z],.018,.001);}
 function bread(g,key){
  if(key==='bagel'){
   ring(g,crust,[0,.06,0],.085,.035);ring(g,crumb,[0,.046,0],.083,.032);
   for(let n=0;n<12;n++){const a=n*2.399;ball(g,paper,[Math.sin(a)*.087,.084+(n%3)*.005,Math.cos(a)*.087],[.007,.003,.002],0);}
  }else if(key==='cheese-bread'){
   for(const [x,z]of[[-.075,0],[.075,0],[0,.09]])ball(g,pastry,[x,.045,z],[.06,.047,.059],1);
  }else if(key==='toast'){
   slice(g,crust,[0,0,0],.18,.023,.14);slice(g,crumb,[0,.022,0],.16,.006,.125);for(const x of[-.04,.04])tomatoTopping(g,x,.034,0);
  }else if(key==='sandwich'){
   for(const y of[.027,.09])ball(g,crust,[0,y,0],[.145,.027,.055],0);
   box(g,crumb,[0,.052,0],[.26,.03,.086]);for(let i=0;i<5;i++)ball(g,lettuce,[-.1+i*.05,.055,.017+(i%2)*.014],[.044,.006,.04],1);box(g,cheese,[0,.059,0],[.24,.009,.092]);for(const x of[-.075,0,.075])cyl(g,tomato,[x,.067,.028],.035,.008);
  }else{ // Scored artisan loaf, not a featureless ellipsoid.
   ball(g,crust,[0,.058,0],[.155,.06,.072],0);
   for(let n=0;n<3;n++){const m=box(g,crumb,[-.07+n*.07,.109,0],[.007,.004,.072]);m.rotation.y=-.45;}
  }
 }
 function bottle(g,tea){
  const clear=meshes.special('retail-pet-'+tea,{color:tea?0x91a76b:0xa9c5c9,transparent:true,opacity:.6,roughness:.2,depthWrite:false}),label=meshes.canvasMaterial('retail-bottle-label-'+language+'-'+tea,(c,n)=>{
   c.fillStyle=tea?'#e6e7cf':'#e8f0e9';c.fillRect(0,0,n,n);c.fillStyle=tea?'#385c38':'#32646a';c.fillRect(0,n*.08,n,n*.025);c.fillRect(0,n*.82,n,n*.025);
   c.textAlign='center';c.font=`600 ${n*.13}px sans-serif`;for(const x of[n*.25,n*.75])c.fillText(tea?'ほし緑茶':language==='es'?'AGUA MINERAL':language==='pt'?'ÁGUA MINERAL':'SPRING WATER',x,n*.42,n*.45);
   c.font=`${n*.06}px sans-serif`;c.fillText('500 ml',n/2,n*.65);c.fillText(tea?'すっきり、香る。':'NEIGHBOURHOOD SELECT',n/2,n*.75);
  },{roughness:.6});
  lathe(g,'pet-bottle',[[.02,0],[.034,.006],[.037,.018],[.035,.145],[.031,.167],[.014,.19],[.013,.21]],clear);
  cyl(g,label,[0,.103,0],.0357,.07);cyl(g,tea?leaf:mat('water-cap',0xc7e3de,.42),[0,.213,0],.016,.019);
  for(const y of[.025,.04,.16,.173])ring(g,clear,[0,y,0],y>.16?.027:.0355,.0018);
  ring(g,metal,[0,.203,0],.014,.001);
 }
 function cup(g){
  lathe(g,'ceramic-cup',[[.035,0],[.045,.01],[.052,.085],[.05,.092],[.046,.089],[.044,.018]],cream);
  cyl(g,language==='es'?mat('cafe-con-leche',0xa9784d,.24):coffee,[0,.084,0],.045,.002);ring(g,cream,[0,.092,0],.05,.0025);
  ring(g,cream,[.059,.05,0],.023,.006,[0,Math.PI/2,0]);cyl(g,cream,[0,-.006,0],.077,.009);
 }
 function onigiri(g){
  const riceGrain=meshes.canvasMaterial('retail-rice-grains',(c,n)=>{
   c.fillStyle='#e4dfcf';c.fillRect(0,0,n,n);for(let i=0;i<2300;i++){const x=(i*127.73)%n,y=(i*93.29)%n;c.save();c.translate(x,y);c.rotate(i*2.399);c.fillStyle=i%3?'#f5f0df':'#eee8d8';c.beginPath();c.ellipse(0,0,11,4.5,0,0,Math.PI*2);c.fill();c.restore();}
  },{roughness:.83});
  const nori=meshes.canvasMaterial('retail-nori',(c,n)=>{c.fillStyle='#243527';c.fillRect(0,0,n,n);for(let i=0;i<8000;i++){c.fillStyle=i%3?'#344833':'#182a20';c.fillRect((i*111.37)%n,(i*76.79)%n,2+i%5,1+i%3);}}, {roughness:.7});

  mesh(g,'onigiri',()=>{const s=new THREE.Shape();s.moveTo(-.06,0);s.quadraticCurveTo(-.071,.005,-.059,.025);s.lineTo(-.012,.098);s.quadraticCurveTo(0,.117,.012,.098);s.lineTo(.059,.025);s.quadraticCurveTo(.071,.005,.06,0);s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false,curveSegments:3});geo.translate(0,0,-.0175);return geo;},riceGrain);
  box(g,nori,[0,.027,.02],[.048,.056,.004]);for(const z of[-.019,.019])box(g,nori,[0,.02,z],[.049,.04,.004]);
  ball(g,mat('salmon',0xce7f5c,.65),[0,.088,.018],[.014,.01,.004],0);
 }
 function tart(g){
  lathe(g,'tart-shell',[[0,.002],[.04,.002],[.06,.018],[.07,.044],[.067,.052],[.057,.045],[.045,.012]],pastry);
  cyl(g,custard,[0,.045,0],.058,.009);ring(g,crust,[0,.048,0],.064,.005);
 }
 function cake(g,lemon){
  if(lemon){box(g,crust,[0,.045,0],[.12,.09,.15]);box(g,crumb,[0,.046,.077],[.11,.08,.004]);box(g,mat('lemon-icing',0xf4e6b8,.42),[0,.094,0],[.122,.01,.152]);}
  else{const shape=new THREE.Shape();shape.moveTo(-.065,-.065);shape.lineTo(.065,-.065);shape.lineTo(0,.085);shape.closePath();
   for(const [y,h,m]of[[.0,.025,crumb],[.025,.014,cream],[.039,.025,crumb],[.064,.012,cream]])mesh(g,'cake-layer',()=>{const geo=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});geo.rotateX(-Math.PI/2);return geo;},m,[0,y,0],[1,h,1]);
   ball(g,skin[0],[0,.091,-.035],[.023,.027,.023],3);mesh(g,'berry-leaf',()=>new THREE.PlaneGeometry(1,1),leaf,[0,.118,-.035],[.026,.022,1],[-Math.PI/2,0,0]);}
 }
 function meal(g,key){
  if(key==='takoyaki'){box(g,card,[0,.008,0],[.255,.016,.165]);for(let n=0;n<6;n++){const x=-.08+n%3*.08,z=-.04+Math.floor(n/3)*.08;ball(g,pastry,[x,.043,z],[.036,.033,.036],0);ball(g,sauce,[x,.063,z],[.032,.01,.028],0);for(let j=0;j<2;j++){const strip=box(g,paper,[x+(j-.5)*.015,.077,z],[.008,.001,.04]);strip.rotation.y=j*.8;box(g,leaf,[x+.008,.077,z-.01],[.01,.001,.005]);}}}
  else if(key==='fish-chips'){cyl(g,cream,[0,0,0],.16,.012);ball(g,pastry,[-.035,.034,0],[.1,.035,.055],0);for(let n=0;n<8;n++){const chip=box(g,crumb,[.025+n%4*.024,.027+Math.floor(n/4)*.019,-.045+(n%3)*.04],[.018,.018,.105]);chip.rotation.y=n*.5;}}
  else{cyl(g,cream,[0,0,0],.14,.012);for(const x of[-.07,.07]){slice(g,crust,[x,.006,0],.105,.022,.13);slice(g,crumb,[x,.027,0],.092,.004,.116);tomatoTopping(g,x,.039,0,6);ball(g,lettuce,[x,.049,.015],[.025,.005,.029],0);}for(const z of[-.04,.04])ball(g,leaf,[0,.029,z],[.013,.018,.013],0);}
 }
 const covers=new Map();
 function cover(type){if(!covers.has(type))covers.set(type,meshes.canvasMaterial('retail-print-'+type+'-'+language,(c,n)=>{
  c.fillStyle=type==='stories'?'#7d493a':type==='postcard'?'#ecd9aa':'#315953';c.fillRect(0,0,n,n);
  c.fillStyle='#cdbb94';for(let i=0;i<70;i++)c.fillRect((i*113)%n,(i*157)%n,1,1);
  // Printed landscape artwork, typography and binding stay consistent in UI.
  c.fillStyle='#d6c795';c.fillRect(n*.12,n*.18,n*.76,n*.44);c.fillStyle='#6d9690';c.fillRect(n*.12,n*.49,n*.76,n*.13);
  for(let i=0;i<7;i++){c.fillStyle=['#8d6951','#b4976a','#656e60'][i%3];c.fillRect(n*(.16+i*.1),n*(.29-(i%3)*.025),n*.07,n*(.21+(i%3)*.025));}
  c.textAlign='center';c.fillStyle=type==='postcard'?'#315953':'#eee4ce';c.font=`600 ${n*.08}px serif`;c.fillText(language==='ja'?(type==='gift-box'?'大阪のお菓子':type==='postcard'?'大阪・道頓堀':type==='stories'?'路地の短編集':'街歩きの手帖'):language==='es'?(type==='gift-box'?'GALLETAS DEL MERCADO':type==='postcard'?'BARCELONA':type==='stories'?'RELATOS DEL BARRIO':'CUADERNO DE VIAJE'):language==='pt'?(type==='gift-box'?'BOLACHAS DA RIBEIRA':type==='postcard'?'LISBOA':type==='stories'?'CONTOS DO BAIRRO':'CADERNO DE VIAGEM'):(type==='gift-box'?'MARKET BISCUITS':type==='postcard'?'LONDON':type==='stories'?'STORIES FROM THE BLOCK':'TWO-CITY NOTEBOOK'),n*.5,n*.77,n*.88);
  c.font=`${n*.035}px sans-serif`;c.fillText('CONTINUUM • LOCAL EDITIONS',n*.5,n*.87);
 },{roughness:.82}));return covers.get(type);}
 function book(g,key){
  const print=cover(key),w=key==='postcard'?.18:.14,h=key==='postcard'?.12:.2,t=key==='postcard'?.002:.023;
  box(g,paper,[0,h/2,0],[w-.005,h-.006,t]);
  for(const z of[-t/2-.002,t/2+.002])box(g,print,[0,h/2,z],[w,h,.003]);
  box(g,print,[-w/2+.003,h/2,0],[.006,h,t+.008]);
  // Page edges use shared paper grain rather than five extra meshes per book.
 }
 function make(key){
  const g=new THREE.Group();g.name='Retail '+key;g.userData.productModel=key;g.userData.productRevision=shopProductRevision;
  if(['apple','orange','pear'].includes(key)){fruit(g,key);g.scale.setScalar(.55);}
  else if(['bread','bagel','sandwich','toast','cheese-bread'].includes(key))bread(g,key);
  else if(key==='coca'){slice(g,crust,[0,.008,0],.24,.022,.14);for(const x of[-.075,0,.075]){tomatoTopping(g,x,.035,0);box(g,leaf,[x,.047,0],[.02,.008,.08]);}}
  else if(key==='cornbread'){ball(g,crust,[0,.07,0],[.13,.07,.12],2);ball(g,crumb,[0,.107,.035],[.09,.015,.07],1);for(const x of[-.05,0,.05])box(g,crust,[x,.125,0],[.008,.004,.15]);}
  else if(['tea-tin','sardine-tin','olive-oil'].includes(key)){
   const oil=key==='olive-oil',tin=key==='sardine-tin',paint=meshes.canvasMaterial('retail-'+key+'-'+language,(c,n)=>{c.fillStyle=oil?'#ebdfac':tin?'#2c7187':'#354e50';c.fillRect(0,0,n,n);c.fillStyle=oil?'#3d5838':'#fff0d0';c.textAlign='center';c.font=`600 ${n*.13}px serif`;c.fillText(oil?'ACEITE DE OLIVA':tin?'SARDINHAS':'BREAKFAST TEA',n*.5,n*.45,n*.9);c.font=`${n*.07}px sans-serif`;c.fillText(oil?'VIRGEN EXTRA':tin?'LISBOA · CONSERVAS':'LOOSE LEAF · LONDON',n*.5,n*.67,n*.9);},{roughness:.45});
   if(oil){lathe(g,'olive-oil-bottle',[[.03,0],[.036,.02],[.036,.16],[.016,.19],[.016,.25]],mat('olive-glass',0x4c612e,.19));cyl(g,paint,[0,.105,0],.0365,.1);cyl(g,metal,[0,.25,0],.018,.025);}
   else{box(g,paint,[0,tin?.022:.07,0],tin?[.15,.044,.085]:[.09,.14,.075]);box(g,metal,[0,tin?.046:.142,0],tin?[.151,.004,.086]:[.091,.008,.076]);if(tin)ring(g,metal,[.04,.052,0],.012,.002);}
  }
  else if(key==='takoyaki-ball'){ball(g,pastry,[0,.03,0],[.036,.033,.036],0);ball(g,sauce,[0,.051,0],[.03,.008,.028],0);box(g,leaf,[0,.06,0],[.022,.001,.005]);}
  else if(key==='tea'||key==='water')bottle(g,key==='tea');else if(key==='coffee')cup(g);else if(key==='onigiri')onigiri(g);
  else if(key==='custard-tart')tart(g);else if(key==='cake'||key==='lemon-loaf')cake(g,key==='lemon-loaf');
  else if(['takoyaki','fish-chips','tapas'].includes(key))meal(g,key);else if(['guide','stories','postcard'].includes(key))book(g,key);
  else if(key==='jar'||key==='coffee-bag'){
   const label=meshes.canvasMaterial('retail-provisions-'+key+'-'+language,(c,n)=>{
    c.fillStyle=key==='jar'?'#ddd8ba':'#a67d4c';c.fillRect(0,0,n,n);c.fillStyle='#334e40';c.fillRect(n*.07,n*.08,n*.86,n*.025);c.fillRect(n*.07,n*.85,n*.86,n*.025);c.textAlign='center';c.font=`600 ${n*.12}px serif`;c.fillText(key==='jar'?(language==='es'?'CONSERVAS':language==='pt'?'CONSERVAS':'LOCAL HONEY'):(language==='es'?'CAFÉ MOLIDO':language==='pt'?'CAFÉ MOÍDO':'GROUND COFFEE'),n*.5,n*.4,n*.9);c.font=`${n*.06}px sans-serif`;c.fillText('LOCAL SELECTION',n*.5,n*.65);c.fillText(key==='jar'?'250 g':'100% ARABICA • 250 g',n*.5,n*.76);
   },{roughness:.78});
   if(key==='jar'){cyl(g,mat('jar-glass',language==='en'?0xc7933f:0x73805a,.23),[0,.065,0],.044,.13);cyl(g,label,[0,.07,0],.0445,.08);cyl(g,metal,[0,.137,0],.046,.016);}
   else{box(g,label,[0,.09,0],[.115,.18,.06]);box(g,card,[0,.184,0],[.11,.012,.045]);box(g,dark,[0,.185,.024],[.035,.005,.003]);}
  }
  else if(key==='ceramic'){const glaze=language==='pt'?meshes.canvasMaterial('retail-azulejo-glaze',(c,n)=>{c.fillStyle='#eee9d7';c.fillRect(0,0,n,n);c.strokeStyle='#256581';c.lineWidth=n*.018;for(let i=0;i<8;i++){c.beginPath();c.ellipse((i+.5)*n/8,n*.5,n*.045,n*.19,0,0,Math.PI*2);c.stroke();}c.fillStyle='#256581';c.fillRect(0,n*.08,n,n*.035);c.fillRect(0,n*.85,n,n*.035);},{roughness:.2}):mat('blue-ceramic',0x43818b,.23);lathe(g,'ceramic-pot',[[.035,0],[.065,.02],[.075,.08],[.06,.13],[.045,.14],[.042,.13],[.066,.08]],glaze);}
  else{box(g,card,[0,.05,0],[.19,.1,.15]);box(g,cover('gift-box'),[0,.103,0],[.195,.008,.155]);for(const x of[-.045,.045])box(g,mat('gift-ribbon',0xa44e3d,.7),[x,.108,0],[.009,.002,.156]);}
  return g;
 }
 function product(parent,key,position,scale=1,yaw=0){
  if(!cache.has(key))cache.set(key,make(key));const g=cache.get(key).clone(true);g.position.set(...position);g.scale.multiplyScalar(scale);g.rotation.y=yaw;parent.add(g);return g;
 }
 product.ready=()=>ready;product.modelFor=item=>worldProductModel(item,language);languages.set(language,product);return product;
}

export function dressShopStock(root,meshes,language,scene,{counterY=['tokyo_cafe','tokyo_konbini'].includes(scene)?1.09:1.13}={}){
 const stock=worldStockFor(language).filter(item=>item.place===scene);if(!stock.length)return;
 const goods=shopProductFactory(meshes,language);root.userData.retailRevision=shopProductRevision;root.userData.retailItems=stock.map(s=>s.id);
 stock.forEach((item,i)=>{const model=worldProductModel(item,language);for(let copy=0;copy<(stock.length>3?1:2);copy++){
  const p=goods(root,model,[language==='ja'&&scene==='tokyo_konbini'?-.4+i*.6+copy*.18:-2.8+(i%4)*.85+copy*.21,counterY,language==='ja'&&scene==='tokyo_konbini'?-3.7:-3.13-Math.floor(i/4)*.4],1,copy*.07);p.userData.worldItem=item.id;
 }});
}
