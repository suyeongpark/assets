import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { People, crowd } from '../../../../shared/people.js';
import { std } from './look.js';
import { giveWay } from '../../../../shared/character/index.js';
import { LIGHT, F3, Z0, stairY, OX } from './hall.js';
// 사람(공용 모듈 shared/people.js): 앞마당과 기단을 걷는 방문객, 로텐더홀을 둘러보는 사람, 본회의장에 앉은 사람. 모습은 모두 지어낸 것이다
const PI = Math.PI;
// 실내에서는 방의 빛으로 그린다
const lit = (o, p) => std(o, { ...p, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uLamp*.42;' });      // 밤에는 가로등 빛을 받는다
const roomStd = (o, p) => std({ ...o, name: 'Room' }, { ...p, pars: LIGHT, edit: f => f.replace('#include <opaque_fragment>', () => '{ vec3 N=normalize(vN0); outgoingLight=diffuseColor.rgb*roomLight(vW+N*.01,N); }\n#include <opaque_fragment>').replace('hazed(clamp(gl_FragColor.rgb,0.,8.),vW)', 'clamp(gl_FragColor.rgb,0.,8.)') });

// 고양이의 털: 밖에서는 가로등 빛을 받고, 본관 안에서는 사람처럼 방의 빛으로 그린다
export const fur = (o, p) => std(o, { ...p, pars: (p?.pars ?? '') + LIGHT, emit: (p?.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uLamp*.30;', edit: f => (p?.edit ? p.edit(f) : f).replace('#include <opaque_fragment>', () => 'if(uIn>.5){ vec3 N0=normalize(vN0); outgoingLight=diffuseColor.rgb*roomLight(vW+N0*.01,N0); }\n#include <opaque_fragment>') });

// ── 바깥 바닥의 높이: 앞뒤 계단과 옆 계단, 기단
export function outY(x, z) {
  const X = Math.abs(x), R = 5 / 30, fl = (d, t, n, land, k) => { let h = 5; for (let i = 0; i < k; i++) { const L = (n - 1) * t; if (d < L) return h - R * (Math.floor(d / t) + 1); d -= L; h -= R * n; if (i < k - 1) { if (d < land) return h; d -= land; } } return 0; };
  if (X < 82 && z < 61.6 && z > -61.6) return 5; if (X < 24 && z >= 61.6 && z < 85.7) return Math.max(0, fl(z - 61.6, .4, 10, 6.6, 3)); if (X < 27 && z <= -61.6 && z > -78) return Math.max(0, fl(-z - 61.6, .4, 15, 4.8, 2)); if (Math.abs(z) < 12.5 && X >= 82 && X < 97) return Math.max(0, fl(X - 82, .38, 15, x > 0 ? 3.6 : 4.6, 2)); return Math.hypot(x, z - 223) < 12.7 ? .75 : .03;
}
// 다니는 길 (x, z). 끝에 닿으면 돌아선다
const WAYS = [[[5.8, 312], [5.8, 250], [17, 240], [18.5, 223], [17, 206], [5.8, 196], [5.6, 136], [3, 118], [2.4, 88], [2, 58], [4.4, 47]], [[-5.8, 312], [-5.8, 250], [-17, 240], [-18.5, 223], [-17, 206], [-5.8, 196], [-5.6, 136], [-3, 118], [-2.4, 88], [-6, 57], [-34, 56], [-62, 55]], [[20, 223], [60, 223.4], [96, 223]], [[-20, 223], [-60, 223.4], [-96, 223]], [[-10, 124], [-60, 123], [-98, 123.4]], [[10, 124], [60, 123], [98, 123.4]], [[-10, 100], [6, 104], [10, 92], [-4, 88]], [[10, 55], [40, 57], [70, 55], [76, 30], [75, 0]], [[-10, 318], [0, 326], [12, 320]], [[-3, 116], [-14, 100], [-22, 90]], [[5.8, 300], [8, 262], [15, 235]], [[2, 110], [12, 96], [16, 70], [10, 60], [0, 56]]];
const HALLWAYS = [[[3, 33], [2.6, 20], [6, 15], [14.5, 12], [15.5, 0], [14, -13], [2, -15.5], [-13, -13.5], [-15.6, -2], [-14.5, 11], [-4, 16]], [[-2.6, 33.5], [-2.6, 20], [-6, 12], [-9, 4], [-18, .6], [-26, .5]], [[0, 9], [6.5, 5], [7, -5], [0, -9], [-6.5, -4], [-6, 5]], [[-3.4, 34], [-3, 24], [-3, 19]], [[16.5, 8], [16.8, -9]], [[-8, -14], [9, -14.5]]];
// 계단에서는 앞뒤 높이를 고르게 섞어 덜컥거리지 않게 오르내린다
const soft = f => (x, z) => (f(x, z - .24) + f(x, z - .12) + f(x, z) + f(x, z + .12) + f(x, z + .24)) / 5, hallY = (x, z) => Math.abs(z) > 20 ? stairY(z) : F3;
const SUIT = [[.045, .05, .065], [.06, .065, .08], [.035, .035, .04], [.09, .095, .11], [.05, .06, .10], [.12, .11, .11], [.16, .16, .17]], LADY = [[.30, .28, .27], [.45, .43, .40], [.12, .14, .22], [.20, .10, .10]];
const route = (L, ways, wide, r) => L.map((p, i) => ({ ...p, path: ways[i % ways.length].map(([x, z]) => [x, 0, z]), off: .15 + r() * wide }));
const face = (x, z, X, Z) => Math.atan2(z - Z, X - x), at = (kind, act, x, z, X, Z) => ({ kind, act, at: [x, 0, z], face: face(x, z, X, Z) });
// 제자리에 선 사람: 본관을 찍거나 올려다보는 사람, 이야기하는 사람
const YARD = [at('man', 'photo', 4.9, 200, 0, 40), at('woman', 'stand', 4.7, 194.6, 4.9, 200), at('woman', 'photo', -6.4, 252, 0, 60), at('dress', 'talk', -14.6, 151, -13.3, 151.4), at('man', 'talk', -13.3, 151.4, -14.6, 151), at('traveler', 'look', 8, 141, 0, 30), at('child', 'look', -3.5, 205.6, 0, 223), at('woman', 'stand', -4.4, 205.2, 0, 223), at('man', 'photo', 13, 58.6, 0, 20), at('man', 'look', -11, 57, -8, 30), at('woman', 'talk', 40, 57, 41.2, 57.7), at('man', 'talk', 41.2, 57.7, 40, 57), at('man', 'stand', 9, 304, 15, 301), at('woman', 'photo', -8.4, 309.5, -15.2, 301)];
const INNER = [at('woman', 'look', 2.4, 1.2, -4, -6), at('man', 'look', 3.5, .7, 3, -8), at('man', 'photo', -4.5, 6.4, 1, -12), at('woman', 'talk', -8.8, -6.2, -7.6, -6.7), at('man', 'talk', -7.6, -6.7, -8.8, -6.2), at('child', 'look', 1.6, 2.4, 5, -4), at('hanbokF', 'stand', 9.5, -8, 6, -4), at('dress', 'photo', 10.8, -6.2, 9.5, -8)];
export class Life {
  constructor(scene, rooms) {
    const r = rng(77), MIX = { man: 9, woman: 9, dress: 2, child: 2, traveler: 1, hiker: 1, hanbokM: .3, hanbokF: .5 };
    this.out = new People(scene, lit, [...route(crowd(154, MIX, 11), WAYS, .9, r), ...YARD], { ground: soft(outY), near: 26, far: 650, keep: 3.4, cast: false });
    this.hall = new People(rooms.hall, roomStd, [...route(crowd(22, { man: 5, woman: 5, dress: 1, child: 1 }, 5), HALLWAYS, .5, r).map((p, i) => i % 3 ? p : { ...p, top: SUIT[i % 7], bottom: SUIT[i % 7] }), ...INNER], { ground: soft(hallY), near: 12, keep: 1.7, cast: false });
    // 회의 때 자리에 앉은 사람들. 빈자리도 몇 있다. 마지막은 발언대에 선 사람
    const L = rooms.chairs.filter(c => r() < (Math.hypot(c[0] - OX, c[2]) < 6 && c[0] > OX - 1 ? 1 : .95)).map(([x, y, z, a]) => { const w = r() < .24, c = w && r() < .5 ? LADY[Math.floor(r() * 4)] : SUIT[Math.floor(r() * 7)]; return { kind: w ? 'woman' : 'man', act: 'sit', seat: .53, at: [x + .04 * Math.cos(a), y, z - .04 * Math.sin(a)], face: a + PI + (r() - .5) * .22, top: c, bottom: w && r() < .5 ? SUIT[2] : c }; });
    this.seated = new People(rooms.chamber, roomStd, [...L, { kind: 'man', act: 'talk', at: [-54.12, Z0 + .18, 0], face: 0, top: SUIT[1], bottom: SUIT[1] }], { near: 7, keep: .9, cast: false, blob: 0 });
  }
  // 멀리서 보는 시점에서는 가까이 갈 때까지 앉은 사람을 움직이지 않는다
  // cat: 돌아다니는 고양이의 자리나 null. 걷던 사람이 앞에서 멈춘다
  update(dt, hour, eye, zone, meet, cat = null) {
    this.out.keep = cat ? .92 : 3.4; this.hall.keep = cat ? .92 : 1.7; for (const P of [this.out, this.hall]) giveWay(P.list, cat, 1.3, dt);
    const crowd = hour < 5.5 ? .04 : hour < 8 ? .35 : hour < 19 ? 1 : hour < 22 ? .45 : .12; this.out.share = this.hall.share = crowd; this.seated.root.visible = meet; if (zone !== 'chamber') this.out.update(dt, eye); if (zone !== 'chamber' && Math.hypot(eye.x, eye.z) < 180) this.hall.update(dt, eye); if (zone === 'chamber' && meet) this.seated.update(dt, eye);
  }
}
