// 종소리: 녹음을 쓰지 않고 부분음을 더해 만든다. 부분음의 비율은 서양 종의 잘 알려진 조율(험, 프라임, 단3도, 5도, 옥타브 …)
const PART = [[.5, .55, 9], [1, .8, 6.5], [1.19, .62, 4.6], [1.5, .34, 3.4], [2, .72, 3.0], [2.52, .26, 1.7], [2.67, .2, 1.5], [3.01, .22, 1.2], [4.1, .14, .8], [5.4, .08, .45]], NOTE = [196, 261.6, 233.1];
let ctx = null, out, wet; export let on = false;
export function sound(v) { on = v; if (v && !ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination); wet = ctx.createConvolver(); const n = ctx.sampleRate * 3.2, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q += (Math.random() * 2 - 1 - q) * .35; d[i] = q * Math.pow(1 - i / n, 2.6); } } wet.buffer = b; const g = ctx.createGain(); g.gain.value = .35; wet.connect(g).connect(ctx.destination); } if (ctx) { ctx.resume(); out.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, .1); } return on; }
// i: 몇째 종, vol: 크기, dull: 벽 너머에서 들릴 때 높은 소리를 줄인다
export function strike(i, vol, dull) {
  if (!on || !ctx || vol < .002) return; const t = ctx.currentTime + .01, f0 = NOTE[i], lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = dull ? 700 : 6500; g.gain.value = vol * .16; g.connect(lp); lp.connect(out); lp.connect(wet);
  for (const [r, a, d] of PART) for (const s of [-.7, .8]) { const o = ctx.createOscillator(), e = ctx.createGain(), T = d * (i ? .75 : 1); o.frequency.value = f0 * r + s * (.3 + r * .25); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * .5, t + .004); e.gain.exponentialRampToValueAtTime(1e-4, t + T); o.connect(e).connect(g); o.start(t); o.stop(t + T + .05); }
}
