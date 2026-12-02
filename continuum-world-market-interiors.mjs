// Three authored halls, sharing the existing aisle/interaction footprint.
export function marketInterior(c,city,labels,stock){
 const {b,d,bar,root,meshes,goods}=c,london=city.id==='london',barcelona=city.id==='barcelona';
 root.userData.marketProgram=london?'brick-warehouse-provisions':barcelona?'modernista-fresh-market':'azulejo-riverside-bancas';
 root.userData.marketModels=stock.map(item=>goods.modelFor(item));
 const wood=meshes.surface('wood',2,london?0x98754b:barcelona?0x8e623e:0xb58a59),metal=london?0x343e3d:barcelona?0x2c6558:0x66878a;
 // Different floor rhythm, stall fronts, roof structure and displays in each city.
 if(london){
  b(meshes.surface('concrete',4,0xa8a394),[0,.006,0],[13.9,.012,11.9]);
  for(const z of[-4,0,4]){bar(metal,[-6.8,4.2,z],[0,6.5,z],.12);bar(metal,[0,6.5,z],[6.8,4.2,z],.12);bar(metal,[-6.8,4.2,z],[6.8,4.2,z],.08);for(const x of[-3.4,0,3.4])bar(metal,[x,4.2,z],[x*.5,6,z],.045);}
  for(const x of[-4.5,4.5]){const arch=c.arch(x,3.6,-5.94,1.5,0xb8a786);arch.scale.y=1.1;}
 }else if(barcelona){
  b(0xd6b88a,[0,.006,0],[13.9,.012,11.9]);
  for(const side of[-1,1])for(let z=-5.5;z<6;z+=.8)for(let x=2.5;x<7;x+=.8)b((Math.round((x+z)*10)%3)?0xe9dfc1:0x8a5a43,[side*x,.02,z],[.36,.015,.36]);
  for(const z of[-4,0,4]){bar(metal,[-6.9,3.9,z],[0,6.55,z],.16);bar(metal,[0,6.55,z],[6.9,3.9,z],.16);for(const x of[-6.8,6.8])b(metal,[x,2.7,z],[.13,5.4,.13]);}
 }else{
  b(0xe1dccb,[0,.006,0],[13.9,.012,11.9]);
  for(let z=-5;z<6;z+=.55){const x=Math.sin(z*1.2)*.65;for(const side of[-1,1])b(0x3d4c50,[side*1.7+x,.019,z],[.4,.012,.4]);}
  for(const side of[-1,1])for(let z=-5.4;z<6;z+=1.1){b(0xe8eee6,[side*6.97,2.3,z],[.035,1.25,.95]);b(0x286a87,[side*6.94,2.3,z],[.025,.11,.72]);b(0x286a87,[side*6.94,2.3,z],[.025,.72,.11]);}
  for(const z of[-4,0,4]){bar(0xd5d0b8,[-6.8,5.4,z],[0,6.5,z],.13);bar(0xd5d0b8,[0,6.5,z],[6.8,5.4,z],.13);}
 }
 const local=stock.filter(item=>item.id.startsWith('market-')).map(item=>goods.modelFor(item)),models=[[local[0]],[local[2]],[local[1]],[local[3]]];
 const titles=london?['FRESH PRODUCE','BAKERY','PROVISIONS','TEA & HONEY']:barcelona?['FRUITA FRESCA','OLI I CONSERVES','FORN · COQUES','CERÀMICA']:['FRUTA DO DIA','CONSERVAS','PADARIA · BROA','CERÂMICA'];
 // These two islands match the established collision rectangles exactly.
 for(const [index,x] of [-3.6,3.6].entries()){
  b(london?wood:barcelona?metal:0xe2e8d9,[x,.6,1.4],[2,1.2,1.4]);b(wood,[x,1.225,1.4],[2.06,.05,1.44]);
  for(let n=0;n<12;n++)goods(root,local[index?2:0],[x-.72+(n%4)*.47,1.26,1.05+Math.floor(n/4)*.32],1.4,n*.17);
  if(!london){const canopy=b(barcelona?0xcfb77b:0x50879a,[x,2.8,1.4],[2.7,.08,2]);canopy.rotation.x=.12;for(const dx of[-1.1,1.1])b(metal,[x+dx,1.4,1.4],[.06,2.8,.06]);if(barcelona)for(let k=0;k<6;k++)b(0xe4d7ac,[x-1.12+k*.45,2.86,1.4],[.2,.025,1.9]);}
 }
 // Perimeter displays leave the central NPC, exit and browse routes clear.
 for(const [index,[x,z]] of [[-5.8,-1.6],[5.8,-1.6],[-5.8,1.6],[5.8,1.6]].entries()){
  b(wood,[x,.5,z],[1.12,1,2.7]);b(london?0xb7ad93:barcelona?0xe5d6aa:0xe5ebdf,[x,1.035,z],[1.2,.07,2.75]);
  for(const y of[.22,.49,.76])b(metal,[x-Math.sign(x)*.57,y,z],[.025,.035,2.65]);
  for(let n=0;n<9;n++)goods(root,models[index][n%models[index].length],[x+(n%2?-.21:.21),1.08,z-1+(n%5)*.48],1.4,n*.13);
  const sign=meshes.sign(root,titles[index],[x,2.65,z],2.1,london?'#293e36':barcelona?'#37634e':'#245f77',undefined,{height:.44});sign.rotation.y=x<0?Math.PI/2:-Math.PI/2;
  if(!london){const roof=b(barcelona?0xc7b884:0xc8d9dc,[x,2.98,z],[1.6,.08,2.9]);roof.rotation.z=Math.sign(x)*.12;for(const dz of[-1.3,1.3])b(metal,[x-Math.sign(x)*.65,1.5,z+dz],[.04,3,.04]);}
 }
 const heading=meshes.sign(root,labels.market,[0,5.35,-4.6],8,london?'#263e35':barcelona?'#2d6150':'#245f77',undefined,{height:.8});
 // Show the orderable selection once near the till, using exactly the browse models.
 root.userData.marketStock=stock.map(item=>item.id);
}
