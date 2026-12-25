(() => {
  const stage = document.querySelector('.stage');
  const slides = [...stage.querySelectorAll('figure')];
  const caption = stage.querySelector('.production');
  const count = stage.querySelector('output');
  let index = 0;
  function show(step) {
    slides[index].classList.remove('current');
    index = (index + step + slides.length) % slides.length;
    const slide = slides[index];
    slide.classList.add('current');
    caption.textContent = slide.dataset.title + ' ↗';
    caption.href = slide.dataset.url;
    count.value = String(index + 1).padStart(2, '0') + ' / 0' + slides.length;
  }
  stage.querySelector('.back').onclick = () => show(-1);
  stage.querySelector('.forward').onclick = () => show(1);
  stage.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(-1);
    if (event.key === 'ArrowRight') show(1);
  });
  let start;
  stage.addEventListener('pointerdown', e => {
    if (e.isPrimary) start = e;
  });
  stage.addEventListener('pointercancel', () => start = null);
  stage.addEventListener('pointerup', e => {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.clientX;
    const dy = e.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.4)) show(dx < 0 ? 1 : -1);
  });
})();
