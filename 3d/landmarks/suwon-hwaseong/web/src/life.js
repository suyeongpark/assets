import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise } from '../../../../shared/noise.js';
import { SEC, FACS, height, onWall, inGap } from './data.js';
import { std, glow } from './look.js';
import { ROADS, PATHS, along } from './land.js';
import { glowChanged } from '../../../../shared/glow.js';
import { car, carLights, paint, PAINTED } from '../../../../shared/cars.js';
// 움직이는 것들: 차, 걷는 사람, 깃발, 플라잉수원 열기구, 연
const R = rng(21), o = new THREE.Object3D(), PI2 = Math.PI * 2, add = (scene, m, l = 1) => { m.layers.set(l); m.frustumCulled = false; scene.add(m); return m; };
class Cars {
  constructor(scene) {
    const cols = [[.85, .85, .84], [.8, .8, .8], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.025, .045, .11], [.30, .02, .02], [.62, .60, .55]], roads = ROADS.filter(r => r.L > 60), total = roads.reduce((a, r) => a + r.L * (r.one ? 1 : 1.7), 0), n = [0, 0, 0]; this.cars = [];
    for (const r of roads) { const c = Math.max(1, Math.round(330 * r.L * (r.one ? 1 : 1.7) / total)); for (let i = 0; i < c; i++) { const u = R(), type = u < .60 ? 0 : u < .92 ? 1 : 2, dir = r.one ? 1 : i % 2 ? -1 : 1, lanes = Math.max(1, Math.round(r.w / (r.one ? 1 : 2) / 3.3)), l = Math.floor(R() * lanes), off = r.one ? (l + .5) / lanes * r.w - r.w / 2 : (l + .5) / lanes * r.w / 2; this.cars.push({ r, type, dir, off, s: (i + R() * .7) / c * r.L, v: 7 + R() * 5, k: R(), id: n[type]++, col: type === 2 ? [[.1, .28, .55], [.12, .42, .20], [.55, .08, .06]][i % 3] : cols[Math.floor(R() * cols.length)] }); } }
    const fix = { ...PAINTED, albedo: 'if(vP.w>.5) diffuseColor.rgb=vP.rgb;', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.93,.80)*uLamp*4.:vec3(1.,.03,.02)*(.12+uLamp*2.2); else totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(vec3(1.,.80,.56)*(lamps(vW).g*1.4+.12));' };
    this.m = n.map((c, t) => { const m = new THREE.InstancedMesh(car(t, { seg: 10 }), std({ roughness: .34, metalness: .2 }, fix), Math.max(1, c)); m.material.color.set(0xffffff); return add(scene, m); }); this.cars.forEach(c => this.m[c.type].setColorAt(c.id, new THREE.Color(...c.col))); this.g = glow(this.cars.length * 4, true); scene.add(this.g);
  }
  update(dt, hour) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.3) ** 2) / 5), dens = .2 + .5 * (hour > 6.5 && hour < 23 ? 1 : .15) + .3 * Math.min(1, rush); this.cars.forEach((c, i) => {
      c.s += dt * c.v; if (c.s > c.r.L) c.s -= c.r.L; const s = c.dir > 0 ? c.s : c.r.L - c.s, [x0, y0, z, a0] = along(c.r, s), [x1, y1, z1] = along(c.r, s + 2), a = c.dir > 0 ? a0 : a0 + Math.PI, x = x0 + Math.sin(a) * c.off, y = y0 - Math.cos(a) * c.off, e = Math.min(1, c.s / 5, (c.r.L - c.s) / 5), on = c.k < dens && e > .05, f = [2.4, 2.4, 5.5][c.type], cx = Math.cos(a), cy = Math.sin(a);
      o.position.set(x, on ? z + .03 : -90, -y); o.rotation.set(0, a, Math.atan2(z1 - z, Math.hypot(x1 - x0, y1 - y0) + 1e-3) * c.dir, 'YZX'); o.scale.setScalar(on ? e : .01); o.updateMatrix(); this.m[c.type].setMatrixAt(c.id, o.matrix);
      carLights(this.g, i, c.type, x, y, on ? z + .75 : -90, a, [[1.4, 1.25, 1.0], .5], [[1.2, .04, .02], .34]);
    }); this.m.forEach(m => m.instanceMatrix.needsUpdate = true); glowChanged(this.g);
  }
}
// ── 걷는 사람: 성벽 윗길과 산책길. 낮에 많고 밤에는 성벽길에만 드문드문
class People {
  constructor(scene) {
    const g = mergeGeometries([paint(new THREE.LatheGeometry([[.001, .76], [.15, .78], [.165, .95], [.15, 1.12], [.185, 1.34], [.16, 1.43], [.055, 1.48], [.05, 1.54]].map(a => new THREE.Vector2(...a)), 10).scale(.72, 1, 1), [1, 1, 1], 0), ...[-1, 1].map(s => paint(new THREE.CapsuleGeometry(.045, .48, 3, 6).rotateX(-s * .10).rotateZ(s * .14).translate(s * .03, 1.11, s * .225), [1, 1, 1], 0)), paint(new THREE.SphereGeometry(.105, 10, 8).scale(1, 1.15, .9).translate(0, 1.62, 0), [.55, .36, .25], 2), paint(new THREE.SphereGeometry(.118, 10, 6, 0, PI2, 0, 1.6).scale(1, 1.12, .95).translate(-.016, 1.645, 0), [.03, .025, .022], 2), ...[-1, 1].map(s => { const l = paint(new THREE.CylinderGeometry(.078, .05, .84, 7).rotateZ(s * .16).translate(s * .05, .42, s * .08), [.06, .07, .10], 5 + (s > 0)); return l; })]);
    this.l = []; SEC.forEach((P, k) => { const L = P.at(-1).s; for (let s = 10 + R() * 20; s < L - 10; s += 14 + R() * 40) { const n = R() < .5 ? 2 : 1, v = (R() < .5 ? -1 : 1) * (1 + R() * .5); for (let i = 0; i < n; i++) this.l.push({ k, s: s + (i ? .1 : 0), v, off: -1.7 - i * .75 - R() * .2, t: R() }); } });
    const near = PATHS.filter(p => p.L > 40); for (let i = 0; i < 170; i++) { const p = near[R() * near.length | 0]; this.l.push({ p, s: R() * p.L, v: (R() < .5 ? -1 : 1) * (1 + R() * .5), off: (R() - .5) * 1.4, t: R() }); }
    this.ph = new Float32Array(this.l.length).map((_, i) => i * 1.7); g.setAttribute('aW', new THREE.InstancedBufferAttribute(this.ph, 1));
    this.m = add(scene, new THREE.InstancedMesh(g, std({ roughness: .9 }, { vpars: 'attribute vec4 aP; attribute float aW; varying vec4 vP;', pars: 'varying vec4 vP;', vert: 'vP=aP;', albedo: 'if(vP.w>.5) diffuseColor.rgb=vP.rgb;', emit: 'vec2 lm=lamps(vW); totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(wl(0.)*lm.r*1.6+vec3(1.,.74,.46)*lm.g*1.3+.05);' }), this.l.length)); const C = [[.62, .10, .08], [.75, .72, .66], [.10, .16, .34], [.05, .05, .06], [.20, .30, .18], [.65, .48, .15], [.35, .36, .40], [.55, .25, .35]]; this.l.forEach((_, i) => this.m.setColorAt(i, new THREE.Color(...C[R() * 8 | 0])));
  }
  update(dt, hour, T, cam) {
    const day = Math.min(1, Math.max(.16, 1 - Math.abs(hour - 14.5) / 8)); this.l.forEach((q, i) => {
      q.s += q.v * dt; let x, y, z, a; if (q.p) { if (q.s > q.p.L) q.s = 0; if (q.s < 0) q.s = q.p.L; const r = along(q.p, q.s); a = r[3] + (q.v < 0 ? Math.PI : 0); x = r[0] - Math.sin(r[3]) * q.off; y = r[1] + Math.cos(r[3]) * q.off; z = r[2] - .03; }
      else { const L = SEC[q.k].at(-1).s; if (q.s > L - 5 || q.s < 5) { q.v *= -1; q.s = Math.min(L - 5, Math.max(5, q.s)); } const w = onWall(q.k, q.s), u = onWall(q.k, q.s + .5); a = Math.atan2(u.y - w.y, u.x - w.x) + (q.v < 0 ? Math.PI : 0); x = w.x + w.mx * q.off; y = w.y + w.my * q.off; z = w.z; }
      const on = q.t < day && Math.hypot(cam.x - x, cam.z + y) < 500 && Math.hypot(cam.x - x, cam.z + y, cam.y - z - 1.6) > 2.2; o.position.set(x, on ? z + Math.abs(Math.sin(T * 5.2 + i)) * .035 : -90, -y); o.rotation.set(0, a, Math.sin(T * 5.2 + i) * .03); o.scale.setScalar(on ? .94 + q.t * .12 : .01); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix);
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}
// ── 깃발: 성벽을 따라 26m마다, 창룡문 앞과 연무대 둘레에는 더 많이. 동 파랑, 서 하양, 남 빨강, 북 검정
function flags(scene) {
  const L = [], put = (x, y, z, h, w) => { const a = Math.atan2(y + 230, x - 245), c = Math.abs(a) < Math.PI / 4 ? [.035, .10, .42] : a >= Math.PI / 4 && a < Math.PI * .75 ? [.035, .035, .04] : a > -Math.PI * .75 && a <= -Math.PI / 4 ? [.55, .035, .03] : [.78, .78, .74]; L.push([x, y, z, h, w, c]); };
  SEC.forEach((P, k) => { for (let s = 12; s < P.at(-1).s - 6; s += 26) if (!inGap(k, s)) { const p = onWall(k, s); if (Math.hypot(p.x - 363, p.y - 282) < 13) continue; put(p.x - p.mx * 1.02, p.y - p.my * 1.02, p.z, 4.4, 1.35); } });
  const c = FACS.find(f => f.n === '창룡문').p, y = FACS.find(f => f.n === '연무대').p, row = (x, yy, h) => put(x, yy, height(x, yy), h, 2.0); for (let i = 0; i < 9; i++) { row(c[0] - 14 - i * 5.5, c[1] - 9.5, 6.2); row(c[0] - 14 - i * 5.5, c[1] + 9.5, 6.2); } for (let i = 0; i < 7; i++) row(c[0] + 30, c[1] - 24 + i * 8, 6.2); for (let i = 0; i < 8; i++) row(y[0] + 14 + i * 2.6, y[1] - 19 + i * 1.6, 5.6);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.032, .05, 1, 6).translate(0, .5, 0), std({ color: 0x6a1410, roughness: .6 }, { thin: .035, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;' }), L.length), g = new THREE.PlaneGeometry(1, 1, 10, 3).translate(.5, -.5, 0), at = new Float32Array(L.length * 3);
  const cloth = new THREE.InstancedMesh(g, std({ side: THREE.DoubleSide, roughness: .85 }, { vpars: 'attribute vec3 aQ; varying vec2 vQ;', pars: 'varying vec2 vQ;', emit: 'float bd=step(.08,vQ.x)*step(vQ.x,.86)*step(.09,vQ.y)*step(vQ.y,.91); diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.55,.10,.06),.75),diffuseColor.rgb,bd); totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(wl(0.)*(lamps(vW).r*1.2+.22)+.05);', vert: 'vQ=vec2(position.x,-position.y);' }), L.length);
  const was = cloth.material.onBeforeCompile; cloth.material.onBeforeCompile = (s, r) => { was(s, r); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float t=uT*3.4+aQ.x, k=position.x; transformed.z+=(sin(k*5.5-t)*.13+sin(k*9.-t*1.7+position.y*2.)*.05)*k*aQ.y; transformed.y-=k*k*.13*(1.+.5*sin(t*.4)); transformed.x*=.95; }').replace('attribute vec3 aQ;', 'attribute vec3 aQ; uniform float uT;'); };
  L.forEach(([x, yy, z, h, w, col], i) => { o.position.set(x, z - .1, -yy); o.rotation.set(0, 0, 0); o.scale.set(1, h + .2, 1); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); o.position.set(x, z + h - .05, -yy); o.rotation.set(0, -.35 + noise(x * .01, yy * .01) * .5, 0); o.scale.set(w, w * .9, 1); o.updateMatrix(); cloth.setMatrixAt(i, o.matrix); cloth.setColorAt(i, new THREE.Color(...col)); at.set([R() * 9, 1 / Math.max(.5, w * .7), 0], i * 3); }); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(at, 3)); add(scene, pole); add(scene, cloth).castShadow = false; pole.castShadow = true;
}
// ── 플라잉수원: 줄에 매인 헬륨 열기구. 창룡문 밖 광장에서 약 150m까지 천천히 오르내린다
export const BASE = [1088, 352];
class Balloon {
  constructor(scene) {
    this.g0 = height(...BASE); const grp = this.o = new THREE.Group(), prof = [[.01, -13.2], [1.3, -13], [3.6, -10.6], [6.6, -7.2], [9.1, -3.4], [10.6, .6], [10.9, 3.4], [10.1, 6.6], [7.8, 9.3], [4.4, 11], [.01, 11.6]].map(a => new THREE.Vector2(...a)), skin = std({ roughness: .55 }, { pars: 'varying vec3 vL;', vpars: 'varying vec3 vL;', vert: 'vL=position;', albedo: `float a=atan(vL.z,vL.x), y=vL.y-23., seam=smoothstep(.035,.0,abs(fract(a/6.2832*24.+.5)-.5)); vec3 c=vec3(.80,.78,.72); float band=step(-2.2,y)*step(y,4.6); vec2 g=vec2(a*3.2,y+.0);
      c=mix(c,vec3(.44,.045,.035),step(4.6,y)*step(y,5.6)+step(-3.2,y)*step(y,-2.2)); c=mix(c,vec3(.035,.10,.30),step(6.8,y)*step(y,7.3)+step(-4.6,y)*step(y,-4.1));
      float m=mod(a+.4,1.5708)-.7854, wx=m*10.8; float wl0=step(abs(wx),5.6)*step(-1.4,y)*step(y,.6), par=step(abs(wx),5.6)*step(.6,y)*step(y,1.4)*step(.28,fract(wx/1.4)); float arch=step(length(vec2(wx,max(y+.55,0.))),.75)*step(-1.4,y); float rf=step(1.5,y)*step(y,3.0)*step(abs(wx),3.7-(y-1.5)*1.0+.6*smoothstep(1.9,1.5,y)); c=mix(c,vec3(.10,.13,.20),clamp(wl0*(1.-arch)+par+rf,0.,1.)); diffuseColor.rgb=c*(1.-.18*seam);`,
      emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uLamp*(.75+.55*smoothstep(31.,11.,vL.y));' }), dark = std({ color: 0x2f3338, roughness: .6 }, {}); const ball = new THREE.Mesh(new THREE.LatheGeometry(prof, 48).translate(0, 23, 0), skin), ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, .75, 8, 28).rotateX(Math.PI / 2).scale(1, 1.1, 1).translate(0, 1.0, 0), std({ color: 0xb9b2a0, roughness: .7 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.55;' })); grp.add(ball, ring);
    const ropes = mergeGeometries([...Array(12)].map((_, i) => { const a = i / 12 * PI2, A = new THREE.Vector3(2.6 * Math.cos(a), 1.7, 2.6 * Math.sin(a)), B = new THREE.Vector3(3.6 * Math.cos(a), 12.4, 3.6 * Math.sin(a)), g = new THREE.CylinderGeometry(.02, .02, A.distanceTo(B), 4); return g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1))); })); grp.add(new THREE.Mesh(ropes, dark)); grp.traverse(m => { m.layers.set(1); m.castShadow = m.isMesh; });
    this.wire = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 5).translate(0, .5, 0), std({ color: 0x3a3d40 }, { thin: .03 })); this.wire.layers.set(1); const pad = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 2.2, 40), std({ color: 0x9a948a, roughness: .9 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.5)*uLamp*.3;' })); pad.position.set(BASE[0], this.g0 - .5, -BASE[1]); pad.layers.set(1); pad.receiveShadow = true; scene.add(grp, this.wire, pad); this.t = .30; this.h = 0;
  }
  // 오르고, 머물고, 내려와 손님을 태운다
  update(dt, T, hold) { if (!hold) this.t = (this.t + dt / 80) % 1; const u = this.t, s = v => v * v * (3 - 2 * v), h = u < .32 ? s(u / .32) : u < .62 ? 1 : u < .92 ? 1 - s((u - .62) / .30) : 0; this.h = 1.2 + 148 * h; const sw = h * 7, x = BASE[0] + Math.sin(T * .13) * sw, y = BASE[1] + Math.sin(T * .17 + 1) * sw; this.o.position.set(x, this.g0 + this.h, -y); this.o.rotation.y = T * .02; this.wire.position.set(BASE[0], this.g0, -BASE[1]); const d = new THREE.Vector3(x - BASE[0], this.h, -(y - BASE[1])); this.wire.scale.set(1, d.length(), 1); this.wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
}
// ── 연: 창룡문과 연무대 사이 잔디밭에서 날린다. 낮에만 보인다
class Kites {
  constructor(scene) {
    this.l = [[905, 372], [928, 340], [893, 335], [915, 398], [945, 380]].map(([x, y], i) => ({ x, y, z: height(x, y), h: 30 + i * 9, p: i * 2.1 })); const s = new THREE.Shape([[-.55, -.7], [.55, -.7], [.55, .7], [-.55, .7]].map(a => new THREE.Vector2(...a))); s.holes.push(new THREE.Path().absarc(0, 0, .2, 0, PI2)); this.m = add(scene, new THREE.InstancedMesh(new THREE.ShapeGeometry(s, 14).scale(1.5, 1.5, 1), std({ side: THREE.DoubleSide, roughness: .8 }, { pars: 'varying vec3 vL;', vpars: 'varying vec3 vL;', vert: 'vL=position;', albedo: 'diffuseColor.rgb=mix(vec3(.82,.80,.74),diffuseColor.rgb,step(.25,vL.y)+step(vL.y,-.45));' }), this.l.length)); [[.6, .05, .04], [.05, .15, .5], [.05, .35, .2], [.75, .5, .06], [.1, .1, .12]].forEach((c, i) => this.m.setColorAt(i, new THREE.Color(...c)));
    this.w = add(scene, new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, .5, 0), std({ color: 0xcfcabd }, { thin: .012 }), this.l.length));
  }
  update(T, day) { this.m.visible = this.w.visible = day > .3; this.l.forEach((k, i) => { const x = k.x + k.h * .75 + Math.sin(T * .5 + k.p) * 6, y = k.y + Math.sin(T * .37 + k.p * 2) * 9, z = k.z + k.h + Math.sin(T * .8 + k.p) * 3; o.position.set(x, z, -y); o.rotation.set(-.35 + Math.sin(T * 1.7 + k.p) * .12, -1.1, Math.sin(T * 1.3 + k.p) * .25); o.scale.setScalar(1); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); const d = new THREE.Vector3(x - k.x, z - k.z - 1.2, -(y - k.y)); o.position.set(k.x, k.z + 1.2, -k.y); o.scale.set(1, d.length(), 1); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.updateMatrix(); this.w.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = this.w.instanceMatrix.needsUpdate = true; }
}
export class Life {
  constructor(scene) { this.cars = new Cars(scene); this.people = new People(scene); flags(scene); this.balloon = new Balloon(scene); this.kites = new Kites(scene); }
  update(dt, hour, T, cam, day, hold) { this.cars.update(dt, hour); this.people.update(dt, hour, T, cam); this.balloon.update(dt, T, hold); this.kites.update(T, day); }
}
