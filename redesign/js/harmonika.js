// Nadpisy jako harmonika: písmena u kurzoru se roztáhnou, ostatní uhnou, šířka řádku zůstává.
const klid = matchMedia('(prefers-reduced-motion: reduce)');
const omez = (v, a, b) => Math.min(b, Math.max(a, v));
const STUPNE = [0, 0.25, 0.5, 0.75, 1];
const osy = (q) => `"wdth" ${(50 + 100 * q).toFixed(1)}, "wght" ${Math.round(270 + 430 * q)}`;
const vsechny = new Set();
let mx = -1e4, my = -1e4, naplanovano = 0;

const merka = document.createElement('div');
merka.setAttribute('aria-hidden', 'true');
merka.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;white-space:pre;font:400 200px/1 Anybody;contain:strict;width:10px;height:10px;overflow:hidden';
const pamet = new Map();
// Šířky znaků v em pro pět stupňů roztažení
function zmer(znaky) {
  const nove = [...new Set(znaky)].filter((z) => !pamet.has(z));
  if (nove.length) {
    merka.replaceChildren(...nove.flatMap((z) => STUPNE.map((q) => { const s = document.createElement('span'); s.textContent = z; s.style.cssText = `position:absolute;font-variation-settings:${osy(q)}`; return s; })));
    document.body.append(merka);
    const sirky = [...merka.children].map((s) => s.getBoundingClientRect().width / 200);
    nove.forEach((z, i) => pamet.set(z, sirky.slice(i * 5, i * 5 + 5)));
    merka.remove();
  }
  return [...znaky].map((z) => pamet.get(z));
}
const sirka = (w, q) => { const p = omez(q, 0, 1) * 4, i = Math.min(3, Math.floor(p)); return w[i] + (w[i + 1] - w[i]) * (p - i); };
const soucet = (ws, qs) => ws.reduce((s, w, i) => s + sirka(w, typeof qs === 'number' ? qs : qs[i]), 0);

export class Harmonika {
  constructor(el, { nejvic = () => 400, napln = 0.3, nejsir = 0.72, sila = 0.95, fokus = null, kurzor = false } = {}) {
    Object.assign(this, { el, nejvic, napln, nejsir, maxSila: sila, fokus, kurzor, sila: 0, x: 0, posledni: '' });
    this.nastav(el.textContent.trim());
    vsechny.add(this);
    new ResizeObserver(() => { if (el.clientWidth !== this.w) this.rozloz(); }).observe(el);
    new IntersectionObserver(([z]) => { this.videt = z.isIntersecting; naplanuj(); }).observe(el);
  }
  nastav(text) {
    this.text = text.replace(/ /g, '\u00a0');
    if (this.el.matches('h1, h2, h3')) this.el.setAttribute('aria-label', text);
    this.pismena = [...this.text].map((z) => { const s = document.createElement('span'); s.textContent = z; s.setAttribute('aria-hidden', 'true'); return s; });
    this.el.replaceChildren(...this.pismena);
    this.el.classList.add('harmonika');
    this.ws = zmer(this.text);
    this.rozloz();
  }
  rozloz() {
    this.w = this.el.clientWidth;
    this.stredy = null;
    if (!this.w) return;
    this.fs = Math.min(this.nejvic(), (this.w - 1) / soucet(this.ws, this.napln));
    this.cil = Math.min((this.w - 1) / this.fs, soucet(this.ws, this.nejsir));
    this.el.style.fontSize = `${this.fs}px`;
    const q = this.vyres(() => 0);
    let x = 0;
    this.stredy = this.ws.map((w, i) => { const s = sirka(w, q[i]), c = x + s / 2; x += s; return (c / this.cil); });
    this.posledni = '';
    this.vykresli();
  }
  vyres(vliv) {
    const v = this.stredy ? this.stredy.map(vliv) : this.ws.map(() => 0);
    let a = -1.2, b = 1.2;
    for (let i = 0; i < 13; i++) { const l = (a + b) / 2; if (soucet(this.ws, v.map((g) => l + g)) > this.cil) b = l; else a = l; }
    return v.map((g) => omez(a + g, 0, 1));
  }
  vykresli() {
    if (!this.w || !this.stredy) return;
    const rozptyl = Math.max(0.13, 0.9 / this.ws.length);
    const q = this.vyres((c) => this.sila * Math.exp(-(((c - this.x) / rozptyl) ** 2)));
    const klic = q.map((v) => v.toFixed(3)).join();
    if (klic === this.posledni) return;
    this.posledni = klic;
    q.forEach((v, i) => { this.pismena[i].style.fontVariationSettings = osy(v); });
  }
  krok() {
    const r = this.el.getBoundingClientRect(), sir = this.cil * this.fs;
    let x, sila;
    if (klid.matches) { this.sila = 0; this.vykresli(); return false; }
    const uKurzoru = Math.abs(my - (r.top + r.height / 2)) < r.height * 0.9 && mx > r.left - 60 && mx < r.left + sir + 60;
    const u = this.kurzor && uKurzoru ? null : this.fokus?.(r.left, sir);
    if (u) { x = (u.x - r.left) / sir; sila = this.maxSila * u.sila * omez(1.5 - Math.abs(x - 0.5), 0, 1); }
    else if (uKurzoru) { x = (mx - r.left) / sir; sila = this.maxSila; }
    else { x = omez(1.15 - (innerHeight - r.top) / (innerHeight + r.height) * 1.3, -0.2, 1.2); sila = this.maxSila * 0.85; }
    this.x += (x - this.x) * 0.14; this.sila += (sila - this.sila) * 0.12;
    this.vykresli();
    return Math.abs(x - this.x) > 0.002 || Math.abs(sila - this.sila) > 0.004 || !!u;
  }
}
function smycka() {
  naplanovano = 0;
  let dal = false;
  for (const h of vsechny) if (h.videt && h.w) dal = h.krok() || dal;
  if (dal) naplanuj();
}
export function naplanuj() { if (!naplanovano) naplanovano = requestAnimationFrame(smycka); }
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { mx = e.clientX; my = e.clientY; naplanuj(); } }, { passive: true });
addEventListener('scroll', naplanuj, { passive: true });
