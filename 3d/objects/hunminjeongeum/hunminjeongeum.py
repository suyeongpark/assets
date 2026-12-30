"""훈민정음 해례본과 언해본: 저마다 덮은 책과 펼친 책(어제 서문)을 만들어 glb, usdz, blend로 내보낸다. bpy 4.5, Pillow, node가 필요하다.
   python3 hunminjeongeum.py    (FAST=1이면 그림을 절반 크기로)
글자 모양과 본문은 web/src/book.bin.gz, 책장의 휨은 web/src/curve.js를 웹페이지와 함께 쓴다. 종이와 먹은 여기서 그림으로 구워 넣는다."""
import bpy, gzip, json, math, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); FAST = os.environ.get('FAST') == '1'; TMP = tempfile.mkdtemp()
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; rng = np.random.default_rng(1446)

# ── 자료
raw = gzip.decompress(open(OUT + '/web/src/book.bin.gz', 'rb').read()); n0 = struct.unpack('<I', raw[:4])[0]; D = json.loads(raw[4:4 + n0]); arr = lambda k: np.frombuffer(raw, D[k][0], D[k][2], 4 + n0 + D[k][1])
G = D['G']; CO = D['cols']; ATL = arr('atlas').reshape(-1, CO * G).astype('f4') / 255; CELL = arr('cells').reshape(66, 13, 8, 4); EREC = arr('eonRec').reshape(-1, 8).astype('f4'); EGRID = arr('eonGrid').reshape(30, -1); GID = {g: i + 1 for i, g in enumerate(D['glyphs'])}
JS = f"import * as M from '{OUT}/web/src/curve.js'; const R={{}}; for(const [key,C] of [['hae',M.HAE],['eon',M.EON]]){{ const o={{}}; for(const [n,p] of [['closed',0],['open',1]]){{ const bl=C.block(C.spine(p/(C.NL-1))); o[n]=[...Array(C.NL)].map((_,i)=>{{const a=new Float64Array(C.NK*3); C.leaf(i,i<p?1:0,bl,a); return [...a];}}); o[n+'B']=[bl.at(0,0),bl.d,bl.n]; }} R[key]={{...o,KS:C.KS,T:C.T,TH:C.TH,CT:C.CT,PH:C.PH,PW:C.PW,S0:C.S0,NL:C.NL}}; }} console.log(JSON.stringify(R))"
CVS = json.loads(subprocess.run(['node', '--input-type=module', '-e', JS], capture_output=True, text=True, check=True).stdout)
def use(k):                                                             # 지금 만들 책을 고른다: hae 해례본, eon 언해본
    global KEY, CV, KS, NL, PH, S0, T, W, H; KEY, CV = k, CVS[k]; KS, NL, PH, S0, T, W, H = np.array(CV['KS']), CV['NL'], CV['PH'], CV['S0'], CV['T'], round(CV['PW'] * 100, 2), round(CV['PH'] * 100, 2)
use('hae')

# ── 무늬: 이음매 없는 노이즈와 닥 섬유
def noise(S, p0, oct=5):
    o = np.zeros((S, S), 'f4'); a = 1.; s = 0
    for k in range(oct):
        p = p0 * 2 ** k
        if p > S // 2: break
        g = rng.random((p, p), 'f4'); x = np.arange(S) / S * p; i = x.astype(int); f = x - i; f = (f * f * (3 - 2 * f)).astype('f4'); j = (i + 1) % p; r = g[:, i] * (1 - f) + g[:, j] * f; o += a * (r[i] * (1 - f[:, None]) + r[j] * f[:, None]); s += a; a *= .55
    o /= s; return (o - o.min()) / (o.max() - o.min())
def fibers(S, n, lw, ln, al):
    im = Image.new('L', (S, S), 128); d = ImageDraw.Draw(im, 'L'); r = rng.random((n, 7))
    for x, y, a, l, b, v, w in r:
        L = ln[0] + l * l * (ln[1] - ln[0]); a *= 6.283; b = (b - .5) * 1.6; x *= S; y *= S; t = np.linspace(0, 1, 14); px = x + math.cos(a) * L * t - math.sin(a) * b * L * t * (1 - t); py = y + math.sin(a) * L * t + math.cos(a) * b * L * t * (1 - t); c = int(128 + (127 if v < .55 else -127) * al * (.3 + .7 * w))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if px.max() + ox > 0 and px.min() + ox < S and py.max() + oy > 0 and py.min() + oy < S: d.line(list(zip(px + ox, py + oy)), fill=c, width=1 + int(w * w * lw))
    return np.asarray(im, 'f4') / 255 - .5
