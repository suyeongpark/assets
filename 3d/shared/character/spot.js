// 켤 때 설 자리를 찾는다. 자리는 C.pos에 적는다(C는 Character)
import { V, clamp, Y, TAU, mix, wrap } from './maths.js';
import { open } from './move/land.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const P0 = V(), P1 = V(), P2 = V();

// 이보다 멀리서[m] 보고 있으면 화면 가운데의 바닥 대신 가까운 길이나 트인 땅에 세운다(lane)
const FAR = 90;

// 한 걸음에 올라설 수 있는 턱의 높이[m]
export const UP = .34;

// 지금 보는 화면에서 시작한다. was: 켜기 전의 카메라. 새는 카메라 바로 앞의 빈 공중, 걷는 동물은 화면 가운데가 가리키는 바닥에 둔다. 마땅한 데가
//   없으면 null
export function here(C, was) {
  const far = C.home?.(was);
  if (far) {
    const p = C.pos.set(...far.at), g = C.mode === 'walk' ? stand(C, p.x, p.y, p.z) : null;
    if (g !== null) p.y = g;
    C.solid.near(p, 60);
    return { yaw: far.yaw ?? 0, op: far.op ?? 0 };
  }
  const dir = was.getWorldDirection(V()), p = C.pos, up = V(0, 1, 0).applyQuaternion(was.quaternion),
    yaw = Math.hypot(dir.x, dir.z) > .05 ? Math.atan2(-dir.z, dir.x) : Math.atan2(-up.z, up.x);
  if (C.mode === 'walk') {
    const far = pick(C, was, 0, 0), y = !(far && far.p.distanceTo(was.position) < FAR) ? lane(C, was, yaw) : null;
    if (y === null && !spotFrom(C, was, dir)) return null;
    C.solid.near(p, 60);
    return { yaw: y ?? clearest(C, yaw), op: -(C.rise ?? 0) };
  }
  if (!spotFrom(C, was, dir)) return null;
  C.solid.near(p, 60);
  return {
    yaw, op: C.mode === 'fly' ? clamp(-Math.asin(clamp(dir.y, -1, 1)) - C.K.tilt, -1, 1.35) : 0,
    under: C.mode === 'fly' && !!C.solid.round && !open(C, p),
  };
}

// here의 자리 찾기. this.pos에 놓고 true
function spotFrom(C, was, dir) {
  return C.mode === 'fly' ? air(C, was.position, dir) : floorOf(C, was, dir);
}

function air(C, c, dir) {
  const S = C.solid, L = C.limit, p = C.pos, K = C.K, flat = V(dir.x, 0, dir.z).normalize(), top = (C.top ?? L?.[4]) - 15;
  let t0 = K.dist;
  // 나는 범위 밖에서 보고 있으면 보는 쪽으로 당긴다
  if (L && (Math.max(L[0] - c.x, c.x - L[1], L[2] - c.z, c.z - L[3]) > 120 || c.y > L[4] - 5)) {
    const lo = [L[0] + 40, -1e9, L[2] + 40], hi = [L[1] - 40, top, L[3] - 40], o = c.toArray(), d = dir.toArray();
    let a = 0, b = 1e9;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-6) {
        if (o[i] < lo[i] || o[i] > hi[i]) return false;
        continue;
      }
      const u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i];
      a = Math.max(a, Math.min(u, v));
      b = Math.min(b, Math.max(u, v));
    }
    if (a > b) return false;
    if (a > 0) t0 = a + 2;
  }
  for (const ahead of [6, 0])
    for (const k of [0, 2, 4, 7, 11, 16, 24, 36]) {
      P0.copy(c).addScaledVector(dir, t0 + k);
      S.near(P0, 60);
      const shut = t0 < 9 && S.ray(c, dir, t0 + k + .3, false);
      if (shut) P0.copy(c);      // 앞이 막혔으면 카메라 위의 빈 데를 본다
      for (const h of [0, .8, 1.6, 3, 5, 8, 12]) {
        p.set(P0.x, P0.y - K.look + h, P0.z);
        const g = S.ground?.(p.x, p.z) ?? -Infinity;
        if (
          p.y < g + 1 ||
          p.y - Math.max(g, S.floor(p.x, p.y + .2, p.z, 60)) < 1 ||
          S.push(P1.copy(p), .6) > .01 ||
          (ahead && S.ray(P1.copy(p), flat, ahead, true))
        )
          continue;
        if (h && S.ray(P1.copy(p), Y, 40, false)) continue;
        return true;
      }
      if (shut) break;
    }
  return false;
}

