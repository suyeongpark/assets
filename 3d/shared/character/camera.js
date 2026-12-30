// 카메라. C는 Character이고, 카메라의 상태는 C.cam에 있다. 움직임마다 다른 부분은 C.move.cam에 있다(move/flying.js, move/walking.js)
//   at 따라가는 점   yaw pitch roll 방향   oy op 끌어서 돌린 각   zoom 당긴 정도   free 벽에 막히지 않는 거리   side lift 막혔을 때 비킨 각
//   idle 끌지 않은 시간   gaze 보여 줄 방위   glide 켤 때 옮겨 가는 길   first 이번 화면에 새로 놓는다
//   움직임의 view가 적는 것: want 화각   pitch 몸이 기운 각   turn 옆으로 돌려 보일 각   roll   dip 더 내려다볼 각   far 거리에 곱할 값
//     foot 땅을 딛고 있어, 뒤가 막히면 비킬 자리를 찾는다(dodge)
import * as THREE from 'three';
import { wrap, clamp, step01, damp, V } from './maths.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const B = V(), E = V(), HD = V(), LK = V(), N2 = V(), Q9 = new THREE.Quaternion(), R1 = V(), T1 = V(), T2 = V(), T3 = V();

// ── 카메라: 뒤에서 따라가거나 동물의 눈으로 본다
export function film(C, dt) {
  const c = C.camera, { cam, K } = C, M = C.move.cam, behind = M.behind || C.eyes, moving = Math.hypot(C.vel.x, C.vel.z) > .15;
  cam.idle += cam.drag ? 0 : dt;
  if (cam.first) {
    cam.at.copy(C.pos);
    cam.yaw = C.yaw;
    cam.roll = 0;
    cam.free = K.dist * cam.zoom;
  }
  if (behind) {
    cam.yaw += wrap(C.yaw - cam.yaw) * (1 - Math.exp(-dt / (C.eyes ? .09 : .26)));
    if ((moving && cam.idle > 1.2) || (C.eyes && moving && cam.idle > .5)) {
      const k = Math.exp(-dt / .7);
      cam.oy *= k;
      cam.op *= k;
    }
  } else {
    cam.yaw += cam.oy;
    cam.oy = 0;
    if (moving && cam.idle > 1.5) {
      const d = wrap(C.yaw - cam.yaw), k = Math.abs(d) > 2.4 ? 0 : .55;
      cam.yaw += clamp(d, -1.2, 1.2) * k * dt;
      cam.op *= Math.exp(-dt / 3);
    }
  }
  // 무지개처럼 보여 줄 것이 있는 쪽. 끌거나 방향을 틀면 바로 그만둔다
  if (cam.gaze) {
    const g = cam.gaze, k = 1 - Math.exp(-dt / .9);
    if (cam.drag || Math.abs(C.I.x) > .3 || (g.t -= dt) < 0) cam.gaze = null;
    else {
      cam.idle = 0;
      if (behind) cam.oy += wrap(g.yaw - cam.yaw - cam.oy) * k;
      else cam.yaw += wrap(g.yaw - cam.yaw) * k;
      cam.op += (-.12 - cam.op) * k;
    }
  }
  M.view(C, cam, dt);
  const want = cam.want + (innerWidth < innerHeight ? 12 : 0);
  C.fov = cam.first && !cam.glide ? want : damp(cam.first ? cam.glide.fov : C.fov, want, dt, .5);
  if (Math.abs(c.fov - C.fov) > .01) c.fov = C.fov;
  const yaw = cam.yaw + cam.oy + cam.turn;
  C.body.root.visible = !C.eyes;
  if (C.eyes) inside(C, dt, yaw);
  else chase(C, dt, yaw);
  c.up.set(0, 1, 0);
  if (Math.abs(cam.roll) > 1e-4) {
    T1.subVectors(LK, c.position).normalize();
    c.up.applyAxisAngle(T1, cam.roll);
  }
  cam.rise = damp(cam.rise ?? 0, cam.gaze && !behind ? .3 : 0, dt, .9);
  if (cam.rise > .002) LK.y += cam.rise * LK.distanceTo(c.position);      // 걷는 동물의 뒤에서는 카메라가 땅에 막혀 더 내려가지 못하므로 바라보는 점을 올린다
  c.lookAt(LK);
  c.near = M.lens(C, c, dt);
  if (!C.eyes) cam.gone = cam.foot && !C.body.root.visible;
  if (C.clip) {
    const m = C.eyes ? C.clip : Math.min(C.clip, cam.free * .4);
    if (!(m > c.near)) cam.clip = c.near;
    else {
      cam.clip = shut(C, c, m * 1.3) ? c.near : damp(cam.clip ?? c.near, m, dt, .3);
      c.near = cam.clip;
    }
  }
  if (c.view) c.view.offsetY = cam.sink = damp(cam.sink ?? c.view.offsetY, C.sink ?? c.view.offsetY, dt, .2);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  cam.first = false;
  if (cam.glide) settle(C, dt);
}

