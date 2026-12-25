(() => {
  const stage = document.querySelector('.stage');
  const track = stage.querySelector('.slides');
  const caption = stage.querySelector('.production');
  const count = stage.querySelector('output');
  const number = n => String(n).padStart(2, '0');
  const index = () => Math.round(track.scrollLeft / track.clientWidth);
  function update() {
    const slides = track.children;
    const i = Math.max(0, Math.min(index(), slides.length - 1));
    if (!slides.length) return;
    const slide = slides[i];
    if (caption.href !== slide.dataset.url) {
      caption.textContent = slide.dataset.title + ' ↗';
      caption.href = slide.dataset.url;
    }
    count.value = number(i + 1) + ' / ' + number(slides.length);
  }
  function show(step) {
    const n = track.childElementCount;
    const target = (index() + step + n) % n;
    track.scrollTo({
      left: target * track.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }
  track.addEventListener('scroll', update, {passive: true});
  stage.querySelector('.back').onclick = () => show(-1);
  stage.querySelector('.forward').onclick = () => show(1);
  stage.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(event.key === 'ArrowLeft' ? -1 : 1);
  });
  for (const img of track.querySelectorAll('img')) {
    function skip() {
      img.closest('figure').remove();
      update();
    }
    if (img.complete && !img.naturalWidth) skip();
    else img.addEventListener('error', skip, {once:true});
  }
  update();
})();
