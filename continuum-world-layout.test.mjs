import test from 'node:test';
import assert from 'node:assert/strict';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {worldNavigation,isWorldWalkable,clearWorldSegment} from './continuum-world-model.mjs';
import {cityPlan,playableDistricts} from './continuum-world-layout.mjs';
import {pointOn,intersectLots,isCityWater} from './continuum-world-parcels.mjs';
import {streetPatches} from './continuum-world-streetwork.mjs';
import {clearCameraFraction} from './continuum-world-camera.mjs';
import {japanSkylinePlan,japanSkylineTreePositions} from './continuum-world-japan-skyline.mjs';

const inputs=Object.keys(playableDistricts).flatMap(language=>['outdoors','osaka'].map(scene=>({language,scene})));
const covers=(patches,p)=>patches.some(poly=>{
  // Each output patch is a positive-winding convex polygon. Treat a shared
  // edge as covered to avoid a false "gap" at a junction's triangle seam.
  if(poly.length<3)return false;
  let area=0;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    if((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)<-.00001)return false;
    area+=a.x*b.z-b.x*a.z;
  }
  return area>1e-8;
});
test('all and only enabled language/district pairs compile to independently shaped street networks',()=>{
  const signatures=new Set(),routes=new Set();
  for(const {language,scene} of inputs){
    const nav=worldNavigation(language,scene),p=nav.plan;
    assert.equal(cityPlan(language,scene),p);
    const catalog=worldCatalog(language);
    const district=language==='ja'?catalog.districts.find(d=>d.scene===scene):catalog.city(scene);
    assert.equal(district.id,p.district);
    signatures.add(JSON.stringify(p.roads.map(r=>r.points)));
    routes.add(JSON.stringify(p.loop));
    assert.equal(cityPlan(language,'tokyo_cafe'),null);
  }
  assert.equal(signatures.size,8);
  assert.equal(routes.size,8);
  assert.equal(cityPlan('fr','outdoors'),null);
  assert.equal(cityPlan('constructor','osaka'),null);
});
for(const {language,scene} of inputs){
  const nav=worldNavigation(language,scene),p=nav.plan;
  test(p.district+': painted lanes, footways and crossing approaches are connected and unobstructed',()=>{
    const {asphalt,base,walks,curb}=streetPatches(p);
    assert.ok(p.sidewalkPairs.length>25&&p.junctions.length>=4);
    for(const s of p.segments){
      for(const o of p.obstructions)assert.ok(!intersectLots(o,s.box,-.01),
        s.id+' crossed by '+(o.kind||'fixture')+' at '+o.x+','+o.z);
      for(let t=.13;t<s.length;t+=1.15)for(const offset of [-1,0,1]){
        const q=pointOn(s,t,offset*(s.width/2-.57));
        assert.ok(covers(asphalt,q),'asphalt missing on '+s.id+' '+JSON.stringify(q));
        assert.ok(!covers(walks,q)&&!covers(curb,q),'footway intrudes on '+s.id);
        assert.ok(isWorldWalkable(nav,q,.34),'navigation obstructed on '+s.id);
      }
    }
    for(const pair of [...p.sidewalkPairs,...p.crossings]){
      assert.ok(clearWorldSegment(nav,pair.a,pair.b,.39),'disconnected walk on '+pair.street);
    }
    for(const w of p.water){
      const xStep=w.width>w.depth?2.3:1.3,zStep=w.width>w.depth?1.3:2.3;
      for(let x=w.x-w.width/2+.31;x<w.x+w.width/2;x+=xStep)
        for(let z=w.z-w.depth/2+.31;z<w.z+w.depth/2;z+=zStep){
          const q={x,z};
          if(!isCityWater(p,q))continue;
          assert.ok(!covers(asphalt,q)&&!covers(walks,q)&&!covers(base,q)&&!covers(curb,q),
            'paint or ground floats on the river '+JSON.stringify(q));
        }
      const lots=japanSkylinePlan(p.district==='osaka',{district:p.district},p.water);
      const trees=japanSkylineTreePositions(p.district==='osaka',p.water);
      for(const b of lots)assert.ok(!intersectLots({...b,depth:b.length},w),'backdrop in water');
      for(const [x,z] of trees)assert.ok(!isCityWater(p,{x,z},.5),'tree in water');
    }
  });
}
test('rotated buses shorten the camera on intersection and release it when clear',()=>{
  const p={x:0,y:1.28,z:0},q={x:0,y:2.25,z:4.6};
  const bus={vehicle:true,x:1.3,z:3,y:.03,yaw:Math.PI/2,width:2.88,length:7.5,kind:'bus'};
  const f=clearCameraFraction(p,q,[bus]);
  assert.ok(f>0&&f<.4);
  assert.equal(clearCameraFraction(p,q,[{...bus,x:5.2}]),1);
  assert.equal(clearCameraFraction({...p,y:5},{...q,y:5},[bus]),1);
  assert.equal(clearCameraFraction(p,q,[{...bus,vehicle:false}]),1);
  assert.equal(clearCameraFraction(p,q,[],{...bus,driving:true}),1);
  assert.equal(clearCameraFraction(p,q,[],bus),f);
});

test('station road fixtures stay clear of the lane, with correct roads on the minimap',()=>{
  for(const lang of ['ja','en','pt']){
    const nav=worldNavigation(lang,'outdoors');
    assert.deepEqual(nav.plan.arrivalWays.find(w=>w.id==='main-cross').points,[[-36,0],[36,0]]);
    for(const x of [-27,27]){
      assert.equal(isWorldWalkable(nav,{x,z:3.6}),true);
      if(lang==='ja')assert.equal(isWorldWalkable(nav,{x,z:4.96}),false);
    }
  }
  assert.equal(cityPlan('es','outdoors').arrivalWays[0].pedestrian,true);
  assert.equal(cityPlan('ja','osaka').arrivalWays[0].id,'ebisu');
});
