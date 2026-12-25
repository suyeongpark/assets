"""경복궁 중심축 모델. 단위 m, 바닥 z=0, x 동쪽, y 북쪽(궁궐 축 방향), 광화문 중심이 원점.
  python palace.py [출력 폴더]       -> gyeongbokgung.blend / .glb / .usdz 와 미리보기 그림
환경 변수: PREVIEW=이름 (그 장면만 낮은 해상도로), NOEXPORT=1, ONLY=glb (glb만 만들고 끝)
칸 크기는 척 단위 공개 수치, 배치는 OpenStreetMap 외곽선, 나머지는 사진에서 잰 비율이다. README 참고."""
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
        if tex not in bpy.data.images: TEX[tex][0].save(p, quality=90, subsampling=0); im = bpy.data.images.load(p); im.name = tex; im.pack()
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images[tex]; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.
    MAT[n] = m; return m
mat('Deco', tex='Deco', rough=.62); mat('Door', tex='Deco', rough=.6); mat('Stone', tex='Stone', rough=.86); mat('Sago', tex='Sago', rough=.9); mat('Paving', tex='Paving', rough=.9); mat('Tile', tex='Tile', rough=.55); mat('Soil', tex='Soil', rough=.97); mat('Granite', tex='Granite', rough=.85)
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
 '禮': '20,3,4 27,12,8/6,23,5 35,20,6 22,46,5 3,65,2/22,42,6 22,96,7/26,49,3 37,61,7/46,14,5 47,43,5/46,14,4 92,13,5/92,13,5 91,43,5/47,42,4 91,42,4/62,5,5 62,42,4/77,5,5 77,42,4/47,28,4 91,28,4/43,53,5 97,51,6/54,60,5 55,74,4/54,60,4 87,59,5 86,74,4/55,73,4 86,73,4/60,77,3 65,88,6/83,77,6 77,88,3/41,95,5 99,92,7'}.items()}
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

# ───────────────────────────── 6. 광화문
GY = 6.6; GX = 15.45; ZS, ZP = 7.9, 9.1; PLZ = -.9
ground = lambda x, y: 0 if y > -8 else PLZ*min(1, (-8-y)/44)
def arch(w, h, n=14): r = w/2; return [(-r, 0)]+[(-r*cos(a), h-r+r*sin(a)) for a in np.linspace(0, pi, n+1)]+[(r, 0)]
def gwanghwamun():
    g = Geo(); ar = [(0, arch(5.54, 5.39)), (9.4, arch(4.46, 4.92))]; xs = sorted(set([0., GX]+[round(c+x, 4) for c, p in ar for x, _ in p if c+x >= 0]))
    def top(x):
        for c, p in ar:
            if abs(x-c) < p[-1][0]-1e-3: return max(0, np.interp(x-c, [q[0]+1e-6*i for i, q in enumerate(p)], [q[1] for q in p]))
    for a, b in zip(xs, xs[1:]):
        t = top((a+b)/2); za, zb = (0, 0) if t is None else [next(np.interp(x-c, [q[0]+1e-6*i for i, q in enumerate(p[1:-1])], [q[1] for q in p[1:-1]]) for c, p in ar if abs((a+b)/2-c) < p[-1][0]) for x in (a, b)]
        g.add('Stone', [(a, GY, za), (b, GY, zb), (b, GY-.12, ZS), (a, GY-.12, ZS)], [[0, 1, 2, 3]], [[(a/3.6, za/2.4), (b/3.6, zb/2.4), (b/3.6, ZS/2.4), (a/3.6, ZS/2.4)]])
    g.add('Stone', [(GX, 0, 0), (GX, GY, 0), (GX-.12, GY-.12, ZS), (GX-.12, 0, ZS)], [[0, 1, 2, 3]], [[(0, 0), (GY/3.6, 0), (GY/3.6, ZS/2.4), (0, ZS/2.4)]])
    for c, p in ar:
        q = [(c+x, z) for x, z in p if c+x >= -1e-6]; n = len(q); cum = np.concatenate([[0], np.cumsum([hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(q, q[1:])])]); mid = np.array([c, p[1][1]])
        v = [(x, y, z) for x, z in q for y in (GY+.05, 0)]; g.add('Stone', v, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n-1)], [[(GY/3.6, cum[i]/2.4), (0, cum[i]/2.4), (0, cum[i+1]/2.4), (GY/3.6, cum[i+1]/2.4)] for i in range(n-1)])
        # 홍예석
        o = []
        for x, z in q: d = np.array([x-c, z-mid[1]]) if z > mid[1] else np.array([x-c, 0.]); d = d/(np.linalg.norm(d)+1e-9); o.append((max(x+d[0]*.72, 0), z+d[1]*.72))
        v = [(x, GY+.05, z) for x, z in q]+[(x, GY+.05, z) for x, z in o]+[(x, GY-.05, z) for x, z in o]
        for i in range(n-1): k = .93+.10*((i*7) % 5)/5; g.add('Granite', [v[i], v[i+1], v[i+1+n], v[i+n], v[i+n], v[i+1+n], v[i+1+2*n], v[i+2*n]], [[0, 1, 2, 3], [4, 5, 6, 7]])
        for i in range(1, n-1): a, b = Vector(v[i]), Vector(v[i+n]); d = Vector((b.z-a.z, 0, -(b.x-a.x))).normalized()*.012; g.solid('tile', [a-d+Vector((0, .004, 0)), a+d+Vector((0, .004, 0)), b+d+Vector((0, .004, 0)), b-d+Vector((0, .004, 0))], [[0, 1, 2, 3]], m='Deco')
        ztop = max(z for _, z in q); [ball(g, 'Granite', (c+x if c else abs(x), GY+.14, ztop+.42+z), (r, .16, r)) for x, z, r in ((0, 0, .26), (.13, .13, .10), (0, -.12, .13))]
    g.box('Granite', (0, 0, ZS), (GX+.06, GY+.06, ZS+.16), skip='-x -y'); w = 2.13      # 여장
    for i in range(7):
        n = 'parapet2' if i % 4 == 0 else 'parapet'; a, b = max(0, i*w-w/2), i*w+w/2; g.quad('Deco', [(a, GY-.12, ZS+.16), (b, GY-.12, ZS+.16), (b, GY-.12, ZP), (a, GY-.12, ZP)], uvr(n, .5 if i == 0 else 0, 0, 1, 1))
    a = 6.5*w; g.quad('Deco', [(a, GY-.12, ZS+.16), (GX-.12, GY-.12, ZS+.16), (GX-.12, GY-.12, ZP), (a, GY-.12, ZP)], uvr('parapet', 0, 0, .22, 1))
    for i in range(3): a, b = i*w, (i+1)*w+(.09 if i == 2 else 0); g.quad('Deco', [(GX-.12, a, ZS+.16), (GX-.12, b, ZS+.16), (GX-.12, b, ZP), (GX-.12, a, ZP)], uvr('parapet'))
    for (x0, y0), (x1, y1) in (((0, GY-.42), (GX-.02, GY-.02)), ((GX-.42, 0), (GX-.02, GY-.42))): g.box('Deco', (x0, y0, ZP), (x1, y1, ZP+.12), 'tile'); g.box('Deco', (x0, y0+.1 if x0 == 0 else y0, ZP+.12), (x1-.1, y1-.1 if x0 == 0 else y1, ZP+.2), 'tile')
    g.box('Deco', (0, 0, ZS+.1), (GX-.4, GY-.4, ZS+.2), 'tile', skip='-x -y -z')      # 문루 바닥
    for x in (2.95, 6.3, 12.6): g.box('Granite', (x-.13, GY-.1, 7.05), (x+.13, GY+.62, 7.28)); ball(g, 'Granite', (x, GY+.62, 7.2), (.19, .22, .18))      # 석루조
    # 문루
    k = 24.6/77; xs, ys = [13.5*k, 38.5*k], [0, 10*k]; core(g, xs[-1]-.25, ys[-1]-.25, 8, 13.2); columns(g, xs, ys, 8.05, 9.72, .27, inner=[(xs[0], 0)]); band(g, xs, ys, 9.15, .55, .22, 1.75); frame_fill(g, xs, ys, 8.1, 9.15)
    build_roof(g, Roof('skirt', 17.5, 8.25, 1.1, 1.0, 11.85, 1.55, zr=13.62, xi=11.85, yi=2.75), 12.15, xs[-1]+.72, ys[-1]+.72)
    xu, yu = [13.5*k, 11.7], [0, 2.6]; core(g, xu[-1]-.2, yu[-1]-.2, 13.2, 17.3); columns(g, xu, yu, 13.5, 15.2, .24, base=False); windows(g, xu, yu, 13.98, 14.52); band(g, xu, yu, 14.66, .54, .22, 1.75)
    build_roof(g, Roof('hip', 16.6, 7.45, 1.0, 1.0, 16.75, 2.05, zr=20.25, xi=9.2, sag=.42), 17.4, xu[-1]+.72, yu[-1]+.72)
    quarter(g.mesh('Gwanghwamun'), (0, 0, 0)); set_brackets(BR5, xs, ys, 9.92, (0, 0, 0)); set_brackets(BR5, xu, yu, 15.42, (0, 0, 0))
    s = place(sign('SignGwanghwamun', '光化門', 4.1, 1.18), (0, -(yu[-1]+1.62), 15.98)); s.rotation_euler.x = -.20
def frame_fill(g, xs, ys, z0, z1):
    for T, cols in faces(xs, ys):
        for a, b, half in edge_bays(cols): n = 3 if half else 6; leaf.kind = 'window'; leaf(g, T, a, b, z0, z1, n); [post(g, T, a+(b-a)*i/n, z0, z1, .12) for i in range(n+1)]
def gate_extras():
    g = Geo()
    for c, w, h in ((0, 5.54, 5.39), (9.4, 4.46, 4.92), (-9.4, 4.46, 4.92)):      # 활짝 열린 문짝
        for s in (1, -1):
            x = c+s*(w/2-.12)
            for j in range(3): a, b = j*(h*.80)/3, (j+1)*(h*.80)/3; [g.quad('Deco', [(x-s*e, 1.2, a+.05), (x-s*e, 1.2+w*.46, a+.05), (x-s*e, 1.2+w*.46, b+.05), (x-s*e, 1.2, b+.05)], uvr('gate')) for e in (0, .12)]
            g.box('Deco', (min(x, x-s*.12), 1.16, .05), (max(x, x-s*.12), 1.2, h*.8+.05), 'brown')
        g.box('Deco', (c-w/2, 1.0, h*.80+.05), (c+w/2, 1.25, h*.80+.35), 'red'); g.box('Granite', (c-w/2, .9, 0), (c+w/2, 1.3, .06))
    for s in (1, -1):      # 양옆 날개벽
        a, b = sorted((s*GX, s*20.6)); g.box('Stone', (a, -2.4, -.1), (b, 2.4, 6.3)); g.box('Deco', (a, -2.5, 6.3), (b, 2.5, 6.42), 'tile'); g.box('Sago', (a, -2.35, 6.42), (b, -2.05, 7.05)); g.box('Sago', (a, 2.05, 6.42), (b, 2.35, 7.05))
        for y in (-2.2, 2.2): wallcap(g, (a, y), (b, y), 7.05, .42)
    # 월대: 길이 48.7, 너비 29.7
    y1, y0, X = -GY, -GY-48.7, 14.85; run = 1.7; ye = y0+run; g.box('Stone', (-X, ye, PLZ-.1), (X, y1, .04), skip='+z'); g.quad('Paving', [(-X, ye, .04), (X, ye, .04), (X, y1, .04), (-X, y1, .04)]); g.box('Granite', (-3.5, ye, .03), (3.5, y1, .075)); g.box('Granite', (-4.0, ye, .03), (-3.5, y1, .13)); g.box('Granite', (3.5, ye, .03), (4.0, y1, .13))
    for x in np.arange(-X, X, .001) if False else (-X+.2, X-.2): g.box('Granite', (x-.28, ye, .03), (x+.28, y1, .14))
    for i in range(5): z = .04-.188*(i+1); [g.box('Granite', (a, ye-.34*(i+1), PLZ-.1), (b, ye-.34*i, z+.188-.0-.188*(0)), skip='-z') for a, b in ((-X, -4.1), (-3.4, 3.4), (4.1, X))]
    for x in (-3.75, 3.75, -X+.2, X-.2): p = [(x+t, y, z) for t in (-.3, .3) for y, z in ((ye+.05, PLZ-.05), (ye-1.95, PLZ-.05), (ye-1.95, PLZ+.25), (ye+.05, .16))]; g.add('Granite', p, [[0, 1, 2, 3], [7, 6, 5, 4]]+[[i, (i+1) % 4, (i+1) % 4+4, i+4] for i in range(4)])
    for s in (1, -1):
        x = s*(X-.2); n = 19; Y = np.linspace(ye+.1, y1-.3, n+1)
        for i, y in enumerate(Y): place(LOTUS, (x, y, .12)); place(VASE, (x, (y+Y[i+1])/2, .12), pi/2, (.9, .9, .84)) if i < n else None
        g.tube('Granite', [(x, Y[0], .84), (x, Y[-1], .84)], .125, 8)
        m = Geo(); z0 = ground(0, -50); m.box('Granite', (-1.55, -1.0, z0-.1), (1.55, 1.0, z0+.22)); m.box('Granite', (-1.3, -.78, z0+.2), (1.3, .78, z0+1.0)); prof = [(1.05, z0+1.0), (1.18, z0+1.08), (1.18, z0+1.22), (1.02, z0+1.32), (.98, z0+1.55), (1.16, z0+1.66), (1.2, z0+1.85), (.02, z0+1.85)]; m.lathe('Granite', [(r*2**.5, z) for r, z in prof], 4, sc=(1.18, .72), a0=pi/4, smooth=False); place(m.mesh('HaetaePedestal'), (s*24, -50, 0)); place(HAETAE, (s*24+s*.1, -50, z0+1.84), 0, (-s*1.05, 1.05, 1.05))
    place(g.mesh('GwanghwamunWoldae'), (0, 0, 0))
