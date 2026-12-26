// 비행기 시간표를 찾고 확인한다: node plan.mjs [find]   find가 없으면 지금의 시간표(src/ops.js의 PLAN)에 겹침이 있는지만 본다
import fs from 'node:fs'; import { makeOps, PLAN, PERIOD, ST } from './src/ops.js';
const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), site = read('./src/site.json'), D = read('../data.json'), DT = 2, N = PERIOD / DT, spec = site.spec, MARGIN = 6;
const fixed = site.stand.filter(s => !(s.live && PLAN[s.n])).map(s => ({ x: s.px, y: s.py, r: spec[s.k].half }));
// 한 비행기의 한 바퀴를 DT마다: [x, y, z, 활주로를 쓰는 중인지, 반지름]
function track(ops, i) { const p = ops.P[i], r = spec[p.k].half, o = {}, A = []; for (let k = 0; k < N; k++) { const on = ops.at(i, k * DT, o); A.push(on ? { x: o.x, y: o.y, z: o.z, st: o.st, v: o.v, r, rw: on && (o.st === ST.ROLL || o.st === ST.UP && o.z < 60) ? p.R.take : o.st === ST.AIR && o.z < 60 || o.st === ST.IN && Math.abs(o.x - p.R.land) < 40 ? p.R.land : 0 } : null); } return A; }
const hit = (a, b) => { if (!a || !b) return 0; const d = Math.hypot(a.x - b.x, a.y - b.y); if (Math.abs(a.z - b.z) < 60 && d < a.r + b.r + (a.st === ST.PARK || b.st === ST.PARK ? 2 : MARGIN)) return 1; for (const [p, q] of [[a, b], [b, a]]) if (p.rw && Math.abs(q.x - p.rw) < 60 + q.r && q.z < 60 && q.y < p.y + 200) return 1; if (Math.abs(a.z - b.z) < 200 && d < 900 && a.z > 5 && b.z > 5) return 1; return 0; };
const clash = (A, B) => { let n = 0; for (let k = 0; k < N; k++) n += hit(A[k], B[k]); return n; };
const names = Object.keys(PLAN); let plan = structuredClone(PLAN);
if (process.argv[2] === 'find') {
  const base = {}; for (const n of names) base[n] = [0, PERIOD * .55]; const ops0 = makeOps(site, D, base), idx = Object.fromEntries(ops0.P.map((p, i) => [p.s.n, i])); let best = null;
  const at = (n, a, b) => { const p = ops0.P[idx[n]]; p.t0 = a; p.t1 = b; return track(ops0, idx[n]); };
  for (let seed = 1; seed < 60 && !(best && best.bad === 0); seed++) {
    const R = rng(seed), order = [...names].sort(() => R() - .5), got = [], pl = {}; let bad = 0;
    for (const n of order) { const p = ops0.P[idx[n]]; let ok = null, bb = 1e9; const lo = p.tPark + 210, hi = PERIOD - 128 - p.tUp;      // 서 있는 시간은 210초 넘게
      for (let t = 0; t < 260; t++) { const a = Math.round(R() * N) * DT, b = a + lo + Math.round(R() * Math.max(0, hi - lo) / DT) * DT, A = at(n, a % PERIOD, b % PERIOD); let c = 0; for (const g of got) { c += clash(A, g); if (c >= bb) break; } if (c < bb) { bb = c; ok = [a % PERIOD, b % PERIOD, A]; if (!c) break; } }
      bad += bb; got.push(ok[2]); pl[n] = [Math.round(ok[0]), Math.round(ok[1])]; if (best && bad >= best.bad) break; }
    if (got.length === names.length && (!best || bad < best.bad)) { best = { bad, pl }; console.log('seed', seed, 'bad', bad); }
  }
  plan = best.pl; console.log('export const PLAN = { ' + names.map(n => `${n}: [${plan[n]}]`).join(', ') + ' };');
}
const ops = makeOps(site, D, plan), T = ops.P.map((_, i) => track(ops, i)); let bad = 0, fx = 0, min = 1e9;
for (let i = 0; i < T.length; i++) { for (let j = i + 1; j < T.length; j++) { const c = clash(T[i], T[j]); if (c) console.log('겹침', ops.P[i].s.n, ops.P[j].s.n, c * DT + '초'); bad += c; for (let k = 0; k < N; k++) { const a = T[i][k], b = T[j][k]; if (a && b && Math.abs(a.z - b.z) < 30) min = Math.min(min, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r); } } for (const f of fixed) for (const a of T[i]) if (a && a.z < 30 && Math.hypot(a.x - f.x, a.y - f.y) < a.r + f.r + 1) fx++; }
console.log('겹치는 때', bad, '세워 둔 비행기와', fx, '가장 가까운 틈', min.toFixed(1) + 'm'); console.log('뜨는 때', ops.P.map(p => `${p.s.n} ${Math.round(ops.mod(p.t1 + p.tRoll))}`).join('  ')); console.log('내리는 때', ops.P.map(p => `${p.s.n} ${p.t0}`).join('  '));
