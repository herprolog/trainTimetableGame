(function(){
"use strict";
const D=window.RAIL_DATA, canvas=document.getElementById("diagramCanvas"), ctx=canvas.getContext("2d");
const LEFT=120, TOP=40, BASE_H=2200, MAX_KM=22.6, START=3*3600, END=27*3600;
let PX_HOUR=0, DEFAULT_PX_HOUR=0, DIST_SCALE=1, DEFAULT_DIST_SCALE=1, initialized=false;
let panX=-2*PX_HOUR, panY=0, dragging=false, dragX=0, dragY=0, startPanX=0, startPanY=0;
let width=0,height=0,dpr=1, pointerMoved=false, suppressClick=false, hintTimer=null;
const stationIndex=new Map(D.stationRows.map((s,i)=>[s[0],i]));
const stationById=new Map(D.stationRows.map(s=>[s[0],s]));
const colors={local:"#111827",rapid:"#1d4ed8",express:"#b91c1c"};
// ゲーム内時計は画面を開いた瞬間に3:00から開始する。
let gameClockBase=START, gameClockStartedAt=performance.now(), gameSpeed=1;
const skipButton=document.getElementById("skipToNextTrain");
const gameSpeedSelect=document.getElementById("gameSpeed");
function timeSeconds(t){const p=t.split(":").map(Number);let s=p[0]*3600+p[1]*60+(p[2]?Number(p[2]):0); if(s<START)s+=24*3600;return s;}
function fmt(sec){const m=Math.round(sec/60),h=Math.floor(m/60),mm=m%60;return String(((h%24)+24)%24).padStart(2,"0")+":"+String(mm%60).padStart(2,"0");}
function fmtGrid(sec){const day=Math.floor(sec/86400),time=((sec%86400)+86400)%86400;if(time===0&&day!==0)return (day>0?"+"+day:""+day)+"日 00:00";return fmt(sec);}
function currentTimeSeconds(){return gameClockBase+(performance.now()-gameClockStartedAt)/1000*gameSpeed;}
function currentTimeText(sec){const total=Math.floor(sec),h=Math.floor(total/3600)%24,m=Math.floor(total%3600/60),s=total%60;return "ゲーム時刻 "+[h,m,s].map(v=>String(v).padStart(2,"0")).join(":");}
function resize(){
 const r=canvas.getBoundingClientRect(),oldDefault=DEFAULT_PX_HOUR;
 width=r.width;height=r.height;dpr=window.devicePixelRatio||1;
 DEFAULT_PX_HOUR=Math.max(100,(width-LEFT)/5);
 if(!PX_HOUR){PX_HOUR=DEFAULT_PX_HOUR;panX=(width-LEFT)/2;}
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
 // 右方向（未来側）は上限を設けず、翌日以降へ無制限に移動できる。
 panX=Math.min((width-LEFT)/2,panX);
}
function buildSchedules(firstDay,lastDay){
 const sourceTrains=[];
 for(let day=firstDay;day<=lastDay;day++)D.exactTrains.forEach((tr,i)=>sourceTrains.push({tr,i,day}));
 const schedules=sourceTrains.map(({tr,i,day})=>{
  const offset=day*86400;
  const raw=tr.path.map(([id,time])=>({id,time:timeSeconds(time)+offset})).filter(p=>stationById.has(p.id));
  const route=[];
  if(!raw.length)return null;
  route.push({id:raw[0].id,baseArrival:raw[0].time,baseDeparture:raw[0].time,showDot:true});
  for(let n=1;n<raw.length;n++){
   const prev=raw[n-1],next=raw[n],last=route[route.length-1];
   if(prev.id===next.id){
    last.baseDeparture=next.time;
    last.showDot=true;
    continue;
   }
   const from=stationIndex.get(prev.id),to=stationIndex.get(next.id),step=to>from?1:-1;
   const depart=last.baseDeparture;
   for(let k=from+step;k!==to;k+=step){
    const a=D.stationRows[from][2],b=D.stationRows[to][2],x=D.stationRows[k][2];
    const ratio=(x-a)/(b-a);
    const t=depart+(next.time-depart)*ratio;
    route.push({id:D.stationRows[k][0],baseArrival:t,baseDeparture:t,showDot:false});
   }
   route.push({id:next.id,baseArrival:next.time,baseDeparture:next.time,showDot:true});
  }
  return {type:tr.type,name:tr.name,number:tr.number,direction:tr.direction,id:"day-"+day+"-exact-"+i,day,route,waits:new Map(),exact:true};
 }).filter(Boolean);
 // 駅間の走行時間を調整し、単線区間で反対方向の列車が同時進入しないようにする。
 // 公式時刻表の時刻を初期値とし、駅での待避・追加停車は作らず、駅間スジの傾きだけを変える。
 schedules.forEach(s=>s.route.forEach(p=>{p.timeOffset=0;}));
 const safetyBuffer=30;
 function applyOffsets(s,changes){
  const next=s.route.map(p=>p.timeOffset||0);
  changes.forEach(([index,delta])=>{next[index]+=delta;});
  for(let i=0;i<s.route.length;i++){
   const p=s.route[i],arrival=p.baseArrival+next[i],departure=p.baseDeparture+next[i];
   if(departure<arrival-0.001)return false;
   if(i<s.route.length-1){
    const nextArrival=s.route[i+1].baseArrival+next[i+1];
    if(nextArrival-departure<1)return false;
   }
  }
  s.route.forEach((p,i)=>{p.timeOffset=next[i];});
  return true;
 }
 function shiftAtEntry(s,index,delta){
  if(index<=0)return null;
  const changes=[];
  for(let i=1;i<=index;i++)changes.push([i,delta*i/index]);
  return changes;
 }
 function shiftAtExit(s,index,delta){
  const last=s.route.length-1;
  if(index>=last)return null;
  const changes=[];
  for(let i=index;i<last;i++)changes.push([i,delta*(last-i)/(last-index)]);
  return changes;
 }
 function recalc(s){
  s.route.forEach(p=>{
   const offset=p.timeOffset||0;
   p.arrival=p.baseArrival+offset;
   p.departure=p.baseDeparture+offset;
   p.waitStart=p.departure;
   p.waitEnd=p.departure;
  });
 }
 function findConflict(){
  schedules.forEach(recalc);
  for(let a=0;a<schedules.length;a++){
   const A=schedules[a];
   for(let b=a+1;b<schedules.length;b++){
    const B=schedules[b];
    if(A.direction===B.direction)continue;
    for(let k=0;k<A.route.length-1;k++){
     const p=A.route[k],q=A.route[k+1];
     const ia=stationIndex.get(p.id),ib=stationIndex.get(q.id);
     const lo=Math.min(ia,ib),hi=Math.max(ia,ib);
     const m=B.route.findIndex((v,j)=>j<B.route.length-1&&Math.min(stationIndex.get(v.id),stationIndex.get(B.route[j+1].id))===lo&&Math.max(stationIndex.get(v.id),stationIndex.get(B.route[j+1].id))===hi);
     if(m<0)continue;
     const bp=B.route[m],bq=B.route[m+1];
     const aStart=p.departure,aEnd=q.arrival,bStart=bp.departure,bEnd=bq.arrival;
     if(!(aStart<bEnd+safetyBuffer&&bStart<aEnd+safetyBuffer))continue;
     const aEnteredFirst=aStart<=bStart;
     const earlier=aEnteredFirst?{train:A,exit:k+1,start:aStart,end:aEnd}:{train:B,exit:m+1,start:bStart,end:bEnd};
     const later=aEnteredFirst?{train:B,entry:m,start:bStart,end:bEnd}:{train:A,entry:k,start:aStart,end:aEnd};
     const required=earlier.end+safetyBuffer-later.start;
     if(required<=0)continue;
     return {earlier,later,required,segment:[lo,hi]};
    }
   }
  }
  return null;
 }
 // 競合する区間ごとに、後から進入する列車の進入を遅らせるか、
 // 先に進入した列車の退出を早める。変更量は前後の駅へ滑らかに分散する。
 // 各駅の到着・出発を同量だけ移動するため、停車時間は増えない。
 for(let iteration=0;iteration<5000;iteration++){
  const conflict=findConflict();
  if(!conflict)break;
  const {earlier,later,required}=conflict;
  const options=[];
  const delayChanges=shiftAtEntry(later.train,later.entry,required);
  if(delayChanges){
   const trial=delayChanges.map(([i,d])=>[i,d]);
   const old=later.train.route.map(p=>p.timeOffset||0);
   if(applyOffsets(later.train,trial)){
    options.push({kind:"delay",changes:trial,score:trial.reduce((sum,x)=>sum+Math.abs(x[1]),0)});
    later.train.route.forEach((p,i)=>{p.timeOffset=old[i];});
   }
  }
  const advanceChanges=shiftAtExit(earlier.train,earlier.exit,-required);
  if(advanceChanges){
   const old=earlier.train.route.map(p=>p.timeOffset||0);
   if(applyOffsets(earlier.train,advanceChanges)){
    options.push({kind:"advance",changes:advanceChanges,score:advanceChanges.reduce((sum,x)=>sum+Math.abs(x[1]),0)});
    earlier.train.route.forEach((p,i)=>{p.timeOffset=old[i];});
   }
  }
  if(!options.length){
   // どちらにも十分な余裕がない場合は、時刻変更を局所化して最小限の速度調整を試みる。
   const train=later.train,index=later.entry;
   if(index>0){
    const prev=train.route[index-1],point=train.route[index];
    const next=train.route[index+1];
    const maxDelta=Math.max(0,next.baseArrival+(next.timeOffset||0)-point.baseDeparture-(point.timeOffset||0)-1);
    const delta=Math.min(required,maxDelta);
    if(delta>0.01)applyOffsets(train,[[index,delta]]);
    else break;
   }else{
    const train2=earlier.train,index2=earlier.exit;
    if(index2<train2.route.length-1){
     const point=train2.route[index2],next=train2.route[index2+1];
     const prev=train2.route[index2-1];
     const maxDelta=Math.max(0,point.baseArrival+(point.timeOffset||0)-prev.baseDeparture-(prev.timeOffset||0)-1);
     const delta=Math.min(required,maxDelta);
     if(delta>0.01)applyOffsets(train2,[[index2,-delta]]);
     else break;
    }else break;
   }
  }else{
   options.sort((a,b)=>a.score-b.score);
   const selected=options[0];
   if(selected.kind==="delay")applyOffsets(later.train,selected.changes);
   else applyOffsets(earlier.train,selected.changes);
  }
 }
 schedules.forEach(recalc);
 schedules.forEach(s=>{
  s.path=[];
  s.waitSegments=[];
  s.route.forEach((p,i)=>{
   const station=stationById.get(p.id),wait=s.waits.get(i)||0;
   s.path.push({station,time:p.arrival,showDot:p.showDot});
   if(p.baseDeparture>p.baseArrival)s.path.push({station,time:p.baseDeparture+(p.arrival-p.baseArrival),showDot:false});
   if(wait){
    s.waitSegments.push({station,start:p.waitStart,end:p.waitEnd});
    s.path.push({station,time:p.waitEnd,showDot:false});
   }
  });
 });
 return schedules;
}
let scheduleCache=null,scheduleCacheKey="";
function visibleDayRange(){
 const visibleStart=START-panX/PX_HOUR*3600;
 const visibleEnd=START+(width-LEFT-panX)/PX_HOUR*3600;
 const horizon=Math.max(visibleEnd,currentTimeSeconds());
 return {first:Math.max(0,Math.floor((visibleStart-START)/86400)-1),last:Math.max(0,Math.floor((horizon-START)/86400)+1)};
}
function trains(){
 const range=visibleDayRange(),key=range.first+":"+range.last;
 if(!scheduleCache||scheduleCacheKey!==key){scheduleCache=buildSchedules(range.first,range.last);scheduleCacheKey=key;}
 return scheduleCache;
}

// 列車が1本も運行区間内にいない場合、次の発車時刻へのスキップを提示する。
function updateSkipButton(schedules,now){
 let running=false,next=Infinity;
 schedules.forEach(train=>{
  if(!train.path.length)return;
  const first=train.path[0].time,last=train.path[train.path.length-1].time;
  if(first<=now&&now<last)running=true;
  if(first>now&&first<next)next=first;
 });
 const canSkip=!running&&Number.isFinite(next);
 skipButton.classList.toggle("hidden",!canSkip);
 if(canSkip)skipButton.dataset.nextTime=String(next);
}
gameSpeedSelect.addEventListener("change",()=>{
 const now=currentTimeSeconds();
 gameClockBase=now;
 gameClockStartedAt=performance.now();
 gameSpeed=Number(gameSpeedSelect.value)||1;
 render();
});

skipButton.addEventListener("click",()=>{
 const next=Number(skipButton.dataset.nextTime);
 if(!Number.isFinite(next)||next<=currentTimeSeconds())return;
 gameClockBase=next;
 gameClockStartedAt=performance.now();
 panX=(width-LEFT)/2-((next-START)/3600)*PX_HOUR;
 clamp();render();
});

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
 // 折り返し接続：同じ編成が終着駅で方向転換すると考えられる列車同士を結ぶ
 const trainByNumber=new Map(D.exactTrains.map(t=>[t.number,t]));
 const dayRange=visibleDayRange();
 for(let day=dayRange.first;day<=dayRange.last;day++)(D.turnbacks||[]).forEach(link=>{
  const from=trainByNumber.get(link.from),to=trainByNumber.get(link.to);
  if(!from||!to||!from.path.length||!to.path.length)return;
  const station=stationById.get(link.station);if(!station)return;
  const offset=day*86400;
  const x1=xTime(timeSeconds(from.path[from.path.length-1][1])+offset);
  const x2=xTime(timeSeconds(to.path[0][1])+offset);
  const y=yDist(station[2]);
  if(Math.max(x1,x2)<LEFT||Math.min(x1,x2)>width||y<0||y>height)return;
  ctx.save();ctx.strokeStyle="#64748b";ctx.lineWidth=2;ctx.setLineDash([3,3]);
  ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();ctx.restore();
 });
 // train paths
 const renderedTrains=trains();
 const nowSeconds=currentTimeSeconds();
 document.getElementById("scoreValue").textContent=String(Math.floor(Math.max(0,nowSeconds-START)/1200));
 updateSkipButton(renderedTrains,nowSeconds);
 renderedTrains.forEach(train=>{
  const path=train.path;if(path.length<2)return;
  const color=colors[train.type]||colors.local;
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.globalAlpha=.86;
  ctx.setLineDash(train.exact?[]:[4,3]);ctx.beginPath();
  path.forEach((p,i)=>{const x=xTime(p.time),y=yDist(p.station[2]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
  ctx.stroke();ctx.setLineDash([]);
  path.forEach((p,i)=>{
   const x=xTime(p.time),y=yDist(p.station[2]);
   if(p.showDot&&x>=LEFT-3&&x<=width+3&&y>=0&&y<=height){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,2.6,0,Math.PI*2);ctx.fill();}
  });
  ctx.restore();
 });
 // 特急の一時待避は通常停車と分離し、橙色の破線で表示
 renderedTrains.forEach(train=>(train.waitSegments||[]).forEach(wait=>{
  const x1=xTime(wait.start),x2=xTime(wait.end),y=yDist(wait.station[2]);
  if(Math.max(x1,x2)<LEFT||Math.min(x1,x2)>width||y<0||y>height)return;
  ctx.save();ctx.strokeStyle="#d97706";ctx.lineWidth=3;ctx.setLineDash([5,3]);
  ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();
  ctx.setLineDash([]);ctx.fillStyle="#b45309";ctx.font="bold 10px sans-serif";
  ctx.textAlign="center";ctx.textBaseline="bottom";ctx.fillText("待避",(x1+x2)/2,y-3);ctx.restore();
 }));
 // ゲーム内時計の位置に赤い縦線を表示
 const nowX=xTime(nowSeconds);
 if(nowX>=LEFT&&nowX<=width){
  ctx.save();ctx.strokeStyle="rgba(255,255,255,.95)";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(nowX,0);ctx.lineTo(nowX,height-14);ctx.stroke();
  ctx.strokeStyle="#dc2626";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(nowX,0);ctx.lineTo(nowX,height-14);ctx.stroke();
  const label=currentTimeText(nowSeconds);ctx.font="bold 11px sans-serif";const labelWidth=ctx.measureText(label).width+12;
  const labelX=Math.max(LEFT+2,Math.min(width-labelWidth-2,nowX+5));
  ctx.fillStyle="#dc2626";ctx.fillRect(labelX,22,labelWidth,19);ctx.fillStyle="#fff";ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillText(label,labelX+6,31.5);ctx.restore();
 }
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
 const center=LEFT+(width-LEFT)/2, anchor=START+((center-LEFT-panX)/PX_HOUR)*3600;
 PX_HOUR=Math.max(DEFAULT_PX_HOUR*0.4,Math.min(DEFAULT_PX_HOUR*4,next));
 panX=center-LEFT-((anchor-START)/3600)*PX_HOUR;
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
// requestAnimationFrameで毎フレーム描画し、高倍率でも列車と時刻線を滑らかに動かす。
// 時刻計算はperformance.now()基準なので、描画頻度を上げてもゲーム内の進行速度は変わらない。
function animationFrame(){render();window.requestAnimationFrame(animationFrame);}
window.requestAnimationFrame(animationFrame);
})();