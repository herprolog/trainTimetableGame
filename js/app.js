(function(){
"use strict";
const D=window.RAIL_DATA, canvas=document.getElementById("diagramCanvas"), ctx=canvas.getContext("2d");
const LEFT=120, TOP=40, BASE_H=2200, MAX_KM=22.6, START=5*3600, END=29*3600;
let PX_HOUR=0, DEFAULT_PX_HOUR=0, DIST_SCALE=1, DEFAULT_DIST_SCALE=1, initialized=false;
let panX=-2*PX_HOUR, panY=0, dragging=false, dragX=0, dragY=0, startPanX=0, startPanY=0;
let width=0,height=0,dpr=1, pointerMoved=false, suppressClick=false, hintTimer=null;
let selectedTrainId=null, selectedStopId=null;
// スジ調整は元の時刻表を変更せず、確定分と下書き分を別管理する。
const committedAdjustments=new Map(), draftAdjustments=new Map();
let lineDrag=null, adjustmentBar=null;
const stationIndex=new Map(D.stationRows.map((s,i)=>[s[0],i]));
const stationById=new Map(D.stationRows.map(s=>[s[0],s]));
const colors={local:"#111827",rapid:"#1d4ed8",express:"#b91c1c"};
// 遅延履歴は画面範囲の拡張でダイヤを再生成しても保持する。
const delayEvents=[];
function randomDelayIntervalSeconds(){
 // 遅延の発生間隔は10分〜1時間50分の一様ランダム（平均約1時間）。
 return (10+Math.random()*100)*60;
}
let delayCountdown=randomDelayIntervalSeconds();
let lastAnimationGameTime=START;
const delayGraceUntil=START+30;
let delayNoticeTimer=null;
function pointStation(p){
 return p.virtualStation||stationById.get(p.id);
}
function pointKm(p){
 const station=pointStation(p);
 return station?station[2]:0;
}
function rebuildTrainPath(train){
 train.path=[];
 train.waitSegments=[];
 train.route.forEach((p,i)=>{
  const station=pointStation(p),wait=train.waits.get(i)||0;
  if(!station)return;
  const arrivalAdjusted=Math.abs(p.arrival-(p.adjustmentBaseArrival??p.baseArrival))>0.001;
  const departureAdjusted=Math.abs(p.departure-(p.adjustmentBaseDeparture??p.baseDeparture))>0.001;
  const pathMeta={routeIndex:i,adjustmentState:train.adjustmentState||null};
  train.path.push({station,time:p.arrival,showDot:p.showDot,adjusted:arrivalAdjusted||p.departure===p.arrival&&departureAdjusted,...pathMeta});
  if(p.departure>p.arrival)train.path.push({station,time:p.departure,showDot:false,adjusted:departureAdjusted,...pathMeta});
  if(wait){
   train.waitSegments.push({station,start:p.waitStart,end:p.waitEnd});
   train.path.push({station,time:p.waitEnd,showDot:false,...pathMeta});
  }
 });
}
function findDelayPosition(train,now){
 for(let i=0;i<train.route.length;i++){
  const p=train.route[i];
  // 区間内に次の走行区間がない終着駅は、遅延対象から除外する。
  if(i===train.route.length-1)continue;
  if(p.showDot&&now>=p.arrival&&now<p.departure)return {kind:"stationary",index:i};
 }
 for(let i=0;i<train.route.length-1;i++){
  const p=train.route[i],q=train.route[i+1];
  if(now>=p.departure&&now<q.arrival)return {kind:"running",index:i};
 }
 return null;
}
function shortenFutureDwells(train,startIndex){
 for(let i=startIndex;i<train.route.length;i++){
  const p=train.route[i];
  if(!p.showDot)continue;
  const dwell=p.departure-p.arrival;
  if(dwell<=60)continue;
  const reduction=dwell-60;
  p.departure-=reduction;
  for(let j=i+1;j<train.route.length;j++){
   train.route[j].arrival-=reduction;
   train.route[j].departure-=reduction;
  }
 }
}
function applyDelayEvent(train,event){
 // 遅延発生時の区間・駅をイベントに保存し、ダイヤ再生成時も同じ位置に遅延を再現する。
 const savedIndex=Number.isInteger(event.index)?event.index:-1;
 const state=savedIndex>=0&&savedIndex<train.route.length&&
  (event.kind==="stationary"||event.kind==="running")
  ?{kind:event.kind,index:savedIndex}:findDelayPosition(train,event.time);
 if(!state)return false;
 const route=train.route,delay=event.minutes*60,i=state.index;
 if(state.kind==="stationary"){
  route[i].departure+=delay;
  // 遅延直後の出発時刻を新しい下限として固定する。
  route[i].baseDeparture=Math.max(route[i].baseDeparture??-Infinity,route[i].departure);
  for(let j=i+1;j<route.length;j++){
   route[j].arrival+=delay;
   route[j].departure+=delay;
  }
  shortenFutureDwells(train,i+1);
 }else{
  const from=route[i],to=route[i+1];
  if(!to)return false;
  const span=to.arrival-from.departure;
  if(span<=0)return false;
  const ratio=Math.max(0,Math.min(1,(event.time-from.departure)/span));
  const km=Number.isFinite(event.km)?event.km:pointKm(from)+(pointKm(to)-pointKm(from))*ratio;
  const virtualStation=["delay-"+event.time,"遅延発生地点",km];
  // 遅延開始時刻と遅延終了時刻に同じ位置の仮想点を置く。
  // この2点を結ぶ区間が、列車がその場で停止していることを示す横線になる。
  const startAnchor={id:virtualStation[0]+"-start",virtualStation,arrival:event.time,departure:event.time,baseArrival:event.time,baseDeparture:event.time,showDot:false,dynamicAnchor:true,timeOffset:0};
  const endAnchor={id:virtualStation[0]+"-end",virtualStation,arrival:event.time+delay,departure:event.time+delay,baseArrival:event.time+delay,baseDeparture:event.time+delay,showDot:false,dynamicAnchor:true,timeOffset:0};
  route.splice(i+1,0,startAnchor,endAnchor);
  for(let j=i+3;j<route.length;j++){
   route[j].arrival+=delay;
   route[j].departure+=delay;
  }
  shortenFutureDwells(train,i+3);
  // 遅延後に最初に到着する駅の到着時刻を固定する。
  to.baseArrival=Math.max(to.baseArrival??-Infinity,to.arrival);
 }
 rebuildTrainPath(train);
 return true;
}
function randomDelayMinutes(){
 // 指数分布で短い遅延ほど起こりやすくし、1〜60分に収める。
 return Math.min(60,1+Math.floor(-Math.log(Math.max(1e-9,1-Math.random()))*8));
}
function activeDelayTargets(schedules,now){
 const targets=[];
 schedules.forEach(train=>{
  if(!train.route.length||now<train.route[0].arrival||now>=train.route[train.route.length-1].departure)return;
  const state=findDelayPosition(train,now);
  if(state)targets.push({train,state});
 });
 return targets;
}
function showDelayNotice(train,minutes){
 const notice=document.getElementById("delayNotice");
 if(!notice)return;
 notice.textContent=train.number+" に遅延が発生（+"+minutes+"分）｜時間速度を1倍に戻しました";
 notice.classList.remove("hidden");
 if(delayNoticeTimer)clearTimeout(delayNoticeTimer);
 delayNoticeTimer=setTimeout(()=>notice.classList.add("hidden"),4500);
}
// ゲーム内時計は画面を開いた瞬間に6:00から開始する。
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

 // 折り返し接続を列車の停車時刻に反映する。
 // 元の時刻表データは変更せず、描画・運行計算用のrouteだけを調整する。
 const scheduleByKey=new Map(schedules.map(s=>[s.day+":"+s.number,s]));
 const turnbackFrom=new Set(),turnbackTo=new Set();
 const turnbackLinks=validatedTurnbacks();
 for(let day=firstDay;day<=lastDay;day++)turnbackLinks.forEach(link=>{
  const from=scheduleByKey.get(day+":"+link.from);
  const to=scheduleByKey.get(day+":"+link.to);
  if(!from||!to)return;
  const arrivalStop=from.route[from.route.length-1];
  const departureStop=to.route[0];
  if(!arrivalStop||!departureStop||arrivalStop.id!==link.station||departureStop.id!==link.station)return;
  // 前列車の到着から、後列車の出発までを同一駅での折り返し時間とする。
  arrivalStop.baseDeparture=departureStop.baseDeparture;
  departureStop.baseArrival=arrivalStop.baseArrival;
  turnbackFrom.add(from.id);
  turnbackTo.add(to.id);
 });

 schedules.forEach(s=>{
  const first=s.route[0],last=s.route[s.route.length-1];
  // 折り返しでない始発は、発車1分前から駅にいる。
  // 特急の肥後大津は運行区間の端点にすぎず、実際の始発駅ではない。
  if(!turnbackTo.has(s.id)&&!(s.type==="express"&&first.id==="higo_ozu")){
   first.baseArrival=first.baseDeparture-60;
  }
  // 折り返しでない終着は、到着後1分間停車する。
  // 特急は肥後大津より先から来て、また先へ向かうため端点扱いしない。
  if(!turnbackFrom.has(s.id)&&!(s.type==="express"&&last.id==="higo_ozu")){
   last.baseDeparture=last.baseArrival+60;
  }
 });

 // 単線区間で反対方向の列車が衝突する場合、待避停車ではなく行き違い可能駅で
 // 同時にすれ違うよう、特急の中間駅通過時刻を調整して駅間スジの傾きを変える。
 // 公式時刻表にある停車駅の時刻は固定し、補間で作った中間駅の時刻だけを調整する。
 schedules.forEach(s=>s.route.forEach(p=>{p.timeOffset=0;}));
 function recalc(s){
  s.route.forEach(p=>{
   const offset=p.timeOffset||0;
   p.arrival=p.baseArrival+offset;
   p.departure=p.baseDeparture+offset;
   p.waitStart=p.departure;
   p.waitEnd=p.departure;
  });
 }
 function findConflicts(){
  schedules.forEach(recalc);
  const conflicts=[];
  for(let a=0;a<schedules.length;a++){
   const A=schedules[a];
   for(let b=a+1;b<schedules.length;b++){
    const B=schedules[b];
    if(A.direction===B.direction||(A.type!=="express"&&B.type!=="express"))continue;
    for(let k=0;k<A.route.length-1;k++){
     const p=A.route[k],q=A.route[k+1];
     const ia=stationIndex.get(p.id),ib=stationIndex.get(q.id);
     const lo=Math.min(ia,ib),hi=Math.max(ia,ib);
     const m=B.route.findIndex((v,j)=>j<B.route.length-1&&Math.min(stationIndex.get(v.id),stationIndex.get(B.route[j+1].id))===lo&&Math.max(stationIndex.get(v.id),stationIndex.get(B.route[j+1].id))===hi);
     if(m<0)continue;
     const bp=B.route[m],bq=B.route[m+1];
     // 行き違い設備のある駅で同時にすれ違うことを許容するため、安全余裕は加えない。
     if(p.departure<bq.arrival&&bp.departure<q.arrival)conflicts.push({A,k,p,q,B,m,bp,bq});
    }
   }
  }
  return conflicts;
 }
 // 衝突区間の両端にある行き違い可能駅を調べ、最小の時刻変更で
 // 特急が相手列車の到着後に進入するか、相手列車の出発前に退出するようにする。
 for(let iteration=0;iteration<20;iteration++){
  const conflicts=findConflicts();
  if(!conflicts.length)break;
  let changed=false;
  conflicts.forEach(conflict=>{
   recalc(conflict.A);recalc(conflict.B);
   const choices=[];
   if(conflict.A.type==="express")choices.push({express:conflict.A,other:conflict.B,p:conflict.p,q:conflict.q,op:conflict.bp,oq:conflict.bq});
   if(conflict.B.type==="express")choices.push({express:conflict.B,other:conflict.A,p:conflict.bp,q:conflict.bq,op:conflict.p,oq:conflict.q});
   const candidates=[];
   choices.forEach(choice=>{
    // expressの進入駅：反対方向列車がその駅に到着してから進入する。
    // expressの退出駅：反対方向列車がその駅を出発する前に退出する。
    [
     {point:choice.p,target:choice.oq.arrival},
     {point:choice.q,target:choice.op.departure}
    ].forEach(candidate=>{
     const facility=D.stationFacilities&&D.stationFacilities[candidate.point.id];
     if(!facility||!facility.passing||candidate.point.showDot)return;
     const index=choice.express.route.indexOf(candidate.point);
     if(index<=0||index>=choice.express.route.length-1)return;
     const previous=choice.express.route[index-1],next=choice.express.route[index+1];
     if(candidate.target<=previous.departure+1||candidate.target>=next.arrival-1)return;
     candidates.push({express:choice.express,point:candidate.point,target:candidate.target,score:Math.abs(candidate.target-candidate.point.arrival)});
    });
   });
   if(!candidates.length)return;
   candidates.sort((a,b)=>a.score-b.score);
   const selected=candidates[0];
   selected.point.timeOffset=selected.target-selected.point.baseArrival;
   recalc(selected.express);
   changed=true;
  });
  if(!changed)break;
 }
 schedules.forEach(recalc);
 schedules.forEach(s=>{
  delayEvents.filter(event=>event.trainId===s.id).sort((a,b)=>a.time-b.time).forEach(event=>applyDelayEvent(s,event));
  s.route.forEach(p=>{p.adjustmentBaseArrival=p.arrival;p.adjustmentBaseDeparture=p.departure;});
  rebuildTrainPath(s);
 });
 return schedules;
}
let scheduleCache=null,scheduleCacheKey="",collisionEvents=[],gameOver=false,activeCollision=null;
function visibleDayRange(){
 const visibleStart=START-panX/PX_HOUR*3600;
 const visibleEnd=START+(width-LEFT-panX)/PX_HOUR*3600;
 const horizon=Math.max(visibleEnd,currentTimeSeconds());
 return {first:Math.max(0,Math.floor((visibleStart-START)/86400)-1),last:Math.max(0,Math.floor((horizon-START)/86400)+1)};
}
function recoverDwellTimes(train,startIndex,excludeStartIndex){
 const first=Math.max(0,startIndex+(excludeStartIndex&&train.route[startIndex]&&train.route[startIndex].showDot?1:0));
 for(let i=first;i<train.route.length;i++){
  const stop=train.route[i];if(!stop.showDot)continue;
  const targetDeparture=Math.max(stop.arrival+60,stop.baseDeparture);
  const recovery=Math.max(0,stop.departure-targetDeparture);
  if(recovery>0){
   stop.departure-=recovery;stop.waitStart-=recovery;stop.waitEnd-=recovery;
   for(let j=i+1;j<train.route.length;j++){const p=train.route[j];p.arrival-=recovery;p.departure-=recovery;p.waitStart-=recovery;p.waitEnd-=recovery;}
  }
 }
 for(let i=startIndex;i<train.route.length;i++){
  const p=train.route[i];
  if(p.showDot&&i===startIndex&&excludeStartIndex)p.departure=Math.max(p.departure,p.baseDeparture);
  else{p.arrival=Math.max(p.arrival,p.baseArrival);p.departure=Math.max(p.departure,p.baseDeparture,p.arrival+(p.showDot?60:0));}
  p.waitStart=p.departure;p.waitEnd=p.departure;
 }
}
function adjustmentList(adjustment){
 if(!adjustment)return [];
 return Array.isArray(adjustment)?adjustment:[adjustment];
}
function adjustmentDeltaAt(adjustment,startIndex){
 return adjustmentList(adjustment).filter(item=>item.startIndex===startIndex).reduce((sum,item)=>sum+(Number(item.delta)||0),0);
}
// 確定済み調整を基準に、後から行う調整で確定時刻より前へ戻らないようにする。
// startIndex以前の確定済み移動量を下限とし、今回の下書きで既に加算された前区間分を差し引く。
function minimumAdjustmentDelta(trainId,startIndex,currentAdjustments){
 const committed=adjustmentList(committedAdjustments.get(trainId));
 const committedMinimum=committed
  .filter(item=>(Number(item.startIndex)||0)<=startIndex)
  .reduce((sum,item)=>sum+(Number(item.delta)||0),0);
 const currentBefore=adjustmentList(currentAdjustments)
  .filter(item=>(Number(item.startIndex)||0)<startIndex)
  .reduce((sum,item)=>sum+(Number(item.delta)||0),0);
 return committedMinimum-currentBefore;
}
function applyScheduleAdjustment(train,adjustments){
 if(!adjustments||!train.route.length)return 0;
 // 同じ列車に対する複数の調整を順番に適用する。後から動かした区間も前の調整を消さない。
 adjustmentList(adjustments).forEach(adjustment=>{
  const delta=typeof adjustment==="number"?adjustment:Number(adjustment.delta)||0;
  const startIndex=typeof adjustment==="number"?0:Math.max(0,Math.min(train.route.length-1,adjustment.startIndex||0));
  if(!delta)return;
  // 選択したスジの始点より前は固定する。駅の到着時刻は維持し、出発時刻から後ろを動かす。
  for(let i=startIndex;i<train.route.length;i++){
   const p=train.route[i];
   if(i===startIndex&&p.showDot){p.departure+=delta;p.waitStart+=delta;p.waitEnd+=delta;}
   else{p.arrival+=delta;p.departure+=delta;p.waitStart+=delta;p.waitEnd+=delta;}
  }
  recoverDwellTimes(train,startIndex,startIndex);
 });
 rebuildTrainPath(train);
 const last=train.route[train.route.length-1];return last.arrival-last.baseArrival;
}
function detectSingleTrackConflicts(schedules){
 collisionEvents=[];
 schedules.forEach(train=>{train.collisionRouteSegments=new Set();});
 const occupancy=[];
 schedules.forEach(train=>{
  for(let i=0;i<train.route.length-1;i++){
   const p=train.route[i],q=train.route[i+1],a=pointKm(p),b=pointKm(q);
   const middle=(a+b)/2;
   // 駅構内の停車・折り返しは除外し、駅間の単線区間だけを検査する。
   let section=-1;
   for(let k=0;k<D.stationRows.length-1;k++){
    const low=Math.min(D.stationRows[k][2],D.stationRows[k+1][2]);
    const high=Math.max(D.stationRows[k][2],D.stationRows[k+1][2]);
    if(middle>low+1e-6&&middle<high-1e-6){section=k;break;}
   }
   if(section<0)continue;
   const start=p.departure,end=q.arrival;
   if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
   occupancy.push({train,edgeIndex:i,section,start,end});
  }
 });
 for(let i=0;i<occupancy.length;i++){
  const a=occupancy[i];
  for(let j=i+1;j<occupancy.length;j++){
   const b=occupancy[j];
   if(a.train===b.train||a.section!==b.section||a.train.direction===b.train.direction)continue;
   if(Math.max(a.start,b.start)<Math.min(a.end,b.end)){
    a.train.collisionRouteSegments.add(a.edgeIndex);
    b.train.collisionRouteSegments.add(b.edgeIndex);
    collisionEvents.push({time:Math.max(a.start,b.start),trainA:a.train,trainB:b.train,section:D.stationRows[a.section][1],nextStation:D.stationRows[a.section+1][1],km:(D.stationRows[a.section][2]+D.stationRows[a.section+1][2])/2});
   }
  }
 }
 collisionEvents.sort((a,b)=>a.time-b.time);
}
function trains(){
 const range=visibleDayRange(),key=range.first+":"+range.last;
 if(!scheduleCache||scheduleCacheKey!==key){
  scheduleCache=buildSchedules(range.first,range.last);scheduleCacheKey=key;
  scheduleCache.forEach(train=>{
   const adjustment=draftAdjustments.get(train.id)||committedAdjustments.get(train.id);
   if(adjustment){train.adjustmentState=draftAdjustments.has(train.id)?"draft":"committed";applyScheduleAdjustment(train,adjustment);}
  });
  // 折り返し時間も停車時間として扱い、1分まで自動回復する。
  const byKey=new Map(scheduleCache.map(train=>[train.day+":"+train.number,train]));
  const links=validatedTurnbacks();
  for(let pass=0;pass<Math.max(1,links.length);pass++){
   let changed=false;
   links.forEach(link=>scheduleCache.filter(train=>train.number===link.from).forEach(from=>{
    const to=byKey.get(from.day+":"+link.to);
    if(!to||!from.route.length||!to.route.length)return;
    const last=from.route[from.route.length-1],first=to.route[0];
    const toAdjustment=draftAdjustments.get(to.id)||committedAdjustments.get(to.id);
    const ownFirstDelta=adjustmentDeltaAt(toAdjustment,0);
    const desiredDeparture=Math.max(last.arrival+60,last.baseDeparture,last.departure,first.baseDeparture+ownFirstDelta);
    const oldArrival=first.arrival,oldDeparture=first.departure,shift=desiredDeparture-oldDeparture;
    if(Math.abs(last.arrival-oldArrival)>0.001||Math.abs(shift)>0.001){
     first.arrival=last.arrival;first.departure=desiredDeparture;first.waitStart=desiredDeparture;first.waitEnd=desiredDeparture;
     for(let i=1;i<to.route.length;i++){const p=to.route[i];p.arrival+=shift;p.departure+=shift;p.waitStart+=shift;p.waitEnd+=shift;}
     recoverDwellTimes(to,1,false);
     if(from.adjustmentState)to.adjustmentState=from.adjustmentState;
     changed=true;
    }
    if(Math.abs(last.departure-desiredDeparture)>0.001){last.departure=desiredDeparture;last.waitStart=desiredDeparture;last.waitEnd=desiredDeparture;changed=true;}
   }));
   if(!changed)break;
  }
  scheduleCache.forEach(rebuildTrainPath);
  detectSingleTrackConflicts(scheduleCache);
 }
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
 lastAnimationGameTime=now;
 render();
});

