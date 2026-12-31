'use strict';
const one=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const nav=one('#menu'), hamburger=one('.hamburger');
function menu(open){
 nav.classList.toggle('open',open);
 hamburger.setAttribute('aria-expanded',open);
 hamburger.setAttribute('aria-label',open?'Close navigation':'Open navigation');
}
hamburger.onclick=()=>menu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{
 if(!hamburger.contains(e.target))menu(false);
 if(!e.target.closest('.plot-key'))explain(false);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
   if(nav.classList.contains('open')){menu(false);hamburger.focus()}
   explain(false);
 }
});
function explain(show){
 one('#plot-note').hidden=!show;
 one('#explain').setAttribute('aria-expanded',show);
}
one('#explain').onclick=()=>explain(one('#plot-note').hidden);
const sections=all('main>section[id],footer');
function highlight(){
 const top=sections.filter(s=>s.getBoundingClientRect().top<=118).pop();
 for(const a of all('#menu a')){
   const active=a.getAttribute('href')==='#'+top?.id;
   a.classList.toggle('active',active);
   if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 }
}
window.addEventListener('scroll',highlight,{passive:true});highlight();
function select(button){
 for(const b of button.parentNode.querySelectorAll('button'))b.setAttribute('aria-pressed',String(button===b));
}
for(const b of all('[data-filter]'))b.onclick=()=>{
 select(b);let visible=0;
 for(const card of all('[data-kinds]')){
  card.hidden=b.dataset.filter!=='all'&&!card.dataset.kinds.split(' ').includes(b.dataset.filter);
  if(!card.hidden)visible++;
 }
 one('#filter-status').textContent=visible+' projects visible.';
};
const projects={
 pulse:{
  title:'TextPulse Forecast Lab',repo:'stem-arma-lab',
  question:'Are mentions of a topic rising, or did a few unusually busy days change the picture?',
  method:'TextPulse cleans dated text, removes duplicate records and groups topic mentions by day, week or month. Users can match exact words or group related word forms.',
  value:'The browser explorer compares a moving average with the last count. In a separate study of 40 synthetic datasets, automatic ARIMA cut weekly mean absolute error by about 17% relative to the last count.',
  link:'https://aderovick.github.io/stem-arma-lab/',tools:'Python · Streamlit · NLP · ARIMA'
 },
 city:{
  title:'City Insights Platform',repo:'city-insights-platform',
  question:'How do traffic, weather and fine particle levels move together over a day?',
  method:'This demonstration combines simulated mobility, air-quality and weather records. Recent measurements become inputs to a random forest that estimates the next hour’s PM2.5 concentration.',
  value:'An analyst can trace the inputs to the model and see how the estimates change. The simulated records are useful for testing the workflow. They cannot establish actual pollution levels in a city.',
  tools:'Python · Random forest · FastAPI · Streamlit'
 },
 suite:{
  title:'Urban Analytics Suite',repo:'urban-analytics-suite',link:'../urban-analytics-suite/',
  question:'How much work can a service team expect next week, and when might it fall behind?',
  method:'Choose an area and a service in a simulated city. Compare a weekday forecast with last week’s demand, adjust daily capacity and check the chance of overload for each day.',
  value:'A team can meet average demand and still fall behind on its busiest days. The planner shows where extra capacity might help and lets you export the seven-day plan.',
  tools:'Forecasting · Python · Simulation'
 }
};
const dialog=one('#detail');
for(const button of all('.project'))button.onclick=()=>{
 const p=projects[button.dataset.project], block=one('#detailbody');
 block.innerHTML='<div class="dialog-copy"><p class="type">'+p.tools+'</p><h2 id="project-title">'+p.title+'</h2><p>'+p.question+'</p><h4>How it works</h4><p>'+p.method+'</p><h4>Why it matters</h4><p>'+p.value+'</p><div class="actions">'+(p.link?'<a class="btn primary" href="'+p.link+'" target="_blank" rel="noopener">Project website</a>':'')+'<a class="btn '+(p.link?'outline':'primary')+'" target="_blank" rel="noopener" href="https://github.com/AderoVick/'+p.repo+'">View on GitHub</a></div></div>';
 const art=button.querySelector('.cover').cloneNode(true);
 art.querySelectorAll('[id]').forEach(node=>{node.removeAttribute('id')});
 art.querySelectorAll('defs').forEach(node=>node.remove());
 block.prepend(art);
 dialog.showModal();dialog.scrollTop=0;
};
one('.close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
// Percentage values from Table 1 of the working paper.
const rates={
 100:{4:[76.62,88.05,89.31,89.37],6:[32.38,50.04,52.21,52.22],8:[5.35,12.42,13.29,13.35]},
 85:{4:[76.62,83.87,84.90,84.91],6:[32.38,42.65,44.28,44.28],8:[5.35,9.08,9.73,9.75]}
};
const labels=['No reviews','Most uncertain links','Expected interview gains','Best of 495 lists'];
one('.bars').innerHTML=labels.map(label=>'<div class="barrow">'+label+'<b></b><div class="bar" aria-hidden="true"><span></span></div></div>').join('');
function refresh(){
 const k=one('[data-target][aria-pressed="true"]').dataset.target;
 const a=one('[data-accuracy][aria-pressed="true"]').dataset.accuracy;
 all('.barrow').forEach((row,i)=>{
 const v=rates[a][k][i];row.querySelector('b').textContent=v.toFixed(2)+'%';row.querySelector('.bar span').style.width=v+'%';
 });
}
for(const b of all('.choices .toggle button'))b.onclick=()=>{select(b);refresh()};refresh();
// The retail report rounds each of the 84 capped lines to cents. Values match retail-discount.csv.
const discountPreview=one('#discount-preview');
if(discountPreview){
 for(const button of discountPreview.querySelectorAll('[data-change]'))button.onclick=()=>{
  select(button);
  one('#discount-loss').textContent=button.textContent;
  one('#discount-change').textContent=button.dataset.change;
 };
 discountPreview.querySelector('fieldset').hidden=false;
}
let copyTimer;
one('#copy').onclick=async()=>{
 const email=one('.mailrow a');
 try{await navigator.clipboard.writeText(email.textContent);one('#copied').textContent='Email copied'}
 catch{
  const range=document.createRange();range.selectNodeContents(email);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
  let copied=false;try{copied=document.execCommand('copy')}catch{}
  one('#copied').textContent=copied?'Email copied':'Email selected. Copy it from the page.';
 }
 clearTimeout(copyTimer);copyTimer=setTimeout(()=>one('#copied').textContent='',3400);
};
