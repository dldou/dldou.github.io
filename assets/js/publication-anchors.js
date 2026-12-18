(() => {
  function reveal() {
    const id=window.location.hash.slice(1);
    if (!id) return;
    const article=document.getElementById(id);
    if (!article || !article.matches('.dd-pub__item')) return;
    const details=article.querySelector('details');
    if (!details) return;
    details.open=true;
    requestAnimationFrame(() => article.scrollIntoView({block:'start'}));
  }
  reveal();
  window.addEventListener('hashchange',reveal);
})();
