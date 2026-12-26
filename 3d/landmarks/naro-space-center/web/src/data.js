import raw from './site.bin.gz?b64';
import { readPack } from '../../../../shared/stage.js';
// 땅의 높이와 지도 자료(prepare_data.py). 화면의 좌표: x 동쪽, y 위, -z 북쪽, 원점은 제2발사대 바닥
const { D: META, A } = await readPack(raw);
const sum = (n, w) => { const a = A(n), o = new Float32Array(a.length); let s = 0; for (let i = 0; i < a.length; i++) { s = i % w ? s + a[i] : a[i]; o[i] = s; } return o; };
export const D = META, ASL = META.asl, SEA = -ASL, RE = 6371000, clear = A('clear_'), sd = A('sd_'), img = n => A(n + '_');
const [NX, NY, NS, NW, NH] = META.near, [FX, FY, FS, FW, FH] = META.far, h = sum('h_', NW).map(v => v / 20), far = sum('far_', FW).map(v => v / 4);
const bil = (a, w, hh, u, v) => { const i = Math.min(w - 2, Math.max(0, Math.floor(u))), j = Math.min(hh - 2, Math.max(0, Math.floor(v))), p = Math.min(1, Math.max(0, u - i)), q = Math.min(1, Math.max(0, v - j)), k = j * w + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + w] * (1 - p) + a[k + w + 1] * p) * q; };
export const near = { X: NX, Y: NY, S: NS, W: NW, H: NH, h }, wide = { X: FX, Y: FY, S: FS, W: FW, H: FH, h: far };
export const inNear = (x, z) => x > NX && x < NX + (NW - 1) * NS && -z > NY && -z < NY + (NH - 1) * NS;
export const farTop = (x, z) => { const v = bil(far, FW, FH, (x - FX) / FS, (-z - FY) / FS); return v < .4 ? SEA - 6 : v - ASL; };
// 땅의 높이. 바다에서는 바닥
export const top = (x, z) => inNear(x, z) ? bil(h, NW, NH, (x - NX) / NS, (-z - NY) / NS) : farTop(x, z);
export const codeAt = (x, z) => inNear(x, z) ? clear[Math.round((-z - NY) / NS) * NW + Math.round((x - NX) / NS)] : 0;
// 전시관 앞마당과 주차장, 헬기장은 숲이 아닌 터로 칠한다
export const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// 우주과학관의 자리: u는 큰길을 따라 동남쪽, v는 공원(바다) 쪽. center.py의 PARK, FORE, CAR_LOT과 같은 값이다
const YA = -.6121; export const yardAt = (u, v) => [-1527 + u * Math.cos(YA) - v * Math.sin(YA), 2518 + u * Math.sin(YA) + v * Math.cos(YA)];
export const YARD = [...[[[27, 3.1], [172, 3.1], [166, 58], [141, 86], [116, 108], [60, 114], [46, 92], [27, 88]], [[43, -3.1], [122, -3.1], [123, -36], [118, -57], [109, -70], [98, -82], [87, -87], [70, -82], [51, -71], [45, -62], [40, -45], [38, -26]]].map(P => P.map(q => yardAt(...q))), [[-1465, 2606], [-1518, 2554], [-1532, 2531], [-1524, 2524], [-1511, 2520], [-1504, 2529], [-1488, 2531], [-1443, 2598], [-1453, 2596]]];
export const inYard = (x, z) => x < -1330 && x > -1560 && YARD.some(P => inPoly(P, x, -z));
export const onPlat = (x, z) => inPoly(META.plat, x, -z);
{ const P = META.line.filter(l => /parking|helipad/.test(l[0])).map(l => l[1]); for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const x = NX + i * NS, y = NY + j * NS, k = j * NW + i; if (clear[k]) continue; if (inYard(x, -y) || y > 1580 && P.some(q => inPoly(q, x, y))) clear[k] = 1; } }