// 동물의 눈으로 본다. 카메라의 자리(cam.at)는 눈을 조금 늦게 따라간다
function inside(C, dt, yaw) {
  const { cam, camera: c } = C, at = cam.at, e = C.body.eye(E).applyQuaternion(C.body.root.quaternion).add(C.body.root.position);
  if (cam.first) at.copy(e);
  at.x = damp(at.x, e.x, dt, .02);
  at.z = damp(at.z, e.z, dt, .02);
  const down = C.move.cam.eye(C, e, yaw, dt), a = clamp(cam.pitch * .8 - cam.op - down, -1.35, 1.35);
  c.position.copy(at);
  LK.set(Math.cos(yaw) * Math.cos(a), Math.sin(a), -Math.sin(yaw) * Math.cos(a)).add(c.position);
}

// 뒤에서 따라간다. 사이에 벽이 있으면 당기고, 땅을 딛고 있으면 비켜 볼 자리도 찾는다
function chase(C, dt, yaw) {
  const { cam, K, camera: c } = C, M = C.move.cam, dist = K.dist * cam.zoom * cam.far,
    a = clamp((K.tilt ?? .2) + cam.op - Math.max(0, cam.pitch) * .55 + cam.dip, -1.0, 1.35);
  M.follow(C, LK, dt);
  let face = yaw, p = a;
  if (cam.first) {
    cam.side = cam.lift = cam.vs = cam.vl = cam.see = cam.hold = 0;
    cam.to = null;
  }
  if (cam.foot) dodge(C, dt, yaw, a, dist);
  else if (cam.side || cam.lift) {
    cam.to = null;
    cam.vs = cam.vl = 0;
    cam.side = Math.abs(cam.side) < .002 ? 0 : damp(cam.side, 0, dt, .4);
    cam.lift = Math.abs(cam.lift) < .002 ? 0 : damp(cam.lift, 0, dt, .4);
  }
  if (cam.foot || cam.side || cam.lift) {
    face += cam.side;
    p = Math.min(1.45, a + cam.lift);
  }
  B.set(-Math.cos(face) * Math.cos(p), Math.sin(p), Math.sin(face) * Math.cos(p));
  // 사이에 벽이 있으면 당긴다(지나가는 사람과 나무줄기에는 당기지 않는다). 네 귀퉁이까지 보아 모서리가 화면을 가리지 않게 한다
  const see = (d, far, edge) => {
      const h = C.solid.ray(LK, d, far, !!M.round);
      return h ? M.stop(h.d, edge) : Infinity;
    },
    hd = see(B, dist + .25, false);
  R1.set(Math.sin(face), 0, Math.cos(face));
  const beside = w => {
    let f = Math.min(dist, hd);
    for (const s of [-w, w]) {
      T1.copy(B)
        .multiplyScalar(dist)
        .addScaledVector(R1, s * dist);
      const l = T1.length();
      f = Math.min(f, see(T1.multiplyScalar(1 / l), l, true));
    }
    return f;
  };
  let free = beside(.16);
  if (M.slim && free < .5) free = Math.max(free, Math.min(.5, beside(M.slim)));
  cam.free = cam.first ? free : free < cam.free ? damp(cam.free, free, dt, .045) : damp(cam.free, free, dt, cam.gone ? .12 : .55);
  if (cam.free > hd) cam.free = hd;      // 좁은 틈에서는 양옆이 화면에 들어와도 몸이 보이는 쪽이 낫다
  c.position.copy(LK).addScaledVector(B, cam.free);
  const g = C.solid.ground?.(c.position.x, c.position.z);
  if (g !== undefined && c.position.y < g + M.over) c.position.y = g + M.over;
}

// 따라가는 점 a가 p에서 r보다 멀어지지 않게 한다
export function tether(a, p, r) {
  const d = a.distanceTo(p);
  if (d > r) a.lerp(p, 1 - r / d);
}

