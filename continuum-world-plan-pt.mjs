// Independently authored, compressed playable layouts; no copied map, building mesh, or photographic texture.
// Paulista/Trianon: https://prefeitura.sp.gov.br/web/meio_ambiente/w/parques/regiao_centrooeste/5773
// Baixa/Rua Augusta: https://www.visitlisboa.com/en/lisbon-stories/14-route-du-pavage-portugais/pois
const parkTrees=[[-49,97],[-45,97],[-38,97],[-35,98],[-49,112],[-45,113],[-38,113],[-35,112]];
const road=(id,width,points)=>({id,width,points});
const lot=(kind,x,z,width,depth,height,turn=0)=>({kind,x,z,width,depth,height,turn});
const zone=(x,z,width,depth)=>({x,z,width,depth});

const paulista=[[0,34],[0,54],[-9,70],[-20,94],[-21,126],[-11,161],[4,193]];
const ipiranga=[[0,54],[24,65],[40,79],[48,111],[43,145],[23,157],[-11,161]];
const parkSide=[[-9,70],[-47,76],[-68,111],[-56,134],[-21,126]];
const baixa=[[0,34],[0,51],[0,83],[0,107],[0,136],[0,156]];
const west=[[0,51],[-25,64],[-44,78],[-56,101],[-62,130],[-62,156]];
const east=[[0,51],[23,52],[36,78],[38,108],[42,131],[53,156]];
const edge=[[-62,156],[0,156],[53,156]];
const bridge={x:-62,z:181,width:11,depth:24,y:.08};
export const ribeiraSteps=[-17,17].flatMap(x=>[
 {...zone(x,24,11,3),y:.54},
 ...[-1,1].flatMap(side=>[
  {...zone(x,24+side*1.68,11,.36),y:.38},
  // Return the two 16 cm treads around the ends. Extend the low
  // transverse strip to meet the short returns without a corner gap.
  {...zone(x,24+side*2.04,11.72,.36),y:.22},
  {...zone(x+side*5.68,24,.36,3.72),y:.38},
  {...zone(x+side*6.04,24,.36,4.44),y:.22},
 ]),
]);

export const plans={
 'sao-paulo':{
  cycleway:{roadId:'avenida-paulista',width:2.3},
  roads:[road('avenida-paulista',14,paulista),road('vila-paraíso',8,ipiranga),road('alameda-trianon',8,parkSide),road('rua-do-museu',7,[[-20,94],[0,100],[20,105],[48,111]]),road('alameda-perdizes',7,[[-68,111],[-81,127],[-78,154],[-43,164],[-11,161]])],
  loop:[[0,54],[-9,70],[-20,94],[-21,126],[-11,161],[23,157],[43,145],[48,111],[40,79],[24,65]],
  blocks:[{...lot('cultural-span',7,83,17,10,9),open:true},lot('glass-slab',11,117,15,9,27),lot('gallery',19,134,15,10,12),lot('glass-slab',67,111,12,17,31),lot('gallery',64,139,12,14,11),lot('glass-slab',25,180,15,12,32),lot('gallery',-38,147,12,9,10),lot('glass-slab',-34,188,12,13,25)],
  noBuild:[zone(-42,105,17,22),zone(7,83,20,13)],
  landmarks:[{id:'paulista-cultural-span',...zone(7,83,17,10),turn:0}],
  exclusions:[...parkTrees.map(([x,z])=>zone(x,z,.72,.72)),zone(7-17*.41,83,.57,1.1),zone(7+17*.41,83,.57,1.1)],
 },
 lisboa:{
  roads:[road('rua-augusta',7,baixa),road('rampa-da-bica',7.8,west),road('rua-da-madalena',7.8,east),road('avenida-da-ribeira',11,edge),road('travessa-do-rossio',6,[[-44,78],[-19,83],[0,83],[20,83],[36,78]]),road('travessa-do-comércio',6,[[-56,101],[-24,107],[0,107],[20,107],[38,108]]),road('travessia-do-tejo',8,[[-62,156],[-62,169],[-62,193],[-62,205]])],
  loop:[[0,51],[-25,64],[-44,78],[-56,101],[-62,130],[-62,156],[0,156],[53,156],[42,131],[38,108],[36,78],[23,52]],
  blocks:[lot('pombaline',-21,94,14,7,11),lot('pombaline',19,94,14,7,12),lot('pombaline',-21,119,15,8,12),lot('pombaline',19,119,14,8,10),lot('arcades',-24,143,18,7,10),lot('arcades',24,143,18,7,10),lot('hillside',-44,120,12,10,15),lot('hillside',-39,138,10,8,13),lot('hillside',53,112,9,11,15),lot('quay-terminal',-38,166.5,12,6,5)],
  noBuild:[zone(0,144,65,14),zone(0,181,174,28),zone(-62,200,17,12),zone(-78,151,15,19)],
  water:[zone(0,181,174,20)],bridges:[bridge],steps:ribeiraSteps,
  landmarks:[{id:'ribeira-terminal-quay',...zone(-38,166.5,12,6),turn:0}],
  exclusions:[zone(-78,151,15,19),zone(-18,12.6,3.05,3.84)],
 },
};