// 화면의 점(x, y는 -1~1)이 가리키는 곳
function pick(C, was, x, y, far = 2500) {
  const o = was.position, d = P2.set(x, y, .5).unproject(was).sub(o).normalize().clone(), S = C.solid, h = S.scan(o, d, far),
    g = h ? h.d : far;
  if (S.ground)
    for (let u = 0, e; u < g; u += Math.max(1.2, e * .5)) {
      e = o.y + d.y * u - S.ground(o.x + d.x * u, o.z + d.z * u);
      if (e < 0) return { p: V(o.x + d.x * u, S.ground(o.x + d.x * u, o.z + d.z * u), o.z + d.z * u), n: Y };
    }
  return h && { p: h.p.clone(), n: h.n.clone() };
}

// 설 수 있는 바닥이면 그 높이, 아니면 null
function stand(C, x, y, z) {
  const S = C.solid, L = C.limit;
  if (L && (x < L[0] + .6 || x > L[1] - .6 || z < L[2] + .6 || z > L[3] - .6)) return null;
  P0.set(x, y, z);
  S.near(P0, 0);
  const g = S.floor(x, y + .3, z, 2.5);
  if (g < -1e8 || S.hit.n.y < .6 || C.ban?.(x, z, g) || C.off?.(x, g, z)) return null;
  if (S.ray(P1.set(x, g + .03, z), Y, .5, false) || S.push(P1.set(x, g + .24, z), .19) > .01) return null;
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const c = Math.cos((i * TAU) / 8), k = Math.sin((i * TAU) / 8), e = S.floor(x + c * .5, g + .32, z + k * .5, .8);
    if (
      e > -1e8 &&
      Math.abs(e - g) < .3 &&
      !C.ban?.(x + c * .5, z + k * .5, e) &&
      !S.ray(P1.set(x, g + .22, z), P2.set(c, 0, k), .6, true)
    )
      n++;
  }
  return n > 2 ? g : null;
}

function floorOf(C, was, dir) {
  const S = C.solid, p = C.pos, o = was.position;
  S.near(o, 0);
  const foot = S.floor(o.x, o.y + .1, o.z, 4), low = o.y - foot < 3.4 && dir.y > -.6,
    seen = q => {
      const v = P2.copy(q).project(was);
      return v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .97;
    },
    set = (x, y, z) => {
      const g = stand(C, x, y, z);
      if (g === null) return false;
      p.set(x, g, z);
      return true;
    };
  const tryAt = (x, y, wall) => {
    const h = pick(C, was, x, y);
    if (!h) return false;
    if (h.n.y > .6 && (wall || Math.abs(h.p.y - foot) < .45)) return set(h.p.x, h.p.y, h.p.z);
    if (!wall) return false;
    const l = Math.hypot(h.n.x, h.n.z) || 1;
    for (const r of [.5, .9]) {
      const X = h.p.x + (h.n.x / l) * r, Z = h.p.z + (h.n.z / l) * r, g = S.floor(X, h.p.y + .1, Z, 60);
      if (g > -1e8 && seen(P1.set(X, g + .1, Z)) && set(X, g, Z)) return true;
    }
    return false;
  };
  if (low) for (const y of [-.78, -.6, -.9, -.4]) for (const x of [0, .2, -.2]) if (tryAt(x, y)) return true;      // 눈높이로 서 있으면 몇 걸음 앞의 바닥
  if (tryAt(0, 0, true)) return true;
  const G = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) G.push([i * .23, j * .23]);
  G.sort((a, b) => Math.hypot(a[0], a[1] + .1) - Math.hypot(b[0], b[1] + .1));
  for (const [x, y] of G) if (tryAt(x, y, true)) return true;
  if (low) {
    const l = Math.hypot(dir.x, dir.z) || 1;
    for (const r of [2.4, 1.6, 1, .5, 0]) {
      const X = o.x + (dir.x / l) * r, Z = o.z + (dir.z / l) * r;
      if (r && S.ray(o, P1.set(dir.x / l, 0, dir.z / l), r + .2, false)) continue;
      const g = S.floor(X, o.y, Z, 5);
      if (g > -1e8 && set(X, g, Z)) return true;
    }
  }
  return false;
}

