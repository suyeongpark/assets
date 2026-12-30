import { noise, fbm } from '../../../../shared/noise.js';
import { Trees } from '../../../../shared/trees.js';
import { RINGF, std } from './look.js';
import { GY, inPoly } from './land.js';
import { HYANG } from './walk.js';
import { EYEPOINT } from './garden.js';
// 나무: 모양은 공용 모듈을 쓰고, 여기서는 자리와 종류만 정한다. 전각과 마당, 길을 비켜 심는다
// plan: 모델에 담긴 배치도   trees: 담 밖 가로수의 자리   R: 난수
// 돌려주는 것은 나무 세 무리 [경회루 연못에 비치는 것, 나머지, 향원지에 비치는 것]
export function buildPlants({ scene, sun, plan, trees, R }) {
  const near = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]];
  const halls = plan.halls.map(([x, y, w, d, a]) => {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    return (X, Y) => { const u = (X - x) * c + (Y - y) * s, v = (Y - y) * c - (X - x) * s; return Math.abs(u) < w / 2 + 2.5 && Math.abs(v) < d / 2 + 2.5; };
  });
  const ok = (x, z) => { const y = -z; return !(y < 26 && x > 60 || y < 14) && near.every(([a, b]) => inPoly(plan.lawn, x + a, y + b) && !plan.keep.some(q => inPoly(q, x + a, y + b))) && !halls.some(f => f(x, y)); };
  const L = [], cell = new Map();
  const add = (kind, x, z, h, gap = 0) => {
    const a = Math.floor(x / 6), b = Math.floor(z / 6);
    if (gap) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [X, Z] of cell.get((a + i) + ',' + (b + j)) ?? []) if (Math.hypot(X - x, Z - z) < gap) return;
    const k = a + ',' + b; if (!cell.has(k)) cell.set(k, []); cell.get(k).push([x, z]);
    L.push({ kind, at: [x, GY(x, z), z], h, ...(kind === 'pine' && { tint: [.80, .84, .82] }) });
  };
  const pick = (M, r) => { for (const [k, w] of M) if ((r -= w) < 0) return k; return M[0][0]; };
  const TALL = { pine: 11, zelkova: 12.5, oak: 11, ginkgo: 13, maple: 6.5, cherry: 6.8, willow: 9.5 };
  [[-152.5, -400], [-149, -404.5], [-152, -408], [-153, -425], [-149.5, -429.5], [-152.3, -434]].forEach(([x, z], i) => add('pine', x, z, 8 + i % 3 * .9));      // 연못 섬의 소나무
  for (let i = 0; i < 17; i++) add(i % 5 === 3 ? 'zelkova' : 'willow', -196 + i * 8.2, -484 - R() * 3, 8.5 + R() * 2.5, 5);      // 연못 북쪽의 버드나무
  for (let i = 0; i < 9; i++) { const x = -198.5 - R() * 3, z = -372 - i * 12.5; if (ok(x, z)) add(i % 3 ? 'willow' : 'cherry', x, z, 7 + R() * 2.5, 5); }
  // 궁 안의 솔숲과 활엽수. 종류는 무리를 지어 바뀐다
  for (let i = 0; i < 2600; i++) {
    const x = -300 + R() * 555, z = -10 - R() * 840;
    if (!ok(x, z) || Math.hypot(x - EYEPOINT[0], z + EYEPOINT[1]) < 26 || fbm(x * .013 + 5, z * .013, 3) < (z > -480 ? .43 : .40)) continue;
    const q = noise(x * .02 + 40, z * .02 + 9), k = pick(q > .5 ? [['pine', .82], ['oak', .10], ['maple', .08]] : [['zelkova', .34], ['oak', .26], ['maple', .14], ['pine', .12], ['cherry', .08], ['ginkgo', .06]], R());
    add(k, x, z, TALL[k] * (.78 + .42 * R()), k === 'maple' || k === 'cherry' ? 3.6 : 4.6);
  }
  // 향원지 물가의 관목과 철쭉. 향원정을 바라보는 자리와 다리 앞은 비운다
  for (let i = 0; i < 900; i++) {
    const x = -62 + R() * 102, y = 658 + R() * 102, near = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    if (near.some(([a, b]) => inPoly(HYANG, x + a, y + b)) || ![[6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b]) => inPoly(HYANG, x + a, y + b)) || plan.keep.some(q => inPoly(q, x, y)) || Math.hypot(x + 3, y - 749) < 5 || Math.hypot(x - EYEPOINT[0], y - EYEPOINT[1]) < 7.5 || noise(x * .13 + 9, y * .13) < .46 || halls.some(f => f(x, y))) continue;
    add(R() < .6 ? 'shrub' : 'azalea', x, -y, .7 + R() * .6, 1.3);
  }
  // 가로수. 큰길은 은행나무, 다른 길은 길토막마다 은행나무, 느티나무, 버즘나무(넓은 잎 나무로 대신)가 바뀐다
  for (const [x, z] of trees) {
    const q = noise(x * .009 + 3, z * .009 + 70), k = Math.abs(x) < 75 && z > -5 || Math.abs(z - 40) < 45 ? 'ginkgo' : q < .42 ? 'zelkova' : q < .56 ? 'ginkgo' : 'oak';
    add(k, x, z, 7 + R() * 3.2);
  }
  // 연못에 비치는 나무와 나머지를 나눈다. 밤에는 궁 안의 나무 밑동이 조명을 받는다
  const lit = (o, p) => std({ ...o, envMapIntensity: .7 }, { ...p, pars: RINGF, emit: 'vec2 pd=abs(vW.xz-vec2(-151.,-415.)); totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*(upl(vW,normalize(vN0))*1.2+1.5*step(pd.x,12.)*step(pd.y,30.)*exp(-vW.y*.16)+.25*exp(-max(vW.y,0.)*.3)*step(-470.,vW.z)*step(vW.z,60.)+.035*exp(-max(vW.y,0.)*.12));' });
  const by = t => Math.abs(t.at[0] + 127) < 85 && Math.abs(t.at[2] + 440) < 75, by2 = t => Math.hypot(t.at[0] + 11, t.at[2] + 712) < 78;
  const woods = [new Trees(scene, lit, L.filter(by), { sun, shade: 400 }),
    new Trees(scene, lit, L.filter(t => !by(t) && !by2(t)), { sun, shade: 800, detail: .65 }), new Trees(scene, lit, L.filter(by2), { sun, shade: 400 })];
  for (const i of [1, 2]) woods[i].root.traverse(m => m.layers.set(1)); woods[2].root.traverse(m => m.layers.enable(3)); return woods;
}
