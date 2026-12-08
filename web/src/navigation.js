import * as THREE from 'three';
import {saneMovement} from './click-logic.js';
import {lookFromTarget,applyDrag,approach,limitsAround,applyZoom,nearestAngle,shiftTurns} from './look.js';
import {ROOM_VIEWS} from './room-shape.js';
import {isPhoneLayout} from './render-policy.js';
import {PHONE_SPOTS,phoneViews,stepSpot,spotForDesktopView} from './phone-views.js';
import {viewAnnouncement} from './ui-logic.js';
import {zoneFor,classifyRelease} from './gestures.js';
import {heightRange,clampHeight,heldWalk,KEY_WALK_STEP,wheelHeight,keyAction,decayVelocity,twoFingerKind,startInertia} from './move-logic.js';
import {moveWithStop} from './collision.js';
import {shouldReturn,offSpot} from './return-logic.js';

// W8: Auf schmalen Touch-Bildschirmen (Hochformat) gilt eine Folge fester Plätze mit Wischen; sonst die Desktop-Standpunkte.
const coarse=matchMedia('(pointer: coarse)');
const phoneNow=()=>isPhoneLayout({width:innerWidth,coarse:coarse.matches});
const PITCH_MIN=-.75,PITCH_MAX=.5;
const DRAG_DIRECTION=-1;         // -1: Blick folgt der Maus (nach rechts ziehen schaut nach rechts). 1: Welt schieben.
const SENSITIVITY=.0016;         // Radiant pro Pixel
const KEY_HEIGHT=.05;  // N1: Meter je Tastendruck (Höhe)
const TOUCH_HEIGHT=.004;         // N1: Meter Höhe je Pixel bei zwei Fingern senkrecht
const PINCH_SPEED=.45,TRACKPAD_ZOOM=1.6,WHEEL_ZOOM=.35,ZOOM_KEY_STEP=22;   // Heranholen: Finger, Trackpad, Umschalt+Mausrad, Tasten
const FOLLOW=.35,TRAVEL=.09;     // Anteil pro Bild: direktes Umsehen bzw. Kamerafahrt

