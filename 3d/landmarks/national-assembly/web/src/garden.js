import { rng, noise, fbm } from '../../../../shared/noise.js';
import { Trees } from '../../../../shared/trees.js';
import { G, ISLES, pts, walk, inPoly, inWater, nearWater, onRoad, blocked } from './geo.js';
import { std } from './look.js';
// 나무를 심을 자리(모양은 공용 모듈 shared/trees.js): 앞마당의 소나무, 여의서로의 벚나무, 큰길의 가로수, 공원과 둔치의 숲. 벚꽃길 말고는 나무의 종류와 자리가 추정이다
const TONE = { zelkova: [.80, .84, .86], oak: [.80, .82, .86], ginkgo: [.86, .86, .9], maple: [.66, .80, .85] };      // 봄의 연두와 단풍이 튀지 않게 조금 가라앉힌다
const R = rng(8), jit = a => (R() - .5) * a;
// 밤에는 가로등 빛이 아래쪽 잎에 조금 닿는다
const lit = (o, p) => std({ ...o, envMapIntensity: .6 }, { ...p, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.42)*uLamp*.34*exp(-max(vW.y-1.,0.)*.12);' });
export function plantTrees(scene, sun, season) {
  const bins = [[], [], []], free = (x, y, m = 0) => !inWater(x, y) && !onRoad(x, y) && !blocked(x, y, 1) && (m === 0 || !blocked(x + m, y, 1) && !blocked(x - m, y, 1) && !blocked(x, y + m, 1) && !blocked(x, y - m, 1)), add = (k, x, y, s, m = 1.5) => { if (free(x, y, m)) bins[k].push([x, y, s]); };
  // 앞마당과 기단 둘레(자리를 아는 곳)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) bins[0].push([s * (37 + R() * 46), -73 - R() * 15, .85 + R() * .35]);
    for (let y = 134; y < 312; y += 6.4) { bins[0].push([s * (90 + jit(8)), -y - jit(3), .95 + R() * .35]); if (R() < .6) bins[0].push([s * (81 + jit(6)), -y - jit(4), .85 + R() * .35]); }
    for (let y = -100; y < 330; y += 8.5) { add(1, s * (124 + jit(2)), -y - jit(2), 1 + R() * .4); if (y < 60) bins[1].push([s * 93, -y, .7 + R() * .2]); }
  }
  for (let i = 0; i < 26; i++) add(0, (R() < .5 ? -1 : 1) * (62 + R() * 38), -336 - R() * 6, 1 + R() * .4);
  // 여의서로 벚꽃길: 길 양쪽 두 줄. 다른 큰길에는 가로수
  for (const m of G.main) { const west = m.n === '여의서로', w = m.k * 1.65 + 3.4; if (/강변북로|올림픽대로|노들로/.test(m.n)) continue; for (const s of walk(pts(m.p), west ? 7.6 : 10)) { const d = Math.hypot(s[0], s[1]); if (d > 1900) continue; for (const q of west ? [-1, 1, -2, 2] : [1]) { const e = Math.sign(q) * (Math.abs(q) > 1 ? w + 8 : w); if (Math.abs(q) > 1 && R() < .35) continue; add(west ? 2 : 1, s[0] + s[3] * e + jit(1), s[1] - s[2] * e + jit(1), (west ? 1.05 : .85) + R() * .4); } } }
  // 공원, 숲, 둔치
  for (const k of G.parks) { const P = pts(k, 1), xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), q = Math.hypot((a + b) / 2, (c + d) / 2); if (k[0] === 1 || q > 3600) continue; const n = Math.min(q < 500 ? 900 : 1100, (b - a) * (d - c) / (k[0] === 2 ? 34 : k[0] === 3 ? 420 : 210)); for (let i = 0; i < n; i++) { const x = a + R() * (b - a), y = c + R() * (d - c); if (!inPoly(P, x, y) || Math.abs(x) < 104 && y < -62 && y > -318 || Math.abs(x + 44) < 84 && Math.abs(y - 172) < 44) continue; const f = noise(x * .02 + 9, y * .02); add(f < .40 && q < 500 ? 0 : 1, x, y, .85 + R() * .6, 2.5); } }
  for (let i = 0; i < 5200; i++) { const x = -420 + R() * 1250, y = -340 + R() * 1000, f = fbm(x * .011 + 40, y * .011, 3); if (f < .50 || Math.abs(x) < 118 && y < 125 || x > 660 && y < -330 || Math.abs(x + 44) < 88 && Math.abs(y - 172) < 48 || y < -315 + Math.max(0, x - 420) || nearWater(x, y, 12) || x < -260 && y > 0) continue; add(R() < .18 ? 0 : 1, x, y, .9 + R() * .6, 3); }
  for (const P of ISLES) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys); if (Math.hypot(a, c) > 3200) continue; const n = Math.min(900, (b - a) * (d - c) / 130); for (let i = 0; i < n; i++) { const x = a + R() * (b - a), y = c + R() * (d - c); if (inPoly(P, x, y) && !nearWater(x, y, 6)) bins[1].push([x, y, .9 + R() * .7]); } }
  // 갈래마다 종류와 키[m]. 넓은잎나무는 느티나무를 바탕으로 은행나무와 참나무, 단풍나무를 섞는다
  const broad = () => { const r = R(); return r < .42 ? ['zelkova', 9.6] : r < .70 ? ['oak', 10] : r < .88 ? ['ginkgo', 11] : ['maple', 7]; }, list = [];
  bins.forEach((L, k) => L.forEach(([x, y, s]) => { const [kind, h] = k === 0 ? ['pine', 8.8] : k === 2 ? ['cherry', 6.6] : broad(); list.push({ kind, at: [x, -.12, -y], h: h * s * (.9 + .2 * R()), tint: TONE[kind] }); }));
  const T = new Trees(scene, lit, list, { sun, season, detail: .8, shade: 900 });
  // 소나무의 그림자는 잎 조각이 너무 적어 가지만 보인다. 한 단계 자세한 모양을 드리우고, 잎이 사라지지 않게 자르는 문턱도 낮춘다
  T.cast.forEach((c, v) => { if (!c) return; const from = T.sets[v][1].geometry, to = c.geometry; for (const k of ['position', 'normal', 'uv', 'aL', 'aC']) to.setAttribute(k, from.attributes[k]); to.setIndex(from.index); });
  for (const m of new Set(T.cast.filter(Boolean).map(c => c.customDepthMaterial))) { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('leafA(lum)<.42', 'leafA(lum)<.22'); }; m.customProgramCacheKey = () => 'garden'; }
  return T;
}
