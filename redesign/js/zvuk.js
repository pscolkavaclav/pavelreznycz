// Malý klavír bez nahrávek: každý tón je součet několika doznívajících sinusovek.
const Zvukar = window.AudioContext || window.webkitAudioContext;
let ctx, vystup, ceka = null;
export const zvuk = { zapnuty: true, hralo: false };

function priprav() {
  if (ctx) return;
  // iPhone jinak web umlčí spolu s vyzváněním (boční přepínač)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* starší Safari */ }
  ctx = new Zvukar();
  vystup = ctx.createGain();
  vystup.gain.value = 0.62;
  const stlac = ctx.createDynamicsCompressor(), sal = ctx.createConvolver(), mokre = ctx.createGain();
  // dozvuk sálu ze zeslabujícího se šumu
  const n = Math.round(ctx.sampleRate * 1.8), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  sal.buffer = b; mokre.gain.value = 0.16;
  vystup.connect(stlac); vystup.connect(sal); sal.connect(mokre); mokre.connect(stlac); stlac.connect(ctx.destination);
}

// Dotykové prohlížeče povolí zvuk až dokončeným klepnutím, ne samotným dotykem.
// Tón zahraný dřív proto počká a ozve se, jakmile to jde. Stav „interrupted" nastává na iPhonu po hovoru.
function odemkni() {
  if (!ctx || ctx.state === 'running') return;
  ctx.resume().then(() => {
    if (ceka && performance.now() - ceka.kdy < 1500) zahraj(ceka.midi, ceka.hlasitost, 0);
    ceka = null;
  }).catch(() => {});
}
for (const u of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(u, odemkni, { capture: true, passive: true });

function zahraj(midi, hlasitost, zpozdeni) {
  const t = ctx.currentTime + 0.005 + zpozdeni, f = 440 * 2 ** ((midi - 69) / 12), delka = 2.6 * 2 ** ((60 - midi) / 30);
  // hluboké tóny drží hlavně vyšší harmonické, jinak by je reproduktor telefonu nezahrál
  const h = Math.max(0, (64 - midi) / 16);
  [[1, 1], [2, 0.42 + h * 0.4], [3, 0.2 + h * 0.35], [4, 0.1 + h * 0.2], [5.01, 0.05 + h * 0.08], [7.02, 0.02]].forEach(([k, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), d = delka / (0.6 + k * 0.4);
    o.frequency.value = f * k * (1 + k * k * 0.00012);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(a * hlasitost, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(vystup);
    o.start(t); o.stop(t + d + 0.05);
  });
}
export function ton(midi, hlasitost = 1, zpozdeni = 0) {
  if (!zvuk.zapnuty || !Zvukar) return;
  priprav();
  if (ctx.state === 'running') zahraj(midi, hlasitost, zpozdeni);
  else { ceka = { midi, hlasitost, kdy: performance.now() }; odemkni(); }
}
