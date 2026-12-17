import * as THREE from 'three';
import {lookFromTarget,applyDrag,approach,limitsAround,applyZoom,nearestAngle,shiftTurns} from './look.js';
import {ROOM_VIEWS} from './room-shape.js';
import {isPhoneLayout} from './render-policy.js';
import {PHONE_SPOTS,phoneViews,stepSpot,spotForDesktopView} from './phone-views.js';
import {zoneFor,classifyRelease} from './gestures.js';
import {saneMovement} from './click-logic.js';
import {keyAction,heldWalk,KEY_WALK_STEP} from './move-logic.js';
import {moveWithStop} from './collision.js';

// W8: Auf schmalen Touch-Bildschirmen (Hochformat) gilt eine Folge fester Plätze mit Wischen; sonst die Desktop-Standpunkte.
const coarse=matchMedia('(pointer: coarse)');
const phoneNow=()=>isPhoneLayout({width:innerWidth,coarse:coarse.matches});
const PITCH_MIN=-.75,PITCH_MAX=.5;
const DRAG_DIRECTION=-1;         // Handy-Plätze: Blick folgt dem Finger
const SENSITIVITY=.0016;         // Radiant pro Pixel
const PINCH_SPEED=.45,TRACKPAD_ZOOM=1.6,WHEEL_ZOOM=.35,ZOOM_KEY_STEP=22;   // Heranholen: Finger, Trackpad, Mausrad, Tasten
const FOLLOW=.35,TRAVEL=.09;     // Anteil pro Bild: direktes Folgen bzw. Kamerafahrt

