(function(){
  "use strict";
  const data=window.RAIL_DATA;
  const canvas=document.getElementById("diagramCanvas");
  const body=document.getElementById("timetableRows");
  const filter=document.getElementById("filterInput");
  const date=document.getElementById("timetableDate");
  const count=document.getElementById("resultCount");
  const source=document.getElementById("sourceLink");
  let direction="down";
  date.textContent=data.timetableLabel;
  const W=1600, LEFT=230, RIGHT=1560, TOP=42, ROW=27, BOTTOM=24;
  const H=TOP+data.stationRows.length*ROW+BOTTOM;
  const START=5*60, END=24*60;
  const xAt=minutes=>LEFT+(minutes-START)/(END-START)*(RIGHT-LEFT);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function renderDiagram(){
    const list=direction==="down"?data.kumamotoDownDepartures:data.kumamotoUpDepartures;
    const kumamotoIndex=data.stationRows.findIndex(s=>s[0]==="kumamoto");
    const yAt=i=>TOP+i*ROW+ROW/2;
    let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img">';
    svg+='<rect width="'+W+'" height="'+H+'" fill="#101827"/>';
    for(let hour=5;hour<=24;hour++){
      const x=xAt(hour*60);
      svg+='<line x1="'+x+'" y1="28" x2="'+x+'" y2="'+(H-BOTTOM)+'" stroke="'+(hour%3===0?'#40516a':'#27364b')+'" stroke-width="'+(hour%3===0?1.4:1)+'"/>';
      if(hour<24)svg+='<text x="'+x+'" y="20" fill="#a9bbd1" font-size="12" text-anchor="middle">'+String(hour).padStart(2,"0")+':00</text>';
    }
    svg+='<line x1="'+(LEFT-12)+'" y1="28" x2="'+(LEFT-12)+'" y2="'+(H-BOTTOM)+'" stroke="#53647b" stroke-width="2"/>';
    data.stationRows.forEach((s,i)=>{
      const y=yAt(i), isK=s[0]==="kumamoto", major=s[4];
      svg+='<line x1="'+(LEFT-12)+'" y1="'+y+'" x2="'+RIGHT+'" y2="'+y+'" stroke="'+(isK?'#526b87':'#202d40')+'" stroke-width="'+(isK?1.7:1)+'"/>';
      svg+='<circle cx="'+(LEFT-12)+'" cy="'+y+'" r="'+(major?4:2.5)+'" fill="'+(isK?'#fbbf24':'#7890aa')+'"/>';
      svg+='<text x="'+(LEFT-26)+'" y="'+(y+4)+'" fill="'+(isK?'#fbbf24':major?'#e5edf7':'#a9b8ca')+'" font-size="'+(isK?14:12)+'" font-weight="'+(isK?800:major?650:400)+'" text-anchor="end">'+esc(s[1])+'</text>';
      if(major)svg+='<text x="'+(LEFT-6)+'" y="'+(y-7)+'" fill="#637994" font-size="9">'+Number(s[2]).toFixed(1)+'km</text>';
    });
    const y=yAt(kumamotoIndex);
    list.forEach((train,i)=>{
      const [time,dest,type]=train;
      const [hh,mm]=time.split(":").map(Number);
      const x=xAt(hh*60+mm);
      const color=direction==="down"?"#fb923c":"#38bdf8";
      const destName=data.destinationNames[dest]||dest;
      svg+='<g class="train-point"><title>'+esc(time+" · "+(type==="rapid"?"快速":type==="express"?"特急":"普通")+" · "+destName)+'</title><circle cx="'+x+'" cy="'+y+'" r="5.2" fill="'+color+'" stroke="#101827" stroke-width="1.5"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="transparent" stroke="'+color+'" stroke-opacity=".0"/></g>';
    });
    svg+='<text x="'+(LEFT+8)+'" y="'+(y-12)+'" fill="#fbbf24" font-size="10" font-weight="700">熊本駅 発車点</text>';
    svg+='</svg>';
    canvas.innerHTML=svg;
    count.textContent=list.length+"本の熊本駅発車時刻を表示";
  }
  function renderTable(){
    const list=direction==="down"?data.kumamotoDownDepartures:data.kumamotoUpDepartures;
    const q=filter.value.trim().toLowerCase();
    const rows=list.filter(x=>(x.join(" ")).toLowerCase().includes(q));
    body.innerHTML=rows.map(x=>{
      const type=x[2]==="rapid"?"快速・区間快速":x[2]==="express"?"特急":"普通";
      const cls=x[2]==="rapid"?"rapid":"";
      const destination=data.destinationNames[x[1]]||x[1];
      return '<tr><td>'+x[0]+'</td><td><span class="kind '+cls+'">'+type+'</span></td><td>'+destination+'</td></tr>';
    }).join("")||'<tr><td colspan="3">該当する列車はありません</td></tr>';
    source.href=direction==="down"?data.source.kumamotoDown:data.source.kumamotoUp;
    source.textContent="熊本駅 "+(direction==="down"?"八代方面":"博多方面")+" のJR九州公式時刻表を開く ↗";
  }
  function render(){renderDiagram();renderTable();}
  document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
    direction=btn.dataset.direction;
    document.querySelectorAll(".tab").forEach(b=>{const active=b===btn;b.classList.toggle("active",active);b.setAttribute("aria-selected",String(active));});
    filter.value="";
    render();
  }));
  filter.addEventListener("input",renderTable);
  render();
})();