// 벽에서 올라설 길 찾기. w는 벽에 붙은 발밑, n은 벽에서 바깥쪽이다
import * as THREE from 'three';
import { V, Y, clamp, mix } from '../maths.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const MB = new THREE.Matrix4(), NEG = V(), W0 = V(), W3 = V();

// 걷는 동물의 부딪힘에 쓰는 공 넷: 머리, 가슴, 배, 엉덩이 [앞뒤 자리, 높이, 반지름]
export const BODY = [[.225, .27, .058], [.105, .18, .074], [-.015, .18, .074], [-.13, .185, .07]];
export const basis = (q, t, n) => q.setFromRotationMatrix(MB.makeBasis(t, n, W3.crossVectors(t, n)));

// (x, y, z)에서 -n 쪽으로 본 벽이 얼마나 나와 있는지. 들어가 있으면 음수, 벽이 없으면 null
export const skin = (C, x, y, z, n, out = .5, deep = .45) => {
  const h = C.solid.ray(W0.set(x + n.x * out, y, z + n.z * out), NEG.copy(n).negate(), out + deep, false);
  return h ? out - h.d : null;
};

// 벽을 차고 처마 끝까지 뛰는 길. r.a에서 떠서 처마 밑을 지나 끝의 바깥으로 올라간다
export const hop = (r, w, n, t, o) => {
  const s = 1 - t, d = 2 * s * t * (r.e * .62 + .12) + t * t * (r.e + .05),
    y = s * s * r.a + 2 * s * t * (r.a + .04) + t * t * (r.lip.y - .33);
  return o.set(w.x + n.x * d, y, w.z + n.z * d);
};

// p에 yaw로 섰을 때 몸이 들어가는지. rise: 앞으로 갈수록 높아지는 비탈
export const fits = (C, p, yaw, rise = 0, e = .004) =>
  BODY.every(([a, b, r]) => C.solid.push(W3.set(p.x + Math.cos(yaw) * a, p.y + a * rise + b + .012, p.z - Math.sin(yaw) * a), r) < e);

// 발이 닿을, 눈에 보이는 면. 돌 사이의 깊은 틈이면 null
export const touch = (C, x, y, z, n) => {
  const d = C.solid.see(W0.set(x + n.x * .4, y, z + n.z * .4), NEG.copy(n).negate(), .8);
  return d === null ? null : .4 - d;
};

// 벽의 자리 w에서 올라설 길을 찾는다. { a: 벽을 떠날 높이, e: 모서리가 벽에서 나온 길이, lip: 넘을 모서리, slope: 그 위의 비탈, flat: 처마 없이 바로
//   넘는 벽, in: 그 위에 설 깊이 }. 없으면 null
//   위로 갈수록 뒤로 물러나는 벽(성벽, 돈대)은 물러난 만큼 따라가며 본다(lean). from: 벽이 이미 w에서 물러나 있는 길이
export const lean = d => Math.min(0, d + .2);

export function route(C, w, n, from = 0) {
  const S = C.solid, o = V(), b = V(), y0 = w.y, tall = C.cat.tall ?? 17,
    up = (d, y) => {
      const h = S.ray(o.set(w.x + n.x * d, y, w.z + n.z * d), Y, tall + 1, false);
      return h ? y + h.d : Infinity;
    },
    top = (d, y, far) => S.floor(w.x + n.x * d, y, w.z + n.z * d, far),
    room = (d, y) =>
      !S.ray(o.set(w.x + n.x * d, y + .03, w.z + n.z * d), Y, .3, false) &&
      S.push(o.set(w.x + n.x * d, y + .2, w.z + n.z * d), .11) < .02,
    slope = (d, t) => {
      const a = top(d - .35, t + .75, 1.4);
      return a > -1e8 ? clamp(Math.atan2(a - t, .35), -.4, .95) : 0;
    };
  const land = (d, t, q) => fits(C, V(w.x + n.x * d, t, w.z + n.z * d), Math.atan2(n.z, -n.x), Math.tan(q), .03);
  let end = null, last = lean(from) ? from : 0, jut = false;
  for (let y = y0 + .15; y < y0 + tall; y += .15) {
    const k = skin(C, w.x, y, w.z, n, .5, .45 - lean(last));
    if (k === null || k < last - .4) {
      end = y;
      break;
    }
    if (k > last + .12) jut = true;
    last = k;
  }
  const u0 = up(Math.max(.16, last + .12), y0 + .1), plain = end !== null && u0 > end + .5;
  const over = () => {
    // 처마 없이 끝나는 벽
    for (const d of [.16, .28, .09]) {
      const t = top(last - d, end + .35, .9);
      if (t > y0 + 1.6 && up(last - d, t + .05) < t + 1.4) continue;
      // 하늘이 보이지 않는 방 안에서는 들보와 천장 위로 올라가지 않는다
      if (t > y0 + 1.6 && ![.5, 1.2, 2, 3].some(q => up(last + q, y0 + .1) === Infinity)) return null;
      if (t > y0 + .1 && room(last - d, t) && land(last - d, t, slope(last - d, t)))
        return { a: t - .34, e: last, lip: V(w.x + n.x * last, t, w.z + n.z * last), slope: slope(last - d, t), flat: true, in: d };
    }
    return null;
  };
  if (plain && !jut) return over() ?? eave();
  const r = eave();
  return r || !plain ? r : over();
  function eave() {
    // 처마 끝: 위로 쏜 선이 갑자기 멀리 가는 곳
    let e = null, u = up(.16, y0 + .1), low = u;
    if (u === Infinity) return null;
    for (let d = .26; d < 5.1; d += .1) {
      const q = up(d, y0 + .1);
      if (q > u + .8) {
        let i = d - .1, j = d;
        for (let k = 0; k < 4; k++) {
          const m = (i + j) / 2;
          if (up(m, y0 + .1) > u + .8) j = m;
          else i = m;
        }
        e = i;
        break;
      }
      u = q;
      low = Math.min(low, q);
    }
    if (e === null) return null;
    const t = top(e - .1, u + 1.1, 1.6), t2 = top(e - .32, u + 1.3, 1.9);
    if (t < u - .05 || t2 < -1e8 || !room(e - .3, t2)) return null;
    const r = { a: 0, e, lip: V(w.x + n.x * e, t, w.z + n.z * e), slope: slope(e - .08, t) };
    {
      const g = top(e - .24, t + .6, 1.2);
      if (g > -1e8 && !land(e - .24, g, r.slope)) return null;
    }
    r.e += S.edge(r.lip, n);
    for (let i = 0; i < 8; i++) {
      const a = Math.min(low - .34 - .1 * r.e, (end ?? 1e9) - .3) - i * .2;
      r.a = Math.max(y0, a);
      let ok = true;
      for (let q = 1; q <= 14 && ok; q++) {
        hop(r, w, n, q / 14, b).addScaledVector(n, .11);
        b.y += .02;
        ok = S.push(b, .075) < .01;
      }
      if (ok && !S.ray(o.set(w.x + n.x * .12, r.a + .1, w.z + n.z * .12), n, r.e, false)) return r;
      if (a <= y0) return null;
    }
    return null;
  }
}

