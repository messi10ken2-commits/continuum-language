import {streetPrimitives} from './continuum-world-street-craft.mjs';

const TAU=Math.PI*2;
const clasp=0x262f32,canvas=0xdac39c,pages=0xf1e6cf,metal=0x6a7379;
const steps=[-1,1];
const mix=(a,b,t)=>a+(b-a)*t;
const weight=n=>Math.max(0,Math.min(1,n));
const ease=n=>n*n*(3-2*n);
const pulse=t=>ease(weight(2.8*(Math.sin(t)-.4)));

// All positions are metres in the adult's own frame. A stance occupies 58%
// of a stride and moves backwards at walking speed. In flight the toe lifts
// first, followed by knee extension, rather than rotating a rigid leg.
export function footfall(phase,amount,running=false) {
  const t=(phase%1+1)%1, stance=running?.44:.58;
  const span=(running?1.56:1.19)*stance*amount;
  if(t<stance)return {z:(.5-t/stance)*span,lift:0,pitch:0};
  const swing=(t-stance)/(1-stance);
  const arc=Math.sin(swing*Math.PI);
  const lift=arc*(running?.21:.119)*amount;
  return {z:span*(ease(swing)-.5)-.075*amount*Math.sin(swing*TAU),
    lift,pitch:arc*(.6-swing)*amount};
}

