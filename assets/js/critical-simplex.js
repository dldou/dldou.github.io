const Demo = (() => {
  const wavelengths = Array.from({length: 46}, (_, i) => 450 + i * 10);
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const gauss = (x,m,s) => Math.exp(-(((x-m)/s)**2));
  const bases = [
    wavelengths.map(x => 0.028 + 0.155 * Math.exp(-(x-450)/116) + 0.030 * gauss(x, 500, 35)),
    wavelengths.map(x => 0.145 + (x-450)/450 * 0.33 + 0.023 * gauss(x, 625, 72)),
    wavelengths.map(x => 0.052 + 0.085 * gauss(x, 555, 35) + 0.57 / (1 + Math.exp(-(x-717)/15))),
  ];
  const mix = (a) => wavelengths.map((_, i) => bases.reduce((z, s, j) => z + a[j] * s[i]/100, 0));
  const shares = (values, total=100) => {
    const z=values.reduce((a,b)=>a+b,0);
    const raw=values.map(x=>total*(z ? x/z : 1/values.length));
    const a=raw.map(Math.floor);
    const order=raw.map((x,i)=>[x-a[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
    for(let n=total-a.reduce((x,y)=>x+y,0),i=0;i<n;i++) a[order[i][1]]++;
    return a;
  };
  const n=8;
  const pixels=Array.from({length:n*n},(_,i)=>{
    const x=i%n, y=Math.floor(i/n);
    const river=2.7+.66*Math.sin(y*.82);
    const water=1.65*Math.exp(-(((x-river)/1.20)**2))+.04;
    const soil=.21+.9*Math.exp(-(((x-5.8)/1.8)**2+((y-1.6)/2.4)**2))+.12*(Math.sin(x*2+y*1.1)+1);
    const tree=.10+(.18+.7*(Math.cos((x-2)*.55+y*.34)**2))*(1-.65*Math.min(1,water));
    return shares([water,soil,tree]);
  });
  const first=3*n+3; pixels[first]=[50,30,20];
  const setMix=(a,i,val)=>{
    const v=Math.round(clamp(Number(val),0,100));
    const ids=[0,1,2].filter(j=>j!==i), rest=shares(ids.map(j=>a[j]),100-v);
    const out=a.slice();out[i]=v;ids.forEach((j,k)=>out[j]=rest[k]);return out;
  };
  return {wavelengths,bases,mix,n,pixels,first,setMix,clamp};
})();
if(typeof module!=="undefined") module.exports=Demo;

const SX = (() => {
  const anchors=[[.78,.11,.11],[.11,.78,.11],[.11,.11,.78]];
  const variation=[[-.04,.025,.015],[-.12,.08,.04],[.06,-.035,-.025],[-.15,.015,.135],[-.10,.04,.06],[-.04,.07,-.03]];
  const digits=['0','1','7'];
  const spectra=typeof Demo !== "undefined" ? Demo : require('../demo-hyperspectrale/modele.js');
  const presets={
    digits: ['zero','one','seven'],
    spectral: ['water','soil','vegetation']
  };
  const make=(key)=>Array.from({length:18},(_,i)=>{
    const c=Math.floor(i/6),j=i%6, v=variation[j];
    const a=anchors[c].map((x,k)=>x+v[(k-c+3)%3]);
    const mix=a.map(x=>Math.round(x*100));mix[2]+=100-mix.reduce((s,v)=>s+v,0);
    return {i,c,j,a,id:(key==='digits'?'D':'S')+String(i+1).padStart(2,'0'),label:presets[key][c],digit:digits[c],mix};
  });
  const catalogs={digits:make('digits'),spectral:make('spectral')};
  const amplitude=(b)=>b>=1?0:Math.pow(Math.max(0,1-(b-.2)/.8),.64);
  const position=(p,b)=>{
    const m=1/3,r=amplitude(b);
    return p.a.map(x=>m+(x-m)*r);
  };
  const project=(a)=>[a[0]*220+a[1]*36+a[2]*404,a[0]*42+a[1]*324+a[2]*324];
  const values=(p)=>spectra.mix(p.mix);
  const digitPaths=[
    'M49 15C30 15 21 31 21 52c0 21 11 35 27 35s29-14 29-36c0-21-9-36-28-36Z',
    'M35 32l18-15v66m-17 1h35',
    'M23 20h55L41 84'
  ];
  return {catalogs,amplitude,position,project,values,digitPaths,referenceSpectra:spectra.bases};
})();
if(typeof module!=='undefined')module.exports=SX;

(() => {
  const root=document.querySelector('[data-sx]'), q=(s)=>root.querySelector(s), ns='http://www.w3.org/2000/svg';
  const colors=['#337e9c','#be7444','#57906a'], modes=[...root.querySelectorAll('[data-mode]')];
  let mode='digits', active=0, b=.2, ticker=null, points, chooser;
  const graph=q('[data-points]'), list=q('[data-sample-list]'), slider=q('[data-slider]'), play=q('[data-play]');
  const choices=()=>SX.catalogs[mode];
  function stop(){
    if(ticker!==null)clearInterval(ticker);
    ticker=null;play.textContent='Play β sweep';play.setAttribute('aria-pressed','false');
  }
  function drawHalo(){
    const [x,y]=SX.project(SX.position(choices()[active],b));
    q("[data-halo]").setAttribute("cx",x.toFixed(2));
    q("[data-halo]").setAttribute("cy",y.toFixed(2));
  }
  function drawSample(i){
    active=i;
    const p=choices()[i];
    q('[data-id]').textContent=p.id;
    if(mode==='digits'){
      q('[data-sample]').innerHTML=`<svg class="sx-digit" viewBox="0 0 100 100" role="img" aria-label="Illustrative hand-drawn digit ${p.digit}"><path d="${SX.digitPaths[p.c]}" transform="rotate(${(p.j-2.5)*3} 50 50) translate(${p.j-2},0)" fill="none" stroke="#f7f4e9" stroke-width="${9+p.j%3}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      q('[data-label]').textContent=`Drawn digit ${p.digit} · input stays the same as β changes.`;
    }else{
      const data=SX.values(p);
      const line=data.map((v,k)=>`${k?'L':'M'}${(22+252*k/(data.length-1)).toFixed(2)},${(97-120*v).toFixed(2)}`).join(' ');
      q('[data-sample]').innerHTML=`<svg class="sx-spec" viewBox="0 0 290 130" role="img" aria-label="Simulated input reflectance spectrum"><path d="M22 18V97H274M22 59H274" fill="none" stroke="#bed0c2"/><path d="${line}" fill="none" stroke="${colors[p.c]}" stroke-width="3"/><g fill="#4a665a" font-size="12" font-family="system-ui"><text x="22" y="117">450</text><text x="274" y="117" text-anchor="end">900 nm</text></g></svg>`;
      q('[data-label]').textContent=`Simulated pixel · ${p.mix[0]}% water, ${p.mix[1]}% soil, ${p.mix[2]}% vegetation.`;
    }
    chooser.forEach((v,j)=>v.setAttribute('aria-pressed',j===i?'true':'false'));
    points.forEach((v,j)=>{v.setAttribute('aria-pressed',j===i?'true':'false');v.setAttribute('r',j===i?'8':'5.8');});
    drawHalo();
  }
  function move(value){
    b=Number(value); slider.value=String(b);
    q('[data-beta]').value=b.toFixed(2);
    slider.setAttribute('aria-valuetext',`Beta over beta critical: ${b.toFixed(2)}`);
    q('[data-state]').textContent=b>=1?'At or above threshold':b>=.86?'Near threshold':'Below threshold';
    choices().forEach((p,i)=>{
      const [x,y]=SX.project(SX.position(p,b));
      points[i].setAttribute('cx',x.toFixed(2));points[i].setAttribute('cy',y.toFixed(2));
    });
    drawHalo();
  }
  function drawArchetypes(key){
    const labels=key==='digits'?['0','1','7']:['Water','Soil','Vegetation'];
    const offsets=[[196,-9],[15,328],[380,328]];
    const ty=[-14,380,380];
    labels.forEach((v,i)=>{const label=q(`[data-vertex="${i}"]`);label.textContent=v;label.setAttribute("y",ty[i]);});
    q('[data-archetypes]').innerHTML=offsets.map(([x,y],i)=>{
      const title=key==='digits'?'Illustrative digit '+labels[i]:'Synthetic pure '+labels[i].toLowerCase()+' spectrum';
      if(key==='digits')return `<svg x="${x+4}" y="${y}" width="40" height="40" viewBox="0 0 100 100" role="img" aria-label="${title}"><rect width="100" height="100" rx="14" fill="#1f332e"/><path d="${SX.digitPaths[i]}" fill="none" stroke="#f7f4e9" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const line=SX.referenceSpectra[i].map((v,j)=>`${j?'L':'M'}${(5+64*j/(SX.referenceSpectra[i].length-1)).toFixed(2)},${(39-57*v).toFixed(2)}`).join(' ');
      return `<svg x="${x-9}" y="${y}" width="66" height="40" viewBox="0 0 74 44" role="img" aria-label="${title}"><rect width="74" height="44" rx="7" fill="#f3f5ec" stroke="#c5d5c7"/><path d="M5 6V39H69" fill="none" stroke="#ccd9cd"/><path d="${line}" fill="none" stroke="${colors[i]}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }).join('');
  }
  function setMode(key){
    stop();mode=key;active=0;
    for(const v of modes)v.setAttribute('aria-pressed',v.dataset.mode===key?'true':'false');
    graph.replaceChildren();list.replaceChildren();
    drawArchetypes(key);
    points=choices().map((p,i)=>{
      const c=document.createElementNS(ns,'circle');c.setAttribute('class','sx-dot');c.setAttribute('fill',colors[p.c]);c.setAttribute('tabindex','0');c.setAttribute('role','button');c.setAttribute('aria-label',`Inspect sample ${p.id}`);
      c.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')drawSample(i);});
      c.addEventListener('focus',()=>drawSample(i));c.addEventListener('click',()=>drawSample(i));
      c.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();drawSample(i);}});
      graph.append(c);return c;
    });
    chooser=choices().map((p,i)=>{
      const btn=document.createElement('button');btn.type='button';btn.textContent=p.id;
      btn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')drawSample(i);});
      btn.addEventListener('focus',()=>drawSample(i));btn.addEventListener('click',()=>drawSample(i));list.append(btn);return btn;
    });
    move(b);drawSample(0);
  }
  modes.forEach(btn=>btn.addEventListener('click',()=>setMode(btn.dataset.mode)));
  slider.addEventListener('input',()=>{stop();move(slider.value);});
  play.addEventListener('click',()=>{
    if(ticker!==null){stop();return;}
    if(b>=1.2)move(.2);
    play.textContent='Pause';play.setAttribute('aria-pressed','true');
    const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step=reduced?.10:.01;ticker=setInterval(()=>{move(Math.min(1.2,+(b+step).toFixed(2)));if(b>=1.2)stop();},reduced?320:36);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  root.addEventListener('sx-hide',stop);
  setMode('digits');
})();
