import {hasCityDrive, cityBay, makeDrive, advanceDrive, dismount, containsCar, canEnterCar} from './continuum-world-drive.mjs';
import {bodyFieldOfView,clearCameraFraction,makeBodyRig,worldCameraMode} from './continuum-world-camera.mjs';
import {citySoundField} from './continuum-world-soundfield.mjs';
import {makeStreetLife} from './continuum-world-dailylife.mjs';
import {registerCityGround} from './continuum-world-ground.mjs';
import {worldNavigation} from './continuum-world-model.mjs';
import {cityAir,makeCitySkyBackdrops} from './continuum-world-city-sky.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {worldHour} from './continuum-world-international-data.mjs';
import {makeWorldLife,customerRoute,animateWorldStaff} from './continuum-world-life.mjs';
export {createWorldSession} from './continuum-world-session.mjs';
import {makeTokyoPedestrian} from './continuum-world-crowd.mjs';
import {tokyoLightingMaterials,setTokyoNight,updateTokyoNeon} from './continuum-world-tokyo-atmosphere.mjs';
import * as THREE from "three";
import { upgradeWorldPeople } from "./continuum-world-people.mjs";
import { makeWorldSky } from "./continuum-world-materials.mjs";
import {
  worldRenderProfile,
  reducedWorldPixelRatio,
} from "./continuum-world-render-policy.mjs";
import {
  clearWorldSegment,
  clearWorldCameraSegment,
  worldCameraBoom,
  isWorldWalkable, driveSurface,
  moveWorldActor,
  movementVector,
  worldFloorHeight,worldSoleSampler,
  worldVelocity,
  worldInteraction,
  worldDestinationPoint,
  worldLocations,
  locationsForScene,
  isOutdoorScene,districtForScene,
  worldPath,
  worldCompanionSpawn,
} from "./continuum-world-model.mjs";
import {
  worldMeshes,
  makeOutdoorWorld,
  makeWorldPerson,
  makeWorldCompanion,
} from "./continuum-world-scenes.mjs";

let interiorModule;
export function preloadWorldInterior(){
 if(!interiorModule){const pending=import('./continuum-world-interiors.mjs').catch(error=>{if(interiorModule===pending)interiorModule=null;throw error;});interiorModule=pending;}
 return interiorModule;
}

// Fetch the next scene module while account/companion requests are still running.
export function preloadWorldScene(language,scene){
 return language!=='ja'?(isOutdoorScene(scene)?import('./continuum-world-international-scenes.mjs'):import('./continuum-world-city-interiors.mjs')):!isOutdoorScene(scene)?preloadWorldInterior():scene==='osaka'?import('./continuum-world-osaka.mjs'):import('./continuum-world-quarter.mjs');
}

