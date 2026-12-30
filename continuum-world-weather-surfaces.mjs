import {runoffField,streetRain,dippedBeams} from './continuum-world-runoff.mjs';
import {bankOptics,bankSection} from './continuum-world-waterline.mjs';
// Share one clock per scene. Compute waves in metres so adjacent stretches
// of canal meet, even when the scene builder has batched the water meshes.
export function weatherSurfaces(){
  const clock={value:0},wind={value:0},wet={value:0};
  const afterDark={value:0},traffic=dippedBeams();
  let bank=null,loadWet=null;
  const moist={value:null};
  function setChannel(plan,register){
    loadWet=()=>{moist.value=runoffField(plan);register(moist.value);};
    bank=bankSection(plan);if(bank)register(bank.strip);
  }
  function apply(material,kind){
    material.customProgramCacheKey=()=> 'weather-'+kind+(loadWet&&(kind==='road'||kind==='asphalt'||kind==='forecourt')?'-runoff':'')+(kind==='water'&&bank?(bank.horizontal?'-river':'-canal'):'');
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{worldClock:clock,worldWind:wind,worldWet:wet});
      const header='uniform float worldClock,worldWind,worldWet;\nvarying vec3 weatherPoint;\n';
      shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 localPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localPoint=instanceMatrix*localPoint;
        #endif
        weatherPoint=(modelMatrix*localPoint).xyz;
        #include <project_vertex>
      `);
      if(kind==='leaves'){
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          float gust=sin(worldClock*1.43+weatherPoint.x*.72+weatherPoint.z*.31);
          float flutter=sin(worldClock*3.1+weatherPoint.y*2.3+weatherPoint.z);
          vec3 drift=vec3(.046*gust+.017*flutter,.012*flutter,.021*gust);
          gl_Position+=projectionMatrix*viewMatrix*vec4(drift*worldWind*smoothstep(2.,6.,weatherPoint.y),0.);
        `);
      }
      const effect=kind==='leaves'?`
        diffuseColor.rgb*=mix(vec3(.70,.82,.76),vec3(1.26,1.25,.98),smoothstep(3.7,6.3,weatherPoint.y));
      `:kind==='water'?`
        vec2 q=weatherPoint.xz;
        float wave=sin(q.y*9.+q.x*2.+worldClock*1.7+sin(q.x*3.-worldClock));
        float crossWave=sin(q.x*4.-q.y*16.+worldClock*2.4);
        float visible=1.-smoothstep(.03,.32,fwidth(q.y));
        diffuseColor.rgb*=1.+(.17*wave+.11*crossWave)*visible;
        diffuseColor.rgb+=vec3(.24,.31,.32)*smoothstep(1.65,2.,wave+crossWave)*visible;
      `:`
        diffuseColor.rgb*=1.-worldWet*.23;
      `;
      shader.fragmentShader=header+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+effect);
      if(kind==='water'&&bank)bankOptics(shader,bank,afterDark);
      if(kind==='road'){
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          // Sun-bleached stone: keep original joints and real scan grain,
          // but avoid multiplying dark paving and the district tint to black.
          if(weatherPoint.y<.20){
            float dust=.081+.007*sin(weatherPoint.x*1.04+weatherPoint.z*.71);
            diffuseColor.rgb=diffuseColor.rgb*vec3(.89,.94,1.)+vec3(dust,dust,dust*.982);
          }
        `);
      }
      if(kind==='asphalt'){
        // Poly Haven asphalt_02 has one very dark repeated diagonal split. Read
        // the same local texture at a second scale in world metres, keeping
        // the grain but breaking the conspicuous six-metre black grid.
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #ifdef USE_MAP
            vec2 groundMeter=weatherPoint.xz;
            vec2 crossed=mat2(.9285,.3714,-.3714,.9285)*groundMeter;
            vec3 baseCourse=texture2D(map,vMapUv).rgb;
            vec3 topCourse=texture2D(map,crossed*.3507).rgb;
            vec3 aggregate=mix(baseCourse,topCourse,.56);
            float roadWear=sin(groundMeter.x*.42+groundMeter.y*.72)*.5+
              cos(groundMeter.x*.59-groundMeter.y*.25)*.5;
            float weathered=smoothstep(.0,.13,aggregate.g);
            vec3 asphalt=aggregate*(.84+.065*roadWear)+vec3(.046,.050,.055);
            diffuseColor.rgb*=asphalt*(.97+.062*weathered);
          #endif
        `);
      }
      if(loadWet&&(kind==='road'||kind==='asphalt'||kind==='forecourt'))streetRain(shader,moist,afterDark,kind==='asphalt',traffic.lamps);
      if(kind==='road'||kind==='asphalt'||kind==='forecourt')shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 point=weatherPoint.xz;
        float pool=smoothstep(-.4,1.3,sin(point.x*1.7+sin(point.y))+cos(point.y*2.1+point.x*.65));
        roughnessFactor=mix(roughnessFactor,.22,worldWet*(.33+.57*pool));
      `);
    };
    return material;
  }
  function update(dt,reduced,raining,night=false,position,vehicles,car){
    if(loadWet&&night&&(raining||wet.value>.002))traffic.align(position,vehicles,car);
    if(raining&&loadWet&&!moist.value)loadWet();
    afterDark.value=night?1:0;
    if(!reduced)clock.value+=dt;
    const blend=reduced?1:1-Math.exp(-dt*2);
    wind.value+=((reduced?0:raining?1.65:1)-wind.value)*blend;
    wet.value+=((raining?1:0)-wet.value)*blend;
  }
  return {apply,update,setChannel};
}
