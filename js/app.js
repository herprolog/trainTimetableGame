(function(){
"use strict";
const D=window.RAIL_DATA, canvas=document.getElementById("diagramCanvas"), ctx=canvas.getContext("2d");
const LEFT=120, TOP=40, BASE_H=2200, PX_HOUR=700, START=3*3600, END=27*3600;
let direction="down", panX=-2*PX_HOUR, panY=0, dragging=false, dragX=0, dragY=0, startPanX=0, startPanY=0;
let width=0,height=0,dpr=1;
const stationIndex=new Map(D.stationRows.map((s,i)=>[s[0],i]));
const stationById=new Map(D.stationRows.map(s=>[s[0],s]));
const colors={local:"#111827",rapid:"#1d4ed8",express:"#b91c1c"};
function timeSeconds(t){const p=t.split(":").map(Number);let s=p[0]*3600+p[1]*60; if(s<START)s+=24*3600;return s;}
function fmt(sec){const m=Math.round(sec/60),h=Math.floor(m/60),mm=m%60;return String(h%24).padStart(2,"0")+":"+String(mm).padStart(2,"0");}
function resize(){const r=canvas.getBoundingClientRect();width=r.width;height=r.height;dpr=window.devicePixelRatio||1;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);render();}
function xTime(t){return LEFT+panX+(t-START)/3600*PX_HOUR;}
function yDist(km){return TOP+panY+(km/154.1)*BASE_H;}
function clamp(){const minY=Math.min(0,height-BASE_H-60);panY=Math.max(minY,Math.min(30,panY));const minX=width-(END-START)/3600*PX_HOUR-LEFT;panX=Math.max(minX,Math.min(0,panX));}
function trains(){
 const rows=direction==="down"?D.kumamotoDownDepartures:D.kumamotoUpDepartures;
 return rows.map((r,i)=>({time:timeSeconds(r[0]),dest:r[1],type:r[2],name:(r[3]||((r[2]==="rapid"?"快速":r[2]==="express"?"特急":"普通")+" "+(D.destinationNames[r[1]]||r[1]))),id:i}));
}
function makePath(train){
 const origin=stationById.get("kumamoto"), dest=stationById.get(train.dest);
 if(!origin||!dest)return [];
 const oi=stationIndex.get("kumamoto"),di=stationIndex.get(train.dest);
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
 const tMin=Math.max(START,START+Math.floor((-LEFT-panX)/PX_HOUR*4)*900);
 const tMax=Math.min(END,START+Math.ceil((width-LEFT-panX)/PX_HOUR*4)*900);
 for(let t=tMin;t<=tMax;t+=900){
  const x=xTime(t);if(x<LEFT||x>width)continue;
  const major=t%3600===0,half=t%1800===0;
  ctx.strokeStyle=major?"#cbd5e1":half?"#e2e8f0":"#f1f5f9";ctx.lineWidth=major?1.4:half?1:0.5;
  ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height-14);ctx.stroke();
  if(half){ctx.fillStyle=major?"#334155":"#64748b";ctx.font=major?"bold 11px monospace":"10px monospace";ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText(fmt(t),x,6);}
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
  ctx.setLineDash([4,3]);ctx.beginPath();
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
 ctx.fillStyle="#0284c7";const topY=yDist(0),bottomY=yDist(154.1);ctx.fillRect(112,Math.max(0,topY),6,Math.max(0,Math.min(height,bottomY)-Math.max(0,topY)));
 ctx.font="9px sans-serif";ctx.textAlign="left";ctx.fillStyle="#0369a1";ctx.fillText("║ 複線区間",6,22);
 D.stationRows.forEach(s=>{
  const y=yDist(s[2]);if(y<10||y>height-20)return;
  if(s[4]){ctx.fillStyle="#f1f5f9";ctx.fillRect(14,y-9,94,18);ctx.strokeStyle="#cbd5e1";ctx.lineWidth=1;ctx.strokeRect(14,y-9,94,18);}
  ctx.fillStyle=s[4]?"#0f172a":"#64748b";ctx.font=s[4]?"bold 11px sans-serif":"10px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(s[1],60,y);
 });
 // Scrollbars
 const trackH=height-24,thumbH=Math.max(30,height/BASE_H*trackH),scrollY=BASE_H-height;
 if(scrollY>0){const ty=10+(-panY/scrollY)*(trackH-thumbH);ctx.fillStyle="rgba(15,23,42,.16)";ctx.fillRect(width-10,10,6,trackH);ctx.fillStyle="rgba(100,116,139,.55)";ctx.fillRect(width-10,ty,6,thumbH);}
}
function setDirection(next){direction=next;document.querySelectorAll(".direction-btn").forEach(b=>{const active=b.dataset.direction===next;b.classList.toggle("active",active);b.classList.toggle("btn-primary",active);b.classList.toggle("btn-outline",!active);});render();}
document.querySelectorAll(".direction-btn").forEach(b=>b.addEventListener("click",()=>setDirection(b.dataset.direction)));
canvas.addEventListener("wheel",e=>{e.preventDefault();if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))panX-=e.deltaY||e.deltaX;else panY-=e.deltaY;clamp();render();},{passive:false});
canvas.addEventListener("pointerdown",e=>{dragging=true;dragX=e.clientX;dragY=e.clientY;startPanX=panX;startPanY=panY;canvas.setPointerCapture(e.pointerId);canvas.style.cursor="grabbing";});
canvas.addEventListener("pointermove",e=>{if(!dragging)return;panX=startPanX+(e.clientX-dragX);panY=startPanY+(e.clientY-dragY);clamp();render();});
canvas.addEventListener("pointerup",()=>{dragging=false;canvas.style.cursor="grab";});
canvas.addEventListener("pointercancel",()=>{dragging=false;canvas.style.cursor="grab";});
window.addEventListener("resize",resize);
resize();
})();