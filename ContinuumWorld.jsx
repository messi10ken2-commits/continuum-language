import {worldObjective} from "./continuum-world-objective.mjs";
import {lotCorners} from './continuum-world-parcels.mjs';
import {hasCityDrive} from './continuum-world-drive.mjs';
import {worldCatalog} from './continuum-world-catalog.mjs';
import {worldRequestFor} from './continuum-world-request.mjs';
import {worldRailRoutes} from './continuum-world-transit.mjs';
import {worldStock,worldEvents,worldBrowsePoint} from './continuum-world-experience.mjs';
import {worldRequest} from './continuum-world-request.mjs';
import React, { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Settings, CarFront, DoorOpen, MessageCircle, LogOut, Scan, Target, MapPin, ChevronRight, Volume2, VolumeX } from "lucide-react";
import { interfaceLanguage, t } from "./interface-runtime.mjs";
import { isAppHidden } from "./native-platform.mjs";
import { idleWorldStick, worldStickAt } from "./continuum-world-stick.mjs";
import {
  restoreWorldState,
  worldNavigation,
  worldScenes,
  worldDistricts,
  worldLocations,
  worldStorageKey,
  worldInteraction as worldInteractionBase,
  worldDestinationPoint,
  isOutdoorScene,
  districtForScene,
  outdoorForLocation,
} from "./continuum-world-model.mjs";
import { createWorldAmbience } from "./continuum-world-audio.mjs";
import { callCompanionKind } from "./companion-call-models.mjs";
import "./continuum-world.css";

