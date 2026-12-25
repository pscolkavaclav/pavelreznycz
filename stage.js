// Navigace
(() => {
  const bar = document.querySelector('.bar');
  const menu = [...bar.querySelectorAll('#menu a')];
  const sections = menu.map(link => document.querySelector(link.hash));
  // Na telefonu zůstávají zkratky a k nim právě zobrazená sekce, i když zkratku nemá.
  const quick = bar.querySelector('.quick');
  const shortcuts = new Set([...quick.children].map(link => link.hash));
  quick.replaceChildren(...menu.map(link => {
    const copy = link.cloneNode(true);
    if (link.hash === '#aktivity') copy.textContent = 'Aktivity';
    if (link.hash === '#role') copy.textContent = 'Role';
    if (!shortcuts.has(link.hash)) copy.classList.add('extra');
    return copy;
  }));
  bar.querySelector('#menu').addEventListener('click', event => {
    if (event.target.closest('a')) event.currentTarget.hidePopover();
  });

  const links = bar.querySelectorAll('a[href^="#"]');
  let current;

  function updateNavigation() {
    // Krátký kontakt na vysoké obrazovce nikdy nedojede až nahoru.
    const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    const marker = bar.offsetHeight + 1;
    const active = bottom ? sections.at(-1) :
      sections.findLast(section => section.getBoundingClientRect().top <= marker) || sections[0];
    if (active === current) return;
    current = active;
    for (const link of links) {
      if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  window.addEventListener('scroll', updateNavigation, {passive: true});
  window.addEventListener('resize', updateNavigation);
  new ResizeObserver(updateNavigation).observe(document.body);
  updateNavigation();
})();

// Úvodní galerie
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
  // Dotyk a trackpad posouvají přirozeně. Tažení myší přepne o jednu fotografii.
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

// Plovoucí panely
(() => {
  const dock = document.querySelector('.dock');
  document.addEventListener('click', event => {
    if (!dock.contains(event.target) || event.target.closest('a')) {
      dock.querySelectorAll('details[open]').forEach(item => item.open = false);
    }
  });
  document.addEventListener('keydown', event => {
    const active = dock.querySelector('details[open]');
    if (event.key === 'Escape' && active) {
      active.open = false;
      active.querySelector('summary').focus();
    }
  });
})();

// Termíny. Stejná pravidla používá build.py, tady se drží aktuální i mezi sestaveními.
(() => {
  const HOUR = 3600000;
  const program = document.querySelector('#program');
  const bill = document.querySelector('.playbill');
  const panel = document.querySelector('#upcoming');
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  // Pražský čas ve stejném tvaru jako v atributu datetime, bez ohledu na pásmo návštěvníka.
  const prague = (shift = 0) => clock.format(Date.now() - shift).replace(' ', 'T');
  const start = time => time.dateTime.slice(0, 16);
  let first;

  function updatePast() {
    const finished = prague(3 * HOUR);
    const expired = prague(7 * 24 * HOUR);
    for (const time of program.querySelectorAll('time')) {
      const show = time.closest('article');
      if (start(time) < expired) {
        const month = show.closest('details');
        show.remove();
        if (!month.querySelector('article')) month.remove();
      } else if (start(time) <= finished && !show.querySelector('.past')) {
        const label = document.createElement('span');
        label.className = 'past';
        label.textContent = 'Proběhlo';
        show.lastElementChild.replaceWith(label);
      }
    }
  }

  function refresh() {
    updatePast();
    const now = prague();
    const next = [...program.querySelectorAll('time')].filter(time => start(time) > now).slice(0, 3);
    if (first === next[0]) return;
    // Měsíc s nejbližším termínem otevřít jen při načtení, potom rozhoduje návštěvník.
    if (!first) {
      const current = next[0].closest('details');
      for (const month of program.querySelectorAll('details')) month.open = month === current;
    }
    first = next[0];
    bill.hidden = panel.hidden = !first;
    const copies = () => next.map(time => time.closest('article').cloneNode(true));
    bill.querySelector('.shows').replaceChildren(...copies());
    panel.querySelector('.dates').replaceChildren(...copies());
  }

  refresh();
  setInterval(refresh, 30000);
  document.addEventListener('visibilitychange', refresh);
})();