NZ = [noise(1024, 4), noise(1024, 6), noise(1024, 9)]; FB = fibers(1024, 5200, 2.2, (30, 260), .36), fibers(1024, 4200, 3, (40, 320), .5); CF = fibers(1024, 150, 3.2, (60, 300), .8)
def smp(t, x, y):                                                       # 되풀이되는 그림을 읽는다(쌍선형)
    S = t.shape[0]; x = (x * S) % S; y = (y * S) % S; i = x.astype('i4'); j = y.astype('i4'); f = x - i; g = y - j; i1 = (i + 1) % S; j1 = (j + 1) % S; i %= S; j %= S; return (t[j, i] * (1 - f) + t[j, i1] * f) * (1 - g) + (t[j1, i] * (1 - f) + t[j1, i1] * f) * g
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t; V = lambda *a: np.array(a, 'f4')
def hanji(x, y, seed, edge, fox=.45):
    ox, oy = seed * 7.31 % 31, seed * 3.77 % 31; n, m, b = smp(NZ[0], (x + ox) / 47, (y + oy) / 47), smp(NZ[1], (y - ox) / 13, (x - oy) / 13), smp(NZ[2], (x + ox) / 19, (y + oy) / 19); qx, qy = .8 * x - .6 * y, .6 * x + .8 * y
    f = smp(FB[0], (x + ox) / 6.1, (y + oy) / 6.1) * .62 + smp(FB[0], qx / 2.37 + .37, qy / 2.37) * .4; laid = np.sin(y * 6.2832 / .145 + n * 3); h = smp(FB[1], (x + ox) / 6.1, (y + oy) / 6.1) * .62 + smp(FB[1], qx / 2.37 + .37, qy / 2.37) * .38 + laid * .05; cf = smp(CF, (x + ox) / 6.1, (y + oy) / 6.1)
    c = mix(V(.70, .565, .345), V(.80, .69, .475), np.clip(n * 1.5 - .25 + m * .3, 0, 1)[..., None]) * (1 + f * .42 + laid * .018)[..., None]; c = mix(c, c * V(.72, .60, .42), ss(.06, .25, cf)[..., None] * .55); c *= mix(V(1, 1, 1), V(.86, .72, .54), (ss(.66, .82, b) * fox)[..., None]); dirt = np.exp(-np.maximum(edge + (m - .5) * .9, 0) / .55); return c * mix(V(1, 1, 1), V(.60, .46, .31), dirt[..., None] * .62), h + cf * .5
cover = lambda d, w: ss(-w, w, d)
def gl(gid, gx, gy):                                                    # 획의 가장자리까지의 거리(글자 네모 = 1). gid는 화소마다 다를 수 있다
    lo, hi = D['lo'], D['hi']; u, v = (gx - lo) / (hi - lo) * G - .5, (gy - lo) / (hi - lo) * G - .5; ok = (u >= 0) & (v >= 0) & (u < G - 1) & (v < G - 1) & (gid > 0); u, v = np.clip(u, 0, G - 2), np.clip(v, 0, G - 2); i, j = u.astype('i4'), v.astype('i4'); f, g = u - i, v - j; X, Y = gid % CO * G + i, gid // CO * G + j
    d = (ATL[Y, X] * (1 - f) + ATL[Y, X + 1] * f) * (1 - g) + (ATL[Y + 1, X] * (1 - f) + ATL[Y + 1, X + 1] * f) * g; return np.where(ok, (d - .5) * 2 * D['spread'], -.06)
