import * as THREE from 'three';
import { INFO, part, mesh, has } from './model.js';
import { ss } from './flight.js';
// 분해해서 보기와 단면. 긴 상 위에 한 가지를 띄워 놓고 부분을 앞뒤와 위아래로 벌린다
export const LAB = [-5.2, 0, 6.6], NAMES = { so: '소신기전', mid: '중신기전', dae: '대신기전', san: '산화신기전' };
// 화살대의 길이(m). 척으로 적은 길이와 약통, 발화통, 거리는 locales의 cheok, tube, bomb, far에 있다
export const LENGTH = { so: 1.011, mid: 1.379, dae: 5.21, san: 5.21 };
const PARTS = ['shaft', 'head', 'tube', 'tubecut', 'fillcut', 'bomb', 'bombcut', 'link', 'fuse', 'bind', 'fin', 'jihwa'], V = (...a) => new THREE.Vector3(...a);
export class Lab {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.position.set(...LAB); scene.add(this.g); this.bench = { big: mesh(part(['BenchL']), this.g), small: mesh(part(['BenchS']), this.g) }; this.set = {}; this.e = 0; this.kind = 'mid'; this.cut = true;
    for (const k in NAMES) { const G = new THREE.Group(), o = {}; for (const n of PARTS) if (has(`${k}_${n}`)) { const m = o[n] = mesh(part([`${k}_${n}`], (/cut|jihwa/.test(n) ? 'Cut_' : 'Rocket_') + k), G); m.receiveShadow = true; } this.g.add(G); this.set[k] = { G, o }; }
    this.pick('mid');
  }
  get big() { return this.kind === 'dae' || this.kind === 'san'; }
  pick(k) { this.kind = k; for (const n in this.set) this.set[n].G.visible = n === k; this.bench.big.visible = this.big; this.bench.small.visible = !this.big; this.pose(); }
  // 벌린 정도 e(0~1). 부분마다 옮기는 거리는 약통 길이를 잰 비율이다
  pose() {
    const { G, o } = this.set[this.kind], I = INFO.rocket[this.kind], L = I.h * 2, e = ss(0, 1, this.e), big = this.big, B = big ? .72 : .78, c = this.cut || e > .02, up = L * (big ? .34 : .62) * e; G.position.set(big ? 0 : -.02, B + (big ? .20 : .115) + L * .05 * e, 0); G.rotation.set(0, 0, 0);
    const cut = this.cut; o.tube.visible = !cut; o.tubecut.visible = o.fillcut.visible = cut; if (o.bomb) { o.bomb.visible = !cut; o.bombcut.visible = cut; } if (o.jihwa) o.jihwa.visible = cut || e > .3;
    const at = (n, x, y, z = 0) => o[n]?.position.set(x, y, z); at('shaft', 0, up); at('head', L * .42 * e, up); at('fin', big ? L * .28 * e : -L * .10 * e, up); at('tube', 0, 0); at('tubecut', 0, 0); at('fillcut', 0, 0); const f = this.kind === 'mid' ? L * .34 * e : L * .30 * e; at('bomb', f, 0); at('bombcut', f, 0); at('jihwa', L * .52 * e, 0); at('link', this.kind === 'san' ? L * .12 * e : f * .5, 0); at('fuse', -L * .22 * e, 0); at('bind', 0, up * .5); o.bind.visible = true; this.g.updateMatrixWorld(true); return c;
  }
  // 이름표: [locales의 이름, 자리, 화면에서 비키는 거리]
  tags() {
    const { G, o } = this.set[this.kind], I = INFO.rocket[this.kind], h = I.h, L = h * 2, w = (n, x, y, z = 0) => V(x, y, z).add(o[n].position).add(G.position).add(this.g.position), d = -I.d, r = I.tr, k = this.kind, cut = this.cut, T = [];
    T.push([k === 'dae' || k === 'san' ? 'tag.shaftLong' : 'tag.shaft', w('shaft', -h * 1.25, 0), [-40, -74]]); if (o.head) T.push(['tag.head', w('head', I.xf + .025, 0), [40, -58]]);
    T.push([cut ? 'tag.tubeCut' : 'tag.tube', w('tube', -h * .30, d + (cut ? -r * .8 : 0), r * .6), [-70, 92]]); if (cut) T.push(['tag.powder', w('fillcut', h * .15, d, r * .3), [50, 128]]);
    T.push(['tag.nozzle', w('tube', -h, d, r * .1), [-120, 44]]); T.push(['tag.fuse', w('fuse', -h * (big_(k) ? 1.42 : 1.9), d - r * (big_(k) ? .5 : 1.4)), [-64, 76]]);
    if (k === 'dae') T.push([cut ? 'tag.bombCut' : 'tag.bomb', w('bomb', h + .13, d, .03), [84, 66]], ['tag.link', w('link', h - .01, d), [30, -120]]); if (k === 'mid') T.push(['tag.smallBomb', w('bomb', h - .012, d, r * .3), [90, 70]]); if (k === 'mid' && cut) T.push(['tag.linkMid', w('link', h * .74, d), [24, -100]]);
    if (k === 'san') T.push(['tag.jihwa', w('jihwa', h - .06, d, .02), [70, 70]], ['tag.linkSan', w('link', h - .16, d), [10, -110]]); T.push(['tag.bind', w('bind', (big_(k) ? 0 : h * .78), -I.d * .4, r * .7), [30, -92]]); if (!big_(k)) T.push(['tag.fin', w('fin', I.xb + .11, .006), [-10, -60]]); return T;
  }
}
const big_ = k => k === 'dae' || k === 'san';
