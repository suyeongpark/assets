"""경복궁 모델의 공통 부품: 무늬, 재질, 조각 모으기, 기와지붕, 공포, 창호, 현판, 돌난간. palace.py 와 다른 스크립트가 함께 쓴다."""
import bpy, bmesh, sys, os, time, json, tempfile, numpy as np
from math import pi, cos, sin, ceil, hypot, atan2, sqrt
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)))
PREVIEW, ONLY = os.environ.get('PREVIEW'), os.environ.get('ONLY'); NOEXPORT = bool(PREVIEW or os.environ.get('NOEXPORT')); T0 = time.time()
CH = .3077   # 1척. 근정전 정면 98척 = 30.15m 에서
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
PALACE, AROUND = coll('Palace'), coll('Surroundings'); TMP = tempfile.mkdtemp()

# ───────────────────────────── 1. 무늬: 단청, 창살, 기와, 돌을 모두 그려서 만든다
C = dict(noerok=(44, 82, 66), dark=(26, 50, 42), leaf=(88, 126, 88), red=(108, 42, 35), verm=(196, 92, 66), blue=(42, 66, 138), sky=(92, 140, 200), white=(214, 208, 192), pink=(226, 146, 138), ochre=(214, 164, 62), black=(20, 19, 20), brown=(74, 34, 28), paper=(232, 226, 206), tile=(52, 53, 56), iron=(36, 36, 38), frame=(96, 136, 92), gray=(112, 109, 102))
AW, AH, SS = 2048, 1400, 2; REG = {}
atlas = Image.new('RGB', (AW*SS, AH*SS), C['dark']); D = ImageDraw.Draw(atlas)
def region(n, x, y, w, h, bg=None):
    REG[n] = (x, y, w, h)
    if bg: D.rectangle([x*SS, y*SS, (x+w)*SS, (y+h)*SS], fill=C.get(bg, bg) if isinstance(bg, str) else bg)
    return lambda px, py: ((x+px)*SS, (y+py)*SS)
for i, n in enumerate(C): region(n, i*64, 0, 64, 64, n)
def flower(cx, cy, r, petals=8, cols=('red', 'white', 'pink', 'verm', 'ochre'), bg='noerok'):
    f = lambda a, b, rr, c: D.ellipse([a-rr, b-rr, a+rr, b+rr], fill=C[c])
    f(cx, cy, r, bg)
    for k, (q, s) in enumerate(((.62, .36), (.60, .29), (.56, .21), (.40, .15))):
        for i in range(petals): a = (i+.5*(k == 3))/petals*2*pi; f(cx+cos(a)*r*q, cy+sin(a)*r*q, r*s, cols[k])
    f(cx, cy, r*.24, cols[4]); f(cx, cy, r*.12, cols[0])
def meori(P, x, y, w, h, flip):
    """머리초: 기둥 쪽부터 띠, 연꽃, 물결 휘 순서"""
    X = lambda u: x+(w-u*w if flip else u*w)
    def rect(a, b, c): p, q = P(X(a), y), P(X(b), y+h); D.rectangle([min(p[0], q[0]), p[1], max(p[0], q[0]), q[1]], fill=C[c])
    def chev(a, t, c, amp=.07):
        pts = [];  n = 24
        for i in range(n+1): v = i/n; pts.append(P(X(a+amp*abs(sin(v*pi*2))), y+v*h))
        for i in range(n+1): v = 1-i/n; pts.append(P(X(a+t+amp*abs(sin(v*pi*2))), y+v*h))
        D.polygon(pts, fill=C[c])
    rect(0, .92, 'noerok')
    for a, b, c in ((0, .03, 'black'), (.03, .07, 'verm'), (.07, .085, 'white'), (.085, .13, 'blue'), (.13, .145, 'white'), (.145, .18, 'red')): rect(a, b, c)
    for a, t, c in ((.92, .05, 'dark'), (.88, .045, 'white'), (.83, .05, 'blue'), (.79, .04, 'sky'), (.76, .03, 'white'), (.70, .06, 'red'), (.66, .04, 'verm'), (.63, .03, 'pink'), (.60, .03, 'white'), (.55, .05, 'dark')): chev(a-.07, t, c)
    r = h*.44*SS; cx, cy = P(X(.33), y+h/2); s = -1 if flip else 1
    for q, c in ((1.18, 'blue'), (1.08, 'sky'), (.98, 'leaf')): D.ellipse([cx-r*q*1.25, cy-r*q, cx+r*q*1.25, cy+r*q], fill=C[c])
    flower(cx, cy, r*.86, 8, bg='red'); flower(P(X(.50), y+h*.24)[0], P(0, y+h*.24)[1], r*.33, 6, bg='blue'); flower(P(X(.50), y+h*.76)[0], P(0, y+h*.76)[1], r*.33, 6, bg='blue')
for n, y, h, e in (('beam', 64, 168, 560), ('beam2', 232, 96, 420)):
    P = region(n, 0, y, 2048, h, 'noerok'); D.rectangle([*P(0, 0), *P(2048, h*.09)], fill=C['leaf']); D.rectangle([*P(0, h*.09), *P(2048, h*.13)], fill=C['white']); D.rectangle([*P(0, h*.88), *P(2048, h*.94)], fill=C['blue']); D.rectangle([*P(0, h*.84), *P(2048, h*.88)], fill=C['white'])
    meori(P, 0, 0, e, h, False); meori(P, 2048-e, 0, e, h, True)
def lattice(n, x, y, w, h, solid, step, kind):
    """창호 한 짝: 초록 틀, 꽃살 또는 빗살, 흰 종이, 쇠장식. solid: 아래 궁판 높이"""
    P = region(n, x, y, w, h, 'frame'); m = 16; D.rectangle([*P(m, m), *P(w-m, h-m-solid)], fill=C['paper']); a, b, c, d = m, m, w-m, h-m-solid; im = Image.new('L', ((c-a)*SS, (d-b)*SS), 0); q = ImageDraw.Draw(im); W, H = im.size; t = int(step*SS*.16)
    for k in np.arange(-H, W+H, step*SS): q.line([(k, 0), (k+H*.577 if kind == 'flower' else k+H, H)], fill=255, width=t); q.line([(k, H), (k+H*.577 if kind == 'flower' else k+H, 0)], fill=255, width=t)
    if kind == 'flower':
        for j, v in enumerate(np.arange(0, H, step*SS*.866)):
            q.line([(0, v), (W, v)], fill=255, width=t)
            for u in np.arange((j % 2)*step*SS/2, W+1, step*SS): r = step*SS*.23; q.ellipse([u-r, v-r, u+r, v+r], fill=255)
    atlas.paste(Image.new('RGB', im.size, (68, 110, 72)), P(a, b), im); D.rectangle([*P(a, b), *P(c, d)], outline=(60, 104, 66), width=3*SS)
    if solid:
        for u, v in ((d+10, d+solid*.36), (d+solid*.36+10, h-m)): D.rectangle([*P(m, u), *P(w-m, v)], fill=(84, 138, 86), outline=(52, 92, 60), width=2*SS)
        for yy in (d+4, h-26, 60, d*.5):
            for xx in (0, w-30): D.rectangle([*P(xx, yy), *P(xx+30, yy+9)], fill=C['iron'])
        for xx in (0, w-9): D.rectangle([*P(xx, d+4), *P(xx+9, h)], fill=C['iron'])
lattice('door', 0, 328, 320, 560, 150, 30, 'flower'); lattice('window', 320, 328, 320, 200, 0, 22, 'x'); lattice('transom', 640, 328, 512, 160, 0, 22, 'x')
P = region('panel', 320, 528, 320, 320, 'dark')      # 포벽: 붉은 테 안에 넝쿨
for q, c in ((0, 'red'), (14, 'pink'), (22, 'dark')): D.polygon([P(20+q, 310), P(60+q, 150), P(110+q*.6, 60+q), P(160, 20+q*1.6), P(210-q*.6, 60+q), P(260-q, 150), P(300-q, 310)], fill=C[c])
for k in range(5):
    a = 160+(k-2)*46; b = 230-28*(2-abs(k-2)); D.arc([*P(a-24, b-24), *P(a+24, b+24)], 160, 520, fill=C['leaf'], width=6*SS); D.arc([*P(a-13, b-13), *P(a+13, b+13)], 0, 300, fill=C['sky'], width=5*SS)
flower(*P(160, 265), 36*SS, 8, bg='blue')
def bricks(P, w, h, a, b, col, joint, W=30, H=13):
    D.rectangle([*P(a, 0), *P(b, h)], fill=joint)
    for j in range(int(h/H)+1):
        for u in np.arange(a-W*(j % 2)/2, b, W):
            k = 1+.25*(((int(u)*7+j*13) % 10)/10-.5); p, q = P(max(a, u+1.2), min(h, j*H+1)), P(min(b, u+W-1.2), min(h, j*H+H-1.2))
            if q[0] > p[0] and q[1] > p[1]: D.rectangle([*p, *q], fill=tuple(int(v*k) for v in col))
def maze(P, x0, y0, w, h, dot=True):
    D.rectangle([*P(x0-7, y0-7), *P(x0+w+7, y0+h+7)], fill=(196, 190, 178)); D.rectangle([*P(x0, y0), *P(x0+w, y0+h)], fill=C['white']); red = (150, 78, 60)
    if dot:
        for i in range(4): m = 8+i*17; D.rectangle([*P(x0+m, y0+m), *P(x0+w-m, y0+h-m)], outline=red, width=6*SS)
        for i in range(4):
            m = 8+i*17; g = 11
            for u, v in ((x0+w/2, y0+m), (x0+w/2, y0+h-m), (x0+m, y0+h/2), (x0+w-m, y0+h/2)): D.rectangle([*P(u-g, v-g), *P(u+g, v+g)], fill=C['white'] if i % 2 else red)
        D.ellipse([*P(x0+w/2-34, y0+h/2-34), *P(x0+w/2+34, y0+h/2+34)], fill=C['white']); D.ellipse([*P(x0+w/2-9, y0+h/2-9), *P(x0+w/2+9, y0+h/2+9)], fill=(60, 60, 66))
    else:
        for j in range(9):
            for i in range(4): u = x0+8+i*(w-16)/3.6-(j % 2)*22; D.rectangle([*P(max(x0+4, u), y0+8+j*(h-14)/9), *P(min(x0+w-4, u+w/5), y0+8+j*(h-14)/9+12)], fill=(88, 88, 92))
for n, x, dot in (('parapet', 640, True), ('parapet2', 0, False)):
    y = 488 if dot else 1040; P = region(n, x, y, 500, 268); bricks(P, 500, 268, 0, 500, (66, 68, 74), (128, 126, 122)); maze(P, 132, 16, 236, 236, dot) if dot else maze(P, 150, 16, 200, 236, dot)
P = region('flower', 1152, 328, 124, 124, 'noerok'); flower(*P(62, 62), 62*SS, 8, ('white', 'verm', 'white', 'red', 'ochre'), 'dark')
P = region('flyend', 1280, 328, 124, 124, 'white'); D.rectangle([*P(12, 12), *P(112, 112)], fill=C['noerok']); flower(*P(62, 62), 46*SS, 4, ('white', 'white', 'leaf', 'white', 'verm'), 'noerok')
P = region('disc', 1408, 328, 124, 124, (70, 73, 78))
for r, c in ((60, (92, 95, 99)), (50, (52, 54, 58)), (44, (84, 87, 91))): D.ellipse([*P(62-r, 62-r), *P(62+r, 62+r)], fill=c)
for r in (34, 18): D.ellipse([*P(62-r, 62-r), *P(62+r, 62+r)], outline=(44, 46, 50), width=5*SS)
D.line([P(62, 20), P(62, 104)], fill=(44, 46, 50), width=5*SS); D.line([P(20, 62), P(104, 62)], fill=(44, 46, 50), width=5*SS)
P = region('drip', 1536, 328, 192, 124, (62, 65, 70)); D.rectangle([*P(6, 8), *P(186, 116)], outline=(94, 97, 101), width=6*SS)
for i in range(4): D.arc([*P(18+i*40, 34), *P(58+i*40, 88)], 20*i, 280+20*i, fill=(100, 103, 107), width=6*SS)
P = region('rafter', 1152, 456, 252, 60, 'noerok')
for a, b, c in ((150, 158, 'white'), (158, 174, 'blue'), (174, 180, 'white'), (180, 200, 'verm'), (200, 206, 'white'), (206, 224, 'leaf'), (224, 230, 'black'), (230, 252, 'verm')): D.rectangle([*P(a, 0), *P(b, 60)], fill=C[c])
P = region('fly', 1408, 456, 252, 60, 'noerok')
for a, b, c in ((170, 178, 'white'), (178, 200, 'verm'), (200, 206, 'white'), (206, 252, 'leaf')): D.rectangle([*P(a, 0), *P(b, 60)], fill=C[c])
for n, x, a in (('arm', 1152, 'noerok'), ('tongue', 1408, 'dark')):
    P = region(n, x, 520, 252, 92, a); D.rectangle([*P(0, 0), *P(252, 92)], outline=C['leaf'], width=9*SS); D.rectangle([*P(12, 12), *P(240, 80)], outline=C['white'], width=3*SS)
    for i in range(4): D.arc([*P(24+i*54, 26), *P(66+i*54, 68)], 0, 270, fill=C['verm' if a == 'dark' else 'leaf'], width=6*SS)
