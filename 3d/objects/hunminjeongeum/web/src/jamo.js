// 해례본 모양의 한글: 고른 굵기의 곧은 획, 둥근 원, 둥근 점
// 글자 하나를 획의 목록으로 돌려준다. 자리는 [0, 1] 네모 안, y는 아래로 커진다
//   ['b', x0, y0, x1, y1, 굵기] 곧은 획   ['o', x, y, 가로 반지름, 세로 반지름, 굵기] 동그라미   ['d', x, y, 반지름] 점
// 셋째 값 뒤의 .part는 초성 0, 중성 1, 종성 2, 방점 3
const W = .098, R = .083;
const CHO = 'ㄱ ㄲ ㄴ ㄷ ㄸ ㄹ ㅁ ㅂ ㅃ ㅅ ㅆ ㅇ ㅈ ㅉ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(' '), JUNG = 'ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ'.split(' '), JONG = 'ㄱ ㄲ ㄳ ㄴ ㄵ ㄶ ㄷ ㄹ ㄺ ㄻ ㄼ ㄽ ㄾ ㄿ ㅀ ㅁ ㅂ ㅄ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(' ');
// 겹친 글자를 홑글자로
const SPLIT = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㆅ: 'ㅎㅎ', ㆀ: 'ㅇㅇ', ㄳ: 'ㄱㅅ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ' };
const OLD_CHO = { 0x1114: 'ㄴㄴ', 0x113c: 'ᄼ', 0x113d: 'ᄼᄼ', 0x113e: 'ᄾ', 0x113f: 'ᄾᄾ', 0x114e: 'ᅎ', 0x114f: 'ᅎᅎ', 0x1150: 'ᅐ', 0x1151: 'ᅐᅐ', 0x1154: 'ᅔ', 0x1155: 'ᅕ', 0x111e: 'ㅂㄱ', 0x1120: 'ㅂㄷ', 0x1121: 'ㅂㅅ', 0x1122: 'ㅂㅅㄱ', 0x1123: 'ㅂㅅㄷ', 0x1127: 'ㅂㅈ', 0x112b: 'ㅸ', 0x112d: 'ㅅㄱ', 0x112f: 'ㅅㄷ', 0x1132: 'ㅅㅂ', 0x1140: 'ㅿ', 0x1147: 'ㅇㅇ', 0x114c: 'ㆁ', 0x1158: 'ㅎㅎ', 0x1159: 'ㆆ' };
const OLD_JUNG = { 0x1184: 'ㆇ', 0x1185: 'ㆈ', 0x1188: 'ㆉ', 0x1191: 'ㆊ', 0x1192: 'ㆋ', 0x1194: 'ㆌ', 0x119d: 'ㅣㆍ', 0x119c: 'ㅣㅡ', 0x119e: 'ㆍ', 0x11a1: 'ㆎ' };
const OLD_JONG = { 0x11cc: 'ㄹㄱㅅ', 0x11d9: 'ㄹㆆ', 0x11e2: 'ㅱ', 0x11eb: 'ㅿ', 0x11f0: 'ㆁ', 0x11f9: 'ㆆ', 0x11dd: 'ㅁㅅ' };
// 가운뎃소리를 가로로 놓는 것과 세로로 놓는 것으로
const V = { ㅏ: 'ㅏ', ㅐ: 'ㅏㅣ', ㅑ: 'ㅑ', ㅒ: 'ㅑㅣ', ㅓ: 'ㅓ', ㅔ: 'ㅓㅣ', ㅕ: 'ㅕ', ㅖ: 'ㅕㅣ', ㅗ: 'ㅗ', ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅏㅣ', ㅚ: 'ㅗㅣ', ㅛ: 'ㅛ', ㅜ: 'ㅜ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅓㅣ', ㅟ: 'ㅜㅣ', ㅠ: 'ㅠ', ㅡ: 'ㅡ', ㅢ: 'ㅡㅣ', ㅣ: 'ㅣ', ㆍ: 'ㆍ', ㆎ: 'ㆍㅣ', ㆇ: 'ㅛㅑ', ㆈ: 'ㅛㅑㅣ', ㆉ: 'ㅛㅣ', ㆊ: 'ㅠㅕ', ㆋ: 'ㅠㅕㅣ', ㆌ: 'ㅠㅣ' };

// 닿소리 하나를 상자 [x0, y0, x1, y1]에 그린다. 굵기의 절반만큼 안으로 들어간다
function con(c, [x0, y0, x1, y1], w) {
  const h = w / 2, l = x0 + h, r = x1 - h, t = y0 + h, b = y1 - h, cx = (l + r) / 2, cy = (t + b) / 2, B = (...a) => ['b', ...a, w], lip = Math.min(.045, (r - l) * .1);
  const ring = (y, yb) => { const ry = (yb - y) / 2, rx = Math.min((r - l) / 2, ry * 1.12); return ['o', cx, (y + yb) / 2, rx, Math.min(ry, rx * 1.12), Math.min(w, rx * .66, ry * .66)]; };
  const legs = y => { const L = 'ᄼᅎᅔ'.includes(c), k = (r - l) * .13, x = cx + (L ? k : -k), s = y + (b - y) * .70; return L ? [B(x, y, l, b), B(x, y, r, s)] : [B(x, y, l, s), B(x, y, r, b)]; };
  switch (c) {
    case 'ㄱ': return [B(l, t, r, t), B(r, t, r, b)];
    case 'ㅋ': return [B(l, t, r, t), B(r, t, r, b), B(l, t + (b - t) * .46, r, t + (b - t) * .46)];
    case 'ㄴ': return [B(l, t, l, b), B(l, b, r, b)];
    case 'ㄷ': return [B(l - lip * .4, t, r, t), B(l + lip, t, l + lip, b), B(l + lip, b, r, b)];
    case 'ㅌ': return [B(l - lip * .4, t, r, t), B(l + lip, t, l + lip, b), B(l + lip, b, r, b), B(l + lip, cy, r, cy)];
    case 'ㄹ': return [B(l, t, r, t), B(r, t, r, cy), B(l, cy, r, cy), B(l, cy, l, b), B(l, b, r, b)];
    case 'ㅁ': return [B(l, t, r, t), B(r, t, r, b), B(l, b, r, b), B(l, t, l, b)];
    case 'ㅂ': { const m = t + (b - t) * .42; return [B(l, t, l, b), B(r, t, r, b), B(l, m, r, m), B(l, b, r, b)]; }
    case 'ㅍ': { const d = (r - l) * .24; return [B(l, t, r, t), B(l + d, t, l + d, b), B(r - d, t, r - d, b), B(l, b, r, b)]; }
    case 'ㅅ': return [B(cx, t, l, b), B(cx, t, r, b)];
    case 'ㅈ': return [B(l, t, r, t), B(cx, t, l, b), B(cx, t, r, b)];
    case 'ㅊ': { const m = t + (b - t) * .26; return [B(cx, t, cx, m), B(l, m, r, m), B(cx, m, l, b), B(cx, m, r, b)]; }
    // 언해본의 잇소리: 치두음(ᄼ ᅎ ᅔ)은 왼쪽 다리가, 정치음(ᄾ ᅐ ᅕ)은 오른쪽 다리가 길다
    case 'ᄼ': case 'ᄾ': return legs(t);
    case 'ᅎ': case 'ᅐ': return [B(l, t, r, t), ...legs(t)];
    case 'ᅔ': case 'ᅕ': { const m = t + (b - t) * .26; return [B(cx, t, cx, m), B(l, m, r, m), ...legs(m)]; }
    case 'ㅿ': return [B(cx, t, l, b), B(cx, t, r, b), B(l, b, r, b)];
    case 'ㅇ': return [ring(t, b)];
    case 'ㆁ': { const m = t + (b - t) * .2; return [B(cx, t, cx, m + h * .4), ring(m, b)]; }
    case 'ㆆ': { const m = t + Math.max(w * .82, (b - t) * .2); return [B(l, t, r, t), ring(m, b)]; }
    case 'ㅎ': { const m = t + (b - t) * .18, k = m + Math.max(w * .8, (b - t) * .16); return [B(cx, t, cx, m), B(l, m, r, m), ring(k, b)]; }
    case 'ㅸ': case 'ㅱ': { const m = y0 + (y1 - y0) * .54; w = Math.min(w, (y1 - y0) * .125); return [...con(c === 'ㅸ' ? 'ㅂ' : 'ㅁ', [x0, y0, x1, m], w), ...con('ㅇ', [x0, m + .01, x1, y1], w)]; }
  } throw new Error('모르는 글자 ' + c);
}
// 여러 닿소리를 옆으로 나란히
function cons(s, box, w) {
  const n = s.length; if (n === 1) return con(s, box, w); const g = n === 2 ? .045 : .03, W1 = (box[2] - box[0] - g * (n - 1)) / n, k = Math.min(w, W1 * (n === 2 ? .27 : .25));
  return [...s].flatMap((c, i) => con(c, [box[0] + i * (W1 + g), box[1], box[0] + i * (W1 + g) + W1, box[3]], k));
}
// 가로로 놓는 가운뎃소리. y: 획의 자리   세로로 놓는 것. x: 첫 획의 자리
const off = (w, r) => w / 2 + r * .82;
function hor(c, x0, x1, y, w, r) {
  const cx = (x0 + x1) / 2, d = Math.max(r * 1.18, (x1 - x0) * .15), o = off(w, r); if (c === 'ㆍ') return [['d', cx, y, r * 1.06]];
  const s = [['b', x0 + w / 2, y, x1 - w / 2, y, w]], dot = (x, k) => s.push(['d', x, y + k * o, r]);
  if (c === 'ㅗ') dot(cx, -1); if (c === 'ㅜ') dot(cx, 1); if (c === 'ㅛ') { dot(cx - d, -1); dot(cx + d, -1); } if (c === 'ㅠ') { dot(cx - d, 1); dot(cx + d, 1); } return s;
}
function ver(c, x, y0, y1, w, r) {
  const cy = (y0 + y1) / 2, d = Math.max(r * 1.18, (y1 - y0) * .15), o = off(w, r), s = [['b', x, y0 + w / 2, x, y1 - w / 2, w]], dot = (y, k) => s.push(['d', x + k * o, y, r]);
  if (c === 'ㅏ') dot(cy, 1); if (c === 'ㅓ') dot(cy, -1); if (c === 'ㅑ') { dot(cy - d, 1); dot(cy + d, 1); } if (c === 'ㅕ') { dot(cy - d, -1); dot(cy + d, -1); } return s;
}
const isH = c => 'ㆍㅡㅗㅜㅛㅠ'.includes(c), hasL = c => 'ㅓㅕ'.includes(c), hasR = c => 'ㅏㅑ'.includes(c);
// 가운뎃소리 여럿의 세로획 자리: 오른쪽 끝에서부터 거꾸로 놓는다
function vers(s, x1, y0, y1, w, r) {
  const o = off(w, r) + r, out = []; let x = x1; const at = [];
  for (let i = s.length - 1; i >= 0; i--) { const c = s[i]; x -= hasR(c) ? o : w / 2; at[i] = x; x -= (hasL(c) ? o : w / 2) + (i ? (hasR(s[i - 1]) ? -r * .35 : .035) : 0); }
  s.forEach((c, i) => out.push(...ver(c, at[i], y0, y1, w, r))); return [out, x];
}

const tag = (a, p) => a.map(s => Object.assign([...s], { part: p }));
// 글자를 첫소리, 가운뎃소리, 끝소리, 방점으로. 낱자는 그대로 둔다
export function parse(ch) {
  let cho = '', jung = '', jong = '', tone = 0;
  for (const c of ch.normalize('NFD')) {
    const u = c.codePointAt(0);
    if (u >= 0x1100 && u <= 0x115e) cho = OLD_CHO[u] || CHO[u - 0x1100] || ''; else if (u >= 0x1161 && u <= 0x11a7) jung = OLD_JUNG[u] || JUNG[u - 0x1161]; else if (u >= 0x11a8 && u <= 0x11ff) jong = OLD_JONG[u] || JONG[u - 0x11a8];
    else if (u === 0x302e) tone = 1; else if (u === 0x302f) tone = 2; else if (V[c]) jung = c; else if (u !== 0x115f) cho = c;
  }
  const sp = s => [...s].map(c => SPLIT[c] || c).join('');
  return { cho: sp(cho), jung, jong: sp(jong), tone, solo: !(cho && jung) && !jong };
}
export const strokes = ch => compose(typeof ch === 'string' ? parse(ch) : ch);
// 언해본(1459)의 꼴: 가운뎃소리의 점이 짧은 획으로 바뀌었다(ㆍ는 점 그대로)
export function ticks(ch) {
  const p = parse(ch), a = compose(p); if (!p.jung) return a; const bars = a.filter(q => q[0] === 'b' && q.part === 1);
  const o1 = a.map(q => {
    if (q[0] !== 'd' || q.part !== 1) return q; let best = null, bd = 9;           // 가장 가까운 획에 붙인다
    for (const b of bars) { const v = b[1] === b[3], d = v ? (q[2] >= b[2] - .02 && q[2] <= b[4] + .02 ? Math.abs(q[1] - b[1]) : 9) : (q[1] >= b[1] - .02 && q[1] <= b[3] + .02 ? Math.abs(q[2] - b[2]) : 9); if (d < bd) { bd = d; best = b; } }
    if (!best || bd > .17) return q; const w = best[5] * .92, v = best[1] === best[3], r = q[3] * .55, o = v ? ['b', best[1], q[2], q[1] + Math.sign(q[1] - best[1]) * r, q[2], w] : ['b', q[1], best[2], q[1], q[2] + Math.sign(q[2] - best[2]) * r, w]; o.part = 1; return o;
  });
  // 큰 글자의 굵은 획이 서로 붙지 않게, 세로획 왼쪽에 놓인 첫소리를 조금 좁혀 틈을 둔다
  const ex = q => q[0] === 'b' ? [Math.min(q[1], q[3]) - q[5] / 2, Math.max(q[1], q[3]) + q[5] / 2] : q[0] === 'o' ? [q[1] - q[3] - q[5] / 2, q[1] + q[3] + q[5] / 2] : [q[1] - q[3], q[1] + q[3]], up = o1.filter(q => q.part === 1 && q[0] === 'b' && q[1] === q[3] && q[4] - q[2] > .3); if (!up.length || !p.cho) return o1;
  const c0 = o1.filter(q => q.part === 0), xb = Math.min(...up.map(q => ex(q)[0])), tk = o1.filter(q => q.part === 1 && q[0] === 'b' && q[2] === q[4] && ex(q)[1] < xb + .12 && ex(q)[1] > xb - .02 && ex(q)[1] - ex(q)[0] < .26).map(q => ex(q)[0]), L = Math.min(...c0.map(q => ex(q)[0])), hi = Math.max(...c0.map(q => ex(q)[1])), to = Math.min(xb - .13, ...tk.map(x => x - .05)); if (hi <= to) return o1; const k = (to - L) / (hi - L);
  return o1.map(q => { if (q.part !== 0) return q; const n = [...q]; n.part = 0; const f = x => L + (x - L) * k; if (q[0] === 'b') { const v = q[1] === q[3], h = q[5] / 2; if (v) n[1] = n[3] = f(q[1] - h + (q[1] > (L + hi) / 2 ? 2 * h : 0)) + (q[1] > (L + hi) / 2 ? -h : h); else { const s = q[1] < q[3] ? 1 : -1; n[1] = f(q[1] - s * h) + s * h; n[3] = f(q[3] + s * h) - s * h; } } else if (q[0] === 'o') { n[1] = f(q[1]); n[3] = q[3] * k; } return n; });
}
export function compose({ cho, jung, jong, tone = 0, solo }) {
  const w = W, r = R, out = [];
  if (solo || !cho || !jung && !jong) {                       // 낱자만 적은 것
    if (cho) out.push(...tag(cons(cho, cho.length > 1 ? [.06, .2, .94, .8] : cho === 'ㅸ' ? [.17, .08, .83, .94] : 'ㆁㆆㅎㅊ'.includes(cho) ? [.13, .12, .87, .88] : [.13, .17, .87, .81], w * 1.06), 0));
    else if (jung) {
      const s = V[jung] || jung, h = [...s].filter(isH), v = [...s].filter(c => !isH(c)), k = r * 1.05;
      if (jung.length > 1) out.push(...tag([], 1)); const y0 = jong ? .02 : .08, y1 = jong ? .5 : .92;
      if (!v.length) out.push(...tag(hor(h[0], .08, .92, jong ? ('ㅗㅛ'.includes(h[0]) ? .36 : .16) : 'ㅗㅛ'.includes(h[0]) ? .57 : 'ㅜㅠ'.includes(h[0]) ? .43 : .5, w, k), 1));
      else if (!h.length) { const [a, xl] = vers(v, 1, y0, y1, w, k), dx = -xl / 2; a.forEach(q => { q[1] += dx; if (q[0] === 'b') q[3] += dx; }); out.push(...tag(a, 1)); }
      else { const [a, xl] = vers(v, .97, y0, y1, w, r); out.push(...tag(hor(h[0], .03, Math.max(.4, xl - .03), 'ㅗㅛ'.includes(h[0]) ? .56 : 'ㅜㅠ'.includes(h[0]) ? .44 : .5, w, h[0] === 'ㆍ' ? r * 1.1 : r), 1), ...tag(a, 1)); }
      if (jong) out.push(...tag(cons(jong, [.17, .6, .83, .97], w), 2));
    } return out;
  }
  const s = V[jung] || jung, j3 = jong.length > 2;
  if (jung === 'ㅣㆍ' || jung === 'ㅣㅡ') {                     // 아이들 말, 시골말의 ᆝ ᆜ
    const dot = jung === 'ㅣㆍ'; out.push(...tag(con(cho, [.08, .1, .56, dot ? .86 : .62], w), 0), ...tag([['b', .8, .08, .8, .58, w], dot ? ['d', .8, .77, r * 1.1] : ['b', .06, .84, .96, .84, w]], 1)); return out;
  }
  const h = [...s].find(isH), v = [...s].filter(c => !isH(c)), up = 'ㅗㅛ'.includes(h || '-'), dn = 'ㅜㅠ'.includes(h || '-'), tall = 'ㅸㅎㅊㆆㆁ'.includes(cho) ? 1 : 0;
  if (!h) {                                                    // 첫소리 왼쪽, 가운뎃소리 오른쪽
    const yb = jong ? .54 : .93, [a, xl] = vers(v, .97, .05, yb, w, r); out.push(...tag(cons(cho, [cho.length > 1 ? .0 : .05, jong ? .06 : .15 - tall * .06, xl - .025 + (hasL(v[0]) ? .02 : 0), jong ? .52 : .84 + tall * .05], jong ? w * .96 : w), 0), ...tag(a, 1));
    if (jong) out.push(...tag(cons(jong, [jong.length > 1 ? .06 : .18, .61, .94, .97], w * .96), 2));
  } else if (!v.length) {                                      // 위아래로
    const x = cho.length > 1 ? .06 : .16;
    if (!jong) { const y = up ? .86 : dn ? .69 : h === 'ㆍ' ? .8 : .78; out.push(...tag(cons(cho, [x, .06, 1 - x, up ? .62 : dn ? .59 : h === 'ㆍ' ? .66 : .64], w), 0), ...tag(hor(h, .03, .97, y, w, h === 'ㆍ' ? r * 1.1 : r), 1)); }
    else { const y = up ? .58 : dn ? .45 : h === 'ㆍ' ? .52 : .5, b = up ? .4 : dn ? .37 : h === 'ㆍ' ? .41 : .41, k = r * .86; out.push(...tag(cons(cho, [x, .02, 1 - x, b], w * .92), 0), ...tag(hor(h, .03, .97, y, w * .94, h === 'ㆍ' ? r : k), 1), ...tag(cons(jong, [jong.length > 1 ? .04 : .17, up ? .67 : .65, jong.length > 1 ? .98 : .83, 1], w * .92), 2)); }
  } else {                                                     // 가로획과 세로획이 함께
    const yb = jong ? .56 : .94, [a, xl] = vers(v, .98, .04, yb, w * .96, r * .92), xr = Math.max(.42, xl - .03), S = (yb - .04) / .9;
    const y = .04 + S * (up ? .82 : dn ? .66 : h === 'ㆍ' ? .74 : .76), k = r * (jong ? .72 : .84);
    out.push(...tag(cons(cho, [cho.length > 1 ? .0 : .06, .05, xr - .03, .04 + S * (up ? .56 : dn ? .54 : .58)], w * (jong ? .84 : .92)), 0), ...tag(hor(h, .0, xr + .01, y, w * .9, h === 'ㆍ' ? k * 1.15 : k), 1), ...tag(a, 1));
    if (jong) out.push(...tag(cons(jong, [.17, .63, .87, .98], w * .92), 2));
  }
  if (tone) { const q = .056, x = -.075; out.push(...tag(tone === 1 ? [['d', x, .5, q]] : [['d', x, .33, q], ['d', x, .67, q]], 3)); }
  return out;
}
// 화면 글 속에 옛한글 한 글자를 그린다. size: 글자 크기(px)
export function draw(ch, size, color, dpr = 2) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), l = size * .16; c.width = Math.ceil((size + l * 1.3) * dpr); c.height = Math.ceil(size * 1.1 * dpr); g.scale(dpr, dpr); g.translate(l, size * .05); g.fillStyle = g.strokeStyle = color; g.lineJoin = 'round';
  for (const q of strokes(ch)) { g.beginPath(); if (q[0] === 'b') { g.lineWidth = q[5] * size * .86; g.lineCap = 'square'; g.moveTo(q[1] * size, q[2] * size); g.lineTo(q[3] * size, q[4] * size); g.stroke(); } else if (q[0] === 'o') { g.lineWidth = q[5] * size * .86; g.ellipse(q[1] * size, q[2] * size, q[3] * size, q[4] * size, 0, 0, 7); g.stroke(); } else { g.arc(q[1] * size, q[2] * size, q[3] * size, 0, 7); g.fill(); } }
  Object.assign(c.style, { width: c.width / dpr + 'px', height: c.height / dpr + 'px', display: 'inline-block', verticalAlign: '-.18em' }); return c;
}
