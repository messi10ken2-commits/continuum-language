// Development-time tool. No WebAssembly, binary, network or location data is
// loaded in the app. Persist only the hand-designed districts' fitted bays.
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {cityPlan,playableDistricts} from '../continuum-world-layout.mjs';
const theme={
 // typical frontage x depth, target filled m², upper limit on wings
 tokyo:[9,10,3590,59],osaka:[7.4,9,2890,50],
 'new-york':[13,11.6,2980,45],london:[8.5,11,2240,38],
 madrid:[10,10.5,2890,47],barcelona:[10.8,10,1880,34],
 'sao-paulo':[12.7,14,4400,55],lisboa:[8.5,10.5,2980,55],
};
function obb(items){
 return items.length+'\n'+items.map(b=>{
   const values=[b.x,b.z,b.width,b.depth,b.turn||0];
   if(!values.every(Number.isFinite))throw Error('Missing dimensions: '+JSON.stringify(b));
   return values.join(' ');
 }).join('\n');
}
const temp=await mkdtemp(join(tmpdir(),'world-courts-'));
try{
 const exe=join(temp,'fit');
 execFileSync(process.env.CXX||'c++',['-std=c++17','-O3','-o',exe,new URL('./build-world-court-wings.cpp',import.meta.url).pathname]);
 const lines=['// Derived solely from our street plans: node scripts/build-world-court-wings.mjs',
   '// Metres; position, local dimensions, parent street segment and facing side.',
   'export const serviceWings={'];
 let seed=763149;
 for(const l of Object.keys(playableDistricts))for(const scene of ['outdoors','osaka']){
   const p=cityPlan(l,scene),segments=p.segments;
   const caps=segments.flatMap(s=>[s.a,s.b].map(point=>({...point,width:s.width,depth:s.width})));
   const input=[[seed++,...theme[p.district]].join(' '),obb(segments.map(s=>s.box)),obb(caps),
       obb([...p.blocks,...p.exclusions,...p.noBuild,...p.water,...p.bridges,...p.landmarks]),obb(p.lots)].join('\n');
   const text=execFileSync(exe,{input,encoding:'utf8'}).trim();
   const rows=text?text.split('\n').map(row=>row.split(' ').map(Number)):[];
   lines.push('  '+JSON.stringify(p.district)+':[');
   for(const row of rows)lines.push('    '+JSON.stringify(row)+',');
   lines.push('  ],');
   console.log(p.district, rows.length,'wings,',Math.round(rows.reduce((area,row)=>area+row[2]*row[3],0)),'m²');
 }
 lines.push('};','');
 await writeFile(new URL('../continuum-world-yard-data.mjs',import.meta.url),lines.join('\n'));
}finally{
 await rm(temp,{recursive:true,force:true});
}