P = region('ceil', 1664, 456, 256, 256, 'red'); D.rectangle([*P(26, 26), *P(230, 230)], fill=C['leaf']); D.rectangle([*P(36, 36), *P(220, 220)], fill=C['noerok']); flower(*P(128, 128), 84*SS, 8, bg='dark')
P = region('gate', 0, 892, 320, 144, (128, 40, 34))
for i in range(6): D.line([P(i*64, 0), P(i*64, 144)], fill=(92, 28, 24), width=3*SS)
for v in (26, 118): D.rectangle([*P(0, v-15), *P(320, v+15)], fill=C['iron']); [D.ellipse([*P(16+i*32-7, v-7), *P(16+i*32+7, v+7)], fill=(96, 92, 86)) for i in range(10)]
P = region('sunmoon', 640, 764, 640, 320, (40, 66, 128))      # 일월오봉도
D.ellipse([*P(110, 30), *P(170, 90)], fill=(240, 238, 226)); D.ellipse([*P(470, 30), *P(530, 90)], fill=(214, 56, 40))
for cx, h, w in ((200, 150, 130), (440, 150, 130), (80, 110, 130), (560, 110, 130), (320, 60, 150)):
    for q, c in ((0, (32, 92, 72)), (12, (74, 150, 108)), (26, (40, 104, 100))): D.polygon([P(cx-w+q*1.6, 270), P(cx-w*.45+q, h+60+q), P(cx-w*.18, h+q*1.6), P(cx+w*.18, h+q*1.6), P(cx+w*.45-q, h+60+q), P(cx+w-q*1.6, 270)], fill=c)
for j in range(4):
    for i in range(17): D.ellipse([*P(i*40-20+(j % 2)*20, 250+j*20), *P(i*40+22+(j % 2)*20, 292+j*20)], fill=(30, 70, 120), outline=(214, 226, 230), width=3*SS)
for s in (30, 610): D.rectangle([*P(s-7, 150), *P(s+7, 260)], fill=(140, 60, 44)); [D.ellipse([*P(s-46, 110+k*36), *P(s+46, 144+k*36)], fill=(44, 116, 70)) for k in range(3)]
P = region('screen', 1290, 720, 420, 300, (60, 26, 22))      # 경회루 안쪽 분합문
for i in range(4):
    D.rectangle([*P(8+i*103, 8), *P(103+i*103, 292)], fill=(52, 76, 54)); D.rectangle([*P(16+i*103, 16), *P(95+i*103, 200)], fill=(112, 104, 84))
    for u in range(5): D.line([P(16+i*103+u*20, 16), P(16+i*103+u*20, 200)], fill=(68, 110, 72), width=4*SS)
    for v in range(10): D.line([P(16+i*103, 16+v*20), P(95+i*103, 16+v*20)], fill=(68, 110, 72), width=4*SS)
P = region('nakyang', 1290, 1024, 420, 60, (62, 120, 150))
for i in range(11): D.ellipse([*P(i*40, 8), *P(i*40+36, 52)], outline=C[('verm', 'white', 'leaf')[i % 3]], width=6*SS)
P = region('cwall', 640, 1090, 640, 300, (228, 220, 200))      # 행각 바깥벽: 사고석, 벽돌, 붉은 틀과 창
rg = np.random.default_rng(5)
D.rectangle([*P(0, 178), *P(640, 300)], fill=(224, 220, 210))
for j in range(4):
    for i in range(15): k = rg.integers(-14, 14); D.rectangle([*P(i*43+3-(j % 2)*20, 181+j*30), *P(i*43+40-(j % 2)*20, 207+j*30)], fill=(150+k, 142+k, 130+k))
for i in range(3): a = 70+i*180; D.rectangle([*P(a, 40), *P(a+140, 140)], fill=C['red']); D.rectangle([*P(a+10, 50), *P(a+130, 130)], fill=C['frame']); [D.rectangle([*P(a+16+u*14, 54), *P(a+25+u*14, 126)], fill=(52, 50, 46)) for u in range(8)]
D.rectangle([*P(0, 0), *P(640, 20)], fill=C['red']); D.rectangle([*P(0, 162), *P(640, 178)], fill=C['red'])
atlas = atlas.resize((AW, AH), Image.LANCZOS); an = np.asarray(atlas).astype(np.float32); an *= 1+.05*np.random.default_rng(1).normal(size=an.shape[:2])[..., None]; atlas = Image.fromarray(np.clip(an, 0, 255).astype(np.uint8))
def fnoise(n, seed, o=5):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for k in range(o): m = 4*2**k; g = r.random((m, m)); s += a*np.asarray(Image.fromarray(np.tile(g, (3, 3)).astype(np.float32)).resize((3*n, 3*n), Image.BICUBIC))[n:2*n, n:2*n]; a *= .55
    return (s-s.min())/(s.max()-s.min())
def ashlar(n, rows, cols, joint, base, var, jc, seed, jitter=.25):
    """이음매가 이어지는 돌쌓기 무늬"""
    r = np.random.default_rng(seed); im = Image.new('RGB', (n, n), jc); d = ImageDraw.Draw(im); h = n/rows
    for j in range(rows):
        w = r.random(cols)*jitter*2+1-jitter; e = np.concatenate([[0], np.cumsum(w)/w.sum()])*n; o = r.random()*n/cols
        for i in range(cols):
            k = 1+(r.random()-.5)*var; c = tuple(int(min(255, v*k*(1+(r.random()-.5)*.03))) for v in base)
            for s in (-n, 0, n): d.rectangle([e[i]+o+joint+s, j*h+joint, e[i+1]+o-joint+s, (j+1)*h-joint], fill=c)
    return im
def rough(im, seed, a): x = np.asarray(im).astype(np.float32)*(1+a*(fnoise(im.width, seed)[..., None]-.5)+.04*np.random.default_rng(seed).normal(size=(im.width, im.width, 1))); return Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))
def paving(n, seed):      # 박석: 크기가 제각각인 얇은 돌
    r = np.random.default_rng(seed); im = Image.new('RGB', (n, n), (112, 102, 86)); d = ImageDraw.Draw(im); y = 0; hs = r.random(13)*.7+.65; hs = hs/hs.sum()*n
    for h in hs:
        w = r.random(10)*1.0+.5; w = w/w.sum()*n; x = r.random()*n
        for q in w:
            k = 1+(r.random()-.5)*.20; c = tuple(int(v*k) for v in (166, 157, 140)); j = lambda: r.random()*3+1
            p = [(x+j(), y+j()), (x+q-j(), y+j()), (x+q-j(), y+h-j()), (x+j(), y+h-j())]
            for s in (-n, 0): d.polygon([(a+s, b) for a, b in p], fill=c)
            x = x+q if x+q < n else x+q-n
            if x < q:
                for s in (0,): d.polygon([(a-n, b) for a, b in p], fill=c)
        y += h
    return im
def tiletex():
    im = Image.new('RGB', (64, 256), (74, 75, 77)); d = ImageDraw.Draw(im)
    for j in range(4): k = (0, 7, -5, 3)[j]; d.rectangle([0, j*64, 64, j*64+63], fill=(74+k, 75+k, 77+k)); d.rectangle([0, j*64+58, 64, j*64+63], fill=(40, 41, 43)); d.rectangle([0, j*64, 64, j*64+4], fill=(92, 93, 95))
    return im
def rowtex():      # 단순한 지붕용: 기와 네 줄의 둥근 음영까지 그려 넣은 무늬
    x = (np.arange(256) % 64)/64; k = np.where(abs(x-.5) < .30, .62+.62*np.sqrt(np.clip(1-((x-.5)/.30)**2, 0, 1)), .50); y = (np.arange(256) % 64)/64; q = np.where(y > .92, .72, 1.); a = np.stack([k[None]*q[:, None]*c for c in (74, 75, 78)], 2); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
TEX = dict(Deco=(atlas, None), Stone=(rough(ashlar(1024, 4, 3, 1.6, (186, 178, 162), .13, (150, 142, 128), 3), 11, .16), (3.6, 2.4)), Sago=(rough(ashlar(512, 12, 9, 3.2, (172, 165, 152), .22, (200, 195, 184), 4, .12), 12, .14), (2.7, 2.4)),
           Paving=(rough(paving(1024, 6), 13, .25), (11., 11.)), Tile=(tiletex(), None), Soil=(rough(Image.new('RGB', (512, 512), (186, 166, 134)), 14, .16), (16., 16.)), Granite=(rough(Image.new('RGB', (256, 256), (182, 175, 160)), 15, .22), (1.6, 1.6)))
TEX['TileF'] = (rowtex(), None)
# ── 둘째 무늬 판: 전각 안, 국립민속박물관, 꽃담과 굴뚝
SZ = {}; A2 = 2048; REG1 = set(REG); atlas = Image.new('RGB', (A2*SS, A2*SS), C['dark']); D = ImageDraw.Draw(atlas)
C.update(gold=(222, 166, 52), deep=(24, 40, 92), jade=(62, 128, 104), rust=(168, 74, 44), cream=(226, 214, 184), glaze=(24, 82, 80), brick=(150, 92, 66), graybrick=(104, 106, 108), lacquer=(150, 34, 26), wood=(104, 62, 40), navy=(20, 28, 52), skin=(206, 164, 130), lime=(222, 218, 206), moss=(92, 112, 60), ember=(176, 82, 44))
for i, n in enumerate(['gold', 'deep', 'jade', 'rust', 'cream', 'glaze', 'brick', 'graybrick', 'lacquer', 'wood', 'navy', 'skin', 'lime', 'moss']): region('c_'+n, i*64, 0, 64, 64, n)
def ell(P, x, y, rx, ry, c, w=0): D.ellipse([*P(x-rx, y-ry), *P(x+rx, y+ry)], **(dict(outline=C.get(c, c), width=int(w*SS)) if w else dict(fill=C.get(c, c))))
def poly(P, pts, c): D.polygon([P(*q) for q in pts], fill=C.get(c, c))
def rect(P, a, b, c, d, col, w=0): D.rectangle([*P(a, b), *P(c, d)], **(dict(outline=C.get(col, col), width=int(w*SS)) if w else dict(fill=C.get(col, col))))
def curve(P, pts, c, w): D.line([P(*q) for q in pts], fill=C.get(c, c), width=max(1, int(w*SS)), joint='curve')
def curl(P, x, y, r, c, w, a0=0., turns=1.4, s=1): curve(P, [(x+r*(1-t*.82)*cos(a0+s*t*turns*2*pi), y+r*(1-t*.82)*sin(a0+s*t*turns*2*pi)) for t in np.linspace(0, 1, 26)], c, w)
def cloudlet(P, x, y, r, c, line='white'):
    for a, b, q in ((-1.1, .15, .55), (1.1, .15, .55), (0, -.25, .8), (-.5, .35, .5), (.55, .35, .5)): ell(P, x+a*r, y+b*r, q*r, q*r*.72, c)
    for a in (-.55, .55): curl(P, x+a*r, y, r*.42, line, max(1.2, r*.09), pi*(a > 0), 1.1, 1 if a > 0 else -1)
rr = np.random.default_rng(21)
P = region('irwol', 0, 64, 1000, 600, (26, 44, 104))      # 일월오봉도: 새로 그린 것. 다섯 봉우리, 해와 달, 폭포, 소나무, 물결
for k in range(60): rect(P, 0, k*9, 1000, k*9+9, tuple(int(a+(b-a)*k/60) for a, b in zip((18, 32, 88), (52, 82, 150))))
ell(P, 215, 92, 40, 40, (238, 236, 222)); ell(P, 785, 92, 40, 40, (206, 44, 32))
def peak(cx, base, h, w, cols):
    top = base-h; n = 7
    for j in range(n):
        q = j/n; ww = w*(1-q*.86); prof = lambda t, s: cx+s*ww*(t**.62)*(1+.05*sin(t*9+j)); T = np.linspace(0, 1, 16); y0 = top+q*h*.55
        poly(P, [(prof(t, -1), y0+t*(base-y0)) for t in T]+[(prof(t, 1), y0+t*(base-y0)) for t in T[::-1]], cols[j % len(cols)] if j else (204, 178, 88))
    for s in (-1, 1):
        for i in range(5): t = .25+i*.15; curve(P, [(cx+s*w*(t*.72), base-h*(.86-t*.75)), (cx+s*w*(t*.80), base-h*(.70-t*.72)), (cx+s*w*(t*.72), base-h*(.52-t*.60))], (20, 74, 66), 2)
G5 = [(36, 104, 88), (68, 142, 104), (118, 164, 96), (46, 118, 108), (84, 150, 118), (34, 96, 92)]
for cx, h, w in ((110, 250, 190), (890, 250, 190), (290, 320, 190), (710, 320, 190), (500, 400, 230)): peak(cx, 500, h, w, G5)
for x in (356, 644):      # 두 줄기 폭포
    poly(P, [(x-9, 300), (x+9, 300), (x+15, 380), (x+4, 400), (x+26, 505), (x-26, 505), (x-8, 400), (x-15, 380)], (226, 234, 232))
    for i in (-1, 0, 1): curve(P, [(x+i*5, 306), (x+i*8, 380), (x+i*12, 500)], (120, 164, 190), 1.6)
for j in range(5):
    for i in range(26): x, y = i*42-20+(j % 2)*21, 505+j*21; ell(P, x+20, y+18, 23, 23, (28, 74, 132)); ell(P, x+20, y+18, 21, 21, (212, 226, 230), 2.2); ell(P, x+20, y+18, 13, 13, (150, 190, 214), 2)
for s in (-1, 1):
    for k, (x, y0) in enumerate(((60, 210), (135, 262))):
        X = x if s < 0 else 1000-x; curve(P, [(X, 520), (X+s*-10, 440), (X+s*8, 360), (X, y0)], (150, 66, 42), 17-k*4)
        for i in range(6): a, b = X+(rr.random()-.5)*96, y0+i*31-14; ell(P, a, b, 46, 17, (22, 82, 54)); ell(P, a, b-4, 40, 10, (58, 132, 72))
