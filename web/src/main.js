import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {roomTime} from './time.js';
import {weatherFor, windFor} from './weather.js';
import {ausblickMode} from './ausblick.js';
import {createDeskClock} from './clock.js';
import {createLighting} from './lighting.js';
import {createNavigation} from './navigation.js';
import {createScreens} from './screens.js';
import {createSound} from './sound.js';
import {createAtmo} from './atmo.js';
import {createBeatsPlayer} from './beats-player.js';
import {atmoTarget, initialMuted, muteStep} from './atmo-logic.js';
import {prepareMaterials} from './materials.js';
import {shortenCurtains} from './curtains.js';
import {seitenwechselEinrichten,wechsleZu} from './seitenwechsel.js';
import {createLandscape} from './landscape.js';
import {kulisseFor} from './seewelt/regel.js';
import {createBakedLight,bakedLightRequested} from './baked-light.js';
import {applySurfaces,surfaceLevel,surfacesRequested} from './surfaces.js';
import {roomFiles} from './room-shape.js';
import {createInteractives} from './interactives-runtime.js';
import {createTour} from './tour-runtime.js';
import {createIntroCard} from './intro-card.js';
import {installEggs} from './eggs/index.js';
import {SIMPLE_VERSION_URL} from './site-config.js';
import {createLoadingScreen,watchFirstInteraction} from './loading-screen.js';
import {createWindowGlass} from './window-glass.js';
import {createDisplayGlass} from './display-glass.js';
import {decideDevice,collectSignals,schwachParam,phoneRedirect,phoneSignals} from './device-check.js';
import {pixelRatioFor,roomCovered,smallTouch} from './render-policy.js';
import {createSpots} from './spots-ui.js';
import {obstaclesFromModel} from './obstacles-runtime.js';
import {createDoor} from './door-runtime.js';
import {createControlsUI} from './controls-ui.js';
import './style.css';
import './screens.css';
import './paper.css';
import './eggs.css';
import {applyChrome,chromeTint} from './chrome-matcap.js';

