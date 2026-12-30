// 황조롱이(수컷). 몸길이 약 34cm, 날개를 펴면 약 76cm. 등은 검은 점이 있는 적갈색, 머리와 꼬리는 청회색, 꼬리 끝에 검은 띠
//   표에 적는 것은 bird.js의 맨 위에 있다
import * as THREE from 'three';
import { mix, V, step01 } from '../character/maths.js';
import { Bird } from './bird.js';
import { girth, ball } from './mesh.js';

const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const YEL = [.72, .44, .03], RUST = [.27, .108, .046], GREY = [.185, .203, .236], BUFF = [.6, .42, .26], CREAM = [.7, .57, .4],
  CERE = [.78, .47, .02];

// 접은 날개를 얹을 몸통의 둘레: 앞, 가운데의 높이, 위로, 아래로, 옆으로. 허리 뒤는 앉아서 들어 올린 꼬리의 윗면을 따라간다
const KBODY = [
  [.07, 0, .039, .025, .031],
  [.05, 0, .0415, .038, .0385],
  [.03, 0, .04, .041, .04],
  [.0, 0, .0365, .038, .036],
  [-.03, 0, .0355, .036, .0385],
  [-.06, 0, .025, .022, .0295],
  [-.085, .002, .0165, .01, .0175],
  [-.11, .01, .007, .006, .015],
  [-.225, .043, .0045, .005, .013],
];
const KESTREL = {
  size: 1, neck: [.05, .008, 0], head: [.086, .016, 0], tail: [-.098, .006, 0], thigh: [-.012, -.018, .017], tarsus: [-.022, -.054, .019],
  foot: [-.012, -.0945, .019], eye: [.1062, .0222, .0122], look: [.125, .022, 0], bald: [.108, .0212, .0138], lid: [.115, .125, .145],
  face: .1205, tries: 15000, under: .86, stance: { q: .24, h: .016, tail: -.41 }, up: V(-.006, .01, 0), sole: .005, hock: -1,
  tuck: [-1.08, -.82, -1.33, .36], beat: [4.6, 7.2],
  wing: {
    root: [.04, .015, .018], arm: [.058, .076, .074], yaw: [-.3, .3, -.34], lift: .13, sag: [.05, .1], stiff: .3, swing: .58,
  },
  // 날개와 꼬리의 막
  vane: {
    n: [15, 10], len: (t, h) => (h > 0 ? .088 + .112 * Math.pow(h, 1.12) - .012 * step01(.82, 1, h) : mix(.078, .088, step01(0, .7, t))),
    lead: (t, h) => (h > 0 ? mix(.011, .002, step01(0, 1, h)) : mix(.014, .011, t)), an: [-.1, .1, -.1, .85], curve: (t, h) => .22 * h,
    camber: (t, h) => (h > 0 ? mix(.06, .014, h) : .065), thick: (t, h) => (h > 0 ? mix(.0046, .001, Math.sqrt(h)) : mix(.0075, .0046, t)),
    notch: (t, h) => [h > 0 ? mix(.04, .085, h) : .04, 2.4],
    rows: [[.6, .46, 24, .06], [.43, .32, 28, .055], [.3, .22, 33, .045], [.19, .14, 40, .035], [.1, .07, 46, .025]],
    lining: [[.54, .42, 24, .06], [.36, .28, 30, .05], [.21, .15, 38, .04]],
    paint: `vec3 rust=vec3(.270,.108,.046)*(1.+n1*.25), dark=vec3(.040,.031,.028)*(1.+n1*.3), cream=vec3(.66,.55,.40), ink=vec3(.022,.018,.017);
      if(tail>.5){ c=top>.5?vec3(.185,.203,.236)*(1.+n1*.15):vec3(.40,.41,.42); c=mix(c,ink,smoothstep(.0085,.0097,tip)*smoothstep(.0350,.0335,tip)); c=mix(c,vec3(.80,.76,.71),smoothstep(.0097,.0085,tip)); }
      else { float sp=smoothstep(1.,.72,length(vec2((rf-.5)*mix(2.0,4.6,smoothstep(.004,.009,rl)),(rl-.0052)/.0036)))*step(mod(rid+row,2.),.5)*step(.10,hs1(rid+7.));
        if(top>.5){ float out1=smoothstep(1.75,2.15,u+.10*(rn-.5)), inn=step(id,3.5);
          if(row>.5){ c=mix(rust,mix(dark,rust,.30*step(1.5,row)),out1*smoothstep(4.6,2.2,row)); c=mix(c,ink,sp*(1.-out1)*step(row,3.5)); }
          else { c=mix(dark,rust,inn*(1.-hand)); c=mix(c,ink,inn*(1.-hand)*sp); c=mix(c,vec3(.42,.30,.21),smoothstep(.0016,.0006,tip)*(1.-inn)*(1.-.6*h)*smoothstep(.22,.10,px)); } }
        else { float l=q*len, bar=smoothstep(.20,.27,abs(fract(l/mix(.0125,.0145,h)+.1+rn*.06)-.5)*1.); vec3 pale=mix(cream,vec3(.62,.58,.52),.5);
          if(row>.5){ c=cream*1.05; c=mix(c,ink*1.6,sp*.85*step(row,2.5)); }
          else { float end=smoothstep(mix(.016,.075,h*h),mix(.010,.040,h*h),tip); c=mix(pale,vec3(.13,.105,.09),bar*.88*smoothstep(1.,.62,abs(z+.1))); c=mix(c,vec3(.10,.085,.078),end); } } }`,
    fold: {
      cross: [.001, .0095], body: x => girth(KBODY, x),
      arm: (t, q) => [
        mix(.03 + .027 * Math.sin(Math.PI * (.1 + .72 * t)), mix(-.088, -.082, t), q),
        mix(mix(.12, 1.8, Math.pow(t, .8)), mix(.08, .8, t), step01(0, 1, q)),
        mix(-.004, .004, step01(0, .16, q)) +
          .0022 * Math.sin(Math.PI * q) * (1 - .5 * t) -
          .0014 * step01(.6, 1, q) -
          .0075 * step01(.14, 0, t),
      ],
      hand: (h, q) => [
        mix(mix(.0452, -.004, h), mix(-.082, -.222, Math.pow(h, .75)), q),
        mix(1.8 + .12 * h, mix(.8, 1.5, Math.pow(h, 1.1)), step01(0, 1 - .1 * h, q)),
        mix(-.004, .004, step01(0, .16, q + h * .25)) +
          .0011 * Math.sin(Math.PI * q) -
          .0014 * step01(.6, 1, q) -
          .0018 * step01(0, .18, h) * step01(.1, .4, q),
      ],
    },
    tail: {
      n: 12, at: [-.086, .006], base: .01, len: a => .172 - .03 * Math.pow(a, 1.8), fan: [.15, .66], notch: [.02, 2.4], arch: -.004,
    },
  },
  cuts: [1, -1].map(s => [.1098, .0214, .0172 * s, .0063]),
  rods(J) {
    const B = [
      [0, [.036, -.004, 0], [-.03, -.003, 0], .0325, .0272, 1.04],
      [0, [-.03, -.002, 0], [-.098, .006, 0], .0262, .0095, 1.12],
      [0, [.054, .004, 0], [.03, -.004, 0], .0285, .0325, 1.02],
      [0, [.044, .013, 0], [-.03, .011, 0], .024, .0205, 1.26],
      [1, [.052, .008, 0], [.08, .015, 0], .0262, .0205],
      [2, [.088, .02, 0], [.0965, .0222, 0], .0186, .0178, 1],
      [2, [.098, .0175, 0], [.106, .0165, 0], .014, .008, .94],
    ];
    for (const s of [1, -1]) {
      const q = s > 0 ? 'L' : 'R';
      B.push(
        [J['thigh' + q], [-.014, -.014, .0155 * s], [-.021, -.046, .019 * s], .0175, .008],
        [J['thigh' + q], [-.021, -.046, .019 * s], [-.022, -.057, .019 * s], .007, .0042],
      );
      B.push([2, [.098, .03, .0098 * s], [.1095, .0266, .0106 * s], .0052, .0034]);
    }
    return B;
  },
  paint: Rn => (x, y, z, ny) => {
    const az = Math.abs(z), leg = (Math.hypot(x + .018, (y + .03) * .55, az - .017) < .0165 && y < -.024) || y < -.0405;
    if (leg) return [mix3(BUFF, CREAM, .45), 0, mix(.0125, .0085, step01(-.04, -.056, y))];
    if (x > .066) {
      // 머리: 청회색 정수리, 크림색 뺨과 멱, 눈 앞에서 뺨으로 흘러내리는 검은 콧수염
      const cap = step01(.0085, .0145, y - .25 * Math.max(0, .098 - x) + .1 * Math.max(0, x - .104)), dx = x - .1045 + (.0175 - y) * .28,
        st =
          Math.exp(-((dx / mix(.003, .0046, step01(.012, .002, y))) ** 2)) *
          step01(.0205, .0165, y) *
          step01(-.0045, .001, y) *
          step01(.0055, .0085, az),
        brow = Math.exp(-(((x - .1085) / .007) ** 2) - ((y - .0275) / .0022) ** 2) * step01(.005, .008, az) * .2;
      let c = mix3(CREAM, GREY, cap);
      c = mix3(c, [.052, .054, .064], Math.min(1, st * 1.5 + brow));
      return [c, 0, mix(.0105, .0046, step01(.068, .098, x))];
    }
    const back =
        step01(-.16, .16, ny - .06 + (Rn() - .5) * .05 + .1 * step01(.02, .06, x) + .28 * step01(-.045, -.075, x)) *
        step01(-.018, -.01, y),
      rump = step01(-.045, -.075, x), low = step01(-.035, -.08, x), chest = step01(.052, .064, x),
      top = mix3(mix3(RUST, GREY, rump), GREY, step01(.057, .07, x)),
      belly = mix3(mix3(BUFF, RUST, .1 * step01(-.6, .1, ny)), CREAM, Math.max(low, chest * .8));
    if (back > .5)
      return [
        mix3(belly, top, step01(.1, .8, back)),
        rump > .5 || x > .061 || back < .72 ? 0 : 1,
        mix(mix(.013, .0175, step01(.5, .95, back)), .012, step01(-.07, -.092, x)),
      ];
    return [mix3(belly, top, step01(.1, .8, back)), low > .6 || chest > .7 || back > .25 ? 0 : 2, mix(.0125, .015, step01(.06, .0, x))];
  },
  lay: ([x, y], n, d) => {
    if (y < -.034 && x < .004 && x > -.04) d.set(-.3, -1, 0);
    const f = step01(.45, .85, n[0]);
    if (f > 0) d.set(-1 + f * .7, x > .095 && y > .017 ? f : -f, 0);
  },
  kinds: `if(k==1.){ float y=(t-.77)*2.3, d=length(vec2(u*mix(.80,1.9,smoothstep(.05,-.45,y)),y)); dk=smoothstep(.37,.30,d)*step(.16,rn); }
  else if(k==2.){ float y=(t-.75)*1.9, d=length(vec2(u*mix(1.2,2.8,smoothstep(.05,-.45,y)),y)); dk=smoothstep(.38,.28,d)*step(.30,rn)*.92; }`,
  parts(S, J) {
    const horn = x => mix3([.15, .175, .225], [.016, .016, .02], step01(.12, .1275, x)), beak = x => (x < .1202 ? CERE : horn(x));
    S.tube(
      [
        [.109, .0184, 0, .006, .006],
        [.116, .0187, 0, .0053, .0052],
        [.1195, .0184, 0, .0048, .0043],
        [.124, .0166, 0, .004, .0031],
        [.1274, .0132, 0, .0026, .0018],
        [.1283, .0099, 0, .0012, .0009],
        [.1277, .0075, 0, .0002, .0002],
      ],
      J.head,
      beak,
      1,
      16,
      5,
    ).tube(
      [[.109, .0133, 0, .0028, .0056], [.115, .0131, 0, .0025, .0045], [.12, .0126, 0, .0021, .0032], [.124, .0124, 0, .0007, .0011]],
      J.head,
      x => (x < .118 ? CERE : [.085, .095, .12]),
      1,
      12,
      4,
    );
    const er = .0056, gz = .62, ec = Math.cos(gz), es = Math.sin(gz);
    for (const s of [1, -1]) {
      const q = s > 0 ? 'L' : 'R', e = [.1062, .0222, .0122 * s], T = J['tarsus' + q], F = J['foot' + q], z = .019 * s,
        ring = (r, w, o) => new THREE.TorusGeometry(r, w, 8, 28).rotateY(gz * s).translate(e[0] + es * o, e[1], e[2] + ec * o * s);
      S.add(ball(...e, er, 24, 16), J.head, [.018, .009, .005], 3, (x, y, w) => {
        const a = (x - e[0]) / er, b = ((w - e[2]) * s) / er;
        return [a * ec - b * es, (y - e[1]) / er, a * es + b * ec];
      });
      S.add(ring(.005, .00085, .0028), J.head, CERE, 1).add(
        new THREE.SphereGeometry(1, 8, 6).scale(.0011, .0008, .0006).translate(.119, .0203, .004 * s),
        J.head,
        [.05, .03, .01],
        1,
      );
      S.tube(
        [
          [.1145, .0246, .0085 * s, .0004, .0005],
          [.112, .0261, .0121 * s, .001, .0013],
          [.107, .0276, .0149 * s, .0011, .0016],
          [.101, .0282, .0157 * s, .0009, .0013],
          [.095, .0285, .0158 * s, .0003, .0004],
        ],
        J.head,
        [.15, .165, .192],
        0,
        8,
        4,
      );
      S.tube(
        [[-.0225, -.05, z, .0036], [-.0215, -.057, z, .0036], [-.018, -.07, z, .0028], [-.014, -.086, z, .0027], [-.012, -.0945, z, .0036]],
        T,
        YEL,
        2,
        9,
        3,
      );
      for (const [a, l, w] of [[0, .026, .003], [.62, .02, .0027], [-.62, .021, .0027], [Math.PI, .013, .0028]]) {
        const c = Math.cos(a), k = Math.sin(a), u = (t, y, r) => [-.012 + c * l * t, y, z + k * l * t, r];
        S.tube([u(0, -.0945, w), u(.35, -.0945, w * .95), u(.75, -.096, w * .85), u(1, -.0968, w * .8)], F, YEL, 2, 8, 3).tube(
          [u(.94, -.0958, w * .62), u(1.18, -.095, w * .5), u(1.38, -.098, .0002)],
          F,
          [.018, .016, .016],
          1,
          7,
          3,
        );
      }
    }
  },
};

export class Kestrel extends Bird {
  static FORM = KESTREL;
  static KIND = { mode: 'fly', name: '새', r: .4, high: .085, dist: 1.75, fov: 46, tilt: .1, look: .2, shade: .62, stoop: true };
}
