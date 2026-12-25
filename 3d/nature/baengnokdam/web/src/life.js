import * as THREE from 'three';
import { U, HEAD, std } from './look.js';
import { D, rows, small, height } from './data.js';
import { rng } from '../../../../shared/noise.js';
import { S } from './day.js';
import { glow as points } from '../../../../shared/glow.js';
import { flock as herd, pose, walkMove, birdMove, WEAR } from '../../../../shared/flock.js';
// 탐방객, 노루, 까마귀, 섬의 불빛. 자리와 움직임은 분위기를 위해 만든 것이다
const R = rng(21);
// aP의 셋째 값: 노루가 고개를 숙인 정도
const MOVE = { man: walkMove(), crow: birdMove(true),
  deer: 'float k=aC.w; if(k>4.5){ vec2 o=vec2(.36,.70), q=transformed.xy-o; float g=aP.z; q=rt(-1.72*g+.10*sin(uT*.9+aP.x)*(1.-g)+.05*sin(uT*4.+aP.x)*g)*q*(1.+.42*g); transformed.xy=o+q; } else if(k>.5){ float g=(k<1.5||k>3.5)?1.:-1.; transformed.y-=.64; transformed.xy=rt(sin(uT*3.4+aP.x)*g*.42*aP.y)*transformed.xy; transformed.y+=.64; }',
};
const glow = n => points(n, { uniforms: U, head: HEAD, wide: false, min: '1.9', max: '40.', dim: '.30', fade: ['42000.', '1.3'], more: '*(.86+.14*sin(uT*(2.+fract(position.x)*3.)+position.z))', core: ['a*a', '.9', '.40', '1.2'] });      // 먼 불빛은 아른거린다
export class Life {
  constructor(scene) {
    const o = this.o = new THREE.Object3D(), flock = (n, N) => { const I = herd(std, small(n), N, MOVE[n], { bird: n === 'crow', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight;' }); scene.add(I); return I; }, c = new THREE.Color();
    // 탐방객: 데크에 서 있거나 앉은 사람과 길을 오가는 사람
    this.men = rows('crowd', 4).map(p => ({ p, h: .94 + .1 * R() })); for (const [k, n] of [['east', 44], ['north', 26], ['rim', 10], ['yeong', 20], ['west', 12], ['south', 16]]) { const w = rows('way.' + k, 3); for (let i = 0; i < n; i++) this.men.push({ w, s: R() * (w.length - 2), v: (R() < .5 ? 1 : -1) * (.40 + .25 * R()), off: (R() - .5) * 1.1, h: .94 + .1 * R() }); }
    this.im = flock('man', this.men.length); this.men.forEach((m, i) => { this.im.setColorAt(i, c.setRGB(...WEAR[Math.floor(R() * 9)], THREE.LinearSRGBColorSpace)); this.im.geometry.attributes.aP.setXYZ(i, R() * 6.28, m.w ? 1 : .04, 0); if (m.p) pose(this.im, i, m.p[0], m.p[2], -m.p[1], m.p[3], m.h); });
    this.herd = rows('meadow', 4).map((p, i) => ({ x: p[0], y: p[1], z: p[2] - height(p[0], p[1]), a: p[3], t: R() * 40, walk: 0, g: 1, h: .88 + .22 * R() })); this.dm = flock('deer', this.herd.length);
    // 까마귀: 바람을 타고 능선 위를 돈다. 넷은 데크 난간과 바위에 앉아 있다
    this.fly = []; for (let i = 0; i < 17; i++) this.fly.push({ c: i < 11 ? [D.deck[0] - 34 - 30 * R(), D.deck[1] + (R() - .5) * 70, D.deck[2] + 9 + 16 * R()] : [-230 + 80 * R(), -120 + 120 * R(), 1962 + 26 * R()], r: 16 + 34 * R(), e: .5 + .5 * R(), w: (R() < .5 ? -1 : 1) * (7 + 3 * R()), p: R() * 6.28, k: R() * 9 });
    const [dx, dy, dz, a] = D.deck, at = (u, v, h, t) => [dx + Math.cos(a) * u - Math.sin(a) * v, dy + Math.sin(a) * u + Math.cos(a) * v, dz + h, a + t], st = D.stoneAt, [tx, ty, tz] = rows('stone.p', 3).reduce((a, b) => b[2] > a[2] ? b : a); this.sit = [at(3.45, 5.5, .765, .4), at(3.45, 6.35, .765, -1.2), at(-6.2, 7.9, 1.515, 2.2), [st[0] + Math.cos(st[3]) * tx - Math.sin(st[3]) * ty, st[1] + Math.sin(st[3]) * tx + Math.cos(st[3]) * ty, st[2] + tz - .01, 1.]]; this.cm = flock('crow', 21); this.sit.forEach((p, i) => { this.cm.geometry.attributes.aP.setXYZ(17 + i, R() * 6, -1, 0); pose(this.cm, 17 + i, p[0], p[2], -p[1], p[3], .95); });
    // 섬의 불빛과 먼바다의 고깃배
    const L = rows('lamps', 3), n = L.length + 46; this.g = glow(n); const q = this.g.geometry.attributes; L.forEach((l, i) => { q.position.setXYZ(i, l[0], l[2], -l[1]); const w = R(); q.aC.setXYZ(i, ...(w < .68 ? [1.5, .92, .42] : w < .9 ? [1.2, 1.2, 1.1] : [.7, 1., 1.4])); q.aR.setX(i, 9 + 8 * R()); }); for (let i = L.length; i < n; i++) { const t = R() * 6.28, d = 30000 + R() * 26000; q.position.setXYZ(i, Math.cos(t) * d * 1.25, 12, Math.sin(t) * d * .85); q.aC.setXYZ(i, 2.4, 2.9, 2.6); q.aR.setX(i, 34); } scene.add(this.g);
  }
  update(dt, t, hour, calm) {
    const day = hour > 6.6 && hour < 18.2; this.im.visible = day; this.g.visible = S.lamp > .001;
    if (day) { this.men.forEach((m, i) => { if (m.p) return; m.s += m.v * dt; const n = m.w.length - 1.01; if (m.s > n) m.s = 0; if (m.s < 0) m.s = n; const k = Math.floor(m.s), f = m.s - k, a = m.w[k], b = m.w[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; pose(this.im, i, a[0] + dx * f - dy / l * m.off, a[2] + (b[2] - a[2]) * f + .035, -(a[1] + dy * f + dx / l * m.off), Math.atan2(dy, dx) + (m.v < 0 ? Math.PI : 0), m.h); }); this.im.instanceMatrix.needsUpdate = true; }
    const P = this.dm.geometry.attributes.aP; this.herd.forEach((d, i) => { d.t -= dt; if (d.t < 0) { d.walk = d.walk ? 0 : R() < .45 ? 1 : 0; d.t = d.walk ? 4 + 5 * R() : 9 + 16 * R(); d.up = R() < .35; d.turn = (R() - .5) * .5; } const w = P.getY(i), nw = w + (d.walk - w) * Math.min(1, dt * 3), g = d.walk || d.up ? 0 : 1; d.g += (g - d.g) * Math.min(1, dt * 1.6); P.setXYZ(i, i * 1.7, nw, d.g); if (nw > .02) { const nx = d.x + Math.cos(d.a) * nw * .55 * dt, ny = d.y + Math.sin(d.a) * nw * .55 * dt; d.a += d.turn * dt; d.x = nx; d.y = ny; } const h = height(d.x, d.y), hx = height(d.x + Math.cos(d.a) * 2, d.y + Math.sin(d.a) * 2); pose(this.dm, i, d.x, h + d.z * .8 - .02, -d.y, d.a, d.h, Math.atan2(hx - h, 2) * .8); }); P.needsUpdate = true; this.dm.instanceMatrix.needsUpdate = true;
    const Q = this.cm.geometry.attributes.aP; this.cm.visible = S.night < .5; this.fly.forEach((c, i) => { const v = c.w / c.r, a = c.p + t * v, x = c.c[0] + Math.cos(a) * c.r, y = c.c[1] + Math.sin(a) * c.r * c.e, h = c.c[2] + 3.5 * Math.sin(t * .31 + c.k) + 1.5 * Math.sin(t * .83 + c.p), dx = -Math.sin(a) * v, dy = Math.cos(a) * c.e * v, fl = Math.max(0, Math.sin(t * .55 + c.k * 3)); Q.setXYZ(i, c.k * 3, .12 + .62 * Math.min(1, fl * 2.2), 0); pose(this.cm, i, x, h, -y, Math.atan2(dy, dx), 1.25, .06 * Math.cos(t * .31 + c.k), (v > 0 ? -1 : 1) * .38); }); Q.needsUpdate = true; this.cm.instanceMatrix.needsUpdate = true;
  }
}
