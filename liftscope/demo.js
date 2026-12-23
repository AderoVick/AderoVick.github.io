// Seeded fictional markets. No records in this generator come from a real advertiser.
(function () {
  'use strict';
  const names = ['Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Thika','Nyeri','Malindi','Kitale','Naivasha','Machakos','Meru'];
  const sizes = [248,203,181,157,163,138,119,128,132,153,171,143];
  function generate(scenario='social', treated=0, start=56) {
    if (!['social','flat','stock'].includes(scenario)) throw new RangeError('Unknown scenario');
    let seed=394127;
    const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const error=()=>(next()+next()+next()+next()-2)*1.73;
    const dates=Array.from({length:84},(_,i)=>new Date(Date.UTC(2026,5,i+1)).toISOString().slice(0,10));
    const common=dates.map((_,i)=>1+.002*i+.052*Math.sin(i/2.2)+.029*Math.cos(i/4.5)+.019*error()
      +[.004,.028,-.012,.021,.042,.078,.025][i%7]-.084*Math.exp(-((i-31)**2)/12));
    const markets=names.map((name,j)=>{
      let drift=0;
      const values=dates.map((_,i)=>{
        drift=.59*drift+.014*error();
        const segment=(j%3-1)*Math.sin(i/4)*.072+((j+1)%4-1.5)*Math.cos(i/7)*.035;
        return Math.round(sizes[j]*(common[i]+segment+drift+.021*error()));
      });
      return {name,values};
    });
    const truth=markets[treated].values.slice();
    markets[treated].values=truth.map((orders,i)=>{
      if(i<start||scenario==='flat')return orders;
      const t=i-start;
      const effect=scenario==='social' ? .116 + .111*(1-Math.exp(-t/6)) + .042*Math.sin(t/2.7) + .009*error()
        : -.255*(1-Math.exp(-(t+1)/2))*Math.exp(-t/36)-.031*Math.cos(t/3);
      return Math.round(orders*(1+effect));
    });
    return {dates,markets,truth};
  }
  globalThis.LiftDemo={generate};
})();
