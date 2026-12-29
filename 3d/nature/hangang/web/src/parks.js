import * as THREE from 'three';
import { M, frame, Park } from './park.js';
import nodeul from './nodeul.js';
import seonyu from './seonyu.js';
import bam from './bam.js';
import seorae from './seorae.js';
import sevit from './sevit.js';
import { Shore } from './shore.js';
import SHORES from './shores.js';
// 새로 지은 섬들과 한강공원. 섬마다의 모습은 제 파일에 있고 한강공원은 shore.js의 공용 부품으로 짓는다. 여기서는 자리를 찾고 짓는 차례를 정한다
//   첫 화면에는 모형에 들어 있던 판이 그대로 나온다. 첫 화면이 나온 뒤 섬을 하나씩 조금씩 지어 판과 바꾸고, 나무와 사람은 다가갈 때 만든다. 그래서 섬이 늘어도 처음 여는 시간은 거의 늘지 않는다
const ISLES = [nodeul, seonyu, bam, seorae, sevit], BANKS = SHORES.map(o => new Shore(o)).flatMap(s => s.parts), ALL = [...ISLES, ...BANKS].map(P => { const [a, b, c, d] = P.box; return { P, F: frame(P), r: Math.hypot(b - a, d - c) / 2 * M, mid: frame(P).to((a + b) / 2, (c + d) / 2) }; }), SEA = ALL.filter(o => !o.P.seg), BANK = ALL.filter(o => o.P.seg);
// 장면의 자리(100m, 동쪽과 북쪽)가 어느 섬인지
function find(X, Y, pad = 0, L = ALL) { for (const { P, F, r, mid } of L) { const dx = X - mid[0], dy = Y - mid[1], R = r + pad * M; if (dx * dx + dy * dy > R * R) continue; const [x, y] = F.from(X, Y), [a, b, c, d] = P.box; if (x > a - pad && x < b + pad && y > c - pad && y < d + pad && P.inside(x, y) > -pad) return { P, x, y }; } }
export const onPark = (X, Y, pad, bank) => !!find(X, Y, pad, SEA) || !!find(X, Y, bank);
// 한강공원 둘레에 서 있는 옛 나무는 가까운 공원이 맡는다. 다가가면 공원의 나무처럼 진짜 나무로 바뀐다. 맡는 토막과 그 안의 자리
export function wards(X, Y) { let b; for (const { P, F, r, mid } of BANK) { if (Math.hypot(X - mid[0], Y - mid[1]) > r + 3.2) continue; const [x, y] = F.from(X, Y), [x0, x1, y0, y1] = P.box, d = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, y0 - y, y - y1)); if (d < 320 && !(b?.d <= d)) b = { P, x, y, d }; } return b; }
export function parkHeight(X, Y) { const o = find(X, Y), h = o?.P.ground(o.x, o.y); if (h !== undefined) return h * M; }
// 가로등의 머리: 멀리서도 빛점으로 보인다(life.js의 lamps). [장면의 x, y, z, 기둥의 키 m]. 한강공원의 것은 땅의 높이를 셈한 뒤에 제가 그린다(park.js의 dots)
export const parkLamps = all => (all ? ALL : SEA).flatMap(({ P, F }) => (P.lamps?.() ?? []).map(l => [...F.to(l.x, l.y), (l.z + l.h) * M, l.h]));

