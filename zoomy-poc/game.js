/* Zoomy POC — Wilson house vacuum game. Code-drawn, no photos. */
(function(){
"use strict";

var canvas = document.getElementById("c");
var ctx = canvas.getContext("2d", { alpha: false });
var rotEl = document.getElementById("rot");

var W = 1180, H = 820, DPR = 1;
var lastT = 0, accTime = 0;
var state = "title"; // title | play | result | pause
var mode = "house"; // room id or "house"
var pointer = null; // {sx, sy, wx, wy}
var keys = Object.create(null);
var mute = false;
var firstInput = false;

/* ---------------- World / floor plan ---------------- */
/* Stylized one-floor layout from the vacuum-map room list:
   kitchen + dining + living across the top, a hallway, then
   the bedroom wing with baths. Not traced from the private
   screenshot (shapes are a reconstruction). */
var WW = 1680, WH = 980;
var WALL_T = 16;

var ROOMS = [
  { id:"kitchen",    name:"Kitchen",         x:40,   y:40,  w:480, h:460, floor:"#f6e287", trim:"#e0c34a" },
  { id:"dining",     name:"Dining",          x:520,  y:40,  w:360, h:460, floor:"#f3c49a", trim:"#d89a68" },
  { id:"living",     name:"Living Room",     x:880,  y:40,  w:760, h:460, floor:"#a9d39a", trim:"#7eac70" },
  { id:"hall",       name:"Hallway",         x:40,   y:500, w:1600,h:140, floor:"#e8d9bd", trim:"#cbb892" },
  { id:"masterBath", name:"Master Bath",     x:40,   y:640, w:260, h:300, floor:"#b8e3e6", trim:"#7ebbc0" },
  { id:"master",     name:"Master Bedroom",  x:300,  y:640, w:460, h:300, floor:"#e3c3ee", trim:"#c094d0" },
  { id:"alex",       name:"Alex's Bedroom",  x:760,  y:640, w:360, h:300, floor:"#9cc8f0", trim:"#6ea3d4" },
  { id:"kidsBath",   name:"Kids Bathroom",   x:1120, y:640, w:200, h:300, floor:"#b4e6de", trim:"#7cc4b8" },
  { id:"zoe",        name:"Zoe's Bedroom",   x:1320, y:640, w:320, h:300, floor:"#f7b3d0", trim:"#e084aa" }
];
var ROOM_BY = {};
for (var i=0;i<ROOMS.length;i++) ROOM_BY[ROOMS[i].id] = ROOMS[i];

var DOCK = { x: 820, y: 522, w: 100, h: 96 };

var FURN = [
  { x:190,y:200,w:200,h:88,  c:"#d9b07a", k:"island" },
  { x:610,y:190,w:190,h:130, c:"#c4895a", k:"table" },
  { x:1040,y:80,w:300,h:66,  c:"#6d8f58", k:"couch" },
  { x:1490,y:150,w:66,h:220, c:"#6d8f58", k:"couch" },
  { x:1140,y:210,w:150,h:78, c:"#c4895a", k:"table" },
  { x:70, y:680,w:130,h:48,  c:"#86c5c8", k:"vanity" },
  { x:70, y:860,w:160,h:60,  c:"#9ad0d3", k:"tub" },
  { x:400,y:700,w:230,h:150, c:"#c48fd4", k:"bed" },
  { x:840,y:700,w:200,h:150, c:"#6aa6d8", k:"bed" },
  { x:1140,y:680,w:160,h:48, c:"#7cc4b8", k:"vanity" },
  { x:1380,y:700,w:200,h:150, c:"#e878a8", k:"bed" }
];

var RUGS = [
  { x:1020, y:160, w:380, h:250, c:"#d9a15c" },
  { x:1360, y:850, w:200, h:70,  c:"#f08bb8" },
  { x:800,  y:850, w:180, h:70,  c:"#6aa6d8" }
];

var WALLS = [];
function addWall(x,y,w,h){ if(w>0&&h>0) WALLS.push({x:x,y:y,w:w,h:h}); }
function wallDoors(x,y,w,h,doors,horiz){
  doors = doors.slice().sort(function(a,b){ return a.a-b.a; });
  if (horiz){
    var cx = x;
    for (var i=0;i<doors.length;i++){
      addWall(cx, y, doors[i].a-cx, h);
      cx = doors[i].b;
    }
    addWall(cx, y, x+w-cx, h);
  } else {
    var cy = y;
    for (var j=0;j<doors.length;j++){
      addWall(x, cy, w, doors[j].a-cy);
      cy = doors[j].b;
    }
    addWall(x, cy, w, y+h-cy);
  }
}
(function buildWalls(){
  addWall(24,24,1632,16);
  addWall(24,940,1632,16);
  addWall(24,24,16,932);
  addWall(1640,24,16,932);
  wallDoors(512,40,16,460,[{a:180,b:320}], false);
  wallDoors(872,40,16,460,[{a:160,b:340}], false);
  wallDoors(40,492,1600,16,[{a:160,b:300},{a:600,b:740},{a:1080,b:1280}], true);
  wallDoors(40,632,1600,16,[{a:420,b:560},{a:850,b:990},{a:1160,b:1270},{a:1400,b:1540}], true);
  wallDoors(292,640,16,300,[{a:720,b:840}], false);
  addWall(752,640,16,300);
  addWall(1112,640,16,300);
  addWall(1312,640,16,300);
})();

/* ---------------- Helpers ---------------- */
function clamp(v,a,b){ return v<a?a:v>b?b:v; }
function lerp(a,b,t){ return a+(b-a)*t; }
function dist(ax,ay,bx,by){ var dx=ax-bx,dy=ay-by; return Math.sqrt(dx*dx+dy*dy); }
function rand(a,b){ return a+Math.random()*(b-a); }
function pick(arr){ return arr[arr.length*Math.random()|0]; }
function inRect(x,y,r){ return x>=r.x && x<=r.x+r.w && y>=r.y && y<=r.y+r.h; }
function roomAt(x,y){
  for (var i=0;i<ROOMS.length;i++) if (inRect(x,y,ROOMS[i])) return ROOMS[i];
  return null;
}
function circleRectHit(cx,cy,r,rc){
  var nx = clamp(cx, rc.x, rc.x+rc.w);
  var ny = clamp(cy, rc.y, rc.y+rc.h);
  var dx = cx-nx, dy = cy-ny, d2 = dx*dx+dy*dy;
  if (d2 >= r*r) return false;
  return true;
}
function resolveCircleRects(cx,cy,r,rects){
  var x=cx,y=cy,i,rc,nx,ny,dx,dy,d2,d,ov,left,right,top,bot,ml,push;
  for (i=0;i<rects.length;i++){
    rc=rects[i];
    if (x>rc.x && x<rc.x+rc.w && y>rc.y && y<rc.y+rc.h){
      left=x-rc.x; right=rc.x+rc.w-x; top=y-rc.y; bot=rc.y+rc.h-y;
      ml=Math.min(left,right,top,bot);
      if (ml===left) x=rc.x-r;
      else if (ml===right) x=rc.x+rc.w+r;
      else if (ml===top) y=rc.y-r;
      else y=rc.y+rc.h+r;
      continue;
    }
    nx=clamp(x,rc.x,rc.x+rc.w); ny=clamp(y,rc.y,rc.y+rc.h);
    dx=x-nx; dy=y-ny; d2=dx*dx+dy*dy;
    if (d2<r*r){
      d=Math.sqrt(d2)||0.0001; ov=r-d;
      x+=dx/d*ov; y+=dy/d*ov;
    }
  }
  return {x:x,y:y};
}
function solids(){ return WALLS.concat(FURN); }

/* ---------------- Audio (quiet WebAudio, no files) ---------------- */
var AC=null, master=null, humGain=null, humNodes=null;
function ensureAudio(){
  if (AC) return;
  var C = window.AudioContext||window.webkitAudioContext;
  if (!C) return;
  AC = new C();
  master = AC.createGain();
  master.gain.value = mute?0:0.55;
  master.connect(AC.destination);
}
function setMute(m){
  mute=m;
  if (master) master.gain.value = mute?0:0.55;
}
function resumeAudio(){
  ensureAudio();
  if (AC && AC.state==="suspended") AC.resume();
}
function beep(freq, dur, type, vol, slide){
  if (!AC || mute) return;
  var o=AC.createOscillator(), g=AC.createGain(), t=AC.currentTime;
  o.type=type||"sine";
  o.frequency.setValueAtTime(freq,t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,slide), t+dur);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol||0.08, t+0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t+dur+0.02);
}
function noiseBurst(dur, vol, freq){
  if (!AC || mute) return;
  var n=AC.createBuffer(1, Math.max(1,(AC.sampleRate*dur)|0), AC.sampleRate);
  var d=n.getChannelData(0), i;
  for(i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  var s=AC.createBufferSource(); s.buffer=n;
  var f=AC.createBiquadFilter(); f.type="bandpass"; f.frequency.value=freq||400; f.Q.value=0.8;
  var g=AC.createGain(); var t=AC.currentTime;
  g.gain.setValueAtTime(vol||0.05,t);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t); s.stop(t+dur+0.02);
}
function startHum(){
  if (!AC || humNodes) return;
  var buf=AC.createBuffer(1, AC.sampleRate*2, AC.sampleRate);
  var d=buf.getChannelData(0), i;
  for(i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  var src=AC.createBufferSource(); src.buffer=buf; src.loop=true;
  var f=AC.createBiquadFilter(); f.type="lowpass"; f.frequency.value=280;
  var f2=AC.createBiquadFilter(); f2.type="peaking"; f2.frequency.value=120; f2.Q.value=2; f2.gain.value=6;
  humGain=AC.createGain(); humGain.gain.value=0;
  var osc=AC.createOscillator(); osc.type="sine"; osc.frequency.value=58;
  var og=AC.createGain(); og.gain.value=0.012;
  src.connect(f); f.connect(f2); f2.connect(humGain); humGain.connect(master);
  osc.connect(og); og.connect(humGain);
  src.start(); osc.start();
  humNodes={src:src,osc:osc,og:og};
}
function setHum(on, moving){
  if (!humGain) return;
  var t=AC.currentTime;
  var v = on ? (moving?0.07:0.04) : 0;
  humGain.gain.cancelScheduledValues(t);
  humGain.gain.linearRampToValueAtTime(v, t+0.12);
}
function sfxPickup(kind){
  if (kind==="glitter"){ beep(980,0.08,"sine",0.07); beep(1320,0.1,"sine",0.05); }
  else if (kind==="cheerio") beep(620,0.09,"triangle",0.07,880);
  else beep(480,0.07,"sine",0.06,720);
}
function sfxTangle(){ noiseBurst(0.18,0.06,180); beep(140,0.2,"sine",0.05,70); }
function sfxJam(){ noiseBurst(0.28,0.07,140); beep(90,0.3,"square",0.04,50); }
function sfxDock(){ beep(523,0.12,"sine",0.06); setTimeout(function(){beep(659,0.12,"sine",0.05);},90); setTimeout(function(){beep(784,0.18,"sine",0.05);},180); }
function sfxMeow(){ beep(680,0.12,"triangle",0.05,420); setTimeout(function(){beep(520,0.16,"triangle",0.045,300);},90); }
function sfxStar(){ beep(784,0.1,"sine",0.06); setTimeout(function(){beep(988,0.12,"sine",0.05);},80); setTimeout(function(){beep(1175,0.2,"sine",0.05);},160); }
function sfxWarn(){ beep(420,0.08,"sine",0.04); }
function sfxClick(){ beep(700,0.05,"sine",0.04); }

document.addEventListener("visibilitychange", function(){
  if (!AC) return;
  if (document.visibilityState==="hidden"){ try{AC.suspend();}catch(e){} }
  else if (firstInput){ try{AC.resume();}catch(e){} }
});

/* ---------------- Game objects ---------------- */
var zoomy, doodle, crumbs, hazards, toys, particles, toasts;
var battery, battWarn, cleanNeed, foundToys, startedAt, ended, starsEarned, resultWhy;
var cam = {x:WW/2,y:WH/2,z:1,ox:590,oy:410};
var toastTimer=0, toastText="";
var stuckTimer=0, stuckKind="", hazardCool=0;
var returning=false, lowBattBeep=0;
var hoverRoom=null;
var uiHotspots=[];
var flashClean=0, dockGlow=0;

function resetRun(levelId){
  mode = levelId;
  state = "play";
  ended = false;
  starsEarned = 0;
  resultWhy = "";
  foundToys = 0;
  startedAt = performance.now();
  battery = 1;
  battWarn = false;
  returning = false;
  stuckTimer = 0;
  stuckKind = "";
  hazardCool = 0;
  particles = [];
  toasts = [];
  toastText=""; toastTimer=0;
  flashClean=0; dockGlow=0;
  zoomy = {
    x: DOCK.x+DOCK.w/2, y: DOCK.y+DOCK.h/2,
    vx:0, vy:0, r:24, ang:-Math.PI/2, suck:0, face:"happy"
  };
  fitCam();
  spawnCrumbs();
  spawnHazards();
  spawnToys();
  spawnDoodle();
  var need=0;
  for (var i=0;i<crumbs.length;i++) if(!crumbs[i].got) need++;
  cleanNeed = need;
  startHum();
  setHum(true,false);
}

function crumbInScope(roomId){
  if (mode==="house") return true;
  return roomId===mode;
}
function spawnCrumbs(){
  crumbs=[];
  var types=["crumb","crumb","crumb","cheerio","glitter"];
  for (var r=0;r<ROOMS.length;r++){
    var room=ROOMS[r];
    if (!crumbInScope(room.id)) continue;
    if (room.id==="hall" && mode!=="house" && mode!=="hall") continue;
    var n = room.id==="hall" ? 8 : room.id==="kidsBath"||room.id==="masterBath" ? 10 : room.id==="living"||room.id==="kitchen" ? 22 : 16;
    var tries=0;
    while (crumbs.filter(function(c){return c.room===room.id;}).length<n && tries++<400){
      var x=rand(room.x+28, room.x+room.w-28);
      var y=rand(room.y+28, room.y+room.h-28);
      if (blockedAt(x,y,8)) continue;
      if (inRect(x,y,DOCK)) continue;
      crumbs.push({x:x,y:y,got:false,kind:pick(types),room:room.id,wiggle:rand(0,6.28)});
    }
  }
}
function spawnHazards(){
  hazards=[];
  function add(kind,x,y,room){
    if (mode!=="house" && room!==mode && room!=="hall") return;
    hazards.push({kind:kind,x:x,y:y,room:room,used:false,spin:rand(0,6)});
  }
  add("sock", 340, 880, "master");
  add("sock", 820, 880, "alex");
  add("sock", 1480, 880, "zoe");
  add("cord", 1420, 380, "living");
  add("cord", 100, 420, "kitchen");
  add("lego", 1080, 800, "alex");
  add("lego", 1000, 624, "hall");
  add("sock", 80, 624, "hall");
}
function spawnToys(){
  toys=[];
  var spots = {
    kitchen:    {x:120,y:120, name:"wooden spoon"},
    dining:     {x:790,y:120, name:"tiny cup"},
    living:     {x:980,y:420, name:"crayons"},
    hall:       {x:200,y:575, name:"toy car"},
    masterBath: {x:220,y:900, name:"rubber duck"},
    master:     {x:700,y:880, name:"soft book"},
    alex:       {x:1080,y:880, name:"dino figure"},
    kidsBath:   {x:1220,y:900, name:"bath boat"},
    zoe:        {x:1600,y:880, name:"star clip"}
  };
  for (var id in spots){
    if (!crumbInScope(id) && !(mode!=="house" && id===mode)) continue;
    if (mode!=="house" && id!==mode) continue;
    var s=spots[id];
    if (blockedAt(s.x,s.y,10)) { /* still place */ }
    toys.push({x:s.x,y:s.y,room:id,name:s.name,got:false,tw:rand(0,5)});
  }
}
function spawnDoodle(){
  var start = ROOM_BY.living;
  var p = findOpen(start, 20);
  doodle = {
    x:p.x, y:p.y, r:22, ang:0, state:"wander",
    tx:p.x, ty:p.y, wait:1, mood:0, blink:0, tail:0
  };
}
function blockedAt(x,y,r){
  var s=solids(),i;
  for(i=0;i<s.length;i++) if (circleRectHit(x,y,r,s[i])) return true;
  return false;
}
function findOpen(room,r){
  for (var i=0;i<80;i++){
    var x=rand(room.x+30,room.x+room.w-30), y=rand(room.y+30,room.y+room.h-30);
    if (!blockedAt(x,y,r) && !inRect(x,y,DOCK)) return {x:x,y:y};
  }
  return {x:room.x+room.w/2,y:room.y+room.h/2};
}

function showToast(t){ toastText=t; toastTimer=2.2; }

/* ---------------- Update ---------------- */
function update(dt){
  if (state==="title"){ updateTitle(dt); return; }
  if (state==="result" || state==="pause") return;
  updateZoomy(dt);
  updateDoodle(dt);
  updatePickups(dt);
  updateParticles(dt);
  if (toastTimer>0) toastTimer-=dt;
  if (flashClean>0) flashClean-=dt;
  if (dockGlow>0) dockGlow-=dt;
  updateCamera(dt);
  checkEnd();
}

function updateZoomy(dt){
  var moving=false, ax=0, ay=0, kx=0, ky=0;
  if (keys.ArrowLeft||keys.a||keys.A) kx-=1;
  if (keys.ArrowRight||keys.d||keys.D) kx+=1;
  if (keys.ArrowUp||keys.w||keys.W) ky-=1;
  if (keys.ArrowDown||keys.s||keys.S) ky+=1;
  if (kx||ky){ var kl=Math.sqrt(kx*kx+ky*ky); ax=kx/kl; ay=ky/kl; moving=true; }
  if (pointer && !returning && stuckTimer<=0){
    var pdx=pointer.wx-zoomy.x, pdy=pointer.wy-zoomy.y, pl=Math.sqrt(pdx*pdx+pdy*pdy);
    if (pl>10){ ax=pdx/pl; ay=pdy/pl; moving=true; }
  }
  if (stuckTimer>0){
    stuckTimer-=dt; ax=0; ay=0; moving=false;
    zoomy.face = stuckKind==="lego" ? "jam" : "dizzy";
  } else if (returning){
    zoomy.face="sleepy";
    var ddx=DOCK.x+DOCK.w/2-zoomy.x, ddy=DOCK.y+DOCK.h/2-zoomy.y, dl=Math.sqrt(ddx*ddx+ddy*ddy)||1;
    ax=ddx/dl; ay=ddy/dl; moving=true;
  } else {
    zoomy.face = battery<0.2 ? "worry" : "happy";
  }

  var onRug=false, ri;
  for(ri=0;ri<RUGS.length;ri++) if (circleRectHit(zoomy.x,zoomy.y,zoomy.r*0.5,RUGS[ri])) onRug=true;
  var maxSp = returning ? 70 : (onRug ? 85 : 200);
  var acc = 700;
  var tx=ax*maxSp, ty=ay*maxSp;
  zoomy.vx = lerp(zoomy.vx, tx, 1-Math.exp(-acc*dt/Math.max(60,maxSp)));
  zoomy.vy = lerp(zoomy.vy, ty, 1-Math.exp(-acc*dt/Math.max(60,maxSp)));
  if (!moving && !returning){ zoomy.vx*=Math.pow(0.02,dt); zoomy.vy*=Math.pow(0.02,dt); }
  var spd=Math.sqrt(zoomy.vx*zoomy.vx+zoomy.vy*zoomy.vy);
  if (spd>8) zoomy.ang = Math.atan2(zoomy.vy,zoomy.vx);

  var nx=zoomy.x+zoomy.vx*dt, ny=zoomy.y+zoomy.vy*dt;
  var res=resolveCircleRects(nx,ny,zoomy.r,solids());
  // If resolved far, cancel velocity into walls
  if (Math.abs(res.x-nx)>0.1) zoomy.vx*=0.2;
  if (Math.abs(res.y-ny)>0.1) zoomy.vy*=0.2;
  zoomy.x=res.x; zoomy.y=res.y;

  // Doodle bump
  if (doodle && dist(zoomy.x,zoomy.y,doodle.x,doodle.y) < zoomy.r+doodle.r-4){
    var bx=zoomy.x-doodle.x, by=zoomy.y-doodle.y, bl=Math.sqrt(bx*bx+by*by)||1;
    zoomy.x += bx/bl*8; zoomy.y += by/bl*8;
    doodle.x -= bx/bl*4; doodle.y -= by/bl*4;
    if (doodle.state!=="chase") { doodle.state="startle"; doodle.wait=0.5; sfxMeow(); }
    zoomy.vx*=0.3; zoomy.vy*=0.3;
  }

  // Battery
  var onDock = inRect(zoomy.x,zoomy.y,DOCK) || circleRectHit(zoomy.x,zoomy.y,zoomy.r,DOCK);
  if (onDock){
    if (battery<0.99){ battery=Math.min(1, battery+dt*0.55); dockGlow=0.3; if (battery>0.98) { /* charged */ } }
    if (returning && battery>0.35){ returning=false; showToast("Zoomy is all charged up!"); sfxDock(); }
  } else if (!ended){
    var drain = (spd>20 ? 0.034 : 0.012);
    battery = Math.max(0, battery-drain*dt);
    if (battery<=0 && !returning){
      returning=true;
      showToast("Zoomy got sleepy. Heading back to the dock…");
      sfxWarn();
    } else if (battery<0.2 && !battWarn){
      battWarn=true;
      showToast("Battery is getting low! Find the dock.");
      sfxWarn();
    }
    if (battery>=0.25) battWarn=false;
  }
  if (battery<0.2 && !onDock){
    lowBattBeep += dt;
    if (lowBattBeep>1.6){ lowBattBeep=0; sfxWarn(); }
  }
  zoomy.suck += dt * (spd>15?10:4);
  setHum(state==="play" && !ended, spd>15);
}

function updateDoodle(dt){
  if (!doodle) return;
  doodle.tail += dt*6;
  doodle.blink -= dt;
  if (doodle.blink<-0.12) doodle.blink=rand(2,5);
  doodle.wait -= dt;
  var zdist = dist(doodle.x,doodle.y,zoomy.x,zoomy.y);

  if (doodle.state==="startle"){
    if (doodle.wait<=0) doodle.state="wander";
  } else if (doodle.state==="chase"){
    doodle.tx=zoomy.x; doodle.ty=zoomy.y;
    if (zdist<40){ doodle.state="block"; doodle.wait=rand(1.2,2.2); }
    if (doodle.wait<=-4) { doodle.state="wander"; doodle.wait=1; }
  } else if (doodle.state==="block"){
    if (doodle.wait<=0) doodle.state="wander";
  } else {
    if (zdist<160 && Math.random()<0.35*dt){
      doodle.state="chase"; doodle.wait=3; sfxMeow();
    }
    if (doodle.wait<=0 || dist(doodle.x,doodle.y,doodle.tx,doodle.ty)<16){
      var room = roomAt(doodle.x,doodle.y) || pick(ROOMS);
      if (Math.random()<0.35) room = pick(ROOMS);
      var p=findOpen(room, doodle.r);
      doodle.tx=p.x; doodle.ty=p.y;
      doodle.wait=rand(1.5,4);
      if (Math.random()<0.25){ doodle.state="sit"; doodle.wait=rand(1.2,3); }
      else doodle.state="wander";
    }
  }
  if (doodle.state==="sit" || doodle.state==="block") return;
  var dx=doodle.tx-doodle.x, dy=doodle.ty-doodle.y, L=Math.sqrt(dx*dx+dy*dy)||1;
  var sp = doodle.state==="chase"? 160 : 90;
  var nx=doodle.x+dx/L*sp*dt, ny=doodle.y+dy/L*sp*dt;
  var res=resolveCircleRects(nx,ny,doodle.r,solids());
  if (Math.abs(res.x-nx)+Math.abs(res.y-ny)>4){
    // pick a new point if stuck
    doodle.wait=0;
  }
  doodle.x=res.x; doodle.y=res.y;
  if (L>4) doodle.ang=Math.atan2(dy,dx);
}

function updatePickups(dt){
  var i,c,d;
  for(i=0;i<crumbs.length;i++){
    c=crumbs[i]; if(c.got) continue;
    c.wiggle+=dt*6;
    d=dist(zoomy.x,zoomy.y,c.x,c.y);
    if (d < zoomy.r+14){
      c.got=true;
      sfxPickup(c.kind);
      burst(c.x,c.y,c.kind==="glitter"? "#f0c84a": c.kind==="cheerio"? "#e6c16a":"#8a5a32", 8);
    }
  }
  for(i=0;i<toys.length;i++){
    c=toys[i]; if(c.got) continue;
    c.tw+=dt*3;
    d=dist(zoomy.x,zoomy.y,c.x,c.y);
    if (d < zoomy.r+18){
      c.got=true; foundToys++;
      sfxStar();
      burst(c.x,c.y,"#ffd45a", 14);
      showToast("You found a lost "+c.name+"!");
    }
  }
  if (hazardCool>0) hazardCool-=dt;
  if (stuckTimer<=0 && !returning && hazardCool<=0){
    for(i=0;i<hazards.length;i++){
      c=hazards[i];
      d=dist(zoomy.x,zoomy.y,c.x,c.y);
      var rad = c.kind==="cord"? 26 : 20;
      if (d<zoomy.r+rad){
        if (c.kind==="lego"){
          stuckTimer=1.2; stuckKind="lego"; sfxJam();
          showToast("A Lego jammed Zoomy!");
          burst(c.x,c.y,"#d23a3a",10);
        } else {
          stuckTimer=0.8; stuckKind=c.kind; sfxTangle();
          showToast(c.kind==="cord"?"Tangled in a cord!":"Tangled in a sock!");
        }
        zoomy.vx=0; zoomy.vy=0;
        var kx=zoomy.x-c.x, ky=zoomy.y-c.y, kl=Math.sqrt(kx*kx+ky*ky)||1;
        zoomy.x += kx/kl*28; zoomy.y += ky/kl*28;
        var pushed=resolveCircleRects(zoomy.x,zoomy.y,zoomy.r,solids());
        zoomy.x=pushed.x; zoomy.y=pushed.y;
        hazardCool=1.4;
        break;
      }
    }
  }
  for(i=0;i<hazards.length;i++) hazards[i].spin+=dt;
}

function burst(x,y,color,n){
  for(var i=0;i<n;i++){
    var a=rand(0,6.28), s=rand(40,180);
    particles.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(0.3,0.7),c:color,r:rand(2,5)});
  }
}
function updateParticles(dt){
  for(var i=particles.length-1;i>=0;i--){
    var p=particles[i];
    p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=40*dt;
    if(p.life<=0) particles.splice(i,1);
  }
}