// 지붕 밑이라 바로 오를 수 없는 벽의 자리 w에서, 하늘이 열린 쪽의 가까운 기둥이나 벽을 찾는다. { w: 옮겨 붙을 자리, n: 그 바깥쪽, r: 거기서 올라설
//   길, pts: 돌아 나가는 길 }. 없으면 null
export function aside(C, w, n, high, pole) {
  const S = C.solid, o = V(), y = w.y, dir = a => V(Math.cos(a), 0, -Math.sin(a)),
    from = (m, d, s, h) => o.set(w.x + n.x * .2 + m.x * d + m.z * s, y + h, w.z + n.z * .2 + m.z * d - m.x * s);
  const sky = m => {
      for (let d = 0; d < 9.3; d += .3) if (!S.ray(from(m, d, 0, .3), Y, 18, false)) return d;
      return Infinity;
    },
    clear = (m, d) =>
      [0, .7, -.7].some(
        s =>
          (!s || !S.ray(from(m, 0, 0, .9), W3.set((m.z * s) / .7, 0, (-m.x * s) / .7), .75, false)) &&
          [.5, .9].every(h => !S.ray(from(m, 0, s, h), m, Math.max(d, .3), false)),
      );
  const L = [];
  for (let i = 0; i < 12; i++) {
    const a = Math.atan2(-n.z, n.x) + (i * Math.PI) / 6, m = dir(a), d = sky(m);
    if (d < 9.3 && clear(m, d)) L.push({ a, m, d });
  }
  L.sort((a, b) => a.d - b.d);
  const used = [];
  for (const q of L) {
    if (used.length > 1) break;
    if (used.some(u => u.dot(q.m) > .6)) continue;
    let m = q.m, end = q.d;      // 처마 끝의 두 점을 이은 선에 직각인 쪽으로 다듬는다
    {
      const e = [-.35, .35].map(t => {
        const u = dir(q.a + t);
        let a = Infinity;
        for (let d = Math.max(0, q.d - .5); d < q.d + 1.6; d += .1)
          if (!S.ray(from(u, d, 0, .3), Y, 18, false)) {
            a = d;
            break;
          }
        return a < 1e9 ? V(u.x * a, 0, u.z * a) : null;
      });
      if (e[0] && e[1] && e[0].distanceTo(e[1]) > .3) {
        const t = e[0].sub(e[1]).normalize(), u = V(-t.z, 0, t.x);
        if (u.dot(m) < 0) u.negate();
        if (u.dot(m) > .8) m = u;
      }
      for (const u of [n, V(n.z, 0, -n.x), V(-n.z, 0, n.x), V(-n.x, 0, -n.z)]) if (u.dot(m) > .97) m = u.clone();
    }
    used.push(q.m);
    const far = end + .5, H = [];
    for (let s = -3.4; s < 3.45; s += .1) {
      const h = S.ray(from(m, far, s, .55), NEG.copy(m).negate(), far + .45, false);
      H.push(h && h.n.dot(m) > .45 ? { s, t: far - h.d, p: h.p.clone(), n: V(h.n.x, 0, h.n.z).normalize() } : null);
    }
    const out = m;
    const T = H.filter((h, i) => h && h.t > (pole ? -.4 : -.05) && !(H[i - 1]?.t > h.t + 1e-3 || H[i + 1]?.t > h.t + 1e-3)).sort(
      (a, b) => Math.abs(a.s) - Math.abs(b.s),
    );
    let tries = 0, last = null;
    for (const h of T) {
      if (last !== null && Math.abs(h.s - last) < .25) continue;
      if (++tries > 7) break;
      last = h.s;
      const i = H.indexOf(h);
      m = [H[i - 1], H[i + 1]].some(e => e && Math.abs(e.t - h.t) < .12 && e.n.dot(h.n) > .995) ? h.n : out;
      if (C.ban?.(h.p.x + m.x * .4, h.p.z + m.z * .4, S.floor(h.p.x + m.x * .4, y + .5, h.p.z + m.z * .4, 30))) continue;
      const B = V(h.p.x, y + .75, h.p.z);
      if (!C.cat.climb(B.x, B.y, B.z, m)) continue;
      const ledge = !C.S.air && S.floor(C.pos.x + m.x * .45, C.pos.y + .1, C.pos.z + m.z * .45, .5) < -1e8,
        near = (C.pos.x - B.x) * m.x + (C.pos.z - B.z) * m.z > (ledge ? -.35 : .12) && Math.hypot(C.pos.x - B.x, C.pos.z - B.z) < 1;
      if (near) B.y = y;      // 창턱에 서 있으면 창 옆의 벽으로 비켜 붙는다
      const r = route(C, B, m);
      if (!r) continue;
      if (near) return { w: B, n: m, r, near };
      const A = V(w.x, high, w.z), X = V(m.z, 0, -m.x), side = Math.sign((A.x - B.x) * X.x + (A.z - B.z) * X.z) || 1;
      for (const g of [.5, .75, 1.05])
        for (const z of [side, -side]) {
          const pts = [
              A,
              A.clone().addScaledVector(n, .4),
              B.clone()
                .addScaledVector(m, -.2)
                .addScaledVector(X, z * g),
              B.clone()
                .addScaledVector(m, .42)
                .addScaledVector(X, z * g * .6),
              B,
            ],
            c = V(), N = Math.ceil(track(pts, C.pos.y).len / .22);
          let ok = true;
          for (let i = 1; i < N && ok; i++) {
            const t = i / N;
            swing(pts, t, c);
            if (pts.low !== null && Math.abs(S.floor(c.x, pts.low + .3, c.z, 1) - pts.low) > .12 && c.y < pts.low + .3) {
              ok = false;
              break;
            }
            c.y += .16;
            if ((t < .25 && (c.x - A.x) * n.x + (c.z - A.z) * n.z < .2) || (t > .75 && (c.x - B.x) * m.x + (c.z - B.z) * m.z < .2))
              continue;
            ok = S.push(o.copy(c), .125) < .012;
          }
          if (ok) return { w: B, n: m, r, pts };
        }
    }
  }
  return null;
}

