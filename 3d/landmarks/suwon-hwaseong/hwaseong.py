"""수원화성 모델. 단위 m, x 동쪽, y 북쪽, z 해발고도. 원점은 북위 37.2850 동경 127.0140.
  SIGN_FONT=NotoSerifCJKkr-Bold.otf python hwaseong.py [출력 폴더]   -> suwon_hwaseong.glb / .blend / .usdz, 미리보기 그림, web/src/data
환경 변수: PREVIEW=이름,... (그 장면만 낮은 해상도로), NOEXPORT=1, ONLY=glb (glb와 화면 자료만 만들고 끝)
성벽선과 배치는 OpenStreetMap, 땅은 Copernicus DEM, 건물 크기는 공개된 척 단위 수치, 나머지는 사진에서 잰 비율이다. README 참고.
무늬, 기와지붕, 공포를 만드는 1~3절은 gyeongbokgung/palace.py 에서 가져와 고쳤다."""
import bpy, bmesh, sys, os, time, json, struct, tempfile, numpy as np
from math import pi, cos, sin, ceil, hypot, atan2, sqrt
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import land
from land import SEC, GAP, WALK, ang, crest, at, polyd, height
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE)
PREVIEW, ONLY = os.environ.get('PREVIEW'), os.environ.get('ONLY'); NOEXPORT = bool(PREVIEW or os.environ.get('NOEXPORT')); T0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = coll('Hwaseong'), coll('Surroundings'); TMP = tempfile.mkdtemp(); PALACE = MODEL
def log(*a): print(round(time.time()-T0, 1), *a, flush=True)

# ───────────────────────────── 1. 무늬: 단청, 창살, 기와, 돌, 벽돌을 모두 그려서 만든다
C = dict(noerok=(44, 82, 66), dark=(26, 50, 42), leaf=(88, 126, 88), red=(108, 42, 35), verm=(196, 92, 66), blue=(42, 66, 138), sky=(92, 140, 200), white=(214, 208, 192), pink=(226, 146, 138), ochre=(214, 164, 62), black=(20, 19, 20), brown=(74, 34, 28), paper=(232, 226, 206), tile=(52, 53, 56), iron=(36, 36, 38), frame=(96, 136, 92), gray=(112, 109, 102))
AW, AH, SS = 2048, 1760, 2; REG = {}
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
FONT = os.environ.get('SIGN_FONT') or sys.exit('SIGN_FONT 에 현판 글씨용 글꼴(OFL, NotoSerifCJKkr-Bold.otf) 경로를 넣어 주세요. README 참고')
def signtex(n, x, y, s, w=500, h=170):      # 현판은 오른쪽에서 왼쪽으로 읽는다
    P = region(n, x, y, w, h, (132, 48, 38)); D.rectangle([*P(8, 8), *P(w-8, h-8)], fill=C['noerok'])
    for i in range(int(w/26)): [flower(*P(13+i*26, v), 8*SS, 6, ('white', 'pink', 'white', 'verm', 'ochre'), 'dark') for v in (12, h-12)]
    D.rectangle([*P(22, 22), *P(w-22, h-22)], fill=(16, 17, 22)); f = ImageFont.truetype(FONT, int(h*.60*SS)); [D.text(P(w*(i+.62)/(len(s)+.24), h*.485), ch, font=f, fill=(234, 228, 210), anchor='mm', stroke_width=2, stroke_fill=(234, 228, 210)) for i, ch in enumerate(s[::-1])]
