import * as THREE from 'three';
import {motifFor,BLOCK_B_MARKER} from './back-wall-motifs.js';
import {SCARF_RED} from './surfaces.js';

const PAPER='#ddcbaa', INK='#424b40';
function texture(draw,w=1024,h=1024){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');
  if(w===1024 && h===1024){g.scale(2,2);draw(g,512,512);}else draw(g,w,h);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.flipY=false;map.anisotropy=8;return map;
}
function grain(g,w,h,strength=.06){
  let seed=77;for(let i=0;i<9000;i++){seed=(seed*16807)%2147483647;const x=seed%w;seed=(seed*16807)%2147483647;const y=seed%h;
    g.fillStyle=`rgba(${i%2?'255,241,211':'40,21,13'},${strength})`;g.fillRect(x,y,1+(i%3),1);}
}
function line(g,points,color,width=2){g.strokeStyle=color;g.lineWidth=width;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}
function label(g,text,x,y,size=18,color=INK){g.fillStyle=color;g.font=`${size}px Georgia,serif`;g.fillText(text,x,y);}
function landscape(g,w,h){
  g.fillStyle='#a9b9ac';g.fillRect(0,0,w,h);
  g.fillStyle='#edd7a2';g.beginPath();g.arc(w*.73,h*.25,w*.10,0,7);g.fill();
  for(let layer=0;layer<4;layer++){
    g.fillStyle=['#8a9a93','#677d78','#48625d','#304e48'][layer];g.beginPath();g.moveTo(0,h);
    for(let x=0;x<=w+10;x+=10){const y=h*(.40+layer*.13)+Math.sin(x/w*8+layer*1.7)*h*.07+Math.sin(x/w*19+layer)*h*.04;g.lineTo(x,y);}
    g.lineTo(w,h);g.fill();
  }
  for(let i=0;i<15;i++){
    const x=w*i/14,y=h*(.73+.04*Math.sin(i*3)),size=h*(.06+.05*(i%3)/3);
    g.fillStyle='#263e35';g.beginPath();g.moveTo(x,y-size);g.lineTo(x-size*.4,y+size);g.lineTo(x+size*.4,y+size);g.fill();
  }
}
function art(kind){return texture((g,w,h)=>{
  g.fillStyle=PAPER;g.fillRect(0,0,w,h);
  if(kind==='mountains'){
    g.save();g.translate(24,25);landscape(g,w-48,h-105);g.restore();
    label(g,'THE QUIET HOURS',38,h-47,27);label(g,'FIELD NOTES  /  VOL. 04',40,h-22,12);
  }else if(kind==='botanical'){
    label(g,'HERBARIUM',65,48,28);label(g,'a study in slowing down',65,73,14);
    line(g,[[250,430],[230,340],[270,230],[240,125]],'#59634b',4);
    for(let i=0;i<11;i++){
      const x=250+Math.sin(i)*15,y=140+i*25,side=i%2?1:-1;
      g.save();g.translate(x+side*35,y);g.rotate(side*.6);g.fillStyle=i%3?'#738263':'#93967a';g.beginPath();g.ellipse(0,0,42,15,0,0,7);g.fill();line(g,[[-32,0],[30,0]],'#b5b79a',1);g.restore();
    }
    label(g,'01 — Salvia officinalis',66,472,16);
  }else if(kind==='record'){
    g.fillStyle='#a9794f';g.fillRect(0,0,w,h);g.fillStyle='#293331';g.beginPath();g.arc(256,235,175,0,7);g.fill();
    for(let r=62;r<173;r+=8){g.strokeStyle='#5a6257';g.lineWidth=1;g.beginPath();g.arc(256,235,r,0,7);g.stroke();}
    g.fillStyle='#c6a369';g.beginPath();g.arc(256,235,57,0,7);g.fill();
    label(g,'SIDE A',229,232,16);label(g,'33 RPM',231,250,12);label(g,'SLOW SUNDAY',80,465,32,'#f1dec0');
  }else if(kind==='moon'){
    g.fillStyle='#344847';g.fillRect(0,0,w,h);
    for(let i=0;i<5;i++){g.fillStyle='#d8c49a';g.beginPath();g.arc(60+i*98,235,32,0,7);g.fill();if(i!==2){g.fillStyle='#344847';g.beginPath();g.arc(60+i*98+(i<2?-17:17),226,29,0,7);g.fill();}}
    label(g,'MOON PHASES',155,365,23,'#d8c49a');
  }else if(kind==='pegboard'){
    g.fillStyle='#9a774f';g.fillRect(0,0,w,h);
    for(let y=17;y<h;y+=29)for(let x=17;x<w;x+=29){g.fillStyle='#553d28';g.beginPath();g.arc(x,y,3.5,0,7);g.fill();g.fillStyle='#c29c6d';g.fillRect(x-2,y+4,4,1);}
  }else if(kind==='postcard'||kind==='polaroid'){
    g.save();g.translate(25,24);landscape(g,w-50,h-115);g.restore();label(g,kind==='postcard'?'somewhere, offline.':'a good day.',30,h-43,27);
  }else if(kind==='sketch'){
    label(g,'ROOM STUDY',36,52,24);g.strokeStyle='#81775f';g.lineWidth=2;
    for(let i=0;i<4;i++)g.strokeRect(65+i*3,110+i*3,340,250);
    line(g,[[65,360],[150,280],[340,280],[405,360]],INK,3);g.strokeRect(165,160,160,120);line(g,[[245,160],[245,280]],INK);label(g,'light, space, a little calm.',35,440,21);
  }else if(kind==='ticket'){
    label(g,'SLOW',45,65,50);label(g,'TRAVEL',45,120,39);label(g,'ONE WAY',45,190,25);line(g,[[40,230],[470,230]],INK,2);
    for(let i=0;i<48;i++){g.fillStyle=INK;g.fillRect(40+i*9,320,2+i%4,100);}label(g,'NO. 024  /  08:42',40,470,20);
  }else{
    label(g,kind==='small_note'?'small things.':kind==='memo'?'MAKE SPACE':'Notes to self',35,65,35);
    const lines=kind==='small_note'?['a warm cup','a quiet morning','a new idea']:['collect little ideas','take the long way','leave room to play','make something real'];
    for(let i=0;i<lines.length;i++){label(g,lines[i],45,145+i*65,23);line(g,[[40,157+i*65],[450,157+i*65]],'#b4a888',1);}
    if(kind==='memo')label(g,'for good things.',45,280,37);
  }
  grain(g,w,h,.10);
});}