rect(P, 0, 0, 1000, 600, (126, 62, 34), 9); rect(P, 9, 9, 991, 591, 'gold', 3)
P = region('dragon', 1008, 64, 480, 400, (30, 48, 44))      # 천장 가운데: 구름 (용은 조각으로 따로 만든다)
for i in range(48): cloudlet(P, 34+(i % 8)*58+(i//8 % 2)*26-13+rr.random()*8, 34+(i//8)*66+rr.random()*8, 19+rr.random()*5, ('leaf', 'red', 'blue', 'jade', 'ochre')[(i*2+i//8) % 5])
rect(P, 0, 0, 480, 400, 'verm', 8); rect(P, 8, 8, 472, 392, 'white', 2)
def coffer(n, x, y, frame, field, ring, petals):      # 우물반자 한 칸
    P = region(n, x, y, 192, 192, frame); rect(P, 12, 12, 180, 180, 'white', 2); rect(P, 18, 18, 174, 174, field); rect(P, 24, 24, 168, 168, ring, 3)
    for a in (0, 1):
        for b in (0, 1): curl(P, 42+a*108, 42+b*108, 15, 'white', 2.4, a*pi, 1.2, 1 if a == b else -1); ell(P, 42+a*108, 42+b*108, 4, 4, 'verm')
    flower(*P(96, 96), 56*SS, 8, petals, field)
coffer('cofG', 1496, 64, 'noerok', 'red', 'leaf', ('leaf', 'white', 'sky', 'blue', 'ochre')); coffer('cofR', 1692, 64, 'rust', 'ember', 'leaf', ('noerok', 'white', 'ochre', 'verm', 'gold')); coffer('cofH', 1496, 260, 'red', 'noerok', 'leaf', ('blue', 'white', 'pink', 'verm', 'ochre'))
P = region('slots', 1692, 260, 352, 96, 'red')      # 고주 사이의 뚫린 널
rect(P, 0, 0, 352, 9, 'noerok'); rect(P, 0, 87, 352, 96, 'noerok'); rect(P, 0, 9, 352, 12, 'white'); rect(P, 0, 84, 352, 87, 'white')
for i in range(4): x = 44+i*88; rect(P, x-34, 30, x+34, 66, 'leaf', 3); [ell(P, x+u, 48, 8.5, 12, 'cream') for u in (-20, 0, 20)]
P = region('frieze', 1692, 360, 352, 96, 'noerok')      # 띠 장식: 물결과 연꽃
for i in range(8): x = i*44+22; ell(P, x, 96, 26, 44, 'white'); ell(P, x, 96, 22, 38, ('verm', 'blue')[i % 2]); ell(P, x, 96, 14, 26, 'pink' if i % 2 == 0 else 'sky'); ell(P, x, 96, 6, 12, 'ochre'); ell(P, x+22, 26, 9, 9, 'ochre'); ell(P, x+22, 26, 4, 4, 'red')
rect(P, 0, 0, 352, 8, 'blue'); rect(P, 0, 8, 352, 12, 'white')
P = region('danga', 1008, 472, 480, 150, 'lacquer')      # 닫집의 널: 금빛 구름 무늬
for i in range(3):
    x = i*160; rect(P, x+10, 10, x+150, 140, 'noerok'); rect(P, x+10, 10, x+150, 140, 'gold', 3)
    for v in (45, 105): rect(P, x+30, v-14, x+130, v+14, 'red'); [curl(P, x+80+u*30, v, 11, 'gold', 3, 0, 1.1, 1) for u in (-1, 0, 1)]
P = region('fringe', 1008, 626, 480, 80, 'dark')      # 닫집 밑의 술과 낙양
for i in range(10): x = i*48+24; poly(P, [(x-24, 0), (x+24, 0), (x+18, 38), (x, 70), (x-18, 38)], ('leaf', 'gold')[i % 2]); poly(P, [(x-17, 6), (x+17, 6), (x+12, 34), (x, 56), (x-12, 34)], ('red', 'noerok')[i % 2]); ell(P, x, 24, 8, 8, 'gold'); ell(P, x, 66, 5, 8, 'verm')
P = region('throne', 1496, 460, 260, 300, 'lacquer')      # 어좌의 등판
for q, c in ((8, 'gold'), (20, 'gold')): rect(P, q, q, 260-q, 300-q, c, 3)
for j in range(5):
    for i in range(4): cloudlet(P, 50+i*54, 50+j*50, 13, (174, 48, 34), 'gold')
P = region('gokb', 1760, 460, 280, 300, (128, 26, 22))      # 곡병: 붉은 바탕에 금빛 넝쿨
rect(P, 8, 8, 272, 292, 'gold', 4)
for j in range(6):
    for i in range(5): curl(P, 38+i*51, 36+j*46, 19, 'gold', 3, (i+j) % 2*pi, 1.3, 1 if (i+j) % 2 else -1)
P = region('eota', 1008, 710, 480, 60, 'lacquer')      # 어탑 옆면: 테 두른 널
for i in range(4): rect(P, i*120+7, 8, i*120+113, 52, (184, 52, 36)); rect(P, i*120+7, 8, i*120+113, 52, (98, 22, 18), 3)
def grid(P, x0, y0, x1, y1, us, vs, c, w):
    rect(P, x0, y0, x1, y1, 'paper')
    for u in us: rect(P, x0+(x1-x0)*u-w/2, y0, x0+(x1-x0)*u+w/2, y1, c)
    for v in vs: rect(P, x0, y0+(y1-y0)*v-w/2, x1, y0+(y1-y0)*v+w/2, c)
LG = (92, 140, 96)
P = region('ttisal', 0, 672, 150, 380, LG); rect(P, 0, 0, 150, 380, (58, 98, 64), 3); grid(P, 14, 14, 136, 268, np.arange(1, 7)/7, (.05, .10, .15, .42, .47, .52, .57, .85, .90, .95), LG, 4.6)      # 띠살문
rect(P, 14, 282, 136, 366, (112, 158, 108)); rect(P, 14, 282, 136, 366, (58, 98, 64), 3); [rect(P, 0, v, 24, v+7, 'iron') for v in (60, 200, 320)]
P = region('ttibrown', 154, 672, 150, 380, (116, 74, 50)); rect(P, 0, 0, 150, 380, (72, 42, 28), 3); grid(P, 14, 14, 136, 268, np.arange(1, 7)/7, (.05, .10, .15, .42, .47, .52, .57, .85, .90, .95), (104, 64, 42), 4.6); rect(P, 14, 282, 136, 366, (128, 84, 58)); rect(P, 14, 282, 136, 366, (72, 42, 28), 3)      # 칠하지 않은 띠살문
P = region('win', 308, 672, 220, 180, LG); rect(P, 0, 0, 220, 180, (58, 98, 64), 3); grid(P, 12, 12, 104, 168, np.arange(1, 6)/6, (.08, .16, .46, .54, .84, .92), LG, 4.4); grid(P, 116, 12, 208, 168, np.arange(1, 6)/6, (.08, .16, .46, .54, .84, .92), LG, 4.4)
P = region('winbrown', 308, 856, 220, 180, (116, 74, 50)); rect(P, 0, 0, 220, 180, (72, 42, 28), 3); grid(P, 12, 12, 104, 168, np.arange(1, 6)/6, (.08, .16, .46, .54, .84, .92), (104, 64, 42), 4.4); grid(P, 116, 12, 208, 168, np.arange(1, 6)/6, (.08, .16, .46, .54, .84, .92), (104, 64, 42), 4.4)
def wanja(n, x, y, w, h, c, bg='paper'):      # 완자살: 꺾인 살이 서로 물린 무늬
    P = region(n, x, y, w, h, c); m = 10; rect(P, m, m, w-m, h-m, bg); s = 30.; t = 4.6
    for j in range(int((h-2*m)/s)+1):
        for i in range(int((w-2*m)/s)+1):
            u, v = m+i*s, m+j*s; q = lambda a, b, e, f: rect(P, max(m, min(w-m, a)), max(m, min(h-m, b)), min(w-m, max(m, e)), min(h-m, max(m, f)), c)
            if (i+j) % 2: q(u-s*.5, v-t/2, u+s*1.0, v+t/2); q(u+s*.25-t/2, v-s*.5, u+s*.25+t/2, v)
            else: q(u-t/2, v-s*.5, u+t/2, v+s*1.0); q(u, v+s*.25-t/2, u+s*.5, v+s*.25+t/2)
    rect(P, 0, 0, w, h, (50, 84, 56), 3)
wanja('wanja', 532, 672, 300, 240, LG); wanja('wanjaR', 836, 672, 168, 240, (176, 70, 44))
P = region('geumun', 532, 916, 472, 136, LG)      # 거북 무늬 교창
rect(P, 10, 10, 462, 126, 'paper')
for j in range(-1, 5):
    for i in range(-1, 14): x, y = 10+i*38+(j % 2)*19, 10+j*33; curve(P, [(max(10, min(462, x+cos(a)*21)), max(10, min(126, y+sin(a)*21))) for a in np.arange(7)*pi/3+pi/6], LG, 4.4)
P = region('hwabang', 1008, 776, 480, 260, (196, 190, 178))      # 화방벽: 아래 사고석, 위 회색 벽돌
for j in range(4):
    for i in range(11): k = rr.integers(-16, 16); rect(P, max(0, i*46+3-(j % 2)*23), 124+j*34, min(480, i*46+43-(j % 2)*23), 154+j*34, (158+k, 150+k, 138+k))
bricks(lambda a, b: P(a, b), 480, 118, 0, 480, (112, 112, 112), (206, 202, 192), 34, 14)
P = region('kkot', 1496, 764, 548, 272, (206, 178, 140))      # 자경전 꽃담: 주황 벽돌에 무늬 판을 박았다
bricks(P, 548, 272, 0, 548, (176, 104, 66), (222, 206, 176), 40, 13)
for i in range(4):
    x = 14+i*134; rect(P, x, 50, x+106, 222, (226, 212, 182)); rect(P, x, 50, x+106, 222, (150, 82, 52), 5)
    if i == 0: [ell(P, x+53+cos(a)*24, 136+sin(a)*24, 13, 13, (190, 86, 72)) for a in np.arange(6)*pi/3]; ell(P, x+53, 136, 11, 11, 'ochre'); curve(P, [(x+53, 212), (x+46, 180), (x+53, 150)], (74, 100, 62), 6)
    if i == 1: [rect(P, x+16+q*9, 66+q*13, x+90-q*9, 206-q*13, (158, 88, 58), 4) for q in range(4)]
    if i == 2: curve(P, [(x+30, 214), (x+44, 170), (x+34, 130), (x+62, 90)], (96, 66, 44), 7); [ell(P, x+a, b, 9, 8, (222, 170, 160)) for a, b in ((28, 128), (52, 108), (66, 84), (48, 160), (70, 128), (84, 104), (32, 92))]
    if i == 3: [curl(P, x+30+a*46, 92+b*88, 20, (158, 88, 58), 6, a*pi, 1.2, 1 if a == b else -1) for a in (0, 1) for b in (0, 1)]
P = region('sipjang', 0, 1060, 1000, 330, (190, 140, 112))      # 십장생: 해, 구름, 산, 물, 바위, 소나무, 거북, 사슴, 학, 불로초
for k in range(0, 1000, 60): curve(P, [(k, 0), (k, 330)], (178, 128, 102), 1.5)
rect(P, 0, 0, 1000, 330, (128, 70, 50), 10); ell(P, 640, 58, 28, 28, (190, 70, 48))
for x, y in ((90, 60), (330, 46), (820, 70), (540, 90)): cloudlet(P, x, y, 24, (222, 212, 192), (120, 110, 100))
curve(P, [(180, 316), (200, 240), (168, 180), (230, 110)], (112, 64, 44), 20)
for x, y in ((150, 130), (230, 96), (280, 150), (196, 190), (120, 190)): ell(P, x, y, 48, 19, (66, 100, 62)); ell(P, x, y-5, 38, 10, (104, 134, 82))
for x in (430, 480, 530): curve(P, [(x, 300), (x+10, 200), (x, 120)], (96, 120, 74), 7); [curve(P, [(x+4, y), (x+30, y-14)], (96, 120, 74), 5) for y in (150, 190, 230)]
for x, y, s in ((370, 190, 1), (740, 140, -1)): ell(P, x, y, 28, 14, (232, 228, 214)); curve(P, [(x+s*20, y-4), (x+s*40, y-34), (x+s*56, y-32)], (232, 228, 214), 7); curve(P, [(x, y+10), (x-4, y+56)], (70, 60, 54), 4); poly(P, [(x-s*20, y-8), (x-s*62, y-20), (x-s*24, y+8)], (70, 66, 64))
for x, s in ((620, 1), (860, -1)): ell(P, x, 236, 42, 20, (176, 104, 62)); [curve(P, [(x+u, 246), (x+u, 298)], (160, 92, 56), 7) for u in (-28, -14, 16, 30)]; curve(P, [(x+s*36, 230), (x+s*56, 186)], (176, 104, 62), 14); ell(P, x+s*62, 182, 15, 9, (176, 104, 62)); curve(P, [(x+s*58, 176), (x+s*50, 146), (x+s*70, 134)], (110, 72, 50), 5)
for j in range(2):
    for i in range(12): ell(P, 690+i*28-(j % 2)*14, 316+j*8, 16, 12, (128, 140, 140), 3)
ell(P, 740, 292, 24, 12, (96, 92, 74)); ell(P, 330, 296, 26, 13, (96, 92, 74)); [ell(P, 930+a, b, 11, 16, (120, 74, 96)) for a, b in ((0, 90), (18, 106), (-18, 106), (8, 128), (-8, 128))]
P = region('amisan', 1008, 1040, 240, 440, (184, 112, 78))      # 아미산 굴뚝 한 면
bricks(P, 240, 440, 0, 240, (178, 100, 68), (218, 196, 166), 40, 13)
for y0, y1 in ((14, 86), (104, 306), (324, 426)): rect(P, 26, y0, 214, y1, (222, 204, 172)); rect(P, 26, y0, 214, y1, (140, 74, 48), 5)
curve(P, [(120, 298), (110, 240), (126, 190), (116, 140)], (104, 70, 48), 7); [ell(P, a, b, 13, 12, (206, 124, 112)) for a, b in ((88, 170), (150, 160), (120, 132), (80, 220), (156, 214), (130, 250))]; [ell(P, a, b, 13, 7, (96, 118, 74)) for a, b in ((100, 200), (142, 188), (98, 256), (150, 240))]
curl(P, 78, 50, 22, (140, 74, 48), 6); curl(P, 162, 50, 22, (140, 74, 48), 6, pi, 1.4, -1); [curl(P, 120+u*46, 376, 24, (140, 74, 48), 6, (u > 0)*pi, 1.3, 1 if u < 0 else -1) for u in (-1, 1)]; ell(P, 120, 376, 12, 26, (150, 92, 62))
P = region('cloudband', 1252, 1040, 792, 110, (226, 222, 212))      # 박물관 기단의 넝쿨 돋을새김
for i in range(11):
    for q, c, w in ((2.2, (160, 156, 146), 9), (0, (240, 237, 228), 7)): curl(P, 36+i*72+q, 56+q, 32, c, w, (i % 2)*pi, 1.35, 1 if i % 2 else -1)
rect(P, 0, 0, 792, 7, (190, 186, 176)); rect(P, 0, 103, 792, 110, (186, 182, 172))
P = region('glass', 1252, 1156, 390, 150, (34, 56, 66))      # 박물관 창
for i in range(3): rect(P, i*130+6, 8, i*130+124, 142, (44+i*8, 78+i*6, 92)); poly(P, [(i*130+20, 142), (i*130+70, 8), (i*130+96, 8), (i*130+46, 142)], (66, 104, 118)); rect(P, i*130, 0, i*130+6, 150, (28, 32, 34))
P = region('entry', 1646, 1156, 398, 230, (46, 48, 50))      # 유리문
for i in range(6): rect(P, i*66+5, 40, i*66+62, 224, (62, 82, 88)); rect(P, i*66+5, 6, i*66+62, 34, (78, 98, 102)); rect(P, i*66+52, 120, i*66+56, 160, 'cream')
P = region('swall', 1252, 1312, 390, 230, (226, 220, 204)); [rect(P, 0, v, 390, v+w, 'red') for v, w in ((0, 15), (112, 11), (216, 14))]; [rect(P, u, 0, u+12, 230, 'red') for u in (0, 126, 252, 378)]      # 회벽과 붉은 가늠재
P = region('sign', 1646, 1392, 398, 150, (32, 32, 34)); rect(P, 8, 8, 390, 142, 'gold', 4)
P = region('serp', 0, 1396, 1000, 70, 'dark')      # 살미의 물결 띠
for i in range(20): x = i*50+25; ell(P, x, 35, 27, 32, 'white'); ell(P, x, 35, 24, 28, 'verm'); ell(P, x, 35, 15, 18, 'pink'); ell(P, x, 35, 7, 9, 'red')
P = region('sal', 0, 1470, 1000, 130, 'noerok')      # 안쪽 공포의 첨차 줄
for j in range(2):
    for i in range(13): x = i*80+20+(j % 2)*40; poly(P, [(x-34, 12+j*64), (x+34, 12+j*64), (x+28, 34+j*64), (x+14, 48+j*64), (x-14, 48+j*64), (x-28, 34+j*64)], 'white'); poly(P, [(x-30, 15+j*64), (x+30, 15+j*64), (x+25, 32+j*64), (x+12, 44+j*64), (x-12, 44+j*64), (x-25, 32+j*64)], ('leaf', 'blue')[j]); curl(P, x, 28+j*64, 9, 'white', 2.2); rect(P, x-8, 50+j*64, x+8, 60+j*64, 'verm')
P = region('floral', 1008, 1548, 1036, 60, 'noerok')
for i in range(15): x = i*69+34; flower(*P(x, 30), 25*SS, 6, ('white', 'verm', 'pink', 'red', 'ochre'), 'dark'); curl(P, x+34, 30, 12, 'leaf', 4)
atlas = atlas.resize((A2, A2), Image.LANCZOS).crop((0, 0, A2, 1616)); an = np.asarray(atlas).astype(np.float32); an *= 1+.045*np.random.default_rng(8).normal(size=an.shape[:2])[..., None]; TEX['Deco2'] = (Image.fromarray(np.clip(an, 0, 255).astype(np.uint8)), None); SZ.update({n: (A2, 1616) for n in REG if n not in REG1})
def jeondol(n, seed):      # 전돌: 네모난 검은 흙벽돌
    r = np.random.default_rng(seed); im = Image.new('RGB', (n, n), (120, 118, 112)); d = ImageDraw.Draw(im); q = n//6
    for j in range(6):
        for i in range(6): k = 1+(r.random()-.5)*.28; x = i*q; d.rectangle([x+2, j*q+2, x+q-3, j*q+q-3], fill=tuple(int(v*k) for v in (62, 62, 66)))
    return im
def maru(n, seed):      # 우물마루: 긴 귀틀 사이에 짧은 널을 끼운다
    r = np.random.default_rng(seed); im = Image.new('RGB', (n, n), (40, 26, 18)); d = ImageDraw.Draw(im); h = n//2; m = 11
    for j in range(2):
        k = 1+(r.random()-.5)*.2; d.rectangle([0, j*h+1, n, j*h+46], fill=tuple(int(v*k) for v in (112, 74, 50))); x = 0; w = n/m
        for i in range(m): k = 1+(r.random()-.5)*.42; d.rectangle([i*w+1.5, j*h+50, (i+1)*w-1.5, (j+1)*h-1], fill=tuple(int(v*k) for v in (118, 78, 52)))
    a = np.asarray(im).astype(np.float32); g = np.asarray(Image.fromarray(np.random.default_rng(seed).random((n, 24)).astype(np.float32)).resize((n, n), Image.BICUBIC)); return Image.fromarray(np.clip(a*(.86+.28*g[..., None]), 0, 255).astype(np.uint8))
TEX.update(Jeondol=(rough(jeondol(512, 31), 17, .3), (2.4, 2.4)), Maru=(rough(maru(1024, 5), 18, .12), (3.6, 3.6)), WhiteG=(rough(ashlar(512, 4, 2, 1.1, (214, 210, 200), .05, (176, 172, 162), 9, .1), 19, .10), (5.2, 4.4)))
_g = lambda im: Image.fromarray(np.clip(np.asarray(im).astype(np.float32)*np.array([.42, 1.16, 1.12]), 0, 255).astype(np.uint8))
TEX['TileB'] = (_g(TEX['Tile'][0]), None); TEX['TileBF'] = (_g(TEX['TileF'][0]), None)
def uvr(n, a=0., b=0., c=1., d=1.):
    """영역 안의 상대 좌표(왼쪽 아래 a,b ~ 오른쪽 위 c,d) -> uv 네 모서리"""
    x, y, w, h = REG[n]; x += 1.5; y += 1.5; w -= 3; h -= 3; W, H = SZ.get(n, (AW, AH)); U = lambda s: (x+s*w)/W; V = lambda t: 1-(y+(1-t)*h)/H; return [(U(a), V(b)), (U(c), V(b)), (U(c), V(d)), (U(a), V(d))]
def uvc(n): x, y, w, h = REG[n]; W, H = SZ.get(n, (AW, AH)); return ((x+w/2)/W, 1-(y+h/2)/H)

# ───────────────────────────── 2. 재질과 조각 모으기
MAT = {}
def mat(n, c=(1, 1, 1), rough=.7, metal=0., tex=None, emit=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if tex:
        p = f'{TMP}/{tex}.jpg'
        if tex not in bpy.data.images: TEX[tex][0].save(p, quality=90, subsampling=0); im = bpy.data.images.load(p); im.name = tex; im.pack()
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images[tex]; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.
    MAT[n] = m; return m
mat('Deco', tex='Deco', rough=.62); mat('Door', tex='Deco', rough=.6); mat('Stone', tex='Stone', rough=.86); mat('Sago', tex='Sago', rough=.9); mat('Paving', tex='Paving', rough=.9); mat('Tile', tex='Tile', rough=.55); mat('Soil', tex='Soil', rough=.97); mat('Granite', tex='Granite', rough=.85)
mat('Deco2', tex='Deco2', rough=.6); mat('Door2', tex='Deco2', rough=.6); mat('Jeondol', tex='Jeondol', rough=.62); mat('Maru', tex='Maru', rough=.42); mat('WhiteG', tex='WhiteG', rough=.8); mat('TileB', tex='TileB', rough=.42); mat('TileBF', tex='TileBF', rough=.45)
mat('TileF', tex='TileF', rough=.6); mat('Wall', tex='Deco', rough=.7); mat('Plaster', (.56, .545, .50), .85); mat('Gold', (.95, .62, .16), .32, .85); mat('Dark', (.018, .015, .014), .9); mat('Water', (.012, .035, .030), .06); mat('Lamp', (1, .92, .78), .5, emit=(1, .72, .38)); mat('Grass', (.10, .16, .045), .95); mat('Asphalt', (.085, .087, .092), .92); mat('Slab', (.36, .355, .34), .88); mat('White', (.80, .80, .78), .7)
class Geo:
    """재질별로 정점과 면을 모은다. smooth 인 조각은 둥글게 음영 처리한다."""
    def __init__(s): s.b = {}
    def add(s, m, v, f, uv=None, smooth=False, tf=None):
        v = np.asarray(v, float)
        if tf is not None: v = v @ np.array(tf.to_3x3()).T + np.array(tf.translation)
        b = s.b.setdefault(m, dict(v=[], f=[], uv=[], sm=[], n=0)); k = b['n']; b['v'].append(v); b['n'] += len(v)
        t = TEX.get(MAT[m].node_tree.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_node.image.name)[1] if MAT[m].node_tree.nodes['Principled BSDF'].inputs['Base Color'].links else None
        for i, q in enumerate(f):
            b['f'].append([a+k for a in q]); b['sm'].append(smooth)
            if uv is not None: b['uv'] += uv[i] if isinstance(uv, list) else [uv]*len(q)
            elif t:
                p = v[list(q)]; n = np.abs(np.cross(p[1]-p[0], p[2]-p[0])); a = int(np.argmax(n)); c = p[:, [(1, 2), (0, 2), (0, 1)][a]]; b['uv'] += [(x/t[0], y/t[1]) for x, y in c]
            else: b['uv'] += [(.5, .5)]*len(q)
    def solid(s, col, v, f, smooth=False, tf=None, m='Deco'): s.add(m, v, f, uvc(col), smooth, tf)
    def box(s, m, a, b, col=None, tf=None, skip=''):
        """a~b 직육면체. skip: 만들지 않을 면 ('-z' 등)"""
        x0, y0, z0 = a; x1, y1, z1 = b; v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        F = {'-z': [0, 3, 2, 1], '+z': [4, 5, 6, 7], '-y': [0, 1, 5, 4], '+x': [1, 2, 6, 5], '+y': [2, 3, 7, 6], '-x': [3, 0, 4, 7]}; f = [q for k, q in F.items() if k not in skip.split()]
        s.add(m, [v[i] for q in f for i in q], [[4*i, 4*i+1, 4*i+2, 4*i+3] for i in range(len(f))], uvc(col) if col else None, False, tf)
    def quad(s, m, p, uv=None): s.add(m, p, [[0, 1, 2, 3]], [uv] if isinstance(uv, list) else uv)
    def lathe(s, m, prof, seg=12, c=(0, 0), col=None, uvw=None, sc=(1, 1), smooth=True, tf=None, a0=0.):
        n = len(prof); v = [(c[0]+r*cos(a)*sc[0], c[1]+r*sin(a)*sc[1], z) for a in a0+np.arange(seg)/seg*2*pi for r, z in prof]; f = [[i*n+j, (i+1) % seg*n+j, (i+1) % seg*n+j+1, i*n+j+1] for i in range(seg) for j in range(n-1)]; s.add(m, v, f, uvc(col) if col else None, smooth, tf)
    def tube(s, m, p, r, seg=6, col=None, uv=None, cap=None, up=(0, 0, 1), sc=(1, 1), closed=False):
        """꺾은선 p를 따라가는 관. r: 반지름 또는 목록"""
        p = [Vector(q) for q in p]; n = len(p); R = r if hasattr(r, '__len__') else [r]*n; v = []; U = Vector(up)
        for i, q in enumerate(p):
            d = (p[min(n-1, i+1)]-p[max(0, i-1)]).normalized(); a = d.cross(U).normalized(); b = a.cross(d)
            v += [q+a*cos(t)*R[i]*sc[0]+b*sin(t)*R[i]*sc[1] for t in (np.arange(seg)+.5)/seg*2*pi]
        f = [[i*seg+j, i*seg+(j+1) % seg, (i+1)*seg+(j+1) % seg, (i+1)*seg+j] for i in range(n-1) for j in range(seg)]; u = uvc(col) if col else None
        if uv:
            a, b, c, d = uvr(uv); L = lambda i, j: (a[0]+(b[0]-a[0])*i/(n-1), a[1]+(d[1]-a[1])*(.1+.8*abs(2*j/seg-1))); u = [[L(i, j), L(i, j+1), L(i+1, j+1), L(i+1, j)] for i in range(n-1) for j in range(seg)]
        s.add(m, v, f, u, seg > 4)
        if cap: e = v[-seg:]; q = uvc(cap); x0, y0, w, h = REG[cap]; s.add(m, e, [list(range(seg))], [[((x0+w/2+cos(t)*w*.48)/AW, 1-(y0+h/2-sin(t)*h*.48)/AH) for t in (np.arange(seg)+.5)/seg*2*pi]])
    def bar(s, m, p, q, w, h, col=None, uv=None, cap=None, skip_top=False):
        """p에서 q로 가는 네모 막대. 위 가운데가 기준선"""
        p, q = Vector(p), Vector(q); d = (q-p).normalized(); a = d.cross(Vector((0, 0, 1))).normalized()*w/2; b = a.normalized().cross(d)*h
        v = [p+a, p-a, p-a-b, p+a-b, q+a, q-a, q-a-b, q+a-b]; f = [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4]][(1 if skip_top else 0):]
        if uv: k = uvr(uv); u = [[k[0], k[3], k[2], k[1]]]*len(f)
        else: u = uvc(col) if col else None
        s.add(m, v, f, u); s.add(m, v[4:], [[0, 1, 2, 3]], [uvr(cap)] if cap else (uvc(col) if col else None))
    def mesh(s, name):
        me = bpy.data.meshes.new(name); V = []; F = []; UV = []; SM = []; MI = []; k = 0
        for i, (m, b) in enumerate(s.b.items()): me.materials.append(MAT[m]); V += b['v']; F += [[a+k for a in q] for q in b['f']]; UV += b['uv']; SM += b['sm']; MI += [i]*len(b['f']); k += b['n']
        me.from_pydata(np.concatenate(V).tolist(), [], F); me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', SM); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(UV, np.float32).ravel()); me.update(); return me
OFF = Vector((0, 0, 0))      # 난간과 계단의 부속을 놓을 때 더하는 건물 위치
def place(me, loc=(0, 0, 0), rz=0., sc=(1, 1, 1), c=PALACE, name=None): o = bpy.data.objects.new(name or me.name, me); o.location = loc; o.rotation_euler.z = rz; o.scale = sc if hasattr(sc, '__len__') else (sc,)*3; c.objects.link(o); return o
def quarter(me, loc, rz=0.):
    for sx in (1, -1):
        for sy in (1, -1): place(me, loc, rz, (sx, sy, 1))
def tris(objs): return sum(len(p.vertices)-2 for o in objs if o.type == 'MESH' for p in o.data.polygons)

# ───────────────────────────── 3. 기와지붕 (4분의 1만 만들어 거울처럼 네 번 놓는다)
LOOK = dict(tile='Tile', body='Plaster', cap='tile', capm='Deco')      # 기와와 마루의 재질. 국립민속박물관은 푸른 기와를 쓴다
class Roof:
    """kind: hip(우진각) / gable(팔작) / skirt(아래층). X,Y: 처마 가운데까지, cx,cy: 추녀 끝이 더 나간 길이
    ze: 처마 높이, lift: 추녀 끝이 들린 높이, zr: 용마루 밑 높이"""
    def __init__(s, kind, X, Y, cx, cy, ze, lift, zr=0, xi=0, yi=0, xf=None, sag=.0, k=.32, step=.30, n=2.4): s.__dict__.update(locals()); s.XK, s.YK = X+cx, Y+cy; s.xf = xf or xi
    p = lambda s, t: t*(1+s.k*(1-t))
    ey = lambda s, x: s.Y+s.cy*(x/s.XK)**s.n
    ex = lambda s, y: s.X+s.cx*(y/s.YK)**s.n
    zf = lambda s, x: s.ze+s.lift*(x/s.XK)**s.n
    zs = lambda s, y: s.ze+s.lift*(y/s.YK)**s.n
    def F(s, x, y): y0 = s.yi if s.kind == 'skirt' else 0; t = (y-y0)/(s.ey(x)-y0); z = s.zr+s.sag*min(1, x/s.xi)**2; return z+(s.zf(x)-z)*s.p(t)
    def hipy(s, x): return (0 if s.kind == 'hip' else s.yi)+(s.YK-(0 if s.kind == 'hip' else s.yi))*(x-s.xf)/(s.XK-s.xf)
    def hipx(s, y): y0 = 0 if s.kind == 'hip' else s.yi; return s.xf+(s.XK-s.xf)*(y-y0)/(s.YK-y0)
    def side0(s, y): return s.hipx(y) if s.kind == 'hip' or y > s.yi else s.xf-(.7 if s.kind == 'gable' else 0)
    def G(s, x, y, x0=None):
        x0 = s.side0(y); h = s.F(max(s.hipx(max(y, 0 if s.kind == 'hip' else s.yi)), 0), max(y, s.yi) if s.kind != 'hip' else y) if s.kind != 'hip' or y > 1e-6 else s.zr+s.sag; t = (x-x0)/(s.ex(y)-x0); return h+(s.zs(y)-h)*s.p(t)
    def front0(s, x):
        y0 = s.yi if s.kind == 'skirt' else 0
        if x <= s.xi: return y0
        if s.kind == 'gable' and x < s.xf: return s.yi*sqrt((x-s.xi)/(s.xf-s.xi))
        return s.hipy(x)
    gx = lambda s, y: s.xi+(s.xf-s.xi)*(y/s.yi)**2      # 합각 쪽 지붕 끝선
def tilerow(g, pts, across, w, lo):
    """기와 한 줄: 수키와 둥근 등과 양옆 암키와 바닥. 끝에는 막새"""
    r = .095 if w < .36 else .13; prof = [(-w/2, -.02), (-r, .01), (-r*.72, .085), (r*.72, .085), (r, .01), (w/2, -.02)] if not lo else [(-w/2, -.02), (-r, .0), (0, .11), (r, .0), (w/2, -.02)]
    P = np.asarray(pts, float); A = np.array(across, float); n = len(P); m = len(prof); v = (P[:, None, :]+np.array([a for a, _ in prof])[None, :, None]*A+np.array([[0, 0, b] for _, b in prof])[None]).reshape(-1, 3)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])/1.3; f = [[i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j] for i in range(n-1) for j in range(m-1)]
    uv = [[(j/m, -L[i]), ((j+1)/m, -L[i]), ((j+1)/m, -L[i+1]), (j/m, -L[i+1])] for i in range(n-1) for j in range(m-1)]; g.add(LOOK['tile'], v, f, uv, True)
    e = P[-1]; d = P[-1]-P[-2]; d[2] = 0; d /= np.linalg.norm(d); e = e+d*.015; z = np.array([0, 0, 1.])
    if not lo:
        x0, y0, wd, h = REG['disc']; T = (np.arange(8)+.5)/8*2*pi; g.add('Deco', [e+A*cos(t)*(r+.012)+z*(sin(t)*(r+.012)+.0) for t in T], [list(range(8))], [[((x0+wd/2+cos(t)*wd*.47)/AW, 1-(y0+h/2-sin(t)*h*.47)/AH) for t in T]])
        q = e+A*w/2-d*.02; u = w/2-r*.3; g.quad('Deco', [q-A*u-z*.13, q+A*u-z*.13, q+A*u+z*.03, q-A*u+z*.03], uvr('drip'))
