// Chování stránky. Vše podstatné je v HTML, skript jen přidává pohodlí a 3D.
import { Harmonika, naplanuj } from './harmonika.js';
import { ton, zvuk } from './zvuk.js';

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

// ---------- nadpisy jako harmonika ----------
const svetlo = { x: innerWidth / 2, y: 0, sila: 0 };
const nadpis = $('#uvod h1');
document.fonts.load('400 20px Anybody', 'Pavel Režný').then(() => document.fonts.ready).then(() => {
  $$('.slovo').forEach((el) => new Harmonika(el, { napln: 0.17, nejsir: 0.62, nejvic: () => innerHeight * (innerWidth > innerHeight ? 0.62 : 0.155), fokus: () => (svetlo.sila > 0.02 ? svetlo : null) }));
  $$('main h2:not(.okno h2), footer h2').forEach((el) => new Harmonika(el, { nejvic: () => Math.min(innerHeight * (el.closest('.dekovacka') ? 0.34 : 0.46), innerWidth * 0.3) }));
  naplanuj();
});

// ---------- obrázky se načtou tři obrazovky dopředu, aby při rychlém posunu nezůstala prázdná místa ----------
{
  const io = new IntersectionObserver((zz) => zz.forEach((z) => {
    if (!z.isIntersecting) return;
    io.unobserve(z.target);
    z.target.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; i.decode?.().catch(() => {}); });
  }), { rootMargin: '300% 0px' });
  $$('main section, footer').forEach((e) => io.observe(e));
  io.observe($('.tocna')); io.observe($('.soupis'));
}

// ---------- citát se rozsvěcí po slovech ----------
{
  const c = $('#bio blockquote'), slova = c.textContent.split(/(?<=[ \n])/);
  c.replaceChildren(...slova.map((w, i) => { const s = document.createElement('span'); s.textContent = w; s.style.setProperty('--i', (i / slova.length).toFixed(3)); return s; }));
}

// ---------- fotografie pod baterkou ----------
$$('.svitilna').forEach((f) => f.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const r = f.getBoundingClientRect();
  f.style.setProperty('--x', `${e.clientX - r.left}px`);
  f.style.setProperty('--y', `${e.clientY - r.top}px`);
}));