def wallcap(g, a, b, z, w=.95, step=.30, h=.62):
    """담장 기와: a-b 선 위에 양쪽으로 기와를 얹는다"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; d = (b-a)/L; q = Vector((-d.y, d.x, 0)); n = max(1, round(L/step))
    for s in (1, -1):
        for i in range(n): c = a+d*(i+.5)*L/n; tilerow(g, [c+Vector((0, 0, z+h)), c+q*s*w*.5+Vector((0, 0, z+h*.52)), c+q*s*w+Vector((0, 0, z+.10))], tuple(d*-s), L/n, L/n > .34)
        g.solid('brown', [a+q*s*w*.95+Vector((0, 0, z+.06)), b+q*s*w*.95+Vector((0, 0, z+.06)), b+q*s*w*.3+Vector((0, 0, z)), a+q*s*w*.3+Vector((0, 0, z))], [[0, 1, 2, 3]])
    P = [a+Vector((0, 0, z+h)), b+Vector((0, 0, z+h))]; g.tube('Deco', P, .15, 6, 'tile'); g.box('Deco', (min(a.x, b.x)-(.12 if d.x == 0 else 0), min(a.y, b.y)-(.12 if d.y == 0 else 0), z-.05), (max(a.x, b.x)+(.12 if d.x == 0 else 0), max(a.y, b.y)+(.12 if d.y == 0 else 0), z+h), 'tile')

# ───────────────────────────── 7. 흥례문, 근정문 (같은 꼴의 중층 우진각 문)
def gatehouse():
    g = Geo(); xs, ys = [2.75, 7.5], [0, 3.35]; zf = .95
    g.box('Stone', (0, 0, -.1), (9.4, 5.2, zf-.2), skip='-x -y -z'); g.box('Granite', (0, 0, zf-.2), (9.5, 5.3, zf), skip='-x -y')
    columns(g, xs, ys, zf, 5.0, .27, inner=[(xs[0], 0)]); band(g, xs, ys, 4.45, .52, .2, 1.5); core(g, xs[-1]-.3, ys[-1]-.3, 5.2, 8.2); g.quad('Deco', [(0, 0, 5.18), (7.4, 0, 5.18), (7.4, 3.2, 5.18), (0, 3.2, 5.18)], uvc('noerok'))
    build_roof(g, Roof('skirt', 11.2, 6.95, .8, .8, 6.35, 1.2, zr=8.15, xi=6.95, yi=2.85), 6.7, xs[-1]+.72, ys[-1]+.72)
    xu, yu = [2.75, 6.8], [0, 2.7]; core(g, xu[-1]-.2, yu[-1]-.2, 8, 11.3); columns(g, xu, yu, 8., 9.6, .22, base=False); windows(g, xu, yu, 8.45, 8.92); band(g, xu, yu, 9.05, .5, .2, 1.5)
    build_roof(g, Roof('hip', 10.4, 6.3, .8, .8, 10.85, 1.5, zr=13.9, xi=4.6, sag=.28), 11.35, xu[-1]+.72, yu[-1]+.72); m = g.mesh('Gatehouse')
    d = Geo()      # 가운데 줄의 큰 문짝과 앞뒤 계단
    for a, b in ((-7.4, -2.85), (-2.65, 2.65), (2.85, 7.4)):
        for j in range(3):
            for s, u in ((1, a), (-1, b)): d.quad('Deco', [(u, .05, zf+j*.98), (u, (b-a)/2, zf+j*.98), (u, (b-a)/2, zf+(j+1)*.98), (u, .05, zf+(j+1)*.98)], uvr('gate'))
        d.box('Deco', (a, -.12, zf+2.95), (b, .12, zf+3.2), 'red'); [d.box('Deco', (a+(b-a)*(i+.5)/11-.05, -.05, zf+3.2), (a+(b-a)*(i+.5)/11+.05, .05, 4.5), 'red') for i in range(11)]
    for r in (0, pi):
        for x, w in ((0, 4.6), (-5.1, 3.6), (5.1, 3.6)): stair(d, x if r == 0 else -x, -5.3 if r == 0 else 5.3, 0, zf, w, r, beasts=False)
    d = d.mesh('GatehouseDoors')
    for y, t, n in ((114.8, '興禮門', 'SignHeungnyemun'), (201.5, '勤政門', 'SignGeunjeongmun')): quarter(m, (0, y, 0)); place(d, (0, y, 0)); set_brackets(BR5, xs, ys, 5.17, (0, y, 0)); set_brackets(BR5, xu, yu, 9.75, (0, y, 0)); s = place(sign(n, t, 2.9, .95), (0, y-yu[-1]-1.55, 10.25)); s.rotation_euler.x = -.2

# ───────────────────────────── 8. 근정전과 월대, 조정
HY = 291.5
def geunjeongjeon():
    g = Geo(); c = CH; xs, ys = [11*c, 32*c, 49*c], [5.5*c, 16.5*c, 33.5*c]; zf = 3.0
    g.box('Granite', (0, 0, 2.6), (xs[-1]+1.7, ys[-1]+1.6, zf), skip='-x -y -z'); g.quad('Deco', [(0, 0, zf+.01), (xs[-1], 0, zf+.01), (xs[-1], ys[-1], zf+.01), (0, ys[-1], zf+.01)], uvc('tile'))
    Z = lambda z: zf+z; columns(g, xs, ys, zf, Z(4.35), .36); columns(g, [xs[1]], [ys[0], ys[1]], zf, Z(9), .36); g.lathe('Deco', [(.36, zf), (.34, Z(9))], 14, (xs[0], ys[1]), 'red')
    doors(g, xs, ys, zf, Z(2.85), Z(3.72), openx=(0, 2)); band(g, xs, ys, Z(3.80), .55, .22, 1.95, d=.15)
    g.box('Dark', (0, 0, Z(4.6)), (xs[-1]-.4, ys[-1]-.4, Z(9.2)), skip='-x -y')
    build_roof(g, Roof('skirt', xs[-1]+4.7, ys[-1]+4.6, 1.3, 1.3, Z(6.42), 1.75, zr=Z(9.15), xi=13.75, yi=9.0), Z(6.95), xs[-1]+1.02, ys[-1]+1.02)
    xu, yu = [xs[0], xs[1]+.1, 13.5], [ys[0], ys[1], 8.72]; core(g, xu[-1]-.3, yu[-1]-.3, Z(9.1), Z(13.4)); columns(g, xu, yu, Z(9), Z(10.75), .30, base=False); windows(g, xu, yu, Z(9.52), Z(10.06), 1.45); band(g, xu, yu, Z(10.20), .55, .22, 1.95, d=.15)
    build_roof(g, Roof('gable', xu[-1]+4.6, yu[-1]+4.6, 1.3, 1.3, Z(12.72), 2.45, zr=Z(19.0), xi=11.0, xf=11.9, yi=5.9, sag=.45, k=.36), Z(13.4), xu[-1]+1.02, yu[-1]+1.02, chw=1.05)
    quarter(g.mesh('Geunjeongjeon'), (0, HY, 0)); set_brackets(BR7, xs, ys, Z(4.57), (0, HY, 0)); set_brackets(BR7, xu, yu, Z(10.97), (0, HY, 0)); s = place(sign('SignGeunjeongjeon', '勤政殿', 3.6, 1.2), (0, HY-yu[-1]-1.75, Z(11.75))); s.rotation_euler.x = -.2
    t = Geo(); t.box('Granite', (-3.1, 5.0, zf), (3.1, 9.4, zf+.12)); t.box('Deco', (-2.3, 6.0, zf), (2.3, 9.0, zf+1.25), 'red'); t.box('Deco', (-2.35, 5.95, zf+1.15), (2.35, 9.05, zf+1.3), 'verm'); [t.box('Deco', (-.7, 6.0-(i+1)*.35, zf), (.7, 6.0-i*.35, zf+1.25-(i+1)*.3), 'red') for i in range(3)]
    t.box('Deco', (-.75, 7.4, zf+1.3), (.75, 8.1, zf+1.85), 'red'); t.box('Deco', (-.75, 8.0, zf+1.85), (.75, 8.1, zf+2.8), 'ochre'); t.quad('Door', [(-2.3, 8.7, zf+1.5), (2.3, 8.7, zf+1.5), (2.3, 8.7, zf+3.9), (-2.3, 8.7, zf+3.9)], uvr('sunmoon')); [t.lathe('Deco', [(.12, zf+1.25), (.12, zf+4.3)], 8, (x, y), 'verm') for x in (-2.2, 2.2) for y in (6.1, 8.9)]; t.box('Deco', (-2.6, 5.8, zf+4.3), (2.6, 9.2, zf+4.8), 'ochre'); place(t.mesh('Throne'), (0, HY, 0))
    # 두 단 월대 (전체 2.72m)
    OFF.y = HY
    w = Geo(); O = [(27.0, -33.9, 21.6, 0, 1.38), (22.0, -27.4, 17.1, 1.38, 2.72)]
    for X, a, b, z0, z1 in O:
        w.box('Stone', (-X, a, z0-.1), (X, b, z1-.22), skip='+z -z'); w.box('Granite', (-X-.12, a-.12, z1-.22), (X+.12, b+.12, z1), skip='+z'); w.quad('Paving', [(-X-.12, a-.12, z1), (X+.12, a-.12, z1), (X+.12, b+.12, z1), (-X-.12, b+.12, z1)])
        S, N, E = 3.7, 1.7, [(-14.2, 1.6), (.6, 1.6)]
        stair(w, 0, a-.12, z0, z1, 2*S-.4, 0, ramp=2.0); stair(w, 0, b+.12, z0, z1, 2*N-.4, pi); [stair(w, s*(X+.12), y, z0, z1, 2*q-.4, s*pi/2) for s in (1, -1) for y, q in E]
        x, y0, y1 = X-.12, a+.12, b-.12
        for s in (1, -1): railing(w, (s*x, y0), (s*S, y0), z1); railing(w, (s*x, y1), (s*N, y1), z1, ends=(BEAST, BEAST)); railing(w, (s*x, y0), (s*x, E[0][0]-1.6), z1, ends=(None, BEAST)); railing(w, (s*x, E[0][0]+1.6), (s*x, E[1][0]-1.6), z1); railing(w, (s*x, E[1][0]+1.6), (s*x, y1), z1, ends=(BEAST, None))
    for s in (1, -1): w.lathe('Dark', [(.25, 2.72), (.45, 2.9), (.62, 3.3), (.55, 3.6), (.60, 3.75), (.3, 3.9), (.08, 4.15), (.01, 4.2)], 14, (s*18.6, -13.2))      # 정(솥)
    OFF.y = 0; place(w.mesh('GeunjeongjeonWoldae'), (0, HY, 0))
    p = Geo(); y0, y1 = 207.0, HY-33.9; p.quad('Paving', [(-47.6, y0-1, .02), (47.6, y0-1, .02), (47.6, 323.2, .02), (-47.6, 323.2, .02)]); p.box('Granite', (-1.6, y0, 0), (1.6, y1, .16)); [p.box('Paving', (a, y0, 0), (b, y1, .10)) for a, b in ((-3.9, -1.6), (1.6, 3.9))]; [p.box('Granite', (x-.14, y0, 0), (x+.14, y1, .19)) for x in (-1.6, 1.6, -3.9, 3.9)]
    place(p.mesh('Courtyard'), (0, 0, 0)); r = Geo(); r.box('Granite', (-.33, -.27, 0), (.33, .27, .28)); r.box('Stone', (-.17, -.11, .28), (.17, .11, .88)); r.lathe('Stone', [(.17, .88), (.12, .97), (.01, 1.0)], 8, sc=(1, .65)); r = r.mesh('RankStone')
    for i in range(12): [place(r, (s*7.6, HY-42.5-i*3.45, 0)) for s in (1, -1)]      # 품계석: 정1품부터 종9품까지 한쪽에 12개

# ───────────────────────────── 9. 경회루와 연못
PX, PY = -93.7, 418.0; POND = (-191, 362, -64, 474.5); ISL = (-113.2, 394.5, -74.2, 441.3); WZ = -1.35
def gyeonghoeru():
    g = Geo(); bx, by = 34.4/7, 28.5/5; xs, ys = [bx/2, bx*1.5, bx*2.5, bx*3.5], [by/2, by*1.5, by*2.5]; z0 = .75; zp = 5.25; zf = 5.75
    g.box('Granite', (0, 0, 0), (xs[-1]+1.7, ys[-1]+1.7, .42), skip='-x -y'); g.box('Granite', (0, 0, .4), (xs[-1]+1.0, ys[-1]+1.0, z0), skip='-x -y'); g.quad('Slab', [(0, 0, z0+.01), (xs[-1]+.9, 0, z0+.01), (xs[-1]+.9, ys[-1]+.9, z0+.01), (0, ys[-1]+.9, z0+.01)])
    q = 2**.5
    for x in xs:
        for y in ys:      # 바깥 24개는 네모, 안쪽 24개는 둥근 돌기둥
            if x == xs[-1] or y == ys[-1]: g.lathe('Granite', [(.47*q, z0), (.33*q, zp-.2), (.35*q, zp-.2), (.35*q, zp)], 4, (x, y), a0=pi/4, smooth=False)
            else: g.lathe('Granite', [(.44, z0), (.32, zp)], 16, (x, y))
    nx, ny = 28, 23; X, Y = xs[-1]+.3, ys[-1]+.3; sx, sy = 1.23, 1.24      # 우물반자
    for i in range(ceil(X/sx)):
        for j in range(ceil(Y/sy)): a, b, c, d = i*sx, min(X, (i+1)*sx), j*sy, min(Y, (j+1)*sy); g.quad('Deco', [(a, c, zp), (b, c, zp), (b, d, zp), (a, d, zp)], uvr('ceil'))
    for x in xs: g.box('Deco', (x-.17, 0, zp-.22), (x+.17, Y, zp+.02), 'red', skip='-y +z')
    for y in ys: g.box('Deco', (0, y-.17, zp-.22), (X, y+.17, zp+.02), 'red', skip='-x +z')
    g.box('Deco', (0, 0, zp), (X+.35, Y+.35, zf), 'red', skip='-x -y -z +z'); g.quad('Deco', [(0, 0, zf), (X+.35, 0, zf), (X+.35, Y+.35, zf), (0, Y+.35, zf)], uvc('brown')); g.solid('red', [(X, 0, zp), (X+.35, 0, zp), (X+.35, Y+.35, zp), (0, Y+.35, zp), (0, Y, zp), (X, Y, zp)], [[0, 1, 2, 5], [5, 2, 3, 4]])
    T = [(xs[-1]+.55, ys[-1]+.55)]
    for R_, L in ((lambda u, o, z: (u, T[0][1]+o, z), T[0][0]), (lambda u, o, z: (T[0][0]+o, u, z), T[0][1])):      # 계자난간
        g.solid('red', [R_(0, .0, zf-.02), R_(L, .0, zf-.02), R_(L, .0, zf+.42), R_(0, .0, zf+.42)], [[0, 1, 2, 3]]); g.solid('noerok', [R_(0, .01, zf+.14), R_(L, .01, zf+.14), R_(L, .01, zf+.34), R_(0, .01, zf+.34)], [[0, 1, 2, 3]]); g.tube('Deco', [R_(0, .22, zf+.82), R_(L+.22, .22, zf+.82)], .05, 6, 'red'); g.tube('Deco', [R_(0, .12, zf+.62), R_(L+.12, .12, zf+.62)], .035, 4, 'red')
        for u in np.arange(.3, L, .62): a = Vector(R_(u, 0, zf-.05)); g.bar('Deco', a, R_(u, .24, zf+.80), .07, .08, 'red'); g.bar('Deco', R_(u, .10, zf+.50), R_(u, .22, zf+.78), .20, .03, 'leaf')
    zc = 8.95; sq = [(xs[i], ys[-1]) for i in range(4)]+[(xs[-1], ys[0]), (xs[-1], ys[1])]
    for x, y in sq: g.box('Deco', (x-.20, y-.20, zf), (x+.20, y+.20, zc), 'red', skip='-z +z')
    for x in xs[:-1]:
        for y in ys[:-1]: g.lathe('Deco', [(.21, zf), (.20, 10.4)], 10, (x, y), 'red')
    band(g, xs, ys, 8.45, .5, 0, .85, panels=False)
    for F, cols in faces(xs, ys):      # 낙양각과 이익공, 화반
        for a, b, half in edge_bays(cols):
            n = 14; L = b-a if not half else 2*b; u0 = a if not half else -b; W = lambda t: .30+.75*max(0, 1-min(t, 1-t)*9)**1.5+.05*sin(t*40)
            t = np.linspace(.5 if half else .045, .955, n); v = [F(u0+L*s, .02, 8.47) for s in t]+[F(u0+L*s, .02, 8.47-W(s)) for s in t]; k = uvr('nakyang'); g.add('Deco', v, [[i, i+1, i+1+n, i+n] for i in range(n-1)], [[(k[0][0]+(k[1][0]-k[0][0])*s, vv) for s, vv in ((t[i], k[2][1]), (t[i+1], k[2][1]), (t[i+1], k[0][1]), (t[i], k[0][1]))] for i in range(n-1)])
            for e in ([b] if half else [a, b]):
                s = 1 if e == a else -1; g.quad('Deco', [F(e+s*.2, .02, zf+.9), F(e+s*.34, .02, zf+.9), F(e+s*.34, .02, 8.4), F(e+s*.2, .02, 8.4)], uvr('nakyang', 0, 0, 1, .5))
            g.quad('Deco', [F(a, .0, 8.95), F(b, .0, 8.95), F(b, .0, 9.55), F(a, .0, 9.55)], uvc('noerok')); g.quad('Deco', [F(a, .16, 9.38), F(b, .16, 9.38), F(b, .16, 9.72), F(a, .16, 9.72)], uvr('beam2', .5 if half else 0, 0, 1, 1))
            for s in ((np.arange(5)+.5)/5 if not half else (np.arange(3)+0)/2.5): u = a+(b-a)*s; w = .30; g.quad('Deco', [F(max(a, u-w), .10, 8.95), F(u+w, .10, 8.95), F(u+w*.6, .10, 9.4), F(max(a, u-w*.6), .10, 9.4)], uvr('panel'))
        d = Vector(F(0, 1, 0))-Vector(F(0, 0, 0))
        for u in cols:
            for z, l in ((8.98, .55), (9.28, .75)): silhouette(g, [(0, 0), (l, .02), (l+.22, .20), (l*.7, .17), (l*.7, .26), (0, .26)], F(u, .1, z), d, .15, 'verm', side='noerok'); 
    ix, iy = xs[-2], ys[-2]      # 안쪽 분합문(둘레는 들어 열어 둔 모습이라 절반만)
    for F, cols in (((lambda u, o, z: (u, iy+o, z)), xs[:-1]), ((lambda u, o, z: (ix+o, u, z)), ys[:-1])):
        for a, b, half in edge_bays(cols): g.quad('Door', [F(a, 0, 7.95), F(b, 0, 7.95), F(b, 0, 9.3), F(a, 0, 9.3)], uvr('screen', .5 if half else 0, .4, 1, .9)); frame(g, F, a, b, 7.8, .16)
    for a, b in ((xs[1], xs[2]),): g.quad('Door', [(a, iy, zf), (b, iy, zf), (b, iy, 7.8), (a, iy, 7.8)], uvr('screen'))
    g.quad('Door', [(ix, ys[0], zf), (ix, ys[1], zf), (ix, ys[1], 7.8), (ix, ys[0], 7.8)], uvr('screen')); g.quad('Deco', [(0, 0, 9.8), (xs[-1], 0, 9.8), (xs[-1], ys[-1], 9.8), (0, ys[-1], 9.8)], uvc('noerok'))
    build_roof(g, Roof('gable', xs[-1]+4.0, ys[-1]+3.9, 1.0, 1.0, 9.35, 1.75, zr=19.15, xi=11.6, xf=12.9, yi=10.6, sag=.45, k=.30), 9.95, xs[-1]+.12, ys[-1]+.12, chw=1.0)
    quarter(g.mesh('Gyeonghoeru'), (PX, PY, 0)); s = place(sign('SignGyeonghoeru', '慶會樓', 3.4, 1.15), (PX, PY-ys[-1]-1.25, 9.5)); s.rotation_euler.x = -.22
    e = Geo()      # 동남, 서남 계단
    for sx in (1, -1):
        x0 = sx*(xs[-1]-1.5); y0, y1 = -ys[-1]+1.2, -ys[-1]+6.6; n = 20; [e.box('Deco', (x0-1.0, y0+(y1-y0)*i/n, z0+(zf-z0)*(i+.6)/n), (x0+1.0, y0+(y1-y0)*(i+1.25)/n, z0+(zf-z0)*(i+1)/n), 'red') for i in range(n)]
        for t in (-1.05, 1.05): e.bar('Deco', (x0+t, y0, z0+.35), (x0+t, y1, zf+.1), .08, .4, 'red'); e.bar('Deco', (x0+t, y0, z0+1.15), (x0+t, y1, zf+.95), .07, .09, 'red'); [e.box('Deco', (x0+t-.03, y0+(y1-y0)*k/8-.03, z0+(zf-z0)*k/8), (x0+t+.03, y0+(y1-y0)*k/8+.03, z0+(zf-z0)*k/8+1.1), 'red') for k in range(9)]
    place(e.mesh('GyeonghoeruStairs'), (PX, PY, 0))
    # 섬, 연못가, 다리 셋, 서쪽 작은 섬 둘
    w = Geo(); a, b, c, d = ISL; w.box('Stone', (a, b, WZ-1.2), (c, d, -.12), skip='+z -z'); w.box('Granite', (a-.12, b-.12, -.12), (c+.12, d+.12, .02), skip='+z'); w.quad('Grass', [(a-.12, b-.12, .02), (c+.12, b-.12, .02), (c+.12, d+.12, .02), (a-.12, d+.12, .02)])
    p0, q0, p1, q1 = POND; w.add('Water', [(p0, q0, WZ), (p1, q0, WZ), (p1, q1, WZ), (p0, q1, WZ)], [[0, 1, 2, 3]])
    for v in ([(p0, q0), (p1, q0)], [(p1, q0), (p1, q1)], [(p1, q1), (p0, q1)], [(p0, q1), (p0, q0)]): (x, y), (X_, Y_) = v; w.quad('Stone', [(x, y, WZ-1), (X_, Y_, WZ-1), (X_, Y_, .02), (x, y, .02)])
    for r in ((p0-.6, q0-.6, p1+.6, q0), (p0-.6, q1, p1+.6, q1+.6), (p0-.6, q0, p0, q1), (p1, q0, p1+.6, q1)): w.box('Granite', (r[0], r[1], -.1), (r[2], r[3], .08), skip='-z')
    B = [(PY-12.2, 1.9), (PY+2.2, 1.35), (PY+12.6, 1.35)]; x0, x1 = c-.12, p1+.2
    for y, h in B:
        w.box('Granite', (x0, y-h, -.32), (x1, y+h, .06)); [w.box('Granite', (x0+(x1-x0)*k-.3, y-h+.1, WZ-1), (x0+(x1-x0)*k+.3, y+h-.1, -.32)) for k in (.33, .67)]; [railing(w, (x0+.1, y+s*(h-.16)), (x1-.1, y+s*(h-.16)), .06, 1.35) for s in (1, -1)]
    e = .22; Ys = [b+e]+[v for y, h in B for v in (y-h+.16, y+h-.16)]+[d-e]; [railing(w, (c-e, Ys[2*i]), (c-e, Ys[2*i+1]), .02, ends=(None, None)) for i in range(4)]
    railing(w, (a+e, b+e), (c-e, b+e), .02); railing(w, (a+e, d-e), (c-e, d-e), .02); railing(w, (a+e, b+e), (a+e, PY-2.2), .02, ends=(None, BEAST)); railing(w, (a+e, PY+2.2), (a+e, d-e), .02, ends=(BEAST, None)); stair(w, a-.12, PY, WZ-.2, 0, 3.6, -pi/2, beasts=False)
    for r in ((-154.6, 396.5, -147.0, 410.5), (-155.2, 422, -147.6, 437)): w.box('Stone', (r[0], r[1], WZ-1), (r[2], r[3], -.35), skip='+z -z'); w.add('Grass', [(r[0], r[1], -.35), (r[2], r[1], -.35), (r[2], r[3], -.35), (r[0], r[3], -.35), ((r[0]+r[2])/2, (r[1]+r[3])/2, .45)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], None, True)
    place(w.mesh('Pond'), (0, 0, 0))

# ───────────────────────────── 10. 행각, 담장, 나머지 전각(단순화), 땅
def corridor_meshes():
    W, H0, ZR, L = 5.1, 3.62, 5.95, 4.2; zr = lambda y: ZR+(H0-ZR)*(abs(y)/W)*(1+.28*(1-abs(y)/W)); g = Geo()
    for i in range(14):
        for s in (1, -1): x = (i+.5)*.3-2.1; tilerow(g, [(x, s*y, zr(y)) for y in np.linspace(0, W, 4)], (-s, 0, 0), .3, False)
    for i in range(10): x = (i+.5)*.42-2.1; [g.bar('Deco', (x, s*1.7, zr(1.7)-.16), (x, s*(W-.12), H0-.10), .11, .12, 'red', skip_top=True) for s in (1, -1)]
    for s in (1, -1): g.solid('noerok', [(-2.1, 0, ZR-.6), (2.1, 0, ZR-.6), (2.1, s*(W-.1), H0-.10), (-2.1, s*(W-.1), H0-.10)], [[0, 1, 2, 3]]); g.solid('leaf', [(-2.1, s*(W-.04), H0-.16), (2.1, s*(W-.04), H0-.16), (2.1, s*(W-.04), H0-.02), (-2.1, s*(W-.04), H0-.02)], [[0, 1, 2, 3]])
    ridge(g, [(-2.1, 0, ZR+.02), (2.1, 0, ZR+.02)], .30, .34); g.box('Granite', (-2.1, -4.15, 0), (2.1, 4.15, .32), skip='-z -x +x')
    def cols(g, P):
        for x, y in P: g.box('Deco', (x-.15, y-.15, .42), (x+.15, y+.15, 3.35), 'red', skip='-z +z'); g.box('Granite', (x-.22, y-.22, .3), (x+.22, y+.22, .45), skip='-z')
    cols(g, [(-2.1, y) for y in (-3.4, 0, 3.4)])
    for y in (-3.4, 0, 3.4): g.box('Deco', (-2.1, y-.10, 3.0), (2.1, y+.10, 3.32), 'noerok' if y < 1 else 'red', skip='-x +x')
    for y in (3.44, 3.36): g.quad('Deco', [(2.1, y, .32), (-2.1, y, .32), (-2.1, y, 3.05), (2.1, y, 3.05)], uvr('cwall'))
    g.box('Deco', (-2.12, -3.4, 3.05), (-1.95, 3.4, 3.3), 'red', skip='+x'); bay = g.mesh('CorridorBay')
    k = Geo()      # 모서리: 바깥은 추녀마루, 안쪽은 골
    for i in range(34):
        x = (i+.5)*.3-W; Q = []
        if x > 0: Q.append((x, W))
        else: Q += [(0., W), (0., x)]
        for a, b in Q:
            if abs(b-a) < .12: continue
            s = 1 if b > a else -1; y = np.linspace(a, b, 4); tilerow(k, [(x, v, zr(v)) for v in y], (-s, 0, 0), .3, False); tilerow(k, [(v, x, zr(v)) for v in y], (0, s, 0), .3, False)
    k.solid('noerok', [(0, 0, ZR-.7), (W-.1, W-.1, H0-.12), (-W, W-.1, H0-.12), (W-.1, -W, H0-.12), (-W, 0, ZR-.7), (0, -W, ZR-.7), (-W, -W, H0-.12)], [[0, 1, 2, 4], [0, 1, 3, 5], [0, 4, 6], [0, 5, 6]])
    ridge(k, [(-W, 0, ZR+.02), (.1, 0, ZR+.02)], .30, .34); ridge(k, [(0, -W, ZR+.02), (0, .1, ZR+.02)], .30, .34); ridge(k, [(t*W*.97, t*W*.97, zr(t*W*.97)+.03) for t in np.linspace(0, 1, 6)], .30, .32, base=.2); k.box('Granite', (-W, -W, 0), (4.15, 4.15, .32), skip='-z'); cols(k, [(-W+.1, 3.4), (0, 3.4), (3.4, 3.4), (3.4, 0), (3.4, -W+.1), (-W+.1, 0), (0, 0), (0, -W+.1), (-3.4, -3.4)])
    for a, b in ((-W, -.85), (-.85, 3.4)): [k.quad('Deco', p, uvr('cwall')) for p in ([(b, 3.44, .32), (a, 3.44, .32), (a, 3.44, 3.05), (b, 3.44, 3.05)], [(3.44, a, .32), (3.44, b, .32), (3.44, b, 3.05), (3.44, a, 3.05)])]
    e = Geo(); e.solid('red', [(0, -3.4, 3.05), (0, 3.4, 3.05), (0, 3.4, zr(3.4)-.1), (0, 0, ZR-.05), (0, -3.4, zr(3.4)-.1)], [[0, 1, 2, 3, 4]]); Yv = np.linspace(-W, W, 9)
    for a, b in zip(Yv, Yv[1:]): e.solid('brown', [(0, a, zr(a)-.42), (0, b, zr(b)-.42), (0, b, zr(b)+.02), (0, a, zr(a)+.02)], [[0, 1, 2, 3]])
    e.quad('Deco', [(0, -3.4, .32), (0, 3.4, .32), (0, 3.4, 3.05), (0, -3.4, 3.05)], uvr('cwall')); return bay, k.mesh('CorridorCorner'), e.mesh('CorridorEnd')
def run(m, a, b, rz, sc=1., W=5.1):
    """a에서 b까지 행각을 칸으로 채운다. rz: 바깥벽(+y)이 향하는 방향"""
    bay, _, end = m; a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; n = max(1, round(L/(4.2*sc))); d = (b-a)/L
    for i in range(n): place(bay, a+d*(i+.5)*L/n, rz, (L/n/4.2, sc, sc))
    return end, a, b, d
def corridors():
    m = corridor_meshes(); bay, cor, end = m; W = 5.1
    def ring(x, y0, y1, gaps, corners, sc=1.):
        w = W*sc
        for s, rz in ((1, -pi/2), (-1, pi/2)): run(m, (s*x, y0+(w if corners[0] else -w)), (s*x, y1-(w if corners[1] else 0)), rz, sc)
        for k, (y, rz) in enumerate(((y0, pi), (y1, 0))):
            if gaps[k] is None: continue
            for s in (1, -1): run(m, (s*gaps[k], y), (s*(x-w), y), rz, sc); place(end, (s*(gaps[k]-.02), y, 0), 0 if s > 0 else pi, sc)
            if corners[k]: place(cor, (x, y, 0), 0 if k else -pi/2, sc); place(cor, (-x, y, 0), pi/2 if k else pi, sc)
    ring(52.8, 114.8, 201.5, (9.8, None), (True, False)); ring(52.8, 201.5+.0, 328.5, (9.8, 5.0), (True, True)); ring(47.5, 333.0+5.1*.74, 409.5, (None, None), (False, False), .74); ring(25.1, 417.5, 454, (5.2, None), (True, False), .74); [place(end, (s*x, y, 0), pi/2, .74) for s in (1, -1) for x, y in ((47.5, 409.5), (25.1, 454))]      # 교태전 앞뜰의 행각
    for s in (1, -1): run(m, (s*5.2, 366.5), (s*(47.5-3.8), 366.5), 0, .74); place(end, (s*5.18, 366.5, 0), 0 if s > 0 else pi, .74)
WALL_L = 3.0
def palace_walls():
    g = Geo(); g.box('Stone', (-1.5, -.48, -1.9), (1.5, .48, .75), skip='-z -x +x'); g.box('Sago', (-1.5, -.42, .75), (1.5, .42, 4.25), skip='-z -x +x'); wallcap(g, (-1.5, 0), (1.5, 0), 4.25, .92); [g.box('Deco', (x-.07, -.86, 4.12), (x+.07, .86, 4.26), 'red') for x in np.arange(-1.29, 1.5, .43)]; me = g.mesh('PalaceWall'); L = Geo(); L.box('Sago', (-1.5, -.24, -.1), (1.5, .24, 2.2), skip='-z -x +x'); wallcap(L, (-1.5, 0), (1.5, 0), 2.2, .55, .375, .42); lo = L.mesh('InnerWall'); e = Geo(); e.box('Sago', (-.03, -.42, -.5), (.03, .42, 4.25)); e.add('Deco', [(x, y, z) for x in (-.04, .04) for y, z in ((-.9, 4.2), (.9, 4.2), (.45, 4.62), (0, 4.95), (-.45, 4.62))], [[0, 1, 2, 3, 4], [5, 6, 7, 8, 9]], uvc('tile')); e = e.mesh('WallEnd')
    def line(pts, m=me, c=PALACE, z=0., steps=0):
        for a, b in zip(pts, pts[1:]):
            a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; n = max(1, round(L/WALL_L)); d = (b-a)/L; r = atan2(d.y, d.x)
            for i in range(n):
                zz = max(0, 1.05-.35*(i//4)) if steps else 0; place(m, a+d*(i+.5)*L/n+Vector((0, 0, z+zz)), r, (L/n/WALL_L, 1, 1), c)
                if steps and i % 4 == 3 and zz > 0: place(e, a+d*(i+1)*L/n+Vector((0, 0, z+zz)), r, 1., c)
    line([(20.6, 0), (98, 1)], steps=1); line([(-20.6, 0), (-55, -.5), (-120, 0)], steps=1); line([(98, 1), (134, 6), (157, 11), (180, 17), (202, 50), (217, 74)]); line([(-120, 0), (-196, 0), (-210, 9), (-217, 46)])
    line([(-56.5, 1), (-56.5, 57.6)], lo); line([(-56.5, 72), (-56.5, 109.5)], lo); line([(56.5, 1), (56.5, 63.4)], lo); line([(56.5, 69.8), (56.5, 109.5)], lo)
    line([(-190.5, 356), (-190.5, 480), (-62.5, 480), (-62.5, 356)], lo); line([(-62.5, 356), (-62.5, 336)], lo); return line, me, lo
def hall(name, X, Y, nx, ny, spots, zf=.9, hc=3.4, ridge_=True, step=.36):
    """X,Y: 처마 가운데까지의 절반 크기(지도 외곽선). 기둥은 1.9m 안쪽"""
    g = Geo(); x, y = X-1.9, Y-1.9; f = lambda L, n: [L*2/n*(i+.5) for i in range(n//2)] if n % 2 else [L*2/n*i for i in range(n//2+1)]; xs = f(x, nx)+([x] if nx % 2 else []); ys = f(y, ny)+([y] if ny % 2 else []); xs = [2*x/nx*(i+.5) for i in range((nx+1)//2)] if nx % 2 else [2*x/nx*i for i in range(nx//2+1)]; ys = [2*y/ny*(i+.5) for i in range((ny+1)//2)] if ny % 2 else [2*y/ny*i for i in range(ny//2+1)]
    g.box('Stone', (0, 0, -.1), (X-.5, Y-.5, zf-.15), skip='-x -y -z'); g.box('Granite', (0, 0, zf-.15), (X-.4, Y-.4, zf), skip='-x -y -z'); zt = zf+hc
    columns(g, xs, ys, zf, zt, .19, seg=8, base=False); core(g, x-.3, y-.3, zf, zt+1.2); leaf.kind = 'door'
    for T, cols in faces(xs, ys):
        for a, b, half in edge_bays(cols): frame(g, T, a, b, zf, .3); n = 2 if half else 4; leaf.kind = 'door'; leaf(g, T, a, b, zf+.3, zt-.85, n); frame(g, T, a, b, zt-.85, .15); leaf.kind = 'transom'; leaf(g, T, a, b, zt-.7, zt-.35, 1)
    band(g, xs, ys, zt-.35, .4, .0, .5, panels=False); band(g, xs, ys, zt+.05, .4, .0, .5, panels=False); h = Y*.62+.3
    build_roof(g, Roof('gable', X, Y, .45, .45, zt+.30, .75, zr=zt+.3+h, xi=max(X*.60, X-Y*.75), xf=max(X*.60, X-Y*.75)+.4, yi=Y*.52, sag=.2, step=step), zt+.62, x+.1, y+.1, lo=True, japs=0, rs=.7, chw=.6 if ridge_ else 0); me = g.mesh(name)
    for px, py, r in spots:
        for sx in (1, -1):
            for sy in (1, -1): place(me, (px, py, 0), r, (sx, sy, 1))
        st = Geo(); stair(st, 0, -Y+.4, 0, zf, 3.0, 0, beasts=False); place(st.mesh(name+'Step'), (px, py, 0), r)
def halls():
    hall('Sajeongjeon', 10.4, 7.1, 5, 3, [(0, 350, 0)], hc=4.2); hall('Manchunjeon', 7.4, 4.2, 6, 3, [(31.2, 351, 0), (-31.2, 351, 0)], hc=3); hall('Gangnyeongjeon', 16.7, 9.2, 11, 5, [(0, 401, 0)], zf=1.2, hc=3.8, ridge_=False); hall('Yeonsaengjeon', 7.5, 4.6, 7, 4, [(33.5, 386, -pi/2), (-33.5, 386, pi/2)], hc=3)
    hall('Gyotaejeon', 14, 8.6, 9, 5, [(0, 444, 0)], zf=1.2, hc=3.6, ridge_=False); hall('Sujeongjeon', 13.4, 6.95, 10, 4, [(-91.5, 335, 0)], zf=1.2, hc=3.4); hall('InnerGate', 5.6, 4.6, 3, 2, [(0, 328.5, 0), (0, 366.5, 0), (0, 417.5, 0)], zf=.6, hc=3.2)
def geumcheon():      # 흥례문 안 금천과 영제교
    g = Geo(); y0, y1 = 151.5, 156.5
    for y in (y0, y1): g.quad('Stone', [(-46.5, y, -2), (46.5, y, -2), (46.5, y, .05), (-46.5, y, .05)]); g.box('Granite', (-46.5, y-.35 if y == y0 else y, -.1), (46.5, y if y == y0 else y+.35, .1))
    g.quad('Water', [(-46.5, y0, -1.35), (46.5, y0, -1.35), (46.5, y1, -1.35), (-46.5, y1, -1.35)]); [g.quad('Stone', [(x, y0, -2), (x, y1, -2), (x, y1, .05), (x, y0, .05)]) for x in (-46.5, 46.5)]; g.box('Granite', (-4.8, y0-3, -.35), (4.8, y1+3, .14)); [g.box('Granite', (a, y0-3, .1), (b, y1+3, .2)) for a, b in ((-1.7, 1.7),)]
    for s in (1, -1): railing(g, (s*4.6, y0-2.9), (s*4.6, y1+2.9), .14, 1.45)
    [g.box('Paving', (a, p, 0), (b, q, h)) for p, q in ((122.5, y0-3), (y1+3, 194.5)) for a, b, h in ((-1.7, 1.7, .12), (-4.4, -1.7, .06), (1.7, 4.4, .06))]; [g.box('Paving', (a, 8.5, 0), (b, 107.8, h)) for a, b, h in ((-1.7, 1.7, .10), (-4.4, -1.7, .05), (1.7, 4.4, .05))]; place(g.mesh('YeongjegyoBridge'), (0, 0, 0))
# ───────────────────────────── 10-1. 축 바깥의 전각, 문, 박물관: 자리와 크기는 지도 외곽선, 모양은 단순한 덩어리
# (x, y, 동서, 남북, 도는 각도, 지붕 m 맞배 / p 팔작 / h 우진각 / b 평지붕 덩어리, 기단, 기둥 높이)
LITE = {
 'Donggung': [(83.3, 348.1, 17.1, 9.1, 0, 'p', 1.0, 3.3), (124.3, 348.9, 17.5, 7.5, 0, 'p', .8, 3.0), (102, 381, 67.4, 8.0, 0, 'm', .4, 2.8), (84.2, 220.3, 19.2, 12.9, 0, 'p', 1.0, 3.4), (99.5, 217.5, 6, 30, 0, 'm', .4, 2.7), (80.5, 200.7, 27, 3.5, 0, 'm', .3, 2.6)],      # 자선당, 비현각, 북행각, 계조당과 행각
 'Jagyeongjeon': [(86.5, 488.6, 27.4, 13.0, 1, 'p', 1.0, 3.4), (72.8, 501.8, 8.6, 12.4, 1, 'p', .9, 3.2), (107.4, 488, 13.4, 8.6, 1, 'p', .9, 3.0), (96.5, 479, 7, 5.6, 1, 'm', .9, 2.8), (66, 472.2, 6, 17.4, 0, 'm', .4, 2.7), (91, 460.4, 55.5, 6.4, 1, 'm', .4, 2.7), (115.4, 472.6, 6, 17.0, 0, 'm', .4, 2.7)],
 'Naejeon': [(-37.9, 422.1, 16.4, 9.4, 0, 'p', .8, 3.1), (-37.9, 448.8, 16.4, 9.4, 0, 'p', .8, 3.1), (-26.3, 404.2, 12.5, 6.4, 0, 'p', .6, 2.8), (31.4, 404.2, 12.6, 6.4, 0, 'p', .6, 2.8), (-17.7, 443.1, 6.6, 7.5, 0, 'm', .9, 3.0), (15.3, 460.0, 17, 11.4, 0, 'p', .9, 3.0), (-55.4, 432.3, 6.9, 55, 0, 'm', .4, 2.7), (-50.2, 494.4, 5, 9.5, 2, 'm', .4, 2.5)],      # 흠경각, 함원전, 응지당, 연길당, 함홍각, 원길헌, 서행각
 'Heungbokjeon': [(-4, 531.8, 28, 11, 3, 'p', 1.0, 3.4), (-29.5, 524.5, 8, 52, 3, 'm', .4, 2.8), (-1.6, 553.5, 47, 6.4, 3, 'm', .4, 2.8), (21.3, 541.6, 5, 16.6, 3, 'm', .4, 2.7)],
 'Hamhwadang': [(-46.7, 632.2, 24.7, 10.4, 2.5, 'p', .9, 3.1), (-18, 629.2, 28.6, 11.4, 2.5, 'p', .9, 3.1), (-7.5, 641.2, 14, 7.6, 2.5, 'p', .7, 2.8)],      # 함화당, 집경당
 'Geoncheonggung': [(-22, 791, 25, 10, 5, 'p', 1.0, 3.3), (-30.7, 800.2, 7.8, 6.6, 5, 'm', .9, 3.0), (-5.2, 805.4, 9.4, 17, 5, 'p', 1.0, 3.2), (4.6, 811, 9.8, 11, 5, 'p', .9, 3.0), (-8.4, 829.4, 6.6, 24, 5, 'p', .8, 2.9), (3.4, 833.9, 15, 7, 5, 'm', .7, 2.8), (17.2, 803, 6.4, 53, 5, 'm', .4, 2.7), (7.2, 773.2, 28, 5.2, 5, 'm', .4, 2.7), (-27.7, 843.8, 25.9, 5.8, 5, 'm', .4, 2.7)],      # 장안당, 곤녕합, 복수당, 행각
 'Jibokjae': [(-103.6, 831.4, 23.6, 17, 1.5, 'm', 1.2, 5.0), (-81.4, 836.2, 12.2, 18, 1.5, 'p', .8, 3.1)],      # 집옥재, 협길당
 'Taewonjeon': [(-267.5, 728.5, 22.7, 15.6, 19, 'p', 1.2, 3.8), (-247.7, 739.5, 13.4, 9.1, 19, 'p', .8, 3.0), (-292.8, 739.3, 9.6, 7, 19, 'm', .6, 2.8), (-262.4, 713.7, 6, 13.6, 19, 'm', .4, 2.7), (-257.5, 702.3, 11.4, 6.6, 19, 'm', .5, 3.2), (-240.6, 724.4, 6, 24, 19, 'm', .4, 2.7), (-242.6, 708.9, 15.3, 5.6, 19, 'm', .5, 2.8), (-237.6, 699.0, 14.3, 7.4, 19, 'p', .6, 2.8), (-289.4, 708.5, 6.6, 26.6, 19, 'm', .4, 2.7), (-271.3, 698.6, 17.0, 5.4, 19, 'm', .4, 2.7), (-279.4, 681.2, 6.4, 20, 19, 'm', .4, 2.7), (-247.9, 677.3, 12, 7.9, 19, 'm', .5, 3.0), (-288.6, 651, 10.4, 14.3, 3.5, 'm', .4, 2.8), (-205.5, 813.2, 10, 7.6, 13.5, 'm', .4, 2.8), (-194.5, 809.6, 8.6, 8, 13.5, 'm', .4, 2.8)],      # 태원전, 영사재, 숙문당, 경안문, 경사합, 공묵재, 건숙문
 'Forecourt': [(-30.2, 19.1, 6.7, 16.8, 0, 'm', .3, 2.7), (30.5, 17.4, 6.7, 9.4, 0, 'm', .3, 2.7), (51.0, 46, 8.7, 21.4, 0, 'p', .3, 2.8), (-56.5, 64.8, 7.6, 15.8, 0, 'm', .5, 4.2), (56.5, 66.6, 6, 7.4, 0, 'm', .4, 3.6), (75.7, 12.6, 13.8, 5.8, 3.5, 'm', .3, 2.6), (90.2, 13.4, 13.4, 5.8, 3.5, 'm', .3, 2.6)],      # 수문장청, 매표소, 용성문, 협생문, 초관처소, 영군직소
 'Offices': [(-166, 252.8, 10.5, 26, 0, 'm', .3, 3.0), (-154.8, 253.2, 10.3, 26, 0, 'm', .3, 3.0), (-143.7, 253.5, 10.3, 26, 0, 'm', .3, 3.0), (-132.6, 253.5, 10.3, 26, 0, 'm', .3, 3.0), (-114.9, 255.3, 9.3, 11.2, 0, 'm', .3, 2.8), (-76.5, 213.5, 20.2, 12.1, 0, 'p', .5, 3.2), (-109.6, 287.2, 10.9, 23.4, 1.5, 'p', .4, 3.0), (-159.8, 281.8, 20.7, 9, 0, 'm', .3, 2.9), (152.6, 224.2, 16.6, 13.6, 2.5, 'p', .4, 3.0), (167.3, 225.2, 11.2, 12, 2.5, 'm', .3, 2.8), (179.5, 226, 11.2, 11, 2.5, 'm', .3, 2.8), (195.2, 223.4, 14.7, 9.8, 2.5, 'p', .3, 2.9), (197.3, 340.4, 22.8, 8.3, 0, 'p', .4, 2.9), (203.8, 351.6, 9.5, 12, 0, 'm', .3, 2.7), (206.2, 365.6, 7.1, 10.4, 0, 'm', .3, 2.7), (203.6, 379.3, 11.2, 12.1, 1.5, 'p', .3, 2.8), (191.6, 378.7, 5.5, 15.4, 31.5, 'm', .3, 2.7), (194.9, 411.8, 10.7, 8, 2, 'm', .3, 2.7)],
 'Folk': [(133.8, 531, 20, 10.3, 3.5, 'p', .8, 3.0), (173.7, 532.8, 13.9, 13.9, 2, 'p', .5, 2.8), (207, 541.7, 9, 6.7, 2, 'm', .3, 2.6), (220, 541.2, 13, 8.6, 2, 'm', .3, 2.7), (236.6, 550.4, 5.5, 8.7, -45, 'm', .3, 2.6), (240.5, 560.1, 5.6, 8.3, -4.5, 'm', .3, 2.6), (239.6, 584.9, 5.1, 10.3, 2.5, 'm', .3, 2.6), (231.2, 588.9, 4.7, 12.1, 2.5, 'm', .3, 2.6), (231.7, 576, 5.8, 8.3, 2.5, 'm', .3, 2.6), (239, 603.4, 11.8, 7.4, 30.5, 'm', .3, 2.7), (81.4, 699.4, 17.6, 11.6, -3, 'p', .6, 3.0), (185.7, 685.8, 15.7, 22.6, 0, 'b', 0, 8.5), (205.9, 685.8, 24.6, 18.6, 0, 'b', 0, 7.0), (241.5, 633, 9.4, 42.8, 0, 'b', 0, 7.0), (232, 615.8, 9.6, 8, 0, 'b', 0, 6.0), (232, 643.7, 9.6, 21.6, 0, 'b', 0, 6.0), (157.8, 713, 14.2, 10, -4.5, 'b', 0, 5.0), (209, 511, 10, 25, 4.5, 'b', 0, 5.5), (201, 518.8, 6, 7.4, 4.5, 'b', 0, 5.0)],      # 재수합, 오촌댁, 옛 거리, 박물관 부속동
 'PalaceMuseum': [(-221.8, 215.2, 37.6, 42.4, 3.5, 'b', 0, 13.0), (-224.3, 241.3, 16.6, 9.6, 3.5, 'b', 0, 9.0), (-217.1, 250.9, 38.6, 11.4, 3.5, 'b', 0, 10.5)],
}
OUTER = [(-217, 46), (-234, 142), (-249, 226), (-259, 296), (-261, 312), (-276, 421), (-289, 560), (-297, 660), (-304, 745), (-304, 764), (-289, 775), (-289, 800), (-274, 806), (-240, 816), (-160, 838), (-144, 842), (-99, 853), (-71, 857), (-47, 859), (15, 851), (182, 828), (226, 791), (245, 755), (254, 706), (257, 580), (233, 462), (213, 461), (213, 429), (203, 428), (204, 407), (212, 407), (213, 353), (212, 263), (212, 248), (214, 233), (217, 104), (217, 74)]
GATES = [(211.6, 255.4, 91, 'Geonchunmun'), (-260, 304, 97.1, 'Yeongchumun'), (-152, 840, 14, 'Sinmumun')]      # 동, 서, 북문
LAWN = [(-216, -8), (218, -8), (218, 74)]+OUTER[::-1][1:]+[(-216, 46)]
HYANG = [(-53, 752), (-36, 752), (-23, 748), (1, 745), (10, 741), (15, 736), (20, 727), (27, 705), (31, 689), (25, 681), (-4, 675), (-38, 670), (-46, 682), (-52, 744)]; HX, HYY = -11.4, 717.9      # 향원지와 향원정
LOWW = [[(97, 233), (106, 233), (214, 233)], [(113, 233), (113, 166)], [(62, 165), (102, 165)], [(67.3, 232), (67.3, 203)], [(69, 307), (69, 300), (99, 300)], [(119, 300), (139.5, 300.5)], [(140, 361), (140, 391)], [(67, 387), (67, 412), (93, 412), (93, 434), (136, 434)], [(63, 482), (62, 511), (85, 511), (120, 507), (120, 477), (127, 477), (127, 456), (120.5, 456)], [(-252.6, 261.5), (-176, 266), (-75, 268), (-75, 241), (-64.5, 241), (-64, 198), (-90, 198), (-171, 194), (-176, 266)],
  [(-197, 471), (-197, 480), (-191, 480)], [(-62, 480), (-43, 480), (-43, 489), (12, 490), (12, 510), (62, 510)], [(-60, 622), (-61, 640), (-15.2, 641)], [(-40, 768), (-40, 840)], [(-40, 768), (-8, 771)], [(-14, 845), (14, 844), (15, 838.4)], [(-71, 798), (-71, 856)], [(-219, 695), (-210, 669), (-129, 682)], [(-115, 684), (-128, 756), (-142, 832), (-136, 834)], [(-129, 682), (-150, 793), (-219, 800), (-273, 790)], [(-303.4, 745), (-269, 747), (-273, 790), (-274, 805)], [(-291, 664), (-255, 675)], [(-241.5, 680), (-224, 685.6)],
  [(-115, 653), (-104, 610), (-79, 619), (-89, 662), (-115, 653)], [(204, 407), (203, 401.5), (150, 410), (149, 429), (145, 434), (142, 493), (134, 510), (122, 522), (106, 537), (77, 563), (72, 573), (71, 604), (74, 634), (76, 677), (91.5, 692), (93, 722), (104, 728), (254, 706)], [(-1, 660), (0, 645.6)], [(2, 634), (2, 605), (0, 599), (-41, 599), (-41, 562), (21, 566), (20, 595), (47, 596), (48, 647), (40, 660), (-1, 660)], [(-59, 575), (-73, 586), (-193, 582), (-194, 609), (-230, 609), (-234, 624), (-234, 655), (-213, 676)], [(28, 414), (47.5, 414)], [(-51, 409.5), (-28, 409.5)]]
_box = lambda a, b, c, d: [(a, b), (c, b), (c, d), (a, d)]
YARD = [_box(-60, -8, 60, 484), _box(-216, -8, 218, 0), _box(-112, 322, -60, 350), _box(-200, 350, -60, 486), _box(62, 165, 113, 233), _box(67, 296, 140, 412), _box(60, 434, 128, 511), [(-176, 266), (-75, 268), (-75, 241), (-60, 241), (-60, 198), (-171, 194)], _box(-46, 490, 30, 560), [(-62, 600), (47, 596), (48, 647), (40, 660), (-62, 648)], [(-40, 768), (24, 770), (16, 846), (-40, 846)], _box(-134, 806, -72, 850), [(-300, 737), (-234, 752), (-218, 690), (-240, 672), (-294, 662)], _box(142, 212, 212, 233), _box(180, 334, 211, 388), _box(-176, 268, -96, 302)]
PLAZA = [_box(112, 552, 212, 660), _box(-246, 150, -180, 262), _box(174, 662, 224, 702), _box(188, 494, 222, 526)]      # 돌을 깐 마당: 두 박물관 앞
PATHS = [(6, [(114, 233), (146, 262), (150, 330), (145, 400), (141, 440), (134, 495), (62, 568), (55, 600), (54, 650), (46, 690), (41, 734), (10, 762), (-64, 765), (-66, 800)]), (5, [(150, 330), (140, 330)]), (5, [(60, 246), (120, 246)]), (6, [(-62, 353), (-200, 353), (-202, 520), (-250, 528), (-252, 655)]), (5, [(-200, 520), (-75, 526), (-80, 575), (-122, 655), (-122, 684), (-147, 832)]), (5, [(-122, 670), (-70, 678), (-62, 760)]), (6, [(-250, 304), (-200, 306), (-62, 306)]), (5, [(150, 550), (170, 549), (214, 548), (224, 600), (224, 660)]), (5, [(-60, 64), (-90, 66), (-92, 160), (-180, 170)]), (5, [(60, 67), (100, 80), (146, 86), (150, 210)])]
def in_poly(p, x, y):
    c = False; n = len(p)
    for i in range(n):
        (a, b), (d, e) = p[i], p[i-1]
        if (b > y) != (e > y) and x < (d-a)*(y-b)/(e-b)+a: c = not c
    return c
def strip(w, pts):      # 길: 꺾은선을 너비 w의 네모들로
    r = []
    for (a, b), (c, d) in zip(pts, pts[1:]): L = hypot(c-a, d-b); u, v = (c-a)/L, (d-b)/L; h = w/2; a, b, c, d = a-u*h, b-v*h, c+u*h, d+v*h; r.append([(a-v*h, b+u*h), (a+v*h, b-u*h), (c+v*h, d-u*h), (c-v*h, d+u*h)])
    return r
ROADS = [q for w, p in PATHS for q in strip(w, p)]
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
def pavilion(n, r, zf, tiers, fin):      # 여러 모 정자. tiers: (몸 반지름, 바닥, 처마 높이, 처마 반지름, 지붕 꼭대기 반지름, 꼭대기 높이)
    g = Geo(); g.lathe('Stone', [(r+.6, -.4), (r+.6, zf), (0.01, zf)], n, smooth=False)
    for a, z0, z1, R, r1, z2 in tiers:
        c = [(cos(2*pi*i/n), sin(2*pi*i/n)) for i in range(n+1)]
        for (p, q), (u, v) in zip(c, c[1:]): g.quad('Wall', [(p*a, q*a, z0), (u*a, v*a, z0), (u*a, v*a, z1), (p*a, q*a, z1)], uvr('screen', 0, 0, .5, 1)); g.solid('noerok', [(p*a, q*a, z1), (u*a, v*a, z1), (u*R, v*R, z1+.1), (p*R, q*R, z1+.1)], [[0, 1, 2, 3]]); lridge(g, [(p*r1, q*r1, z2), (p*(R+r1)*.5, q*(R+r1)*.5, z1+(z2-z1)*.40), (p*(R+.15), q*(R+.15), z1+.35)], .2, .2)
        g.lathe('TileF', [(R, z1+.12), ((R+r1)*.5, z1+(z2-z1)*.38), (r1, z2)], n, smooth=False); g.lathe('Deco', [(R, z1-.05), (R+.02, z1+.14)], n, col='leaf', smooth=False); [g.solid('red', [(p*(a+.04)+e*q*.12, q*(a+.04)-e*p*.12, z) for e, z in ((-1, z0), (1, z0), (1, z1), (-1, z1))], [[0, 1, 2, 3]]) for p, q in c[:-1]]
    g.lathe('Plaster', [(.35, tiers[-1][5]-.2), (.42, tiers[-1][5]+.3), (.12, tiers[-1][5]+fin), (.01, tiers[-1][5]+fin+.1)], 8); return g
def lwall(G, pts, h, w, base=.7, z=0.):
    for (a, b), (c, d) in zip(pts, pts[1:]):
        L = hypot(c-a, d-b)/2+w*.45; g = Geo(); g.box('Stone', (-L, -w/2-.04, -1.2), (L, w/2+.04, base), skip='-z'); g.box('Sago', (-L, -w/2, base), (L, w/2, h), skip='-z +z'); e = w*.5+.35
        for s in (1, -1): g.quad('TileF', [(-L, s*e, h-.05), (L, s*e, h-.05), (L, 0, h+e*.72), (-L, 0, h+e*.72)][::s], [(-L/1.2, -.8), (L/1.2, -.8), (L/1.2, 0), (-L/1.2, 0)][::s]); g.solid('tile', [(s*L, -e, h-.05), (s*L, e, h-.05), (s*L, 0, h+e*.72)], [[0, 1, 2]])
        g.solid('tile', [(-L, -e, h-.05), (L, -e, h-.05), (L, e, h-.05), (-L, e, h-.05)], [[0, 1, 2, 3]]); lridge(g, [(-L, 0, h+e*.70), (L, 0, h+e*.70)], .24, .14); merge(G, g, (a+c)/2, (b+d)/2, atan2(d-b, c-a), z)
def small_gate(L, D, H, top):      # 홍예 하나를 낸 돌 문: 건춘문, 영추문, 신무문
    g = Geo(); t = .985; g.add('Stone', [(-L, -D, -.4), (L, -D, -.4), (L, D, -.4), (-L, D, -.4), (-L*t, -D*t, H), (L*t, -D*t, H), (L*t, D*t, H), (-L*t, D*t, H)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]); A = arch(4.2, 4.6, 10); B = arch(5.3, 5.15, 10)
    for s in (1, -1): y = lambda z: s*(D*(1-.015*max(0, z)/H)+.05); g.add('Granite', [(x, y(z), z) for x, z in B], [list(range(len(B)))[::s]]); g.add('Dark', [(x, y(z)+s*.05, z) for x, z in A], [list(range(len(A)))[::s]]); g.quad('Deco', [(-1.95, y(0)+s*.1, 0), (1.95, y(0)+s*.1, 0), (1.95, y(0)+s*.1, 2.9), (-1.95, y(0)+s*.1, 2.9)], uvr('gate'))
    for a, b, c, d in ((-L, -D, L, -D+.35), (-L, D-.35, L, D), (-L, -D, -L+.35, D), (L-.35, -D, L, D)): g.box('Deco', (a*t, b*t, H), (c*t, d*t, H+.95), 'tile', skip='-z')
    merge(g, lhall(*top, 'h', 0, 2.9, True), 0, 0, 0, H+.1); return g
def lites():
    for n, L in LITE.items():
        G = Geo()
        for x, y, w, d, a, k, zf, hc in L: merge(G, lhall(w, d, k, zf, hc), x, y, a*pi/180+(pi/2 if d > w else 0))
        if n == 'Jibokjae': merge(G, pavilion(8, 3.4, .9, [(3.0, .9, 3.6, 4.7, 2.6, 4.6), (2.5, 4.6, 6.6, 4.1, .2, 8.8)], 1.1), -124, 830.6, pi/8)      # 팔우정
        if n == 'Folk':      # 국립민속박물관 본관: 돌 기단 두 단과 남쪽 계단은 지도, 다섯 층 탑은 어림한 높이
            g = Geo(); g.box('Granite', (143, 595, -.3), (176, 638.6, 4.2), skip='-z'); g.box('Granite', (147, 608, 4.2), (172, 634.6, 8.4), skip='-z'); g.box('Granite', (147.2, 604, 4.2), (171.8, 608, 5.0), skip='-z')
            for k in range(12): g.box('Granite', (156.2, 583+k*1.0, -.3), (162, 595.2, .35*(k+1)), skip='-z +y'); g.box('Granite', (156.4, 598.5+k*.8, 4.2), (161.8, 608.2, 4.2+.35*(k+1)), skip='-z +y')
            for s in (143, 175.7): g.box('Plaster', (s, 595, 4.2), (s+.3, 638.6, 5.2), skip='-z')
            for s, u in ((595, (143, 156)), (595, (162.2, 176)), (638.3, (143, 176))): g.box('Plaster', (u[0], s, 4.2), (u[1], s+.3, 5.2), skip='-z')
            merge(G, g); z = 8.4
            for i in range(5): R = 10.2-i*1.45; H = 3.6-i*.25; t = lhall(2*R+3.6, 2*R+3.6, 'h', 0, H, True); merge(G, t, 159.5, 621.3, 0, z); z += H+(R*.42+.9 if i < 4 else 0)
        place(G.mesh('Lite'+n))
    G = Geo(); lwall(G, OUTER[0:4], 4.0, .85); lwall(G, OUTER[4:15], 4.0, .85); lwall(G, OUTER[15:33], 4.0, .85); lwall(G, OUTER[33:], 4.0, .85); place(G.mesh('LiteWallOuter')); G = Geo(); [lwall(G, p, 2.2, .5, .5) for p in LOWW]; place(G.mesh('LiteWallInner'))
    for x, y, a, n in GATES: place(small_gate(7.4, 4.9, 5.5, (13.0, 8.2)).mesh('Lite'+n), (x, y, 0), a*pi/180)
    g = small_gate(4.7, 4.7, 4.9, (8.6, 8.6)); place(g.mesh('LiteDongsipjagak'), (228.9, 30.6, -.1), 14*pi/180)      # 동십자각: 담 밖 길가에 홀로 섰다
    g = Geo()      # 향원지, 섬, 취향교, 향원정
    for (a, b), (c, d) in zip(HYANG, HYANG[1:]+HYANG[:1]): g.quad('Stone', [(a, b, -1.6), (c, d, -1.6), (c, d, .06), (a, b, .06)]); lw = Vector((b-d, c-a, 0)).normalized()*.45; g.quad('Granite', [(a, b, .06), (c, d, .06), (c-lw.x, d-lw.y, .06), (a-lw.x, b-lw.y, .06)])
    g.add('Water', [(x, y, -.8) for x, y in HYANG], [list(range(len(HYANG)))[::-1]]); g.lathe('Stone', [(9.8, -1.6), (9.6, .1)], 28, (HX, HYY), smooth=False); g.lathe('Grass', [(9.6, .1), (5, .45), (.01, .5)], 28, (HX, HYY)); a, b = Vector((-9.2, 727, 0)), Vector((-3.4, 746.6, 0)); d = (b-a).normalized(); s = Vector((-d.y, d.x, 0)); q = [a.lerp(b, t/10)+Vector((0, 0, .15+1.7*sin(t/10*pi))) for t in range(11)]
    for p, r in zip(q, q[1:]):
        for e, h, w in ((0, 0, 2.3), (1.1, .85, .12), (-1.1, .85, .12)): g.bar('White', p+s*e+Vector((0, 0, h)), r+s*e+Vector((0, 0, h)), w, .22 if not e else .12)
        for e in (1.1, -1.1): g.box('White', tuple(p+s*e-Vector((.05, .05, .1))), tuple(p+s*e+Vector((.05, .05, .85))), skip='-z +z')
    for k in (2, 4, 6, 8):
        for e in (.9, -.9): c = q[k]+s*e; g.box('White', (c.x-.1, c.y-.1, -1.6), (c.x+.1, c.y+.1, c.z-.1), skip='-z +z')
    merge(g, pavilion(6, 3.6, 0, [(3.2, .5, 3.7, 5.2, 2.8, 4.9), (2.8, 4.9, 7.3, 4.7, .2, 9.9)], 1.4), HX, HYY, pi/6, .45); place(g.mesh('LiteHyangwonjeong'))
def lanterns():      # 야간 개장 때 어도 양옆에 놓는 등
    g = Geo(); g.box('Dark', (-.16, -.16, 0), (.16, .16, .12), skip='-z'); g.box('Lamp', (-.13, -.13, .12), (.13, .13, .62), skip='-z'); g.box('Dark', (-.17, -.17, .62), (.17, .17, .68)); m = g.mesh('Lantern')
    for y in LANT: [place(m, (s*6, y, 0)) for s in (1, -1)]
LANT = [y for y in range(15, 250, 10) if not (100 < y < 125 or 145 < y < 165 or 190 < y < 212)]
def grounds():
    from mathutils.geometry import delaunay_2d_cdt
    g = Geo(); HOLE = [_box(*POND), _box(-46.5, 151.5, 46.5, 156.5), HYANG]; V = []; E = []      # 잔디, 마당, 길, 연못의 경계를 모두 넣어 삼각형으로 나눈다
    for q in [LAWN]+HOLE+YARD+PLAZA+ROADS: k = len(V); V += [Vector(p) for p in q]; E += [(k+i, k+(i+1) % len(q)) for i in range(len(q))]
    v, _, f, *_ = delaunay_2d_cdt(V, E, [], 0, 1e-4); B = {}
    for t in f:
        x, y = sum((v[i] for i in t), Vector((0, 0)))/3; inn = lambda L: any(in_poly(q, x, y) for q in L)
        if in_poly(LAWN, x, y) and not inn(HOLE): B.setdefault('Slab' if inn(PLAZA) else 'Soil' if inn(YARD) or inn(ROADS) else 'Grass', []).append(list(t))
    for m, t in B.items(): u = sorted({i for q in t for i in q}); k = {a: i for i, a in enumerate(u)}; g.add(m, [(*v[a], 0) for a in u], [[k[a] for a in q] for q in t])
    for a, b, m in ((-60, -14.6, 'Slab'), (14.6, 60, 'Slab')): g.add(m, [(a, -8, 0), (b, -8, 0), (b, -52, PLZ), (a, -52, PLZ), (a, -62, PLZ), (b, -62, PLZ)], [[0, 1, 2, 3], [3, 2, 5, 4]])
    g.quad('Slab', [(-14.6, -52, PLZ), (14.6, -52, PLZ), (14.6, -62, PLZ), (-14.6, -62, PLZ)])
    for s in (1, -1): g.add('Grass', [(s*28, -14, .02), (s*56, -14, .02), (s*56, -45, -.62), (s*28, -45, -.62)], [[0, 1, 2, 3]])
    for s in (1, -1): a, b = sorted((s*60, s*(218 if s > 0 else 216))); g.add('Slab', [(a, -8, 0), (b, -8, 0), (b, -52, PLZ), (a, -52, PLZ), (a, -62, PLZ), (b, -62, PLZ)], [[0, 1, 2, 3], [3, 2, 5, 4]])
    place(g.mesh('Ground'), (0, 0, 0))
print('setup', round(time.time()-T0, 1), flush=True)
gwanghwamun(); gate_extras(); gatehouse(); geunjeongjeon(); gyeonghoeru(); corridors(); line, WALLM, LOWM = palace_walls(); halls(); geumcheon(); lites(); lanterns(); grounds()
objs = list(PALACE.objects); print('model', round(time.time()-T0, 1), 's  objects', len(objs), 'tris', tris(objs), 'unique', sum(len(p.vertices)-2 for m in {o.data for o in objs} for p in m.polygons), flush=True)
bpy.context.view_layer.update()
def export():
    root = bpy.data.objects.new('Gyeongbokgung', None); PALACE.objects.link(root); root['plan'] = json.dumps(dict(lawn=LAWN, keep=YARD+PLAZA+ROADS+[HYANG], halls=[h[:5] for L in LITE.values() for h in L]))      # 화면이 나무 심을 자리를 고를 때 읽는다
    for o in objs: o.parent = root
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; root.select_set(True); bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=OUT+'/gyeongbokgung.glb', use_selection=True, export_apply=False, export_image_format='AUTO', export_tangents=False, export_extras=True)
    if ONLY != 'glb': bpy.ops.wm.usd_export(filepath=OUT+'/gyeongbokgung.usdz', selected_objects_only=True, use_instancing=True, export_textures=True)
    print('export', round(time.time()-T0, 1), [(f, os.path.getsize(f'{OUT}/{f}')//1024) for f in ('gyeongbokgung.glb', 'gyeongbokgung.usdz') if os.path.exists(f'{OUT}/{f}')], flush=True)
if not NOEXPORT: export()
if ONLY == 'glb': sys.exit()

# ───────────────────────────── 11. 미리보기용 주변: 북악산, 인왕산, 소나무, 도로 (.blend 에만 들어간다)
rg = np.random.default_rng(2)
from numpy import exp
def terrain(x, y):
    """궁궐 바닥을 0으로 본 산 높이. 봉우리 위치는 좌표에서, 높이는 해발에서 궁궐 바닥 약 37m를 뺀 값"""
    r = lambda cx, cy, h, w: h*exp(-(np.sqrt(((x-cx)/w[0])**2+((y-cy)/w[1])**2))**1.15*1.05)
    n = 1+.16*np.sin(x*.011+y*.007)*np.cos(y*.013-x*.004)+.08*np.sin(x*.031)*np.sin(y*.027)
    return np.maximum.reduce([r(-377, 1883, 305, (430, 420)), r(-1720, 932, 300, (430, 620)), r(-1250, 1650, 150, (500, 400)), r(500, 2100, 130, (700, 400)), r(-313, 6300, 660, (1900, 1300)), r(1500, 7600, 760, (2200, 1500)), r(2900, 800, 90, (500, 800))])*n-6
def surroundings():
    for n, c in (('Forest', (.040, .062, .022)), ('Leaf', (.050, .095, .025)), ('Pine', (.022, .055, .022)), ('Bark', (.13, .06, .035)), ('City', (.42, .41, .39)), ('Line', (.75, .75, .72))): mat(n, c, .95)
    def grid(xs, ys, fz, m, hole=None):
        g = Geo(); n = len(ys); V = [(x, y, fz(x, y)) for x in xs for y in ys]; F = [[i*n+j, (i+1)*n+j, (i+1)*n+j+1, i*n+j+1] for i in range(len(xs)-1) for j in range(n-1) if not hole or not hole((xs[i]+xs[i+1])/2, (ys[j]+ys[j+1])/2)]; g.add(m, V, F, None, True); return g
    xs = np.concatenate([np.arange(-6000, -1000, 250), np.arange(-1000, -700, 70), np.arange(-700, 0, 24), np.arange(0, 300, 60), np.arange(300, 1000, 70), np.arange(1000, 6001, 250)]); ys = np.concatenate([np.arange(560, 1500, 60), np.arange(1500, 2300, 28), np.arange(2300, 3000, 60), np.arange(3000, 9000, 300)])
    place(grid(xs, ys, lambda x, y: -2.5+max(0, float(terrain(np.float64(x), np.float64(y)))*min(1, max(0, (y-880)/200, (abs(x+20)-330)/200))), 'Forest').mesh('Mountains'), c=AROUND)
    g = Geo(); g.quad('Grass', [(-6000, 484, -.3), (6000, 484, -.3), (6000, 900, -.3), (-6000, 900, -.3)]); [g.quad('Grass', [(a, -62, -.95), (b, -62, -.95), (b, 484, -.3), (a, 484, -.3)]) for a, b in ((-6000, -216), (218, 6000))]
    g.quad('Asphalt', [(-6000, -86, -.93), (6000, -86, -.93), (6000, -62, -.93), (-6000, -62, -.93)]); g.quad('Slab', [(-6000, -3000, -.95), (6000, -3000, -.95), (6000, -86, -.95), (-6000, -86, -.95)]); g.quad('Asphalt', [(6, -1500, -.93), (32, -1500, -.93), (32, -86, -.93), (6, -86, -.93)])
    for i in range(14): g.quad('Line', [(-13.6+i*2, -84, -.92), (-12.6+i*2, -84, -.92), (-12.6+i*2, -64, -.92), (-13.6+i*2, -64, -.92)])
    place(g.mesh('Outside'), c=AROUND)
    def blob(P, R, m, seed, sq=(1, 1, 1)):
        r = np.random.default_rng(seed); g = Geo()
        for c in P: ball(g, m, c, [R*(.8+.4*r.random())*q for q in sq], 2)
        for b in g.b.values(): v = np.concatenate(b['v']); b['v'] = [v*(1+.10*r.normal(size=(len(v), 1))*.6)]
        return g
    T = []
    for k in range(3): r = np.random.default_rng(k); g = blob(r.normal(size=(9, 3))*[1.5, 1.5, 1.1]+[0, 0, 6], 1.8, 'Leaf', k); g.lathe('Bark', [(.25, 0), (.18, 5)], 7); T.append(g.mesh(f'Tree{k}'))
    for k in range(3):
        r = np.random.default_rng(k+9); g = blob([(r.normal()*1.6*(1.5-z/9), r.normal()*1.6*(1.5-z/9), z) for z in np.linspace(4.5, 9.5, 9)], 1.7, 'Pine', k, (1, 1, .38)); g.tube('Bark', [(0, 0, 0), (.3, .1, 2.5), (-.1, .2, 5), (.3, 0, 9)], [.28, .22, .17, .08], 7); T.append(g.mesh(f'Pine{k}'))
    n = 0; KEEP = YARD+PLAZA+ROADS+[HYANG]+[[(x+a*cos(r)-b*sin(r), y+a*sin(r)+b*cos(r)) for a, b in _box(-w/2, -d/2, w/2, d/2)] for L in LITE.values() for x, y, w, d, r, *_ in [(*h[:4], h[4]*pi/180) for h in L]]
    while n < 900:
        x, y = rg.uniform(-300, 255), rg.uniform(4, 850)
        if not in_poly(LAWN, x, y) or any(in_poly(q, x+a, y+b) for q in KEEP for a, b in ((0, 0), (2.5, 0), (-2.5, 0), (0, 2.5), (0, -2.5))) or y < 26 and x > 60 or -150 < x < -60 and y < 30: continue
        if y < 484 and rg.random() < .55: continue
        s = rg.uniform(.7, 1.2); place(T[rg.integers(6)], (x, y, 0), rg.random()*6, s, AROUND); n += 1
    for (x, y) in ((-151, 400), (-150, 406), (-152, 427), (-150, 433), (-153, 403)): place(T[3+rg.integers(3)], (x, y, 0), rg.random()*6, rg.uniform(.8, 1.05), AROUND)
    B = Geo(); B.box('City', (-.5, -.5, 0), (.5, .5, 1)); B = B.mesh('Block')
    for _ in range(1500):
        x, y = rg.uniform(-1400, 1400), rg.uniform(-1900, 500)
        if abs(x) < 75 and y < 0 or -330 < x < 300 and y > -100: continue
        h = 9+rg.exponential(14)*(1.6 if y < -120 and abs(x) < 500 else .5); place(B, (x, y, -1), 0, (rg.uniform(14, 36), rg.uniform(14, 34), h), AROUND)
surroundings()
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); so.rotation_euler = Vector((-.55, -.70, .62)).to_track_quat('Z', 'Y').to_euler(); LAMPS = []
def area(loc, tgt, sx, sy, e):
    l = bpy.data.lights.new('Up', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.color = (1, .62, .24); o = bpy.data.objects.new('UpLight', l); AROUND.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); LAMPS.append((l, e))
for s in (1, -1):
    area((0, s*8.4, 9.3), (0, s*4.5, 13), 26, .5, 2600); area((0, s*6.2, 13.9), (0, s*4.2, 17), 22, .4, 1500); area((s*17.6, 0, 9.3), (s*13.5, 0, 13), .5, 9, 900); area((s*9.4, 0, .3), (s*9.4, 0, 5), 3, 9, 260); area((0, HY+s*17.5, 2.9), (0, HY+s*11.5, 9), 38, .6, 7000); area((0, HY+s*13.4, 9.8), (0, HY+s*9.5, 14.5), 30, .5, 4200); area((s*22, HY, 2.9), (s*16, HY, 9), .6, 24, 3600)
    area((PX, PY+s*17.2, .5), (PX, PY+s*12.5, 7), 36, .6, 4200); area((PX+s*20, PY, .5), (PX+s*15, PY, 7), .6, 28, 3000); area((PX, PY+s*7, .9), (PX, PY+s*7, 5), 28, 6, 1800); area((s*30, -13, .3), (s*30, 0, 3), 30, .5, 500); area((s*44, 267, .3), (s*50, 267, 4), .5, 100, 2600)
area((0, 0, .3), (0, 0, 5), 4, 9, 320); area((0, -13, .4), (0, -6, 6), 24, .5, 700); area((0, 201.5, 1.2), (0, 201.5, 5), 14, 5, 700); area((0, 190, .3), (0, 199, 8), 18, .5, 1200)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 20000; cam.data.clip_start = .5
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 12 if PREVIEW else 48; SC.eevee.use_raytracing = not PREVIEW; SC.eevee.use_shadows = True; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
def mood(night):      # 야간 개장 조명
    e = ramp.color_ramp.elements; e[0].color = (*((.045, .05, .085) if night else (.60, .72, .86)), 1); e[1].color = (*((.006, .010, .036) if night else (.10, .25, .56)), 1); e[1].position = .7; L.energy = .14 if night else 3.8; L.color = (.5, .6, 1) if night else (1, .94, .84); bg.inputs[1].default_value = .8 if night else .85
    for l, e_ in LAMPS: l.energy = e_*1.3 if night else 0
    b = MAT['Lamp'].node_tree.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = 20 if night else 0
def shot(n, p, t, lens, w=1500, h=950):
    if PREVIEW and n not in PREVIEW.split(',') and PREVIEW != 'all': return
    t0 = time.time(); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; k = float(os.environ.get('RES', .6)) if PREVIEW else 1; r.resolution_x, r.resolution_y = int(w*k), int(h*k); r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 52 if n == 'detail' else 76; r.filepath = f'{OUT if not PREVIEW else os.environ.get("PDIR", TMP)}/preview_{n}.jpg'; bpy.ops.render.render(write_still=True); print(n, round(time.time()-t0, 1), r.filepath, flush=True)
def blank():      # 내 컴퓨터의 경로를 .blend 에 남기지 않는다. 앞의 긴 값은 버퍼에 남은 글자를 덮는다
    r.filepath = '//'
    for im in bpy.data.images:
        for o in [im, *im.packed_files]:
            for v in ('/'*1000, '//'+im.name+'.jpg'): o.filepath = v
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
mood(False)
shot('day', (-38, -92, 22), (3, 20, 9), 30); shot('geunjeongjeon', (-19, 226, 3.2), (1, 291, 10.5), 30); shot('detail', (-10.5, -21, 5.5), (-1.5, 0, 14.5), 38)
if PREVIEW: shot('north', (60, 560, 150), (-60, 760, 0), 26); shot('east', (250, 60, 160), (60, 350, 0), 26); shot('west', (-130, 100, 130), (-200, 280, 0), 26); shot('folk', (150, 480, 60), (160, 640, 8), 26); shot('taewon', (-200, 610, 60), (-262, 716, 3), 30); shot('hyang', (-60, 660, 22), (-10, 722, 3), 30); shot('gyotae', (0, 330, 90), (0, 430, 0), 26); shot('front', (0, -120, 2.5), (0, 0, 9), 62); shot('sky', (-170, -150, 190), (-15, 215, 0), 34); shot('pond', (-168, 372, 3), (-95, 418, 8), 30); shot('hallfront', (0, 185, 8), (0, 291, 12), 62); shot('court', (-30, 215, 14), (6, 291, 6), 26); shot('corner', (22, -16, 9), (13, 2, 13.5), 40); shot('haetae', (-19, -58, 1.4), (-24, -50, 1.4), 40); shot('gate2', (-14, 88, 5), (0, 115, 7), 30); shot('side', (75, 291, 8), (0, 291, 11), 50); shot('roofcorner', (-30, 262, 6), (-17, 280, 12), 45)
mood(True); shot('night', (-166, 370, 3.0), (-98, 418, 8), 30)
if PREVIEW: shot('gatenight', (-20, -60, 2.5), (0, 0, 10), 32); shot('hallnight', (-22, 226, 3.2), (1, 291, 10.5), 30)
else: mood(False); bpy.context.preferences.filepaths.save_version = 0; blank(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/gyeongbokgung.blend', compress=True)
print('done', round(time.time()-T0, 1), flush=True)
