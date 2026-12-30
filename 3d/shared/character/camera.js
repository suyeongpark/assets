// 카메라. C는 Character이고, 카메라의 상태는 C.cam에 있다
//   at 따라가는 점   yaw pitch roll 방향   oy op 끌어서 돌린 각   zoom 당긴 정도   free 벽에 막히지 않는 거리   side lift 막혔을 때 비킨 각
//   idle 끌지 않은 시간   gaze 보여 줄 방위   glide 켤 때 옮겨 가는 길   first 이번 화면에 새로 놓는다
import * as THREE from 'three';
import { wrap, clamp, step01, damp, V } from './maths.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const B = V(), E = V(), HD = V(), LK = V(), N2 = V(), Q9 = new THREE.Quaternion(), R1 = V(), T1 = V(), T2 = V(), T3 = V();

// ── 카메라: 뒤에서 따라가거나 동물의 눈으로 본다
export function film(C, dt) {
  const c = C.camera, cam = C.cam, K = C.K, S = C.S, fly = C.mode === 'fly', moving = Math.hypot(C.vel.x, C.vel.z) > .15,
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  cam.idle += cam.drag ? 0 : dt;
  if (cam.first) {
    cam.at.copy(C.pos);
    cam.yaw = C.yaw;
    cam.roll = 0;
    cam.free = K.dist * cam.zoom;
  }
  if (fly || C.eyes) {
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
      if (fly || C.eyes) cam.oy += wrap(g.yaw - cam.yaw - cam.oy) * k;
      else cam.yaw += wrap(g.yaw - cam.yaw) * k;
      cam.op += (-.12 - cam.op) * k;
    }
  }
  const want = C.eyes ? (fly ? 58 : 62) : K.fov + (fly ? 8 * step01(14, 34, S.stoop?.v ?? S.speed ?? 0) : 0),
    tall = innerWidth < innerHeight ? 12 : 0;
  C.fov = cam.first && !cam.glide ? want + tall : damp(cam.first ? cam.glide.fov : C.fov, want + tall, dt, .5);
  if (Math.abs(c.fov - C.fov) > .01) c.fov = C.fov;
  const pitch = fly ? (S.stoop ? S.stoop.g : clamp((C.vel.y ?? 0) * .028, -.5, .4)) : 0;
  cam.pitch = cam.first ? pitch : damp(cam.pitch, pitch, dt, .35);
  cam.mate = cam.first ? 0 : damp(cam.mate ?? 0, S.mate && !C.eyes ? (S.mate.look ?? 0) * S.row : 0, dt, 1);
  const yaw = cam.yaw + cam.oy + cam.mate;
  C.body.root.visible = !C.eyes;
  if (C.eyes) {
    const e = C.body.eye(E);
    toWorld(C, e);
    if (cam.first) cam.at.copy(e);
    cam.at.x = damp(cam.at.x, e.x, dt, .02);
    cam.at.z = damp(cam.at.z, e.z, dt, .02);
    cam.at.addScaledVector(C.vel, dt * .0);
    cam.at.y = damp(cam.at.y, e.y, dt, fly ? .05 : .12);
    const far = cam.at.distanceTo(e);
    if (far > .12) cam.at.lerp(e, 1 - .12 / far);
    peek(C, cam.at, fly ? Math.max(K.high, .12) : .18, fly ? .2 : .05);
    // 가파른 물결에서 눈이 물에 잠기지 않게 한다
    if (S.swim)
      for (const k of [0, .3])
        cam.at.y = Math.max(cam.at.y, C.solid.water(cam.at.x + Math.cos(yaw) * k, cam.at.z - Math.sin(yaw) * k) + .085);
    C.veil = S.perch ? 0 : .9;
    const a = clamp(cam.pitch * .8 - cam.op * 1 - (fly ? .1 : S.climb ? -.9 : .02), -1.35, 1.35);
    c.position.copy(cam.at);
    LK.set(Math.cos(yaw) * Math.cos(a), Math.sin(a), -Math.sin(yaw) * Math.cos(a)).add(c.position);
    cam.roll = damp(cam.roll, fly && !calm ? (S.bank ?? 0) * .3 : 0, dt, .2);
  } else {
    // 몸을 조금 늦게 따라간다. 높이는 더 천천히 따라가 계단에서 덜컥거리지 않는다
    const hgt = K.look ?? .1, k = 1 - Math.exp(-dt / (fly ? .05 : .07));
    if (S.climb && !cam.first) {
      cam.at.x += C.pos.x - cam.pp.x;
      cam.at.z += C.pos.z - cam.pp.z;
    } else cam.at.addScaledVector(C.vel, dt);
    (cam.pp ??= V()).copy(C.pos);
    cam.at.x += (C.pos.x - cam.at.x) * k;
    cam.at.z += (C.pos.z - cam.at.z) * k;
    if (!fly) {
      cam.vy = cam.first ? 0 : damp(cam.vy, clamp((C.pos.y - cam.py) / Math.max(dt, .001), -6, 6), dt, .14);
      cam.py = C.pos.y;
      cam.at.y += (cam.vy - C.vel.y) * dt;
    }
    cam.at.y += (C.pos.y - cam.at.y) * (1 - Math.exp(-dt / (fly ? .06 : .16)));
    if (!fly) cam.at.y = clamp(cam.at.y, C.pos.y - .12, C.pos.y + .02 + .3 * cam.free);
    if (cam.at.distanceTo(C.pos) > .6) cam.at.lerp(C.pos, 1 - .6 / cam.at.distanceTo(C.pos));
    const to = S.land?.to,
      dip =
        fly && !S.perch
          ? Math.max(
              to ? .62 * Math.atan2(C.pos.y - to.y, Math.hypot(to.x - C.pos.x, to.z - C.pos.z) + .8) : 0,
              -(S.pitch ?? 0) * 1.1,
              S.stoop ? -S.stoop.g * 1.12 : 0,
              0,
            )
          : 0;
    cam.dip = cam.first ? dip : damp(cam.dip, dip, dt, S.stoop && !S.stoop.out ? .17 : .3);      // 내려갈 때는 위로 올라가, 배가 아니라 등과 내려앉을 곳이 보이게 한다
    const a = clamp((K.tilt ?? .2) + cam.op - Math.max(0, cam.pitch) * .55 + cam.dip, -1.0, 1.35),
      dist =
        K.dist *
        cam.zoom *
        (fly
          ? (1 + .35 * step01(10, 34, S.speed ?? 0)) *
            (cam.near_ = cam.first ? 1 : damp(cam.near_ ?? 1, S.stoop && !S.stoop.out ? .72 : 1, dt, .35)) *
            (1 - .5 * (cam.leaf = cam.first ? 0 : damp(cam.leaf ?? 0, S.land?.under && S.land.high > 2.5 ? 1 : 0, dt, .22)))
          : 1 + .25 * (cam.wall ?? 0));
    LK.copy(cam.at);
    LK.y += hgt;
    if (S.climb) {
      cam.wn ??= V();
      (cam.wall ?? 0) < .02 ? cam.wn.copy(S.climb.n) : cam.wn.lerp(S.climb.n, 1 - Math.exp(-dt / .15));
    }
    cam.wall = cam.first ? 0 : damp(cam.wall ?? 0, S.climb ? 1 : 0, dt, .18);
    if (cam.wall > .001) LK.addScaledVector(cam.wn, cam.wall * .17).y -= cam.wall * .1;
    B.set(-Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a));
    cam.roll = damp(cam.roll, fly && !calm ? (S.bank ?? 0) * .1 : 0, dt, .3);
    // 사이에 벽이 있으면 당긴다(지나가는 사람과 나무줄기에는 당기지 않는다). 네 귀퉁이까지 보아 모서리가 화면을 가리지 않게 한다
    let face = yaw, p = a;
    const foot = !fly || (S.perch && !S.spot);
    if (fly && (cam.first || cam.see === undefined)) {
      cam.side = cam.lift = cam.vs = cam.vl = cam.see = cam.hold = 0;
      cam.to = null;
      cam.lost = false;
    }
    if (!fly) peek(C, LK, .18, .05);
    if (foot) dodge(C, dt, yaw, a, dist);
    else if (cam.side || cam.lift) {
      cam.to = null;
      cam.vs = cam.vl = 0;
      cam.side = Math.abs(cam.side) < .002 ? 0 : damp(cam.side, 0, dt, .4);
      cam.lift = Math.abs(cam.lift) < .002 ? 0 : damp(cam.lift, 0, dt, .4);
    }
    if (foot || cam.side || cam.lift) {
      face += cam.side;
      p = Math.min(1.45, a + cam.lift);
    }
    B.set(-Math.cos(face) * Math.cos(p), Math.sin(p), Math.sin(face) * Math.cos(p));
    const see = (d, far, gap) => {
        const h = C.solid.ray(LK, d, far, fly);
        return h ? (fly ? Math.max(.12, h.d - gap) : Math.max(h.d * .5, h.d - gap)) : Infinity;
      },
      hd = see(B, dist + .25, fly ? .22 : .1);
    R1.set(Math.sin(face), 0, Math.cos(face));
    const beside = w => {
      let f = Math.min(dist, hd);
      for (const s of [-w, w]) {
        T1.copy(B)
          .multiplyScalar(dist)
          .addScaledVector(R1, s * dist);
        const l = T1.length();
        f = Math.min(f, see(T1.multiplyScalar(1 / l), l, .12));
      }
      return f;
    };
    let free = beside(.16);
    if (!fly && free < .5) free = Math.max(free, Math.min(.5, beside(.05)));
    cam.free = cam.first ? free : free < cam.free ? damp(cam.free, free, dt, .045) : damp(cam.free, free, dt, cam.gone ? .12 : .55);
    if (cam.free > hd) cam.free = hd;      // 좁은 틈에서는 양옆이 화면에 들어와도 몸이 보이는 쪽이 낫다
    C.veil = fly
      ? cam.free * (S.perch ? .6 : 1) + (cam.veil = damp(cam.veil ?? 0, S.perch ? 0 : S.land || S.under ? 1.7 : .4, dt, .25))
      : 0;
    c.position.copy(LK).addScaledVector(B, cam.free);
    const g = C.solid.ground?.(c.position.x, c.position.z);
    const lo = g + (fly ? .25 : .06);
    if (g !== undefined && c.position.y < lo) c.position.y = lo;
    C.body.root.visible = fly ? cam.free > (K.near ?? .3) : !within(C, c.position, K.hide);
    cam.gone = foot && !C.body.root.visible;
  }
  c.up.set(0, 1, 0);
  if (Math.abs(cam.roll) > 1e-4) {
    T1.subVectors(LK, c.position).normalize();
    c.up.applyAxisAngle(T1, cam.roll);
  }
  cam.rise = damp(cam.rise ?? 0, cam.gaze && !fly && !C.eyes ? .3 : 0, dt, .9);
  if (cam.rise > .002) LK.y += cam.rise * LK.distanceTo(c.position);      // 걷는 동물의 뒤에서는 카메라가 땅에 막혀 더 내려가지 못하므로 바라보는 점을 올린다
  c.lookAt(LK);
  c.near = C.eyes
    ? fly && !tight(C, c, .24) && !(S.swim && shut(C, c, .16))
      ? .12
      : .03
    : fly
      ? S.perch
        ? .08
        : .2
      : clamp(cam.free * .15, .03, .12);
  if (C.clip) {
    const m = C.eyes ? (fly ? C.clip : 0) : Math.min(C.clip, cam.free * .4);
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
// 낮은 기단 옆에 붙어 서면 등은 보여도 머리가 돌에 가린다. 머리가 가리는 쪽은 그만큼 덜 고른다(veiled)
function dodge(C, dt, yaw, a, dist) {
  const cam = C.cam, S = C.solid, up = !!C.S.climb, bird = C.mode === 'fly';
  if (cam.first) {
    cam.side = cam.lift = 0;
    cam.to = null;
    cam.see = cam.hold = 0;
  }
  cam.see -= dt;
  cam.hold -= dt;
  if (cam.see <= 0 || (cam.gone && !cam.lost)) {
    cam.see = .05;
    const m = Math.min(.25, S.ray(LK, T2.copy(C.vel).normalize(), .4, false)?.d ?? 1),
      next = C.vel.lengthSq() > .1 && m === .25 ? N2.copy(LK).addScaledVector(C.vel, .25) : null;
    const at = (o, y, p, far) => {
        const h = S.ray(o, T1.set(-Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p)), far, bird);
        return h ? h.d : far;
      },
      face_ = bird || up ? null : HD.set(C.pos.x + Math.cos(C.yaw) * .25, C.pos.y + .3 + (C.S.hf ?? 0), C.pos.z - Math.sin(C.yaw) * .25),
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

// 점 e가 몸(꼬리뿌리에서 머리까지) 둘레 r 안인지
function within(C, e, r) {
  const b = C.body.root;
  T1.copy(e).sub(b.position).applyQuaternion(Q9.copy(b.quaternion).invert());
  T1.x -= clamp(T1.x, -.2, .25);
  T1.y -= .2;
  return T1.lengthSq() < r * r;
}

// 카메라 앞 r 안에, 화면 네 귀퉁이와 가운데 쪽으로 벽이 있는지
function tight(C, c, r) {
  c.updateMatrixWorld();
  const t = Math.tan((c.fov * Math.PI) / 360);
  return [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([x, y]) =>
    C.solid.ray(
      c.position,
      T1.set(x * t * c.aspect, y * t, -1)
        .normalize()
        .transformDirection(c.matrixWorld),
      r,
      false,
    ),
  );
}

// tight와 같되 둥근 것과 수면, 땅까지 본다
function shut(C, c, r) {
  c.updateMatrixWorld();
  const t = Math.tan((c.fov * Math.PI) / 360), S = C.solid, o = c.position;
  return [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([x, y]) => {
    const d = T1.set(x * t * c.aspect, y * t, -1), l = d.length();
    d.divideScalar(l).transformDirection(c.matrixWorld);
    return S.ground?.(o.x + d.x * l * r, o.z + d.z * l * r) > o.y + d.y * l * r || S.ray(o, d, l * r, true);
  });
}

// 눈이 벽을 뚫지 않게 한다: 몸 가운데(높이 h)에서 눈까지 훑어 벽 앞에서 멈추고, 벽에서 r만큼 뗀다
function peek(C, e, h, r) {
  const o = T1.set(0, h, 0), s = C.solid;
  if (C.S.climb) o.applyQuaternion(C.body.root.quaternion);
  o.add(C.pos);
  for (let i = 0; i < 2; i++) {
    const l = T2.subVectors(e, o).length();
    if (l < 1e-4) return;
    const q = s.ray(o, T2.multiplyScalar(1 / l), l + .02, true);
    if (q) e.copy(o).addScaledVector(T2, Math.max(0, q.d - (i && r > .1 ? .07 : .02)));
    if (!i) s.push(e, r);
  }
}

function toWorld(C, v) {
  return v.applyQuaternion(C.body.root.quaternion).add(C.body.root.position);
}

export function toggleEyes(C) {
  C.eyes = !C.eyes;
  C.cam.first = true;
  C.cam.oy = C.cam.op = 0;
  C.eyeBtn?.classList.toggle('dn', C.eyes);
}
