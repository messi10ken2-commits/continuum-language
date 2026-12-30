import {plazaFurniture} from './continuum-world-plaza.mjs';
import {streetBatch,streetPrimitives} from './continuum-world-street-craft.mjs';

const wood=0x9d6c49, linen=0xeadeca, green=0x58624e, slate=0x263337;
const volumes=[0x843e37,0xc3b17e,0x376056,0xb08358,0x344559,0x835e74,0x447d8f];
const produce=[0xbe4632,0xe59031,0x81a147,0xbc5239,0xedc953,0x74853b];

// The tables are fixed to the authored, collision-reserved footprint; chairs
// and guests use the same seat spacing as the planner. One draw per city.
export function makePlaza(district, elevation, physical) {
  const sites=plazaFurniture[district];
  if(!sites?.length)return null;
  const batch=streetBatch('Local terrace and market',5600,physical,false);
  const {shape,limb}=batch, {box,canopy,pole,bead,cylinder,cup}=streetPrimitives();
  const block=(color,x,y,z,w,h,d,angle=0)=>shape(box,color,x,y,z,w,h,d,0,angle);
  function table(site) {
    const {metal,shade,kind}=site, chess=kind==='chess';
    shape(cylinder,metal,0,.005,0,.24,.045,.24);
    shape(pole,metal,0,.04,0,.054,.68,.054);
    if(chess){
      block(0xd6c6aa,0,.735,0,.75,.075,.75);
      block(0xe2d1ae,0,.776,0,.51,.014,.51);
      for(let x=0;x<8;x++)for(let z=x%2;z<8;z+=2)
        block(0x76543b,(x-3.5)*.061,.786,(z-3.5)*.061,.061,.007,.061);
      for(let i=0;i<8;i++)for(const sign of [-1,1]){
        const x=sign*(i%3===0?.09:i%2?.21:.15);
        const h=i===3?.089:i%2?.065:.045;
        shape(pole,sign<0?slate:linen,x,.79,(i-3.5)*.061,.017,h,.017);
      }
    } else {
      shape(cylinder,metal,0,.72,0,.41,.05,.41);
      shape(cylinder,linen,0,.768,0,.396,.015,.396);
      shape(pole,slate,0,.79,0,.023,1.58,.023);
      shape(canopy,shade,0,2.03,0,1.21,.38,1.21);
      shape(cup,slate,0,2.38,0,.037,.084,.037);
      for(let i=0;i<10;i++){
        const a=i*Math.PI*.2;
        limb(pole,linen,0,2.37,0,1.16*Math.sin(a),2.033,1.16*Math.cos(a),.011);
      }
      for(const side of [-1,1]){
        shape(cylinder,linen,.23*side,.785,.08*side,.087,.014,.087);
        shape(cup,green,.24*side,.801,.08*side,.048,.089,.048);
        shape(cylinder,0x603c27,.24*side,.89,.08*side,.045,.004,.045);
      }
      block(0xddd8c4,0,.858,-.155,.11,.148,.07);
    }
    for(const s of [-1,1]){
      const x=s*.78;
      for(const t of [-1,1]){
        limb(pole,metal,s*.58,.02,t*.2,s*.987,.5,t*.18,.021);
        limb(pole,metal,s*.98,.02,t*.2,s*.59,.47,t*.18,.021);
        limb(pole,metal,s*.966,.44,t*.18,s*1.017,.86,t*.18,.022);
      }
      for(let k=-2;k<=2;k++)block(chess?wood:metal,x+k*.082,.456,0,.075,.037,.437);
      for(let k=0;k<2;k++)block(chess?wood:metal,s*(1.005+k*.014),.694+k*.122,0,.036,.097,.434);
    }
  }

  function market(site,open) {
    const {metal,shade,kind}=site;
    for(const s of [-1,1]){
      for(const r of [-1,1]){
        const x=1.32*s, z=.346*r;
        limb(pole,metal,x,.025,z,x,.83,-z,.035);
        if(kind==='produce')limb(pole,metal,x,.75,z,x,2.17,z,.023);
      }
      block(wood,0,.42,s*.34,2.83,.09,.056);
    }
    block(wood,0,.815,0,2.93,.084,.82);
    block(shade,0,.582,0,2.89,.411,.795);
    if(kind==='produce'){
      for(let i=-6;i<=6;i++){
        block(i%2===0?shade:linen,i*.228,2.19,0,.229,.063,1.07);
        block(i%2===0?shade:linen,i*.228,2.126,-.51,.229,.111,.044);
      }
    }
    if(!open){
      // Tarpaulin on the crate/table, rather than an unstaffed midnight stall.
      block(metal,0,.988,0,2.91,.27,.813);
      for(let x=-1.2;x<=1.2;x+=.6)block(0x252e32,x,1.128,0,.041,.018,.823);
      return;
    }
    if(kind==='books'){
      for(let k=0;k<11;k++){
        const x=(k-5)*.247;
        for(let j=0;j<2;j++){
          const z=(j-.5)*.38, h=.032+((k*5+j*3)%7)*.023;
          const turn=.11*Math.sin(7*k+j);
          block(volumes[(k+2*j)%volumes.length],x,.867+h*.5,z,.218,h,.31,turn);
          block(linen,x,.867+h,z,.213,.021,.294,turn);
          block(volumes[(k+4*j+1)%volumes.length],x,.884+h,z,.219,.017,.304,turn);
          block(0xe3cca1,x,.895+h,z-.057,.138,.004,.046,turn);
        }
      }
    } else {
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.462;
        block(0x654b32,x,.908,0,.45,.105,.706);
        for(const s of [-1,1]){
          block(wood,x,.972,.341*s,.455,.121,.026);
          block(wood,x+.212*s,.972,0,.026,.121,.703);
        }
        for(let j=-1;j<=1;j++)for(let k=-2;k<=2;k++){
          shape(bead,produce[i],x+j*.12,.996+.022*Math.sin(i+5*k),k*.121,.065,.077,.064);
        }
        block(linen,x,1.013,-.359,.179,.091,.012);
      }
    }
  }

  let previous=null;
  return {
    mesh:batch.mesh,
    update(open){
      if(open===previous)return;
      batch.reset();
      for(const site of sites){
        batch.local(site.x,elevation(site),site.z);
        if(site.kind==='cafe'||site.kind==='chess')table(site);
        else market(site,open);
      }
      batch.finish();
      previous=open;
    },
    get triangles(){return batch.triangles;},
    dispose:batch.dispose,
  };
}
