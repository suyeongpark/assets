// 고양이. 짧은 털의 한국 고양이. 어깨 높이 약 25cm, 몸길이 약 45cm(꼬리 빼고). 무늬만 다르고 몸은 모두 같다
//   무늬는 coat.js, 머리의 모양은 skull.js
import * as THREE from 'three';
import { V, mix, step01, clamp, TAU, damp as ease } from '../character/maths.js';
import { walking } from '../character/move/walking.js';
import { CHEESE, HX, HY, FURV, FUR, COAT, MACKEREL, CALICO } from './coat.js';
import { rig, flesh, field, normals, skinned, Parts, ball, hardMat } from './mesh.js';
import { skull } from './skull.js';

const EA = .42;      // 눈이 바깥을 보는 각

// 발 디딜 자리를 찾는 차례(몸에서 먼 쪽이 +x, 바깥쪽이 +z)와, 걸을 때 발이 닿는 높이
const CURL = [.45, 1.15, 1.85, 2.45, 2.85, 3.1, 3.35], FALL = [.5, .34, .08, 0, 0, 0, -.06];      // 앉았을 때 꼬리 마디의 도는 각과 처지는 각
const SEEK = [[0, 0], [-.05, 0], [.045, 0], [0, .035], [0, -.025], [-.05, .035], [.045, .035], [-.1, 0], [-.1, .035], [-.16, 0]],
  REACH = [-.38, .38];