function crumbsLeft(){
  var n=0,i;
  for(i=0;i<crumbs.length;i++) if(!crumbs[i].got) n++;
  return n;
}
function crumbsGot(){ return cleanNeed - crumbsLeft(); }
function cleanRatio(){ return cleanNeed? (crumbsGot()/cleanNeed) : 1; }

function checkEnd(){
  if (ended) return;
  if (cleanRatio()>=0.999){
    ended=true;
    var t=(performance.now()-startedAt)/1000;
    var toysAll = toys.length===0 || foundToys>=toys.length;
    var par = mode==="house"? 90 : 35;
    starsEarned = 1;
    if (cleanRatio()>=0.999 && t < par*1.4) starsEarned=2;
    if (toysAll && t < par) starsEarned=3;
    resultWhy = toysAll && starsEarned===3 ? "Sparkly clean — and you found the lost toys!" :
                toysAll ? "So tidy! Want to go even faster next time?" :
                "Nice and clean! There's still a hidden toy in there.";
    setTimeout(function(){ state="result"; toastTimer=0; setHum(false,false); sfxStar(); }, 700);
    flashClean=1;
    showToast("All clean!");
  }
}

function playFrame(){
  return {x0:16, y0:96, x1:W-16, y1:H-14};
}
function fitCam(dt){
  var f=playFrame();
  var z=Math.min((f.x1-f.x0)/WW, (f.y1-f.y0)/WH);
  cam.z = dt==null? z : lerp(cam.z, z, 1-Math.exp(-8*dt));
  cam.x = WW/2;
  cam.y = WH/2;
  cam.ox = (f.x0+f.x1)/2;
  cam.oy = (f.y0+f.y1)/2;
}
function updateCamera(dt){ fitCam(dt); }
function worldToScreen(x,y){
  return {x: (x-cam.x)*cam.z + cam.ox, y:(y-cam.y)*cam.z + cam.oy};
}
function screenToWorld(x,y){
  return {x: (x-cam.ox)/cam.z + cam.x, y:(y-cam.oy)/cam.z + cam.y};
}

