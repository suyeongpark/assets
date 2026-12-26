import * as THREE from 'three';
import { People } from '../../../../shared/people.js';
import { std } from './look.js';
import { SHIP, deck, gun, half, base, BEAMS, sheer } from './geo.js';
import { rng } from '../../../../shared/noise.js';
// 배에 탄 사람들: 노를 젓는 격군, 포수, 사수, 북잡이, 키잡이, 장령. 몸은 공용 사람을 쓰고, 손이 노와 손잡이에 닿도록 어깨와 팔꿈치의 각도를 셈한다
const V = (...a) => new THREE.Vector3(...a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SHO = 1.385, ELB = 1.11, L1 = SHO - ELB, L2 = .315;
const HEMP = [[.60, .55, .44], [.54, .49, .38], [.64, .60, .50], [.50, .46, .37], [.44, .38, .28]], WEAR = [[.115, .135, .19], [.09, .11, .16], [.15, .16, .19]];
// 상투와 머리띠를 몸에 덧붙인다(공용 사람의 머리는 짧은 머리다)
function topknot(g, q) {
  const A = g.attributes, add = []; const s = new THREE.SphereGeometry(1, 8, 6), put = (geo, f, mat) => { const p = geo.attributes.position, n = geo.attributes.normal, P = [], N = [], K = []; for (let i = 0; i < p.count; i++) { P.push(...f(p.getX(i), p.getY(i), p.getZ(i))); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(5, mat); } add.push({ P, N, K, I: [...geo.index.array] }); };
  put(s, (x, y, z) => [-.006 + x * .031, 1.757 + y * .044, z * .031], 6); put(new THREE.CylinderGeometry(1, 1, 1, 6), (x, y, z) => [-.006 + x * .034, 1.733 + y * .014, z * .034], 7); put(new THREE.TorusGeometry(1, .075, 4, q > .8 ? 22 : 12).rotateX(Math.PI / 2), (x, y, z) => [.004 + x * .103, 1.642 + y * .15 + x * .012, z * .086], 8);
  let P = [...A.position.array], N = [...A.normal.array], K = [...A.aK.array], I = [...g.index.array]; for (const a of add) { const b = P.length / 3; P = P.concat(a.P); N = N.concat(a.N); K = K.concat(a.K); for (const i of a.I) I.push(i + b); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
}
// 팔: 허리를 굽힌 몸의 좌표에서 손이 (x, y)에 닿는 어깨와 팔꿈치의 각도. 키 비율 s
function reach(J, side, x, y, bend) {
  const c = Math.cos(bend), n = Math.sin(bend); y -= .93; const X = x * c - y * n, Y = x * n + y * c + .93, dy = SHO - Y, d = clamp(Math.hypot(X, dy), .16, L1 + L2 - .004), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), b = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), t = Math.atan2(X, dy); J[4 + side] = t - a; J[6 + side] = b;
}
// 저고리와 바지: 겹쳐 여민 깃과 고름, 행전, 짚신을 덧칠한다
const CLOTH = `{ float m=floor(vMat+.5); vec3 q=vRest; float f0=texture2D(uN,vec2(atan(q.z,q.x)*.35,q.y*.9)+vTop.rg*7.).r, f1=texture2D(uN,q.zy*vec2(2.1,1.3)+vTop.gb*9.).g, near=1.-smoothstep(.004,.02,fwidth(q.y)); if(m==0.){ vec3 c=vTop; float front=step(0.,q.x), u=(1.462-q.y)*.44-.066, a=q.z-u, b=-q.z-u; float on=front*step(abs(q.z),.13); c=mix(c,vTop*.52,(1.-smoothstep(.012,.015,abs(b)))*on*step(q.z,0.)*step(1.37,q.y)); c=mix(c,vTop*.52,(1.-smoothstep(.012,.015,abs(a)))*on*step(1.225,q.y)); float g=q.z-.060; c=mix(c,vTop*.48,max(1.-smoothstep(.008,.011,abs(g+(1.20-q.y)*.12)),1.-smoothstep(.008,.011,abs(g-.030-(1.20-q.y)*.05)))*front*step(q.y,1.205)*step(.96,q.y)); c*=1.-.35*(1.-smoothstep(.004,.010,abs(q.y-1.02+.01*sin(q.z*30.))))*step(abs(q.z),.17); diffuseColor.rgb=c*(.70+.38*f0+.22*f1); }
  else if(m==1.){ vec3 c=vBot*(.70+.38*f0+.22*f1); c=mix(c,vBot*.62,step(q.y,.40)*step(.13,q.y)*(.75+.25*step(.5,fract(q.y*16.)))*near); diffuseColor.rgb=c; } else if(m==4.) diffuseColor.rgb=vec3(.30,.22,.11)*(.85+.22*step(.5,fract(q.x*38.))*near); }`;