export async function createWorldEngine(
  host,
  {
    initial,
    kind = "bird",
    input,
    options,
    onSnapshot,
    onSoundFrame,
    onFailure,
    signal,
    capture = false,
    session = null,
  },
) {
  const mountStarted=performance.now(),language=options().language||'ja',world=worldCatalog(language),worldLocations=world.locations,locationsForScene=id=>worldLocations.filter(p=>(p.district||'tokyo')===(id==='osaka'?'osaka':'tokyo'));
  host.dataset.worldLanguage=language;host.dataset.worldCity=world.city(initial.scene)?.id||initial.scene;
  const meshes = worldMeshes({ quality: options().quality }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(55, 1, 0.08, 290);
  let renderer;
  try {
    renderer = session ? session.renderer(host,options().quality,capture) : new THREE.WebGLRenderer({
      antialias: options().quality !== "low",
      powerPreference: "low-power",
      // Standalone art QA pauses before a screenshot. Keep that buffer only
      // when explicitly requested; normal app rendering keeps the default off.
      preserveDrawingBuffer: capture,
    });
  } catch (error) {
    meshes.dispose();
    throw error;
  }
  const canvas = renderer.domElement;
  canvas.className = "cw-canvas";
  host.append(canvas);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const indoor = !isOutdoorScene(initial.scene);
  const convenienceStore = language==='ja' && initial.scene === "tokyo_konbini";
  const navigation=worldNavigation(language,initial.scene);
  const soleSupport=worldSoleSampler(navigation);
  const soundCity=world.city(initial.scene)?.id||districtForScene(initial.scene);
  let lastSound=-Infinity;
  const osaka=initial.scene==='osaka', clearDrive=driveSurface(navigation);
  const car=hasCityDrive(language,initial.scene)?makeDrive(initial.parkedCar,clearDrive,cityBay(language,initial.scene)):null;
  let environment, south, japanSkyline, japanDayShade;
  try {
    environment = language!=='ja' ? indoor?(await import('./continuum-world-city-interiors.mjs')).makeCityInterior(meshes,language,initial.scene):(await import('./continuum-world-international-scenes.mjs')).makeInternationalCity(meshes,language,initial.scene) : indoor
      ? (await preloadWorldInterior()).makeWorldInterior(
          initial.scene,
          meshes,
        )
      : initial.scene==='osaka' ? (await import('./continuum-world-osaka.mjs')).makeOsakaWorld(meshes) : makeOutdoorWorld(meshes);
    if(car){
      const [{makeQuarter},{createJapanDayShade},{makeJapanSkyline}]=await Promise.all([
        import('./continuum-world-quarter.mjs'),import('./continuum-world-japan-daylight.mjs'),import('./continuum-world-japan-skyline.mjs')
      ]);
      if(!signal.aborted){
        const profile=environment.userData.streetProfile;
        const canal=navigation.plan.district==='osaka';
        south=makeQuarter(meshes,makeWorldPerson,navigation,environment);
        japanSkyline=makeJapanSkyline(canal,profile,navigation.plan.water);
        if(profile)japanSkyline.root.scale.y=profile.height;
        japanDayShade=createJapanDayShade(canal,profile,navigation.plan);
        registerCityGround(navigation.plan,environment,south.root);
      }
    }
  } catch (error) {
    south?.dispose();japanSkyline?.dispose(); japanDayShade?.dispose();
    if(!session){renderer.dispose();canvas.remove();}
    meshes.dispose();
    throw error;
  }
  if (signal.aborted) {
    south?.dispose();japanSkyline?.dispose(); japanDayShade?.dispose();
    if(!session){renderer.dispose();canvas.remove();}
    meshes.dispose();
    return null;
  }
  scene.add(environment);
  if(japanSkyline)scene.add(japanSkyline.root);
  if(japanDayShade)scene.add(japanDayShade.mesh);
  if(south)scene.add(south.root);
  const streetLife=south?makeStreetLife({
    plan:navigation.plan,sidewalkPairs:south.sidewalkPairs,stops:south.stops,
    navigation,physical:meshes.physical,mobile:host.clientWidth<700,
  }):null;
  if(streetLife)scene.add(streetLife.root);
  host.dataset.worldVehicle=south?.vehicleModel||environment.userData.vehicleModel||'';
  host.dataset.worldPlan=navigation.plan?.district||'';
  host.dataset.worldStreets=String(navigation.plan?.roads.length||0);
  host.dataset.worldBuildings=String((navigation.plan?.lots.length||0)+(navigation.plan?.courts.length||0)+(navigation.plan?.blocks.filter(b=>!b.auto).length||0));
  host.dataset.worldDesign=environment.userData.cityDesign||"japan-original";
  host.dataset.worldArchitecture=environment.userData.cityArchitecture||"japan-original";
  host.dataset.worldStreet=environment.userData.streetProgram||"interior";
  const player = makeWorldPerson(meshes),
    animal = makeWorldCompanion(meshes, kind),
    companion = animal.root;
  host.dataset.companion = animal.kind;
  host.dataset.companionLod = "full-body";
  scene.add(player.root, companion);
  player.root.rotation.y = companion.rotation.y = initial.yaw + Math.PI;
  const npcs = (
    indoor
      ? worldLocations.filter((l) => l.id === initial.scene)
      : locationsForScene(initial.scene).filter((l) => !l.interior)
  ).map((location) => {
    const color=({tokyo_station:0x597b89,tokyo_station_hall:0x597b89,tokyo_bookshop:0x7a8b65,tokyo_music:0x896b7c,tokyo_asahi:0x637c86,osaka_takoyaki:0xb89b72,osaka_arcade:0x6b8d89})[location.id]||0xa9997b;
    const actor = makeWorldPerson(meshes, {
      color,
      npc: true,
    });
    actor.color = color;
    actor.root.position.set(location.npc.x, worldFloorHeight(navigation, location.npc), location.npc.z);
    scene.add(actor.root);
    return actor;
  });
  npcs.forEach((actor, i) => {
    actor.variant = i % 2 === 0 ? "resident" : "traveller";
  });
  const pedestrians=indoor?[]:Array.from({length:meshes.physical?4:2},(_,i)=>{
    const actor=makeWorldPerson(meshes,{npc:true,color:[0x6b7280,0xc1b2a0,0x426065,0x907275][i]});
    actor.color=[0x6b7280,0xc1b2a0,0x426065,0x907275][i];actor.variant=i%2?'traveller':'resident';
    scene.add(actor.root);return makeTokyoPedestrian(actor,i,initial.scene,navigation);
  });
  const customers=indoor?Array.from({length:meshes.physical?2:1},(_,i)=>{const actor=makeWorldPerson(meshes,{npc:true,color:i?0x7f8b71:0xb5a189});actor.color=i?0x7f8b71:0xb5a189;actor.variant=i?'resident':'traveller';const routine=customerRoute(actor,i,initial.scene);if(routine)scene.add(actor.root);return routine;}).filter(Boolean):[];
  const life=makeWorldLife(initial.scene,meshes,{localTraffic:!car,quality:options().quality,city:world.city(initial.scene)?.id});scene.add(life.root);
  const shadeActors=streetLife?[player.root,...npcs.map(p=>p.root),
    ...pedestrians.map(p=>p.actor.root),...(south?.actors||[]).map(p=>p.root)]:[];
  const people = upgradeWorldPeople([player, ...npcs,...pedestrians.map(p=>p.actor),...customers.map(c=>c.actor),...(south?.actors||[])], {
    signal,
    physical: meshes.physical,
    fabric: meshes.surface("fabric",3),
    pool: session?.people,
    onStatus: (loaded, total) => {
      host.dataset.peopleLoaded = String(loaded);
      host.dataset.peopleTotal = String(total);
    },
  });
  host.dataset.peopleLoaded = "0";
  host.dataset.peopleTotal = String(1 + npcs.length+pedestrians.length+customers.length+(south?.actors.length||0));
  const marker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.04, 24),
    new THREE.MeshBasicMaterial({ color: 0xf6c66b }),
  );
  const beacon = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.7, 12),
    new THREE.MeshBasicMaterial({ color: 0xf6c66b }),
  );
  scene.add(marker, beacon);
  scene.background = new THREE.Color(0xc6d7e0);
  scene.fog = new THREE.Fog(0xc6d7e0, indoor ? 22 : 94, indoor ? 48 : 282);
  const hemisphere = new THREE.HemisphereLight(0xc9e3f1, 0x686151, 1.5),
    sun = new THREE.DirectionalLight(0xffefce, 3.1);
  sun.position.set(-25, 36, 18);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -42;
  sun.shadow.camera.right = sun.shadow.camera.top = 42;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 100;
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0003;
  sun.shadow.autoUpdate = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.add(hemisphere, sun, sun.target);
  let shadowX=0,shadowZ=0;
  const fill = new THREE.PointLight(0xffe7cb, indoor ? 18 : 0, 22, 1.5);
  fill.position.set(0, indoor && language==="ja" && (convenienceStore || initial.scene==="tokyo_cafe") ? 3.48 : 4, .45);
  fill.visible = indoor;
  if (convenienceStore) { fill.color.set(0xf3f8ff); fill.intensity=22; }
  if(indoor&&environment.userData.cityLight){fill.color.set(environment.userData.cityLight.color);fill.intensity=environment.userData.cityLight.power;}
  scene.add(fill);
  const physical = meshes.physical;
  const air=cityAir(navigation.plan?.district);
  const backdrops = indoor ? null : makeCitySkyBackdrops(meshes,navigation.plan?.district);
  const skyTexture = physical&&!session ? makeWorldSky() : null;
  let reflection = null;
  if(physical&&session)scene.environment=session.environment(makeWorldSky);
  else if (physical) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    reflection = pmrem.fromEquirectangular(skyTexture);
    scene.environment = reflection.texture;
    pmrem.dispose();
  }
  const lamps = [],
    dayShadows = [],
    slidingDoors = [],gates=[];
  scene.traverse((object) => {
    if(object.userData.worldGate)gates.push(object);
    if (object.userData.worldLamp) {
      object.userData.worldLampPosition = object.getWorldPosition(new THREE.Vector3());
      lamps.push(object);
    }
    if (object.userData.hoshiDoorSide) {
      slidingDoors.push(object);
      if(Math.hypot(initial.position.x,6-initial.position.z)<3.8)object.position.x=object.userData.hoshiDoorSide*1.86;
    }
    if (object.userData.worldDayShade) dayShadows.push(object);
  });
  const nightMaterials=tokyoLightingMaterials(environment).concat(south?tokyoLightingMaterials(south.root):[]);
  let lightingKey = "",
    slowSamples = 0;
  let position = { ...initial.position },
    yaw = initial.yaw,
    pitch = indoor ? .2 : .1,
    cameraYaw = initial.yaw, cameraPitch = pitch, followSpeed = 0, joyWeight = 0,
    companionPosition = worldCompanionSpawn(navigation, position);
  let nearHead=false,nearCompanion=false;
  let cameraMode='follow',bodyPitch=.06,followFov=camera.fov;
  const bodyRig=makeBodyRig();
  if (!isWorldWalkable(navigation, companionPosition))
    companionPosition = { ...position };
  let disposed = false,
    accelerator = false,
    active = false,
    contextLost = false,
    frame = 0,
    last = 0,
    lastPaint = 0,
    lastPublish = 0,
    lastPath = 0,
    path = [],
    walkTime = 0,
    draws = 0,
    frameCount = 0,
    frameStart = performance.now(),
    fps = 0,
    renderMs = 0,
    triangles = 0;
  let velocity = {x:0,z:0};
  const keys = new Set(),
    cameraTarget = new THREE.Vector3(),
    easedAim = new THREE.Vector3(),
    cameraCandidate = new THREE.Vector3(),
    desiredCamera = new THREE.Vector3();
  const nearCar=()=>car && canEnterCar(car,position,(a,b)=>clearWorldSegment(navigation,a,b,.18));
  const streetPeople=()=>[...pedestrians.filter(p=>p.actor.root.visible).map(p=>p.actor.root.position),...npcs.map(p=>p.root.position)];
  const trafficPeople=()=>[...streetPeople(),...(streetLife?.hazards()||[])];
  const hazards=()=>[...south.hazards(),...trafficPeople()];
  const parking=()=>car?{parkedCar:{x:car.x,z:car.z,yaw:car.yaw}}:{};
  const exitPoint=()=>dismount(car,p=>isWorldWalkable(navigation,p)&&clearWorldSegment(navigation,car,p),hazards(),clearDrive.onRoad);
  if(car&&hazards().some(p=>containsCar(car,p,p.radius??.65)))Object.assign(car,makeDrive(null,clearDrive,cityBay(language,initial.scene)));
  if(car&&containsCar(car,position)){
    position=exitPoint()||position;
    companionPosition=worldCompanionSpawn(navigation,position);
  }
  const publish = () => {
    host.dataset.worldFrames = String(draws);
    host.dataset.driving=String(!!car?.driving);
    host.dataset.cityLoop=String(!!car);
    if(car)host.dataset.driveSpeed=String(car.speed);
    else delete host.dataset.driveSpeed;
    host.dataset.rendererCreates=String(session?.rendererCreates||1);
    host.dataset.peopleDecodes=String(session?.people.decodes||0);
    host.dataset.scene = initial.scene;
    host.dataset.active = String(active);
    host.dataset.position = JSON.stringify(position);
    host.dataset.yaw = String(yaw);
    host.dataset.heldKeys = String(keys.size);
    host.dataset.pitch = String(cameraMode==='body'?bodyPitch:pitch);
    host.dataset.cameraMode=cameraMode;
    host.dataset.cameraFov=String(camera.fov);
    host.dataset.cameraX=String(camera.position.x);
    host.dataset.cameraZ=String(camera.position.z);
    host.dataset.playerVisible=String(player.root.visible);
    host.dataset.cameraY = String(camera.position.y);
    host.dataset.cameraDistance = String(camera.position.distanceTo(cameraTarget));
    host.dataset.fps = String(fps);
    host.dataset.renderMs = String(renderMs);
    host.dataset.triangles = String(triangles);
    host.dataset.pixelRatio = String(renderer.getPixelRatio());
    host.dataset.drawCalls = String(renderer.info.render.calls);
    host.dataset.materialsPending = String(meshes.pendingTextures);
    host.dataset.photoSurfaces = String(meshes.photoSurfaces);
    const companionScreen = new THREE.Vector3(
      companionPosition.x,
      0.4,
      companionPosition.z,
    ).project(camera);
    host.dataset.companionScreen = JSON.stringify({
      x: companionScreen.x,
      y: companionScreen.y,
    });
    onSnapshot({
      scene: initial.scene,
      position: { ...position },
      yaw,
      interaction: car?.driving?null:worldInteraction(initial.scene, position),
      ...parking(),
      driving: !!car?.driving, canRide: !!nearCar(),
      kmh: car ? Math.round(car.speed*3.6) : 0,
      stopped: !!car?.stopped,
      fps,
      renderMs,
      triangles,
      draws,
      companion: { ...companionPosition },
    });
  };
  const resize = () => {
    if (disposed || contextLost) return;
    const box = host.getBoundingClientRect(),
      quality = options().quality;
    const profile = worldRenderProfile(quality, box.width, devicePixelRatio);
    const ratio = profile.pixelRatio;
    slowSamples = 0;
    host.dataset.visualProfile = profile.id;
    host.dataset.shadowSize = String(profile.shadowSize);
    if (
      sun.shadow.mapSize.x !== profile.shadowSize ||
      sun.castShadow !== !!profile.shadowSize
    ) {
      sun.castShadow = !!profile.shadowSize;
      sun.shadow.mapSize.set(
        profile.shadowSize || 512,
        profile.shadowSize || 512,
      );
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.needsUpdate = true;
    }
    renderer.setPixelRatio(ratio);
    renderer.setSize(Math.max(1, box.width), Math.max(1, box.height), false);
    camera.aspect = box.width / Math.max(1, box.height);
    followFov = indoor ? (box.width < 700 ? 69 : 60) : (box.width < 700 ? 63 : 55);
    camera.fov=cameraMode==='body'?bodyFieldOfView(camera.aspect):followFov;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  const keydown = (event) => {
    if (
      [
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "ShiftLeft",
        "ShiftRight",
      ].includes(event.code)
    ) {
      event.preventDefault();
      keys.add(event.code);
    }
  };
  const keyup = (event) => {
      if (keys.delete(event.code)) publish();
    },
    clear = () => { accelerator=false; keys.clear(); velocity = {x:0,z:0}; if(car)car.speed=0; };
  host.addEventListener("keydown", keydown);
  host.addEventListener("keyup", keyup);
  host.addEventListener("blur", clear, true);
  let dragging = null;
  const pointerdown = (event) => {
    if (event.button !== 0 || dragging || options().talking || car?.driving) return;
    host.focus({ preventScroll: true });
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  };
  const pointermove = (event) => {
    if (!dragging || dragging.id !== event.pointerId) return;
    yaw -= (event.clientX - dragging.x) * 0.006;
    const dy=(event.clientY-dragging.y)*.004;
    if(cameraMode==='body')bodyPitch=Math.max(-1.16,Math.min(1.12,bodyPitch+dy));
    else pitch=Math.max(-.45,Math.min(.85,pitch+dy));
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const pointerup = (event) => {
    if (dragging?.id === event.pointerId) dragging = null;
  };
  canvas.addEventListener("pointerdown", pointerdown);
  canvas.addEventListener("pointermove", pointermove);
  canvas.addEventListener("pointerup", pointerup);
  canvas.addEventListener("pointercancel", pointerup);
  canvas.addEventListener("lostpointercapture", pointerup);
  const lost = (event) => {
    event.preventDefault();
    contextLost = true;
    session?.invalidateEnvironment();
    active = false;
    clear();
    cancelAnimationFrame(frame);
    publish();
    onFailure("context");
  };
  const restored = () => {
    if (!disposed) onFailure("restore");
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  let lampX=Infinity,lampZ=Infinity,lampsActive=false;
  const rankedLamps=lamps.slice();
  const update = (dt, now, paint = true) => {
    const settings = options(),
      reduced =
        settings.reduced ||
        matchMedia("(prefers-reduced-motion: reduce)").matches;
    const controls = settings.talking?{x:0,z:0,run:false}:input(),
      vector = {
        x:
          controls.x +
          Number(keys.has("KeyD") || keys.has("ArrowRight")) -
          Number(keys.has("KeyA") || keys.has("ArrowLeft")),
        z:
          controls.z +
          Number(keys.has("KeyS") || keys.has("ArrowDown")) -
          Number(keys.has("KeyW") || keys.has("ArrowUp")),
      };
    let travel=0;
    const before=position;
    if(car?.driving){
      vector.accelerate=!settings.talking && (accelerator || keys.has("ShiftLeft") || keys.has("ShiftRight"));
      travel=advanceDrive(car,vector,dt,hazards(),clearDrive);
      position={x:car.x,z:car.z};yaw=car.yaw;companionPosition={...position};
    } else {
      const requested = movementVector(
        settings.talking?{x:0,z:0}:vector,
        cameraYaw,
        1 / 10,
        controls.run || keys.has("ShiftLeft") || keys.has("ShiftRight"),
      );
    if(settings.talking)velocity={x:0,z:0};
    velocity = worldVelocity(velocity, {x:requested.x*10,z:requested.z*10}, dt);
    const delta = {x:velocity.x*dt,z:velocity.z*dt};
    const candidate=moveWorldActor(navigation,position,delta);
    if(!car||(!containsCar(car,candidate,.35)&&!south.hazards().some(v=>v.vehicle&&containsCar(v,candidate,.45))))position=candidate;
    }
    const speed =
      Math.hypot(position.x - before.x, position.z - before.z) /
      Math.max(0.001, dt);
    walkTime += dt;
    player.root.position.set(position.x, worldFloorHeight(navigation, position), position.z);
    if (speed > 0.05) {
      const target = Math.atan2(position.x - before.x, position.z - before.z),
        difference = Math.atan2(
          Math.sin(target - player.root.rotation.y),
          Math.cos(target - player.root.rotation.y),
        );
      player.root.rotation.y += difference * (1-Math.exp(-dt/.085));
    }
    player.animate(walkTime, speed, reduced, car?.driving ? null : soleSupport(position));
    const openStoreDoor=Math.hypot(position.x,6-position.z)<3.8;
    for(const door of slidingDoors) {
      const target=door.userData.hoshiDoorSide*(openStoreDoor?1.86:.62);
      door.position.x+=(target-door.position.x)*(reduced?1:1-Math.exp(-dt*8));
    }
    for(const gate of gates){const data=gate.userData.worldGate,open=Math.hypot(position.x-4.8,position.z+7.1)<2.5,target=data.home-data.side*(open?.5:0);gate.position.x+=(target-gate.position.x)*(reduced?1:1-Math.exp(-dt*8));}
    const distance = Math.hypot(
      position.x - companionPosition.x,
      position.z - companionPosition.z,
    );
    const desiredFollow=Math.min(distance>4?5.5:3.7,Math.max(0,(distance-1.15)*2.6));
    followSpeed+=(desiredFollow-followSpeed)*(1-Math.exp(-dt/.18));
    if (distance > 1.15) {
      const target = { x: position.x, z: position.z };
      if (now - lastPath > 650) {
        path = worldPath(navigation, companionPosition, target);
        lastPath = now;
      }
      const next = clearWorldSegment(navigation, companionPosition, target)
        ? target
        : path[0];
      if (next) {
        const dx = next.x - companionPosition.x,
          dz = next.z - companionPosition.z,
          length = Math.hypot(dx, dz),
          step = Math.min(length, Math.max(0,distance-1.1), dt * followSpeed);
        companionPosition = moveWorldActor(navigation, companionPosition, {
          x: (dx / Math.max(0.001, length)) * step,
          z: (dz / Math.max(0.001, length)) * step,
        });
        if (length < 0.3) path.shift();
        const targetAngle = Math.atan2(dx, dz),
          turn = Math.atan2(
            Math.sin(targetAngle - companion.rotation.y),
            Math.cos(targetAngle - companion.rotation.y),
          );
        companion.rotation.y += turn * (1-Math.exp(-dt/.13));
      }
    }
    companion.position.set(
      companionPosition.x,
      worldFloorHeight(navigation, companionPosition),
      companionPosition.z,
    );
    const previousCompanion =
      animal.root.userData.previousPosition || companionPosition;
    const companionSpeed =
      Math.hypot(
        companionPosition.x - previousCompanion.x,
        companionPosition.z - previousCompanion.z,
      ) / Math.max(0.001, dt);
    animal.root.userData.previousPosition = { ...companionPosition };
    const celebrating=!reduced&&(settings.celebrateUntil||0)>Date.now();
    joyWeight+=((celebrating?1:0)-joyWeight)*(1-Math.exp(-dt/.16));
    if(reduced)joyWeight=0;
    companion.position.y+=Math.sin(walkTime*7)**2*.1*joyWeight;
    companion.rotation.z=Math.sin(walkTime*7)*.04*joyWeight;
    animal.animate(
      walkTime,
      companionSpeed,
      reduced,
      Math.atan2(
        position.x - companionPosition.x,
        position.z - companionPosition.z,
      ) - companion.rotation.y,
    );
    const localHour=worldHour(language,initial.scene);
    const hourForCrowd=settings.time==='night'?22:settings.time==='day'?15:localHour;
    const quietHours=hourForCrowd<6||hourForCrowd>=19;
    const vehicles=south?.hazards().filter(p=>p.vehicle)||[];
    pedestrians.forEach((pedestrian,i)=>{
      const root=pedestrian.actor.root;
      const occupied=car&&!root.visible&&(containsCar(car,root.position,.75)||vehicles.some(v=>containsCar(v,root.position,.8)));
      root.visible=!occupied&&(!quietHours||i<Math.max(1,Math.ceil(pedestrians.length/2)));
      if(root.visible)pedestrian.update(dt,walkTime,reduced,[position,companionPosition],car,vehicles);
    });
    environment.userData.updateWorldCity?.(dt,walkTime,reduced);
    environment.userData.updateWorldDistrict?.(dt,walkTime,reduced);
    customers.forEach(c=>c.update(dt,walkTime,reduced,[position,companionPosition]));
    life.update(dt,walkTime,{...settings,localHour,reduced,fps,position,companion:companionPosition});
    const wet=life.root.userData.weather==='rain';
    if(south){
      const nearby=trafficPeople();
      if(!car?.driving)nearby.push(companionPosition);
      south.update(dt,walkTime,reduced,car,position,wet,quietHours,travel,nearby);
    }
    meshes.updateWeather(dt,reduced,wet,quietHours,position,vehicles,car);
    host.dataset.weather=life.root.userData.weather;host.dataset.customers=String(customers.length);host.dataset.traffic=String(south?south.count:life.root.userData.traffic);
    for (const [npcIndex,npc] of npcs.entries()) {
      if(settings.talking&&Math.hypot(npc.root.position.x-settings.talking.x,npc.root.position.z-settings.talking.z)<.1){
        const target=Math.atan2(position.x-npc.root.position.x,position.z-npc.root.position.z);
        const delta=Math.atan2(Math.sin(target-npc.root.rotation.y),Math.cos(target-npc.root.rotation.y));
        npc.root.rotation.y+=delta*(reduced?1:1-Math.exp(-dt*8));
      }
      npc.animate(walkTime+npcIndex*2.3,0,reduced,soleSupport(npc.root.position));
      animateWorldStaff(npc,walkTime,indoor&&!settings.talking,reduced);
    }
    const turn=Math.atan2(Math.sin(yaw-cameraYaw),Math.cos(yaw-cameraYaw));
    cameraYaw+=turn*(reduced?1:1-Math.exp(-dt/.07));
    const mode=worldCameraMode(settings,car?.driving);
    const body=mode==='body',changeLens=body!==(cameraMode==='body');
    if(changeLens){
      bodyRig.reset();
      nearHead=nearCompanion=false;
      camera.fov=body?bodyFieldOfView(camera.aspect):followFov;
      camera.updateProjectionMatrix();
    }
    cameraMode=mode;
    const vertical=body?bodyPitch:pitch;
    cameraPitch+=(vertical-cameraPitch)*(reduced||changeLens?1:1-Math.exp(-dt/.07));
    const night=quietHours;
    if(south){
      const nearAsahi=position.z<174;
      // The legacy scene is behind the learner as they head to the south side.
      // Keep it when looking back; avoid drawing its many pooled skinned rigs.
      const originalVisible=nearAsahi&&(position.z<69||Math.cos(cameraYaw)>-.36);
      // The river and skyline must not blink out when looking past the
      // original room boundary. Background scenery can extend the full map.
      environment.visible=true;
      for(const actor of npcs)actor.root.visible=originalVisible;
      for(const pedestrian of pedestrians)if(!originalVisible)pedestrian.actor.root.visible=false;
    }
    const sky = indoor ? 0xb4b4ab : night ? 0x172638 : 0xc6d7e0;
    if (backdrops) scene.background = night ? backdrops.night : backdrops.day;
    else scene.background.set(sky);
    scene.fog.color.set(japanSkyline&&!night?air.horizon:sky);
    const japanDay=!!japanDayShade&&!night;
    scene.environmentIntensity = night && !indoor ? 0.15 : indoor ? (convenienceStore ? .65 : .4) : japanDay ? .61 : .7;
    hemisphere.intensity = night && !indoor ? 0.95 : indoor ? (convenienceStore ? 1.9 : 1.35) : japanDay ? (physical?1.25:1.93) : 1.2;
    if(japanDayShade)japanDayShade.mesh.material.opacity=(sun.castShadow ? .66 : 1)*(wet ? .65 : 1);
    sun.intensity = night && !indoor ? 0.25 : indoor ? (convenienceStore ? 1.1 : 1.6) : japanDay ? (physical?3.12:2.9) : 3.1;
    sun.color.set(night && !indoor ? 0xb9cfff : japanDay ? air.sun : 0xffefce);
    renderer.toneMappingExposure =
      night && !indoor ? 1.2 : indoor ? 1.05 : physical ? .99 : 1.04;
    if (lightingKey !== String(night)) {
      lightingKey = String(night);
      if (japanDayShade) {
        sun.position.y = night ? 36 : osaka && language==="ja" ? 27 : 23;
        hemisphere.color.set(night ? 0xc9e3f1 : air.fill);
        hemisphere.groundColor.set(night ? 0x686151 : air.ground);
      }
      setTokyoNight(nightMaterials,night);
      sun.shadow.needsUpdate = true;
      lamps.forEach((lamp) => {
        lamp.intensity = night ? (lamp.userData.worldLampIntensity ?? 65) : 0;
        lamp.distance = lamp.userData.worldLampDistance ?? 19;
      });
      dayShadows.forEach((shadow) => (shadow.visible = !night));
    }
    updateTokyoNeon(nightMaterials,walkTime,night,reduced);
    // Follow the active quarter with one bounded shadow map. Reuse it
    // between ten-metre cells instead of baking the entire city per frame.
    if(!indoor&&sun.castShadow&&!night){
      const sx=Math.round(position.x/10)*10,sz=Math.round(position.z/10)*10;
      if(sx!==shadowX||sz!==shadowZ){
        shadowX=sx;shadowZ=sz;
        sun.position.x=sx-25;sun.position.z=sz+18;
        sun.target.position.set(sx,0,sz);
        sun.target.updateMatrixWorld(true);sun.shadow.needsUpdate=true;
      }
    }
    // Re-rank only after movement. Fade the outermost lamps near the
    // selection boundary so a change of neighbours doesn't flash the road.
    if(lamps.length && (night!==lampsActive || (night &&
        (position.x-lampX)**2+(position.z-lampZ)**2>.0625) || lampX===Infinity)){
      lampX=position.x;lampZ=position.z;lampsActive=night;
      for(const lamp of lamps){
        const point=lamp.userData.worldLampPosition;
        lamp.userData.distanceSquared=(point.x-lampX)**2+(point.z-lampZ)**2;
      }
      rankedLamps.sort((a,b)=>a.userData.distanceSquared-b.userData.distanceSquared);
      const cutoff=Math.sqrt(rankedLamps[3]?.userData.distanceSquared??Infinity);
      for(const [i,lamp] of rankedLamps.entries()){
        lamp.visible=night&&i<3;
        if(lamp.visible){
          const weight=THREE.MathUtils.smoothstep(cutoff-Math.sqrt(lamp.userData.distanceSquared),0,2);
          lamp.intensity=(lamp.userData.worldLampIntensity??65)*weight;
        }
      }
    }
    const destination = worldDestinationPoint(settings.destination);
    marker.visible = beacon.visible = !indoor && !!destination;
    if (destination) {
      const ground=worldFloorHeight(navigation,destination);
      marker.position.set(destination.x, ground+.11, destination.z);
      beacon.position.set(
        destination.x,
        ground + 2.8 + (reduced ? 0 : Math.sin(walkTime * 2) * 0.12),
        destination.z,
      );
    }
    const footHeight=worldFloorHeight(navigation,position),talking=settings.talking;
    host.dataset.conversationCamera=String(!!talking);
    if(body){
      // A direct cut avoids sweeping the near plane through hair/backpack.
      // Only the render pose changes: movement, collision and actions stay on
      // the existing player point. Dialogue still owns its fixed camera.
      bodyRig.pose(camera.position,cameraTarget,position,footHeight,cameraYaw,cameraPitch,speed,dt,reduced);
      easedAim.copy(cameraTarget);
      player.root.visible=false;
      nearCompanion=Math.hypot(position.x-companionPosition.x,position.z-companionPosition.z)<(nearCompanion?.83:.68);
      companion.visible=!nearCompanion;
    }else{
      // Lift the look target for upward views while keeping the camera above paving.
      const lookLift=Math.max(0,.05-cameraPitch)*(indoor?5.8:4.6);
      cameraTarget.set(position.x,footHeight+1.25+lookLift,position.z);
      const distanceCamera = car?.driving ? 7.55 : indoor ? 5.8 : 4.6;
      if(car?.driving)cameraTarget.y=footHeight+1.42;
      desiredCamera.set(
        position.x + Math.sin(cameraYaw) * distanceCamera,
        footHeight+(car?.driving?3.86:1.25+Math.sin(Math.max(.05,cameraPitch))*distanceCamera),
        position.z + Math.cos(cameraYaw) * distanceCamera,
      );
      // Detailed rooms have a ceiling. Keep the boom inside even at maximum tilt.
      if (indoor) desiredCamera.y = Math.min(3.35, desiredCamera.y);
      // Shorten the camera boom before it crosses a wall, then keep it in the walkable volume.
      const arm=worldCameraBoom(navigation,cameraTarget,desiredCamera,.18);
      desiredCamera.set(arm.x,indoor?Math.min(3.35,arm.y):arm.y,arm.z);
      if(talking){
        const npcPoint={x:talking.x,z:talking.z};
        const dx=position.x-npcPoint.x,dz=position.z-npcPoint.z,length=Math.max(.01,Math.hypot(dx,dz));
        cameraTarget.set(npcPoint.x,worldFloorHeight(navigation,npcPoint)+(camera.aspect>1.5?1.85:1.3),npcPoint.z);
        // Stay on the learner's side of the counter and inside the room.
        const candidate={x:position.x+dx/length*.35,z:position.z+dz/length*.35};
        const safe=clearWorldCameraSegment(navigation,position,candidate,.18)?candidate:position;
        desiredCamera.set(safe.x,worldFloorHeight(navigation,position)+1.65,safe.z);
        player.root.visible=false;marker.visible=beacon.visible=false;
      }else player.root.visible=!car?.driving;
      companion.visible=!car?.driving;
      if(!reduced&&draws>0&&!changeLens){
        const candidate=cameraCandidate.copy(camera.position).lerp(desiredCamera,1-Math.exp(-dt/(talking ? .1 : .055)));
        // Damping must never drag the boom through a wall after a sharp turn.
        if(clearWorldCameraSegment(navigation,position,candidate,.18))camera.position.copy(candidate);
        else camera.position.copy(desiredCamera);
      }else camera.position.copy(desiredCamera);
      if(reduced||!draws||changeLens)easedAim.copy(cameraTarget);
      else easedAim.lerp(cameraTarget,1-Math.exp(-dt/(talking ? .095:.045)));
      if(south&&!talking){
        // Apply the hard limit *after* damping. Moving vehicles leave the path
        // naturally, and the regular camera smoothing eases the arm back out.
        const fraction=clearCameraFraction(cameraTarget,camera.position,south.hazards(),car);
        if(fraction<1){
          camera.position.lerp(cameraTarget,1-fraction);
          easedAim.copy(cameraTarget);
        }
        // A closed boom against a quay, rail or wall can cut into the avatar.
        // Hysteresis avoids the backpack flashing at the transition to eye view.
        const close=(p,d)=>Math.hypot(camera.position.x-p.x,camera.position.z-p.z)<d;
        nearHead=close(position,nearHead?1.15:.96);
        nearCompanion=close(companionPosition,nearCompanion?.83:.68);
        player.root.visible=!car?.driving&&!nearHead;
        companion.visible=!car?.driving&&!nearCompanion;
      }
    }
    camera.lookAt(easedAim);
    const locals=streetLife?streetPeople():null,traffic=south?.hazards();
    if(streetLife){
      streetLife.update(dt,walkTime,{position,companion:companionPosition,car,
        people:locals,vehicles:traffic,
        hour:hourForCrowd,wet,reduced,camera,paint,casters:shadeActors});
      host.dataset.streetLife=streetLife.report();
    }
    if(!paint)return;
    if(active&&onSoundFrame&&settings.sound&&settings.volume>0&&now-lastSound>=90){
      lastSound=now;
      onSoundFrame(citySoundField({
        city:soundCity,scene:initial.scene,plan:navigation.plan,locations:worldLocations,
        position,yaw:cameraYaw,wet,hour:hourForCrowd,time:walkTime,reduced,speed,car,
        traffic,residents:streetLife?.hazards(),people:locals||[...customers,...npcs].map(p=>(p.actor||p).root.position),
      }));
    }
    const started = performance.now();
    renderer.render(scene, camera);
    renderMs = performance.now() - started;
    triangles = renderer.info.render.triangles;
    draws++;
    frameCount++;
    if (now - frameStart >= 1000) {
      fps = (frameCount * 1000) / (now - frameStart);
      slowSamples = fps < 22 ? slowSamples + 1 : 0;
      if (settings.quality === "auto" && slowSamples >= 2) {
        const nextRatio = reducedWorldPixelRatio(renderer.getPixelRatio(), fps);
        if (nextRatio !== renderer.getPixelRatio()) {
          renderer.setPixelRatio(nextRatio);
          renderer.setSize(
            Math.max(1, host.clientWidth),
            Math.max(1, host.clientHeight),
            false,
          );
        }
        slowSamples = 0;
      }
      frameCount = 0;
      frameStart = now;
    }
    if (now - lastPublish > 140) {
      lastPublish = now;
      publish();
    }
  };
  const tick = (now) => {
    frame = 0;
    if (disposed || !active || contextLost) return;
    const interval = options().quality === "low" ? 1000 / 30 : 1000 / 60;
    if (now - lastPaint >= interval-.4) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const elapsed=now-lastPaint;
      lastPaint = elapsed<interval?now:now-(elapsed%interval);
      update(dt, now);
    }
    frame = requestAnimationFrame(tick);
  };
  const instance = {
    setActive(value) {
      if (disposed || contextLost || active === value) return;
      active = value;
      clear();
      dragging = null;
      cancelAnimationFrame(frame);
      frame = 0;
      last = performance.now();
      lastPaint = 0;
      frameStart = last;
      frameCount = 0;
      publish();
      if (active) frame = requestAnimationFrame(tick);
    },
    refresh: resize,
    captureFrame(){
      if(disposed||contextLost)return null;
      try{
        renderer.render(scene,camera);
        const preview=document.createElement('canvas'),scale=Math.min(1,1600/canvas.width,1000/canvas.height);
        preview.width=Math.max(1,Math.round(canvas.width*scale));preview.height=Math.max(1,Math.round(canvas.height*scale));
        preview.className='cw-transition-frame';preview.setAttribute('aria-hidden','true');
        const context=preview.getContext('2d');if(!context)return null;
        context.drawImage(canvas,0,0,preview.width,preview.height);return preview;
      }catch{return null;}
    },
    setAccelerator(held) {
      accelerator = !!(held && car?.driving && active && !disposed && !contextLost && !options().talking);
    },
    toggleDrive(){
      if(!car||!active||disposed||contextLost||options().talking)return false;
      if(car.driving){
        if(Math.abs(car.speed)>.08){clear();publish();return false;}
        const point=exitPoint();
        if(!point)return false;
        position=point;car.driving=false;pitch=.1;
        companionPosition=worldCompanionSpawn(navigation,position);
      } else {
        if(!nearCar())return false;
        car.driving=true;position={x:car.x,z:car.z};yaw=car.yaw;pitch=.34;
        companionPosition={...position};
      }
      car.stopped=false;cameraYaw=yaw;cameraPitch=pitch;path=[];lastPath=0;
      dragging=null;clear();publish();return true;
    },
    getState: () => ({ scene: initial.scene, position: car?.driving?(exitPoint()||{...position}):{ ...position }, yaw, ...parking() }),
    dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      clear();
      host.removeEventListener("keydown", keydown);
      host.removeEventListener("keyup", keyup);
      host.removeEventListener("blur", clear, true);
      canvas.removeEventListener("pointerdown", pointerdown);
      canvas.removeEventListener("pointermove", pointermove);
      canvas.removeEventListener("pointerup", pointerup);
      canvas.removeEventListener("pointercancel", pointerup);
      canvas.removeEventListener("lostpointercapture", pointerup);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      reflection?.dispose();
      skyTexture?.dispose();
      sun.shadow.dispose();
      people.dispose();
      life.dispose();
      streetLife?.dispose();
      south?.dispose();
      japanSkyline?.dispose(); japanDayShade?.dispose();
      meshes.dispose();
      scene.clear();
      marker.geometry.dispose();
      marker.material.dispose();
      beacon.geometry.dispose();
      beacon.material.dispose();
      if(!session){renderer.dispose();renderer.forceContextLoss();canvas.remove();}
      host.dataset.active = "false";
    },
  };
  try {
    if(session&&(indoor||session.people.warmReady)&&!signal.aborted){
      // Cached rigs normally resolve immediately; offline art never holds a door.
      let timer;await Promise.race([people.ready,new Promise(resolve=>{timer=setTimeout(resolve,700);})]);clearTimeout(timer);
    }
    if(signal.aborted){instance.dispose();return null;}
    update(0,performance.now(),false);
    // Three compiles hidden meshes too. Exclude hidden fallback bodies from
    // preparation without removing their recoverable geometry or changing the
    // material registry. Restore synchronously before any async work can run.
    const hidden=[];
    scene.traverse(object=>{
      if(!object.isMesh||!object.material)return;
      let visible=true;for(let parent=object;parent;parent=parent.parent)if(!parent.visible){visible=false;break;}
      if(!visible){hidden.push([object,object.material]);object.material=null;}
    });
    let prepared;
    try{prepared=renderer.compileAsync(scene,camera);}finally{for(const [object,material]of hidden)object.material=material;}
    await prepared;
    if(signal.aborted){instance.dispose();return null;}
    update(0,performance.now());host.dataset.mountMs=String(performance.now()-mountStarted);
    return instance;
  } catch(error){instance.dispose();throw error;}
}
