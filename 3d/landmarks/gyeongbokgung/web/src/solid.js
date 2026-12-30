import { LAWN, inPoly, base } from './land.js';
import { wet } from './walk.js';
// 고양이가 다닐 곳과 부딪힐 것(화면 좌표). 카메라가 걷는 바닥과 막힌 곳은 walk.js에 있다
export const AREA = [-320, 270, -880, 70], LIMIT = [-318, 262, -858, 62];
// 시점마다 켤 때 서는 자리 [x, 위, z, 바라보는 방향]
const START = {
  '광화문': [-9, .5, 16, 1.9],
  '처마 아래': [-9, .5, 16, 1.9],
  '경회루': [-68.5, .5, -419.5, 3.1],
  '경회루 2층': [-93.7, 6.4, -418, 1.57],
  '근정전 안': [1.6, 3.1, -284.5, 1.57],
  '향원정': [-7.4, .5, -756, -1.3],
  '민속박물관': [158, .5, -551, 1.57]
};
export const startAt = view => { const [x, y, z, yaw] = START[view] ?? [2.6, .5, -243, 1.72]; return { at: [x, y, z], yaw }; };
// 멀리서 켜면 흥례문을 바라보며, 앞에 사람이 없는 데서 시작한다. near: 그 둘레의 사람
export const homeAt = near => ({ at: ([[-14, -62], [-17, -65], [-11, -60]].find(([x, z]) => !near(x + 1, z - 4, 4).length) ?? [-14, -62]).toSpliced(1, 0, .1), yaw: 1.3, op: -.25 });
export const climb = (x, y, z, n) => !(Math.abs(x + n.x * .3) < 15.1 && Math.abs(z + n.z * .3 + 291.5) < 10.3 && y > 2 && y < 12) && !(Math.abs(z - 21) < 5 && Math.abs(Math.abs(x) - 24) < 5);      // 근정전 안의 어좌와 기둥, 해태는 타지 않는다
export const ban = (x, z, y) => wet(x, -z, y) || !(inPoly(LAWN, x, -z) && z < 9 || Math.abs(x) < 34 && z > 0 && z < 62);
export const floor = (x, z) => wet(x, -z, 0) ? -3 : base(x, z);      // 물은 바닥이 없는 것으로 본다
// 나무줄기와 사람은 둥근 기둥으로 부딪힌다 [x, y, z, 옆 반지름, 위아래 반지름]. woods: 나무 무리   near: 둘레의 사람
export const rounds = (woods, near) => {
  const trunks = []; for (const w of woods) for (let i = 0; i < w.n * 4; i += 4) if (w.X[i + 3] > 2.5) trunks.push([w.X[i], w.X[i + 1] + 1, w.X[i + 2], .10 + w.X[i + 3] * .016, 2.2]);
  return (x, z, r) => [...trunks.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r), ...near(x, z, 6).map(([a, y, b]) => [a, y + .8, b, .22, 1.1])];
};
