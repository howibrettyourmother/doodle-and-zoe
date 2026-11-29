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
/* Floor plan traced from the Saros 20 vacuum map (room shapes,
   doorways, and the dock in the dining room). No house photos included. */
var WW = 1170, WH = 1100;
var WALL_T = 14;
var CELL = 4;

var ROOMS = [
  {id:"kitchen",name:"Kitchen",x:140,y:8,w:368,h:564,cx:338,cy:270,floor:"#8fc0f0",trim:"#5a8fc8",rects:[{"x":140,"y":8,"w":368,"h":112},{"x":140,"y":120,"w":36,"h":4},{"x":208,"y":120,"w":300,"h":4},{"x":140,"y":124,"w":32,"h":16},{"x":212,"y":124,"w":296,"h":152},{"x":172,"y":128,"w":4,"h":140},{"x":208,"y":128,"w":4,"h":408},{"x":176,"y":132,"w":32,"h":136},{"x":148,"y":140,"w":24,"h":4},{"x":152,"y":144,"w":20,"h":124},{"x":184,"y":268,"w":24,"h":4},{"x":188,"y":272,"w":20,"h":200},{"x":212,"y":276,"w":56,"h":4},{"x":276,"y":276,"w":232,"h":4},{"x":212,"y":280,"w":52,"h":256},{"x":280,"y":280,"w":228,"h":256},{"x":264,"y":288,"w":4,"h":248},{"x":276,"y":288,"w":4,"h":248},{"x":268,"y":292,"w":8,"h":244},{"x":192,"y":472,"w":16,"h":52},{"x":204,"y":524,"w":4,"h":12},{"x":340,"y":536,"w":168,"h":28},{"x":340,"y":564,"w":164,"h":4},{"x":392,"y":568,"w":4,"h":4}]},
  {id:"dining",name:"Dining",x:16,y:468,w:496,h:352,cx:242,cy:666,floor:"#e8c56a",trim:"#c9a040",rects:[{"x":16,"y":468,"w":172,"h":352},{"x":188,"y":472,"w":4,"h":348},{"x":192,"y":524,"w":12,"h":296},{"x":204,"y":536,"w":136,"h":32},{"x":204,"y":568,"w":76,"h":4},{"x":296,"y":568,"w":96,"h":4},{"x":396,"y":568,"w":112,"h":72},{"x":204,"y":572,"w":72,"h":60},{"x":300,"y":572,"w":96,"h":248},{"x":276,"y":584,"w":4,"h":236},{"x":296,"y":584,"w":4,"h":236},{"x":280,"y":588,"w":4,"h":232},{"x":284,"y":592,"w":8,"h":228},{"x":292,"y":596,"w":4,"h":224},{"x":204,"y":632,"w":44,"h":4},{"x":260,"y":632,"w":16,"h":4},{"x":204,"y":636,"w":40,"h":184},{"x":264,"y":636,"w":12,"h":184},{"x":396,"y":640,"w":108,"h":24},{"x":244,"y":644,"w":4,"h":40},{"x":260,"y":644,"w":4,"h":44},{"x":248,"y":648,"w":4,"h":16},{"x":256,"y":648,"w":4,"h":36},{"x":252,"y":652,"w":4,"h":8},{"x":396,"y":664,"w":104,"h":156},{"x":248,"y":668,"w":4,"h":12},{"x":252,"y":672,"w":4,"h":8},{"x":500,"y":672,"w":4,"h":4},{"x":500,"y":684,"w":8,"h":80},{"x":244,"y":692,"w":4,"h":128},{"x":260,"y":692,"w":4,"h":128},{"x":248,"y":696,"w":4,"h":124},{"x":256,"y":696,"w":4,"h":124},{"x":252,"y":700,"w":4,"h":120},{"x":500,"y":764,"w":4,"h":56},{"x":504,"y":772,"w":4,"h":48},{"x":508,"y":808,"w":4,"h":12}]},
  {id:"living",name:"Living Room",x:500,y:416,w:276,h:400,cx:634,cy:634,floor:"#6ad8d0",trim:"#3aafa8",rects:[{"x":516,"y":416,"w":12,"h":392},{"x":508,"y":420,"w":8,"h":388},{"x":528,"y":420,"w":48,"h":172},{"x":724,"y":460,"w":44,"h":40},{"x":720,"y":472,"w":4,"h":336},{"x":576,"y":476,"w":16,"h":116},{"x":672,"y":476,"w":12,"h":332},{"x":708,"y":476,"w":12,"h":332},{"x":592,"y":480,"w":4,"h":192},{"x":668,"y":480,"w":4,"h":4},{"x":684,"y":480,"w":4,"h":328},{"x":704,"y":480,"w":4,"h":328},{"x":596,"y":484,"w":4,"h":188},{"x":700,"y":484,"w":4,"h":324},{"x":600,"y":488,"w":72,"h":188},{"x":688,"y":488,"w":12,"h":320},{"x":724,"y":500,"w":40,"h":308},{"x":504,"y":564,"w":4,"h":4},{"x":764,"y":588,"w":4,"h":8},{"x":528,"y":592,"w":32,"h":4},{"x":580,"y":592,"w":12,"h":4},{"x":528,"y":596,"w":28,"h":32},{"x":584,"y":596,"w":8,"h":80},{"x":556,"y":604,"w":4,"h":20},{"x":764,"y":604,"w":4,"h":204},{"x":580,"y":608,"w":4,"h":200},{"x":560,"y":612,"w":4,"h":28},{"x":576,"y":612,"w":4,"h":196},{"x":564,"y":616,"w":12,"h":24},{"x":528,"y":628,"w":24,"h":12},{"x":504,"y":640,"w":4,"h":44},{"x":528,"y":640,"w":20,"h":168},{"x":768,"y":648,"w":4,"h":72},{"x":772,"y":652,"w":4,"h":8},{"x":500,"y":664,"w":4,"h":8},{"x":772,"y":664,"w":4,"h":52},{"x":500,"y":676,"w":4,"h":8},{"x":584,"y":676,"w":4,"h":132},{"x":604,"y":676,"w":68,"h":132},{"x":572,"y":684,"w":4,"h":124},{"x":568,"y":688,"w":4,"h":120},{"x":588,"y":688,"w":4,"h":120},{"x":600,"y":688,"w":4,"h":120},{"x":548,"y":692,"w":20,"h":116},{"x":592,"y":692,"w":8,"h":116},{"x":768,"y":724,"w":4,"h":84},{"x":772,"y":728,"w":4,"h":80},{"x":504,"y":764,"w":4,"h":8},{"x":512,"y":808,"w":8,"h":4},{"x":512,"y":812,"w":4,"h":4}]},
  {id:"hall",name:"Hallway",x:508,y:8,w:500,h:640,cx:742,cy:350,floor:"#e09070",trim:"#c07050",rects:[{"x":720,"y":8,"w":212,"h":32},{"x":932,"y":12,"w":4,"h":240},{"x":720,"y":40,"w":8,"h":420},{"x":892,"y":40,"w":40,"h":4},{"x":896,"y":44,"w":36,"h":8},{"x":900,"y":52,"w":32,"h":4},{"x":904,"y":56,"w":12,"h":4},{"x":920,"y":56,"w":12,"h":4},{"x":908,"y":60,"w":12,"h":4},{"x":924,"y":60,"w":8,"h":20},{"x":912,"y":64,"w":12,"h":4},{"x":916,"y":68,"w":8,"h":4},{"x":920,"y":72,"w":4,"h":4},{"x":928,"y":80,"w":4,"h":172},{"x":728,"y":84,"w":60,"h":4},{"x":728,"y":88,"w":28,"h":4},{"x":768,"y":88,"w":12,"h":4},{"x":728,"y":92,"w":24,"h":4},{"x":728,"y":96,"w":8,"h":4},{"x":728,"y":100,"w":4,"h":4},{"x":924,"y":192,"w":4,"h":28},{"x":716,"y":200,"w":4,"h":276},{"x":920,"y":200,"w":4,"h":20},{"x":508,"y":204,"w":188,"h":212},{"x":712,"y":204,"w":4,"h":272},{"x":916,"y":204,"w":4,"h":16},{"x":696,"y":208,"w":16,"h":268},{"x":912,"y":208,"w":4,"h":12},{"x":900,"y":212,"w":12,"h":8},{"x":728,"y":236,"w":4,"h":76},{"x":732,"y":240,"w":24,"h":72},{"x":928,"y":296,"w":4,"h":224},{"x":920,"y":300,"w":8,"h":224},{"x":932,"y":300,"w":4,"h":180},{"x":756,"y":304,"w":4,"h":8},{"x":916,"y":304,"w":4,"h":220},{"x":752,"y":312,"w":4,"h":4},{"x":936,"y":312,"w":8,"h":168},{"x":972,"y":312,"w":4,"h":124},{"x":988,"y":312,"w":4,"h":128},{"x":944,"y":316,"w":28,"h":120},{"x":976,"y":316,"w":12,"h":116},{"x":748,"y":340,"w":8,"h":12},{"x":728,"y":344,"w":4,"h":116},{"x":732,"y":352,"w":20,"h":108},{"x":864,"y":352,"w":12,"h":200},{"x":752,"y":356,"w":8,"h":104},{"x":876,"y":356,"w":40,"h":168},{"x":760,"y":360,"w":104,"h":100},{"x":992,"y":388,"w":8,"h":48},{"x":1004,"y":404,"w":4,"h":12},{"x":1000,"y":412,"w":4,"h":20},{"x":508,"y":416,"w":8,"h":4},{"x":528,"y":416,"w":168,"h":4},{"x":576,"y":420,"w":120,"h":56},{"x":1004,"y":424,"w":4,"h":4},{"x":980,"y":432,"w":8,"h":4},{"x":944,"y":436,"w":24,"h":4},{"x":984,"y":436,"w":4,"h":4},{"x":992,"y":436,"w":4,"h":4},{"x":944,"y":440,"w":20,"h":8},{"x":944,"y":448,"w":16,"h":32},{"x":960,"y":452,"w":4,"h":32},{"x":720,"y":460,"w":4,"h":12},{"x":768,"y":460,"w":96,"h":104},{"x":964,"y":460,"w":4,"h":24},{"x":988,"y":460,"w":16,"h":20},{"x":968,"y":464,"w":20,"h":16},{"x":1004,"y":464,"w":4,"h":4},{"x":592,"y":476,"w":80,"h":4},{"x":684,"y":476,"w":24,"h":4},{"x":596,"y":480,"w":72,"h":4},{"x":688,"y":480,"w":16,"h":4},{"x":940,"y":480,"w":8,"h":4},{"x":952,"y":480,"w":8,"h":4},{"x":968,"y":480,"w":4,"h":4},{"x":980,"y":480,"w":4,"h":4},{"x":600,"y":484,"w":72,"h":4},{"x":688,"y":484,"w":12,"h":4},{"x":764,"y":500,"w":4,"h":88},{"x":876,"y":524,"w":12,"h":8},{"x":864,"y":552,"w":4,"h":4},{"x":768,"y":564,"w":72,"h":16},{"x":768,"y":580,"w":68,"h":4},{"x":768,"y":584,"w":56,"h":24},{"x":764,"y":596,"w":4,"h":8},{"x":768,"y":608,"w":4,"h":40}]},
  {id:"zoe",name:"Zoe's Bedroom",x:728,y:40,w:208,h:320,cx:826,cy:198,floor:"#3ad0c8",trim:"#1aa8a0",rects:[{"x":728,"y":40,"w":164,"h":44},{"x":892,"y":44,"w":4,"h":144},{"x":896,"y":52,"w":4,"h":132},{"x":900,"y":56,"w":4,"h":124},{"x":904,"y":60,"w":4,"h":120},{"x":908,"y":64,"w":4,"h":116},{"x":912,"y":68,"w":4,"h":116},{"x":916,"y":72,"w":4,"h":116},{"x":920,"y":76,"w":4,"h":116},{"x":924,"y":80,"w":4,"h":112},{"x":788,"y":84,"w":44,"h":32},{"x":836,"y":84,"w":56,"h":52},{"x":756,"y":88,"w":12,"h":216},{"x":780,"y":88,"w":8,"h":64},{"x":832,"y":88,"w":4,"h":56},{"x":752,"y":92,"w":4,"h":148},{"x":768,"y":92,"w":12,"h":72},{"x":736,"y":96,"w":16,"h":144},{"x":732,"y":100,"w":4,"h":140},{"x":728,"y":104,"w":4,"h":132},{"x":788,"y":116,"w":20,"h":4},{"x":816,"y":116,"w":16,"h":4},{"x":788,"y":120,"w":16,"h":32},{"x":820,"y":120,"w":12,"h":28},{"x":804,"y":132,"w":4,"h":28},{"x":816,"y":132,"w":4,"h":228},{"x":808,"y":136,"w":8,"h":36},{"x":840,"y":136,"w":52,"h":216},{"x":836,"y":140,"w":4,"h":4},{"x":820,"y":148,"w":8,"h":212},{"x":800,"y":152,"w":4,"h":4},{"x":836,"y":152,"w":4,"h":24},{"x":832,"y":160,"w":4,"h":12},{"x":768,"y":164,"w":8,"h":12},{"x":828,"y":164,"w":4,"h":4},{"x":812,"y":172,"w":4,"h":4},{"x":768,"y":176,"w":4,"h":184},{"x":772,"y":180,"w":44,"h":180},{"x":828,"y":180,"w":12,"h":180},{"x":892,"y":204,"w":4,"h":152},{"x":896,"y":208,"w":4,"h":148},{"x":900,"y":220,"w":28,"h":80},{"x":928,"y":252,"w":8,"h":24},{"x":928,"y":276,"w":4,"h":20},{"x":900,"y":300,"w":20,"h":4},{"x":760,"y":304,"w":8,"h":56},{"x":900,"y":304,"w":16,"h":52},{"x":728,"y":312,"w":24,"h":28},{"x":756,"y":312,"w":4,"h":44},{"x":752,"y":316,"w":4,"h":24},{"x":728,"y":340,"w":20,"h":4},{"x":732,"y":344,"w":16,"h":8},{"x":752,"y":352,"w":4,"h":4},{"x":840,"y":352,"w":24,"h":8},{"x":876,"y":352,"w":16,"h":4}]},
  {id:"alex",name:"Alex's Bedroom",x:932,y:8,w:236,h:404,cx:1042,cy:190,floor:"#7eb6f0",trim:"#4a88c8",rects:[{"x":932,"y":8,"w":212,"h":4},{"x":936,"y":12,"w":208,"h":164},{"x":936,"y":176,"w":112,"h":136},{"x":1056,"y":176,"w":88,"h":4},{"x":1060,"y":180,"w":88,"h":32},{"x":1148,"y":184,"w":4,"h":24},{"x":1056,"y":188,"w":4,"h":224},{"x":1152,"y":188,"w":12,"h":20},{"x":1048,"y":192,"w":8,"h":220},{"x":1164,"y":192,"w":4,"h":16},{"x":1060,"y":212,"w":84,"h":184},{"x":1144,"y":216,"w":4,"h":24},{"x":932,"y":276,"w":4,"h":24},{"x":944,"y":312,"w":28,"h":4},{"x":976,"y":312,"w":12,"h":4},{"x":992,"y":312,"w":56,"h":76},{"x":1060,"y":396,"w":28,"h":16}]},
  {id:"kidsBath",name:"Kids Bathroom",x:1000,y:388,w:144,h:128,cx:1070,cy:454,floor:"#7ae0d6",trim:"#40b8b0",rects:[{"x":1000,"y":388,"w":48,"h":16},{"x":1088,"y":396,"w":56,"h":120},{"x":1000,"y":404,"w":4,"h":8},{"x":1008,"y":404,"w":40,"h":112},{"x":1048,"y":412,"w":40,"h":104},{"x":1004,"y":416,"w":4,"h":8},{"x":1004,"y":428,"w":4,"h":36},{"x":1004,"y":468,"w":4,"h":48},{"x":1000,"y":480,"w":4,"h":36}]},
  {id:"master",name:"Master Bedroom",x:772,y:480,w:372,h:376,cx:982,cy:674,floor:"#a8c8ee",trim:"#6a94c0",rects:[{"x":932,"y":480,"w":8,"h":332},{"x":948,"y":480,"w":4,"h":332},{"x":972,"y":480,"w":8,"h":332},{"x":984,"y":480,"w":16,"h":332},{"x":940,"y":484,"w":8,"h":328},{"x":952,"y":484,"w":20,"h":328},{"x":980,"y":484,"w":4,"h":328},{"x":1000,"y":516,"w":144,"h":152},{"x":928,"y":520,"w":4,"h":292},{"x":888,"y":524,"w":40,"h":288},{"x":876,"y":532,"w":12,"h":280},{"x":868,"y":552,"w":8,"h":260},{"x":864,"y":556,"w":4,"h":256},{"x":840,"y":564,"w":24,"h":248},{"x":836,"y":580,"w":4,"h":232},{"x":824,"y":584,"w":12,"h":228},{"x":772,"y":608,"w":52,"h":44},{"x":776,"y":652,"w":48,"h":72},{"x":772,"y":660,"w":4,"h":4},{"x":1000,"y":668,"w":44,"h":180},{"x":1052,"y":668,"w":92,"h":188},{"x":1044,"y":676,"w":8,"h":180},{"x":772,"y":716,"w":4,"h":8},{"x":816,"y":724,"w":8,"h":4},{"x":820,"y":728,"w":4,"h":80},{"x":1004,"y":848,"w":40,"h":8}]},
  {id:"masterBath",name:"Master Bath",x:776,y:808,w:368,h:260,cx:950,cy:942,floor:"#e8a894",trim:"#c07868",rects:[{"x":776,"y":808,"w":48,"h":256},{"x":824,"y":812,"w":176,"h":36},{"x":824,"y":848,"w":104,"h":4},{"x":932,"y":848,"w":72,"h":4},{"x":824,"y":852,"w":100,"h":212},{"x":936,"y":852,"w":52,"h":4},{"x":996,"y":852,"w":8,"h":4},{"x":936,"y":856,"w":48,"h":28},{"x":1000,"y":856,"w":144,"h":208},{"x":924,"y":860,"w":4,"h":204},{"x":932,"y":860,"w":4,"h":204},{"x":984,"y":860,"w":4,"h":204},{"x":996,"y":860,"w":4,"h":204},{"x":928,"y":864,"w":4,"h":200},{"x":988,"y":864,"w":8,"h":200},{"x":936,"y":884,"w":20,"h":180},{"x":956,"y":892,"w":28,"h":172},{"x":904,"y":1064,"w":16,"h":4}]}
];
var ROOM_BY = {};
for (var i=0;i<ROOMS.length;i++) ROOM_BY[ROOMS[i].id] = ROOMS[i];
ROOM_BY.living.cy = 545;
ROOM_BY.kidsBath.name = "Kids Bath";
ROOM_BY.hall.cy = 300;
ROOM_BY.hall.cx = 700;

