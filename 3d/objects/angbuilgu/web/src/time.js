import * as THREE from 'three';
import { makeDay, KEYS } from '../../../../shared/day.js';
import { sunDir, RAD, DIALS } from './shape.js';
// 해의 자리와 옛 시각, 절기. 시각은 한국 표준시(동경 135도), 자리는 혜정교가 있던 종로
export const SEOUL = { lat: 37.571, lon: 126.982 }, YEAR = new Date().getFullYear(), DAYS = Math.round((Date.UTC(YEAR + 1, 0, 1) - Date.UTC(YEAR, 0, 1)) / 864e5), LONMIN = (135 - SEOUL.lon) * 4;
// 날짜 d(1월 1일이 0)와 표준시 h -> 해의 황경 L, 적위 dec, 균시차 eot[분]. 천문력의 간단한 식(약 0.01도까지 맞는다)
export function sunAt(d, h) { const n = Date.UTC(YEAR, 0, 1) / 864e5 - 10957.5 + d + (h - 9) / 24, g = (357.529 + .98560028 * n) * RAD, q = 280.459 + .98564736 * n, L = q + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g), e = (23.439 - 3.6e-7 * n) * RAD, l = L * RAD, dec = Math.asin(Math.sin(e) * Math.sin(l)) / RAD, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD; let E = (q - ra) % 360; if (E > 180) E -= 360; if (E < -180) E += 360; return { L: ((L % 360) + 360) % 360, dec, eot: E * 4 }; }
// 해의 시간각[도]. 정오에 0, 오후가 +
export const hourAngle = (h, eot) => (h - 12) * 15 - LONMIN / 4 + eot / 4;
export const place = { lat: SEOUL.lat };                                                           // 해시계를 가져간 곳의 위도
const { S, setHour: set, phase } = makeDay({ keys: KEYS, night: [-4, -11], more: (S, e, ss) => { S.low = ss(16, 3, e) * ss(-13, -5, e); }, sun: (S, h, d) => { const a = S.at = sunAt(d ?? 0, h), H = S.H = hourAngle(h, a.eot); S.sun.set(...sunDir(H, a.dec, place.lat)); } });
S.low = 0; export { S, phase }; export const setHour = (h, d) => set(h, d);
// ── 24절기. 춘분(황경 0도)에서 15도씩
export const TERMS = ['춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지', '소한', '대한', '입춘', '우수', '경칩'];
export const termDay = TERMS.map((_, k) => { let d = (79 + k * 15.22) % DAYS; for (let i = 0; i < 12; i++) { let e = k * 15 - sunAt(d, 12).L; e = ((e + 540) % 360) - 180; d += e / .9856; } return Math.round((d + DAYS) % DAYS) % DAYS; });
export const dateOf = d => new Date(Date.UTC(YEAR, 0, 1 + Math.floor(d))), today = () => { const t = new Date(); return Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(YEAR, 0, 1)) / 864e5); };
// ── 옛 시각. H 눈금에서 읽은 시간각, ke 하루의 각(96 또는 100). ji, half, ke는 locales의 이름
const JI = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'], KE = ['초각', '일각', '이각', '삼각', '사각'];
export function oldTime(H, ke = 96) { const m = ((H * 4 + 720) % 1440 + 1440) % 1440, h = Math.floor(m / 60 + 1e-9), i = Math.floor(((h + 1) % 24) / 2), len = 1440 / ke, r = m - h * 60, k = Math.min(Math.floor(r / len + 1e-6), ke === 96 ? 3 : 4), a = h * 60 + k * len, b = Math.min(h * 60 + 60, a + len); return { ji: 'ji.' + JI[i], half: 'half.' + ((h + 1) % 2 ? '정' : '초'), ke: 'ke.' + KE[k], from: a, to: b, min: m, i }; }
export const clock = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
// 눈금에서 읽은 적위로 절기를 말한다. [글의 이름, 값들]. up: 해가 높아지는 철(동지에서 하지 사이)인지
export function termText(dec, up) { const s = Math.sin(dec * RAD) / Math.sin(23.44 * RAD); if (s > 1.012) return ['line.out', { a: 'term.하지' }]; if (s < -1.012) return ['line.out', { a: 'term.동지' }]; const a = Math.asin(Math.max(-1, Math.min(1, s))) / RAD / 15, k = up ? a : 12 - a, n = Math.round(k), nm = i => TERMS[((i % 24) + 24) % 24], p = nm(Math.floor(k)); return Math.abs(dec - Math.asin(Math.sin(23.44 * RAD) * Math.sin((up ? n : 12 - n) * 15 * RAD)) / RAD) < .32 ? ['line.on', { a: 'term.' + nm(n) }] : [(p.charCodeAt(p.length - 1) - 44032) % 28 ? 'line.between' : 'line.betweenOpen', { a: 'term.' + p, b: 'term.' + nm(Math.ceil(k)) }]; }