// ---------- vzdělání: struny ----------
{
  const NS = 'http://www.w3.org/2000/svg', BODU = 48;
  const struny = $$('.roll li').map((li, i) => {
    const svg = document.createElementNS(NS, 'svg'), cela = document.createElementNS(NS, 'polyline'), doba = document.createElementNS(NS, 'polyline');
    svg.setAttribute('aria-hidden', 'true');
    doba.setAttribute('class', 'doba');
    svg.append(cela, doba);
    li.append(svg);
    const cs = getComputedStyle(li);
    return { li, svg, cela, doba, od: +cs.getPropertyValue('--od'), delka: +cs.getPropertyValue('--delka'), a: 0, t: 0, misto: 0.5, ton: [45, 52, 57, 60, 64, 69][i % 6], i };
  });
  let bezi = 0, minule = 0, predtim = null, drzi = false;
  const kresli = (s) => {
    const w = s.svg.clientWidth, h = s.svg.clientHeight / 2;
    const y = (x) => h + s.a * Math.sin(s.t * (46 + s.i * 7)) * (x < s.misto ? x / s.misto : (1 - x) / (1 - s.misto)) * (0.8 + 0.2 * Math.cos(x * 19)) + s.a * 0.28 * Math.sin(s.t * 101) * Math.sin(x * 12.566);
    const rada = (a, b) => Array.from({ length: BODU + 1 }, (_, i) => { const x = a + (b - a) * i / BODU; return `${(x * w).toFixed(1)},${y(x).toFixed(2)}`; }).join(' ');
    s.cela.setAttribute('points', rada(0, 1));
    s.doba.setAttribute('points', rada(s.od, Math.min(1, s.od + s.delka)));
  };
  const krok = (ted) => {
    const dt = Math.min((ted - minule) / 1000, 0.05); minule = ted; bezi = 0;
    let dal = false;
    struny.forEach((s) => { if (s.a > 0) { s.t += dt; s.a *= Math.exp(-dt * 3.4); if (s.a < 0.15) s.a = 0; else dal = true; kresli(s); } });
    if (dal) bezi = requestAnimationFrame(krok);
  };
  const brnkni = (s, misto, sila) => {
    if (bezPohybu.matches) return;
    s.a = omez(sila, 5, 20); s.t = 0; s.misto = omez(misto, 0.06, 0.94);
    if (!bezi) { minule = performance.now(); bezi = requestAnimationFrame(krok); }
  };
  const rol = $('.roll');
  rol.addEventListener('pointerdown', (e) => { drzi = true; const s = struny.find((x) => x.li.contains(e.target)); if (s) { brnkni(s, e.offsetX / s.svg.clientWidth, 18); ton(s.ton, 0.8); } });
  addEventListener('pointerup', () => { drzi = false; });
  rol.addEventListener('pointermove', (e) => {
    if (predtim !== null) struny.forEach((s) => {
      const r = s.svg.getBoundingClientRect(), y = r.top + r.height / 2;
      if ((predtim - y) * (e.clientY - y) < 0) { brnkni(s, (e.clientX - r.left) / r.width, Math.abs(e.clientY - predtim) * 0.8 + 6); if (drzi) ton(s.ton, 0.7); }
    });
    predtim = e.clientY;
  });
  rol.addEventListener('pointerleave', () => { predtim = null; });
  new ResizeObserver(() => struny.forEach(kresli)).observe(rol);
  // struny se poprvé rozezní, když přijedou do obrazu
  const io = new IntersectionObserver((zz) => zz.forEach((z) => { if (z.isIntersecting) { io.unobserve(z.target); const s = struny.find((x) => x.svg === z.target); setTimeout(() => brnkni(s, 0.3, 14), s.i * 130); } }), { rootMargin: '0px 0px -12%' });
  struny.forEach((s) => io.observe(s.svg));
}

// ---------- u termínu proletí fotografie z inscenace ----------
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const img = $('.prulet'), kal = $('.kalendar');
  let x = 0, y = 0, cx = 0, cy = 0, naklon = 0, bezi = 0, ukaz = false;
  const krok = () => {
    const dx = (cx - x) * 0.14; x += dx; y += (cy - y) * 0.14; naklon += (omez(dx * 0.7, -14, 14) - naklon) * 0.15;
    img.style.transform = `translate3d(${x}px, ${y}px, 0) perspective(50rem) rotateY(${naklon}deg) rotate(${naklon * 0.35}deg)`;
    bezi = ukaz || Math.abs(dx) > 0.2 ? requestAnimationFrame(krok) : 0;
  };
  kal.addEventListener('pointermove', (e) => {
    const li = e.target.closest('li'), f = li?.dataset.foto;
    // drží se mezi názvem a tlačítkem, aby nezakrývala text
    cx = innerWidth * 0.57 + (e.clientX - innerWidth / 2) * 0.12; cy = omez(e.clientY - 110, 70, innerHeight - 250);
    if (f && !ukaz) { x = cx; y = cy; }
    if (f && img.getAttribute('src') !== f) img.src = f;
    ukaz = !!f; img.hidden = false; img.classList.toggle('ukaz', ukaz);
    if (!bezi) bezi = requestAnimationFrame(krok);
  });
  kal.addEventListener('pointerleave', () => { ukaz = false; img.classList.remove('ukaz'); });
}

// ---------- 3D ----------
const umi3d = (() => {
  try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; }
})();