def ridge(g, pts, w, h, nose=True, base=.12, m=None):
    """양성바름한 마루: 흰 몸통과 검은 기와 덮개"""
    P = [Vector(p) for p in pts]; n = len(P); v = []; cap = []
    for i, p in enumerate(P):
        d = P[min(n-1, i+1)]-P[max(0, i-1)]; d.z = 0; a = Vector((-d.y, d.x, 0)).normalized(); Z = Vector((0, 0, 1)); q = p-Z*base
        v += [q+a*w/2, q+a*w/2*.86+Z*(h+base), q-a*w/2*.86+Z*(h+base), q-a*w/2]; k = w*.62; cap += [p+a*k+Z*h, p+a*k*.8+Z*(h+.09), p+Z*(h+.17), p-a*k*.8+Z*(h+.09), p-a*k+Z*h]
    g.add(m or LOOK['body'], v, [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(n-1) for j in range(3)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]], uvc('c_glaze') if LOOK['body'] == 'Deco2' and not m else None)
    g.solid(LOOK['cap'], cap, [[i*5+j, i*5+(j+1) % 5, i*5+(j+1) % 5+5, i*5+j+5] for i in range(n-1) for j in range(5)]+[[0, 1, 2, 3, 4], [5*n-1, 5*n-2, 5*n-3, 5*n-4, 5*n-5]], m=LOOK['capm'])
