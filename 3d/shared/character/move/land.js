// 내려앉기. 자리를 골라(scout) 부드러운 길로 내려간다(alight). 앉은 뒤는 sit.js
import * as THREE from 'three';
import { Y, clamp, TAU, V, wrap, damp, step01, mix } from '../maths.js';
import { say } from '../panel.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const L0 = V(), L1 = V(), L2 = V(), L3 = V();

// 머리 위가 트였는지. 잎(balls의 여섯째 값이 1)까지 본다
export const open = (C, p) => {
  const S = C.solid, u = S.under;
  S.under = false;
  const c = S.push(L0.set(p.x, p.y + .3, p.z), .2) > .02 || !!S.ray(L0.set(p.x, p.y + .3, p.z), Y, 30, true);
  S.under = u;
  return !c;
};

// 처음과 끝의 자리, 빠르기를 지나는 길(5차식). u는 0~1
const path = (L, u, o) => {
  const u3 = u * u * u, a = 1 - u3 * (10 - 15 * u + 6 * u * u), b = L.T * (u - u3 * (6 - 8 * u + 3 * u * u)),
    d = L.T * u3 * (-4 + 7 * u - 3 * u * u);
  return o
    .copy(L.p0)
    .multiplyScalar(a)
    .addScaledVector(L.v0, b)
    .addScaledVector(L.to, 1 - a)
    .addScaledVector(L.v1, d);
};

// 길이 비어 있으면 그 길을 돌려준다
function clear(C, L) {
  const S = C.solid, h = C.K.high + .02, u0 = S.under, n = clamp(Math.ceil(L.p0.distanceTo(L.to) * 1.4), 12, 30);
  S.under = !!L.under;
  let ok = true;
  // 길이 길수록 잘게 나누어 본다. 성기면 굽은 길이 잎을 스치는 것을 놓친다
  const at = i => {
    path(L, i / n, L1).y += h;
  };
  for (let i = 1; i <= n && ok; i++) {
    at(i);
    if (L1.y < (S.ground?.(L1.x, L1.z) ?? -Infinity) + (i < n * .92 ? .15 : -1)) ok = false;
  }
  L2.copy(L.p0).setY(L.p0.y + h);
  // 모서리가 날카로운 건물에서는 발밑까지 한 번 더 본다
  for (let i = 1; i <= n && ok; i++) {
    at(i);
    L3.subVectors(L1, L2);
    const l = L3.length();
    if (
      l > 1e-4 &&
      (S.ray(L2, L3.multiplyScalar(1 / l), l, true) || (S.chunks && i < n * .85 && S.ray(L2.setY(L2.y - h + .04), L3, l, true)))
    )
      ok = false;
    L2.copy(L1);
  }
  for (let i = 1; i < n && ok; i++) {
    at(i);
    if (S.push(L1, i < n * .75 ? .3 : i <= n * .84 ? .2 : L1.y - h - L.to.y > .35 ? .15 : .09) > .02) ok = false;
  }
  S.under = u0;
  return ok;
}