// ---------- Block B: neue Motive (gleicher ruhiger Druckstil, Farben aus der Abendgold-Palette) ----------
const C={tuerkis:'#2FA6A0',oliv:'#5E7B33',tanne:'#23463A',nacht:'#1E2440',wein:'#6E2233',gelb:'#F5C542',magenta:'#C9457A',bernstein:'#C98A3C',creme:'#FBEBD0',kastanie:'#8A5229',espresso:'#2E1D14'};
// Seitenverhältnis (Breite/Höhe) der Bildflächen in der Szene: so wird nicht verzerrt gezeichnet.
const ASPECT={gaisberg:.956,lfc:.33,chart:.706,tactics:1,oldtimer:2.29,app:.895,training:.944,timesheet:1.43,flashcard:1.85,lake_postcard:1.41};
function det(seed){let x=seed;return()=>{x=(x*16807)%2147483647;return x/2147483647;};}
function arrow(g,pts,color,width=3,dash=[]){g.setLineDash(dash);line(g,pts,color,width);g.setLineDash([]);
  const [a,b]=pts.slice(-2),ang=Math.atan2(b[1]-a[1],b[0]-a[0]);g.fillStyle=color;g.beginPath();g.moveTo(b[0],b[1]);
  g.lineTo(b[0]-14*Math.cos(ang-.45),b[1]-14*Math.sin(ang-.45));g.lineTo(b[0]-14*Math.cos(ang+.45),b[1]-14*Math.sin(ang+.45));g.fill();}
function check(g,x,y,color=C.tanne){line(g,[[x,y],[x+8,y+9],[x+22,y-10]],color,4);}
function smooth(g,pts,color,width){g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.beginPath();g.moveTo(...pts[0]);
  for(let i=1;i<pts.length-1;i++){const [x,y]=pts[i],[nx,ny]=pts[i+1];g.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);}g.lineTo(...pts.at(-1));g.stroke();}