// 켜기 전의 화면에서 따라가는 화면으로 짧게 옮겨 간다. 사이에 벽이 있으면 돌아가는 길(m)로 가고, 그것도 막혔으면 벽을 지난 데서 시작한다
function settle(C, dt) {
  const c = C.camera, G = C.cam.glide, S = C.solid;
  if (!G.T) {
    const a = G.p.clone(), b = c.position.clone(),
      clear = (p, q) => {
        const l = T2.subVectors(q, p).length();
        return l < .3 || !S.ray(T3.copy(p), T2.multiplyScalar(1 / l), l, false);
      },
      k = a.clone().sub(C.pos), l = k.length();
    k.multiplyScalar(1 / (l || 1));
    C.fov = G.fov;
    if (a.distanceTo(b) < 3000 && !clear(b, a)) {
      const bow = m => {
        let p = a;
        for (let i = 1; i < 11; i++) {
          const u = i / 10,
            q = V()
              .lerpVectors(a, m, u)
              .lerp(V().lerpVectors(m, b, u), u);
          if (!clear(p, q)) return false;
          p = q;
        }
        return true;
      };
      G.m = [[2, .5], [2, 2.5], [5, 6], [8, 14], [12, 30]]
        .filter(([r]) => r < l * .8)
        .map(([r, h]) =>
          k
            .clone()
            .multiplyScalar(r)
            .add(C.pos)
            .setY(C.pos.y + k.y * r + h),
        )
        .find(bow);
      if (!G.m) {
        const h = S.ray(b, T2.subVectors(a, b).normalize(), a.distanceTo(b), false);
        if (h) G.p.copy(b).addScaledVector(T2, Math.max(0, h.d - .4));
      }
    }
    G.T = clamp(.45 + G.p.distanceTo(b) / 90, .5, 1.5);
    const f = G.p.distanceTo(b);
    if (f > 3000) {
      G.T = 2.4;
      G.far = f / 3;
    }
  }
  G.t += dt;
  let u = step01(0, 1, G.t / G.T);
  if (G.far && !G.m) {
    const w = u;
    u = 1 - (G.far ** (1 - w) - 1) / (G.far - 1);
  }
  if (G.m) {
    T2.lerpVectors(G.p, G.m, u);
    c.position.lerpVectors(G.m, c.position, u).lerpVectors(T2, c.position, u);
  } else c.position.lerpVectors(G.p, c.position, u);
  Q9.copy(c.quaternion);
  c.quaternion.copy(G.q).slerp(Q9, u);
  c.updateMatrixWorld();
  if (u >= 1) C.cam.glide = null;
}

// 뒤가 막혔을 때 카메라를 돌려 볼 각
const TURNS = [0, .45, -.45, .9, -.9, 1.4, -1.4, 2, -2, 2.7, -2.7];

// 걷거나 땅에 내려앉은 동물의 뒤가 막혔을 때 카메라를 둘 자리를 고른다. 위로 들거나(C.lift) 옆으로 돌려(C.side), 멀리서 볼 수 있으면서 덜 옮기는
//   쪽으로 간다
//   낮은 기단 옆에 붙어 서면 등은 보여도 머리가 돌에 가린다. 머리(head)가 가리는 쪽은 그만큼 덜 고른다(veiled)
function dodge(C, dt, yaw, a, dist) {
  const cam = C.cam, S = C.solid, M = C.move.cam, up = !!C.wall;
  cam.see -= dt;
  cam.hold -= dt;
  if (cam.see <= 0 || (cam.gone && !cam.lost)) {
    cam.see = .05;
    const m = Math.min(.25, S.ray(LK, T2.copy(C.vel).normalize(), .4, false)?.d ?? 1),
      next = C.vel.lengthSq() > .1 && m === .25 ? N2.copy(LK).addScaledVector(C.vel, .25) : null;
    const at = (o, y, p, far) => {
        const h = S.ray(o, T1.set(-Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p)), far, !!M.round);
        return h ? h.d : far;
      },
      face_ = up || !M.head ? null : M.head(C, HD),
      veiled = (y, p) => {
        T3.set(-Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p))
          .multiplyScalar(dist)
          .add(LK)
          .sub(face_);
        const l = T3.length();
        return !!S.ray(face_, T3.multiplyScalar(1 / l), l, false);
      },
      one = (y, p) => {
        const o = Math.min(at(LK, y, p, dist + .1), next ? at(next, y, p, dist + .1) : 9);
        return face_ && o > dist * .62 && veiled(y, p) ? dist * .62 : o;
      },
      wide = (y, p) => {
        const o = one(y, p), w = e => Math.min(o, at(LK, y, p - e, dist), at(LK, y - e, p, dist), at(LK, y + e, p, dist)) / dist,
          f = w(.16);
        return f < .4 && o > .3 ? Math.max(f, Math.min(.4, w(.05))) : f;
      },
      cost = (y, p) =>
        (.09 * Math.abs(y) + (cam.gone ? .22 : .05) * Math.abs(y - cam.side) + .07 * Math.abs(p)) * (base < .35 ? .4 : 1);
    if (cam.gone && !cam.lost) cam.hold = 0;
    cam.lost = cam.gone;
    const now = cam.to, base = wide(yaw, a), kept = now && wide(yaw + now[0], a + now[1]) - cost(...now);
    cam.fine = base > .9 ? (cam.fine ?? 0) + .05 : 0;
    if (base > .8 && (!now || cam.fine > .3)) cam.to = null;
    else if ((base <= .8 || kept < .6) && !(cam.hold > 0 && Math.abs(cam.side - now?.[0]) > .15)) {
      const L = [];
      for (const p of up ? [0, -.35, -.7, .3] : [0, .3, .6, .9, 1.15, -.3])
        if (a + p < 1.42 && a + p > -.9)
          for (const y of cam.drag || (base > .62 && !now?.[0]) ? [0] : TURNS)
            L.push([y, p, Math.min(1, one(yaw + y, a + p) / dist) - cost(y, p)]);
      L.sort((x, y) => y[2] - x[2]);
      let best = kept ?? -1, to = null;
      const more = best < .3 ? .03 : .1;
      for (const o of L.slice(0, 10)) {
        if (o[2] < best + more) break;
        const v = wide(yaw + o[0], a + o[1]) - cost(o[0], o[1]);
        if (v > best + more) {
          best = v;
          to = o;
        }
      }
      if (to) {
        cam.to = to;
        cam.hold = .35;
      }
    }
  }
  const [y, p] = cam.to ?? [0, 0];
  if (cam.first) {
    cam.side = y;
    cam.lift = p;
    cam.vs = cam.vl = 0;
    return;
  }
  // 천천히 떠나 천천히 멈춘다. 몸이 가려질 만큼 막혔을 때만 서두른다
  const gone = cam.gone, w = gone ? 24 : cam.free < .5 ? 13 : cam.to ? 8 : 4, m = gone ? 9 : 4, n = Math.ceil(dt * 60 - .01), h = dt / n;
  for (let i = 0; i < n; i++) {
    cam.vs = clamp(cam.vs + (w * w * (y - cam.side) - 2 * w * cam.vs) * h, -m, m);
    cam.side += cam.vs * h;
    cam.vl = clamp(cam.vl + (w * w * (p - cam.lift) - 2 * w * cam.vl) * h, -3, 3);
    cam.lift += cam.vl * h;
  }
}

