// Shared geometry/collision dimensions; metres. Tracks are scenery behind a
// continuous barrier, never a destination or a walkable boarding area in Phase 1.
export const stationLayout = {
  forecourt: {x:0,z:-20.5,width:22,depth:15,top:.055},
  rotary: {x:0,z:-20.5,rx:8.6,rz:5.2},
  island: {x:0,z:-20.5,rx:2.8,rz:2.0},
  railSite: {x:0,z:-43,width:72,depth:15},
  platform: {x:0,z:-38,width:25,depth:3.2},
  tracks: [-41.4,-45.4],
  shelters: [{x:-10.7,z:-24,width:2,depth:3.8},{x:10.7,z:-24,width:2,depth:3.8}],
  // The original road / promenade extends to |z|=4. Trees sit beyond its
  // kerb; the inner pair also clear the A-frame boards at x=±12, z=−5.11.
  streetTrees: [{x:-26,z:-5.15},{x:-11,z:-5.15},{x:11,z:-5.15},{x:26,z:-5.15}],
  streetTreeScale: [1,1.21,.57],
};

// The visible furniture and walk/avoidance limits share a footprint.
// Seated characters use their authored support, not a raised pavement.
const tokyoSeats=[13,22].map(z=>({x:24,z,width:2,depth:.86}));
const citySeats=[13.8,18.2].map(z=>({x:22,z,width:3.6,depth:.7}));
export function parkBenches(district){
  if(district==='tokyo')return tokyoSeats;
  return ['new-york','madrid','sao-paulo'].includes(district)?citySeats:[];
}

const tree=(x,z,r=.46)=>({x,z,type:'ellipse',rx:r,rz:r});
const tokyoTrees=[[12,21],[25,20],[25,11],[-7,-19],[-9,10],[-9,25],[8,27],[-16,28],[8,7]]
  .map(([x,z])=>tree(x,z));
const cityTrees=[24,27].flatMap(x=>[10,22].map(z=>tree(x,z)));
export function parkTrees(district){
  if(district==='tokyo')return tokyoTrees;
  if(district==='sao-paulo')return cityTrees.map(({x,z})=>tree(x,z,.19));
  return ['new-york','madrid'].includes(district)?cityTrees:[];
}

// Metre heights of international arrival slabs. A single description is used
// before first render, by the support query after batching and by the renderer.
// A pedestrian Madrid court must not inherit Tokyo's raised shopping pavement.
export const londonCrossingZ=19.15;
const slab=(kind,x,z,width,depth,y,thickness)=>({kind,x,z,width,depth,y,thickness});
const courts=[
  slab('paving',0,-20.5,22,15,.063,.2),
  slab('paving',19,16,19,17,.03,.1),
];
const avenues=[...courts,slab('road',0,11,8,46,.025,.06),slab('road',0,0,78,8,.032,.06)];
function secondaryApproach(london){
  // Terminate level with the arterial start. The old kerbs reached four
  // metres into the road. Leave both sides of the station zebra flush.
  const spans=london?[[4,londonCrossingZ-1.57],[londonCrossingZ+1.57,34]]:[[4,34]];
  const slabs=[slab('link',0,19,8,30,.07,.012)];
  for(const side of [-1,1])for(const [a,b] of spans){
    slabs.push(slab('trim',side*4.2,(a+b)/2,.16,b-a,.115,.06));
  }
  return slabs;
}
const links=secondaryApproach(false);
const arrivals={
  'new-york':avenues,'sao-paulo':avenues,
  madrid:[...courts,...[-4.1,4.1].map(x=>slab('trim',x,10,.1,43,.005,.01))],
  barcelona:links,lisboa:links,london:secondaryApproach(true),
};
export function stationSurfaces(district){
  return Object.hasOwn(arrivals,district)?arrivals[district]:[];
}