FT, FH, FW, HB = 3.4, 23.3, 16.8, .42
def page(pg, back, x, y, w):                                            # 웹페이지의 셰이더(book.js의 page)와 같은 짜임. 면 하나에 찍힌 먹의 양
    if KEY == 'eon': return page_eon(pg, back, x, y, w)
    q = 20.1 - x if back else x; y = y - FT; yei, fill = pg < 8, pg < 4; jit = (smp(NZ[1], (x + pg) / 3.1, y / 3.1) - .5) * .024 + smp(FB[0], x / 1.9, y / 1.9 + pg * .3) * .03; wy = (smp(NZ[0], x / 23 + pg * .13, y / 23) - .5) * .1; wx = (smp(NZ[2], x / 23, y / 23 + pg * .13) - .5) * .1 * ss(.5, 2, q); yy, qq = y + wy, q + wx; oR = FW - qq; br = .72 + .5 * smp(NZ[2], x / 5.3 + pg * .31, y / 5.3); wk = w * .8
    inq, iny = q <= FW, (yy > -.02) & (yy < FH + .02); k = np.maximum(cover(.10 + jit - abs(oR - .10), wk), np.maximum(cover(.10 + jit - abs(yy - .10), wk), cover(.10 + jit - abs(yy - FH + .10), wk)) * inq) * iny
    thin = np.maximum(cover(.016 + jit * .5 - abs(oR - .29), wk) * (yy > .27) * (yy < FH - .27), np.maximum(cover(.016 + jit * .5 - abs(yy - .29), wk), cover(.016 + jit * .5 - abs(yy - FH + .29), wk)) * (q > HB) * (q < FW - .27)); k = np.maximum(k, thin * ss(.55, .8, br))
    s = yy / FH; h = cover(.016 + jit * .4 - abs(q - HB), wk) * (yy > 0) * (yy < FH); b = cover(.30 + jit - q, wk) * (((s > .012) & (s < .268)) | ((s > .782) & (s < .988)))
    for l in (.276, .614, .773): b = np.maximum(b, cover(.016 - abs(yy - l * FH), wk))
    t2 = (q / HB) ** 2
    for a, e in ((.285, .297), (.620, .632)): b = np.maximum(b, cover(np.minimum(yy - a * FH, FH * (e + .018 * t2) - yy) + jit, wk))
    sg = -q if back else q; em = .80 if yei else .66; no = pg // 2 + 1 - (0 if yei else 4); num = ('' if no < 20 else '二') + ('十' if no > 9 else '') + ('' if no % 10 == 0 else '一二三四五六七八九'[no % 10 - 1])
    for txt, em, y0 in (('正音' if yei else '正音解例', em, (.335 if yei else .319) * FH), (num, .58, .688 * FH - len(num) * .29)):
        for i, c in enumerate(txt): b = np.maximum(b, cover(gl(np.full(x.shape, GID[c]), .5 + sg / em, (yy - y0) / em - i) * em + jit * .7 + .006, w) * ((yy - y0) / em >= i) * ((yy - y0) / em < i + 1))
    k = np.maximum(k, np.where(q < HB, np.maximum(b, h), h)); cols, rows = (7, 11) if yei else (8, 13); cw = (FW - HB - .33) / cols; rh = (FH - .66) / rows; cx = (q - HB if back else FW - .33 - q) / cw; cy = (y - .33) / rh; ins = (cx > 0) & (cx < cols) & (cy >= 0) & (cy < rows); c, r = np.clip(cx.astype('i4'), 0, cols - 1), np.clip(cy.astype('i4'), 0, rows - 1)
    ln = np.round(cx); k = np.maximum(k, cover(.011 + jit * .55 - abs((qq - HB if back else FW - .33 - qq) - ln * cw), wk) * ss(.62, .86, br) * (ln > .5) * (ln < cols - .5) * (q > HB) * (y > .33) * (y < FH - .33) * .92)
    e = CELL[pg][r, c]; jx, jy = (np.sin(r * 12.9 + c * 78.2 + pg) * 43758.5 % 1) - .5, (np.sin(r * 39.3 + c * 11.1 + pg) * 24634.6 % 1) - .5; sm = (e[..., 1] & 32) > 0; em = np.where(sm, .62, 1) * rh * (.80 if yei else .87) * (1 + jx * .05); fx, fy = cx - c, cy - r
    gx = ((1 - fx) * cw - cw * np.where(sm, .63, .5) - jx * .07) / em + .5; gy = (fy * rh - rh * .5 - jy * .07) / em + .5; gx = gx + (gy - .5) * jy * (.07 if fill else .03); k = np.maximum(k, cover(gl(e[..., 0].astype('i4'), gx, gy) * em + (.004 if fill else .010) * em + jit * (.5 if fill else 1), w) * ins)
    for i in (0, 1):
        rr = r - i; fl = CELL[pg][np.maximum(rr, 0), c][..., 1] & 3; ox = (1 - fx - np.where(fl == 1, .83, .53)) * cw; oy = (cy - rr - 1.01) * rh; k = np.maximum(k, cover(.021 + jit * .5 - abs(np.hypot(ox, oy) - .078), w) * (fl > 0) * (rr >= 0) * ins)
    tn = (e[..., 1] >> 2) & 7; ox = (gx - .5) * em - em * np.where(tn < 3, -.44, .44); oy = (gy - .5) * em - em * np.where((tn == 1) | (tn == 4), .40, -.40); return np.maximum(k, cover(.019 + jit * .5 - abs(np.hypot(ox, oy) - .07), w) * (tn > 0) * ins)
