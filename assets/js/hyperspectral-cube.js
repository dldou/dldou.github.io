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

(() => {
  const d=Demo, root=document.querySelector('[data-hc]');
  const q=(s)=>root.querySelector(s), face=q("[data-tiles]"), stack=q("[data-layer]");
  const ns='http://www.w3.org/2000/svg', labels=['Water','Soil','Vegetation'];
  const mixedExamples=[d.first,5*d.n+4];
  d.pixels[mixedExamples[1]]=[15,35,50];
  let selected=d.first;
  const rgb=[[44,117,148],[179,117,69],[62,119,78]];
  const pt=(x,y,z=0)=>[32+x*24.75+y*17.375,70-x*4+y*9.625+z];
  const points=(a)=>a.map(p=>p.join(',')).join(' ');
  const el=(name,attrs)=>{const a=document.createElementNS(ns,name);for(const[k,v]of Object.entries(attrs))a.setAttribute(k,v);return a;};
  const addP=(parent,p,attrs={})=>{const a=el('polygon',{points:points(p),...attrs});parent.append(a);return a;};
  const bandColors=['#696e91','#647c98','#528997','#589a8d','#77a58b','#aebb8b','#c4b989'];
  for(let i=bandColors.length-1;i>=0;i--){
    const z=i*7, f=bandColors[i], s='#f1eddf';
    addP(stack,[pt(0,8,z),pt(8,8,z),pt(8,8,z+7),pt(0,8,z+7)],{fill:f,stroke:s,'stroke-width':0.55});
    addP(stack,[pt(0,0,z),pt(0,8,z),pt(0,8,z+7),pt(0,0,z+7)],{fill:f,stroke:s,'stroke-width':0.65,opacity:.78});
  }
  const shade=(a)=>'rgb('+rgb[0].map((_,k)=>Math.round(a.reduce((s,v,j)=>s+v*rgb[j][k]/100,0))).join(',')+')';
  const curve=(a,s)=>a.map((v,i)=>`${i?'L':'M'}${(s.x+s.w*i/(a.length-1)).toFixed(2)},${(s.y-v/.65*s.h).toFixed(2)}`).join(' ');
  const pure={x:4,y:46,w:102,h:43}, obs={x:12,y:85,w:132,h:76};
  const pureEls=[0,1,2].map(i=>q(`[data-pure="${i}"]`));
  const weights=[0,1,2].map(i=>q(`[data-coeff="${i}"]`));
  pureEls.forEach((v,i)=>v.setAttribute('d',curve(d.bases[i],pure)));
  const tiles=d.pixels.map((a,i)=>{
    const x=i%d.n, y=Math.floor(i/d.n);
    const b=addP(face,[pt(x,y),pt(x+1,y),pt(x+1,y+1),pt(x,y+1)],{fill:shade(a),class:'hc-tile',tabindex:i===selected?0:-1,role:'button','aria-label':`Pixel ${y+1}, ${x+1}`,'aria-pressed':'false'});
    b.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse')choose(i,false);});
    b.addEventListener('click',()=>choose(i,true));
    b.addEventListener('keydown',ev=>{
      if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();choose(i,true);return;}
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-d.n,ArrowDown:d.n}[ev.key];
      if(delta===undefined)return; ev.preventDefault();choose((i+delta+d.pixels.length)%d.pixels.length,true);
    });
    return b;
  });
  const stripes=q('[data-mixes]'), pureColors=['#4a91b0','#d3a36a','#61986b'];
  mixedExamples.forEach(i=>{
    const x=i%d.n, y=Math.floor(i/d.n);
    let at=.075;
    d.pixels[i].forEach((a,k)=>{
      const next=at+.85*a/100;
      if(a>0)addP(stripes,[pt(x+at,y+.085),pt(x+next,y+.085),pt(x+next,y+.915),pt(x+at,y+.915)],{fill:pureColors[k],stroke:'none'});
      at=next;
    });
  });
  const terrain=q('[data-terrain]');
  const drawPath=(path,attrs)=>terrain.append(el('path',{d:path,...attrs}));
  const assets=[
    ['water',2.2,.7], ['soil',5,1.2], ['soil',6.2,1.4], ['soil',7.0,2.0],
    ['water',3.3,1.9], ['tree',1.25,2.0,23], ['tree',.65,2.75,28],
    ['soil',6.05,2.9], ['water',3.4,3.35], ['tree',1.35,3.65,37],
    ['tree',.7,4.35,29], ['tree',1.70,4.6,22], ['soil',5.55,4.6],
    ['water',2.9,5], ['soil',6.3,5.25], ['tree',4.98,5.5,26],
    ['water',2.1,6.35], ['tree',4.3,6.55,29], ['tree',5.35,6.65,33],
    ['tree',3.9,7.15,21], ['water',2.25,7.18]
  ].sort((a,b)=>pt(a[1],a[2])[1]-pt(b[1],b[2])[1]);
  assets.forEach(([kind,c,r,h])=>{
    const [x,y]=pt(c,r);
    if(kind==='tree'){
      terrain.append(el('ellipse',{cx:x+4,cy:y+1,rx:h*.21,ry:h*.072,fill:'#163e31',opacity:.28}));
      terrain.append(el('rect',{x:x-1.6,y:y-h*.22,width:3.2,height:h*.23,fill:'#684b2d',rx:1}));
      [[.30,.29,1],[.25,.48,1.05]].forEach(([w,base,top],j)=>{
        const b=y-h*base, t=y-h*top;
        addP(terrain,[[x-h*w,b],[x,t],[x+h*w,b],[x,b+h*.12]],{fill:j?'#528557':'#315f45',stroke:'#214d3d','stroke-width':.45});
        addP(terrain,[[x,b+h*.12],[x,t],[x+h*w,b]],{fill:j?'#386949':'#285341',opacity:.92});
      });
    }else if(kind==='soil'){
      addP(terrain,[[x-9,y+1],[x-3,y-5],[x+5,y-7],[x+10,y-2],[x+4,y+3]],{fill:'#d2a273',stroke:'#ad7749','stroke-width':.5});
      addP(terrain,[[x+5,y-7],[x+10,y-2],[x+4,y+3],[x-9,y+1]],{fill:'#ac784d',opacity:.9});
    }else{
      drawPath(`M${x-10} ${y-1} q5 -2 9 -1 t9 -1 m-14 4 q5 -2 10 -2`,{fill:'none',stroke:'#d0e8e4','stroke-width':.85,'stroke-linecap':'round',opacity:.8});
    }
  });
  function choose(i,announce){
    tiles[selected].setAttribute('aria-pressed','false');
    tiles[selected].setAttribute('tabindex','-1');
    selected=i;const a=d.pixels[i], tile=tiles[i];
    tile.setAttribute('aria-pressed','true');tile.setAttribute('tabindex','0');
    // Keep the selected outline above adjacent pixels without moving the hit area.
    if(announce)tile.focus();
    weights.forEach((el,k)=>el.textContent=a[k]+'%');
    q('[data-mixed]').setAttribute('d',curve(d.mix(a),obs));
    q('[data-hc-live]').textContent=announce?a.map((v,k)=>v+' percent '+labels[k]).join(', '):'';
  }
  choose(d.first,false);
})();
