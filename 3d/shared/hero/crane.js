// 흑두루미(어른새). 몸길이 약 98cm, 날개를 펴면 약 1.75m. 몸은 짙은 잿빛, 머리와 목은 흰색, 이마는 검고 정수리에 붉은 살갗,
//   셋째날개깃이 꽁지를 덮고 늘어진다. 표에 적는 것은 bird.js의 맨 위에 있다
//   목은 관절 다섯에 머리를 더한 여섯으로 굽힌다. NECK은 자세마다 마디가 땅에 대해 들린 각도이고, 앞에서부터 가슴 쪽이다
import * as THREE from 'three';
import { mix, step01, V, damp as ease, TAU, clamp, wrap } from '../character/maths.js';
import { ROWS } from './bird-mat.js';
import { Bird, A, NA } from './bird.js';
import { hull, ball, girth } from './mesh.js';

const COAL = [.03, .03, .033], SHANK = [.05, .046, .042];
const NECK = {
  fly: [-.05, .02, .06, .06, .02, -.04], alert: [.95, 1.42, 1.6, 1.56, 1.22, -.06], ease: [.62, 1.22, 1.62, 1.66, 1.18, -.12],
  peck: [-.74, -1.02, -1.18, -1.28, -1.36, -1.3], land: [.1, .24, .3, .24, .1, -.14], cry: [1.05, 1.42, 1.56, 1.56, 1.4, .95],
};
const CRANE = {
  size: 2.6, neck: [.05, .006, 0], head: [.172, .0118, 0], tail: [-.08, .006, 0], thigh: [-.016, -.016, .0165],
  tarsus: [-.016, -.11, .0175], foot: [-.016, -.194, .018], sole: .0034, eye: [.1868, .015, .0078], look: [.212, .03, 0],
  iris: '.40,.095,.020', tuck: [-1.575, -.02, -1.42], beat: [1.9, 2.5], snap: .22, drop: .75,
  chain: ['tail', 'body', 'neck', 'neck2', 'neck3', 'neck4', 'neck5', 'head'],
  bones: L =>
    L.flatMap(b =>
      b[0] === 'neck'
        ? [
            b,
            ['neck2', 'neck', [.076, .0088, 0]],
            ['neck3', 'neck2', [.1005, .0094, 0]],
            ['neck4', 'neck3', [.125, .01, 0]],
            ['neck5', 'neck4', [.149, .0106, 0]],
          ]
        : b[0] === 'head'
          ? [['head', 'neck5', b[2]]]
          : [b],
    ),
  // 머리에서 꼬리까지의 마디: 앞, 위, 위로, 아래로, 옆으로의 굵기, 뼈(0 꼬리 1 몸 2~6 목 7 머리)
  hull: [
    [.2002, .011, .0022, .0024, .0022, 7],
    [.199, .0111, .0044, .0044, .004, 7],
    [.1945, .0118, .0078, .0066, .0063, 7],
    [.189, .0124, .0104, .0084, .0081, 7],
    [.183, .0127, .0119, .0102, .0098, 7],
    [.176, .0122, .0121, .0113, .0104, 6.9],
    [.169, .0114, .0109, .011, .0098, 6.5],
    [.16, .0109, .0088, .0094, .0085, 6],
    [.149, .0106, .0085, .0088, .0082, 5.5],
    [.137, .0103, .0086, .0089, .0083, 5],
    [.125, .01, .0088, .0092, .0085, 4.5],
    [.1128, .0097, .0093, .0098, .009, 4],
    [.1005, .0094, .0101, .0108, .0098, 3.5],
    [.088, .009, .0113, .0124, .011, 3],
    [.076, .0082, .0132, .015, .013, 2.5],
    [.063, .0066, .0164, .0195, .0166, 2],
    [.05, .0044, .0205, .0254, .0214, 1.5],
    [.034, .0014, .0252, .0322, .0275, 1.15],
    [.012, -.001, .0286, .036, .0322, 1],
    [-.012, -.001, .0288, .0342, .0325, 1],
    [-.036, .0006, .0258, .0278, .029, 1],
    [-.06, .0032, .02, .0196, .0228, .9],
    [-.08, .0054, .0138, .0126, .0165, .4],
    [-.1, .0066, .0075, .0072, .011, 0],
    [-.118, .0074, .0008, .001, .005, 0],
  ],
  // 흰 머리와 목, 검은 이마와 부리 둘레, 붉은 정수리, 짙은 잿빛 몸. 흰빛은 목덜미 쪽이 더 아래까지 내려온다
  skin: `vec2 sc=vec2(-p.x,atan(p.z,p.y+.002)*.030); float line=.0885+clamp(p.y-.0095,-.012,.012)*-.95+n1*.004+n2*.006+(texture2D(uN,vec2(p.x*7.,atan(p.z,p.y-.009)*1.1)).g-.5)*.0085, m=smoothstep(line-.0016,line+.0016,p.x), low=smoothstep(.1,-.9,ny), rear=smoothstep(-.050,-.080,p.x);
      vec3 ash=mix(vec3(.116,.114,.118),vec3(.084,.082,.085),low); ash=mix(ash,vec3(.150,.148,.152),smoothstep(.045,.085,p.x)*.7); ash=mix(ash,vec3(.036,.034,.035),rear*.85)*(1.+n1*.22+n2*.20); vec3 snow=vec3(.735,.730,.710)*(1.+n2*.06); snow=mix(snow,snow*vec3(.88,.90,.93),low*.5);
      if(p.y<-.050) ash*=mix(1.,.60,smoothstep(-.056,-.080,p.y)); float sz=mix(.0105,.0050,smoothstep(.02,.10,p.x)); c=mix(ash,snow,m)*(1.+scales(sc,sz)*mix(.42,-.09,m)*step(-.052,p.y));
      if(p.x>.168){ vec2 e=vec2(p.x-.1868,p.y-.0150); float gs=texture2D(uN,p.xz*26.+p.y*17.).g-.5, j=(n2+n1)*.0016+gs*.0030, fr=smoothstep(.1886,.1898,p.x+(p.y-.0150)*.30+j)*smoothstep(.0094,.0106,p.y+j), cap=smoothstep(.1800,.1815,p.x+j)*smoothstep(.0186,.0198,p.y+j+(p.x-.1868)*.25), rd=smoothstep(.1752,.1772,p.x+az*.30+j)*smoothstep(.1893,.1878,p.x+az*.25+j)*smoothstep(.0190,.0204,p.y+j);
        float gr=texture2D(uN,p.xz*70.+p.y*40.).r; c=mix(c,vec3(.022,.021,.022),max(fr,cap)); c=mix(c,vec3(.215,.024,.019)*mix(.35,1.25,gr),rd); c*=1.-.45*exp(-dot(e/vec2(.0052,.0042),e/vec2(.0052,.0042)))*step(.004,az); }`,
  horn: `float s=p.x, n0=texture2D(uN,p.xy*vec2(18.,60.)).r-.5; c=mix(vec3(.190,.150,.120),vec3(.400,.335,.225),smoothstep(.2005,.2190,s+n0*.004)); c=mix(c,vec3(.480,.430,.310),smoothstep(.2260,.2390,s)); c*=mix(.45,1.,smoothstep(.0,.0005,abs(p.y-vK.g-(s-.2)*-.115))); c*=1.-.6*exp(-pow((p.y-.0118)/.0006,2.))*smoothstep(.2035,.2050,s)*smoothstep(.2130,.2100,s);`,
  wing: {
    root: [.036, .016, .018], arm: [.07, .092, .062], yaw: [-.26, .3, -.26], lift: .13, sag: [.05, .04], stiff: .6, swing: .56, whip: .42,
    beat: .08,
  },
  vane: {
    n: [18, 10], len: (t, h) => (h > 0 ? mix(.108, .148, step01(0, .72, h)) - .014 * step01(.72, 1, h) : mix(.112, .107, t)),
    lead: (t, h) => (h > 0 ? mix(.013, .003, h) : mix(.017, .013, t)), an: [-.1, .06, -.12, .8], curve: (t, h) => .22 * h,
    camber: (t, h) => (h > 0 ? mix(.06, .016, h) : .07), thick: (t, h) => (h > 0 ? mix(.0055, .0012, Math.sqrt(h)) : mix(.009, .0055, t)),
    notch: (t, h) => (h > 0 ? [mix(.05, .4, step01(.28, .62, h)), mix(2.2, 2.7, h)] : [.055, 2.4]),
    rows: [[.6, .52, 20, .06], [.42, .35, 26, .05], [.29, .23, 32, .04], [.18, .14, 38, .03], [.1, .07, 44, .02]],
    lining: [[.52, .44, 20, .06], [.34, .28, 28, .05], [.2, .15, 36, .04]],
    seam: .3, layer: .42, mottle: .2,
    paint: `vec3 g=vec3(.126,.123,.126)*(1.+n1*.25), ink=vec3(.036,.034,.035); if(tail>.5) c=ink*1.25; else if(top>.5){ float d=row<.5?1.:row<1.5?mix(.38,.80,hand):row<2.5?mix(.10,.45,hand):0.; c=mix(g,ink,d); c*=row<.5?mix(1.35,.95,q):1.; } else { c=row<.5?vec3(.110,.106,.107):vec3(.145,.141,.144)*(1.+.2*(rn-.5)); c=mix(c,c*.72,hand*smoothstep(.55,1.,q)); } c*=1.+.35*min(rim,1.);`,
    fold: {
      cross: [.001, .007],
      body: x =>
        x > -.085
          ? null
          : [
              mix(.0055, .004, step01(-.085, -.17, x)),
              mix(.0135, .0095, step01(-.085, -.17, x)),
              .013,
              mix(.0165, .011, step01(-.085, -.17, x)),
            ],
      arm: (t, q) => [
        mix(mix(.02, .04, Math.sin(t * Math.PI * .5)), mix(-.112, -.09, t), q),
        mix(mix(.03, 2.08, Math.pow(t, .85)), mix(.02, 1.56, t), step01(0, 1, q)),
        .0036 + .005 * Math.sin(Math.PI * Math.min(1, q * 1.2)) * (1 - .5 * t) + .0012 * (1 - t) - .005 * (1 - step01(0, .1, q)),
      ],
      hand: (h, q) => [
        mix(mix(.04, .002, h), mix(-.088, -.15, Math.pow(h, .7)), q),
        mix(2.08 + .05 * h, mix(.95, 1.6, Math.pow(h, 2.2)), step01(0, .9, q)),
        mix(.0024, .0002, step01(0, .15, h)) - .005 * (1 - step01(0, .1, q)),
      ],
    },
    tail: {
      n: 12, at: [-.08, .007], base: .01, len: a => .07 - .006 * a * a, fan: [.13, .8], notch: [.09, 2.4], arch: -.004, bend: -.05,
    },
  },
  // 15 올이 풀린 셋째날개깃
  kinds: `{ float fr=sin((t*vF.z+au*vF.w*1.6)*300.+rn*30.)*.5+.5; if(au>.66+.34*fr&&t>.22) discard; c=mix(vec3(.100,.097,.100),c,smoothstep(.04,.50,t+au*.10)); c*=mix(1.15,.85,smoothstep(.2,.8,t)); if(side<.5) c*=1.5; }`,
  shaft: '.60+vec3(.012,.012,.012)', shade: ['.80', '.86', '.35'], matte: '.25', long: 'true',
  parts(S, J) {
    const g = [0, .0104, 0];
    S.add(
      hull(
        [
          [.1965, .0112, .0058, .001, .0056],
          [.2006, .011, .005, .001, .0045],
          [.2079, .01, .004, .001, .0034],
          [.2179, .0086, .0031, .001, .0026],
          [.2279, .0073, .0021, .0009, .0018],
          [.2338, .0065, .001, .0008, .0008],
          [.2352, .0063, .0002, .0002, .0002],
        ],
        null,
        4,
        16,
      ).g,
      J.head,
      g,
      6,
    ).add(
      hull(
        [
          [.1965, .0106, .001, .005, .005],
          [.2011, .0103, .001, .004, .0039],
          [.2088, .0094, .001, .0031, .003],
          [.2188, .0081, .001, .0024, .0022],
          [.2279, .0069, .0008, .0015, .0014],
          [.2337, .0061, .0002, .0002, .0002],
        ],
        null,
        4,
        16,
      ).g,
      J.head,
      g,
      6,
    );
    for (const s of [1, -1]) {
      const q = s > 0 ? 'L' : 'R', H = J['thigh' + q], T = J['tarsus' + q], F = J['foot' + q], e = [.1868, .0154, .0066 * s], r = .0029,
        z = .0175 * s, y0 = -.1945;
      S.add(ball(...e, r, 20, 14), J.head, [0, 0, 0], 7, (x, y, w) => [
        ((x - e[0] - .0004) / r) * 1.12,
        ((y - e[1]) / r) * 1.12,
        ((w - e[2]) * s) / r,
      ]);
      S.add(
        new THREE.TorusGeometry(.0024, .0004, 6, 22).rotateY(.32 * s).translate(e[0] + .0006, e[1], e[2] + .0021 * s),
        J.head,
        [.06, .045, .04],
        1,
      );
      // 깃 덮인 정강이 아래로 맨살의 긴 다리. 발목은 굵고, 발가락은 길다
      S.tube(
        [
          [-.013, -.014, .011 * s, .019, .014],
          [-.015, -.038, .0155 * s, .016, .0118],
          [-.016, -.057, .0172 * s, .0098, .0085],
          [-.016, -.074, z, .005, .0046],
          [-.016, -.084, z, .003, .0029],
        ],
        H,
        [1, 1, 1],
        0,
        16,
        4,
      )
        .tube(
          [
            [-.016, -.076, z, .0031],
            [-.016, -.094, z, .0027],
            [-.016, -.105, z, .0035],
            [-.016, -.1105, z, .0041],
            [-.016, -.115, z, .0028],
          ],
          H,
          SHANK,
          2,
          9,
          3,
        )
        .tube(
          [
            [-.0155, -.106, z, .0034],
            [-.0155, -.1115, z, .0039],
            [-.016, -.12, z, .0029],
            [-.016, -.15, z, .0024],
            [-.016, -.182, z, .0025],
            [-.0155, -.1935, z, .0034],
          ],
          T,
          SHANK,
          2,
          9,
          3,
        );
      for (const [a, l] of [[.02, .035], [.56, .029], [-.54, .0275]]) {
        const c = Math.cos(a), k = Math.sin(a), u = (t, y, r) => [-.015 + c * l * t, y0 + y, z + k * l * t, r];
        S.tube([u(0, .0002, .0028), u(.33, -.0006, .0021), u(.66, -.001, .0019), u(.95, -.0014, .0015)], F, SHANK, 2, 7, 3).tube(
          [u(.93, -.001, .0013), u(1.12, -.0022, .0002)],
          F,
          COAL,
          1,
          6,
          2,
        );
      }
      S.tube(
        [[-.017, y0 + .003, z, .002], [-.0275, y0 + .0004, z - .002 * s, .0007]],
        F,
        SHANK,
        2,
        6,
        2,
      );
    }
  },
  // 셋째날개깃만 한 장씩 만든다. u: 날개를 따라간 자리(0 어깨, 1 팔꿈치)
  feathers(put) {
    for (const s of [1, -1])
      for (let i = 0; i < 15; i++) {
        const t = i / 14;
        put(
          { s, row: 14, u: .15 + .95 * t, t },
          .11 + .044 * Math.sin(Math.PI * Math.pow(t, .8)) - .012 * (i % 3 === 1),
          mix(.015, .0125, t),
          2.8,
          0,
          15,
          1,
          [.046, .044, .045],
          -s,
        );
      }
  },
};
const QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), AY = V(0, 1, 0), AZ = V(0, 0, 1),
  SPINE = ['neck', 'neck2', 'neck3', 'neck4', 'neck5', 'head'], REST = { air: 1, flap: 0, brake: 0, dive: 0, tuck: 0, bank: 0 }, SHOW = {},
  STATE = {},
  BLANK = {
    peck: undefined, alert: undefined, dance: 0, open: 0, sync: undefined, pitch: undefined, level: undefined, low: 0, look: undefined,
    stand: null,
  };