def page_eon(pg, back, x, y, w):                                        # 언해본의 면: 글자마다 자리와 크기가 달라 표(eonRec)를 읽어 하나씩 찍는다
    FT, FH, FW, HB, E = 7.4, 21.4, 17.6, .5, D['eon']; q = W - x if back else x; y = y - FT; jit = (smp(NZ[1], (x + pg * 3.7 + 51) / 3.1, y / 3.1) - .5) * .024 + smp(FB[0], x / 1.9, y / 1.9 + pg * .3) * .03; wy = (smp(NZ[0], x / 23 + pg * .17, y / 23) - .5) * .12; wx = (smp(NZ[2], x / 23, y / 23 + pg * .17) - .5) * .12 * ss(.5, 2, q); yy, qq = y + wy, q + wx; oR = FW - qq; br = .72 + .5 * smp(NZ[2], x / 5.3 + pg * .31, y / 5.3); wk = w * .8; J = jit * 1.4
    k = np.maximum(cover(.13 + J - abs(oR - .13), wk), np.maximum(cover(.13 + J - abs(yy - .13), wk), cover(.13 + J - abs(yy - FH + .13), wk)) * (q <= FW)) * (yy > -.02) * (yy < FH + .02)
    thin = np.maximum(cover(.016 + jit * .5 - abs(oR - .32), wk) * (yy > .30) * (yy < FH - .30), np.maximum(cover(.016 + jit * .5 - abs(yy - .32), wk), cover(.016 + jit * .5 - abs(yy - FH + .32), wk)) * (q > HB) * (q < FW - .30)); k = np.maximum(k, thin * ss(.55, .8, br))
    s = yy / FH; h = cover(.016 + jit * .4 - abs(q - HB), wk) * (yy > 0) * (yy < FH); m = cover(HB - .035 - q, wk); b = m * (((s > .012) & (s < .186)) | ((s > .818) & (s < .988))); t2 = (q / HB) ** 2
    for l in (.193, .811): b = np.maximum(b, cover(.016 - abs(yy - l * FH), wk))
    b = np.maximum(b, m * np.maximum(cover(np.minimum(yy - .199 * FH, FH * (.212 + .024 * t2) - yy) + jit, wk), cover(np.minimum(FH * .805 - yy, yy - FH * (.792 - .024 * t2)) + jit, wk))); sg = -q if back else q; no = pg // 2 + 1; num = ('十' if no > 9 else '') + ('' if no % 10 == 0 else '一二三四五六七八九'[no % 10 - 1])
    for txt, em, y0 in (('正音', .86, .252 * FH), (num, .70, .728 * FH - len(num) * .35)):
        for i, c in enumerate(txt): b = np.maximum(b, cover(gl(np.full(x.shape, GID[c]), .5 + sg / em, (yy - y0) / em - i) * em + jit * .7 + .008, w) * ((yy - y0) / em >= i) * ((yy - y0) / em < i + 1))
    k = np.maximum(k, np.where(q < HB, np.maximum(b, h), h)); ex = q - HB if back else FW - .33 - q; ey = y - .35; ld = np.round(ex / E['cw']); k = np.maximum(k, cover(.012 + jit * .6 - abs(ex + (1 if back else -1) * (qq - q) - ld * E['cw']), wk) * ss(.60, .84, br) * (ld > .5) * (ld < 6.5) * (q > HB) * (yy > .1) * (yy < FH - .1) * .92)
    ex1, ey1 = ex[0], ey[:, 0]
    for n in np.unique(EGRID[pg]):                                      # 이 면의 글자들
        if not n: continue
        g, cx, cy, _, sx, sy = EREC[n - 1][:6]; cx, cy, sx, sy = cx / 3000, cy / 3000, sx / 20000, sy / 20000; jx, jy = (math.sin(n * 12.9 + pg) * 43758.5 % 1) - .5, (math.sin(n * 39.3 + pg) * 24634.6 % 1) - .5; I, K = np.nonzero(abs(ex1 - cx) < sx * .75)[0], np.nonzero(abs(ey1 - cy) < sy * .75)[0]; o = np.s_[K[0]:K[-1] + 1, I[0]:I[-1] + 1]
        gx = (cx + jx * .05 - ex[o]) / sx + .5; gy = (ey[o] - cy - jy * .05) / sy + .5; gx = gx + (gy - .5) * jy * .05; k[o] = np.maximum(k[o], cover(gl(np.full(gx.shape, int(g)), gx, gy) * min(sx, sy) + .006 * min(sx, sy) + jit[o] * 1.1, w))
    return k
