'use strict';
// Generate a fixed synthetic sample. Each redraw applies a Gaussian kernel.
function randomStream(seed) {
  return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
}
(function drawDensity(){
  const canvas=document.querySelector('#surface'), pen=canvas.getContext('2d');
  const slider=document.querySelector('#smooth'), label=document.querySelector('#amount');
  const rand=randomStream(781);
  const normal=()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(2*Math.PI*rand());
  const points=[];
  for(const [x,y,n,w,h,s] of [[.52,.36,90,.076,.084,.22],[.23,.64,53,.082,.073,-.36],[.8,.27,50,.058,.11,.12],[.72,.74,45,.104,.059,.17],[.46,.59,24,.08,.105,-.3]]){
    for(let i=0;i<n;i++){
      let dx=w*normal();
      points.push([x+dx,y+h*normal()+s*dx]);
    }
  }
  const N=96,stride=N+1;
  const heights=new Float64Array(stride*stride), one=new Float64Array(stride);
  function project(u,v,h=0){return [258+419*u-226*v,155+131*u+157*v-h]}
  function path(ps,col,width,fill){
    pen.beginPath();
    for(const p of ps) pen.lineTo(p[0],p[1]);
    if(fill){pen.fillStyle=fill;pen.fill()}
    if(col){pen.strokeStyle=col;pen.lineWidth=width;pen.stroke()}
  }
  function dot(x,y,r,c){
    pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fillStyle=c;pen.fill();
  }
  function draw(){
    const b=Number(slider.value)/100;
    label.value=b.toFixed(2);
    slider.setAttribute('aria-valuetext',label.value);
    const c=1/(2*(b/6)**2);
    heights.fill(0);
    for(const [x,y] of points){
      for(let i=0;i<=N;i++) one[i]=Math.exp(-c*(i/N-x)**2);
      for(let j=0;j<=N;j++){
        const k=Math.exp(-c*(j/N-y)**2);
        if(k<1e-7)continue;
        for(let i=0;i<=N;i++)heights[j*stride+i]+=one[i]*k;
      }
    }
    let max=0;
    for(const h of heights)if(h>max)max=h;
    const amp=251 - (b-.37)*138;
    const vertex=(i,j)=>project(i/N,j/N,amp*heights[j*stride+i]/max);
    pen.setTransform(2,0,0,2,0,0);
    pen.clearRect(0,0,720,490);
    // Receding grid and projected points make the scale of the surface legible.
    for(let k=0;k<=10;k++){
      let t=k/10;
      path([project(t,-.06),project(t,1.06)],'#d9e4dc',.9);
      path([project(-.06,t),project(1.06,t)],'#d9e4dc',.9);
    }
    const halo=pen.createRadialGradient(398,290,15,398,290,305);
    halo.addColorStop(0,'rgba(83,145,255,.18)');halo.addColorStop(1,'rgba(76,129,255,0)');
    pen.fillStyle=halo;pen.fillRect(0,0,720,460);
    const rng=randomStream(773);
    for(let l=0;l<200;l++){
      let x=rng()*660+30,y=rng()*310+65;
      if(rng()<Math.exp(-(((x-390)/360)**2+((y-251)/184)**2)))dot(x,y,rng()*1.35+.34,'rgba(46,104,238,.4)');
    }
    // Render each of the parallel profiles from the back to the front.
    pen.lineJoin='round';
    for(let j=0;j<=N;j++){
      const row=Array.from({length:stride},(_,i)=>vertex(i,j));
      const gradient=pen.createLinearGradient(0,17,0,450);
      gradient.addColorStop(0,'#0b4944');gradient.addColorStop(.38,'#218272');
      gradient.addColorStop(.64,'#91bdad');gradient.addColorStop(.98,'#f0f3e9');
      const base=row.concat([project(1,j/N),project(0,j/N)]);
      path(base,null,0,gradient);
      if(j<N){
        for(let i=0;i<=N;i++){
          const a=heights[j*stride+i]/max;
          let color=a>.62?'#12483f':a>.32?'#166a5f':'#64a499';
          pen.globalAlpha=.38+.56*Math.sqrt(a);
          path([row[i],vertex(i,j+1)],color,.72);
          if(!(i%2 || j%2)){
            pen.globalAlpha=.55+.45*Math.sqrt(a);
            dot(...row[i],.95+.8*Math.sqrt(a),'#0b46eb');
          }
        }
      }
      pen.globalAlpha=1;
      const grad=pen.createLinearGradient(0,44,0,418);
      grad.addColorStop(0,'#8fd8ff');grad.addColorStop(.31,'#114ceb');grad.addColorStop(.57,'#2052ec');grad.addColorStop(1,'#83adff');
      path(row,grad,1);
    }
    // Small sample markers hover on the upper side of the mesh.
    for(let l=0;l<points.length;l++){
      const [u,v]=points[l];
      if(u<0||u>1||v<0||v>1)continue;
      const [x,y]=vertex(Math.round(u*N),Math.round(v*N));
      const z=Math.max(13,Math.abs(normalFixed(rng))*32);
      if(l%3===0 && y>z+18)dot(x,y-z,rng()*1.7+.55,'rgba(30,87,249,.6)');
    }
    for(const [i,j] of [[23,63],[50,35],[79,25],[68,70]]){
      const end=vertex(i,j);
      pen.setLineDash([3,4]);
      path([project(i/N,j/N),end],'#3264de77',1.1);pen.setLineDash([]);
      dot(...end,8,'rgba(31,82,245,.17)');dot(...end,5.4,'white');dot(...end,3.5,'#12483f');
    }
  }
  function normalFixed(r){return Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r())}
  let frame;
  slider.addEventListener('input',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)});
  document.querySelector('#resetPlot').onclick=()=>{slider.value=37;draw()};
  draw();
})();
(function projectArt(){
 const r=randomStream(18794),wave=document.querySelector('#wave'),map=document.querySelector('#streets'),layers=document.querySelector('#layers');
 let art='<defs><linearGradient id="sky" x2="1" y2="1"><stop stop-color="#041944"/><stop offset="1" stop-color="#1746aa"/></linearGradient></defs><rect width="480" height="275" fill="url(#sky)"/>';
 for(let i=0;i<31;i++){
   let d='';
   for(let x=-2;x<490;x+=2){
     const y=148+2.4*i+15*Math.cos(x/43+i/15)-85*Math.exp(-(((x-308+i*1.55)/53)**2))+18*Math.sin(x/35+i/5)-45*Math.exp(-(((x-74-i*2)/35)**2));
     d+=(d?'L':'M')+x+' '+y.toFixed(2);
   }
   art+='<path d="'+d+'" fill="none" stroke="'+(i%7===0?'#9bfcff':'#6aabff')+'" stroke-width="'+(i%7===0?1.7:.85)+'" opacity="'+(.98-i*.018)+'"/>';
 }
 for(let i=0;i<100;i++)art+='<circle cx="'+r()*480+'" cy="'+r()*275+'" r="'+(.35+r())+'" fill="#9ef6ff" opacity=".42"/>';
 wave.innerHTML=art;
 art='<rect width="480" height="275" fill="#bce8df"/><g transform="rotate(-24 240 136)">';
 for(let j=-6;j<12;j++) for(let i=-4;i<17;i++){
   const x=i*37,y=j*29;
   art+='<rect x="'+x+'" y="'+y+'" rx="2" width="'+(r()>.24?33:24)+'" height="25" fill="'+['#86cbbf','#e0f5ee','#94d4c5','#caece1'][Math.floor(r()*4)]+'"/>';
 }
 art+='</g><path d="M-20 245 C95 240 122 215 175 134 S251 4 349 37 S470 62 510 0" fill="none" stroke="#5cbbcc" stroke-width="22"/>';
 for(const [p,col] of [['-10,182 86,136 128,153 200,119 244,136 367,80 490,143','#046363'],['67,-20 144,154 129,215 168,298','#047c8b'],['417,-11 370,80 320,144 345,207 279,289','#3089a6'],['-10,71 86,136 98,191 144,237 265,180 345,207 488,186','#fc7443']]){
    art+='<polyline points="'+p+'" fill="none" stroke="#effbf9" stroke-width="10"/><polyline points="'+p+'" fill="none" stroke="'+col+'" stroke-width="4.5" stroke-linejoin="round"/>';
    for(let t of p.split(' ')){let [x,y]=t.split(',');art+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="white" stroke="'+col+'" stroke-width="3.5"/>'}
 }
 map.innerHTML=art;
 art='<defs><linearGradient id="lilac" x2="1" y2="1"><stop stop-color="#f0efff"/><stop offset="1" stop-color="#c9c6fe"/></linearGradient></defs><rect width="480" height="275" fill="url(#lilac)"/>';
 for(let j=0;j<18;j++)for(let i=0;i<31;i++)art+='<circle cx="'+(i*17)+'" cy="'+(j*17)+'" r="1" fill="#7d7ee9" opacity=".31"/>';
 for(let l=2;l>=0;l--){
   const y=83+l*50;
   art+='<g transform="translate(240 '+y+')"><path d="M-130 0 0 -62 130 0 130 11 0 74 -130 11Z" fill="'+['#7761eb','#6049d3','#4527b6'][l]+'"/><path d="M-130 0 0 -62 130 0 0 62Z" fill="'+['#f4f3ff','#bfb9ff','#8b7bff'][l]+'" stroke="#7059da" stroke-width="1"/></g>';
 }
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const h=6+Math.floor(36*Math.exp(-(((i-4)/2)**2+((j-2)/2)**2))+10*r());
    art+='<g transform="translate('+(240+(i-j)*13)+','+(39+(i+j)*6.2)+')"><path fill="#5033c1" d="M-5 0V-'+h+'l5 -2.4 5 2.4 V0L0 2.4Z"/><path fill="#8d7bfa" d="M0 2.4v-'+h+'l5 -2.4V0Z"/><path fill="#c2b7ff" d="M-5 -'+h+'l5 -2.4 5 2.4 -5 2.4Z"/></g>';
 }
 layers.innerHTML=art;
})();