// 가려는 쪽 둘레에서 앉을 만한 자리를 가까운 차례로 본다. low: 땅만(나무에서 내려올 때)   go: 바로 내려앉을 길까지 찾는다
export function scout(C, low, go) {
  // 오래 누르고 있으면 더 넓게, 더 가파른 곳까지 찾는다
  const s = C.S, p = C.pos, v = C.vel, S = C.solid, sp = low ? 0 : Math.hypot(v.x, v.z), c = Math.cos(C.yaw), k = -Math.sin(C.yaw),
    h = Math.min(C.high, 14), f = low ? 1.6 : Math.max(sp * .95, h * .5), X = p.x + c * f, Z = p.z + k * f,
    late = Math.min(1, Math.max(0, (s.q ?? 0) - .8)), w = 1 + late * .8, A = [];

  if (!low && C.bird.perch)
    for (const t of C.bird.perch.near(X, Z, 9 * w))
      if (t.y < p.y + .5 && t.y > p.y - 24)
        A.push({ tree: t, x: t.x, y: t.y, z: t.z, s: Math.hypot(t.x - X, t.z - Z) + (C.bird.perch.cost ?? 1.5) });
  // 둘레의 나무보다 낮은 나무는 뒤로 미룬다
  {
    const T = A.slice();
    for (const a of T)
      for (const b of T)
        if (b.y > a.y + 1 && Math.hypot(a.x - b.x, a.z - b.z) < 7)
          a.s = Math.max(a.s, Math.hypot(a.x - X, a.z - Z) + 1.5 + (b.y - a.y) * .8);
  }
  // 물보다 가까운 바위를 먼저 고른다
  [[0, 1], [1.5, 5], [3.2, 7], [5.5, 9], [8.5, 11]].forEach(([r, n], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + j * 1.3 + C.yaw, x = X + Math.cos(a) * r * w, z = Z + Math.sin(a) * r * w, g = S.floor(x, p.y + .3, z, 60);
      if (g < -1e8 || p.y - g > 45 || S.hit.n.y < .84 - .14 * late || S.hit.shut || (S.wet && !C.K.float) || C.ban?.(x, z, g)) continue;
      const wet = S.wet;
      if (near(C, x, g, z, wet ? 30 : 3.4)) continue;
      A.push({
        x, y: g, z, wet, n: S.hit.n.clone(), s: Math.hypot(x - X, z - Z) + (1 - S.hit.n.y) * 12 + (wet ? 3 : (C.bird.shun?.(x, z) ?? 0)),
      });
    }
  });
  const u0 = S.under;
  let m = 0;
  A.sort((a, b) => a.s - b.s);
  A.length = Math.min(A.length, 20);
  for (const q of A)
    if (!q.tree) {
      S.under = false;
      q.under = !open(C, q);
      if (q.under) q.s += low ? 1 : 6;
    }
  A.sort((a, b) => a.s - b.s);
  for (const q of A) {
    S.under = !!q.under;
    L0.set(q.x, q.y + (q.tree ? .4 : .24), q.z);
    if (
      S.push(L0, q.tree ? .3 : .18) > .01 ||
      (!q.tree && C.legs.room[0] > .18 && S.push(L0.set(q.x, q.y + C.legs.room[1], q.z), C.legs.room[0]) > .004) ||
      S.ray(L0.set(q.x, q.y + .2, q.z), Y, q.under ? 2 : 3, true)
    )
      continue;
    if (
      !q.tree &&
      !q.wet &&
      [0, 2.1, 4.2].some(
        a => Math.abs(S.floor(q.x + Math.cos(a) * .12, q.y + .3, q.z + Math.sin(a) * .12, .8) - q.y) > .07 + .06 * late,
      )
    )
      continue;
    if (++m > (low ? 9 : 4)) break;
    const to = V(q.x, q.y, q.z), d = Math.hypot(q.x - p.x, q.z - p.z), e = d > .4 ? [(q.x - p.x) / d, (q.z - p.z) / d] : [c, k],
      v0 = low ? V(c * 1.4, 2.0, k * 1.4) : v.clone(),
      L = { ...q, to, p0: p.clone(), v0, v1: V(e[0] * .7, -.45, e[1] * .7), t: 0, high: C.high }, l = p.distanceTo(to);
    if (!go) {
      S.under = u0;
      return q;
    }
    for (const g of [1, 1.35, .75]) {
      L.T = clamp((g * 2.1 * l) / (v0.length() + 1.4) + .35, .8, 4.6);
      if (clear(C, L)) {
        S.under = u0;
        return L;
      }
    }
  }
  S.under = u0;
  return null;
}

// 물로 내려가는 길은 물결을 따라 낮아진다. 물이 빠지는 빠르기로 0.4초 앞의 길을 셈해, 발밑까지 막혔는지 본다
function sunk(C, L, dt) {
  const S = C.solid, h = C.K.high, u = Math.min(1, (L.t + .4) / L.T), w = S.water(L.to.x, L.to.z) - L.to.y,
    r = dt > 0 && L.w0 !== undefined ? Math.min(0, (w - L.w0) / dt) : 0;
  L.w0 = w;
  if (L.T - L.t < .15) return false;
  path(L, u, L2);
  L2.y = Math.max(L2.y + (w + r * .4) * u * u, S.water(L2.x, L2.z) + .25 * (1 - u));
  const hit = (a, b) => {
    L1.copy(C.pos);
    L1.y += a;
    L3.copy(L2);
    L3.y += b;
    const d = L3.sub(L1).length();
    return d > .01 && !!S.ray(L1, L3.divideScalar(d), d, false);
  };
  return hit(h, h) || hit(h * .5, u < .9 ? -.12 : h * .5);
}