if (!umi3d) koren.classList.add('bez3d');
if (umi3d) {
  const sekce = $('#role'), tocna = $('.tocna'), okno = $('.okno'), klav = $('.klaviatura');
  const napis = { titul: $('.popiska .titul'), scena: $('.popiska .scena') };
  sekce.classList.add('s3d');
  tocna.style.setProperty('--roli', role.length);

  let jeviste, index = -1, postava;
  const delkaTocny = () => tocna.offsetHeight - okno.offsetHeight;
  const zacatek = () => tocna.getBoundingClientRect().top + scrollY;

  // --- klaviatura: každá role má svou klávesu, 36 rolí jsou právě tři oktávy ---
  const CERNE = [1, 3, 6, 8, 10];
  const bilych = role.filter((_, i) => !CERNE.includes(i % 12)).length;
  let b = 0;
  const klavesy = role.map((_, i) => {
    const k = document.createElement('i'), cerna = CERNE.includes(i % 12);
    k.className = cerna ? 'cerna' : 'bila';
    k.style.left = `${((cerna ? b - 0.31 : b) / bilych) * 100}%`;
    k.style.width = `${((cerna ? 0.62 : 1) / bilych) * 100}%`;
    if (!cerna) b++;
    klav.append(k);
    return k;
  });
  const naRoli = (i, chovani = 'instant') => scrollTo({ top: zacatek() + (omez(i, 0, role.length - 1) / (role.length - 1)) * delkaTocny(), behavior: chovani });
  const zahraj = (i, sila = 0.9) => { const n = omez(i, 0, role.length - 1); zvuk.hralo = true; ton(48 + n, sila); popis(n, true); naRoli(n); };
  const podPrstem = (e) => {
    const r = klav.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const zasah = (k) => { const l = parseFloat(k.style.left) / 100, w = parseFloat(k.style.width) / 100; return x >= l && x < l + w; };
    const c = y < 0.62 ? klavesy.findIndex((k) => k.className.startsWith('cerna') && zasah(k)) : -1;
    return c >= 0 ? c : klavesy.findIndex((k) => k.className.startsWith('bila') && zasah(k));
  };
  let hraje = -1;
  klav.addEventListener('pointerdown', (e) => { klav.setPointerCapture(e.pointerId); hraje = podPrstem(e); if (hraje >= 0) zahraj(hraje); });
  klav.addEventListener('pointermove', (e) => { if (!klav.hasPointerCapture(e.pointerId)) return; const i = podPrstem(e); if (i >= 0 && i !== hraje) { hraje = i; zahraj(i, 0.7); } });
  klav.addEventListener('keydown', (e) => {
    const kam = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: role.length - 1 }[e.key];
    if (kam === undefined) return;
    e.preventDefault();
    if (kam >= 0 && kam < role.length) zahraj(kam);
  });

  // `castice`: vyžádaná proměna v částicích; při posouvání se fotky jen rychle prolnou
  function popis(i, castice = false) {
    if (i === index) return;
    const smer = Math.sign(i - index);
    index = i;
    const r = role[i];
    if (postava) { postava.nastav(r.postava); postava.x = smer > 0 ? -0.35 : 1.35; } else $('.popiska .postava').textContent = r.postava;
    napis.titul.textContent = r.titul;
    napis.scena.textContent = `${r.rok}, ${r.scena}`;
    klavesy.forEach((k, n) => { k.classList.toggle('dole', n === i); k.style.setProperty('--d', Math.min(1, Math.abs(n - i) / 13).toFixed(3)); });
    klav.setAttribute('aria-valuenow', i + 1);
    klav.setAttribute('aria-valuetext', `${r.postava}, ${r.titul}, ${r.rok}`);
    naplanuj();
    jeviste?.otocNa(i, castice);
  }
  let vychyleni = 0, posledniTon = 0;
  const posun = () => {
    const c = omez((scrollY - zacatek()) / delkaTocny(), 0, 1) * (role.length - 1), i = Math.round(c);
    if (i !== index) {
      const ted = performance.now(), poprve = index < 0;
      popis(i);
      // kdo už si zahrál, slyší klávesy i při posouvání
      if (!poprve && zvuk.hralo && ted - posledniTon > 80) { posledniTon = ted; ton(48 + i, 0.4); }
    }
    vychyleni = c - i;
    jeviste?.sklon(vychyleni);
  };
  $$('.lista-roli [data-krok]').forEach((t) => t.addEventListener('click', () => zahraj(index + +t.dataset.krok)));
  const ztlumit = $('.ztlumit');
  ztlumit.addEventListener('click', () => {
    zvuk.zapnuty = !zvuk.zapnuty;
    ztlumit.classList.toggle('ticho', !zvuk.zapnuty);
    $('span', ztlumit).textContent = zvuk.zapnuty ? 'Zvuk zapnutý' : 'Zvuk vypnutý';
    if (zvuk.zapnuty) { zvuk.hralo = true; [60, 64, 67].forEach((n, i) => ton(n, 0.7, i * 0.11)); }
  });
  $('.figurina').addEventListener('click', () => { if (!tazeno) ukazFoto(index); });

  // Tažení do strany listuje rolemi.
  let start = null, tazeno = false;
  okno.addEventListener('pointerdown', (e) => { if (e.target.closest('.lista-roli, .klaviatura')) return; start = { x: e.clientX, i: index }; tazeno = false; });
  addEventListener('pointermove', (e) => {
    if (!start) return;
    const d = e.clientX - start.x;
    if (Math.abs(d) > 24) { tazeno = true; naRoli(Math.round(start.i - d / Math.min(160, innerWidth * 0.25))); }
  });
  const konec = () => { start = null; setTimeout(() => { tazeno = false; }, 50); };
  addEventListener('pointerup', konec);
  addEventListener('pointercancel', konec);

  addEventListener('scroll', posun, { passive: true });
  addEventListener('resize', posun);
  document.fonts.load('400 20px Anybody', 'Pavel Režný').then(() => {
    posun();
    postava = new Harmonika($('.popiska .postava'), { napln: 0.12, nejsir: 0.5, nejvic: () => Math.min(innerHeight * 0.17, innerWidth * 0.2),
      // jméno dýchá samo a při posouvání jím projede vlna podle místa mezi dvěma rolemi
      kurzor: true, fokus: (vlevo, sirka) => ({ x: vlevo + sirka * (0.5 + vychyleni * 0.7 + Math.sin(performance.now() / 1500) * 0.38), sila: 1 }) });
  });

  import('./jeviste.js').then(({ spustJeviste }) => {
    const tlacitka = $$('.profese button');
    jeviste = spustJeviste({
      platno: $('#jeviste'), role, solisti: JSON.parse($('#solisti').textContent),
      okna: { uvod: $('#uvod'), role: tocna, dekovacka: $('.dekovacka') },
      // horní hrana prvku, který na úvodu leží přes celou šířku
      spodniHrana: () => (innerWidth <= 640 ? $('.profese') : $('.nejblizsi')).offsetTop || innerHeight,
      priPripravenosti: () => koren.classList.add('ma3d'),
      naSvetlo(x, y, sila) {
        Object.assign(svetlo, { x, y, sila });
        nadpis.style.setProperty('--lx', `${x.toFixed(0)}px`);
        nadpis.style.setProperty('--ly', `${(y - nadpis.offsetTop).toFixed(0)}px`);
        nadpis.style.setProperty('--ls', sila.toFixed(2));
        naplanuj();
      },
      naRezim(r, vydrz) { tlacitka.forEach((t) => { t.setAttribute('aria-pressed', t.dataset.rezim === r); t.style.setProperty('--vydrz', `${vydrz}s`); }); },
    });
    tlacitka.forEach((t) => t.addEventListener('click', () => {
      jeviste.rezim(t.dataset.rezim);
      ({ herec: [45, 52], zpevak: [69, 73, 76], dirigent: [57, 61, 64, 69] })[t.dataset.rezim].forEach((n, i) => ton(n, 0.45, i * 0.09));
    }));
    jeviste.otocNa(Math.max(index, 0));
    const hrac = $('.dekovacka');
    let tonu = 0;
    const hod = (x, y) => { jeviste.hod(x, y); ton([57, 61, 64, 69, 73, 76, 81][tonu++ % 7], 0.4, 1.05); };
    hrac.addEventListener('click', (e) => {
      if (e.target.closest('.hodit')) hod(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * 0.8); else hod(e.clientX, e.clientY);
    });
  }).catch((e) => { console.warn('3D jeviště se nespustilo:', e); sekce.classList.remove('s3d'); koren.classList.add('bez3d'); });
}
