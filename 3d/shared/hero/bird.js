// 새. 몸의 막대, 부리와 발, 깃의 자리와 무늬는 종마다 표(FORM)에 적고(kestrel.js, gull.js, crane.js), 여기서는 그것으로 만들고 움직인다
//
// ── 표에 적는 것. 자리는 [앞, 위, 옆][m]이고 size를 곱하기 전의 값이다. 각은 라디안
//   size      전체의 배율
//   neck head tail thigh tarsus foot   관절
//   eye       눈알
//   look      눈으로 볼 때의 카메라
//   bald      깃을 심지 않는 눈둘레
//   lid       눈둘레의 색
//   face      깃이 끝나는 부리 앞
//   up        앉아 있을 때 목을 빼는 만큼
//   sole      발목에서 바닥까지
//   cuts      깃이 눈을 덮지 않게 비우는 공 [자리, 반지름]
//   tuck      날 때 접은 다리의 각도(넓적다리, 정강이, 발)와 정강이를 줄이는 배율
//   beat      초당 날갯짓 [느릴 때, 세게 칠 때]
//   rump      꼬리깃이 나는 자리
//   fan       꼬리를 접었을 때 벌어진 정도
//   girth     접은 날개를 얹는 몸통의 굵기
//   taper     그 굵기가 꼬리 쪽에서 줄어드는 만큼
//   wrist     접은 날개의 끝깃이 시작하는 자리
//   long      앞날 쪽으로 치우치지 않는 깃을 고르는 셰이더의 조건
//   wing      날개 { root 어깨, arm 위팔 아래팔 손의 길이, yaw 폈을 때 꺾인 각도, lift 들린 각도, sag 활공할 때 끝이 처지는 각도,
//             stiff 세게 칠 때 펴지는 정도, swing 치는 폭 }
//   rods(J)   살의 막대
//   paint(Rn) 자리마다 [색, 깃의 무늬, 깃의 크기]
//   kinds     깃의 무늬를 그리는 셰이더
//   shaft shade   깃대의 색과 깃의 그늘
//   soft      깃마다의 밝기 차이
//   under     깃 밑 살의 밝기
//   matte     윤기
//   parts     부리와 눈과 발
//   feathers(put)   날개와 꼬리의 깃
//
// ── 골라 쓰는 것
//   mesh      살의 그물눈
//   tries     깃을 심어 보는 횟수
//   lay(p, n, d)    겉깃이 눕는 쪽 d를 고친다
//   stance    { q, h, tail } 앉았을 때 몸을 더 세우고 들고 꼬리를 드는 값
//   hock      -1이면 앉았을 때 발목이 뒤로 꺾인다
//   snap      올려 칠 때 빨라지는 정도
//   bones(목록)     뼈를 더하거나 바꾼다
//   move(R, s, S, dt)   관절을 다 돌린 뒤 덧붙이는 몸짓
//
// ── 매끈한 몸
//   hull      머리에서 꼬리까지의 마디(rods 대신)
//   chain     hull의 여섯째 값이 가리키는 뼈의 차례
//   skin      몸을 칠하는 셰이더(paint와 겉깃 대신)
//   horn      부리를 칠하는 셰이더
//   iris      홍채의 색
//
// ── 막 날개 vane(feathers 대신). t 어깨 0 손목 1, h 손목 0 손끝 1, q 앞날 0 깃 끝 1
//   n         [팔의 깃, 첫째날개깃]의 수
//   len lead  뼈에서 깃 끝까지, 앞날까지의 길이[m]
//   an        [어깨, 손목, 손끝(손뼈에서 벗어나는 각), 부채가 펴지는 빠르기]
//   curve     뒤로 휘는 각
//   camber thick   단면의 휨과 두께
//   notch     [깃 끝 사이가 파이는 깊이(길이의 배수), 날카로움]
//   rise      깃 끝이 위로 휘는 정도
//   rows lining    윗면과 아랫면의 덮깃 줄 [팔에서 끝나는 q, 손에서 끝나는 q, 깃의 수, 둥근 정도]
//   paint     깃을 칠하는 셰이더
//   seam layer mottle   깃 사이의 금, 덮깃의 그늘, 깃마다의 밝기 차이
//   shut      접을 때 오므리는 각
//   droop twist pitch wrist   끝의 처짐, 칠 때의 비틀림, 들린 각, 손목이 둥근 정도
//   fold      접은 자리: arm(t, q) hand(h, q)가 [앞, 몸 둘레의 각(0 등, π 배), 몸에서 뜬 높이]를, body(x)가 그 자리의 둘레 [위, 위로, 아래로,
//             옆으로]를 준다(null이면 hull에서). cross [왼쪽을 얹는 높이, 끝을 가운데로 모으는 만큼]
//   tail      { n 깃의 수, at 뿌리의 자리, base 뿌리의 반너비, len(가운데 0 가장자리 1), fan [접었을 때, 폈을 때], notch, arch, bend,
//             drop 멈출 때 기우는 각 }
import * as THREE from 'three';
import { rng } from '../noise.js';
import { V, damp as ease, mix, clamp, TAU, wrap, step01 } from '../character/maths.js';
import { flying } from '../character/move/flying.js';
import { birdMat, PLUMEV, PLUME, ROWS, TOPQ, LOWQ, sheetMat } from './bird-mat.js';
import { rig, hull, flesh, hardMat, skinned, Parts, girth } from './mesh.js';

