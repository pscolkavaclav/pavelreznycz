(() => {
  const stage = document.querySelector('.stage');
  const track = stage.querySelector('.slides');
  const caption = stage.querySelector('.production');
  const dots = stage.querySelector('.dots');
  for (const slide of track.children) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', 'Zobrazit fotografii – ' + slide.dataset.title);
    dot.addEventListener('click', () => goTo([...track.children].indexOf(slide)));
    dots.append(dot);
  }
  const index = () => Math.round(track.scrollLeft / track.clientWidth);
  function update() {
    const slides = track.children;
    const i = Math.max(0, Math.min(index(), slides.length - 1));
    if (!slides.length) return;
    const slide = slides[i];
    const active = dots.querySelector('[aria-current]');
    if (active !== dots.children[i]) {
      active?.removeAttribute('aria-current');
      dots.children[i].setAttribute('aria-current', 'true');
    }
    if (caption.href !== slide.dataset.url) {
      caption.textContent = slide.dataset.title;
      caption.href = slide.dataset.url;
    }
  }
  function show(step) {
    const n = track.childElementCount;
    if (n) goTo((index() + step + n) % n);
  }
  function goTo(target) {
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
      const slide = img.closest('figure');
      dots.children[[...track.children].indexOf(slide)].remove();
      slide.remove();
      update();
    }
    if (img.complete && !img.naturalWidth) skip();
    else img.addEventListener('error', skip, {once:true});
  }
  update();
})();