export class Crane extends Bird {
  static FORM = CRANE;
  static KIND = {
    mode: 'fly', name: '흑두루미', r: .62, high: .53, dist: 3.7, near: .7, fov: 46, tilt: .34, look: .2, cast: 1.1, shade: .62,
    walk: { pace: [.8, 2.4], ease: .3, reach: [.34, .55], room: [.45, .56], step: [.34, .4] }, wade: .18, wary: true, dash: .75,
    dance: true, blob: [.55, .8],
  };
  // 걸음: 한 바퀴(두 걸음)에 나아가는 거리와, 걸음의 자리(0~1)마다 두 발이 놓이는 곳[m]. 디딘 발은 몸이 나아간 만큼 뒤로 간다
  static gait = {
    stride: v => .44 + .34 * v,
    feet(step, v) {
      const D = mix(.62, .36, step01(.9, 2.2, v)), a = (this.stride(v) * D) / 2, m = step01(.02, .25, v);
      return [0, .5].map(o => {
        const u = (step + o) % 1, q = (u - D) / (1 - D);
        return u < D
          ? [m * (a - (2 * a * u) / D), 0]
          : [m * mix(-a, a, step01(0, 1, q)), Math.sin(Math.PI * Math.pow(q, .8)) * (.115 + .05 * Math.min(v, 2)) * m];
      });
    },
  };
  // 몸을 숙이고 뛸 때 날개도 따라가게 몸의 뼈에 붙인다
  *build() {
    yield* super.build();
    this.R.bones[0].add(this.skin, this.wing);
  }
  // 상태에 더하는 것: peck 고개 숙여 쪼기, dance 춤, open 서서 날개를 편 정도(도움닫기), alert 목을 곧게 세운 정도(모두 0~1)   sync: 함께 나는 무리의
  //   날갯짓의 때[라디안]   모두 없어도 된다
  // 가만히 서 있으면 4초 뒤부터 고개를 숙여 쪼다가, 목을 세워 둘러보기를 되풀이한다. 새의 눈으로 볼 때는 눈이 땅까지 내려가지 않게 쪼지 않는다
  rest(dt, S) {
    const s = this.s, st = S.stand;
    if (!st || (st.go ?? 0) > .05 || Math.abs(st.up ?? 0) > .01 || S.dance || S.open || !this.root.visible) {
      s.calm = 0;
      s.round = null;
      return;
    }
    s.calm = (s.calm ?? 0) + dt;
    if (s.calm < 4) return;
    // [쪼기가 끝나는 때, 둘러보기가 끝나는 때, 다음 차례]
    if (!s.round || s.calm > s.round[2]) {
      const r = Math.sin((s.turns = (s.turns ?? 0) + 1) * 12.9898) * 43758.5453, q = r - Math.floor(r);
      s.round = [s.calm + 3 + 4 * q, s.calm + 5 + 5 * q, s.calm + 6.5 + 8 * q];
    }
    if (s.calm < s.round[0]) S.peck ??= 1;
    else if (s.calm < s.round[1]) S.alert ??= 1;
  }
  pose(dt, S) {
    S = Object.assign(STATE, BLANK, REST, S);
    this.rest(dt, S);
    const s = this.s, { F } = this, R = this.R.at, st = S.stand, to = (k, v, q) => (s[k] = ease(s[k] ?? v, v, dt, q)),
      dance = to('dance', st ? (S.dance ?? 0) : 0, .25), open = Math.max(st ? (S.open ?? 0) : 1, dance > .15 ? 1 : 0) > .3,
      W = Object.assign(SHOW, REST, S);
    s.beat = dance > .02 ? (s.beat ?? 0) + dt * .62 : 0;
    const dp = s.beat * TAU, hop = dance * Math.max(0, Math.sin(dp)) ** 1.5, bow = dance * Math.max(0, -Math.sin(dp));
    if (st) {
      W.flap = open ? Math.max(W.flap, dance * (.12 + .5 * hop)) : 0;
      W.brake = open ? .1 + dance * (.55 + .45 * hop) : 0;
      W.dive = W.tuck = W.bank = 0;
    }
    // 날개와 꼬리의 상태. 올릴 때를 내릴 때보다 조금 빠르게 친다(snap)
    s.t += dt;
    s.amp = ease(s.amp, W.flap, dt, .14);
    s.flap +=
      S.sync !== undefined
        ? dt * (5.2 + clamp(wrap(S.sync - s.flap), -1.5, 1.5) * 2)
        : dt *
          mix(...F.beat, clamp(W.flap, 0, 1)) *
          TAU *
          (1 + F.snap * Math.cos(s.flap)) *
          (s.amp > .02 || Math.sin(s.flap) > .05 ? 1 : 0);
    s.tuck = 0;
    s.fold = ease(s.fold, open ? clamp(W.dive * .42, 0, 1) : 1, dt, open ? .12 : .24);
    s.fan = ease(s.fan, open ? clamp(.1 + W.brake * .9 + Math.abs(W.bank) * .35, 0, 1) : .04, dt, .16);
    s.brake = ease(s.brake ?? 0, W.brake, dt, .18);
    s.tl = s.brake * F.drop;
    const t = s.t, fly = to('fly', st ? 0 : 1, .16), brake = s.brake, q0 = st ? st.q : (S.pitch ?? -(S.level ?? 0) / .8),
      peck = to('peck', st ? (S.peck ?? 0) : 0, .22), low = to('low', (S.low ?? 0) * clamp(S.brake ?? 0, 0, 1) * (st ? 0 : 1), .22),
      go = to('go', st?.go ?? 0, .12), run = step01(1, 2.2, go), step = (st?.step ?? 0) * TAU * 2;
    // 몸: 쫄 때는 앞으로 숙이고, 뛸 때는 낮춘다. root의 기울기(q0)에 뼈의 기울기(e)를 더한 것이 몸의 기울기다
    const nod = peck * (.86 + .14 * Math.sin(t * 5.2) * Math.sin(t * .9)),
      e = (s.e = -.66 * nod - .12 * run + dance * (.22 * hop - .4 * bow)), Q = q0 + e,
      bob = (1 - fly) * step01(.05, .4, go) * Math.cos(step) * .0035;
    R.body.rotation.set(0, 0, e);
    R.body.position.set(
      0,
      -.044 * nod - .014 * step01(.05, .4, go) - .009 * clamp(go - .3, 0, .8) - .01 * run - .03 * bow + .085 * hop + bob,
      0,
    );
    const breath = Math.sin(t * 1.9) * .006 * (1 - fly);
    R.body.scale.set(1, 1 + breath, 1 + breath);
    R.tail.rotation.set(0, 0, mix(-.1 * (1 - fly), .4, brake * fly));
    this.neck(dt, S, Q, { nod, low, run, hop, bow, step, go, fly });
    this.legs(dt, S, Q, { low, hop, fly, e });
    this.spread(s, W);
    this.plume(s, W);
    this.R.bones[0].updateMatrixWorld(true);
  }
  // 목: 자세마다 정한 마디의 각도를 섞고, 몸이 기울어도 머리는 제자리를 본다. 걸을 때는 머리를 한곳에 두었다가 앞으로 내민다
  neck(dt, S, Q, { nod, low, run, hop, bow, step, go, fly }) {
    const s = this.s, R = this.R.at, st = S.stand,
      up = (s.up = ease(s.up ?? .5, clamp((S.alert ?? .35) + .4 * Math.abs(S.look?.[1] ?? 0), 0, 1), dt, .5)), [ly, lp] = S.look ?? [0, 0];
    s.ly = ease(s.ly ?? 0, ly, dt, .16);
    s.lp = ease(s.lp ?? 0, lp, dt, .16);
    const bobs = step01(.05, .4, go) * (1 - run) * (1 - nod) * Math.sin(step + .6), air = S.level !== undefined && !st ? Q * .45 : 0;
    let pc = Q, py = 0;
    for (let i = 0; i < 6; i++) {
      let c = mix(NECK.ease[i], NECK.alert[i], up);
      c = mix(c, NECK.fly[i] + .42 * (1 - i / 6), run);
      c = mix(c, NECK.cry[i], hop * .8);
      c = mix(c, NECK.peck[i], Math.max(nod, bow * .75));
      const f =
        mix(NECK.fly[i] + (i < 5 ? air : air * .4), NECK.land[i], low) +
        (i === 5 ? 0 : s.flap ? Math.sin(s.flap + 2.6 - i * .2) * .035 * s.amp : 0);
      c = mix(c, f, fly) + (i < 2 ? -.13 : i < 5 ? .09 : 0) * bobs + (i === 5 ? s.lp * (1 - nod) : 0);
      const y = s.ly * (1 - nod * .8) * (fly > .5 ? [.05, .12, .22, .36, .55, 1][i] : [0, .04, .12, .26, .48, 1][i]), o = R[SPINE[i]];
      o.quaternion
        .setFromAxisAngle(AZ, -pc)
        .multiply(QB.setFromAxisAngle(AY, y - py))
        .multiply(QC.setFromAxisAngle(AZ, c));
      pc = c;
      py = y;
    }
  }
  // 다리: 날 때는 뒤로 곧게 뻗고, 내려앉기 앞서 내린다. 서면 발을 땅에 붙이고 뒤로 꺾이는 발목을 셈한다
  legs(dt, S, Q, { low, hop, fly, e }) {
    const s = this.s, { F } = this, R = this.R.at, st = S.stand, T = F.thigh, A = T[1] - F.tarsus[1], B = F.tarsus[1] - F.foot[1],
      c0 = st ? Math.cos(st.q) : 1, k0 = st ? Math.sin(st.q) : 0, ce = Math.cos(e), se = Math.sin(e), b = R.body.position;
    const hang = (s.hang = ease(s.hang ?? 0, st ? 1 : low, dt, st ? .1 : .2));
    s.set = ease(s.set ?? 0, st ? 1 : 0, dt, st ? .07 : .12);
    for (const [i, n] of [[0, 'L'], [1, 'R']]) {
      const u = F.tuck, sway = Math.sin(s.t * 1.3 + i) * .012, swing = .1 * Math.sin(s.t * 3.1 + i * 2.4);
      let th = mix(u[0] + sway, -.42 - Q * .8 + swing, hang), ta = mix(u[1], .62 + swing * .5 + i * .12, hang), fo = mix(u[2], -.5, hang),
        curl = 0;
      if (st) {
        const w = st.walk?.[i], lift = (w ? w[1] : 0) / F.size,
          X =
            mix(-.002, -.012, step01(.02, .25, st.go ?? 0)) +
            (i ? .006 : -.006) * (1 - step01(.02, .25, st.go ?? 0)) +
            (w ? w[0] / F.size : 0),
          Y = F.sole - st.h / F.size - (st.up ?? 0) / F.size + lift + hop * .07, x1 = X * c0 + Y * k0 - b.x, y1 = Y * c0 - X * k0 - b.y,
          tx = x1 * ce + y1 * se - T[0], ty = y1 * ce - x1 * se - T[1], l = Math.hypot(tx, ty), D = clamp(l, .03, A + B - .0006),
          g = Math.acos(clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1)), a = Math.atan2(ty, tx) - g, kx = Math.cos(a) * A,
          ky = Math.sin(a) * A, h = Math.atan2((ty / l) * D - ky, (tx / l) * D - kx), p = a + Math.PI / 2, v = wrap(h + Math.PI / 2 - p);
        curl = clamp(lift / .03, 0, 1) + hop;
        th = mix(th, p, s.set);
        ta = mix(ta, v, s.set);
        fo = mix(fo, (st.tilt ?? 0) - Q - p - v - curl * .85, s.set);
      }
      R['thigh' + n].position.copy(R['thigh' + n].home).y += .011 * (1 - hang);
      R['thigh' + n].rotation.set(0, 0, th);
      R['tarsus' + n].rotation.set(0, 0, ta);
      R['foot' + n].rotation.set(0, 0, fo);
      R['foot' + n].scale.z = mix(.3, 1, clamp(hang - curl * .45, 0, 1));
    }
  }
  // 눈으로 볼 때의 자리: 서면 머리가 높이 올라가므로 머리뼈를 따라간다
  eye(out) {
    const { F } = this;
    out.set(...F.look).sub(this.R.at.head.rest);
    for (let b = this.R.at.head; b?.isBone; b = b.parent) out.applyMatrix4(b.matrix);
    return out.multiplyScalar(F.size);
  }
  // 셋째날개깃: 펴면 몸 가까운 날개의 윗면에 얹히고, 접으면 등에서 꽁지를 덮으며 늘어진다
  plume(s) {
    const o = A, { P, Z, C, F } = this, I = this.wing.instanceMatrix.array, bd = this.bend.array, f = step01(.35, 1, s.fold);
    for (let i = 0; i < this.L.length; i++) {
      // a: 윗면의 앞에서 1/4쯤 되는 점, c: 깃 끝
      const l = this.L[i], d = l.s, t = l.t, c = (C[d > 0 ? 0 : 1].base + Math.round((l.u * NA) / 2) * ROWS) * 3, a = c + 18,
        sway = Math.sin(s.t * 1.7 + t * 5 + d) * .02;
      o.y.set(Z[a], Z[a + 1], Z[a + 2]);
      if (o.y.y < 0 && f < .5) o.y.negate();
      o.p.set(P[a], P[a + 1], P[a + 2]).addScaledVector(o.y, .0014 + .0008 * (i % 3));
      o.x.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]).normalize();
      if (f > 0) {
        const x = mix(-.03, .002, t) - .006 * (i % 2), th = mix(.05, 1.18, t), [y, up, , w] = girth(this.rows, x), tr = mix(.018, .026, t),
          tt = th * .95;
        o.q.set(x, y + (up + .013) * Math.cos(th), d * (w + .0128) * Math.sin(th));
        o.u
          .set(x - l.F[0] * .9, .008 + (.018 - .01 * t) + tr * Math.cos(tt), d * tr * Math.sin(tt))
          .sub(o.q)
          .normalize();
        o.v.set(0, Math.cos(th * .42), d * Math.sin(th * .42));
        o.p.lerp(o.q, f);
        o.x.lerp(o.u, f).normalize();
        o.y.lerp(o.v, f);
      }
      o.y.addScaledVector(o.x, -o.y.dot(o.x)).normalize();
      o.z.crossVectors(o.x, o.y);
      const m = i * 16, k = mix(.74, 1, f);
      I[m] = o.x.x * k;
      I[m + 1] = o.x.y * k;
      I[m + 2] = o.x.z * k;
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
      bd[i] = mix(-.05, mix(-.52, -.4, t) + sway, f);
    }
    this.wing.instanceMatrix.needsUpdate = this.bend.needsUpdate = true;
  }
}
