// Japanese interiors only. Paint soft wall occlusion and pools of light
// directly into the existing floor UVs, not a transparent overlay or a live
// shadow map. A repeatable seed keeps the finish stable on room re-entry.
export function paintRoomLight(c,n){
  for(const vertical of [true,false]){
    const g=c.createLinearGradient(0,0,vertical?0:n,vertical?n:0);
    for(const [p,a] of [[0,.37],[.03,.19],[.15,.04],[.5,0],[.85,.04],[.97,.19],[1,.37]])
      g.addColorStop(p,'rgba(34,27,23,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,n,n);
  }
  for(const x of [.23,.5,.77])for(const y of [.2,.49,.78]){
    const g=c.createRadialGradient(x*n,y*n,0,x*n,y*n,n*.21);
    g.addColorStop(0,'rgba(255,243,211,.25)');g.addColorStop(1,'rgba(255,244,217,0)');
    c.fillStyle=g;c.fillRect(0,0,n,n);
  }
}
export function roomFloor(meshes,style){
  const oak=['books','music','cafe','food'].includes(style);
  const cool=['station','community'].includes(style);
  return meshes.canvasMaterial('jp-room-floor-'+style,(c,n)=>{
    let seed=1847;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const w=n/(oak?7:21),d=n/(oak?44:18);
    c.fillStyle=oak?'#765840':'#a9a59d';c.fillRect(0,0,n,n);
    for(let row=0;row*d<n;row++){
      const z=row*d;
      for(let x=oak?-w*(row%3)/3:0;x<n;x+=w){
        const l=Math.floor(random()*7);
        c.fillStyle=oak?'hsl(31,32%,'+(50+l)+'%)':cool?'hsl(195,6%,'+(69+l)+'%)':'hsl(38,20%,'+(76+l)+'%)';
        c.fillRect(x+.6,z+.65,w-1.2,d-1.3);
        c.fillStyle='#fff6e655';c.fillRect(x+1,z+1,w-2,.85);
        if(oak){
          for(let k=0;k<16;k++){
            c.fillStyle=k%2?'#4b241114':'#ffeab919';
            c.fillRect(x+w*random()*.5,z+2+random()*(d-4),random()*w*.49,.4+random());
          }
        }
      }
    }
    for(let i=0;i<12000;i++){
      c.fillStyle=i%2?'#ffffff24':'#3326191a';c.fillRect(random()*n,random()*n,1.4,1.4);
    }
    paintRoomLight(c,n);
  },{roughness:oak?.53:.38,metalness:.025});
}
