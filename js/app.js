(function(){
"use strict";
const D=window.RAIL_DATA, canvas=document.getElementById("diagramCanvas"), ctx=canvas.getContext("2d");
const LEFT=120, TOP=40, BASE_H=2200, MAX_KM=22.6, START=3*3600, END=27*3600;
let PX_HOUR=0, DEFAULT_PX_HOUR=0, DIST_SCALE=1, DEFAULT_DIST_SCALE=1, initialized=false;
let direction="down", panX=-2*PX_HOUR, panY=0, dragging=false, dragX=0, dragY=0, startPanX=0, startPanY=0;
let width=0,height=0,dpr=1, pointerMoved=false, suppressClick=false, hintTimer=null;
const stationIndex=new Map(D.stationRows.map((s,i)=>[s[0],i]));
const stationById=new Map(D.stationRows.map(s=>[s[0],s]));
const colors={local:"#111827",rapid:"#1d4ed8",express:"#b91c1c"};
function timeSeconds(t){const p=t.split(":").map(Number);let s=p[0]*3600+p[1]*60; if(s<START)s+=24*3600;return s;}
function fmt(sec){const m=Math.round(sec/60),h=Math.floor(m/60),mm=m%60;return String(((h%24)+24)%24).padStart(2,"0")+":"+String(mm%60).padStart(2,"0");}
function fmtGrid(sec){const day=Math.floor(sec/86400),time=((sec%86400)+86400)%86400;if(time===0&&day!==0)return (day>0?"+"+day:""+day)+"日 00:00";return fmt(sec);}
function resize(){
 const r=canvas.getBoundingClientRect(),oldDefault=DEFAULT_PX_HOUR;
 width=r.width;height=r.height;dpr=window.devicePixelRatio||1;
 DEFAULT_PX_HOUR=Math.max(100,(width-LEFT)/5);
 if(!PX_HOUR){PX_HOUR=DEFAULT_PX_HOUR;panX=0;}
 if(!initialized){DEFAULT_DIST_SCALE=Math.max(0.2,Math.min(1,(height-TOP-36)/BASE_H));DIST_SCALE=DEFAULT_DIST_SCALE;initialized=true;}
 else if(oldDefault&&Math.abs(DEFAULT_PX_HOUR-oldDefault)>1){PX_HOUR=DEFAULT_PX_HOUR*(PX_HOUR/oldDefault);}
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 updateScaleLabel();clamp();render();
}
function xTime(t){return LEFT+panX+(t-START)/3600*PX_HOUR;}
function yDist(km){return TOP+panY+(km/MAX_KM)*BASE_H*DIST_SCALE;}
function clamp(){
 const contentHeight=TOP+BASE_H*DIST_SCALE;
 const minY=Math.min(0,height-contentHeight-8);
 panY=Math.max(minY,Math.min(30,panY));
 const minPanX=width-LEFT-(END-START)/3600*PX_HOUR;
 panX=Math.max(minPanX,Math.min(0,panX));
}
function trains(){
 const rows=direction==="down"?D.kumamotoDownDepartures:D.kumamotoUpDepartures;
 const result=rows.map((r,i)=>({
  time:timeSeconds(r[0]),dest:r[1],type:r[2],
  name:(r[3]||((r[2]==="rapid"?"快速":r[2]==="express"?"特急":"普通")+" "+(D.destinationNames[r[1]]||r[1]))),
  id:"daily-"+i
 }));
 D.exactTrains.forEach((tr,i)=>{
  if(tr.direction && tr.direction!==direction)return;
  const points=tr.path.map(([station,time])=>({station:stationById.get(station),time:timeSeconds(time)})).filter(p=>p.station);
  result.push({type:tr.type,name:tr.name,id:"exact-"+i,path:points,exact:true});
 });
 return result;
}
function makePath(train){
 if(train.path)return train.path;
 const originId=direction==="down"?"kumamoto":"higo_ozu", origin=stationById.get(originId), dest=stationById.get(train.dest);
 if(!origin||!dest)return [];
 const oi=stationIndex.get(originId),di=stationIndex.get(train.dest);
 const step=di>=oi?1:-1, speed=train.type==="express"?82:train.type==="rapid"?66:56;
 const path=[{station:origin,time:train.time}]; let t=train.time;
 for(let i=oi+step;step>0?i<=di:i>=di;i+=step){
   const st=D.stationRows[i],prev=D.stationRows[i-step];
   const km=Math.abs(st[2]-prev[2]);
   const run=km/speed*3600;
   t+=run;
   path.push({station:st,time:t});
   if(i!==di){t+=(st[4]?55:30);}
 }
 return path;
}
function render(){
 if(!width||!height)return;
 ctx.clearRect(0,0,width,height);ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);
 // time grid
 const visibleStart=START-panX/PX_HOUR*3600;
 const visibleEnd=START+(width-LEFT-panX)/PX_HOUR*3600;
 const tMin=Math.floor(visibleStart/900)*900;
 const tMax=Math.ceil(visibleEnd/900)*900;
 for(let t=tMin;t<=tMax;t+=900){
  const x=xTime(t);if(x<LEFT||x>width)continue;
  const major=t%3600===0,half=t%1800===0;
  ctx.strokeStyle=major?"#cbd5e1":half?"#e2e8f0":"#f1f5f9";ctx.lineWidth=major?1.4:half?1:0.5;
  ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height-14);ctx.stroke();
  if(half){ctx.fillStyle=major?"#334155":"#64748b";ctx.font=major?"bold 11px monospace":"10px monospace";ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText(fmtGrid(t),x,6);}
 }
 // station grid and track corridor
 ctx.fillStyle="rgba(37,99,235,.018)";ctx.fillRect(LEFT,0,width-LEFT,height);
 D.stationRows.forEach(s=>{
  const y=yDist(s[2]);if(y<0||y>height-14)return;
  ctx.strokeStyle=s[4]?"#cbd5e1":"#f1f5f9";ctx.lineWidth=s[4]?1:0.5;
  ctx.beginPath();ctx.moveTo(LEFT,y);ctx.lineTo(width,y);ctx.stroke();
 });
 // train paths
 trains().forEach(train=>{
  const path=makePath(train);if(path.length<2)return;
  const color=colors[train.type]||colors.local;
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.globalAlpha=.86;
  ctx.setLineDash(train.exact?[]:[4,3]);ctx.beginPath();
  path.forEach((p,i)=>{const x=xTime(p.time),y=yDist(p.station[2]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
  ctx.stroke();ctx.setLineDash([]);
  path.forEach((p,i)=>{
   const x=xTime(p.time),y=yDist(p.station[2]);
   if(x>=LEFT-3&&x<=width+3&&y>=0&&y<=height){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,2.6,0,Math.PI*2);ctx.fill();}
  });
  ctx.restore();
 });
 // left fixed station-name column, rendered last to cover scrolling grid
 ctx.fillStyle="#f8fafc";ctx.fillRect(0,0,LEFT,height);
 ctx.strokeStyle="#cbd5e1";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(LEFT,0);ctx.lineTo(LEFT,height);ctx.stroke();
 // 豊肥本線は区間全体が単線。駅構内の行き違い設備だけを模式表示する。
 const railX=116, topY=yDist(0), bottomY=yDist(MAX_KM);
 ctx.strokeStyle="#475569";ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(railX,topY);ctx.lineTo(railX,bottomY);ctx.stroke();
 ctx.font="9px sans-serif";ctx.textAlign="left";ctx.fillStyle="#475569";ctx.fillText("単線・駅構内で行き違い",6,22);
 D.stationRows.forEach(s=>{
  const y=yDist(s[2]);if(y<10||y>height-20)return;
  const facility=D.stationFacilities&&D.stationFacilities[s[0]];
  if(facility&&facility.passing){
    ctx.strokeStyle="#64748b";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(railX,y-10);ctx.lineTo(railX-7,y-10);ctx.lineTo(railX-7,y+10);ctx.lineTo(railX,y+10);ctx.stroke();
  }
  ctx.fillStyle="#f8fafc";ctx.fillRect(14,y-9,94,18);
  if(s[4]){ctx.strokeStyle="#cbd5e1";ctx.lineWidth=1;ctx.strokeRect(14,y-9,94,18);}
  ctx.fillStyle=s[4]?"#0f172a":"#64748b";ctx.font=s[4]?"bold 11px sans-serif":"10px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(s[1],60,y);
 });
 // Scrollbars
 const trackH=height-24,contentH=BASE_H*DIST_SCALE,scrollY=Math.max(0,TOP+contentH-height),thumbH=Math.max(30,Math.min(trackH,height/contentH*trackH));
 if(scrollY>0){const ty=10+(-panY/scrollY)*(trackH-thumbH);ctx.fillStyle="rgba(15,23,42,.16)";ctx.fillRect(width-10,10,6,trackH);ctx.fillStyle="rgba(100,116,139,.55)";ctx.fillRect(width-10,ty,6,thumbH);}
}
function setDirection(next){direction=next;document.querySelectorAll(".direction-btn").forEach(b=>{const active=b.dataset.direction===next;b.classList.toggle("active",active);b.classList.toggle("btn-primary",active);b.classList.toggle("btn-outline",!active);});render();}
document.querySelectorAll(".direction-btn").forEach(b=>b.addEventListener("click",()=>setDirection(b.dataset.direction)));
canvas.addEventListener("wheel",e=>{e.preventDefault();if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))panX-=e.deltaY||e.deltaX;else panY-=e.deltaY;clamp();render();},{passive:false});
canvas.addEventListener("pointerdown",e=>{dragging=true;pointerMoved=false;dragX=e.clientX;dragY=e.clientY;startPanX=panX;startPanY=panY;canvas.setPointerCapture(e.pointerId);canvas.style.cursor="grabbing";});
canvas.addEventListener("pointermove",e=>{if(!dragging)return;if(Math.abs(e.clientX-dragX)>4||Math.abs(e.clientY-dragY)>4)pointerMoved=true;panX=startPanX+(e.clientX-dragX);panY=startPanY+(e.clientY-dragY);clamp();render();});
canvas.addEventListener("pointerup",()=>{
 dragging=false;canvas.style.cursor="grab";
});
// 駅名の選択はドラッグ処理と分離し、通常のclickイベントで判定する
canvas.addEventListener("click",e=>{
 const rect=canvas.getBoundingClientRect();
 const x=e.clientX-rect.left, y=e.clientY-rect.top;
 if(x>LEFT)return;
 let nearest=null,dist=Infinity;
 D.stationRows.forEach(s=>{const d=Math.abs(y-yDist(s[2]));if(d<dist){dist=d;nearest=s;}});
 if(nearest&&dist<20)showStation(nearest,y);
});
canvas.addEventListener("pointercancel",()=>{dragging=false;canvas.style.cursor="grab";});
function showStation(station,canvasY){
 const hint=document.getElementById("stationHint");
 const facility=D.stationFacilities&&D.stationFacilities[station[0]];
 hint.textContent=facility
  ? (station[1]+"｜"+(facility.passing?"行き違い設備あり":"行き違い設備なし")+(facility.platformNote?"｜"+facility.platformNote:"｜番線番号は列車別の公式時刻表で確認"))
  : station[1]+"｜設備情報未設定";
 hint.style.top=Math.max(8,Math.min(height-34,canvasY-14))+"px";
 hint.classList.add("visible");
 if(hintTimer)clearTimeout(hintTimer);
 hintTimer=setTimeout(()=>hint.classList.remove("visible"),1800);
}
function updateScaleLabel(){
 document.getElementById("scaleLabel").textContent=(PX_HOUR/DEFAULT_PX_HOUR).toFixed(2).replace(/0+$/,"").replace(/\\.$/,"")+"倍";
 document.getElementById("distanceScaleLabel").textContent=DIST_SCALE.toFixed(2).replace(/0+$/,"").replace(/\\.$/,"")+"倍";
}
function setScale(next){
 const center=LEFT+(width-LEFT)/2, anchor=START+(center-LEFT-panX)/PX_HOUR;
 PX_HOUR=Math.max(DEFAULT_PX_HOUR*0.4,Math.min(DEFAULT_PX_HOUR*4,next));
 panX=center-LEFT-(anchor-START)/3600*PX_HOUR;
 updateScaleLabel();clamp();render();
}
// ボタンのclickを直接受け取り、縮尺変更を確実に反映
const scaleDownButton=document.getElementById("scaleDown");
const scaleUpButton=document.getElementById("scaleUp");
const scaleResetButton=document.getElementById("scaleReset");
scaleDownButton.onclick=()=>setScale(PX_HOUR/1.4);
scaleUpButton.onclick=()=>setScale(PX_HOUR*1.4);
scaleResetButton.onclick=()=>setScale(DEFAULT_PX_HOUR);
function setDistanceScale(next){
 const center=height/2, anchorKm=((center-TOP-panY)/(BASE_H*DIST_SCALE))*MAX_KM;
 DIST_SCALE=Math.max(DEFAULT_DIST_SCALE*0.65,Math.min(DEFAULT_DIST_SCALE*3.5,next));
 panY=center-TOP-(anchorKm/MAX_KM)*BASE_H*DIST_SCALE;
 updateScaleLabel();clamp();render();
}
document.getElementById("distanceScaleDown").onclick=()=>setDistanceScale(DIST_SCALE/1.25);
document.getElementById("distanceScaleUp").onclick=()=>setDistanceScale(DIST_SCALE*1.25);
document.getElementById("distanceScaleReset").onclick=()=>setDistanceScale(DEFAULT_DIST_SCALE);

// テンキー：4/6＝時間縮尺、2/8＝駅間隔、5＝両方を標準に戻す
window.addEventListener("keydown",e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const target=e.target;
 if(target&&(target.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(target.tagName)))return;
 const key=e.code;
 if(key==="Numpad4"){e.preventDefault();setScale(PX_HOUR/1.25);}
 else if(key==="Numpad6"){e.preventDefault();setScale(PX_HOUR*1.25);}
 else if(key==="Numpad2"){e.preventDefault();setDistanceScale(DIST_SCALE/1.25);}
 else if(key==="Numpad8"){e.preventDefault();setDistanceScale(DIST_SCALE*1.25);}
 else if(key==="Numpad5"){e.preventDefault();setScale(DEFAULT_PX_HOUR);setDistanceScale(DEFAULT_DIST_SCALE);}
});
window.addEventListener("resize",resize);
resize();
})();