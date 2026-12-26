// 글자 자료로 화면 글(HTML) 속의 원문을 그린다. 옛한글과 드문 한자가 컴퓨터의 글꼴에 없어도 보인다
const TOK = /[\u1100-\u115f\ua960-\ua97f][\u1160-\u11a7\ud7b0-\ud7c6]*[\u11a8-\u11ff\ud7cb-\ud7fb]*[\u302e\u302f]?|[가-힣][\u11a8-\u11ff]*[\u302e\u302f]?|[\u1160-\u11ff]+[\u302e\u302f]?|[ㄱ-ㆎ][\u302e\u302f]?|./gu;
export function makeInk({ D, A }) {
  const atlas = A('atlas'), G = D.G, W = D.cols * G, ids = new Map(D.glyphs.map((g, i) => [g, i + 1])), cache = new Map(), pad = (D.hi - 1), full = D.hi - D.lo;
  const bmp = (id, col) => { const k = id + col; if (cache.has(k)) return cache.get(k); const c = document.createElement('canvas'); c.width = c.height = G; const g = c.getContext('2d'), im = g.createImageData(G, G), x0 = id % D.cols * G, y0 = Math.floor(id / D.cols) * G, [r, gg, b] = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)), px = full / G / (2 * D.spread); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const o = (y * G + x) * 4, v = atlas[(y0 + y) * W + x0 + x] / 255 - .5 + .05; im.data[o] = r; im.data[o + 1] = gg; im.data[o + 2] = b; im.data[o + 3] = 255 * Math.min(1, Math.max(0, v / px * .8 + .5)); } g.putImageData(im, 0, 0); cache.set(k, c); return c; };
  // items: 글자 번호나 글(문자열). size: 글자 크기(px), width: 줄을 바꿀 너비, old: 언해본 꼴, small: 작게 쓸 글자(한자의 소리)인지
  return (items, { size = 26, width = 300, color = '#f3efe6', old = false, small = null } = {}) => {
    if (typeof items === 'string') items = items.match(TOK).map(t => /[ᄀ-ᇿㄱ-ㆎ가-힣]/.test(t) && old ? ids.get('t:' + t) || ids.get(t) : ids.get(t) || 0); const dpr = Math.min(3, Math.max(1.5, devicePixelRatio)), c = document.createElement('canvas'); let x = 0, r = 0, mx = 0;
    const at = items.map((id, i) => { const z = small?.[i] ? size * .62 : size, st = z * 1.13; if (x + st + size * .15 > width && x) { x = 0; r++; } const p = [id, x, r, z]; x += st; mx = Math.max(mx, x); return p; }), w = mx + size * .3, h = (r + 1) * size * 1.28; c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; const g = c.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high';
    for (const [id, x, r, z] of at) if (id) g.drawImage(bmp(id, color), size * .15 + x + D.lo * z, r * size * 1.28 + size * .14 + (size - z) * .62 + D.lo * z, full * z, full * z); return c;
  };
}
