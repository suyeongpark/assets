import * as THREE from 'three';
import { INFO, part, mesh, has } from './model.js';
import { ss } from './flight.js';
// 분해해서 보기와 단면. 긴 상 위에 한 가지를 띄워 놓고 부분을 앞뒤와 위아래로 벌린다
export const LAB = [-5.2, 0, 6.6], NAMES = { so: '소신기전', mid: '중신기전', dae: '대신기전', san: '산화신기전' };
export const SPEC = {
  so: { len: '3척 3촌', m: 1.011, tube: '4촌 7분(14.4cm)', bomb: '없음', far: '100~150m' }, mid: { len: '4척 5촌', m: 1.379, tube: '6촌 4분(19.6cm)', bomb: '소발화통(약통 앞 끝 속)', far: '150~250m' },
  dae: { len: '17척', m: 5.21, tube: '2척 2촌 2분 5리(68.2cm)', bomb: '대신기전 발화통(22.4cm)', far: '1km 이상(추정)' }, san: { len: '17척', m: 5.21, tube: '2척 2촌 2분 5리(68.2cm)', bomb: '지화와 발화 묶음', far: '500~600m(시험)' } };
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
  // 이름표: [글, 자리, 화면에서 비키는 거리]
  tags() {
    const { G, o } = this.set[this.kind], I = INFO.rocket[this.kind], h = I.h, L = h * 2, w = (n, x, y, z = 0) => V(x, y, z).add(o[n].position).add(G.position).add(this.g.position), d = -I.d, r = I.tr, k = this.kind, cut = this.cut, T = [];
    T.push([k === 'dae' || k === 'san' ? '화살대: 긴 대나무. 똑바로 날게 하는 안정막대' : '화살대: 대나무. 똑바로 날게 잡아 준다', w('shaft', -h * 1.25, 0), [-40, -74]]); if (o.head) T.push(['쇠촉', w('head', I.xf + .025, 0), [40, -58]]);
    T.push([cut ? '약통: 종이를 여러 겹 말아 만든 통' : '약통: 종이를 말아 만든 통', w('tube', -h * .30, d + (cut ? -r * .8 : 0), r * .6), [-70, 92]]); if (cut) T.push(['화약: 타면서 뒤로 가스를 뿜어 화살을 민다', w('fillcut', h * .15, d, r * .3), [50, 128]]);
    T.push(['분사구멍: 가스가 나가는 곳', w('tube', -h, d, r * .1), [-120, 44]]); T.push(['뒤쪽 심지: 불을 약통으로 옮긴다', w('fuse', -h * (big_(k) ? 1.42 : 1.9), d - r * (big_(k) ? .5 : 1.4)), [-64, 76]]);
    if (k === 'dae') T.push([cut ? '발화통: 끝에 가서 터지는 종이통' : '발화통', w('bomb', h + .13, d, .03), [84, 66]], ['약통과 발화통을 잇는 심지', w('link', h - .01, d), [30, -120]]); if (k === 'mid') T.push(['소발화통: 다 날아가서 터진다', w('bomb', h - .012, d, r * .3), [90, 70]]); if (k === 'mid' && cut) T.push(['약통이 다 타면 앞으로 불을 옮기는 심지', w('link', h * .74, d), [24, -100]]);
    if (k === 'san') T.push(['지화와 발화 묶음: 튀어나가 불을 흩는다', w('jihwa', h - .06, d, .02), [70, 70]], ['지화에 불을 옮기는 심지', w('link', h - .16, d), [10, -110]]); T.push(['약통을 화살대에 묶은 끈', w('bind', (big_(k) ? 0 : h * .78), -I.d * .4, r * .7), [30, -92]]); if (!big_(k)) T.push(['깃: 새털 세 갈래', w('fin', I.xb + .11, .006), [-10, -60]]); return T;
  }
}
const big_ = k => k === 'dae' || k === 'san';