// 길을 따라 내려간다. 다른 키를 누르면 그만둔다(false)
export function alight(C, I, dt) {
  const s = C.S, L = s.land, p = C.pos, v = C.vel, left = L.T - L.t,
    bad = near(C, L.to.x, L.to.y, L.to.z, 4, 1) || (L.wet && sunk(C, L, dt));
  if (I.tap || I.up || I.y > .4 || (Math.abs(I.x) > .5 && left > .6) || bad) {
    // 내려앉을 자리로 배가 들어오거나, 물결이 빠져 가는 길에 바위가 드러나면 그만둔다
    if (bad) v.y = Math.max(v.y, 3);
    s.wait = .8;
    s.q = s.idle = 0;
    s.goal = null;
    s.speed = Math.max(1, Math.hypot(v.x, v.z));
    s.vy = v.y;
    return false;
  }
  L.t += dt;
  const u = Math.min(1, L.t / L.T);
  if (L.under) s.under = C.solid.under = true;
  path(L, u, L1);
  if (L.tree)
    L1.add(
      C.bird.perch
        .at(L.tree, L2)
        .sub(L.to)
        .multiplyScalar(u * u * u),
    );
  else if (L.wet) L1.y += (C.solid.water(L.to.x, L.to.z) - L.to.y) * u * u;
  if (C.solid.water) L1.y = Math.max(L1.y, C.solid.water(L1.x, L1.z) + .25 * (1 - u));
  if (dt > 0) v.subVectors(L1, p).divideScalar(dt);
  p.copy(L1);
  const sp = Math.hypot(v.x, v.z), d = sp > .35 && u < .97 ? wrap(Math.atan2(-v.z, v.x) - C.yaw) : 0;
  s.turn = damp(s.turn, clamp(d * 5, -2.8, 2.8), dt, .08);
  C.yaw += s.turn * dt;
  s.speed = sp;
  s.vy = v.y;
  L.high = p.y - L.to.y;
  s.brake = damp(s.brake ?? 0, step01(1.25, .35, left), dt, .1);
  s.bank = damp(s.bank, clamp(Math.atan((sp * -s.turn) / 9.8), -.9, .9) * step01(.1, .6, left), dt, .14);
  s.pitch = damp(s.pitch ?? 0, mix(clamp(Math.atan2(v.y, Math.max(sp, 3)) * .5, -.8, .5), .66, s.brake), dt, .14);
  s.flap = damp(s.flap ?? 0, left < 1.3 ? .85 : v.y > .5 ? .9 : .25, dt, .12);
  if (u >= 1) {
    s.perch = true;
    s.land = s.goal = null;
    s.spot = L.tree ?? null;
    s.swim = !!L.wet;
    s.seen = 1;
    s.dip = -.012;
    s.rest = .3;
    s.hold = I.down;
    if (L.tree) C.bird.perch.push(L.tree, L.v1.x * 1.1, L.v1.z * 1.1);
    else if (!C.told) {
      C.told = true;
      const K = C.K, go = s.swim ? '헤엄치고' : K.walk ? '걷고' : '깡충 뛰고';
      say(
        C,
        matchMedia('(pointer:coarse)').matches
          ? `스틱을 밀면 ${go}, ${K.dance ? '내려가기를 누르면 춤추고, ' : ''}오르기를 누르면 날아오르기`
          : `W로 ${go}, ${K.dance ? 'Q로 춤추고, ' : ''}Space로 날아오르기`,
      );
    }
  }
  return true;
}

// 움직이는 것(배)이 r 안에 있는지
export const near = (C, x, y, z, r, big = 0) =>
  C.solid.balls.some(b => b[6] && b[3] > big && Math.hypot(b[0] - x, b[2] - z) < r + b[3] && Math.abs(b[1] - y) < r + b[4]);

// 내려앉을 자리의 고리. sign이 놓는다
export const ring = () => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vS; void main(){ vS=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform float uA; varying vec2 vS; void main(){ float r=length(vS), w=fwidth(r)*1.2, a=smoothstep(.07+w,.03,abs(r-.80)), b=smoothstep(.17,.05,abs(r-.80)); gl_FragColor=vec4(vec3(a)*1.1,max(a*.75,b*.28)*uA); }',
    }),
  );
  m.renderOrder = 9;
  m.frustumCulled = m.visible = false;
  return m;
};

// 내려앉을 자리의 옅은 고리. g: 자리 { x, y, z, n }. 없으면 사라진다
export function sign(C, g, dt) {
  const m = C.mark;
  if (!m) return;
  const u = m.material.uniforms.uA;
  if (g) {
    m.userData.g = g;
    const d = C.pos.distanceTo(L0.set(g.x, g.y, g.z));
    u.value = damp(u.value, step01(.15, 1.6, d), dt, .12);
    m.position.set(g.x, g.y + (g.tree ? .01 : .03), g.z);
    m.quaternion.setFromUnitVectors(Y, g.n ?? Y);
    m.scale.setScalar(.22 + .03 * Math.min(20, d));
  } else u.value = damp(u.value, 0, dt, .1);
  m.visible = u.value > .01;
}