// 셈에 쓰는 그릇
const O3 = V(), F0 = V(), F1 = V(), I4 = new THREE.Matrix4(), L0 = V(), L1 = V(), L2 = V(), L3 = V(), L4 = V(), L5 = V(), L6 = V(),
  D1 = V(), D2 = V(), Z1 = V(0, 0, 1), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(),
  Q4 = new THREE.Quaternion(),
  R1 = t => {
    const x = Math.sin(t * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };

// 뼈 a가 어미의 방향에서 가장 적게 돌아 to 쪽을 보게 한다. to는 root 기준의 방향
function aim(a, b, to, root) {
  a.parent.getWorldQuaternion(Q1).premultiply(Q3.copy(root.quaternion).invert());
  D2.subVectors(b.rest, a.rest).normalize().applyQuaternion(Q1);
  Q2.setFromUnitVectors(D2, to.normalize());
  a.quaternion
    .copy(Q1)
    .invert()
    .multiply(Q2.multiply(Q4.copy(Q1)));
  a.updateMatrixWorld(true);
}

export class Cat {
  static MOVE = walking;
  static KIND = {
    name: '고양이', high: .2, look: .2, tilt: .24, dist: 1.25, fov: 46, hide: .15, cast: .42, grid: 20, blob: [.3, .5],
    shade: .6, layers: 12,
  };
  static COAT = CHEESE;
  constructor(std, { emit = '' } = {}) {
    this.std = std;
    this.emit = emit;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.U = { uPupil: { value: .3 } };
    this.reset();
  }
  reset() {
    this.s = { t: 0, ph: 0, sit: 0, tail: 0, crouch: 0, look: [0, 0], ear: [0, 0], blink: 0, nb: 2, squash: 0, hf: 0, hb: 0, air: 0 };
    this.legs = null;
  }
  *build() {
    // 머리 가운데에서 잰 눈의 자리와 반지름
    const H = (x, y, z) => [HX + x, HY + y, z], both = f => [f('L', 1), f('R', -1)].flat(), EY = [.023, .009, .0162], ER = .0104;
    const P = [
      ['pelvis', null, [-.13, .225, 0]],
      ['loin', 'pelvis', [-.062, .229, 0]],
      ['chest', 'loin', [.036, .224, 0]],
      ['neck', 'chest', [.126, .224, 0]],
      ['head', 'neck', [.186, .262, 0]],
    ];
    for (let i = 0; i < 7; i++) P.push(['tail' + i, i ? 'tail' + (i - 1) : 'pelvis', [-.176 - .038 * i, .24, 0]]);
    for (const [q, s] of [['L', 1], ['R', -1]])
      P.push(
        ['fs' + q, 'chest', [.122, .178, .037 * s]],
        ['fe' + q, 'fs' + q, [.074, .122, .042 * s]],
        ['fw' + q, 'fe' + q, [.096, .038, .038 * s]],
        ['fp' + q, 'fw' + q, [.108, .012, .037 * s]],
        ['hs' + q, 'pelvis', [-.12, .21, .032 * s]],
        ['hk' + q, 'hs' + q, [-.064, .134, .044 * s]],
        ['hh' + q, 'hk' + q, [-.156, .074, .039 * s]],
        ['hp' + q, 'hh' + q, [-.138, .012, .039 * s]],
        ['ear' + q, 'head', H(-.01, .03, .026 * s)],
        ['lid' + q, 'head', H(EY[0], EY[1], EY[2] * s)],
        ['low' + q, 'head', H(EY[0], EY[1], EY[2] * s)],
      );
    const R = (this.R = rig(P)), J = R.id, h = J.head;
    // 몸통과 다리
    const B = [
      [J.pelvis, [-.158, .206, 0], [-.105, .203, 0], .045, .055, .9],
      [J.loin, [-.1, .202, 0], [-.03, .195, 0], .056, .0605, .88],
      [J.loin, [-.08, .168, 0], [-.01, .157, 0], .039, .043, 1.0],
      [J.chest, [-.02, .193, 0], [.055, .189, 0], .0635, .0675, .82],
      [J.chest, [.055, .189, 0], [.108, .206, 0], .0675, .056, .84],
      [J.chest, [.114, .184, 0], [.136, .214, 0], .042, .0395, .94],
      [J.neck, [.104, .224, 0], [.148, .246, 0], .0515, .0425, .88],
      [J.neck, [.148, .246, 0], [.184, .262, 0], .0425, .035, .9],
      [J.pelvis, [-.145, .224, 0], [-.182, .237, 0], .03, .0195],
    ];
    for (let i = 0; i < 7; i++)
      B.push([
        J['tail' + i],
        [-.172 - .038 * i, .24, 0],
        [-.206 - .038 * i, .24, 0],
        mix(.0188, .014, i / 7),
        mix(.0188, .014, (i + 1) / 7),
      ]);
    const paw = (b, x, z) => [
      [b, [x, .0152, z], [x + .014, .0136, z], .014, .0126, 1.14],
      ...[-.0112, -.0038, .0038, .0112].map((o, i) => {
        const e = i % 3 ? .003 : 0;
        return [b, [x + .013, .0094, z + o * .94], [x + .021 + e, .0078, z + o * 1.06], .0064, .006];
      }),
    ];
    B.push(
      ...both((q, s) => {
        const z = v => v * s;
        return [
          [J.chest, [.08, .226, z(.026)], [.118, .184, z(.035)], .025, .028],
          [J['fs' + q], [.118, .18, z(.035)], [.078, .13, z(.04)], .028, .0225],
          [J['fe' + q], [.078, .128, z(.041)], [.094, .046, z(.038)], .0232, .0156],
          [J['fw' + q], [.095, .044, z(.038)], [.104, .018, z(.037)], .015, .0146],
          ...paw(J['fp' + q], .104, z(.037)),
          [J.pelvis, [-.14, .212, z(.022)], [-.112, .194, z(.028)], .036, .038],
          [J['hs' + q], [-.122, .196, z(.032)], [-.074, .146, z(.042)], .044, .029, .72],
          [J['hs' + q], [-.15, .19, z(.032)], [-.112, .128, z(.04)], .03, .023, .76],
          [J['hk' + q], [-.07, .138, z(.043)], [-.146, .084, z(.04)], .0285, .0155],
          [J['hk' + q], [-.106, .14, z(.04)], [-.152, .088, z(.039)], .019, .0085],
          [J['hh' + q], [-.158, .078, z(.039)], [-.156, .07, z(.039)], .0118, .0122],
          [J['hh' + q], [-.156, .07, z(.039)], [-.142, .02, z(.039)], .0136, .0138],
          ...paw(J['hp' + q], -.142, z(.039)),
        ];
      }),
    );
    const smooth = (x, y) =>
        mix(
          mix(mix(.0013, .0085, step01(.018, .11, y)), .0014, step01(-.18, -.205, x)),
          .0036,
          step01(.15, .185, x) * step01(.1, .2, y),
        ),
      K = {
        k: smooth, km: .0085, kw: .0125, shade: true, twin: P.map(([n]) => J[n.replace(/[LR]$/, q => (q === 'L' ? 'R' : 'L'))] ?? J[n]),
      };
    const S = [];
    S.push([
      yield* flesh(B, {
        ...K, h: .0058,
        box: [[-1, .02, -1], [1, 1, 1]],
      }),
      0,
    ]);
    for (const x of [.106, -.14])
      S.push([
        yield* flesh(B, {
          ...K, h: .0026,
          box: [[x - .045, -.004, .003], [x + .045, .034, .076]],
        }),
        0,
      ]);
    // 머리: 코끝에서 부챗살처럼 퍼지다가 목까지 고리로 이어지는 격자. 속에서 바깥으로 쏘아 거리 함수의 겉면을 찾는다. 뒤 끝은 몸통 속으로 묻힌다
    const NB = B.filter(b => b[0] === J.neck || (b[0] === J.chest && b[2][0] > .1)), nk = field(NB, smooth, [], .0085), skin = skull(nk),
      ca = Math.cos(EA), sa = Math.sin(EA);
    {
      const M = 62, G = 20, C = 40, W = C * 2, p = [], n = [], si = [], sw = [], ao = [], I = [];
      for (let r = 0; r <= M; r++) {
        const u = r / G, v = (r - G) / (M - G), fan = r < G, x = fan ? mix(.041, .035, u) : mix(.035, -.096, Math.pow(v, 1.12)),
          y = x < -.03 ? -.01 + (x + .03) * .62 : mix(-.012, -.01, step01(.03, -.02, x)), tl = .8 * step01(.01, -.075, x),
          f = fan ? (Math.pow(u, 1.1) * Math.PI) / 2 : Math.PI / 2, dx = Math.cos(f), ds = Math.sin(f),
          sink = .003 * step01(-.08, -.096, x), half = [];
        for (let j = 0; j <= C; j++) {
          const h0 = (j / C) * Math.PI, dy = Math.cos(h0) * ds, dz = Math.sin(h0) * ds, dt = -dy * Math.sin(tl), du = dy * Math.cos(tl),
            at = t => [HX + x + (dx + dt) * t, HY + y + du * t, dz * t];
          let t = .004;
          for (let i = 0; i < 26; i++) {
            const e = skin(...at(t));
            t -= e * .85;
            if (Math.abs(e) < 2e-5) break;
          }
          let q = at(t);
          const e = 4e-4,
            g = [0, 1, 2].map(i => {
              const a = [...q], b = [...q];
              a[i] += e;
              b[i] -= e;
              return skin(...a) - skin(...b);
            }),
            l = Math.hypot(...g) || 1;
          for (let i = 0; i < 3; i++) g[i] /= l;
          const o = clamp(skin(q[0] + g[0] * .014, q[1] + g[1] * .014, q[2] + g[2] * .014) / .014, 0, 1);
          skin(...q);
          const dh = skin.d, m = Math.min(dh, ...nk.D), w = [Math.exp(-(dh - m) / .0125), 0, 0];
          NB.forEach((b, i) => {
            const k = b[0] === J.neck ? 1 : 2;
            w[k] = Math.max(w[k], Math.exp(-(nk.D[i] - m) / .0125));
          });
          const ws = w[0] + w[1] + w[2];
          // 눈꺼풀 고리가 덮을 자리는 속으로 밀어 넣는다
          const ex = q[0] - HX - EY[0], ez = q[2] - EY[2], eu = q[1] - HY - EY[1], ew = ez * ca - ex * sa, ed = ex * ca + ez * sa,
            k = ed > 0 ? step01(.84, .58, Math.hypot(eu / .012, ew / .0142)) : 0;
          if (k) {
            q = [q[0] - ca * k * .007, q[1], q[2] - sa * k * .007];
          }
          if (sink) q = q.map((a, i) => a - g[i] * sink);
          half.push([q, g, w.map(a => a / ws), o]);
        }
        for (let j = 0; j < W; j++) {
          const s = j > C ? -1 : 1, [q, g, w, o] = half[j > C ? W - j : j];
          p.push(q[0], q[1], q[2] * s);
          n.push(g[0], g[1], g[2] * s);
          si.push(h, J.neck, J.chest, 0);
          sw.push(...w, 0);
          ao.push(o);
          if (r < M) {
            const a = r * W + j, b = r * W + ((j + 1) % W);
            I.push(a, a + W, b, b, a + W, b + W);
          }
        }
        if (r % 3 === 2) yield;
      }
      S.push([{ p, n, i: I, si, sw, ao }, 1]);
      const b = S[0][0],
        out = Array.from(
          { length: b.p.length / 3 },
          (_, i) => (b.p[i * 3] - HX + .058) * .77 + (b.p[i * 3 + 1] - HY + .027) * .64 < -.022,
        ),
        J2 = [];
      for (let i = 0; i < b.i.length; i += 3)
        if (out[b.i[i]] || out[b.i[i + 1]] || out[b.i[i + 2]]) J2.push(b.i[i], b.i[i + 1], b.i[i + 2]);
      b.i = J2;
      yield;
    }
    // 눈꺼풀: 아몬드꼴 틈의 둘레를 얼굴의 겉면까지 잇는다. 틈의 가장자리는 눈알에 붙고, 바깥은 얼굴에 묻힌다. face(e, u): 눈앞에서 본 (옆, 위)에 있는
    //   얼굴의 겉면이 눈의 가운데에서 나온 정도
    // 바깥쪽의 법선은 얼굴의 것과 섞어 고리가 드러나지 않게
    const ry = s => -EA * s,
      lids = both((q, s) => {
        const E = H(EY[0], EY[1], EY[2] * s), c = ca, k = sa, M = 40, L = [0, .07, .22, .42, .62, .82, 1], p = [], n = [], si = [],
          sw = [], v = [], I = [], at = (d, u, w) => [E[0] + d * c - w * k, E[1] + u, E[2] + s * (d * k + w * c)];
        const deep = (u, w) => {
          let d = .024;
          for (let i = 0; i < 40; i++) {
            const g = skin(...at(d, u, w));
            d -= clamp(g, -.002, .002) * .7;
            if (Math.abs(g) < 1e-5) break;
          }
          return d;
        };
        for (const [j, t] of L.entries())
          for (let i = 0; i < M; i++) {
            const a = (i / M) * TAU, x = Math.cos(a), y = Math.sin(a), r = Math.pow(Math.abs(y), y > 0 ? 1.0 : 1.2),
              az = x * (x > 0 ? .9 : .97), el = (y > 0 ? .62 : -.56) * r + x * .12 - .035;
            let w = Math.sin(az) * Math.cos(el) * ER, u = Math.sin(el) * ER, d = Math.cos(az) * Math.cos(el) * ER;
            w = mix(w, x * .017, t);
            u = mix(u, y * .0146, t);
            const rr = Math.hypot(u, w), R0 = ER * 1.09, ball = rr < R0 ? Math.sqrt(R0 * R0 - rr * rr) : 0, f = deep(u, w);
            if (!j) d *= 1.015;
            else {
              const e = clamp(.5 + (.5 * (ball - f)) / .003, 0, 1);
              d = mix(f, ball, e) + .0016 * e * (1 - e) * (1 - t);
            }
            if (t === 1) d = f - .0002;
            p.push(...at(d, u, w));
            if (t > .4) {
              const q = at(d, u, w), e = 4e-4,
                g = [0, 1, 2].map(i => {
                  const a = [...q], b = [...q];
                  a[i] += e;
                  b[i] -= e;
                  return skin(...a) - skin(...b);
                });
              n.push([p.length / 3 - 1, new THREE.Vector3(...g).normalize(), step01(.4, .9, t)]);
            }
            si.push(h, 0, 0, 0);
            sw.push(1, 0, 0, 0);
            v.push(t);
          }
        for (let j = 0; j < L.length - 1; j++)
          for (let i = 0; i < M; i++) {
            const a = j * M + i, b = j * M + ((i + 1) % M);
            s > 0 ? I.push(a, b, a + M, b, b + M, a + M) : I.push(a, a + M, b, b, a + M, b + M);
          }
        const nr = normals(p, I);
        for (const [i, g, k] of n) for (let j = 0; j < 3; j++) nr[i * 3 + j] = mix(nr[i * 3 + j], g.getComponent(j), k);
        // 감는 눈꺼풀: 눈알보다 조금 큰 껍질. 뜨고 있을 때는 이마 속에 숨고, 감으면 lid 뼈가 돌며 내려온다
        const p2 = [], n2 = [], i2 = [], v2 = [], si2 = [], sw2 = [], X = 12, Y = 8;
        for (let j = 0; j <= Y; j++)
          for (let i = 0; i <= X; i++) {
            const el = mix(.62, 1.95, j / Y), az = mix(-1.02, .98, i / X), r = ER * 1.05,
              l = [Math.cos(el) * Math.cos(az), Math.sin(el) * Math.cos(az), Math.sin(az)], a = at(l[0] * r, l[1] * r, l[2] * r);
            p2.push(...a);
            n2.push(...a.map((x, k) => (x - E[k]) / r));
            si2.push(J['lid' + q], 0, 0, 0);
            sw2.push(1, 0, 0, 0);
            v2.push(j ? .5 : 0);
            if (j < Y && i < X) {
              const o = j * (X + 1) + i, b = o + 1, c = o + X + 1;
              s > 0 ? i2.push(o, c, b, b, c, c + 1) : i2.push(o, b, c, b, c + 1, c);
            }
          }
        return [
          [{ p, i: I, si, sw, v, n: nr }, 2],
          [{ p: p2, i: i2, si: si2, sw: sw2, v: v2, n: n2 }, 2],
        ];
      });
    // 귀: 앞을 향해 벌어진 얇은 잔. 단면은 가장자리가 앞으로 나온 활 모양이고 두께가 있다
    const ears = both((q, s) => {
      const N = 9, M = 12, p = [], si = [], sw = [], v = [], I = [], C = 2 * N;
      for (let j = 0; j <= M; j++) {
        const t = 1 - 1.12 * Math.pow(1 - j / M, 1.5), g = Math.max(0, t), e0 = 1 - Math.pow(1 - t, .46),
          bow = Math.sin(Math.PI * Math.pow(g, .8)), a = [mix(.006, -.012, e0), mix(.0335, .065, t), mix(.012, .0352, e0) - .001 * bow],
          b = [mix(-.026, -.0122, e0), mix(.018, .065, t), mix(.036, .0354, e0) + .0062 * bow],
          hw = Math.hypot(b[1] - a[1], b[2] - a[2]) / 2, thick = mix(.003, .0011, Math.pow(g, .5));
        for (let i = 0; i < C; i++) {
          const f = i < N, u = f ? mix(-1, 1, i / (N - 1)) : mix(1, -1, (i - N) / (N - 1)), m = (u + 1) / 2,
            dip = hw * .95 * Math.pow(1 - Math.pow(Math.abs(u), 2.4), 1), o = f ? 0 : -thick - .3 * thick * (1 - u * u);
          p.push(HX + mix(a[0], b[0], m) - dip + o, HY + mix(a[1], b[1], m), s * (mix(a[2], b[2], m) + (f ? 0 : u * thick * .35)));
          const e = step01(.0, .3, t);
          si.push(h, J['ear' + q], 0, 0);
          sw.push(1 - e, e, 0, 0);
          v.push(f ? 1 : 0, u, g);
        }
      }
      for (let j = 0; j < M; j++)
        for (let i = 0; i < C; i++) {
          const a = j * C + i, b = j * C + ((i + 1) % C);
          s > 0 ? I.push(a, a + C, b, b, a + C, b + C) : I.push(a, b, a + C, b, b + C, a + C);
        }
      return [[{ p, i: I, si, sw, v, n: normals(p, I) }, 3]];
    });
    S.push(...lids, ...ears);
    yield;
    // 털: 길이, 눕는 방향, 흰 곳, 드러난 살갗
    const g = new THREE.InstancedBufferGeometry(), pos = [], nor = [], D = [], M = [], Z = [], si = [], sw = [], idx = [], d = V(),
      n = V();
    let count = 0;
    for (const [f, kind] of S) {
      const o = pos.length / 3, N = f.p.length / 3;
      for (let i = 0; i < N; i++) {
        const x = f.p[i * 3], y = f.p[i * 3 + 1], z = f.p[i * 3 + 2], az = Math.abs(z), sg = Math.sign(z), bn = R.bones[f.si[i * 4]].name,
          fx = x - HX, fy = y - HY;
        n.fromArray(f.n, i * 3);
        let len, white = 0, bare = 0, thin = 0,
          ao = f.ao
            ? mix(
                .62,
                1,
                step01(
                  .05,
                  .95,
                  !kind && x > .09
                    ? Math.min(f.ao[i], clamp(skin(x + n.x * .014, y + n.y * .014, z + n.z * .014) / .014, 0, 1))
                    : f.ao[i],
                ),
              )
            : 1;
        let lw = 0;
        if (!kind) for (let k = 0; k < 4; k++) if (/^[fh][sekwhp]/.test(R.bones[f.si[i * 4 + k]].name)) lw += f.sw[i * 4 + k];
        const tail = bn.startsWith('tail'), hd = kind || (x > .176 && fy > -.05);
        if (hd) {
          const mz = step01(.024, .037, fx) * step01(.005, -.006, fy), jowl = step01(.016, -.026, fx) * step01(.018, -.008, fy);
          len = mix(mix(mix(.0036, .005, step01(.02, -.03, fx)), .0092, jowl), .0019, mz);      // 볼과 턱 옆의 털이 길어 목으로 이어진다
          white = Math.max(
            step01(.0275, .018, Math.hypot((fy + .0215 - (fx - .042) * .42) * .92, az * .78, (fx - .047) * .62)),
            step01(-.021, -.033, fy) * step01(.05, .4, n.x - n.y * .55) * step01(.06, .036, az),
            step01(.0052, .0022, az + fy * .1) * step01(.02, .03, fx) * step01(.03, .02, fy) * .9,
          );
          const nose = Math.hypot(fx - .051, (fy + .0064) * 1.1, z * .85);
          len = mix(len, .0002, step01(.0085, .0055, nose));
          d.set(-.75, fy > 0 ? .35 + fy * 8 : -.3, sg * .55).lerp(D1.set(-1, -.55, sg * .18), step01(.012, -.016, fx));
          d.lerp(D1.set(-.75, -.25, sg * .45), mz);
          if (fx > .03 && az < .006 && fy > -.004) d.set(-.3, 1, 0);
          if (kind === 1) {
            const ey = Math.hypot(fx - EY[0] - .007, fy - EY[1], az - EY[2] - .0032);
            len = mix(len, .0004, step01(.015, .0107, ey));
          }
          if (kind === 2) {
            const t = f.v[i];
            len = t < .15 ? .0002 : mix(.0004, .0015, step01(.2, 1, t));
            bare = t < .05 ? -.9 : 0;
            d.set(-.5, fy - EY[1], (az - EY[2]) * sg).multiplyScalar(60);
            d.x = -.4;
            ao = mix(.86, 1, t);
          }
          if (kind === 3) {
            const inn = f.v[i * 3], u = f.v[i * 3 + 1], t = f.v[i * 3 + 2];
            d.set(-.15, 1, 0);
            len = mix(.0024, .0014, t);
            if (inn) {
              const e = step01(1, .72, Math.abs(u));
              bare = e * mix(1, .86, t);
              ao = mix(1, mix(.74, 1, step01(.05, .5, t)), e);
              len = mix(.0016, .0007, e);
              const tuft = Math.max(step01(.2, -.85, u) * step01(1, .35, t), step01(.22, .04, t) * .9);
              if (tuft > .02) {
                len = mix(len, .0125, tuft);
                white = tuft;
                bare *= 1 - tuft * .9;
                thin = .25 * tuft;
                ao = mix(ao, 1, tuft);
                d.set(.35, .55, sg * .75);
              }
            }
          }
        } else {
          // 다리와 몸은 뼈의 가중치(lw)로 섞어야 이은 자리가 보이지 않는다
          const foot = /p.$/.test(bn), lo = x > 0 ? step01(.075, .05, y) : step01(.058, .036, y), front = step01(.092, .128, x),
            low = step01(.175, .15, y);
          thin = -lw;
          white = Math.max(
            step01(-.45, -.92, n.y) * step01(.2, .16, y) * step01(-.085, -.045, x),
            step01(.115, .145, x) * step01(.262, .235, y) * step01(.05, .4, n.x - n.y * .3 + .2),
          );
          white = Math.max(lo * step01(.2, .6, lw), white * mix(1, step01(.1, .16, y), lw));
          len = foot
            ? y < .006
              ? .0006
              : mix(.001, .0019, step01(.014, .026, y))
            : mix(tail ? .007 : mix(.0062, .008, front), mix(.0058, .0026, step01(.15, .07, y)), lw);
          d.set(-1, tail ? 0 : -.28, 0);
          if (!tail)
            d.lerp(D1.set(-1, -.1, 0), low)
              .lerp(D1.set(-.6, -.8, 0), front)
              .lerp(D1.set(-.25, -1, 0), lw);
          if (foot) d.set(1, -.2, 0);
        }
        d.addScaledVector(n, -d.dot(n));
        if (d.lengthSq() > 1e-6) d.normalize();
        pos.push(x, y, z);
        nor.push(n.x, n.y, n.z);
        D.push(d.x, d.y, d.z, len);
        M.push(white, bare, thin, ao);
        Z.push(hd ? .00052 : .00068);
        for (let k = 0; k < 4; k++) {
          si.push(f.si[i * 4 + k]);
          sw.push(f.sw[i * 4 + k]);
        }
        if (++count % 1200 === 0) yield;
      }
      for (const i of f.i) idx.push(o + i);
      yield;
    }
    const L = (this.layers = Cat.KIND.layers);
    for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['aD', D, 4], ['aM', M, 4], ['aZ', Z, 1], ['skinWeight', sw, 4]])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setIndex(idx);
    this.rise = [i => 1 - i / (L - 1), i => i / (L - 1)].map(
      f =>
        new THREE.InstancedBufferAttribute(
          Float32Array.from({ length: L }, (_, i) => f(i)),
          1,
        ),
    );
    g.setAttribute('aS', this.rise[0]);
    g.instanceCount = L;
    yield;      // 바깥 겹부터 그리면 가려진 안쪽 겹의 셈이 줄어 빠르다
    const fur = this.std(
      { roughness: .82 },
      {
        vpars: FURV + ' attribute float aZ;', pre: '{ float h=aS, l=aD.w; transformed+=normal*l*h*(1.-.30*h)*.62+aD.xyz*l*h*h*1.05; }',
        vert: 'vR=position; vM=aM; vD=aD.xyz; vH=vec2(aS,aZ);',
        pars: 'varying vec3 vR; varying vec4 vM; varying vec3 vD; varying vec2 vH;\n' + FUR, albedo: COAT(this.constructor.COAT),
        rough: 'roughnessFactor=mix(.82,.40,smoothstep(.9,1.,ns1));',
        emit:
          '{ vec3 c=floor(vR/vH.y); normal=normalize(normal+(vec3(h1(c+3.),h1(c+5.),h1(c+9.))-.5)*.22*smoothstep(.0,.4,vH.x)*(1.-far)); }' +
          this.emit,
      },
    );
    this.fur = skinned(g, fur, R);
    this.root.add(this.fur);
    yield;
    // 눈과 수염
    const X = new Parts(), hairs = [.86, .84, .8];
    for (const [q, s] of [['L', 1], ['R', -1]]) {
      const e = H(EY[0], EY[1], EY[2] * s), c = Math.cos(ry(s) * .66), k = Math.sin(ry(s) * .66),
        loc = (x, y, z) => {
          x -= e[0];
          y -= e[1];
          z -= e[2];
          return [(x * c - z * k) / ER, y / ER, ((x * k + z * c) / ER) * s];
        };
      const eye = ball(...e, ER, 28, 20), ep = eye.attributes.position, I = [];
      for (let i = 0; i < eye.index.count; i += 3) {
        const t = [0, 1, 2].map(j => eye.index.getX(i + j));
        if (t.some(v => loc(ep.getX(v), ep.getY(v), ep.getZ(v))[0] > .45)) I.push(...t);
      }
      eye.setIndex(I);      // 눈알은 앞쪽만
      X.add(eye, h, this.constructor.COAT.eye, 4, loc);
      for (let i = 0; i < 9; i++) {
        const row = i % 3, t = (i / 3) | 0, y = HY - .0142 - row * .0028, x = HX + .0452 - t * .0045, a = .35 + t * .28,
          el = .2 - row * .2, l = .052 - .006 * t;
        X.tube(
          [
            [x, y, s * (.0118 + t * .002), .00022],
            [x + l * .16 * Math.cos(a), y + l * .4 * el + .002, s * (.012 + l * .45), .00018],
            [x - l * .15 * t, y + l * el - .004, s * (.012 + l), .00004],
          ],
          h,
          hairs,
          1,
          4,
          3,
        );
      }
      for (let i = 0; i < 3; i++)
        X.tube(
          [
            [HX + .024, HY + .0195 + i * .0008, s * (.014 + i * .002), .00018],
            [HX + .032, HY + .029, s * (.018 + i * .003), .00013],
            [HX + .032, HY + .038 - i * .002, s * (.024 + i * .005), .00003],
          ],
          h,
          hairs,
          1,
          4,
          2,
        );
    }
    this.hard = hardMat(this.std, this.emit, this.U);
    this.root.add(skinned(X.done(), this.hard, R));
    this.root.add(R.bones[0]);
    this.pose(0, { speed: 0 });
    yield;
  }
  // 그림자의 윤곽을 그릴 때는 안쪽의 세 겹만
  thin(on) {
    const g = this.fur.geometry;
    g.setAttribute('aS', this.rise[on ? 1 : 0]);
    g.instanceCount = on ? 3 : this.layers;
  }

  // 상태: speed 빠르기, turn 도는 빠르기, air 떠 있는지, vy, sit 앉기, hf와 hb 앞뒤 발밑의 높이(root 기준), look, ready 뛰기 앞서 웅크림, foot(x, z,
  //   y) 발 디딜 높이, at, yaw(root의 자리와 방향), light 밝기
  pose(dt, S) {
    const s = this.s, R = this.R.at, v = S.speed ?? 0, run = step01(1.5, 3.2, v), go = step01(.04, .5, v);
    s.t += dt;
    const t = s.t;
    s.sit = ease(s.sit, S.sit ? 1 : 0, dt, S.sit ? .22 : .13);
    s.air = ease(s.air, S.air ? 1 : 0, dt, .06);
    s.crouch = ease(s.crouch, S.ready ?? 0, dt, .035);
    s.squash = ease(s.squash, 0, dt, .1);
    if (S.land) s.squash = Math.min(1, S.land);
    s.hf = ease(s.hf, S.hf ?? 0, dt, .07);
    s.hb = ease(s.hb, S.hb ?? 0, dt, .07);
    s.vv = ease(s.vv ?? 0, v, dt, .1);
    s.wall = ease(s.wall ?? 0, S.wall ? 1 : 0, dt, .12);
    const duty = mix(.62, .3, run), travel = mix(.17, .245, step01(0, 1, v)), freq = (v * duty) / travel;
    s.ph = (s.ph + freq * dt) % 1;
    const w = s.ph * TAU, off = { hL: 0, fL: mix(.25, .56, run), hR: mix(.5, .1, run), fR: mix(.75, .46, run) }, si = s.sit,
      stand = 1 - si;
    // 몸통: 걸을 때는 두 번 오르내리고, 달릴 때는 등을 폈다 굽힌다
    const bob = go * stand * (1 - s.air) * mix(.0035 * Math.cos(w * 2 + .6), .014 * Math.sin(w + .4), run),
      flex = run * go * (1 - s.air) * .3 * Math.sin(w + 2.4),
      pitch = Math.atan2(s.hf - s.hb, .25) * (1 - si * .5) + (s.air > .01 ? clamp((S.vy ?? 0) * .13, -.34, .5) * s.air : 0),
      low = s.crouch * .06 + s.squash * .046 + run * .012 + s.wall * .052, breath = Math.sin(t * 1.9) * .0016 * (1 - go),
      sway = go * (1 - run) * .006 * Math.sin(w);
    const p = R.pelvis;
    p.position.set(mix(-.13, -.112, si) + si * .012, mix(.225 + s.hb + bob - low, .088 + s.hb * .85, si), sway);
    p.rotation.set(go * (1 - run) * .05 * Math.sin(w + .5), (S.turn ?? 0) * .05, pitch + si * 1.02 - flex * .9 - s.crouch * .1);
    R.loin.rotation.set(0, (S.turn ?? 0) * .05, -si * .06 + flex * .9);
    R.chest.rotation.set(-go * (1 - run) * .05 * Math.sin(w + .5), (S.turn ?? 0) * .05, -si * .3 + flex * .8 - s.crouch * .05);
    R.chest.scale.setScalar(1 + breath * 4);
    R.head.scale.setScalar(1.13);
    this.root.updateMatrixWorld(true);
    // 머리: 몸이 흔들려도 앞을 본다
    s.look[0] = ease(s.look[0], S.look?.[0] ?? 0, dt, .13);
    s.look[1] = ease(s.look[1], S.look?.[1] ?? 0, dt, .13);
    const cp = si * .46 + pitch + flex * .8 - s.crouch * .15, lift = mix(mix(.34, .16, go), .12, si) - run * .35 - s.crouch * .3;
    R.neck.rotation.set(0, s.look[0] * .4, -cp * .55 + lift);
    R.head.rotation.set(s.look[0] * .1, s.look[0] * .6, -cp * .45 - lift * .9 + s.look[1] + go * (1 - run) * .02 * Math.sin(w * 2));
    // 귀와 눈꺼풀
    s.nb -= dt;
    if (s.nb < 0) {
      s.blink = 1;
      s.nb = 1.6 + 3.4 * R1(t);
    }
    s.blink = Math.max(0, s.blink - dt / .17);
    const bl = Math.sin(Math.min(1, s.blink) * Math.PI), lazy = si * .07;
    for (const [q, i, k] of [['L', 0, 1], ['R', 1, -1]]) {
      const f = Math.max(0, Math.sin(t * (.9 + i * .23) + i * 2)) ** 40 * Math.sin(t * 34) * .3;
      s.ear[i] = ease(s.ear[i], s.look[0] * -.2 + run * .5 * k * 0 + f, dt, .03);
      R['ear' + q].rotation.set(0, s.ear[i] - k * run * .5, run * .45 + Math.abs(f) * .3);
      R['lid' + q].quaternion.setFromAxisAngle(D1.set(k * Math.sin(EA), 0, -Math.cos(EA)), 1.22 * Math.min(1, bl + lazy));
    }
    this.U.uPupil.value = ease(this.U.uPupil.value, mix(.95, .2, S.light ?? .7), dt, .5);
    // 꼬리
    const up = mix(mix(mix(-.86, .85, go), -.12, run) * stand + s.air * -.2, -.1, s.wall), wave = mix(mix(1, .5, go), .3, run);
    for (let i = 0; i < 7; i++) {
      const a = i / 6, sw = Math.sin(t * mix(1.3, 3.0, go) - i * .62) * (.1 + .13 * a) * wave + (S.turn ?? 0) * -.05;
      R['tail' + i].rotation.set(
        0,
        sw * stand +
          si *
            (i === 0
              ? .3
              : .44 + .05 * Math.sin(t * 1.1 - i * .5) + (i > 4 ? .22 * Math.max(0, Math.sin(t * .8)) * Math.sin(t * 2.6) : 0)),
        i === 0
          ? -(up * .75) - pitch * .7 - si * .72 + flex
          : -(up * .16) * (i < 4 ? 1 : -1.6) + si * (i === 1 ? .0 : -.015) + stand * (1 - go) * (i > 3 ? -.26 : -.02),
      );
    }
    // 앉으면 꼬리를 바닥에 내려 몸을 두른다. 몸이 서 있으므로 바닥에 대고 잰 방향으로 맞춘다
    this.root.updateMatrixWorld(true);
    if (si > .01)
      for (let i = 0; i < 7; i++) {
        const b = R['tail' + i], tip = i > 4 ? .3 * Math.max(0, Math.sin(t * .8)) * Math.sin(t * 2.6) * (i - 4) : 0;
        b.parent.getWorldQuaternion(Q1).premultiply(Q2.copy(this.root.getWorldQuaternion(Q3)).invert());
        Q2.setFromAxisAngle(D1.set(0, 1, 0), CURL[i] + tip).multiply(Q3.setFromAxisAngle(Z1, FALL[i]));
        b.quaternion.slerp(Q1.invert().multiply(Q2), si);
        b.updateMatrixWorld(true);
      }
    this.step(dt, S, { duty, travel, freq, off, run, go, v });
  }
  // 다리: 디딘 발은 세계의 자리에 붙여 두고 몸이 지나가게 한다. 든 발은 다음에 디딜 자리로 옮긴다
  //   S.frame: 바닥이 벽처럼 선 곳에 있을 때 0이 아닌 번호. at, yaw, foot은 그 면을 바닥으로 편 좌표가 된다   S.hold: 붙들 세계의 자리 { fL, fR, hL,
  //   hR }   S.wall: 벽에 매달렸는지
  //   S.foot이 null이면 디딜 데가 없는 것이다. 둘레를 더 찾아보고(seek), 그래도 없으면 발을 몸 밑으로 모은다(l.free)   S.reach: 발이 닿는 높이의 범위
  //   S.slant: 앞이 아니라 비껴 나아가는 각
  step(dt, S, G) {
    const s = this.s, R = this.R.at, at = S.at ?? O3, yaw = S.yaw ?? 0, c = Math.cos(yaw), k = Math.sin(yaw),
      W = (x, z, o) => o.set(at.x + x * c + z * k, 0, at.z - x * k + z * c), ground = S.foot ?? (() => at.y), [lo, hi] = S.reach ?? REACH,
      first = !this.legs;
    if (first)
      this.legs = Object.fromEntries(['hL', 'fL', 'hR', 'fR'].map(n => [n, { p: V(), from: V(), to: V(), u: -1, q: V(), lift: 0 }]));
    this.flat = S.frame ? [at.x, at.y, at.z, c, k] : null;
    // 바닥이 바뀌면 발을 보이던 자리 그대로 옮겨 적는다
    if ((S.frame ?? 0) !== (s.frame ?? 0)) {
      s.frame = S.frame ?? 0;
      for (const n in this.legs) {
        const l = this.legs[n];
        if (!l.loc) continue;
        W(l.loc.x, l.loc.z, l.p);
        l.p.y = at.y + l.loc.y;
        for (const q of ['q', 'from', 'to']) l[q].copy(l.p);
        l.u = -1;
        l.air = false;
        l.down = 0;
      }
    }
    const seek = (l, f, z, lv, o) => {
      // o 둘레에서 발이 닿는 높이의 자리를 찾아 o에 적는다. 같은 걸음에서 앞서 고른 자리부터 본다
      const bx = o.x, bz = o.z, a = (l.a ??= [0, 0, 0]);
      if (!l.set) a[2] = 0;
      let best = -1, cost = 1e9, by = 0;
      for (let i = -1; i < SEEK.length; i++) {
        const j = i < 0 ? a[2] : i;
        if (i < 0 ? !j : i && i === a[2]) continue;
        const u = SEEK[j][0] * (f ? 1 : -1), w = SEEK[j][1] * z, y = ground(bx + u * c + w * k, bz - u * k + w * c, at.y);
        if (y === null || y - lv < lo || y - lv > hi) continue;
        const e = S.reach ? Math.abs(y - lv) : 0, q = e + Math.hypot(u, w) * .5 - (i < 0 ? .03 : 0);
        if (q < cost) {
          cost = q;
          best = j;
          by = y;
        }
        if (e < .035) break;
      }
      if (best < 0) {
        a[0] = a[1] = a[2] = 0;
        return false;
      }
      const u = SEEK[best][0] * (f ? 1 : -1), w = SEEK[best][1] * z;
      a[0] = u * c + w * k;
      a[1] = w * c - u * k;
      a[2] = best;
      o.set(bx + a[0], by, bz + a[1]);
      return true;
    };
    const gather = (f, nz, o) => {
      W(f ? .088 : -.092, nz * .9, o);
      o.y = at.y + (f ? s.hf + .085 : s.hb + .07);
    };
    const si = s.sit, moving = G.v > .06, swing = (1 - G.duty) / Math.max(G.freq, .5),
      busy = Object.values(this.legs).filter(l => l.u >= 0).length, ca = Math.cos(S.slant ?? 0), sa = Math.sin(S.slant ?? 0);
    for (const n in this.legs) {
      const l = this.legs[n], f = n[0] === 'f', z = n[1] === 'L' ? 1 : -1,
        nx = f ? mix(.112, .066, si) + s.wall * .045 : mix(-.138, -.008, si),
        nz = z * (f ? mix(.033, .026, si) : mix(.036, .057, si)) * mix(1, .75, G.run) * (1 + s.wall * .4), x = nx, H = W(x, nz, F0);
      if (first || S.jumped) {
        l.p.copy(H);
        l.p.y = ground(H.x, H.z, at.y) ?? at.y;
        l.u = -1;
        l.air = l.free = false;
        if (l.a) l.a[0] = l.a[1] = l.a[2] = 0;
      }
      if (S.hold?.[n]) {
        l.fold = ease(l.fold ?? 0, 0, dt, .05);
        this.leg(n, S.hold[n], f, z, l.fold, dt, true);
        W(l.loc.x, l.loc.z, l.p);
        l.p.y = at.y + l.loc.y;
        l.q.copy(l.p);
        l.u = -1;
        l.air = l.free = l.lag = 0;
        continue;
      }
      if (S.air) {
        l.free = l.lag = 0;      // 떠 있을 때: 오를 때는 앞발을 모으고 뒷발을 뻗고, 내릴 때는 앞발을 뻗는다
        const vy = S.vy ?? 0, up = step01(-1.2, 1.6, vy);
        const tx = f ? mix(.15, .118, up) : mix(-.085, -.215, up), ty = f ? mix(-.005, .105, up) : mix(.085, .035, up);
        l.r ??= [0, 0];
        if (!l.air) {
          l.air = true;
          const q = l.u >= 0 ? l.q : l.p;
          l.r[0] = clamp((q.x - at.x) * c - (q.z - at.z) * k, -.3, .26);
          l.r[1] = q.y - at.y;
        }
        l.r[0] = ease(l.r[0], tx, dt, .06);
        l.r[1] = ease(l.r[1], ty, dt, .06);
        W(l.r[0], nz, l.q);
        l.q.y = at.y + l.r[1];
        l.u = -1;
        l.fold = f ? up * .9 : (1 - up) * .5;
        this.leg(n, l.q, f, z, l.fold, dt);
        continue;
      }
      // 막 내려앉았으면 바로 밑에 디딘다
      if (l.air) {
        l.air = false;
        W(x + G.v * .06, nz, l.to);
        l.to.y = ground(l.to.x, l.to.z, at.y) ?? at.y;
        l.from.copy(l.q);
        l.p.copy(l.to);
        l.u = f ? .6 : .35;
        l.down = .07;
      }
      if (l.down > 0) {
        l.down -= dt;
        l.u = Math.min(.99, l.u + dt / .12);
        if (l.down <= 0) {
          l.p.copy(l.to);
          l.u = -1;
        }
      } else if (moving && si < .3) {
        // 걸음의 중간에서 걷기 시작하면 발이 제자리에서 떠서 제 빠르기로 따라잡는다(lag: 옮기는 시간)
        const p = (s.ph + G.off[n]) % 1;
        if (l.lag) {
          l.u += dt / l.lag;
          if (l.u >= 1) {
            l.p.copy(l.to);
            l.u = -1;
            l.lag = 0;
          }
        } else if (p < G.duty) {
          if (l.u >= 0) {
            l.p.copy(l.to);
          }
          l.u = -1;
        } else {
          let u = (p - G.duty) / (1 - G.duty);
          if (l.u < 0) {
            l.from.copy(l.p);
            l.set = false;
            if (u > .2) {
              l.lag = Math.max(1 - u, .35) * swing;
              u = 0;
            }
          }
          l.u = Math.max(l.u, u);
        }
      }
      else {
        l.lag = 0;
        const e = l.free
          ? (l.try = (l.try ?? 0) + dt) > .5 && ((l.try = 0), F1.copy(H), seek(l, f, z, S.reach ? at.y + (f ? s.hf : s.hb) : at.y, F1))
            ? 1
            : 0
          : Math.hypot(l.p.x - H.x - (l.a?.[0] ?? 0), l.p.z - H.z - (l.a?.[1] ?? 0));
        if (l.u < 0 && e > (si > .02 && si < .98 ? .012 : .03) && busy < 2) {
          l.from.copy(l.p);
          l.u = 0;
          l.set = false;
        } else if (l.u >= 0) {
          l.u += dt / .17;
          if (l.u >= 1) {
            l.p.copy(l.to);
            l.u = -1;
          }
        }
      }
      if (l.down > 0) l.q.lerpVectors(l.from, l.to, step01(0, 1, l.u));
      else if (l.u >= 0) {
        const lead = moving ? G.travel * .5 + G.v * (1 - l.u) * (l.lag || swing) : 0, tw = (S.turn ?? 0) * .1;
        const lv = at.y + (f ? s.hf : s.hb);
        for (const q of [1, .55, .1]) {
          W(x + lead * q * ca, nz + lead * q * sa, F1);
          if ((ground(F1.x, F1.z, at.y) ?? -9) < lv + .19) break;
        }
        if (tw) {
          // 한 번에 두 단을 디디지 않는다
          const a = Math.cos(tw), b = Math.sin(tw), dx = F1.x - at.x, dz = F1.z - at.z;
          F1.x = at.x + dx * a + dz * b;
          F1.z = at.z - dx * b + dz * a;
        }
        const late = l.u > .25 && l.set;
        if (late && S.reach && !l.free) F1.copy(l.to);
        else {
          const ok = !(late && l.free) && seek(l, f, z, S.reach ? lv : at.y, F1);
          if (late && !l.free && !ok) F1.copy(l.to);
          else if ((l.free = !ok)) gather(f, nz, F1);
        }
        l.set = true;
        l.to.copy(F1);      // 반쯤 옮긴 발은 갈 자리를 바꾸지 않는다
        const u = clamp(l.u, 0, 1), e = u * u * (3 - 2 * u);
        l.q.lerpVectors(l.from, l.to, e);
        const rise = Math.max(0, l.to.y - l.from.y), h = mix(moving ? .03 : .022, .055, G.run) + rise * .35;
        l.q.y = mix(l.from.y, l.to.y, step01(0, rise > .03 ? .55 : 1, u)) + Math.sin(Math.PI * Math.pow(u, .8)) * h;
        l.q.y = Math.min(l.q.y, Math.max(l.to.y + .015, lv + .1));
        l.fold = Math.sin(Math.PI * Math.min(1, u * 1.15)) * mix(.75, 1.1, G.run);
        // 뒷발을 높이 들 때는 뒤로 차올리지 않고 몸 밑으로 당겨 올린다
        if (!f) {
          const up = l.q.y - at.y - s.hb - .07, b = (l.q.x - at.x) * c - (l.q.z - at.z) * k, d = Math.min(-.15, -.29 + up * 1.1) - b;
          if (up > 0 && d > 0) {
            l.q.x += d * c;
            l.q.z -= d * k;
          }
        }
      } else if (l.free) {
        gather(f, nz, l.q);
        l.p.copy(l.q);
        l.fold = ease(l.fold ?? 0, .7, dt, .08);
      } else {
        l.q.copy(l.p);
        const d = Math.hypot(l.p.x - H.x, l.p.z - H.z);
        // 너무 뒤처진 발은 바로 뗀다
        if (d > .9) {
          l.p.copy(H);
          l.p.y = ground(H.x, H.z, at.y) ?? at.y;
        } else if (d > .3 && moving) {
          l.from.copy(l.p);
          l.to.copy(l.p);
          l.u = 0;
          l.lag = swing * .6;
          l.set = false;
        }
        l.fold = 0;
        const back = (l.p.x - H.x) * c - (l.p.z - H.z) * k;
        l.fold = moving ? step01(-.02, -.13, back) * .55 : 0;
      }
      this.leg(n, l.q, f, z, l.fold, dt);
    }
  }
  // 두 마디를 구부려 발을 자리에 놓는다. foot: 세계의 자리, fold: 발목을 접은 정도
  leg(n, foot, f, z, fold, dt, world) {
    const R = this.R.at, q = n[1], N = f ? ['fs', 'fe', 'fw', 'fp'] : ['hs', 'hk', 'hh', 'hp'], [a, b, c, d] = N.map(k => R[k + q]),
      si = this.s.sit, inv = I4.copy(this.root.matrixWorld).invert(), T = L0.copy(foot), F = world ? null : this.flat;
    if (F) T.set((foot.x - F[0]) * F[3] - (foot.z - F[2]) * F[4], foot.y - F[1], (foot.x - F[0]) * F[4] + (foot.z - F[2]) * F[3]);
    else T.applyMatrix4(inv);
    (this.legs[n].loc ??= V()).copy(T);
    T.y += .012;
    // 발목에서 발까지. 앞발은 거의 곧고, 뒷발은 뒤꿈치가 뒤로 들린다. 앉으면 뒤꿈치가 바닥에 닿는다
    const m = L1.copy(c.rest).sub(d.rest), ml = m.length();
    let an = Math.atan2(m.y, m.x);
    if (f) an += fold * 1.15;
    else {
      an = mix(an, 3.02, si) + fold * .62;
    }
    m.set(Math.cos(an) * ml, Math.sin(an) * ml, 0);
    const K = L2.copy(T).add(m), A0 = a.getWorldPosition(L3).applyMatrix4(inv), l1 = b.rest.distanceTo(a.rest),
      l2 = c.rest.distanceTo(b.rest), D = L4.subVectors(K, A0);
    let r = D.length();
    const mx = (l1 + l2) * .995;
    if (r > mx) {
      D.multiplyScalar(mx / r);
      K.copy(A0).add(D);
      r = mx;
    }
    D.divideScalar(r);
    const ca = clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1), sa = Math.sqrt(1 - ca * ca),
      pole = L5.set(f ? -1 : 1, si * (f ? 0 : .8), f ? 0 : z * (.22 + si * .06));
    pole.addScaledVector(D, -pole.dot(D)).normalize();
    const J = L6.copy(A0)
      .addScaledVector(D, l1 * ca)
      .addScaledVector(pole, l1 * sa);
    aim(a, b, D1.subVectors(J, A0), this.root);
    aim(b, c, D1.subVectors(K, J), this.root);
    D1.subVectors(T, K);
    if (D1.lengthSq() > 1e-8) aim(c, d, D1, this.root);      // 발바닥은 바닥과 나란히
    d.parent.getWorldQuaternion(Q1).premultiply(Q2.copy(this.root.getWorldQuaternion(Q3)).invert());
    d.quaternion
      .copy(Q1)
      .invert()
      .multiply(Q2.setFromAxisAngle(Z1, -fold * (f ? .9 : .6)));
    d.updateMatrixWorld(true);
  }
  eye(out) {
    return this.R.at.head
      .localToWorld(out.set(.062, .018, 0))
      .sub(this.root.position)
      .applyQuaternion(Q1.copy(this.root.quaternion).invert());
  }
}

// 고등어 무늬 고양이: 잿빛이 도는 갈색 바탕에 검은 줄무늬
export class Mackerel extends Cat {
  static COAT = MACKEREL;
}

// 삼색 고양이: 흰 바탕에 검은 점과 주황 점
export class Calico extends Cat {
  static COAT = CALICO;
}