const cloth = (o, p) => std(o, { ...p, rough: CLOTH });
const P0 = V(), OFF = [.85, 1.35, 1.85, 2.35];
export class Crew {
  // kind: 귀선이면 배, 판옥선이면 'P'
  constructor(ship, group, pan) {
    this.ship = ship; this.pan = pan; const r = rng(pan ? 77 : 31), L = this.list = [], hemp = () => { const v = .86 + .2 * r(); return HEMP[Math.floor(r() * 5)].map(c => c * v); }, man = (o) => { const p = { kind: 'man', top: hemp(), bottom: hemp(), extra: [.10, .075, .05], tone: [.25 + .5 * r(), r() < .12 ? .10 : .03], h: 1.60 + .10 * r(), act: 'stand', at: [0, 0, 0], face: 0, ...o }; L.push(p); return p; };
    // 격군: 노 하나에 넷. 두 배를 바꿔 볼 수 있게 가장 많은 스무 자루까지 자리를 만든다
    this.rowers = []; const N = pan ? 16 : 20; for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) this.rowers.push(Object.assign(man({ role: 'row' }), { i, j, sd: r() }));
    if (pan) { for (let k = 0; k < 16; k++) { const s = k % 2 ? -1 : 1, x = BEAMS[1 + (k >> 1)] + .75 + (r() - .5) * .3; man({ role: 'still', top: WEAR[k % 3], at: [x, base(x) + SHIP.uph + .05, s * (half(x) - .75)], face: -s * Math.PI / 2 }); } this.cap = man({ role: 'still', kind: 'guard', at: [-4.1, base(-5) + SHIP.uph + .80, .2], face: 0, spear: false }); }
    else {
      this.gunners = Array.from({ length: 12 }, (_, i) => Object.assign(man({ role: 'gun', top: WEAR[i % 3] }), { i })); this.archers = Array.from({ length: 8 }, (_, i) => Object.assign(man({ role: 'bow', top: WEAR[(i + 1) % 3] }), { i }));
      this.drummer = man({ role: 'drum', at: [SHIP.drum, deck(SHIP.drum), .86], face: Math.PI / 2, h: 1.66 }); this.helm = man({ role: 'helm', h: 1.68 }); this.off = [man({ role: 'still', kind: 'guard', top: [.04, .09, .30], at: [-1.95, deck(-2), .35], face: 0 }), man({ role: 'still', kind: 'guard', at: [8.55, deck(8.5), .95], face: 0 }), man({ role: 'still', kind: 'guard', top: [.34, .03, .03], at: [8.6, deck(8.5), -1.1], face: .2 })];
      for (const [x, z, f] of [[-1.55, 1.35, .4], [-.55, 1.5, 2.6], [2.4, -1.4, -1.2], [-4.4, -1.4, .7], [-3.6, 1.45, -2.4], [.5, -1.5, 1.9]]) man({ role: 'still', act: 'kneel', at: [x, .40, z], face: f, below: true });
    }
    const tones = L.map(p => p.tone); this.P = new People(group, cloth, L, { near: 11, far: 260, keep: .55, blob: .55, seed: pan ? 5 : 3 }); L.forEach((p, i) => { if (tones[i]) p.tone = tones[i]; }); for (const q of [0, 1]) topknot(this.P.sets.man[q].geometry, q ? .5 : 1); this.J = L.map(() => [0, 0, .03, .03, 0, 0, .1, .1, 0, .04, 0, .05, 0, 0]); this.pan = pan;
    if (!pan) { const g = new THREE.TorusGeometry(.62, .011, 5, 20, 2.1).rotateZ(-1.05).translate(-.31, 0, 0), s = new THREE.CylinderGeometry(.0022, .0022, 1.075, 4); this.bows = new THREE.InstancedMesh(g, std({ roughness: .6 }, { albedo: 'diffuseColor.rgb=vec3(.12,.060,.030);' }), 8); this.str = new THREE.InstancedMesh(s, std({ roughness: .9 }, { albedo: 'diffuseColor.rgb=vec3(.5,.46,.38);' }), 8); this.sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.013, .010, .36, 7), std({ roughness: .7 }, { albedo: 'diffuseColor.rgb=vec3(.42,.27,.14);' }), 2); for (const m of [this.bows, this.str, this.sticks]) { m.frustumCulled = false; group.add(m); } this.bows.castShadow = true; }
  }
  // eye: 배 좌표로 본 카메라   phase, amt: 노 젓는 때와 세기   hide(x, z): 잘려 나간 쪽
  update(t, eye, { phase, amt, kind, lv, hide, rud }) {
    const far = Math.abs(eye.x) > 19 || Math.abs(eye.z) > 13; const { ship, list, J } = this, O_ = ship.oars[this.pan ? 'P' : kind], n = O_.n, G = ship.guns.list;
    list.forEach((p, k) => {
      const j = J[k]; p.pace = 0; p.path = null; p.hide = false; const sd = p.sd ?? k * .37 % 1; j[13] = 0; j[12] = 0; j[11] = .02; j[9] = .06; j[10] = .25 * Math.sin(t * .3 + k * 2.1) * Math.sin(t * .17 + k); j[0] = j[1] = 0; j[2] = j[3] = .04; j[8] = 0; j[4] = j[5] = .03; j[6] = j[7] = .18;
      if (p.role === 'row') {
        if (this.pan && far) { p.hide = true; return; } // 판옥 안의 격군은 가까이 갔을 때만
        const x0 = O_.xs[p.i >> 1]; if (p.i >= n) { p.hide = true; return; } const s = p.i % 2 ? -1 : 1, z = gun(x0) + .10 - OFF[p.j]; if ((Math.abs(x0 - .42 - 3.7) < .95 && s > 0 || Math.abs(x0 - .42 + 6.75) < .95 && s < 0) && z < 1.62) { p.hide = true; return; } if (z < .80) { p.hide = true; return; }
        const g = O_.grip(p.i, z, P0), sc = p.h / 1.72, y = deck(x0), a = Math.sin(phase - (p.i >> 1) * .10) * amt; p.at[0] = x0 - .40 + (g.x - x0) * .42; p.at[1] = y; p.at[2] = s * z; p.face = 0; const bend = .13 + .11 * a + .05 * p.sd; j[8] = bend; j[0] = .30 + .10 * a; j[1] = -.26 + .06 * a; j[2] = .28 + .16 * a; j[3] = .06; j[9] = .10 - .08 * a; j[11] = .0; const gy = (g.y - y) / sc, dr = .055;
        for (const q of [0, 1]) { const dz = (q ? 1 : -1) * .186 * sc * s, yaw = (g.x - x0) / 2.6; reach(j, q, (g.x - (q ? 1 : -1) * .186 * sc * s * yaw - p.at[0]) / sc - .005, gy + dr + .012, bend); } p.hide = !!hide?.(p.at[0], p.at[2]);
      } else if (p.role === 'gun') {
        const g = G[p.i]; if (!g) { p.hide = true; return; } const y = lv === 3 ? g.y - SHIP.axis : deck(g.x), L = SHIP.guns[g.k][0], b = g.back || 0, fired = g.t < 5; p.at[0] = g.x + (lv === 3 ? .30 : .16); p.at[2] = g.s * (Math.abs(g.z) - L - .42 - (fired ? .16 : 0)); p.at[1] = y; p.face = -g.s * Math.PI / 2; const c = Math.exp(-(((g.t - .5) / .9) ** 2)) * +(g.t < 5); j[8] = .22 + .10 * c; j[9] = .20; j[0] = .28; j[1] = -.22; j[2] = .2; reach(j, 0, .26, 1.02, j[8]); reach(j, 1, .36, 1.0 - .08 * Math.sin(t * .7 + k), j[8]); j[12] = .15; if (lv === 3) { j[0] = j[1] = 1.40; j[2] = j[3] = 2.86; j[8] = .10; j[12] = 0; reach(j, 0, .34, .98, .10); reach(j, 1, .40, 1.02, .10); }      // 윗갑판은 처마 쪽이 낮아 꿇어앉아야 한다
        p.hide = !!hide?.(p.at[0], p.at[2]);
      } else if (p.role === 'bow') {
        const free = kind === 'A' ? SHIP.ports.filter((_, i) => SHIP.set[i] === null || lv === 3) : BEAMS.filter((_, i) => i > 1 && i % 2 === 0 && i < 11).map(x => x - .235), x = free[p.i >> 1], s = p.i % 2 ? -1 : 1; if (x === undefined) { p.hide = true; return; } p.at[0] = x + .12; p.at[1] = deck(x) ; p.at[2] = s * (half(x) - 1.02); p.face = -s * Math.PI / 2; j[4] = 1.22; j[6] = .22; j[5] = .30; j[7] = 1.75; j[10] = 0; j[9] = .16; j[8] = .06; p.hide = !!hide?.(p.at[0], p.at[2]);
      } else if (p.role === 'drum') { const w = phase * 2, hit = v => Math.max(0, Math.cos(v)) ** 6; reach(j, 0, .43, 1.02 + .20 * (1 - hit(w)) * amt + .03, .10); reach(j, 1, .43, 1.02 + .20 * (1 - hit(w + Math.PI)) * amt + .03, .10); j[8] = .10; j[9] = .15; j[0] = .1; j[1] = -.1; p.hide = !!hide?.(p.at[0], p.at[2]); }
      else if (p.role === 'helm') { const q = P0.set(SHIP.rdir[0] * 1.62 + 2.42, SHIP.rdir[1] * 1.62 + .055, 0).applyQuaternion(ship.rud.quaternion); q.x += SHIP.rud[0]; q.y += SHIP.rud[1]; const y = deck(-8.3); p.at[0] = q.x + .36; p.at[1] = y; p.at[2] = q.z; p.face = Math.PI; j[8] = .10; j[12] = .62; const sc = p.h / 1.72; for (const a of [0, 1]) reach(j, a, .36 / sc, (q.y - y) / sc + .03, j[8]); p.hide = !!hide?.(p.at[0], p.at[2]); }
      else { if (p.act === 'kneel') { const w = .03 * Math.sin(t * .8 + k); [1.40, 1.40, 2.86, 2.86, .22, .22, .82, .82, .06 + w, .16, j[10], .02, .35, 0].forEach((v, i) => j[i] = v); } else { j[8] = -.01; if (p === this.cap || p === this.off?.[0]) { j[4] = j[5] = -.30; j[6] = j[7] = 1.0; j[12] = -.4; } } p.hide = !!hide?.(p.at[0], p.at[2]); }
      p.J = j; p.first = false;
    });
    this.P.update(0, eye); if (this.bows) this.arms();
  }
  // 손의 자리(배 좌표). side 0 왼손, 1 오른손
  hand(p, side, out) { const s = p.h / 1.72, a = p.J[4 + side], b = p.J[6 + side] + a, h = p.J[8], x = L1 * Math.sin(a) + L2 * Math.sin(b), y = SHO - .93 - L1 * Math.cos(a) - L2 * Math.cos(b), X = (x * Math.cos(h) + y * Math.sin(h)) * s, Y = (y * Math.cos(h) - x * Math.sin(h) + .93) * s, z = (side ? .186 : -.186) * s, C = Math.cos(p.face), S = Math.sin(p.face); return out.set(p.at[0] + X * C + z * S, p.at[1] + Y, p.at[2] - X * S + z * C); }
  // 사수의 왼손에 든 활, 북잡이의 북채
  arms() {
    let c = 0; for (const p of this.archers) { if (p.hide) continue; this.hand(p, 0, O.position); O.rotation.set(0, p.face, 0); O.rotateX(.35); O.scale.setScalar(1); O.updateMatrix(); this.bows.setMatrixAt(c, O.matrix); O.translateX(-.31); O.updateMatrix(); this.str.setMatrixAt(c++, O.matrix); }
    const d = this.drummer; if (!d.hide) for (const q of [0, 1]) { this.hand(d, q, O.position); O.rotation.set(0, d.face, 0); O.rotateZ(-1.45 + .5 * (O.position.y - d.at[1] - 1.0)); O.translateY(.12); O.scale.set(1, 1, 1); O.updateMatrix(); this.sticks.setMatrixAt(q, O.matrix); } this.sticks.count = d.hide ? 0 : 2; this.bows.count = this.str.count = c; for (const m of [this.bows, this.str, this.sticks]) m.instanceMatrix.needsUpdate = true;
  }
}
const O = new THREE.Object3D();