var DOCK = {"x":272,"y":548,"w":56,"h":58};

var FURN = [{"x":268,"y":300,"w":120,"h":78,"c":"#d9b07a","k":"island"},{"x":200,"y":28,"w":220,"h":32,"c":"#c8b48a","k":"counter"},{"x":300,"y":660,"w":110,"h":110,"c":"#c4895a","k":"table"},{"x":580,"y":700,"w":140,"h":56,"c":"#4e9a8e","k":"couch"},{"x":620,"y":620,"w":90,"h":54,"c":"#c4895a","k":"table"},{"x":790,"y":130,"w":90,"h":130,"c":"#2cb8ae","k":"bed"},{"x":1000,"y":80,"w":100,"h":140,"c":"#6aa6d8","k":"bed"},{"x":1080,"y":40,"w":60,"h":50,"c":"#8eb4d8","k":"desk"},{"x":930,"y":620,"w":140,"h":110,"c":"#8eb0d6","k":"bed"},{"x":1080,"y":472,"w":52,"h":28,"c":"#7cc4b8","k":"vanity"},{"x":800,"y":930,"w":110,"h":40,"c":"#d4a090","k":"vanity"},{"x":1000,"y":980,"w":90,"h":50,"c":"#e0b0a0","k":"tub"},{"x":441,"y":370,"w":58,"h":154,"c":"#c44a4a","k":"nogo"},{"x":175,"y":117,"w":24,"h":16,"c":"#c44a4a","k":"nogo"}];