const WorldConversation=lazy(()=>import('./WorldConversation.jsx'));
const WorldConversationSettings=lazy(()=>import('./WorldConversationSettings.jsx'));
const WorldActivities=lazy(()=>import('./WorldActivities.jsx'));
const WorldRailJourney=lazy(()=>import('./WorldRailJourney.jsx'));
const WorldProgress=lazy(()=>import('./WorldProgress.jsx'));
function WorldStick({ input, onFocus, active }) {
  const [offset, setOffset] = useState(idleWorldStick),
    pointer = useRef(null),
    stick = useRef(null),
    knob = useRef(null);
  const reset = useCallback(() => {
    const id = pointer.current;
    pointer.current = null;
    input.current = idleWorldStick;
    if (id !== null && stick.current?.hasPointerCapture(id)) {
      stick.current.releasePointerCapture(id);
    }
  }, [input]);
  const stop = useCallback(() => {
    reset();
    setOffset(idleWorldStick);
  }, [reset]);
  const end = (event) => {
    if (pointer.current === event.pointerId) stop();
  };
  const update = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const travel = (event.currentTarget.clientWidth - knob.current.offsetWidth) / 2;
    const value = worldStickAt(
      event.clientX - box.left - box.width / 2,
      event.clientY - box.top - box.height / 2,
      travel,
      input.current.run,
    );
    input.current = value;
    setOffset(value);
  };
  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);
  useEffect(() => {
    const visibility = () => { if (isAppHidden()) stop(); };
    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("continuum-native-visibility", visibility);
    return () => {
      window.removeEventListener("blur", stop);
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("continuum-native-visibility", visibility);
      reset();
    };
  }, [stop, reset]);
  return (
    <div
      ref={stick}
      className="cw-stick"
      role="group"
      aria-label={t("Move")}
      aria-describedby="cw-controls"
      data-running={offset.run}
      onPointerDown={(event) => {
        if (!active || isAppHidden() || event.button !== 0 || pointer.current !== null) return;
        event.preventDefault();
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        onFocus();
        update(event);
      }}
      onPointerMove={(event) => {
        if (!active || isAppHidden()) return;
        if (pointer.current === event.pointerId) update(event);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span ref={knob} aria-hidden="true" style={{ transform: `translate(${offset.dx}px, ${offset.dz}px)` }} />
    </div>
  );
}
function DrivePedal({ engine, host, label, disabled }) {
  const owner = useRef(null);
  const release = useCallback((event) => {
    if (event?.pointerId != null && owner.current !== event.pointerId) return;
    owner.current = null;
    engine.current?.setAccelerator(false);
  }, [engine]);
  useEffect(() => {
    if (disabled) release();
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("blur", release);
      release();
    };
  }, [disabled, release]);
  return <button type="button" className="cw-accelerator" disabled={disabled}
    aria-keyshortcuts="Shift" onContextMenu={event => event.preventDefault()}
    onPointerDown={event => {
      if (event.button !== 0 || owner.current !== null || isAppHidden()) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      owner.current = event.pointerId;
      host.current?.focus({preventScroll:true});
      engine.current?.setAccelerator(true);
    }}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
    onKeyDown={event => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) engine.current?.setAccelerator(true);
      }
    }}
    onKeyUp={event => { if (event.key === " " || event.key === "Enter") release(); }}
    onBlur={() => release()}>
    {label}<kbd aria-hidden="true">{t("Shift key")}</kbd>
  </button>;
}
function WorldMinimap({ snapshot, language }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!snapshot || !ref.current) return;
    const ctx = ref.current.getContext("2d"),
      navigation=worldNavigation(language,snapshot.scene),
      map=typeof navigation==='string'?worldScenes[snapshot.scene]:navigation,
      bounds = map.bounds,
      w = 144,
      h = 144;
    const px = (x) => ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * w,
      pz = (z) => ((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * h;
    ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle = "#ede1ca";
    ctx.fillRect(0, 0, w, h);
    const polygon=o=>{
      ctx.beginPath();
      for(const [i,p] of lotCorners(o).entries()){
        if(i===0)ctx.moveTo(px(p.x),pz(p.z));else ctx.lineTo(px(p.x),pz(p.z));
      }
      ctx.closePath();ctx.fill();
    };
    if(map.plan){
      const plan=map.plan;
      ctx.fillStyle='#6097aa';
      if(plan.district==='osaka')polygon({x:0,z:0,width:8,depth:50});
      for(const river of plan.water)polygon(river);
      ctx.fillStyle='#f6edcf';
      for(const deck of plan.bridges)polygon(deck);
      // The legacy doorstep/station court is retained; beyond it the map
      // follows the same polylines as traffic, kerbs and collision tests.
      ctx.save();
      ctx.translate(px(0),pz(0));ctx.scale(w/(bounds.maxX-bounds.minX),h/(bounds.maxZ-bounds.minZ));
      ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#879598';
      for(const r of [...plan.arrivalWays,...plan.roads]){
        ctx.strokeStyle=r.pedestrian?'#eadfbd':'#879598';
        ctx.lineWidth=r.width;ctx.beginPath();
        for(const [i,[x,z]] of r.points.entries()){if(i===0)ctx.moveTo(x,z);else ctx.lineTo(x,z);}
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = "#7f9691";
    for (const o of map.obstacles) {
      if(o.edge||o.kind==='tree'||o.kind==='light')continue;
      if (o.type === "ellipse") {
        ctx.beginPath();
        ctx.ellipse(px(o.x), pz(o.z), o.rx/(bounds.maxX-bounds.minX)*w, o.rz/(bounds.maxZ-bounds.minZ)*h, 0, 0, Math.PI*2);
        ctx.fill();
      }else if(!map.plan||map.plan.district!=='osaka'||o.x!==0||Math.abs(o.z)!==14.5)polygon(o);
    }
    if(snapshot.parkedCar&&!snapshot.driving){
      ctx.fillStyle='#a12434';
      ctx.fillRect(px(snapshot.parkedCar.x)-3,pz(snapshot.parkedCar.z)-3,6,6);
    }
    if (isOutdoorScene(snapshot.scene))
      for (const location of worldCatalog(language).locations.filter(l=>(l.district||'tokyo')===districtForScene(snapshot.scene))) {
        ctx.fillStyle =
          location.id === snapshot.destination ? "#bd5b39" : "#36675b";
        const point = worldDestinationPoint(location.id);
        ctx.beginPath();
        ctx.arc(px(point.x), pz(point.z), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    if(snapshot.driving){
      ctx.fillStyle='#983b2b';ctx.save();ctx.translate(px(snapshot.position.x),pz(snapshot.position.z));
      ctx.rotate(-snapshot.yaw);ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(5,2);ctx.lineTo(-5,2);ctx.closePath();ctx.fill();ctx.restore();
    }
    ctx.fillStyle = "#c26c28";
    ctx.beginPath();
    ctx.arc(
      px(snapshot.position.x),
      pz(snapshot.position.z),
      5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }, [snapshot,language]);
  return (
    <canvas
      ref={ref}
      width={288}
      height={288}
      className="cw-minimap"
      role="img"
      aria-label={t("World minimap")}
    />
  );
}
export default function ContinuumWorld({ user, onBack, language='ja' }) {
  const displayLocale = interfaceLanguage();
  const speedFormat = useMemo(() => new Intl.NumberFormat(displayLocale, {style:'unit',unit:'kilometer-per-hour',maximumFractionDigits:0}), [displayLocale]);
  const world=worldCatalog(language),worldLocations=world.locations,worldDistricts=world.districts,worldRailRoutes=world.routes,worldStock=world.stock,worldEvents=world.events,worldRequest=worldRequestFor(language),locationsForScene=id=>worldLocations.filter(p=>(p.district||'tokyo')===districtForScene(id));
  const worldInteraction=(scene,position)=>{const i=worldInteractionBase(scene,position);return i?.location?{...i,location:worldLocations.find(p=>p.id===i.location.id)}:i;};
  const storageKey = worldStorageKey(user.id,language),
    initial = useRef(null);
  if (!initial.current) {
    try {
      initial.current = restoreWorldState(
        JSON.parse(localStorage.getItem(storageKey)),language,
      );
    } catch {
      initial.current = restoreWorldState();
    }
  }
  const [settings, setSettings] = useState(initial.current),
    // Session-only so a new visit always opens with the original view. Keep
    // the choice through interiors, travel, List and WebGL context recovery.
    [bodyCamera,setBodyCamera]=useState(false),
    [snapshot, setSnapshot] = useState(initial.current),
    [panel, setPanel] = useState(""),
    [list, setList] = useState(false),
    [retry, setRetry] = useState(0),
    [ready, setReady] = useState(false),
    [failure, setFailure] = useState(""),
    [travelError,setTravelError]=useState(""),
    [boarding,setBoarding]=useState(false),
    [railTrip,setRailTrip]=useState(null),[railSpeaking,setRailSpeaking]=useState(false),
    [storageFailed, setStorageFailed] = useState(false),
    [dialogue, setDialogue] = useState(null),
    [kind, setKind] = useState("bird"),
    [companionReady,setCompanionReady]=useState(false),
    [destination, setDestination] = useState(()=>districtForScene(initial.current.scene)==='osaka'?'osaka_takoyaki':'tokyo_cafe'),
    [worldProfile,setWorldProfile]=useState(null),
    [profileError,setProfileError]=useState(''),
    [chosenMission,setChosenMission]=useState(null);
  const previousWorldXP=useRef(null),pendingJoy=useRef(false),joyUntil=useRef(0);
  const acceptWorldProfile=useCallback(p=>{if(previousWorldXP.current!==null&&p.xp>previousWorldXP.current)pendingJoy.current=true;previousWorldXP.current=p.xp;setWorldProfile(p);},[]);
  useEffect(()=>{const c=new AbortController();const load=()=>worldRequest("/profile",null,"GET",c.signal).then(p=>{setProfileError('');acceptWorldProfile(p)}).catch(e=>{if(e.name!=='AbortError')setProfileError(e.message)});load();window.addEventListener("continuum-membership-changed",load);window.addEventListener("focus",load);return()=>{c.abort();window.removeEventListener("continuum-membership-changed",load);window.removeEventListener("focus",load);};},[user.id,language]);
  useEffect(()=>{if(worldProfile?.enabled&&!worldProfile.settings?.onboarded)setPanel('welcome');},[worldProfile?.enabled,worldProfile?.settings?.onboarded]);
  const root = useRef(null),
    host = useRef(null),
    engine = useRef(null),
    last = useRef(initial.current),
    pendingTransition = useRef(null),
    input = useRef(idleWorldStick),
    options = useRef(settings),
    ambience = useRef(null),
    focused = useRef(document.hasFocus()),
    panelRef = useRef(null),
    returnFocus = useRef(null),
    resources=useRef(null),creation=useRef(Promise.resolve()),transitionFrame=useRef(null),transitionTimer=useRef(null);
  options.current = { ...settings,bodyCamera,language, celebrateUntil:joyUntil.current, destination, talking: worldProfile?.enabled ? dialogue : null };
  useEffect(() => {
    // Keep the fullscreen exploration's keyboard and screen-reader focus in its UI.
    const previous = [];
    for (
      let element = root.current;
      element?.parentElement && element !== document.body;
      element = element.parentElement
    ) {
      for (const sibling of element.parentElement.children) {
        if (sibling !== element && sibling instanceof HTMLElement) {
          previous.push([sibling, sibling.inert]);
          sibling.inert = true;
        }
      }
    }
    root.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      for (const [element, inert] of previous) element.inert = inert;
    };
  }, []);
  const save = useCallback(() => {
    const current =
      pendingTransition.current || engine.current?.getState() || last.current;
    last.current = current;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(restoreWorldState({ ...options.current, ...current },language)),
      );
      return true;
    } catch {
      return false;
    }
  }, [storageKey]);
  useEffect(()=>{void import('./continuum-world-engine.mjs').then(module=>module.preloadWorldScene(language,settings.scene)).catch(()=>{});},[language,settings.scene]);
  useEffect(() => {
    const controller = new AbortController();let live=true;
    const timeout=setTimeout(()=>{if(live)setCompanionReady(true);},2200);
    fetch("/api/adventure?language=ja", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((value) => {
        if (live&&value?.companion) setKind(callCompanionKind(value.companion));
      })
      .catch(() => {})
      .finally(()=>{clearTimeout(timeout);if(live)setCompanionReady(true);});
    return () => {live=false;clearTimeout(timeout);controller.abort();};
  }, [user.id]);
  useEffect(() => {
    ambience.current = createWorldAmbience();
    const resume=()=>{if(!isAppHidden())ambience.current?.unlock();};
    window.addEventListener('continuum-native-audio-ready',resume);
    return () => {
      window.removeEventListener('continuum-native-audio-ready',resume);
      ambience.current?.dispose();
      ambience.current = null;
    };
  }, []);
  useEffect(()=>()=>{
    clearTimeout(transitionTimer.current);transitionFrame.current?.remove();
    const session=resources.current;void creation.current.finally(()=>session?.dispose());
  },[]);
  useEffect(()=>{
    if(!isOutdoorScene(snapshot.scene))return;
    const near=locationsForScene(snapshot.scene).some(l=>l.interior&&Math.hypot(snapshot.position.x-l.door.x,snapshot.position.z-l.door.z)<9);
    if(near)void import('./continuum-world-engine.mjs').then(m=>m.preloadWorldInterior()).catch(()=>{});
  },[snapshot.scene,snapshot.position.x,snapshot.position.z]);
  // Measure the actual translated HUD: large text and safe areas must not push
  // controls below the viewport or place navigation over the header.
  useEffect(() => {
    const element = root.current;
    const measure = () => {
      for (const [selector, name] of [[".cw-header", "header"], [".cw-footer", "footer"]]) {
        element.style.setProperty(`--cw-${name}-height`, `${element.querySelector(selector).getBoundingClientRect().height}px`);
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element.querySelector(".cw-header"));
    observer.observe(element.querySelector(".cw-footer"));
    measure();
    return () => observer.disconnect();
  }, []);
  const paused = !!profileError || !!panel || !!dialogue || list || !!railTrip;
  useEffect(() => {
    const sync = () => {
      const active = !profileError && !isAppHidden() && !panel && !railTrip && !list && (!dialogue || worldProfile?.enabled) && focused.current;
      if (!active || dialogue) input.current = idleWorldStick;
      engine.current?.setActive(active);
      ambience.current?.setActive(!isAppHidden()&&!list&&focused.current);
      ambience.current?.setStreetPaused(!!panel||!!railTrip||!!profileError||!!failure);
      ambience.current?.setDucked(!!dialogue||railSpeaking);
      if (isAppHidden() && !save()) setStorageFailed(true);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("continuum-native-visibility", sync);
    const blur = () => {
      focused.current = false;
      input.current = idleWorldStick;
      engine.current?.setActive(false);
      ambience.current?.setActive(false);
      if (!save()) setStorageFailed(true);
    };
    const focus = () => {
      focused.current = true;
      sync();
    };
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("continuum-native-visibility", sync);
    };
  }, [panel, dialogue, list, ready, save, worldProfile?.enabled,railTrip,railSpeaking,profileError,failure]);
  const canRenderScene=districtForScene(settings.scene)!=='osaka'||!!worldProfile?.journey?.districts?.find(d=>d.id==='osaka')?.unlocked;
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setReady(false);
    setFailure("");
    if (list||!companionReady||!canRenderScene) return () => controller.abort();
    const element = host.current,
      start = pendingTransition.current || last.current;
    pendingTransition.current = null;
    const operation=creation.current.catch(()=>{}).then(()=>import("./continuum-world-engine.mjs"))
      .then(async (module) => {
        if (!live) return;
        if(!resources.current||resources.current.disposed)resources.current=module.createWorldSession();
        const instance = await module.createWorldEngine(element, {
          session:resources.current,
          initial: restoreWorldState({ ...options.current, ...start },language),
          kind,
          input: () => input.current,
          options: () => options.current,
          signal: controller.signal,
          onSoundFrame: frame => { if (live) ambience.current?.soundFrame(frame); },
          onSnapshot: (value) => {
            if (live) {
              last.current = value;
              setSnapshot(value);
            }
          },
          onFailure: (reason) => {
            if (live) {
              if (reason === "restore") setRetry((n) => n + 1);
              else setFailure(reason);
            }
          },
        });
        if (!live) {
          instance?.dispose();
          return;
        }
        resources.current.releaseRetired();
        engine.current = instance;
        setReady(!!instance);
        if(instance&&transitionFrame.current){
          const preview=transitionFrame.current;preview.classList.add('cw-transition-frame-ready');
          clearTimeout(transitionTimer.current);transitionTimer.current=setTimeout(()=>{preview.remove();if(transitionFrame.current===preview)transitionFrame.current=null;},240);
        }
        instance?.setActive(!profileError && !isAppHidden() && !panel && !railTrip && !list && (!dialogue || worldProfile?.enabled) && focused.current);
      })
      .catch(() => {
        if (live) setFailure("renderer");
      });
    creation.current=operation;
    return () => {
      live = false;
      if(element?.isConnected&&engine.current&&(!transitionFrame.current||transitionFrame.current.classList.contains('cw-transition-frame-ready'))){
        clearTimeout(transitionTimer.current);transitionFrame.current?.remove();
        transitionFrame.current=engine.current.captureFrame();
        if(transitionFrame.current)element.append(transitionFrame.current);
      }
      save();
      const previous=engine.current;
      if(previous&&resources.current){
        previous.setActive(false);
        resources.current.retire({dispose(){controller.abort();previous.dispose();}});
      }else{controller.abort();previous?.dispose();}
      engine.current = null;
    };
  }, [settings.scene, settings.quality, retry, kind, companionReady, list, save,canRenderScene]);
  useEffect(() => {
    engine.current?.refresh();
    ambience.current?.setScene(settings.scene);
    ambience.current?.setEnabled(settings.sound, settings.volume);
    ambience.current?.setMusicEnabled(settings.music,settings.volume);
    if (!save()) setStorageFailed(true);
  }, [settings, save]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!isAppHidden() && !save()) setStorageFailed(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [save]);
  useEffect(() => {
    if (!panel && !dialogue) {
      returnFocus.current?.focus({ preventScroll: true });
      return;
    }
    returnFocus.current = document.activeElement;
    panelRef.current?.querySelector("button,input,select,textarea")?.focus();
  }, [panel, dialogue]);
  const transition = (scene, position, yaw=0) => {
    save();
    clearTimeout(transitionTimer.current);transitionFrame.current?.remove();
    transitionFrame.current=engine.current?.captureFrame()||null;
    if(transitionFrame.current)host.current?.append(transitionFrame.current);
    input.current=idleWorldStick;engine.current?.setActive(false);
    pendingTransition.current = { scene, position: { ...position }, yaw, parkedCar: undefined };
    last.current = pendingTransition.current;
    setSnapshot({ ...last.current });
    setSettings((previous) => ({ ...previous, scene, position, yaw, parkedCar: undefined }));
    setRetry((value) => value + 1);
    setDialogue(null);
    setPanel("");
  };
  const currentDistrict=districtForScene(snapshot.scene),currentCity=world.city(snapshot.scene);
  const placeUnlocked=location=>!location?.requires||worldProfile?.journey?.places?.some(p=>p.id===location.id&&p.unlocked);
  useEffect(()=>{
    if(!worldProfile)return;
    const place=worldLocations.find(l=>l.id===settings.scene),district=worldProfile.journey?.districts?.find(d=>d.id===districtForScene(settings.scene));
    if(place&&!placeUnlocked(place)||districtForScene(settings.scene)!=='tokyo'&&!district?.unlocked){setDestination('tokyo_cafe');transition('outdoors',worldScenes.outdoors.spawn);}
  },[worldProfile,settings.scene]);
  const interaction = snapshot.driving ? null : worldInteraction(snapshot.scene, snapshot.position);
  const rideAction = hasCityDrive(language,snapshot.scene)&&(snapshot.driving||(!interaction&&snapshot.canRide));
  const lastRideTap=useRef(-Infinity);
  const toggleRide=()=>{
    if(!ready||paused||!rideAction||performance.now()-lastRideTap.current<300)return;
    lastRideTap.current=performance.now();
    input.current=idleWorldStick;
    engine.current?.toggleDrive();
    host.current?.focus({preventScroll:true});
  };
  const indoorLocation = worldLocations.find((location) => location.id === snapshot.scene);
  const objective = !list && worldObjective(worldProfile, worldLocations, chosenMission, indoorLocation?.id || destination);
  const targetLocation = interaction?.location || indoorLocation || worldLocations.find((location) => location.id === destination);
  const actionType = interaction?.type==="board" ? "board" : indoorLocation ? "talk" : interaction?.type || (targetLocation?.interior ? "enter" : "talk");
  const actionLabel = actionType === "board" ? (language==='ja'?"Board Shinkansen":world.definition.mode==='flight'?"Board flight":"Board train") : actionType === "enter" ? "Enter" : "Talk";
  const actionReady = ready && !paused && !boarding && (actionType!=="board"||worldProfile?.journey?.districts?.some(d=>d.id===interaction?.district&&d.unlocked)) && interaction?.type === actionType && placeUnlocked(interaction?.location);
  const leaveBuilding = () => {
    if (!indoorLocation) return;
    transition(outdoorForLocation(indoorLocation), { ...indoorLocation.door });
  };
  const beginTrip=(trip,district,accessible=false)=>{
    if(trip.experience)setWorldProfile(p=>({...p,experience:trip.experience}));
    setDestination(objective?.selected && districtForScene(objective.place.id)===district
      ? objective.place.id : district==='osaka'?'osaka_takoyaki':'tokyo_cafe');
    if(accessible){transition(trip.scene,trip.position,trip.yaw||0);return;}
    ambience.current?.cue?.('train');setRailTrip({...trip,route:trip.route||worldRailRoutes.find(r=>r.to===district)});
  };
  const finishJourney=()=>{if(!railTrip)return;const trip=railTrip;setRailTrip(null);setRailSpeaking(false);transition(trip.scene,trip.position,trip.yaw||0);};
  const act = async () => {
    if (!interaction || !placeUnlocked(interaction.location)) return;
    if(interaction.type==='board'){
      setBoarding(true);setTravelError('');try{const trip=await worldRequest('/travel',{district:interaction.district,scene:snapshot.scene,position:snapshot.position});beginTrip(trip,interaction.district);}catch(error){setTravelError(error.message);}finally{setBoarding(false);}return;
    }
    if (interaction.type === "enter")
      transition(interaction.location.id, {
        ...worldScenes[interaction.location.id].spawn,
      });
    else if (interaction.type === "exit") leaveBuilding();
    else if(worldProfile?.enabled&&!worldProfile.settings?.aiConsent)setPanel('settings');
    else setDialogue(interaction.location.npc);
  };
  const update = (key, value) =>
    setSettings((previous) => ({ ...previous, [key]: value }));
  const label =
    isOutdoorScene(snapshot.scene)
      ? "Outdoors"
      : worldLocations.find((location) => location.id === snapshot.scene)
          ?.title;
  const close = () => {
    if(pendingJoy.current){joyUntil.current=Date.now()+2500;pendingJoy.current=false;}
    setPanel("");
    setDialogue(null);
  };
  const canChangeCamera=ready&&!paused&&!failure&&!boarding&&!snapshot.driving;
  const switchCamera=()=>{
    if(!canChangeCamera)return;
    setBodyCamera(value=>!value);
    host.current?.focus({preventScroll:true});
  };
  const keyboard = (event) => {
    if(event.target===host.current&&event.key.toLowerCase()==='v'&&!event.isComposing&&
       !event.metaKey&&!event.ctrlKey&&!event.altKey&&canChangeCamera){
      event.preventDefault();
      if(!event.repeat)switchCamera();
      return;
    }
    if(railTrip){if(event.key==="Escape"){event.preventDefault();finishJourney();}return;}
    if (event.key === "Escape") {
      event.preventDefault();
      if (panel || dialogue) close();
      else setPanel("settings");
    }
    if (
      event.key.toLowerCase() === "e" &&
      !paused &&
      event.target === host.current
    ) {
      event.preventDefault();
      if(!event.repeat){if(rideAction)toggleRide();else act();}
    }
    if (event.key === "Tab" && (panel || dialogue)) {
      const controls = [
          ...panelRef.current.querySelectorAll("button,input,select,textarea"),
        ].filter((element) => !element.matches(":disabled") && !element.closest("[inert]") && element.getClientRects().length>0),
        first = controls[0],
        end = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        end.focus();
      } else if (!event.shiftKey && document.activeElement === end) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  return createPortal(
    <section
      ref={root}
      className="cw-world"
      data-talking={!!dialogue&&!!worldProfile?.enabled}
      aria-label={t("Continuum World")}
      onKeyDown={keyboard}
      onPointerDownCapture={()=>ambience.current?.unlock()}
      onKeyDownCapture={()=>ambience.current?.unlock()}
      data-reduced={settings.reduced}
      data-scene={snapshot.scene}
      data-list={list}
      data-phase2={!!worldProfile?.enabled}
    >
      {profileError&&<div className="cw-loading" role="alert"><p>{t(profileError)}</p><button type="button" onClick={()=>window.dispatchEvent(new Event("continuum-membership-changed"))}>{t("Try again")}</button><button type="button" onClick={onBack}>{t("Back to Practice Studio")}</button></div>}
      <header className="cw-header">
        <button
          type="button"
          onClick={() => {
            save();
            onBack();
          }}
        >
          <ArrowLeft size={20} aria-hidden="true" />
          <span className="cw-header-button-label">{t("Back to Practice Studio")}</span>
        </button>
        {!list&&!snapshot.driving&&(
          <button type="button" className="cw-view-toggle" disabled={!canChangeCamera}
            aria-label={t("First-person view")} aria-pressed={bodyCamera} aria-keyshortcuts="V"
            title={t("First-person view")+" (V)"} onClick={switchCamera}>
            <span aria-hidden="true" className="cw-viewfinder" dir="ltr"><Scan size={28}/>{t("1P")}</span>
            <span aria-hidden="true" className="cw-view-name">{t("First-person view")}</span>
            <kbd aria-hidden="true">{t("V")}</kbd>
          </button>
        )}
        <div>
          <h1>{t("Continuum World")}</h1>
          <span>
            {language==='ja'?t(currentDistrict==='osaka'?'Osaka exploration beta':'Tokyo exploration beta'):currentCity.name} · {t(label)}
          </span>
        </div>
        <button type="button" className="cw-music-toggle" aria-label={t(settings.music?'Mute music':'Play music')} aria-pressed={settings.music} onClick={()=>{const value=!settings.music;ambience.current?.setMusicEnabled(value,settings.volume);update('music',value);}}>
          {settings.music?<Volume2 size={20} aria-hidden="true"/>:<VolumeX size={20} aria-hidden="true"/>}
        </button>
        <button type="button" onClick={() => setPanel("settings")}>
          <Settings size={20} aria-hidden="true" />
          <span className="cw-header-button-label">{t("World settings")}</span>
        </button>
      </header>
      <div className="cw-stage">
        {!list && (
          <div
            ref={host}
            className="cw-renderer"
            tabIndex={0}
            role="application"
            aria-label={language==='ja'?t(currentDistrict==='osaka'?'Osaka 3D exploration':'Tokyo 3D exploration'):currentCity.name+' · '+t('3D view')}
            aria-describedby="cw-controls"
          />
        )}
        {!list && !ready && !failure && (
          <p className="cw-loading" role="status">
            {t(language==='ja'?(currentDistrict==='osaka'?'Loading Osaka…':'Loading Tokyo…'):'Loading the World…')}
          </p>
        )}
        {failure && (
          <div className="cw-failure" role="status">
            <p>
              {t(
                failure === "companion"
                  ? "Your companion could not load. Retry 3D to bring them back."
                  : "3D is unavailable. Explore using the places list.",
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                save();
                setRetry((n) => n + 1);
              }}
            >
              {t("Retry 3D")}
            </button>
            <button
              type="button"
              onClick={() => {
                save();
                setList(true);
              }}
            >
              {t("List view")}
            </button>
          </div>
        )}
        {list ? (
          <div className="cw-place-list">
            <h2>{t("Places")}</h2>
            {locationsForScene(snapshot.scene).map((location) => (
              <article key={location.id}>
                <h3>{t(location.title)}</h3>
                <span lang={language}>{location.sign}</span>
                {!placeUnlocked(location)&&<p>{t("Unlock after")}: <span lang={language}>{worldProfile?.missions?.find(m=>m.id===location.requires)?.title}</span></p>}
                <button
                  type="button"
                  disabled={!placeUnlocked(location)}
                  onClick={() => {
                    transition(
                      location.interior ? location.id : outdoorForLocation(location),
                      location.interior ? worldScenes[location.id].spawn : { x: location.npc.x, z: location.npc.z + 1.5 },
                    );
                    if (!location.interior) setDialogue(location.npc);
                  }}
                >
                  {t(placeUnlocked(location)?location.interior ? "Enter" : "Talk":"Locked")}
                </button>
                {location.interior && snapshot.scene === location.id && (
                  <button
                    type="button"
                    onClick={() => setDialogue(location.npc)}
                  >
                    {t("Talk")} · <span lang={language}>{location.npc.name}</span>
                  </button>
                )}
              </article>
            ))}
            {!isOutdoorScene(snapshot.scene) && (
              <button
                type="button"
                onClick={() =>
                  transition(currentDistrict==='osaka'?'osaka':'outdoors', worldScenes[currentDistrict==='osaka'?'osaka':'outdoors'].spawn)
                }
              >
                {t("Leave")}
              </button>
            )}
          </div>
        ) : (
          <>
            <aside className="cw-navigation">
              <WorldMinimap snapshot={{ ...snapshot, destination }} language={language} />
              <label>
                {t("Destination")}
                <select
                  aria-label={t("Destination")}
                  value={destination}
                  onChange={(event) => {setChosenMission(null);setDestination(event.target.value);}}
                >
                  {locationsForScene(snapshot.scene).map((location) => (
                    <option key={location.id} value={location.id} disabled={!placeUnlocked(location)}>
                      {t(location.title)}
                    </option>
                  ))}
                </select>
              </label>
            </aside>
            <div className="cw-actions">
              <WorldStick
                input={input}
                active={ready && !paused && !failure}
                onFocus={() => host.current?.focus({ preventScroll: true })}
              />
              <div className="cw-action-panel">
                <p id="cw-action-target" className="cw-action-target">
                  {rideAction ? <span dir="ltr"><span lang={currentCity?.locale||language}>{language==='ja'?(snapshot.scene==='osaka'?'戎橋':'渋谷中央通り'):currentCity.area}</span>{snapshot.driving&&<> · <bdi>{speedFormat.format(snapshot.kmh)}</bdi></>}</span> : actionType === "talk" ? <span lang={language}>{targetLocation?.npc.name} · {targetLocation?.npc.role}</span> : t(targetLocation?.title)}
                </p>
                <button
                  type="button"
                  className="cw-interact"
                  aria-describedby="cw-action-target cw-interaction-hint"
                  disabled={rideAction?!ready||paused:!actionReady}
                  data-vehicle={rideAction?(snapshot.driving?'driving':'parked'):undefined}
                  onClick={rideAction?toggleRide:act}
                >
                  {rideAction ? <CarFront size={20} aria-hidden="true" /> : ["enter","board"].includes(actionType) ? <DoorOpen size={20} aria-hidden="true" /> : <MessageCircle size={20} aria-hidden="true" />}
                  {rideAction?t(snapshot.driving?snapshot.kmh?"Stop car":"Exit car":"Drive car"):t(actionLabel)}
                </button>
                {rideAction && snapshot.driving && <DrivePedal engine={engine} host={host}
                  label={t("Hold to accelerate")} disabled={!ready || paused || !!failure} />}
                <p id="cw-interaction-hint" className="cw-interaction-hint" role="status">
                  {rideAction ? (snapshot.driving?t("Forward to drive, back to reverse. Steer left or right."):null) : travelError || (!actionReady && t(!placeUnlocked(targetLocation)||actionType==="board"?"Complete the preceding mission first":indoorLocation ? "Approach the counter to talk." : "Move closer to enter or talk."))}
                </p>
                {worldProfile?.enabled&&indoorLocation&&Math.hypot(snapshot.position.x-worldBrowsePoint.x,snapshot.position.z-worldBrowsePoint.z)<3.2&&(worldStock.some(s=>s.place===snapshot.scene)||worldEvents.some(e=>e.place===snapshot.scene))&&<button type="button" disabled={!ready||paused} onClick={()=>setPanel('activities')}>{t('Browse displays')}</button>}
                {indoorLocation?.style==='station'&&<button type="button" disabled={!ready||paused} onClick={()=>setPanel('departures')}>{t('Departure board')}</button>}
                {indoorLocation && (
                  <div className="cw-secondary-controls">
                    <button type="button" className="cw-leave" disabled={!ready || paused} onClick={leaveBuilding}>
                      <LogOut size={18} aria-hidden="true" />{t("Leave")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
        <div className="cw-view-actions">
          <button
            type="button"
            onClick={() => {
              save();
              setList((value) => !value);
            }}
          >
            {t(list ? "3D view" : "List view")}
          </button>
          <button
            type="button"
            onClick={() =>
              transition(snapshot.scene, worldScenes[snapshot.scene].spawn)
            }
          >
            {t("Safe return")}
          </button>
{worldProfile?.enabled&&<button type="button" className="cw-life-button" onClick={()=>setPanel("activities")}>{t("Life in the city")}</button>}
          {worldProfile?.enabled && (
            <button type="button" className={objective ? "cw-missions-button cw-objective" : "cw-missions-button"}
              aria-label={objective ? t('Missions and NPC memory') : undefined}
              aria-describedby={objective ? "cw-current-objective" : undefined}
              onClick={()=>setPanel('missions')}>
              {objective ? (
                <span id="cw-current-objective" aria-live="polite" aria-atomic="true">
                  <span className="cw-objective-kicker">
                    <Target size={15} aria-hidden="true"/>
                    {t(objective.selected ? 'Current mission' : 'Next mission')}
                    <ChevronRight size={15} aria-hidden="true"/>
                  </span>
                  <strong dir="auto" lang={language}>{objective.mission.title}</strong>
                  <span className="cw-objective-place">
                    <MapPin size={12} aria-hidden="true"/><span>{t(objective.place.title)}</span>
                  </span>
                </span>
              ) : <>{t('Missions and NPC memory')} · {worldProfile.xp} XP</>}
            </button>
          )}
        </div>
      </div>

      <footer className="cw-footer">
        <p id="cw-controls">
          {t(
            snapshot.driving ? "" : matchMedia("(pointer: coarse)").matches
              ? "Use the stick to move. Push it toward the edge to run. Drag the scene to look around."
              : "Use WASD or arrow keys to move. Hold Shift to run. Drag to look.",
          )}
        </p>
        <span role="status">
          {t(
            storageFailed
              ? "Device storage is unavailable. Your position may reset."
              : "Exploration is saved on this device.",
          )}
        </span>
      </footer>
      {railTrip&&<Suspense fallback={<p role="status">{t('Preparing…')}</p>}><WorldRailJourney language={language} trip={railTrip} reduced={settings.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches} sound={settings.sound&&settings.volume>0&&worldProfile?.settings?.aiConsent} volume={settings.volume} onArrival={finishJourney} onSpeaking={setRailSpeaking}/></Suspense>}
      {(panel || dialogue) && (
        <div className={dialogue&&worldProfile?.enabled?"cw-dialog-backdrop cw-immersive-backdrop":"cw-dialog-backdrop"}>
          <section
            ref={panelRef}
            className={dialogue&&worldProfile?.enabled?"cw-dialog cw-immersive-dialog":"cw-dialog"}
            role="dialog"
            aria-modal="true"
            aria-label={dialogue ? dialogue.name : t(panel==='activities'?'Life in the city':panel==='departures'?'Departure board':panel==='missions'?"Missions and NPC memory":"World settings")}
          >
            {!(dialogue&&worldProfile?.enabled)&&<button type="button" className="cw-close" onClick={close}>
              {t("Close")}
            </button>}
            {dialogue&&worldProfile?.enabled?(
              <Suspense fallback={<p role="status">{t('Preparing…')}</p>}><WorldConversation language={language} key={dialogue.id} user={user} location={worldLocations.find(l=>l.npc.id===dialogue.id)} profile={worldProfile} onProfile={acceptWorldProfile} initialMission={chosenMission} scene={snapshot.scene} position={snapshot.position} time={settings.time} accessible={list} onClose={close} onSettings={()=>{setDialogue(null);setPanel("settings");}}/></Suspense>
            ):panel==='activities'&&worldProfile?.enabled?(
              <Suspense fallback={<p role="status">{t('Preparing…')}</p>}><WorldActivities language={language} profile={worldProfile} scene={snapshot.scene} position={snapshot.position} accessible={list} onProfile={acceptWorldProfile} onReceived={()=>{pendingJoy.current=true;ambience.current?.cue?.('shop');}} onDestination={id=>{setChosenMission(null);setDestination(districtForScene(id)===currentDistrict?id:worldDistricts.find(d=>d.id===currentDistrict).station);close();}} onPractice={id=>{setChosenMission(null);const place=worldLocations.find(l=>l.id===id);close();if(list)setDialogue(place.npc);else setDestination(id);}}/></Suspense>
            ):panel==='departures'?(
              <><h2>{t('Departure board')}</h2><p>{t('Departure soon')}</p><p lang={language}>{worldRailRoutes.find(r=>r.scene===snapshot.scene)?.platform}{language==='ja'?' · 8号車':''}</p><p>{t(language!=='ja'&&world.definition.mode==='flight'?'Follow the signs through the gates to your aircraft.':'Follow the signs through the gates to the platform.')}</p><button type="button" onClick={close}>{t('Continue exploring')}</button></>
            ):panel==='missions'&&worldProfile?.enabled?(
              <Suspense fallback={<p role="status">{t('Preparing…')}</p>}><WorldProgress language={language} profile={worldProfile} onProfile={acceptWorldProfile} district={currentDistrict} onTravel={async district=>{const trip=await worldRequest('/travel',{district,accessible:true});beginTrip(trip,district,true);}} onDestination={(location,mission)=>{const place=worldLocations.find(l=>l.id===location);setDestination(districtForScene(location)!==currentDistrict?worldDistricts.find(d=>d.id===currentDistrict).station:place.id);setChosenMission(mission);close();}}/></Suspense>
            ):dialogue ? (
              <>
                <h2 lang={language}>
                  {dialogue.name} · {dialogue.role}
                </h2>
                <p className="cw-dialogue" lang={language}>
                  {dialogue.line}
                </p>
                <p>
                  {t(
                    "Prototype dialogue. Free conversation and NPC memory arrive in Phase 2.",
                  )}
                </p>
                <button type="button" onClick={close}>
                  {t("Continue exploring")}
                </button>
              </>
            ) : (
              <>
                <h2>{t(panel==='welcome'?(language==='ja'?'Welcome to Tokyo':'Welcome to Continuum World'):'World settings')}</h2>
                {worldProfile?.enabled&&<Suspense fallback={<p>{t('Preparing…')}</p>}><WorldConversationSettings language={language} profile={worldProfile} onProfile={acceptWorldProfile} welcome={panel==='welcome'} onDone={close} onMemory={()=>setPanel("missions")}/></Suspense>}
                <label>
                  {t("Graphics")}
                  <select
                    aria-label={t("Graphics")}
                    value={settings.quality}
                    onChange={(event) => update("quality", event.target.value)}
                  >
                    {[
                      ["auto", "Auto"],
                      ["low", "Low"],
                      ["medium", "Medium"],
                      ["high", "High"],
                    ].map(([value, title]) => (
                      <option key={value} value={value}>
                        {t(title)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Time of day")}
                  <select
                    aria-label={t("Time of day")}
                    value={settings.time}
                    onChange={(event) => update("time", event.target.value)}
                  >
                    {[
                      ["auto", "Auto"],
                      ["day", "Day"],
                      ["night", "Night"],
                    ].map(([value, title]) => (
                      <option key={value} value={value}>
                        {t(title)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.sound}
                    onChange={(event) => {
                      const value = event.target.checked;
                      ambience.current?.setEnabled(value, settings.volume);
                      update("sound", value);
                    }}
                  />
                  {t("Ambient sound")}
                </label>
                <label>
                  <input type="checkbox" checked={settings.music} onChange={event=>{const value=event.target.checked;ambience.current?.setMusicEnabled(value,settings.volume);update('music',value);}}/>
                  {t("Background music")}
                </label>
                <label>
                  {t("Volume")}
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step=".05"
                    value={settings.volume}
                    onChange={(event) =>
                      update("volume", Number(event.target.value))
                    }
                  />
                </label>
                <label>{t('World weather')}<select aria-label={t('World weather')} value={settings.weather} onChange={e=>update('weather',e.target.value)}>{['auto','clear','rain'].map(w=><option key={w} value={w}>{t(w==='auto'?'Automatic':w==='clear'?'Clear skies':'Rain')}</option>)}</select></label>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.reduced}
                    onChange={(event) =>
                      update("reduced", event.target.checked)
                    }
                  />
                  {t("Reduce motion")}
                </label>
              </>
            )}
          </section>
        </div>
      )}
    </section>,
    document.body,
  );
}
