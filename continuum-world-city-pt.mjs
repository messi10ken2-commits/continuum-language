// Street study, not image textures: Paulista's two-way median and the
// diagonal calçada of Rua Augusta. Ground patterns are deterministic.
export const tenants={
 'sao-paulo':['Grão Paulista','Pão de Queijo','Livraria Ipê','Banca da Vila','Café do Pátio','Feira Verde','Casa do Som','Flor de Maio','Oficina Sul','Sucos da Praça','Galeria Luz','Sabor da Serra','Centro →','← Metrô','Parque →','← Ciclovia'],
 lisboa:['Pastéis da Rua','Casa do Fado','Livros do Cais','Café da Sé','Mercado do Sul','A Varanda','Flor do Tejo','A Padaria','Retrosaria','Casa do Azulejo','O Miradouro','Papelaria Luz','Baixa →','← Cais','Elétrico →','← Miradouro']
};

function pavement(c,n,lx){
 const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args);};
 rect(lx?'#908778':'#ac5140',0,0,n,n);
 if(lx){
  // Small limestone and basalt setts. Carry diagonal joints across repeats.
  for(let i=0;i<64;i++)for(let j=0;j<64;j++){
   const d=Math.abs(i-31.5)+Math.abs(j-31.5), k=(i*19+j*7+i*j)%4;
   const dark=i<2||i>61||Math.abs(d-30)<1.5||d<5||d>57;
   rect((dark?['#44433e','#373d3a','#464949','#33383b']:['#ebdfc4','#dfd2b9','#ede5d4','#d6cbb6'])[k],16*i,16*j,15,15);
  }
 }else{
  for(const x of[35,956])rect('#ede7d6',x,0,33,n);
  for(const y of[32,544])rect('#edbe54',495,y,34,196);
  rect('#7f4638',0,287,n,4);
  rect('#695e55',421,764,182,69);
  for(let j=0;j<5;j++)rect('#474340',432,770+j*12,161,5);
  for(let i=0;i<4200;i++)rect(i%2?'#48291b33':'#ffe7ad26',(i*313)%n,(i*733+i*i)%n,1+i%11,2);
 }
}