for i, (n, s) in enumerate(dict(jang='長安門', pal='八達門', chang='蒼龍門', hwaseo='華西門', hong='華虹門', bang='訪花隨柳亭', seojang='華城將臺', yeonmu='鍊武臺').items()): signtex('s_'+n, (i % 4)*512, 1400+(i//4)*178, s)
signtex('s_sinpung', 0, 1220, '新豊樓')
P = region('beast', 640, 488, 260, 260, (74, 34, 28)); D.rectangle([*P(8, 8), *P(252, 252)], fill=(40, 62, 58))      # 위층 판문의 짐승 얼굴
D.ellipse([*P(40, 40), *P(220, 226)], fill=(196, 190, 170)); D.ellipse([*P(52, 50), *P(208, 214)], fill=(64, 100, 92))
for s in (-1, 1): D.ellipse([*P(130+s*40-26, 84), *P(130+s*40+26, 136)], fill=C['white']); D.ellipse([*P(130+s*38-12, 98), *P(130+s*38+12, 122)], fill=C['black']); D.polygon([P(130+s*18, 78), P(130+s*78, 52), P(130+s*72, 84)], fill=C['black']); D.polygon([P(130+s*60, 176), P(130+s*46, 176), P(130+s*52, 206)], fill=C['white'])
D.ellipse([*P(110, 128), *P(150, 162)], fill=C['verm']); D.rectangle([*P(74, 170), *P(186, 182)], fill=C['white']); D.rectangle([*P(74, 182), *P(186, 200)], fill=C['red'])
P = region('taegeuk', 910, 488, 230, 260, (112, 40, 34)); D.ellipse([*P(35, 50), *P(195, 210)], fill=C['white'])
for col, a in ((C['red'], 180), (C['blue'], 0)): D.pieslice([*P(43, 58), *P(187, 202)], a, a+180, fill=tuple(min(255, int(v*1.35)) for v in col))
D.ellipse([*P(43, 94), *P(115, 166)], fill=tuple(min(255, int(v*1.35)) for v in C['red'])); D.ellipse([*P(115, 94), *P(187, 166)], fill=tuple(min(255, int(v*1.35)) for v in C['blue']))
P = region('cross', 640, 764, 300, 300); bricks(P, 300, 300, 0, 300, (104, 104, 106), (206, 202, 192), 30, 13)      # 방화수류정 서쪽의 十자 무늬 벽
for j in range(5):
    for i in range(5): u, v = 30+i*60+(0 if j % 2 else 0), 30+j*60; [D.rectangle([*P(u-a, v-b), *P(u+a, v+b)], fill=c) for q, c in ((5, (206, 202, 192)), (0, (74, 76, 82))) for a, b in ((19+q, 6+q), (6+q, 19+q))]
P = region('maze', 950, 764, 320, 150, (204, 198, 184))      # 화홍문 머름의 거북등 무늬
for j in range(6):
    for i in range(12): u, v = i*26-(j % 2)*13, j*26+8; D.polygon([P(u+cos(a)*13, v+sin(a)*13) for a in np.arange(6)*pi/3+pi/6], outline=(150, 142, 128), width=3*SS)
D.rectangle([*P(0, 0), *P(320, 150)], outline=(108, 42, 35), width=10*SS)
P = region('plank', 950, 924, 320, 150, (120, 44, 36))      # 붉은 판문
for i in range(9): D.line([P(i*40, 0), P(i*40, 150)], fill=(80, 28, 24), width=3*SS)
for v in (30, 120): D.rectangle([*P(0, v-6), *P(320, v+6)], fill=(146, 62, 48))
P = region('sinpan', 1720, 720, 320, 300, (38, 66, 58)); rg = np.random.default_rng(4)      # 홍예 천장의 구름과 용
for i in range(70): u, v, r = rg.uniform(10, 310), rg.uniform(10, 290), rg.uniform(10, 24); D.ellipse([*P(max(0, u-r), max(0, v-r*.6)), *P(min(320, u+r), min(300, v+r*.6))], fill=C[('sky', 'white', 'pink', 'leaf', 'blue')[i % 5]]); D.arc([*P(max(0, u-r*.6), max(0, v-r*.4)), *P(min(320, u+r*.6), min(300, v+r*.4))], 0, 300, fill=C['dark'], width=3*SS)
pt = [P(30+i*13, 150+62*sin(i*.62)) for i in range(21)]; D.line(pt, fill=C['dark'], width=30*SS, joint='curve'); D.line(pt, fill=C['ochre'], width=22*SS, joint='curve'); D.ellipse([*P(270, 90), *P(316, 140)], fill=C['ochre'])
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
def rampart(n, seed, rows=9, cols=6):
    """성돌: 단마다 높이가 다르고, 누런 돌과 잿빛 돌이 섞여 있다"""
    r = np.random.default_rng(seed); im = Image.new('RGB', (n, n), (84, 78, 68)); d = ImageDraw.Draw(im); hs = r.random(rows)*.7+.65; ys = np.concatenate([[0], np.cumsum(hs)/hs.sum()])*n
    for j in range(rows):
        w = r.random(cols)*1.1+.55; e = np.concatenate([[0], np.cumsum(w)/w.sum()])*n; o = r.random()*n
        for i in range(cols):
            c = [(172, 154, 124), (158, 148, 130), (142, 138, 130), (186, 172, 146), (120, 114, 104), (166, 140, 108)][r.choice(6, p=[.26, .24, .2, .14, .08, .08])]; k = 1+(r.random()-.5)*.22; q = lambda: r.random()*n*.006+n*.0022; a, b, t, u = e[i]+q(), e[i+1]-q(), ys[j]+q(), ys[j+1]-q(); m = n*.008
            for s in (-n, 0): v = [(a+m, t), (b-m, t+q()*.5), (b, t+m), (b-q()*.4, u-m), (b-m, u), (a+m, u-q()*.4), (a, u-m), (a, t+m)]; d.polygon([((x+o) % n if False else x+o+s, y) for x, y in v], fill=tuple(int(z*k) for z in c)); d.line([(a+o+s+m, t+2), (b+o+s-m, t+2)], fill=tuple(min(255, int(z*k*1.14)) for z in c), width=3); d.line([(a+o+s+m, u-2), (b+o+s-m, u-2)], fill=tuple(int(z*k*.78) for z in c), width=3)
    return im
def smallstone(n, rows, cols, seed, base, var, jc, j_=2.0):      # 여장의 작은 돌, 전돌
    r = np.random.default_rng(seed); im = Image.new('RGB', (n, n), jc); d = ImageDraw.Draw(im); h = n/rows
    for j in range(rows):
        for i in range(cols):
            w = n/cols; k = 1+(r.random()-.5)*var; c = tuple(int(min(255, v*k*(1+(r.random()-.5)*.05))) for v in base); x = i*w+(j % 2)*w/2; [d.rectangle([x+j_+s, j*h+j_, x+w-j_+s, (j+1)*h-j_], fill=c) for s in (-n, 0)]
    return im
def tiletex():
    im = Image.new('RGB', (64, 256), (74, 75, 77)); d = ImageDraw.Draw(im)
    for j in range(4): k = (0, 7, -5, 3)[j]; d.rectangle([0, j*64, 64, j*64+63], fill=(74+k, 75+k, 77+k)); d.rectangle([0, j*64+58, 64, j*64+63], fill=(40, 41, 43)); d.rectangle([0, j*64, 64, j*64+4], fill=(92, 93, 95))
    return im
def rowtex():      # 단순한 지붕용: 기와 네 줄의 둥근 음영까지 그려 넣은 무늬
    x = (np.arange(256) % 64)/64; k = np.where(abs(x-.5) < .30, .62+.62*np.sqrt(np.clip(1-((x-.5)/.30)**2, 0, 1)), .50); y = (np.arange(256) % 64)/64; q = np.where(y > .92, .72, 1.); a = np.stack([k[None]*q[:, None]*c for c in (74, 75, 78)], 2); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
TEX = dict(Deco=(atlas, None), Stone=(rough(ashlar(1024, 4, 3, 1.6, (176, 167, 149), .30, (122, 114, 100), 3), 11, .26), (3.6, 2.4)), Sago=(rough(ashlar(512, 12, 9, 3.2, (172, 165, 152), .22, (200, 195, 184), 4, .12), 12, .14), (2.7, 2.4)),
           Paving=(rough(paving(1024, 6), 13, .25), (11., 11.)), Tile=(tiletex(), None), Soil=(rough(Image.new('RGB', (512, 512), (186, 166, 134)), 14, .16), (16., 16.)), Seong=(rough(rampart(1024, 21), 22, .34), (4.8, 4.8)), Brick=(rough(smallstone(1024, 20, 8, 23, (128, 121, 111), .15, (166, 159, 146), 2.4), 24, .10), (2.72, 1.8)), Yeo=(rough(smallstone(512, 6, 5, 25, (128, 124, 116), .30, (190, 184, 170), 3.4), 26, .26), (1.75, 1.1)),
           Granite=(rough(Image.new('RGB', (256, 256), (182, 175, 160)), 15, .22), (1.6, 1.6)))
TEX['TileF'] = (rowtex(), None)
def uvr(n, a=0., b=0., c=1., d=1.):
    """영역 안의 상대 좌표(왼쪽 아래 a,b ~ 오른쪽 위 c,d) -> uv 네 모서리"""
    x, y, w, h = REG[n]; x += 1.5; y += 1.5; w -= 3; h -= 3; U = lambda s: (x+s*w)/AW; V = lambda t: 1-(y+(1-t)*h)/AH; return [(U(a), V(b)), (U(c), V(b)), (U(c), V(d)), (U(a), V(d))]
def uvc(n): x, y, w, h = REG[n]; return ((x+w/2)/AW, 1-(y+h/2)/AH)

# ───────────────────────────── 2. 재질과 조각 모으기
MAT = {}
def mat(n, c=(1, 1, 1), rough=.7, metal=0., tex=None, emit=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if tex:
        p = f'{TMP}/{tex}.jpg'
        if tex not in bpy.data.images: TEX[tex][0].save(p, quality=84, subsampling=0); im = bpy.data.images.load(p); im.name = tex; im.pack()
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images[tex]; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.
    MAT[n] = m; return m
mat('Deco', tex='Deco', rough=.62); mat('Door', tex='Deco', rough=.6); mat('Stone', tex='Stone', rough=.86); mat('Sago', tex='Sago', rough=.9); mat('Paving', tex='Paving', rough=.9); mat('Tile', tex='Tile', rough=.55); mat('Soil', tex='Soil', rough=.97); mat('Granite', tex='Granite', rough=.85)
mat('Seong', tex='Seong', rough=.93); mat('Brick', tex='Brick', rough=.88); mat('Yeo', tex='Yeo', rough=.9)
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
    def wq(s, m, a, b, c, d, u0=0.):
        """비스듬한 벽면. a, b 아래, c, d 위(b 위가 c). 무늬는 벽을 따라간다. 다음 면이 이어 쓸 무늬 자리를 돌려준다"""
        t = TEX[m][1] if m in TEX else None; L = hypot(b[0]-a[0], b[1]-a[1])
        if not t: s.add(m, [a, b, c, d], [[0, 1, 2, 3]], uvc('brown')); return u0+L
        s.add(m, [a, b, c, d], [[0, 1, 2, 3]], [[(u0/t[0], a[2]/t[1]), ((u0+L)/t[0], b[2]/t[1]), ((u0+L)/t[0], c[2]/t[1]), (u0/t[0], d[2]/t[1])]]); return u0+L
    def mesh(s, name):
        me = bpy.data.meshes.new(name); V = []; F = []; UV = []; SM = []; MI = []; k = 0
        for i, (m, b) in enumerate(s.b.items()): me.materials.append(MAT[m]); V += b['v']; F += [[a+k for a in q] for q in b['f']]; UV += b['uv']; SM += b['sm']; MI += [i]*len(b['f']); k += b['n']
        me.from_pydata(np.concatenate(V).tolist(), [], F); me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', SM); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(UV, np.float32).ravel()); me.update(); return me
def place(me, loc=(0, 0, 0), rz=0., sc=(1, 1, 1), c=MODEL, name=None): o = bpy.data.objects.new(name or me.name, me); o.location = loc; o.rotation_euler.z = rz; o.scale = sc if hasattr(sc, '__len__') else (sc,)*3; c.objects.link(o); return o
def quarter(me, loc, rz=0.):
    for sx in (1, -1):
        for sy in (1, -1): place(me, loc, rz, (sx, sy, 1))
def tris(objs): return sum(len(p.vertices)-2 for o in objs if o.type == 'MESH' for p in o.data.polygons)

# ───────────────────────────── 3. 기와지붕 (4분의 1만 만들어 거울처럼 네 번 놓는다)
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
    uv = [[(j/m, -L[i]), ((j+1)/m, -L[i]), ((j+1)/m, -L[i+1]), (j/m, -L[i+1])] for i in range(n-1) for j in range(m-1)]; g.add('Tile', v, f, uv, True)
    e = P[-1]; d = P[-1]-P[-2]; d[2] = 0; d /= np.linalg.norm(d); e = e+d*.015; z = np.array([0, 0, 1.])
    if not lo:
        x0, y0, wd, h = REG['disc']; T = (np.arange(8)+.5)/8*2*pi; g.add('Deco', [e+A*cos(t)*(r+.012)+z*(sin(t)*(r+.012)+.0) for t in T], [list(range(8))], [[((x0+wd/2+cos(t)*wd*.47)/AW, 1-(y0+h/2-sin(t)*h*.47)/AH) for t in T]])
        q = e+A*w/2-d*.02; u = w/2-r*.3; g.quad('Deco', [q-A*u-z*.13, q+A*u-z*.13, q+A*u+z*.03, q-A*u+z*.03], uvr('drip'))
def ridge(g, pts, w, h, nose=True, base=.12, m='Plaster'):
    """양성바름한 마루: 흰 몸통과 검은 기와 덮개"""
    P = [Vector(p) for p in pts]; n = len(P); v = []; cap = []
    for i, p in enumerate(P):
        d = P[min(n-1, i+1)]-P[max(0, i-1)]; d.z = 0; a = Vector((-d.y, d.x, 0)).normalized(); Z = Vector((0, 0, 1)); q = p-Z*base
        v += [q+a*w/2, q+a*w/2*.86+Z*(h+base), q-a*w/2*.86+Z*(h+base), q-a*w/2]; k = w*.62; cap += [p+a*k+Z*h, p+a*k*.8+Z*(h+.09), p+Z*(h+.17), p-a*k*.8+Z*(h+.09), p-a*k+Z*h]
    g.add(m, v, [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(n-1) for j in range(3)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]])
    g.solid('tile', cap, [[i*5+j, i*5+(j+1) % 5, i*5+(j+1) % 5+5, i*5+j+5] for i in range(n-1) for j in range(5)]+[[0, 1, 2, 3, 4], [5*n-1, 5*n-2, 5*n-3, 5*n-4, 5*n-5]], m='Deco')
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

# ── 공포, 창방, 창호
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
                for p in ([b1-w] if half else [a1, b1-w]): g.solid('paper', [T(p, .16, z0+.35), T(p+w, .16, z0+.35), T(p+w, .16, z1-.05), T(p, .16, z1-.05)], [[0, 1, 2, 3]], m='Door')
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

# 멀리 두는 집에 쓰는 가벼운 지붕과 벽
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
def lhall(w, d, kind, zf, hc, stone=False):
    g = Geo(); X, Y = max(w, d)/2, min(w, d)/2
    if kind == 'b':      # 박물관: 돌 벽, 어두운 창 띠, 얹은 지붕선
        g.box('Granite', (-X, -Y, -.3), (X, Y, hc), skip='-z'); g.box('Plaster', (-X-.3, -Y-.3, hc-.7), (X+.3, Y+.3, hc+.4)); g.box('Slab', (-X+.4, -Y+.4, hc+.3), (X-.4, Y-.4, hc+.45), skip='-z')
        for k in range(int(hc//4)): z = 1.2+k*4; g.box('Dark', (-X-.05, -Y+1.2, z), (X+.05, Y-1.2, z+1.7), skip='-z +z -y +y'); g.box('Dark', (-X+1.2, -Y-.05, z), (X-1.2, Y+.05, z+1.7), skip='-z +z -x +x')
        return g
    o = min(1.25, Y*.30); wx, wy = X-o, Y-o; zt = zf+hc; g.box('Stone', (-wx-.7, -wy-.7, -.3), (wx+.7, wy+.7, zf), skip='-z') if not stone else None; h = Y*(.62 if kind != 'm' else .56)+.25
    for F, L in ((lambda u, z: (u, -wy, z), wx), (lambda u, z: (wx, u, z), wy), (lambda u, z: (-u, wy, z), wx), (lambda u, z: (-wx, -u, z), wy)):
        n = max(1, round(2*L/3.4)); front = L == wx and F(0, 0)[1] < 0
        for i in range(n): a, b = -L+2*L*i/n, -L+2*L*(i+1)/n; g.quad('Wall', [F(a, zf), F(b, zf), F(b, zt), F(a, zt)], uvr('screen' if front else 'cwall'))
        for i in range(n+1): a = -L+2*L*i/n; q = [F(a-.15, zf), F(a+.15, zf), F(a+.15, zt), F(a-.15, zt)]; k = Vector(F(0, 0)).normalized()*.06; g.solid('red', [Vector(p)+k for p in q], [[0, 1, 2, 3]])
    lroof(g, X, Y, zt+.25, zt+.25+h, kind, .55, wx, wy, zt); return g

# ───────────────────────────── 4. 돌벽, 홍예, 여장, 정자를 만드는 공용 조각
def ball(g, m, c, r, sub=1, tf=None):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.); b.verts.index_update(); v = [Vector((p.co.x*r[0]+c[0], p.co.y*r[1]+c[1], p.co.z*r[2]+c[2])) for p in b.verts]; g.add(m, v, [[q.index for q in f.verts] for f in b.faces], None, True, tf); b.free()
def arch(w, h, n=12): r = w/2; return [(-r, 0)]+[(-r*cos(a), h-r+r*sin(a)) for a in np.linspace(0, pi, n+1)]+[(r, 0)]
def archwall(g, m, x0, x1, zb, zt, ar, y0, s, bat=0., ring=.55, za=0.):
    """홍예를 뚫은 벽면. y0: 바닥에서의 자리, s: 바깥쪽 부호, bat: 위로 갈수록 물러나는 비율, ar: [(가운데 x, 너비, 높이)], za: 홍예 바닥"""
    Y = lambda z: y0-s*bat*(z-zb); A = [(c, arch(w, h)) for c, w, h in ar]; xs = sorted(set([x0, x1]+[round(c+x, 4) for c, p in A for x, _ in p])); u = 0.
    def top(a, b):
        for c, p in A:
            if p[0][0]-1e-3 < (a+b)/2-c < p[-1][0]+1e-3: q = p[1:-1]; X = [k[0]+1e-6*i for i, k in enumerate(q)]; return [za+float(np.interp(x-c, X, [k[1] for k in q])) for x in (a, b)]
        return (zb, zb)
    for a, b in zip(xs, xs[1:]): p, q = top(a, b); g.wq(m, (a, Y(p), p), (b, Y(q), q), (b, Y(zt), zt), (a, Y(zt), zt), a)
    for (c, w, h), (_, p) in zip(ar, A):      # 홍예석
        mid = h-w/2; o = []
        for x, z in p: d = np.array([x, z-mid]) if z > mid else np.array([x, 0.]); d = d/(np.linalg.norm(d)+1e-9); o.append((x+d[0]*ring, z+d[1]*ring))
        for i, (a, b, c1, d) in enumerate(zip(p, p[1:], o[1:], o)):
            k = .02; L = lambda q, e: (c+q[0], Y(za+q[1])+s*e, za+q[1]); e = Vector((b[0]-a[0], 0, b[1]-a[1])).normalized()*.02; f = lambda q, sg, y: tuple(Vector(L(q, y))+e*sg)
            if hypot(b[0]-a[0], b[1]-a[1]) > .03: g.quad('Granite', [f(a, 1, .05), f(b, -1, .05), f(c1, -1, .05), f(d, 1, .05)]); g.quad('Granite', [f(d, 1, .05), f(c1, -1, .05), f(c1, -1, 0), f(d, 1, 0)])
def vault(g, m, c, w, h, ya, yb, za=0., n=12):
    p = arch(w, h, n); cum = 0.; t = TEX[m][1]
    for a, b in zip(p, p[1:]): L = hypot(b[0]-a[0], b[1]-a[1]); g.add(m, [(c+a[0], ya, za+a[1]), (c+a[0], yb, za+a[1]), (c+b[0], yb, za+b[1]), (c+b[0], ya, za+b[1])], [[0, 1, 2, 3]], [[(ya/t[0], cum/t[1]), (yb/t[0], cum/t[1]), (yb/t[0], (cum+L)/t[1]), (ya/t[0], (cum+L)/t[1])]]); cum += L
def leafdoors(g, c, w, h, y, za=0., d=1, tae=False):      # 활짝 열어 젖힌 두 문짝과 문틀
    for s in (1, -1):
        x = c+s*(w/2-.10)
        for j in range(3): a, b = za+j*h*.80/3, za+(j+1)*h*.80/3; [g.quad('Deco', [(x-s*e, y, a+.05), (x-s*e, y+d*w*.46, a+.05), (x-s*e, y+d*w*.46, b+.05), (x-s*e, y, b+.05)], uvr('gate')) for e in (0, .12)]
    g.box('Deco', (c-w/2, min(y, y-d*.25), za+h*.80+.05), (c+w/2, max(y, y-d*.25), za+h*.80+.32), 'red'); g.box('Granite', (c-w/2, min(y, y-d*.4), za-.05), (c+w/2, max(y, y-d*.4), za+.06))
def hole(g, p, u, n, w=.30, h=.36, e=.018):      # 총안: 벽보다 살짝 나온 검은 네모. u: 옆 방향, n: 바깥 방향
    x, y, z = p; a, b = u[0]*w/2, u[1]*w/2; x += n[0]*e; y += n[1]*e; g.quad('Dark', [(x-a, y-b, z-h/2), (x+a, y+b, z-h/2), (x+a, y+b, z+h/2), (x-a, y-b, z+h/2)])
def yeojang(g, a, b, z, h=1.30, t=.62, m='Yeo', L=6.2, gap=.32, sk=.06, holes=True, zb=None, cap=True):
    """여장: a에서 b로 갈 때 오른쪽이 성 밖. 한 첩마다 끊고 총안 셋을 낸다. zb: 끝의 높이가 다르면 층층이 오른다"""
    a, b = np.array(a, float), np.array(b, float); l = np.hypot(*(b-a)); d = (b-a)/l; o = np.array([d[1], -d[0]]); n = max(1, round(l/L)); q = l/n; zb = z if zb is None else zb
    for i in range(n):
        s0, s1 = i*q+(gap/2 if i else 0), (i+1)*q-(gap/2 if i < n-1 else 0); z0 = z+(zb-z)*(i+.5)/n; p0, p1 = a+d*s0, a+d*s1; r0, r1 = p0-o*t, p1-o*t; lo = z0-sk-abs(zb-z)/n*.6; hi = z0+h; u = 0.
        for x, y in ((p0, p1), (p1, r1), (r1, r0), (r0, p0)): u = g.wq(m, (*x, lo), (*y, lo), (*y, hi), (*x, hi), u)
        if cap:
            e = .09; c = [p0-d*e*.3+o*e, p1+d*e*.3+o*e, r1+d*e*.3-o*e, r0-d*e*.3-o*e]; k = .16; mid = [(c[0]+c[3])/2, (c[1]+c[2])/2]
            g.solid('gray', [(*v, hi) for v in c]+[(*v, hi+k*.55) for v in c]+[(*v, hi+k*1.5) for v in mid], [[0, 1, 2, 3], [0, 1, 5, 4], [2, 3, 7, 6], [4, 5, 9, 8], [6, 7, 8, 9], [1, 2, 6, 9, 5], [3, 0, 4, 8, 7]])
        if holes and s1-s0 > 1.1:
            for f, zz in ((.18, .62), (.5, .42), (.82, .62)) if s1-s0 > 4 else (((.27, .62), (.73, .48)) if s1-s0 > 2 else ((.5, .55),)): c = p0+(p1-p0)*f; hole(g, (*c, z0+h*zz), d, o); hole(g, (*(c-o*t), z0+h*zz), d, -o)
def prism(g, m, bot, top, z0, z1, closed=True, u=0.):      # 아래 테두리와 위 테두리를 잇는 벽
    n = len(bot)
    for i in range(n if closed else n-1): j = (i+1) % n; u = g.wq(m, (*bot[i], z0), (*bot[j], z0), (*top[j], z1), (*top[i], z1), u)
def lid(g, m, P, z): g.add(m, [(*p, z) for p in P], [list(range(len(P)))], None if m not in ('Deco',) else uvc('tile'))
def offs(P, d, closed=False):      # 꺾은선을 오른쪽으로 d만큼 옮긴다
    P = np.array(P, float); n = len(P); q = np.roll(P, -1, 0)-P; q /= np.hypot(*q.T)[:, None]+1e-12; q = q if closed else np.vstack([q[:-1], q[-2:-1]]); a = np.roll(q, 1, 0); a = a if closed else np.vstack([q[:1], a[1:]]); nn = lambda v: np.stack([v[:, 1], -v[:, 0]], 1); m = nn(a)+nn(q); m /= np.hypot(*m.T)[:, None]; return P+m*d/np.maximum((m*nn(q)).sum(1), .5)[:, None]
def sweepwall(g, P, t, zb, zt, m='Brick', bat=.06, base=.9, po=1.3, pi_=0., inner=None):
    """P를 바깥 윗선으로 하는 벽: 겉벽, 안벽, 윗길, 바깥 여장(po), 안쪽 낮은 여장(pi_)"""
    Q = offs(P, -t); B = offs(P, bat*(zt-zb)); C = offs(P, bat*(zt-zb)*.75); prism(g, 'Seong', B, C, zb, zb+base+.6, False); prism(g, m, C, P, zb+base+.6, zt, False); prism(g, m, Q, Q, zb, zt, False); k = len(P)
    g.add('Paving', [(*p, zt) for p in P]+[(*p, zt) for p in Q], [[i, i+1, k+i+1, k+i] for i in range(k-1)])
    for q, zz in ((offs(P, .09), zt-.2),): g.solid('gray', [(*p, zz) for p in q]+[(*p, zz+.16) for p in q]+[(*p, zz+.16) for p in P], [[i, i+1, k+i+1, k+i] for i in range(k-1)]+[[k+i, k+i+1, 2*k+i+1, 2*k+i] for i in range(k-1)])
    for e in (0, -1): g.wq(m, (*B[e], zb), (*Q[e], zb), (*Q[e], zt), (*P[e], zt))
    R = offs(P, -.05); st = max(1, round(4.2/max(.1, hypot(*(np.array(P[1])-np.array(P[0]))))))
    if po: [yeojang(g, R[i], R[i+1], zt, po, .6, m, L=9, holes=(i % 2 == 0)) for i in range(k-1)]
    if pi_: S = offs(P, -t+.55); [yeojang(g, S[i], S[i+1], zt, pi_, .5, m, L=9, holes=False) for i in range(k-1)]
def arcpts(cx, cy, r, a0, a1, n): return [(cx+r*cos(a), cy+r*sin(a)) for a in np.linspace(a0, a1, n+1)]
def ikgong():      # 익공: 기둥 위에서 앞으로 내민 쇠서 두 단
    g = Geo(); g.add('Deco', [(-.17, -.17, 0), (.17, -.17, 0), (.17, .17, 0), (-.17, .17, 0), (-.24, -.24, .2), (.24, -.24, .2), (.24, .24, .2), (-.24, .24, .2)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], uvc('leaf'))
    for z, o, c in ((-.10, .26, 'verm'), (.14, .36, 'pink')): silhouette(g, [(-.3, 0), (o, 0), (o+.26, .13), (o+.34, .30), (o+.12, .22), (o-.05, .26), (-.3, .26)], (0, 0, z), (0, 1, 0), .12, c, side='noerok')
    g.box('Deco', (-.5, -.06, .2), (.5, .06, .36), 'leaf'); [g.box('Deco', (x-.08, -.08, .36), (x+.08, .08, .46), 'verm') for x in (-.42, 0, .42)]; return g.mesh('Ikgong')
IK = ikgong(); BR2, BR3 = bracket(2, .30, .30), bracket(3, .30, .30)
SMALLB = Geo(); SMALLB.add('Deco', [(-.11, -.05, 0), (.11, -.05, 0), (.11, .05, 0), (-.11, .05, 0), (-.22, -.05, .30), (.22, -.05, .30), (.22, .05, .30), (-.22, .05, .30)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], uvc('leaf')); SMALLB.quad('Deco', [(-.16, -.056, .02), (.16, -.056, .02), (.16, -.056, .28), (-.16, -.056, .28)], uvr('flower')); SMALLB = SMALLB.mesh('Hwaban')      # 화반
def full(cols): return sorted(set([-c for c in cols]+list(cols)))
def ceiling(g, x, y, z):      # 우물천장
    nx, ny = max(1, round(x/.9)), max(1, round(y/.9))
    for i in range(nx):
        for j in range(ny): g.quad('Deco', [(x*i/nx, y*j/ny, z), (x*(i+1)/nx, y*j/ny, z), (x*(i+1)/nx, y*(j+1)/ny, z), (x*i/nx, y*(j+1)/ny, z)], uvr('ceil'))
class Pav:
    """기둥과 지붕만 있는 누각. xs, ys: 가운데에서 잰 기둥 줄, z0: 마루, hc: 기둥 높이, ov: 처마가 나간 길이"""
    def __init__(s, name, xs, ys, z0, hc, kind='gable', ov=1.7, rise=None, r=.17, lo=False, japs=3, lift=.75, yi=.5, xi=None, step=.30, inner=True, extra=None, chw=.62, floor='Deco', br=IK, ceil=True):
        g = s.g = Geo(); s.xs, s.ys, s.br, s.lo, s.name = xs, ys, br, lo, name; zt = s.zt = z0+hc; X, Y = xs[-1]+ov, ys[-1]+ov; rise = rise or Y*.60+.45; ins = [(x, y) for x in xs[:-1] for y in ys[:-1]] if inner else None
        columns(g, xs, ys, z0, zt, r, inner=ins, seg=8 if lo else 12); band(g, xs, ys, zt-.40, .34, .0, .5, panels=False, d=.11); band(g, xs, ys, zt+.36, .22, .0, .5, panels=False, d=.09); zp = s.zp = zt+.62; ze = s.ze = zt+.42
        for T, c in faces(xs, ys): g.solid('noerok', [T(0, 0, zt-.06), T(c[-1], 0, zt-.06), T(c[-1], 0, zt+.4), T(0, 0, zt+.4)], [[0, 1, 2, 3]]) if lo else None
        if ceil: ceiling(g, xs[-1], ys[-1], zt+.5) if not lo else g.quad('Deco', [(0, 0, zt+.5), (xs[-1], 0, zt+.5), (xs[-1], ys[-1], zt+.5), (0, ys[-1], zt+.5)], uvc('noerok'))
        if floor: g.box(floor, (0, 0, z0-.16), (xs[-1]+.3, ys[-1]+.3, z0), 'brown' if floor == 'Deco' else None, skip='-x -y')
        if kind == 'hip' and xi is None: xi = max(.05, X-Y*.95)
        if xi is None: xi = max(X*.42, X-Y*.78)
        s.top = ze+rise; build_roof(g, Roof(kind, X, Y, .45, .45, ze, lift, zr=ze+rise, xi=xi, xf=xi+.45, yi=Y*yi if kind == 'gable' else 0, sag=.18, step=step, k=.36), zp, xs[-1]+.08, ys[-1]+.08, lo=lo, japs=japs, rs=.68, chw=chw)
        if extra: extra(g)
    def put(s, loc, rz=0.):
        if not hasattr(s, 'me'): s.me = s.g.mesh(s.name)
        quarter(s.me, loc, rz); set_brackets(s.br, s.xs, s.ys, s.zt, Vector(loc), 9, rz)
        if not s.lo:
            M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z')
            for (T, c), a in zip(faces(s.xs, s.ys), (pi, pi/2)):
                f = full(c)
                for q, w in zip(f, f[1:]):
                    n = max(1, round((w-q)/1.15))
                    for i in range(1, n): [place(SMALLB, M @ Vector((v[0]*e, v[1]*e, s.zt)), a+rz+(pi if e < 0 else 0)) for v in [T(q+(w-q)*i/n, .02, 0)] for e in (1, -1)]
def rail(g, pts, z, h=.85, closed=False, sp=1.0):      # 계자난간: 둥근 돌란대, 연잎 받침, 궁판
    pts = [np.array(p, float) for p in pts]; pts = pts+pts[:1] if closed else pts
    for a, b in zip(pts, pts[1:]):
        l = np.hypot(*(b-a)); d = (b-a)/l; o = np.array([d[1], -d[0]]); n = max(1, round(l/sp)); g.tube('Deco', [(*(a+o*.10), z+h), (*(b+o*.10), z+h)], .045, 6, 'red'); g.quad('Deco', [(*a, z+.10), (*b, z+.10), (*b, z+.48), (*a, z+.48)], uvr('nakyang')); g.bar('Deco', (*a, z+.56), (*b, z+.56), .10, .08, 'red'); g.bar('Deco', (*a, z+.12), (*b, z+.12), .14, .12, 'red')
        for i in range(n+1): p = a+d*l*i/n; g.bar('Deco', (*(p-d*.03), z+.56), (*(p+o*.10-d*.03), z+h-.03), .07, .08, 'leaf'); g.bar('Deco', (*(p-o*.04), z+.5), (*(p+o*.05), z+.5), .07, .5, 'red')
def signm(n, W): 
    g = Geo(); H = W*170/500; g.box('Deco', (-W/2, 0, -H/2), (W/2, .09, H/2), 'red'); g.quad('Deco', [(-W/2, -.012, -H/2), (W/2, -.012, -H/2), (W/2, -.012, H/2), (-W/2, -.012, H/2)], uvr('s_'+n)); return g.mesh('Sign_'+n)
def putsign(n, W, loc, rz, off, tilt=-.2):      # off: 건물 안 좌표
    M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z'); s = place(signm(n, W), M @ Vector(off), rz); s.rotation_euler.x = tilt; return s
def stairs(g, x, y, z0, z1, w, d=-1, run=.32, m='Granite'):      # 디딤돌. y에서 d 쪽으로 내려간다
    n = max(1, round((z1-z0)/.19)); h = (z1-z0)/n; [g.box(m, (x-w/2, min(y+d*run*i, y+d*run*(i+1)), z0-.4), (x+w/2, max(y+d*run*i, y+d*run*(i+1)), z1-h*(i+1)+.0), skip='-z') for i in range(n-1)]
    for s in (1, -1): X = x+s*(w/2+.14); L = run*n; g.add(m, [(X+e*.15, y+d*q, z) for e in (-1, 1) for q, z in ((0, z0-.4), (0, z1+.05), (L, z0+.12), (L+.2, z0-.4))], [[0, 1, 2, 3], [4, 5, 6, 7], [1, 2, 6, 5], [2, 3, 7, 6]])
# 화면과 .blend 가 함께 쓰는 시설 목록: 이름, 자리, 방향, 빛을 비출 반폭과 높이, 밤 조명 색(0 노랑 1 파랑 2 붉은빛 3 초록)
FACS = []; SKIP = [(3, 23., 43.5)]      # SKIP: 여장을 놓지 않는 곳. 처음 것은 방화수류정이 앉은 자리
def fac(name, x, y, z, rz, w, d, z0, z1, col=0, key=0): FACS.append(dict(n=name, p=[round(float(v), 2) for v in (x, y, z)], r=round(float(rz), 4), h=[round(float(w), 2), round(float(d), 2)], z=[round(float(z0), 2), round(float(z1), 2)], c=col, k=key))
def onwall(p):      # 성벽선에서 가장 가까운 구간과 길이
    r = [(polyd(S['P'], [p[0]], [p[1]]), k) for k, S in enumerate(SEC)]; q, k = min(r, key=lambda v: v[0][0][0]); return k, float(q[2][0])
def spot(out, inn):
    """지도에서 읽은 바깥 두 모서리와 성벽 쪽 두 모서리 -> 자리, 방향, 안 너비, 바깥 너비, 나온 길이, 땅까지의 깊이"""
    out, inn = np.array(out, float), np.array(inn, float); c, o = inn.mean(0), out.mean(0); d = o-c; D_ = np.hypot(*d); W0, W1 = np.hypot(*(inn[0]-inn[1])), np.hypot(*(out[0]-out[1])); k, s = onwall(c); z = float(crest(k, s)); q = at(k, s); SKIP.append((k, s-W0/2-.05, s+W0/2+.05)); g = float(np.min(land.base(np.append(out[:, 0], o[0]+d[0]*.3), np.append(out[:, 1], o[1]+d[1]*.3))))
    return (float(q[0]), float(q[1]), z), ang(*d), float(W0), float(W1), float(D_+np.hypot(*(q-c))*np.sign(np.dot(c-q, d))), z-g

# ───────────────────────────── 5. 성문
def ongseong(g, R, cy, a0, a1, H, door=None, t=4.3, pav=False, n=30):
    """옹성: 벽돌로 쌓은 둥근 벽. door=(너비, 높이)면 가운데에 문을 낸다"""
    if not door: sweepwall(g, arcpts(0, cy, R, a0, a1, n), t, -.8, H, pi_=.75); return
    w, h = door; e = (w/2+2.1)/R; mid = -pi/2; sweepwall(g, arcpts(0, cy, R, a0, mid-e, n//2), t, -.8, H, pi_=.75); sweepwall(g, arcpts(0, cy, R, mid+e, a1, n//2), t, -.8, H, pi_=.75)
    X = R*sin(e); y0, y1 = cy-R-.35, cy-R*cos(e)+t+.25; T = H+1.75
    archwall(g, 'Brick', -X, X, -.6, T, [(0, w, h)], y0, -1, .02); archwall(g, 'Brick', -X, X, -.6, T, [(0, w, h)], y1, 1, .02); vault(g, 'Brick', 0, w, h, y0, y1)
    for s in (1, -1): g.wq('Brick', (s*X, y0, -.6), (s*X, y1, -.6), (s*X, y1-.14, T), (s*X, y0+.14, T))
    g.box('Granite', (-X, y0-.02, -.6), (-w/2-.55, y0+.4, 1.1)); g.box('Granite', (w/2+.55, y0-.02, -.6), (X, y0+.4, 1.1)); lid(g, 'Paving', [(-X, y0+.1), (X, y0+.1), (X, y1-.1), (-X, y1-.1)], T); leafdoors(g, 0, w, h, y0+2.0)
    for i in range(5): g.box('Dark', (-1.6+i*.8-.17, y0+.03, T-.62), (-1.6+i*.8+.17, y0+.12, T-.34))      # 오성지
    g.solid('gray', [(-X-.1, y0-.1, T-.12), (X+.1, y0-.1, T-.12), (X+.1, y0-.1, T+.04), (-X-.1, y0-.1, T+.04)], [[0, 1, 2, 3]]); yeojang(g, (-X, y0+.12), (X, y0+.12), T, 1.0, .5, 'Brick', 3.4)
    for s in (1, -1): yeojang(g, *[(s*X, y0+.7), (s*X, y1-.2)][::s], T, 1.0, .5, 'Brick', 3.0, holes=False)
def beastpanels(g, xs, ys, z0, z1, back):      # 위층 판문: 앞과 옆은 짐승 얼굴, 성 안쪽은 태극
    for k, (T, cols) in enumerate(faces(xs, ys)):
        for a, b, half in edge_bays(cols):
            frame(g, T, a, b, z0-.26, .26, .14); frame(g, T, a, b, z1, .14); w = 1.15; n = max(1, round((2*b if half else b-a)/w)); q = (2*b if half else b-a)/n
            for i in range(n):
                u = (-b if half else a)+q*(i+.5)
                if u < -.01: continue
                c, d = u-q/2+.06, u+q/2-.06; e = .5 if half and abs(u) < .01 else 0; g.quad('Door', [T(max(c, 0) if e else c, .02, z0), T(d, .02, z0), T(d, .02, z1), T(max(c, 0) if e else c, .02, z1)], uvr('beast' if not back or k else 'taegeuk', e, 0, 1, 1)); post(g, T, u+q/2, z0, z1, .10)
def biggate(name, sg, loc, rz, wing, key):
    """장안문과 팔달문: 돌 문대 위에 앞 5칸, 옆 2칸의 두 층 문루. wing: 양옆 경사벽이 끝나는 높이"""
    if 'g' not in biggate.__dict__:
        H = 7.4; X, YF, YB = 14.4, -5.1, 7.2; ym = 1.05; g = Geo(); d = Geo()
        archwall(d, 'Stone', -X, X, -.8, H, [(0, 5.0, 5.02)], YF, -1, .035, .72); archwall(d, 'Stone', -X, X, -.8, H, [(0, 5.64, 5.89)], YB, 1, .035, .72); vault(d, 'Stone', 0, 5.0, 5.02, YF, -1.2); vault(d, 'Stone', 0, 5.64, 5.89, -1.2, YB)
        d.quad('Stone', [(-2.82, -1.2, 5.02-.02), (2.82, -1.2, 5.0), (2.82, -1.2, 5.95), (-2.82, -1.2, 5.95)]); [d.quad('Stone', [(s*2.5, -1.2, -.1), (s*2.82, -1.2, -.1), (s*2.82, -1.2, 4.9), (s*2.5, -1.2, 4.9)]) for s in (1, -1)]
        d.quad('Deco', [(-2.6, -1.1, 4.95), (2.6, -1.1, 4.95), (2.6, 3.4, 4.95), (-2.6, 3.4, 4.95)], uvr('sinpan')); leafdoors(d, 0, 5.4, 5.1, -1.0)
        for s in (1, -1): d.wq('Stone', (s*X, YF, -.8), (s*X, YB, -.8), (s*X, YB-.29, H), (s*X, YF+.29, H))
        for y, s in ((YF, -1), (YB, 1)): d.box('Granite', (-X-.05, min(y-s*.29, y-s*.17), H-.16), (X+.05, max(y-s*.29, y-s*.17), H+.02)); [(d.box('Granite', (x-.13, min(y-s*.2, y+s*.62), H-.80), (x+.13, max(y-s*.2, y+s*.62), H-.57)), ball(d, 'Granite', (x, y+s*.62, H-.66), (.19, .22, .18))) for x in (-11.4, -5.0, 5.0, 11.4)]
        d.box('Paving', (-X+.05, YF+.3, H-.02), (X-.05, YB-.3, H+.04), skip='-z -x +x -y +y'); Y0, Y1 = YF+.33, YB-.33; XX = 13.35
        for a, b in (((-XX, Y0), (XX, Y0)), ((XX, Y0), (XX, Y1)), ((XX, Y1), (-XX, Y1)), ((-XX, Y1), (-XX, Y0))): yeojang(d, a, b, H, 1.75, .55, 'Brick', 6.7, .02)
        # 누각
        xs, ys = [2.55, 6.85, 10.95], [0, 3.85]; columns(g, xs, ys, H+.05, 9.25, .26, inner=[(x, 0) for x in xs[:2]]); band(g, xs, ys, 8.72, .5, .2, 1.42, sp=1.15); core(g, xs[-1]-.25, ys[-1]-.25, 9.5, 12.6)
        for T, cols in faces(xs, ys):
            for a, b, half in edge_bays(cols): n = 2 if half else 4; [g.quad('Deco', [T(a+(b-a)*i/n+.03, 0, H+.1), T(a+(b-a)*(i+1)/n-.03, 0, H+.1), T(a+(b-a)*(i+1)/n-.03, 0, 8.72), T(a+(b-a)*i/n+.03, 0, 8.72)], uvr('plank')) for i in range(n)]; [post(g, T, a+(b-a)*i/n, H+.05, 8.72, .12) for i in range(n+1)]
        build_roof(g, Roof('skirt', 14.0, 6.9, .85, .85, 11.0, 1.15, zr=12.55, xi=9.85, yi=2.95), 11.12, xs[-1]+.60, ys[-1]+.60, japs=5, rs=.9)
        xu, yu = [2.55, 6.85, 9.6], [0, 2.75]; core(g, xu[-1]-.2, yu[-1]-.2, 12.2, 15.6); columns(g, xu, yu, 12.4, 13.98, .22, base=False); beastpanels(g, xu, yu, 12.95, 13.52, False); band(g, xu, yu, 13.52, .46, .2, 1.65, sp=1.15)
        build_roof(g, Roof('hip', 12.95, 6.15, .85, .85, 15.05, 1.45, zr=18.35, xi=7.1, sag=.32), 15.85, xu[-1]+.90, yu[-1]+.90, japs=7, rs=.9); biggate.g = (g.mesh('BigGate'), d.mesh('BigGateBase'), xs, ys, xu, yu, YF)
        t = Geo()      # 성 안쪽(뒤) 위층은 태극 문짝으로 덮는다
        T = lambda u, o, z: (-u, yu[-1]+o, z); f = full(xu)
        for a, b in zip(f, f[1:]):
            n = max(1, round((b-a)/1.15)); q = (b-a)/n; [t.quad('Door', [T(a+q*i+.06, .06, 12.95), T(a+q*(i+1)-.06, .06, 12.95), T(a+q*(i+1)-.06, .06, 13.52), T(a+q*i+.06, .06, 13.52)], uvr('taegeuk')) for i in range(n)]
        biggate.t = t.mesh('BigGateBack')
    g, d, xs, ys, xu, yu, YF = biggate.g; L = Vector(loc)+Matrix.Rotation(rz, 3, 'Z') @ Vector((0, 1.05, 0)); quarter(g, L, rz); place(d, loc, rz); place(biggate.t, L, rz); set_brackets(BR2, xs, ys, 9.42, L, 1.15, rz); set_brackets(BR3, xu, yu, 14.18, L, 1.15, rz); putsign(sg, 3.9, L, rz, (0, -yu[-1]-1.75, 14.85), -.22)
    w = Geo(); X, E = 14.3, 21.6; z1 = wing      # 양옆 경사벽
    for s in (1, -1):
        for y, q in ((-.2, -1), (4.4, 1)): w.wq('Stone', (s*X, y+q*.2, -.8), (s*E, y+q*.2, -.8), (s*E, y, z1), (s*X, y, 7.3)); w.wq('Granite', (s*X, y+q*.08, 7.2), (s*E, y+q*.08, z1-.1), (s*E, y+q*.08, z1+.12), (s*X, y+q*.08, 7.42))
        n = max(4, round((7.4-z1)/.3)); [w.box('Granite', (min(s*(X+(E-X)*i/n), s*(X+(E-X)*(i+1)/n)), -.1, 7.3+(z1-7.3)*(i+1)/n-.6), (max(s*(X+(E-X)*i/n), s*(X+(E-X)*(i+1)/n)), 4.3, 7.3+(z1-7.3)*(i+.6)/n), skip='-z -y +y') for i in range(n)]
        w.wq('Stone', (s*E, -.3, -.8), (s*E, 4.5, -.8), (s*E, 4.4, z1), (s*E, -.2, z1)); yeojang(w, *[(s*X, -.1), (s*E, -.1)][::s], *((7.3, 1.2, .55, 'Brick', 1.9, .05) if s > 0 else (z1, 1.2, .55, 'Brick', 1.9, .05)), holes=False, zb=z1 if s > 0 else 7.3)
        e = 4.3; yeojang(w, *[(s*E, e), (s*X, e)][::s], *((z1, .7, .4, 'Brick', 1.9, .05) if s > 0 else (7.3, .7, .4, 'Brick', 1.9, .05)), holes=False, zb=7.3 if s > 0 else z1)
    ongseong(w, 20.6, YF+.4, -pi, 0, 5.0, (4.7, 4.6)); place(w.mesh(name), loc, rz)
    p = Pav.__dict__.get('ong') or Pav('OngPav', [1.55], [1.25], 0, 2.1, 'gable', 1.15, 1.6, .14, True, 0, .5, inner=False, chw=.45); Pav.ong = p; M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z'); p.put(M @ Vector((0, YF+.4-20.6+2.3, 6.85)), rz)
    fac(key, *loc, rz, 14.4, 6.2, -.5, 18.5, 0, 1); q = M @ Vector((0, YF-9, 0)); fac('옹성', q.x, q.y, loc[2], rz, 20.6, 11, -.5, 7, 0)
def smallgate(name, sg, loc, rz, h, key):
    """창룡문과 화서문: 홍예 하나에 앞 3칸, 옆 2칸의 한 층 문루, 한쪽이 트인 옹성. h: 성벽과 만나는 높이"""
    if 'p' not in smallgate.__dict__:
        H = 5.75; X, YF, YB = 8.75, -3.7, 5.3; d = Geo(); archwall(d, 'Stone', -X, X, -.8, H, [(0, 3.72, 4.2)], YF, -1, .035, .62); archwall(d, 'Stone', -X, X, -.8, H, [(0, 4.35, 4.75)], YB, 1, .035, .62); vault(d, 'Stone', 0, 3.72, 4.2, YF, -.6); vault(d, 'Stone', 0, 4.35, 4.75, -.6, YB); leafdoors(d, 0, 4.2, 4.3, -.4)
        d.quad('Stone', [(-2.2, -.6, 4.18), (2.2, -.6, 4.18), (2.2, -.6, 4.8), (-2.2, -.6, 4.8)]); [d.quad('Stone', [(s*1.86, -.6, -.1), (s*2.2, -.6, -.1), (s*2.2, -.6, 4.3), (s*1.86, -.6, 4.3)]) for s in (1, -1)]; d.quad('Deco', [(-2.1, -.5, 4.12), (2.1, -.5, 4.12), (2.1, 2.6, 4.12), (-2.1, 2.6, 4.12)], uvr('sinpan'))
        for s in (1, -1): d.wq('Stone', (s*X, YF, -.8), (s*X, YB, -.8), (s*X, YB-.2, H), (s*X, YF+.2, H))
        for y, s in ((YF, -1), (YB, 1)): d.box('Granite', (-X-.05, min(y-s*.23, y-s*.1), H-.16), (X+.05, max(y-s*.23, y-s*.1), H+.02))
        d.box('Paving', (-X+.05, YF+.2, H-.02), (X-.05, YB-.2, H+.04), skip='-z -x +x -y +y'); XX = 7.9
        for a, b in (((-XX, YF+.27), (XX, YF+.27)), ((XX, YF+.27), (XX, .2)), ((XX, 3.4), (XX, YB-.27)), ((XX, YB-.27), (-XX, YB-.27)), ((-XX, YB-.27), (-XX, 3.4)), ((-XX, .2), (-XX, YF+.27))): yeojang(d, a, b, H, 1.25, .5, 'Brick', 5.3, .02)
        for s in (1, -1): [d.box('Granite', (min(s*(X-.05+i*.34), s*(X+.29+i*.34)), .4, h-.7), (max(s*(X-.05+i*.34), s*(X+.29+i*.34)), 3.3, H-(H-h)*(i+1)/5), skip='-z') for i in range(5)]
        R = 11.0; a = 1.0; c = (0, YF-3.6); P = arcpts(*c, R, pi-.33, 2*pi-.55, 26); sweepwall(d, P, 3.4, -1.0, 3.45, po=1.2, pi_=.75); smallgate.d = d.mesh('SmallGateBase')
        smallgate.p = Pav('SmallGateHall', [1.75, 5.0], [0, 3.05], H+.15, 2.75, 'gable', 2.0, 2.9, .22, False, 5, .95, .5, floor='Granite', extra=lambda g: rail(g, [(5.15, 3.2), (0, 3.2)], H+.15, .7) or rail(g, [(5.15, 0), (5.15, 3.2)], H+.15, .7))
    M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z'); place(smallgate.d, loc, rz); L = M @ Vector((0, .8, 0)); smallgate.p.put(L, rz); putsign(sg, 2.7, L, rz, (0, -4.35, 9.2)); fac(key, *loc, rz, 8.8, 4.6, -.5, 12, 0, 1); q = M @ Vector((0, -7.3, 0)); fac('옹성', q.x, q.y, loc[2], rz, 11, 8, -.5, 4.6, 0)

# ───────────────────────────── 6. 수문: 화홍문, 남수문
def hwahong():
    x, y = land.HONG; sR = land.R_HONG; a, b = [np.array([np.interp(q, land.RS, land.RIV[:, k]) for k in (0, 1)]) for q in (sR-6, sR+6)]; rz = ang(*(a-b)); z = float(land.HGZ)      # 앞(-y)은 물이 들어오는 성 밖
    dn = z-float(land.bed(sR)); g = Geo(); D0, D1 = -3.4, 5.4; ar = [(i*3.62, 2.72 if i == 0 else 2.50, 2.46) for i in range(-3, 4)]; X = 15.2; za = -dn+.05; zt = 0
    archwall(g, 'Stone', -X, X, -dn-1.6, zt, ar, D0, -1, .0, .40, za); archwall(g, 'Stone', -X, X, -dn-1.6, zt, ar, D1, 1, .0, .40, za); [vault(g, 'Stone', c_, w, h, D0, D1, za) for c_, w, h in ar]; g.box('Stone', (-X, D0, -dn-1.6), (X, D1, za), skip='-z'); lid(g, 'Paving', [(-X, D0), (X, D0), (X, D1), (-X, D1)], .02)
    for i in range(-3, 3): q = i*3.62+1.81; g.add('Granite', [(q-.52, D0, za-.6), (q+.52, D0, za-.6), (q, D0-1.0, za-.6), (q-.52, D0, za+1.25), (q+.52, D0, za+1.25), (q, D0-1.0, za+1.0)], [[0, 2, 5, 3], [2, 1, 4, 5], [3, 5, 4]])      # 물 가르는 뾰족한 돌
    for i in ar: [g.box('Deco', (i[0]-i[1]/2+.25+j*.33, D0+.35, za), (i[0]-i[1]/2+.31+j*.33, D0+.41, za+2.35), 'iron') for j in range(int((i[1]-.3)/.33)+1)]      # 쇠살문
    g.box('Granite', (-X, D0-.12, -.22), (X, D0+.2, .04)); g.box('Granite', (-X, D1-.2, -.22), (X, D1+.12, .04))
    yeojang(g, (-X, D0+.12), (X, D0+.12), .02, 1.95, .55, 'Brick', 6.1, .02); fl = 1.05; FX, FY = 5.55, 2.35; cy = 1.0
    # 누각: 물 쪽은 벽돌벽, 성 안쪽은 거북등 무늬 머름과 붉은 문
    g.box('Granite', (-FX-.45, cy-FY-.4, 0), (FX+.45, cy+FY+.4, .32), skip='-z')
    for sx in (1, -1): [g.box('Granite', (min(sx*(FX+.35+i*.34), sx*(FX+.69+i*.34)), cy-1.1, -.05), (max(sx*(FX+.35+i*.34), sx*(FX+.69+i*.34)), cy+1.1, fl*(5-i)/6+.05), skip='-z') for i in range(5)]
    for sy in (1, -1):
        for a, b, n in ((-FX, -1.95, 'maze'), (-1.95, 1.95, 'plank'), (1.95, FX, 'maze')): g.quad('Deco', [(a+.1, cy+sy*FY, .3), (b-.1, cy+sy*FY, .3), (b-.1, cy+sy*FY, fl+.02), (a+.1, cy+sy*FY, fl+.02)], uvr(n)); [g.box('Deco', (e-.09, cy+sy*FY-.1, .3), (e+.09, cy+sy*FY+.1, fl), 'red') for e in (a, b)]
        g.box('Deco', (-FX, cy+sy*FY-.1, fl-.12), (FX, cy+sy*FY+.12, fl+.05), 'red')
    for sx in (1, -1): g.quad('Deco', [(sx*FX, cy-FY, .3), (sx*FX, cy+FY, .3), (sx*FX, cy+FY, fl), (sx*FX, cy-FY, fl)], uvr('maze')); g.box('Deco', (sx*FX-.1, cy-FY, fl-.12), (sx*FX+.12, cy+FY, fl+.05), 'red')
    # 성 안쪽 다리 난간과 한 단 떨어지는 바닥
    for i in range(9): q = -X+.4+i*(2*X-.8)/8; g.box('Granite', (q-.13, D1-.42, 0), (q+.13, D1-.16, 1.0))
    g.tube('Granite', [(-X+.4, D1-.29, .82), (X-.4, D1-.29, .82)], .09, 6)
    stairs(g, 1.6-X, D1, -dn-1.2, 0, 2.2, 1, .34)
    dw = 1.3
    for i in range(4): g.box('Stone', (-X, D1+i*.42, -dn-dw-.7), (X, D1+.42+i*.42, -dn-.02-dw*(i+1)/5+.05), skip='-z')
    me = g.mesh('Hwahongmun'); place(me, (x, y, z), rz); M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
    h = Pav('HwahongHall', [1.95, 5.4], [0, 2.2], fl+.05, 2.65, 'gable', 2.0, 3.0, .19, False, 4, 1.0, .5, extra=lambda q: rail(q, [(5.5, 2.4), (0, 2.4)], fl+.05, .62) or rail(q, [(5.5, 0), (5.5, 2.4)], fl+.05, .62)); L = M @ Vector((0, cy, 0)); h.put(L, rz)
    putsign('hong', 2.6, L, rz+pi, (0, -4.0, 3.95)); fac('화홍문', x, y, z, rz, 15.2, 4.4, -dn, 7.2, 2, 1); return rz, M
def namsu():
    x, y = land.NAM; sR = land.R_NAM; a, b = [np.array([np.interp(q, land.RS, land.RIV[:, k]) for k in (0, 1)]) for q in (sR-6, sR+6)]; rz = ang(*(b-a)); z = float(land.NGZ); dn = z-float(land.bed(sR)); g = Geo(); D0, D1 = -2.95, 2.95; X = 14.9; ar = [(i*3.05, 2.15, 2.35) for i in range(-4, 5)]; za = -dn+.05; zt = .9
    for y0, s in ((D0, -1), (D1, 1)): archwall(g, 'Stone', -X, X, -dn-1.6, zt, ar, y0, s, .0, .38, za)
    [vault(g, 'Stone', *q, D0, D1, za) for q in ar]; g.box('Stone', (-X, D0, -dn-1.6), (X, D1, za), skip='-z'); lid(g, 'Paving', [(-X, D0), (X, D0), (X, D1), (-X, D1)], zt+.02); g.box('Granite', (-X, D0-.1, zt-.2), (X, D0+.2, zt+.03))
    T = 5.2; g.box('Brick', (-X, D0+.1, zt), (X, D0+3.1, T), skip='-z'); [hole(g, (q, D0+.1, zt+h), (1, 0), (0, -1), .32, .5) for q in np.arange(-13.5, 14, 1.8) for h in (1.3, 3.0)]; [g.box('Dark', (q-.55, D0+3.02, zt), (q+.55, D0+3.13, zt+2.0)) for q in np.arange(-12, 13, 4.)]; yeojang(g, (-X, D0+.15), (X, D0+.15), T, 1.2, .5, 'Brick', 6, .02)
    p = Pav('NamsuHall', [1.3, 3.9], [1.1], T+.02, 1.9, 'gable', 1.0, 1.6, .13, True, 0, .5, inner=False, chw=.4); place(g.mesh('Namsumun'), (x, y, z), rz); M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z'); [p.put(M @ Vector((q, D0+1.7, 0)), rz) for q in (0,)]; fac('남수문', x, y, z, rz, 14.9, 3, -dn, 7, 0, 1)

# ───────────────────────────── 7. 방화수류정, 공심돈, 봉돈, 장대
def rrect(w, d, r, n=5): return [(sx*(w/2-r)+r*cos(a), sy*(d/2-r)+r*sin(a)) for sx, sy, a0 in ((1, -1, -pi/2), (1, 1, 0), (-1, 1, pi/2), (-1, -1, pi)) for a in np.linspace(a0, a0+pi/2, n+1)]
def bandring(g, P, z, h=.16, e=.09, m='gray'):      # 벽을 두르는 띠
    Q = offs(P, e, True); n = len(P); g.solid(m, [(*p, z) for p in P]+[(*p, z) for p in Q]+[(*p, z+h) for p in Q]+[(*p, z+h) for p in P], [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i] for k in range(3) for i in range(n)])
def scale(P, k): return [(x*k, y*k) for x, y in P]
def ringyeo(g, P, z, h=1.2, L=3.0, m='Brick', holes=True, t=.5):
    Q = offs(P, -.08, True); n = len(Q); l = [np.hypot(*(Q[(i+1) % n]-Q[i])) for i in range(n)]; [yeojang(g, Q[i], Q[(i+1) % n], z, h, t, m, L, .02, holes=holes and l[i] > 1.2) for i in range(n)]
FIN = Geo(); FIN.lathe('Tile', [(.42, 0), (.46, .16), (.26, .30), (.36, .52), (.38, .72), (.22, .88), (.28, 1.06), (.26, 1.26), (.12, 1.42), (.10, 1.62), (.02, 1.86)], 12); FIN = FIN.mesh('Jeolbyeongtong')      # 절병통
def banghwa():
    """방화수류정: 바위 언덕 위 ㄱ자 누각. 지붕은 팔작지붕 둘을 十자로 겹치고 절병통을 얹는다. x 동, y 북"""
    (x, y), rz = land.BANG, -.03; z = land.BGZ; fl = 2.6; g = Geo(); pl = [(-5.6, -6.3), (-.1, -6.3), (-.1, -3.5), (5.6, -3.5), (5.6, 3.6), (4.6, 5.6), (2.9, 7.6), (.1, 7.6), (-1.7, 5.6), (-1.7, 3.6), (-5.6, 3.6)]
    prism(g, 'Seong', offs(pl, .4, True), pl, -6., -.35); prism(g, 'Granite', offs(pl, .08, True), offs(pl, .08, True), -.36, 0); lid(g, 'Paving', offs(pl, .08, True), 0); A = [(-4.7, -2.6), (4.7, 2.6)]; B = (1.25, 1.55, 2.35, 4.95)
    wall = [(-4.7, -5.3), (-.9, -5.3), (-.9, -2.6), (4.7, -2.6), (4.7, 2.6), (3.6, 2.6), (3.6, 6.5), (-1.1, 6.5), (-1.1, 2.6), (-4.7, 2.6)]
    for i, (a, b) in enumerate(zip(wall, wall[1:]+wall[:1])):      # 아래층: 서쪽은 十자 무늬 벽돌벽, 나머지는 돌기둥과 판문
        l = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(l/2.2)); P = lambda q: (a[0]+(b[0]-a[0])*q, a[1]+(b[1]-a[1])*q); west = i in (0, 8, 9)
        for k in range(n):
            p, q = P(k/n), P((k+1)/n)
            if west: g.quad('Deco', [(*p, 0), (*q, 0), (*q, fl-.3), (*p, fl-.3)], uvr('cross', 0, 0, min(1, l/n/2.4), .95))
            else: g.quad('Deco', [(*p, .5), (*q, .5), (*q, fl-.3), (*p, fl-.3)], uvr('plank')); g.quad('Brick', [(*p, 0), (*q, 0), (*q, .5), (*p, .5)])
        for k in range(n+1): p = P(k/n); g.lathe('Granite', [(.26, 0), (.24, 1.55), (.02, 1.55)], 8, p); g.lathe('Deco', [(.17, 1.55), (.17, fl)], 8, p, 'red')
    out = offs(wall, .55, True); g.add('Deco', [(*p, fl) for p in out], [list(range(len(out)))], uvc('brown')); prism(g, 'Deco', out, out, fl-.28, fl); rail(g, [tuple(p) for p in offs(wall, .48, True)], fl, .72, True); g.solid('red', [(*p, fl-.28) for p in out]+[(*p, fl+.02) for p in out], [[i, (i+1) % 10, (i+1) % 10+10, i+10] for i in range(10)])
    # 겨울을 나려고 한쪽에 단 분합문 대신 온돌방의 벽
    for a, b in (((-4.6, -2.5), (-1.2, -2.5)), ((-1.2, -2.5), (-1.2, .4)), ((-1.2, .4), (-4.6, .4)), ((-4.6, .4), (-4.6, -2.5))): n = 3; [g.quad('Door', [(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n, fl+.05), (a[0]+(b[0]-a[0])*(i+1)/n, a[1]+(b[1]-a[1])*(i+1)/n, fl+.05), (a[0]+(b[0]-a[0])*(i+1)/n, a[1]+(b[1]-a[1])*(i+1)/n, fl+2.3), (a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n, fl+2.3)], uvr('door')) for i in range(n)]
    stairs(g, 1.2, -2.7, 0, fl, 1.5, -1, .30); place(g.mesh('Banghwasuryujeong'), (x, y, z), rz); M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
    h1 = Pav('BangHallA', [1.55, 4.6], [0, 2.5], fl+.02, 2.45, 'gable', 1.75, 2.75, .16, False, 3, .95, .5, 2.7, floor=None); h2 = Pav('BangHallB', [1.9, 5.8], [0, 2.3], fl+.02, 2.45, 'gable', 1.75, 2.75, .16, False, 3, .95, .5, 3.9, floor=None)
    h1.put(M @ Vector((0, 0, 0)), rz); h2.put(M @ Vector((1.25, .65, 0)), rz+pi/2); h3 = Pav('BangHallC', [1.85], [1.6], fl+.02, 2.45, 'gable', 1.6, 2.1, .16, False, 3, .9, .5, .9, inner=False, floor=None); h3.put(M @ Vector((-2.8, -3.7, 0)), rz+pi/2)
    place(FIN, M @ Vector((1.25, 0, h1.top+.35)), rz, 1.05); putsign('bang', 2.3, (x, y, z), rz+pi/2, (-.4, -6.4, fl+2.75)); fac('방화수류정', x, y, z, rz, 6.5, 7, -3, 9.5, 1, 1)
def seobuk():
    """서북공심돈: 돌 치성 위 3층 벽돌 망루와 포사"""
    L, rz, W0, W1, D, hg = spot([(-398.8, 93.4), (-392.6, 96.2)], [(-396, 87.1), (-389.8, 89.8)]); g = Geo(); w = 7.2; c = (0, -D/2+.35); T = lambda P: [(x+c[0], y+c[1]) for x, y in P]; zb = -hg-1.2; zs = -hg+4.65; zt = zs+5.6
    for m, a, b, z0, z1 in (('Stone', 1.06, 1.0, zb, zs), ('Brick', .985, .91, zs, zt)): prism(g, m, T(scale(rrect(w, w, .9), a)), T(scale(rrect(w, w, .9), b)), z0, z1)
    P = scale(rrect(w, w, .9), 1.0); bandring(g, T(P), zs-.1, .16, .06); [bandring(g, T(scale(P, k)), z, .13, .06) for k, z in ((.96, zs+1.9), (.935, zs+3.8), (.91, zt-.08))]
    for sx, sy in ((0, -1), (1, 0), (-1, 0), (0, 1)):
        u = (-sy, sx)
        for z, n, k in ((zs+1.0, 3, .972), (zs+2.9, 3, .947), (zs+4.8, 3, .922)): [hole(g, (c[0]+sx*w/2*k+u[0]*q, c[1]+sy*w/2*k+u[1]*q, z), u, (sx, sy), .34, .42, .03) for q in np.linspace(-1.9, 1.9, n)]
    for q in (-1.3, 1.3): g.add('Dark', [(q-.16, c[1]-w/2*1.0-.05, zs-.2), (q+.16, c[1]-w/2*1.0-.05, zs-.2), (q+.16, c[1]-w/2*1.055-.03, -hg+.8), (q-.16, c[1]-w/2*1.055-.03, -hg+.8)], [[0, 1, 2, 3]])      # 현안
    lid(g, 'Paving', T(scale(P, .91)), zt); ringyeo(g, T(scale(P, .91)), zt, 1.0, 3.2); place(g.mesh('SeobukGongsimdon'), L, rz); M = Matrix.Translation(L) @ Matrix.Rotation(rz, 4, 'Z')
    Pav('SeobukHall', [0, 2.05], [0, 1.85], zt+.45, 1.75, 'gable', 1.35, 1.95, .13, False, 3, .75, .5, inner=False, chw=.5, extra=lambda q: [q.quad('Deco', [(a, 1.8, zt+.3), (b, 1.8, zt+.3), (b, 1.8, zt+1.9), (a, 1.8, zt+1.9)], uvr('plank')) for a, b in ((0, 1.95),)]+[q.quad('Deco', [(2.0, 0, zt+.3), (2.0, 1.8, zt+.3), (2.0, 1.8, zt+1.9), (2.0, 0, zt+1.9)], uvr('plank'))]).put(M @ Vector((c[0], c[1], 0)), rz)
    q = M @ Vector((c[0], c[1], 0)); fac('서북공심돈', q.x, q.y, L[2], rz, 3.6, 3.6, -hg, zt+5, 0, 1)
def dongbuk():
    """동북공심돈: 벽돌로 쌓은 타원형 3층 망루, 소라각"""
    x, y = 920.8, 474.8; z = float(land.base(x, y)); rz = ang(-.45, -.9); g = Geo(); n = 40; E = lambda k: [(6.6*k*cos(a), 5.5*k*sin(a)) for a in np.arange(n)/n*2*pi]; H = 5.45
    prism(g, 'Seong', E(1.025), E(1.01), -.9, .5)
    for z0, z1, a, b in ((.5, 2.3, 1.0, .985), (2.3, 4.1, .975, .96), (4.1, H, .95, .94)): prism(g, 'Brick', E(a), E(b), z0, z1)
    for k, q in ((.985, 2.24), (.96, 4.04), (.94, H-.1)): bandring(g, E(k), q, .15, .10)
    for q, k, cnt, o in ((1.45, .994, 9, .1), (3.2, .97, 11, .3), (4.75, .946, 13, 0)):
        for i in range(cnt): a = (i+o)/cnt*2*pi; nn = Vector((cos(a)/6.6, sin(a)/5.5, 0)).normalized(); hole(g, (6.6*k*cos(a), 5.5*k*sin(a), q), (-nn.y, nn.x), (nn.x, nn.y), .36, .44, .03)
    lid(g, 'Paving', E(.94), H); ringyeo(g, E(.94), H, 1.25, 3.2, holes=False); 
    for i in range(14): a = i/14*2*pi+.1; nn = Vector((cos(a)/6.6, sin(a)/5.5, 0)).normalized(); hole(g, (6.6*.93*cos(a), 5.5*.93*sin(a), H+.6), (-nn.y, nn.x), (nn.x, nn.y), .3, .4, .05)
    g.box('Brick', (-1.15, -5.62, -.5), (1.15, -4.9, 2.55)); A = arch(1.5, 2.05, 10); g.add('Deco', [(p, -5.66, q+.05) for p, q in A], [list(range(len(A)))], uvc('red')); [g.box('Deco', (q-.02, -5.68, .1), (q+.02, -5.655, 1.9), 'brown') for q in (-.4, 0, .4)]; g.box('Granite', (-1.2, -6.3, -.5), (1.2, -5.6, .06))
    place(g.mesh('DongbukGongsimdon'), (x, y, z), rz); M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z'); Pav('DongbukHall', [1.0, 2.6], [1.35], H+.2, 2.1, 'gable', 1.25, 1.8, .13, False, 3, .7, .5, inner=False, chw=.5).put(M @ Vector((.3, .9, 0)), rz); fac('동북공심돈', x, y, z, rz, 6.6, 5.5, -.5, 10, 0, 1)
def bongdon():
    """봉돈: 성벽에서 튀어나온 돌단 위에 벽돌을 층층이 쌓고 화두 다섯을 세운다"""
    P = np.array([(635, -390.4), (627.2, -403), (633.2, -406.6), (641, -394.1)]); k, s = onwall(P.mean(0)); q = at(k, s); d = np.array([.85, -.527]); W = 14.8; z = float(crest(k, s)); L = (float(q[0]), float(q[1]), z); rz = ang(*d); SKIP.append((k, s-W/2-.1, s+W/2+.1)); hg = z-float(np.min(land.base(*(q[:, None]+d[:, None]*np.array([3., 6]))))); D = 5.6; g = Geo(); zb = -hg-1.2
    A = [(-W/2-.3, .6), (-W/2-.3, -D-.35), (W/2+.3, -D-.35), (W/2+.3, .6)]; B = [(-W/2, .6), (-W/2, -D), (W/2, -D), (W/2, .6)]; prism(g, 'Stone', A, B, zb, -.4, False); lid(g, 'Paving', B, -.4); C = [(-W/2+.15, .6), (-W/2+.15, -D+.15), (W/2-.15, -D+.15), (W/2-.15, .6)]; T = [(x*.985, y*.975 if y < 0 else y) for x, y in C]; prism(g, 'Brick', C, T, -.4, 2.6, False)
    g.solid('gray', [(-W/2-.06, -D-.06, -.5), (W/2+.06, -D-.06, -.5), (W/2+.06, -D-.06, -.34), (-W/2-.06, -D-.06, -.34)], [[0, 1, 2, 3]]); Y = -D+.25
    for a, b, h in ((-W/2+.2, -5.0, 1.1), (-5.0, -2.2, 1.9), (-2.2, 2.2, 2.7), (2.2, 5.0, 1.9), (5.0, W/2-.2, 1.1)): g.box('Brick', (a, Y, 2.5), (b, Y+.75, 2.6+h)); g.box('Deco', (a-.08, Y-.09, 2.6+h), (b+.08, Y+.84, 2.6+h+.16), 'gray'); [hole(g, (q, Y, 2.6+h-.62), (1, 0), (0, -1)) for q in np.arange(a+.6, b-.3, .95)]
    for q in np.arange(-6.2, 6.3, 1.55): hole(g, (q, -D+.13, 1.2), (1, 0), (0, -1), .32, .42, .03)
    for i in (-1, 1): X = i*(W/2-.62); g.box('Brick', (X-.42, Y+.7, 2.5), (X+.42, .5, 3.6)); g.box('Deco', (X-.5, Y+.7, 3.6), (X+.5, .58, 3.76), 'gray')
    g.box('Brick', (-W/2+.7, Y+.7, 0), (W/2-.7, -2.35, 2.6), skip='-z -y'); g.box('Brick', (-W/2+.7, -2.35, 0), (W/2-.7, -.9, 1.3), skip='-z'); g.box('Paving', (-W/2+.3, -.9, -.3), (W/2-.3, 3.6, .06)); g.box('Brick', (-W/2+.2, 3.2, -.3), (-1.2, 3.75, 2.1)); g.box('Brick', (1.2, 3.2, -.3), (W/2-.2, 3.75, 2.1)); [g.box('Deco', (a, 3.1, 2.1), (b, 3.85, 2.28), 'gray') for a, b in ((-W/2+.1, -1.1), (1.1, W/2-.1))]
    for i in range(5):      # 화두: 벌집 모양 벽돌 굴뚝
        X = (i-2)*2.75; n = 18; pr = [(1.02, 0), (1.08, .5), (1.06, 1.2), (.98, 2.0), (.84, 2.8), (.66, 3.35)]; u = 0
        for (r0, z0), (r1, z1) in zip(pr, pr[1:]): prism(g, 'Brick', [(X+r0*cos(a), -3.35+r0*sin(a)) for a in np.arange(n)/n*2*pi], [(X+r1*cos(a), -3.35+r1*sin(a)) for a in np.arange(n)/n*2*pi], 2.55+z0, 2.55+z1)
        g.lathe('Deco', [(.66, 5.9), (.72, 5.92), (.70, 6.02), (.42, 6.04), (.40, 5.6), (.01, 5.6)], n, (X, -3.35), 'black'); g.box('Dark', (X-.22, -2.42, 2.75), (X+.22, -2.27, 3.35))
    place(g.mesh('Bongdon'), L, rz); M = Matrix.Translation(L) @ Matrix.Rotation(rz, 4, 'Z'); q = M @ Vector((0, -2.5, 0)); fac('봉돈', q.x, q.y, z, rz, 7.4, 3.2, -hg, 9, 0, 1)
def seojang():
    x, y = -334.3, -472.2; z = float(land.base(x, y)); rz = ang(.998, .055); g = Geo(); b = 6.6; prism(g, 'Stone', [(-b, -b), (b, -b), (b, b), (-b, b)], [(-b+.05, -b+.05), (b-.05, -b+.05), (b-.05, b-.05), (-b+.05, b-.05)], -1.6, .95); g.box('Granite', (-b-.05, -b-.05, .82), (b+.05, b+.05, 1.02)); [stairs(g, q, -b, 0, 1.0, 2.0, -1) for q in (-3, 3)]; place(g.mesh('SeojangdaeBase'), (x, y, z), rz); L = (x, y, z)
    lo = Geo(); xs = ys = [1.6, 4.6]; zf = 1.02      # 서장대: 아래 3×3칸, 위 1칸
    columns(lo, xs, ys, zf, 4.05, .19, inner=[(1.6, 1.6)]); [lo.lathe('Granite', [(.24, zf), (.22, zf+.95), (.02, zf+.95)], 4, p, a0=pi/4, smooth=False) for p in ((1.6, 4.6), (4.6, 4.6), (4.6, 1.6))]; band(lo, xs, ys, 3.65, .36, .0, .5, panels=False); band(lo, xs, ys, 4.42, .24, .0, .5, panels=False, d=.09); ceiling(lo, 4.6, 4.6, 4.5); lo.box('Deco', (0, 0, zf), (2.6, 2.6, zf+.45), 'brown', skip='-x -y')
    build_roof(lo, Roof('skirt', 6.45, 6.45, .5, .5, 4.45, .85, zr=6.05, xi=2.5, yi=2.5, k=.36), 4.68, 4.7, 4.7, japs=3, rs=.68); u = [1.95]; columns(lo, u, u, 5.9, 7.55, .17, base=False); core(lo, 1.8, 1.8, 5.8, 7.9)
    for T, c in faces(u, u): [lo.quad('Door', [T(a, .02, 6.3), T(a+.95, .02, 6.3), T(a+.95, .02, 7.15), T(a, .02, 7.15)], uvr('plank')) for a in (0, .95)]
    band(lo, u, u, 7.17, .36, .0, .5, panels=False); band(lo, u, u, 7.92, .24, .0, .5, panels=False, d=.09); build_roof(lo, Roof('hip', 3.7, 3.7, .45, .45, 7.95, .8, zr=10.35, xi=.06, k=.42), 8.18, 2.05, 2.05, japs=3, rs=.66, chw=0); quarter(lo.mesh('Seojangdae'), L, rz); set_brackets(IK, xs, ys, 4.05, Vector(L), 1.5, rz); set_brackets(IK, u, u, 7.55, Vector(L), 1.3, rz); place(FIN, (x, y, z+10.25), rz, 1.1)
    putsign('seojang', 2.2, L, rz, (0, -3.35, 7.75)); fac('서장대', x, y, z, rz, 6.4, 6.4, 0, 11, 2, 1)
    d = Geo(); x, y = -354.3, -468.8; zz = float(land.base(x, y)); n = 8; r = 3.4; T = float(crest(*onwall((x, y))))+1.9-zz; oct_ = lambda r: [(r*cos(a), r*sin(a)) for a in (np.arange(n)+.5)/n*2*pi]; prism(d, 'Stone', oct_(r), oct_(r*.88), -1.5, T); lid(d, 'Paving', oct_(r*.88), T); ringyeo(d, oct_(r*.88), T, 1.0, 2.0, holes=False); stairs(d, 0, -r*.80, 0, T, 1.5, -1, .3); place(d.mesh('Seonodae'), (x, y, zz), pi/2); fac('서노대', x, y, zz, 0, 3.2, 3.2, 0, T+1, 2)
def yeonmu():
    """연무대(동장대): 돌단 위에 사방이 트인 앞 5칸, 옆 3칸 팔작지붕"""
    x, y = 792.8, 376.0; z = float(land.base(x, y)); rz = atan2(9.7, 15.2)+0.; rz = ang(.538, -.843); g = Geo(); X, Y = 14.5, 11.0; zf = 1.35; prism(g, 'Stone', [(-X, -Y), (X, -Y), (X, Y), (-X, Y)], [(-X+.05, -Y+.05), (X-.05, -Y+.05), (X-.05, Y-.05), (-X+.05, Y-.05)], -1.6, zf); lid(g, 'Paving', [(-X, -Y), (X, -Y), (X, Y), (-X, Y)], zf); g.box('Granite', (-X-.05, -Y-.05, zf-.16), (X+.05, -Y+.4, zf+.02)); g.box('Granite', (-10.2, -7.2, zf), (10.2, 7.2, zf+.45), skip='-z'); [stairs(g, q, -Y, 0, zf, 3.0, -1) for q in (-3.6, 0, 3.6)]
    [yeojang(g, a, b, zf, .95, .45, 'Brick', 4, .02, holes=False) for a, b in (((X-.2, -Y+3), (X-.2, Y-.2)), ((X-.2, Y-.2), (-X+.2, Y-.2)), ((-X+.2, Y-.2), (-X+.2, -Y+3)))]; place(g.mesh('YeonmudaeBase'), (x, y, z), rz)
    Pav('Yeonmudae', [1.8, 5.2, 8.4], [1.75, 5.0], zf+.45, 3.3, 'gable', 2.3, 4.1, .24, False, 5, 1.25, .5, floor='Granite', chw=.8).put((x, y, z), rz); putsign('yeonmu', 2.7, (x, y, z), rz, (0, -6.55, zf+4.25)); fac('연무대', x, y, z, rz, 10, 7.4, 0, 10, 0, 1)

# ───────────────────────────── 8. 치성, 포루, 적대, 노대, 각루, 암문: 자리와 크기를 맞춘 단순한 모양
def chi(name, out, inn, kind='chi', col=0, label=True):
    L, rz, W0, W1, D, hg = spot(out, inn); g = Geo(); b = .055*hg; m = 'Stone' if kind in ('jeok', 'no') else 'Seong'; zb = -hg-1.3; T = [(-W0/2, .9), (-W1/2, -D), (W1/2, -D), (W0/2, .9)]; up = dict(chi=0, po=.1, pao=.9, jeok=1.25, no=.9)[kind]; B = [(x+np.sign(x)*b, y-(b if y < 0 else 0)) for x, y in T]
    if kind == 'pao': zs = -hg*.55; M_ = [((p[0]+q[0])/2, (p[1]+q[1])/2) for p, q in zip(T, B)]; prism(g, m, B, M_, zb, zs, False); prism(g, 'Brick', M_, T, zs, up, False); [hole(g, (q, -D-(b*.5*(up-zz)/(up-zs)), zz), (1, 0), (0, -1), .3, .4, .05) for zz in (zs+.9, zs+2.3) if zz < up-.3 for q in (-W1*.28, 0, W1*.28)]; [hole(g, (s*(W1/2+b*.5*(up-zz)/(up-zs)+(W0-W1)/2*(D+q)/D), q, zz), (0, 1), (s, 0), .3, .4, .06) for s in (1, -1) for zz in (zs+.9, zs+2.3) if zz < up-.3 for q in (-D*.75, -D*.4)]
    else: prism(g, m, B, T, zb, up, False)
    if kind in ('jeok', 'no'): [g.add('Dark', [(q-.17, -D-.02-.0, up-.6), (q+.17, -D-.02, up-.6), (q+.17, -D-b*.72-.02, -hg*.72), (q-.17, -D-b*.72-.02, -hg*.72)], [[0, 1, 2, 3]]) for q in ((-W1*.22, 0, W1*.22) if kind == 'jeok' else (-W1*.2, W1*.2))]      # 현안
    bandpts = offs(T, .10); g.solid('gray', [(*p, up-.22) for p in bandpts]+[(*p, up-.06) for p in bandpts]+[(*p, up-.06) for p in T], [[i, i+1, i+5, i+4] for i in range(3)]+[[4+i, 5+i, 9+i, 8+i] for i in range(3)]); lid(g, 'Paving', T, up); g.quad('Seong', [(-W0/2, .9, -2), (W0/2, .9, -2), (W0/2, .9, up), (-W0/2, .9, up)])
    n = max(1, round(up/.2)); [g.box('Granite', (-1.1, .9+i*.32, -.4), (1.1, 1.22+i*.32, up*(n-i)/(n+1)), skip='-z') for i in range(n)]; R = offs(T, -.05); y = 'Brick' if kind in ('pao', 'jeok', 'no') else 'Yeo'; h = 1.3
    if kind == 'jeok': [yeojang(g, a, q, up, h, .6, y, 2.6, .02, zb=up) for a, q in zip(R, R[1:])]; [g.box('Brick', (s*W1/2*.98-.75, -D+.12, up), (s*W1/2*.98+.75, -D+.75, up+1.9)) for s in ()]
    else: [yeojang(g, a, q, up, h, .6, y, 3.4, .28 if kind == 'chi' else .02) for a, q in zip(R, R[1:])]
    place(g.mesh('Chi_'+kind), L, rz); M = Matrix.Translation(L) @ Matrix.Rotation(rz, 4, 'Z'); top = 2
    if kind in ('po', 'pao'):
        a, bb = max(1.6, min(W0, W1)/2-1.15), max(1.8, (D+.9)/2-1.0); key = (round(a*2)/2, round(bb*2)/2, kind); PAVS = chi.pav; ov = 1.15
        if key not in PAVS: zf = .55 if kind == 'po' else .35; PAVS[key] = Pav(f'Pav{len(PAVS)}', [key[1]/3, key[1]], [0, key[0]] if key[0] > 2.2 else [key[0]], zf, 2.0, 'gable', ov, 1.75, .13, True, 0, .55, inner=False, chw=.45, floor='Granite', extra=(lambda g, k=key, zf=zf: [g.quad('Deco', [(u0, k[0]-.02, zf), (u1, k[0]-.02, zf), (u1, k[0]-.02, zf+.8), (u0, k[0]-.02, zf+.8)], uvr('plank')) for u0, u1 in ((0, k[1]/3), (k[1]/3, k[1]))]+[g.quad('Deco', [(k[1]-.02, 0, zf), (k[1]-.02, k[0], zf), (k[1]-.02, k[0], zf+.8), (k[1]-.02, 0, zf+.8)], uvr('plank'))]))
        PAVS[key].put(M @ Vector((0, (.9-D)/2, up)), rz+pi/2); top = 6
    q = M @ Vector((0, -D/2, 0)); fac(name, q.x, q.y, L[2], rz, max(W0, W1)/2, D/2, -hg, up+top, col, 0 if label else -1)
chi.pav = {}
CHIS = [('남치', 'chi', (31.2, -851.4), (36.9, -851), (30.8, -844.2), (36.6, -843.8)), ('남포루', 'pao', (-76.2, -867.8), (-70.2, -866.2), (-78.7, -858.1), (-72.7, -856.6)), ('서삼치', 'chi', (-278, -821.9), (-274.4, -823.9), (-275.3, -817.4), (-271.2, -819)), ('서포루(鋪)', 'po', (-367.3, -669.9), (-366.4, -675.6), (-361.1, -668.3), (-358.8, -674)), ('서이치', 'chi', (-391.9, -380.1), (-389.1, -384.4), (-387.1, -376.9), (-384.1, -381.2)), ('서포루', 'pao', (-464.8, -275.9), (-462.8, -281.7), (-455.3, -272.6), (-453.3, -278.4)), ('서일치', 'chi', (-514.9, -133.9), (-515.6, -138.6), (-509.1, -134.1), (-509.8, -139)),
        ('북포루(鋪)', 'po', (-287.1, 151.3), (-280.3, 154.5), (-284.2, 145.2), (-277.4, 148.4)), ('북서포루', 'pao', (-158.8, 246.2), (-154.2, 250.2), (-152.8, 239.6), (-148.3, 243.7)), ('북서적대', 'jeok', (-51.3, 403.5), (-46.5, 406.5), (-47.1, 396.8), (-41.1, 399.2)), ('북동적대', 'jeok', (60.9, 476.8), (66.3, 481.1), (66.8, 468.9), (71.6, 472.3)), ('북동치', 'chi', (76, 479.5), (81.5, 476), (74, 471.5), (79.5, 468)), ('북동포루', 'pao', (215.3, 401.4), (219.9, 397.5), (209.5, 394.7), (214.2, 390.8)),
        ('동북포루', 'po', (483.5, 265.5), (490.4, 265.6), (483.6, 259.4), (490.6, 259.5)), ('동북노대', 'no', (989.2, 433.7), (985.1, 440.3), (984.7, 430.6), (982.4, 435)), ('동일포루', 'po', (923.5, 92.1), (926.5, 97.5), (914.8, 97), (917.8, 102.3)), ('동일치', 'chi', (884.2, -49.8), (886.3, -45.2), (878.7, -47.1), (880.1, -43.1)), ('동포루', 'pao', (804.6, -168.3), (808, -163.2), (796.2, -162.8), (799.6, -157.6)), ('동이치', 'chi', (722.6, -281.5), (725.5, -277.6), (716.7, -277.4), (719.4, -273.1)), ('동이포루', 'po', (578.3, -530.9), (580.7, -525.3), (569.1, -527), (571.5, -521.4)), ('동삼치', 'chi', (548, -684.6), (551.4, -678.5), (542.3, -681.8), (545.7, -675.9))]
def gakru(name, x, y, rz, xs, ys, up=.6, col=0):      # 각루: 성 모퉁이의 작은 누각
    k, s = onwall((x, y)); z = float(max(land.base(x, y), crest(k, s)))-.1; g = Geo(); X, Y = xs[-1]+.75, ys[-1]+.75; prism(g, 'Seong', [(-X-.2, -Y-.2), (X+.2, -Y-.2), (X+.2, Y+.2), (-X-.2, Y+.2)], [(-X, -Y), (X, -Y), (X, Y), (-X, Y)], -5, up); g.box('Granite', (-X-.05, -Y-.05, up-.15), (X+.05, Y+.05, up)); place(g.mesh('GakruBase'), (x, y, z), rz); f = lambda g: rail(g, [(xs[-1]+.2, ys[-1]+.2), (0, ys[-1]+.2)], up, .62) or rail(g, [(xs[-1]+.2, 0), (xs[-1]+.2, ys[-1]+.2)], up, .62); Pav('Gakru', xs, ys, up, 2.2, 'gable', 1.35, 2.1, .15, True, 0, .7, inner=False, chw=.5, floor='Deco', extra=f).put((x, y, z), rz); fac(name, x, y, z, rz, X, Y, -2, 7, col)
def ammun(name, x, y, w, h, roof=False):      # 암문: 성벽에 숨긴 작은 문
    k, s = onwall((x, y)); q = at(k, s); S = SEC[k]; m = np.array([np.interp(s, S['s'], S['m'][:, j]) for j in (0, 1)]); m /= np.hypot(*m); rz = ang(*m); z = float(crest(k, s)); hg = z-float(land.base(*(q+m*1.5))); g = Geo(); W = w/2+1.5; zg = -hg-.05; H = max(h+.9, hg+.1)-hg; SKIP.append((k, s-W, s+W))
    archwall(g, 'Brick', -W, W, zg-1, H, [(0, w, h)], -.65, -1, .02, .42, zg); vault(g, 'Brick', 0, w, h, -.65, .7, zg); g.quad('Deco', [(-w/2, .65, zg), (w/2, .65, zg), (w/2, .65, zg+h), (-w/2, .65, zg+h)], uvr('gate')); [g.wq('Brick', (e*W, -.65, zg-1), (e*W, 1.2, zg-1), (e*W, 1.2, H), (e*W, -.6, H)) for e in (1, -1)]; lid(g, 'Paving', [(-W, -.6), (W, -.6), (W, 1.2), (-W, 1.2)], H); yeojang(g, (-W, -.5), (W, -.5), H, 1.35, .55, 'Brick', 9, .02); g.wq('Brick', (-W, .9, -2), (W, .9, -2), (W, .9, H), (-W, .9, H))
    place(g.mesh('Ammun'), (*q, z), rz)
    if roof: Pav('AmmunHall', [1.9], [1.35], 0, 2.1, 'gable', 1.0, 1.5, .13, True, 0, .5, inner=False, chw=.4).put((*(q-m*2.1), z+.3), rz)
    fac(name, *q, z, rz, W, 1, -hg, H+1.5, 0)

# ───────────────────────────── 9. 성벽: 돌로 쌓은 몸, 미석, 여장, 윗길, 급한 비탈의 계단, 길이 지나는 구멍
def spans(k, L):      # 여장을 놓을 구간
    c = sorted((max(0, a), min(L, b)) for kk, a, b in SKIP if kk == k and b > 0 and a < L); r = []; s = .15
    for a, b in c:
        if a-s > .5: r.append((s, a))
        s = max(s, b)
    if L-.15-s > .5: r.append((s, L-.15))
    return r
def ramparts():
    U = {}
    for n in (6.4, 3.2, 1.6): g = Geo(); yeojang(g, (-n/2+.16, 0), (n/2-.16, 0), 0, 1.32, .72, 'Yeo', 99, 0, sk=.95 if n < 4 else .55); U[n] = g.mesh(f'Yeojang{int(n*10)}')
    cnt = 0
    for k, S in enumerate(SEC):
        g = Geo(); s, L = S['s'], S['L']; gp = [(a, b) for kk, a, b, _ in GAP if kk == k]; q = np.unique(np.round(np.concatenate([s]+[[a, b] for a, b in gp]), 3)); P = np.stack([np.interp(q, s, S['P'][:, i]) for i in (0, 1)], 1); m = np.stack([np.interp(q, s, S['m'][:, i]) for i in (0, 1)], 1); z = np.interp(q, s, S['z']); gz = np.interp(q, s, S['g']); O = lambda i, o, zz: (P[i, 0]+m[i, 0]*o, P[i, 1]+m[i, 1]*o, float(zz)); V = lambda i, v: (q[i]/4.8, v/4.8); hh = np.clip(z-gz, 1, 9); mm = np.hypot(*m.T)
        lo = np.minimum(gz-1.1, z-2.2); inn = land.base(P[:, 0]-m[:, 0]*5, P[:, 1]-m[:, 1]*5)
        for i in range(len(q)-1):
            j = i+1; c = (q[i]+q[j])/2; op = any(a < c < b for a, b in gp); z0 = [z[i]-1.95, z[j]-1.95] if op else [lo[i], lo[j]]; bt = lambda i, zz: .075*(z[i]-zz)+.02*max(0, (z[i]-zz)-3.5)
            zm = [(z0[0]+z[i]-.3)/2 if op else max(z0[0]+.4, z[i]-3.0), (z0[1]+z[j]-.3)/2 if op else max(z0[1]+.4, z[j]-3.0)]      # 아래로 갈수록 배가 나온다
            for (a0, a1), (b0, b1) in (((z0[0], z0[1]), zm), (zm, (z[i]-.30, z[j]-.30))): g.add('Seong', [O(i, bt(i, a0), a0), O(j, bt(j, a1), a1), O(j, bt(j, b1), b1), O(i, bt(i, b0), b0)], [[0, 1, 2, 3]], [[V(i, a0-z[i]), V(j, a1-z[j]), V(j, b1-z[j]), V(i, b0-z[i])]])
            g.solid('gray', [O(i, .03, z[i]-.30), O(j, .03, z[j]-.30), O(j, .16, z[j]-.28), O(i, .16, z[i]-.28), O(j, .16, z[j]-.12), O(i, .16, z[i]-.12), O(j, 0, z[j]+.01), O(i, 0, z[i]+.01)], [[0, 1, 2, 3], [3, 2, 4, 5], [5, 4, 6, 7]])
            sl = (z[j]-z[i])/(q[j]-q[i]); g.add('Paving', [O(i, -.0, z[i]), O(j, -.0, z[j]), O(j, -WALK, z[j]-.02), O(i, -WALK, z[i]-.02)], [[0, 1, 2, 3]], [[(q[i]/11, 0), (q[j]/11, 0), (q[j]/11, WALK/11), (q[i]/11, WALK/11)]])
            # 안쪽 면의 무늬는 1000칸 밀어 둔다. 화면이 성 밖을 비추는 등빛을 바깥 면에만 입힐 때 쓴다
            if op: g.add('Stone', [O(i, .1, z0[0]), O(j, .1, z0[1]), O(j, -WALK, z0[1]), O(i, -WALK, z0[0])], [[0, 1, 2, 3]]); d0, d1 = z0
            else: d0, d1 = min(z[i]-1.5, inn[i]-.6 if inn[i] < z[i]-3 else z[i]-1.5), min(z[j]-1.5, inn[j]-.6 if inn[j] < z[j]-3 else z[j]-1.5)
            g.add('Seong', [O(i, -WALK, d0), O(j, -WALK, d1), O(j, -WALK, z[j]), O(i, -WALK, z[i])], [[0, 1, 2, 3]], [[(u+1000, v) for u, v in (V(i, d0-z[i]), V(j, d1-z[j]), V(j, 0), V(i, 0))]])
            if abs(sl) > .17:      # 비탈의 돌계단
                n = max(1, round(abs(z[j]-z[i])/.17))
                for t in range(n):
                    a, b = t/n, (t+1)/n; M = lambda f, o: ((P[i]+(P[j]-P[i])*f)+(m[i]+(m[j]-m[i])*f)*o); zz = max(z[i]+(z[j]-z[i])*a, z[i]+(z[j]-z[i])*b)+.03; A, B, C_, D_ = M(a, -1.15), M(b, -1.15), M(b, -WALK+.25), M(a, -WALK+.25); g.quad('Granite', [(*A, zz), (*B, zz), (*C_, zz), (*D_, zz)]); E = (A, D_) if sl > 0 else (B, C_); g.quad('Granite', [(*E[0], zz-.24), (*E[1], zz-.24), (*E[1], zz), (*E[0], zz)]); g.quad('Granite', [(*A, zz-.2), (*B, zz-.2), (*B, zz), (*A, zz)]) if t % 2 == 0 else None
        for e in (0, len(q)-1): g.add('Seong', [O(e, .5, lo[e]), O(e, -WALK, lo[e]), O(e, -WALK, z[e]), O(e, 0, z[e])], [[0, 1, 2, 3]], [[(0, 0), (.8, 0), (.8, (z[e]-lo[e])/4.8), (0, (z[e]-lo[e])/4.8)]])
        for a, b in gp:      # 길 양옆의 옆벽
            for sg, s0 in ((-1, a), (1, b)):
                p = at(k, s0); mv = np.array([np.interp(s0, s, S['m'][:, i]) for i in (0, 1)]); mv /= np.hypot(*mv); t = np.array([mv[1], -mv[0]]) ; t = t if np.dot(t, at(k, min(L, s0+1))-at(k, max(0, s0-1))) > 0 else -t; zc = float(crest(k, s0)); gg = float(land.base(*p))-1; prof = [(.35, zc-.1), (-WALK-.4, zc-.1)]+[(-WALK-.4-d, max(gg+1.2, zc+.35-d/1.9)) for d in (1, 4, 7, 10)]; w = 1.5
                F = [[(*(p+mv*o+t*sg*e), zz) for o, zz in prof] for e in (0, w)]; Bt = [[(*(p+mv*o+t*sg*e), gg) for o, _ in prof] for e in (0, w)]
                for i in range(len(prof)-1): g.add('Seong', [Bt[0][i], Bt[0][i+1], F[0][i+1], F[0][i]], [[0, 1, 2, 3]], [[(prof[i][0]/4.8, gg/4.8), (prof[i+1][0]/4.8, gg/4.8), (prof[i+1][0]/4.8, prof[i+1][1]/4.8), (prof[i][0]/4.8, prof[i][1]/4.8)]]); g.quad('Granite', [F[0][i], F[0][i+1], F[1][i+1], F[1][i]])
                g.quad('Seong', [Bt[0][-1], Bt[1][-1], F[1][-1], F[0][-1]]); g.quad('Seong', [Bt[0][0], Bt[1][0], F[1][0], F[0][0]])
        place(g.mesh(f'Wall{k}'), (0, 0, 0))
        for a, b in spans(k, L):
            t = a
            while b-t > .9:
                for n in (6.4, 3.2, 1.6):
                    e = min(b, t+n); p0, p1 = at(k, t), at(k, e); u = np.linspace(t, e, 7); zz = crest(k, u); rise = abs(zz-zz.mean()).max(); pp = np.stack([np.interp(u, s, S['P'][:, i]) for i in (0, 1)], 1); ch = (p1-p0)/np.hypot(*(p1-p0)); bow = abs((pp-p0) @ np.array([-ch[1], ch[0]])).max()
                    if n == 1.6 or (rise < .22 and bow < .10 and e-t > n*.6): break
                l = float(np.hypot(*(p1-p0))); c = (p0+p1)/2; o = np.array([-ch[1], ch[0]]); c = c-o*.02; place(U[n], (*c, float(zz.max()-.12 if rise > .22 else zz.mean())), ang(*o), (l/n, 1, 1)); t = e; cnt += 1
    log('여장', cnt)

# ───────────────────────────── 10. 화성행궁, 수원천, 용연, 땅
def inpoly(P, x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.zeros(x.shape, bool)
    for (a, b), (c, d) in zip(P, np.roll(P, -1, 0)): r ^= ((b > y) != (d > y)) & (x < (c-a)*(y-b)/(d-b+1e-12)+a)
    return r
def rects(P):      # 직각으로 꺾인 외곽선을 네모들로 나눈다: (가운데, 가로, 세로, 방향)
    e = np.roll(P, -1, 0)-P; i = int(np.argmax(np.hypot(*e.T))); a = atan2(e[i, 1], e[i, 0]); R = np.array([[cos(a), sin(a)], [-sin(a), cos(a)]]); Q = P @ R.T
    def uniq(v):
        r = []
        for q in sorted(v):
            if not r or q-r[-1] > 1.2: r.append(q)
        return r
    U, V = uniq(Q[:, 0]), uniq(Q[:, 1]); cell = np.array([[bool(inpoly(Q, (U[i]+U[i+1])/2, (V[j]+V[j+1])/2)) for i in range(len(U)-1)] for j in range(len(V)-1)]); out = []
    while cell.any():
        best = None
        for j0 in range(cell.shape[0]):
            for i0 in range(cell.shape[1]):
                for j1 in range(j0+1, cell.shape[0]+1):
                    for i1 in range(i0+1, cell.shape[1]+1):
                        if cell[j0:j1, i0:i1].all(): A = (U[i1]-U[i0])*(V[j1]-V[j0]); best = max(best or (0,), (A, i0, i1, j0, j1))
        _, i0, i1, j0, j1 = best; cell[j0:j1, i0:i1] = False; c = np.array([(U[i0]+U[i1])/2, (V[j0]+V[j1])/2]) @ R; out.append((c, U[i1]-U[i0], V[j1]-V[j0], a))
    return out
def walld(x, y):      # 성벽선까지의 거리와 바깥 부호. 점을 한꺼번에 넘겨야 빠르다
    x, y = np.ravel(np.asarray(x, float)), np.ravel(np.asarray(y, float)); d = np.full(len(x), 1e9); sg = np.ones(len(x))
    for S in SEC:
        n = np.where((x > S['P'][:, 0].min()-40) & (x < S['P'][:, 0].max()+40) & (y > S['P'][:, 1].min()-40) & (y < S['P'][:, 1].max()+40))[0]
        if len(n): q, s, *_ = polyd(S['P'], x[n], y[n]); m = q < d[n]; d[n[m]] = q[m]; sg[n[m]] = s[m]
    return d, sg
HANOK = land.lists('hanok'); BLD = land.lists('bld'); _n = np.array([len(P) for P in BLD]); _d = np.minimum.reduceat(walld(*np.vstack(BLD).T)[0], np.concatenate([[0], np.cumsum(_n)[:-1]])); BH = land.D['bh'].astype(float); _k = []
for i, P in enumerate(BLD):      # 행궁 안의 다른 외곽선은 한옥으로, 시설과 겹치는 외곽선은 뺀다
    c = P.mean(0); lo = float(np.hypot(*(P-c).T).max())
    if abs(c[0]+40) < 98 and abs(c[1]+318) < 82 and lo < 80: HANOK.append(P); continue
    if any(hypot(c[0]-x, c[1]-y) < r_ for x, y, r_ in ((*land.JANG, 34), (*land.PAL, 40), (*land.CHANG, 24), (*land.HWASEO, 24), (*land.HONG, 20), (*land.BANG, 17), (*land.NAM, 17), (-395, 90, 9), (921, 474.5, 11), (633, -399, 12), (-334, -472, 12), (-354, -469, 7), (793, 376, 16), (-154, -1066, 10), (-501, -77, 10), (494, -733, 9), (258, -381, 12), (385, 330, 34))): continue
    if _d[i] < 3.6 and lo < 14: continue
    _k.append(i)
BLD = [BLD[i] for i in _k]; BH = BH[_k]
def haenggung():
    g = Geo(); n = 0; plaza = (37., -343.); done = False
    for P in HANOK:
        c0 = P.mean(0)
        for c, w, d, a in rects(P):
            if min(w, d) < 2.2 or w*d < 24 and hypot(c[0]+40, c[1]+318) > 125: continue
            z = float(land.base(*c)); lng = w >= d; L, S_ = max(w, d), min(w, d); far = hypot(c[0]+60, c[1]+330) > 170
            if not far and not done and hypot(*(c-plaza)) < 9 and L > 11: done = True; sinpung(c, L, S_, a+(0 if lng else pi/2), z); continue
            if not far and hypot(*(c-plaza)) < 6.5: continue
            merge(g, lhall(L+1.0, S_+1.0, 'm' if S_ < 5.2 else 'p', .45 if S_ < 6 else .8, 2.4 if S_ < 6 else 3.0), *c, a+(0 if lng else pi/2), z); n += 1
    place(g.mesh('Haenggung'), (0, 0, 0)); log('행궁과 한옥', n); fac('화성행궁', -45, -325, float(land.base(-45, -325)), 0, 62, 60, 0, 9, 0, 1)
def sinpung(c, L, S_, a, z):      # 신풍루: 두 층 문
    v = np.array([cos(a+pi/2), sin(a+pi/2)]); rz = ang(*(v if v[0] > 0 else -v)); X, Y = L/2-.9, max(1.9, S_/2-.7); g = Geo(); xs = [X/6, X/2, X*5/6]; xs = [X*.17, X*.5, X]; columns(g, xs, [0, Y], .3, 3.6, .22, inner=[(x, 0) for x in xs[:2]]); g.box('Granite', (0, 0, -.3), (X+.8, Y+.8, .3), skip='-x -y -z'); g.box('Deco', (0, 0, 3.3), (X+.7, Y+.7, 3.6), 'brown', skip='-x -y'); rail(g, [(X+.62, Y+.62), (0, Y+.62)], 3.6, .75); rail(g, [(X+.62, 0), (X+.62, Y+.62)], 3.6, .75)
    for i in range(3): p, q = ([0]+xs)[i], xs[i]; g.quad('Deco', [(p+.05, 0, .35), (q-.05, 0, .35), (q-.05, 0, 3.2), (p+.05, 0, 3.2)], uvr('taegeuk' if i < 2 else 'plank'))
    quarter(g.mesh('SinpungLower'), (*c, z), rz); Pav('SinpungHall', xs, [0, Y], 3.6, 2.5, 'gable', 1.6, 2.6, .19, False, 4, .9, .5, floor=None).put((*c, z), rz); putsign('sinpung', 2.8, (*c, z), rz, (0, -Y-1.5, 6.12)); fac('신풍루', *c, z, rz, L/2, S_/2, 0, 9.5, 0, 1)
def yeomin():
    x, y = 257.8, -381.2; z = float(land.base(x, y)); g = Geo(); g.box('Stone', (0, 0, -.6), (7.6, 6.6, 1.2), skip='-x -y -z'); quarter(g.mesh('YeominBase'), (x, y, z), 0); Pav('Yeomingak', [1.9, 5.4], [1.5, 4.4], 1.2, 3.3, 'gable', 1.9, 3.7, .22, True, 0, 1.0, .5).put((x, y, z), 0); b = Geo(); b.lathe('Deco', [(.95, 1.9), (1.0, 2.1), (.92, 3.0), (.70, 3.9), (.35, 4.1), (.01, 4.1)], 16, col='iron'); place(b.mesh('Bell'), (x, y, z)); fac('여민각', x, y, z, 0, 7, 6, 0, 9.5, 0)
R0, R1 = [polyd(land.RIV, [p[0]], [p[1]])[2][0] for p in ((330, 960), (560, -1600))]
def riverpts(st=5.): s = np.arange(max(5, R0-60), min(land.RS[-1]-5, R1+40), st); return s, np.stack([np.interp(s, land.RS, land.RIV[:, k]) for k in (0, 1)], 1)
RLO = lambda s: abs(s-land.R_HONG) < 6.6 or abs(s-land.R_NAM) < 3.2
def river():
    """수원천: 양쪽 석축, 물가 산책길, 얕은 물"""
    g = Geo(); s = np.unique(np.concatenate([riverpts()[0], [land.R_HONG+q for q in (-5.4, -3.4, 5.4, 7.2)], [land.R_NAM+q for q in (-3, 3)]])); p = np.stack([np.interp(s, land.RS, land.RIV[:, k]) for k in (0, 1)], 1); t = np.gradient(p, axis=0); k = np.exp(-.5*(np.arange(-3, 4)/1.5)**2); t = np.stack([np.convolve(np.pad(t[:, i], 3, 'edge'), k/k.sum(), 'valid') for i in (0, 1)], 1); t /= np.hypot(*t.T)[:, None]; nn = np.stack([-t[:, 1], t[:, 0]], 1); bd, bk = land.bed(s), land.bank(s); hw = land.rhw(s); w = Geo()
    # 폭 방향 마디: 석축 위 길, 석축, 물가 길, 풀, 물
    for sd in (1, -1):
        O = lambda i, o, z: (p[i, 0]+nn[i, 0]*sd*o, p[i, 1]+nn[i, 1]*sd*o, z)
        for i in range(len(s)-1):
            j = i+1; mid = (s[i]+s[j])/2; hong = abs(mid-land.R_HONG) < 7.2; nam = abs(mid-land.R_NAM) < 3; u = (s[i]/3.6, s[j]/3.6)
            g.add('Stone', [O(i, hw[i]+.25, bk[i]+.12), O(j, hw[j]+.25, bk[j]+.12), O(j, hw[j]-.1, bd[j]-.3), O(i, hw[i]-.1, bd[i]-.3)], [[0, 1, 2, 3]], [[(u[0], bk[i]/2.4), (u[1], bk[j]/2.4), (u[1], bd[j]/2.4), (u[0], bd[i]/2.4)]])
            g.quad('Granite', [O(i, hw[i]+.2, bk[i]+.13), O(j, hw[j]+.2, bk[j]+.13), O(j, hw[j]+.75, bk[j]+.13), O(i, hw[i]+.75, bk[i]+.13)]); g.quad('Paving', [O(i, hw[i]+.75, bk[i]+.10), O(j, hw[j]+.75, bk[j]+.10), O(j, hw[j]+4.4, bk[j]-.05), O(i, hw[i]+4.4, bk[i]-.05)])
            if hong or nam: continue
            wd = lambda i: hw[i]*.52+.8*sin(s[i]*.05)+.5*sin(s[i]*.13+sd); a, b = wd(i), wd(j)
            g.quad('Slab', [O(i, hw[i]-.05, bd[i]+.55), O(j, hw[j]-.05, bd[j]+.55), O(j, hw[j]-2.4, bd[j]+.5), O(i, hw[i]-2.4, bd[i]+.5)]); g.quad('Reed', [O(i, hw[i]-2.4, bd[i]+.5), O(j, hw[j]-2.4, bd[j]+.5), O(j, b, bd[j]-.1), O(i, a, bd[i]-.1)])
    for i in range(len(s)-1):
        j = i+1; mid = (s[i]+s[j])/2; O = lambda i, o, z: (p[i, 0]+nn[i, 0]*o, p[i, 1]+nn[i, 1]*o, z); d = mid-land.R_HONG; q = 1.0 if d < -3 else .55
        if -5.4 < d < 7.2 or abs(mid-land.R_NAM) < 3: continue
        e = .97 if abs(d) < 34 or abs(mid-land.R_NAM) < 14 else .66; w.add('Water', [O(i, hw[i]*e, bd[i]+.12), O(j, hw[j]*e, bd[j]+.12), O(j, -hw[j]*e, bd[j]+.12), O(i, -hw[i]*e, bd[i]+.12)], [[0, 1, 2, 3]], [[(s[i], hw[i]*e), (s[j], hw[j]*e), (s[j], -hw[j]*e), (s[i], -hw[i]*e)]]); g.quad('Slab', [O(i, hw[i]*.8, bd[i]-.12), O(j, hw[j]*.8, bd[j]-.12), O(j, -hw[j]*.8, bd[j]-.12), O(i, -hw[i]*.8, bd[i]-.12)])
    i = int(np.argmin(abs(s-land.R_HONG))); z0 = float(land.bed(land.R_HONG))+.14
    for a, b, z1, z2 in ((-5.4, 5.4, z0, z0-.05), (5.4, 5.85, z0-.05, z0-.45), (5.85, 6.3, z0-.45, z0-.85), (6.3, 7.3, z0-.85, z0-1.24)):      # 수문 아래로 떨어지는 물
        P0, P1 = [np.array([np.interp(land.R_HONG+q, land.RS, land.RIV[:, k]) for k in (0, 1)]) for q in (a, b)]; N = nn[i]; w.add('Water', [(*(P0+N*14.9), z1), (*(P0-N*14.9), z1), (*(P1-N*14.9), z2), (*(P1+N*14.9), z2)], [[0, 1, 2, 3]], [[(a, 15), (a, -15), (b, -15), (b, 15)]])
    place(g.mesh('RiverBank'), (0, 0, 0)); place(w.mesh('RiverWater'), (0, 0, 0))
ROADS, RM = land.lists('roads'), land.D['rmeta']
BRIDGES = []
def bridges():
    """길이 수원천을 건너는 곳에 다리를 놓는다"""
    s, p = riverpts(8.); g = Geo()
    for P, (w, kind, ow, mn) in zip(ROADS, RM):
        for a, b in zip(P, P[1:]):
            if max(a[1], b[1]) < p[:, 1].min() or min(a[1], b[1]) > p[:, 1].max() or min(a[0], b[0]) > 700 or max(a[0], b[0]) < 100: continue
            r, q = b-a, p[1:]-p[:-1]; den = r[0]*q[:, 1]-r[1]*q[:, 0]; den = np.where(abs(den) < 1e-9, 1e-9, den); c = p[:-1]-a; t = (c[:, 0]*q[:, 1]-c[:, 1]*q[:, 0])/den; v = (c[:, 0]*r[1]-c[:, 1]*r[0])/den
            for i in np.where((t >= 0) & (t <= 1) & (v >= 0) & (v < 1))[0]:
                S = s[i]+v[i]*8; X = a+r*t[i]
                if abs(S-land.R_HONG) < 17 or abs(S-land.R_NAM) < 12: continue
                d = r/np.hypot(*r); qd = q[i]/np.hypot(*q[i]); sn = max(.45, abs(d[0]*qd[1]-d[1]*qd[0])); BRIDGES.append([*X, atan2(d[1], d[0]), (float(land.rhw(S))+1.4)/sn, max(w, 3)/2+1.0, float(land.bank(S))+.42, w, S])
    BRIDGES.sort(key=lambda b: -b[4]); keep = []
    for b in BRIDGES:
        if all(abs(b[7]-k[7]) > b[4]+k[4]+1 for k in keep): keep.append(b)
        else:
            for k in keep:
                if abs(b[7]-k[7]) <= b[4]+k[4]+1: gap = abs(b[7]-k[7])+b[4]; k[4] = min(max(k[4], gap), 22) if b[6] >= 4.5 else k[4]; break
    BRIDGES[:] = keep
    for x, y, a, L, W, z, w, S in BRIDGES:
        q = Geo(); q.box('Slab', (-L, -W, z-.75), (L, W, z-.02), skip='+z'); q.box('Asphalt' if w >= 4.5 else 'Paving', (-L-2.5, -W+.7, z-.5), (L+2.5, W-.7, z)); [q.box('Paving', (-L-.6, sg*W-(.7 if sg > 0 else 0), z-.5), (L+.6, sg*W+(0 if sg > 0 else .7), z+.12)) for sg in (1, -1)]
        for sg in (1, -1): q.tube('Granite', [(-L, sg*(W-.15), z+1.0), (L, sg*(W-.15), z+1.0)], .07, 6); [q.box('Granite', (X-.12, sg*(W-.15)-.12, z), (X+.12, sg*(W-.15)+.12, z+1.1)) for X in np.linspace(-L, L, max(4, round(L/1.3)))]
        for X in (-L*.34, L*.34): q.box('Slab', (X-.45, -W+.3, float(land.bed(S))-.8), (X+.45, W-.3, z-.7), skip='-z +z')
        merge(g, q, x, y, a)
    place(g.mesh('Bridges'), (0, 0, 0)); log('다리', len(BRIDGES))
def pond():
    """용연: 버들과 둥근 섬이 있는 못"""
    g = Geo(); n = 72; A = np.arange(n)/n*2*pi; cx, cy, rx, ry = land.POND
    def rim(o): r = 1+o/29; return [(cx+rx*r*cos(a), cy+ry*r*sin(a)*(1/1.12 if sin(a) < 0 else 1)) for a in A]
    Z = land.PZ; prism(g, 'Seong', rim(-.25), rim(.1), Z-1.3, Z+.55); lid(g, 'Water', rim(-.1), Z); a, b = rim(.1), rim(.9); g.add('Granite', [(*p, Z+.56) for p in a]+[(*p, Z+.56) for p in b], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]); c, e = rim(3.6), rim(4.2); g.add('Paving', [(*p, Z+.55) for p in b]+[(*p, Z+.50) for p in c], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]); g.add('Granite', [(*p, Z+.52) for p in c]+[(*p, Z+.1) for p in e], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)])
    m = 28; ring = lambda r: [(cx+4+r*cos(a), cy+3+r*sin(a)) for a in np.arange(m)/m*2*pi]; prism(g, 'Seong', ring(6.3), ring(6.1), Z-1.2, Z+.45); g.add('Grass', [(*p, Z+.45) for p in ring(6.1)]+[(*p, Z+.95) for p in ring(3.5)]+[(cx+4, cy+3, Z+1.1)], [[i, (i+1) % m, (i+1) % m+m, i+m] for i in range(m)]+[[i+m, (i+1) % m+m, 2*m] for i in range(m)], None, True); place(g.mesh('Yongyeon'), (0, 0, 0)); fac('용연', cx, cy, Z, 0, 30, 26, -.5, 3, 1, 1)
