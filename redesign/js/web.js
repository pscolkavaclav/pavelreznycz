// Chování stránky. Vše podstatné je v HTML, skript jen přidává pohodlí a 3D.
const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => [...k.querySelectorAll(s)];
const koren = document.documentElement;
koren.classList.add('js');
const bezPohybu = matchMedia('(prefers-reduced-motion: reduce)');
const omez = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- menu ----------
const menu = $('#menu');
menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.hidePopover(); });
new IntersectionObserver(([z]) => koren.classList.toggle('mimo-uvod', !z.isIntersecting), { rootMargin: '-60px 0px 0px' }).observe($('#uvod'));

// ---------- termíny ----------
{
  const ted = Date.now();
  const radky = $$('.kalendar li');
  const vyber = $('#kus'), minule = $('#minule');
  // představení držíme v seznamu ještě hodinu po začátku
  radky.forEach((r) => { r.cas = new Date(r.dataset.kdy).getTime(); r.classList.toggle('minuly', r.cas < ted - 36e5); });
  const odehrano = radky.filter((r) => r.classList.contains('minuly')).length;
  const budouci = radky.filter((r) => !r.classList.contains('minuly'));
  const kusy = new Map();
  budouci.forEach((r) => kusy.set(r.dataset.kus, (kusy.get(r.dataset.kus) || 0) + 1));
  [...kusy].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'cs')).forEach(([k, n]) => vyber.add(new Option(`${k} (${n})`, k)));
  if (odehrano) { minule.hidden = false; }
  const vykresli = () => {
    const vse = minule.getAttribute('aria-pressed') === 'true';
    minule.textContent = vse ? 'Skrýt odehraná představení' : `Zobrazit i odehraná (${odehrano})`;
    radky.forEach((r) => { r.hidden = (!vse && r.classList.contains('minuly')) || (vyber.value && r.dataset.kus !== vyber.value); });
    $$('.kalendar section').forEach((s) => { s.hidden = !$('li:not([hidden])', s); });
    $('.kalendar .prazdno').hidden = radky.some((r) => !r.hidden);
  };
  const plynule = () => (document.startViewTransition && !bezPohybu.matches ? document.startViewTransition(vykresli) : vykresli());
  vyber.addEventListener('change', plynule);
  minule.addEventListener('click', () => { minule.setAttribute('aria-pressed', minule.getAttribute('aria-pressed') !== 'true'); plynule(); });
  vykresli();

  // nejbližší představení, na které se dá koupit lístek
  const dalsi = budouci.find((r) => $('a[href^="http"]', r)) || budouci[0];
  const pruh = $('.nejblizsi');
  if (dalsi) {
    dalsi.classList.add('dalsi');
    const d = new Date(dalsi.dataset.kdy);
    const den = d.toLocaleDateString('cs-CZ', { weekday: 'long' });
    $('#nej-kdy').textContent = `${den} ${d.getDate()}. ${d.getMonth() + 1}. v\u00a0${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    $('#nej-co').textContent = $('strong', dalsi).textContent;
    $('.tlacitko', pruh).href = $('a', dalsi)?.href || '#program';
  } else pruh.hidden = true;
}

// ---------- aktivity ----------
$$('.portaly article').forEach((a, _, vsechny) => a.addEventListener('click', () => {
  vsechny.forEach((x) => { x.classList.toggle('otevreny', x === a); $('button', x).setAttribute('aria-expanded', x === a); });
}));

// ---------- média ----------
{
  const zaznamy = $$('.zaznamy article'), vyber = $('.vyber');
  zaznamy.forEach((z, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = $('h3', z).textContent;
    b.setAttribute('aria-pressed', i === 0);
    b.addEventListener('click', () => {
      zaznamy.forEach((x) => { x.classList.toggle('vybrany', x === z); if (x !== z) $('video', x)?.pause(); });
      $$('button', vyber).forEach((x) => x.setAttribute('aria-pressed', x === b));
    });
    vyber.append(b);
  });
}

// ---------- fotografie ----------
const role = $$('.soupis button').map((b) => ({
  src: b.dataset.src, w: +b.dataset.w, h: +b.dataset.h, rok: +b.dataset.rok, foto: b.dataset.foto, fw: b.dataset.fw, fh: b.dataset.fh,
  postava: $('b', b).textContent, titul: $('.titul', b).textContent, scena: $('small', b).textContent, tlacitko: b,
}));
const dialog = $('#fotka');
function ukazFoto(i) {
  const r = role[i], img = $('img', dialog);
  Object.assign(img, { src: r.foto, width: r.fw, height: r.fh, alt: `${r.postava}, ${r.titul}` });
  $('p b', dialog).textContent = r.postava;
  $('p span', dialog).textContent = `${r.titul}, ${r.scena}, ${r.rok}`;
  dialog.showModal();
}
role.forEach((r, i) => r.tlacitko.addEventListener('click', () => ukazFoto(i)));
dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.tagName === 'IMG') dialog.close(); });

// ---------- 3D ----------
const umi3d = (() => {
  try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; }
})();

if (umi3d) {
  const sekce = $('#role'), tocna = $('.tocna'), okno = $('.okno');
  const napis = { postava: $('.popiska .postava'), titul: $('.popiska .titul'), scena: $('.popiska .scena') };
  sekce.classList.add('s3d');
  tocna.style.setProperty('--roli', role.length);

  let jeviste, index = -1;
  const delkaTocny = () => tocna.offsetHeight - okno.offsetHeight;
  const zacatek = () => tocna.getBoundingClientRect().top + scrollY;

  // Jméno postavy vždy vyplní celou šířku: písmo se zúží nebo roztáhne podle délky.
  function napasuj() {
    const el = napis.postava, sirka = el.parentElement.clientWidth, mobil = innerWidth <= 640;
    const nejvic = Math.min(innerHeight * (mobil ? 0.13 : 0.18), innerWidth * 0.17);
    el.style.fontSize = '100px';
    const mer = (s) => { el.style.fontStretch = `${s}%`; return el.offsetWidth; };
    const velikost = Math.min(nejvic, (sirka / mer(50)) * 99);
    el.style.fontSize = `${velikost}px`;
    let a = 50, b = 150;
    for (let i = 0; i < 7; i++) { const s = (a + b) / 2; if (mer(s) > sirka) b = s; else a = s; }
    el.style.fontStretch = `${a}%`;
  }
  function popis(i) {
    if (i === index) return;
    index = i;
    const r = role[i];
    napis.postava.textContent = r.postava;
    napis.titul.textContent = r.titul;
    napis.scena.textContent = `${r.rok}, ${r.scena}`;
    napasuj();
  }
  function posun() {
    const p = omez((scrollY - zacatek()) / delkaTocny(), 0, 1) * (role.length - 1);
    // u každé role se točna na chvíli zastaví
    const i = Math.floor(p), z = p - i, e = omez((z - 0.22) / 0.56, 0, 1);
    popis(Math.round(p));
    jeviste?.otocNa(Math.min(i + e * e * (3 - 2 * e), role.length - 1));
  }
  const naRoli = (i, chovani = 'smooth') => scrollTo({ top: zacatek() + (omez(i, 0, role.length - 1) / (role.length - 1)) * delkaTocny(), behavior: bezPohybu.matches ? 'instant' : chovani });
  $$('.ovladani button').forEach((b) => b.addEventListener('click', () => naRoli(index + +b.dataset.krok)));
  $('.figurina').addEventListener('click', () => { if (!tazeno) ukazFoto(index); });

  // Tažení do strany otáčí točnou.
  let start = null, tazeno = false;
  okno.addEventListener('pointerdown', (e) => { if (e.target.closest('.ovladani')) return; start = { x: e.clientX, i: index }; tazeno = false; });
  addEventListener('pointermove', (e) => {
    if (!start) return;
    const d = e.clientX - start.x;
    if (Math.abs(d) > 8) { tazeno = true; naRoli(start.i - d / Math.min(260, innerWidth * 0.32), 'instant'); }
  });
  const konec = () => { if (start && tazeno) naRoli(index); start = null; setTimeout(() => { tazeno = false; }, 50); };
  addEventListener('pointerup', konec);
  addEventListener('pointercancel', konec);

  addEventListener('scroll', posun, { passive: true });
  let sirka = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== sirka) { sirka = innerWidth; napasuj(); } posun(); });
  document.fonts.ready.then(() => { index = -1; posun(); });

  import('./jeviste.js').then(({ spustJeviste }) => {
    jeviste = spustJeviste({
      platno: $('#jeviste'), role, solisti: JSON.parse($('#solisti').textContent),
      okna: { uvod: $('#uvod'), role: tocna, dekovacka: $('.dekovacka') },
      // horní hrana prvku, který na úvodu leží přes celou šířku
      spodniHrana: () => (innerWidth <= 640 ? $('.reflektory') : $('.nejblizsi')).offsetTop || innerHeight,
      priPripravenosti: () => koren.classList.add('ma3d'),
    });
    window.jeviste = jeviste;
    const lampy = $$('.reflektory button');
    lampy.forEach((l) => l.addEventListener('click', () => {
      l.setAttribute('aria-pressed', l.getAttribute('aria-pressed') !== 'true');
      jeviste.rozsvit(lampy.map((x) => x.getAttribute('aria-pressed') === 'true'));
    }));
    posun();
  }).catch((e) => { console.warn('3D jeviště se nespustilo:', e); sekce.classList.remove('s3d'); });
}