var RUGS = [{"x":560,"y":500,"w":180,"h":170,"c":"#d98a68"}];

var DOORS = [{"a":"kitchen","b":"hall","orient":"v","x":506,"y":210,"len":100},{"a":"kitchen","b":"dining","orient":"h","x":348,"y":568,"len":150},{"a":"dining","b":"living","orient":"v","x":508,"y":580,"len":220},{"a":"living","b":"hall","orient":"h","x":520,"y":416,"len":110},{"a":"hall","b":"zoe","orient":"h","x":780,"y":360,"len":90},{"a":"hall","b":"alex","orient":"h","x":932,"y":312,"len":80},{"a":"hall","b":"kidsBath","orient":"v","x":1000,"y":392,"len":80},{"a":"hall","b":"master","orient":"h","x":772,"y":608,"len":80},{"a":"master","b":"masterBath","orient":"h","x":860,"y":812,"len":160}];

var WALLS = [];
var ROOM_GRID = null, BLOCK_GRID = null, GW = 0, GH = 0;

function inDoorOpening(px,py,pad){
  pad = pad||12;
  var i,d;
  for(i=0;i<DOORS.length;i++){
    d=DOORS[i];
    if (d.orient==="v"){
      if (Math.abs(px-d.x)<=pad+8 && py>=d.y-pad && py<=d.y+d.len+pad) return true;
    } else {
      if (Math.abs(py-d.y)<=pad+8 && px>=d.x-pad && px<=d.x+d.len+pad) return true;
    }
  }
  return false;
}