def silhouette(g, prof, o, d, w, col, m='Deco', sc=1., side=None):
    """옆모습 다각형을 두께 w로 밀어낸다. o: 기준점, d: 앞 방향"""
    d = Vector(d).normalized(); a = Vector((-d.y, d.x, 0)); o = Vector(o); n = len(prof); v = [o+d*x*sc+Vector((0, 0, z*sc))+a*t for t in (w/2, -w/2) for x, z in prof]
    f = [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]; tri = bmesh.new(); vs = [tri.verts.new((x, z, 0)) for x, z in prof]; tri.faces.new(vs); r = bmesh.ops.triangulate(tri, faces=tri.faces[:]); tri.verts.index_update(); T = [[q.index for q in k.verts] for k in tri.faces]; tri.free()
    g.solid(col, v, f, m=m); g.solid(side or col, v, T+[[q+n for q in t[::-1]] for t in T], m=m)
CHWIDU = [(-.42, 0), (.40, 0), (.44, .45), (.62, .62), (.58, .80), (.36, .86), (.40, 1.10), (.30, 1.42), (.05, 1.62), (-.28, 1.60), (-.44, 1.40), (-.38, 1.22), (-.18, 1.28), (-.10, 1.14), (-.30, .92), (-.44, .6)]
YONGDU = [(-.30, 0), (.10, 0), (.42, .10), (.50, .26), (.34, .34), (.46, .48), (.28, .58), (.02, .50), (-.12, .74), (-.24, .60), (-.18, .42), (-.34, .30)]
TOSU = [(-.25, -.18), (.12, -.20), (.30, -.10), (.26, .02), (.36, .14), (.22, .30), (0, .22), (-.25, .24)]
def japsang(g, o, d, i):
    """잡상: 맨 앞은 말 탄 사람, 나머지는 앉은 짐승"""
    d = Vector((d[0], d[1], 0)).normalized(); a = Vector((-d.y, d.x, 0)); o = Vector(o); h = .40+.05*(i == 0)
    prof = [(-.13, 0), (.12, 0), (.11, .13), (.07, .20), (.15, .27+.02*(i % 3)), (.13, .35), (.03, h), (-.05, .36), (-.06, .22), (-.14, .12)]; silhouette(g, prof, o, d, .13, 'black')