// 아주 멀리서 볼 때의 시작 자리. 화면 가운데에 가까운 길(paths)이나 트인 바닥에 놓고, 멀리 걸을 수 있는 쪽을 돌려준다. 없으면 null
function lane(C, was, yaw) {
  const S = C.solid, p = C.pos, q = V(), L = [],
    add = (x, y, z, to, k = 0) => {
      q.set(x, y + .2, z).project(was);
      if (q.z < 1 && Math.abs(q.x) < .8 && Math.abs(q.y) < .7) L.push({ x, y, z, to, r: Math.hypot(q.x, q.y) + k });
    };
  if (C.paths)
    for (const P of typeof C.paths === 'function' ? C.paths() : C.paths)
      for (let i = 0; i < P.length - 1; i++) {
        const [a, b] = [P[i], P[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3));
        for (let j = 0; j < n; j++) add(...[0, 1, 2].map(k => mix(a[k], b[k], j / n)), Math.atan2(a[2] - b[2], b[0] - a[0]));
      }
  else
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const h = pick(C, was, i * .17, j * .15);
        if (h && h.n.y > .9) add(h.p.x, h.p.y, h.p.z);
      }
  // 자리마다 트인 쪽을 고르고, 길 위라면 그쪽으로 서서 건물이 얼마나 보이는지도 견준다
  const sight = (x, y, z, a) => {
    let n = 0;
    for (const [u, v] of [[0, .06], [0, .2], [.3, .06], [-.3, .06], [.3, .2], [-.3, .2], [.55, .12], [-.55, .12]]) {
      const h = S.ray(q.set(x, y + .7, z), P2.set(Math.cos(a + u) * Math.cos(v), Math.sin(v), -Math.sin(a + u) * Math.cos(v)), 70, false);
      if (h) n += h.d < 7 ? -.5 : Math.abs(h.n.y) < .75 ? 1 : 0;
    }
    return n / 8;
  };
  L.sort((a, b) => a.r - b.r);
  const A = [];
  let n = 0, best = null;
  for (const o of L) {
    if (++n > 40 || (best && best.w > .45 && o.r > best.o + .12) || A.length > 7) break;
    if (A.some(b => Math.hypot(b.x - o.x, b.z - o.z) < 8)) continue;
    p.set(o.x, o.y, o.z);
    S.near(p, 0);
    const g = stand(C, o.x, o.y + .4, o.z);
    if (g === null || (!C.paths && S.floor(o.x, g + 60, o.z, 61) > g + .3)) continue;
    const T =
        o.to === undefined
          ? Array.from({ length: 12 }, (_, i) => yaw + (i * TAU) / 12)
          : [0, .25, -.25, Math.PI, Math.PI + .25, Math.PI - .25].map(a => o.to + a),
      put = (r, a, w) => {
        if (!best || w > best.w + .01) best = { w, r, a, o: o.r, x: o.x, y: g, z: o.z };
      };
    T.sort((a, b) => Math.abs(wrap(a - yaw)) - Math.abs(wrap(b - yaw)));
    let wide = 0, top = null;
    for (const a of T) {
      const r = walkable(C, o.x, g, o.z, a, 10, !C.paths);
      if (r > 3.9) wide++;
      if (r > 5.9 && (!top || r > top.r + 2)) top = { r, a };
      if (C.paths && r > 9.9) {
        put(r, a, sight(o.x, g, o.z, a) - o.r * .5 - Math.abs(wrap(a - yaw)) * .15);
        A.push(o);
      }
    }
    // 밑이 빈 바닥은 지붕으로 보고, 땅이 없을 때만 고른다
    if (!C.paths && wide > 4 && top) {
      const f = S.floor(o.x, g - .6, o.z, 14), roof = f < g - 2 && f > g - 14;
      put(top.r, top.a, top.r / 10 - o.r - (roof ? .8 : 0));
      if (top.r > 9.9 && !roof) break;
    }
  }
  if (!best) return null;
  p.set(best.x, best.y, best.z);
  return wrap(best.a);
}

