(function(){
  "use strict";
  const data=window.RAIL_DATA;
  const route=document.getElementById("routeMap");
  const body=document.getElementById("timetableRows");
  const filter=document.getElementById("filterInput");
  const date=document.getElementById("timetableDate");
  const count=document.getElementById("resultCount");
  const source=document.getElementById("sourceLink");
  let direction="down";
  date.textContent=data.timetableLabel;
  document.getElementById("stationCount").textContent=data.stationRows.length;
  route.innerHTML=data.stationRows.map((s,i)=>{
    const end=i===0||i===data.stationRows.length-1;
    return '<div class="station '+(s[4]?'major ':'')+(end?'end':'')+'"><span class="km">'+Number(s[2]).toFixed(1)+' km</span><span class="dot"></span><span class="station-name">'+s[1]+'</span>'+(end?'<small>'+(i===0?'起点':'終点')+'</small>':'')+'</div>';
  }).join("");
  function render(){
    const list=direction==="down"?data.kumamotoDownDepartures:data.kumamotoUpDepartures;
    const q=filter.value.trim().toLowerCase();
    const rows=list.filter(x=>(x.join(" ")).toLowerCase().includes(q));
    body.innerHTML=rows.map(x=>{
      const type=x[2]==="rapid"?"快速・区間快速":x[2]==="express"?"特急":"普通";
      const cls=x[2]==="rapid"?"rapid":"";
      const destination=data.destinationNames[x[1]]||x[1];
      return '<tr><td>'+x[0]+'</td><td><span class="kind '+cls+'">'+type+'</span></td><td>'+destination+'</td></tr>';
    }).join("")||'<tr><td colspan="3">該当する列車はありません</td></tr>';
    count.textContent=rows.length+" / "+list.length+" 本を表示";
    source.href=direction==="down"?data.source.kumamotoDown:data.source.kumamotoUp;
    source.textContent="熊本駅 "+(direction==="down"?"八代方面":"博多方面")+" のJR九州公式時刻表を開く ↗";
  }
  document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
    direction=btn.dataset.direction;
    document.querySelectorAll(".tab").forEach(b=>{const active=b===btn;b.classList.toggle("active",active);b.setAttribute("aria-selected",String(active));});
    filter.value="";
    render();
  }));
  filter.addEventListener("input",render);
  render();
})();