# ── 땅에 까는 지도: R 아스팔트, G 풀, B 마당과 흙길, 셋 다 흰 차선, 검정은 시가지 바닥
MS = 4096; MX0, MY0, ML = land.X0, land.Y0, land.NX*land.CS
def groundmap():
    im = Image.new('RGB', (MS, MS), (0, 0, 0)); d = ImageDraw.Draw(im); k = MS/ML; Q = lambda P: [((x-MX0)*k, MS-(y-MY0)*k) for x, y in P]
    def line(P, w, c):
        q = Q(P); W = max(1, int(round(w*k))); d.line(q, fill=c, width=W, joint='curve'); [d.ellipse([x-W/2, y-W/2, x+W/2, y+W/2], fill=c) for x, y in (q[0], q[-1])] if W > 3 else None
    G, B, R = (0, 255, 0), (0, 0, 255), (255, 0, 0)
    for n in ('park', 'wood'): [d.polygon(Q(P), fill=G) for P in land.lists(n) if len(P) > 2]
    u = np.arange(0, 1024)*ML/1024+ML/2048; h = land.hill(*np.meshgrid(MX0+u, MY0+ML-u)); h = Image.fromarray((h*255).astype(np.uint8)).resize((MS, MS), Image.BICUBIC).point(lambda v: 255 if v > 127 else 0); im.paste(G, (0, 0), h)
    for S in SEC:      # 성벽 안팎의 풀밭
        P, m = S['P'], S['m']; a, b = P+m*20, P-m*15; [d.polygon(Q([a[i], a[i+1], b[i+1], b[i]]), fill=G) for i in range(len(P)-1)]
    d.polygon(Q([(700, 290), (830, 260), (930, 330), (935, 470), (860, 500), (740, 440)]), fill=G)      # 연무대 앞 활터
    d.polygon(Q([(330, 292), (420, 288), (432, 360), (390, 384), (340, 372)]), fill=G)
    for P in land.lists('pitch'): d.polygon(Q(P), fill=B) if len(P) > 2 else None
    for c, w, h, a in (((-62, -322), 70, 70, -.05), ((85, -345), 62, 52, -.03), ((14.2, 430.2), 26, 24, .585), ((-386, 66), 20, 14, 0), ((985, 309.6), 18, 14, 0), ((-338, -474), 17, 14, -.1), ((793, 376), 20, 16, .57), ((244.5, -821), 30, 30, 0), ((921, 474), 9, 8, 0)): d.polygon(Q([(c[0]+x*w*cos(a)-y*h*sin(a), c[1]+x*w*sin(a)+y*h*cos(a)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), fill=B)
    for S in SEC: P, m = S['P'], S['m']; line(P+m*8.5, 1.8, B); line(P-m*5.5, 1.6, B)      # 성벽을 따라가는 흙길
    od = np.argsort([(-r[1], r[0]) [0]*100+r[0] for r in RM])
    for i in od: w, kind, ow, mn = RM[i]; line(ROADS[i], w, B if kind >= 2 else R)
    for i in range(len(ROADS)):
        w, kind, ow, mn = RM[i]
        if mn and w >= 9:
            P = ROADS[i]; s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); 
            for o in ([0] if not ow else [])+([w*.25, -w*.25] if w > 13 else []):
                N = offs(P, o) if o else P
                for a in np.arange(2, s[-1]-3, 9 if o or ow else 6): e = a+(4 if o or ow else 5); line([[np.interp(t, s, N[:, j]) for j in (0, 1)] for t in (a, e)], .5, (255, 255, 255))
    return im
def paint(im, n):      # 색을 입힌 땅 그림(.glb, .blend 용)
    a = np.asarray(im.resize((n, n), Image.LANCZOS)).astype(np.float32)/255; r, g, b = [a[..., i:i+1] for i in range(3)]; w = np.minimum(np.minimum(r, g), b); r, g, b = r-w, g-w, b-w; k = np.clip(1-r-g-b-w, 0, 1); f = fnoise(512, 9); f = np.asarray(Image.fromarray(f.astype(np.float32)).resize((n, n), Image.BICUBIC))[..., None]; c = lambda *v: np.array(v, np.float32); q = c(118, 114, 106)*k+c(74, 75, 78)*r+(c(92, 104, 52)*(.72+.6*f)+c(26, 10, 0)*np.clip(f*2-1, 0, 1))*g+c(182, 166, 134)*(.9+.2*f)*b+c(226, 224, 214)*w; return Image.fromarray(np.clip(q, 0, 255).astype(np.uint8))
def ground():
    global MASK; MASK = groundmap(); TEX['GroundMap'] = (paint(MASK, 1440), None); mat('Ground', tex='GroundMap', rough=.96); V, F = land.mesh(); me = bpy.data.meshes.new('Ground'); me.from_pydata(V.tolist(), [], F.tolist()); me.materials.append(MAT['Ground']); uv = me.uv_layers.new(name='UVMap'); q = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', q); uv.data.foreach_set('uv', (np.stack([(V[q, 0]-MX0)/ML, (V[q, 1]-MY0)/ML], 1)).astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(); place(me, (0, 0, 0)); log('땅', len(V), len(F))
mat('Reed', (.16, .19, .07), .95)
def build():
    d = np.array([-24., 36.]); biggate('Jangan', 'jang', (*land.JANG, land.JZ), ang(*d), 5.4, '장안문'); biggate('Paldal', 'pal', (*land.PAL, land.PZG), 0, .6, '팔달문'); smallgate('Changnyong', 'chang', (*land.CHANG, land.CZ), ang(1, 0), 4.8, '창룡문'); smallgate('Hwaseo', 'hwaseo', (*land.HWASEO, land.HZ), ang(-1, 0), 4.6, '화서문'); log('성문')
    hwahong(); namsu(); banghwa(); seobuk(); dongbuk(); bongdon(); seojang(); yeonmu(); [chi(n, [a, b], [c, e], k) for n, k, a, b, c, e in CHIS]
    gakru('서남각루(화양루)', -154, -1066, pi/2, [0, 1.6, 4.4], [0, 2.2]); gakru('서북각루', -501.3, -77.5, -.63, [1.4, 3.6], [0, 1.9]); gakru('동남각루', 494, -733.4, -.6, [1.4, 3.2], [0, 1.9])
    ammun('서남암문', -194, -876, 1.9, 2.4, True); ammun('서암문', -335, -519, 1.75, 2.4); ammun('북암문', 394, 251, 1.4, 2.0); ammun('동암문', 648, 263, 2.1, 2.5); log('시설')
    ramparts(); haenggung(); yeomin(); river(); bridges(); pond(); ground()
build(); objs = list(MODEL.objects); log('model  objects', len(objs), 'tris', tris(objs), 'unique', sum(len(p.vertices)-2 for m in {o.data for o in objs} for p in m.polygons)); bpy.context.view_layer.update()
def export():
    root = bpy.data.objects.new('SuwonHwaseong', None); MODEL.objects.link(root)
    for o in objs: o.parent = root
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; root.select_set(True); bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/suwon_hwaseong.glb', use_selection=True, export_apply=False, export_image_format='AUTO', export_jpeg_quality=66, export_tangents=False)
    if ONLY != 'glb':      # USDZ는 꼭짓점마다 법선을 따로 담아 커지므로 땅만 세모를 반으로 줄여 낸다
        o = next(o for o in bpy.data.objects if o.name.startswith('Ground')); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .4
        outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/suwon_hwaseong.usdz', selected_objects_only=True, use_instancing=True, export_textures=True, evaluation_mode='RENDER'); o.modifiers.remove(m)
    log('export', [(f, os.path.getsize(f'{OUT}/{f}')//1024) for f in ('suwon_hwaseong.glb', 'suwon_hwaseong.usdz') if os.path.exists(f'{OUT}/{f}')])

# ───────────────────────────── 11. 둘레: 나무, 시가지, 먼 산. .blend 와 화면에만 들어간다
RNG = np.random.default_rng(12); MA = np.asarray(MASK)
def msk(x, y): i = np.clip(((np.asarray(x)-MX0)/ML*MS).astype(int), 0, MS-1); j = np.clip((MS-(np.asarray(y)-MY0)/ML*MS).astype(int), 0, MS-1); return MA[j, i]
OCC = Image.new('L', (2400, 2350), 0); _d = ImageDraw.Draw(OCC); [_d.polygon([((x+2400)/2, (y+2700)/2) for x, y in P], fill=1, outline=1) for P in BLD+HANOK]; OCC = np.asarray(OCC)      # 건물이 있는 자리, 2m 눈금
def occ(x, y): i, j = ((np.asarray(x)+2400)/2).astype(int), ((np.asarray(y)+2700)/2).astype(int); return OCC[np.clip(j, 0, OCC.shape[0]-1), np.clip(i, 0, OCC.shape[1]-1)] > 0
def trees():
    """나무 자리: [x, y, 종류(0 소나무 1 활엽수 2 버들), 크기]"""
    T = []
    def add(x, y, kind, lo, hi):
        x, y = np.asarray(x, float), np.asarray(y, float); T.append(np.stack([x, y, np.broadcast_to(kind, x.shape).astype(float), RNG.uniform(lo, hi, len(x))], 1))
    def fit(t):
        x, y = t[:, 0], t[:, 1]; ok = ~occ(x, y); c = msk(x, y); inn = (x > MX0+5) & (x < MX0+ML-5) & (y > MY0+5) & (y < MY0+ML-5); ok &= ~(inn & ((c[:, 0] > 90) | (c[:, 2] > 90))); t = t[ok]; x, y = t[:, 0], t[:, 1]; d, sg = walld(x, y); ok = d > np.where(sg > 0, 7.5, 6.5); q, _, s, _ = polyd(land.RIV, x, y); ok &= (q > land.rhw(s)+5.2) & (land.pondd(x, y) > 5.5)
        for f in FACS:
            if f['n'] in ('화성행궁', '용연'): continue
            c, s = cos(f['r']), sin(f['r']); u, v = x-f['p'][0], y-f['p'][1]; ok &= ~((abs(u*c+v*s) < f['h'][0]+4) & (abs(-u*s+v*c) < f['h'][1]+4))
        for k, a, b, _ in GAP: p = at(k, (a+b)/2); ok &= np.hypot(x-p[0], y-p[1]) > (b-a)/2+9
        return t[ok]
    q = RNG.uniform((-640, -1260), (70, -60), (15500, 2)); q = q[land.hill(*q.T)]; add(q[:, 0], q[:, 1], np.where(RNG.random(len(q)) < .7, 0, 1), .7, 1.2)      # 팔달산 솔숲
    for P in land.lists('park'):
        if len(P) < 3 or np.hypot(*(P.mean(0)-(100, -250))) > 1700: continue
        a = .5*abs(np.dot(P[:, 0], np.roll(P[:, 1], 1))-np.dot(P[:, 1], np.roll(P[:, 0], 1))); lo, hi = P.min(0), P.max(0); q = RNG.uniform(lo, hi, (min(4000, int(np.prod(hi-lo)/420)+1), 2)); q = q[inpoly(P, q[:, 0], q[:, 1])]; add(q[:, 0], q[:, 1], np.where(RNG.random(len(q)) < .4, 0, 1), .6, 1.0)
    for S in SEC:      # 성벽 안쪽 소나무 띠와 바깥 드문 나무
        s = np.arange(6, S['L']-6, 9.) ; s = s+RNG.uniform(-4, 4, len(s)); p = np.stack([np.interp(s, S['s'], S['P'][:, i]) for i in (0, 1)], 1); m = np.stack([np.interp(s, S['s'], S['m'][:, i]) for i in (0, 1)], 1); o = RNG.uniform(11, 21, len(s)); k = RNG.random(len(s)); q = p-m*o[:, None]; add(q[k < .55, 0], q[k < .55, 1], np.where(RNG.random((k < .55).sum()) < .75, 0, 1), .65, 1.05); q = p+m*(o[:, None]+2); add(q[k > .72, 0], q[k > .72, 1], 1, .6, .95)
    for P, (w, kind, ow, mn) in zip(ROADS, RM):      # 가로수
        if not mn or w < 8 or np.abs(P-(100, -250)).max() > 1500: continue
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); t = np.arange(6, s[-1]-4, 13.)
        for o in (w/2+1.7, -w/2-1.7): N = offs(P, o); add(np.interp(t, s, N[:, 0]), np.interp(t, s, N[:, 1]), 1, .5, .72) if len(t) else None
    s, p = riverpts(17.); t = np.gradient(p, axis=0); t /= np.hypot(*t.T)[:, None]
    for sd in (1, -1): h = (land.rhw(s)+5.6)*sd; add(p[:, 0]-t[:, 1]*h, p[:, 1]+t[:, 0]*h, 2, .55, .85)
    a = np.array([.35, .8, 1.3, 1.9, 2.5, 3.0]); add(land.POND[0]+(land.POND[2]+6)*np.cos(a), land.POND[1]+(land.POND[3]+6)*np.sin(a), 2, .8, 1.05); r = fit(np.concatenate(T)); isl = np.array([(land.POND[0]+4+q, land.POND[1]+3+v, 0, k) for q, v, k in ((-2.2, .6, .62), (1.8, 1.4, .7), (.6, -2.2, .55))]); r = np.vstack([r, isl]); z = height(r[:, 0], r[:, 1]); far = (abs(r[:, 0]-240) > 1270) | (abs(r[:, 1]+320) > 1270); z[-3:] = land.PZ+.85; return np.insert(r, 2, z, 1)
TREES = trees(); log('나무', len(TREES))
def bldbase(): c = np.array([P.mean(0) for P in BLD]); return np.minimum.reduce([height(c[:, 0]+a, c[:, 1]+b) for a in (-6, 6) for b in (-6, 6)])
BZ = bldbase(); INB = land.inside(*np.array([P.mean(0) for P in BLD]).T)
def webdata():
    """화면이 쓰는 자료를 정수로 묶어 web/src/data 에 쓴다"""
    out = OUT+'/web/src/data'; os.makedirs(out, exist_ok=True); bin_ = bytearray(); idx = {}
    def put(n, a, t): 
        while len(bin_) % 4: bin_.append(0)
        a = np.asarray(a); a = np.round(a).astype(t) if t != 'f4' else a.astype(t); idx[n] = [t, len(bin_), int(a.size)]; bin_.extend(a.tobytes())
    put('path', np.concatenate([np.column_stack([S['P'], S['z'], S['m'], S['g']]).ravel() for S in SEC]), 'f4'); put('pathn', [len(S['s']) for S in SEC], 'u2')
    put('mid', land.MID*10, 'i2'); put('far', land.FAR*5, 'i2'); gx = land.X0+np.arange(513)*5.; gy = land.Y0+np.arange(513)*5.; put('hgt', height(*np.meshgrid(gx, gy))*50, 'i2')
    keep = [i for i, P in enumerate(BLD) if len(P) < 250]; put('bn', [len(BLD[i]) for i in keep], 'u1'); put('bp', np.concatenate([BLD[i] for i in keep]).ravel()*10, 'i2'); put('bz', np.column_stack([BZ[keep]*10, BH[keep]*10, INB[keep]]).ravel(), 'i2')
    put('tree', np.column_stack([TREES[:, 0]*10, TREES[:, 1]*10, TREES[:, 2]*10, TREES[:, 3], TREES[:, 4]*100]).ravel(), 'i2')
    C, Cn, F, Fn = [], [], [], []
    sel = [i for i, P in enumerate(ROADS) if np.hypot(*np.diff(P, axis=0).T).sum() >= 25 and np.abs(P.mean(0)-(240, -320)).max() < 1150 and (RM[i][3] and RM[i][0] >= 6 or RM[i][1] >= 2)]; Q = []
    for i in sel: P = ROADS[i]; s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); t = np.linspace(0, s[-1], max(2, int(s[-1]/8)+1)); Q.append(np.stack([np.interp(t, s, P[:, k]) for k in (0, 1)], 1))
    q = np.vstack(Q); z = height(q[:, 0], q[:, 1])+.05; dr = polyd(land.RIV, q[:, 0], q[:, 1]); bad = (dr[0] < land.rhw(dr[2])-1)
    for x, y, a, L, W, bz, w, S_ in BRIDGES: u = abs((q[:, 0]-x)*cos(a)+(q[:, 1]-y)*sin(a)); v = abs(-(q[:, 0]-x)*sin(a)+(q[:, 1]-y)*cos(a)); m = (u < L+7) & (v < W+1.5); z = np.where(m, np.maximum(z, bz+.04), z); bad &= ~m
    cut = np.cumsum([len(v) for v in Q])[:-1]
    for i, v, zz, bb in zip(sel, Q, np.split(z, cut), np.split(bad, cut)):      # 다리 없이 물을 건너는 길은 뺀다
        w, kind, ow, mn = RM[i]; e = np.column_stack([v, zz])
        if bb.any(): continue
        if mn and w >= 6: C.append(e*10); Cn.append([len(e), w*10, ow])
        else: F.append(e*10); Fn.append(len(e))
    put('road', np.concatenate(C).ravel(), 'i2'); put('roadn', np.array(Cn).ravel(), 'u2'); put('foot', np.concatenate(F).ravel(), 'i2'); put('footn', Fn, 'u2')
    js = dict(idx=idx, facs=FACS, gap=[[k, round(a, 1), round(b, 1), n] for k, a, b, n in GAP], pond=[*land.POND, round(land.PZ, 2)], riv=[[round(float(v), 1) for v in q] for s in [riverpts(12.)[0]] for q in np.column_stack([np.interp(s, land.RS, land.RIV[:, 0]), np.interp(s, land.RS, land.RIV[:, 1]), land.rhw(s), land.bed(s)])], map=[MX0, MY0, ML])
    open(out+'/scene.bin', 'wb').write(bytes(bin_)); json.dump(js, open(out+'/scene.json', 'w'), ensure_ascii=False, separators=(',', ':')); MASK.quantize(256, dither=Image.Dither.NONE).save(out+'/mask.png', optimize=True); log('web', len(bin_)//1024, 'KB', os.path.getsize(out+'/mask.png')//1024, 'KB', '건물', len(keep), '차로', len(Cn), '길', len(Fn))
if not NOEXPORT: export(); webdata()
if ONLY == 'glb': sys.exit()
def surroundings():
    for n, c in (('Pine', (.030, .062, .024)), ('Leaf', (.070, .105, .030)), ('Willow', (.085, .13, .035)), ('Bark', (.12, .065, .04)), ('City', (.42, .40, .37)), ('Roof', (.30, .30, .29)), ('Forest', (.045, .070, .030)), ('Field', (.20, .20, .15)), ('Pole', (.30, .03, .02)), ('FlagB', (.02, .05, .30)), ('FlagW', (.80, .80, .78)), ('FlagK', (.03, .03, .035)), ('FlagR', (.45, .03, .02)), ('Balloon', (.85, .80, .66)), ('BalloonR', (.55, .10, .04))): mat(n, c, .95)
    def blob(P, R, m, seed, sq, trunk):
        r = np.random.default_rng(seed); g = Geo()
        for c in P: ball(g, m, c, [R*(.75+.5*r.random())*q for q in sq], 2)
        for b in g.b.values(): v = np.concatenate(b['v']); b['v'] = [v*(1+.05*r.normal(size=(len(v), 1)))]
        g.tube('Bark', trunk[0], trunk[1], 6); return g.mesh('Tree'+m+str(seed))
    TM = [[blob([(1.4*sin(z*1.7+k), 1.4*cos(z*2.3+k), z) for z in np.linspace(5, 9.5, 6)], 1.7, 'Pine', k, (1, 1, .42), ([(0, 0, -.5), (.4, .1, 3), (-.1, .3, 6), (.2, 0, 9)], [.26, .2, .15, .06])) for k in range(3)], [blob(np.random.default_rng(k).normal(size=(7, 3))*[1.3, 1.3, 1.0]+[0, 0, 5.6], 1.8, 'Leaf', k, (1, 1, .9), ([(0, 0, -.5), (0, 0, 5)], [.22, .14])) for k in range(3)], [blob([(1.7*cos(a), 1.7*sin(a), 4.6+(a % 2)*.6) for a in np.arange(6)]+[(0, 0, 6.2)], 1.5, 'Willow', k, (1, 1, 1.5), ([(0, 0, -.5), (.2, 0, 5)], [.26, .14])) for k in range(2)]]
    for x, y, z, k, s in TREES: M = TM[int(k)]; o = place(M[RNG.integers(len(M))], (x, y, z-.1), RNG.random()*6, s, AROUND)
    v, f, mi = [], [], []; n = 0
    for P, h, z in zip(BLD, BH, BZ):
        k = len(P); v += [(*p, z-2) for p in P]+[(*p, z+h) for p in P]; f += [[n+i, n+(i+1) % k, n+(i+1) % k+k, n+i+k] for i in range(k)]+[[n+k+i for i in range(k)]]; mi += [0]*k+[1]; n += 2*k
    me = bpy.data.meshes.new('City'); me.from_pydata(v, [], f); me.materials.append(MAT['City']); me.materials.append(MAT['Roof']); me.polygons.foreach_set('material_index', mi); me.update(); place(me, c=AROUND)
    def sheet(A, x0, y0, st, m, hole): 
        ny, nx = A.shape; X, Y = np.meshgrid(x0+np.arange(nx)*st, y0+np.arange(ny)*st); cx, cy = X[:-1, :-1]+st/2, Y[:-1, :-1]+st/2; ok = ~hole(cx, cy); j, i = np.where(ok); a = j*nx+i; me = bpy.data.meshes.new('Land'); me.from_pydata(np.stack([X.ravel(), Y.ravel(), A.ravel()], 1).tolist(), [], np.stack([a, a+1, a+nx+1, a+nx], 1).tolist()); [me.materials.append(MAT[q]) for q in m]; sl = np.maximum(abs(A[:-1, 1:]-A[:-1, :-1]), abs(A[1:, :-1]-A[:-1, :-1]))/st; me.polygons.foreach_set('material_index', (sl[ok] > .13).astype(int)); me.polygons.foreach_set('use_smooth', np.ones(len(a), bool)); me.update(); place(me, c=AROUND)
    sheet(land.MID, -3000, -3000, 30, ('Slab', 'Forest'), lambda x, y: (x > MX0) & (x < MX0+ML) & (y > MY0) & (y < MY0+ML)); sheet(land.FAR-6, -15000, -15000, 250, ('Field', 'Forest'), lambda x, y: (abs(x) < 2900) & (abs(y) < 2900))
    P = Geo(); P.lathe('Pole', [(.05, 0), (.035, 4.6)], 6); P = P.mesh('Pole'); FM = {}
    for n in 'BWKR': g = Geo(); [g.quad('Flag'+n, [(1.3*i/6, .12*sin(i*1.1), 3.3), (1.3*(i+1)/6, .12*sin(i*1.1+1.1), 3.3), (1.3*(i+1)/6, .12*sin(i*1.1+1.1), 4.5), (1.3*i/6, .12*sin(i*1.1), 4.5)]) for i in range(6)]; FM[n] = g.mesh('Flag'+n)
    for k, S in enumerate(SEC):
        for s in np.arange(12, S['L']-6, 26.): p = at(k, s); m = [np.interp(s, S['s'], S['m'][:, i]) for i in (0, 1)]; q = (p[0]-m[0]*1.05, p[1]-m[1]*1.05, float(crest(k, s))); place(P, q, c=AROUND); place(FM[flagkey(*p)], q, .5, c=AROUND)
    g = Geo(); g.lathe('Balloon', [(1.5, -13), (4.5, -9.5), (8.5, -5), (10.6, 0), (10.8, 2.5), (9.6, 6.6), (6, 10), (2, 11.3), (.01, 11.4)], 32); g.lathe('BalloonR', [(10.68, -.6), (10.95, 1), (10.95, 2.4), (10.7, 3.6)], 32); g.lathe('Slab', [(3, -21), (3, -19.6)], 20); place(g.mesh('Flying'), (1105, 330, 170), c=AROUND)
def flagkey(x, y):      # 깃발 빛깔은 방위를 따른다: 동 파랑, 서 흰색, 남 붉은색, 북 검정
    a = atan2(y+230, x-245); return 'B' if abs(a) < pi/4 else 'K' if pi/4 <= a < 3*pi/4 else 'R' if -3*pi/4 < a <= -pi/4 else 'W'
surroundings(); log('둘레')
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); so.rotation_euler = Vector((-.40, .62, -.62)).to_track_quat('-Z', 'Y').to_euler(); LAMPS = []
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 40000; cam.data.clip_start = .5
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 12 if PREVIEW else 48; SC.eevee.use_raytracing = not PREVIEW; SC.eevee.use_shadows = True; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
def shot(n, p, t, lens, w=1500, h=950):
    if PREVIEW and n not in PREVIEW.split(',') and PREVIEW != 'all': return
    t0 = time.time(); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; k = float(os.environ.get('RES', .6)); r.resolution_x, r.resolution_y = int(w*k), int(h*k); r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 80; r.filepath = f'{os.environ.get("PDIR", TMP)}/{n}.jpg'; bpy.ops.render.render(write_still=True); log(n, round(time.time()-t0, 1))
def blank():      # 내 컴퓨터의 경로를 .blend 에 남기지 않는다. 앞의 긴 값은 버퍼에 남은 글자를 덮는다
    r.filepath = '//'
    for im in bpy.data.images:
        for o in [im, *im.packed_files]:
            for v in ('/'*1000, '//'+im.name+'.jpg'): o.filepath = v
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
e = ramp.color_ramp.elements; e[0].color = (.60, .72, .86, 1); e[1].color = (.10, .25, .56, 1); e[1].position = .7; L.energy = 3.8; L.color = (1, .94, .84); bg.inputs[1].default_value = .85
if PREVIEW:
    F = {f['n']: f for f in FACS}
    def near(tag, n, a, d, h, lens=32, dz=3): f = F[n]; x, y, z = f['p']; b = f['r']-pi/2+a; shot(tag, (x+d*cos(b), y+d*sin(b), z+h), (x, y, z+dz), lens)
    near('jang', '장안문', .35, 52, 16, 28, 7); near('jangin', '장안문', pi-.3, 48, 14, 30, 7); near('jangtop', '장안문', .5, 26, 14, 35, 11); near('pal', '팔달문', .5, 62, 22, 28, 6); near('chang', '창룡문', .55, 34, 12, 30, 4); near('changin', '창룡문', pi+.5, 34, 12, 30, 5); near('hwaseo', '화서문', .5, 40, 14, 28, 4)
    near('hong', '화홍문', pi-.35, 34, 4, 30, 2); near('hongout', '화홍문', .3, 34, 8, 30, 2); near('bang', '방화수류정', pi*.75, 34, 8, 35, 3); near('bangw', '방화수류정', -1.2, 24, 7, 32, 4); near('bangair', '방화수류정', pi*.8, 75, 38, 32, 0); near('seobuk', '서북공심돈', .5, 24, 6, 32, 2); near('dongbuk', '동북공심돈', .4, 26, 5, 32, 4); near('bong', '봉돈', .5, 28, 6, 32, 1); near('bongin', '봉돈', pi+.5, 24, 10, 30, 2)
    near('seojang', '서장대', .6, 26, 7, 32, 4); near('yeonmu', '연무대', .4, 34, 8, 32, 4); near('jeok', '북동적대', .5, 28, 4, 30, 0); near('po', '동일포루', .5, 26, 5, 32, 0); near('pao', '동포루', .5, 26, 3, 32, -1); near('chi', '동이치', .6, 26, 3, 32, -2); near('gak', '서북각루', .5, 22, 7, 32, 2); near('nam', '남수문', .4, 34, 6, 30, 2); near('sinpung', '신풍루', .4, 26, 6, 32, 4); near('haeng', '화성행궁', pi/2+.6, 170, 80, 32, 0); near('yeomin', '여민각', .4, 28, 7, 32, 4); near('ammun', '서암문', .3, 12, -1, 28, -2); near('ammun2', '동암문', .5, 15, 1, 28, -2)
    shot('all', (1500, -1700, 1000), (150, -250, 40), 32); shot('top', (240, -320, 3600), (240, -319, 0), 40, 1100, 1100); shot('road', (75, 520, 75), (50, 452, 62), 30); shot('steep', (-60, -905, 105), (-30, -850, 85), 30); shot('river', (420, 160, 85), (315, 285, 55), 32); shot('wall', (820, -215, 62), (770, -190, 58), 30); shot('walk', tuple(float(v) for v in (*(at(4, 100)-[2.2, 0]), crest(4, 100)+1.7)), tuple(float(v) for v in (*(at(4, 160)-[2, 0]), crest(4, 160)+1)), 26)
else: shot('blendcheck', (1500, -1700, 1000), (150, -250, 40), 32); bpy.context.preferences.filepaths.save_version = 0; blank(); bpy.context.scene.render.filepath = '_'*1000; bpy.context.scene.render.filepath = '//'; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/suwon_hwaseong.blend', compress=True)
log('done')
