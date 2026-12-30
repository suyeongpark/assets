import { AU } from './astro.js';
// 천체의 표. r: 적도 반지름[km], ax: 세 축의 비율(본초 자오선, 동경 90도, 북극), c: 멀리서 점으로 보일 때의 빛깔, far: 평균 거리. 하루(해가 다시 같은 자리에 오기까지)와 공전, 설명은 locales의 day, year, note에 있다
//   kind: rock(굳은 표면), gas(구름), earth, sun   k: 겉모습 번호(skin.js)   res: 가까이서 볼 때 굽는 겉모습의 크기   atm: 대기 [빛깔별 두께, 높이 척도, 뿌연 정도]
const B = (n, ko, r, kind, k, o) => ({ n, ko, r, kind, k, ax: [1, 1, 1], res: 1024, ...o });
export const BODIES = [
  B('sun', '태양', 695700, 'sun', 0, { c: [1, .86, .62] }),
  B('mercury', '수성', 2440.5, 'rock', 0, { c: [.62, .57, .52], far: .387 }),
  B('venus', '금성', 6051.8, 'gas', 4, { c: [1, .93, .76], far: .723, atm: [.10, .16, .30, .004, .25] }),
  B('earth', '지구', 6378.1, 'earth', 0, { c: [.45, .62, 1], ax: [1, 1, .99665], far: 1, atm: [.040, .100, .245, .0034, .035] }),
  B('mars', '화성', 3396.2, 'rock', 2, { c: [1, .55, .32], ax: [1, 1, .9941], far: 1.524, atm: [.030, .024, .020, .004, .02] }),
  B('jupiter', '목성', 71492, 'gas', 0, { c: [1, .85, .68], ax: [1, 1, .93513], far: 5.203 }),
  B('saturn', '토성', 60268, 'gas', 1, { c: [1, .88, .62], ax: [1, 1, .90204], far: 9.537, ring: [1.11, 2.35] }),
  B('uranus', '천왕성', 25559, 'gas', 2, { c: [.66, .92, .96], ax: [1, 1, .97707], far: 19.19, ring: [1.6, 2.02] }),
  B('neptune', '해왕성', 24764, 'gas', 3, { c: [.45, .66, 1], ax: [1, 1, .98292], far: 30.07 }),
  B('pluto', '명왕성', 1188.3, 'rock', 20, { c: [.92, .78, .62], far: 39.5, atm: [.006, .010, .022, .010, .0] }),
  B('ceres', '세레스', 482, 'rock', 22, { c: [.55, .53, .5], ax: [1, .998, .925], res: 512, far: 2.77 }),
  B('vesta', '베스타', 286, 'rock', 23, { c: [.72, .68, .6], ax: [1, .973, .780], res: 512, far: 2.36 }),
  B('haumea', '하우메아', 1050, 'rock', 24, { c: [.95, .94, .92], ax: [1, .73, .489], res: 512, far: 43.1 }),
  B('makemake', '마케마케', 715, 'rock', 25, { c: [.95, .76, .62], res: 512, far: 45.6 }),
  B('eris', '에리스', 1163, 'rock', 26, { c: [.96, .96, .95], res: 512, far: 67.9 }),
  B('moon', '달', 1737.4, 'rock', 1, { c: [.72, .70, .67], of: 'earth', far: 384400 }),
  B('io', '이오', 1821.6, 'rock', 3, { c: [1, .88, .45], of: 'jupiter', far: 421800 }),
  B('europa', '유로파', 1560.8, 'rock', 4, { c: [.93, .86, .74], of: 'jupiter', far: 671100 }),
  B('ganymede', '가니메데', 2634.1, 'rock', 5, { c: [.68, .62, .55], of: 'jupiter', far: 1070400 }),
  B('callisto', '칼리스토', 2410.3, 'rock', 6, { c: [.48, .43, .38], of: 'jupiter', far: 1882700 }),
  B('mimas', '미마스', 198.2, 'rock', 7, { c: [.85, .85, .85], res: 512, of: 'saturn', far: 185540 }),
  B('enceladus', '엔켈라두스', 252.1, 'rock', 8, { c: [1, 1, 1], res: 512, of: 'saturn', far: 238040 }),
  B('tethys', '테티스', 531, 'rock', 9, { c: [.93, .93, .92], res: 512, of: 'saturn', far: 294670 }),
  B('dione', '디오네', 561.4, 'rock', 10, { c: [.88, .88, .87], res: 512, of: 'saturn', far: 377420 }),
  B('rhea', '레아', 763.5, 'rock', 11, { c: [.86, .85, .83], res: 512, of: 'saturn', far: 527070 }),
  B('titan', '타이탄', 2574.7, 'gas', 5, { c: [1, .72, .32], res: 512, of: 'saturn', far: 1221870, atm: [.10, .15, .26, .012, .10] }),
  B('iapetus', '이아페투스', 734.3, 'rock', 12, { c: [.6, .56, .5], res: 512, of: 'saturn', far: 3560840 }),
  B('miranda', '미란다', 235.8, 'rock', 13, { c: [.72, .72, .72], res: 512, of: 'uranus', far: 129900 }),
  B('ariel', '아리엘', 578.9, 'rock', 14, { c: [.75, .74, .72], res: 512, of: 'uranus', far: 190900 }),
  B('umbriel', '움브리엘', 584.7, 'rock', 15, { c: [.42, .42, .42], res: 512, of: 'uranus', far: 266000 }),
  B('titania', '티타니아', 788.9, 'rock', 16, { c: [.62, .59, .56], res: 512, of: 'uranus', far: 436300 }),
  B('oberon', '오베론', 761.4, 'rock', 17, { c: [.56, .51, .47], res: 512, of: 'uranus', far: 583500 }),
  B('triton', '트리톤', 1353.4, 'rock', 18, { c: [.95, .84, .8], of: 'neptune', far: 354760, atm: [.004, .006, .012, .008, .0] }),
  B('charon', '카론', 606, 'rock', 21, { c: [.66, .62, .58], res: 512, of: 'pluto', far: 19596 })
];
export const byName = Object.fromEntries(BODIES.map((b, i) => [b.n, (b.i = i, b)]));
for (const b of BODIES) { b.parent = b.of ? byName[b.of] : null; b.moons = BODIES.filter(m => m.of === b.n); }