// 돌아 나가는 길. 점들을 매끈하게 잇고, 고른 빠르기로 가도록 길이를 재어 둔다. 짧으면 한 번에 날고, 길면(low: 바닥의 높이) 내려서 달리다가 뛰어오른다
const curve = (p, t, o) => {
  const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1],
    d = p[Math.min(n, i + 2)],
    f = k =>
      .5 *
      (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u);
  return o.set(f('x'), 0, f('z'));
};
export const track = (p, low) => {
  const a = V(), b = V(), L = [0];
  curve(p, 0, a);
  for (let i = 1; i <= 40; i++) {
    curve(p, i / 40, b);
    L.push(L[i - 1] + a.distanceTo(b));
    a.copy(b);
  }
  return Object.assign(p, { L, len: L[40], low: L[40] > 5.4 ? low : null });
};
export const swing = (p, t, o) => {
  const d = t * p.len, e = p.len - d, n = p.length - 1;
  let i = 0;
  while (i < 39 && p.L[i + 1] < d) i++;
  curve(p, clamp((i + (d - p.L[i]) / Math.max(1e-5, p.L[i + 1] - p.L[i])) / 40, 0, 1), o);
  o.y =
    p.low === null
      ? mix(p[0].y, p[n].y, t) + 1.1 * t * (1 - t)
      : p.low + Math.max(0, (p[0].y - p.low) * (1 - (d / 1.7) ** 2), (p[n].y - p.low) * (1 - (e / 1.5) ** 2));
  return o;
};

// 오를 길: 바로 위로, 없으면 조금 오른 뒤 바깥 기둥으로 돌아 나간다
export function way(C, w, n) {
  const r = route(C, w, n);
  if (r) return r;
  const h = C.solid.ray(W0.set(w.x + n.x * .2, w.y, w.z + n.z * .2), Y, 3, false), a = w.y + Math.min(.62, (h ? h.d : 3) - .75);
  if (a < w.y) return null;
  const q = aside(C, w, n, a);
  return q && (q.near ? q : { a, e: 0, next: q });
}
