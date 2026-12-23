// A cheap optical cue, not a live screen-space reflection. Ray orientation
// comes from each camera and pane. A sky ramp and a broken band of opposite
// elevations move across the glass as the learner walks or turns. No second
// scene render, imported photography, frame buffers or texture downloads.
export function addGlassOptics(material, curtain=false) {
  material.customProgramCacheKey=()=>curtain?'district-curtain-rays-v1':'district-bay-rays-v1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 districtPane;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 paneVertex=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        paneVertex=instanceMatrix*paneVertex;
      #endif
      districtPane=(modelMatrix*paneVertex).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader='varying vec3 districtPane;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #if defined(USE_MAP)
        // Standard and Lambert expose view-space normals here. Diffuse
        // silhouettes and exposed sky are evaluated in world orientation.
        vec3 eyeLine=normalize(vViewPosition);
        vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eyeLine,normal),viewMatrix);
        vec3 paneNormal=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        float grazing=1.0-abs(dot(eyeLine,normal));
        float fresnel=grazing*grazing;
        vec2 nearPane=fract(vMapUv*8.);
        vec2 edgeMask=smoothstep(vec2(.018),vec2(.070),min(nearPane,1.-nearPane));
        float clearArea=edgeMask.x*edgeMask.y;
        float districtAxis=dot(districtPane.xz+ray.xz*15.0,vec2(-paneNormal.z,paneNormal.x));
        float altitude=districtPane.y+ray.y*15.;
        float bay=floor(districtAxis*.112);
        float roof=5.3+mod(bay*17.23+floor(bay*.51)*7.57,17.);
        float exposed=smoothstep(roof-.38,roof+.62,altitude);
        vec3 reflectedSky=mix(vec3(.51,.603,.644),vec3(.205,.367,.56),smoothstep(.03,.8,ray.y));
        vec2 screen=abs(fract(vec2(districtAxis*.46,altitude*.323))-.5);
        float lightBars=1.-smoothstep(.31,.43,max(screen.x,screen.y));
        float detail=1.-smoothstep(.23,.59,fwidth(altitude*.323));
        vec3 bank=vec3(.107,.126,.14)*(.81+.48*fract(bay*.429));
        bank*=1.-lightBars*.61*detail;
        float day=1.-smoothstep(.12,.42,emissive.r);
        float film=${curtain?'.60':'.35'}+.24*fresnel;
        float upper=smoothstep(2.15,8.5,districtPane.y);
        float strength=clearArea*(.27+.73*upper)*film*day;
        outgoingLight=mix(outgoingLight,mix(bank,reflectedSky,exposed),strength);
      #endif
      #include <opaque_fragment>
    `);
  };
  return material;
}