const MOTIFS={
  gaisberg(g,w,h){  // Nockstein und Gaisberg als ruhiger Druck: Himmel, Bergsilhouette, zwei Waldtöne, Mast, Felsspitze, Dorf, Wiese
    const X=24,Y=24,W=w-48,H=h-112;g.save();g.beginPath();g.rect(X,Y,W,H);g.clip();
    g.fillStyle='#c9cfc4';g.fillRect(X,Y,W,H);                                         // bedeckter Himmel
    for(const [cx,cy,r] of [[.18,.13,.10],[.30,.10,.08],[.62,.16,.12],[.78,.11,.08],[.90,.20,.07],[.45,.24,.06]]){g.fillStyle='rgba(251,235,208,.75)';
      for(let k=0;k<3;k++){g.beginPath();g.ellipse(X+W*(cx+k*.05-.05),Y+H*(cy+(k%2)*.02),W*r*(1-k*.2),H*r*.45,0,0,7);g.fill();}}
    const ridge=t=>{                                                                    // Höhe (Anteil von H) entlang x: breiter Gaisberg, Sattel, Nockstein-Spitze
      const gais=.47-.34*Math.exp(-(((t-.45)/.30)**2)), nock=.50-.23*Math.exp(-(((t-.905)/.04)**2))-.10*Math.exp(-(((t-.83)/.09)**2));
      return Math.min(gais+(t<.08?(.08-t)*1.2:0),t>.70?nock:9);};
    g.fillStyle='#2f4a3a';g.beginPath();g.moveTo(X,Y+H);for(let i=0;i<=120;i++){const t=i/120;g.lineTo(X+W*t,Y+H*ridge(t));}g.lineTo(X+W,Y+H);g.fill();
    g.fillStyle=C.tanne;g.beginPath();g.moveTo(X,Y+H);                                  // vordere, dunklere Waldflanke
    for(let i=0;i<=120;i++){const t=i/120;g.lineTo(X+W*t,Y+H*(Math.max(ridge(t)+.10,.40+.05*Math.sin(t*9))));}g.lineTo(X+W,Y+H);g.fill();
    g.fillStyle='#b9a98c';g.beginPath();g.moveTo(X+W*.878,Y+H*.44);g.lineTo(X+W*.905,Y+H*.275);g.lineTo(X+W*.925,Y+H*.33);g.lineTo(X+W*.945,Y+H*.47);g.lineTo(X+W*.90,Y+H*.50);g.fill();   // Fels
    line(g,[[X+W*.905,Y+H*.28],[X+W*.912,Y+H*.42]],'#8f8067',1.5);
    const top=Y+H*ridge(.45);line(g,[[X+W*.45,top],[X+W*.45,top-H*.09]],INK,2);line(g,[[X+W*.44,top-H*.06],[X+W*.46,top-H*.06]],INK,1.5);   // Sendemast
    g.fillStyle='#8fa05a';g.fillRect(X,Y+H*.66,W,H*.12);                                // Wiesen mit Dorf
    const R=det(23);for(let i=0;i<26;i++){const x=X+W*(.12+R()*.7),y=Y+H*(.67+R()*.09);g.fillStyle=C.creme;g.fillRect(x,y,9,6);g.fillStyle=i%3?C.kastanie:C.wein;
      g.beginPath();g.moveTo(x-1,y);g.lineTo(x+4.5,y-5);g.lineTo(x+10,y);g.fill();}
    g.fillStyle='#24402f';for(let i=0;i<9;i++){const x=X+W*(.05+i*.11+R()*.04),y=Y+H*.80;g.beginPath();g.ellipse(x,y,W*.045,H*.05,0,0,7);g.fill();}   // Baumgruppen
    g.fillStyle='#7c9a43';g.fillRect(X,Y+H*.82,W,H*.18);g.fillStyle='rgba(251,235,208,.18)';for(let i=0;i<14;i++)g.fillRect(X+R()*W,Y+H*(.86+R()*.12),40,2);   // Wiese vorn
    g.restore();g.strokeStyle='#b9a47c';g.lineWidth=2;g.strokeRect(X,Y,W,H);
    label(g,'NOCKSTEIN UND GAISBERG',32,h-48,25);label(g,'Blick über die Wiesen',34,h-24,12);
  },
  lfc(g,w,h){       // Schriftzug auf dem Fanschal: drei Buchstaben untereinander, kein Wappen
    g.fillStyle=SCARF_RED;g.fillRect(0,0,w,h);g.fillStyle='#F7EEDC';g.font=`bold ${w*.72}px Georgia,serif`;g.textAlign='center';
    ['L','F','C'].forEach((c,i)=>g.fillText(c,w/2,h*(.27+i*.31)+w*.25));
  },
  chart(g,w,h){     // Kursverlauf als Linie auf Rasterpapier, ohne Namen und Zahlen
    g.strokeStyle='#cdbb98';g.lineWidth=1;for(let x=30;x<w-20;x+=24)line(g,[[x,90],[x,h-80]],'#cfbd9a',1);for(let y=90;y<h-70;y+=24)line(g,[[30,y],[w-30,y]],'#cfbd9a',1);
    line(g,[[40,h-90],[w-30,h-90]],INK,2);line(g,[[40,h-90],[40,95]],INK,2);
    const R=det(11),pts=[];let v=.25;for(let i=0;i<=46;i++){v+=(R()-.45)*.13;v=Math.max(.05,Math.min(.95,v));pts.push([44+i*(w-80)/46,(h-100)-v*(h-210)]);}
    line(g,pts,C.wein,4);
    const avg=pts.map((p,i)=>[p[0],pts.slice(Math.max(0,i-6),i+1).reduce((s,q)=>s+q[1],0)/Math.min(i+1,7)]);g.setLineDash([8,7]);line(g,avg,C.tuerkis,2.5);g.setLineDash([]);
    label(g,'KURSVERLAUF',40,58,28);label(g,'Skizze · Woche für Woche',42,h-40,15);
  },
  tactics(g,w,h){   // Fußballfeld von oben mit Kreisen und Pfeilen
    g.fillStyle=C.tanne;g.fillRect(20,20,w-40,h-40);for(let i=0;i<8;i++){g.fillStyle=i%2?'#2a5244':C.tanne;g.fillRect(20+i*(w-40)/8,20,(w-40)/8,h-40);}
    g.strokeStyle=C.creme;g.lineWidth=3;g.strokeRect(40,40,w-80,h-80);line(g,[[w/2,40],[w/2,h-40]],C.creme,3);
    g.beginPath();g.arc(w/2,h/2,55,0,7);g.stroke();g.strokeRect(40,h/2-90,70,180);g.strokeRect(w-110,h/2-90,70,180);
    for(const [x,y] of [[.22,.3],[.22,.7],[.38,.5],[.55,.25],[.55,.75]]){g.fillStyle=C.gelb;g.beginPath();g.arc(w*x,h*y,13,0,7);g.fill();}
    for(const [x,y] of [[.72,.35],[.72,.65],[.84,.5]]){line(g,[[w*x-10,h*y-10],[w*x+10,h*y+10]],C.magenta,5);line(g,[[w*x+10,h*y-10],[w*x-10,h*y+10]],C.magenta,5);}
    arrow(g,[[w*.38,h*.5],[w*.5,h*.42],[w*.66,h*.44]],C.creme,3,[10,8]);arrow(g,[[w*.55,h*.25],[w*.68,h*.18],[w*.80,h*.26]],C.creme,3);arrow(g,[[w*.55,h*.75],[w*.7,h*.8]],C.creme,3,[10,8]);
  },
  oldtimer(g,w,h){  // Oldtimer als Strichzeichnung, Seitenansicht
    const y=h*.72;g.lineJoin='round';
    line(g,[[60,y-20],[70,y-55],[150,y-62],[195,y-108],[300,y-110],[330,y-62],[440,y-55],[455,y-25],[450,y-20]],INK,4);
    line(g,[[55,y-20],[95,y-20]],INK,4);line(g,[[165,y-20],[340,y-20]],INK,4);line(g,[[410,y-20],[455,y-20]],INK,4);
    line(g,[[205,y-100],[245,y-100],[245,y-64],[190,y-64]],INK,2);line(g,[[255,y-100],[295,y-100],[318,y-64],[255,y-64]],INK,2);
    for(const x of [130,375]){g.strokeStyle=INK;g.lineWidth=4;g.beginPath();g.arc(x,y-12,34,0,7);g.stroke();g.beginPath();g.arc(x,y-12,9,0,7);g.stroke();
      for(let k=0;k<6;k++){const a=k*Math.PI/3;line(g,[[x+9*Math.cos(a),y-12+9*Math.sin(a)],[x+32*Math.cos(a),y-12+32*Math.sin(a)]],INK,1.5);}
      g.beginPath();g.arc(x,y-14,46,Math.PI*1.08,Math.PI*1.92);g.stroke();}
    g.fillStyle=C.gelb;g.beginPath();g.arc(452,y-48,7,0,7);g.fill();line(g,[[20,y+24],[w-20,y+24]],'#b4a888',2);
  },
  app(g,w,h){       // Skizze eines App-Bildschirms: Liste mit Summe (nur angedeutet)
    g.strokeStyle=INK;g.lineWidth=4;g.beginPath();g.roundRect(120,40,272,h-80,26);g.stroke();
    g.fillStyle=C.tuerkis;g.globalAlpha=.75;g.fillRect(134,62,244,46);g.globalAlpha=1;label(g,'Ausgaben',150,93,22,C.creme);
    for(let i=0;i<6;i++){const y=140+i*48;g.fillStyle=[C.gelb,C.magenta,C.oliv][i%3];g.beginPath();g.arc(152,y,9,0,7);g.fill();
      line(g,[[172,y],[172+60+(i*37)%70,y]],'#5d5a4c',3);line(g,[[322,y],[365,y]],'#5d5a4c',3);line(g,[[140,y+22],[372,y+22]],'#c4b38f',1);}
    line(g,[[140,h-128],[372,h-128]],INK,3);label(g,'Summe',146,h-98,22);line(g,[[300,h-104],[365,h-104]],INK,5);
    arrow(g,[[60,150],[40,230],[112,262]],C.wein,2.5);label(g,'neu?',28,140,18,C.wein);
  },
  training(g,w,h){  // Trainingsplan: Wochentage mit Häkchen
    label(g,'TRAINING',36,58,32);label(g,'diese Woche',38,86,16);
    const days=['Mo','Di','Mi','Do','Fr','Sa','So'],done=[1,0,1,1,0,1,0];
    for(let i=0;i<7;i++){const y=128+i*(h-170)/7;label(g,days[i],40,y+8,24);line(g,[[100,y+10],[360,y+10]],'#b4a888',1);
      line(g,[[110,y],[130+((i*53)%140),y]],'#5d5a4c',3);g.strokeStyle=INK;g.lineWidth=2;g.strokeRect(410,y-16,30,30);if(done[i])check(g,414,y-2);}
  },
  timesheet(g,w,h){ // Stundenzettel: Zeilen mit Uhrzeiten
    label(g,'STUNDEN',30,48,28);line(g,[[24,62],[w-24,62]],INK,2);
    const rows=[['08:00','12:00'],['13:00','17:30'],['08:30','12:30'],['13:15','16:45'],['09:00','12:00']];
    for(let i=0;i<rows.length;i++){const y=100+i*(h-130)/rows.length;label(g,rows[i][0],34,y,19);label(g,'–',112,y,19);label(g,rows[i][1],132,y,19);
      line(g,[[220,y-6],[220+70+(i*41)%120,y-6]],'#5d5a4c',3);line(g,[[24,y+12],[w-24,y+12]],'#c4b38f',1);}
    line(g,[[200,70],[200,h-20]],'#b4a888',1);
  },
  flashcard(g,w,h){ // Lernkarte: Formel und kleines Dreieck
    g.fillStyle=C.magenta;g.fillRect(0,0,w,14);label(g,'a² + b² = c²',40,120,46);
    line(g,[[340,220],[470,220],[470,120],[340,220]],INK,3);g.strokeRect(452,202,18,18);label(g,'a',400,245,20);label(g,'b',480,175,20);label(g,'c',388,160,20);
    line(g,[[40,175],[290,175]],'#b4a888',1);line(g,[[40,215],[250,215]],'#b4a888',1);
  },
  lake_postcard(g,w,h){ // Postkarte: Bergsee mit Spiegelung
    g.save();g.translate(22,22);landscape(g,w-44,(h-90)*.62);g.restore();
    const y0=22+(h-90)*.62;g.fillStyle=C.tuerkis;g.fillRect(22,y0,w-44,(h-90)*.38);
    for(let i=0;i<9;i++){g.fillStyle='rgba(251,235,208,.35)';g.fillRect(40+i*48,y0+12+(i%3)*14,26,3);}
    label(g,'Grüße vom See',30,h-36,26);
  },
};
function motif(kind){const A=ASPECT[kind];return texture((g,w,h)=>{
  const H=h/A;g.scale(1,A);g.fillStyle=PAPER;g.fillRect(0,0,w,H);MOTIFS[kind](g,w,H);grain(g,w,H,.10);
});}