skipButton.addEventListener("click",()=>{
 const next=Number(skipButton.dataset.nextTime);
 if(!Number.isFinite(next)||next<=currentTimeSeconds())return;
 gameClockBase=next;
 gameClockStartedAt=performance.now();
 lastAnimationGameTime=next;
 panX=(width-LEFT)/2-((next-START)/3600)*PX_HOUR;
 clamp();render();
});

// 明示された折り返し接続を、時刻表データと照合してから表示する。
// 時刻・運行経路そのものは変更せず、誤った接続だけを除外する。
function validatedTurnbacks(){
 const trainByNumber=new Map(D.exactTrains.map(train=>[train.number,train]));
 const usedFrom=new Set(),usedTo=new Set();
 return (D.turnbacks||[]).filter(link=>{
  const from=trainByNumber.get(link.from),to=trainByNumber.get(link.to);
  if(!from||!to||!from.path.length||!to.path.length)return false;
  const last=from.path[from.path.length-1],first=to.path[0];
  if(last[0]!==link.station||first[0]!==link.station)return false;
  if(!from.direction||!to.direction||from.direction===to.direction)return false;
  if(from.type!==to.type)return false;
  if(usedFrom.has(link.from)||usedTo.has(link.to))return false;
  // 終着側は同駅の連続時刻の先頭を到着、始発側は連続時刻の末尾を出発とする。
  let fromIndex=from.path.length-1;
  while(fromIndex>0&&from.path[fromIndex-1][0]===link.station)fromIndex--;
  let toIndex=0;
  while(toIndex+1<to.path.length&&to.path[toIndex+1][0]===link.station)toIndex++;
  const arrival=timeSeconds(from.path[fromIndex][1]),departure=timeSeconds(to.path[toIndex][1]);
  if(!Number.isFinite(arrival)||!Number.isFinite(departure)||departure<=arrival)return false;
  usedFrom.add(link.from);usedTo.add(link.to);
  return true;
 });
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
 // 調整後の運行データで折り返し接続を描画する。
 const renderedTrains=trains();
 const trainByNumber=new Map(renderedTrains.map(t=>[t.day+":"+t.number,t]));
 const dayRange=visibleDayRange(),turnbackLinks=validatedTurnbacks();
 for(let day=dayRange.first;day<=dayRange.last;day++)turnbackLinks.forEach(link=>{
  const from=trainByNumber.get(day+":"+link.from),to=trainByNumber.get(day+":"+link.to);
  if(!from||!to||!from.route.length||!to.route.length)return;
  const station=stationById.get(link.station);if(!station)return;
  const last=from.route[from.route.length-1],first=to.route[0];
  const x1=xTime(last.arrival),x2=xTime(first.departure),y=yDist(station[2]);
  if(Math.max(x1,x2)<LEFT||Math.min(x1,x2)>width||y<0||y>height)return;
  const changed=Math.abs(last.arrival-(last.adjustmentBaseArrival??last.baseArrival))>0.001||
   Math.abs(first.departure-(first.adjustmentBaseDeparture??first.baseDeparture))>0.001;
  const draft=from.adjustmentState==="draft"||to.adjustmentState==="draft";
  ctx.save();ctx.strokeStyle=changed?(draft?"#d97706":"#059669"):"#64748b";ctx.lineWidth=changed?2.8:2;
  ctx.setLineDash(changed?(draft?[7,4]:[]):[3,3]);ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();ctx.restore();
 });
 // train paths
 const nowSeconds=currentTimeSeconds();
 document.getElementById("scoreValue").textContent=String(Math.floor(Math.max(0,nowSeconds-START)/1200));
 updateSkipButton(renderedTrains,nowSeconds);
 renderedTrains.forEach(train=>{
  const path=train.path;if(path.length<2)return;
  const color=colors[train.type]||colors.local;
  ctx.save();ctx.globalAlpha=.95;
  for(let i=1;i<path.length;i++){
   const p=path[i-1],q=path[i],changed=!!(p.adjusted||q.adjusted);
   const collision=p.routeIndex!==q.routeIndex&&train.collisionRouteSegments&&train.collisionRouteSegments.has(p.routeIndex);
   const draft=changed&&(p.adjustmentState==="draft"||q.adjustmentState==="draft"||train.adjustmentState==="draft");
   ctx.strokeStyle=collision?"#dc2626":(changed?(draft?"#d97706":"#059669"):color);
   ctx.lineWidth=collision?6:(changed?2.8:1.8);
   ctx.setLineDash(collision?[]:(changed?(draft?[7,4]:[]):(train.exact?[]:[4,3])));
   ctx.beginPath();ctx.moveTo(xTime(p.time),yDist(p.station[2]));ctx.lineTo(xTime(q.time),yDist(q.station[2]));ctx.stroke();
  }
  ctx.setLineDash([]);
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
 // 選択中の列車を強調表示
 if(selectedTrainId){
  const selected=renderedTrains.find(train=>train.id===selectedTrainId);
  if(selected&&selected.path.length>1){
   ctx.save();ctx.globalAlpha=.95;ctx.strokeStyle="#0f172a";ctx.lineWidth=5;ctx.setLineDash([]);ctx.beginPath();
   selected.path.forEach((p,i)=>{const x=xTime(p.time),y=yDist(p.station[2]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();
   for(let i=1;i<selected.path.length;i++){
    const p=selected.path[i-1],q=selected.path[i],changed=!!(p.adjusted||q.adjusted);
    const collision=p.routeIndex!==q.routeIndex&&selected.collisionRouteSegments&&selected.collisionRouteSegments.has(p.routeIndex);
    const draft=changed&&(p.adjustmentState==="draft"||q.adjustmentState==="draft"||selected.adjustmentState==="draft");
    ctx.strokeStyle=collision?"#dc2626":(changed?(draft?"#d97706":"#059669"):(colors[selected.type]||colors.local));
    ctx.lineWidth=collision?6:2.5;ctx.setLineDash(collision?[]:(changed?(draft?[7,4]:[]):[]));
    ctx.beginPath();ctx.moveTo(xTime(p.time),yDist(p.station[2]));ctx.lineTo(xTime(q.time),yDist(q.station[2]));ctx.stroke();
   }
   if(selectedStopId){const stop=selected.route.find(p=>p.showDot&&p.id===selectedStopId);if(stop){const x=xTime(stop.arrival),y=yDist(stationById.get(stop.id)[2]);ctx.fillStyle="#fff";ctx.strokeStyle="#0f172a";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke();}}
   ctx.restore();
  }
 }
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
 // 衝突地点をダイヤ上に大きく表示する。
 if(activeCollision){
  const cx=xTime(activeCollision.time),cy=yDist(activeCollision.km);
  ctx.save();ctx.fillStyle="rgba(220,38,38,.18)";ctx.beginPath();ctx.arc(cx,cy,24,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#dc2626";ctx.lineWidth=4;ctx.beginPath();ctx.arc(cx,cy,19,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx-13,cy-13);ctx.lineTo(cx+13,cy+13);ctx.moveTo(cx+13,cy-13);ctx.lineTo(cx-13,cy+13);ctx.stroke();
  ctx.fillStyle="#b91c1c";ctx.font="bold 16px sans-serif";ctx.textAlign="center";ctx.textBaseline="bottom";ctx.fillText("衝突発生！",cx,cy-29);ctx.restore();
 }
 // Scrollbars
 const trackH=height-24,contentH=BASE_H*DIST_SCALE,scrollY=Math.max(0,TOP+contentH-height),thumbH=Math.max(30,Math.min(trackH,height/contentH*trackH));
 if(scrollY>0){const ty=10+(-panY/scrollY)*(trackH-thumbH);ctx.fillStyle="rgba(15,23,42,.16)";ctx.fillRect(width-10,10,6,trackH);ctx.fillStyle="rgba(100,116,139,.55)";ctx.fillRect(width-10,ty,6,thumbH);}
}

canvas.addEventListener("wheel",e=>{e.preventDefault();if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))panX-=e.deltaY||e.deltaX;else panY-=e.deltaY;clamp();render();},{passive:false});
function findTrainLineAt(x,y,tolerance=18){
 let chosen=null,best=Infinity,chosenRouteIndex=-1,chosenSelected=false,chosenOrder=-1;
 const list=trains();
 // 選択中の列車を優先する。重なったスジでは、最後に描画された（手前に見える）列車を優先する。
 list.forEach((train,trainOrder)=>{
  for(let i=0;i<train.path.length-1;i++){
   const p=train.path[i],q=train.path[i+1];
   const d=pointSegmentDistance(x,y,xTime(p.time),yDist(p.station[2]),xTime(q.time),yDist(q.station[2]));
   // 補助点を含め、線分のどちら側の点からもrouteIndexを特定する。
   let routeIndex=Number.isInteger(p.routeIndex)?p.routeIndex:(Number.isInteger(q.routeIndex)?q.routeIndex:-1);
   if(routeIndex<0){
    routeIndex=train.route.reduce((bestIndex,point,index)=>{
     if(point.id!==p.station.id)return bestIndex;
     const pointTime=Math.min(Math.abs(point.arrival-p.time),Math.abs(point.departure-p.time));
     return bestIndex<0||pointTime<Math.min(Math.abs(train.route[bestIndex].arrival-p.time),Math.abs(train.route[bestIndex].departure-p.time))?index:bestIndex;
    },-1);
   }
   if(routeIndex<0)continue;
   const isSelected=train.id===selectedTrainId;
   const tied=Math.abs(d-best)<0.75;
   if(d>best+0.75)continue;
   if(tied&&((chosenSelected&&!isSelected)||(chosenSelected===isSelected&&trainOrder<chosenOrder)))continue;
   best=d;chosen=train;chosenRouteIndex=routeIndex;chosenSelected=isSelected;chosenOrder=trainOrder;
  }
 });
 return best<=tolerance&&chosen?{train:chosen,routeIndex:chosenRouteIndex}:null;
}
function updateAdjustmentBar(){
 const bar=document.getElementById("adjustmentBar");
 bar.classList.toggle("hidden",draftAdjustments.size===0);
 if(draftAdjustments.size){document.getElementById("adjustmentCount").textContent=String(draftAdjustments.size);}
}
function finishLineDrag(){
 if(lineDrag){
  if(lineDrag.moved){
   const current=draftAdjustments.get(lineDrag.trainId)||[];
   draftAdjustments.set(lineDrag.trainId,current);
   scheduleCache=null;updateAdjustmentBar();refreshSelectedTrainInfo();render();
  }
 }
 lineDrag=null;dragging=false;canvas.style.cursor="crosshair";
}
canvas.addEventListener("pointerdown",e=>{
 const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 const hit=x>LEFT?findTrainLineAt(x,y):null;
 const target=hit?hit.train:null;
 pointerMoved=false;dragX=e.clientX;dragY=e.clientY;startPanX=panX;startPanY=panY;
 if(target){
  const existing=draftAdjustments.get(target.id)||committedAdjustments.get(target.id)||[];
  const initial=adjustmentDeltaAt(existing,hit.routeIndex);
  lineDrag={trainId:target.id,startX:e.clientX,initialDelta:initial,startIndex:hit.routeIndex,pointerId:e.pointerId,moved:false};
  canvas.style.cursor="ew-resize";
 }else{
  dragging=true;canvas.style.cursor="grabbing";
 }
 canvas.setPointerCapture(e.pointerId);
});
// Pointer Capture後も確実に移動イベントを受け取れるよう、window側で追跡する。
window.addEventListener("pointermove",e=>{
 if(lineDrag){
  if(lineDrag.pointerId!==e.pointerId)return;
  e.preventDefault();
  const dx=e.clientX-lineDrag.startX;
  if(Math.abs(dx)>2){
   lineDrag.moved=true;pointerMoved=true;
   const proposedDelta=lineDrag.initialDelta+dx*3600/PX_HOUR;
   const adjustments=[...(draftAdjustments.get(lineDrag.trainId)||committedAdjustments.get(lineDrag.trainId)||[])];
   const minimumDelta=minimumAdjustmentDelta(lineDrag.trainId,lineDrag.startIndex,adjustments);
   const delta=Math.max(proposedDelta,minimumDelta);
   const existingIndex=adjustments.findIndex(item=>item.startIndex===lineDrag.startIndex);
   if(existingIndex>=0)adjustments[existingIndex]={delta,startIndex:lineDrag.startIndex};
   else adjustments.push({delta,startIndex:lineDrag.startIndex});
   draftAdjustments.set(lineDrag.trainId,adjustments);
   scheduleCache=null;updateAdjustmentBar();refreshSelectedTrainInfo();render();
  }
  return;
 }
 if(!dragging)return;
 if(Math.abs(e.clientX-dragX)>4||Math.abs(e.clientY-dragY)>4)pointerMoved=true;
 panX=startPanX+(e.clientX-dragX);panY=startPanY+(e.clientY-dragY);clamp();render();
},{passive:false});
function endPointerInteraction(e){
 if(lineDrag){
  if(e&&lineDrag.pointerId!==e.pointerId)return;
  finishLineDrag();suppressClick=pointerMoved;return;
 }
 dragging=false;canvas.style.cursor="crosshair";suppressClick=pointerMoved;
}
window.addEventListener("pointerup",endPointerInteraction);
window.addEventListener("pointercancel",endPointerInteraction);
// クリック位置に最も近いスジ、または停車点を選択する
function pointSegmentDistance(px,py,x1,y1,x2,y2){
 const dx=x2-x1,dy=y2-y1,len=dx*dx+dy*dy;
 const t=len?Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/len)):0;
 return Math.hypot(px-(x1+t*dx),py-(y1+t*dy));
}
canvas.addEventListener("click",e=>{
 if(suppressClick){suppressClick=false;return;}
 const rect=canvas.getBoundingClientRect();
 const x=e.clientX-rect.left,y=e.clientY-rect.top;
 if(x<=LEFT){
  let nearest=null,dist=Infinity;
  D.stationRows.forEach(s=>{const d=Math.abs(y-yDist(s[2]));if(d<dist){dist=d;nearest=s;}});
  if(nearest&&dist<20)showStation(nearest,y);
  return;
 }
 const list=trains();let dotChoice=null,dotDistance=Infinity;
 list.forEach(train=>train.route.forEach((p,index)=>{
  if(!p.showDot)return;
  const station=stationById.get(p.id);if(!station)return;
  const d=Math.hypot(x-xTime(p.arrival),y-yDist(station[2]));
  if(d<dotDistance){dotDistance=d;dotChoice={train,stopId:p.id,index};}
 }));
 if(dotChoice&&dotDistance<=11){showTrainInfo(dotChoice.train,dotChoice.stopId);return;}
 const lineHit=findTrainLineAt(x,y,8);
 if(lineHit){showTrainInfo(lineHit.train,null);return;}
});

// 仮調整の確定・全取り消し
 document.getElementById("adjustmentConfirm").addEventListener("click",()=>{
  draftAdjustments.forEach((adjustment,id)=>committedAdjustments.set(id,adjustment));
  draftAdjustments.clear();scheduleCache=null;updateAdjustmentBar();refreshSelectedTrainInfo();render();
 });
 document.getElementById("adjustmentCancel").addEventListener("click",()=>{
  draftAdjustments.clear();scheduleCache=null;updateAdjustmentBar();refreshSelectedTrainInfo();render();
 });
function updateTrainInfoContents(train,stopId){
 const panel=document.getElementById("trainInfoPanel");
 const title=document.getElementById("trainInfoTitle");
 const body=document.getElementById("trainInfoBody");
 const typeName=train.type==="express"?"特急":train.type==="rapid"?"快速":"普通";
 title.textContent=train.number+"｜"+train.name;
 const rows=train.route.filter(p=>p.showDot).map(p=>{
  const station=stationById.get(p.id),arrival=p.arrival,departure=p.departure;
  if(!station)return "";
  const active=p.id===stopId;
  return '<tr class="'+(active?'selected-stop':'')+'"><th>'+station[1]+'</th><td>'+fmt(arrival)+'</td><td>'+fmt(departure)+'</td></tr>';
 }).join("");
 body.innerHTML='<div class="train-info-meta"><span>'+typeName+'</span><span>方向：'+(train.direction==="down"?"肥後大津方面":"熊本方面")+'</span><span>'+ (train.day===0?"当日":("+"+train.day+"日")) +'</span></div>'+
  '<div class="train-info-table-wrap"><table class="train-info-table"><thead><tr><th>停車駅</th><th>到着</th><th>出発</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
  '<p class="train-info-note">停車点をクリックすると、その駅の行を強調表示します。</p>';
 panel.classList.remove("hidden");
}
function refreshSelectedTrainInfo(){
 if(!selectedTrainId||document.getElementById("trainInfoPanel").classList.contains("hidden"))return;
 const current=trains().find(train=>train.id===selectedTrainId);
 if(current)updateTrainInfoContents(current,selectedStopId);
}
function showTrainInfo(train,stopId){
 selectedTrainId=train.id;selectedStopId=stopId;
 updateTrainInfoContents(train,stopId);render();
}
document.getElementById("trainInfoClose").addEventListener("click",()=>{
 document.getElementById("trainInfoPanel").classList.add("hidden");selectedTrainId=null;selectedStopId=null;render();
});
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
function finishGame(event){
 if(gameOver||!event)return;
 gameOver=true;activeCollision=event;
 const collisionTime=Number(event.time);
 gameClockBase=Number.isFinite(collisionTime)?collisionTime:currentTimeSeconds();
 gameClockStartedAt=performance.now();gameSpeed=0;gameSpeedSelect.disabled=true;
 if(gameSpeedSelect)gameSpeedSelect.value="0";
 panX=(width-LEFT)/2-((gameClockBase-START)/3600)*PX_HOUR;
 panY=height/2-TOP-((Number(event.km)||0)/MAX_KM)*BASE_H*DIST_SCALE;clamp();
 document.getElementById("gameOverTime").textContent=fmt(gameClockBase);
 document.getElementById("gameOverScore").textContent=String(Math.floor(Math.max(0,gameClockBase-START)/1200));
 document.getElementById("gameOverReason").textContent=(event.trainA?.number||"列車A")+" と "+(event.trainB?.number||"列車B")+" が "+(event.section||"区間")+"〜"+(event.nextStation||"次駅")+" 間で衝突しました。";
 document.getElementById("collisionImpact").classList.remove("hidden");
 render();
 window.setTimeout(()=>{
  document.getElementById("collisionImpact").classList.add("hidden");
  document.body.classList.add("game-over-active");
  const screen=document.getElementById("gameOverOverlay");
  screen.classList.remove("hidden");
  screen.setAttribute("aria-hidden","false");
 },900);
}
document.getElementById("gameOverReplay").addEventListener("click",()=>window.location.reload());
document.getElementById("gameOverViewTimetable").addEventListener("click",()=>document.getElementById("gameOverOverlay").classList.add("hidden"));
function animationFrame(){
 if(gameOver)return;
 const now=currentTimeSeconds();
 trains();
 // 時刻倍率が高くても衝突時刻を飛び越えたフレームで必ず終了判定する。
 const imminent=collisionEvents.find(event=>Number.isFinite(event.time)&&event.time<=now+0.0001);
 if(imminent){finishGame(imminent);return;}
 const elapsed=Math.max(0,now-lastAnimationGameTime);
 lastAnimationGameTime=now;
 if(now>=delayGraceUntil&&elapsed>0){
  const targets=activeDelayTargets(trains(),now);
  if(targets.length){
   delayCountdown-=elapsed;
   if(delayCountdown<=0){
    const selected=targets[Math.floor(Math.random()*targets.length)];
    const event={trainId:selected.train.id,time:now,minutes:randomDelayMinutes(),kind:selected.state.kind,index:selected.state.index};
    if(selected.state.kind==="running"){
     const from=selected.train.route[selected.state.index],to=selected.train.route[selected.state.index+1];
     if(from&&to){
      const span=to.arrival-from.departure;
      const ratio=span>0?Math.max(0,Math.min(1,(now-from.departure)/span)):0;
      event.km=pointKm(from)+(pointKm(to)-pointKm(from))*ratio;
     }
    }
    if(applyDelayEvent(selected.train,event)){
     delayEvents.push(event);
     detectSingleTrackConflicts(trains());
     refreshSelectedTrainInfo();
     gameClockBase=now;
     gameClockStartedAt=performance.now();
     gameSpeed=1;
     gameSpeedSelect.value="1";
     lastAnimationGameTime=now;
     showDelayNotice(selected.train,event.minutes);
     delayCountdown=randomDelayIntervalSeconds();
    }else{
     delayCountdown=randomDelayIntervalSeconds();
    }
   }
  }
 }
 render();
 window.requestAnimationFrame(animationFrame);
}
window.requestAnimationFrame(animationFrame);
})();