def inked(pg, back, x, y, px, seed):
    fill = KEY == 'hae' and pg < 4; c, h = hanji(x, y, seed, np.minimum(np.minimum(H - y, y), W - x if back else x)); w = .75 / px
    if fill: c = mix(c, V(.80, .72, .55) * (1 + h * .3)[..., None], .45)
    k = page(pg, back, x, y, w); o = Image.fromarray((page(pg ^ 1, not back, W - x, y, .05) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(.03 * px)); c = c * (1 - (np.asarray(o, 'f4') / 255)[..., None] * V(.115, .105, .08)); dn = smp(NZ[0], (x + seed * 9) / 8.3, y / 8.3); sp = smp(NZ[2], (x + seed) / 1.7, y / 1.7); am = np.full(x.shape, .94) if fill else np.clip(.78 + dn * .40 - ss(.58, .76, sp) * (.24 if KEY == 'hae' else .08), .55, .985)
    return mix(c, V(.030, .025, .021), (k * am)[..., None]), h - k * .15
def neung(x, y):
    g0, g1 = .7071 * (x - y) / 2.1, .7071 * (x + y) / 2.1; a, b = g0 % 1 - .5, g1 % 1 - .5; l = np.minimum(.5 - abs(a), .5 - abs(b)); st = lambda e0, e1, v: ss(-e0, -e1, -v); ridge = st(.055, .03, l) - .8 * st(.02, .008, l); r = np.hypot(a, b); t = np.arctan2(b, a); pet = .27 * (.78 + .22 * abs(np.cos(t * 4))); f = st(pet + .02, pet - .02, r) * (.65 + .35 * ss(0, .2, abs(np.sin(t * 4)))) - st(.105, .085, r) * .55 + st(.06, .045, r) * .7; return np.maximum(ridge, np.maximum(f, st(.05, .035, np.hypot(abs(a) - .37, abs(b) - .37)) * .8))
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
def img(name, c, q=88, data=False):
    p = f'{TMP}/{name}.jpg'; Image.fromarray((np.clip(c if data else srgb(np.clip(c, 0, 1)), 0, 1) * 255 + .5).astype('u1')).save(p, quality=q, subsampling=0 if data else 2); i = bpy.data.images.load(p); i.name = name; i.pack(); i.filepath = i.filepath_raw = f'//{name}.jpg'
    for f in i.packed_files: f.filepath = f'//{name}.jpg'
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def nrm(h, k): gy, gx = np.gradient(h * k); n = np.stack([-gx, gy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def grid(px): return np.meshgrid((np.arange(int(W * px), dtype='f4') + .5) / px, (np.arange(int(H * px), dtype='f4') + .5) / px)

# ── 재질
def mat(name, base=None, normal=None, color=(1, 1, 1), rough=.9, metal=0, emis=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Specular IOR Level'].default_value = .35
    if base: t = nt.nodes.new('ShaderNodeTexImage'); t.image = base; t.location = (-600, 200); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if normal: t = nt.nodes.new('ShaderNodeTexImage'); t.image = normal; t.location = (-800, -200); n = nt.nodes.new('ShaderNodeNormalMap'); n.location = (-400, -200); nt.links.new(t.outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], b.inputs['Normal'])
    if emis: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emis
    return m
F = .5 if FAST else 1
NAME = {'hae': 'Haerye', 'eon': 'Eonhae'}
def sheet(leaf, px, q):                                                 # 펼친 종이 한 장: 왼쪽 절반이 뒷면, 오른쪽 절반이 앞면, 가운데가 접히는 자리
    x, y = grid(px); a = inked(leaf * 2 + 1, True, x, y, px, leaf + 1); b = inked(leaf * 2, False, x, y, px, leaf + 1); c = np.concatenate([a[0], b[0]], 1); h = np.concatenate([a[1], b[1]], 1); s = Image.fromarray(h).resize((int(W * 2 * px * .55), int(H * px * .55)), Image.BILINEAR); nm = f'{KEY}_leaf_{leaf + 1:02d}'; return mat(f'{NAME[KEY]}_Paper_{leaf + 1:02d}', img(nm, c, q), img(nm + '_normal', nrm(np.asarray(s), 1.1), 82, True), rough=.93)
def cover_tex(front, px):
    x, y = grid(px); p, ph = hanji(x * 1.3, y * 1.3, 40 + front, np.full(x.shape, 99., 'f4'), .2); n = neung(x, y - .6); sp = smp(NZ[0], x / 14 + front * .4, y / 14); sm = smp(NZ[1], x / 37 + .2, y / 37); c = mix(*((V(.38, .225, .062), V(.50, .32, .105)) if KEY == 'hae' else (V(.300, .165, .052), V(.405, .240, .088))), sp[..., None]) * ((.86 + .3 * (ph + .5)) * (1 + n * .17))[..., None]; c = mix(c, V(.17, .09, .03), ss(.52, .8, sm)[..., None] * .5); q = x if front else W - x; ed = np.minimum(np.minimum(q, H - y), y); c = mix(c, V(.56, .44, .26), (1 - ss(0, .9, ed + (sp - .5) * 1.1))[..., None] * .5); h = n * 1.5 + ph * .35
    if front:
        tw, th, em, tt = (3.5, 14.6, 2.75, '訓民正音') if KEY == 'hae' else (3.7, 19.4, 2.6, '訓民正音諺解'); rx, ry = x - 1.5, y - 1.7; d = np.minimum(np.minimum(rx, tw - rx), np.minimum(ry, th - ry)); c2, h2 = hanji(x + 9, y + 9, 77, np.minimum(np.maximum(d, 0) * 2, 9), .1); w = .75 / px; k = np.maximum(cover(.055 - abs(d - .24), w), cover(.014 - abs(d - .36), w))
        for i, g in enumerate(tt): k = np.maximum(k, cover(gl(np.full(x.shape, GID[g]), (rx - tw / 2) / em + .5, (ry - 1.0 - (i + .5) * em * 1.16) / em + .5) * em + .03, w) * (.8 + .35 * sp))
        o = d > 0; c = np.where(o[..., None], mix(c2, V(.018, .016, .015), np.clip(k, 0, 1)[..., None] * .93), c); h = np.where(o, h2 * .8, h)
    return c, h
px = 64 * F; MT = {}
for KEY in ('hae', 'eon'):
    use(KEY); q = 'Haerye' if KEY == 'hae' else 'Eonhae'; t = [cover_tex(f, px) for f in (True, False)]; m = [mat(f'{q}_Cover_{n}', img(f'{KEY}_cover_{n.lower()}', a[0], 87), img(f'{KEY}_cover_{n.lower()}_normal', nrm(a[1], 1.0), 82, True), rough=.62) for n, a in zip(('Front', 'Back'), t)]; MT[KEY] = [sheet(0, 100 * F, 86), sheet(4, 58 * F, 82), *m]
use('hae'); x, y = grid(px * .7); ci = hanji(x, y, 61, np.full(x.shape, 99., 'f4'), .25)
covI = mat('Cover_Inside', img('cover_inside', ci[0], 84), rough=.93); thr = mat('Thread', color=(.27, .014, .008), rough=.78); edge = mat('Cover_Edge', color=(.42, .30, .15), rough=.9); cut = mat('Paper_Edge', color=(.62, .50, .32), rough=.95)
print('그림', [(i.name, i.size[:], i.packed_file.size // 1000) for i in bpy.data.images], flush=True)

# ── 도형. 웹의 좌표(y 위, z 앞)를 블렌더(z 위, -y 앞)로 옮긴다
B = lambda v, off: np.stack([v[:, 0] + off, -v[:, 2], v[:, 1]], 1)
def mesh(name, v, f, uv, mi, mats, off, coll, smooth=True, dy=0):
    m = bpy.data.meshes.new(name); m.from_pydata((B(np.asarray(v), off) + [0, dy, 0]).tolist(), [], f)
    for k in mats: m.materials.append(k)
    if uv is not None: l = m.uv_layers.new(name='UVMap'); ids = np.empty(len(m.loops), 'i4'); m.loops.foreach_get('vertex_index', ids); l.data.foreach_set('uv', np.asarray(uv, 'f4')[ids].ravel())
    m.polygons.foreach_set('material_index', mi); m.polygons.foreach_set('use_smooth', [smooth] * len(m.polygons)); m.update(); o = bpy.data.objects.new(name, m); coll.objects.link(o); return o
def leaf(i, C, v, f, uv, mi, sheetmat, m_cut):                            # 한 장: 앞면, 둥근 접힘, 뒷면과 위아래 잘린 면
    cov = i in (0, NL - 1); C = np.array(C).reshape(-1, 3); nk = len(C); h = (CV['CT'] if cov else CV['TH'] * .93) / 2; ex = .0016 if cov else 0; ring = [(k, 0.) for k in range(nk)] + [(nk - 1, j / 5 * math.pi) for j in range(1, 5)] + [(k, math.pi) for k in range(nk - 1, -1, -1)]; o = len(v)
    for t in (0, 1):
        for k, an in ring:
            x, y, a = C[k]; d = np.array([-math.cos(a), math.sin(a)]); m = np.array([math.sin(a), math.cos(a)]); p = C[k][:2] + (m * math.cos(an) + d * math.sin(an)) * h + d * (.0012 if cov and k == nk - 1 else 0); v.append((p[0], p[1], (t - .5) * (PH + 2 * ex))); s = KS[k]; q = CV['PW'] - s; front = an < math.pi / 2
            if cov: X = q if front else CV['PW'] - q; uv.append((X / CV['PW'], 1 - t))
            else: uv.append((.5 + (q if front else -q) / CV['PW'] / 2 + (0 if k < nk - 1 else (math.cos(an) * h) / CV['PW'] / 2), 1 - t))
    n = len(ring)
    for r in range(n - 1): f.append((o + r, o + r + n, o + r + 1 + n, o + r + 1)); mi.append(sheetmat if not cov else (0 if r < nk + 1 else 1))
    for t in (0, 1):                                                     # 위와 아래의 잘린 면
        b0 = len(v)
        for k in range(nk): v += [v[o + t * n + k], v[o + t * n + n - 1 - k]]; uv += [(KS[k] * 9, .02), (KS[k] * 9, .03)]
        for k in range(nk - 1): q = b0 + 2 * k; f.append((q, q + 1, q + 3, q + 2) if t else (q + 1, q, q + 2, q + 3)); mi.append(m_cut)
    b0 = len(v); v += [v[o], v[o + n - 1], v[o + n], v[o + 2 * n - 1]]; uv += [(0, 0), (0, .01), (1, 0), (1, .01)]; f.append((b0, b0 + 1, b0 + 3, b0 + 2)); mi.append(m_cut)
def tube(pts, r, v, f, twist=True):
    pts = np.array(pts, float); P = [pts[0]]
    for a, b in zip(pts, pts[1:]): n = max(1, int(np.linalg.norm(b - a) / .0011)); P += [a + (b - a) * j / n for j in range(1, n + 1)]
    P = np.array(P); tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]; u = np.cross(tg[0], [.3, 1, .2]); s = 0; o = len(v); N = 9
    for i, (p, t) in enumerate(zip(P, tg)):
        u = u - t * u.dot(t); u /= np.linalg.norm(u); w = np.cross(t, u); s += np.linalg.norm(P[i] - P[i - 1]) if i else 0
        for j in range(N): a = j / N * 2 * math.pi; rr = r * (1 + (.16 * math.sin(3 * a + s / .0042 * 2 * math.pi) if twist else 0)); v.append(tuple(p + (u * math.cos(a) + w * math.sin(a)) * rr))
    for i in range(len(P) - 1):
        for j in range(N): a, b = o + i * N + j, o + i * N + (j + 1) % N; f.append((a, b, b + N, a + N))
def book(name, key, st, off, dy):
    use(key); paper1, paperN, covF, covB = MT[key]; c = bpy.data.collections.new(name); SC.collection.children.link(c); L = CV[st]
    for i, n, ms in ((0, 'Front_Cover', [covF, covI, edge]), (NL - 1, 'Back_Cover', [covI, covB, edge])): v, f, uv, mi = [], [], [], []; leaf(i, L[i], v, f, uv, mi, 0, 2); mesh(f'{name}_{n}', v, f, uv, mi, ms, off, c, dy=dy)
    v, f, uv, mi = [], [], [], []; leaf(1, L[1], v, f, uv, mi, 0, 1); mesh(f'{name}_Leaf_01', v, f, uv, mi, [paper1, cut], off, c, dy=dy); v, f, uv, mi = [], [], [], []
    for i in range(2, NL - 1): leaf(i, L[i], v, f, uv, mi, 0, 1)
    mesh(f'{name}_Leaves', v, f, uv, mi, [paperN, cut], off, c, dy=dy); (ax, ay), d, n = CV[st + 'B']; P = lambda s, h, z: (ax + d[0] * s + n[0] * h, ay + d[1] * s + n[1] * h, z); r = .00072; up, lo = T + r * .55, -r * .4; zE = PH / 2 + .0016 + r * .6; v, f = [], []
    tube([P(S0 - .003, lo, -zE), P(S0, lo, -zE), P(S0, up, -zE), P(S0, up, zE), P(S0, lo, zE), P(S0 - .003, lo, zE)], r, v, f); tube([P(S0, lo, -zE), P(S0, lo, zE)], r, v, f)
    for z in (.07, .285, .5, .715, .93): z = (z - .5) * PH; tube([P(S0 + .0004, up + r * .5, z), P(-r * .5, up + r * .3, z), P(-r * .5, lo, z), P(S0, lo, z)], r, v, f)
    mesh(f'{name}_Thread', v, f, None, [0] * len(f), [thr], off, c, dy=dy); return c
# 앞줄이 해례본, 뒷줄이 언해본
book('Haerye_Closed_Book', 'hae', 'closed', -.16, -.22); book('Haerye_Open_Book', 'hae', 'open', .235, -.22); book('Eonhae_Closed_Book', 'eon', 'closed', -.165, .22); book('Eonhae_Open_Book', 'eon', 'open', .25, .22)
for o in bpy.data.objects: o.select_set(True)
if os.environ.get('EXPORT') != '0':
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/hunminjeongeum.glb', use_selection=True, export_apply=True, export_image_format='AUTO'); bpy.ops.wm.usd_export(filepath=OUT + '/hunminjeongeum.usdz', selected_objects_only=True)

# ── .blend에만: 서안 둘, 촛대, 조명, 카메라
c = bpy.data.collections.new('Desk'); SC.collection.children.link(c); wood = mat('Wood', color=(.13, .058, .024), rough=.5); nt = wood.node_tree; b = nt.nodes['Principled BSDF']; tc, mp, wv, cr = (nt.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB')); mp.inputs['Scale'].default_value = (2, 38, 38); wv.inputs['Detail'].default_value = 6; cr.color_ramp.elements[0].color = (.085, .036, .014, 1); cr.color_ramp.elements[1].color = (.21, .10, .042, 1); cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[1].position = .65
for a, d in ((tc.outputs['Object'], mp.inputs[0]), (mp.outputs[0], wv.inputs[0]), (wv.outputs[0], cr.inputs[0]), (cr.outputs[0], b.inputs['Base Color'])): nt.links.new(a, d)
def cube(name, s, p, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p); o = bpy.context.object; o.name = name; o.scale = s; bpy.ops.object.transform_apply(scale=True); k = o.modifiers.new('Bevel', 'BEVEL'); k.width = .003; k.segments = 3; o.data.materials.append(m); [x.objects.unlink(o) for x in o.users_collection]; c.objects.link(o); return o
for i, y in ((1, -.22), (2, .22)): cube(f'Desk_{i}_Top', (1.02, .42, .02), (0, y, -.0101), wood); [cube(f'Desk_{i}_Side_{k}', (.022, .34, .27), (k * .43, y, -.155), wood) for k in (-1, 1)]; cube(f'Desk_{i}_Drawer', (.86, .32, .075), (0, y, -.058), wood)
def lathe(name, pts, m, at): v = [(r * math.cos(a / 40 * 2 * math.pi) + at[0], z + at[2], r * math.sin(a / 40 * 2 * math.pi) - at[1]) for r, z in pts for a in range(40)]; f = [(i * 40 + j, i * 40 + (j + 1) % 40, i * 40 + 40 + (j + 1) % 40, i * 40 + 40 + j) for i in range(len(pts) - 1) for j in range(40)]; return mesh(name, v, f, None, [0] * len(f), [m], 0, c)
at = (.46, -.09, 0); lathe('Candlestick', [(0, 0), (.041, 0), (.044, .003), (.034, .010), (.011, .021), (.0067, .03), (.0067, .13), (.028, .137), (.0335, .145), (.013, .14), (.0125, .156), (0, .156)], mat('Brass', color=(.45, .29, .10), rough=.32, metal=1), at); lathe('Candle', [(.0105, .142), (.0104, .2), (.0092, .2265), (0, .222)], mat('Wax', color=(.76, .58, .30), rough=.55), at); lathe('Flame', [(0, .229), (.0035, .235), (.0042, .243), (.002, .256), (0, .268)], mat('Flame', color=(1, .55, .18), emis=30), at)
def lamp(name, kind, e, p, col, size): l = bpy.data.lights.new(name, kind); l.energy = e; l.color = col; l.shadow_soft_size = size if kind == 'POINT' else l.shadow_soft_size; o = bpy.data.objects.new(name, l); o.location = p; c.objects.link(o); return o
lamp('Candle_Light', 'POINT', 3.2, (.46, -.09, .285), (1, .62, .30), .008); k = lamp('Fill', 'AREA', 9, (-.6, -.3, 1.2), (.85, .9, 1), .5); k.data.size = .8; k.rotation_euler = (math.radians(12), math.radians(-25), 0)
w = bpy.data.worlds.new('World'); SC.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.03, .025, .02, 1); cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); c.objects.link(cam); cam.location = (.14, -1.12, 1.18); from mathutils import Vector
cam.rotation_euler = (Vector((.02, .03, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 38; cam.data.clip_start = .01; SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1280, 800; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'
bpy.context.preferences.filepaths.save_version = 0
if os.environ.get('EXPORT') != '0': outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/hunminjeongeum.blend', compress=True)
if os.environ.get('SHOT'): SC.cycles.samples = 24; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
print('폴리곤', sum(len(m.polygons) for m in bpy.data.meshes), [(e, os.path.getsize(f'{OUT}/hunminjeongeum.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/hunminjeongeum.{e}')])