function buildMapGrid(){
  GW = Math.ceil(WW/CELL); GH = Math.ceil(WH/CELL);
  ROOM_GRID = new Int8Array(GW*GH);
  var i,k,x,y,x0,y0,x1,y1,r,rc,idx;
  for(i=0;i<ROOM_GRID.length;i++) ROOM_GRID[i]=-1;
  for(i=0;i<ROOMS.length;i++){
    r=ROOMS[i];
    for(k=0;k<r.rects.length;k++){
      rc=r.rects[k];
      x0=Math.max(0,rc.x/CELL|0); y0=Math.max(0,rc.y/CELL|0);
      x1=Math.min(GW,(rc.x+rc.w+CELL-1)/CELL|0); y1=Math.min(GH,(rc.y+rc.h+CELL-1)/CELL|0);
      for(y=y0;y<y1;y++) for(x=x0;x<x1;x++) ROOM_GRID[y*GW+x]=i;
    }
  }
  var dirs=[[-1,0],[1,0],[0,-1],[0,1]];
  // The hallway does not wrap over Zoe's bedroom; clip classification bleed.
  var hallId=-1, zoeId=-1, alexId=-1;
  for(i=0;i<ROOMS.length;i++){
    if(ROOMS[i].id==="hall") hallId=i;
    if(ROOMS[i].id==="zoe") zoeId=i;
    if(ROOMS[i].id==="alex") alexId=i;
  }
  for(y=0;y<Math.ceil(48/CELL);y++){
    for(x=Math.floor(708/CELL);x<GW;x++){
      if(ROOM_GRID[y*GW+x]!==hallId) continue;
      ROOM_GRID[y*GW+x] = (x*CELL>=928) ? alexId : zoeId;
    }
  }
  // Flood-fill enclosed holes (icons, labels) to the nearest room.
  var outside=new Uint8Array(GW*GH), stack=[], sp=0;
  function pushOut(x,y){
    if(x<0||y<0||x>=GW||y>=GH) return;
    idx=y*GW+x;
    if(outside[idx]||ROOM_GRID[idx]>=0) return;
    outside[idx]=1; stack.push(x,y);
  }
  for(x=0;x<GW;x++){ pushOut(x,0); pushOut(x,GH-1); }
  for(y=0;y<GH;y++){ pushOut(0,y); pushOut(GW-1,y); }
  while(stack.length){
    y=stack.pop(); x=stack.pop();
    pushOut(x-1,y); pushOut(x+1,y); pushOut(x,y-1); pushOut(x,y+1);
  }
  function nearestRoom(x,y){
    var rad,dx,dy,xx,yy,id;
    for(rad=1;rad<=12;rad++){
      for(dy=-rad;dy<=rad;dy++) for(dx=-rad;dx<=rad;dx++){
        if(Math.abs(dx)!==rad && Math.abs(dy)!==rad) continue;
        xx=x+dx; yy=y+dy;
        if(xx<0||yy<0||xx>=GW||yy>=GH) continue;
        id=ROOM_GRID[yy*GW+xx];
        if(id>=0) return id;
      }
    }
    return -1;
  }
  for(y=0;y<GH;y++) for(x=0;x<GW;x++){
    idx=y*GW+x;
    if(ROOM_GRID[idx]>=0 || outside[idx]) continue;
    var nr=nearestRoom(x,y);
    if(nr>=0) ROOM_GRID[idx]=nr;
  }
  BLOCK_GRID = new Uint8Array(GW*GH);
  for(i=0;i<BLOCK_GRID.length;i++) if(ROOM_GRID[i]<0) BLOCK_GRID[i]=1;
  for(y=0;y<GH;y++){
    for(x=0;x<GW;x++){
      var a=ROOM_GRID[y*GW+x];
      if(x<GW-1){
        var b=ROOM_GRID[y*GW+x+1];
        if(a!==b && (a>=0||b>=0) && !inDoorOpening((x+1)*CELL, y*CELL+CELL/2, 14)){
          if(a>=0) BLOCK_GRID[y*GW+x]=1;
          if(b>=0) BLOCK_GRID[y*GW+x+1]=1;
        }
      }
      if(y<GH-1){
        var b2=ROOM_GRID[(y+1)*GW+x];
        if(a!==b2 && (a>=0||b2>=0) && !inDoorOpening(x*CELL+CELL/2, (y+1)*CELL, 14)){
          if(a>=0) BLOCK_GRID[y*GW+x]=1;
          if(b2>=0) BLOCK_GRID[(y+1)*GW+x]=1;
        }
      }
    }
  }
  for(i=0;i<FURN.length;i++){
    var f=FURN[i];
    x0=Math.max(0,f.x/CELL|0); y0=Math.max(0,f.y/CELL|0);
    x1=Math.min(GW,(f.x+f.w+CELL-1)/CELL|0); y1=Math.min(GH,(f.y+f.h+CELL-1)/CELL|0);
    for(y=y0;y<y1;y++) for(x=x0;x<x1;x++) BLOCK_GRID[y*GW+x]=1;
  }
  // Punch walkable corridors at every doorway and fill any void gaps there.
  function paintCorridor(px0,py0,px1,py1, idA, idB){
    var xa=Math.max(0,Math.min(px0,px1)/CELL|0), ya=Math.max(0,Math.min(py0,py1)/CELL|0);
    var xb=Math.min(GW,(Math.max(px0,px1)/CELL|0)+1), yb=Math.min(GH,(Math.max(py0,py1)/CELL|0)+1);
    var xx,yy,ii,id;
    for(yy=ya;yy<yb;yy++) for(xx=xa;xx<xb;xx++){
      ii=yy*GW+xx;
      if(ROOM_GRID[ii]<0){
        id=nearestRoom(xx,yy);
        if(id!==idA && id!==idB && idA>=0) id=idA;
        if(id>=0) ROOM_GRID[ii]=id;
      }
      // keep furniture blocked except we want doors clear: skip if this cell is furniture
      if(!inFurnCell(xx,yy) && ROOM_GRID[ii]>=0) BLOCK_GRID[ii]=0;
    }
  }
  function inFurnCell(x,y){
    var px=x*CELL+CELL/2, py=y*CELL+CELL/2, fi,f;
    for(fi=0;fi<FURN.length;fi++){
      f=FURN[fi];
      if(px>=f.x&&px<f.x+f.w&&py>=f.y&&py<f.y+f.h) return true;
    }
    return false;
  }
  function roomIndex(id){ var t; for(t=0;t<ROOMS.length;t++) if(ROOMS[t].id===id) return t; return 0; }
  var d,half=40;
  for(i=0;i<DOORS.length;i++){
    d=DOORS[i];
    if(d.orient==="v") paintCorridor(d.x-half, d.y, d.x+half, d.y+d.len, roomIndex(d.a), roomIndex(d.b));
    else paintCorridor(d.x, d.y-half, d.x+d.len, d.y+half, roomIndex(d.a), roomIndex(d.b));
  }
  // Extra clearance at the stepped hall-to-master approach
  paintCorridor(760, 575, 860, 660, roomIndex("hall"), roomIndex("master"));
  // Living-hall opening is irregular; punch a deeper, wider passage
  paintCorridor(515, 370, 650, 530, roomIndex("living"), roomIndex("hall"));
  // Kids bath west door had a void pocket from the threshold
  paintCorridor(940, 378, 1080, 515, roomIndex("kidsBath"), roomIndex("hall"));
  paintCorridor(236, 620, 272, 710, roomIndex("dining"), roomIndex("dining"));
  // Unblock tiny interior wall islands (icons) that aren't furniture or real walls
  var xx,yy,ii,rad,dx,dy,nid,nearOther,nearOut,nearFloor2,allSame;
  for(yy=2;yy<GH-2;yy++) for(xx=2;xx<GW-2;xx++){
    ii=yy*GW+xx;
    if(!BLOCK_GRID[ii] || inFurnCell(xx,yy)) continue;
    nid=ROOM_GRID[ii];
    nearOther=0; nearOut=0; nearFloor2=0;
    for(dy=-2;dy<=2;dy++) for(dx=-2;dx<=2;dx++){
      var n=ROOM_GRID[(yy+dy)*GW+(xx+dx)];
      var b=BLOCK_GRID[(yy+dy)*GW+(xx+dx)];
      if(n<0) nearOut++;
      else if(nid>=0 && n!==nid) nearOther++;
      else if(n>=0 && !b) nearFloor2++;
    }
    if(nearFloor2>=8 && nearOther<=2 && nearOut<=2){
      if(nid<0){
        var nr=nearestRoom(xx,yy);
        if(nr>=0) ROOM_GRID[ii]=nr;
      }
      BLOCK_GRID[ii]=0;
    }
  }
  // Eat leftover interior voids (icon holes) without filling exterior bays.
  var pass,changed,nroom,maj,mc,q,nb8=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
  for(pass=0;pass<16;pass++){
    changed=0;
    var nextR=new Int8Array(ROOM_GRID), nextB=new Uint8Array(BLOCK_GRID);
    for(yy=1;yy<GH-1;yy++) for(xx=1;xx<GW-1;xx++){
      ii=yy*GW+xx;
      if(ROOM_GRID[ii]>=0) continue;
      nroom=0; maj=-1; mc=0;
      var counts=[0,0,0,0,0,0,0,0,0,0];
      for(q=0;q<8;q++){
        var nid2=ROOM_GRID[(yy+nb8[q][1])*GW+(xx+nb8[q][0])];
        if(nid2<0) continue;
        nroom++;
        counts[nid2]++;
        if(counts[nid2]>mc){mc=counts[nid2]; maj=nid2;}
      }
      if(nroom>=5 && maj>=0){
        nextR[ii]=maj;
        if(!inFurnCell(xx,yy)) nextB[ii]=0;
        changed++;
      }
    }
    ROOM_GRID=nextR; BLOCK_GRID=nextB;
    if(!changed) break;
  }
  WALLS=[];
  var seen=new Uint8Array(GW*GH);
  function nearFloor(x,y,rad){
    var dx,dy,xx,yy;
    for(dy=-rad;dy<=rad;dy++) for(dx=-rad;dx<=rad;dx++){
      xx=x+dx; yy=y+dy;
      if(xx<0||yy<0||xx>=GW||yy>=GH) continue;
      if(ROOM_GRID[yy*GW+xx]>=0 && !BLOCK_GRID[yy*GW+xx]) return true;
    }
    return false;
  }
  function isWallCell(x,y){
    if(x<0||y<0||x>=GW||y>=GH) return false;
    if(!BLOCK_GRID[y*GW+x]) return false;
    if(inFurnCell(x,y)) return false;
    return nearFloor(x,y,3);
  }
  for(y=0;y<GH;y++) for(x=0;x<GW;x++){
    if(!isWallCell(x,y) || seen[y*GW+x]) continue;
    var maxw=1;
    while(x+maxw<GW && isWallCell(x+maxw,y) && !seen[y*GW+x+maxw]) maxw++;
    var maxh=1, good=true;
    while(y+maxh<GH && good){
      for(k=0;k<maxw;k++) if(!isWallCell(x+k,y+maxh) || seen[(y+maxh)*GW+x+k]){good=false;break;}
      if(good) maxh++;
    }
    var yy,xx;
    for(yy=y;yy<y+maxh;yy++) for(xx=x;xx<x+maxw;xx++) seen[yy*GW+xx]=1;
    WALLS.push({x:x*CELL,y:y*CELL,w:maxw*CELL,h:maxh*CELL});
  }
  // Rebuild room rects from the final grid so filled holes and door corridors draw as floor.
  var ri,sx,sy,sw,sh,sk,sgood,sxx,syy,seenR;
  for(ri=0;ri<ROOMS.length;ri++){
    seenR=new Uint8Array(GW*GH);
    var nlist=[];
    for(sy=0;sy<GH;sy++) for(sx=0;sx<GW;sx++){
      if(ROOM_GRID[sy*GW+sx]!==ri || seenR[sy*GW+sx]) continue;
      sw=1;
      while(sx+sw<GW && ROOM_GRID[sy*GW+sx+sw]===ri && !seenR[sy*GW+sx+sw]) sw++;
      sh=1; sgood=true;
      while(sy+sh<GH && sgood){
        for(sk=0;sk<sw;sk++) if(ROOM_GRID[(sy+sh)*GW+sx+sk]!==ri || seenR[(sy+sh)*GW+sx+sk]){sgood=false;break;}
        if(sgood) sh++;
      }
      for(syy=sy;syy<sy+sh;syy++) for(sxx=sx;sxx<sx+sw;sxx++) seenR[syy*GW+sxx]=1;
      nlist.push({x:sx*CELL,y:sy*CELL,w:sw*CELL,h:sh*CELL});
    }
    ROOMS[ri].rects=nlist;
  }
}
buildMapGrid();

