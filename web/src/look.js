// Blickrichtung der Ego-Kamera als zwei Winkel.
// yaw 0 blickt nach -Z (Rückwand), positiver yaw dreht nach links (-X), positiver pitch blickt nach oben.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function lookFromTarget(position,target){
  const dx=target[0]-position[0],dy=target[1]-position[1],dz=target[2]-position[2];
  return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))};
}

export function lookDirection(look){
  const c=Math.cos(look.pitch);
  return [-Math.sin(look.yaw)*c,Math.sin(look.pitch),-Math.cos(look.yaw)*c];
}

export function clampLook(look,limits){
  return {yaw:clamp(look.yaw,limits.yawMin,limits.yawMax),pitch:clamp(look.pitch,limits.pitchMin,limits.pitchMax)};
}

// dx, dy in Pixeln (oder direkt in Radiant mit sensitivity 1). Ziehen nach rechts dreht den Blick nach links.
export function applyDrag(look,dx,dy,sensitivity,limits){
  return clampLook({yaw:look.yaw+dx*sensitivity,pitch:look.pitch+dy*sensitivity},limits);
}

export const approach=(current,goal,factor)=>current+(goal-current)*factor;

export function limitsAround(base,yawRange,pitchMin,pitchMax){
  return {yawMin:base.yaw-yawRange,yawMax:base.yaw+yawRange,pitchMin,pitchMax};
}

// Begehbare Fläche: zwischen Schreibtischkante und Vorderwand, mit Abstand zu Regal, Beistelltisch und Bank.
// Rechteckraum: parallele Seitenwände bei ±2,1 m, Regal/Beistelltisch/Bank davor -> fest ±1,1 m.
export function clampToRoom(x,z){
  return [clamp(x,-1.1,1.1),clamp(z,-1.0,1.8)];
}

// Einen Schritt in Blickrichtung (distance > 0) oder zurück, immer auf gleicher Höhe.
export function walk(x,z,yaw,distance){
  return clampToRoom(x-Math.sin(yaw)*distance,z-Math.cos(yaw)*distance);
}

// Heranholen: Blickwinkel-Faktor zwischen ZOOM_MIN (ganz nah) und 1 (Grundansicht). amount > 0 holt heran.
export const ZOOM_MIN=.28;
export function applyZoom(zoom,amount){
  return Math.min(1,Math.max(ZOOM_MIN,zoom*Math.exp(-amount*.01)));
}

// W9: voller Umblick. yawRange FULL_TURN lässt die Seiten offen; der Winkel wächst dann frei über ±π hinaus.
// Damit beim Umbruch nichts springt, werden Ziele immer auf den nächstgelegenen gleichwertigen Winkel gelegt.
export const FULL_TURN=Infinity;
const TAU=2*Math.PI;
export const wrapAngle=a=>{const w=a-TAU*Math.floor((a+Math.PI)/TAU);return w===-Math.PI?Math.PI:w;};
export const nearestAngle=(from,to)=>from+wrapAngle(to-from);
// Blick und Ziel gemeinsam um ganze Drehungen zurückholen, sobald der Blick über ±π liegt (sichtbar ändert sich nichts).
export function shiftTurns(look,goal){
  const k=Math.round(look.yaw/TAU);if(!k)return {look,goal};
  return {look:{...look,yaw:look.yaw-k*TAU},goal:{...goal,yaw:goal.yaw-k*TAU}};
}