// (x, y, z)에서 yaw 쪽으로 곧장 걸을 수 있는 거리. 34cm를 넘는 턱이나 벽, 나무, 가지 않을 곳에서 멈춘다. open이면 낮은 마루 밑으로도 들어가지 않는다
export function walkable(C, x, y, z, yaw, max = 5, open = false) {
  const S = C.solid, L = C.limit, c = Math.cos(yaw), k = -Math.sin(yaw), a = V(), d = V();
  for (let u = .2; u <= max + .01; u += .2) {
    const X = x + c * u, Z = z + k * u;
    if (L && (X < L[0] || X > L[1] || Z < L[2] || Z > L[3])) return u - .2;
    const g = S.floor(X, y + UP, Z, .9);
    if (g < -1e8 || S.hit.n.y < .6 || C.ban?.(X, Z, g) || (open && S.ray(a.set(X, g + .05, Z), Y, .5, false))) return u - .2;
    for (const w of [0, .09, -.09])
      for (const h of [.24, .34]) {
        a.set(X - c * .2 - k * w, y + h, Z - k * .2 + c * w);
        d.set(c * .2, g - y, k * .2);
        const l = d.length();
        if (S.ray(a, d.multiplyScalar(1 / l), l + .1, true)) return u - .2;
      }
    y = g;
  }
  return max;
}

// 지금 자리에서 앞이 트인 쪽. 보던 쪽(yaw)이 트였으면 그대로, 막혔으면 가장 조금 돌아선 쪽
function clearest(C, yaw) {
  const p = C.pos;
  let best = yaw, far = -1;
  for (const a of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75, 2.1, -2.1, 2.45, -2.45, 2.8, -2.8, Math.PI]) {
    const r = walkable(C, p.x, p.y, p.z, yaw + a);
    if (r > 4.4) return wrap(yaw + a);
    if (r > far + .5) {
      far = r;
      best = wrap(yaw + a);
    }
  }
  return best;
}

// 처음 자리에 놓는다. 적힌 높이가 땅이나 바닥판 밑이면 그 위로 올린다
export function first(C) {
  const s = C.from(), p = C.pos.set(...s.at), S = C.solid;
  S.near(p, 40);
  if (C.mode !== 'walk' && !s.perch) return s;
  const u = p.y + .3, e = S.ground?.(p.x, p.z) ?? -Infinity;
  let g = -Infinity;
  for (const y of [u, u + .8, u + 1.6, u + 3]) {
    g = S.floor(p.x, y, p.z, 80);
    if (g > e - .3 && g > -1e9 && !S.ray(P1.set(p.x, g + .02, p.z), Y, .34, false)) break;
  }
  if (g > -1e9) p.y = g;
  return C.mode === 'walk' ? { ...s, yaw: clearest(C, s.yaw ?? 0) } : s;
}
