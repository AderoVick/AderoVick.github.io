(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const paths={
    grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    pulse:'M2 12h5l3-9 4 18 3-9h5',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    upload:'M12 15V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
    chev:'m6 9 6 6 6-6',layers:'m3 7 9-5 9 5-9 5z M3 12l9 5 9-5M3 17l9 5 9-5',
    arrow:'M4 12h16m-6-6 6 6-6 6',arrUp:'M5 19 19 5M6 5h13v13',
    map:'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    reset:'M3 4v6h6 M3.5 10a9 9 0 1 1 .7 6',
    orders:'M3 7h18l-1 14H4L3 7ZM8 9V6a4 4 0 0 1 8 0v3',
    trend:'M2 17l7-7 4 4 8-9m-6 0h6v6',
    cash:'M3 5h18v14H3z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 9a4 4 0 0 0 4-4m10 0a4 4 0 0 0 4 4M3 15a4 4 0 0 1 4 4m10 0a4 4 0 0 1 4-4',
    target:'M20 11a8 8 0 1 1-7-7M16 12a4 4 0 1 1-4-4m0 4 7-7m-2 2V4l3-2v2h2l-2 3z',
    x:'m6 6 12 12 M18 6 6 18',doc:'M5 2h9l5 5v15H5z M14 2v6h5M9 13h6m-6 4h4',
    print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM18 11h1',
    table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11'
  };
  function icons(root=document){
    root.querySelectorAll('i[data-i]').forEach(el=>{
      el.setAttribute('aria-hidden','true');
      el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+paths[el.dataset.i]+'"/></svg>';
    });
  }
  icons();
  const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number=(value,d=0)=>Number.isFinite(value)?value.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
  const short=(value,d=0)=>Math.abs(value)>=1e6?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(value):number(value,d);
  const signed=(value,d=0)=>Number.isFinite(value)?(Math.abs(value)<.5*10**(-d)?'':value>0?'+':'−')+short(Math.abs(value),d):'—';
  const pct=value=>Number.isFinite(value)?signed(value,1)+'%':'—';
  const usd=(v,d=0)=>Number.isFinite(v)?(v<=-.5*10**(-d)?'−':'')+'$'+short(Math.abs(v),d):'—';
  const amount=v=>usd(v,Number.isInteger(v)?0:2);
  const day=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  const attrText=(el,text)=>{el.textContent=text;el.hidden=!text};
  const message=(id,text)=>attrText($(id),text);
  let snapshot, imported=null, pending=null, chosenView='orders', readVersion=0;
  const sections={overview:'Campaign impact',diagnostics:'Model diagnostics',method:'How LiftScope works'};
  const active=()=>Object.hasOwn(sections,location.hash.slice(1))?location.hash.slice(1):'overview';
  function navigate(){
    const v=active();
    for(const name in sections){
      const selected=name===v,link=document.querySelector('nav a[href="#'+name+'"]');
      $(name).hidden=!selected;
      if(selected)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    }
    $('heading').textContent=sections[v];
    $('case').closest('.scenario-wrap').hidden=v==='method';
    if(snapshot){
      renderContext();
      if(v==='diagnostics')renderDiagnostics();
      if(v==='overview')LiftChart(snapshot,chosenView);
    }
    window.scrollTo(0,0);
  }
  function renderContext(){
    const {scenario,treated,start,data}=snapshot;
    const isFile=scenario==='csv';
    $('tag').hidden=active()==='method';
    $('tag').textContent=isFile?'Local CSV':'Simulated data';
    $('tag').classList.toggle('local',isFile);
    $('context').innerHTML=active()==='method'?'A practical guide to measuring marketing lift with a synthetic control.':
      '<b>'+safe(data.markets[treated].name)+'</b><span>·</span>'+day(data.dates[start])+' – '+day(data.dates.at(-1))+'<span>·</span>'+(data.dates.length-start)+' campaign days<span>·</span>'+data.markets.length+' markets';
  }
  function setChoices(select,date,data,start,treated){
    select.replaceChildren(...data.markets.map((row,i)=>new Option(row.name,String(i))));
    select.value=treated;
    date.min=data.dates[28];date.max=data.dates.at(-7);date.value=data.dates[start];
  }
  function build(scenario,treated,start,spend,value){
    const data=scenario==='csv'?imported.data:LiftDemo.generate(scenario,treated,start);
    LiftData.checkWindow(data,start);
    const fit=LiftModel.fit({...data,treated,start});
    let sensitivity=null;
    if(data.markets.length>5){
      const omit=fit.weights[0].index;
      const refit=LiftModel.fit({...data,markets:data.markets.filter((_,i)=>i!==omit),treated:treated-(omit<treated?1:0),start});
      sensitivity={name:data.markets[omit].name,impact:refit.impact,lift:refit.lift};
    }
    return {scenario,data,treated,start,spend,value,fit,sensitivity};
  }
  function show(s){
    snapshot=s;
    const {scenario,treated,start,data,spend,value,fit}=s;
    $('case').value=scenario;
    setChoices($('target'),$('start'),data,start,treated);
    $('spend').value=spend??'';$('value').value=value??'';
    $('spend').placeholder='Optional';$('value').placeholder='Optional';
    message('setup-error','');
    $('setting-note').textContent=scenario==='csv'?'Your data stays in this tab. Enter USD amounts to calculate revenue and return. The last row ends the campaign.':'Switch the market or date to move the simulated event. USD inputs change revenue and return only.';
    $('totals').innerHTML=[['Actual orders',short(fit.totalActual)],['Without ads',short(fit.totalExpected)],['Added orders',signed(fit.impact)]].map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('');
    renderContext();renderStats();renderEvidence();
    if(active()==='overview')LiftChart(s,chosenView);
    if(active()==='diagnostics')renderDiagnostics();
  }
  function renderStats(){
    const {fit,spend,value}=snapshot;
    const revenue=value===null?null:fit.impact*value;
    const roas=spend>0&&revenue!==null?revenue/spend:null;
    const cards=[
      ['orders','Incremental orders',signed(fit.impact),'Estimated campaign total'],
      ['trend','Order lift',pct(fit.lift),fit.lift===null?'Zero baseline volume':'Compared with baseline'],
      ['cash','Incremental revenue',usd(revenue),value===null?'Enter an order value':'At '+amount(value)+' per order'],
      ['target','Incremental ROAS',roas===null?'—':short(roas,2)+'×',roas===null?'Needs spend and order value':'On '+amount(spend)+' ad spend']
    ];
    $('stats').innerHTML=cards.map(([icon,k,n,sub])=>'<div class="card kpi"><div class="key"><i data-i="'+icon+'"></i>'+k+'</div><strong>'+n+'</strong><small>'+sub+'</small></div>').join('');
    icons($('stats'));
  }
  function bars(items,max,weights=false){
    return items.map(({index,amount})=>{
      const isTarget=index===snapshot.treated,label=safe(snapshot.data.markets[index].name);
      const amountText=amount===null?'N/A':weights?number(amount*100,1)+'%':short(amount,2)+'×';
      const width=max&&amount?100*amount/max:0;
      return '<div class="weight'+(isTarget?' test':'')+'"><span>'+label+(isTarget?' (test)':'')+'</span><span aria-hidden="true" class="rail"><span style="width:'+width+'%"></span></span><b>'+amountText+'</b></div>';
    }).join('');
  }
  const controlBars=n=>bars(snapshot.fit.weights.slice(0,n).map(w=>({index:w.index,amount:w.weight})),1,true);
  function renderEvidence(){
    const {fit,data,start,scenario}=snapshot;
    const preMean=fit.actual.slice(0,start).reduce((a,b)=>a+b,0)/start;
    const err=100*fit.preRmspe/preMean;
    const rank=fit.pValue===null?null:Math.round(fit.pValue*data.markets.length);
    $('topweights').innerHTML=controlBars(4);
    const score=(a,b)=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>';
    const note=scenario==='stock'?'This simulation includes a stock disruption. The model detects the drop but cannot identify its cause.':scenario==='flat'?'This simulation has no added effect. Any estimated lift reflects normal variation and model error.':err>10?'Pre-period error exceeds 10% of typical orders. Investigate the fit before interpreting estimated lift.':rank===null?'A near-perfect pre-fit makes at least one error ratio undefined.': 'The rank compares changes in prediction error. Local shocks and spillover can also explain a gap.';
    $('summary').innerHTML='<div class="scoreline">'+score('Relative pre-fit error',number(err,1)+'%')+score('Placebo rank',rank===null?'N/A':rank+' of '+data.markets.length)+'</div><p class="desc">'+note+' <a href="#diagnostics">Review diagnostics</a></p>';
  }
  function renderDiagnostics(){
    const {fit,data,start,treated,sensitivity,scenario}=snapshot;
    const entries=[...fit.placebos,{index:treated,ratio:fit.ratio}].map(x=>({index:x.index,amount:x.ratio})).sort((a,b)=>(b.amount??-1)-(a.amount??-1));
    $('rank').innerHTML=bars(entries,Math.max(...entries.map(x=>x.amount||0)));
    $('allweights').innerHTML=controlBars(fit.weights.length);
    const block=(name,copy)=>'<div><h3>'+name+'</h3><p class="desc">'+copy+'</p></div>';
    const actualImpact=scenario==='csv'?null:fit.totalActual-data.truth.slice(start).reduce((a,b)=>a+b,0);
    $('audit').innerHTML='<h2>Can you trust the comparison?</h2><div class="auditline">'+
      block('Prediction error','RMSPE was <b>'+number(fit.preRmspe,2)+'</b> orders during the '+start+' days before launch and <b>'+number(fit.postRmspe,2)+'</b> afterwards. '+(fit.ratio===null?'The pre-period error was effectively zero.':'The error ratio is '+short(fit.ratio,2)+'×.'))+
      block('Largest control removed',sensitivity?'Without '+safe(sensitivity.name)+', estimated lift changes from <b>'+pct(fit.lift)+'</b> to <b>'+pct(sensitivity.lift)+'</b>. The refit estimates '+signed(sensitivity.impact)+' additional orders.':'At least six markets are needed to refit after dropping the largest control.')+
      block(actualImpact===null?'Interpretation':'Simulation check',actualImpact===null?'Review the campaign history for market-specific shocks and changes in reporting. This observational comparison alone cannot prove causation.':'The generator added <b>'+signed(actualImpact)+'</b> orders relative to its hidden baseline. The model estimated <b>'+signed(fit.impact)+'</b>. The difference is '+signed(fit.impact-actualImpact)+' orders.')+'</div>';
    let running=0;
    $('daily').innerHTML=data.dates.map((date,i)=>{
      if(i>=start)running+=fit.dailyGap[i];
      return '<tr'+(i===start?' class="launch"':'')+'><td>'+date+(i===start?' · Launch':'')+'</td><td>'+number(fit.actual[i])+'</td><td>'+number(fit.expected[i],2)+'</td><td>'+signed(fit.dailyGap[i],2)+'</td><td>'+(i<start?'—':signed(running,2))+'</td></tr>';
    }).join('');
  }
  function switchData(scenario){
    try{
      const cfg=scenario==='csv'?imported:{start:56,treated:0};
      show(build(scenario,cfg.treated,cfg.start,scenario==='csv'?null:24000,scenario==='csv'?null:58));
    }catch(err){message('error',err.message)}
  }
  function refit(){
    const {data,scenario,spend,value}=snapshot;
    try{
      const next=data.dates.indexOf($('start').value);
      LiftData.checkWindow(data,next);
      show(build(scenario,+$('target').value,next,spend,value));
    }catch(err){
      $('start').value=data.dates[snapshot.start];$('target').value=snapshot.treated;
      message('setup-error',err.message+' The previous setup is still active.');
    }
  }
  function readCosts(){
    const invalid=['spend','value'].some(k=>!$(k).validity.valid);
    for(const k of ['spend','value'])snapshot[k]=$(k).value===''||!$(k).validity.valid?null:$(k).valueAsNumber;
    message('setup-error',invalid?'Enter nonnegative USD amounts up to $100 million in spend and $10 million per order. Invalid inputs are excluded.':'');
    renderStats();
  }
  $('target').onchange=refit;$('start').onchange=refit;
  $('spend').oninput=readCosts;$('value').oninput=readCosts;
  $('case').onchange=()=>switchData($('case').value);
  $('reset').onclick=()=>switchData(snapshot.scenario);
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    chosenView=b.dataset.view;
    document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
    LiftChart(snapshot,chosenView);
  });
  const download=(filename,text,mime='text/csv')=>{
    const url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  for(const dlg of document.querySelectorAll('dialog')){
    dlg.querySelector('.dismiss').onclick=()=>dlg.close();
    dlg.addEventListener('click',e=>{
      if(e.target!==dlg)return;
      const r=dlg.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
    });
  }
  $('import').onclick=()=>{
    readVersion++;pending=null;$('file').value='';$('upload-settings').hidden=true;$('run').disabled=true;
    message('file-error','');$('load').showModal();
  };
  $('sample').onclick=()=>download('liftscope-demo.csv',LiftData.serialize(LiftDemo.generate()));
  $('file').onchange=async()=>{
    const file=$('file').files[0],token=++readVersion;
    pending=null;$('upload-settings').hidden=true;$('run').disabled=true;message('file-error','');
    if(!file)return;
    try{
      if(file.size>1048576)throw Error('Choose a file of 1 MiB or less.');
      const raw=await file.arrayBuffer();
      if(token!==readVersion)return;
      let str;
      try{str=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{throw Error('Save the file as UTF-8 CSV and try again.')}
      pending=LiftData.parse(str);
      const n=pending.dates.length;
      setChoices($('load-target'),$('load-start'),pending,Math.max(28,n-28),0);
      $('preview').textContent=pending.markets.length+' markets · '+n+' days · '+day(pending.dates[0])+' to '+day(pending.dates.at(-1));
      $('upload-settings').hidden=false;$('run').disabled=false;
    }catch(err){message('file-error',err.message)}
  };
  $('run').onclick=()=>{
    if(!pending)return;
    const prev=imported;
    try{
      const start=pending.dates.indexOf($('load-start').value),treated=+$('load-target').value;
      LiftData.checkWindow(pending,start);
      imported={data:pending,start,treated};
      const next=build('csv',treated,start,null,null);
      if(!$('case').querySelector('[value="csv"]'))$('case').append(new Option('Imported orders','csv'));
      show(next);$('load').close();$('file').value='';pending=null;
      if(active()!=='overview')location.hash='overview';
    }catch(err){imported=prev;message('file-error',err.message)}
  };
  $('export').onclick=()=>{
    $('export-note').textContent=snapshot.data.markets[snapshot.treated].name+' · '+(snapshot.scenario==='csv'?'Imported orders':'Simulated data')+' · '+day(snapshot.data.dates[snapshot.start])+' – '+day(snapshot.data.dates.at(-1));
    $('save').showModal();
  };
  const exportAs=(id,action)=>$(id).onclick=()=>{$('save').close();action()};
  exportAs('report',()=>download('LiftScope-report.html',LiftExport.html(snapshot),'text/html'));
  exportAs('print',()=>LiftExport.print(snapshot).catch(()=>message('error','Printing is unavailable here. Download the report and print it from your browser.')));
  exportAs('results',()=>download('LiftScope-daily.csv',LiftExport.daily(snapshot)));
  exportAs('checks',()=>download('LiftScope-diagnostics.csv',LiftExport.checks(snapshot)));
  window.addEventListener('hashchange',navigate);
  switchData('social');navigate();
})();