// 막 날개의 그물: 팔을 나누는 수, 첫째날개깃 하나를 나누는 수
export const NA = 20;
const NTIP = 3;

// 셈에 쓰는 그릇
export const A = { x: V(), y: V(), z: V(), p: V(), q: V(), u: V(), v: V() };
const turnZ = (v, r) => {
  const c = Math.cos(r), s = Math.sin(r), x = v.x * c - v.y * s;
  v.y = v.x * s + v.y * c;
  v.x = x;
};

export class Bird {
  static MOVE = flying;
  constructor(std, { emit = '' } = {}) {
    this.std = std;
    this.emit = emit;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.F = this.constructor.FORM;
    this.root.scale.setScalar(this.F.size);
    this.s = { flap: 0, amp: 0, fold: 0, fan: .1, leg: 0, pitch: 0, bank: 0, head: V(), t: 0, tw: 0, sw: 0 };
  }
  *build() {
    const { F, std } = this, { lay } = F, soft = F.soft ?? 1, under = F.under ?? .62,
      matte = F.matte && { occ: `reflectedLight.directSpecular*=${F.matte}; reflectedLight.indirectSpecular*=${F.matte};` },
      side = (p, s) => [p[0], p[1], p[2] * s],
      R = (this.R = rig(
        (F.bones ?? (l => l))([
          ['body', null, [0, 0, 0]],
          ['neck', 'body', F.neck],
          ['head', 'neck', F.head],
          ['tail', 'body', F.tail],
          ...[1, -1].flatMap(s => {
            const q = s > 0 ? 'L' : 'R';
            return [
              ['thigh' + q, 'body', side(F.thigh, s)],
              ['tarsus' + q, 'thigh' + q, side(F.tarsus, s)],
              ['foot' + q, 'tarsus' + q, side(F.foot, s)],
              ['lid' + q, 'head', side(F.eye, s)],
            ];
          }),
        ]),
      )),
      J = R.id, Rn = rng(12);
    // 몸
    const f = F.hull
      ? hull(
          F.hull,
          (F.chain ?? ['tail', 'body', 'neck', 'head']).map(n => J[n]),
        )
      : yield* flesh(F.rods(J), { h: .0042, k: .0045, kw: .01, cuts: F.cuts, ...F.mesh });
    this.rows = f.rows;
    this.hard = F.skin ? birdMat(std, this.emit, F) : hardMat(std, this.emit);
    // [색, 무늬, 크기]
    const paint = F.paint?.(Rn), [ex, ey, ez] = F.bald ?? F.eye,
      bald = (p, r) => Math.hypot(p[0] - ex, p[1] - ey, Math.abs(p[2]) - ez) < r;
    if (!F.skin) {
      // 겉깃: 겉면에 고르게 뿌린 작은 깃. 꼬리 쪽으로 눕고 조금씩 겹친다
      const area = [], P = f.p, N = f.n, I = f.i;
      let tot = 0;
      for (let i = 0; i < I.length; i += 3) {
        const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map(k => P[b + k] - P[a + k]),
          v = [0, 1, 2].map(k => P[c + k] - P[a + k]);
        tot += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
        area.push(tot);
      }
      const cell = new Map(), key = (x, y, z) => Math.floor(x / .012) * 4096 + Math.floor(y / .012) * 64 + Math.floor(z / .012),
        picks = [];
      yield;
      for (let tr = 0; tr < (F.tries ?? 24000); tr++) {
        if (tr % 1200 === 1199) yield;
        const r = Rn() * tot;
        let lo = 0, hi = area.length - 1;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          area[m] < r ? (lo = m + 1) : (hi = m);
        }
        let a = Rn(), b = Rn();
        if (a + b > 1) {
          a = 1 - a;
          b = 1 - b;
        }
        const t = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]], w = [1 - a - b, a, b],
          g = A => [0, 1, 2].map(k => A[t[0] * 3 + k] * w[0] + A[t[1] * 3 + k] * w[1] + A[t[2] * 3 + k] * w[2]), p = g(P), n = g(N);
        if (bald(p, .007) || p[0] > F.face) continue;
        const [c, kind, size] = paint(...p, n[1]), d = size * .4, near = [];
        for (let x = -1; x < 2; x++)
          for (let y = -1; y < 2; y++)
            for (let z = -1; z < 2; z++) near.push(...(cell.get(key(p[0] + x * .012, p[1] + y * .012, p[2] + z * .012)) ?? []));
        if (near.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < d)) continue;
        const k = key(...p);
        if (!cell.has(k)) cell.set(k, []);
        cell.get(k).push(p);
        picks.push({ p, n, c, kind, size, v: t[w.indexOf(Math.max(...w))] });
      }
      {
        const pos = [], nor = [], F = [], T = [], C = [], si = [], sw = [], idx = [], n = V(), d = V(), s = V(), up = V(), q = V(), M = 3,
          K = 2;
        let done = 0;
        for (const { p, n: nn, c, kind, size, v } of picks) {
          if (++done % 90 === 0) yield;
          n.set(...nn).normalize();
          const leg = p[1] < -.04 && p[0] > -.03;
          d.set(leg ? -.35 : -1, leg ? -1 : 0, 0);
          lay?.(p, nn, d);
          d.addScaledVector(n, -d.dot(n)).normalize();
          s.crossVectors(d, n).normalize();
          const L = size * (1.05 + .3 * Rn()), W = size * (.36 + .06 * Rn()), o = pos.length / 3, rn = Rn(),
            tone = 1 + (.26 * Rn() - .14) * soft, sk = (Rn() - .5) * .25;
          d.addScaledVector(s, sk).normalize();
          s.crossVectors(d, n).normalize();
          for (let i = 0; i <= M; i++)
            for (let j = -K; j <= K; j++) {
              const t = i / M, e = j / K, w = W * Math.min(1, .45 + t * 2.2) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3.2)));
              q.set(...p)
                .addScaledVector(d, t * L - L * .16)
                .addScaledVector(s, e * w)
                .addScaledVector(n, .0007 + t * (1 - t * .6) * L * .115 * soft - e * e * w * .2);
              pos.push(q.x, q.y, q.z);
              up.copy(n)
                .addScaledVector(d, .13 * (t - .35) * soft)
                .addScaledVector(s, e * .2 * soft)
                .normalize();
              nor.push(up.x, up.y, up.z);
              F.push(t, e, L, W);
              T.push(kind, tone, rn, 1);
              C.push(...c);
              for (let k = 0; k < 4; k++) {
                si.push(f.si[v * 4 + k]);
                sw.push(f.sw[v * 4 + k]);
              }
            }
          for (let i = 0; i < M; i++)
            for (let j = 0; j < K * 2; j++) {
              const a = o + i * (K * 2 + 1) + j, b = a + K * 2 + 1;
              idx.push(a, a + 1, b, a + 1, b + 1, b);
            }
        }
        const g = new THREE.BufferGeometry();
        for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['aF', F, 4], ['aT', T, 4], ['aC', C, 3], ['skinWeight', sw, 4]])
          g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        g.setIndex(idx);
        yield;
        const m = std(
          { roughness: .78, side: THREE.DoubleSide },
          {
            vpars: 'attribute vec4 aF,aT; attribute vec3 aC; ' + PLUMEV, vert: 'vF=aF; vT=aT; vFc=aC;', ...matte, pars: PLUMEV,
            albedo: PLUME(this.F.kinds, this.F.shaft, this.F.shade), emit: 'normal*=gl_FrontFacing?1.:-1.;' + this.emit,
          },
        );
        this.coat = skinned(g, m, R);
        this.root.add(this.coat);
      }
    }
    {
      // 깃 밑의 살: 틈으로 보일 때 같은 빛깔이 되게 한다
      const n = f.p.length / 3, k = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        if (F.skin) break;
        const [c] = paint(f.p[i * 3], f.p[i * 3 + 1], f.p[i * 3 + 2], f.n[i * 3 + 1]), d = bald(f.p.subarray(i * 3, i * 3 + 3), .0075);
        k.set(d ? [...F.lid, 0] : [c[0] * under, c[1] * under, c[2] * under, 0], i * 4);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(f.p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(f.n, 3));
      g.setAttribute('aK', new THREE.BufferAttribute(k, 4));
      g.setAttribute('aL', new THREE.BufferAttribute(f.p.slice(), 3));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(f.si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(f.sw, 4));
      g.setIndex(f.i);
      this.root.add(skinned(g, this.hard, R));
    }
    yield;
    // 부리, 눈, 다리와 발톱
    const S = new Parts();
    F.parts(S, J);
    this.root.add(skinned(S.done(), this.hard, R));
    yield;
    if (F.vane) {
      this.sheet();
      yield;
    }
    if (F.feathers) {
      // 날개와 꼬리의 깃. 자리는 화면마다 셈한다. row: 줄(0 첫째날개깃 1 둘째날개깃 …), u: 팔을 따라간 자리(0 어깨, 1 팔꿈치, 2 손목, 3 손끝)
      const L = (this.L = []);
      const put = (o, len, wid, tip, bend, kind, tone, c, lead = 1) =>
        L.push({ ...o, F: [len, wid, tip, bend], T: [kind, tone * (.93 + .14 * Rn()), Rn(), lead], c });
      F.feathers(put);
      const g = new THREE.BufferGeometry(), pos = [], idx = [], M = 7, K = 2;
      for (let i = 0; i <= M; i++) for (let j = -K; j <= K; j++) pos.push(1 - (1 - i / M) ** 1.35, 0, j / K);
      for (let i = 0; i < M; i++)
        for (let j = 0; j < K * 2; j++) {
          const a = i * (K * 2 + 1) + j, b = a + K * 2 + 1;
          idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(
          pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
          3,
        ),
      );
      g.setIndex(idx);
      g.setAttribute('aF', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(l => l.F)), 4));
      g.setAttribute('aT', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(l => l.T)), 4));
      g.setAttribute('aC', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(l => l.c)), 3));
      this.bend = new THREE.InstancedBufferAttribute(new Float32Array(L.length), 1);
      this.bend.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aB', this.bend);
      const quill = std(
        { roughness: .62, side: THREE.DoubleSide },
        {
          vpars: 'attribute vec4 aF,aT; attribute vec3 aC; attribute float aB; ' + PLUMEV,
          pre:
            '{ float t=position.x, s=position.z, w=aF.y*min(1.,.42+t*3.5)*sqrt(max(0.,1.-pow(t,aF.z))); float lead=s*aT.w>0.?1.12:mix(.62,.40,step(2.5,aT.x)*step(aT.x,3.5)*smoothstep(.2,.7,t)); if(' +
            F.long +
            ') lead=1.; transformed=vec3(t*aF.x,(aB*t*t-aF.w*t*t*.6)*aF.x-s*s*w*.16,s*w*lead); }',
          vert: 'vF=vec4(position.x,position.z,aF.x,aF.y); vT=aT; vFc=aC;', ...matte, pars: PLUMEV,
          albedo: PLUME(this.F.kinds, this.F.shaft, this.F.shade),
          emit: 'normal=normalize(normal+(gl_FrontFacing?1.:-1.)*0.);' + this.emit,
        },
      );
      this.wing = new THREE.InstancedMesh(g, quill, L.length);
      this.wing.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.wing.frustumCulled = false;
      this.wing.receiveShadow = true;
      this.root.add(this.wing);
    }
    this.root.add(R.bones[0]);
    this.pose(0, { speed: 10, air: 1 });
    yield;
  }
  // 상태: stand 앉은 몸(높이, 각, 바닥의 기울기, 걷는 두 발의 자리), tuck 내리꽂으며 날개를 접은 정도, speed 빠르기, climb 오르는 빠르기, bank
  //   기울기, air 떠 있는 정도(0 앉음), flap 날갯짓의 세기(0 활공), brake 멈추려 날개를 세움, look [돌림, 끄덕임], t
  // 날개와 꼬리의 상태를 옮긴다
  tick(dt, S) {
    const s = this.s, { F } = this, air = S.air ?? 1, flap = S.flap ?? 0;
    s.t += dt;
    s.amp = ease(s.amp, flap, dt, .1);
    s.rate = mix(...F.beat, clamp(flap, 0, 1));
    s.flap += dt * s.rate * TAU * (1 + (F.snap ?? 0) * Math.cos(s.flap)) * (s.amp > .02 || Math.sin(s.flap) > .05 ? 1 : 0);
    const tk = (s.tuck = S.tuck ?? 0);
    s.fold = ease(s.fold, air > .5 ? mix(clamp((S.dive ?? 0) * .42, 0, 1), .5, tk) : 1, dt, air > .5 ? .09 : .16);
    s.fan = ease(s.fan, air > .5 ? (1 - tk) * clamp(.1 + (S.brake ?? 0) * .9 + Math.abs(S.bank ?? 0) * .35, 0, 1) : .04, dt, .14);
    s.leg = ease(s.leg, air > .5 ? clamp(S.brake ?? 0, 0, 1) * (S.low ?? 0) : 1, dt, .13);
    s.brake = ease(s.brake ?? 0, S.brake ?? 0, dt, .15);
  }
  pose(dt, S) {
    const s = this.s, { F } = this, R = this.R.at, air = S.air ?? 1;
    this.tick(dt, S);
    // 몸
    const t = s.t, idle = 1 - air, st = F.stance, sk = st ? (s.sk = ease(s.sk ?? idle, idle, dt, .14)) : 0, qe = st ? st.q * sk : 0,
      hi = st ? st.h * sk : 0, tl = (s.tl = st ? st.tail * sk : 0), breath = Math.sin(t * 2.6) * .004 * idle;
    R.body.scale.set(1, 1 + breath, 1 + breath);
    R.tail.rotation.set(0, 0, mix(mix(.02, -.45, s.brake), .13, s.fold * idle) + tl);
    if (st) {
      const q = S.stand?.q ?? 0;
      R.body.rotation.z = qe;
      R.body.position.set(Math.sin(q) * hi, Math.cos(q) * hi, 0);
    }
    this.nape(R, s, S, dt, idle, qe);
    this.perch(R, s, S, qe, hi);
    F.move?.(R, s, S, dt);
    if (F.vane) this.spread(s, S);
    if (F.feathers) this.plume(s, S);
    this.R.bones[0].updateMatrixWorld(true);
  }
  // 목과 머리. qe: stance로 몸을 더 세운 각
  nape(R, s, S, dt, idle, qe) {
    const { F } = this, [ly, lp] = S.look ?? [0, 0];
    s.ly = ease(s.ly ?? 0, ly, dt, .07);
    s.lp = ease(s.lp ?? 0, lp, dt, .07);
    const np = (S.level ?? 0) - qe * .85;
    R.neck.rotation.set(0, s.ly * .4, mix(-.05, .55, idle) * .5 + np * .45);
    R.head.rotation.set(0, s.ly * .6, -mix(-.05, .55, idle) * .5 + np * .55 + s.lp);
    R.neck.position.copy(R.neck.home).addScaledVector(F.up, idle);
  }
  perch(R, s, S, qe, hi) {
    const { F } = this;
    // 앉아 있을 때는 발을 바닥에 붙이고 엉덩이에서 발목까지를 굽혀 맞춘다. stand: { h 몸의 높이, q 몸이 들린 각, tilt 바닥의 기울기, up 뛰어오른 높이
    //   }
    if (S.stand) {
      const { tilt } = S.stand, q = S.stand.q + qe, h = S.stand.h / F.size + hi, up = S.stand.up / F.size, T = F.thigh, K = F.tarsus,
        G = F.foot, A = Math.hypot(K[0] - T[0], K[1] - T[1]), B = Math.hypot(G[0] - K[0], G[1] - K[1]), c = Math.cos(q), k = Math.sin(q);
      for (const [i, n] of [[0, 'L'], [1, 'R']]) {
        const W = S.stand.walk?.[i], X = .002 + (W ? W[0] / F.size : 0), Y = F.sole - h - Math.min(up, .012) + (W ? W[1] / F.size : 0),
          tx = X * c + Y * k - T[0], ty = Y * c - X * k - T[1], D = clamp(Math.hypot(tx, ty), .02, A + B - .0004),
          g = Math.acos(clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1)), a = Math.atan2(ty, tx) + g * (F.hock ?? 1),
          kx = Math.cos(a) * A, ky = Math.sin(a) * A, l = Math.hypot(tx, ty) || 1, b = Math.atan2((ty / l) * D - ky, (tx / l) * D - kx),
          th = a - Math.atan2(K[1] - T[1], K[0] - T[0]), ta = b - Math.atan2(G[1] - K[1], G[0] - K[0]) - th;
        (this.legs ??= {})[n] = [th, wrap(ta), tilt - q - th - wrap(ta)];
      }
    }
    for (const q of ['L', 'R']) {
      const k = s.leg, L = S.stand ? this.legs[q] : S.legA, T = F.tuck;
      R['thigh' + q].rotation.set(0, 0, mix(T[0], L?.[0] ?? .3, k));
      R['tarsus' + q].rotation.set(0, 0, mix(T[1], L?.[1] ?? -.62, k));
      R['foot' + q].rotation.set(0, 0, mix(T[2], L?.[2] ?? .1, k));
      R['tarsus' + q].scale.setScalar(mix(T[3], 1, k));
    }
  }
  // 막의 그물을 만든다. 접은 날개의 자리는 몸의 둘레(girth)에 얹어 미리 셈해 둔다
  sheet() {
    const { F } = this, v = F.vane, nu = NA + v.n[1] * NTIP + 1, nt = v.tail.n * 2 + 1, W = [], O = [], I = [], C = (this.C = []);
    const grid = (s, n, f) => {
      const base = W.length / 4;
      C.push({ s, n, base });
      for (let i = 0; i < n; i++)
        for (let j = 0; j < ROWS; j++) {
          const top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length];
          f(i / (n - 1), i, q, top);
          if (i < n - 1 && j < ROWS - 1) {
            const a = base + i * ROWS + j, b = a + ROWS;
            s > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
    };
    const U = (this.U = []);
    for (let i = 0; i < nu; i++) {
      const u = i <= NA ? (i / NA) * 2 : 2 + (i - NA) / (nu - 1 - NA), t = Math.min(1, u / 2), h = Math.max(0, u - 2);
      U.push({
        u, t, h, n: u <= 2 ? t * v.n[0] : v.n[0] + h * v.n[1], len: v.len(t, h), lead: v.lead(t, h), notch: v.notch(t, h),
        curve: v.curve(t, h), camb: v.camber(t, h), thick: v.thick(t, h), rise: v.rise?.(t, h) ?? 0,
      });
    }
    for (const s of [1, -1])
      grid(s, nu, (_, i, q, top) => {
        const e = U[i];
        W.push(e.n, q, top ? 1 : 0, e.len + e.lead);
        O.push(e.notch[0], e.notch[1], e.u);
      });
    grid(1, nt, (t, i, q, top) => {
      W.push(t * v.tail.n, q, top ? 3 : 2, v.tail.len(Math.abs(t * 2 - 1)));
      O.push(...v.tail.notch, 0);
    });
    const n = W.length / 4, P = (this.P = new Float32Array(n * 3)), Z = (this.Z = new Float32Array(n * 3)), G = new Float32Array(n * 3),
      ring = this.rows, m = nu * ROWS;
    for (const c of C.slice(0, 2))
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < ROWS; j++) {
          const { t, h } = U[i], top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length],
            [x, th, r] = h > 0 ? v.fold.hand(h, q) : v.fold.arm(t, q),
            [y, a, b, w] = v.fold.body?.(x) ?? (ring ? girth(ring, x) : [0, .029, .029, .029]),
            o = r + (top ? .0012 : -.001) * Math.min(1, q * 8), cy = Math.cos(th), cz = Math.sin(th), k = (c.base + i * ROWS + j) * 3;
          G[k] = x;
          G[k + 1] = y + cy * ((cy > 0 ? a : b) + o) + (v.fold.cross?.[0] ?? 0) * c.s * step01(-.055, -.085, x);
          G[k + 2] = c.s * (cz * (w + o) - (v.fold.cross?.[1] ?? 0) * step01(-.1, -.2, x));
        }
    this.folded = G.subarray(0, m * 6);
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', P], ['normal', Z]])
      g.setAttribute(k, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 4));
    g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 3));
    g.setIndex(I);
    this.skin = new THREE.Mesh(g, sheetMat(this.std, this.emit, F));
    this.skin.frustumCulled = false;
    this.skin.receiveShadow = true;
    this.R.bones[0].add(this.skin);
  }
  // 날갯짓: 어깨, 팔꿈치, 손목의 자리를 구해 앞날의 곡선을 긋고, 그 곡선에서 깃을 뒤로 뻗는다. 접을 때는 관절을 오므린 뒤(shut) 몸에 얹은
  //   자리(folded)로 잇는다
  spread(s, S) {
    const { F, P, U, C } = this, W = F.wing, v = F.vane, ph = s.flap, amp = s.amp, up = Math.max(0, Math.cos(ph)), f = s.fold,
      tk = step01(0, 1, s.tuck), k = step01(0, .75, f) * (1 - tk), g = step01(.4, 1, f), gust = Math.sin(s.t * 1.7) * .015 * (1 - f),
      di = .16 * clamp(S.dive ?? 0, 0, 1) * (1 - tk), lift = mix(W.lift, W.beat ?? .06, amp) + gust, shut = v.shut ?? [-1.15, 1.1, -1.35];
    if (g < 1 || this.kept !== 1)
      for (const c of [C[0], C[1]]) {
        const d = c.s, turn = clamp((S.bank ?? 0) * d, -1, 1), flex = amp * up * (W.flex ?? .34) + di * 2.2,
          e1 = lift * (1 - tk) + amp * W.swing * Math.sin(ph) + s.brake * .22 - turn * .05,
          e2 = e1 * .8 + amp * .12 * Math.sin(ph - .6) - W.sag[0] * (1 - amp * W.stiff),
          e3 = e1 * .62 + amp * (W.whip ?? .36) * Math.sin(ph - 1.0) - W.sag[1] * (1 - amp * W.stiff),
          yaw = (i, a) => mix(mix(W.yaw[i] + a, [-1.38, 1.28, -1.46][i], tk), shut[i], k), y1 = yaw(0, -flex * .6),
          y2 = yaw(1, flex * .8 - s.brake * .12), y3 = yaw(2, -flex * 1.05 + s.brake * .2),
          g3 = (p, l, y, e) => [p[0] + l * Math.sin(y), p[1] + l * Math.sin(e) * Math.cos(y), p[2] + l * Math.cos(y) * Math.cos(e)];
        const P0 = W.root, P1 = g3(P0, W.arm[0], y1, e1), P2 = g3(P1, W.arm[1], y2, e2), P3 = g3(P2, W.arm[2], y3, e3),
          M = P0.map((a, i) => mix((a + P2[i]) / 2, P1[i], .35)), D0 = M.map((a, i) => a - P0[i]), D1 = P2.map((a, i) => (a - P0[i]) / 2),
          D2 = P3.map((a, i) => ((a - M[i]) / 2) * (v.wrist ?? 1)), D3 = P3.map((a, i) => a - P2[i]),
          ya = Math.atan2(P2[0] - P0[0], Math.max(.02, P2[2] - P0[2]));
        const tw = amp * (v.twist ?? .22) * Math.cos(ph) - s.brake * .45,
          bend = (amp * -(v.whip ?? .3) * Math.cos(ph - .4) + (v.droop ?? -.06) * (1 - amp) + s.brake * .1) * (1 - k);
        for (let i = 0; i < U.length; i++) {
          const { u, t, h, len, lead, curve, camb, thick, rise } = U[i],
            [a, b, m, n, z] = u < 1 ? [P0, M, D0, D1, u] : u < 2 ? [M, P2, D1, D2, u - 1] : [P2, P3, D2, D3, u - 2], z2 = z * z,
            z3 = z2 * z, H0 = 2 * z3 - 3 * z2 + 1, H1 = z3 - 2 * z2 + z, H2 = 3 * z2 - 2 * z3, H3 = z3 - z2,
            B0 = a[0] * H0 + m[0] * H1 + b[0] * H2 + n[0] * H3, B1 = a[1] * H0 + m[1] * H1 + b[1] * H2 + n[1] * H3,
            B2 = a[2] * H0 + m[2] * H1 + b[2] * H2 + n[2] * H3;
          const e = u < 1.5 ? mix(e1, e2, step01(.2, 1.5, u)) : mix(e2, e3, step01(1.5, 2.8, u)), ce = Math.cos(e), se = Math.sin(e),
            y = mix(ya, y3, step01(1.4, 2.7, u)), fx = Math.cos(y), fo = -Math.sin(y),
            base = mix(mix(v.an[0], v.an[1], t), Math.PI / 2 + y3 + v.an[2], h > 0 ? Math.pow(h, v.an[3]) : 0),
            pit = tw * (.25 + .28 * u) - (v.pitch ?? .05) * (1 - h);
          for (let j = 0; j < ROWS; j++) {
            const top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length], an = base - curve * q * q * .5, ca = Math.cos(an),
              sa = Math.sin(an), l = len * q, r = lead * (1 - q) ** 3,
              th = thick * 3.2 * Math.sqrt(q) * Math.exp(-4.6 * q) + .00035 * Math.min(1, q * 9),
              y =
                camb * len * 4 * q * (1 - q) * (1 - .4 * q) +
                (top ? th : -th * .55) +
                (bend * (.25 + .75 * h) + rise * (1 - k)) * q * q * len +
                pit * ca * l,
              o = fo * r + sa * l, x = (c.base + i * ROWS + j) * 3;
            P[x] = B0 + fx * r - ca * l;
            P[x + 1] = B1 + o * se + y * ce;
            P[x + 2] = d * (B2 + o * ce - y * se);
          }
        }
      }
    const n = this.folded.length;
    if (g >= 1) {
      if (this.kept !== 1) P.set(this.folded);
    } else if (g > 0) for (let i = 0; i < n; i++) P[i] += (this.folded[i] - P[i]) * g;
    // 꼬리
    const T = v.tail, c = C[2], fan = mix(T.fan[0], T.fan[1], s.fan),
      r = mix(mix(.02, T.drop ?? -.45, s.brake), .13, s.fold * (1 - (S.air ?? 1))) + s.tl, cr = Math.cos(r), sr = Math.sin(r);
    for (let i = 0; i < c.n; i++) {
      const a = (i / (c.n - 1)) * 2 - 1, l = T.len(Math.abs(a)), an = a * fan;
      for (let j = 0; j < ROWS; j++) {
        const top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length], x = -Math.cos(an) * l * q,
          z = a * T.base + Math.sin(an) * l * q,
          y =
            (T.arch ?? -.004) * a * a * (.4 + q) +
            (.05 * s.brake + (T.bend ?? 0)) * q * q * l +
            (top ? .0004 : -.0004) * Math.min(1, q * 9),
          k = (c.base + i * ROWS + j) * 3;
        P[k] = T.at[0] + x * cr - y * sr;
        P[k + 1] = T.at[1] + x * sr + y * cr;
        P[k + 2] = z;
      }
    }
    // 법선
    const Z = this.Z;
    for (const c of C) {
      if (g >= 1 && this.kept === 1 && c !== C[2]) continue;
      const d = c.s;
      for (let i = 0; i < c.n; i++)
        for (let j = 0; j < ROWS; j++) {
          const o = c.base + i * ROWS + j, a = (i < c.n - 1 ? o + ROWS : o) * 3, b = (i > 0 ? o - ROWS : o) * 3,
            e = (j < ROWS - 1 ? o + 1 : o) * 3, m = (j > 0 ? o - 1 : o) * 3, ux = P[a] - P[b], uy = P[a + 1] - P[b + 1],
            uz = P[a + 2] - P[b + 2], vx = P[e] - P[m], vy = P[e + 1] - P[m + 1], vz = P[e + 2] - P[m + 2], x = (uy * vz - uz * vy) * d,
            y = (uz * vx - ux * vz) * d, z = (ux * vy - uy * vx) * d, l = Math.sqrt(x * x + y * y + z * z);
          if (l > 1e-12) {
            Z[o * 3] = x / l;
            Z[o * 3 + 1] = y / l;
            Z[o * 3 + 2] = z / l;
          }
        }
    }
    this.kept = g >= 1 ? 1 : 0;
    const A = this.skin.geometry.attributes;
    A.position.needsUpdate = A.normal.needsUpdate = true;
  }
  // 날개: 어깨, 팔꿈치, 손목의 자리를 구하고 깃을 부채처럼 편다. 접은 자리는 몸 옆에 따로 정해 두고 그 사이를 잇는다
  plume(s, S) {
    const o = A, { F } = this, W = F.wing, side = (p, d) => [p[0], p[1], p[2] * d], ph = s.flap, beat = Math.sin(ph),
      up = Math.max(0, Math.cos(ph)), amp = s.amp, gust = Math.sin(s.t * 1.7) * .02, f = step01(0, 1, s.fold),
      I = this.wing.instanceMatrix.array, bd = this.bend.array, tk = step01(0, 1, s.tuck),
      di = mix(0, .16, clamp(S.dive ?? 0, 0, 1)) * (1 - tk), lift = mix(W.lift, .02, amp) + gust;
    const chain = (this.chain ??= { 1: null, [-1]: null });
    for (const d of [1, -1]) {
      const turn = clamp((S.bank ?? 0) * d, -1, 1), flex = amp * up * .34 + di * 2.2,
        e1 = lift * (1 - tk) + amp * (.12 + W.swing * beat) + s.brake * .22 - turn * .05,
        e2 = e1 * .82 + amp * .1 * Math.sin(ph - .5) - W.sag[0] * (1 - amp * W.stiff),
        e3 = e1 * .7 + amp * .36 * Math.sin(ph - 1.0) - W.sag[1] * (1 - amp * W.stiff), y1 = mix(W.yaw[0] - flex * .6, -1.38, tk),
        y2 = mix(W.yaw[1] + flex * .8 - s.brake * .12, 1.28, tk), y3 = mix(W.yaw[2] - flex * 1.05 + s.brake * .2, -1.46, tk),
        S0 = side(W.root, d),
        g = (p, l, y, e) => [p[0] + l * Math.sin(y) * Math.cos(e * .6), p[1] + l * Math.sin(e), p[2] + d * l * Math.cos(y) * Math.cos(e)],
        P1 = g(S0, W.arm[0], y1, e1), P2 = g(P1, W.arm[1], y2, e2), P3 = g(P2, W.arm[2], y3, e3);
      chain[d] = { P: [S0, P1, P2, P3], E: [e1, e2, e3], y3, tw: amp * (-.3 * Math.cos(ph)) + s.brake * .75 };
    }
    for (let i = 0; i < this.L.length; i++) {
      const l = this.L[i], d = l.s;
      let b = 0;
      if (l.row === 13) {
        const an = d * (l.t * mix(F.fan, .62, s.fan) + .015), q = s.tailQ;
        o.x.set(-Math.cos(an), 0, Math.sin(an));
        o.y.set(0, 1, d * -.1 * l.t).normalize();
        o.p.set(F.rump, .0085 + .0022 * (1 - l.t), d * .005 * (1 + l.t));
        const r = mix(mix(.02, -.45, s.brake), .13, s.fold * (1 - (S.air ?? 1))) + s.tl;
        turnZ(o.x, r);
        turnZ(o.y, r);
        b = .05 * s.brake + .02;
      } else {
        const { P, E, y3, tw } = chain[d], u = l.u, k = Math.min(2, u | 0), w = u - k, a = P[k], c = P[k + 1],
          e = u < 1.5 ? mix(E[0], E[1], clamp(u - .5, 0, 1)) : mix(E[1], E[2], clamp(u - 1.5, 0, 1)), hand = u > 2 ? u - 2 : 0,
          prim = l.row === 0 || (l.row >= 6 && l.row <= 8) || (l.under && u > 2);
        // 깃이 뻗는 방향: 몸 쪽은 뒤로, 손끝은 손을 따라 바깥으로
        const an = prim ? mix(.1, 1.1 + y3 * 1.0, Math.pow(hand, .72)) : mix(-.16, .1, clamp(u / 2, 0, 1)),
          le = (l.row >= 1 && l.row < 6) || (l.under && u <= 2) ? 0 : 0;
        o.x.set(-Math.cos(an), 0, d * Math.sin(an));
        const ce = Math.cos(e), se = Math.sin(e);
        o.y.set(0, ce, -d * se);
        o.x.set(o.x.x, o.x.z * d * se, o.x.z * ce);
        const pit = tw * (.35 + .3 * u) - .03;
        o.x.y += pit * -.35 * Math.abs(o.x.x);
        o.x.normalize();
        o.y.addScaledVector(o.x, -o.y.dot(o.x)).normalize();
        const v = l.lift ?? 0,
          ahead = l.row === 0 || l.row === 1 ? .002 : .008 + .0045 * ((l.row - 2) % 4) * (l.row > 5 && l.row < 9 ? .7 : 1);
        o.p
          .set(mix(a[0], c[0], w) + ahead * (l.under ? -.35 : 1), mix(a[1], c[1], w), mix(a[2], c[2], w))
          .addScaledVector(o.y, v + (l.row === 0 ? -.001 * l.t * 3 : l.row === 1 ? .0008 * (1 - l.t) : 0));
        b =
          (amp * -.34 * Math.cos(s.flap - .4) * (prim ? 1 : .35) + .1 * (1 - amp) * (prim ? hand : .2)) * (l.row < 2 ? 1 : .4) +
          s.brake * .1;
        if (f > .001) {
          // 접은 날개
          const q = l.row, len = l.F[0],
            out = (x, th, r, v) => {
              r +=
                F.girth * Math.max(.029, x > .03 ? mix(.0365, .03, step01(.03, .06, x)) : mix(.029, .0365, step01(-.11, .0, x))) -
                (F.taper ?? 0) * step01(-.06, -.17, x);
              return v.set(x, .001 + r * Math.cos(th), d * r * Math.sin(th));
            };
          let x, th, lay, xt, tt, rt;
          if (q === 0) {
            x = F.wrist - .004 * l.t;
            th = 1.62 + .1 * l.t;
            lay = .0024 - .0012 * l.t;
            xt = x - len;
            tt = mix(1.45, 1.12, l.t);
            rt = mix(-.004, -.013, l.t);
          } else if (q === 1) {
            x = mix(-.012, .004, l.t);
            th = mix(.5, 1.5, l.t);
            lay = .0034 + .0006 * Math.sin(i);
            xt = x - len;
            tt = mix(.52, 1.36, l.t);
            rt = -.004;
          } else if (l.under) {
            x = .02;
            th = 1.5;
            lay = -.01;
            xt = x - len;
            tt = 1.5;
            rt = -.012;
          } else {
            const row = q > 5 && q < 9 ? q - 4 : q === 12 ? 2 : q, hh = q > 5 ? 1 : l.t, fr = (row - 2) / 3;
            x = mix(.008, .045, fr) + .01 * Math.sin(hh * 2.6) - .006;
            th = mix(.42, 1.78, q > 5 ? mix(.86, 1, l.t) : l.t * .94);
            lay = .0044 + .0012 * (row - 2) - (q > 5 ? .004 : 0);
            xt = x - len;
            tt = th * .97;
            rt = lay - .003;
          }
          out(x, th, lay, o.q);
          out(xt, tt, rt, o.u).sub(o.q).normalize();
          o.v.set(0, Math.cos(th), d * Math.sin(th));
          o.v.addScaledVector(o.u, -o.v.dot(o.u)).normalize();
          o.p.lerp(o.q, f);
          o.x.lerp(o.u, f).normalize();
          o.y.lerp(o.v, f);
          o.y.addScaledVector(o.x, -o.y.dot(o.x)).normalize();
          b *= 1 - f;
          b -= .015 * f;
        }
      }
      o.z.crossVectors(o.x, o.y);
      const m = i * 16;
      I[m] = o.x.x;
      I[m + 1] = o.x.y;
      I[m + 2] = o.x.z;
      I[m + 4] = o.y.x;
      I[m + 5] = o.y.y;
      I[m + 6] = o.y.z;
      I[m + 8] = o.z.x;
      I[m + 9] = o.z.y;
      I[m + 10] = o.z.z;
      I[m + 12] = o.p.x;
      I[m + 13] = o.p.y;
      I[m + 14] = o.p.z;
      I[m + 15] = 1;
      bd[i] = b;
    }
    this.wing.instanceMatrix.needsUpdate = this.bend.needsUpdate = true;
  }
  eye(out) {
    return out.set(...this.F.look).multiplyScalar(this.F.size);
  }
}