const V = new THREE.Vector3(), W = new THREE.Vector3(), turn = () => new Promise(requestAnimationFrame);
export class Parks {
  constructor(scene) { this.scene = scene; this.L = ALL.map(({ P }) => new Park(scene, P)); this.cut = []; }
  // 모형에 들어 있는 판을 걷어 내어 따로 둔다. 섬을 다 지을 때까지 그 판이 보인다
  dig(m, pad) {
    const p = m.geometry.attributes.position, I = m.geometry.index.array, out = [], by = new Map(); for (let i = 0; i < I.length; i += 3) { V.set(0, 0, 0); for (let k = 0; k < 3; k++) V.add(W.fromBufferAttribute(p, I[i + k])); V.divideScalar(3).applyMatrix4(m.matrixWorld); const o = find(V.x, -V.z, pad, SEA); let to = out; if (o) by.get(o.P) ?? by.set(o.P, []), to = by.get(o.P); to.push(I[i], I[i + 1], I[i + 2]); }
    if (!by.size) return; m.geometry.setIndex(out); for (const [P, J] of by) this.cut.push({ m, P, J });
  }
  // 공원이 맡은 옛 나무(land.js의 buildTrees). 공원을 다 지을 때까지만 옛 모습으로 서 있다
  take(trees) { return trees.filter(m => { const o = m.userData.park && this.L.find(o => o.P === m.userData.park); if (o) o.plate.add(m); return !o; }); }
  settle() {      // 재질이 정해진 뒤, 도형을 묶기(batch) 전에
    for (const { m, P, J } of this.cut) { const g = new THREE.BufferGeometry(), at = new Map(), I = J.map(i => { if (!at.has(i)) at.set(i, at.size); return at.get(i); }); for (const n in m.geometry.attributes) { const a = m.geometry.attributes[n], w = a.itemSize, b = new Float32Array(at.size * w); for (const [i, j] of at) for (let k = 0; k < w; k++) b[j * w + k] = a.getComponent(i, k); g.setAttribute(n, new THREE.BufferAttribute(b, w)); } g.setIndex(I); const q = new THREE.Mesh(g, m.material); q.matrixAutoUpdate = false; q.matrix.copy(m.matrixWorld); q.receiveShadow = true; q.castShadow = m.castShadow; this.L.find(o => o.P === P).plate.add(q); } this.cut = [];
  }
  // 재질의 셰이더를 뒤에서 만들어 두면 처음 그릴 때 멈추지 않는다
  async warm(L) { const { renderer, camera, comp } = this.ctx, to = renderer.getRenderTarget(); renderer.setRenderTarget(comp.readBuffer); const p = L.filter(Boolean).map(o => { const was = o.visible; o.visible = true; const q = renderer.compileAsync(o, camera, this.scene); o.visible = was; return q; }); renderer.setRenderTarget(to); await Promise.all(p); await this.ctx.join(L.filter(Boolean)); }
  // 한 화면에 6ms까지만 일한다
  async run(gen, now) { let t = performance.now(); for (const _ of gen) if (!now && performance.now() - t > 6) { await turn(); t = performance.now(); } }
  async build(p, now) { if (p.state) return; await this.run(p.first(), now); if (p.state) return; if (!now) await this.warm([p.land, p.house, p.blob]); p.show(); if (p.P.cars) this.ctx.cars(p.P); this.ctx.shown(); }
  async near(p, now) { await this.build(p, now); if (p.state === 3) return this.run(p.sharpen(), now); if (p.state !== 1) return; p.state = 2; await this.run(p.work(), now); if (!now) await this.warm(p.late); p.state = 3; }
  // 첫 화면 앞에: 카메라 가까이에 있는 섬만. 한강공원은 바로 앞에 있을 때만 기다리고, 나머지는 첫 화면 뒤에 짓는다. bird: 갈매기는 노들섬에서 시작하므로 나무까지 만든다
  async open(bird) { for (const p of this.L) if (p.measure(this.ctx.camera) < (p.P.seg ? 5 : 25)) await this.build(p, true); if (bird) await this.near(this.L[0], true); }
  // 첫 화면 뒤에
  async finish() { for (const p of [...this.L].sort((a, b) => a.d - b.d)) await this.build(p); await this.near(this.L[0]); this.free = true; }
  // 눈이 오면 치운 길의 그림을 한 화면에 한 곳씩, 가까운 곳부터 그린다
  plow() { let n; for (const p of this.L) if (p.state && !p.plowed && p.P.plow && !(n?.d < p.d)) n = p; n?.plow(); }
  mirror(on) { for (const p of this.L) p.mirror(on); }
  // 해를 바싹 당겨 낮은 것의 그림자까지 그릴 만큼 가까이 보는지
  close(c, r) { return this.L.some(p => { const [R, d] = p.P.shade; return r < R && c.distanceTo(p.c) < d; }); }
  update(dt, ...a) { let next; for (const p of this.L) { p.update(dt, ...a); if ((p.state === 1 || p.state === 3 && p.P.skin && !p.sharp && p.d < p.P.reach + 4) && p.d < p.P.reach + 8 && !(next?.d < p.d)) next = p; } if (this.free && next) { this.free = false; this.near(next).finally(() => { this.free = true; }); } }
}
