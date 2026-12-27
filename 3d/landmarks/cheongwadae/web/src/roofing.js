import * as THREE from 'three';
import { std, mats, U } from './look.js';
import { pack, M, chunks, geo } from './site.js';
// 청기와 얹기: 본채 지붕의 기와를 걷어 내고 진흙을 깐 바탕에 처마부터 한 줄씩 얹어 올린다. 자리는 지붕의 곡면에서 그대로 셈한 것이다
const { A } = pack, SECS = 26;
export class Roofing {
  constructor() { this.on = false; this.t = 0; this.uR = { value: 0 }; }
  build() {
    const c = chunks.main, T = A('tiles'), n = M.tiles, g = new THREE.InstancedBufferGeometry(), b = geo('tile', M.tile[0]), o = new THREE.Object3D(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m4 = new THREE.Matrix4(); this.n = n * 4;
    const t = new Float32Array(this.n), R = new Float32Array(this.n); let hi = 0; for (let i = 0; i < n; i++) hi = Math.max(hi, T[i * 6 + 5]);
    const mat = [mats.BTile, mats.Deco].map((q, i) => { const m = std({ map: q.map, roughness: q.roughness, side: THREE.DoubleSide }, { ...(i ? {} : { albedo: `float g1=h21(vec2(vI*91.,3.)), g2=h21(vec2(vI*37.,8.)); diffuseColor.rgb=mix(vec3(.0085,.064,.096),vec3(.019,.128,.150),g1)*mix(vec3(1.),vec3(1.5,1.2,.95),step(.86,g2)*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.49,.55),uSnow*.6*smoothstep(.25,.85,g1*.5+texture2D(uN,vW.xz*.043).r*.6));`, emit: '{ vec3 V=normalize(vW-cameraPosition), N=normalize((vec4(normal,0.)*viewMatrix).xyz), R=reflect(V,N); float f=.05+.95*pow(1.-max(dot(-V,N),0.),4.5); R.y=abs(R.y)+.02; R=normalize(R); totalEmissiveRadiance+=(skyAt(R)+uSunCol*pow(max(dot(R,uSun),0.),24.)*.10)*f*.9; }' }), snow: false, wet: .82, vpars: 'attribute float aW; uniform float uR; varying float vG;', vert: 'vG=uR-aW;', pre: '{ float k=clamp((uR-aW)*1.6,0.,1.), d=1.-k; transformed*=step(.001,k)*(.6+.4*k); transformed.y+=d*d*7.; transformed.x+=d*d*1.2*sin(aW*50.); }', pars: 'varying float vG;' }), old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.uniforms.uR = this.uR; }; return m; });
    this.G = new THREE.Group(); this.meshes = M.tile.map((d, i) => { const q = geo('tile', d); q.setAttribute('aW', new THREE.InstancedBufferAttribute(t, 1)); const m = new THREE.InstancedMesh(q, mat[/Tile/.test(d[0]) ? 0 : 1], this.n); m.frustumCulled = false; m.receiveShadow = true; this.G.add(m); return m; });
    let j = 0; for (let q = 0; q < 4; q++) { const a = q & 1 ? -1 : 1, b = q & 2 ? -1 : 1; for (let i = 0; i < n; i++) { const [px, py, pz, dz, side, row] = T.subarray(i * 6, i * 6 + 6), l = Math.hypot(1, dz); if (side) z.set(a / l, -dz / l, 0); else z.set(0, -dz / l, -b / l); y.set(side ? dz / l * a : 0, 1 / l, side ? 0 : -dz / l * b); z.negate(); x.crossVectors(y, z); m4.makeBasis(x, y, z); m4.setPosition(px * a, pz + .03, -py * b); for (const m of this.meshes) m.setMatrixAt(j, m4); const u = (side ? py / 18 : px / 29) * .5; t[j] = (row / (hi + 1)) * (SECS - 5) + u * 3.2 + ((j * 7919) % 97) / 97 * .5; j++; } }
    // 바탕: 지붕널 위에 깐 붉은 진흙
    this.bed = c.lo.filter(o => o.name === 'BTileF').map(o => { const m = new THREE.Mesh(o.geometry, this.mud ??= std({ color: 0x8a5f3c, roughness: .95, side: THREE.DoubleSide }, { snow: false, albedo: '{ float a=texture2D(uN,vW.xz*.35).r, b=texture2D(uN,vW.xz*1.7).g; diffuseColor.rgb=mix(vec3(.26,.155,.085),vec3(.40,.27,.16),a)*(.6+.7*b); }' })); m.receiveShadow = m.castShadow = true; m.scale.y = 1; m.position.y = -.05; this.G.add(m); return m; }); this.last = Math.max(...t) + .7; c.group.add(this.G);
  }
  start() { if (!this.G) this.build(); this.on = true; this.t = 0; this.uR.value = 0; this.G.visible = true; this.mask(); }
  stop() { if (!this.on) return; this.on = false; this.G.visible = false; this.mask(); }
  mask() { const c = chunks.main; for (const [L, v] of [[c.hi, true], [c.lo, false]]) for (const o of L) { const tile = /^BTile/.test(o.name); o.visible = this.on ? v && !tile : c.on === v; } }
  update(dt) { if (!this.on) return -1; this.t += dt; this.uR.value = this.t; return Math.min(1, this.t / this.last); }
  get done() { return this.on && this.t > this.last + 3; }
}