def build_roof(g, R, zp, xp, yp, lo=False, ridges=True, japs=7, rs=1., deep=None, chw=1.):
    """zp: 도리 높이, xp/yp: 도리 위치(기둥에서 출목만큼 나간 곳)"""
    s = R.step; nseg = lambda L: max(2, ceil(L/(1.25 if not lo else 2.4)))
    for i in range(int(R.XK/s)):      # 앞 지붕면
        x = (i+.5)*s; y0 = R.front0(x); y1 = R.ey(x)
        if y1-y0 > .15: tilerow(g, [(x, y, R.F(x, y)) for y in np.linspace(y0, y1, nseg(y1-y0)+1)], (-1, 0, 0), s, lo)
    for j in range(int(R.YK/s)):      # 옆 지붕면
        y = (j+.5)*s; x0 = R.side0(y); x1 = R.ex(y)
        if x1-x0 > .15: tilerow(g, [(x, y, R.G(x, y)) for x in np.linspace(x0, x1, nseg(x1-x0)+1)], (0, 1, 0), s, lo)
    # 처마 밑: 개판, 서까래(둥근), 부연(네모). 모서리는 부챗살로 모은다
    def side(L, Lk, eave, zf, pl, T, hk):
        """L: 도리 모서리 위치, Lk: 추녀 끝, eave(u): 처마가 나간 거리, T: 좌표 변환"""
        fan = max(0., L-2.6*rs); us = [(i+.5)*s for i in range(int(Lk/s))]; prev = None
        def inner(u): return u if u <= fan else fan+(L-fan)*(u-fan)/(Lk-fan)
        def pts(u): a = inner(u); E = Vector((u, eave(u)-.12, zf(u)-.20)); I = Vector((a, pl, zp+.12)); M = I.lerp(E, .60); M.z -= .10; return I, M, E
        for u in [0]+[(i+1)*s*2 for i in range(int(Lk/s/2))]+[Lk]:
            q = pts(min(u, Lk))
            if prev:
                for a, b in ((0, 1), (1, 2)): g.solid('dark' if not lo else 'brown', [T(prev[a]), T(q[a]), T(q[b]), T(prev[b])], [[0, 1, 2, 3]])
                g.solid('leaf', [T(prev[2]+Vector((0, .05, -.05))), T(q[2]+Vector((0, .05, -.05))), T(q[2]+Vector((0, .05, .02))), T(prev[2]+Vector((0, .05, .02)))], [[0, 1, 2, 3]]); g.solid('brown', [T(prev[2]+Vector((0, .055, .02))), T(q[2]+Vector((0, .055, .02))), T(q[2]+Vector((0, .055, .13))), T(prev[2]+Vector((0, .055, .13)))], [[0, 1, 2, 3]])
            prev = q
        if lo: us = us[::2]
        for u in us:
            I, M, E = pts(u); D0 = (M-I); e = I+D0*1.12-Vector((0, 0, .085)); b = M+(E-M)*(-.25)
            if lo: g.bar('Deco', T(I-Vector((0, 0, .02))), T(E-Vector((0, 0, .03))), .13, .13, 'red', skip_top=True); continue
            g.tube('Deco', [T(I-Vector((0, 0, .085))), T(e)], .078, 6, uv='rafter', cap='flower'); g.bar('Deco', T(b-Vector((0, 0, .012))), T(E-Vector((0, .02, .012))), .10, .115, uv='fly', cap='flyend', skip_top=True)
        g.solid('noerok' if not lo else 'brown', [T(Vector((0, pl-1.3, zp+.10))), T(Vector((L-1.3, pl-1.3, zp+.10))), T(Vector((L, pl, zp+.10))), T(Vector((0, pl, zp+.10)))], [[0, 1, 2, 3]])
        g.tube('Deco', [T(Vector((0, pl, zp-.06))), T(Vector((L+.25, pl, zp-.06)))], .15*rs, 8, 'noerok')      # 도리
    side(xp, R.XK, R.ey, R.zf, yp, lambda p: (p[0], p[1], p[2]), 0); side(yp, R.YK, R.ex, R.zs, xp, lambda p: (p[1], p[0], p[2]), 0)
    K = Vector((R.XK, R.YK, R.ze+R.lift)); A = Vector((xp-.5, yp-.5, zp+.05)); B = A.lerp(K, .62)-Vector((0, 0, .28)); d = (K-A); d.z = 0; d.normalize()
    g.bar('Deco', A, B, .26*rs, .36*rs, 'verm' if not lo else 'red'); g.bar('Deco', A.lerp(K, .5)-Vector((0, 0, .06)), K-d*.12-Vector((0, 0, .16)), .22*rs, .30*rs, 'noerok' if not lo else 'red')      # 추녀와 사래
    if not lo: silhouette(g, TOSU, K-d*.02-Vector((0, 0, .32)), d, .22, 'tile')
    if not ridges: return
    # 추녀마루
    I = (R.xf, R.yi if R.kind != 'hip' else 0); n = 14; P = [Vector((I[0]+(R.XK-I[0])*t, I[1]+(R.YK-I[1])*t, 0)) for t in np.linspace(.03 if R.kind != 'hip' else .06, .965, n)]
    for p in P: p.z = R.F(p.x, p.y)+.05
    w, h = (.36*rs, .52*rs) if not lo else (.3, .34); ridge(g, P, w, h, base=.25); L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1]+(b-a).length)
    def at(q): q = L[-1]-q; i = max(0, min(n-2, int(np.searchsorted(L, q))-1)); return P[i].lerp(P[i+1], (q-L[i])/(L[i+1]-L[i]))+Vector((0, 0, h+.15))
    for i in range(japs): japsang(g, at(.22+i*.46), d, i)
    if japs: silhouette(g, YONGDU, at(.50+japs*.46), d, .26, 'tile', sc=1.05)
    if R.kind == 'gable':      # 내림마루와 합각
        ys = np.linspace(.25, R.yi, 10); Q = [Vector((R.gx(y)-.12, y, R.F(min(R.gx(y), R.xf), y)+.05)) for y in ys]; ridge(g, Q, w, h, base=.25); dd = (Q[-1]-Q[-2]); silhouette(g, YONGDU, Q[-1]+Vector((0, -.15, h+.1)), dd, .26, 'tile') if not lo else None
        zb = R.G(R.xf-.1, 0); xw = R.xi-.55; Y = np.linspace(0, R.yi*.985, 12); v = []
        for y in Y: v += [(xw, y, zb-.3), (xw, y, max(zb-.25, R.F(R.xi, y)-.1))]
        g.solid('red', v, [[2*i, 2*i+2, 2*i+3, 2*i+1] for i in range(len(Y)-1)])
        for y in np.arange(.0 if lo else .22, R.yi*.93, .44 if not lo else .9): g.box('Deco', (xw, y-.035, zb-.3), (xw+.05, y+.035, R.F(R.xi, y)-.35), 'red', skip='-x -z +z')
        for i in range(len(Y)-1):      # 박공널과 지붕 끝
            a, b = Y[i], Y[i+1]; xa, xb = R.gx(a), R.gx(b); fa, fb = R.F(xa, a), R.F(xb, b); hb = .55*rs
            g.solid('red', [(xa-.22, a, fa-.12-hb), (xb-.22, b, fb-.12-hb), (xb-.22, b, fb-.05), (xa-.22, a, fa-.05)], [[0, 1, 2, 3]]); g.solid('brown', [(xw, a, fa-.12), (xw, b, fb-.12), (xb, b, fb-.08), (xa, a, fa-.08)], [[0, 1, 2, 3]]); g.solid('tile', [(xa+.02, a, fa-.10), (xb+.02, b, fb-.10), (xb+.02, b, fb+.10), (xa+.02, a, fa+.10)], [[0, 1, 2, 3]])
        if not lo:
            x0, y0, wd, hh = REG['disc']; T8 = (np.arange(8)+.5)/8*2*pi
            for y in np.arange(.3, R.yi, .3): xg = R.gx(y); z = R.F(xg, y)+.06; g.tube('Deco', [(xg-.35, y, z), (xg+.10, y, z-.02)], .085, 6, 'tile', cap='disc')
    if R.kind == 'skirt':      # 위층 벽을 두르는 마루
        g.box('Plaster', (0, R.yi-.12, R.zr-.15), (R.xi+.1, R.yi+.12, R.zr+.16)); g.box('Plaster', (R.xi-.12, 0, R.zr-.15), (R.xi+.12, R.yi-.12, R.zr+.16))
    else:
        if chw:
            X = [Vector((x, 0, R.zr+R.sag*(x/R.xi)**2+.05)) for x in np.linspace(0, R.xi+.05, 9)]; hr = .80*rs if not lo else .5; ridge(g, X, .42*rs, hr, base=.3); silhouette(g, CHWIDU, X[-1]+Vector((-.12, 0, hr-.55*rs)), (1, 0, 0), .34, 'tile', sc=chw*.88)

# ───────────────────────────── 4. 공포, 창방, 창호
def bracket(n, s=.34, th=.36):
    """다포 한 벌. n: 바깥 출목 수. +y가 바깥, 원점은 평방 위"""
    g = Geo(); g.add('Deco', [(-.2, -.2, 0), (.2, -.2, 0), (.2, .2, 0), (-.2, .2, 0), (-.27, -.27, .24), (.27, -.27, .24), (.27, .27, .24), (-.27, .27, .24)], [[0, 3, 2, 1], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], uvc('leaf'))
    def arm(y, z, L):
        w, h = .11, th*.62; p = [(-L/2, h), (-L/2, h*.45), (-L/2*.62, 0), (L/2*.62, 0), (L/2, h*.45), (L/2, h)]; v = [(x, y+t, z+q) for t in (w/2, -w/2) for x, q in p]; k = uvr('arm'); U = lambda x, q: (k[0][0]+(k[1][0]-k[0][0])*(x/L+.5), k[0][1]+(k[2][1]-k[0][1])*q/h)
        g.add('Deco', v, [[0, 1, 2, 3, 4, 5]], [[U(*q) for q in p]]); g.solid('verm', v, [[1, 7, 8, 2], [2, 8, 9, 3], [3, 9, 10, 4]]); g.solid('white', v, [[0, 6, 7, 1], [4, 10, 11, 5]])
        for x in (-L/2+.08, 0, L/2-.08): g.box('Deco', (x-.085, y-.085, z+h), (x+.085, y+.085, z+th), 'leaf', skip='+z -y')
    for j in range(n+2):
        z = .20+j*th; o = s*min(j+1, n); top = j == n+1; tip = .34 if not top else .10; h = th*.66
        prof = [(-.1, 0), (o, 0), (o+tip*.55, -.06), (o+tip, .10), (o+tip+.06, .24), (o+tip*.62, .17), (o+.05, h), (-.1, h)] if not top else [(-.1, 0), (o+.12, 0), (o+.30, .10), (o+.22, .26), (-.1, .30)]
        silhouette(g, prof, (0, 0, z), (0, 1, 0), .13, 'verm' if j % 2 else 'pink', side='noerok'); k = uvr('tongue')
        for t in (.068, -.068): g.quad('Deco', [(t, -.1, z+.02), (t, o, z+.02), (t, o, z+h-.02), (t, -.1, z+h-.02)], k)
        if not top:
            for q in range(0, min(j, n)+1): arm(s*q, z, .78 if q == j else 1.04)
    return g.mesh(f'Bracket{n}')
def edge_bays(cols):      # 양수 기둥 위치 -> 4분의 1에 들어가는 칸 [(a,b,반쪽인가)]
    c = sorted(cols); b = [] if c[0] < .01 else [(0, c[0], True)]; return b+[(p, q, False) for p, q in zip(c, c[1:])]
def bracket_u(cols, sp=1.2):
    c = sorted(set([-q for q in cols]+list(cols))); u = []
    for a, b in zip(c, c[1:]): k = max(1, round((b-a)/sp)); u += [a+(b-a)*i/k for i in range(k)]
    return u+[c[-1]]
def faces(xs, ys): return (((lambda u, o, z: (u, ys[-1]+o, z)), xs), ((lambda u, o, z: (xs[-1]+o, u, z)), ys))
def band(g, xs, ys, z0, h1=.52, h2=.22, H=1.8, panels=True, sp=1.2, d=.13):
    """창방(h1), 평방(h2), 그 위 포벽(H). z0: 창방 아래"""
    for T, cols in faces(xs, ys):
        for a, b, half in edge_bays(cols):
            u0 = .5 if half else 0
            for z, h, dd, n in ((z0, h1, d, 'beam'), (z0+h1, h2, d+.10, 'beam2')):
                if h: g.quad('Deco', [T(a, dd, z), T(b, dd, z), T(b, dd, z+h), T(a, dd, z+h)], uvr(n, u0, 0, 1, 1)); g.solid('verm', [T(a, -d, z), T(b+(dd if b == cols[-1] else 0), -d, z), T(b+(dd if b == cols[-1] else 0), dd, z), T(a, dd, z)], [[0, 1, 2, 3]])
            if h2: g.solid('dark', [T(a, d+.10, z0+h1+h2), T(b, d+.10, z0+h1+h2), T(b, -.1, z0+h1+h2), T(a, -.1, z0+h1+h2)], [[0, 1, 2, 3]])
        if panels:
            U = [u for u in bracket_u(cols, sp) if u >= -1e-6]; zz = z0+h1+h2
            if U[0] > .05: g.quad('Deco', [T(0, 0, zz), T(U[0], 0, zz), T(U[0], 0, zz+H), T(0, 0, zz+H)], uvr('panel', .5, 0, 1, 1))
            for a, b in zip(U, U[1:]): g.quad('Deco', [T(a, 0, zz), T(b, 0, zz), T(b, 0, zz+H*.8), T(a, 0, zz+H*.8)], uvr('panel'))
            g.solid('noerok', [T(0, .06, zz+H*.78), T(cols[-1], .06, zz+H*.78), T(cols[-1], .06, zz+H+.9), T(0, .06, zz+H+.9)], [[0, 1, 2, 3]])
def set_brackets(me, xs, ys, z, loc, sp=1.2, rz=0.):
    M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z')
    def put(x, y, a, sc=(1, 1, 1)): p = M @ Vector((x, y, z)); place(me, p, a+rz, sc)
    X, Y = xs[-1], ys[-1]
    for u in bracket_u(xs, sp): put(u, Y, 0); put(u, -Y, pi)
    for u in bracket_u(ys, sp): put(X, u, -pi/2); put(-X, u, pi/2)
    for sx in (1, -1):
        for sy in (1, -1): put(sx*X, sy*Y, atan2(-sx, sy), (.9, 1.38, 1))
def columns(g, xs, ys, z0, z1, r, base=True, inner=None, col='red', seg=14):
    P = [(x, ys[-1]) for x in xs]+[(xs[-1], y) for y in ys if y != ys[-1]]+(inner or [])
    for x, y in P:
        g.lathe('Deco', [(r, z0), (r*.97, (z0+z1)/2), (r*.90, z1)], seg, (x, y), col); g.lathe('Deco', [(r*1.01, z1-.75), (r*.99, z1-.70), (r*.97, z1-.2), (r*.95, z1)], seg, (x, y), 'verm') if z1-z0 > 2.6 else None
        if base: g.lathe('Granite', [(r*1.7, z0-.12), (r*1.6, z0+.02), (r*1.2, z0+.12), (r*.5, z0+.12)], seg, (x, y))
def leaf(g, T, a, b, z0, z1, n, o=-.02, m='Door', fr=.07):
    q = (b-a)/n
    for i in range(n): g.quad(m, [T(a+q*i+.02, o, z0), T(a+q*(i+1)-.02, o, z0), T(a+q*(i+1)-.02, o, z1), T(a+q*i+.02, o, z1)], uvr(leaf.kind))
