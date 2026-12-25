(() => {
  const stage = document.querySelector('.stage');
  const track = stage.querySelector('.slides');
  const caption = stage.querySelector('.production');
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
  // Touch and trackpad use native scrolling. A mouse drag advances one frame.
  let startX = null;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    startX = event.clientX;
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointerup', event => {
    if (startX === null || event.pointerType !== 'mouse') return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) > 30) show(distance < 0 ? 1 : -1);
  });
  track.addEventListener('lostpointercapture', () => startX = null);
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
