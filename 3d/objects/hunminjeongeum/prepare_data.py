"""본문(text/)과 글자 모양을 웹페이지와 모델이 함께 쓰는 자료 하나(web/src/book.bin.gz)로 묶는다.
   python3 prepare_data.py <TW-Kai 글꼴이 있는 폴더>
한자는 TW-Kai(전자해서체, SIL OFL 1.1)에서 본문에 나오는 글자만, 한글은 web/src/jamo.js의 획에서 만든다.
글자마다 '획의 가장자리까지의 거리'(SDF)를 담아 두면 크게 확대해도 또렷하게 그릴 수 있다. fontTools와 node가 필요하다."""
import gzip, json, os, re, struct, subprocess, sys, unicodedata as U
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); G = 128; LO, HI = -.14, 1.14; SPREAD = .06; COLS = 32
tok = lambda s: re.findall(r'[\u1100-\u115f\ua960-\ua97f][\u1160-\u11a7\ud7b0-\ud7c6]*[\u11a8-\u11ff\ud7cb-\ud7fb]*[\u302e\u302f]?|[가-힣][\u11a8-\u11ff]*[\u302e\u302f]?|[\u1160-\u11ff]+[\u302e\u302f]?|[ㄱ-ㆎ][\u302e\u302f]?|.', s)
isH = lambda t: re.match(r'[\u1100-\u11ff\u3130-\u318f가-힣]', t) is not None
# 뜻풀이와 짝지을 때만 쓰는 이체자 표
SAME = dict(['彂發', '㸃點', '軽輕', '為爲', '隂陰', '頋顧', '静靜', '𢨾戾', '虗虛', '𡈽土', '㝎定', '清淸', '㝡最', '𠕅再', '真眞', '㦲哉', '畫劃', '廿卄', '曽曾', '䨱覆', '蔵藏', '𨘢邊', '聡聰', '㑹會', '雞鷄', '槩槪', '欤歟', '曺曹', '𫟛覃', '即卽', '歩步', '頼賴', '𠤷匜', '墙牆', '冰氷', '敍叙'])
key = lambda t: U.normalize('NFD', SAME.get(t, t))
rd = lambda n: open(f'{HERE}/text/{n}.txt', encoding='utf8').read()

# ── 해례본: 면마다 줄과 칸
glyph = {}; gid = lambda t: glyph.setdefault(t, len(glyph) + 1)          # 0은 빈칸
pages = []
for l in rd('haerye').split('\n'):
    if l.startswith(';'): continue
    if l.startswith('#'): pages.append([]); names = l
    elif pages: pages[-1].append(l)
pages[-1] = pages[-1][:8]; assert len(pages) == 66
cells = np.zeros((66, 8, 13, 4), 'u2'); where = []; keys = []
for p, L in enumerate(pages):
    rows = 11 if p < 8 else 13; assert len(L) <= (7 if p < 8 else 8), p
    for c, l in enumerate(L):
        r = -1
        for t in tok(l):
            if t in '。、*1234':
                cells[p, c, r, 1] |= {'。': 1, '、': 2, '*': 32}.get(t) or int(t) << 2; continue
            r += 1
            if t == '　': continue
            assert r < rows, (p, l); cells[p, c, r, 0] = gid(t); cells[p, c, r, 2] = len(where); where.append((p, c, r)); keys.append(key(t))
print('본문', len(where), '자')

# ── 구절
segs = []; secs = []; at = 0
for l in rd('gloss').split('\n'):
    if not l.strip() or l[0] == '#': continue
    if l[0] == '@': secs.append([l[1:], len(segs)]); continue
    end, g = l.split(' | ', 1); k = [key(t) for t in tok(end.strip())]; n = len(k); j = next(j for j in range(at, at + 170) if keys[j:j + n] == k); g, _, note = g.partition(' // '); unsure = note.startswith('?')
    segs.append([at, j + n, g.strip(), note.lstrip('? ').strip(), int(unsure)]); at = j + n
assert at == len(where), at
for s in secs: s.append(where[segs[s[1]][0]][0])

