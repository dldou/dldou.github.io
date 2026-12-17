(() => {
  const block=document.querySelector('[data-sx-recorded]');if(!block)return;
  const root=block.dataset.folder, slider=block.querySelector('[data-recorded-slider]'), val=block.querySelector('[data-recorded-value]'), frame=block.querySelector('[data-recorded-frame]');
  const names=['0p1','0p2','0p95','1','1p2'], ratios=['0.1','0.2','0.95','1','1.2'];
  const corners=[...block.querySelectorAll('[data-recorded-corner]')];
  function update(){
    const i=Math.round(Number(slider.value)), ratio=ratios[i], base=root+'mnist-'+names[i];
    val.value=ratio;slider.setAttribute('aria-valuetext','Beta divided by estimated critical beta: '+ratio);
    frame.src=base+'.png';frame.alt='MNIST simplex at beta divided by estimated critical beta '+ratio;
    corners.forEach((img,j)=>{img.src=base+'-corner-'+(j+1)+'.png';img.alt='Archetype '+(j+1)+' at ratio '+ratio;});
  }
  slider.addEventListener('input',update);update();
})();