def frame(g, T, a, b, z, h, d=.10, col='red'): g.solid(col, [T(a, d, z), T(b, d, z), T(b, d, z+h), T(a, d, z+h), T(a, -d, z), T(b, -d, z), T(b, -d, z+h), T(a, -d, z+h)], [[0, 1, 2, 3], [3, 2, 6, 7], [0, 4, 5, 1], [4, 7, 6, 5]])
def post(g, T, u, z0, z1, w=.13, d=.10, col='red'): g.solid(col, [T(u-w/2, -d, z0), T(u-w/2, d, z0), T(u+w/2, d, z0), T(u+w/2, -d, z0), T(u-w/2, -d, z1), T(u-w/2, d, z1), T(u+w/2, d, z1), T(u+w/2, -d, z1)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6]])
def doors(g, xs, ys, z0, z1, ztr, openx=()):
    """기둥 사이 창호: 아래 문짝, 위 교창(z1~ztr). openx: 앞면에서 열어 둔 칸 번호"""
    for k, (T, cols) in enumerate(faces(xs, ys)):
        for i, (a, b, half) in enumerate(edge_bays(cols)):
            a1, b1 = (0 if half else a+.42), b-.42; n = 2 if half else 4
            for z, h in ((z0, .28), (z1, .20), (ztr, .16)): frame(g, T, a, b, z, h)
            post(g, T, b1+.05, z0, ztr); post(g, T, a1-.05, z0, ztr) if not half else None
            leaf.kind = 'transom'; leaf(g, T, a1, b1, z1+.20, ztr, n//2 if n > 2 else 1)
            if k == 0 and i in openx:
                w = (b1-a1)/n; leaf.kind = 'paper'
                for p in ([b1-w] if half else [a1, b1-w]): g.quad('Door2', [T(p, .16, z0+.35), T(p+w, .16, z0+.35), T(p+w, .16, z1-.05), T(p, .16, z1-.05)], uvr('ttisal'))
                for u in ([b1-w] if half else [a1+w, b1-w]): post(g, T, u, z0, z1, .12)
            else: leaf.kind = 'door'; leaf(g, T, a1, b1, z0+.28, z1, n); [post(g, T, a1+(b1-a1)*q/n, z0+.28, z1, .05, .03, 'frame') for q in range(1, n)]
def windows(g, xs, ys, z0, z1, w=1.5):
    """위층 낮은 벽의 작은 창"""
    for T, cols in faces(xs, ys):
        for a, b, half in edge_bays(cols):
            frame(g, T, a, b, z0-.28, .28, .16); frame(g, T, a, b, z1, .14); L = b-a-.3 if not half else b-.3; n = max(1, round((L if not half else 2*L)/w)); q = (b-a)/n if not half else 2*b/n
            for i in range(n):
                u = a+q*(i+.5) if not half else -b+q*(i+.5)
                if half and u < -.01: continue
                leaf.kind = 'window'; c, d = max(u-q/2+.13, 0 if half else -9), u+q/2-.13
                g.quad('Door', [T(c, -.02, z0), T(d, -.02, z0), T(d, -.02, z1), T(c, -.02, z1)], uvr('window', .5 if half and abs(u) < .01 else 0, 0, 1, 1)); post(g, T, u+q/2, z0, z1, .22)
            if half and n % 2 == 0: post(g, T, 0, z0, z1, .22)
def core(g, x, y, z0, z1): g.box('Dark', (0, 0, z0), (x, y, z1), skip='-x -y')

# ── 현판 글씨: 획마다 (x, y, 굵기) 점을 찍어 직접 만든 것. 글꼴을 쓰지 않는다. 100칸 모눈, y는 아래로
def S_(t): return [[tuple(float(v) for v in p.split(',')) for p in s.split()] for s in t.strip().split('/')]
HAN = {k: S_(v) for k, v in {
 '光': '50,5,10 51,20,9 49,40,8/24,14,5 31,24,11 37,36,7/78,11,10 70,24,8 61,37,3/6,49,9 30,46,7 60,43,7 93,44,11/38,48,9 35,66,9 24,82,7 6,95,3/60,46,9 58,66,9 60,82,10 72,90,12 88,88,10 93,72,3',
 '化': '36,5,12 28,24,10 18,40,7 4,54,2/24,34,9 25,60,9 24,95,12/88,20,11 74,36,9 60,46,6 45,53,2/57,8,12 56,40,9 57,72,10 63,87,12 78,91,12 91,87,9 95,68,3',
 '門': '14,8,10 15,50,10 13,96,12/14,11,8 28,10,7 42,11,9/42,10,9 41,28,8 41,45,8/16,27,6 40,26,6/16,43,6 40,42,6/86,9,11 87,50,11 87,88,12 80,95,9 70,88,3/58,11,8 72,10,7 86,10,9/58,10,9 59,28,8 59,45,8/60,27,6 85,26,6/60,43,6 85,42,6',
 '勤': '5,15,6 28,13,5 52,14,6/19,5,6 20,22,5/37,5,6 36,22,5/13,28,6 14,43,5/13,29,5 44,28,6 42,43,5/15,42,5 42,41,5/28,22,6 28,86,6/7,55,5 49,53,6/11,69,5 47,67,6/3,89,6 28,86,6 53,82,6/54,33,6 74,30,6 92,31,8 89,66,7 82,90,8 70,82,2/70,7,8 69,40,7 62,70,6 48,94,2',
 '政': '5,16,6 26,14,6 48,14,7/28,16,7 28,82,7/28,47,5 45,46,6/12,42,6 12,82,7/3,88,6 28,84,6 52,78,6/68,5,9 62,22,7 52,38,2/60,27,6 78,24,6 96,25,7/85,27,7 74,60,7 60,80,5 46,94,2/58,38,6 70,64,7 82,82,9 98,90,8',
 '殿': '12,11,6 30,10,5 47,11,6/47,11,6 46,28,5/13,28,5 46,27,5/12,11,7 11,50,7 3,94,2/17,43,5 51,42,6/26,34,5 26,60,5/41,34,5 41,60,5/13,63,6 53,60,6/26,67,6 14,86,2/38,67,5 51,84,7/63,9,6 61,28,6 54,42,2/63,10,5 81,9,6 80,30,5 95,33,5/57,49,6 86,47,7 74,72,6 50,95,2/61,56,5 76,78,7 97,93,8',
 '慶': '48,1,6 54,10,7/11,15,6 50,12,5 93,13,7/14,15,7 12,55,6 2,96,2/24,27,5 86,25,5/38,18,5 38,40,4/62,18,5 62,40,4/24,27,5 25,41,4/82,26,5 81,41,4/25,40,4 81,40,4/29,50,3 34,59,6/43,48,4 47,62,5 67,62,5 71,53,2/56,46,3 61,53,5/76,48,3 85,57,6/46,65,5 38,76,4 26,84,2/42,73,4 72,71,5 54,88,5 24,98,2/43,78,4 64,90,6 94,96,7',
 '會': '50,2,8 32,24,6 3,42,2/50,3,6 70,22,7 97,38,9/35,31,5 65,30,5/23,41,6 24,61,5/23,41,5 77,40,6/77,40,6 76,61,5/24,60,5 76,60,5/50,41,5 50,60,5/37,45,3 42,55,5/63,45,5 58,55,3/30,68,6 30,97,6/30,68,5 71,68,6/71,68,6 70,97,6/31,81,4 69,81,4/31,95,5 69,95,5',
 '樓': '3,29,5 39,26,6/21,5,7 21,96,7/20,32,6 13,48,5 3,62,2/23,36,3 37,54,7/43,20,4 97,19,5/50,9,5 50,31,5/50,10,4 88,9,5/88,9,5 87,31,5/51,30,4 87,30,4/69,2,6 69,49,5/53,37,5 54,49,4/53,37,4 85,36,5 84,49,4/54,48,4 84,48,4/41,64,5 97,60,6/67,52,6 56,76,5 72,84,6 88,96,8/82,61,6 70,82,5 43,97,2',
 '興': '38,11,6 38,58,5/38,11,5 62,11,6/62,11,6 62,58,5/44,25,4 56,25,4/44,35,4 45,48,4/44,35,4 56,35,4 55,48,4/45,47,4 55,47,4/31,7,6 14,14,4/14,13,6 14,60,6/15,27,4 29,26,5/15,43,4 29,42,5/70,11,4 87,9,6/87,9,6 86,60,6/72,26,4 86,26,4/72,42,4 86,42,4/3,67,6 50,63,5 97,64,7/35,71,7 26,84,5 9,96,2/63,71,5 78,82,8 92,94,9',
 '禮': '20,3,4 27,12,8/6,23,5 35,20,6 22,46,5 3,65,2/22,42,6 22,96,7/26,49,3 37,61,7/46,14,5 47,43,5/46,14,4 92,13,5/92,13,5 91,43,5/47,42,4 91,42,4/62,5,5 62,42,4/77,5,5 77,42,4/47,28,4 91,28,4/43,53,5 97,51,6/54,60,5 55,74,4/54,60,4 87,59,5 86,74,4/55,73,4 86,73,4/60,77,3 65,88,6/83,77,6 77,88,3/41,95,5 99,92,7',
 '集': '32,3,8 25,17,7 12,31,2/23,18,7 23,37,6 23,57,7/50,1,5 57,10,7/24,17,5 52,16,5 86,14,7/24,29,4 80,27,5/24,41,4 80,39,5/22,55,5 90,52,7/53,16,6 53,54,6/5,69,6 50,66,6 95,67,8/50,55,8 50,99,8/47,69,7 30,85,6 7,95,2/54,69,5 72,82,9 95,93,10',
 '玉': '15,18,8 50,15,7 86,16,9/21,49,7 50,47,6 79,47,8/6,89,9 50,86,8 95,87,10/50,17,9 49,50,8 49,87,9/63,58,5 72,65,8 79,76,9',
 '齋': '49,0,6 55,8,8/8,15,6 50,12,6 94,13,8/12,24,5 32,22,5 27,40,4/22,24,5 17,38,4 5,49,2/38,21,4 49,33,5/64,20,5 51,33,3/50,33,6 50,51,6/70,23,5 90,21,5 86,42,5/79,23,5 74,37,4 64,48,2/22,54,7 21,78,6 5,98,2/79,53,7 79,98,8/23,63,4 78,61,5/35,72,4 66,71,5/29,81,4 72,79,5/50,81,6 50,99,6/39,86,5 28,95,2/61,86,4 72,94,6'}.items()}
def stroke(p, sub=5):
    P = np.array(p); n = len(P); q = []
    for i in range(n-1):
        a, b, c, d = P[max(0, i-1)], P[i], P[i+1], P[min(n-1, i+2)]
        for t in np.arange(sub)/sub: q.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3) if n > 2 else b+(c-b)*t)
    q = np.array(q+[P[-1]]); d = np.gradient(q[:, :2], axis=0); d /= np.linalg.norm(d, axis=1)[:, None]+1e-9; nn = np.stack([-d[:, 1], d[:, 0]], 1); w = np.maximum(q[:, 2:3], .6)/2; L, R = q[:, :2]+nn*w, q[:, :2]-nn*w
    cap = lambda c, dr, r, s: [c+r*(dr*cos(a)+np.array([-dr[1], dr[0]])*sin(a)*s) for a in (pi/4, 0, -pi/4)]
    return np.array(list(L)+cap(q[-1, :2], d[-1], w[-1, 0], 1)+list(R[::-1])+cap(q[0, :2], -d[0], w[0, 0], 1)), len(q)
def sign(name, text, W, H, border='red'):
    """현판. 앞이 -y, 가운데 원점. text 는 오른쪽부터 읽는다"""
    g = Geo(); g.box('Deco', (-W/2, 0, -H/2), (W/2, .08, H/2), 'black'); f = .10
    for a, b in (((-W/2-f, -.07, H/2), (W/2+f, .10, H/2+f*1.4)), ((-W/2-f, -.07, -H/2-f*1.4), (W/2+f, .10, -H/2)), ((-W/2-f, -.07, -H/2), (-W/2, .10, H/2)), ((W/2, -.07, -H/2), (W/2+f, .10, H/2))): g.box('Deco', a, b, border)
    for sx in (-1, 1): g.quad('Deco', [(sx*(W/2+f/2)-.05, -.075, -H/2), (sx*(W/2+f/2)+.05, -.075, -H/2), (sx*(W/2+f/2)+.05, -.075, H/2), (sx*(W/2+f/2)-.05, -.075, H/2)], uvr('beam2', .1, 0, .2, 1))
    for z in (H/2+f*.7, -H/2-f*.7): g.quad('Deco', [(-W/2, -.075, z-.05), (W/2, -.075, z-.05), (W/2, -.075, z+.05), (-W/2, -.075, z+.05)], uvr('nakyang'))
    c = H*.80; n = len(text); pitch = min(c*1.12, W/n)
    for i, ch in enumerate(text):
        cx = (n-1)/2*pitch-i*pitch
        for k, st in enumerate(HAN[ch]):
            q, m = stroke(st); X = cx+(q[:, 0]-50)/100*c; Z = (50-q[:, 1])/100*c; y = -.030-k*.0006; N = len(q); v = [(x, y, z) for x, z in zip(X, Z)]+[(x, 0, z) for x, z in zip(X, Z)]
            L = list(range(m)); Rr = list(range(m+3, 2*m+3))[::-1]
            fr = [[L[j], L[j+1], Rr[j+1], Rr[j]] for j in range(m-1)]+[[m-1, m, m+1, m+2, m+3], [2*m+2, 2*m+3, 2*m+4, 2*m+5, 0]]; g.add('Gold', v, fr+[[j, (j+1) % N, (j+1) % N+N, j+N] for j in range(N)])
    return g.mesh(name)
# ───────────────────────────── 5. 돌난간, 짐승, 해태
def ball(g, m, c, r, sub=1, tf=None):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.); b.verts.index_update(); v = [Vector((p.co.x*r[0]+c[0], p.co.y*r[1]+c[1], p.co.z*r[2]+c[2])) for p in b.verts]; g.add(m, v, [[q.index for q in f.verts] for f in b.faces], None, True, tf); b.free()
def beast_mesh():      # 난간 기둥 위에 앉은 서수
    g = Geo(); g.box('Granite', (-.19, -.19, 0), (.19, .19, 1.12)); g.box('Granite', (-.23, -.23, 1.12), (.23, .23, 1.22))
    for c, r in (((-.03, 0, 1.42), (.20, .17, .22)), ((.10, 0, 1.66), (.17, .15, .16)), ((.22, 0, 1.61), (.10, .10, .08)), ((-.14, .10, 1.32), (.12, .09, .13)), ((-.14, -.10, 1.32), (.12, .09, .13)), ((.12, .09, 1.34), (.06, .05, .14)), ((.12, -.09, 1.34), (.06, .05, .14)), ((.05, .12, 1.78), (.06, .04, .06)), ((.05, -.12, 1.78), (.06, .04, .06))): ball(g, 'Granite', c, r)
    return g.mesh('Beast')
