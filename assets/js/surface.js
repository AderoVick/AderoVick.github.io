// Orthographic projection of a mixture of three independent bivariate normals.
// The surface is a simulated survey of 1,000 people in three groups. It shows the density of
// the people who reply when only part of group C answers. A person would answer yes when their
// first coordinate is above zero, so each group's yes share is a normal probability, and the
// survey's estimate is the yes share among the people who replied.
const canvas = document.querySelector('#surface');
const ctx = canvas.getContext('2d');
const figure = canvas.closest('figure');
const stage = figure.parentNode;
const zoom = document.querySelector('#modelDialog');
const tag = document.querySelector('#groupTag');
const spread = document.querySelector('#spread');
const replies = document.querySelector('#replies');
const motion = document.querySelector('#motion');
const less = matchMedia('(prefers-reduced-motion: reduce)');
const theme = document.documentElement;
const share = new Intl.NumberFormat('en', {style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1});
const people = new Intl.NumberFormat('en');
let playing = !less.matches, visible = true, dark, width, height, frame, previous = 0;
let baseline = .62, angle = .62, phase = 0, dragging = null;
const turn = a => { angle = a; draw(); };
const n = 88, points = [], p = (i,j) => points[i*(n+1)+j];
// weight, mean x, mean y, sd x, sd y
const groups = [
  [ .50, -.40, -1.10, 1.28, 1.09 ],
  [ .29, -2.52, 1.88, 1.16, 1.34 ],
  [ .21,  2.90, -.04, 1.03, 1.52 ]
];
const names = ['A', 'B', 'C'];
const target = 2; // The visitor sets how many people in group C reply.
let top, modes = [], tagWidth = 0, side = 1;
const palettes = new Map();
// Standard normal distribution function (Abramowitz and Stegun 7.1.26, error below 1.5e-7).
function phi(x) {
  const t = 1/(1+.3275911*Math.abs(x)/Math.SQRT2);
  const tail = (((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x/2);
  return x >= 0 ? 1-tail/2 : tail/2;
}
function density(x, y, factor, weights) {
  let z = 0;
  groups.forEach(([, mx, my, sx, sy], k) => {
    const u=(x-mx)/(sx*factor), v=(y-my)/(sy*factor);
    z += weights[k]*Math.exp(-.5*(u*u+v*v))/(2*Math.PI*sx*sy*factor*factor);
  });
  return z;
}
function calculate() {
  const factor = +spread.value / 100, rate = +replies.value / 100;
  document.querySelector('#spreadLabel').value = factor.toFixed(2) + '×';
  document.querySelector('#repliesLabel').value = replies.value + '%';
  for (const input of [spread, replies]) {
    input.style.setProperty('--pct', (input.value - input.min) / (input.max - input.min) * 100 + '%');
  }
  // Share of the population in each group who reply.
  const weights = groups.map(([weight], k) => weight * (k === target ? rate : 1));
  palettes.clear();
  top = {z: -1};
  for (let i=0; i<=n; i++) {
    const x = (i/n - .5)*12;
    for (let j=0; j<=n; j++) {
      const y = (j/n - .5)*12;
      // Subtle falloff on the outer rows of the plotted domain.
      const point={x,y,z:density(x,y,factor,weights),edge:Math.min(1,Math.min(i,n-i,j,n-j)/9)};
      points[i*(n+1)+j]=point;
      if (point.z>top.z) top=point;
    }
  }
  modes = groups.map(([, mx, my]) => ({x: mx, y: my, z: density(mx, my, factor, weights)}));
  const yes = groups.map(([, mx, , sx]) => phi(mx / (sx * factor)));
  const truth = groups.reduce((sum, [weight], k) => sum + weight * yes[k], 0);
  const replied = weights.reduce((sum, weight) => sum + weight, 0);
  const said = weights.reduce((sum, weight, k) => sum + weight * yes[k], 0) / replied;
  report(Math.round(replied * 1000), said, truth);
  tag.querySelector('output').value = replies.value + '% reply';
  tagWidth = tag.offsetWidth;
}
function report(count, said, truth) {
  const surveyText = share.format(said), truthText = share.format(truth);
  const lead = count === 1000 ? 'All 1,000 people replied, so the survey' : people.format(count) + ' of 1,000 people replied, yet the survey';
  document.querySelector('#replyCount').textContent = lead;
  document.querySelector('#surveyShare').textContent = surveyText;
  document.querySelector('#trueShare').textContent = truthText;
  const summary = 'The survey says ' + surveyText + ' answer yes. The true share is ' + truthText + '.';
  replies.setAttribute('aria-valuetext', replies.value + '% of group C reply. ' + summary);
  spread.setAttribute('aria-valuetext', 'Spread ' + (spread.value / 100).toFixed(2) + ' times. ' + summary);
}
function resize() {
  width=canvas.clientWidth; height=canvas.clientHeight;
  if(!width || !height) return;
  const scale = Math.min(2.5, Math.max(1.5, devicePixelRatio));
  canvas.width = Math.round(width*scale); canvas.height = Math.round(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0); tagWidth = tag.offsetWidth; draw();
}
function line(x,y,u,v) {
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
}
function draw() {
  if(!width || !height) return;
  dark = theme.dataset.theme === 'dark';
  const c = Math.cos(angle), s = Math.sin(angle);
  const kx=width*.056, ky=height*.034, kz=height*Math.min(8.7,.49/top.z);
  const project = a => {
    a.u=width*.5+(a.x*c-a.y*s)*kx;
    a.v=height*.651+(a.x*s+a.y*c)*ky-a.z*kz;
    return a;
  };
  ctx.clearRect(0,0,width,height);
  const ink=dark?'230,236,237':'27,39,47';
  const pt=(x,y)=>project({x,y,z:0});
  // Coordinate axes on the base plane. Draw only the two nearest tick scales.
  ctx.lineWidth=.65;
  ctx.strokeStyle='rgba('+ink+',.25)';
  ctx.fillStyle='rgba('+ink+',.76)';
  ctx.font=(width<480?'9':'10.5')+'px ui-monospace,Consolas,monospace';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  const sx=s>=0?1:-1, sy=c>=0?1:-1;
  for(let axis=0;axis<2;axis++) {
    const edge = (i,d=0)=>axis?pt(sx*(6+d),i):pt(i,sy*(6+d));
    const a=edge(-6), b=edge(6);
    line(a.u,a.v,b.u,b.v);
    for(let tick=-6;tick<=6;tick++){
      const from=edge(tick), to=edge(tick,tick%2?.12:.22);
      line(from.u,from.v,to.u,to.v);
      if(!(tick%2)&&Math.abs(tick)<6){
        const label=edge(tick,width<470?.85:.74);
        ctx.fillText(String(tick).replace('-','−'),label.u,label.v);
      }
    }
  }
  // Traverse back to front, filling each strip and drawing its longitude and latitude.
  for(const v of points) project(v);
  const rotated = Math.abs(c)<Math.abs(s);
  const grid = rotated ? (i,j)=>p(j,i) : p;
  const step=(rotated?s:c)>=0?1:-1;
  const max=top.z;
  const key = [dark,rotated,step].join();
  if(!palettes.has(key))palettes.set(key,[]);
  const palette=palettes.get(key);
  ctx.lineJoin='round';
  for(let j=step>0?0:n; j!== (step>0?n:0); j+=step) {
    const k=j+step;
    ctx.beginPath();
    for(let i=0;i<=n;i++){const a=grid(i,k);ctx.lineTo(a.u,a.v)}
    for(let i=n;i>=0;i--){const a=grid(i,j);ctx.lineTo(a.u,a.v)}
    ctx.closePath();
    ctx.fillStyle=dark?'#17191b':'#fbfaf7'; ctx.fill();
    const row=ctx.createLinearGradient(grid(0,k).u,0,grid(n,k).u||.001,0);
    const stroke=ctx.createLinearGradient(grid(0,k).u,0,grid(n,k).u||.001,0);
    if(!palette[k]){
      palette[k]=[];
      for(let i=0;i<=n;i+=4){
      const a=grid(i,k), b=grid(Math.min(i+1,n),k);
      const h=a.z/max, slope=(a.z-b.z)/max;
      const hot=Math.min(1,Math.max(0,(h-.10)*1.7+slope*1.95));
      const shade=Math.min(1,Math.max(0,.44 + 4*slope + 5*(a.z-grid(i,j).z)/max));
      const rgb=dark?[255,97+Math.floor(50*shade),47]:[255,60+Math.floor(85*shade),13+Math.floor(51*shade)];
      const paint='rgba('+rgb+','+hot*.89+')';
      const black=dark?[235,240,238]:[31,41,46];
      const wire=black.map((b,index)=>Math.round(b+(rgb[index]-b)*hot*.52));
      const mesh='rgba('+wire+','+Math.min(1,(.18+.53*a.edge)*(.68+shade*.45+h*.32))+')';
      palette[k].push([i/n,paint,mesh]);
      }
    }
    for(const [offset,paint,mesh] of palette[k]){
      row.addColorStop(offset,paint);stroke.addColorStop(offset,mesh);
    }
    ctx.fillStyle=row;ctx.fill();
    ctx.strokeStyle=stroke;
    ctx.lineWidth=Math.max(.53,width/1050);
    ctx.beginPath();
    for(let i=0;i<=n;i++){
      const a=grid(i,k), b=grid(i,j);
      ctx.lineTo(a.u,a.v);ctx.lineTo(b.u,b.v);ctx.moveTo(a.u,a.v);
    }
    ctx.stroke();
  }
  // Name the other two groups above their modes.
  for(const mode of modes) project(mode);
  ctx.font='600 '+(width<480?'10':'11.5')+'px ui-monospace,Consolas,monospace';
  ctx.fillStyle='rgba('+ink+',.82)';
  ctx.textBaseline='bottom';
  modes.forEach((mode,k)=>{ if(k!==target) ctx.fillText(names[k],mode.u,mode.v-7); });
  // Point the label at group C's mode. It keeps its side while it fits there, so it does not
  // jump across the peak as the plot turns, and moves only to a side with more room.
  const mark=modes[target], reach=width*.087+6;
  const room=dir=>dir>0?width-(mark.u+reach+tagWidth):mark.u-reach-tagWidth;
  if(room(side)<2 && room(-side)>room(side)) side=-side;
  const dir=side;
  const ax = mark.u + dir*width*.043, ay = Math.max(24,mark.v-height*.092);
  const end = ax+dir*width*.044;
  ctx.strokeStyle=dark?'#ddd':'#31302f';ctx.lineWidth=.9;
  ctx.beginPath();ctx.moveTo(mark.u,mark.v);ctx.lineTo(ax,ay);ctx.lineTo(end,ay);ctx.stroke();
  ctx.beginPath();ctx.arc(mark.u,mark.v,4.3,0,2*Math.PI);ctx.fillStyle='#ff5727';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.stroke();
  tag.style.transform='translate('+ (end+dir*6) +'px,'+ay+'px) translate('+(dir===1?'0':'-100%')+',-50%)';
}
function tick(time) {
  if(!visible || document.hidden || !playing || document.querySelector("dialog[open]:not(#modelDialog)")) return;
  if(time-previous >= 50) {
    phase+= Math.min(100,time-previous)/6000;
    previous=time;
    turn(baseline+.20*Math.sin(phase));
  }
  frame=requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame);
  const label=playing?'Pause rotation':'Play rotation';
  motion.title=label; motion.setAttribute('aria-label',label);
  motion.innerHTML=playing?'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>':'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8Z"/></svg>';
  if(playing && visible && !document.hidden) frame=requestAnimationFrame(tick);
}
motion.onclick=()=>{ if(!playing){baseline=angle;phase=0} playing=!playing;sync(); };
spread.oninput=replies.oninput=()=>{calculate();draw()};
document.querySelector('#resetModel').onclick=()=>{spread.value='100';replies.value=replies.defaultValue;phase=0;baseline=.62;calculate();turn(.62)};
canvas.tabIndex=0;
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0) return;
  canvas.setPointerCapture(event.pointerId); dragging={x:event.clientX,a:angle};
});
canvas.addEventListener('pointermove',event=>{
  if(!dragging || !canvas.hasPointerCapture(event.pointerId))return;
  if(playing){playing=false;sync()}
  turn(dragging.a + (event.clientX-dragging.x)/width*4);
});
canvas.addEventListener('lostpointercapture',()=>{dragging=null});
canvas.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault(); playing=false;sync();turn(angle+(e.key==='ArrowRight'?.1:-.1));
  }
});
document.querySelector('#fullModel').onclick=()=>{
  if(zoom.open){zoom.close();return}
  zoom.querySelector('.zoomStage').append(figure);zoom.showModal();resize();
};
zoom.querySelector('.exitModel').onclick=()=>zoom.close();
zoom.addEventListener('close',()=>{stage.append(figure);resize();document.querySelector('#fullModel').focus({preventScroll:true})});
less.addEventListener('change',()=>{playing=!less.matches;sync()});
document.addEventListener('visibilitychange',sync);
document.querySelectorAll('dialog').forEach(el=>el.addEventListener('close',sync));
new MutationObserver(draw).observe(theme,{attributeFilter:['data-theme']});
new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(canvas);
calculate();resize();sync();
new ResizeObserver(resize).observe(canvas);