export function drawResident(batch,p,time,lod,reduced,ground) {
  const shapes=streetPrimitives(), {box,bead,pole,fastLimb}=shapes;
  const {local,shape,limb}=batch;
  const look=p.look, {coat,skin,hair,height,build,legs}=look;
  const role=p.action, seated=p.seatY!==undefined;
  const detail=lod===2, medium=lod>=1;
  const clock=time+p.seed*3.4;
  const rhythm=p.step*TAU, jog=role==='jog'||role==='hurry';
  const move=seated?0:reduced?(p.motion&&!p.motion.waiting?.38:0):weight(p.speed/1.02);
  const bounce=move*Math.cos(rhythm*2);
  const hip=seated?(p.seatY-p.y)/height+.089:.955-move*.039-bounce*.021;
  const hipX=seated?0:Math.sin(rhythm)*.021*move;
  const pose=seated?.034:0;
  const reach=role==='vendor'||role==='select'||role==='chess';
  const pulseTime=role==='chess'?time*.79+(p.group<0?Math.PI:0):clock*.96;
  const action=pulse(pulseTime);
  const lean=pose+(jog?.08:.029)*move+(reach?.039+action*.09:0)+.006*Math.sin(clock*.79);
  const rise=hip+.547+.004*Math.sin(clock*1.82);
  const width=build*.19;
  const rolling=look.case&&!seated;
  const flatRead=!rolling&&(role==='read'||role==='phone');
  const lens=role==='photo';
  const reply=(role==='listen'||role==='chat')&&Math.sin((time+p.group)*.716)>.24;
  const listening=role==='listen'?!reply:role==='chat'&&reply;
  const gesturing=role==='chat'&&!reply||role==='listen'&&reply||role==='greet'||role==='talk';
  const cup=role==='cup';
  const tasting=role==='snack';
  const sip=pulse(clock*.83);
  const imageUp=lens?ease(weight(1.91*(Math.sin(clock*.72)+.52))):0;
  const heading=p.yaw;
  local(p.x,p.y,p.z,heading,height);

  for(const s of steps){
    const foot=footfall(p.step+(s>0?.5:0),move,jog);
    const x=s*.091*build;
    const z=seated?.45+s*.04:foot.z;
    // Sample the contact patch as well as the centre so that a planted
    // lead foot clears a step before the hips are above it.
    let floor=0;
    if(ground&&!seated&&medium){
      const sin=Math.sin(heading),cos=Math.cos(heading);
      const baseAt=d=>ground({x:p.x+height*(x*cos+d*sin),z:p.z+height*(d*cos-x*sin)});
      const top=detail?Math.max(baseAt(z-.056),baseAt(z+.142)):baseAt(z+.07);
      floor=Math.max(-.19,Math.min(.22,(top-p.y)/height));
    }
    if(medium){
      const f=p.footContacts??=new Float32Array(8), k=s<0?0:4;
      f[k]=x;f[k+1]=z+.04;f[k+2]=floor;f[k+3]=foot.lift;
    }
    const ankle=.082+foot.lift+floor;
    const distance=hip-ankle;
    const length=Math.sqrt(distance*distance+z*z);
    const bend=Math.sqrt(Math.max(.0025,.441*.441-length*length*.25));
    const knee=seated?.485:(hip+ankle)*.5+bend*z/length;
    const forward=seated?.408:z*.5+bend*distance/length;
    const kx=x+s*(seated?.015:.006)+hipX*.43;
    const radius=.089*build;
    limb(detail?shapes.thigh:fastLimb,legs,x+hipX,hip+.012,0,kx,knee,forward,radius,radius*1.081,.025);
    limb(detail?shapes.shin:fastLimb,legs,kx,knee,forward,x,ankle,z,.068*build,.073*build,.031);
    if(medium){
      const soleY=.004+floor+foot.lift+.071*Math.abs(foot.pitch);
      shape(shapes.boot,look.shoes,x,soleY+.017,.038+z,.073,.094,.139,foot.pitch);
      if(detail)shape(shapes.sole,0xa8a8a3,x,soleY,.038+z,.074,.023,.14,foot.pitch);
    }else shape(box,look.shoes,x,.057+foot.lift,z+.052,.13,.105,.235);
  }
  if(medium)shape(shapes.waist,legs,hipX,hip-.074,0,.173*build,.114,.109);
  const jacket=look.jacket||p.umbrella;
  const vx=hipX*.67;
  shape(detail?shapes.jacket:medium?shapes.knit:shapes.fastTorso,coat,
    hipX,hip-(seated?.023:.065),seated?.025:-.009,width,(rise-hip)+(seated?.023:.065),.141,lean*1.77);
  if(detail){
    // Layered collars, seam, shirt and straps use the same lean as the spine.
    const front=lean*.58+.139;
    if(jacket){
      shape(box,look.layer,vx,hip+.251,front,.07,.371,.019,lean*1.69);
      for(let i=0;i<4;i++){
        const y=.104+i*.086;
        shape(bead,metal,vx-.027,hip+y,.145+lean*(y+.085)*1.69,.007,.007,.005);
      }
      for(const s of steps){
        limb(shapes.pole,coat,vx+s*.10,rise-.033,lean+.094,vx+s*.036,hip+.309,front+.016,.028,.013);
        shape(box,look.layer,vx+s*.089,hip+.19,.105+lean*.41,.066,.01,.013);
      }
    }else{
      shape(shapes.cylinder,look.layer,vx,rise-.008,lean,.091,.018,.08,lean);
      shape(box,look.layer,vx+.081,hip+.35,lean*.7+.121,.057,.008,.008);
      if(p.style<.33)shape(pole,look.layer,hipX,hip-.049,0,width*1.06,.017,.147);
    }
  }
  if(look.pack&&medium&&!seated){
    shape(shapes.bag,look.bag,hipX,hip+.068,-.181+lean*.22,.155,.401,.088,lean*1.8);
    if(detail){
      shape(shapes.bag,look.bag,hipX,hip+.091,-.241+lean*.27,.13,.184,.053,lean*1.8);
      shape(box,metal,hipX,hip+.252,-.285+lean*.61,.172,.011,.015);
      for(const s of steps){
        limb(pole,look.bag,vx+s*.109,rise,lean,vx+s*.12,rise-.159,lean*.7+.12,.026,.017);
        limb(pole,look.bag,vx+s*.12,rise-.159,lean*.7+.12,hipX+s*.175,hip+.18,.035,.023,.015);
      }
    }
  }

  // The face follows the held object. The partners take turns, with one
  // nodding and the other speaking rather than moving in unison.
  const gaze=flatRead?.332:lens?.28-imageUp*.34:reach?.373:
    listening?.043+.038*Math.sin(clock*3):role==='browse'?.11:
    (role==='wait'&&p.attention>0?-.05:0);
  const pitch=gaze+lean*.52+.018*Math.sin(clock*1.38);
  const eyeY=rise+.159-.023*Math.abs(pitch);
  const eyeZ=lean+.019+Math.sin(pitch)*.084;
  const swivel=Math.sin(clock*.77)*(flatRead||lens?.045:role==='wait'?.43:gesturing?.14:.124);
  const sx=Math.sin(swivel),cx=Math.cos(swivel),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const faceScale=.97+build*.042;
  if(medium)limb(shapes.cylinder,skin,vx,rise-.016,lean,vx,eyeY-.066,eyeZ-.026,.056,.056,.023);
  if(detail){
    const [face,hairCap,brows]=shapes.heads[look.model];
    shape(face,skin,vx,eyeY,eyeZ,faceScale,1,1,pitch,swivel);
    shape(hairCap,hair,vx,eyeY+.002,eyeZ-.003,faceScale*1.077,1.063,1.079,pitch,swivel);
    shape(brows,hair,vx,eyeY,eyeZ,faceScale,1,1,pitch,swivel);
    function feature(form,hex,x,y,z,w,h,d){
      const f=y*sp+z*cp;
      shape(form,hex,vx+cx*x+sx*f,eyeY+y*cp-z*sp,eyeZ+cx*f-sx*x,w,h,d,pitch,swivel);
    }
    // The trimmed cap still covers the back of the head at grazing angles.
    feature(shapes.dot,hair,0,.036,-.048,.099,.085,.087);
    for(const s of steps){
      const z=look.model?.073:.079;
      const blink=!reduced&&Math.sin(clock*1.47)>.997;
      feature(bead,0x3f312d,.033*s,0,z,.012,blink?.0015:.0059,.005);
      if(look.glasses){
        feature(box,clasp,.034*s,.004,z+.013,.057,.022,.008);
        feature(box,clasp,.068*s,.005,z-.019,.004,.008,.072);
      }
    }
    if(look.glasses)feature(box,clasp,0,.008,.095,.025,.006,.009);
    feature(box,0x985c51,0,-.066,.094,.036,.0038+(gesturing?.003*pulse(clock*7):0),.005);
    if(look.cap){
      feature(shapes.dot,look.layer,0,.079,-.013,.107,.074,.117);
      feature(shapes.dot,look.layer,0,.05,.081,.095,.011,.101);
    }
  } else {
    shape(shapes.head,skin,vx,eyeY,eyeZ,.096,1,.108,pitch,swivel);
    shape(shapes.hair,look.cap?look.layer:hair,vx,eyeY,eyeZ,.107,1,.114,pitch,swivel);
    if(look.model&&medium)shape(bead,hair,vx,eyeY-.037,eyeZ-.076,.115,.141,.07);
  }

  for(const s of steps){
    const shoulderX=vx+s*width*.959;
    const shoulderY=rise-.085;
    const shoulderZ=lean*.82-s*.026*Math.sin(rhythm)*move;
    const swing=(s>0?1:-1)*Math.cos((p.step-.02)*TAU)*move;
    let x=hipX+s*(width+.042), y=hip-.074+.075*Math.abs(swing), z=.057+swing*.258;
    if(seated){x=s*.168;y=hip+.091;z=.291;}
    if(jog){x=s*.222;y=hip+.198+swing*.124;z=.18+swing*.23;}
    if(flatRead){
      const read=role==='read';
      x=s*(read?.13:.06);y=rise-(read?.225:.188)+.018*Math.sin(clock*1.73+s);z=lean+.344;
    }
    if(lens){
      x=s*.094;y=mix(rise-.21,eyeY-.034,imageUp);z=lean+.337;
    }
    if(gesturing&&s===1){
      x=.25+.072*Math.sin(clock*1.67);
      y=hip+(seated?.291:.142)+action*(role==='greet'?.56:.21);
      z=.279+.107*Math.sin(clock*1.41);
    }
    if(listening&&s===-1){x=.018;y=hip+.164;z=.213;}
    if(role==='wait'&&s===1){
      const wave=p.hail||0,ticket=p.ticket||0;
      x=.158+wave*(.12+.054*Math.sin(clock*5));
      y=hip+.232+wave*.568+ticket*.109;
      z=.213+ticket*.172;
    }
    if(cup&&s===1){
      x=mix(.182,.021,sip);y=mix(hip+.286,eyeY-.136,sip);z=lean+mix(.272,.187,sip);
    }
    if(tasting){
      x=s<0?-.08:.088;y=s<0?hip+.291:hip+.329+.199*sip;z=s<0?.32:.282-sip*.082;
    }
    if(reach&&s===1){
      x=.16-.206*action;y=hip+(seated?.3:.224)-.048*action;z=(seated?.346:.233)+action*.273;
    }
    if(p.umbrella&&s===-1){x=-.206;y=rise-.134;z=.203;}
    if(rolling&&s===1){x=.284;y=hip-.041;z=-.185;}
    if(!medium){
      limb(fastLimb,coat,shoulderX,shoulderY,shoulderZ,x,y,z,.068,.066);
      continue;
    }
    // Two-link IK toward the grip; elbow pole points slightly out and back.
    const dx=x-shoulderX,dy=y-shoulderY,dz=z-shoulderZ;
    const length=Math.max(.01,Math.sqrt(dx*dx+dy*dy+dz*dz));
    const ux=dx/length,uy=dy/length,uz=dz/length;
    const dot=ux*s*.42-uy-.56*uz;
    const px=s*.42-dot*ux,py=-1-dot*uy,pz=-.56-dot*uz;
    const k=Math.sqrt(Math.max(.0004,.291**2-length*length*.25))/Math.max(.04,Math.hypot(px,py,pz));
    const ex=shoulderX+dx*.5+k*px,ey=shoulderY+dy*.5+k*py,ez=shoulderZ+dz*.5+k*pz;
    limb(detail?shapes.arm:fastLimb,coat,shoulderX,shoulderY,shoulderZ,ex,ey,ez,.069*build,.074*build,.044);
    limb(detail?(jacket?shapes.sleeve:shapes.forearm):fastLimb,jacket?coat:skin,ex,ey,ez,x,y,z,jacket?.059:.046,jacket?.06:.047,.016);
    shape(detail?shapes.dot:bead,skin,x,y,z,.034,.058,.033);
    if(detail){
      shape(shapes.dot,coat,shoulderX,shoulderY-.006,shoulderZ,.071*build,.069,.077*build);
      if(jacket)limb(shapes.pole,look.layer,mix(ex,x,.82),mix(ey,y,.82),mix(ez,z,.82),mix(ex,x,.9),mix(ey,y,.9),mix(ez,z,.9),.048,.045,.002);
      else if(s===-1&&p.style>.54)limb(shapes.pole,clasp,mix(ex,x,.802),mix(ey,y,.802),mix(ez,z,.802),mix(ex,x,.91),mix(ey,y,.91),mix(ez,z,.91),.037,.039,.001);
    }
    if(s===-1&&p.umbrella){
      limb(pole,metal,x,y-.106,z,x,2.04,z,.011);
      shape(shapes.canopy,look.bag,x,1.826,z,.593,.246,.593);
    }else if(s===1&&role==='wait'&&p.ticket>.25){
      shape(box,0x247a8b,x-.025,y+.039,z,.082,.054,.009,-.13);
      shape(box,linenColor,x-.025,y+.043,z-.006,.058,.008,.004,-.13);
    }else if(rolling&&s===1){
      // A roll-aboard tilts behind the traveller. Sample the wheel rather
      // than the traveller's hip so the bag rolls over a doorstep too.
      const wz=-.467,wx=.306;
      const sin=Math.sin(heading),cos=Math.cos(heading);
      const wy=ground?(ground({x:p.x+height*(wx*cos+wz*sin),z:p.z+height*(wz*cos-wx*sin)})-p.y)/height:0;
      const lift=Math.max(-.17,Math.min(.19,wy));
      shape(shapes.bag,look.bag,wx,lift+.043,wz,.147,.456,.098,.321);
      for(const t of steps){
        shape(bead,clasp,wx+t*.105,lift+.037,wz,.02,.04,.041);
        limb(pole,metal,wx+t*.042,lift+.418,wz+.119,x+t*.042,y,z,.009);
      }
      shape(box,clasp,x,y,z,.118,.019,.025);
      if(detail)shape(box,look.layer,wx,lift+.274,wz-.035,.166,.133,.024,.321);
    }else if(s===1&&role==='shopping'){
      const bx=x+s*.065;
      const by=y-.419;
      shape(box,canvas,bx,by+.151,z,.176,.302,.281);
      if(detail){
        for(const t of steps)limb(pole,canvas,x,y,z,bx,by+.302,z+t*.115,.011);
        shape(box,look.bag,bx,by+.306,z,.14,.009,.243);
        shape(bead,0x768444,bx,by+.344,z,.06,.084,.084);
      }
    }else if(s===1&&flatRead){
      if(role==='read'){
        for(const t of steps){
          shape(box,look.bag,t*.083,y+.018,z+.035,.172,.021,.217,-.6,t*.052);
          shape(box,pages,t*.083,y+.036,z+.02,.155,.019,.204,-.6,t*.052);
        }
      } else {
        shape(box,clasp,.002,y+.022,z,.079,.153,.017,.6);
        shape(box,0x93a5a6,.002,y+.029,z-.009,.068,.127,.008,.6);
      }
    }else if(s===1&&lens){
      shape(box,clasp,0,y,z,.174,.083,.017,.12);
      shape(bead,0x607589,.059,y+.018,z+.011,.013,.013,.008);
    }else if(s===1&&cup){
      shape(shapes.cup,linenColor,x-.023,y-.064,z,.052,.133,.052,-.39*sip);
      shape(shapes.cylinder,clasp,x-.023,y+.066,z-.051*sip,.056,.014,.056);
    }else if(s===-1&&tasting){
      shape(box,pages,x+.05,y+.016,z,.212,.052,.139);
      for(const i of [-1,0,1])shape(bead,0xba7232,x+.051+i*.056,y+.054,z,.029,.029,.03);
    }else if(s===1&&tasting){
      limb(pole,canvas,x,y,z,.01,hip+.337+.276*sip,.293-sip*.109,.004);
    }
  }
}
const linenColor=0xe1ded2;