# ── 언해본: 첫 면의 배치와 구절 비교. 't:'는 점이 짧은 획으로 바뀐 꼴
A, B = rd('eonhae').split('@\n'); lines = [l for l in A.split('\n') if l and l[0] not in ';#']; E = []
PH, PW = 21.0, 17.6; CW = PW / 7.12; UN = PH / 18.15                          # 테두리 안의 높이와 너비, 줄 너비, 작은 글자 한 칸
tg = lambda t: gid('t:' + t if isH(t) else t)
KEYSEG = {2: 1, 4: 0}
for c, l in enumerate(lines):
    x = PW - (c + .5) * CW; y = .25; its = list(re.finditer(r'\{(.*?)\|(.*?)\}|\[(.*?)\]|(　)|([^{}\[\]　]+)', l)); small = max([len(tok(m[k])) for m in its if m[1] for k in (1, 2)] or [0]) * UN
    big = sum(UN * .86 if m[3] else UN * 1.12 if m[4] else 0 if m[1] else sum(UN * (1.224 if isH(t) else 1.377) for t in tok(m[5])) for m in its); k = min(1, (PH - .35 - small) / big) if big else 1    # 큰 글자의 간격. 줄이 넘치면 줄인다
    for m in its:
        if m[1]:
            for d, s in ((.235, m[1]), (-.235, m[2])):
                yy = y
                for t in tok(s):
                    if t != '　': E.append([tg(t), x + d * CW, yy + UN / 2, UN * .9])
                    yy += UN
        elif m[3]: E.append([tg(m[3]), x + CW * .29, y - .12 * k, UN * .84]); y += UN * .86 * k
        elif m[4]: y += UN * 1.12 * k
        else:
            for t in tok(m[5]):
                b = UN * (1.2 if isH(t) else 1.42); st = b * (1.02 if isH(t) else .97) * k; E.append([tg(t), x - (0 if isH(t) else CW * .1), y + st / 2, b]); y += st
rows = [[c.strip() for c in l.split(' | ')] for l in B.strip().split('\n')]
for r in rows:
    for t in tok(r[1] + r[2]): tg(t)
eon = {'rows': rows, 'w': PW, 'h': PH}
for t in '正音解例訓民正音一二三四五六七八九十廿世宗御製訓民正音': gid(t)
CHO, JUNG = 'ㄱㅋㆁㄷㅌㄴㅂㅍㅁㅈㅊㅅㆆㅎㅇㄹㅿ', 'ㆍㅡㅣㅗㅏㅜㅓㅛㅑㅠㅕ'
for t in CHO + JUNG: gid(t)

# ── 글자 모양 → SDF
ax = LO + (np.arange(G, dtype='f4') + .5) / G * (HI - LO); X, Y = np.meshgrid(ax, ax)
def box(q):
    _, x0, y0, x1, y1, w = q; dx, dy = x1 - x0, y1 - y0; L = np.hypot(dx, dy) or 1e-6; ux, uy = dx / L, dy / L; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; r = w * (.2 if min(abs(dx), abs(dy)) < 1e-4 else .42)
    a = np.abs((X - cx) * ux + (Y - cy) * uy) - (L / 2 + w / 2 - r); b = np.abs((Y - cy) * ux - (X - cx) * uy) - (w / 2 - r); return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
def ring(q):
    _, x, y, rx, ry, w = q; u, v = (X - x) / rx, (Y - y) / ry; k = np.hypot(u, v) + 1e-6; g = np.hypot(u / rx, v / ry) / k + 1e-6; return np.abs((k - 1) / g) - w / 2
SH = {'b': box, 'o': ring, 'd': lambda q: np.hypot(X - q[1], Y - q[2]) - q[3]}
def hangul(st): return np.min([SH[q[0]](q) for q in st], 0)
def outline(ps):                                                          # 윤곽선의 선분들에서 거리와 안팎
    a = np.concatenate([np.stack([p, np.roll(p, -1, 0)], 1) for p in ps]).astype('f4'); P, Q = a[:, 0], a[:, 1]; d = Q - P; dd = (d ** 2).sum(1) + 1e-12; best = np.full(G * G, 9., 'f4'); wind = np.zeros(G * G, 'i4'); x, y = X.ravel(), Y.ravel()
    for i in range(0, len(P), 64):
        p, e, n = P[i:i + 64], d[i:i + 64], dd[i:i + 64]; rx, ry = x[:, None] - p[:, 0], y[:, None] - p[:, 1]; t = np.clip((rx * e[:, 0] + ry * e[:, 1]) / n, 0, 1); best = np.minimum(best, ((rx - t * e[:, 0]) ** 2 + (ry - t * e[:, 1]) ** 2).min(1))
        up = (p[:, 1] <= y[:, None]) & (p[:, 1] + e[:, 1] > y[:, None]); dn = (p[:, 1] > y[:, None]) & (p[:, 1] + e[:, 1] <= y[:, None]); s = e[:, 0] * ry - e[:, 1] * rx; wind += (up & (s > 0)).sum(1) - (dn & (s < 0)).sum(1)
    return (np.sqrt(best) * np.where(wind != 0, -1, 1)).reshape(G, G)
