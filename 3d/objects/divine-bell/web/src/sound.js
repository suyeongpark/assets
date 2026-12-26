// 종소리. 녹음을 쓰지 않고 공개된 측정값으로 그때그때 합성한다
// 진동수와 마디의 자리: 김석현·김정헌·정지덕·이장무(2002), 477Hz는 2000년 음향 연구. 잦아드는 빠르기와 크기의 비는 논문의 그림에서 눈으로 어림한 값이다
const RAD = Math.PI / 180;
// 짝을 이룬 떨림. L: 낮은 쪽, H: 높은 쪽 [진동수, 배의 자리(당좌에서 잰 각)]   n: 둘레의 물결 수   tau: 1/e로 줄어드는 시간(초)   lv: 크기
export const PAIRS = [{ n: 2, L: [64.07, 36.8], H: [64.42, -9.0], tau: 18, lv: .62, name: '64Hz 짝' }, { n: 3, L: [168.52, 45.8], H: [168.63, 14.7], tau: 5.2, lv: 1, name: '168Hz 짝' }];
// 나머지: [진동수, 크기, 줄어드는 시간]. 10초 안에 사라진다
const REST = [[189.34, .20, 2.4], [190.55, .16, 2.4], [227.99, .16, 2.2], [228.34, .13, 2.2], [281.93, .30, 2.5], [282.61, .26, 2.5], [347.27, .16, 1.9], [348.79, .13, 1.9], [349.40, .12, 1.8], [350.12, .10, 1.8], [368.40, .14, 1.6], [477, .18, 1.1]];
export const SOLO = { 전체: null, '64Hz 짝': [0, 'LH'], '64.07Hz만': [0, 'L'], '64.42Hz만': [0, 'H'], '168Hz 짝': [1, 'LH'], '168.52Hz만': [1, 'L'], '168.63Hz만': [1, 'H'] };
// 한 떨림이 친 자리 s와 듣는 자리 l에서 갖는 크기
export const share = (p, k, s, l) => p.lv * Math.cos(p.n * (s - p[k][1]) * RAD) * Math.cos(p.n * (l - p[k][1]) * RAD);
export const envelope = (p, t, s, l, on = 'LH') => { if (t < 0) return [0, 0, 0]; const e = Math.exp(-t / p.tau), a = on.includes('L') ? share(p, 'L', s, l) * e : 0, b = on.includes('H') ? share(p, 'H', s, l) * e : 0, w = 2 * Math.PI * (p.H[0] - p.L[0]) * t; return [Math.sqrt(Math.max(0, a * a + b * b + 2 * a * b * Math.cos(w))), Math.abs(a), Math.abs(b)]; };
export const beat = p => 1 / (p.H[0] - p.L[0]);
// 맥놀이의 또렷함: 두 떨림의 크기가 같으면 1, 하나만 있으면 0
export const depth = (p, s, l) => { const a = Math.abs(share(p, 'L', s, l)), b = Math.abs(share(p, 'H', s, l)); return Math.min(a, b) / Math.max(a, b, 1e-6); };

let C = null, master, comp, alive = [];
export const sound = {
  volume: .4, mode: '전체', high: false, listen: 120, place: 0,
  // 사람이 누르거나 끌었을 때만 부른다. 그 전에는 소리 장치를 만들지도 않는다
  open() { if (!C) { C = new (window.AudioContext || window.webkitAudioContext)(); master = C.createGain(); master.gain.value = 0; comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8; comp.attack.value = .004; comp.release.value = .3; master.connect(comp).connect(C.destination); this.level(); } if (C.state === 'suspended') C.resume(); },
  level(v = this.volume) { this.volume = v; if (C) master.gain.setTargetAtTime(v * .5, C.currentTime, .06); },
  hush(sec = .25) { if (!C) return; for (const a of alive) { a.g.gain.cancelScheduledValues(C.currentTime); a.g.gain.setTargetAtTime(0, C.currentTime, sec / 3); a.src.forEach(o => o.stop(C.currentTime + sec * 2)); } alive = []; },
  // power: 0~1 치는 세기
  strike(power) {
    if (!C) return; const t = C.currentTime + .005; if (alive.length > 2) { const a = alive.shift(); a.g.gain.setTargetAtTime(0, t, .15); a.src.forEach(o => o.stop(t + 1)); }
    const g = C.createGain(); g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16 + .30 * power, t + .012); g.connect(master); const me = { g, src: [], nodes: [], power, t }, solo = SOLO[this.mode], up = this.high ? 4 : 1;
    const tone = (f, amp, tau, tag) => { if (Math.abs(amp) < .002) amp = Math.sign(amp || 1) * 1e-4; const o = C.createOscillator(), d = C.createGain(), s = C.createGain(); o.frequency.value = f; d.gain.setValueAtTime(1, t); d.gain.setTargetAtTime(0, t, tau); s.gain.value = amp; o.connect(d).connect(s).connect(g); o.start(t); o.stop(t + Math.min(75, tau * 6.5)); me.src.push(o); me.nodes.push({ s, tag }); return s; };
    const ps = this.place, li = this.listen; PAIRS.forEach((p, i) => { const mid = (p.L[0] + p.H[0]) / 2 * up; for (const k of ['L', 'H']) tone(mid + p[k][0] - (p.L[0] + p.H[0]) / 2, this.gain(i, k), p.tau, [i, k]); });
    // 세게 칠수록 높은 소리가 더 섞인다. 섞이는 정도는 임의로 정했다
    for (const [f, a, tau] of REST) { const bright = Math.pow(power, .35 * Math.log2(f / 100)); tone(f * (this.high && f < 300 ? 4 : this.high ? 2.6 : 1), a * bright * (solo ? 0 : 1), tau, 'rest').rest = a * bright; }
    if (!solo) { const n = Math.floor(C.sampleRate * .10), b = C.createBuffer(1, n, C.sampleRate), x = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { q += (Math.random() * 2 - 1 - q) * .08; x[i] = q * Math.exp(-i / n * 7); } const s = C.createBufferSource(), v = C.createGain(); s.buffer = b; v.gain.value = .5 * power; s.connect(v).connect(g); s.start(t); me.src.push(s); }
    me.src[0].onended = () => { alive = alive.filter(a => a !== me); }; alive.push(me);
  },
  gain(i, k) { const solo = SOLO[this.mode], on = !solo || solo[0] === i && solo[1].includes(k); return on ? share(PAIRS[i], k, this.place, this.listen) * (solo ? 1.25 : 1) : 0; },
  // 듣는 자리나 고른 소리가 바뀌면 울리고 있는 소리도 함께 바꾼다
  tune() { if (!C) return; const t = C.currentTime, solo = SOLO[this.mode]; for (const a of alive) for (const { s, tag } of a.nodes) s.gain.setTargetAtTime(tag === 'rest' ? solo ? 0 : s.rest : this.gain(tag[0], tag[1]), t, .05); },
  get running() { return !!C; }, get ctx() { return C; }
};