// ── 배치. s: 0 보기 좋게, 1 실제 비율. 그 사이는 자릿수가 고르게 바뀐다
//   크기: 지구는 그대로 두고, 지구보다 큰 천체는 지구 반지름과의 비율의 제곱근, 작은 천체는 0.85제곱. 태양은 가까운 행성의 하늘을 다 가리므로 절반으로 더 줄인다
//   태양과의 거리: 지구 반지름의 32배 x AU의 0.56제곱. 이웃한 행성의 위성 무리가 서로 닿지 않는 값이다
const RE = 6371, GAP = 1.5, mixLog = (a, b, s) => Math.exp(Math.log(a) * (1 - s) + Math.log(b) * s);
export const SCALE = 32, POWER = .56, small = r => RE * (r < RE ? (r / RE) ** .85 : Math.sqrt(r / RE) * (r > 5e5 ? .5 : 1));
export const sizeOf = (r, s) => mixLog(small(r), r, s);
export const spread = (r, s) => mixLog(SCALE * RE * (r / AU) ** POWER, r, s);
// 위성의 거리: 고리의 끝(고리가 없으면 겉에서 반지름의 5분의 1만큼 띄운 곳)에서 시작해 안쪽부터 차례로 쌓는다. 이웃한 두 천체의 겉 사이에 두 반지름을 더한 것의 1.5배가 넘는 틈을 둔다.
//   실제 거리의 비율이 클수록 틈을 더 벌린다(비율의 0.2제곱). 그래서 어떤 날짜에도 서로 닿지 않는다
for (const p of BODIES) { let at = small(p.r) * (p.ring?.[1] ?? 1.2), far = p.r * (p.ring?.[1] ?? 1), size = 0; for (const b of p.moons.sort((a, b) => a.far - b.far)) { const k = small(b.r); b.at = at += size + k + GAP * (size + k) * (b.far / far) ** .2; far = b.far; size = k; } }
// r: 지금의 실제 거리. 달만 거리가 달라진다
export const moonDist = (b, r, s) => mixLog(b.at * (r / b.far) ** .35, r, s);
