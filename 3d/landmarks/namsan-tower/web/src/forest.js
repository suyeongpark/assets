import * as THREE from 'three';
import { Trees } from '../../../../shared/trees.js';
import { rng } from '../../../../shared/noise.js';
import { A, SITE, PODIUM, height, inPoly, track, PI2 } from './geo.js';
import { std, U } from './look.js';
// 남산의 숲. 자리와 종류는 여기서 정하고 모양은 공용 나무(3d/shared/trees.js)를 쓴다
// 소나무, 참나무, 순환로와 비탈의 벚나무, 드문드문 단풍나무. 정상 가까이에는 덤불과 철쭉, 광장 화분에는 어린나무
const PLANTER = [[-12, 64, 'maple'], [4, 66, 'pine'], [18, 78, 'maple'], [28, 73, 'cherry'], [-26, 54.5, 'pine'], [40, 77, 'cherry'], [-4, 84, 'maple']];
// 나무를 비워 두는 곳 [x, y, 반지름]: 팔각정과 그 앞, 봉수대 앞마당
const OPEN = [[-49.9, 51.8, 9.5], [-41, 47, 6.5], [-33, 43, 7], [-64, 103, 9], [-76, 93, 9]], open = (x, y, m = 0) => OPEN.some(([X, Y, d]) => Math.hypot(X - x, Y - y) < d + m);
// 밤에는 가로등과 탑 조명이 가까운 나무를 물들인다
const lit = (o, p) => std(o, { ...p, pars: 'uniform float uVeil;', albedo: 'if(uVeil>0.&&vLf.x>.5&&distance(vW,cameraPosition)<uVeil*(.7+.6*fract(vLf.z*7.13))) discard;', emit: 'float rr=length(vW.xz); totalEmissiveRadiance+=diffuseColor.rgb*(uLamp*(vec3(1.,.74,.46)*lamps(vW)*1.7+uTw*.9*exp(-rr/75.)*(.4+.6*max(0.,dot(normalize(vN0).xz,-vW.xz/max(rr,1.)))))+vec3(.13,.17,.30)*uNight*.75);' });
function places(keepOut) {
  const T = A('tree'), K = A('treek'), R = rng(8), L = [], n = K.length / 2, put = (kind, x, y, h, z = height(x, y)) => { const v = .80 + .34 * R(), w = R(); L.push({ kind, at: [x, z, -y], h, tint: [v * (1.02 + .34 * w), v * (.95 + .03 * w), v * (1.06 - .22 * w)] }); };
  // 데크와 건물 자리, 케이블카 줄 바로 밑에는 심지 않는다
  const no = [SITE[1214950314], SITE[1214950320], SITE[1214950313], SITE[1214950318], SITE[304260844], SITE[468254355], SITE[378371654], PODIUM].filter(Boolean), cable = track('cable').filter((_, i) => i % 2 === 0);
  const flat = [...no, SITE[1214950319], SITE[1214950315], SITE[1214950316]], path = [...track('path'), ...track('loop')], bare = (x, y) => flat.some(P => inPoly(P, x, y)) || path.some(p => Math.hypot(p[0] - x, p[1] - y) < 4.5) || keepOut.some(([X, Y]) => Math.hypot(X - x, Y - y) < 1.5);
  for (let i = 0; i < n; i++) {
    const x = T[i * 2] / 10, y = T[i * 2 + 1] / 10, r = Math.hypot(x, y), s = K[i * 2 + 1] / 100, k = K[i * 2]; if (r < 170 && (r < 27 || no.some(P => [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]].some(([a, b]) => inPoly(P, x + a, y + b))))) continue; if (open(x, y) || keepOut.some(([X, Y, d]) => Math.hypot(x - X, y - Y) < d)) continue; const z = height(x, y); if (cable.some(c => Math.hypot(c[0] - x, c[1] - y) < 9 && c[2] - z < 8 + 12 * s)) continue;
    const kind = k === 0 ? 'pine' : k === 2 ? 'cherry' : R() < .1 ? 'maple' : 'oak'; put(kind, x, y, s * { pine: 12.2, oak: 13, cherry: 9, maple: 8.6 }[kind], z);
    if (r < 420) for (let j = 0; j < 2; j++) { const a = R() * PI2, e = 1.6 + R() * 3, X = x + e * Math.cos(a), Y = y + e * Math.sin(a), h = .8 + R() * 1.1, az = R() < .22; if (r < 170 && (bare(X, Y) || open(X, Y, -1.5))) continue; put(az ? 'azalea' : 'shrub', X, Y, h); }
  }
  for (const [x, y, k] of PLANTER) { put(k, x, y, 3.2 + R() * .7, .45); for (let j = 0; j < 3; j++) { const a = j * 2.1 + R(); put('azalea', x + .85 * Math.cos(a), y + .85 * Math.sin(a), .5, .45); } } return L;
}
const blend = v => [v.x, Math.max(0, 1 - v.x - v.y), v.y, 0];
// 키 작은 덤불은 가까이서만 그린다. 나무 고르기는 수만 그루라 무거우므로 다섯 장면에 한 번, 카메라가 크게 움직이면 바로 한다
export function buildForest(scene, sun, keepOut = [], o = {}) {
  const L = places(keepOut), low = t => t.kind === 'shrub' || t.kind === 'azalea', T = new Trees(scene, lit, L.filter(t => !low(t)), { sun, detail: .5, shade: 900, ...o }), B = new Trees(scene, lit, L.filter(low), { detail: .5, far: 260 }), all = [T, B], sea = U.uSea.value, was = sea.clone(), dir = new THREE.Vector3(), p0 = new THREE.Vector3(1e9, 0, 0), d0 = new THREE.Vector3(); let n = 0, fov = 0; all.forEach(t => t.setSeason(blend(sea)));
  return { T, B, show(v) { all.forEach(t => { t.root.visible = v; }); }, hit: p => T.hit(p), all, update(dt, cam, held) {      // held: 눈이 쌓여 날씨 모듈이 잎의 계절을 맡은 동안
    const d = sea.distanceTo(was); if (d > .06 || d > 1e-4 && [sea.x, sea.y].every(v => v < .01 || v > .99)) { was.copy(sea); if (!held) all.forEach(t => t.setSeason(blend(sea))); n = 0; }
    cam.getWorldDirection(dir); if (n-- > 0 && p0.distanceTo(cam.position) < 5 && dir.dot(d0) > .998 && Math.abs(cam.fov - fov) < 1) { all.forEach(t => { t.U.uWT.value += dt; }); return false; }
    n = 4; p0.copy(cam.position); d0.copy(dir); fov = cam.fov; B.update(dt, cam); return T.update(dt, cam); } };
}
