import * as THREE from 'three';
import { DIALS, POCKET, STAND, RAD, bowl, gnomon, trough, water, posts, legsAt, pocket } from './shape.js';
import { face, body, TONES } from './metal.js';
import { geo, std, phys } from './look.js';
import { relief } from '../../../../shared/shader.js';
// 해시계를 짜 맞춘다. O: 영침 끝의 자리(월드). k(0~1)로 부재를 벌려 보인다
export function makeDial(key, tx) {
  const d = DIALS[key], g = new THREE.Group(), y0 = STAND.top + d.H, O = new THREE.Vector3(0, y0, 0), Ob = O.clone(), Op = O.clone(), Oc = O.clone(), pin = { value: 1 }, t = TONES[key], parts = [];
  const add = (gm, mat, from, move, turn) => { const m = new THREE.Mesh(gm, mat); m.position.copy(from); if (turn) turn(m); m.castShadow = m.receiveShadow = true; g.add(m); parts.push({ m, from: from.clone(), move: new THREE.Vector3(...move) }); return m; };
  const B = bowl(d), up = [0, d.R * 1.0, 0], fm = add(geo(B.face), face(d, t, Ob, tx, pin), O, up); fm.receiveShadow = false; add(geo(B.body), body(t, Ob, true), O, up);
  const pinMesh = add(geo(gnomon(d.R, d.phi)), body(t, Op), O, [0, d.R * 2.1, 0]), legM = body(t, Oc), rest = d.foot;
  if (d.post) add(geo(posts(d)), legM, O, [0, 0, 0]);
  else {
    const h = d.cr[2], top = -d.tr, bot = -d.H + rest + h, L = top - bot, r = d.R + (d.Ro - d.R) * .62, arm = d.leg * RAD, tr = add(geo(trough(d.cr)), legM, new THREE.Vector3(0, y0 - d.H + rest, 0), [0, 0, 0], m => { m.rotation.y = arm; });
    const w = add(geo(water(d.cr)), phys({ color: 0x0a0d0c, roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02 }), tr.position, [0, 0, 0], m => { m.rotation.y = arm; }); w.castShadow = false;
    for (const a of legsAt(d)) { const s = Math.sin(a), c = Math.cos(a); add(tx.leg, legM, new THREE.Vector3(s * r, y0 + top, c * r), [s * d.R * .55, d.R * .55, c * d.R * .55], m => { m.rotation.y = a - Math.PI / 2; m.scale.set(L, L, d.T / (2 * 58 / 1115)); }); if (rest) add(tx.foot, legM, new THREE.Vector3(s * (d.cr[0] - .017), y0 - d.H + rest, c * (d.cr[0] - .017)), [s * d.R * .5, 0, c * d.R * .5], m => { m.rotation.y = a - Math.PI / 2; m.scale.setScalar(rest); }); }
  }
  const place = k => { for (const p of parts) p.m.position.copy(p.from).addScaledVector(p.move, k); Ob.copy(O); Ob.y += up[1] * k; Op.copy(O); Op.y += d.R * 2.1 * k; pin.value = k > .001 ? 0 : 1; };
  return { key, d, g, O, place, face: fm, pin: pinMesh };
}

// ── 휴대용 앙부일구. 돌로 깎은 상자에 작은 반구와 나침반
export function makePocket(tx, at) {
  const P = pocket(), g = new THREE.Group(), [w, t, l] = POCKET.box, O = new THREE.Vector3(at[0], STAND.top + t, at[1]), d = { R: POCKET.R, phi: POCKET.phi, ke: 96, names: '卯辰巳午未申酉', nd: 45, lw: .36 }, C = `vec2(0.,${P.z.toFixed(4)})`;
  const stone = { pars: 'uniform vec3 uO2; float edH;', albedo: `{ vec3 q=vW-vec3(${O.toArray().map(v => v.toFixed(5)).join(',')}); float r1=length(q.xz), r2=length(q.xz-${C}); if(vN0.y>.5&&q.y>-.0004&&(r1<${POCKET.R.toFixed(4)}||r2<${(POCKET.comp - .0012).toFixed(5)})) discard; vec4 a=tn(vW*22.,vN0), b=tn(vW*160.,vN0); float px=length(fwidth(vW)); diffuseColor.rgb=mix(vec3(.60,.52,.38),vec3(.42,.33,.21),smoothstep(.35,.7,a.r))*(.85+.3*b.g);
    float ln=min(abs(r1-${(POCKET.R + .0011).toFixed(4)}),min(abs(r2-${(POCKET.comp + .0013).toFixed(4)}),abs(max(abs(q.x)-${(w / 2 - .0014).toFixed(4)},abs(q.z-${(-POCKET.at[0]).toFixed(4)})-${(l / 2 - .0014).toFixed(4)})))); if(vN0.y>.5) diffuseColor.rgb*=1.-.72*cov(.00009-ln,px); edH=b.r; }`, rough: 'roughnessFactor=.50+.25*edH;' };
  const mk = (gm, m) => { const x = new THREE.Mesh(gm, m); x.position.copy(O); x.castShadow = x.receiveShadow = true; g.add(x); return x; }; mk(geo(P.box), std({}, stone)); const pin = { value: 1 }, ivory = { dark: [.44, .36, .24], warm: [.62, .54, .40], age: [.3, .3, -.4, .55] }, tone = TONES.휴대용;
  const f = mk(geo(P.face), face(d, tone, O, tx, pin)); f.receiveShadow = false; f.castShadow = false; mk(geo(gnomon(d.R, d.phi, .5)), body(tone, O)); mk(geo(P.bezel), body(TONES.처음, O));
  // 나침반: 바닥판의 방위 눈금과 자침
  const disc = new THREE.Mesh(new THREE.CircleGeometry(POCKET.comp - .0012, 64).rotateX(-Math.PI / 2), std({ roughness: .6 }, { albedo: `{ vec2 q=(vW-vec3(${O.toArray().map(v => v.toFixed(5)).join(',')})).xz-${C}; float r=length(q)/${POCKET.comp.toFixed(4)}, a=atan(q.x,-q.y)/6.2831853*24., px=length(fwidth(vW)); float ln=max(cov(.00006-abs(fract(a+.5)-.5)/24.*6.2831853*r*${POCKET.comp.toFixed(4)},px)*step(.62,r),cov(.00007-abs(r-.62)*${POCKET.comp.toFixed(4)},px)); diffuseColor.rgb=mix(vec3(.50,.45,.34),vec3(.05,.035,.03),ln); }` })); disc.position.copy(O).add(new THREE.Vector3(0, -.0040, P.z)); disc.receiveShadow = true; g.add(disc);
  const N = (c, s) => { const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, s * .0068, .0007, 0, 0, 0, .0003, 0, 0, 0, s * .0068, 0, .0003, 0, -.0007, 0, 0].map((v, i) => v), 3)), std({ color: c, roughness: .35, metalness: .7, side: 2 })); m.geometry.computeVertexNormals(); return m; }, ndl = new THREE.Group(); ndl.add(N(0x9c2a18, -1), N(0x20242a, 1)); ndl.children.forEach(c => { c.castShadow = true; }); ndl.position.copy(disc.position).add(new THREE.Vector3(0, .0022, 0)); g.add(ndl);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(POCKET.comp - .0011, 48).rotateX(-Math.PI / 2), phys({ roughness: .03, transparent: true, opacity: .10, clearcoat: 1 })); glass.position.copy(O).add(new THREE.Vector3(0, .0002, P.z)); g.add(glass);
  return { g, O, d, needle: ndl };
}