function gridRoom(x,y){
  var gx=x/CELL|0, gy=y/CELL|0;
  if(!ROOM_GRID||gx<0||gy<0||gx>=GW||gy>=GH) return null;
  var id=ROOM_GRID[gy*GW+gx];
  return id>=0?ROOMS[id]:null;
}

/* ---------------- Helpers ---------------- */
function clamp(v,a,b){ return v<a?a:v>b?b:v; }
function lerp(a,b,t){ return a+(b-a)*t; }
function dist(ax,ay,bx,by){ var dx=ax-bx,dy=ay-by; return Math.sqrt(dx*dx+dy*dy); }
function rand(a,b){ return a+Math.random()*(b-a); }
function pick(arr){ return arr[arr.length*Math.random()|0]; }
function inRect(x,y,r){ return x>=r.x && x<=r.x+r.w && y>=r.y && y<=r.y+r.h; }
function inRoom(x,y,room){
  if (gridRoom(x,y)===room) return true;
  var R=room.rects,i;
  for(i=0;i<R.length;i++) if(inRect(x,y,R[i])) return true;
  return false;
}
function roomAt(x,y){
  var g=gridRoom(x,y);
  if(g) return g;
  var i;
  for (i=0;i<ROOMS.length;i++) if (inRoom(x,y,ROOMS[i])) return ROOMS[i];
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
function nearbyBlockedRects(x,y,r){
  var out=[], pad=r+CELL*2;
  var x0=Math.max(0,(x-pad)/CELL|0), y0=Math.max(0,(y-pad)/CELL|0);
  var x1=Math.min(GW,((x+pad)/CELL|0)+1), y1=Math.min(GH,((y+pad)/CELL|0)+1);
  var gx,gy,run,xx;
  for(gy=y0;gy<y1;gy++){
    gx=x0;
    while(gx<x1){
      if(!BLOCK_GRID[gy*GW+gx]){ gx++; continue; }
      run=gx;
      while(gx<x1 && BLOCK_GRID[gy*GW+gx]) gx++;
      out.push({x:run*CELL,y:gy*CELL,w:(gx-run)*CELL,h:CELL});
    }
  }
  return out;
}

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
    x: DOCK.x+DOCK.w/2, y: DOCK.y+DOCK.h+36,
    vx:0, vy:0, r:32, ang:-Math.PI/2, suck:0, face:"happy"
  };
  var zr=resolveCircleRects(zoomy.x,zoomy.y,zoomy.r,nearbyBlockedRects(zoomy.x,zoomy.y,zoomy.r));
  zoomy.x=zr.x; zoomy.y=zr.y;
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
    var n = room.id==="hall" ? 8 : room.id==="kidsBath"||room.id==="masterBath" ? 8 : room.id==="living"||room.id==="kitchen"||room.id==="dining" ? 20 : 14;
    var tries=0, p;
    while (crumbs.filter(function(c){return c.room===room.id;}).length<n && tries++<400){
      p=pickInRoom(room, 16);
      crumbs.push({x:p.x,y:p.y,got:false,kind:pick(types),room:room.id,wiggle:rand(0,6.28)});
    }
  }
}
function spawnHazards(){
  hazards=[];
  function add(kind,x,y,room){
    if (mode!=="house" && room!==mode && room!=="hall" && room!=="dining") return;
    hazards.push({kind:kind,x:x,y:y,room:room,used:false,spin:rand(0,6)});
  }
  add("sock", 820, 800, "master");
  add("sock", 1120, 300, "alex");
  add("sock", 900, 300, "zoe");
  add("cord", 720, 760, "living");
  add("cord", 200, 420, "kitchen");
  add("lego", 1120, 220, "alex");
  add("lego", 850, 520, "hall");
  add("sock", 640, 300, "hall");
}
function spawnToys(){
  toys=[];
  var spots = {
    kitchen:    {x:200,y:70, name:"wooden spoon"},
    dining:     {x:60,y:780, name:"tiny cup"},
    living:     {x:540,y:780, name:"crayons"},
    hall:       {x:620,y:280, name:"toy car"},
    masterBath: {x:820,y:1020, name:"rubber duck"},
    master:     {x:1100,y:820, name:"soft book"},
    alex:       {x:1130,y:50, name:"dino figure"},
    kidsBath:   {x:1110,y:490, name:"bath boat"},
    zoe:        {x:760,y:70, name:"star clip"}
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
  if (BLOCK_GRID){
    var rad=Math.max(CELL, r|0), a,b,gx,gy;
    for(a=-rad;a<=rad;a+=CELL) for(b=-rad;b<=rad;b+=CELL){
      if(a*a+b*b>rad*rad) continue;
      gx=(x+a)/CELL|0; gy=(y+b)/CELL|0;
      if(gx<0||gy<0||gx>=GW||gy>=GH||BLOCK_GRID[gy*GW+gx]) return true;
    }
    return false;
  }
  var s=solids(),i;
  for(i=0;i<s.length;i++) if (circleRectHit(x,y,r,s[i])) return true;
  return false;
}
function pickInRoom(room,pad){
  var R=room.rects, tries,i,rc,x,y,area=0,t,acc,big=[];
  for(i=0;i<R.length;i++) if(R[i].w>pad*2+4 && R[i].h>pad*2+4){ big.push(R[i]); area+=R[i].w*R[i].h; }
  if(!big.length){ big=R; area=0; for(i=0;i<R.length;i++) area+=R[i].w*R[i].h; }
  for(tries=0;tries<80;tries++){
    t=Math.random()*area; acc=0; rc=big[0];
    for(i=0;i<big.length;i++){ acc+=big[i].w*big[i].h; if(t<=acc){rc=big[i];break;} }
    x=rand(rc.x+pad, rc.x+Math.max(rc.x+pad+1, rc.x+rc.w-pad));
    y=rand(rc.y+pad, rc.y+Math.max(rc.y+pad+1, rc.y+rc.h-pad));
    if (!blockedAt(x,y,Math.min(pad,10)) && !inRect(x,y,DOCK) && inRoom(x,y,room)) return {x:x,y:y};
  }
  return {x:room.cx,y:room.cy};
}
function findOpen(room,r){
  return pickInRoom(room, Math.max(16,r||16));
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
  var res=resolveCircleRects(nx,ny,zoomy.r,nearbyBlockedRects(nx,ny,zoomy.r));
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
  var res=resolveCircleRects(nx,ny,doodle.r,nearbyBlockedRects(nx,ny,doodle.r));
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
        var pushed=resolveCircleRects(zoomy.x,zoomy.y,zoomy.r,nearbyBlockedRects(zoomy.x,zoomy.y,zoomy.r));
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
  ctx.fillStyle="#0c0c10";
  ctx.fillRect(-40,-40,WW+80,WH+80);
  var i;
  for(i=0;i<ROOMS.length;i++){
    var r=ROOMS[i], ri, rc;
    var dim = (state==="play" && mode!=="house" && r.id!==mode && r.id!=="hall" && r.id!=="dining");
    ctx.fillStyle=r.floor;
    for(ri=0;ri<r.rects.length;ri++){ rc=r.rects[ri]; ctx.fillRect(rc.x,rc.y,rc.w,rc.h); }
    if (dim){
      ctx.fillStyle="rgba(30,40,30,0.38)";
      for(ri=0;ri<r.rects.length;ri++){ rc=r.rects[ri]; ctx.fillRect(rc.x,rc.y,rc.w,rc.h); }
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
    } else if (f.k==="nogo"){
      ctx.globalAlpha=0.85;
      roundRect(ctx,f.x,f.y,f.w,f.h,6,true);
      ctx.strokeStyle="rgba(255,220,220,0.6)";
      ctx.lineWidth=2;
      roundRect(ctx,f.x,f.y,f.w,f.h,6,false,true);
      ctx.globalAlpha=1;
    } else {
      roundRect(ctx,f.x,f.y,f.w,f.h,8,true);
    }
  }

  ctx.textAlign="center";
  ctx.textBaseline="middle";
  for(i=0;i<ROOMS.length;i++){
    var r2=ROOMS[i];
    ctx.fillStyle="rgba(40,30,20,0.55)";
    var fs = (r2.id==="kidsBath"||r2.id==="masterBath")? 18 : 24;
    ctx.font="700 "+fs+"px -apple-system,'Chalkboard SE',Trebuchet MS,sans-serif";
    ctx.fillText(r2.name, r2.cx, r2.cy);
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
  ctx.fillStyle="#0c0c10";
  ctx.fillRect(-10,-10,WW+20,WH+20);
  for(i=0;i<ROOMS.length;i++){
    r=ROOMS[i];
    ctx.fillStyle = (hoverRoom&&hoverRoom.id===r.id)? shade(r.floor,1.08) : r.floor;
    var ti,trc;
    for(ti=0;ti<r.rects.length;ti++){ trc=r.rects[ti]; ctx.fillRect(trc.x,trc.y,trc.w,trc.h); }
    // Highlight is the brighter fill only; stroking every rect looks messy on irregular rooms.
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
    var tfs = (r.id==="kidsBath"||r.id==="masterBath")? 20: 26;
    ctx.font="700 "+tfs+"px -apple-system,'Chalkboard SE',Trebuchet MS,sans-serif";
    ctx.fillText(r.name, r.cx, r.cy);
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
  },
  sample: function(x,y){
    var gx=x/CELL|0, gy=y/CELL|0, i=gy*GW+gx;
    return {gx:gx,gy:gy,room:ROOM_GRID[i],block:BLOCK_GRID[i],cell:CELL};
  },
  mapInfo: function(){
    return {
      ww:WW, wh:WH, walls:WALLS.length, gw:GW, gh:GH, dock:DOCK, doors:DOORS,
      rooms:ROOMS.map(function(r){ return {id:r.id,name:r.name,cx:r.cx,cy:r.cy,x:r.x,y:r.y,w:r.w,h:r.h,n:r.rects.length}; })
    };
  },
  titleMap: function(){ return titleMap; }
};
})();
