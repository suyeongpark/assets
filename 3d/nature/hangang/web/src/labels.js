import * as THREE from 'three';
import G from './geo.json';
import { say } from '../../../../shared/locale.js';
// 이름표: 가까운 것부터 자리를 잡고, 이미 놓인 이름표와 겹치면 숨긴다
const MARK = { '롯데월드타워': 5.9, '63빌딩': 2.8, 'N서울타워': 2.7, '국회의사당': .95, '경복궁': .6 }, PLACE = [['밤섬', -51.6, -1.6, .35], ['선유도', -75.8, 3.8, .35], ['노들섬', -23.3, -24.7, .35], ['서래섬', 4.2, -35.4, .3], ['세빛섬', 9.2, -31.2, .3], ['하늘공원', -88.4, 31.0, 1.7], ['북한산', -4.5, 131.5, 13.2], ['관악산', -18.4, -105, 9.6], ['아차산', 105, 34, 5.0], ['남산', 2.8, 12.4, 0]];
export class Labels {
  constructor(box, bridges, pick) {
    this.on = true; this.L = []; const add = (n, x, y, z, m, k) => { const e = document.createElement('button'); e.tabIndex = -1; say(e, (k ? 'bridge.' : 'place.') + n); if (m) e.className = 'm'; if (k) e.onclick = () => pick(n); box.append(e); this.L.push({ e, n, v: new THREE.Vector3(x, z, -y), m, on: false, w: 0, s: new THREE.Vector3() }); };
    for (const n in MARK) { const p = G.marks[n]; add(n, p[0], p[1], p[2] + MARK[n], 1); } for (const b of bridges) add(b.n, b.x, b.y, b.z + (/올림픽|월드컵/.test(b.n) ? .95 : /고덕/.test(b.n) ? 1.55 : /방화|서강|구리암사/.test(b.n) ? .6 : .22), 0, 1); for (const [n, x, y, z] of PLACE) if (z) add(n, x, y, z, 1);
    addEventListener('lang', () => { for (const l of this.L) l.w = 0; });      // 글의 폭을 다시 잰다
  }
  layout(cam, V, bottom, bird) {      // bird: 새가 되어 나는 동안. 멀리 있는 몇 개만, 몸이 있는 화면 가운데를 비우고 보인다
    const W = innerWidth, H = innerHeight, put = [], small = W < 640, lim = bird ? 60 : cam.position.y > 60 ? 900 : V.fly ? 42 : 34 + cam.position.y * 5; for (const l of this.L) { l.w ||= l.e.offsetWidth; l.d = l.v.distanceTo(cam.position); }
    const q = [...this.L].sort((a, b) => a.d * (a.m ? .55 : 1) - b.d * (b.m ? .55 : 1)), ko = LOCALE.lang === 'ko', x0 = small ? 0 : ko ? 210 : 290, y0 = ko ? 130 : bird ? 232 : 146, cw = ko ? () => 420 : l => 530 + l.w / 2;      // 영어는 시계 아래 글과 출처 글이 길어 더 비운다
    for (const l of q) { l.s.copy(l.v).project(cam); const x = (l.s.x + 1) * W / 2, y = (1 - l.s.y) * H / 2 - 32; let ok = this.on && l.s.z < 1 && l.d < lim * (l.m ? 1.8 : 1) && x > l.w / 2 + 6 && x < W - l.w / 2 - 6 && y > 8 && y < bottom - 26 && !(x - l.w / 2 < x0 && y < 170) && !(small && y < y0) && !(x > W - cw(l) && y < 48); const p = 7; if (ok) for (const r of put) if (Math.abs(r[0] - x) < (r[2] + l.w) / 2 + p && Math.abs(r[1] - y) < 30) { ok = false; break; } if (ok) put.push([x, y, l.w]); if (ok && bird && (put.length > 5 || l.d < 3 || Math.abs(x - W / 2) < l.w / 2 + W * .13 && y > H * .3)) { ok = false; put.pop(); } if (ok !== l.on) { l.on = ok; l.e.classList.toggle('on', ok); } }
  }
  place(cam) { const W = innerWidth, H = innerHeight; for (const l of this.L) if (l.on) { l.s.copy(l.v).project(cam); l.e.style.transform = `translate(${((l.s.x + 1) * W / 2 - l.w / 2).toFixed(1)}px,${((1 - l.s.y) * H / 2 - 32).toFixed(1)}px)`; } }
}