export function createNavigation(camera,canvas){
  camera.rotation.order='YXZ';
  let phone=phoneNow(),VIEWS=phone?phoneViews():ROOM_VIEWS,currentView='room';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const position=new THREE.Vector3(),goalPosition=new THREE.Vector3();
  let look={yaw:0,pitch:0},goal={yaw:0,pitch:0},limits=null;
  let zoom=1,goalZoom=1,travelling=false,previous=null,drag=null,yawRange=1.25;
  // N1: Höhe je Ansicht (Grundhöhe = Höhe des Standpunkts), Trägheit nach dem Ziehen, Hindernisse für das Gehen
  let baseHeight=1.42,inertia=null,obstacles=null,lastFrame=performance.now();
  let stuck=false,lastWalkAt=0;let doorOpen=()=>false,wasOff=false;const held=new Map();   // D: gehaltene Gehtasten: key -> {walk,since}
  const range=()=>heightRange({phone,base:baseHeight});

  const spotOf=()=>{const v=VIEWS[currentView];return {x:v.position[0],y:v.position[1],z:v.position[2]};};
  // D: zurück zur Position und Höhe des Platzes, Blickrichtung bleibt (Gummiband und Knopf)
  function glideBack(){const s=spotOf();goalPosition.set(s.x,s.y,s.z);goalZoom=1;stuck=false;travelling=true;held.clear();}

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
    stuck=false;held.clear();previous=null;yawRange=view.yawRange;currentView=name;baseHeight=view.position[1];inertia=null;
    document.body.classList.toggle('phone-layout',phone);
    document.dispatchEvent(new CustomEvent('room:view',{detail:{name,index:PHONE_SPOTS.findIndex(s=>s.id===name),phone}}));
    travel(new THREE.Vector3(...view.position),new THREE.Vector3(...view.target),
      base=>limitsAround(base,view.yawRange,PITCH_MIN,PITCH_MAX),instant);
    document.body.classList.toggle('closeup',name!=='room');
    document.querySelectorAll('[data-view]').forEach(button=>{
      button.classList.toggle('active',button.dataset.view===name);
      button.setAttribute('aria-pressed',String(button.dataset.view===name));
    });
  }
  // Desktop: Ansichtsname in die Statusregion; im Handy-Layout sagt die Platzleiste ihn schon an (nicht doppelt).
  function announceView(label){
    const live=document.querySelector('#view-live');
    if(!live||phone)return;
    live.textContent='';
    setTimeout(()=>{live.textContent=viewAnnouncement(label);},50);
  }
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{select(button.dataset.view);announceView(button.textContent);}));

  // N1 Website-Stil: Ziehen mit gedrückter Maus oder Finger dreht den Blick (Cursor grab/grabbing), ein Klick wählt aus
  // (click-logic.js), keine Zeigersperre. Beim Loslassen klingt die Drehung sanft aus (nicht bei reduzierter Bewegung).
  // Zwei Finger: Spreizen holt heran, senkrechtes Verschieben ändert die Höhe (move-logic.js: twoFingerKind).
  const fingers=new Map();let pair=null;
  const centroid=()=>{const [a,b]=[...fingers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};};
  let swipe=null;   // Wischen im unteren Drittel (nur Handy-Layout): {id,x,y,t}
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse'&&event.button!==0)return;
    inertia=null;
    if(event.pointerType==='touch'){
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(fingers.size===2){const c=centroid();pair={start:c,last:c,kind:null};drag=null;swipe=null;return;}
      if(phone&&!previous&&zoneFor(event.clientY,innerHeight)==='swipe'){swipe={id:event.pointerId,x:event.clientX,y:event.clientY,t:performance.now()};return;}
    }
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,t:performance.now(),vy:0,vp:0};
    document.body.classList.add('dragging');
    try{canvas.setPointerCapture(event.pointerId);}catch{/* Zeiger schon weg: Ziehen funktioniert trotzdem, solange er über der Fläche bleibt */}
  });
  canvas.addEventListener('pointermove',event=>{
    if(fingers.has(event.pointerId)){
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(fingers.size===2&&pair){
        const c=centroid();
        if(!pair.kind)pair.kind=twoFingerKind({spread:c.d-pair.start.d,dx:c.x-pair.start.x,dy:c.y-pair.start.y});
        if(pair.kind==='pinch'&&!previous)goalZoom=applyZoom(goalZoom,(c.d-pair.last.d)*PINCH_SPEED);
        if(pair.kind==='height'&&!previous){goalPosition.y=clampHeight(goalPosition.y-(c.y-pair.last.y)*TOUCH_HEIGHT,range());}
        pair.last=c;return;
      }
    }
    if(swipe)return;                          // im Wischbereich dreht Ziehen den Blick nicht
    if(!drag||event.pointerId!==drag.id)return;
    const before=goal,now=performance.now();
    goal=applyDrag(goal,(event.clientX-drag.x)*DRAG_DIRECTION,(event.clientY-drag.y)*DRAG_DIRECTION,SENSITIVITY*zoom,limits);
    const dt=Math.max(1,now-drag.t);
    drag.vy=.6*drag.vy+.4*(goal.yaw-before.yaw)/dt;drag.vp=.6*drag.vp+.4*(goal.pitch-before.pitch)/dt;
    drag.x=event.clientX;drag.y=event.clientY;drag.t=now;
  });
  // Maus-Umschauen wie im Spiel (07.12.2026): Zeigersperre nur mit Maus; Bewegung dreht den Blick, ein weiterer Klick oder Esc gibt frei.
  const fine=matchMedia('(pointer: fine)');
  const captured=()=>document.pointerLockElement===canvas;
  const canCapture=()=>fine.matches&&!previous&&!captured()&&Boolean(canvas.requestPointerLock);
  const capture=()=>{if(canCapture())Promise.resolve(canvas.requestPointerLock()).catch(()=>{});};   // Browser sperrt kurz nach Esc: dann einfach nochmal klicken
  const release=()=>{if(captured())document.exitPointerLock();};
  document.addEventListener('mousemove',event=>{
    if(!captured()||previous||!saneMovement(event.movementX,event.movementY))return;
    inertia=null;
    goal=applyDrag(goal,event.movementX*DRAG_DIRECTION,event.movementY*DRAG_DIRECTION,SENSITIVITY*zoom,limits);
  });
  document.addEventListener('pointerlockchange',()=>document.body.classList.toggle('mouse-captured',captured()));
  const endDrag=event=>{
    fingers.delete(event.pointerId);if(fingers.size<2)pair=null;
    if(drag&&event.pointerId===drag.id){
      // Trägheit nur, wenn kurz vor dem Loslassen noch bewegt wurde
      if(event.type==='pointerup'&&performance.now()-drag.t<60&&!reduce.matches&&!previous)inertia={vy:startInertia(drag.vy),vp:startInertia(drag.vp)};
      drag=null;document.body.classList.remove('dragging');
    }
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

  // D: Tastatur (move-logic.js: keyAction): ↑/↓ bzw. W/S gehen vor und zurück, ←/→ bzw. A/D seitlich (Drehen nur mit der Maus), Bild↑/Bild↓ bzw. Q/E Höhe,
  // + und − heranholen, 0 setzt die aktuelle Ansicht zurück. Nur, wenn der Fokus nicht in einem Eingabefeld, iframe oder
  // einer Nahansicht/Karte liegt. Die Hilfe (? und H) übernimmt controls-ui.js.
  const busy=()=>{
    const a=document.activeElement;
    return Boolean(previous||a?.closest?.('input,textarea,select,iframe,[contenteditable=true],#screen-dialog,#egg-card,#controls-card,#intro-card,[role=tablist]'));
  };
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented)return;
    const action=keyAction({key:event.key,inField:busy(),ctrlKey:event.ctrlKey,metaKey:event.metaKey,altKey:event.altKey});
    if(!action||action.help)return;
    // Pfeiltasten auf Knöpfen der Oberfläche (Ansichtsleiste, Plätze) dürfen dort bleiben
    if(/^Arrow/.test(event.key)&&document.activeElement?.closest?.('#spots'))return;   // D6: nur die Platzleiste nutzt Pfeile selbst; auf Ansichtsknöpfen und in „Dinge im Raum“ gehen die Pfeile (gewollt)
    event.preventDefault();inertia=null;
    if(action.walk){
      if(!event.repeat){walkBy(action.walk*KEY_WALK_STEP);held.set(event.key.toLowerCase(),{walk:action.walk,since:performance.now()});}
      return;
    }
    if(action.height)goalPosition.y=clampHeight(goalPosition.y+action.height*KEY_HEIGHT,range());
    else if(action.zoom)goalZoom=applyZoom(goalZoom,action.zoom*ZOOM_KEY_STEP);
    else if(action.reset)select(currentView);
  });
  document.addEventListener('keyup',event=>held.delete(event.key.toLowerCase()));
  window.addEventListener('blur',()=>held.clear());document.addEventListener('visibilitychange',()=>held.clear());document.addEventListener('focusin',()=>held.clear());
  // D: Gehen vor und zurück (forward) auf gleicher Höhe; hält vor Hindernissen an (collision.js).
  function walkBy(forward){
    if(previous)return;
    const s=Math.sin(goal.yaw),c=Math.cos(goal.yaw);
    const to={x:goalPosition.x-s*forward,z:goalPosition.z-c*forward};
    lastWalkAt=performance.now();
    if(obstacles){const p=moveWithStop({x:goalPosition.x,z:goalPosition.z},to,obstacles.rects,obstacles.bounds);goalPosition.x=p.x;goalPosition.z=p.z;stuck=p.blocked;return;}
    goalPosition.x=to.x;goalPosition.z=to.z;stuck=false;
  }

  // D: Mausrad und Trackpad holen nur heran (Benedikt 05.12.); Alt + Mausrad ändert die Höhe. Gehen nur mit Tasten.
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    if(previous)return;
    inertia=null;
    if(event.altKey){goalPosition.y=clampHeight(goalPosition.y+wheelHeight(event.deltaY,event.deltaMode),range());return;}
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
    if(inertia){
      goal=applyDrag(goal,inertia.vy*frameDt,inertia.vp*frameDt,1,limits);
      inertia.vy=decayVelocity(inertia.vy,frameDt,reduce.matches);inertia.vp=decayVelocity(inertia.vp,frameDt,reduce.matches);
      if(!inertia.vy&&!inertia.vp)inertia=null;
    }
    if(held.size&&busy())held.clear();   // Fokus in Feld/iframe/Nahansicht: keyup kann fehlen, kein Weiterlaufen
    for(const h of held.values()){const m=heldWalk(nowMs-h.since,frameDt);if(m)walkBy(h.walk*m);}
    if(!previous&&shouldReturn({stuck,idleMs:nowMs-lastWalkAt,doorOpen:doorOpen()}))glideBack();
    const off=!previous&&offSpot(goalPosition,spotOf());
    if(off!==wasOff){wasOff=off;document.dispatchEvent(new CustomEvent('room:offspot',{detail:{off}}));
      document.querySelectorAll('[data-view]').forEach(b=>{const on=!off&&b.dataset.view===currentView;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});}
    const factor=reduce.matches?1:(travelling?TRAVEL:FOLLOW);
    position.lerp(goalPosition,factor);
    look={yaw:approach(look.yaw,goal.yaw,factor),pitch:approach(look.pitch,goal.pitch,factor)};
    zoom=approach(zoom,goalZoom,factor);
    if(limits&&limits.yawMin===-Infinity)({look,goal}=shiftTurns(look,goal));   // voller Umblick: Winkel klein halten, ohne Sprung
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
  // Nur umsehen (Tastaturfokus auf ein Ding): Blick dreht sanft zum Ziel, die Kamera bleibt stehen; nicht in der Nahansicht.
  update.lookAt=target=>{
    if(previous)return;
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
  update.capture=capture;update.canCapture=canCapture;update.release=release;
  // N1: Hindernisse (Grundriss-Rechtecke, schon um den Kamera-Radius vergrößert) und Raumgrenzen setzen
  update.setDoorOpen=fn=>{doorOpen=fn;};
  update.back=()=>{if(!previous)glideBack();};
  Object.defineProperty(update,'offSpot',{get:()=>wasOff});
  update.setObstacles=value=>{obstacles=value;};
  Object.defineProperty(update,'stuck',{get:()=>stuck});
  Object.defineProperty(update,'height',{get:()=>goalPosition.y});
  Object.defineProperty(update,'heightRange',{get:range});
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
