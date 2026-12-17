// One local atlas per scene. In each bay the reflected skyline sits in front of
// an occupied room; window trim, sills and deep eaves remain real Blender geometry.
import * as T from 'three';
import {addGlassOptics} from './continuum-world-glass.mjs';

export function occupiedGlass(m){
  const mat=m.canvasMaterial('japan-occupied-bays',(c,n)=>{
    const unit=n/8;
    for(let row=0;row<8;row++)for(let col=0;col<8;col++){
      c.save();c.translate(col*unit,row*unit);c.scale(unit/128,unit/128);
      c.beginPath();c.rect(0,0,128,128);c.clip();
      const seed=(col*17+row*41+col*row*7)%97,shop=!row;
      const warm=shop||seed%5<2,lit=warm||seed%7===1;
      const rect=(color,...r)=>{c.fillStyle=color;c.fillRect(...r);};
      const backdrop=c.createLinearGradient(0,0,0,128);
      backdrop.addColorStop(0,lit?(warm?'#805536':'#627675'):'#718e9d');
      backdrop.addColorStop(.36,lit?(warm?'#ffd799':'#cdf3f2'):'#385665');
      backdrop.addColorStop(1,lit?'#4d3835':'#142839');
      rect(backdrop,0,0,128,128);
      rect('#101c2977',0,0,16,128);
      if(shop){
        // Pendant lighting, counter, book spines and a softly lit back wall.
        for(const x of [30,92]){
          rect('#312d30',x,0,1,24);
          rect('#453126',x-8,21,17,5);rect('#fff5cc',x-6,26,13,3);
          const halo=c.createRadialGradient(x,29,2,x,29,29);
          halo.addColorStop(0,'#ffda8688');halo.addColorStop(1,'#e4a06100');
          rect(halo,x-29,0,58,58);
        }
        if(col%3===0){
          // Noren, counter and a row of stools. Preserve dark reveals between bays.
          rect('#542725',6,33,115,21);
          for(let j=0;j<5;j++){
            rect(j%2?'#7f3430':'#8e4238',8+j*22,35,20,17);
            rect('#c8b69a',16+j*22,39,4,7);
          }
          rect('#bc936d',13,83,101,5);rect('#392826',13,88,101,11);
          for(let j=0;j<4;j++){
            rect('#dac9a9',19+j*24,74,13,3);
            rect('#ba8b62',19+j*24,101,15,5);rect('#3b312c',25+j*24,106,3,16);
          }
        }else if(col%3===1){
          // Café glazing frames a service counter, coffee equipment and seating.
          rect('#685347',10,56,104,38);rect('#d2b194',11,56,108,4);
          for(let j=0;j<5;j++)rect('#ddd6c1',15+j*15,50,10,5);
          rect('#444649',74,69,37,14);rect('#938980',77,72,31,4);
          for(let j=0;j<3;j++){
            rect('#a38061',14+j*37,96,26,4);rect('#473b34',25+j*37,100,3,20);
          }
        }else{
          for(let r=0;r<3;r++){
            const y=61+r*17;
            for(let j=0;j<17;j++){
              const h=5+(j*7+seed+r*3)%10;
              rect(['#946042','#513a36','#d0b37c','#577272','#903e2f'][(seed+j+r)%5],8+j*6,y-h,5,h);
            }
            rect('#392c29',4,y,113,3);
          }
          rect('#312325',0,97,128,31);rect('#d0aa73',0,96,128,3);
        }
      }else{
        if(lit)rect('#ffffe0',21,21,69,3);
        rect('#10212a88',72+seed%27,0,3,101);
        const interior=(seed+col*7+row*3)%6;
        if(interior===0||interior===4){
          // Linings alternate across the building instead of every floor
          // revealing the same strip of three computer monitors.
          const drop=interior===0?115:44+seed%41;
          for(let x=4;x<126;x+=8){
            const shade=(x/8+seed)%3<1.2;
            rect(shade?'#b7bebbb7':'#d7d7cabb',x,4,8,drop);
            rect('#66696573',x,4,1,drop);
          }
        }else if(interior===1){
          rect('#415469',13,26,4,93);rect('#374152',82,0,4,118);
          for(let j=0;j<4;j++){
            rect('#1e2931',7,56+j*12,80,4);
            for(let b=0;b<6;b++)rect((b+seed+j)%3?'#b6ac89':'#47717c',12+b*11,48+j*12,7,8);
          }
          rect('#3b5142',95,59,14,31);rect('#4c6252',89,73,25,12);rect('#45362c',91,88,20,13);
        }else{
          rect('#26303a',0,91,128,5);
          const count=interior===2?2:1;
          for(let j=0;j<count;j++){
            const x=14+58*j+seed%16;
            rect('#26303a',x,69+j%2*5,31,17);rect('#253339',x+14,84,3,8);
            rect('#26303a',x-2,96,6,32);
          }
        }
        if(interior===3||seed%4===1){
          const drop=20+seed%91;
          for(let y=4;y<drop;y+=5)rect('#8b9b9bde',0,y,128,3);
          rect('#1c242a99',0,drop,120,3);
        }
      }
      for(let i=0;i<7;i++)rect('#122b4350',i*21,48+((seed+13*i)%37),22,90);
      c.fillStyle='#b9e2ff20';c.beginPath();c.moveTo(48,0);c.lineTo(89,0);
      c.lineTo(35,128);c.lineTo(-6,128);c.fill();
      rect('#1b2a35',0,0,4,128);rect('#9ca7a9',4,0,1,128);
      rect('#1b2a35',0,0,128,5);rect('#172532',0,119,128,9);
      c.restore();
    }
  },{color:0xffffff,roughness:.27,metalness:.15,emissive:0xffffff});
  mat.emissiveMap=mat.map;mat.userData.tokyoNight={day:.045,night:.92};
  return addGlassOptics(mat);
}

// Project continuous shop interiors on the recessed panels, then wrap each
// upper storey with a different occupied strip. No new draw calls or shader.
export function glazeTower(mesh,variant,material){
  const g=mesh.geometry;
  if(!g.getAttribute('uv')){
    const {position:p,normal}=g.attributes;
    const floorHeight=[31/9,14/4,48/14][variant];
    const uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
    for(let i=0;i<p.count;i+=3){
      const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
      const floor=Math.floor((y-4)/floorHeight);
      const front=Math.abs(normal.getZ(i))>.71;
      const row=floor<0?0:1+(floor*3+variant+(front?0:2))%7;
      for(let j=i;j<i+3;j++){
        const x=front?p.getX(j)*Math.sign(normal.getZ(i)):-p.getZ(j)*Math.sign(normal.getX(i));
        const v=floor<0?p.getY(j)/3:(p.getY(j)-4-floor*floorHeight)/floorHeight;
        uv.setXY(j,.5+x/12,(7-row+.012+.976*T.MathUtils.clamp(v,0,1))/8);
      }
    }
    g.setAttribute('uv',uv);
  }
  mesh.material.dispose();mesh.material=material;
}

export function shopPane(m,parent,x,y,col,glass,row=0){
  const plane=new T.PlaneGeometry(2,1.8),uv=plane.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,(col+.01+.98*uv.getX(i))/8,(7.01-row+.98*uv.getY(i))/8);
  const pane=m.custom(parent,plane,glass);
  pane.position.set(x,y,.06);pane.castShadow=false;
}