export function addLocalFeatures({meshes,root,THREE,plan,district,makeStreetTree}){
 const sp=district==='sao-paulo'; const mat=(name,color)=>meshes.surface(name,3,color);
 const plaster=mat('concrete',0xf0d3a0),stucco=[plaster,mat('concrete',0xd7ad80),mat('concrete',0xc8b8a0)],trim=mat('concrete',0xe0dac4);
 const glass=meshes.special('pt-plan-glass-'+district,{color:sp?0x4b6778:0x445564,roughness:.32,metalness:.25}),bronze=mat('metal',0x364142),terracotta=mat('tile',0xa3563f),ferric=mat('metal',0x9e3f33);
 const leafGlass=sp?meshes.special('pt-plan-glass-shadow',{color:0x334850,roughness:.41,metalness:.18}):glass;
 function box(g,color,p,s){return meshes.shape(g,'box',color,p,s);}
 function beam(g,m,a,b,width){
  const dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));if(dir.length()<1e-6)return;
  const o=box(g,m,a.map((v,i)=>(v+b[i])/2),[width,dir.length(),width]);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
 }
 for(const [index,p] of plan.blocks.entries()){
  const g=new THREE.Group();g.name=p.kind;g.position.set(p.x,0,p.z);g.rotation.y=p.turn||0;root.add(g);
  const {width:w,depth:d,height:h}=p;
  if(p.kind==='cultural-span'){
    // Open belvedere below a suspended modernist cultural hall.
    for(const x of [-w*.41,w*.41]){
      box(g,ferric,[x,4,0],[.57,8,1.1]);
      box(g,ferric,[x,7.6,0],[.69,.8,d-.16]);
    }
    box(g,ferric,[0,8,0],[w-.18,.53,d-.25]);box(g,glass,[0,6.3,0],[w-1.4,2.3,d-1.22]);
    box(g,trim,[0,4.95,0],[w-.41,.42,d-.61]);
    for(let x=-w*.4;x<w*.41;x+=1.1)box(g,bronze,[x,6.4,d/2-.58],[.06,2.35,.1]);
    continue;
  }
  if(sp){
   const cl=p.kind==='glass-slab';box(g,cl?(index%2?leafGlass:glass):trim,[0,h/2,0],[w-.16,h,d-.16]);
   box(g,trim,[0,1.8,0],[w-.03,3.6,d-.03]);box(g,glass,[0,1.63,d/2-.035],[w-.95,2.58,.054]);
   for(let y=4.2;y<h-.5;y+=3.08){
     // Avenue and alley elevations both carry louvers, glazing and projected bands.
     for(const side of [-1,1]){
      const face=side*(d*.5-.045),flank=side*(w*.5-.042);
      box(g,trim,[0,y,face],[w-.18,.13,.27]);
      box(g,trim,[flank,y,0],[.25,.13,d-.22]);
      if(!cl){
       box(g,glass,[0,y+1.2,face],[w-1.3,1.36,.1]);
       for(let z=-d*.35;z<=d*.36;z+=2.55)box(g,glass,[flank,y+1.19,z],[.1,1.36,1.48]);
      }else if((Math.floor(y/3)+index)%4===0){
       box(g,leafGlass,[0,y+1.1,face],[w-.37,1.65,.12]);
       box(g,leafGlass,[flank,y+1.12,0],[.12,1.61,d-.37]);
      }
     }
   }
   for(const side of [-1,1])for(let x=-w*.39;x<w*.44;x+=1.25)
     box(g,bronze,[x,(h+3.5)/2,side*(d*.5-.01)],[.07,h-3.5,.10]);
   for(const side of [-1,1])for(let z=-d*.32;z<d*.36;z+=2.08)
     box(g,bronze,[side*(w*.5-.01),(h+3.5)/2,z],[.10,h-3.5,.08]);
   box(g,trim,[w*.16,h+.35,-1],[w*.34,.7,d*.35]);box(g,bronze,[-w*.16,h+.28,1.2],[w*.18,.55,d*.23]);
  }else{
   box(g,stucco[index%stucco.length],[0,h/2-.4,0],[w-.18,h-.8,d-.2]);
   for(const side of [-1,1]){
    const eave=box(g,terracotta,[0,h-.12,side*d*.235],[w-.2,.16,d*.56]);eave.rotation.x=side*.3;
    const cornice=box(g,trim,[0,h-.83,side*(d/2-.095)],[w-.25,.43,.17]);cornice.castShadow=false;
    for(let x=-w*.39;x<w*.4;x+=2.28){
     for(let y=1.8;y<h-1.17;y+=2.81){
      box(g,trim,[x,y,side*(d*.5-.088)],[.93,1.55,.06]);
      box(g,glass,[x,y,side*(d*.5-.052)],[.69,1.33,.04]);
      if(y>3&&side===1){box(g,trim,[x,y-.78,d*.5-.02],[1.13,.13,.32]);box(g,bronze,[x,y-.49,d*.5+.035],[1.07,.05,.05]);for(let k=-.38;k<=.39;k+=.19)box(g,bronze,[x+k,y-.65,d*.5+.033],[.025,.30,.033]);}
     }
    }
   }
   box(g,terracotta,[w*.25,h+.27,-1.22],[.6,1,.63]);
  }
 }
 if(sp){
  const park=new THREE.Group();park.name='Bosque da Paulista';root.add(park);
  const grass=mat('grass',0x56734a),stonePath=mat('paving',0xbbb298);
  for(const side of [-1,1])box(park,grass,[-42,.02,105+side*5.8],[16,.04,9.1]);
  box(park,stonePath,[-42,.023,105],[16,.023,2.5]);
  for(const [i,[x,z]] of parkTrees.entries())makeStreetTree?.(meshes,park,x,z,i+61);
 }
 if(!sp){
  // Rendered suspension silhouette is wholly above the new playable crossing,
  // with explicit ends on opposite banks. The plan owns the deck and abutments.
  const g=new THREE.Group();g.name='Tejo west crossing';root.add(g);
  const saline=meshes.canvasMaterial('ribeira-ripples',(c,n)=>{
   const grd=c.createLinearGradient(0,0,n,n);grd.addColorStop(0,'#527479');grd.addColorStop(.42,'#587f85');grd.addColorStop(1,'#466771');c.fillStyle=grd;c.fillRect(0,0,n,n);
   for(let i=0;i<180;i++){
    const t=((i*2179+167)%5003)/5003, v=((i*421+13)%7919)/7919;
    c.strokeStyle=i%4?'rgba(219,228,207,.10)':'rgba(46,77,85,.24)';
    c.lineWidth=i%5===0?1.6:.65;c.beginPath();c.moveTo(t*n,v*n);
    c.quadraticCurveTo((t+.025)*n,(v+.004)*n,(t+.055+(i%7)*.003)*n,v*n);c.stroke();
   }
  },{roughness:.43,metalness:.15});
  const cobbles=meshes.canvasMaterial('ribeira-public-court-calcada',(c,n)=>{
   c.fillStyle='#a09686';c.fillRect(0,0,n,n);
   const count=30,d=n/count;
   for(let i=0;i<count;i++)for(let j=0;j<count;j++){
    const k=(i*7+j*17+i*j)%4,r=Math.abs(i-14.5)+Math.abs(j-14.5);
    c.fillStyle=(r>26||Math.abs(r-15)<1
     ?['#575a59','#62625a','#535958','#595c55']:['#eee5cf','#deceb4','#e6d9c6','#e5ddc9'])[k];
    c.fillRect(i*d+(k%2?1:2),j*d+(k>1?1:2),d-2,d-2);
   }
  },{roughness:.89});
  cobbles.map.wrapS=cobbles.map.wrapT=THREE.RepeatWrapping;
  const plaza=(x,z,w,d)=>{
   const tile=new THREE.PlaneGeometry(w,d),uv=tile.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/3,uv.getY(i)*d/3);
   tile.rotateX(-Math.PI/2);
   const paved=meshes.custom(g,tile,cobbles);paved.position.set(x,.011,z);
   paved.castShadow=false;paved.userData.walkSurface=false;return paved;
  };
  plaza(-11.3,144.5,9,12);plaza(11.3,144.5,9,12);
  plaza(0,167,104,5.6);
  // Bank coping stays just below foot level at the water's lip and stops
  // short of the bridge. It is a visual edge, never an invisible road barrier.
  box(g,trim,[8,-.085,170.94],[128,.19,.25]);
  box(g,trim,[-74,-.085,170.94],[12,.19,.25]);
  const water=plan.water[0]; const waterSurface=box(g,saline,[water.x,-.165,water.z],[water.width,.05,water.depth]);
  waterSurface.receiveShadow=false;waterSurface.castShadow=false;
  box(g,trim,[bridge.x,bridge.y-.15,bridge.z],[bridge.width,.30,bridge.depth]);
  for(const dz of [-11.8,11.8])box(g,trim,[bridge.x,-.23,bridge.z+dz],[bridge.width,.48,.50]);
  for(const side of [-1,1]){
   const x=bridge.x+side*(bridge.width/2-.05);
   box(g,ferric,[x,bridge.y+.91,bridge.z],[.09,.09,bridge.depth]);
   for(let z=bridge.z-11.8;z<bridge.z+12;z+=1.1)box(g,ferric,[x,bridge.y+.45,z],[.044,.92,.055]);
  }
  // The compressed off-map south bank reads as a low estuary escarpment,
  // not as a second city wall that closes the bridge's sightline.
  const hill=new THREE.Group();hill.name='Almada south-bank hillside';root.add(hill);
  const rgb=[],vertices=[],index=[];
  const h=(x,z)=>{
   const upland=Math.max(0,Math.min(1,(z-214)/77));
   return -.12+upland*(9+2.7*Math.sin(x*.040)+3.1*Math.cos(x*.068+.8))+Math.sin(x*.13+z*.09)*.65*upland;
  };
  const groundA=new THREE.Color(0x465b49),groundB=new THREE.Color(0x879176);
  const shade=new THREE.Color(0x3d4b40);
  const settlement=Array.from({length:39},(_,i)=>[
   (i-19)*6.2+Math.sin(i*3.12)*2.25,237+(i%3)*15+Math.cos(i*2.2)*5,
  ]);
  for(let row=0;row<=10;row++)for(let col=0;col<=38;col++){
   const x=-152+8*col,z=214+9*row;
   vertices.push(x,h(x,z),z);
   const close=settlement.reduce((d,[sx,sz])=>Math.min(d,Math.hypot(x-sx,z-sz)),Infinity);
   const v=groundA.clone().lerp(groundB,.38+.24*Math.sin(x*.12+z*.08))
    .lerp(shade,.30*Math.exp(-close*close/57));rgb.push(v.r,v.g,v.b);
   if(row>0&&col>0){
    const i=row*39+col;index.push(i-40,i-1,i-39,i-39,i-1,i);
   }
  }
  const top=new THREE.BufferGeometry();
  top.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));top.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  top.setIndex(index);top.computeVertexNormals();
  const earth=meshes.custom(hill,top,meshes.special('lisboa-south-bank',{vertexColors:true,roughness:.95}));
  earth.castShadow=false;earth.userData.worldBatch=false;
  // Low revetment and a planted lower bank anchor the terraced skyline.
  // This is wholly past the playable southern landing (and doesn't carry nav).
  const masonry=mat('concrete',0x8e9180);
  for(const [x,w] of [[-107,65],[-1,102],[96,84]]){
   box(hill,masonry,[x,.02,214.2],[w,.48,.5]).castShadow=false;
   box(hill,trim,[x,.29,214.2],[w,.085,.58]).castShadow=false;
  }
  const distantLeaf=meshes.foliage();
  for(let i=0;i<42;i++){
   const x=(i-20)*7.3,z=217+(i%4)*1.9;
   if(Math.abs(x+62)<7)continue;
   for(let j=0;j<3;j++){
    const o=meshes.shape(hill,'plane',distantLeaf,[x+(j-1)*.5,h(x,z)+.48+j*.12,z],[2.55,.88+j*.12,1]);
    o.rotation.y=i*.36+j*1.6;o.castShadow=false;
   }
  }
  for(let i=0;i<settlement.length;i++){
   const [x,z]=settlement[i];
   if(Math.abs(x+62)<10&&z<250)continue;
   const d=4+(i%4)*.58,w=4.1+(i%5)*.54,high=2.65+(i%6)*1.02,floor=h(x,z)-1.05;
   box(hill,stucco[i%stucco.length],[x,floor+high/2,z],[w,high,d]);
   for(const side of [-1,1]){
    const roof=box(hill,terracotta,[x,floor+high+.22,z+side*d*.236],[w+.11,.17,d*.56]);roof.rotation.x=side*.34;
   }
   for(const side of [-1,1])for(const dx of [-1.22,1.2]){
    box(hill,glass,[x+dx,floor+high-.89,z+side*(d*.5+.005)],[.61,.9,.048]);
    if(high>5.7)box(hill,glass,[x+dx,floor+high-3.56,z+side*(d*.5+.006)],[.55,.82,.048]);
   }
   if(i%3===0){
    const tx=x+2.8,tz=z-4.3;
    const base=h(tx,tz)-.15;
    const leaf=meshes.foliage();
    box(hill,bronze,[tx,base+.7,tz],[.14,1.4,.14]).castShadow=false;
    for(let q=0;q<9;q++){
     const angle=q*2.4+i;
     const plane=meshes.shape(hill,'plane',leaf,[tx+Math.cos(angle)*.65,base+1.65+(q%3)*.36,tz+Math.sin(angle)*.65],[1.6,1.72,1]);
     plane.rotation.set(Math.cos(angle)*.9,angle,Math.sin(angle)*.7);
     plane.castShadow=false;
    }
   }
  }
  const stands=[bridge.z-7,bridge.z+7];const deckY=bridge.y;
  for(const z of stands){
   for(const side of [-1,1])box(g,ferric,[bridge.x+side*5.22,6.2,z],[.34,12.4,.65]);
   for(const y of [5.2,9.6,12.0])box(g,ferric,[bridge.x,y,z],[10.58,.25,.28]);
  }
  for(const side of [-1,1]){
   const x=bridge.x+side*5.22;
   const curve=z=>z<stands[0]?2.7+(z-(bridge.z-12))/5*9.3:z>stands[1]?12-(z-stands[1])/5*9.3:5.0+7*((z-bridge.z)/7)**2;
   for(let z=bridge.z-12;z<bridge.z+12;z+=1.5){
    beam(g,ferric,[x,curve(z),z],[x,curve(z+1.5),z+1.5],.056);
    if(z>stands[0]&&z<stands[1])beam(g,ferric,[x,deckY+.3,z],[x,curve(z),z],.03);
   }
  }
 }
}
