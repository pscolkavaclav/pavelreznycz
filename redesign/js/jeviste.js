// 3D jeviště: tři barevné reflektory, které dohromady dávají bílou.
// Kde postava jeden z nich zakryje, vznikne barevný stín.
import * as T from '../vendor/three.js';

const KLID = matchMedia('(prefers-reduced-motion: reduce)');
const MOBIL = matchMedia('(pointer: coarse)').matches;
const FOV = 28;
const TAN = Math.tan((FOV / 2) * Math.PI / 180);
const soubor = (cesta) => new URL(`../${cesta}`, import.meta.url).href;
const { clamp, lerp, smoothstep } = T.MathUtils;

// Lineární RGB. Součet všech tří je přesně (1, 1, 1).
export const LAMPY = [
  { id: 'herec', barva: [0.90, 0.06, 0.05] },
  { id: 'zpevak', barva: [0.07, 0.72, 0.10] },
  { id: 'dirigent', barva: [0.03, 0.22, 0.85] },
];

export function spustJeviste({ platno, okna, role, solisti, spodniHrana, priPripravenosti }) {
  const renderer = new T.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  renderer.setClearColor(0xffffff);

  let W = 1, H = 1, pomer = 1;
  let hustota = Math.min(devicePixelRatio || 1, MOBIL ? 1.75 : 2);
  const bilyPapir = new T.MeshLambertMaterial({ color: 0xffffff });
  const zedPapir = new T.MeshLambertMaterial({ color: 0xf4f4f4 });
  const hranaPapir = new T.MeshLambertMaterial({ color: 0x55555c });

  // ---------- světla ----------
  const uroven = LAMPY.map(() => 0);
  const cil = LAMPY.map(() => 1);
  const soucet = new T.Color(1, 1, 1);
  const nesviceneMaterialy = new Set();

  function rampa(scena, { mista, cilSvetla, uhel, dosah, rozliseni }) {
    const svetla = LAMPY.map((l, i) => {
      const s = new T.SpotLight(new T.Color().setRGB(...l.barva, 'srgb-linear'), 0, 0, uhel, 0.55, 0);
      s.position.set(...mista[i]);
      s.target.position.set(...cilSvetla);
      s.castShadow = true;
      s.shadow.mapSize.setScalar(rozliseni);
      s.shadow.camera.near = dosah[0];
      s.shadow.camera.far = dosah[1];
      s.shadow.radius = 1.6;
      s.shadow.bias = -0.0006;
      s.shadow.normalBias = 0.01;
      scena.add(s, s.target);
      return s;
    });
    scena.add(new T.AmbientLight(0xffffff, 0.16));
    return svetla;
  }

  function prepoctiSvetla(dt) {
    let zmena = false;
    uroven.forEach((u, i) => {
      const n = Math.abs(cil[i] - u) < 0.004 ? cil[i] : u + (cil[i] - u) * (1 - Math.exp(-dt * 7));
      if (n !== u) { uroven[i] = n; zmena = true; }
    });
    if (zmena) {
      soucet.setRGB(0.05, 0.05, 0.05, 'srgb-linear');
      LAMPY.forEach((l, i) => {
        soucet.r += l.barva[0] * uroven[i] * 0.95;
        soucet.g += l.barva[1] * uroven[i] * 0.95;
        soucet.b += l.barva[2] * uroven[i] * 0.95;
      });
      nesviceneMaterialy.forEach((m) => m.color.copy(soucet));
      for (const s of Object.values(sceny)) s.svetla?.forEach((l, i) => { l.intensity = uroven[i] * s.jas[i]; l.visible = uroven[i] > 0.003; });
    }
    return zmena;
  }

  // ---------- textury a papírové postavy ----------
  const nacitac = new T.TextureLoader();
  const pametTextur = new Map();
  function textura(url, srgb = true) {
    if (!pametTextur.has(url)) {
      pametTextur.set(url, nacitac.loadAsync(soubor(url)).then((t) => {
        if (srgb) t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      }));
    }
    return pametTextur.get(url);
  }

  function postava(sirka, vyska) {
    // Figurka vyjíždí ze štěrbiny v podlaze jako propadlem.
    const pant = new T.Group();
    const g = new T.PlaneGeometry(sirka, vyska);
    g.translate(0, vyska / 2, 0);
    const lic = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, color: soucet.clone(), shadowSide: T.DoubleSide }));
    lic.visible = false;
    pant.add(lic);
    pant.userData = { lic, sirka, vyska, stav: 'prazdna' };
    return pant;
  }
  function vysun(pant, podil, zaklad = 0) {
    pant.position.y = zaklad - (1 - podil) * (pant.userData.vyska * pant.scale.y + 0.05);
    pant.visible = podil > 0.002;
  }
  async function oblec(pant, url) {
    const d = pant.userData;
    if (d.stav !== 'prazdna') return;
    d.stav = 'nacita';
    const t = await textura(url);
    d.lic.material.map = t;
    d.lic.material.needsUpdate = true;
    d.lic.material.color.copy(soucet);
    nesviceneMaterialy.add(d.lic.material);
    d.lic.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: t, alphaTest: 0.5, side: T.DoubleSide });
    d.lic.castShadow = true;
    d.lic.visible = true;
    d.stav = 'hotova';
    prekresli();
  }

  // ---------- scény ----------
  const sceny = {};
  const mys = new T.Vector2();
  const mysHladka = new T.Vector2();

  // 1) Úvod: portrét jako reliéf před obřími písmeny
  sceny.uvod = (() => {
    const scena = new T.Scene();
    const kamera = new T.PerspectiveCamera(FOV, 1, 0.1, 60);
    const D = 11;
    const zed = new T.Mesh(new T.PlaneGeometry(60, 40), zedPapir);
    zed.receiveShadow = true;
    scena.add(zed);
    const mista = [[-6.2, 3.6, 10], [0.3, 5.4, 10], [6.2, 2.6, 10]];
    const svetla = rampa(scena, { mista, cilSvetla: [0, 0, 0], uhel: 0.74, dosah: [4, 22], rozliseni: MOBIL ? 1024 : 2048 });
    const nazev = new T.Group();
    const portret = new T.Group();
    scena.add(nazev, portret);
    const pismena = [];
    const pismenaPapir = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.12 });
    let hotovo = false, odjezd = 0;

        async function pripravit() {
      const [pismo, foto, normala, hloubka] = await Promise.all([
        fetch(soubor('fonts/jmeno-uzke.json')).then((r) => r.json()).then((j) => new T.FontLoader().parse(j)),
        textura('img/portret.webp'), textura('img/portret-normal.webp', false), textura('img/portret-hloubka.webp', false),
      ]);
      ['PAVEL', 'REŽNÝ'].forEach((slovo, radek) => {
        let x = 0;
        const rada = new T.Group();
        for (const znak of slovo) {
          const g = new T.TextGeometry(znak, { font: pismo, size: 1, depth: 0.22, curveSegments: 10, bevelEnabled: false });
          const m = new T.Mesh(g, [pismenaPapir, hranaPapir]);
          m.castShadow = true;
          m.receiveShadow = true;
          m.position.x = x;
          x += pismo.data.glyphs[znak].ha / pismo.data.resolution + 0.012;
          m.userData.zpozdeni = Math.random();
          pismena.push(m);
          rada.add(m);
        }
        rada.userData = { sirka: x, radek };
        nazev.add(rada);
      });

      const pw = 1554 / 1500, seg = MOBIL ? 160 : 260;
      const g = new T.PlaneGeometry(pw, 1, seg, seg);
      const mat = new T.MeshLambertMaterial({
        map: foto, normalMap: normala, normalScale: new T.Vector2(1.25, 1.25),
        displacementMap: hloubka, displacementScale: 0.2, transparent: true, alphaTest: 0.02, shadowSide: T.DoubleSide,
      });
      const hlava = new T.Mesh(g, mat);
      hlava.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: foto, alphaTest: 0.5, side: T.DoubleSide });
      hlava.castShadow = true;
      hlava.receiveShadow = true;
      portret.add(hlava);
      hotovo = true;
      rozmer();
    }

    function rozmer() {
      kamera.aspect = pomer;
      kamera.updateProjectionMatrix();
      // PAVEL stojí za hlavou, REŽNÝ před ramenem
      const zP = 0.95;
      const vyskaP = 2 * (D - zP) * TAN, sirkaP = vyskaP * pomer;
      const naSirku = pomer > 1.05;
      const zN = naSirku ? [0.5, 1.75] : [0.5, 1.5];
      const KAP = 0.7; // výška verzálek vůči stupni písma
      const HACEK = 0.2;
      if (!nazev.children.length) return;
      // na výšku portrét stojí na ovládací liště, ať je jakkoli vysoká
      const spodek = clamp(1 - spodniHrana() / H, 0, 0.3);
      const vP = naSirku ? Math.min(vyskaP * 0.94, sirkaP * 0.6) : Math.min(vyskaP * (0.65 - spodek), sirkaP * 1.25);
      portret.scale.set(vP, vP, vP);
      const dole = -vyskaP / 2 + (naSirku ? 0 : vyskaP * spodek);
      portret.position.set(naSirku ? sirkaP / 2 - vP * 0.5 - sirkaP * 0.002 : sirkaP * 0.06, dole + vP / 2, zP);
      // kde na obrazovce začínají vlasy (0 vlevo, 1 vpravo), aby PAVEL zůstal celý čitelný
      const vlasy = 0.5 + ((portret.position.x - vP * 0.3) * 1.04) / sirkaP;
      nazev.children.forEach((r) => {
        const i = r.userData.radek, z = zN[i];
        const vyskaN = 2 * (D - z - 0.22) * TAN, sirkaN = vyskaN * pomer;
        const okraj = sirkaN * (naSirku ? 0.03 : 0.05);
        const sirka = naSirku ? Math.min(sirkaN * 0.57, vyskaN * 1.12, sirkaN * vlasy - okraj) : sirkaN - 2 * okraj;
        const kx = sirka / r.userData.sirka;
        const ky = Math.min(kx * 1.35, (vyskaN * (naSirku ? 0.3 : 0.125)) / KAP);
        const vrch = vyskaN * (naSirku ? 0.405 : 0.395);
        r.scale.set(kx, ky, 1);
        r.position.set(-sirkaN / 2 + okraj, vrch - ky * KAP - i * ky * (KAP + HACEK), z);
      });
      portret.userData = { x: portret.position.x, y: portret.position.y };
    }

    function krok(t, dt, prubeh) {
      if (!hotovo) return false;
      const plyne = KLID.matches ? 0 : 1;
      const dx = mysHladka.x + Math.sin(t * 0.42) * 0.22 * plyne, dy = mysHladka.y + Math.cos(t * 0.31) * 0.16 * plyne;
      svetla.forEach((l, i) => {
        l.position.set(mista[i][0] + dx * (3.4 + i * 0.5), mista[i][1] + dy * 2.6, mista[i][2]);
      });
      kamera.position.set(mysHladka.x * 0.5 * plyne, mysHladka.y * 0.24 * plyne, D);
      kamera.lookAt(0, 0, 0.3);
      portret.rotation.y = mysHladka.x * 0.1 * plyne;
      // jméno při odscrollování vyjede do provaziště
      odjezd = prubeh;
      for (const m of pismena) {
        const p = smoothstep(odjezd, 0.04 + m.userData.zpozdeni * 0.25, 0.75 + m.userData.zpozdeni * 0.25);
        m.position.y = p * p * 6;
      }
      portret.position.y = portret.userData.y - odjezd * 0.4;
      return true;
    }
    return { scena, kamera, svetla, jas: [3.2, 2.95, 3.2], pripravit, rozmer, krok, trvale: true };
  })();

  // 2) Točna: všechny role po obvodu bubnu
  sceny.role = (() => {
    const scena = new T.Scene();
    const kamera = new T.PerspectiveCamera(FOV, 1, 0.5, 90);
    const buben = new T.Group();
    scena.add(buben);
    const VYSKA = 3.35, MEZERA = 0.7, ODSTUP = 1.15, RIMSA = 1.75;
    let obvod = 0;
    const kusy = role.map((r) => {
      const k = Math.min(VYSKA / r.h, 4.3 / r.w);
      const w = r.w * k, h = r.h * k;
      const stred = obvod + w / 2 + MEZERA / 2;
      obvod += Math.max(w, 1.9) + MEZERA;
      return { ...r, w, h, stred };
    });
    const R = Math.max(obvod / (Math.PI * 2), 8);
    const celek = R * Math.PI * 2;

    const plast = new T.Mesh(new T.CylinderGeometry(R, R, 26, 220, 1, true), bilyPapir);
    plast.position.y = 9;
    plast.receiveShadow = true;
    const deska = new T.Mesh(new T.RingGeometry(R - 0.1, R + RIMSA, 220, 1), bilyPapir);
    deska.rotation.x = -Math.PI / 2;
    deska.receiveShadow = true;
    const celo = new T.Mesh(new T.CylinderGeometry(R + RIMSA, R + RIMSA, 8, 220, 1, true), bilyPapir);
    celo.position.y = -4;
    celo.receiveShadow = true;
    buben.add(plast, deska, celo);

    kusy.forEach((k) => {
      k.uhel = (k.stred / celek) * Math.PI * 2;
      const nosic = new T.Group();
      nosic.rotation.y = k.uhel;
      k.pant = postava(k.w, k.h);
      k.pant.position.z = R + ODSTUP;
      nosic.add(k.pant);
      buben.add(nosic);
      k.nosic = nosic;
    });

    let letopocty = [];
    async function pripravit() {
      const pismo = await fetch(soubor('fonts/cislice.json')).then((r) => r.json()).then((j) => new T.FontLoader().parse(j));
      const tvary = new Map();
      kusy.forEach((k) => {
        if (!tvary.has(k.rok)) {
          const g = new T.TextGeometry(String(k.rok), { font: pismo, size: 1, depth: 0.12, curveSegments: 8, bevelEnabled: false });
          g.computeBoundingBox();
          g.translate(-(g.boundingBox.min.x + g.boundingBox.max.x) / 2, 0, 0);
          g.userData.sirka = g.boundingBox.max.x - g.boundingBox.min.x;
          tvary.set(k.rok, g);
        }
        const g = tvary.get(k.rok);
        const m = new T.Mesh(g, bilyPapir);
        const s = Math.min((Math.max(k.w, 1.9) + MEZERA) * 0.84, 3.6) / g.userData.sirka;
        m.scale.set(s, s * 1.75, 1.6);
        m.position.set(0, 2.72, R - 0.02);
        m.castShadow = true;
        m.receiveShadow = true;
        k.nosic.add(m);
        letopocty.push(m);
      });
    }

    const mista = [[-7.5, 7.4, 11], [0.3, 8.8, 13], [7.5, 6.4, 11]];
    const svetla = rampa(scena, { mista: mista.map(([x, y, z]) => [x, y, z + R]), cilSvetla: [0, 1.4, R], uhel: 0.76, dosah: [5, 26], rozliseni: MOBIL ? 1024 : 2048 });
    let poloha = -1, vzdalenost = 11;

    function rozmer() {
      kamera.aspect = pomer;
      kamera.updateProjectionMatrix();
      vzdalenost = clamp(3.9 / (2 * TAN * pomer), 13.4, 20);
      poloha = -1;
    }
    function naIndex(f) {
      const i = clamp(Math.floor(f), 0, kusy.length - 1), j = Math.min(i + 1, kusy.length - 1);
      return lerp(kusy[i].uhel, kusy[j].uhel, f - i);
    }
    let cilova = 0;
    function krok(t, dt) {
      const klid = KLID.matches;
      const predchozi = poloha;
      if (poloha < 0 || klid) poloha = cilova;
      else {
        // skoky o víc než pár rolí přejedeme rychleji
        const rozdil = cilova - poloha;
        poloha = Math.abs(rozdil) < 0.0015 ? cilova : poloha + rozdil * (1 - Math.exp(-dt * 6.5));
      }
      buben.rotation.y = -naIndex(poloha);
      kusy.forEach((k, i) => {
        const d = Math.abs(i - poloha);
        k.nosic.visible = d < 6;
        if (d < 5) oblec(k.pant, k.src);
        const vztyk = 1 - smoothstep(d, 1.05, 2.1);
        vysun(k.pant, klid ? 1 : vztyk);
      });
      const px = klid ? 0 : mysHladka.x, py = klid ? 0 : mysHladka.y;
      const vyrez = 2 * (vzdalenost - ODSTUP) * TAN;
      const stred = pomer < 1 ? 1.25 : vyrez * 0.18;
      kamera.position.set(px * 1.1, stred + 0.95 + py * 0.35, R + vzdalenost);
      kamera.lookAt(0, stred, R);
      svetla.forEach((l, i) => l.position.set(mista[i][0] + px * 3, mista[i][1] + py * 1.6, R + mista[i][2]));
      return poloha !== predchozi;
    }
    return {
      scena, kamera, svetla, jas: [3.7, 3.2, 3.7], pripravit, rozmer, krok,
      nastav(f) { cilova = f; }, hned() { poloha = -1; },
      zasah(paprsek) {
        const i = Math.round(poloha), k = kusy[i];
        return k && paprsek.intersectObject(k.pant, true).length ? i : -1;
      },
    };
  })();

  // 3) Děkovačka: jeden herec, mnoho postav
  sceny.dekovacka = (() => {
    const scena = new T.Scene();
    const kamera = new T.PerspectiveCamera(FOV, 1, 0.5, 60);
    const zed = new T.Mesh(new T.PlaneGeometry(80, 40), bilyPapir);
    zed.receiveShadow = true;
    const podlaha = new T.Mesh(new T.PlaneGeometry(80, 24), bilyPapir);
    podlaha.rotation.x = -Math.PI / 2;
    podlaha.position.z = 12;
    podlaha.receiveShadow = true;
    scena.add(zed, podlaha);
    const mista = [[-8.5, 8.4, 14], [0.4, 9.6, 15.5], [8.5, 7.4, 14]];
    const svetla = rampa(scena, { mista, cilSvetla: [0, 1.6, 1.5], uhel: 0.98, dosah: [4, 34], rozliseni: MOBIL ? 1024 : 2048 });
    // Úzká obrazovka: soubor se postaví na dva schody nad sebe.
    const schody = [[1.75, 2.5], [3.5, 1.3]].map(([y, z]) => {
      const m = new T.Mesh(new T.BoxGeometry(80, y, z), bilyPapir);
      m.position.set(0, y / 2, z / 2);
      m.castShadow = m.receiveShadow = true;
      scena.add(m);
      return m;
    });
    const kusy = solisti.map((s) => {
      const pant = postava((s.w / s.h) * s.vyska, s.vyska);
      scena.add(pant);
      return { ...s, pant };
    });
    let uzka = null;
    function rozestav() {
      const u = pomer < 1;
      if (u === uzka) return;
      uzka = u;
      schody.forEach((m) => { m.visible = u; });
      kusy.forEach((k) => {
        const m = u ? k.uzce : k;
        k.pant.position.set(m.x, 0, m.z);
        k.pant.scale.setScalar(m.vyska / k.vyska);
        k.pata = m.y || 0;
      });
    }
    let D = 14, nastup = 0;
    function rozmer() {
      kamera.aspect = pomer;
      kamera.updateProjectionMatrix();
      rozestav();
      D = uzka ? clamp(6.7 / (2 * TAN * pomer), 19, 30) : clamp(13.6 / (2 * TAN * pomer), 14.5, 28);
    }
    function krok(t, dt, prubeh) {
      const klid = KLID.matches;
      kusy.forEach((k) => oblec(k.pant, k.src));
      const pred = nastup;
      nastup = klid ? 1 : clamp(prubeh, 0, 1);
      kusy.forEach((k, i) => {
        const z = (i / kusy.length) * 0.55;
        const p = smoothstep(nastup, z, z + 0.4);
        vysun(k.pant, p, k.pata);
      });
      const px = klid ? 0 : mysHladka.x, py = klid ? 0 : mysHladka.y;
      kamera.position.set(px * 1.2, 2.7 + py * 0.4, D);
      kamera.lookAt(0, uzka ? 3.3 : 2.0, 0);
      svetla.forEach((l, i) => l.position.set(mista[i][0] + px * 3, mista[i][1] + py * 1.6, mista[i][2]));
      return pred !== nastup;
    }
    return { scena, kamera, svetla, jas: [3.75, 3.2, 3.75], pripravit: async () => {}, rozmer, krok };
  })();

  // ---------- smyčka ----------
  let aktivni = null, posledni = performance.now(), snimek = 0, spinave = 3, pomale = 0;
  const pripravene = new Set();
  function prekresli() { spinave = 3; nastartuj(); }
  function nastartuj() { if (!snimek && !document.hidden) { posledni = performance.now(); snimek = requestAnimationFrame(smycka); } }

  function velikost() {
    // Výška podle největšího viewportu, aby se obraz na mobilu nehýbal s lištou prohlížeče.
    const r = platno.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height)); pomer = W / H;
    renderer.setPixelRatio(hustota);
    renderer.setSize(W, H, false);
    Object.values(sceny).forEach((s) => s.rozmer());
    prekresli();
  }

  function vyber() {
    for (const [jmeno, okno] of Object.entries(okna)) {
      if (!okno) continue;
      const r = okno.getBoundingClientRect();
      if (r.bottom > 2 && r.top < innerHeight - 2) return [jmeno, r];
    }
    return [null, null];
  }

  function smycka(ted) {
    snimek = 0;
    const dt = Math.min((ted - posledni) / 1000, 0.1);
    posledni = ted;
    const [jmeno, r] = vyber();
    aktivni = jmeno;
    platno.style.visibility = jmeno ? 'visible' : 'hidden';
    if (!jmeno) return; // nic z 3D není vidět, šetříme baterii
    const s = sceny[jmeno];
    if (!pripravene.has(jmeno)) return;
    const pohybMysi = mysHladka.distanceTo(mys) > 0.0015;
    mysHladka.lerp(mys, 1 - Math.exp(-dt * 4));
    const zmenaSvetel = prepoctiSvetla(dt);
    const prubeh = jmeno === 'uvod' ? clamp(-r.top / r.height, 0, 1) : clamp((innerHeight - r.top) / (Math.min(r.height, innerHeight) * 0.98), 0, 1);
    const pohyb = s.krok(ted / 1000, dt, prubeh);
    const plynule = s.trvale && !KLID.matches;
    if (plynule || pohyb || zmenaSvetel || pohybMysi || spinave > 0) {
      renderer.render(s.scena, s.kamera);
      if (spinave > 0) spinave--;
      // když zařízení nestíhá, ubereme rozlišení místo plynulosti
      if (dt > 0.03 && dt < 0.1) pomale++; else pomale = Math.max(0, pomale - 0.5);
      if (pomale > 24 && hustota > 1) { hustota = Math.max(1, hustota * 0.78); pomale = 0; velikost(); }
      nastartuj();
    }
  }

  async function priprav(jmeno) {
    if (pripravene.has(jmeno)) return;
    await sceny[jmeno].pripravit();
    pripravene.add(jmeno);
    sceny[jmeno].rozmer();
    prekresli();
  }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mys.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    nastartuj();
  }, { passive: true });
  addEventListener('scroll', nastartuj, { passive: true });
  document.addEventListener('visibilitychange', nastartuj);
  new ResizeObserver(velikost).observe(platno);
  KLID.addEventListener('change', prekresli);
  platno.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.remove('ma3d'); });
  platno.addEventListener('webglcontextrestored', () => { document.documentElement.classList.add('ma3d'); prekresli(); });

  velikost();
  // Reflektory se na začátku rozsvítí jeden po druhém.
  if (KLID.matches) uroven.fill(0.99);
  else { cil.fill(0); }
  priprav('uvod').then(() => {
    priPripravenosti?.();
    if (!KLID.matches) LAMPY.forEach((_, i) => setTimeout(() => { cil[i] = 1; nastartuj(); }, 150 + i * 520));
    priprav('role'); priprav('dekovacka');
  });

  const paprsek = new T.Raycaster();
  return {
    prekresli,
    rozsvit(stavy) { stavy.forEach((z, i) => { cil[i] = z ? 1 : 0; }); nastartuj(); },
    otocNa(f) { sceny.role.nastav(f); nastartuj(); },
    zasahRole(x, y) {
      paprsek.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / H) * 2), sceny.role.kamera);
      return sceny.role.zasah(paprsek);
    },
  };
}