export function addCityDetail({district,meshes,root,THREE}){
 if(!tenants[district])return;
 const lx=district==='lisboa';
 const ground=meshes.canvasMaterial('pt-street-'+district,(c,n)=>pavement(c,n,lx),{roughness:lx?.64:.91});
 ground.map.wrapS=ground.map.wrapT=THREE.RepeatWrapping;
 const strip=new THREE.PlaneGeometry(lx?48:1.55,lx?7.4:25.6);
 const uv=strip.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(lx?12:1),uv.getY(i)*(lx?2:4));
 strip.rotateX(-Math.PI/2);
 const path=meshes.custom(root,strip,ground);
 path.castShadow=false;
 path.position.set(0,lx?.072:.053,lx?0:21.1);
 path.name=lx?'Calçada da Baixa':'Ciclovia Paulista';

 // One indexed, vertex-coloured batch; no per-window scene nodes or lights.
 const xyz=[],rgb=[],indices=[],normals=[],color=new THREE.Color();
 function block(x,y,z,w,h,d,tint,angle=0){
  const cs=Math.cos(angle),sn=Math.sin(angle);
  color.setHex(tint);
  for(const [a,b,f] of [[0,1,2],[1,2,0],[2,0,1]])for(const sign of [-1,1]){
   const start=xyz.length/3;
   const normal=[0,0,0];normal[f]=sign;
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const q=[0,0,0];q[a]=u*sign;q[b]=v;q[f]=sign;
    xyz.push(x+q[0]*w/2,y+(q[1]*h*cs-q[2]*d*sn)/2,z+(q[1]*h*sn+q[2]*d*cs)/2);
    normals.push(normal[0],normal[1]*cs-normal[2]*sn,normal[1]*sn+normal[2]*cs);
    rgb.push(color.r,color.g,color.b);
   }
   indices.push(start,start+1,start+2,start,start+2,start+3);
  }
 }
 const dark=0x35464a,cream=0xeee3c9;
 if(lx){
  // Layered Alfama-like hill behind the existing civic arch, not on playable streets.
  for(let i=0;i<17;i++){
   const x=(i-8)*7.7,z=-96-(i%3)*3,h=15+Math.round(10*(1+Math.sin(i*.45)))+i%3;
   block(x,h/2,z,7.71,h,7,[0xc78d70,0xe8bf76,0xdac7b3,0x9cb8b2][i%4]);
   for(const side of [-1,1])block(x,h+.66,z+side*1.85,7.85,.22,4.08,0xb16344,side*.36);
   block(x+2,h+1.34,z,.67,1.8,.62,cream);
   for(let y=h-2;y>14;y-=3.1)for(const dx of[-2.3,0,2.3])block(x+dx,y,z+3.55,1,1.7,.14,dark);
  }
  // Deep tiled reveals on the walls framing the east-west walk.
  for(const [x,side] of [[17,1],[-17,1],[17,-1]]){
   const z=-side*9;
   block(x,3.84,z+side*.16,11,.25,.39,cream);
   for(const dx of [-3.6,0,3.6]){
    block(x+dx,1.87,z+side*.05,2.81,3.58,.12,cream);
    block(x+dx,1.83,z+side*.13,2.42,3.37,.07,0x335057);
    for(const y of [.34,2.66])block(x+dx,y,z+side*.2,2.45,.1,.09,0x665342);
    for(const j of [-1,0,1])block(x+dx+j*.78,1.65,z+side*.2,.055,2.9,.09,0x5b4f43);
    block(x+dx,3.26,z+side*.47,2.92,.13,.97,0xa95841,.22*side);
   }
   for(const dx of [-5.27,-1.8,1.8,5.27]){
    block(x+dx,1.93,z+side*.085,.34,3.69,.19,0xd6e0da);
    for(let j=0;j<10;j++)block(x+dx,.22+j*.33,z+side*.19,.25,.18,.045,0x395c81);
   }
  }
  // Closed side walls facing the pedestrian corridors: lintels and iron galleries.
  for(const [side,z] of [[1,14],[1,-14],[-1,-14]]){
   const x=side*11.5;
   for(const y of [5.6,8.75]){
    block(x-side*.37,y-1.05,z,.78,.13,8.8,cream);
    block(x-side*.75,y-.17,z,.055,.065,8.8,dark);
    for(let j=-14;j<=14;j++)block(x-side*.75,y-.6,z+j*.31,.035,.85,.035,dark);
    for(const dz of [-3,0,3]){
     block(x-side*.075,y,z+dz,.16,2.12,1.58,cream);
     block(x-side*.17,y,z+dz,.05,1.92,1.33,dark);
     for(const s of [-1,1])block(x-side*.2,y,z+dz+s*.85,.09,1.98,.32,0x436b62);
     block(x-side*.21,y,z+dz,.04,1.95,.05,cream);
     block(x-side*.24,y+.47,z+dz,.05,.055,1.3,cream);
    }
   }
  }
 }else{
  // Ribbon windows, shadows below slab edges, rooftop plant and antennas.
  for(const side of [-1,1]){
   const x=side*9.5;
   for(let y=5.8;y<=14.8;y+=3){
    block(x-side*.065,y,-13,.14,1.94,12.45,0x415861);
    block(x-side*.235,y+1.09,-13,.48,.15,12.75,0xc6c5b8);
    for(let n=-5;n<=5;n++)block(x-side*.19,y,-13+n*1.1,.2,2,.075,0x979f99);
   }
   block(side*17,16.92,-14,6,1.8,5,0x888d87);
   for(const dz of [-1.6,0,1.6])block(side*14,16.94,-14+dz,.09,1.05,1.28,dark);
   block(side*17,20.2,-14,.09,7,.09,dark);
   for(let i=0;i<3;i++)block(side*17,23-i*.62,-14,1.4,.05,.05,dark);
  }
  for(const side of [-1,1]){
   const x=side*9.5;
   block(x-side*.13,2.04,-13,.3,3.95,12.9,0x324e56);
   for(let j=-6;j<=6;j++)block(x-side*.32,2.04,-13+j,.1,3.97,.065,0x9b9d96);
   for(const y of [.39,2.94,4.1])block(x-side*.31,y,-13,.13,.13,12.9,0xb8b6a6);
   block(x-side*.56,4.33,-13,1.22,.23,13,0xb8b6a6);
  }
  // Twin lamps attached to the existing roadside posts; keep the cycleway clear.
  for(const z of [8,27])for(const s of [-1,1]){
   block(s*5.21,5.32,z,1.6,.075,.085,dark);
   block(s*4.42,5.28,z,.54,.12,.24,cream);
  }
 }
 const geometry=new THREE.BufferGeometry();
 for(const [key,data] of [['position',xyz],['color',rgb],['normal',normals]])geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,3));
 geometry.setIndex(indices);
 const facade=meshes.custom(root,geometry,meshes.special('pt-city-relief',{vertexColors:true,roughness:.79}));
 facade.name=lx?'Colinas e varandas':'Brises e antenas';
 facade.castShadow=false;
}