function updateTitle(dt){
  cam.z = Math.min((W-40)/WW, (H-220)/WH);
  cam.x = WW/2;
  cam.y = WH/2 + 10;
}

/* ---------------- Draw ---------------- */
function resize(){
  var sw=window.innerWidth, sh=window.innerHeight;
  var portrait = sh>sw+40;
  rotEl.style.display = portrait ? "flex" : "none";
  DPR = Math.min(2, window.devicePixelRatio||1);
  // Cover the screen, game is designed for 1180x820 landscape
  var scale = Math.max(sw/1180, sh/820);
  // actually contain so all UI fits
  scale = Math.min(sw/1180, sh/820);
  W=1180; H=820;
  canvas.style.width = Math.round(1180*scale)+"px";
  canvas.style.height = Math.round(820*scale)+"px";
  canvas.style.left = Math.round((sw-1180*scale)/2)+"px";
  canvas.style.top = Math.round((sh-820*scale)/2)+"px";
  canvas.width = Math.round(1180*DPR);
  canvas.height = Math.round(820*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  fitCam();
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", function(){ setTimeout(resize, 200); });

function draw(){
  ctx.fillStyle="#1a3140";
  ctx.fillRect(0,0,W,H);
  uiHotspots=[];
  if (state==="title") drawTitle();
  else {
    drawWorld();
    drawHUD();
    if (state==="pause") drawPause();
    if (state==="result") drawResult();
  }
}

function beginWorld(){
  ctx.save();
  ctx.translate(cam.ox||W/2, cam.oy||H/2);
  ctx.scale(cam.z,cam.z);
  ctx.translate(-cam.x,-cam.y);
}
function drawWorld(){
  beginWorld();
  ctx.fillStyle="#243d2c";
  ctx.fillRect(-40,-40,WW+80,WH+80);
  var i;
  for(i=0;i<ROOMS.length;i++){
    var r=ROOMS[i];
    var dim = (state==="play" && mode!=="house" && r.id!==mode && r.id!=="hall");
    ctx.fillStyle=r.floor;
    ctx.fillRect(r.x,r.y,r.w,r.h);
    if (dim){
      ctx.fillStyle="rgba(30,40,30,0.38)";
      ctx.fillRect(r.x,r.y,r.w,r.h);
    }
    if (state==="play" && mode===r.id){
      ctx.strokeStyle="rgba(255,255,255,0.7)";
      ctx.lineWidth=6;
      ctx.strokeRect(r.x+6,r.y+6,r.w-12,r.h-12);
    }
  }
  for(i=0;i<RUGS.length;i++){
    var g=RUGS[i];
    ctx.fillStyle=g.c;
    ctx.globalAlpha=0.55;
    roundRect(ctx,g.x,g.y,g.w,g.h,18,true);
    ctx.globalAlpha=1;
    ctx.strokeStyle="rgba(255,255,255,0.25)";
    ctx.lineWidth=3;
    roundRect(ctx,g.x+8,g.y+8,g.w-16,g.h-16,14,false,true);
  }
  // dock
  ctx.fillStyle="#6a7d88";
  roundRect(ctx,DOCK.x,DOCK.y,DOCK.w,DOCK.h,12,true);
  ctx.fillStyle="#9ad7a0";
  ctx.globalAlpha=0.45+dockGlow;
  ctx.fillRect(DOCK.x+10,DOCK.y+10,DOCK.w-20,DOCK.h-20);
  ctx.globalAlpha=1;
  ctx.strokeStyle="#d7ffe0";
  ctx.lineWidth=3;
  ctx.strokeRect(DOCK.x+18,DOCK.y+18,DOCK.w-36,DOCK.h-36);
  ctx.fillStyle="#23522a";
  ctx.font="bold 16px -apple-system,Trebuchet MS,sans-serif";
  ctx.textAlign="center";
  ctx.fillText("DOCK", DOCK.x+DOCK.w/2, DOCK.y+DOCK.h/2+5);

  for(i=0;i<FURN.length;i++){
    var f=FURN[i];
    ctx.fillStyle=f.c;
    if (f.k==="bed"){
      roundRect(ctx,f.x,f.y,f.w,f.h,10,true);
      ctx.fillStyle="rgba(255,255,255,0.45)";
      roundRect(ctx,f.x+8,f.y+8,f.w-16,36,8,true);
    } else if (f.k==="couch"){
      roundRect(ctx,f.x,f.y,f.w,f.h,12,true);
      ctx.fillStyle="rgba(0,0,0,0.12)";
      if (f.w>f.h) ctx.fillRect(f.x+8,f.y+8,f.w-16,12);
      else ctx.fillRect(f.x+8,f.y+8,12,f.h-16);
    } else {
      roundRect(ctx,f.x,f.y,f.w,f.h,8,true);
    }
  }

  // labels (hallway sits left of the dock so they don't overlap)
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  for(i=0;i<ROOMS.length;i++){
    var r2=ROOMS[i];
    ctx.fillStyle="rgba(40,30,20,0.5)";
    var fs = r2.id==="hall"? 26 : (r2.w<240? 20: 26);
    ctx.font="700 "+fs+"px -apple-system,'Chalkboard SE',Trebuchet MS,sans-serif";
    var lx = r2.id==="hall" ? r2.x+260 : r2.id==="living" ? r2.x+150 : r2.x+r2.w/2;
    var ly = r2.id==="hall" ? r2.y+r2.h/2 : r2.y+26;
    ctx.fillText(r2.name, lx, ly);
  }

  for(i=0;i<WALLS.length;i++){
    var w=WALLS[i];
    ctx.fillStyle="#5c4632";
    ctx.fillRect(w.x,w.y,w.w,w.h);
  }

  // crumbs
  for(i=0;i<crumbs.length;i++){
    var c=crumbs[i]; if(c.got) continue;
    drawCrumb(c);
  }
  for(i=0;i<toys.length;i++){
    if(!toys[i].got) drawToy(toys[i]);
  }
  for(i=0;i<hazards.length;i++) drawHazard(hazards[i]);

  if (doodle) drawDoodle(doodle);
  drawZoomy(zoomy);

  for(i=0;i<particles.length;i++){
    var p=particles[i];
    ctx.globalAlpha=Math.max(0,p.life*1.6);
    ctx.fillStyle=p.c;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.28); ctx.fill();
    ctx.globalAlpha=1;
  }
  ctx.restore();
}

function drawCrumb(c){
  var j=Math.sin(c.wiggle)*1.2;
  if (c.kind==="cheerio"){
    ctx.strokeStyle="#e0b35a";
    ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(c.x,c.y+j,6,0,6.28); ctx.stroke();
    ctx.strokeStyle="#f3d48a";
    ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(c.x,c.y+j,6,0,6.28); ctx.stroke();
  } else if (c.kind==="glitter"){
    ctx.save();
    ctx.translate(c.x,c.y+j); ctx.rotate(c.wiggle);
    ctx.fillStyle=Math.sin(c.wiggle*2)>0?"#f2d04a":"#f48cc8";
    starPath(0,0,7,3.2,5);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle="#7a4a28";
    ctx.beginPath(); ctx.arc(c.x+1,c.y+j,3.2,0,6.28); ctx.fill();
    ctx.fillStyle="#a06638";
    ctx.beginPath(); ctx.arc(c.x-2,c.y+1+j,2.4,0,6.28); ctx.fill();
  }
}
function drawToy(t){
  var near = zoomy && dist(zoomy.x,zoomy.y,t.x,t.y)<140;
  ctx.globalAlpha = near? 1 : 0.55;
  ctx.save();
  ctx.translate(t.x, t.y+Math.sin(t.tw)*3);
  ctx.fillStyle="#ffd36a";
  ctx.beginPath(); ctx.arc(0,0,11,0,6.28); ctx.fill();
  ctx.strokeStyle="#e09a20";
  ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle="#fff";
  starPath(0,0,6,2.6,5); ctx.fill();
  if (near){
    ctx.globalAlpha=0.5+Math.sin(t.tw*3)*0.3;
    ctx.strokeStyle="#fff4b0";
    ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(0,0,16,0,6.28); ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha=1;
}
function drawHazard(h){
  ctx.save();
  ctx.translate(h.x,h.y);
  if (h.kind==="sock"){
    ctx.rotate(Math.sin(h.spin)*0.1);
    ctx.fillStyle="#f4f0e6";
    ctx.beginPath();
    ctx.ellipse(0,0,10,16,0.4,0,6.28); ctx.fill();
    ctx.fillStyle="#e07a8a";
    ctx.fillRect(-8,8,16,7);
  } else if (h.kind==="cord"){
    ctx.strokeStyle="#333";
    ctx.lineWidth=4;
    ctx.beginPath();
    ctx.moveTo(-22,4);
    ctx.quadraticCurveTo(-6,-16,4,2);
    ctx.quadraticCurveTo(14,16,24,-2);
    ctx.stroke();
    ctx.fillStyle="#555";
    ctx.fillRect(20,-8,10,8);
  } else if (h.kind==="lego"){
    ctx.fillStyle="#d33";
    ctx.fillRect(-10,-6,20,14);
    ctx.fillStyle="#f55";
    ctx.beginPath(); ctx.arc(-5,-8,4,0,6.28); ctx.fill();
    ctx.beginPath(); ctx.arc(5,-8,4,0,6.28); ctx.fill();
  }
  ctx.restore();
}

function drawZoomy(z){
  ctx.save();
  ctx.translate(z.x,z.y);
  ctx.rotate(z.ang);
  // shadow
  ctx.fillStyle="rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(2,6,z.r+2,z.r*0.7,0,0,6.28); ctx.fill();
  // body
  ctx.fillStyle="#eef3f6";
  ctx.beginPath(); ctx.arc(0,0,z.r,0,6.28); ctx.fill();
  ctx.strokeStyle="#b7c2c8";
  ctx.lineWidth=3; ctx.stroke();
  // bumper
  ctx.strokeStyle="#8aa0ad";
  ctx.lineWidth=5;
  ctx.beginPath(); ctx.arc(0,0,z.r-2,-0.7,0.7); ctx.stroke();
  // teal light ring
  ctx.strokeStyle="#5ac8c0";
  ctx.lineWidth=3;
  ctx.beginPath(); ctx.arc(0,0,z.r-6,0,6.28); ctx.stroke();
  // face screen
  ctx.save();
  ctx.rotate(-z.ang);
  ctx.fillStyle="#1c3a42";
  roundRect(ctx,-12,-9,24,16,6,true);
  var eyeY = z.face==="sleepy"? -2 : -3;
  ctx.fillStyle="#9af0e8";
  if (z.face==="sleepy"){
    ctx.strokeStyle="#9af0e8"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(-6,eyeY); ctx.lineTo(-2,eyeY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2,eyeY); ctx.lineTo(6,eyeY); ctx.stroke();
  } else if (z.face==="jam" || z.face==="dizzy"){
    ctx.strokeStyle="#9af0e8"; ctx.lineWidth=2; ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(-7,-6); ctx.lineTo(-3,-2); ctx.moveTo(-3,-6); ctx.lineTo(-7,-2);
    ctx.moveTo(3,-6); ctx.lineTo(7,-2); ctx.moveTo(7,-6); ctx.lineTo(3,-2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0,5,3,0.2,Math.PI-0.2,true); ctx.stroke();
  } else if (z.face==="worry"){
    ctx.beginPath(); ctx.arc(-5,eyeY,2.2,0,6.28); ctx.arc(5,eyeY,2.2,0,6.28); ctx.fill();
    ctx.strokeStyle="#9af0e8"; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(0,5,4,Math.PI,0,true); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(-5,eyeY,2.3,0,6.28); ctx.arc(5,eyeY,2.3,0,6.28); ctx.fill();
    ctx.strokeStyle="#9af0e8"; ctx.lineWidth=1.6;
    ctx.beginPath(); ctx.arc(0,3,4,0.15,Math.PI-0.15); ctx.stroke();
  }
  ctx.restore();
  // suck swirl
  if (state==="play"){
    ctx.strokeStyle="rgba(90,200,192,0.35)";
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.arc(z.r-2,0, 6+Math.sin(z.suck)*2, 0, 4.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDoodle(d){
  ctx.save();
  ctx.translate(d.x,d.y);
  var flip = Math.cos(d.ang)<0 ? -1 : 1;
  ctx.scale(flip,1);
  // shadow
  ctx.fillStyle="rgba(0,0,0,0.2)";
  ctx.beginPath(); ctx.ellipse(0,16,16,7,0,0,6.28); ctx.fill();
  // tail
  ctx.strokeStyle="#e07a20";
  ctx.lineWidth=5; ctx.lineCap="round";
  ctx.beginPath();
  ctx.moveTo(-16,6);
  var tw=Math.sin(d.tail)*10;
  ctx.quadraticCurveTo(-28,tw-4,-26,tw-16);
  ctx.stroke();
  ctx.strokeStyle="#c45a12";
  ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(-16,6); ctx.quadraticCurveTo(-28,tw-4,-26,tw-16); ctx.stroke();
  // body
  ctx.fillStyle="#f08a2a";
  ctx.beginPath(); ctx.ellipse(0,6,16,13,0,0,6.28); ctx.fill();
  // stripes
  ctx.strokeStyle="#d46514";
  ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(-4,0); ctx.lineTo(-2,12);
  ctx.moveTo(4,0); ctx.lineTo(3,12); ctx.stroke();
  // head
  ctx.fillStyle="#f08a2a";
  ctx.beginPath(); ctx.arc(6,-8,13,0,6.28); ctx.fill();
  // ears (no bow!)
  ctx.beginPath();
  ctx.moveTo(-2,-16); ctx.lineTo(2,-30); ctx.lineTo(8,-16);
  ctx.moveTo(8,-16); ctx.lineTo(14,-30); ctx.lineTo(18,-12);
  ctx.fill();
  ctx.fillStyle="#f5b089";
  ctx.beginPath();
  ctx.moveTo(1,-18); ctx.lineTo(3,-26); ctx.lineTo(6,-18);
  ctx.moveTo(11,-18); ctx.lineTo(13,-26); ctx.lineTo(16,-16);
  ctx.fill();
  // face
  var eyesShut = d.blink<0 || d.state==="sit";
  ctx.fillStyle="#222";
  if (eyesShut){
    ctx.strokeStyle="#222"; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(2,-10); ctx.lineTo(6,-10);
    ctx.moveTo(10,-10); ctx.lineTo(14,-10); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(4,-10,2.1,0,6.28); ctx.arc(12,-10,2.1,0,6.28); ctx.fill();
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(4.6,-10.6,0.8,0,6.28); ctx.arc(12.6,-10.6,0.8,0,6.28); ctx.fill();
  }
  ctx.fillStyle="#f2a0a0";
  ctx.beginPath(); ctx.moveTo(8,-6); ctx.lineTo(6,-3); ctx.lineTo(10,-3); ctx.fill();
  ctx.restore();
}

function starPath(x,y,R,r,n){
  ctx.beginPath();
  for(var i=0;i<n*2;i++){
    var a=-Math.PI/2+i*Math.PI/n;
    var rad=i%2===0?R:r;
    var px=x+Math.cos(a)*rad, py=y+Math.sin(a)*rad;
    if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
  }
  ctx.closePath();
}

function roundRect(c,x,y,w,h,r,fill,stroke){
  r=Math.min(r,w/2,h/2);
  c.beginPath();
  c.moveTo(x+r,y);
  c.arcTo(x+w,y,x+w,y+h,r);
  c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);
  c.arcTo(x,y,x+w,y,r);
  c.closePath();
  if (fill) c.fill();
  if (stroke) c.stroke();
}

function hitBtn(id,x,y,w,h){
  uiHotspots.push({id:id,x:x,y:y,w:w,h:h});
}

function drawHUD(){
  var pad = 16;
  // top bar background
  var grd=ctx.createLinearGradient(0,0,0,90);
  grd.addColorStop(0,"rgba(16,30,40,0.55)");
  grd.addColorStop(1,"rgba(16,30,40,0)");
  ctx.fillStyle=grd;
  ctx.fillRect(0,0,W,100);

  // back
  drawBtn(pad, pad, 92, 56, "#2b4a58", "Back", "back");
  // pause
  drawBtn(pad+102, pad, 56, 56, "#2b4a58", "||", "pause");
  // mute
  drawBtn(W-pad-56, pad, 56, 56, "#2b4a58", "muteicon", "mute");

  // battery
  var bx=W/2-130, by=14, bw=260, bh=26;
  ctx.fillStyle="rgba(8,16,18,0.72)";
  roundRect(ctx,bx-10,by-6,bw+28,bh+12,12,true);
  ctx.fillStyle="#1a2a28";
  roundRect(ctx,bx,by,bw,bh,8,true);
  var bc = battery<0.2? "#e85a4a" : battery<0.4? "#e8c04a" : "#6ed07a";
  ctx.fillStyle=bc;
  if (bw*battery>8) roundRect(ctx,bx+3,by+3,Math.max(0,(bw-6)*battery),bh-6,6,true);
  ctx.fillStyle="#102018";
  ctx.fillRect(bx+bw, by+7, 8, bh-14);
  ctx.fillStyle="#f2fff4";
  ctx.font="700 15px -apple-system,Trebuchet MS,sans-serif";
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText("Battery", bx+bw/2, by+bh/2+1);

  // clean bar
  var cx=W/2-150, cy=52, cw=300, ch=24;
  ctx.fillStyle="rgba(8,16,18,0.72)";
  roundRect(ctx,cx-8,cy-4,cw+16,ch+8,10,true);
  ctx.fillStyle="#3a2a1a";
  roundRect(ctx,cx,cy,cw,ch,8,true);
  ctx.fillStyle="#f0c85a";
  if (cw*cleanRatio()>8) roundRect(ctx,cx+3,cy+3,Math.max(0,(cw-6)*cleanRatio()),ch-6,6,true);
  ctx.fillStyle="#fff8e0";
  ctx.font="700 15px -apple-system,Trebuchet MS,sans-serif";
  ctx.fillText(mode==="house"?"Whole house":(ROOM_BY[mode]?ROOM_BY[mode].name:"Room"), W/2, cy+ch/2+1);

  // lost-toy pips, tucked under the mute button
  var k, tg=0;
  for(k=0;k<toys.length;k++) if(toys[k].got) tg++;
  if (toys.length){
    var tw=Math.min(20, 140/toys.length), rowY=pad+66;
    var rowX=W-pad-8-toys.length*tw;
    ctx.fillStyle="rgba(8,16,18,0.55)";
    roundRect(ctx,rowX-8,rowY-12,toys.length*tw+16,24,10,true);
    for(k=0;k<toys.length;k++){
      ctx.globalAlpha = toys[k].got?1:0.35;
      ctx.fillStyle="#ffd45a";
      starPath(rowX+k*tw+tw/2, rowY, 7, 3, 5); ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  // toast
  if (toastTimer>0 && toastText){
    ctx.globalAlpha=Math.min(1,toastTimer*2);
    ctx.font="700 28px -apple-system,'Chalkboard SE',Trebuchet MS,sans-serif";
    ctx.textAlign="center";
    var tw=ctx.measureText(toastText).width+48;
    ctx.fillStyle="rgba(20,30,28,0.82)";
    roundRect(ctx,W/2-tw/2, H-148, tw, 52, 16, true);
    ctx.fillStyle="#fff";
    ctx.fillText(toastText, W/2, H-122);
    ctx.globalAlpha=1;
  }

  // hint
  if (crumbsGot()===0 && (performance.now()-startedAt)<4000){
    ctx.font="700 20px -apple-system,Trebuchet MS,sans-serif";
    ctx.fillStyle="rgba(255,255,255,0.85)";
    ctx.textAlign="center";
    ctx.fillText("Drag to drive  •  Clean up the mess  •  Dock to recharge", W/2, H-36);
  }

}

function drawBtn(x,y,w,h,col,label,id){
  ctx.fillStyle=col;
  roundRect(ctx,x,y,w,h,14,true);
  ctx.strokeStyle="rgba(255,255,255,0.2)";
  ctx.lineWidth=2;
  roundRect(ctx,x,y,w,h,14,false,true);
  if (label==="muteicon"){ drawMuteIcon(x+w/2,y+h/2, mute); }
  else {
    ctx.fillStyle="#fff";
    ctx.font=(label.length>2?"700 22px":"700 24px")+" -apple-system,Trebuchet MS,sans-serif";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(label, x+w/2, y+h/2+1);
  }
  hitBtn(id,x,y,w,h);
}
function drawMuteIcon(cx,cy,isMute){
  ctx.save();
  ctx.translate(cx-2,cy);
  ctx.fillStyle="#fff";
  ctx.beginPath();
  ctx.moveTo(-10,4); ctx.lineTo(-4,4); ctx.lineTo(4,12); ctx.lineTo(4,-12); ctx.lineTo(-4,-4); ctx.lineTo(-10,-4);
  ctx.closePath(); ctx.fill();
  if (isMute){
    ctx.strokeStyle="#ff8a8a"; ctx.lineWidth=3; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(8,-8); ctx.lineTo(16,8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16,-8); ctx.lineTo(8,8); ctx.stroke();
  } else {
    ctx.strokeStyle="#fff"; ctx.lineWidth=2; ctx.lineCap="round";
    ctx.beginPath(); ctx.arc(6,0,6,-0.7,0.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(6,0,11,-0.7,0.7); ctx.stroke();
  }
  ctx.restore();
}

function drawTitle(){
  // sky-ish
  var g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,"#6eb7d0");
  g.addColorStop(1,"#e8f6c8");
  ctx.fillStyle=g;
  ctx.fillRect(0,0,W,H);

  ctx.fillStyle="#16343a";
  ctx.font="800 58px -apple-system,'Chalkboard SE',Trebuchet MS,sans-serif";
  ctx.textAlign="center";
  ctx.textBaseline="alphabetic";
  ctx.fillText("Zoomy", W/2, 52);
  ctx.font="700 20px -apple-system,Trebuchet MS,sans-serif";
  ctx.fillStyle="#2a4a50";
  ctx.fillText("Help the house robot clean up. Drag to drive.", W/2, 82);

  // draw map fitted in the middle
  var mapX=40, mapY=100, mapW=W-80, mapH=H-230;
  var z=Math.min(mapW/WW, mapH/WH);
  cam.z=z; cam.x=WW/2; cam.y=WH/2;
  // temporarily use a custom cam for title map
  ctx.save();
  var ox = mapX + (mapW-WW*z)/2;
  var oy = mapY + (mapH-WH*z)/2;
  ctx.translate(ox, oy);
  ctx.scale(z,z);
  ctx.translate(0,0);
  // reuse world drawing in title space: set cam so worldTo... nah, draw locally
  var i,r;
  ctx.fillStyle="#1e3a28";
  ctx.fillRect(-10,-10,WW+20,WH+20);
  for(i=0;i<ROOMS.length;i++){
    r=ROOMS[i];
    ctx.fillStyle = (hoverRoom&&hoverRoom.id===r.id)? shade(r.floor,1.08) : r.floor;
    ctx.fillRect(r.x,r.y,r.w,r.h);
    if (hoverRoom&&hoverRoom.id===r.id){
      ctx.strokeStyle="#fff";
      ctx.lineWidth=8;
      ctx.strokeRect(r.x+4,r.y+4,r.w-8,r.h-8);
    }
  }
  for(i=0;i<FURN.length;i++){
    ctx.fillStyle=FURN[i].c;
    ctx.fillRect(FURN[i].x,FURN[i].y,FURN[i].w,FURN[i].h);
  }
  ctx.fillStyle="#6a7d88";
  roundRect(ctx,DOCK.x,DOCK.y,DOCK.w,DOCK.h,12,true);
  ctx.fillStyle="#9ad7a0";
  ctx.fillRect(DOCK.x+10,DOCK.y+10,DOCK.w-20,DOCK.h-20);
  for(i=0;i<WALLS.length;i++){
    ctx.fillStyle="#5c4632";
    ctx.fillRect(WALLS[i].x,WALLS[i].y,WALLS[i].w,WALLS[i].h);
  }
  ctx.textAlign="center"; ctx.textBaseline="middle";
  for(i=0;i<ROOMS.length;i++){
    r=ROOMS[i];
    ctx.fillStyle="rgba(40,30,20,0.72)";
    var tfs = r.id==="hall"?30:(r.w<240?22:26);
    ctx.font="700 "+tfs+"px -apple-system,'Chalkboard SE',Trebuchet MS,sans-serif";
    var tlx = r.id==="hall" ? r.x+260 : r.id==="living" ? r.x+150 : r.x+r.w/2;
    var tly = r.id==="hall" ? r.y+r.h/2 : r.y+36;
    ctx.fillText(r.name, tlx, tly);
  }
  // little Zoomy & Doodle on title map
  ctx.restore();

  // store title map transform for hit tests
  titleMap = {ox:ox,oy:oy,z:z};

  drawBtn(W/2-240, H-100, 480, 70, "#2f8f6a", "Clean the Whole House!", "house");
  drawBtn(W-72, 16, 56, 56, "rgba(20,40,40,0.45)", "muteicon", "mute");

  ctx.fillStyle="rgba(20,40,40,0.8)";
  ctx.font="600 16px -apple-system,Trebuchet MS,sans-serif";
  ctx.textAlign="center";
  ctx.fillText("Tap a room to clean just that one.  Arrow keys work too.", W/2, H-18);
}
var titleMap={ox:0,oy:0,z:1};

function shade(hex,f){
  var n=parseInt(hex.slice(1),16), r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  r=clamp(r*f,0,255)|0; g=clamp(g*f,0,255)|0; b=clamp(b*f,0,255)|0;
  return "rgb("+r+","+g+","+b+")";
}

function drawPause(){
  ctx.fillStyle="rgba(10,20,24,0.55)";
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#f4fff6";
  ctx.font="800 56px -apple-system,'Chalkboard SE',sans-serif";
  ctx.textAlign="center";
  ctx.fillText("Paused", W/2, H/2-80);
  drawBtn(W/2-160, H/2-20, 320, 64, "#2f8f6a", "Keep cleaning", "resume");
  drawBtn(W/2-160, H/2+60, 320, 64, "#2b4a58", "Room select", "menu");
}
function drawResult(){
  ctx.fillStyle="rgba(10,20,24,0.5)";
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#fff8e0";
  ctx.font="800 52px -apple-system,'Chalkboard SE',sans-serif";
  ctx.textAlign="center";
  ctx.fillText("Nice and clean!", W/2, H/2-140);
  // stars
  for(var i=0;i<3;i++){
    ctx.fillStyle = i<starsEarned ? "#ffd24a" : "rgba(255,255,255,0.25)";
    starPath(W/2-90+i*90, H/2-60, 36, 16, 5); ctx.fill();
    if (i<starsEarned){ ctx.strokeStyle="#e0a010"; ctx.lineWidth=3; starPath(W/2-90+i*90, H/2-60, 36, 16, 5); ctx.stroke(); }
  }
  ctx.fillStyle="#eef6ff";
  ctx.font="700 24px -apple-system,Trebuchet MS,sans-serif";
  wrapText(resultWhy, W/2, H/2+10, 700, 30);
  drawBtn(W/2-330, H/2+90, 300, 64, "#2f8f6a", "Play again", "again");
  drawBtn(W/2+30,  H/2+90, 300, 64, "#2b4a58", "Pick a room", "menu");
}
function wrapText(t,x,y,max,lh){
  var words=t.split(" "), line="", i, w;
  ctx.textAlign="center";
  for(i=0;i<words.length;i++){
    w=line+words[i]+" ";
    if (ctx.measureText(w).width>max && line){ ctx.fillText(line,x,y); line=words[i]+" "; y+=lh; }
    else line=w;
  }
  ctx.fillText(line,x,y);
}

/* ---------------- Input ---------------- */
function canvasPt(e){
  var rec=canvas.getBoundingClientRect();
  var x=(e.clientX-rec.left)*(W/rec.width);
  var y=(e.clientY-rec.top)*(H/rec.height);
  return {x:x,y:y};
}
function hitUI(x,y){
  for (var i=uiHotspots.length-1;i>=0;i--){
    var h=uiHotspots[i];
    if (x>=h.x && x<=h.x+h.w && y>=h.y && y<=h.y+h.h) return h.id;
  }
  return null;
}
function onDown(e){
  firstInput=true; resumeAudio(); startHum();
  var p=canvasPt(e);
  var id=hitUI(p.x,p.y);
  if (id){ handleUI(id); return; }
  if (state==="title"){
    var wx=(p.x-titleMap.ox)/titleMap.z, wy=(p.y-titleMap.oy)/titleMap.z;
    var r=roomAt(wx,wy);
    if (r){ sfxClick(); resetRun(r.id); }
    return;
  }
  if (state==="play"){
    var w=screenToWorld(p.x,p.y);
    pointer={sx:p.x,sy:p.y,wx:w.x,wy:w.y,id:e.pointerId};
    try{ canvas.setPointerCapture(e.pointerId); }catch(err){}
  }
}
function onMove(e){
  var p=canvasPt(e);
  if (state==="title"){
    var wx=(p.x-titleMap.ox)/titleMap.z, wy=(p.y-titleMap.oy)/titleMap.z;
    hoverRoom=roomAt(wx,wy);
  }
  if (pointer && (e.pointerId===pointer.id || e.pointerId==null)){
    var w=screenToWorld(p.x,p.y);
    pointer.sx=p.x; pointer.sy=p.y; pointer.wx=w.x; pointer.wy=w.y;
  }
}
function onUp(e){
  if (pointer && (e.pointerId===pointer.id || !e.pointerId)) pointer=null;
}
function handleUI(id){
  sfxClick();
  if (id==="mute"){ setMute(!mute); return; }
  if (id==="house"){ resetRun("house"); return; }
  if (id==="back" || id==="menu"){ state="title"; setHum(false,false); pointer=null; return; }
  if (id==="pause"){ state="pause"; setHum(false,false); return; }
  if (id==="resume"){ state="play"; setHum(true,false); return; }
  if (id==="again"){ resetRun(mode); return; }
}

canvas.addEventListener("pointerdown", onDown);
canvas.addEventListener("pointermove", onMove);
window.addEventListener("pointerup", onUp);
window.addEventListener("pointercancel", onUp);
window.addEventListener("keydown", function(e){
  keys[e.key]=true;
  firstInput=true; resumeAudio();
  if (e.key==="Escape"){
    if (state==="play") handleUI("pause");
    else if (state==="pause") handleUI("resume");
  }
  if (e.key==="m"||e.key==="M") setMute(!mute);
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].indexOf(e.key)>=0) e.preventDefault();
});
window.addEventListener("keyup", function(e){ keys[e.key]=false; });

/* ---------------- Loop ---------------- */
function loop(t){
  if (!lastT) lastT=t;
  var dt=Math.min(0.05,(t-lastT)/1000);
  lastT=t;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

resize();
requestAnimationFrame(loop);

/* Test hooks for the playtest */
window.__ZOOMY = {
  start: function(id){ firstInput=true; resumeAudio(); resetRun(id||"house"); },
  state: function(){ return {
    screen:state, mode:mode, battery:battery,
    clean:cleanRatio(), left:crumbsLeft(), toys:foundToys, toyTotal:toys?toys.length:0,
    x:zoomy&&zoomy.x, y:zoomy&&zoomy.y, stars:starsEarned, returning:returning,
    stuck:stuckTimer, rooms:ROOMS.map(function(r){return r.id;})
  }; },
  go: function(x,y){ if(zoomy){ zoomy.x=x; zoomy.y=y; zoomy.vx=0; zoomy.vy=0; } },
  aim: function(x,y){ pointer={sx:0,sy:0,wx:x,wy:y,id:1}; },
  clearAim: function(){ pointer=null; },
  walls: function(){ return WALLS.concat(FURN); },
  hazards: function(){ return hazards; },
  doodlePos: function(){ return doodle&&{x:doodle.x,y:doodle.y,state:doodle.state}; },
  charge: function(){ battery=1; returning=false; },
  setBattery: function(v){ battery=v; },
  gatherAll: function(){
    var i; for(i=0;i<crumbs.length;i++) crumbs[i].got=true;
    for(i=0;i<toys.length;i++){ if(!toys[i].got){ toys[i].got=true; foundToys++; } }
  }
};
})();