def fonts(folder):
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    F = [TTFont(f'{folder}/{n}.ttf', lazy=True) for n in ('TW-Kai', 'TW-Kai-Ext-B', 'TW-Kai-Plus', 'TW-Kai-Ext-G') if os.path.exists(f'{folder}/{n}.ttf')]; F = [(f, f.getBestCmap(), f.getGlyphSet(), f['head'].unitsPerEm) for f in F]
    def han(ch):
        f, cm, gs, em = next(x for x in F if ord(ch) in x[1]); pen = DecomposingRecordingPen(gs); gs[cm[ord(ch)]].draw(pen); ps = []; cur = []
        for op, a in pen.value:
            if op == 'moveTo': cur = [a[0]]
            elif op == 'lineTo': cur.append(a[0])
            elif op == 'qCurveTo':
                pts = list(a)
                if pts[-1] is None: pts = pts[:-1] + [pts[0]]
                p0 = cur[-1]
                for i in range(len(pts) - 1):
                    c = pts[i]; e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                    for t in (.25, .5, .75, 1): cur.append(tuple((1 - t) ** 2 * p0[k] + 2 * t * (1 - t) * c[k] + t * t * e[k] for k in (0, 1)))
                    p0 = e
            elif op == 'closePath': ps.append(np.array(cur) / em)
        # 네모 안에 고르게: 상자의 한가운데를 맞추고, 납작한 글자(一)가 커지지 않게 배율은 그대로 둔다
        allp = np.concatenate(ps); lo, hi = allp.min(0), allp.max(0); mid = (lo + hi) / 2; k = min(1.13, 1.0 / max(hi - lo)); off = np.array([.5, .5]) + (np.array([.5, .38]) - mid) * -.0
        return [np.stack([(p[:, 0] - mid[0]) * k + off[0], (mid[1] - p[:, 1]) * k + off[1]], 1) for p in ps]
    return han
han = fonts(sys.argv[1]); T = list(glyph); hg = [t for t in T if isH(t) or t.startswith('t:')]
js = f"import {{strokes,ticks}} from '{HERE}/web/src/jamo.js'; let s=''; for await (const c of process.stdin) s+=c; console.log(JSON.stringify(JSON.parse(s).map(t=>t.startsWith('t:')?ticks(t.slice(2)):strokes(t))))"
ST = dict(zip(hg, json.loads(subprocess.run(['node', '--input-type=module', '-e', js], input=json.dumps(hg), capture_output=True, text=True, check=True).stdout)))
H = -(-(len(T) + 1) // COLS); atlas = np.zeros((H * G, COLS * G), 'u1')
for i, t in enumerate(T, 1):
    d = hangul(ST[t]) if t in ST else outline(han(t)) - .004; v = np.clip(.5 - d / (2 * SPREAD), 0, 1); r, c = divmod(i, COLS); atlas[r * G:(r + 1) * G, c * G:(c + 1) * G] = np.round(v * 255 / 3) * 3    # 값을 3씩 끊어 파일을 줄인다
print('글자 모양', len(T), '한글', len(hg), '한자', len(T) - len(hg), '아틀라스', atlas.shape)
cells = cells.transpose(0, 2, 1, 3)                                       # 면, 칸(아래로), 줄

# ── 묶기 (3d/shared/stage.js의 readPack이 읽는 꼴)
D = {'glyphs': T, 'G': G, 'cols': COLS, 'lo': LO, 'hi': HI, 'spread': SPREAD, 'segs': segs, 'secs': secs, 'eon': eon}; blob = b''
for n, a in {'atlas': atlas, 'cells': cells, 'eonGl': np.array(E, 'f4')}.items():
    blob += b'\0' * (-len(blob) % 4); D[n] = [a.dtype.str[1:], len(blob), int(a.size)]; blob += a.tobytes()
j = json.dumps(D, ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); out = f'{HERE}/web/src/book.bin.gz'
open(out, 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + blob, 9, mtime=0)); print(out.split('/')[-1], os.path.getsize(out))
