// Decorative illustrations, independent of the measured results inside the experiments.
function paint(canvas) {
  const pen=canvas.getContext('2d');
  const pi=Math.PI;
  let seed=8173;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  function dot(x,y,r,colour){
    pen.beginPath();pen.arc(x,y,r,0,2*pi);pen.fillStyle=colour;pen.fill();
  }
  function path(x,y,u,v,colour,w=1){
    pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.strokeStyle=colour;pen.lineWidth=w;pen.stroke();
  }
  function network(){
    const nodes=[];
    const hubs=[[117,284],[305,157],[518,274],[661,113],[775,345],[396,423],[875,120]];
    for (const [x,y] of hubs){
      const base=nodes.length;
      nodes.push({x,y,size:15+rand()*7});
      for(let i=0;i<35;i++){
        const radius=35+rand()**.72*168,t=i*2.4;
        const u=x+radius*Math.cos(t),v=y+radius*.88*Math.sin(t);
        nodes.push({x:u,y:v,size:rand()**4*9+2.3});
        if(i%2)path(u,v,x,y,'#1848a465',1.45);
      }
      if (base)path(nodes[base-36].x,nodes[base-36].y,x,y,'#173d94cc',2.3)
    }
    nodes.forEach((a,i)=>{
      for (let j=0;j<i;j++){
        const b=nodes[j],d=Math.hypot(b.x-a.x,b.y-a.y);
        if(d<106 && d>19 && rand()>.36) path(a.x,a.y,b.x,b.y,'rgba(22,67,153,'+(.5-.0036*d)+')',1.3);
      }
    });
    nodes.forEach(({x,y,size:r},i)=>{
      if(i%36===0)dot(x,y,r+10,'#2055ed2f');
      dot(x,y,r,i%36===0?'#103179':i%7?'#396ad9':'#759af7');
      if(i%36===0)dot(x,y,6,'#e5f4ff');
    });
  }
  function privacy(){
    // Two offset distributions composed of thousands of individual points.
    for(let col=-4;col<91;col++){
      const x=col*10;
      const y=370-289*Math.exp(-(((x-341)/172)**2))-68*Math.exp(-(((x-656)/119)**2));
      for(let j=0;j<35;j++){
        const u=x+rand()*3,v=399-j*10;
        if(v>=y+18*(rand()-.5))dot(u,v,3.5,'#ee541b');
        else if(rand()<.22)dot(u,v,1.65,'#db603b99');
      }
    }
    for(let i=0;i<3900;i++){
      const x=530+Math.sqrt(-2*Math.log(rand()))*116*Math.cos(2*pi*rand());
      const y=401-rand()*303*Math.exp(-(((x-530)/198)**2))+43*(rand()-.5);
      dot(x,y,1+2.6*rand(),i%4?'#a12a0ed6':'#ffb074');
    }
    for(let i=0;i<24;i++){
      let last;
      pen.beginPath();
      for(let x=0;x<845;x+=4){
        const y=391-i*3-(248+35*Math.sin(i/10))*Math.exp(-(((x-540+3*i)/(159+3*i))**2));
        if(last)pen.lineTo(x,y);else pen.moveTo(x,y);
        last=true;
      }
      pen.strokeStyle=i%2?'#8e26134f':'#fff4e68c';pen.lineWidth=1.35;pen.stroke();
    }
  }
  function terrain(){
    function bump(x,y,a,b,r,s){return Math.exp(-(((x-a)/r)**2+((y-b)/s)**2))}
    function level(x,y){
      const u=x+Math.sin(y/38)*9+Math.sin(x/21+y/39)*4;
      const v=y+.29*x+Math.sin(x/48)*15+Math.sin(x/17+y/33)*4;
      return .92*bump(u,v,470,322,228,172)+.76*bump(u,v,17,398,218,175)+.6*bump(u,v,837,566,300,138)-.4*bump(u,v,222,82,172,161)+.15*Math.sin((v+u*.2)/110);
    }
    // Marching squares isolines.
    const w=4;
    const rows=Array.from({length:107},(_,j)=>Array.from({length:212},(_,i)=>level(i*w,j*w)));
    for(let j=0;j<106;j++)for(let i=0;i<211;i++){
      const z=[rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]],x=i*w,y=j*w;
      const col=Math.floor(z[0]*32);
      pen.fillStyle='rgba(21,122,90,'+Math.max(0,col*.013)+')';pen.fillRect(x,y,w,w);
      for(let k=Math.ceil(Math.min(...z)*32);k<=Math.max(...z)*32;k++){
        const q=k/32,edges=[],a=[x,x+w,x+w,x],b=[y,y,y+w,y+w];
        for(let h=0;h<4;h++){
          const l=(h+1)%4;
          if((z[h]<q)===(z[l]<q))continue;
          const t=(q-z[h])/(z[l]-z[h]);
          edges.push(a[h]+t*(a[l]-a[h]),b[h]+t*(b[l]-b[h]));
        }
        if(edges.length>=4)path(...edges.slice(0,4),k%5?'#0e6a56ce':'#085349',k%5?1.45:2.45);
      }
    }
    [[223,298],[470,181],[689,251]].forEach(([x,y])=>{
      dot(x,y,18,'#104c3e35');dot(x,y,10,'#f0faf6');dot(x,y,6,'#074b43');
    });
  }
  ({mules:network,privacy,insurance:terrain})[canvas.dataset.art]();
  for(let i=0;i<17000;i++)dot(840*rand(),420*rand(),.9,rand()>.5?'#fff3':'#20251b12');
}
document.querySelectorAll('canvas[data-art]').forEach(paint);
