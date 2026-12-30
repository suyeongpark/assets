import * as THREE from 'three';
import { std, folkStd, U, P } from './look.js';
import { S } from './day.js';
import { M, floorAt, front, facing, soil } from './site.js';
import { L as lampStd } from './city.js';
import { People } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { rng } from '../../../../shared/noise.js';
import { giveWay } from '../../../../shared/character/index.js';
// 사람과 새와 차. 관람이 열려 있던 때의 한가로운 하루를 그렸다
const Y = p => [p[0], p[2], -p[1]], pt = M.path, cat = (...L) => { const r = []; for (const l of L) for (const p of l) if (!r.length || Math.hypot(p[0] - r.at(-1)[0], p[1] - r.at(-1)[1]) > .6) r.push(p); return r; }, rev = L => [...L].reverse();
const at = (x, y) => [x, y, soil(x, y)];
// ── 경내 한 바퀴: 도막마다 걷는 길과, 지점에서 나오는 설명 [길의 비율, 이름, 글]
const g0 = pt.gate.findIndex(p => p[1] > -318);
export const TOUR = [
  { path: cat(pt.gate.slice(g0), pt.loope, [front('main', 0, 41, -1.5), front('main', 0, 33.4, -1.5), front('main', 0, 31.5, -1.5), front('main', 0, 28.2), front('main', 0, 21), front('main', 0, 14), front('main', 0, 9)]), notes: [[.02, '정문', '반송이 줄지어 선 길을 따라 본관으로 올라간다'], [.36, '대정원', '본관 앞의 넓은 잔디밭. 가운데가 조금 솟아 있다'], [.62, '본관', '1991년에 지은 팔작지붕 건물. 뒤로 북악산이 솟아 있다'], [.80, '청기와', '유약을 발라 구운 푸른 기와. 빛에 따라 빛깔이 달라진다'], [.93, '중앙홀', '붉은 양탄자를 깐 큰 계단이 2층으로 이어진다']] },
  { path: cat([front('main', 0, 9), front('main', 0, 1), front('main', 0, -7.8, 3.3), front('main', 0, -9.5, 3.3), front('main', 5, -9.6, 3.3), front('main', 7.2, -8.6, 3.3), front('main', 7.2, -7.2, 3.5), front('main', 7.2, 1.2, 6.42), front('main', 5, 5, 6.42), front('main', 0, 7.4, 6.42)]), slow: .5, notes: [[.05, '큰 계단', '층계참에서 양쪽으로 갈라져 2층 홀로 오른다'], [.78, '2층 홀', '앞쪽 꽃살 창으로 대정원과 시내가 내다보인다']] },
  { path: cat([at(58, -90)], [pt.soj[0]], pt.soj.slice(1, 28), pt.sug, pt.nok1.slice(0, 26)), notes: [[.03, '소정원', '못과 오솔길이 있는 작은 정원'], [.42, '수궁터', '옛 집터를 빈 뜰로 남겨 두었다'], [.72, '녹지원 가는 길', '개울을 끼고 숲길을 내려간다']] },
  { path: cat([at(190, -176), at(203, -186), at(222, -184), at(243, -176), at(246, -160), at(238, -146), at(226, -141)], [[206, -127.5, 10.9]], pt.sang2.slice(12), [[262.5, -133, soil(262.5, -133)], front('scj', 1.4, 17), front('scj', 1.4, 9.4)]), notes: [[.02, '녹지원', '한가운데의 큰 반송을 비롯해 나무 백스무 종 남짓이 자란다'], [.74, '상춘재', '1983년에 지은 전통 한옥']] },
  { path: cat(pt.east.slice(-26), pt.chim, [front('crg', -1.2, 7.4)]), notes: [[.05, '언덕길', '숲 사이로 침류각에 오른다'], [.62, '침류각', '1900년대 초에 지은 것으로 보이는 한옥. 서울시 유형문화유산']] },
  { path: cat(pt.chun), notes: [[.05, '춘추관', '맞배지붕에 토기와를 얹은 건물. 앞에 큰 북을 두었다'], [.92, '한 바퀴 끝', '춘추관 앞길로 나선다']] }
];
export function life(scene, sun, city, keepOff) {
  const r = rng(21), folk = [], K = ['man', 'woman', 'dress', 'man', 'woman', 'child', 'traveler', 'hanbokF', 'woman', 'man', 'hiker', 'hanbokM'], pathOf = (L, a, b) => L.slice(a, b).map(Y); let n = 0;
  const lines = [[cat(pt.gate.slice(g0), pt.loope), 9, 2.4], [cat(rev(pt.loopw), []), 5, 2.2], [pt.soj, 7, 1.8], [pt.so1, 4, .5], [pt.nok1, 4, .5], [pt.sang2.slice(0, 1).concat(pt.sang2.slice(11)), 2, .5], [cat(pt.sug), 3, 1.4], [pt.east.slice(0, 60), 5, 2], [pt.yrd, 4, 2], [pt.chun, 4, 2], [pt.nok2.slice(4), 2, .5]];
  for (const [L, c, w] of lines) for (let i = 0; i < c; i++) { const len = L.length, a = Math.floor(r() * Math.max(1, len - 22)), b = Math.min(len, a + 20 + Math.floor(r() * 26)), p = pathOf(L, a, b); if (p.length < 5) continue; if (r() < .5) p.reverse(); const kind = K[n++ % K.length], off = (r() - .5) * 2 * w, s = r() * 40, sp = .7 + r() * .35; folk.push({ kind, path: p, off, speed: sp, s, tag: 'day' }); if (r() < .45) folk.push({ kind: K[(n * 5 + 3) % K.length], path: p, off: off + .75, speed: sp, s: s + .2, tag: 'day' }); }
  for (const rd of city.S.walks({ from: 1.6 })) for (let i = 0; i < 9; i++) folk.push({ kind: K[n++ % K.length], path: rd, off: (r() - .5) * 1.4, speed: .9 + r() * .4, s: r() * 700, tag: 'day' });
  const put = (kind, x, y, face, act = 'stand', z, tag = 'day', o = {}) => folk.push({ kind, at: [x, z ?? soil(x, y), -y], face, act, tag, ...o }), q = (k, id, u, v, z, act, tag, d = 0, o) => { const [x, y, h] = front(id, u, v, z); put(k, x, y, facing(id) + d, act, h, tag, o); }, toMain = facing('main') + Math.PI;
  // 본관 앞: 사진 찍고 올려다보는 사람들
  for (const [k, u, v, a, d] of [['man', -5, 44, 'photo', 0], ['woman', 6, 41, 'look', 0], ['child', 6.9, 41.2, 'look', .1], ['hanbokF', -9, 38, 'stand', Math.PI], ['hanbokM', -10, 38.2, 'stand', Math.PI], ['woman', -8.4, 45.5, 'photo', 0], ['traveler', 12, 36, 'look', .2], ['man', 1.6, 35, 'photo', .1], ['dress', 18, 37, 'stand', 2.4], ['woman', 18.9, 37.8, 'talk', -.8]]) q(k, 'main', u, v, -1.5, a, 'day', d + Math.PI);
  // 대정원 남쪽, 녹지원, 상춘재, 소정원, 영빈관, 춘추관
  for (const [k, x, y, f, a] of [['man', 24, -157, 1.5, 'photo'], ['woman', 27.5, -158, 1.6, 'look'], ['woman', 206, -186, .6, 'photo'], ['man', 214, -188.5, 1.2, 'look'], ['child', 215, -188.2, 1.2, 'look'], ['dress', 240, -178, 2.4, 'photo'], ['woman', 198, -168, .1, 'look'], ['man', 236.5, -143.5, -2, 'talk'], ['woman', 235.4, -144, 1.1, 'talk'], ['woman', 266, -120, 2, 'look'], ['man', 86, -119, 0, 'stand'], ['woman', 87.4, -128, .2, 'photo'], ['hiker', 160, -60, -1, 'look'], ['woman', -92, -262, 1.3, 'photo'], ['man', -88, -255, 1.4, 'look'], ['traveler', -96, -258, 4.2, 'stand'], ['man', 372, -309, 1.6, 'photo'], ['woman', 380, -310.5, 1.7, 'stand'], ['hiker', 184, 194, .4, 'greet'], ['woman', 229, 183, .3, 'look'], ['man', -146, -331, -1.6, 'photo'], ['dress', -136, -333, -1.4, 'look'], ['child', -135.2, -333.4, -1.4, 'look']]) put(k, x, y, f, a);
  // 긴 의자에 앉은 사람
  // 본관 홀
  for (const [k, u, v, z, a, d] of [['woman', 4.2, 1.8, .02, 'photo', -.6], ['man', -3, 7.6, .02, 'look', .2], ['hanbokF', 5.2, 4.4, .02, 'stand', 2.6], ['child', 6, 4.1, .02, 'look', 1.8], ['man', -5.6, 9.6, .02, 'talk', -1.2], ['woman', -4.7, 9.9, .02, 'talk', 1.9], ['woman', -1.1, -9.8, 3.32, 'look', 0], ['man', 1.6, -9.0, 3.32, 'photo', .1], ['traveler', 3.4, 9.6, 6.42, 'look', Math.PI], ['woman', -2.6, 9.9, 6.42, 'photo', Math.PI], ['man', -11.4, -2, 6.42, 'stand', -1.2], ['woman', 11.4, 3, 6.42, 'look', 1.4], ['dress', 7.2, 8.4, 6.42, 'stand', 2.8]]) q(k, 'in_main', u, v, z, a, 'in0', d + Math.PI);
  { const st = [[-.9, 5], [-1.1, .6], [-1.1, -7.7], [-1.1, -9.3]].map(([u, v]) => { const [x, y, z] = front('in_main', u, v, v < -7.5 ? 3.32 : .02); return [x, z, -y]; }); folk.push({ kind: 'woman', path: st, speed: .55, s: 2, off: 0, tag: 'in0' }, { kind: 'man', path: [...st].reverse(), speed: .6, s: 5, off: 1.5, tag: 'in0' }); }
  for (const [k, u, v, d] of [['man', -3, 3.2, 2], ['woman', -2.1, 3.6, -1.2], ['dress', 6.6, -3.2, .6], ['woman', -6.4, -2.4, 0], ['man', 1.2, -9.6, 2.4]]) q(k, 'in_ybg', u, v, .02, 'look', 'in1', d);
  const people = new People(scene, folkStd, folk, { near: 18, far: 260, cast: false });
  // 까치와 참새: 대정원과 녹지원의 잔디밭
  const birds = [...around('magpie', 9, Y(at(16, -100)), 24, { keep: (x, z) => keepOff(x, z) }), ...around('magpie', 6, Y(at(214, -172)), 15, { keep: (x, z) => keepOff(x, z) }, 4), ...around('sparrow', 10, Y(at(165, -72)), 12, { keep: (x, z) => keepOff(x, z) }, 5), { kind: 'magpie', act: 'fly', at: [40, 34, 80], r: 34, speed: 6 }, { kind: 'magpie', act: 'fly', at: [60, 38, 96], r: 40, speed: 6.4 }, { kind: 'heron', act: 'stand', at: [101 + 9, M.pond.z - M.z0 - .12, 124 + 3.2], face: 2.2, shy: 5 }];
  const A = new Animals(scene, (a, b) => std(a, { ...b, snow: false, wet: 1 }), birds, { ground: (x, z) => soil(x, -z) });
  const C = new Cars(scene, (a, b) => lampStd(a, { ...b, snow: false, wet: 1 }), traffic(city.S.roads, { gap: 62, mix: { sedan: 6, suv: 4, hatch: 2, van: 1, taxi: 2, bus: .5, minitruck: .8 } }), { ground: (x, z) => soil(x, -z) + .03, sun });
  return { people, A, cars: C, folk, update(dt, camera, inside, near, hour, cat = null) {      // cat: 돌아다니는 고양이의 자리나 null. 사람은 앞에서 멈추고, 까치와 참새는 다가가면 날아간다
    let i = 0; const late = S.night > .5; for (const o of folk) { i++; o.hide = o.tag === 'in0' ? near !== 0 : o.tag === 'in1' ? near !== 1 : inside === 1 ? true : late ? i % 7 !== 0 : S.lamp > .7 ? i % 3 !== 0 : false; }
    people.update(dt, camera.position); giveWay(people.list, cat, 1.3, dt); C.lamp = S.lamp; C.share = flow(hour); if (inside < 0) { C.update(dt, camera); A.update(dt, camera.position, cat ? [...people.list, { at: [cat.x, cat.y, cat.z] }] : people.list); }
  } };
}
