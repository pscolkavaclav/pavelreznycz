// 3D jeviště. Tma, lakovaná podlaha a světlo, které vede návštěvník:
//   uvod       – portrét osvětlený stopou taktovky
//   role       – jedna postava se v částicích proměňuje v druhou
//   dekovacka  – celý soubor, štych za kurzorem a karafiáty z publika
import * as T from '../vendor/three.js';

const KLID = matchMedia('(prefers-reduced-motion: reduce)');
const MOBIL = matchMedia('(pointer: coarse)').matches;
const FOV = 28;
const TAN = Math.tan((FOV / 2) * Math.PI / 180);
const soubor = (cesta) => new URL(`../${cesta}`, import.meta.url).href;
const { clamp, lerp, smoothstep } = T.MathUtils;
const PERLET = 'vec3(0.82, 0.85, 0.91)';
const KARAFIAT = 'vec3(0.62, 0.012, 0.035)';

const SUM = /* glsl */`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float sum2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;
// Světlo přičítané k obrazu tak, aby neztmavilo stránku pod průhledným plátnem.
const SVETLO = {
  transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation,
  blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
};

export function spustJeviste({ platno, okna, role, solisti, spodniHrana, priPripravenosti, naSvetlo, naRezim }) {
  const renderer = new T.WebGLRenderer({ canvas: platno, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NoToneMapping;
  renderer.setClearColor(0x000000, 0);

  let W = 1, H = 1, pomer = 1;
  let hustota = Math.min(devicePixelRatio || 1, MOBIL ? 1.75 : 2);
  const mys = new T.Vector2(), mysHladka = new T.Vector2();
  let mysNaposledy = -1e9;
  const paprsek = new T.Raycaster();
  const cas = { value: 0 };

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

  // Prach ve světle: společný pro všechny scény, svítí jen poblíž světla.
  function prach(pocet, rozsah, svetlo, dosah) {
    const p = new Float32Array(pocet * 3), n = new Float32Array(pocet);
    for (let i = 0; i < pocet; i++) {
      for (let j = 0; j < 3; j++) p[i * 3 + j] = rozsah[j][0] + Math.random() * (rozsah[j][1] - rozsah[j][0]);
      n[i] = Math.random();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('n', new T.BufferAttribute(n, 1));
    const body = new T.Points(g, new T.ShaderMaterial({
      ...SVETLO, uniforms: { cas, svetlo, dosah: { value: dosah }, px: { value: 1 } },
      vertexShader: /* glsl */`
        attribute float n; uniform float cas, dosah, px; uniform vec3 svetlo; varying float v;
        void main() {
          vec3 p = position;
          p.x += sin(cas * (0.1 + n * 0.16) + n * 40.0) * 0.4; p.y += sin(cas * (0.08 + n * 0.12) + n * 90.0) * 0.5;
          vec4 m = modelViewMatrix * vec4(p, 1.0);
          v = (0.25 + 0.75 * n) * exp(-dot((p - svetlo).xy, (p - svetlo).xy) / (dosah * dosah));
          gl_PointSize = px * (0.7 + n * n * 2.6) * 11.0 / -m.z; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */`
        varying float v;
        void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(${PERLET}, v * smoothstep(0.5, 0.1, d));
#include <colorspace_fragment>
        }`,
    }));
    body.frustumCulled = false;
    return body;
  }

  // ---------------------------------------------------------------- 1) úvod
  const uvod = (() => {
    const scena = new T.Scene(), kamera = new T.PerspectiveCamera(FOV, 1, 0.1, 60);
    const D = 11, N = 240;
    let sirkaV = 8, vyskaV = 5.5, vP = 5, hotovo = false;
    const svetla = [{ value: new T.Vector3(0, 0, 1.4) }, { value: new T.Vector3() }];
    const sila = { value: 0 }, vlna = { value: 0 };

    // --- čára světla ---
    const poz = new Float32Array(N * 2 * 3), smer = new Float32Array(N * 2 * 3), info = new Float32Array(N * 2 * 2), idx = [];
    for (let i = 0; i < N; i++) {
      info.set([i / (N - 1), -1, i / (N - 1), 1], i * 4);
      if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(poz, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('smer', new T.BufferAttribute(smer, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('info', new T.BufferAttribute(info, 2));
    g.setIndex(idx);
    const rozliseni = { value: new T.Vector2(1, 1) };
    const pas = (sirka, zare) => {
      const m = new T.Mesh(g, new T.ShaderMaterial({
        // záře se v ohybech nesmí sčítat sama se sebou, proto maximum místo součtu
        ...SVETLO, blendEquation: zare ? T.MaxEquation : T.AddEquation, side: T.DoubleSide, uniforms: { rozliseni, sirka: { value: sirka }, zare: { value: zare }, sila, vlna },
        vertexShader: /* glsl */`
          attribute vec3 smer; attribute vec2 info; uniform vec2 rozliseni; uniform float sirka, vlna; varying vec2 v; varying float p;
          void main() {
            vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(position + smer, 1.0);
            vec2 d = (b.xy / b.w - a.xy / a.w) * rozliseni; d = length(d) > 1e-5 ? normalize(d) : vec2(1, 0);
            float ohon = pow(1.0 - info.x, 1.3) * smoothstep(0.0, 0.012, info.x + 0.006), cela = pow(sin(3.14159 * info.x), 0.7);
            p = mix(ohon, cela, vlna); v = info;
            a.xy += vec2(-d.y, d.x) * info.y * sirka * (0.18 + 0.82 * p) / rozliseni * 2.0 * a.w;
            gl_Position = a;
          }`,
        fragmentShader: /* glsl */`
          uniform float zare, sila, vlna; varying vec2 v; varying float p;
          void main() {
            float d = abs(v.y), a = zare > 0.5 ? pow(1.0 - d, 5.0) * 0.17 : smoothstep(1.0, 0.45, d);
            float chlad = mix(smoothstep(0.05, 0.75, v.x), smoothstep(0.15, 0.5, abs(v.x - 0.5)), vlna);
            vec3 c = mix(vec3(1.0, 0.97, 0.94), ${KARAFIAT} * (zare > 0.5 ? 1.5 : 1.25), chlad);
            a *= sila * min(1.0, p * 1.5) * mix(smoothstep(0.0, zare > 0.5 ? 0.09 : 0.004, v.x), 1.0, vlna);
            gl_FragColor = zare > 0.5 ? vec4(c * a, 0.0) : vec4(c, a);
#include <colorspace_fragment>
          }`,
      }));
      m.frustumCulled = false; m.renderOrder = 3;
      return m;
    };
    const jadro = pas(2.6, 0), zare = pas(46, 1);
    const smitko = prach(MOBIL ? 90 : 220, [[-5, 5], [-3, 3], [-0.5, 2.4]], svetla[0], 1.5);
    smitko.renderOrder = 4;
    // jiskra na špičce taktovky
    const jiskra = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)), new T.ShaderMaterial({
      ...SVETLO, uniforms: { s0: svetla[0], sila, px: { value: 1 } },
      vertexShader: 'uniform vec3 s0; uniform float px; void main() { gl_PointSize = 120.0 * px; gl_Position = projectionMatrix * viewMatrix * vec4(s0, 1.0); }',
      fragmentShader: `uniform float sila; void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(1.0, 0.95, 0.91, sila * (smoothstep(0.05, 0.02, d) + 0.42 * pow(max(1.0 - d, 0.0), 3.2)));
#include <colorspace_fragment>
      }`,
    }));
    jiskra.frustumCulled = false; jiskra.renderOrder = 4;
    const portret = new T.Group();
    scena.add(portret, zare, jadro, smitko, jiskra);

    // --- tvary čáry: postava (obrys), hlas (vlna), takt (čtyřdobé gesto) ---
    let obrys = [];
    const takt = new T.CatmullRomCurve3([
      [0, 0.92], [0.05, 0.1], [0, -0.78], [-0.13, -0.42], [-0.5, -0.36], [-1, -0.55], [-0.78, -0.1], [-0.1, -0.22], [0.55, -0.34], [1.02, -0.5], [0.86, 0.05], [0.42, 0.5],
    ].map(([x, y], i) => new T.Vector3(x, y, [1.6, 1.6, 1.6, 1.6, 1.5, 0.5, -0.5, -0.5, -0.5, 0.2, 1.2, 1.6][i])), true, 'centripetal');
    const tmp = new T.Vector3();
    const tvary = {
      herec(s, t, o) {
        const u = (0.5 - 0.5 * Math.cos((t - s * 2.6) * 0.62)) * (obrys.length - 1);
        const i = Math.min(Math.floor(u), obrys.length - 2), f = u - i, a = obrys[i], b = obrys[i + 1];
        const z = 1.25, k = (D - z) / D; // před reliéfem, ale opticky přesně na obrysu
        o.set((portret.position.x + lerp(a[0], b[0], f) * vP * 1.03) * k, (portret.position.y + (lerp(a[1], b[1], f) + 0.012) * vP) * k, z);
      },
      zpevak(s, t, o) {
        const x = (0.5 - s) * 1.12, frazovani = 0.45 + 0.55 * Math.pow(Math.sin(t * 0.8) * 0.5 + 0.5, 1.4);
        const obal = Math.pow(Math.cos(x * 2.7), 2) * frazovani;
        const y = Math.sin(x * 34 - t * 7) * 0.5 + Math.sin(x * 57 + t * 5.2) * 0.26 + Math.sin(x * 13 - t * 2.4) * 0.45;
        o.set(x * sirkaV, portret.position.y - vP * 0.02 + y * obal * vP * 0.2, 1.45);
      },
      dirigent(s, t, o) {
        const doba = t * 0.95 - s * 1.5, d = Math.floor(doba), f = doba - d;
        const u = (d + f - Math.sin(f * Math.PI * 2) * 0.11) / 4;
        takt.getPoint(((u % 1) + 1) % 1, o);
        o.x *= Math.min(sirkaV * 0.42, vP * 0.72); o.y = o.y * vyskaV * 0.4 + vyskaV * 0.06;
      },
    };
    const vahy = { herec: 0, zpevak: 0, dirigent: 1, ruka: 0 };
    let rezim = 'dirigent', dalsiZmena = 9, historie = [], ruka = new T.Vector3(0, 0, 1.45), zacatek = -1;
    const POSLOUPNOST = ['dirigent', 'herec', 'zpevak'];
    const body = Array.from({ length: N }, () => new T.Vector3()), o = new T.Vector3();

    function cara(t, dt) {
      if (t > dalsiZmena && !KLID.matches) { nastavRezim(POSLOUPNOST[(POSLOUPNOST.indexOf(rezim) + 1) % 3], t, 9); }
      const vedeRuka = t - mysNaposledy < 1.6;
      const k = 1 - Math.exp(-dt * 3.2);
      for (const r of POSLOUPNOST) vahy[r] += ((r === rezim ? 1 : 0) - vahy[r]) * k;
      vahy.ruka += ((vedeRuka ? 1 : 0) - vahy.ruka) * (1 - Math.exp(-dt * (vedeRuka ? 7 : 2)));
      vlna.value = vahy.zpevak * (1 - vahy.ruka);
      // ruka: pružina za kurzorem po malých krocích, aby křivka zůstala hladká i při nižším počtu snímků
      const vy = 2 * (D - 1.45) * TAN, cx = mys.x * vy * pomer / 2, cy = mys.y * vy / 2;
      const kroky = Math.max(1, Math.round(dt * 150));
      for (let i = 0; i < kroky; i++) {
        ruka.x += (cx - ruka.x) * 0.075; ruka.y += (cy - ruka.y) * 0.075;
        historie.unshift(ruka.x, ruka.y);
      }
      historie.length = Math.min(historie.length, 2 * 170);
      const celkem = vahy.herec + vahy.zpevak + vahy.dirigent, delka = historie.length / 2;
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        o.set(0, 0, 0);
        for (const r of POSLOUPNOST) if (vahy[r] > 0.002) { tvary[r](s, t, tmp); o.addScaledVector(tmp, vahy[r] / celkem); }
        if (vahy.ruka > 0.002) {
          const h = s * (delka - 1), a = Math.floor(h), b = Math.min(a + 1, delka - 1), f = h - a;
          tmp.set(lerp(historie[a * 2], historie[b * 2], f), lerp(historie[a * 2 + 1], historie[b * 2 + 1], f), 1.45);
          o.lerp(tmp, vahy.ruka);
        }
        body[i].copy(o);
      }
      for (let i = 0; i < N; i++) {
        const a = body[i], b = body[Math.min(i + 1, N - 1)], c = body[Math.max(i - 1, 0)];
        tmp.copy(b).sub(c).normalize().multiplyScalar(0.01);
        for (let j = 0; j < 2; j++) { a.toArray(poz, (i * 2 + j) * 3); tmp.toArray(smer, (i * 2 + j) * 3); }
      }
      g.attributes.position.needsUpdate = g.attributes.smer.needsUpdate = true;
      const stred = Math.round((0.5 + 0.3 * Math.sin(t * 0.9)) * (N - 1));
      svetla[0].value.copy(body[2]).lerp(body[stred], vlna.value);
      svetla[1].value.copy(body[Math.round(N * 0.3)]);
    }
    function nastavRezim(r, t, vydrz) { rezim = r; dalsiZmena = t + vydrz; naRezim?.(r, vydrz); }

    async function pripravit() {
      const [foto, normala, hloubka, o] = await Promise.all([
        textura('img/portret.webp'), textura('img/portret-normal.webp', false), textura('img/portret-hloubka.webp', false),
        fetch(soubor('img/obrys.json')).then((r) => r.json()),
      ]);
      obrys = o;
      const seg = MOBIL ? 120 : 200;
      portret.add(new T.Mesh(new T.PlaneGeometry(1554 / 1500, 1, seg, seg), new T.ShaderMaterial({
        transparent: true,
        uniforms: { foto: { value: foto }, normala: { value: normala }, hloubka: { value: hloubka }, s0: svetla[0], s1: svetla[1], sila, jas: portretJas },
        vertexShader: /* glsl */`
          uniform sampler2D hloubka; varying vec2 u; varying vec3 w;
          void main() { u = uv; vec3 p = position; p.z += texture2D(hloubka, uv).r * 0.2; vec4 m = modelMatrix * vec4(p, 1.0); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`,
        fragmentShader: /* glsl */`
          uniform sampler2D foto, normala; uniform vec3 s0, s1; uniform float sila, jas; varying vec2 u; varying vec3 w;
          ${SUM}
          float bod(vec3 s, vec3 n) { vec3 d = s - w; float r = dot(d, d); return max(dot(n, d) / sqrt(r) * 0.85 + 0.15, 0.0) / (0.55 + r * 0.9); }
          void main() {
            vec4 c = texture2D(foto, u);
            if (c.a < 0.03) discard;
            vec3 n = texture2D(normala, u).xyz * 2.0 - 1.0; n = normalize(vec3(n.xy * 1.35, n.z));
            float sed = dot(c.rgb, vec3(0.3, 0.59, 0.11));
            vec3 a = mix(vec3(sed), c.rgb, 0.2);
            // tlumená fotografie a teplé světlo taktovky
            vec3 l = vec3(0.36, 0.385, 0.44) * jas * mix(0.5, 1.0, smoothstep(0.3, 0.62, u.y)) + vec3(1.0, 0.93, 0.88) * (bod(s0, n) * 1.9 + bod(s1, n) * 0.5) * sila;
            vec3 v = a * l;
            float kraj = smoothstep(0.0, 0.2, u.y) * smoothstep(0.0, 0.07, u.x) * smoothstep(1.0, 0.93, u.x);
            v = mix(vec3(0.0033, 0.0040, 0.0060), v, kraj);
            gl_FragColor = vec4(v, c.a * smoothstep(0.0, 0.05, kraj));
#include <colorspace_fragment>
            gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 200.0;
          }`,
      })));
      hotovo = true;
      rozmer();
    }
    const portretJas = { value: 0 };

    function rozmer() {
      kamera.aspect = pomer; kamera.updateProjectionMatrix();
      vyskaV = 2 * D * TAN; sirkaV = vyskaV * pomer;
      const spodek = clamp(1 - spodniHrana() / H, 0, 0.35);
      const naSirku = pomer > 1.05;
      vP = naSirku ? Math.min(vyskaV * (1 - spodek) * 0.93, sirkaV * 0.6) : Math.min(vyskaV * (0.93 - spodek) * 0.62, sirkaV * 1.3);
      portret.scale.set(vP, vP, vP);
      portret.position.set(0, -vyskaV / 2 + vyskaV * spodek + vP / 2 - 0.02, 0);
      const dpr = renderer.getPixelRatio();
      rozliseni.value.set(W, H);
      smitko.material.uniforms.px.value = jiskra.material.uniforms.px.value = dpr;
    }

    function krok(t, dt, prubeh) {
      if (!hotovo) return false;
      if (zacatek < 0) { zacatek = t; dalsiZmena = t + 9; naRezim?.(rezim, 9); }
      const klid = KLID.matches, od = klid ? 9 : t - zacatek, zhasni = 1 - smoothstep(prubeh, 0.1, 0.85);
      sila.value = smoothstep(od, 0.1, 0.9) * zhasni;
      portretJas.value = smoothstep(od, 0.7, 2.6) * zhasni;
      cara(klid ? 1.2 : t, dt);
      const px = klid ? 0 : mysHladka.x, py = klid ? 0 : mysHladka.y;
      kamera.position.set(px * 0.45, py * 0.2, D - prubeh * 2.2);
      kamera.lookAt(0, 0, 0.2);
      portret.rotation.y = px * 0.09;
      o.copy(svetla[0].value).project(kamera);
      naSvetlo?.((o.x * 0.5 + 0.5) * W, (0.5 - o.y * 0.5) * H, sila.value);
      return true;
    }
    return { scena, kamera, pripravit, rozmer, krok, rezim: (r) => nastavRezim(r, cas.value, 16) };
  })();

  // ---------------------------------------------------------------- postavy
  const plocha = new T.PlaneGeometry(1, 1, 1, 26);
  plocha.translate(0, 0.5, 0);
  // Postava ví, kde na ni svítí štych, umí se rozpadnout, uklonit a odrazit v podlaze.
  function postava(sirka, vyska, spolecne) {
    const u = {
      mapa: { value: null }, rozmer: { value: new T.Vector2(sirka, vyska) }, rozpad: { value: 0 }, obracene: { value: 0 },
      uklon: { value: 0 }, zaklad: { value: 0.2 }, pata: { value: 0 }, ...spolecne,
    };
    const material = (zrcadlo) => new T.ShaderMaterial({
      transparent: true, side: T.DoubleSide, depthWrite: !zrcadlo, uniforms: { ...u, zrcadlo: { value: zrcadlo } },
      vertexShader: /* glsl */`
        uniform vec2 rozmer; uniform float uklon; varying vec2 u; varying vec3 w;
        void main() {
          u = uv; vec3 p = vec3(position.xy * rozmer, 0.0);
          float pas = rozmer.y * 0.4, d = max(p.y - pas, 0.0), a = uklon * smoothstep(0.0, 0.5, d / rozmer.y);
          if (d > 0.0) { p.y = pas + d * cos(a); p.z = d * sin(a); }
          vec4 m = modelMatrix * vec4(p, 1.0); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D mapa; uniform vec3 stych; uniform float rozpad, obracene, zaklad, zrcadlo, sila, pata; uniform vec2 rozmer;
        varying vec2 u; varying vec3 w;
        ${SUM}
        void main() {
          vec4 c = texture2D(mapa, u);
          if (c.a < 0.03) discard;
          float y = abs(w.y - pata);
          vec2 q = u * rozmer;
          float z = sum2(q * 5.0) * 0.55 + sum2(q * 17.0) * 0.3 + hash(floor(q * 90.0)) * 0.15;
          float hrana = 0.0;
          if (rozpad > 0.0) { float r = z * 0.9 + 0.05 - rozpad; if (r < 0.0) discard; hrana = smoothstep(0.07, 0.0, r); }
          vec2 d = vec2(w.x, w.y < 0.0 ? -w.y : w.y) - stych.xy;
          float s = exp(-dot(d * vec2(1.0, 0.72), d * vec2(1.0, 0.72)) / (stych.z * stych.z)) * sila;
          vec3 v = c.rgb * (zaklad * vec3(0.72, 0.82, 1.05) + s * vec3(1.06, 1.0, 0.95));
          v += hrana * vec3(1.0, 0.86, 0.8) * 0.9 * (zaklad + s);
          float a = c.a;
          if (zrcadlo > 0.5) { a *= 0.34 * exp(-y * 1.25) * (0.86 + 0.14 * sum2(vec2(w.x * 3.0, y * 46.0))); }
          gl_FragColor = vec4(v, a);
#include <colorspace_fragment>
        }`,
    });
    const lic = new T.Mesh(plocha, material(0)), odraz = new T.Mesh(plocha, material(1));
    odraz.scale.y = -1;
    lic.frustumCulled = odraz.frustumCulled = false;
    lic.visible = odraz.visible = false;
    const celek = new T.Group();
    celek.add(odraz, lic);
    return { celek, lic, odraz, u, ukaz(z) { lic.visible = z; odraz.visible = z && !celek.userData.bezOdrazu; } };
  }

  // Kužel štychu a jeho stopa na lakované podlaze
  function stych(spolecne, zdroj) {
    const spolecny = { ...spolecne, cas, zdroj: { value: zdroj }, kuzel: { value: 1 } };
    const kuzel = new T.Mesh(new T.PlaneGeometry(40, 12), new T.ShaderMaterial({
      ...SVETLO, depthTest: false, uniforms: spolecny,
      vertexShader: 'varying vec3 w; void main() { vec4 m = modelMatrix * vec4(position, 1.0); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
      fragmentShader: /* glsl */`
        uniform vec3 stych, zdroj; uniform float sila, cas; varying vec3 w; ${SUM}
        void main() {
          float k = clamp(w.y / zdroj.y, 0.0, 1.0), stred = mix(stych.x, zdroj.x, k), sire = mix(stych.z * 1.05, 0.1, k);
          float d = abs(w.x - stred) / sire;
          float a = smoothstep(1.0, 0.72, d) * (0.65 + 0.35 * d) * mix(0.012, 0.13, pow(k, 1.7)) * smoothstep(0.0, 0.5, w.y);
          a *= 0.75 + 0.4 * sum2(vec2(w.x * 0.8 + cas * 0.12, w.y * 0.7 - cas * 0.07));
          gl_FragColor = vec4(${PERLET}, a * sila + (hash(gl_FragCoord.xy) - 0.5) / 255.0);
#include <colorspace_fragment>
        }`,
    }));
    kuzel.position.set(0, 6, -0.6);
    kuzel.renderOrder = -2;
    const stopa = new T.Mesh(new T.PlaneGeometry(40, 14), new T.ShaderMaterial({
      ...SVETLO, depthTest: false, uniforms: spolecny,
      vertexShader: 'varying vec3 w; void main() { vec4 m = modelMatrix * vec4(position, 1.0); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
      fragmentShader: /* glsl */`
        uniform vec3 stych; uniform float sila, kuzel; varying vec3 w; ${SUM}
        void main() {
          vec2 d = vec2((w.x - stych.x) / (stych.z * 1.25), (w.z - kuzel) / 1.5); float r = length(d);
          float a = smoothstep(1.0, 0.86, r) * 0.085 + exp(-r * r * 0.8) * 0.045;
          gl_FragColor = vec4(${PERLET}, a * sila + (hash(gl_FragCoord.xy) - 0.5) / 255.0);
#include <colorspace_fragment>
        }`,
    }));
    stopa.rotation.x = -Math.PI / 2;
    stopa.position.set(0, 0, 4);
    stopa.renderOrder = -1;
    return { kuzel, stopa, u: spolecny };
  }

  // ---------------------------------------------------------------- 2) role
  const scenaRole = (() => {
    const scena = new T.Scene(), kamera = new T.PerspectiveCamera(FOV, 1, 0.5, 90);
    const POCET = MOBIL ? 16000 : 42000, VYSKA = 3.5;
    const spolecne = { stych: { value: new T.Vector3(0, 1.7, 1.9) }, sila: { value: 1 } };
    const svetlo = stych(spolecne, new T.Vector3(0, 9, 0));
    const a = postava(1, 1, spolecne), b = postava(1, 1, spolecne);
    b.u.obracene.value = 1;
    b.lic.renderOrder = 1; b.lic.material.depthTest = false; // nová fotka se vždy kreslí přes starou
    const smitko = prach(MOBIL ? 60 : 160, [[-3, 3], [0, 6], [-1, 2]], spolecne.stych, 2.1);
    scena.add(svetlo.kuzel, svetlo.stopa, a.celek, b.celek, smitko);

    // --- letopočet jako počítadlo za postavou ---
    const letopocet = new T.Group(), sloupce = [];
    const rolovani = [0, 0, 0, 0];
    scena.add(letopocet);
    letopocet.position.z = -1.4;

    // --- částice ---
    const g = new T.BufferGeometry();
    const atr = {};
    for (const [j, n, C] of [['position', 3, Float32Array], ['z0', 2, Float32Array], ['do1', 2, Float32Array], ['b0', 3, Uint8Array], ['b1', 3, Uint8Array], ['n', 2, Float32Array]]) {
      atr[j] = new T.BufferAttribute(new C(POCET * n), n, C === Uint8Array);
      g.setAttribute(j, atr[j]);
    }
    for (let i = 0; i < POCET * 2; i++) atr.n.array[i] = Math.random();
    const uc = { f: { value: 0 }, px: { value: 1 }, ...spolecne, vyska: { value: VYSKA } };
    const castice = (zrcadlo) => {
      const p = new T.Points(g, new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...uc, zrcadlo: { value: zrcadlo } },
        vertexShader: /* glsl */`
          attribute vec2 z0, do1, n; attribute vec3 b0, b1; uniform float f, px, vyska; varying vec3 c; varying float al, y;
          void main() {
            float zp = 0.26 * n.x + 0.24 * (1.0 - z0.y / vyska), e = clamp((f - 0.06 - zp) / 0.44, 0.0, 1.0);
            float m = e * e * (3.0 - 2.0 * e), let_ = sin(3.14159 * e);
            // převlek v otočce: částice obletí svislou osu a dosednou na novou postavu
            vec2 p = mix(z0, do1, m); float uh = 6.28318 * m * (1.0 + step(0.8, n.y)), r = 1.0 + let_ * (0.35 + n.x * 1.1);
            vec3 q = vec3(cos(uh) * p.x * r + let_ * (n.y - 0.5) * 0.9, p.y + let_ * (n.x - 0.4) * 0.8, sin(uh) * (p.x * r + let_ * 0.6));
            q.y = abs(q.y);
            vec4 mv = modelViewMatrix * vec4(q, 1.0);
            c = mix(pow(b0, vec3(2.2)), pow(b1, vec3(2.2)), m) * (1.0 + let_ * 0.9);
            al = smoothstep(0.0, 0.05, e) * (1.0 - smoothstep(0.95, 1.0, e) * step(0.93, f)); al = max(al, step(0.001, e) * 0.9 * (1.0 - smoothstep(0.9, 1.0, f)));
            y = q.y;
            gl_PointSize = px * (1.0 - 0.45 * let_ * n.y) / -mv.z; gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */`
          uniform float zrcadlo; varying vec3 c; varying float al, y;
          void main() {
            float d = length(gl_PointCoord - 0.5); if (d > 0.5 || al < 0.01) discard;
            gl_FragColor = vec4(c, al * (zrcadlo > 0.5 ? 0.3 * exp(-y * 1.25) : 1.0));
#include <colorspace_fragment>
          }`,
      }));
      p.frustumCulled = false; p.visible = false; p.renderOrder = 2;
      p.scale.y = zrcadlo ? -1 : 1;
      p.position.z = 0.02;
      return p;
    };
    const roj = [castice(0), castice(1)];
    scena.add(...roj);

    const kusy = role.map((r) => { const k = Math.min(VYSKA / r.h, 4.1 / r.w); return { ...r, vw: r.w * k, vh: r.h * k }; });
    // Vzorky neprůhledných bodů řazené po řádcích: hlava přejde v hlavu, boty v boty.
    const platnicko = document.createElement('canvas'), ctx = platnicko.getContext('2d', { willReadFrequently: true });
    function nacti(i) {
      const k = kusy[i];
      k.slib ??= nacitac.loadAsync(soubor(k.src)).then((t) => {
        t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
        renderer.initTexture(t); // nahrát hned, ať se obraz při výměně nezasekne
        k.textura = t;
      }).catch(() => { k.pokus = performance.now() + 3000; k.slib = null; });
      return k.slib;
    }
    // V paměti zůstává jen okolí aktuální role, zbytek čeká stažený v mezipaměti prohlížeče.
    function okoli() {
      for (const d of [0, 1, -1, 2, -2, 3, -3, 4]) if (kusy[cil + d]) nacti(cil + d);
      kusy.forEach((k, j) => { if (k.textura && Math.abs(j - cil) > 7 && j !== ukazana && j !== na) { k.textura.dispose(); k.textura = k.slib = k.vzorky = null; } });
    }
    let stazeno = false;
    async function stahni() {
      stazeno = true;
      for (const k of kusy) await fetch(soubor(k.src), { priority: 'low' }).then((r) => r.blob()).catch(() => {});
    }
    function navzorkuj(k) {
      if (!k.vzorky) {
        const v = MOBIL ? 150 : 230, s = Math.max(2, Math.round(v * k.vw / k.vh));
        platnicko.width = s; platnicko.height = v;
        ctx.drawImage(k.textura.image, 0, 0, s, v);
        const d = ctx.getImageData(0, 0, s, v).data, plne = [];
        for (let j = 0; j < s * v; j++) if (d[j * 4 + 3] > 130) plne.push(j);
        const p = new Float32Array(POCET * 2), c = new Uint8Array(POCET * 3);
        for (let j = 0; j < POCET; j++) {
          const q = plne[Math.floor((j / POCET) * plne.length)];
          p[j * 2] = (((q % s) + Math.random()) / s - 0.5) * k.vw;
          p[j * 2 + 1] = (1 - (Math.floor(q / s) + Math.random()) / v) * k.vh;
          c[j * 3] = d[q * 4]; c[j * 3 + 1] = d[q * 4 + 1]; c[j * 3 + 2] = d[q * 4 + 2];
        }
        k.vzorky = { p, c };
      }
      return k.vzorky;
    }
    function oblec(p, k) {
      p.u.mapa.value = k.textura;
      p.u.rozmer.value.set(k.vw, k.vh);
    }

    let ukazana = -1, cil = 0, na = -1, f = 0, vCasticich = false, chciCastice = false;
    // Natočení postavy na točně: řídí ho posun stránky, v klidu se srovná čelem.
    let sklon = 0, sklonKdy = 0, smer = 1;
    const OTOCENI = 0.95;
    function spust() {
      if (na >= 0 || cil === ukazana) return;
      const i = cil, k = kusy[i];
      if (!k.textura) { if (!(k.pokus > performance.now())) nacti(i)?.then(prekresli); return; }
      if (ukazana < 0 || KLID.matches) {
        oblec(a, k); a.ukaz(true); b.ukaz(false); ukazana = i;
      } else {
        const z = kusy[ukazana];
        vCasticich = chciCastice; chciCastice = false;
        if (vCasticich) {
          const v0 = navzorkuj(z), v1 = navzorkuj(k);
          atr.z0.array.set(v0.p); atr.b0.array.set(v0.c); atr.do1.array.set(v1.p); atr.b1.array.set(v1.c);
          for (const j of ['z0', 'b0', 'do1', 'b1']) atr[j].needsUpdate = true;
        }
        smer = Math.sign(i - ukazana);
        oblec(b, k); na = i; f = 0;
        b.celek.rotation.y = vCasticich ? 0 : -smer * 0.5 * OTOCENI;
      }
      prekresli();
    }

    async function pripravit() {
      const pismo = new T.FontLoader().parse(await fetch(soubor('fonts/cislice.json')).then((r) => r.json()));
      const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: spolecne,
        vertexShader: 'varying vec3 w; void main() { vec4 m = modelMatrix * vec4(position, 1.0); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
        fragmentShader: /* glsl */`
          uniform vec3 stych; uniform float sila; varying vec3 w;
          void main() {
            float a = smoothstep(0.2, 0.7, w.y) * smoothstep(4.6, 4.0, w.y); float d = (w.x - stych.x) / 3.4;
            gl_FragColor = vec4(${PERLET}, a * (0.05 + 0.2 * exp(-d * d)) * sila);
#include <colorspace_fragment>
          }`,
      });
      const tvary = [...'0123456789'].map((z) => { const t = new T.ShapeGeometry(pismo.generateShapes(z, 1), 8); t.computeBoundingBox(); const q = t.boundingBox; t.translate(-(q.min.x + q.max.x) / 2, 0, 0); return t; });
      for (let i = 0; i < 4; i++) {
        const s = new T.Group();
        s.cislice = tvary.map((t) => { const m = new T.Mesh(t, mat); s.add(m); return m; });
        letopocet.add(s); sloupce.push(s);
      }
      await nacti(cil);
      spust();
    }
    function rozmer() {
      kamera.aspect = pomer; kamera.updateProjectionMatrix();
      vzdalenost = clamp(3.9 / (2 * TAN * pomer), 13.2, 19);
      uc.px.value = (H * renderer.getPixelRatio() / (2 * TAN)) * (VYSKA / (MOBIL ? 150 : 230)) * 1.25;
      smitko.material.uniforms.px.value = renderer.getPixelRatio();
    }
    let vzdalenost = 13;
    function krok(t, dt) {
      const klid = KLID.matches;
      if (na >= 0) {
        if (vCasticich) {
          f = Math.min(1, f + dt / (cil === na ? 1.15 : 0.4));
          a.u.rozpad.value = smoothstep(f, 0, 0.42) * 1.05;
          b.u.rozpad.value = (1 - smoothstep(f, 0.6, 0.97)) * 1.05;
          a.ukaz(f < 0.42); b.ukaz(f > 0.6);
          uc.f.value = f;
        } else {
          // při posouvání se jedna fotka rovnou propadá do druhé, pořád je vidět člověk
          f = Math.min(1, f + dt / (cil === na ? 0.42 : 0.2));
          a.u.rozpad.value = smoothstep(f, 0.12, 0.95) * 1.05;
          b.u.rozpad.value = (1 - smoothstep(f, 0, 0.8)) * 1.05;
          a.ukaz(true); b.ukaz(true);
        }
        if (f >= 1) { a.celek.rotation.y = b.celek.rotation.y; oblec(a, kusy[na]); a.u.rozpad.value = 0; a.ukaz(true); b.ukaz(false); ukazana = na; na = -1; }
      }
      roj.forEach((r) => { r.visible = na >= 0 && vCasticich; });
      if (!stazeno) stahni();
      spust();
      const px = klid ? 0 : mysHladka.x, py = klid ? 0 : mysHladka.y;
      const rok = String(kusy[cil].rok);
      let toci = false;
      sloupce.forEach((s, i) => {
        const c = +rok[i], r = klid ? c : rolovani[i] + (c - rolovani[i]) * (1 - Math.exp(-dt * (5.5 - i * 0.6)));
        rolovani[i] = Math.abs(r - c) < 0.002 ? c : r;
        if (rolovani[i] !== c) toci = true;
        const v = pomer < 1 ? 3.6 : 5.2, sirka = (pomer < 1 ? 0.92 : 1.75);
        s.position.set((i - 1.5) * sirka, 0.55, 0);
        s.cislice.forEach((m, n) => { const d = n - rolovani[i]; m.visible = Math.abs(d) < 1; m.position.y = -d * v * 0.95; m.scale.set(v * (pomer < 1 ? 1 : 1.25), v, 1); });
      });
      const uzka = pomer < 1, vyrez = 2 * vzdalenost * TAN, stred = uzka ? vyrez * 0.09 : vyrez * 0.17;
      kamera.position.set(px * 0.9, stred + 0.35 + py * 0.25, vzdalenost);
      kamera.lookAt(0, stred, 0);
      const cilSklon = klid ? 0 : px * 0.3 + (t - sklonKdy < 0.3 ? sklon * OTOCENI : 0), k = 1 - Math.exp(-dt * 7);
      const meni = na >= 0 && !vCasticich;
      a.celek.rotation.y += ((meni ? px * 0.3 + smer * 0.5 * OTOCENI : cilSklon) - a.celek.rotation.y) * (klid ? 1 : k);
      b.celek.rotation.y += (cilSklon - b.celek.rotation.y) * (klid ? 1 : k);
      spolecne.stych.value.set(px * 0.35, 1.7, 1.95);
      svetlo.u.zdroj.value.x = px * -1.6;
      return na >= 0 || toci;
    }
    return { scena, kamera, pripravit, rozmer, krok, nastav(i, castice) { if (i !== cil) { cil = i; chciCastice = !!castice; okoli(); spust(); } }, natoc(v) { sklon = v; sklonKdy = cas.value; } };
  })();

  // ---------------------------------------------------------------- karafiát
  function karafiat() {
    const p = [], c = [], idx = [];
    const tmava = new T.Color(0x3a0008), svetla = new T.Color(0x9c0a1e), okraj = new T.Color(0xd8324a), k = new T.Color();
    const vrchol = (x, y, z, b) => { p.push(x, y, z); c.push(b.r, b.g, b.b); return p.length / 3 - 1; };
    for (const [pocet, r, sklon, posun] of [[8, 0.46, 1.5, 0], [9, 0.47, 1.22, 0.35], [8, 0.46, 0.98, 0.1], [8, 0.44, 0.74, 0.6], [7, 0.43, 0.5, 0.2], [6, 0.41, 0.28, 0.5], [4, 0.4, 0.1, 0.9]]) {
      for (let i = 0; i < pocet; i++) {
        const uh = (i / pocet) * Math.PI * 2 + posun, U = 7, V = 4, zaklad = p.length / 3;
        for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) {
          const q = v / (V - 1), s = u / (U - 1) * 2 - 1, zub = v === V - 1 ? (u % 2 ? 0.07 : -0.05) : 0;
          const rr = r * q * (1 + zub - s * s * 0.12), sk = sklon + q * 0.28 + (u % 2 ? 0.1 : -0.1) * q, a = uh + s * 0.72 * Math.pow(q, 0.3);
          vrchol(Math.cos(a) * Math.sin(sk) * rr, 0.06 + Math.cos(sk) * rr, Math.sin(a) * Math.sin(sk) * rr, k.copy(tmava).lerp(svetla, q).lerp(okraj, v === V - 1 ? 0.35 : 0));
          if (v && u) { const n = zaklad + v * U + u; idx.push(n, n - 1, n - U, n - 1, n - U - 1, n - U); }
        }
      }
    }
    const trubka = (body, barva) => {
      const z = p.length / 3;
      body.forEach(([y, r, x]) => { for (let i = 0; i < 6; i++) vrchol(x + Math.cos(i * 1.0472) * r, y, Math.sin(i * 1.0472) * r, barva); });
      for (let j = 0; j < body.length - 1; j++) for (let i = 0; i < 6; i++) { const a = z + j * 6 + i, b = z + j * 6 + (i + 1) % 6; idx.push(a, b, a + 6, b, b + 6, a + 6); }
    };
    const zelena = new T.Color(0x2c4a35);
    trubka([[0.14, 0.13, 0], [-0.08, 0.1, 0], [-0.17, 0.03, 0]], zelena);
    trubka([[-0.12, 0.024, 0], [-0.7, 0.022, 0.03], [-1.35, 0.022, -0.03]], zelena);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ---------------------------------------------------------------- 3) děkovačka
  const dekovacka = (() => {
    const scena = new T.Scene(), kamera = new T.PerspectiveCamera(FOV, 1, 0.5, 60);
    const spolecne = { stych: { value: new T.Vector3(0, 1.6, 1.6) }, sila: { value: 0 } };
    const svetlo = stych(spolecne, new T.Vector3(0, 10.5, 0));
    svetlo.u.kuzel.value = 2.2;
    const smitko = prach(MOBIL ? 70 : 200, [[-7, 7], [0, 6], [0, 5]], spolecne.stych, 2.2);
    scena.add(svetlo.kuzel, svetlo.stopa, smitko);
    const schodMat = new T.ShaderMaterial({
      uniforms: spolecne,
      vertexShader: 'varying vec3 w; varying vec2 u; void main() { u = uv; vec4 m = modelMatrix * vec4(position, 1.0); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
      fragmentShader: /* glsl */`
        uniform vec3 stych; uniform float sila; varying vec3 w; varying vec2 u; ${SUM}
        void main() {
          vec2 d = (w.xy - stych.xy) / (stych.z * 1.3); float s = exp(-dot(d, d)) * sila, hrana = smoothstep(0.985, 0.992, u.y);
          gl_FragColor = vec4(${PERLET} * (0.006 + s * 0.022 + hrana * (0.05 + s * 0.5)) + (hash(gl_FragCoord.xy) - 0.5) / 900.0, 1.0);
#include <colorspace_fragment>
        }`,
    });
    const schody = [[1.75, 2.5], [3.5, 1.3]].map(([y, z]) => {
      const m = new T.Mesh(new T.PlaneGeometry(80, y), schodMat);
      m.position.set(0, y / 2, z);
      m.renderOrder = -1;
      scena.add(m);
      return m;
    });
    const kusy = solisti.map((s, i) => {
      const p = postava((s.w / s.h) * s.vyska, s.vyska, spolecne);
      p.u.zaklad.value = 0;
      scena.add(p.celek);
      return { ...s, p, uklona: -1, i };
    });

    // květiny
    const MAX = 60, tvar = karafiat();
    const matKvet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide });
    const matOdraz = matKvet.clone();
    matOdraz.transparent = true; matOdraz.opacity = 0.2; matOdraz.depthWrite = false;
    const kvety = new T.InstancedMesh(tvar, matKvet, MAX), odrazy = new T.InstancedMesh(tvar, matOdraz, MAX);
    odrazy.instanceMatrix = kvety.instanceMatrix;
    odrazy.scale.y = -1;
    kvety.count = odrazy.count = 0;
    kvety.frustumCulled = odrazy.frustumCulled = false;
    const bodove = new T.PointLight(0xfff1e6, 34, 0, 1.6);
    scena.add(kvety, odrazy, bodove, new T.HemisphereLight(0xbfcbe6, 0x20242e, 1.1));
    const let_ = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pv = new T.Vector3(), mer = new T.Vector3();
    let porad = 0;

    let uzka = null, D = 14, svit = 0, uklonili = false;
    function rozestav() {
      const u = pomer < 1;
      if (u === uzka) return;
      uzka = u;
      schody.forEach((m) => { m.visible = u; });
      kusy.forEach((k) => {
        const m = u ? k.uzce : k;
        k.misto = { x: m.x, y: m.y || 0, z: m.z };
        k.p.celek.scale.setScalar(m.vyska / k.vyska);
        k.p.celek.userData.bezOdrazu = (m.y || 0) > 0;
        k.p.u.pata.value = m.y || 0;
        k.vm = m.vyska;
      });
    }
    async function pripravit() {
      rozestav();
      await Promise.all(kusy.map(async (k) => { k.p.u.mapa.value = await textura(k.src); k.p.ukaz(true); }));
    }
    function rozmer() {
      kamera.aspect = pomer; kamera.updateProjectionMatrix();
      rozestav();
      D = uzka ? clamp(6.7 / (2 * TAN * pomer), 19, 30) : clamp(13.4 / (2 * TAN * pomer), 14.5, 28);
      smitko.material.uniforms.px.value = renderer.getPixelRatio();
    }
    function hod(x, y, t = cas.value) {
      paprsek.setFromCamera(new T.Vector2(x, y), kamera);
      const r = paprsek.ray, cilZ = uzka ? 5.6 + Math.random() * 1.2 : 4.1 + Math.random() * 1.6;
      let s = r.direction.y < -0.02 ? -r.origin.y / r.direction.y : 1e9;
      let bod = r.at(s, new T.Vector3());
      if (bod.z < cilZ - 0.6 || s > 90) { bod = r.at((cilZ - r.origin.z) / r.direction.z, new T.Vector3()); bod.y = 0; }
      bod.y = 0.1; bod.x += (Math.random() - 0.5) * 0.5;
      const z = new T.Vector3(kamera.position.x + x * 1.6, 0.6, D - 3), T0 = 1.05 + Math.random() * 0.2, G = 8.5;
      const v = bod.clone().sub(z).divideScalar(T0); v.y += 0.5 * G * T0;
      const n = porad++ % MAX;
      let_[n] = { od: t, T0, G, z, v, rot: [Math.random() * 6, Math.random() * 6], ot: [6 + Math.random() * 6, (Math.random() - 0.5) * 8], leh: Math.random() * 6.28, bod, dopad: false };
      kvety.count = odrazy.count = Math.min(porad, MAX);
      nastartuj();
    }
    function krokKvetin(t) {
      let leti = false;
      let_.forEach((k, n) => {
        const d = t - k.od;
        if (k.klid) return;
        leti = true;
        const s = Math.min(d, k.T0);
        pv.copy(k.z).addScaledVector(k.v, s); pv.y -= 0.5 * k.G * s * s;
        const po = Math.max(0, d - k.T0), skok = po < 0.45 ? Math.abs(Math.sin(po / 0.45 * Math.PI)) * 0.16 * (1 - po / 0.45) : 0;
        pv.y = Math.max(pv.y, 0.1) + skok;
        if (po > 0) pv.addScaledVector(k.v.clone().setY(0), 0.05 * (1 - Math.exp(-po * 6)));
        // po dopadu dolehne na bok
        const u = smoothstep(po, 0, 0.4);
        e.set(lerp(k.rot[0] + k.ot[0] * s, Math.PI / 2 - 0.16 + Math.PI * 2 * Math.round((k.rot[0] + k.ot[0] * k.T0 - Math.PI / 2) / (Math.PI * 2)), u), k.leh, lerp(k.rot[1] + k.ot[1] * s, 0, u), 'YXZ');
        m4.compose(pv, q.setFromEuler(e), mer.setScalar(uzka ? 0.52 : 0.46));
        kvety.setMatrixAt(n, m4);
        if (po > 0 && !k.dopad) {
          k.dopad = true;
          const blizko = kusy.filter((x) => x.misto.y === 0).sort((x, y) => Math.abs(x.misto.x - pv.x) - Math.abs(y.misto.x - pv.x))[0];
          if (blizko && t - blizko.uklona > 2) blizko.uklona = t + 0.1;
        }
        if (po > 0.6) k.klid = true;
      });
      if (leti) kvety.instanceMatrix.needsUpdate = true;
      return leti;
    }
    function krok(t, dt, prubeh) {
      const klid = KLID.matches;
      svit = klid ? 1 : clamp((prubeh - 0.3) / 0.6, 0, 1);
      if (svit > 0.97 && !uklonili) { uklonili = true; if (!klid) kusy.forEach((k, i) => { k.uklona = t + 0.4 + Math.abs(k.misto.x) * 0.09 + (k.i % 3) * 0.05; }); }
      if (svit < 0.2) uklonili = false;
      const px = klid ? 0 : mysHladka.x, py = klid ? 0 : mysHladka.y;
      kamera.position.set(px * 1.1, 2.6 + py * 0.35, D);
      kamera.lookAt(0, uzka ? 3.2 : 1.75, 0);
      kamera.updateMatrixWorld();
      // štych: za kurzorem, jinak sám přejíždí po souboru
      const s = spolecne.stych.value, vede = t - mysNaposledy < 4 && !klid;
      let cx = klid ? 0 : Math.sin(t * 0.45) * (uzka ? 1.8 : 4.4), cy = uzka ? 3.2 + Math.sin(t * 0.31) * 2 : 1.7;
      if (vede) { paprsek.setFromCamera(mys, kamera); const b = paprsek.ray.at((2 - kamera.position.z) / paprsek.ray.direction.z, pv); cx = b.x; cy = clamp(b.y, 0.9, uzka ? 5.6 : 2.6); }
      const k = 1 - Math.exp(-dt * 5);
      s.x += (cx - s.x) * k; s.y += (cy - s.y) * k; s.z = uzka ? 1.45 : 1.75;
      spolecne.sila.value = smoothstep(svit, 0.05, 0.6);
      svetlo.u.zdroj.value.x = s.x * 0.35;
      bodove.position.set(s.x, 2.6, 6.4);
      kusy.forEach((k) => {
        const p = smoothstep(svit, (k.i / kusy.length) * 0.55, (k.i / kusy.length) * 0.55 + 0.4);
        k.p.celek.position.set(k.misto.x, k.misto.y, k.misto.z - (1 - p) * 0.7);
        k.p.u.zaklad.value = 0.2 * p;
        const d = t - k.uklona, u = k.uklona > 0 && d > 0 && d < 1.9 ? Math.sin(Math.PI * smoothstep(d, 0, 1.9)) : 0;
        k.p.u.uklon.value = u * 0.78;
      });
      krokKvetin(t);
      return true;
    }
    return { scena, kamera, pripravit, rozmer, krok, hod };
  })();

  // ---------------------------------------------------------------- smyčka
  const sceny = { uvod, role: scenaRole, dekovacka };
  let posledni = performance.now(), snimek = 0, spinave = 3, pomale = 0;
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
    const dt = clamp((ted - posledni) / 1000, 0.001, 0.1);
    posledni = ted;
    const [jmeno, r] = vyber();
    platno.style.visibility = jmeno ? 'visible' : 'hidden';
    if (!jmeno || !pripravene.has(jmeno)) return; // nic z 3D není vidět, šetříme baterii
    const s = sceny[jmeno];
    cas.value += dt;
    mysHladka.lerp(mys, 1 - Math.exp(-dt * 4));
    const prubeh = jmeno === 'uvod' ? clamp(-r.top / r.height, 0, 1) : clamp((innerHeight - r.top) / (Math.min(r.height, innerHeight) * 0.98), 0, 1);
    const pohyb = s.krok(cas.value, dt, prubeh);
    if (!KLID.matches || pohyb && jmeno === 'role' || spinave > 0) {
      renderer.render(s.scena, s.kamera);
      if (spinave > 0) spinave--;
      // když zařízení nestíhá, ubereme rozlišení místo plynulosti
      if (dt > 0.03 && dt < 0.1) pomale++; else pomale = Math.max(0, pomale - 0.5);
      if (pomale > 24 && hustota > 1) { hustota = Math.max(1, hustota * 0.78); pomale = 0; velikost(); }
      nastartuj();
    }
  }
  async function priprav(jmeno) {
    await sceny[jmeno].pripravit();
    pripravene.add(jmeno);
    sceny[jmeno].rozmer();
    prekresli();
  }

  addEventListener('pointermove', (e) => {
    mys.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / H) * 2);
    mysNaposledy = cas.value;
    nastartuj();
  }, { passive: true });
  addEventListener('scroll', nastartuj, { passive: true });
  document.addEventListener('visibilitychange', nastartuj);
  new ResizeObserver(velikost).observe(platno);
  KLID.addEventListener('change', prekresli);
  platno.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.remove('ma3d'); });
  platno.addEventListener('webglcontextrestored', () => { document.documentElement.classList.add('ma3d'); prekresli(); });

  velikost();
  priprav('uvod').then(() => { priPripravenosti?.(); velikost(); priprav('role'); priprav('dekovacka'); });

  return {
    prekresli,
    rezim: uvod.rezim,
    otocNa(i, castice) { scenaRole.nastav(i, castice); nastartuj(); },
    sklon(v) { scenaRole.natoc(v); },
    hod(x, y) { dekovacka.hod((x / innerWidth) * 2 - 1, 1 - (y / H) * 2); },
  };
}