// Development-only visual QA; production always follows the visitor clock.
function now(){
  const date=new Date();
  if(import.meta.env.DEV){
    const value=new URLSearchParams(location.search).get('previewHour');
    if(value!==null && Number.isFinite(Number(value)) && Number(value)>=0 && Number(value)<24) date.setHours(Number(value));
  }
  return date;
}
const coarse=matchMedia('(pointer: coarse)');
const capPixels=()=>smallTouch({width:innerWidth,height:innerHeight,coarse:coarse.matches});
async function start(loading){
  watchFirstInteraction();seitenwechselEinrichten(SIMPLE_VERSION_URL);
  // W8: schwache Geräte bekommen die schlichte Version zuerst angeboten, bevor irgendeine große Datei geladen wird.
  // Am Handy sieht der Raum nicht gut aus: direkt (mit Blende) zur schlichten Version, bevor große Dateien laden.
  if(phoneRedirect(phoneSignals(),location.search)){wechsleZu(SIMPLE_VERSION_URL);return new Promise(()=>{});}
  const decision=decideDevice(collectSignals(),schwachParam(location.search));
  if(import.meta.env.DEV)console.info('device',decision);
  if(decision.offer){const choice=await loading.offer(decision.reasons);if(choice==='simple'){wechsleZu(SIMPLE_VERSION_URL);return new Promise(()=>{});}}
  const baked=bakedLightRequested();
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(pixelRatioFor({devicePixelRatio,phone:capPixels()}));renderer.shadowMap.enabled=!baked;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  document.querySelector('#room').append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Arbeitszimmer, 3D-Ansicht. Klicken und die Maus bewegen oder ziehen zum Umsehen, mit Pfeil hoch und runter vor und zurück gehen, mit dem Mausrad heranholen, mit den Ansichtsknöpfen den Standort wechseln, Dinge anklicken. Taste Fragezeichen zeigt die Steuerung. Dieselben Inhalte stehen in der schlichten Version ohne 3D.');
  renderer.domElement.tabIndex=0;renderer.domElement.id='room-canvas';
  const scene=new THREE.Scene();scene.background=new THREE.Color('#161d30');
  const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.05,260);
  if(import.meta.env.DEV)window.__room={renderer,scene,camera};
  const resize=()=>{renderer.setPixelRatio(pixelRatioFor({devicePixelRatio,phone:capPixels()}));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<650?78:62;camera.updateProjectionMatrix();};
  window.addEventListener('resize',resize);resize();
  const files=roomFiles(baked);
  const {scene:model}=await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}${files.model}`,event=>loading.model(event.loaded,event.lengthComputable?event.total:0));scene.add(model);prepareMaterials(model);shortenCurtains(model);
  // Gebacken: Lightmaps der Stimmungen Tag/Abend/Nacht nach Uhrzeit mischen; Belichtung je Stimmung aus lightmap_*.json.
  const starMaterial=applyChrome(model);
  let bakedLight=null;
  if(baked){bakedLight=await createBakedLight(model,scene,import.meta.env.BASE_URL,files.lightmapPrefix,()=>loading.lightLoaded(),loading.lightExpected);await bakedLight.start(roomTime(now()),ausblickMode()==='foto'?weatherFor(now(),location.search).kind:'klar');if(import.meta.env.DEV){window.__baked=bakedLight;console.info('baked light',bakedLight.info());}}
  const clock=createDeskClock(model),lighting=createLighting(scene,model,renderer,{baked}),navigate=createNavigation(camera,renderer.domElement);
  createSpots({navigate});
  // N1: Gehen ohne Wege durch Möbel und Wände; Tür öffnet beim Nähern; Erklärung der Steuerung
  const obstacles=obstaclesFromModel(model);
  if(obstacles.bounds)navigate.setObstacles(obstacles);
  if(import.meta.env.DEV){window.__obstacles=obstacles;window.__navigate=navigate;}
  const door=createDoor({model,camera,url:SIMPLE_VERSION_URL,reduced:()=>matchMedia('(prefers-reduced-motion: reduce)').matches});
  if(import.meta.env.DEV)window.__door=door;
  navigate.setDoorOpen(()=>Boolean(door.state()?.shown));   // Spec D §2: offen = nah und im Blickkegel, also nur mit sichtbarem Tür-Knopf
  const back=document.querySelector('#back-btn');
  // Nach dem Klick verschwindet der Knopf: Fokus auf die wieder aktive Ansicht, sonst auf die Fläche (nicht auf body fallen lassen)
  back?.addEventListener('click',()=>{navigate.back();const a=document.querySelector('[data-view].active');(a&&a.offsetParent?a:document.querySelector('canvas'))?.focus({preventScroll:true});});
  document.addEventListener('room:offspot',e=>{if(back)back.hidden=!e.detail.off;const live=document.querySelector('#view-live');if(live&&e.detail.off)live.textContent='Knopf „Zurück“ verfügbar';});
  createControlsUI();
  // W4: Desktop -> Handy ('Im Handy öffnen') und Desktop -> Dinge im Raum (Lebenslauf, Kontakt) laufen über das Anklick-System.
  let interactives=null;
  // Teil B: Ton. Ein Kontext für Atmo und LoFi, erst nach einer Geste; reduced-motion startet stumm.
  const sound=createSound(),atmo=createAtmo(sound),beats=createBeatsPlayer({sound,base:new URL(import.meta.env.BASE_URL,location.href).href});
  let soundState={muted:initialMuted(matchMedia('(prefers-reduced-motion: reduce)').matches),resume:false};
  const soundBtn=document.querySelector('#sound-toggle');
  const showSound=()=>{soundBtn.setAttribute('aria-pressed',String(!soundState.muted));soundBtn.querySelector('span').textContent=soundState.muted?'Ton aus':'Ton an';};
  soundBtn.addEventListener('click',()=>{const next=muteStep(soundState,beats.state.playing);soundState={muted:next.muted,resume:next.resume};
    if(soundState.muted)beats.pause();else{sound.unlock();if(next.play)beats.play();}
    atmo.set({muted:soundState.muted});showSound();});
  showSound();atmo.set({muted:soundState.muted});
  const firstGesture=()=>{if(!soundState.muted)sound.unlock();};
  renderer.domElement.addEventListener('pointerdown',firstGesture,{once:true});renderer.domElement.addEventListener('keydown',firstGesture,{once:true});
  beats.subscribe(s=>atmo.set({music:s.playing}));
  document.addEventListener('visibilitychange',()=>atmo.set({hidden:document.hidden}));
  if(import.meta.env.DEV)Object.assign(window,{__sound:sound,__atmo:atmo,__beats:beats,__beatsSeek:s=>beats.seek(s)});
  const unmuteForMusic=()=>{if(soundState.muted){soundState={muted:false,resume:false};atmo.set({muted:false});showSound();}};
  const screens=createScreens(model,camera,renderer.domElement,navigate,{now,beats,small:capPixels()||decision.offer,onMusic:unmuteForMusic,
    openApp:appId=>interactives.run('apps',{appId}),
    focusThing:id=>{screens.close();interactives.show(id);if(id==='contact'||id==='cv')interactives.run(id);}});
  interactives=createInteractives({model,camera,canvas:renderer.domElement,navigate,screens,handlers:{
    chat:()=>screens.open(0),projects:()=>screens.open(1),contact:()=>screens.open(3),cv:()=>screens.open(4),reading_list:()=>screens.open(5),apps:({appId}={})=>screens.open(2,{appId}),simple:()=>wechsleZu(SIMPLE_VERSION_URL)}});
  const eggs=installEggs({model,screens,interactives});
  if(import.meta.env.DEV)window.__screens=screens;
  // Designprobe A3 (?flaechen=3): Farbwelt und gemalte Oberflächen, nach dem gebackenen Licht und den Bildschirmen.
  if(surfacesRequested()){const info=applySurfaces(model,surfaceLevel());if(import.meta.env.DEV){window.__surfaces=info;console.info('surfaces',info);}}
  const windowGlass=createWindowGlass(model,now(),{small:capPixels()});   // R3: Fensterglas (window-glass.js); Glanzstreifen nachts schwächer
  // W13: Displays hinter Glas: Helligkeit nach Tageszeit, Glas-Überzug, nachts schwacher Schein auf dem Tisch
  const displayGlass=createDisplayGlass(model,screens.displays.map(d=>({mesh:d.mesh,tint:d.tint,spill:d.base?{base:d.base}:null})));
  if(import.meta.env.DEV)window.__displayGlass=displayGlass;
  // shortcut: Jahreszeit und Wind stehen beim Laden fest; Wechsel um Mitternacht erst nach Neuladen.
  const startWeather=weatherFor(now(),location.search);
  // A3: auf kräftigen Geräten die 3D-Kulisse (src/seewelt/), sonst die gemalte Aussicht; ?kulisse=aus|an zum Vergleich
  const kulisse=kulisseFor({season:startWeather.season,small:capPixels()||decision.offer,search:location.search});
  const landscape=createLandscape(scene,model,camera,{season:startWeather.season,kind:startWeather.kind,wind:windFor(now(),location.search),small:capPixels()||decision.offer,kulisse,base:import.meta.env.BASE_URL,onExpected:loading.extraExpected,onLoaded:()=>loading.lightLoaded()});
  if(import.meta.env.DEV)window.__landscape=landscape;
  // Referenz: Umgebungslicht mal Belichtung der Tag-Stimmung, damit der Stern um 13 Uhr unverändert bleibt.
  const tintStar=cur=>{renderer.toneMappingExposure=cur.exposure;if(starMaterial&&bakedLight){const d=bakedLight.metas.day.ambient;starMaterial.color.setScalar(chromeTint(cur.level*cur.exposure,Math.PI*(d[0]+d[1]+d[2])/3*2**bakedLight.metas.day.exposure));}};
  const updateTime=()=>{
    const date=now();
    const state=roomTime(date);const weather=weatherFor(date,location.search);
    // Wetter im Zimmer (Tropfen, trübes Licht) nur, wenn der Ausblick es auch zeigt (Spec: Rückfall und ?ausblick=shader|alt ohne Wetter)
    const indoor=landscape.active()==='foto'?weather.kind:'klar';
    atmo.setTarget(atmoTarget(weather.kind,landscape.active()==='foto'));
    clock(state);lighting(state);landscape.setWeather(weather.kind);windowGlass.setWeather(indoor);landscape.setTime(state);displayGlass.setTime(state);windowGlass.setTime(state);
    if(bakedLight)tintStar(bakedLight.update(state,indoor));
    document.querySelector('#time').textContent=state.clock.slice(0,5);   // ohne Sekunden: das Ticken lenkt ab (Design-Kritik 24.11.2026)
    document.querySelector('#time').dateTime=date.toISOString();
    document.querySelector('#mood').textContent=`${state.label} bei dir`;
  };
  updateTime();const timer=setInterval(updateTime,1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateTime();});
  await landscape.ready;
  loading.compiling();const t0=performance.now();await renderer.compileAsync(scene,camera);if(import.meta.env.DEV)console.info('shader compile ms',Math.round(performance.now()-t0));
  // W8: Rendern pausiert, wenn die Seite verborgen ist oder eine Vollbild-Nahansicht den Raum ganz verdeckt (Chat, Desktop, Handy-Simulator auf schmalen Bildschirmen).
  renderer.setAnimationLoop(()=>{
    if(document.hidden)return;
    navigate();
    if(roomCovered({openIndex:screens.current,width:innerWidth})){screens.tick();return;}
    interactives.tick();eggs.tick();screens.tick();door.tick();landscape.tick();windowGlass.tick();renderer.render(scene,camera);
  });
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();loading.fail(null,'context');});
  window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(timer);});
  window.addEventListener('pageshow',updateTime);
  loading.done();
  // Kulisse erst nach dem ersten Bild nachladen; bis dahin und bei einem Fehler bleibt die gemalte Aussicht (vom Startplatz deckungsgleich).
  if(kulisse)requestAnimationFrame(()=>import('./seewelt/index.js').then(m=>m.attachToRoom({scene,camera,renderer,season:startWeather.season,base:import.meta.env.BASE_URL,look:landscape.uniforms}))
    .then(k=>{if(import.meta.env.DEV)window.__kulisse=k;}).catch(error=>console.warn('Kulisse nicht geladen, gemalte Aussicht bleibt',error)));
  const tour=createTour({interactives,blocked:()=>screens.isOpen()});
  createIntroCard({onClose:()=>tour.start(300)});   // D: erst die Erklärung, nach „Los geht's“ leuchten die Dinge auf
  document.addEventListener('room:tour',()=>tour.start());
}
const loading=createLoadingScreen();
start(loading).catch(error=>{console.error(error);loading.fail(error);});