function wood(){return texture((g,w,h)=>{
  g.fillStyle='#785133';g.fillRect(0,0,w,h);
  for(let i=0;i<140;i++){
    const y=i*4;g.strokeStyle=i%3?'#67442c':'#997045';g.lineWidth=i%5===0?1.8:.6;
    g.beginPath();g.moveTo(0,y);g.bezierCurveTo(180,y+Math.sin(i)*5,350,y+Math.cos(i)*7,512,y+3);g.stroke();
  }grain(g,w,h);
});}
function bookSpine(index){return texture((g,w,h)=>{
  const colors=['#69704c','#a76745','#4e696a','#b19356','#824d44','#c2ad80'];
  g.fillStyle=colors[index%6];g.fillRect(0,0,w,h);g.fillStyle='#ddc89b';g.fillRect(10,25,w-20,3);g.fillRect(10,h-28,w-20,3);
  g.save();g.translate(w*.52,h*.50);g.rotate(-Math.PI/2);g.textAlign='center';
  label(g,['SLOW LIVING','WANDER','BOTANICA','DESIGN NOTES','QUIET PLACES','THE ART OF LESS','FIELD GUIDE'][index%7],0,0,22,'#e9d9b5');g.restore();
  label(g,String(index+1).padStart(2,'0'),w*.32,h-50,18,'#e9d9b5');grain(g,w,h,.12);
},128,512);}

