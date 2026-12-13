import * as THREE from 'three';
import {worldRandom} from './continuum-world-materials.mjs';

// Facades belong to their own building/tier. UV repeats add bays without loose
// window meshes, and every elevation has detail when viewed from the side.
export function makeBackgroundBuilding(meshes,parent,{x,z,width,depth,height,base=0,city='tokyo',color=0xb0b4ad,claddingOnly=false}){
 const root=new THREE.Group();root.name='Background building';root.position.set(x,base,z);parent.add(root);
 const b=(m,p,s)=>meshes.shape(root,'box',m,p,s),brick=['new-york','london'].includes(city),blue=city==='lisboa';
 const paint=(ctx,n,mask=false)=>{
  const random=worldRandom(929+city.length);ctx.fillStyle=mask?'#000000':brick?'#c0aa98':'#e1ded3';ctx.fillRect(0,0,n,n);
  if(!mask){
   for(let i=0;i<3800;i++){ctx.fillStyle=i%2?'#ffffff14':'#00000010';ctx.fillRect(random()*n,random()*n,1+random()*3,1+random()*2);}
   if(brick){ctx.strokeStyle='#f1e6d06b';ctx.lineWidth=2;for(let row=0;row<36;row++)for(let col=-1;col<14;col++)ctx.strokeRect((col+(row%2)*.5)*n/13,row*n/36,n/13,n/36);}
  }
  for(let row=0;row<2;row++)for(let col=0;col<2;col++){
   const xx=col*n/2+n*.09,yy=row*n/2+n*.075,w=n*.32,h=n*.32;
   if(mask){if((row+col)%3===0){ctx.fillStyle='#efd8a0';ctx.fillRect(xx+n*.012,yy+n*.012,w-n*.024,h-n*.024);}continue;}
   ctx.fillStyle='#303b3b';ctx.fillRect(xx-n*.012,yy-n*.012,w+n*.024,h+n*.035);
   const reflection=ctx.createLinearGradient(xx,yy,xx+w,yy+h);reflection.addColorStop(0,'#718b91');reflection.addColorStop(.5,'#354f59');reflection.addColorStop(1,'#263b43');ctx.fillStyle=reflection;ctx.fillRect(xx,yy,w,h);
   // Cool reflected sky, neighbouring rooflines, and varied blind heights.
   const light=ctx.createLinearGradient(xx,yy,xx,yy+h);
   light.addColorStop(0,'#131c28aa');light.addColorStop(.14,'#c8e5eb50');light.addColorStop(1,'#8ea8ab08');
   ctx.fillStyle=light;ctx.fillRect(xx,yy,w,h);
   ctx.fillStyle='#13212b55';
   for(let i=0;i<6;i++){
    const rise=h*(.12+.31*random());
    ctx.fillRect(xx+w*i/6,yy+h-rise,w/6,rise);
   }
   const blinds=1+Math.floor(random()*6);
   for(let i=0;i<blinds;i++){
    ctx.fillStyle='#d7cead90';ctx.fillRect(xx,yy+h*.04*i,w,h*.027);
    ctx.fillStyle='#15243175';ctx.fillRect(xx,yy+h*(.04*i+.027),w,h*.013);
   }
   ctx.fillStyle='#d0c7a199';ctx.fillRect(xx+n*.014,yy+n*.01,w*.16,h-n*.02);ctx.fillRect(xx+w*.8,yy+n*.01,w*.15,h-n*.02);
   ctx.fillStyle=blue?'#e6e9dc':'#aeb6b0';ctx.fillRect(xx+w*.49,yy,n*.009,h);ctx.fillRect(xx,yy+h*.48,w,n*.008);
   ctx.fillStyle='#e6e5d4';ctx.fillRect(xx-n*.023,yy+h+n*.016,w+n*.046,n*.019);
   const fall=ctx.createLinearGradient(xx,yy+h+n*.035,xx,yy+h+n*.085);
   fall.addColorStop(0,'#28221f65');fall.addColorStop(1,'#362c2600');
   ctx.fillStyle=fall;ctx.fillRect(xx-n*.022,yy+h+n*.035,w+n*.044,n*.05);
   ctx.fillStyle='#202d333b';ctx.fillRect(xx-n*.023,yy+h+n*.035,w+n*.046,n*.023);
   if(blue){ctx.fillStyle='#4b7c91';ctx.fillRect(xx-n*.036,yy-n*.025,n*.014,h+n*.05);ctx.fillRect(xx+w+n*.022,yy-n*.025,n*.014,h+n*.05);}
  }
 };
 const tile=meshes.canvasMaterial('background-bays-'+city,(c,n)=>paint(c,n)),night=meshes.canvasMaterial('background-rooms-'+city,(c,n)=>paint(c,n,true));
 for(const material of[tile,night]){material.map.wrapS=material.map.wrapT=THREE.RepeatWrapping;material.map.needsUpdate=true;}
 const wall=meshes.special('background-facade-'+city+'-'+color,{map:tile.map,color,roughness:.8,metalness:.06,emissive:0xffffff,emissiveMap:night.map,emissiveIntensity:0});wall.userData.tokyoNight={day:0,night:.35};
 if(!claddingOnly){const body=b(meshes.surface('concrete',3,color),[0,height/2,0],[width,height,depth]);body.name='background-body';}
 for(const [axis,span,offset,angle]of[['z',width,depth/2+.07,0],['z',width,-depth/2-.07,Math.PI],['x',depth,width/2+.07,Math.PI/2],['x',depth,-width/2-.07,-Math.PI/2]]){
  if(claddingOnly&&axis==='z'&&offset>0)continue;
  const g=new THREE.PlaneGeometry(span,height),uv=g.attributes.uv,columns=Math.max(1,Math.floor(span/2.8)),rows=Math.max(1,Math.floor(height/3.2));
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*columns/2,uv.getY(i)*rows/2);
  const face=meshes.custom(root,g,wall);face.position.set(axis==='x'?offset:0,height/2,axis==='z'?offset:0);face.rotation.y=angle;face.castShadow=false;face.name='attached-background-facade';face.userData.attachment={axis,offset,span,height};
 }
 root.userData.backgroundBuilding={width,depth,height,city};
 if(claddingOnly)return root;
 const metal=meshes.surface('metal',2,0x6b7776);b(metal,[0,height+.12,0],[width+.25,.24,depth+.25]);
 const unit=b(metal,[width*.22,height+.65,-depth*.18],[Math.min(1.5,width*.2),1,Math.min(1.4,depth*.25)]);unit.name='background-roof-equipment';
 for(const side of[-1,1])b(metal,[side*(width/2-.13),height/2,depth/2+.15],[.06,height,.06]);
 root.userData.backgroundBuilding={width,depth,height,city};return root;
}
