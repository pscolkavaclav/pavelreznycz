// Malý klavír bez nahrávek: každý tón je součet několika doznívajících sinusovek.
let ctx, vystup;
export const zvuk = { zapnuty: true };
function priprav() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext();
  vystup = ctx.createGain();
  vystup.gain.value = 0.32;
  const stlac = ctx.createDynamicsCompressor(), sal = ctx.createConvolver(), mokre = ctx.createGain();
  // dozvuk sálu ze zeslabujícího se šumu
  const n = ctx.sampleRate * 1.8, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  sal.buffer = b; mokre.gain.value = 0.16;
  vystup.connect(stlac); vystup.connect(sal); sal.connect(mokre); mokre.connect(stlac); stlac.connect(ctx.destination);
}
export function ton(midi, hlasitost = 1, zpozdeni = 0) {
  if (!zvuk.zapnuty || !window.AudioContext) return;
  priprav();
  const t = ctx.currentTime + 0.005 + zpozdeni, f = 440 * 2 ** ((midi - 69) / 12), delka = 2.6 * 2 ** ((60 - midi) / 30);
  [[1, 1], [2, 0.42], [3, 0.2], [4, 0.1], [5.01, 0.05], [7.02, 0.02]].forEach(([k, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), d = delka / (0.6 + k * 0.4);
    o.frequency.value = f * k * (1 + k * k * 0.00012);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(a * hlasitost, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(vystup);
    o.start(t); o.stop(t + d + 0.05);
  });
}