export function prepareBackWall(model){
  const maps=new Map(),woodMap=wood(),blockB=!!model.getObjectByName(BLOCK_B_MARKER);
  const plaster=texture((g,w,h)=>{g.fillStyle='#a37861';g.fillRect(0,0,w,h);grain(g,w,h,.025);});
  plaster.wrapS=plaster.wrapT=THREE.RepeatWrapping;plaster.repeat.set(4,4);
  model.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.name;
    let map;
    if(name.startsWith('bw_art_')){
      const kind=motifFor(name.slice(7),blockB);if(!maps.has(kind))maps.set(kind,MOTIFS[kind]?motif(kind):art(kind));map=maps.get(kind);
    }else if(name.startsWith('bw_book_label_'))map=bookSpine(Number(name.slice(14)));
    if(map){o.material=new THREE.MeshStandardMaterial({map,roughness:.94});}
    else if(['bw_oak','bw_walnut'].includes(o.material?.name)){
      const key=o.material.name;
      if(!maps.has(key)){const m=o.material.clone();m.color.set(key==='bw_oak'?'#e2c49a':'#9d8168');m.map=woodMap;maps.set(key,m);}
      o.material=maps.get(key);
    }else if(o.material?.name==='bw_glass'){       // Schraubglas auf dem Lochwand-Brett: durchsichtig, Inhalt sichtbar
      o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.28;o.material.depthWrite=false;o.renderOrder=2;
    }else if(o.material?.name==='bw_plaster'){
      o.material=o.material.clone();o.material.color.set('#ffffff');o.material.map=plaster;o.material.roughness=1;
    }
  });
}