export function createNavigation(camera,canvas){
  camera.rotation.order='YXZ';
  let phone=phoneNow(),VIEWS=phone?phoneViews():ROOM_VIEWS,currentView='room';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const position=new THREE.Vector3(),goalPosition=new THREE.Vector3();
  let look={yaw:0,pitch:0},goal={yaw:0,pitch:0},limits=null;
  let zoom=1,goalZoom=1,travelling=false,previous=null,yawRange=1.25,obstacles=null,lastFrame=performance.now();
  const held=new Map();
  function travel(to,target,nextLimits,instant){
    goalPosition.copy(to);
    goal=lookFromTarget(to.toArray(),target.toArray());
    goal.yaw=nearestAngle(look.yaw,goal.yaw);   // W9: auf dem kurzen Weg drehen, auch nach ganzen Umdrehungen
    limits=nextLimits(goal);
    goalZoom=1;
    travelling=true;
    if(instant){position.copy(goalPosition);look={...goal};zoom=1;travelling=false;}
  }

  function select(name,instant=false){
    const view=VIEWS[name];if(!view)return;
    previous=null;yawRange=view.yawRange;currentView=name;
    document.body.classList.toggle('phone-layout',phone);
    document.dispatchEvent(new CustomEvent('room:view',{detail:{name,index:PHONE_SPOTS.findIndex(s=>s.id===name),phone}}));
    travel(new THREE.Vector3(...view.position),new THREE.Vector3(...view.target),
      base=>limitsAround(base,view.yawRange,PITCH_MIN,PITCH_MAX),instant);
    document.body.classList.toggle('closeup',name!=='room');
  }

  // Feste Kamera (Benedikt 08.12.2026): kein Gehen, keine Höhe, keine Ansichtsknöpfe. Die Maus schaut weiter um: Ziehen oder
  // Klick ins Leere (Zeigersperre, Bewegung dreht den Blick, nächster Klick oder Esc gibt frei). Finger: nur im Handy-Layout.
  const fingers=new Map();let drag=null,spread=null;
  const distance=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  let swipe=null;   // Wischen im unteren Drittel (nur Handy-Layout): {id,x,y,t}
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'){
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(fingers.size===2){spread=distance();drag=null;swipe=null;return;}
      if(phone&&!previous&&zoneFor(event.clientY,innerHeight)==='swipe'){swipe={id:event.pointerId,x:event.clientX,y:event.clientY,t:performance.now()};return;}
    }
    const mouse=event.pointerType==='mouse';
    if(!(phone||mouse)||(mouse&&event.button!==0))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    document.body.classList.add('dragging');
    try{canvas.setPointerCapture(event.pointerId);}catch{/* Zeiger schon weg: Ziehen funktioniert trotzdem, solange er über der Fläche bleibt */}
  });
  canvas.addEventListener('pointermove',event=>{
    if(fingers.has(event.pointerId)){
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(fingers.size===2){const d=distance();if(!previous)goalZoom=applyZoom(goalZoom,(d-spread)*PINCH_SPEED);spread=d;return;}
    }
    if(swipe||!drag||event.pointerId!==drag.id)return;   // im Wischbereich dreht Ziehen den Blick nicht
    goal=applyDrag(goal,(event.clientX-drag.x)*DRAG_DIRECTION,(event.clientY-drag.y)*DRAG_DIRECTION,SENSITIVITY*zoom,limits);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  // Maus-Umschauen wie im Spiel (07.12.2026): Zeigersperre nur mit Maus; Bewegung dreht den Blick, ein weiterer Klick oder Esc gibt frei.
  const fine=matchMedia('(pointer: fine)');
  const captured=()=>document.pointerLockElement===canvas;
  const canCapture=()=>fine.matches&&!previous&&!captured()&&Boolean(canvas.requestPointerLock);
  const capture=()=>{if(canCapture())Promise.resolve(canvas.requestPointerLock()).catch(()=>{});};   // Browser sperrt kurz nach Esc: dann einfach nochmal klicken
  const release=()=>{if(captured())document.exitPointerLock();};
  document.addEventListener('mousemove',event=>{
    if(!captured()||previous||!saneMovement(event.movementX,event.movementY))return;
    goal=applyDrag(goal,event.movementX*DRAG_DIRECTION,event.movementY*DRAG_DIRECTION,SENSITIVITY*zoom,limits);
  });
  document.addEventListener('pointerlockchange',()=>document.body.classList.toggle('mouse-captured',captured()));
  const endDrag=event=>{
    fingers.delete(event.pointerId);
    if(drag&&event.pointerId===drag.id){drag=null;document.body.classList.remove('dragging');}
    if(swipe&&event.pointerId===swipe.id){
      const result=event.type==='pointerup'?classifyRelease({dx:event.clientX-swipe.x,dy:event.clientY-swipe.y,dt:performance.now()-swipe.t}):null;
      swipe=null;if(result)update.stepSpot(result==='next'?1:-1);
    }
  };
  canvas.addEventListener('pointerup',endDrag);
  // Wischen gilt auch über der Leiste unten (sie liegt im unteren Drittel über dem Bild): Berührungen, die nicht auf der Fläche beginnen.
  let overlaySwipe=null;
  document.addEventListener('pointerdown',event=>{
    if(!phone||previous||event.pointerType!=='touch'||event.target===canvas||fingers.size>0)return;
    if(event.target.closest?.('#screen-dialog,#egg-card,#music-panel,#thing-label,#soon-note,#status'))return;
    if(zoneFor(event.clientY,innerHeight)!=='swipe')return;
    overlaySwipe={id:event.pointerId,x:event.clientX,y:event.clientY,t:performance.now()};
  },true);
  document.addEventListener('pointerup',event=>{
    if(!overlaySwipe||event.pointerId!==overlaySwipe.id)return;
    const result=classifyRelease({dx:event.clientX-overlaySwipe.x,dy:event.clientY-overlaySwipe.y,dt:performance.now()-overlaySwipe.t});
    overlaySwipe=null;if(result)update.stepSpot(result==='next'?1:-1);
  },true);
  document.addEventListener('pointercancel',()=>{overlaySwipe=null;},true);
  canvas.addEventListener('pointercancel',endDrag);

  // Tastatur (move-logic.js: keyAction): ↑/↓ bzw. W/S gehen vor und zurück (hält vor Möbeln an, collision.js), + und − holen heran,
  // 0 setzt zurück. Nur, wenn der Fokus nicht in einem Eingabefeld, iframe oder einer Nahansicht/Karte liegt. Hilfe: controls-ui.js.
  const busy=()=>Boolean(previous||document.activeElement?.closest?.('input,textarea,select,iframe,[contenteditable=true],#screen-dialog,#egg-card,#controls-card,#intro-card,[role=tablist]'));
  function walkBy(forward){
    if(previous)return;
    const to={x:goalPosition.x-Math.sin(goal.yaw)*forward,z:goalPosition.z-Math.cos(goal.yaw)*forward};
    if(obstacles){const p=moveWithStop({x:goalPosition.x,z:goalPosition.z},to,obstacles.rects,obstacles.bounds);goalPosition.x=p.x;goalPosition.z=p.z;return;}
    goalPosition.x=to.x;goalPosition.z=to.z;
  }
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented)return;
    const action=keyAction({key:event.key,inField:busy(),ctrlKey:event.ctrlKey,metaKey:event.metaKey,altKey:event.altKey});
    if(!action||action.help)return;
    if(/^Arrow/.test(event.key)&&document.activeElement?.closest?.('#spots'))return;   // nur die Platzleiste (Handy) nutzt Pfeile selbst
    event.preventDefault();
    if(action.walk){if(!event.repeat){walkBy(action.walk*KEY_WALK_STEP);held.set(event.key.toLowerCase(),{walk:action.walk,since:performance.now()});}}
    else if(action.zoom)goalZoom=applyZoom(goalZoom,action.zoom*ZOOM_KEY_STEP);
    else if(action.reset)select(currentView);
  });
  document.addEventListener('keyup',event=>held.delete(event.key.toLowerCase()));
  window.addEventListener('blur',()=>held.clear());document.addEventListener('visibilitychange',()=>held.clear());document.addEventListener('focusin',()=>held.clear());

  // Mausrad und Trackpad holen heran.
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    if(previous)return;
    const delta=event.ctrlKey&&!event.shiftKey?event.deltaY*TRACKPAD_ZOOM:(event.deltaY||event.deltaX)*WHEEL_ZOOM;
    goalZoom=applyZoom(goalZoom,-delta);
  },{passive:false});

  select('room',true);
  const initialView=new URLSearchParams(location.search).get('view');
  if(initialView&&Object.hasOwn(VIEWS,initialView))select(initialView,true);
  // Gerät drehen oder Fenster ändern: Layout neu bestimmen, Platz beibehalten (nächstliegender)
  window.addEventListener('resize',()=>{
    const now=phoneNow();if(now===phone)return;
    phone=now;VIEWS=phone?phoneViews():ROOM_VIEWS;
    select(phone?spotForDesktopView(currentView):(Object.hasOwn(VIEWS,currentView)?currentView:'room'),true);
  });

  const update=()=>{
    const nowMs=performance.now(),frameDt=Math.min(50,nowMs-lastFrame);lastFrame=nowMs;
    if(held.size&&busy())held.clear();   // Fokus in Feld/Nahansicht: keyup kann fehlen
    for(const h of held.values()){const m=heldWalk(nowMs-h.since,frameDt);if(m)walkBy(h.walk*m);}
    const factor=reduce.matches?1:(travelling?TRAVEL:FOLLOW);
    position.lerp(goalPosition,factor);
    look={yaw:approach(look.yaw,goal.yaw,factor),pitch:approach(look.pitch,goal.pitch,factor)};
    zoom=approach(zoom,goalZoom,factor);
    if(limits&&limits.yawMin===-Infinity)({look,goal}=shiftTurns(look,goal));   // voller Umblick (Handy): Winkel klein halten
    if(travelling&&position.distanceTo(goalPosition)<.004)travelling=false;
    camera.position.copy(position);
    camera.rotation.set(look.pitch,look.yaw,0);
    const fov=(innerWidth<650?78:62)*zoom;
    if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
  };

  // Nahansicht eines Objekts (Bildschirme, Handy): enger Blickspielraum um das Ziel
  update.focusTo=(to,target)=>{
    if(!previous)previous={position:goalPosition.clone(),goal:{...goal},limits,zoom:goalZoom};
    travel(to,target,base=>({yawMin:base.yaw-.22,yawMax:base.yaw+.22,pitchMin:base.pitch-.18,pitchMax:base.pitch+.18}),false);
  };
  // Nur im Handy-Layout (Tastaturfokus auf ein Ding): Blick dreht sanft zum Ziel; am Computer bleibt die Kamera stehen.
  update.lookAt=target=>{
    if(!phone||previous)return;
    goal=lookFromTarget(goalPosition.toArray(),target.toArray());
    goal.yaw=nearestAngle(look.yaw,goal.yaw);
    limits=limitsAround(goal,yawRange,PITCH_MIN,PITCH_MAX);
  };
  // Handy-Layout: reihum zum nächsten oder vorigen Platz (Wischen, Pfeile); in der Nahansicht gesperrt
  update.stepSpot=dir=>{
    if(!phone||previous)return;
    select(PHONE_SPOTS[stepSpot(Math.max(0,PHONE_SPOTS.findIndex(s=>s.id===currentView)),dir)].id);
  };
  update.selectSpot=name=>{if(phone&&!previous)select(name);};
  update.setObstacles=value=>{obstacles=value;};
  update.capture=capture;update.canCapture=canCapture;update.release=release;
  Object.defineProperty(update,'isPhone',{get:()=>phone});
  Object.defineProperty(update,'view',{get:()=>currentView});
  update.restore=()=>{
    if(!previous)return;
    const yaw=nearestAngle(look.yaw,previous.goal.yaw),shift=yaw-previous.goal.yaw;
    goalPosition.copy(previous.position);goal={...previous.goal,yaw};goalZoom=previous.zoom;
    limits={...previous.limits,yawMin:previous.limits.yawMin+shift,yawMax:previous.limits.yawMax+shift};
    travelling=true;previous=null;
  };
  return update;
}
