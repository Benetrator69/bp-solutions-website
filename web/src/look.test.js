import test from 'node:test';
import assert from 'node:assert/strict';
import {lookFromTarget,lookDirection,clampLook,applyDrag,approach,limitsAround,walk,clampToRoom,applyZoom,ZOOM_MIN} from './look.js';

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const limits={yawMin:-1,yawMax:1,pitchMin:-.5,pitchMax:.4};

test('yaw 0 looks at the back wall, positive yaw turns left, positive pitch looks up', () => {
  const ahead=lookFromTarget([0,1.5,0],[0,1.5,-3]);
  near(ahead.yaw,0);near(ahead.pitch,0);
  near(lookFromTarget([0,1.5,0],[-3,1.5,0]).yaw,Math.PI/2);
  near(lookFromTarget([0,1.5,0],[3,1.5,0]).yaw,-Math.PI/2);
  assert.ok(lookFromTarget([0,1.5,0],[0,3,-3]).pitch>0);
});

test('lookDirection is the inverse of lookFromTarget', () => {
  for (const look of [{yaw:0,pitch:0},{yaw:.7,pitch:-.3},{yaw:-1.2,pitch:.35}]) {
    const back=lookFromTarget([0,0,0],lookDirection(look));
    near(back.yaw,look.yaw,1e-9);near(back.pitch,look.pitch,1e-9);
  }
  const d=lookDirection({yaw:0,pitch:0});
  near(d[0],0);near(d[1],0);near(d[2],-1);
});

test('clampLook keeps yaw and pitch inside the limits', () => {
  assert.deepEqual(clampLook({yaw:5,pitch:5},limits),{yaw:1,pitch:.4});
  assert.deepEqual(clampLook({yaw:-5,pitch:-5},limits),{yaw:-1,pitch:-.5});
  assert.deepEqual(clampLook({yaw:.2,pitch:.1},limits),{yaw:.2,pitch:.1});
});

test('dragging right turns the view left, dragging down looks up, both clamped', () => {
  const start={yaw:0,pitch:0};
  const right=applyDrag(start,100,0,.003,limits);
  near(right.yaw,.3);near(right.pitch,0);
  const down=applyDrag(start,0,50,.003,limits);
  near(down.pitch,.15);
  assert.deepEqual(applyDrag(start,9999,9999,.003,limits),{yaw:1,pitch:.4});
  assert.deepEqual(start,{yaw:0,pitch:0});
});

test('approach moves a fraction of the way and reaches the goal with factor 1', () => {
  near(approach(0,10,.5),5);
  near(approach(3,10,1),10);
  near(approach(4,4,.3),4);
});

test('limitsAround centres the yaw range on the base direction', () => {
  const l=limitsAround({yaw:.5,pitch:-.2},.8,-.75,.5);
  near(l.yawMin,-.3,1e-9);near(l.yawMax,1.3,1e-9);
  assert.equal(l.pitchMin,-.75);assert.equal(l.pitchMax,.5);
});

test('walking forward follows the view direction and keeps inside the room', () => {
  const ahead=walk(0,1,0,.5);
  near(ahead[0],0);near(ahead[1],.5);
  const left=walk(0,0,Math.PI/2,.5);
  near(left[0],-.5);near(left[1],0,1e-9);
  const back=walk(0,1,0,-.5);
  near(back[1],1.5);
  assert.deepEqual(walk(0,0,0,50),[0,-1]);
  assert.deepEqual(walk(0,0,0,-50),[0,1.8]);
  assert.ok(Math.abs(walk(0,0,Math.PI/2,50)[0])<=1.1);
});

test('all fixed standpoints lie inside the walkable area', () => {
  for (const [x,z] of [[0,1.1],[0,-.25],[0,-.94],[.7,1.05],[-.45,-.95],[.45,-.95]]) {
    const c=clampToRoom(x,z);near(c[0],x);near(c[1],z);
  }
});

test('zoom narrows the view when pinching out, widens back, and stays between ZOOM_MIN and 1', () => {
  assert.ok(Math.abs(applyZoom(1, 100) - Math.exp(-1)) < 1e-9);      // 100 Einheiten heran: Blickwinkel auf etwa 37 %
  assert.equal(applyZoom(1, -50), 1);                                // weiter als die Grundansicht geht es nicht
  assert.equal(applyZoom(.3, 500), ZOOM_MIN);
  const there = applyZoom(1, 40), back = applyZoom(there, -40);
  assert.ok(Math.abs(back - 1) < 1e-9);
  assert.ok(ZOOM_MIN > 0 && ZOOM_MIN < .5);
});

// W9: voller Umblick in der Raumansicht
import {FULL_TURN,wrapAngle,nearestAngle,shiftTurns} from './look.js';

test('voller Umblick: Grenzen um den Blick sind seitlich offen, oben und unten bleiben', () => {
  const l=limitsAround({yaw:.3,pitch:0},FULL_TURN,-.75,.5);
  assert.equal(l.yawMin,-Infinity);assert.equal(l.yawMax,Infinity);
  let look={yaw:0,pitch:0};
  for(let i=0;i<100;i++)look=applyDrag(look,-40,0,.0032,l);   // 4000 px nach rechts ziehen: über eine ganze Drehung
  assert.ok(look.yaw<-2*Math.PI,`${look.yaw}`);
  near(applyDrag({yaw:0,pitch:0},0,-1000,.0032,l).pitch,-.75);
});

test('Winkel umbrechen: Ergebnis in (-π, π], gleiche Richtung', () => {
  near(wrapAngle(0),0);near(wrapAngle(Math.PI),Math.PI);near(wrapAngle(-Math.PI),Math.PI);
  near(wrapAngle(3*Math.PI/2),-Math.PI/2);near(wrapAngle(-7),-7+2*Math.PI);near(wrapAngle(20*Math.PI+.1),.1,1e-9);
});

test('nächstgelegener gleichwertiger Winkel: kein Sprung über ±π', () => {
  near(nearestAngle(3.0,-3.0),-3.0+2*Math.PI);              // knapp über π statt fast eine ganze Drehung zurück
  near(nearestAngle(-3.0,3.0),3.0-2*Math.PI);
  near(nearestAngle(7,0),2*Math.PI);                        // nach einer ganzen Drehung zum Ziel 0: der nahe Vertreter
  near(nearestAngle(.2,.5),.5);
  for(const from of [-9,-3.2,-1,0,1,3.14,3.15,9]) for(const to of [-Math.PI,-2,0,2,Math.PI]) assert.ok(Math.abs(nearestAngle(from,to)-from)<=Math.PI+1e-9);
});

test('Annäherung über die Naht: kleine Schritte statt Drehung zurück', () => {
  let yaw=3.0;const goal=nearestAngle(yaw,-3.0);
  for(let i=0;i<40;i++){const next=approach(yaw,goal,.35);assert.ok(Math.abs(next-yaw)<.3);yaw=next;}
  near(wrapAngle(yaw),-3.0,1e-6);
});

test('Zahlen klein halten: Blick und Ziel gemeinsam um ganze Drehungen verschieben', () => {
  const {look,goal}=shiftTurns({yaw:7,pitch:.1},{yaw:7.2,pitch:.1});
  near(look.yaw,7-2*Math.PI);near(goal.yaw,7.2-2*Math.PI);near(goal.yaw-look.yaw,.2);
  const same=shiftTurns({yaw:1,pitch:0},{yaw:1.5,pitch:0});
  assert.deepEqual(same,{look:{yaw:1,pitch:0},goal:{yaw:1.5,pitch:0}});
});