def vase_mesh():       # 하엽동자
    g = Geo(); g.lathe('Granite', [(.02, 0), (.30, 0), (.33, .10), (.25, .22), (.15, .27), (.17, .31), (.18, .36), (.15, .41), (.20, .46), (.33, .55), (.35, .64), (.27, .70), (.02, .70)], 10, sc=(1, .42)); return g.mesh('LotusBaluster')
def lotus_mesh():      # 광화문 월대 난간 기둥: 연꽃 봉오리 머리
    g = Geo(); q = 2**.5; g.lathe('Granite', [(.16*q, 0), (.16*q, .92), (.13*q, .96)], 4, a0=pi/4, smooth=False); g.lathe('Granite', [(.13, .96), (.20, 1.02), (.21, 1.08), (.13, 1.13), (.14, 1.17), (.19, 1.26), (.17, 1.36), (.08, 1.46), (.01, 1.52)], 10); return g.mesh('LotusPost')
def haetae_mesh():
    """덩어리를 겹쳐 다시 메시로 만든 해태. +x를 보고 앉아 고개는 살짝 옆(-y)으로"""
    b = bmesh.new()
    def e(c, r, rz=0., sub=3):
        q = bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.); M = Matrix.Translation(c) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((*r, 1)); [setattr(v, 'co', M @ v.co) for v in q['verts']]
    e((-.62, 0, .66), (.58, .52, .62)); e((-.25, 0, .88), (.66, .46, .46)); e((.18, 0, 1.00), (.52, .45, .50)); e((.46, 0, 1.22), (.36, .38, .44))
    for s in (1, -1):
        e((-.50, s*.44, .50), (.50, .17, .46)); e((-.10, s*.50, .13), (.36, .17, .14)); e((.50, s*.32, .62), (.19, .17, .58)); e((.66, s*.33, .13), (.28, .20, .15)); [e((.90, s*(.22+.11*k), .09), (.07, .05, .10), sub=2) for k in (0, 1, 2)]; [e((.22, s*(.42+.08*k), .10), (.07, .045, .09), sub=2) for k in (0, 1, 2)]
    H = Vector((.74, -.16, 1.62)); a = -.75; R = lambda x, y, z: (H.x+x*cos(a)-y*sin(a), H.y+x*sin(a)+y*cos(a), H.z+z)
    e(R(-.04, 0, .02), (.38, .42, .37), a); e(R(.22, 0, -.12), (.27, .37, .17), a); e(R(.18, 0, -.30), (.25, .32, .09), a)      # 머리, 넓은 윗입과 아래턱
    e(R(.44, 0, .02), (.12, .17, .10), a); [e(R(.50, s*.09, -.01), (.07, .08, .07), a, 2) for s in (1, -1)]      # 주먹코
    for s in (1, -1): e(R(.29, s*.19, .13), (.13, .13, .12), a); e(R(.25, s*.20, .25), (.15, .16, .055), a); e(R(-.08, s*.42, -.02), (.10, .07, .17), a); [e(R(.40-.06*k, s*(.10+.08*k), -.225), (.035, .035, .05), a, 2) for k in range(4)]      # 부리부리한 눈, 눈썹, 귀, 이빨
    r = np.random.default_rng(3)
    for k in range(46): t = -.4+r.random()*(pi+.8); u = r.random(); q = R(-.10-.34*u, cos(t)*(.40-.10*u), sin(t)*(.38-.05*u)-.02); e(q, (.085, .085, .085), 0, 2)      # 곱슬 갈기
    for k in range(8): t = k/7; e((-1.14+.16*t+.05*sin(t*6), 0, .30+t*1.0), (.13, .17, .12), 0, 2)      # 말려 올라간 꼬리
    for k in range(6): e((-.92+k*.2, 0, 1.24+.05*sin(k)), (.11, .07, .08), 0, 2)
    m = bpy.data.meshes.new('h'); b.to_mesh(m); b.free(); o = bpy.data.objects.new('h', m); SC.collection.objects.link(o); q = o.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = .024; q = o.modifiers.new('s', 'SMOOTH'); q.iterations = 4; q.factor = .5
    dg = bpy.context.evaluated_depsgraph_get(); q0 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = q0
    for v in q0.vertices:      # 몸통의 둥근 비늘
        x, y, z = v.co
        if x < .35 and z > .30 and abs(y) > .1: i, j = x/.13, z/.112; j0 = round(j); d = hypot((i-.5*(j0 % 2)-round(i-.5*(j0 % 2)))*.13, (j-j0)*.112); v.co += v.normal*(.013*max(0, 1-(d/.062)**4))
    for v in q0.vertices: v.co.x = .3+(v.co.x-.3)*1.16 if v.co.x < .3 else v.co.x
    q = o.modifiers.new('d', 'DECIMATE'); q.ratio = .30
    n = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); g = Geo(); g.add('Granite', [v.co for v in n.vertices], [list(p.vertices) for p in n.polygons], None, True); return g.mesh('Haetae')
BEAST, VASE, LOTUS, HAETAE = beast_mesh(), vase_mesh(), lotus_mesh(), haetae_mesh()
def railing(g, a, b, z, sp=1.5, ends=(BEAST, BEAST), z2=None):
    """a에서 b까지 팔각 돌란대와 하엽동자. ends: 양 끝 기둥"""
    a, b = Vector((*a, z)), Vector((*b, z if z2 is None else z2)); L = (b-a).length; r = atan2(b.y-a.y, b.x-a.x); g.tube('Granite', [a+Vector((0, 0, .82)), b+Vector((0, 0, .82))], .135, 8); d = (b-a)/L
    for k in range(max(1, round(L/sp))): n = max(1, round(L/sp)); place(VASE, OFF+a+d*(k+.5)*L/n, r)
    for q, m in zip((a, b), ends):
        if m: place(m, OFF+q, r-pi/2 if m is BEAST else r)
def stair(g, x, y, z0, z1, w, rz, run=.32, ramp=0., beasts=True):
    """(x,y)에서 바깥(-y를 rz만큼 돌린 방향)으로 내려가는 돌계단"""
    n = max(2, round((z1-z0)/.17)); h = (z1-z0)/n; M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z')
    for i in range(n): g.box('Granite', (-w/2, -(i+1)*run, z0-.05), (w/2, -i*run+(0 if i else .1), z1-i*h-.0), tf=M, skip='-z')
    D = n*run
    for s in (-1, 1): X = s*(w/2+.16); p = [(X+t, y_, z_) for t in (-.17, .17) for y_, z_ in ((.1, z0-.05), (-D-.35, z0-.05), (-D-.35, z0+.32), (-D, z0+.42), (0, z1+.18), (.1, z1+.18))]; g.add('Granite', p, [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]]+[[i, (i+1) % 6, (i+1) % 6+6, i+6] for i in range(6)], tf=M)
    if ramp:
        p = [(X, y_, z_) for X in (-ramp/2, ramp/2) for y_, z_ in ((.05, z0), (-D-.1, z0), (-D-.1, z0+.12), (.05, z1+.10))]; g.add('Stone', p, [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [2, 1, 5, 6]], tf=M)
    if beasts:
        for s in (-1, 1): place(BEAST, OFF+M @ Vector((s*(w/2+.16), -D-.15, z0-.25)), rz-pi/2, .85)
BR5, BR7 = bracket(2, .36, .37), bracket(3, .34, .335)

# ───────────────────────────── 5-1. 여러 곳에서 쓰는 조각
def arch(w, h, n=14): r = w/2; return [(-r, 0)]+[(-r*cos(a), h-r+r*sin(a)) for a in np.linspace(0, pi, n+1)]+[(r, 0)]
def wallcap(g, a, b, z, w=.95, step=.30, h=.62):
    """담장 기와: a-b 선 위에 양쪽으로 기와를 얹는다"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; d = (b-a)/L; q = Vector((-d.y, d.x, 0)); n = max(1, round(L/step))
    for s in (1, -1):
        for i in range(n): c = a+d*(i+.5)*L/n; tilerow(g, [c+Vector((0, 0, z+h)), c+q*s*w*.5+Vector((0, 0, z+h*.52)), c+q*s*w+Vector((0, 0, z+.10))], tuple(d*-s), L/n, L/n > .34)
        g.solid('brown', [a+q*s*w*.95+Vector((0, 0, z+.06)), b+q*s*w*.95+Vector((0, 0, z+.06)), b+q*s*w*.3+Vector((0, 0, z)), a+q*s*w*.3+Vector((0, 0, z))], [[0, 1, 2, 3]])
    P = [a+Vector((0, 0, z+h)), b+Vector((0, 0, z+h))]; g.tube('Deco', P, .15, 6, 'tile'); g.box('Deco', (min(a.x, b.x)-(.12 if d.x == 0 else 0), min(a.y, b.y)-(.12 if d.y == 0 else 0), z-.05), (max(a.x, b.x)+(.12 if d.x == 0 else 0), max(a.y, b.y)+(.12 if d.y == 0 else 0), z+h), 'tile')
def in_poly(p, x, y):
    c = False; n = len(p)
    for i in range(n):
        (a, b), (d, e) = p[i], p[i-1]
        if (b > y) != (e > y) and x < (d-a)*(y-b)/(e-b)+a: c = not c
    return c
def merge(G, g, x=0, y=0, rz=0, z=0):      # 다 만든 조각을 돌리고 옮겨 한 덩어리에 넣는다
    c, s = cos(rz), sin(rz)
    for m, b in g.b.items():
        v = np.concatenate(b['v']); v = np.stack([v[:, 0]*c-v[:, 1]*s+x, v[:, 0]*s+v[:, 1]*c+y, v[:, 2]+z], 1); t = G.b.setdefault(m, dict(v=[], f=[], uv=[], sm=[], n=0)); k = t['n']; t['v'].append(v); t['n'] += len(v); t['f'] += [[a+k for a in q] for q in b['f']]; t['uv'] += b['uv']; t['sm'] += b['sm']
def lridge(g, pts, w=.34, h=.42):
    for p, q in zip(pts, pts[1:]):
        p, q = Vector(p), Vector(q); d = q-p; a = Vector((-d.y, d.x, 0)).normalized()*w/2; Z = Vector((0, 0, h)); B = Vector((0, 0, -.15)); g.quad('Plaster', [p+a+B, q+a+B, q+a+Z, p+a+Z]); g.quad('Plaster', [q-a+B, p-a+B, p-a+Z, q-a+Z]); a *= 1.3; g.solid('tile', [p-a+Z, q-a+Z, q+a+Z, p+a+Z], [[0, 1, 2, 3]])
def lroof(g, X, Y, ze, zr, kind, lift, wx, wy, zw):
    """겉면만 있는 가벼운 기와지붕. m 맞배, p 팔작, h 우진각"""
    xi = {'m': X, 'h': max(.25, X-Y*.95), 'p': max(X*.45, X-Y*.62)}[kind]; yi = {'m': Y, 'h': 0, 'p': Y*.5}[kind]; P = lambda t: zr+(ze-zr)*t*(1+.3*(1-t)); xm = lambda t: X if kind == 'm' else xi+(X-xi)*max(0, (t*Y-yi)/(Y-yi)); U = (-1, -.85, -.55, 0, .55, .85, 1); T = (0, .25, .5, .75, 1); n = len(U)
    def sheet(rows, uv, rev): f = [[i*n+j, i*n+j+1, i*n+n+j+1, i*n+n+j][::-1 if rev else 1] for i in range(len(rows)//n-1) for j in range(n-1)]; g.add('TileF', rows, f, [[uv(rows[a]) for a in q] for q in f], True)
    eave = []
    for s in (1, -1):
        sheet([(u*xm(t), s*t*Y, P(t)+lift*abs(u)**3*t*t*(kind != 'm')) for t in T for u in U], lambda p: (p[0]/1.2, -abs(p[1])/1.1), s < 0); eave.append([(u*X, s*Y, ze+lift*abs(u)**3*(kind != 'm')) for u in U][::s])
        if kind != 'm': sheet([(s*(xi+(X-xi)*r), v*(yi+(Y-yi)*r), P((yi+(Y-yi)*r)/Y)+lift*abs(v)**3*((yi+(Y-yi)*r)/Y)**2) for r in (0, .5, 1) for v in U], lambda p: (p[1]/1.2, -abs(p[0])/1.1), s > 0); eave.append([(s*X, v*Y, ze+lift*abs(v)**3) for v in U][::-s])
        for q in (1, -1):
            if kind == 'm': lridge(g, [(s*(X-.1), 0, zr+.05), (s*(X-.1), q*Y*.5, P(.5)+.05), (s*(X-.1), q*Y, ze+.05)], .3, .22)
            else: lridge(g, [(s*xi, 0, zr), (s*xi, q*yi, P(yi/Y)+.03)], .3, .26) if yi else None; lridge(g, [(s*(xi+(X-xi)*r), q*(yi+(Y-yi)*r), P((yi+(Y-yi)*r)/Y)+lift*((yi+(Y-yi)*r)/Y)**2+.03) for r in (0, .55, .97)], .3, .28)
        if kind != 'h': x = s*(xi-.25 if kind == 'p' else X-.9); y = yi if kind == 'p' else Y*.97; g.solid('red', [(x, t*y, P(abs(t)*y/Y)-.06) for t in (-1, -.5, 0, .5, 1)], [[0, 1, 2, 3, 4]])
    for e in eave:
        k = len(e); g.solid('leaf', [(x, y, z+.03) for x, y, z in e]+[(x, y, z-.20) for x, y, z in e], [[i, i+1, k+i+1, k+i] for i in range(k-1)]); g.solid('noerok', [(x, y, z-.18) for x, y, z in e]+[(x/X*wx, y/Y*wy, zw) for x, y, z in e], [[i, i+1, k+i+1, k+i] for i in range(k-1)])
    if xi > .3: lridge(g, [(-xi, 0, zr), (xi, 0, zr)], .4, .5)