// 옆으로 돌린 만큼을 원래 방향으로 삼는다. 키를 새로 누를 때, 그때 보이는 화면이 앞뒤 좌우의 기준이 되게 한다
export function steer(C, I) {
  const cam = C.cam, a = Math.hypot(I.x, I.y) > .12 ? Math.atan2(I.x, I.y) : 9;
  if (a !== 9 && (cam.key === undefined || cam.key === 9 || Math.abs(wrap(a - cam.key)) > .4)) {
    const y = cam.side ?? 0;
    cam.yaw += y;
    cam.side = 0;
    if (cam.to) cam.to = [cam.to[0] - y, cam.to[1]];
    cam.key = a;
  }
  if (a === 9) cam.key = 9;
}

// 카메라 앞 r 안에, 화면 네 귀퉁이와 가운데 쪽으로 무엇이 있는지. 벽뿐 아니라 둥근 것과 수면, 땅까지 본다
export function shut(C, c, r) {
  c.updateMatrixWorld();
  const t = Math.tan((c.fov * Math.PI) / 360), S = C.solid, o = c.position;
  return [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([x, y]) => {
    const d = T1.set(x * t * c.aspect, y * t, -1), l = d.length();
    d.divideScalar(l).transformDirection(c.matrixWorld);
    return S.ground?.(o.x + d.x * l * r, o.z + d.z * l * r) > o.y + d.y * l * r || S.ray(o, d, l * r, true);
  });
}

// 눈이 벽을 뚫지 않게 한다: 몸 가운데(높이 h)에서 눈까지 훑어 벽 앞에서 멈추고, 벽에서 r만큼 뗀다
export function peek(C, e, h, r) {
  const o = T1.set(0, h, 0), s = C.solid;
  if (C.wall) o.applyQuaternion(C.body.root.quaternion);
  o.add(C.pos);
  for (let i = 0; i < 2; i++) {
    const l = T2.subVectors(e, o).length();
    if (l < 1e-4) return;
    const q = s.ray(o, T2.multiplyScalar(1 / l), l + .02, true);
    if (q) e.copy(o).addScaledVector(T2, Math.max(0, q.d - (i && r > .1 ? .07 : .02)));
    if (!i) s.push(e, r);
  }
}

export function toggleEyes(C) {
  C.eyes = !C.eyes;
  C.cam.first = true;
  C.cam.oy = C.cam.op = 0;
  C.eyeBtn?.classList.toggle('dn', C.eyes);
}
