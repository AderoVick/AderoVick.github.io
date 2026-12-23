(() => {
  'use strict';
  const id=x=>document.getElementById(x), box=id('graph'), svg=id('series'), input=id('cursor'), tip=id('tip');
  const numeric=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
  const number=n=>numeric.format(n);
  const dateStr=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
  const tick=n=>Math.abs(n)>=1e6?number(n/1e6)+'m':Math.abs(n)>=10000?number(n/1000)+'k':number(n);
  let state,view='orders',geometry;
  function hide(){
    tip.hidden=true;
    id('marker')?.setAttribute('visibility','hidden');
  }
  function inspect(index,show=true) {
    if(!geometry)return;
    const {x,y,series,baseline,w,h,from}=geometry, {data,fit}=state;
    const i=Math.max(from,Math.min(index,series.length-1));
    const px=x(i),py=y(series[i]);
    const title=dateStr(data.dates[i]);
    const entries=view==='orders'?['Actual '+number(fit.actual[i]),'Baseline '+number(fit.expected[i]),'Gap '+number(fit.dailyGap[i])]:
      [(view==='sum'?'Cumulative lift ':'Daily gap ')+number(series[i])];
    input.value=i;
    input.setAttribute('aria-valuetext',[title,...entries].join(', '));
    if(!show)return;
    const m=id('marker');
    m.setAttribute('visibility','visible');
    m.innerHTML='<path d="M'+px+' 23V'+(h-31)+'" stroke="#ceddef" stroke-dasharray="3 3"/>'+
      (baseline?'<circle cx="'+px+'" cy="'+y(baseline[i])+'" r="4" fill="#9aceff" stroke="#15273e" stroke-width="1.5"/>':'')+
      '<circle cx="'+px+'" cy="'+py+'" r="5" fill="#ff8848" stroke="#fff" stroke-width="2"/>';
    tip.innerHTML='<b>'+title+'</b>'+entries.join('<br>');
    tip.hidden=false;
    tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,px+tip.offsetWidth+13>w?px-tip.offsetWidth-13:px+13))+'px';
    tip.style.top=Math.max(0,Math.min(h-tip.offsetHeight,py-tip.offsetHeight/2))+'px';
  }
  function draw(){
    if(!state || box.clientWidth<40)return;
    const {fit,start,data}=state, w=box.clientWidth,h=box.clientHeight,small=w<500;
    hide();
    const n=data.dates.length,from=view==='sum'?start:0;
    let running=0;
    const series=view==='sum'?fit.dailyGap.map((g,i)=>i<start?0:(running+=g)):view==='gap'?fit.dailyGap:fit.actual;
    const baseline=view==='orders'?fit.expected:null;
    const values=baseline?[...series,...baseline]:[...series,0];
    const low=Math.min(...values),high=Math.max(...values);
    const raw=Math.max(1,(high-low)/4.4), mag=10**Math.floor(Math.log10(raw));
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(k=>k*mag).find(k=>k>=raw);
    const min=low===0?0:Math.floor((low-.06*step)/step)*step;
    const max=Math.max(min+step*2,Math.ceil((high+.06*step)/step)*step);
    const left=Math.max(small?32:38,...[min,max].map(v=>tick(v).length*(small?6.4:7.4)+8)),end=w-(small?15:21);
    const top=28,bottom=h-30;
    const x=i=>left+(end-left)*(i-from)/(n-from-1);
    const y=v=>bottom-(v-min)/(max-min)*(bottom-top);
    geometry={x,y,series,baseline,w,h,from};
    const pos=(i,v)=>x(i).toFixed(2)+','+y(v).toFixed(2);
    const path=(arr,a=from)=>'M'+arr.slice(a).map((v,j)=>pos(a+j,v)).join(' L');
    const launch=x(start),sky='#9dcefa',fire='#ff884e',txt='#afc2da';
    const label=(a,b,s,anchor='middle',fill=txt)=>'<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="'+(small?10.2:11.5)+'" font-family="Inter,Arial,sans-serif">'+s+'</text>';
    let html='<title id="chart-title">'+id('trend-title').textContent+'</title><desc id="chart-desc">'+(baseline?'Orange line shows actual orders. Dashed blue line shows the estimated orders without the campaign.':'Difference between actual and expected orders.')+' Estimated campaign impact of '+number(fit.impact)+' orders. Full daily table in Diagnostics.</desc>';
    html+='<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff7936" stop-opacity=".48"/><stop offset="1" stop-color="#ff884e" stop-opacity=".07"/></linearGradient></defs>';
    if(view!=='sum')html+='<rect x="'+launch+'" y="'+top+'" width="'+(end-launch)+'" height="'+(bottom-top)+'" fill="#ff8d51" opacity=".073"/>';
    for(let row=0;row<=Math.round((max-min)/step);row++){
      const v=min+step*row,py=y(v);
      html+='<path d="M'+left+' '+py+'H'+end+'" stroke="'+(v===0?'#8295ad':'#ffffff25')+'" stroke-width="1"/>'+label(left-9,py+4,tick(v),'end');
    }
    const totalTicks=Math.min(n-from,small?4:w<680?6:7);
    for(let j=0;j<totalTicks;j++){
      const step=(n-1-from)/(totalTicks-1), regular=from+Math.round(step*j);
      const idx=j>0 && j<totalTicks-1 && Math.abs(regular-start)<=Math.min(2,step*.15)?start:regular;
      html+=label(x(idx)+(j===totalTicks-1?-6:0),h-6,dateStr(data.dates[idx]));
    }
    if(baseline){
      const outline=baseline.map((v,i)=>pos(i,v)).slice(start).reverse().join(' L');
      html+='<path d="'+path(series,start)+' L'+outline+' Z" fill="url(#fill)"/>';
    }else if(view==='sum'){
      html+='<path d="'+path(series)+'L'+end+','+y(0)+'H'+left+'Z" fill="url(#fill)"/>';
    }
    html+='<path d="M'+launch+' '+(top-4)+'V'+bottom+'" fill="none" stroke="#f9a47b" stroke-dasharray="4 4" opacity=".86"/>';
    const labelAt=Math.max(left+31,Math.min(end-36,launch));
    html+=label(labelAt,15,small?'Launch':'Campaign start','middle','#ffb28b');
    const line=(a,c,dash,width)=>'<path d="'+path(a)+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+dash+'"/>';
    html+=line(series,fire,'none',small?2:2.55);
    if(baseline)html+=line(baseline,sky,'5 5',small?1.7:2.05);
    html+='<circle cx="'+end+'" cy="'+y(series[n-1])+'" r="4.2" fill="'+fire+'" stroke="#13263c" stroke-width="1.5"/><g id="marker" visibility="hidden"></g>';
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.innerHTML=html;
    input.min=from;input.max=n-1;
    inspect(start,false);
  }
  function atPointer(ev){
    if(!geometry)return;
    const {x,from}=geometry;
    inspect(from+Math.round((ev.clientX-box.getBoundingClientRect().left-x(from))/(x(from+1)-x(from))));
  }
  input.addEventListener('pointermove',atPointer);
  input.addEventListener('pointerdown',ev=>{ev.preventDefault();input.focus({preventScroll:true});atPointer(ev)});
  input.addEventListener('pointerleave',hide);
  input.addEventListener('input',()=>inspect(Number(input.value)));
  input.addEventListener('focus',()=>inspect(Number(input.value)));
  input.addEventListener('blur',hide);
  input.addEventListener('keydown',ev=>{if(ev.key==='Escape')hide()});
  new ResizeObserver(draw).observe(box);
  globalThis.LiftChart=(s,v)=>{
    state=s;view=v;
    id('trend-title').textContent={orders:'Order trend',gap:'Daily lift',sum:'Cumulative lift'}[v];
    id('legend').innerHTML=v==='orders'?'<span>Actual orders</span><span class="base">Estimated without ads</span>':v==='gap'?'<span>Daily difference in orders</span>':'<span>Additional orders since launch</span>';
    draw();
  };
})();
