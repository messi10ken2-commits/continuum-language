import {coachContact} from './continuum-world-coach-panels.mjs';
import {cabinRiders,serviceTailLamp} from './continuum-world-cabin-riders.mjs';
import * as T from 'three';

// Scale and profile reference: https://www.carris.pt/descubra/frota/eletricos-historicos/
// Original geometry; no external texture, operator mark or downloaded model.
// Gauge is the clear width between the inner faces of the two rail heads.
export const tramScale=Object.freeze({
  length:8.385,body:2.378,width:2.54,diameter:.700,halfWheelbase:1.115,gauge:.900,head:.058,
});
export const railOffset=(tramScale.gauge+tramScale.head)/2;

export function makeLisboaTram(m,{paint,cream,dark,glass,trim,frontLamp,title}){
  const root=new T.Group(),w=tramScale.body/2;
  root.name='Lisboa electric tram';root.userData.movingActor=true;
  const tail=serviceTailLamp(m,root);
  const wood=m.canvasMaterial('electrico-varnish',(c,n)=>{
    c.fillStyle='#73452c';c.fillRect(0,0,n,n);
    for(let i=0;i<n;i++){
      c.fillStyle=i%7===0?'#2b17165a':'#eeae5f2b';
      c.fillRect(i,0,.45+.24*Math.sin(i),n);
    }
  },{roughness:.41},64);
  const iron=m.special('electrico-roof',{color:0xa3a69d,metalness:.46,roughness:.54});
  const b=(mat,x,y,z,width,height,depth,parent=root)=>m.shape(parent,'box',mat,[x,y,z],[width,height,depth]);
  const roll=(mat,x,y,z,r,depth,parent=root)=>{
    const disc=m.shape(parent,'cylinder',mat,[x,y,z],[r,depth,r]);
    disc.rotation.z=Math.PI/2;
    return disc;
  };
  const freezeBatch=group=>{
    m.batch(group);
    group.traverse(o=>{o.userData.worldBatch=false;if(o.isMesh)o.castShadow=false;});
  };
  const doors=[],trucks=[],seats=[];
  b(dark,0,.51,0,2.21,.16,6.72);
  b(wood,0,.63,0,2.23,.15,6.85);
  b(wood,0,2.72,0,2.31,.14,6.82);
  // Upright sash windows with separate transoms, interior aisle and seats.
  for(const side of [-1,1]){
    const x=(w-.055)*side;
    b(paint,x,1.065,0,.08,1.17,4.66);
    const blind=m.sign(root,title,[side*1.185,1.358,0],1.38,'#1b2829','#ffeece',{height:.253});
    blind.rotation.y=side*Math.PI/2;
    b(wood,x,1.629,0,.106,.057,4.66);
    b(cream,x,2.69,0,.11,.19,6.88);
    for(const z of [-2.31,-1.54,-.77,.77,1.54,2.31])b(wood,x,.808,z,.093,.57,.012);
    for(const y of [.51,1.105])b(y<1?wood:cream,x,y,0,.102,.037,4.66);
    for(let i=0;i<=6;i++){
      const z=(i-3)*.77;
      b(cream,x,2.12,z,.099,.99,.072);
      if(i===6)continue;
      b(glass,x,2.12,z+.385,.025,.97,.70);
      b(wood,x,2.40,z+.385,.086,.048,.70);
      for(const offset of [.155,.31,.46,.615]){
        const rail=m.shape(root,'plane',wood,[x+side*.019,2.512,z+offset],[.017,.174,1]);
        rail.rotation.y=side*Math.PI/2;
      }
      b(wood,side*.74,1.08,z+.39,.57,.084,.52);
      b(wood,side*.74,1.36,z+.19,.57,.56,.072);
      if(i===(side<0?2:4)){
        seats.push({x:side*.74,y:1.173,z:z+.40});
      }
    }
    for(const end of [-1,1]){
      const z=end*2.87;
      if(side===1){
        b(paint,x,1.065,z,.089,1.17,1.1);
        b(wood,x,1.629,z,.098,.057,1.1);
        b(glass,x,2.12,z,.03,.95,1.05);
        continue;
      }
      b(wood,x,.456,z,.269,.10,1.109);
      b(dark,x,.353,z,.239,.08,1.11);
      for(const half of [-1,1]){
        const g=new T.Group();g.position.set(x,0,z+half*.25);
        g.name='Service door';root.add(g);
        b(paint,0,1.024,0,.058,1.057,.501,g);
        b(wood,0,1.571,0,.061,.05,.511,g);
        b(glass,0,2.111,0,.04,.968,.442,g);
        for(const k of [-1,1])b(wood,0,1.548,k*.23,.069,2.095,.036,g);
        b(dark,-.04,1.255,0,.034,.17,.35,g);
        freezeBatch(g);
        doors.push({g,half,z});
      }
    }
  }
  // Segmented bow windows, rounded platforms and centre headlight instead
  // of reskinning a road bus. The back vestibule is glazed too.
  for(const end of [-1,1]){
    const point=t=>[(w-.06)*Math.sin(t),end*(3.41+.68*Math.cos(t))];
    for(let k=-4;k<4;k++){
      const [x1,z1]=point(k*Math.PI/8),[x2,z2]=point((k+1)*Math.PI/8);
      const l=Math.hypot(x2-x1,z2-z1),yaw=Math.atan2(z1-z2,x2-x1);
      function arc(mat,y,h,d){
        const panel=b(mat,(x1+x2)/2,y,(z1+z2)/2,l+.021,h,d);
        panel.rotation.y=yaw;
      }
      arc(dark,.478,.14,.121);arc(paint,1.065,1.105,.095);
      arc(wood,1.617,.074,.105);arc(glass,2.132,.966,.038);arc(cream,2.69,.19,.114);
      if(k%2===0)b(cream,x1,2.109,z1,.08,1.065,.086);
    }
    const ring=roll(wood,0,1.04,end*4.128,.173,.114);
    ring.rotation.set(Math.PI/2,0,0);
    const lamp=roll(end>0?frontLamp:tail.material,0,1.04,end*4.185,.126,.015);
    lamp.rotation.set(Math.PI/2,0,0);
    for(const side of [-1,1])b(cream,side*.71,.805,end*3.956,.096,.103,.035);
    b(dark,0,.41,end*4.127,1.45,.075,.112);
    b(dark,0,3.11,end*3.67,1.48,.414,.375);
    const route=m.sign(root,title,[0,3.151,end*3.866],1.38,'#1b2829','#ffeece',{height:.253});
    if(end<0)route.rotation.y=Math.PI;
  }
  seats.push({x:.43,y:1.23,z:3.095,driver:true,tram:true});
  cabinRiders(m,root,seats);
  b(wood,0,1.526,3.596,1.425,.16,.286);

  const shell=new T.Shape();
  shell.moveTo(w,-3.39);shell.lineTo(w,3.39);
  shell.absellipse(0,3.39,w,.71,0,Math.PI,false);
  shell.lineTo(-w,-3.39);shell.absellipse(0,-3.39,w,.71,Math.PI,2*Math.PI,false);
  const roof=m.custom(root,new T.ExtrudeGeometry(shell,{curveSegments:6,depth:.077,steps:1,
    bevelEnabled:true,bevelSegments:2,bevelSize:.036,bevelThickness:.048}).rotateX(-Math.PI/2),iron);
  roof.position.y=2.805;
  b(iron,0,2.921,0,1.68,.143,5.91);
  for(const side of [-1,1])for(const z of [-2.15,-1.45,1.45,2.15]){
    b(dark,side*.741,3.009,z,.12,.072,.33);
  }
  b(dark,0,3.032,-.865,.54,.098,.938);
  const arm=b(trim,0,4.49,-.39,.045,Math.hypot(2.884,.78),.045);
  arm.rotation.x=Math.atan2(.78,2.884);
  b(trim,0,5.93,0,.75,.044,.045);

  // Independent wheelsets follow the exact centreline and local tangent
  // at each axle, so the wheels don't ride through the groove on a turn.
  for(const end of [-1,1]){
    const g=new T.Group();g.name='Elétrico axle';root.add(g);
    const z=end*tramScale.halfWheelbase;
    g.position.set(0,tramScale.diameter/2+.013,z);
    roll(dark,0,0,0,.069,1.092,g);
    for(const side of [-1,1]){
      roll(iron,side*railOffset,0,0,tramScale.diameter/2,.094,g);
      roll(dark,side*(railOffset+.052),0,0,.273,.019,g);
      b(dark,side*.71,.34,z,.142,.22,.625);
    }
    freezeBatch(g);trucks.push({g,z});
  }
  coachContact(m,root,[-tramScale.halfWheelbase,tramScale.halfWheelbase],true);
  root.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  freezeBatch(root);
  return {root,update(dt,time,reduced,pose,travel=0,route=null){
    if(reduced||!pose)return;
    tail.update(dt,pose);
    root.position.set(pose.x,pose.y,pose.z);
    const yaw=pose.yaw+Math.PI,c=Math.cos(yaw),s=Math.sin(yaw);
    root.rotation.y=yaw;
    const opening=Math.max(0,Math.min(1,(3.2-pose.dwell)/.48,pose.dwell/.48));
    for(const {g,half,z} of doors)g.position.z=z+half*(.25+.485*opening);
    for(const {g,z} of trucks){
      if(!route)continue;
      const axle=route.at(pose.d+z),dx=axle.x-pose.x,dz=axle.z-pose.z;
      g.position.x=c*dx-s*dz;
      g.position.z=s*dx+c*dz;
      g.rotation.y=axle.yaw-pose.yaw;
    }
  }};
}
