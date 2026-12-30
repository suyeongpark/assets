"""숭례문(남대문) 모델. 단위 m, 광장 바닥 z=0. 원점은 석축 한가운데, x는 앞에서 보아 오른쪽(남동), y는 성 안쪽(북동).
  SIGN_FONT=글꼴.otf python gate.py [출력 폴더]      -> sungnyemun.blend / .glb / .usdz
환경 변수: ONLY=glb (glb만 만들고 끝), PREVIEW=이름,이름 과 PDIR=폴더 (모델은 그대로 두고 그 장면만 작게 그린다)
  SIGN_FONT: 현판 글씨용 Noto Serif CJK KR Bold (SIL OFL 1.1)
치수의 근거는 README에 있다. 지붕, 기와, 공포를 만드는 함수는 gyeongbokgung/palace.py에서 가져와 고쳤다."""
import bpy, bmesh, sys, os, time, tempfile, numpy as np
from math import pi, cos, sin, ceil, hypot, atan2, sqrt
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFont
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)))
PREVIEW, ONLY = os.environ.get('PREVIEW'), os.environ.get('ONLY'); T0 = time.time()
FONT = os.environ.get('SIGN_FONT') or sys.exit('SIGN_FONT 에 현판 글씨용 글꼴(OFL, NotoSerifCJKkr-Bold.otf) 경로를 넣어 주세요. README 참고')
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
GATE, AROUND = coll('Gate'), coll('Preview'); TMP = tempfile.mkdtemp()

# ───────────────────────────── 1. 무늬: 단청, 태극, 기와, 돌, 용 그림을 모두 그려서 만든다
C = dict(noerok=(30, 74, 56), dark=(16, 36, 32), leaf=(70, 142, 92), red=(122, 48, 36), verm=(232, 112, 62), blue=(36, 74, 160), sky=(112, 172, 216), white=(236, 230, 214), pink=(240, 166, 140), ochre=(226, 178, 78), black=(18, 18, 20), brown=(66, 38, 30), cream=(226, 206, 184), tile=(56, 57, 60), iron=(66, 44, 36), plank=(120, 78, 50), gray=(120, 117, 110), skin=(206, 158, 126), rred=(168, 34, 36), rblue=(34, 78, 160), yellow=(232, 188, 44), rwhite=(226, 224, 216), navy=(26, 32, 62), char=(34, 36, 38), deep=(20, 48, 40))
AW, AH, SS = 2048, 2048, 2; REG = {}
atlas = Image.new('RGB', (AW*SS, AH*SS), C['dark']); D = ImageDraw.Draw(atlas)
def region(n, x, y, w, h, bg=None):
    REG[n] = (x, y, w, h)
    if bg: D.rectangle([x*SS, y*SS, (x+w)*SS, (y+h)*SS], fill=C.get(bg, bg) if isinstance(bg, str) else bg)
    return lambda px, py: ((x+px)*SS, (y+py)*SS)
for i, n in enumerate(C): region(n, i*64, 0, 64, 64, n)
def dot(c, r, col, d=None): (d or D).ellipse([c[0]-r, c[1]-r, c[0]+r, c[1]+r], fill=C.get(col, col) if isinstance(col, str) else col)
def flower(cx, cy, r, petals=8, cols=('blue', 'sky', 'white', 'leaf', 'ochre'), bg='deep'):
    f = lambda a, b, rr, c: dot((a, b), rr, c); f(cx, cy, r, bg)
    for k, (q, s) in enumerate(((.66, .34), (.64, .27), (.60, .19), (.40, .15))):
        for i in range(petals): a = (i+.5*(k == 3))/petals*2*pi; f(cx+cos(a)*r*q, cy+sin(a)*r*q, r*s, cols[k])
    f(cx, cy, r*.26, cols[4]); f(cx, cy, r*.13, 'verm')
def meori(P, x, y, w, h, flip):
    """머리초: 기둥 쪽부터 띠, 연꽃과 넝쿨, 물결 휘. 조선 전기풍이라 녹색과 청색이 주를 이룬다"""
    X = lambda u: x+(w-u*w if flip else u*w)
    def rect(a, b, c): p, q = P(X(a), y), P(X(b), y+h); D.rectangle([min(p[0], q[0]), p[1], max(p[0], q[0]), q[1]], fill=C[c])
    def chev(a, t, c, amp=.06):
        pts = []; n = 30
        for i in range(n+1): v = i/n; pts.append(P(X(a+amp*abs(sin(v*pi*3))), y+v*h))
        for i in range(n+1): v = 1-i/n; pts.append(P(X(a+t+amp*abs(sin(v*pi*3))), y+v*h))
        D.polygon(pts, fill=C[c])
    rect(0, .90, 'deep')
    for a, b, c in ((0, .03, 'noerok'), (.03, .042, 'white'), (.042, .085, 'blue'), (.085, .097, 'sky'), (.097, .11, 'deep')): rect(a, b, c)
    for a, t, c in ((.95, .03, 'sky'), (.92, .035, 'blue'), (.88, .035, 'sky'), (.855, .025, 'white'), (.80, .055, 'leaf'), (.78, .02, 'white'), (.73, .05, 'blue'), (.70, .03, 'sky'), (.67, .03, 'deep')): chev(a-.05, t, c)
    r = h*.40*SS; cx, cy = P(X(.37), y+h/2)
    for i in range(10):      # 연꽃을 두른 넝쿨
        a = i/10*2*pi; u, v = cx+cos(a)*r*1.75, cy+sin(a)*r*.92
        for q, c in ((.40, 'leaf'), (.27, 'deep'), (.15, 'sky')): dot((u, v), r*q, c)
    for q, c in ((1.12, 'sky'), (1.04, 'blue'), (.94, 'leaf')): D.ellipse([cx-r*q*1.1, cy-r*q, cx+r*q*1.1, cy+r*q], fill=C[c])
    flower(cx, cy, r*.86, 8)
for n, y, h, w, e in (('beam', 64, 160, 2048, 420), ('beam2', 224, 80, 2048, 420), ('beamS', 304, 160, 1024, 380), ('beam2S', 464, 80, 1024, 380)):
    P = region(n, 0, y, w, h, 'char'); b = h*.07
    for q, c in ((0, 'leaf'), (.34, 'sky'), (.62, 'blue'), (1., 'char')): D.rectangle([*P(0, b*q*2), *P(w, h-b*q*2)], fill=C[c])
    meori(P, 0, 0, e, h, False); meori(P, w-e, 0, e, h, True); D.rectangle([*P(0, 0), *P(w, 4)], fill=C['leaf']); D.rectangle([*P(0, h-4), *P(w, h)], fill=C['leaf'])
P = region('taeguk', 1024, 304, 192, 160, 'red')      # 위층 머름의 태극: 흰 원과 검은 소용돌이
D.rectangle([*P(4, 4), *P(188, 156)], outline=(92, 34, 27), width=5*SS); c, r = P(96, 80), 66*SS; dot(c, r, 'white')
for i in range(100):
    t = i/99; a = -2.3+t*4.6; q = r*(.56*(1-t)+.40*t); dot((c[0]+cos(a)*q*.92, c[1]+sin(a)*q*.92), r*(.40*(1-t)**1.2+.02), 'black')
dot((c[0]-r*.0, c[1]), r*.13, 'white')
P = region('ends', 1216, 304, 124, 124, 'cream'); dot(P(62, 62), 60*SS, 'cream')      # 서까래 끝의 꽃
for i in range(8): a = i/8*2*pi; D.line([P(62, 62), P(62+cos(a)*50, 62+sin(a)*50)], fill=C['verm'], width=17*SS); dot(P(62+cos(a)*46, 62+sin(a)*46), 12*SS, 'verm')
dot(P(62, 62), 18*SS, 'noerok'); dot(P(62, 62), 8*SS, 'ochre'); D.arc([*P(3, 3), *P(121, 121)], 0, 360, fill=C['noerok'], width=5*SS)
P = region('flyend', 1344, 304, 124, 124, 'leaf'); D.rectangle([*P(9, 9), *P(115, 115)], fill=C['noerok'])
for a, b in ((44, 44), (80, 44), (44, 80), (80, 80)): dot(P(a, b), 15*SS, 'white')
dot(P(62, 62), 11*SS, 'black')
P = region('disc', 1472, 304, 124, 124, (80, 83, 88))
for r, c in ((60, (112, 115, 119)), (50, (58, 60, 64)), (44, (96, 99, 103))): dot(P(62, 62), r*SS, c)
for r in (34, 18): D.ellipse([*P(62-r, 62-r), *P(62+r, 62+r)], outline=(50, 52, 56), width=5*SS)
P = region('drip', 1600, 304, 192, 124, (76, 79, 84)); D.rectangle([*P(6, 8), *P(186, 116)], outline=(116, 119, 123), width=6*SS)
for i in range(4): D.arc([*P(18+i*40, 34), *P(58+i*40, 88)], 20*i, 280+20*i, fill=(118, 121, 125), width=6*SS)
P = region('rafter', 1216, 432, 252, 60, 'noerok')
for v in (0, 53): D.rectangle([*P(0, v), *P(252, v+7)], fill=C['leaf'])
for a, b, c in ((168, 172, 'white'), (172, 184, 'leaf'), (184, 188, 'white'), (226, 230, 'white'), (230, 252, 'verm')): D.rectangle([*P(a, 0), *P(b, 60)], fill=C[c])
for q, c in ((16, 'ochre'), (11, 'verm')): D.polygon([P(207-q, 30), P(207, 30-q), P(207+q, 30), P(207, 30+q)], fill=C[c])
P = region('fly', 1472, 432, 252, 60, 'noerok')      # 부연 밑: 흰 테를 두른 주홍 띠
D.rectangle([*P(0, 0), *P(252, 6)], fill=C['leaf']); D.rectangle([*P(0, 54), *P(252, 60)], fill=C['leaf']); D.rectangle([*P(96, 12), *P(252, 48)], fill=C['white']); D.rectangle([*P(100, 18), *P(252, 42)], fill=C['verm'])
P = region('flys', 1728, 432, 252, 60, 'noerok'); D.rectangle([*P(0, 0), *P(252, 8)], fill=C['leaf']); D.rectangle([*P(226, 0), *P(232, 60)], fill=C['white']); D.rectangle([*P(232, 0), *P(252, 60)], fill=C['leaf'])
for n, x, a in (('arm', 1024, 'noerok'), ('tongue', 1282, 'deep')):      # 첨차와 살미의 옆면
    P = region(n, x, 496, 252, 92, a); D.rectangle([*P(0, 0), *P(252, 92)], outline=C['leaf'], width=8*SS); D.rectangle([*P(11, 11), *P(241, 81)], outline=C['white'], width=2*SS)
    for i in range(4): u = 46+i*54; [dot(P(u, 46), q*SS, c) for q, c in ((22, 'leaf'), (16, a), (10, 'sky' if i % 2 else 'leaf'), (5, a))]
P = region('head', 1540, 496, 160, 240, 'noerok')      # 기둥 위 보머리와 운공
D.rectangle([*P(0, 0), *P(160, 240)], outline=C['leaf'], width=9*SS); D.rectangle([*P(13, 13), *P(147, 227)], outline=C['sky'], width=3*SS)
for u, v in ((50, 50), (110, 50), (50, 190), (110, 190), (40, 120), (120, 120)): [dot(P(u, v), q*SS, c) for q, c in ((26, 'leaf'), (19, 'deep'), (12, 'sky'), (6, 'deep'))]
flower(*P(80, 120), 40*SS, 8)
P = region('void', 1024, 592, 252, 140, (9, 11, 11))      # 공포 사이로 보이는 어두운 안쪽과 살대
for i in range(9): D.rectangle([*P(12+i*28, 0), *P(17+i*28, 140)], fill=(52, 30, 24))
P = region('ceil', 1282, 592, 252, 144, 'noerok')
for v in range(0, 144, 24): D.rectangle([*P(0, v), *P(252, v+3)], fill=C['deep'])
P = region('gate', 0, 548, 512, 512, (72, 50, 41))      # 문짝: 비늘처럼 겹친 쇠판과 못
rg = np.random.default_rng(5)
for j in range(16):
    for i in range(-1, 9):
        x, y = i*64+(j % 2)*32, j*32; k = 1+(rg.random()-.5)*.35; c = tuple(int(v*k) for v in (104, 72, 58)); D.polygon([P(max(0, x+2), y+1), P(min(512, max(0, x+62)), y+1), P(min(512, max(0, x+62)), y+22), P(min(512, max(0, x+32)), y+31), P(max(0, x+2), y+22)], fill=c)
        for u in (10, 32, 54):
            if 6 < x+u < 506: dot(P(x+u, y+8), 3*SS, (150, 116, 94))
for j in (1, 6, 11, 15): D.rectangle([*P(0, j*32-9), *P(512, j*32+9)], fill=(58, 40, 34)); [dot(P(u, j*32), 6*SS, (128, 96, 78)) for u in range(16, 512, 40)]
P = region('vine', 520, 548, 480, 60, 'noerok')      # 현판 테두리의 넝쿨
for i in range(12): D.arc([*P(i*40, 8), *P(i*40+44, 52)], 180*(i % 2), 180*(i % 2)+250, fill=C['leaf'], width=7*SS); dot(P(i*40+22, 30), 7*SS, 'sky')
P = region('sign', 520, 616, 420, 960, (20, 20, 23)); f = ImageFont.truetype(FONT, 292*SS)      # 현판: 세로로 쓴 흰 글씨
for i, ch in enumerate('崇禮門'): D.text(P(210, 158+i*316), ch, font=f, fill=C['white'], anchor='mm', stroke_width=6*SS, stroke_fill=C['white'])
P = region('robe', 0, 1068, 256, 128, 'rred'); D.rectangle([*P(0, 104), *P(256, 112)], fill=C['ochre'])
atlas = atlas.resize((AW, AH), Image.LANCZOS); an = np.asarray(atlas).astype(np.float32); an *= 1+.04*np.random.default_rng(1).normal(size=an.shape[:2])[..., None]; atlas = Image.fromarray(np.clip(an, 0, 255).astype(np.uint8))
def fnoise(n, seed, o=5):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for k in range(o): m = 4*2**k; g = r.random((m, m)); s += a*np.asarray(Image.fromarray(np.tile(g, (3, 3)).astype(np.float32)).resize((3*n, 3*n), Image.BICUBIC))[n:2*n, n:2*n]; a *= .55
    return (s-s.min())/(s.max()-s.min())
def rough(im, seed, a): x = np.asarray(im).astype(np.float32)*(1+a*(fnoise(im.width, seed)[..., None]-.5)+.05*np.random.default_rng(seed).normal(size=(im.width, im.width, 1))); return Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))
NOLD, NMID, NNEW = 36, 42, 44      # 돌 색 칸: 0~35 옛 돌, 36~41 갈아 끼운 돌(그 사이 색), 42·43 이음매 그늘(옛 돌, 새 돌), 44~63 새로 깎은 돌
def blocks():
    """돌 색 64칸. 돌끼리의 차이는 작게 두고, 한 돌 안의 결(얼룩, 검은 운모와 흰 장석 알갱이)로 화강암처럼 보이게 한다"""
    r = np.random.default_rng(8); im = Image.new('RGB', (1024, 1024)); d = ImageDraw.Draw(im); A, B, N = np.array([163, 149, 128]), np.array([150, 143, 131]), np.array([193, 189, 181])
    for i in range(64):
        t = .2+.6*r.random(); o = A*(1-t)+B*t; c = o*(.80+.19*r.random()) if i < NOLD else (o*.9*.6+N*.4)*(.97+.08*r.random()) if i < NMID else (110, 100, 86) if i == NMID else (154, 150, 141) if i < NNEW else (N+(t-.5)*np.array([5, 1, -4]))*(.99+.07*r.random())
        x, y = i % 8*128, i//8*128; d.rectangle([x, y, x+128, y+128], fill=tuple(int(min(255, v)) for v in c))
    x = np.asarray(im).astype(np.float32); y = np.zeros((1024, 1024)); a = 1.
    for m in (32, 64, 128, 256): y += a*(np.asarray(Image.fromarray(r.random((m, m)).astype(np.float32)).resize((1024, 1024), Image.BICUBIC))-.5); a *= .8
    g = r.random((512, 512)); g = np.where(g < .07, -.20, np.where(g > .95, .12, 0)).astype(np.float32); g = np.asarray(Image.fromarray(g).resize((1024, 1024), Image.BICUBIC)); x *= (1+.17*y+g)[..., None]
    return Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))
def brick():      # 여장: 회색 전돌과 넓은 흰 줄눈
    im = Image.new('RGB', (512, 512), (214, 209, 197)); d = ImageDraw.Draw(im); r = np.random.default_rng(4)
    for j in range(8):
        for i in range(-1, 4): k = 1+(r.random()-.5)*.22; x = i*128+(j % 2)*64; d.rectangle([x+9, j*64+11, x+119, j*64+53], fill=tuple(int(v*k) for v in (106, 104, 99)))
    return rough(im, 23, .10)
def tiletex():
    im = Image.new('RGB', (64, 256), (74, 75, 77)); d = ImageDraw.Draw(im)
    for j in range(4): k = (0, 7, -5, 3)[j]; d.rectangle([0, j*64, 64, j*64+63], fill=(74+k, 75+k, 77+k)); d.rectangle([0, j*64+58, 64, j*64+63], fill=(40, 41, 43)); d.rectangle([0, j*64, 64, j*64+4], fill=(92, 93, 95))
    return im
def dragon_ceiling(n=1024):
    """홍예 가운데 칸의 널 천장 그림: 여의주를 사이에 둔 청룡과 황룡, 오색 구름. 짜임만 따르고 새로 그렸다"""
    k = n*2/1000; im = Image.new('RGB', (n*2, n*2), (24, 22, 22)); d = ImageDraw.Draw(im); r = np.random.default_rng(12)
    for j in range(17): v = 14+int(r.integers(0, 12)); d.rectangle([0, j*59*k, 1000*k, (j*59+57)*k], fill=(v+8, v+6, v+6))
    def curve(P, m=14):
        P = np.array(P, float); q = []
        for i in range(len(P)-1):
            a, b, c, e = P[max(0, i-1)], P[i], P[i+1], P[min(len(P)-1, i+2)]
            for t in np.arange(m)/m: q.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-e)*t*t+(3*b-a-3*c+e)*t**3))
        return np.array(q+[P[-1]])
    def thick(P, w, col): 
        for i in range(len(P)-1): d.line([tuple(P[i]*k), tuple(P[i+1]*k)], fill=col, width=max(1, int((w[i]+w[i+1])*k)))
        for p, q in zip(P, w): d.ellipse([(p[0]-q)*k, (p[1]-q)*k, (p[0]+q)*k, (p[1]+q)*k], fill=col)
    CL = dict(b=((52, 98, 190), (24, 44, 112)), g=((70, 150, 110), (34, 84, 62)), o=((232, 128, 66), (196, 52, 40)), w=((234, 222, 184), (198, 58, 48)))
    def cloud(x, y, s, c, a=0., fl=1):      # 구름: 말린 머리 셋과 길게 빠지는 꼬리
        A, B = CL[c]; R = lambda u, v: np.array([x+(u*fl*cos(a)-v*sin(a))*s, y+(u*fl*sin(a)+v*cos(a))*s]); tail = curve([R(0, 0), R(34, 13), R(64, 2), R(98, 10), R(128, 4)]); w = np.linspace(17, .6, len(tail))*s; H = ((-14, -8, 21), (12, -20, 18), (6, 8, 19), (-30, 8, 14))
        for e, col in ((2.6, (240, 238, 228)), (0, A)): thick(tail, w+e, col); [thick(np.array([R(u, v)]*2), [q*s+e]*2, col) for u, v, q in H]
        thick(tail[:int(len(tail)*.7)], w[:int(len(tail)*.7)]*.42, B); [thick(np.array([R(u, v)]*2), [q*s*.62]*2, B) for u, v, q in H[:3]]
        for u, v, q in H[:3]: sp = np.array([R(u+cos(t)*q*.44*(1-t/8), v+sin(t)*q*.44*(1-t/8)) for t in np.linspace(0, 6.6, 26)]); thick(sp, [1.7*s]*26, A)
    def dragon(T, base, lite, edge, fin, belly, mane):
        W = curve([(560, 172), (505, 235), (560, 300), (690, 300), (800, 330), (838, 405), (770, 462), (640, 440), (520, 372), (390, 368), (290, 430), (190, 440), (128, 360), (142, 250), (118, 150), (70, 92)], 22); m = len(W); t = np.linspace(0, 1, m); w = 24+15*np.sin(np.clip(t*1.25, 0, 1)*pi)**.8-19*np.clip((t-.62)/.38, 0, 1)**1.1; g = np.gradient(W, axis=0); g /= np.linalg.norm(g, axis=1)[:, None]; nn = np.stack([-g[:, 1], g[:, 0]], 1)
        P = lambda q: np.array([T(*p) for p in q])
        for i in range(2, m-4, 5):      # 등지느러미
            a, b = W[i]-nn[i]*w[i]*.9, W[i+4]-nn[i+4]*w[i+4]*.9; c = (a+b)/2-nn[i]*17+g[i]*13; d.polygon([tuple(p*k) for p in P([a, c, b])], fill=fin)
        thick(P(W), w+2.6, edge); thick(P(W), w, base)
        S_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(W, axis=0), axis=1))]); rows = np.arange(S_[-1]-8, 4, -9.5)      # 비늘: 꼬리에서 머리 쪽으로 겹친다
        for j, s in enumerate(rows):
            i = min(m-1, int(np.searchsorted(S_, s))); N = max(2, int(w[i]*2/13)); 
            for q in range(N):
                u = ((q+.5*(j % 2)+.25)/N*2-1)*.92
                if u > .62: continue
                p = T(*(W[i]+nn[i]*w[i]*u)); e = 7.4; d.ellipse([(p[0]-e)*k, (p[1]-e)*k, (p[0]+e)*k, (p[1]+e)*k], fill=lite, outline=edge, width=int(1.5*k))
        for i in range(0, m-3, 3):      # 배: 붉은 마디
            q = [W[i]+nn[i]*w[i]*.66, W[i+3]+nn[i+3]*w[i+3]*.66, W[i+3]+nn[i+3]*w[i+3]*1.02, W[i]+nn[i]*w[i]*1.02]; d.polygon([tuple(p*k) for p in P(q)], fill=belly[(i//3) % 2])
        for i in range(7): a = -2.5+i*.26; q = curve([W[-1], W[-1]+np.array([cos(a), sin(a)])*30+[0, 6], W[-1]+np.array([cos(a), sin(a)])*(58-4*abs(i-3))]); thick(P(q), np.linspace(4.5, .5, len(q)), (238, 234, 222))      # 꼬리털
        def leg(i, side, L, bend, sp):
            o = W[i]+nn[i]*w[i]*side*.5; a = nn[i]*side; b = a*cos(bend)+np.array([-a[1], a[0]])*sin(bend); kn = o+a*L*.62+g[i]*sp; ft = kn+b*L*.62; q = curve([o, kn, ft], 10); ww = np.linspace(19, 9, len(q))
            thick(P(q), ww+2.4, edge); thick(P(q), ww, base)
            for h in range(1, len(q)-1, 2): [thick(P([q[h]+np.array([v, 0])]*2), [5]*2, lite) for v in (-5, 5)]
            fl = curve([o+g[i]*16, o+a*26+g[i]*30, o+a*58+g[i]*26, o+a*78+g[i]*46]); thick(P(fl), np.linspace(6, .6, len(fl)), (222, 112, 62)); f = atan2(b[1], b[0])
            for v in (-.95, -.35, .3, .95): c = curve([ft, ft+np.array([cos(f+v), sin(f+v)])*17, ft+np.array([cos(f+v*.6), sin(f+v*.6)])*30]); thick(P(c[:len(c)*2//3]), np.linspace(6.5, 4, len(c)*2//3), base); thick(P(c[len(c)*2//3-1:]), np.linspace(3.6, .6, len(c)-len(c)*2//3+1), (240, 236, 222))
        leg(96, 1, 78, .7, 10); leg(112, -1, 60, -.9, -14); leg(226, 1, 70, -.7, 8); leg(246, -1, 62, .8, 0)
        H = np.array([560, 150]); h = lambda u, v: H+np.array([u, v])*1.24      # 머리: 오른쪽을 본다
        for i in range(15): a = 2.0+i*.17; q = curve([h(-8, 0), h(-8+cos(a)*44, sin(a)*40), h(-14+cos(a+.16)*88, sin(a+.16)*72+8)]); thick(P(q), np.linspace(9, 1., len(q)), mane[i % 2])
        for dx in (0, 17): q = curve([h(-10+dx, -26), h(-34+dx, -62), h(-74+dx, -98)]); thick(P(q), np.linspace(6, 3, len(q)), edge); thick(P(q), np.linspace(4.4, 2, len(q)), (238, 232, 214))
        skull = curve([h(-34, 6), h(-22, -28), h(10, -38), h(40, -24), h(56, -10), h(88, -14), h(112, -2), h(108, 14), h(74, 16), h(46, 20), h(20, 36), h(-14, 36), h(-34, 6)], 8); jaw = curve([h(8, 26), h(34, 44), h(66, 48), h(84, 36), h(70, 32), h(46, 28), h(26, 14)], 8)
        for q, c in ((jaw, edge), (skull, edge)): d.polygon([tuple(p*k) for p in P(np.mean(q, 0)+(q-np.mean(q, 0))*1.07)], fill=c)
        d.polygon([tuple(p*k) for p in P(jaw)], fill=lite); d.polygon([tuple(p*k) for p in P([h(30, 18), h(84, 18), h(76, 34), h(44, 32)])], fill=(180, 40, 36)); d.polygon([tuple(p*k) for p in P(skull)], fill=base)
        for u, v in ((-18, -10), (-4, -20), (-12, 8), (4, -2), (12, -20), (0, 18)): thick(P([h(u, v)]*2), [7]*2, edge); thick(P([h(u, v)]*2), [5.6]*2, lite)
        sn = curve([h(52, -8), h(76, -26), h(104, -18), h(118, 0), h(106, 12), h(78, 8), h(58, 8)], 8); d.polygon([tuple(p*k) for p in P(sn)], fill=(232, 96, 52)); thick(P([h(100, -8)]*2), [9]*2, (240, 140, 90)); thick(P([h(103, -4)]*2), [3.4]*2, (120, 28, 26))
        for u in (50, 62, 74, 86, 98): d.polygon([tuple(p*k) for p in P([h(u-5, 15), h(u+5, 15), h(u, 26)])], fill=(246, 242, 230))
        for u in (50, 62, 74): d.polygon([tuple(p*k) for p in P([h(u-4, 36), h(u+4, 36), h(u, 26)])], fill=(246, 242, 230))
        thick(P([h(36, -14)]*2), [12.5]*2, edge); thick(P([h(36, -14)]*2), [11]*2, (246, 244, 236)); thick(P([h(39, -13)]*2), [5.6]*2, (18, 18, 20)); q = curve([h(18, -26), h(34, -34), h(54, -26)]); thick(P(q), [4.5]*len(q), fin)
        ear = curve([h(-16, -8), h(-40, -18), h(-54, 2), h(-30, 6), h(-16, -8)], 8); d.polygon([tuple(p*k) for p in P(ear)], fill=(232, 204, 138))
        for a, b in ((-20, 60), (26, 92)): q = curve([h(104, 4), h(140, a), h(170, a+(30 if a > 0 else -34)), h(206, b-40)]); thick(P(q), np.linspace(2.6, .7, len(q)), (240, 236, 222))
        for i in range(6): q = curve([h(24+i*9, 42), h(22+i*10, 62), h(10+i*12, 80+3*(i % 2))]); thick(P(q), np.linspace(3, .6, len(q)), (236, 230, 214))
    for x, y, s, c, a, fl in ((60, 50, 1.25, 'g', .05, 1), (330, 44, 1.1, 'g', .0, -1), (430, 60, 1.1, 'b', -.05, 1), (700, 48, 1.2, 'o', .1, 1), (900, 60, 1., 'w', 0, -1), (900, 170, 1., 'b', 1.3, -1), (330, 130, 1., 'w', .1, 1), (230, 170, .95, 'o', 1.2, 1), (300, 250, 1., 'b', .2, 1), (660, 215, 1., 'w', -.1, 1), (820, 205, .95, 'g', .3, 1), (390, 270, .9, 'g', 0, 1), (930, 300, 1., 'o', 1.4, 1), (700, 385, .8, 'b', -.1, -1), (60, 230, .95, 'w', 1.5, 1), (50, 420, 1., 'g', 1.4, 1), (380, 450, .95, 'o', .1, 1), (920, 460, 1., 'g', 1.2, 1), (60, 545, 1., 'b', 0, 1), (220, 520, .95, 'w', .2, 1), (730, 530, 1., 'o', 0, 1), (880, 560, 1., 'b', .2, -1), (300, 590, .8, 'g', 0, -1), (690, 600, .8, 'b', .1, 1), (60, 650, .9, 'o', .8, 1), (930, 650, .9, 'w', .9, 1), (200, 640, .7, 'w', 0, 1), (820, 640, .7, 'g', .2, 1), (50, 780, .9, 'g', 1.3, 1), (950, 770, .9, 'b', 1.4, 1), (430, 700, .7, 'o', .2, 1), (620, 720, .7, 'g', 0, 1), (60, 900, .9, 'b', .2, 1), (240, 955, .8, 'o', 0, 1), (430, 965, .75, 'g', 0, 1), (610, 960, .8, 'w', .05, 1), (800, 955, .85, 'b', 0, 1), (930, 880, .8, 'o', 1.3, 1), (330, 870, .7, 'w', .2, 1), (560, 850, .7, 'b', 0, 1)): cloud(x, y, s*.92, c, a, fl)
    dragon(lambda x, y: np.array([x+30, y+30]), (54, 138, 108), (96, 178, 140), (18, 52, 42), (222, 176, 84), ((236, 224, 196), (206, 66, 50)), ((24, 84, 62), (44, 116, 84)))
    dragon(lambda x, y: np.array([1000-(x*.86+60), 965-y*.80]), (204, 142, 46), (238, 188, 84), (92, 56, 22), (62, 100, 176), ((240, 226, 190), (212, 96, 52)), ((36, 96, 72), (64, 132, 96)))
    for s, c in ((1.06, (250, 244, 224)), (1, (236, 214, 158))):      # 여의주와 불꽃
        thick(np.array([[500, 560]]*2), [40*s]*2, c)
        for a in (-1, 1):
            for v in (0, .5, -.5): q = curve([(500+a*34, 560-a*6), (500+a*92, 560-a*14+v*20), (500+a*150, 560-a*30+v*60), (500+a*196, 560-a*4+v*96)]); thick(q, np.linspace(9*s, .8, len(q)), c)
    thick(np.array([[488, 548]]*2), [15]*2, (252, 240, 206)); return im.resize((n, n), Image.LANCZOS)
FL = lambda c, s: rough(Image.new('RGB', (512, 512), c), s, .22)
TEX = dict(Deco=(atlas, None), Blocks=(blocks(), None), Brick=(brick(), (1.24, .93)), Tile=(tiletex(), None), Sand=(FL((201, 182, 152), 14), (14., 14.)), Grass=(FL((86, 104, 48), 15), (12., 12.)), Paver=(FL((150, 146, 138), 16), (6., 6.)), Ceiling=(dragon_ceiling(), None))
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
    m['tile'] = TEX[tex][1] or (0, 0) if tex else (0, 0); MAT[n] = m; return m
for n in ('Deco', 'Blocks', 'Brick', 'Tile', 'Sand', 'Grass', 'Paver', 'Ceiling'): mat(n, tex=n, rough=dict(Deco=.62, Tile=.55, Ceiling=.7).get(n, .9))
mat('Plaster', (.60, .585, .54), .85); mat('Granite', (.50, .48, .44), .85); mat('Dark', (.018, .015, .014), .9); mat('Iron', (.03, .03, .032), .5); mat('Lamp', (1, .92, .78), .5, emit=(1, .72, .38)); mat('Cloth', tex='Deco', rough=.85); mat('Flag', tex='Deco', rough=.8)
mat('Void', tex='Deco', rough=.9); MAT['Void'].use_backface_culling = True      # 공포 사이의 그늘: 밖에서만 보이고 안에서는 바깥이 비친다

class Geo:
    """재질별로 정점과 면을 모은다. smooth 인 조각은 둥글게 음영 처리한다."""
    def __init__(s): s.b = {}
    def add(s, m, v, f, uv=None, smooth=False, tf=None):
        v = np.asarray(v, float)
        if tf is not None: v = v @ np.array(tf.to_3x3()).T + np.array(tf.translation)
        b = s.b.setdefault(m, dict(v=[], f=[], uv=[], sm=[], n=0)); k = b['n']; b['v'].append(v); b['n'] += len(v)
        t = MAT[m]['tile'] if MAT[m]['tile'][0] else None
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
    def under(s, p, q, w, uv):      # 막대 밑면의 그림
        p, q = Vector(p), Vector(q); a = (q-p).normalized().cross(Vector((0, 0, 1))).normalized()*w/2; k = uvr(uv); s.add('Deco', [p+a, p-a, q-a, q+a], [[1, 0, 3, 2]], [[k[0], k[3], k[2], k[1]]])
    def mesh(s, name):
        me = bpy.data.meshes.new(name); V = []; F = []; UV = []; SM = []; MI = []; k = 0
        for i, (m, b) in enumerate(s.b.items()): me.materials.append(MAT[m]); V += b['v']; F += [[a+k for a in q] for q in b['f']]; UV += b['uv']; SM += b['sm']; MI += [i]*len(b['f']); k += b['n']
        me.from_pydata(np.concatenate(V).tolist(), [], F); me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', SM); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(UV, np.float32).ravel()); me.update(); return me
def place(me, loc=(0, 0, 0), rz=0., sc=(1, 1, 1), c=GATE, name=None): o = bpy.data.objects.new(name or me.name, me); o.location = loc; o.rotation_euler.z = rz; o.scale = sc if hasattr(sc, '__len__') else (sc,)*3; c.objects.link(o); return o
def quarter(me, loc=(0, 0, 0)):
    for sx in (1, -1):
        for sy in (1, -1): place(me, loc, 0, (sx, sy, 1))
def tris(objs): return sum(len(p.vertices)-2 for o in objs if o.type == 'MESH' for p in o.data.polygons)

# ───────────────────────────── 3. 기와지붕 (4분의 1만 만들어 거울처럼 네 번 놓는다)
class Roof:
    """kind: hip(우진각, 위층) / skirt(아래층). X,Y: 처마 가운데까지, cx,cy: 추녀 끝이 더 나간 길이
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
    def side0(s, y): return s.hipx(y) if s.kind == 'hip' or y > s.yi else s.xf
    def G(s, x, y, x0=None):
        x0 = s.side0(y); h = s.F(max(s.hipx(max(y, 0 if s.kind == 'hip' else s.yi)), 0), max(y, s.yi) if s.kind != 'hip' else y) if s.kind != 'hip' or y > 1e-6 else s.zr+s.sag; t = (x-x0)/(s.ex(y)-x0); return h+(s.zs(y)-h)*s.p(t)
    def front0(s, x):
        y0 = s.yi if s.kind == 'skirt' else 0
        if x <= s.xi: return y0
        return s.hipy(x)
def tilerow(g, pts, across, w):
    """기와 한 줄: 수키와 둥근 등과 양옆 암키와 바닥. 끝에는 막새"""
    r = .095 if w < .36 else .13; prof = [(-w/2, -.02), (-r, .01), (-r*.72, .085), (r*.72, .085), (r, .01), (w/2, -.02)]
    P = np.asarray(pts, float); A = np.array(across, float); n = len(P); m = len(prof); v = (P[:, None, :]+np.array([a for a, _ in prof])[None, :, None]*A+np.array([[0, 0, b] for _, b in prof])[None]).reshape(-1, 3)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])/1.3; f = [[i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j] for i in range(n-1) for j in range(m-1)]
    uv = [[(j/m, -L[i]), ((j+1)/m, -L[i]), ((j+1)/m, -L[i+1]), (j/m, -L[i+1])] for i in range(n-1) for j in range(m-1)]; g.add('Tile', v, f, uv, True)
    e = P[-1]; d = P[-1]-P[-2]; d[2] = 0; d /= np.linalg.norm(d); e = e+d*.015; z = np.array([0, 0, 1.])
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
def build_roof(g, R, zp, xp, yp, japs=7, inn=1.):
    """zp: 도리 높이, xp/yp: 도리 위치(기둥에서 출목만큼 나간 곳), inn: 도리에서 벽 선까지"""
    s = R.step; nseg = lambda L: max(2, ceil(L/.8))
    for i in range(int(R.XK/s)):      # 앞 지붕면
        x = (i+.5)*s; y0 = R.front0(x); y1 = R.ey(x)
        if y1-y0 > .15: tilerow(g, [(x, y, R.F(x, y)) for y in np.linspace(y0, y1, nseg(y1-y0)+1)], (-1, 0, 0), s)
    for j in range(int(R.YK/s)):      # 옆 지붕면
        y = (j+.5)*s; x0 = R.side0(y); x1 = R.ex(y)
        if x1-x0 > .15: tilerow(g, [(x, y, R.G(x, y)) for x in np.linspace(x0, x1, nseg(x1-x0)+1)], (0, 1, 0), s)
    # 처마 밑: 개판, 서까래(둥근), 부연(네모). 모서리는 부챗살로 모은다
    def side(L, Lk, eave, zf, pl, T, hk):
        """L: 도리 모서리 위치, Lk: 추녀 끝, eave(u): 처마가 나간 거리, T: 좌표 변환"""
        fan = max(0., L-2.6); us = [(i+.5)*s for i in range(int(Lk/s))]; prev = None
        def inner(u): return u if u <= fan else fan+(L-fan)*(u-fan)/(Lk-fan)
        def pts(u): a = inner(u); E = Vector((u, eave(u)-.12, zf(u)-.20)); I = Vector((a, pl, zp+.12)); M = I.lerp(E, .60); M.z -= .10; return I, M, E
        for u in [0]+[(i+1)*s*2 for i in range(int(Lk/s/2))]+[Lk]:
            q = pts(min(u, Lk))
            if prev:      # 서까래 사이는 흰 흙(앙토), 부연 사이는 녹색 널, 그 끝에 평고대 두 줄
                O = lambda a, dy, dz: a+Vector((0, dy, dz)); strip = lambda c, k, dy, z0, z1: g.solid(c, [T(O(prev[k], dy, z0)), T(O(q[k], dy, z0)), T(O(q[k], dy, z1)), T(O(prev[k], dy, z1))], [[0, 1, 2, 3]])
                for a, b, c in ((0, 1, 'cream'), (1, 2, 'noerok')): g.solid(c, [T(prev[a]), T(q[a]), T(q[b]), T(prev[b])], [[0, 1, 2, 3]])
                strip('leaf', 2, .05, -.05, .02); strip('brown', 2, .055, .02, .15); strip('leaf', 1, .30, -.10, -.01); strip('verm', 1, .305, -.045, -.02)
            prev = q
        for u in us:
            I, M, E = pts(u); D0 = (M-I); e = I+D0*1.12-Vector((0, 0, .085)); b = M+(E-M)*(-.25)
            g.tube('Deco', [T(I-Vector((0, 0, .085))), T(e)], .078, 8, uv='rafter', cap='ends'); fb = [Vector(T(b-Vector((0, 0, .012)))), Vector(T(E-Vector((0, .02, .012))))]; g.bar('Deco', *fb, .10, .115, uv='flys', cap='flyend', skip_top=True); w = Vector((0, 0, -.1165)); g.under(fb[0]+w, fb[1]+w, .10, 'fly')
        g.solid('cream', [T(Vector((0, pl-inn, zp+.10))), T(Vector((L-inn, pl-inn, zp+.10))), T(Vector((L, pl, zp+.10))), T(Vector((0, pl, zp+.10)))], [[0, 1, 2, 3]])
        g.tube('Deco', [T(Vector((0, pl, zp-.06))), T(Vector((L+.25, pl, zp-.06)))], .15, 8, 'noerok')      # 도리
    side(xp, R.XK, R.ey, R.zf, yp, lambda p: (p[0], p[1], p[2]), 0); side(yp, R.YK, R.ex, R.zs, xp, lambda p: (p[1], p[0], p[2]), 0)
    K = Vector((R.XK, R.YK, R.ze+R.lift)); A = Vector((xp-.5, yp-.5, zp+.05)); B = A.lerp(K, .62)-Vector((0, 0, .28)); d = (K-A); d.z = 0; d.normalize()
    g.bar('Deco', A, B, .26, .36, 'verm'); g.bar('Deco', A.lerp(K, .5)-Vector((0, 0, .06)), K-d*.12-Vector((0, 0, .16)), .22, .30, 'noerok')      # 추녀와 사래
    silhouette(g, TOSU, K-d*.02-Vector((0, 0, .32)), d, .22, 'tile')
    # 추녀마루
    I = (R.xf, R.yi if R.kind != 'hip' else 0); n = 14; P = [Vector((I[0]+(R.XK-I[0])*t, I[1]+(R.YK-I[1])*t, 0)) for t in np.linspace(.03 if R.kind != 'hip' else .06, .965, n)]
    for p in P: p.z = R.F(p.x, p.y)+.05
    w, h = .36, .50; ridge(g, P, w, h, base=.25); L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1]+(b-a).length)
    def at(q): q = L[-1]-q; i = max(0, min(n-2, int(np.searchsorted(L, q))-1)); return P[i].lerp(P[i+1], (q-L[i])/(L[i+1]-L[i]))+Vector((0, 0, h+.15))
    for i in range(japs): japsang(g, at(.22+i*.46), d, i)
    if japs: silhouette(g, YONGDU, at(.50+japs*.46), d, .26, 'tile', sc=1.05)
    if R.kind == 'skirt':      # 위층 벽을 두르는 마루
        g.box('Plaster', (0, R.yi-.12, R.zr-.15), (R.xi+.12, R.yi+.12, R.zr-.01)); g.box('Plaster', (R.xi-.12, 0, R.zr-.15), (R.xi+.12, R.yi-.12, R.zr-.01))
        for L, at in ((R.xi+.14, lambda u, o, z: (u, R.yi+o, z)), (R.yi+.14, lambda u, o, z: (R.xi+o, u, z))):      # 그 위에 암키와를 두 겹 엇갈려 얹고 수키와로 덮는다
            n = round(L/.30); s = L/n
            for i in range(n):
                for k, w in ((0, .155), (1, .135)):
                    a, b = max(0, (i+.5*k-.5)*s+.006), min(L, (i+.5*k+.5)*s-.006); p, q = at(a, -w, R.zr-.01+k*.034), at(b, w, R.zr+.022+k*.034); g.box('Deco', tuple(map(min, p, q)), tuple(map(max, p, q)), 'tile')
                for a, b, r in ((i*s, (i+1)*s-.045, .082), ((i+1)*s-.045, (i+1)*s, .094)):
                    A = [at(u, r*cos(t/6*pi), R.zr+.052+r*.95*sin(t/6*pi)) for u in (a, b) for t in range(7)]; F = [[j, j+1, j+8, j+7] for j in range(6)]+[[6, 5, 4, 3, 2, 1, 0], [7, 8, 9, 10, 11, 12, 13]]; g.solid('tile', A, F if at(0, 1, 0)[1] == R.yi+1 else [f[::-1] for f in F])
    else:
        X = [Vector((x, 0, R.zr+R.sag*(x/R.xi)**2+.05)) for x in np.linspace(0, R.xi+.05, 9)]; hr = .66; ridge(g, X, .42, hr, base=.3); silhouette(g, CHWIDU, X[-1]+Vector((-.12, 0, hr-.50)), (1, 0, 0), .34, 'tile', sc=.88)

# ───────────────────────────── 4. 공포, 창방, 기둥
ST = .345      # 한 출목
def bracket(n, th, s=ST):
    """다포 한 벌. n: 바깥 출목 수. +y가 바깥, 원점은 평방 위. 쇠서는 끝이 아래로 처진 수서형"""
    g = Geo(); g.add('Deco', [(-.19, -.19, 0), (.19, -.19, 0), (.19, .19, 0), (-.19, .19, 0), (-.25, -.25, .22), (.25, -.25, .22), (.25, .25, .22), (-.25, .25, .22)], [[0, 3, 2, 1], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], uvc('noerok'))
    def arm(y, z, L):      # 첨차: 밑이 둥글게 말려 올라간 가로 부재와 그 위의 소로
        w, h = .11, th*.64; c = [(L/2-.17*(1-sin(a)), h*.62*(1-cos(a))) for a in np.linspace(0, pi/2, 5)]; p = [(-L/2, h)]+[(-x, q) for x, q in c[::-1]]+c+[(L/2, h)]; N = len(p); v = [(x, y+t, z+q) for t in (w/2, -w/2) for x, q in p]; k = uvr('arm'); U = lambda x, q: (k[0][0]+(k[1][0]-k[0][0])*(x/L+.5), k[0][1]+(k[2][1]-k[0][1])*q/h)
        g.add('Deco', v, [list(range(N))], [[U(*q) for q in p]]); g.solid('leaf', v, [[i, i+N, i+1+N, i+1] for i in range(N-1)])
        for x in (-L/2+.09, 0, L/2-.09): g.add('Deco', [(x+a, y+b, z+c) for a, b, c in ((-.06, .06, h), (.06, .06, h), (.085, .085, h+.05), (.085, .085, z*0+th), (-.085, .085, th), (-.085, .085, h+.05), (-.06, -.06, h), (.06, -.06, h), (.085, -.085, h+.05), (.085, -.085, th), (-.085, -.085, th), (-.085, -.085, h+.05))], [[0, 1, 2, 5], [5, 2, 3, 4], [1, 7, 8, 2], [2, 8, 9, 3], [6, 0, 5, 11], [11, 5, 4, 10], [0, 6, 7, 1]], uvc('leaf'))
    for j in range(n+2):      # 살미: 앞으로 내민 부재. 앞 모서리는 흰 테를 두른 주홍 띠
        z = .18+j*th; o = s*min(j+1, n); top = j == n+1; h = th*.68
        prof = [(-.1, 0), (o, 0), (o+.10, -.02), (o+.27, -.12), (o+.38, -.13), (o+.36, -.04), (o+.24, .06), (o+.13, h*.8), (o+.05, h), (-.1, h)] if j < n else [(-.1, 0), (o+.06, 0), (o+.20, .03), (o+.27, .12), (o+.20, h), (-.1, h)]
        silhouette(g, prof, (0, 0, z), (0, 1, 0), .13, 'white', side='noerok'); k = uvr('tongue')
        for a, b in zip(prof[1:], prof[2:-1]):
            d = Vector((0, b[0]-a[0], b[1]-a[1])); q = Vector((0, d.z, -d.y)).normalized()*.004; A, B = Vector((0, a[0], z+a[1]))+q, Vector((0, b[0], z+b[1]))+q; e = Vector((.042, 0, 0)); g.solid('verm', [A-e, A+e, B+e, B-e], [[0, 1, 2, 3]])
        for t in (.067, -.067): g.quad('Deco', [(t, -.1, z+.015), (t, o, z+.015), (t, o, z+h-.015), (t, -.1, z+h-.015)], k)
        if not top:
            for q in range(0, min(j, n)+1): arm(s*q, z, .80 if q == j else 1.06)
    return g.mesh(f'Bracket{n}')
def beamhead(n, th, s=ST):      # 기둥 위: 도리를 받치는 보머리와 운공. 앞면에 녹색 넝쿨을 그린 두툼한 판
    g = Geo(); z = .18+(n-.15)*th; H = th*2+.10; o = s*n+.42; p = [(-.13, z), (.13, z), (.19, z+.12), (.19, z+H-.10), (.23, z+H-.04), (.18, z+H), (-.18, z+H), (-.23, z+H-.04), (-.19, z+H-.10), (-.19, z+.12)]; N = len(p); k = uvr('head'); U = lambda x, q: (k[0][0]+(k[1][0]-k[0][0])*(x/.46+.5), k[0][1]+(k[2][1]-k[0][1])*(q-z)/H)
    g.add('Deco', [(x, o+.05*(1-((q-z)/H*2-1)**2), q) for x, q in p], [list(range(N))], [[U(*q) for q in p]]); g.solid('noerok', [(x, y, q) for y in (o, 0) for x, q in p], [[i, i+N, (i+1) % N+N, (i+1) % N] for i in range(N)]); return g.mesh(f'BeamHead{n}')
def edge_bays(cols):      # 양수 기둥 위치 -> 4분의 1에 들어가는 칸 [(a,b,반쪽인가)]
    c = sorted(cols); b = [] if c[0] < .01 else [(0, c[0], True)]; return b+[(p, q, False) for p, q in zip(c, c[1:])]
def bracket_u(cols, sp=1.36):
    c = sorted(set([-q for q in cols]+list(cols))); u = []
    for a, b in zip(c, c[1:]): k = max(1, round((b-a)/sp)); u += [a+(b-a)*i/k for i in range(k)]
    return u+[c[-1]]
def faces(xs, ys): return (((lambda u, o, z: (u, ys[-1]+o, z)), xs), ((lambda u, o, z: (xs[-1]+o, u, z)), ys))
def band(g, xs, ys, z0, h1, h2, n, th, d=.13):
    """창방(h1), 평방(h2), 그 위 공포 사이의 어두운 틈, 출목마다 가로지르는 장여와 맨 바깥 도리 밑 장여. z0: 창방 아래"""
    zz = z0+h1+h2; H = .18+(n+2)*th
    for out, (T, cols) in zip((-1, 1), faces(xs, ys)):
        for a, b, half in edge_bays(cols):
            u0 = .5 if half else 0; S = '' if half or b-a > 5 else 'S'
            for z, h, dd, m in ((z0, h1, d, 'beam'+S), (z0+h1, h2, d+.08, 'beam2'+S)):
                g.quad('Deco', [T(a, dd, z), T(b, dd, z), T(b, dd, z+h), T(a, dd, z+h)], uvr(m, u0, 0, 1, 1)); e = dd if b == cols[-1] else 0; g.solid('noerok', [T(a, -d, z), T(b+e, -d, z), T(b+e, dd, z), T(a, dd, z)], [[0, 1, 2, 3]])
                f = -dd-.002; g.quad('Inner', [T(a, f, z), T(b, f, z), T(b, f, z+h), T(a, f, z+h)], uvr('gbeam2' if h == h1 else 'dori', u0, 0, 1, 1))      # 안쪽 면
            g.solid('noerok', [T(a, -d, z0+h1), T(b, -d, z0+h1), T(b, -d-.08, z0+h1), T(a, -d-.08, z0+h1)], [[0, 1, 2, 3]]); g.solid('noerok', [T(a, -d-.08, zz), T(b, -d-.08, zz), T(b, d, zz), T(a, d, zz)], [[0, 1, 2, 3]])
            g.solid('dark', [T(a, d+.08, zz), T(b+(d+.08 if b == cols[-1] else 0), d+.08, zz), T(b, -.1, zz), T(a, -.1, zz)], [[0, 1, 2, 3]])
            w = b-a; m = max(1, round(w/1.3)); [g.quad('Void', [T(a+w*i/m, -.02, zz), T(a+w*(i+1)/m, -.02, zz), T(a+w*(i+1)/m, -.02, zz+H+.5), T(a+w*i/m, -.02, zz+H+.5)][::out], uvr('void')[::out]) for i in range(m)]
            o = ST*n; z = zz+H-.40; e = o if b == cols[-1] else 0; g.quad('Deco', [T(a, o+.07, z), T(b+e*.0, o+.07, z), T(b, o+.07, z+.34), T(a, o+.07, z+.34)], uvr('beam2'+S, u0, 0, 1, 1)); g.solid('noerok', [T(a, o-.07, z), T(b, o-.07, z), T(b, o+.07, z), T(a, o+.07, z)], [[0, 1, 2, 3]])
            if e: g.solid('noerok', [T(b, o+.07, z), T(b+o+.2, o+.07, z), T(b+o+.2, o+.07, z+.34), T(b, o+.07, z+.34)], [[0, 1, 2, 3]])
        L = cols[-1]
        for j in range(1, n+1):      # 출목 장여: 밑에 주홍 줄
            o, z = ST*(j-1), zz+.18+(j+.98)*th
            g.solid('leaf', [T(0, o+.055, z), T(L+o, o+.055, z), T(L+o, o+.055, z+.10), T(0, o+.055, z+.10)], [[0, 1, 2, 3]]); g.solid('verm', [T(0, o+.057, z), T(L+o, o+.057, z), T(L+o, o+.057, z+.032), T(0, o+.057, z+.032)], [[0, 1, 2, 3]]); g.solid('noerok', [T(0, o-.055, z), T(L+o, o-.055, z), T(L+o, o+.055, z), T(0, o+.055, z)], [[0, 1, 2, 3]])
def set_brackets(me, head, xs, ys, z):
    X, Y = xs[-1], ys[-1]
    def run(cols, f):
        for u in bracket_u(cols):
            if abs(abs(u)-cols[-1]) > .01: f(me, u); [f(head, u) for c in cols if abs(abs(u)-c) < .01]
    run(xs, lambda m, u: (place(m, (u, Y, z), 0), place(m, (u, -Y, z), pi))); run(ys, lambda m, u: (place(m, (X, u, z), -pi/2), place(m, (-X, u, z), pi/2)))
    for sx in (1, -1):
        for sy in (1, -1): place(me, (sx*X, sy*Y, z), atan2(-sx, sy), (1, 1.36, 1)); place(me, (sx*X, sy*Y, z), 0 if sy > 0 else pi); place(me, (sx*X, sy*Y, z), -sx*pi/2)
def column(g, x, y, z0, z1, r, base=True, seg=18):
    g.lathe('Deco', [(r, z0), (r*.99, (z0+z1)/2), (r*.90, z1)], seg, (x, y), 'red')
    if base: g.lathe('Granite', [(r*1.7, z0-.10), (r*1.6, z0+.04), (r*1.2, z0+.13), (r*.5, z0+.13)], seg, (x, y))

# ───────────────────────────── 5. 문루: 아래층 정면 5칸 22.48m x 측면 2칸 7.73m, 위층 21.01 x 6.26m
ZT, ZP = 7.45, 8.70      # 석축 윗면, 여장 윗면
XS, YS, XU, YU = [3.5115, 7.3755, 11.2395], [0, 3.864], [3.5115, 7.3755, 10.5035], [0, 3.128]
def pavilion():
    g = Geo(); z = 9.0; b = z+.48+.22; B2, B3 = bracket(2, .37), bracket(3, .305); H2, H3 = beamhead(2, .37), beamhead(3, .305)
    for x, y in [(x, YS[-1]) for x in XS]+[(XS[-1], 0)]: column(g, x, y, ZT+.12, z+.48, .27)
    for x in XS[:2]: column(g, x, 0, ZT+.12, 16.2, .29)      # 두 층을 꿰는 심고주
    band(g, XS, YS, z, .48, .22, 2, .37)
    build_roof(g, Roof('skirt', 14.55, 7.25, .95, .95, 11.35, 1.35, zr=12.86, xi=10.86, yi=3.48, step=.33), b+2.23, XS[-1]+ST*2, YS[-1]+ST*2, 7, ST*2)
    z = 13.56; c = z+.42+.20
    for x, y in [(x, YU[-1]) for x in XU]+[(XU[-1], 0)]: column(g, x, y, 12.4, z+.42, .25, False)
    band(g, XU, YU, z, .42, .20, 3, .305)
    build_roof(g, Roof('hip', 14.05, 6.55, .95, .95, 15.62, 1.50, zr=19.05, xi=8.3, sag=.32, step=.33), c+1.98, XU[-1]+ST*3, YU[-1]+ST*3, 9, ST*3)
    quarter(g.mesh('Pavilion')); set_brackets(B2, H2, XS, YS, b); set_brackets(B3, H3, XU, YU, c)
    t = Geo()      # 위층 창의 문틀. 태극을 그린 널문은 inside.py가 한 짝씩 만든다
    for rz, cols, o in ((0, XU, YU[-1]), (pi, XU, YU[-1]), (pi/2, YU, XU[-1]), (-pi/2, YU, XU[-1])):
        M = Matrix.Rotation(rz, 4, 'Z'); c = sorted(set([-q for q in cols]+list(cols)))
        for a, b in zip(c, c[1:]):
            a, b = a+.24, b-.24; n = {True: 8, False: 4}[b-a > 5] if b-a > 2.8 else 3; w = (b-a)/n
            for i in range(n+1): t.box('Deco', (a+w*i-.045, -o-.08, 12.9), (a+w*i+.045, -o+.07, 13.56), 'red', M, skip='-z +z')
            for q in (12.88, 13.49): t.box('Deco', (a, -o-.10, q), (b, -o+.10, q+.07), 'red', M)
    place(t.mesh('WindowFrames')); sign()
def sign():
    """현판: 세로로 쓴 崇禮門. 녹색 넝쿨 테두리, 아래 두 귀는 발처럼 내려온다. 앞이 -y"""
    g = Geo(); W, H, f = .84, 1.92, .17; g.box('Deco', (-W/2, 0, -H/2), (W/2, .07, H/2), 'char'); g.quad('Deco', [(-W/2, -.004, -H/2), (W/2, -.004, -H/2), (W/2, -.004, H/2), (-W/2, -.004, H/2)], uvr('sign'))
    def bar(p, n):      # p: 안쪽 두 점, 바깥 두 점. 바깥이 앞으로 벌어진 테
        a, b, c, d = [Vector(q) for q in p]; g.quad('Deco', [a, b, c, d], uvr('vine')); g.solid('verm', [a, b, b+Vector((0, .07, 0)), a+Vector((0, .07, 0))], [[0, 1, 2, 3]]); k = Vector((0, .05, 0)); g.solid('noerok', [d+k, c+k, b+k, a+k], [[0, 1, 2, 3]]); g.solid('ochre', [d, c, c+k, d+k], [[0, 1, 2, 3]])
        e = (d-a)*.13; y = Vector((0, -.004, 0)); g.solid('ochre', [d-e+y, c-e+y, c+y, d+y], [[0, 1, 2, 3]])
    x, z, o = W/2, H/2, -.10
    bar([(-x, 0, z), (x, 0, z), (x+f*1.7, o, z+f), (-x-f*1.7, o, z+f)], 0); bar([(x, 0, -z), (-x, 0, -z), (-x-f*.6, o, -z-f), (x+f*.6, o, -z-f)], 0)
    bar([(-x, 0, -z), (-x, 0, z), (-x-f, o, z+f*.6), (-x-f, o, -z-f*1.7)], 0); bar([(x, 0, z), (x, 0, -z), (x+f, o, -z-f*1.7), (x+f, o, z+f*.6)], 0)
    for s in (1, -1): g.box('Iron', (s*.3-.02, .05, z-.1), (s*.3+.02, .9, z-.06))
    q = place(g.mesh('Signboard'), (0, -YU[-1]-1.62, 14.72)); q.rotation_euler.x = .24
# ───────────────────────────── 6. 돌쌓기: 돌 하나하나를 모서리를 접은 판으로 놓는다
RG = np.random.default_rng(17)
def tone(new, wall=False):
    """돌 색 번호. 석축에 갈아 끼운 돌과 성벽(wall)에 섞인 옛 돌은 가운데 색으로 두어 바둑판처럼 튀지 않게 한다"""
    n = RG.random() < new; return int(RG.integers(NNEW, 64) if n and (wall or new > .9) else RG.integers(NOLD, NMID) if n or wall else RG.integers(0, NOLD))
def blk(g, P, n, t, bev=.02, up=0.):
    """P: 겉에서 보아 반시계로 돈 네 점, n: 겉 방향, t: 돌 색 번호"""
    P = [Vector(p) for p in P]; n = Vector(n); up += RG.random()*.018; k = len(P); q = []
    for i, p in enumerate(P): a, b = (P[(i+1) % k]-p), (P[i-1]-p); q.append(p+a.normalized()*min(bev, a.length*.3)+b.normalized()*min(bev, b.length*.3)+n*up)
    o = [p-n*.03 for p in P]; e1 = (P[1]-P[0]).normalized(); e2 = n.cross(e1); s = 1/(8*1.75); cx, cy = (t % 8)/8+.006, 1-(t//8+1)/8+.006
    us, vs = [(p-P[0]).dot(e1)*s for p in P], [(p-P[0]).dot(e2)*s for p in P]; W, H = max(us)-min(us), max(vs)-min(vs); ku, kv = min(1, .113/max(W, 1e-6)), min(1, .113/max(H, 1e-6)); ou, ov = RG.random()*(.113-W*ku), RG.random()*(.113-H*kv)
    Q = [(cx+ou+(a-min(us))*ku, cy+ov+(b-min(vs))*kv) for a, b in zip(us, vs)]
    j = NMID+(t >= NNEW); J = ((j % 8+.5)/8, 1-(j//8+.5)/8); g.add('Blocks', q+o, [list(range(k))]+[[i, i+k, (i+1) % k+k, (i+1) % k] for i in range(k)], [Q]+[[J]*4]*k)      # 접은 모서리는 이음매 그늘 색
def courses(g, T, n, zs, spans, wide=(.75, 1.65), new=lambda x, z: .15, up=0., wall=False):
    """가로줄을 맞춘 돌쌓기. T(x,z): 벽면 위의 점, spans(z0,z1): [(왼쪽 아래, 왼쪽 위, 오른쪽 아래, 오른쪽 위)]"""
    for z0, z1 in zip(zs, zs[1:]):
        for a0, a1, b0, b1 in spans(z0, z1):
            L = max(b0, b1)-min(a0, a1)
            if L < .12: continue
            lo, hi = max(a0, a1), min(b0, b1); m = max(1, round(max(0, hi-lo)/(wide[0]+(wide[1]-wide[0])*RG.random()*.6+.15))); w = RG.uniform(wide[0], wide[1], m); c = (lo+(hi-lo)*np.cumsum(w)/w.sum())[:-1]      # 이음은 늘 곧게 서고, 비스듬한 곳은 끝 돌만 깎는다
            for (x0, x3), (x1, x2) in zip([(a0, a1)]+[(x, x) for x in c], [(x, x) for x in c]+[(b0, b1)]): blk(g, [T(x0, z0), T(x1, z0), T(x2, z1), T(x3, z1)], n, tone(new((x0+x1)/2, (z0+z1)/2), wall), up=up)
def slab(g, a, b, t=None, tf=None, skip=''):      # 한 덩어리 돌
    c = tone(.8, True) if t is None else t; g.box('Blocks', a, b, None, tf, skip); u = g.b['Blocks']; k = (6-len(skip.split()))*4; cx, cy = (c % 8)/8, 1-(c//8+1)/8; u['uv'] = u['uv'][:-k]+[(cx+.006+x*.113, cy+.006+y*.113) for _ in range(k//4) for x, y in ((0, 0), (1, 0), (1, .5), (0, .5))]
AF, AR = (2.522, 4.80), (2.788, 5.48)      # 홍예 (반너비, 보이는 높이): 바깥(남서)쪽, 안(북동)쪽
YF, YR, HW = -6.3, 6.3, 14.05; YA, YB = -3.1, 2.3      # 석축의 앞뒤, 반너비, 앞 홍예의 끝과 뒤 홍예의 시작
def arch(a, H, n=15): return [(-a, 0.), (-a, (H-a)*.5)]+[(-a*cos(t), H-a+a*sin(t)) for t in np.linspace(0, pi, n+1)]+[(a, (H-a)*.5), (a, 0.)]
def vault(g, A, y0, y1, face, m):
    """홍예: 안쪽 면의 돌과 앞면에 드러난 홍예석. face: 드러난 면의 방향(-1 앞, 1 뒤)"""
    a, H = A; P = arch(a, H); c = Vector((0, 0, H-a)); ys = np.linspace(y0, y1, m+1)
    for i, (p, q) in enumerate(zip(P, P[1:])):
        o = RG.random()*.25; mid = Vector(((p[0]+q[0])/2, 0, (p[1]+q[1])/2)); nn = (c-mid).normalized() if mid.z > c.z else Vector((-mid.x, 0, 0)).normalized()
        yy = [y0]+[min(y1, max(y0, y+(o if 0 < j < m else 0))) for j, y in enumerate(ys)][1:-1]+[y1]
        for u, v in zip(yy, yy[1:]): blk(g, [(p[0], u, p[1]), (q[0], u, q[1]), (q[0], v, q[1]), (p[0], v, p[1])][::1], nn, tone(.12))
        R = a+.76; f = lambda t: (t[0]*R/a, (t[1]-c.z)*R/a+c.z) if t[1] >= c.z-1e-6 else (R*(1 if t[0] > 0 else -1), t[1]); y = y0 if face < 0 else y1; r, s = f(p), f(q)
        quad = [(p[0], y, p[1]), (r[0], y, r[1]), (s[0], y, s[1]), (q[0], y, q[1])]; quad = quad if face < 0 else quad[::-1]; blk(g, quad, (0, face, 0), tone(.12), up=.05)
def hole(A, z0, z1):      # 홍예석 바깥 둘레가 그 줄에서 차지하는 반너비
    R, c = A[0]+.76, A[1]-A[0]; f = lambda z: R if z <= c else sqrt(max(0, R*R-(z-c)**2)); return f(z0), f(z1)
WING = lambda z: HW+max(0, (ZT-.1-max(z, .45))*1.55)      # 뒤쪽 석축이 계단을 따라 비스듬히 내려오는 끝
def podium():
    g = Geo(); top = AF[1]+.76; zf = list(np.linspace(0, top, 13))+list(np.linspace(top, ZT-.30, 4))[1:]+[ZT]; new = lambda x, z: .10+.62*min(1, max(0, (abs(x)-10.6)/2.8))+.10*(z < 4)
    def spans(z0, z1):
        if z0 >= top-.01: return [(-HW, -HW, HW, HW)]
        a, b = hole(AF, z0, z1); return [(-HW, -HW, -a, -b), (a, b, HW, HW)]
    courses(g, lambda x, z: Vector((x, YF+.012*z, z)), (0, -1, 0), zf, spans, new=new)
    top2 = AR[1]+.76; zr = list(np.linspace(0, top2, 14))+list(np.linspace(top2, ZT-.30, 3))[1:]+[ZT]
    def rear(z0, z1):
        A, B = WING(z0), WING(z1)
        if z0 >= top2-.01: return [(-A, -B, A, B)]
        a, b = hole(AR, z0, z1); return [(-A, -B, -a, -b), (a, b, A, B)]
    courses(g, lambda x, z: Vector((-x, YR-.012*z, z)), (0, 1, 0), zr, rear, new=lambda x, z: .06)
    vault(g, AF, YF, YA, -1, 3); vault(g, AR, YB, YR, 1, 4)
    for s in (1, -1):      # 홍예 사이 벽, 홍예 안쪽에 드러난 면
        courses(g, lambda u, z: Vector((s*3.02, s*u, z)), (-s, 0, 0), np.linspace(0, 6.02, 12), lambda a, b: [(min(s*YA, s*YB),)*2+(max(s*YA, s*YB),)*2], new=lambda x, z: .1)
    for y, A, n in ((YA, AF, 1), (YB, AR, -1)):
        P = [p for p in arch(*A) if p[1] >= 0]; m = len(P)
        for i in range(m-1): x0, z0, x1, z1 = *P[i], *P[i+1]; g.add('Granite', [(x0, y, z0), (x1, y, z1), (x1*1.0 if abs(x1) >= A[0]-.01 else x1, y, 6.1), (x0, y, 6.1)], [[0, 1, 2, 3]]) if abs(x1-x0) > 1e-4 else None
        for s in (1, -1): g.add('Granite', [(s*A[0], y, 0), (s*3.05, y, 0), (s*3.05, y, 6.1), (s*A[0], y, 6.1)], [[0, 1, 2, 3]])
    # 가운데 칸 천장: 용을 그린 널. 성 밖으로 나가는 사람이 바로 보게 놓는다
    y0, y1 = YA+.5, YB; g.add('Ceiling', [(-3.05, y0, 6.0), (3.05, y0, 6.0), (3.05, y1, 6.0), (-3.05, y1, 6.0)], [[0, 1, 2, 3]], [[(1, 0), (0, 0), (0, 1), (1, 1)]]); g.box('Deco', (-3.05, YA, 5.55), (3.05, y0, 6.02), 'red')
    for s in (1, -1):      # 안쪽 벽에 붙여 열어 둔 문짝. 쇠비늘을 입혔다
        x = s*2.52; a, b = sorted((x, x+s*.17)); g.box('Deco', (a, YA+.62, .08), (b, YA+3.2, 5.5), 'iron'); xx = x-s*.012; g.quad('Deco', [(xx, YA+.62, .08), (xx, YA+3.2, .08), (xx, YA+3.2, 5.5), (xx, YA+.62, 5.5)], uvr('gate')); g.lathe('Granite', [(.24, 0), (.24, .10), (.02, .12)], 12, (x+s*.1, YA+.7))
        for z in (.6, 2.8, 5.1): g.box('Iron', (min(xx, xx-s*.03), YA+.62, z-.07), (max(xx, xx-s*.03), YA+2.4, z+.07))
    [slab(g, (-2.75+j*1.1+.012, y+.012, -.1), (-1.65+j*1.1-.012, y+1.05, .025), int(RG.integers(0, NOLD)), skip='-z') for y in np.arange(-9, 9, 1.07) for j in range(5)]      # 바닥 돌
    g.box('Granite', (-HW+.5, YF+.4, ZT-.1), (HW-.5, YR-.4, ZT+.02), skip='-z')
    # 여장: 회색 전돌과 흰 줄눈, 양 끝은 한 단 높다. 옆면 가운데에 협문
    def wall(a, b, z0=ZT, z1=ZP):
        x0, y0, x1, y1 = min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]); g.box('Brick', (x0, y0, z0), (x1, y1, z1), skip='-z'); g.box('Deco', (x0-.05, y0-.05, z1), (x1+.05, y1+.05, z1+.07), 'char')
    for s in (1, -1):
        o = s*(YR-.12); wall((-HW+.72, o), (HW-.72, o-s*.48))
        for t in (1, -1):
            wall((t*(HW-.02), o+s*.02), (t*(HW-.74), o-s*.72), z1=ZP+.42); xo = t*(HW-.06); wall((xo, o-s*.70), (xo-t*.48, DY+s*.86))
        for x in (-11.8, -3.9, 3.9, 11.8): ball(g, (x, s*(YR+.36), ZT-.30), (.20, .24, .19)); g.box('Granite', (x-.13, min(s*(YR-.2), s*(YR+.4)), ZT-.42), (x+.13, max(s*(YR-.2), s*(YR+.4)), ZT-.20))      # 석루조
    for t in (1, -1):
        x = t*(HW-.30)
        if t < 0: g.box('Deco', (x-.06, DY-.8, ZT), (x+.06, DY+.8, ZT+1.72), 'red')
        else:      # 사람이 드나드는 동쪽 협문은 두 짝을 안으로 열어 둔다
            for u in (-1, 1): M = Matrix.Translation((x-.02, DY+u*.74, ZT)) @ Matrix.Rotation(u*-1.48, 4, 'Z'); a, b = sorted((0, -u*.73)); g.box('Deco', (-.03, a, .04), (.03, b, 1.70), 'red', M); [g.box('Deco', (-.06, a+.04, q), (-.03, b-.04, q+.08), 'red', M) for q in (.35, 1.25)]
        for y in (DY-.86, DY+.86): g.box('Deco', (x-.14, y-.11, ZT), (x+.14, y+.11, ZT+1.9), 'red')
        g.box('Deco', (x-.14, DY-.95, ZT+1.72), (x+.14, DY+.95, ZT+1.92), 'red'); wallcap(g, (x, DY-1.25), (x, DY+1.25), ZT+1.95, .62, .30, .42); [g.box('Iron', (x-.09, DY+u-.05, ZT+.9), (x+.09, DY+u+.05, ZT+1.0)) for u in (-.15, .15) if t < 0]
    place(g.mesh('Podium'))
DY = 1.35      # 협문의 자리
def ball(g, c, r, m='Granite', sub=2):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.); b.verts.index_update(); g.add(m, [Vector((p.co.x*r[0]+c[0], p.co.y*r[1]+c[1], p.co.z*r[2]+c[2])) for p in b.verts], [[q.index for q in f.verts] for f in b.faces], uvc('skin') if m == 'Cloth' else None, True); b.free()
def wallcap(g, a, b, z, w=.95, step=.30, h=.62):
    """작은 맞배 지붕: a-b 선 위에 양쪽으로 기와를 얹는다"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; d = (b-a)/L; q = Vector((-d.y, d.x, 0)); n = max(1, round(L/step))
    for s in (1, -1):
        for i in range(n): c = a+d*(i+.5)*L/n; tilerow(g, [c+Vector((0, 0, z+h)), c+q*s*w*.5+Vector((0, 0, z+h*.52)), c+q*s*w+Vector((0, 0, z+.10))], tuple(d*-s), L/n)
        g.solid('brown', [a+q*s*w*.95+Vector((0, 0, z+.06)), b+q*s*w*.95+Vector((0, 0, z+.06)), b+q*s*w*.3+Vector((0, 0, z)), a+q*s*w*.3+Vector((0, 0, z))], [[0, 1, 2, 3]])
    g.tube('Deco', [a+Vector((0, 0, z+h+.03)), b+Vector((0, 0, z+h+.03))], .13, 6, 'tile'); [g.solid('red', [p+q*w*.8+Vector((0, 0, z+.1)), p-q*w*.8+Vector((0, 0, z+.1)), p+Vector((0, 0, z+h))], [[0, 1, 2]]) for p in (a+d*.08, b-d*.08)]

# ───────────────────────────── 7. 좌우 성곽: 앞으로 꺾여 나간 성벽, 여장, 뒤쪽 흙 비탈, 계단
EAST = [(HW-.1, YF), (17.3, YF), (50.6, -43.2)]; WEST = [(-HW+.1, YF), (-17.3, YF), (-22.8, -15.2), (-25.3, -17.3)]      # 지도의 성벽 선. 동쪽 53m, 서쪽 16m
EOUT = [(50.6, -43.2), (55.9, -36.9), (55.5, -31.7), (50.5, -24.8), (27.8, 6.0), (25.3, 6.2)]; WOUT = [(-25.3, -17.3), (-29.6, -16.4), (-29.8, -9.), (-29.2, 2.7), (-28.0, 6.2), (-25.3, 6.2)]
rise = lambda s: .068*min(max(s-3, 0), 30)      # 남산 쪽으로 조금씩 높아진다
def seg_d(p, a, b): ax, ay = a; bx, by = b; t = max(0, min(1, ((p[0]-ax)*(bx-ax)+(p[1]-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2))); return hypot(p[0]-ax-t*(bx-ax), p[1]-ay-t*(by-ay)), t
def line_d(p, P):
    best = (1e9, 0); s = 0
    for a, b in zip(P, P[1:]): d, t = seg_d(p, a, b); L = hypot(b[0]-a[0], b[1]-a[1]); best = min(best, (d, s+t*L)); s += L
    return best
def mound(side):
    """성벽 뒤 흙 비탈의 높이. 바깥 돌 턱에서 .35m, 성벽 뒤 순찰로에서 가장 높다"""
    W, O, y0 = (EAST, EOUT, STY[0][0]) if side > 0 else (WEST, WOUT, STY[1][0])
    def h(x, y):
        d, s = line_d((x, y), W); e = line_d((x, y), O[1:])[0]; H = min(ZT-1.05+rise(s), .35+.56*e if side > 0 else .35+.72*e); fx = 25.2-abs(x); H = min(H, .55+.62*max(0, y0-y)+.70*max(0, fx))
        if side > 0: k = 1-.27*np.clip((s-37)/3.4, 0, 1)-.33*np.clip((s-46)/3.6, 0, 1); H = .35+(H-.35)*k
        return max(.35, H)
    return h
STY = ((-.35, 4.95), (1.70, 4.95))      # 계단이 놓이는 y의 범위: 동쪽 너비 5.3m, 서쪽 3.3m
def cutmesh(g, m, poly, h, step=1.2):      # 다각형을 격자로 잘라 높이를 준다
    b = bmesh.new(); vs = [b.verts.new((x, y, 0)) for x, y in poly]; b.faces.new(vs); lo, hi = np.min(poly, 0), np.max(poly, 0)
    for k in (0, 1):
        for c in np.arange(lo[k]+step*.5, hi[k], step): no = (1, 0, 0) if k == 0 else (0, 1, 0); bmesh.ops.bisect_plane(b, geom=b.verts[:]+b.edges[:]+b.faces[:], plane_co=(c, c, 0), plane_no=no)
    bmesh.ops.triangulate(b, faces=b.faces[:]); b.verts.index_update(); g.add(m, [(v.co.x, v.co.y, h(v.co.x, v.co.y)) for v in b.verts], [[v.index for v in f.verts][::1 if f.normal.z >= 0 else -1] for f in b.faces], None, True); b.free()
def inset(P, side, w):      # 성벽 선에서 안쪽으로 w만큼 물린 선
    q = []
    for i in range(len(P)):
        n = Vector((0, 0))
        for a, b in ([(P[i-1], P[i])] if i else [])+([(P[i], P[i+1])] if i < len(P)-1 else []): d = Vector((b[0]-a[0], b[1]-a[1])).normalized(); n += Vector((-d.y, d.x))*side
        n.normalize(); c = 1 if i in (0, len(P)-1) else max(.5, n.dot(Vector((-(P[i+1][1]-P[i][1]), P[i+1][0]-P[i][0])).normalized()*side)); q.append((P[i][0]+n.x*w/c, P[i][1]+n.y*w/c))
    return q
def citywall(side):
    g = Geo(); P = EAST if side > 0 else WEST; TH = 1.0; I = inset(P, side, TH); s0 = 0; tot = sum(hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(P, P[1:])); zs = list(np.linspace(0, ZT-.24, 15))+[ZT]
    for k, (a, b) in enumerate(zip(P, P[1:])):
        L = hypot(b[0]-a[0], b[1]-a[1]); d = Vector((b[0]-a[0], b[1]-a[1], 0))/L; n = Vector((d.y, -d.x, 0))*side; A = Vector((*a, 0)); f = lambda s: (ZT+rise(s))/ZT; sg = s0
        def T(u, z): s = u if side > 0 else L-u; return A+d*s+Vector((0, 0, z*f(sg+s)))-n*.012*z
        new = lambda u, z: np.clip(.25+.12*(sg+(u if side > 0 else L-u))-.02*z, .2, 1)
        courses(g, T, n, zs, lambda p, q: [(0, 0, L, L)], (.45, .95), new, wall=True)
        # 여장: 한 타마다 돌 상자, 총 쏘는 구멍 셋, 지붕돌
        m = max(1, round(L/4.1))
        for i in range(m):
            c = (i+.5)*L/m; w = L/m-.07; z = ZT+rise(sg+c); o = A+d*c-n*.44; M = Matrix.Translation((o.x, o.y, z)) @ Matrix.Rotation(atan2(d.y, d.x), 4, 'Z')
            for e in (1, -1): N = n*e; Q = lambda u, q: M @ Vector((u, 0, q))+N*.33; sx = 1 if (N.cross(Vector((0, 0, 1)))).dot(d) < 0 else -1; courses(g, lambda u, q: Q(u*sx, q), N, [0, .34, .70, 1.02], lambda p, q: [(-w/2, -w/2, w/2, w/2)], (.6, 1.1), lambda u, q: 1. if e < 0 or k else .7, wall=True)
            for t in (-1, 1): slab(g, (t*w/2-.02, -.34, 0), (t*w/2+.02, .34, 1.02), 45, M)
            slab(g, (-w/2-.03, -.45, 1.02), (w/2+.03, .45, 1.12), None, M); t = tone(1); v = [M @ Vector(p) for p in ((-w/2, -.43, 1.12), (w/2, -.43, 1.12), (w/2, .43, 1.12), (-w/2, .43, 1.12), (-w/2, 0, 1.27), (w/2, 0, 1.27))]; cx, cy = (t % 8)/8+.05, 1-(t//8+1)/8+.05; g.add('Blocks', v, [[0, 1, 5, 4], [2, 3, 4, 5], [1, 2, 5], [3, 0, 4]], (cx, cy))
            for u, q in ((-w*.32, .50), (0, .30), (w*.32, .50)):
                for e in (1, -1): p = M @ Vector((u, 0, q)); c0 = p+n*e*.352; g.solid('black', [c0-d*.13+Vector((0, 0, -.14)), c0+d*.13+Vector((0, 0, -.14)), c0+d*.13+Vector((0, 0, .14)), c0-d*.13+Vector((0, 0, .14))], [[0, 1, 2, 3]])
        i0, i1 = Vector((*I[k], 0)), Vector((*I[k+1], 0)); N = 8; hh = [(i0.lerp(i1, j/N), A.lerp(Vector((*b, 0)), j/N), ZT+rise(s0+L*j/N)) for j in range(N+1)]      # 윗면과 뒷면
        for (p, q, z), (p1, q1, z1) in zip(hh, hh[1:]): u = Vector((0, 0, 1)); g.quad('Granite', [q+u*z, q1+u*z1, p1+u*z1, p+u*z]); g.quad('Granite', [p+u*z, p1+u*z1, p1, p])
        s0 += L
    e, i = Vector((*P[-1], 0)), Vector((*I[-1], 0)); z = ZT+rise(tot); nn = (e-Vector((*P[-2], 0))).normalized(); w = (i-e).length; T = (lambda u, q: e.lerp(i, u/w)+Vector((0, 0, q))) if side > 0 else (lambda u, q: i.lerp(e, u/w)+Vector((0, 0, q))); courses(g, T, nn, list(np.linspace(0, z, 16)), lambda p, q: [(0, 0, w, w)], (.5, 1.), lambda x, q: 1.)      # 끝 마구리
    # 흙 비탈과 그 둘레의 돌 턱, 계단 옆 옹벽
    h = mound(side); O = EOUT if side > 0 else WOUT; y0 = STY[0][0] if side > 0 else STY[1][0]; s = side
    poly = [(s*(HW-.1), YF+TH)]+I[1:]+O[1:]+[(s*25.3, y0), (s*(HW-.1), y0)]; poly = poly if side > 0 else poly[::-1]; cutmesh(g, 'Grass', poly, h)
    for a, b in zip(O[1:], O[2:]):
        L = hypot(b[0]-a[0], b[1]-a[1]); M = Matrix.Translation((*a, 0)) @ Matrix.Rotation(atan2(b[1]-a[1], b[0]-a[0]), 4, 'Z'); m = max(1, round(L/1.5)); [slab(g, (L*j/m+.008, -.2, -.25), (L*(j+1)/m-.008, .2, .52), None, M) for j in range(m)]
    a, b = I[-1], O[1]; w = hypot(b[0]-a[0], b[1]-a[1]); A, B = Vector((*a, 0)), Vector((*b, 0)); m = 8; hs = [h(*A.lerp(B, (j+.5)/m).xy) for j in range(m)]; d = (B-A).normalized(); n = Vector((d.y, -d.x, 0))*s      # 비탈의 끝을 막는 층진 옹벽
    for j in range(m):
        p, q = A.lerp(B, j/m), A.lerp(B, (j+1)/m); r = max(2, round((hs[j]+.2)/.45)); [blk(g, ([p+Vector((0, 0, (hs[j]+.2)*i/r)), q+Vector((0, 0, (hs[j]+.2)*i/r)), q+Vector((0, 0, (hs[j]+.2)*(i+1)/r)), p+Vector((0, 0, (hs[j]+.2)*(i+1)/r))])[::1 if side > 0 else 1], n, tone(1)) for i in range(r)]; M = Matrix.Translation(p) @ Matrix.Rotation(atan2(d.y, d.x), 4, 'Z'); slab(g, (0, -.3, hs[j]+.12), (w/m, .3, hs[j]+.32), None, M)
    x = np.arange(HW, 25.3, .75)      # 계단 쪽 옹벽: 돌 한 줄씩 내려온다
    for a in x:
        H = max(h(s*(a+.4), y0-.05)+.28, .5); r = max(1, round(H/.48)); H = r*.48; [blk(g, ([(s*a, y0, H*i/r), (s*(a+.75), y0, H*i/r), (s*(a+.75), y0, H*(i+1)/r), (s*a, y0, H*(i+1)/r)])[::-1 if s > 0 else 1], (0, 1, 0), tone(1)) for i in range(r)]; q = sorted((s*a, s*(a+.75))); slab(g, (q[0]+.005, y0-.42, H-.1), (q[1]-.005, y0+.03, H+.08))
    # 계단: 한쪽은 옹벽, 다른 쪽은 석축 끝의 비스듬한 소맷돌
    n = 22; a0, a1 = STY[0] if side > 0 else STY[1]; run = (WING(.45)-HW)/n
    for i in range(n):
        z = ZT-(i+1)*(ZT-.0)/(n+.0); xa, xb = HW+i*run-.02, HW+(i+1)*run; m = 4 if side > 0 else 2; c = np.sort(np.concatenate([[0, 1], (np.arange(1, m)+RG.uniform(-.3, .3, m-1))/m]))
        for p, q in zip(c, c[1:]): X = sorted((s*xa, s*xb)); slab(g, (X[0], a0+(a1-a0)*p+.006, z-.35), (X[1], a0+(a1-a0)*q-.006, z+(ZT/n)), tone(.4), skip='-z')
    v = [(s*HW, a1, 0), (s*WING(.45), a1, 0), (s*WING(.45), a1, .45), (s*HW, a1, ZT)]; g.add('Granite', v, [[0, 1, 2, 3]]); L = hypot(WING(.45)-HW, ZT-.45); ang = atan2(ZT-.45, WING(.45)-HW)
    for j in range(8): M = Matrix.Translation((s*HW, 0, ZT)) @ (Matrix.Diagonal((s, 1, 1, 1)) @ Matrix.Rotation(ang, 4, 'Y')); slab(g, (L*j/8+.006, a1-.02, -.05), (L*(j+1)/8-.006, YR+.05, .20), int(RG.integers(0, NOLD)), M)
    if side > 0:      # 비탈의 높이가 바뀌는 두 곳의 넓은 돌 디딤
        for c, m in ((37, 7), (46, 7)):
            for i in range(m):
                q0 = c+i*.52
                for j in range(5):
                    t0 = 1.6+j*1.25; d = (Vector(EAST[2])-Vector(EAST[1])).normalized(); nv = Vector((-d.y, d.x)); p = Vector(EAST[1])+d*(q0-3.35)+nv*(t0+.6); z = h(p.x, p.y); M = Matrix.Translation((p.x, p.y, z)) @ Matrix.Rotation(atan2(d.y, d.x), 4, 'Z'); slab(g, (-.27, -.62, -.6), (.27, .62, .10), None, M)
    place(g.mesh('CityWallEast' if side > 0 else 'CityWallWest'))
# ───────────────────────────── 8. 광장: 지도의 외곽선(OpenStreetMap)
PLAZA = [(6.9,-98.0),(0.4,-86.3),(-18.3,-52.2),(-21.4,-46.1),(-26.4,-36.0),(-28.5,-28.2),(-30.8,-19.1),(-31.3,-13.7),(-30.9,-5),(-30.0,2.3),(-27.8,10.4),(-24.5,17.4),(-18.4,27.8),(-14.3,31.3),(-9.7,33.4),(-5.9,34.6),(-1.2,34.4),(2.9,33.3),(6.7,31.0),(11.8,26.2),(16.7,21.1),(26.0,9.7),(42.1,-10.6),(58.4,-32.1),(63.2,-44.0),(63.6,-47.7),(64.5,-77.1),(65.7,-86.6),(14.2,-96.6)]
SAND = [[(-13.5,-6.0),(-17.0,-6.4),(-22.8,-15.2),(-25.1,-17.3),(-22.5,-20.4),(-20.9,-19.6),(-19.7,-19.2),(-18.2,-19.3),(-16.7,-20.1),(-15.8,-21.0),(-15.2,-22.3),(-13.8,-50.2),(-13.3,-51.9),(-8.8,-61.8),(12.8,-59.4),(10.2,-16.2),(10.4,-15.0),(10.9,-14.3),(12.0,-13.8),(13.2,-13.6),(14.4,-13.8),(15.5,-14.4),(16.4,-15.1),(47.0,-48.5),(52.4,-44.7),(49.5,-42.0),(17.3,-6.3),(13.5,-6.0)], [(9.1,15.2),(-13.8,15.1),(-13.7,16.3),(-12.7,31.0),(-8.0,32.3),(-5.6,32.8),(-2.9,32.8),(0.5,32.4),(3.9,31.1),(6.9,28.9),(9.2,27.1)]]
LAWN = [[(10.2,-16.2),(12.8,-59.4),(33.7,-57.8),(34.8,-66.3),(37.8,-65.8),(42.0,-56.5),(52.3,-57.3),(49.7,-78.2),(56.7,-77.1),(57.5,-49.7),(52.7,-44.9),(47.0,-48.5),(16.4,-15.1),(15.5,-14.4),(14.4,-13.8),(13.2,-13.6),(12.0,-13.8),(10.9,-14.3),(10.4,-15.0)],
        [(-25.3,-17.5),(-28.2,-18.0),(-30.0,-21.0),(-28.2,-28.2),(-26.1,-36.0),(-18.0,-52.2),(0.4,-85.8),(2.2,-85.6),(-8.2,-63.9),(-13.3,-51.9),(-13.8,-50.2),(-15.2,-22.3),(-15.8,-21.0),(-16.7,-20.1),(-18.2,-19.3),(-19.7,-19.2),(-20.9,-19.6),(-22.5,-20.4)],
        [(24.1,-68.2),(22.6,-65.0),(21.2,-64.2),(8.8,-65.8),(6.9,-66.6),(6.0,-68.3),(6.3,-69.8),(17.7,-90.7),(57.8,-84.0),(56.7,-77.1),(23.0,-80.0),(21.1,-68.7)], [(-23.5,17.2),(-16.6,15.0),(-13.9,13.7),(-13.7,16.3),(-12.9,30.6),(-16.3,28.0),(-18.5,25.6)], [(9.4,15.2),(17.2,15.2),(17.2,9.7),(25.0,9.3),(19.3,16.6),(15.3,21.8),(12.2,24.8),(9.4,26.9)], [(26.8,6.9),(29.0,5.2),(57.0,-31.5),(57.8,-37.5),(62.6,-44.0),(61.4,-38),(57.6,-31.9),(41.6,-10.8),(26.2,8.8)]]
def flat_poly(g, m, P, z):
    P = P if sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P))) > 0 else P[::-1]; cutmesh(g, m, P, lambda x, y: z, 9.)
def plaza():
    g = Geo(); flat_poly(g, 'Paver', PLAZA, 0.); P = PLAZA; [flat_poly(g, 'Sand', p, .02) for p in SAND]; [flat_poly(g, 'Grass', p, .07) for p in LAWN]
    for a, b in zip(P, P[1:]+P[:1]):      # 둘레의 화강석 연석
        L = hypot(b[0]-a[0], b[1]-a[1]); M = Matrix.Translation((*a, 0)) @ Matrix.Rotation(atan2(b[1]-a[1], b[0]-a[0]), 4, 'Z'); m = max(1, round(L/2)); [g.box('Granite', (L*j/m+.006, -.14, -.2), (L*(j+1)/m-.006, .14, .03), tf=M, skip='-z') for j in range(m)]
    for p in LAWN[:5]:
        for a, b in zip(p, p[1:]+p[:1]):
            L = hypot(b[0]-a[0], b[1]-a[1]); M = Matrix.Translation((*a, 0)) @ Matrix.Rotation(atan2(b[1]-a[1], b[0]-a[0]), 4, 'Z'); g.box('Granite', (0, -.05, 0), (L, .05, .085), tf=M, skip='-z')
    place(g.mesh('Plaza')); f = Geo()      # 난간: 뒤뜰 양옆과 앞뜰 잔디 가장자리
    for P, hh in (([(-12.9, 30.6), (-13.8, 15.1), (-14.6, 6.6)], .95), ([(9.3, 26.9), (9.3, 15.2), (13.8, 6.7)], .95), ([(-12.7, 31.4), (-5.6, 33.2), (.5, 32.8), (3.9, 31.5), (9.3, 27.2)], .95), ([(16.4, -15.6), (30., -30.5), (47., -49.)], .42), ([(-15.0, -22.3), (-13.6, -50.2)], .42)):
        for a, b in zip(P, P[1:]):
            L = hypot(b[0]-a[0], b[1]-a[1]); M = Matrix.Translation((*a, 0)) @ Matrix.Rotation(atan2(b[1]-a[1], b[0]-a[0]), 4, 'Z'); m = max(1, round(L/1.8))
            for j in range(m+1): f.box('Iron', (L*j/m-.03, -.03, 0), (L*j/m+.03, .03, hh), tf=M, skip='-z')
            if hh > .5: [f.box('Iron', (0, -.02, z), (L, .02, z+.04), tf=M, skip='-x +x') for z in (.12, hh-.05)]; [f.box('Iron', (u-.008, -.008, .14), (u+.008, .008, hh-.05), tf=M, skip='-z +z') for u in np.arange(.13, L, .13)]
            else: f.tube('Iron', [M @ Vector((L*j/m/4, 0, hh-.06-.10*sin(pi*(j % 4)/4))) for j in range(4*m+1)], .010, 4)
    place(f.mesh('Fences'))

OFFICE = [(42.0,-56.5),(37.8,-65.8),(34.8,-66.3),(24.1,-68.2),(21.1,-68.7),(23.0,-80.0),(33.7,-77.7),(34.2,-79.1),(47.1,-76.3),(48.2,-78.2),(49.7,-78.2),(52.3,-57.3)]
def office():      # 광장 남쪽의 낮은 관리동(지도의 외곽선, 높이는 추정)
    g = Geo(); P = OFFICE; P = P if sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P))) > 0 else P[::-1]; H = 3.3
    for a, b in zip(P, P[1:]+P[:1]):
        L = hypot(b[0]-a[0], b[1]-a[1]); M = Matrix.Translation((*a, 0)) @ Matrix.Rotation(atan2(b[1]-a[1], b[0]-a[0]), 4, 'Z'); q = lambda m, x0, x1, z0, z1, y=0.: g.quad(m, [M @ Vector(v) for v in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))])
        q('Granite', 0, L, 0, H); g.box('Granite', (-.25, -.28, H), (L+.25, .1, H+.28), tf=M)
        if L > 4: m = max(1, round(L/1.5)); q('Dark', .5, L-.5, .55, H-.45, -.012); [g.box('Iron', (.5+(L-1)*i/m-.03, -.05, .5), (.5+(L-1)*i/m+.03, 0, H-.4), tf=M) for i in range(m+1)]; [q('Lamp', .6+(L-1)*i/m, .4+(L-1)*(i+1)/m, H-.75, H-.6, -.02) for i in range(m) if i % 2]
    flat_poly(g, 'Paver', P, H+.2); place(g.mesh('PlazaOffice'))

# ───────────────────────────── 9. 깃발과 파수꾼. 화면은 이 조각들을 이름으로 찾아 움직인다
def flag(col, i):
    g = Geo(); g.lathe('Deco', [(.022, 0), (.018, 3.0)], 8, col='char'); g.lathe('Deco', [(.03, 2.9), (.05, 2.98), (.0, 3.22)], 8, col='ochre'); g.lathe('Flag', [(.03, 2.92), (.10, 2.80), (.09, 2.55), (.05, 2.45)], 10, col='rred')
    f = Geo(); W, H = .42, 1.30; n, m = 5, 12; V = [((x/n)*W*(1-.0*z), 0, 2.72-H*z/m*(1+.10*(1-abs(2*x/n-1)))) for z in range(m+1) for x in range(n+1)]; E = 'yellow' if col in ('rred', 'rblue', 'navy') else 'rred'
    for z in range(m):
        for x in range(n): k = [z*(n+1)+x, z*(n+1)+x+1, (z+1)*(n+1)+x+1, (z+1)*(n+1)+x]; f.solid(E if x in (0, n-1) or z in (0, m-1) else col, [V[q] for q in k], [[0, 1, 2, 3]], True, m='Flag')
    return g.mesh(f'FlagPole{i}'), f.mesh(f'FlagCloth{i}')
FLAGS = [(-12.4+i*2.05, YF-.55) for i in range(5)]+[(4.2+i*2.05, YF-.55) for i in range(5)]
def flags():
    F = [flag(c, i) for i, c in enumerate(('navy', 'rred', 'yellow', 'rwhite', 'rblue'))]
    for i, (x, y) in enumerate(FLAGS):
        for k, n in ((0, 'pole'), (1, 'cloth')): place(F[i % 5][k], (x, y, 0), 0, name=f'flag_{n}_{i}')
def guard(kind):
    """파수꾼. kind 0 군사(파란 철릭에 붉은 전복), 1 수문장(붉은 철릭에 남색 전복). 앞이 -y. 다리는 엉덩이를 축으로 따로 만든다"""
    A, B = (('rblue', 'rred'), ('rred', 'navy'))[kind]; g = Geo(); el = (1, .72); c = lambda col, P, seg=16, sc=el, at=(0, 0): g.lathe('Cloth', P, seg, at, col, sc=sc)
    fold = lambda r, i, z: r*(1+.055*cos(i*pi)*(1.05-z))
    for col, P in ((A, [(.285, .30), (.255, .62), (.205, .98), (.20, 1.08)]), (B, [(.268, .52), (.262, .66), (.222, .98), (.212, 1.08), (.235, 1.24), (.225, 1.38), (.15, 1.46), (.07, 1.49)])):      # 겉자락의 주름
        n = 28; V = [(cos(i/n*2*pi)*fold(r, i, z), sin(i/n*2*pi)*fold(r, i, z)*.72, z) for i in range(n) for r, z in P]; k = len(P); g.solid(col, V, [[i*k+j, (i+1) % n*k+j, (i+1) % n*k+j+1, i*k+j+1] for i in range(n) for j in range(k-1)], True, m='Cloth')
    c('ochre' if kind else 'black', [(.215, 1.04), (.228, 1.05), (.228, 1.10), (.215, 1.11)]); c(A, [(.075, 1.44), (.085, 1.50), (.07, 1.52)]); g.solid('white', [(-.05, -.165, 1.36), (0, -.178, 1.27), (.05, -.165, 1.36), (.03, -.10, 1.47), (-.03, -.10, 1.47)], [[0, 1, 2, 3, 4]], m='Cloth')
    g.solid('yellow' if not kind else 'rred', [(-.03, -.166, 1.03), (.03, -.166, 1.03), (.045, -.20, .62), (-.045, -.20, .62)], [[0, 1, 2, 3]], m='Cloth')      # 늘어뜨린 띠
    ball(g, (0, -.01, 1.60), (.082, .095, .115), 'Cloth'); g.box('Cloth', (-.012, -.118, 1.575), (.012, -.095, 1.61), 'skin'); [g.box('Cloth', (s*.034-.013, -.106, 1.618), (s*.034+.013, -.09, 1.628), 'black') for s in (1, -1)]; g.solid('black', [(-.04, -.094, 1.555), (.04, -.094, 1.555), (.012, -.097, 1.47), (-.012, -.097, 1.47)], [[0, 1, 2, 3]], m='Cloth')
    g.lathe('Cloth', [(.02, 1.655), (.24, 1.655), (.255, 1.672), (.24, 1.68), (.125, 1.685), (.115, 1.77), (.08, 1.815), (.0, 1.825)], 24, (0, 0), 'black'); g.lathe('Cloth', [(.128, 1.686), (.130, 1.712), (.118, 1.714)], 20, (0, 0), 'rred' if not kind else 'yellow'); g.lathe('Cloth', [(.012, 1.82), (.05, 1.86), (.03, 1.93), (.0, 1.95)], 10, (0, 0), 'rred')
    for s in (1, -1): g.tube('Cloth', [(s*.10, -.05, 1.66), (s*.085, -.07, 1.56), (s*.02, -.10, 1.47)], .008, 4, 'yellow')
    H = (.33, -.24, 1.12)      # 오른손: 창, 왼손: 칼자루
    for s, h in ((1, H), (-1, (-.24, -.17, 1.02))):
        e = (s*.34, -.02, 1.14); g.tube('Cloth', [(s*.16, 0, 1.40), (s*.25, .01, 1.33), e, tuple(np.array(h)*.8+np.array(e)*.2)], [.075, .082, .085, .095], 12, A); g.tube('Cloth', [tuple(np.array(h)*.8+np.array(e)*.2), tuple(np.array(h)*1.02-np.array(e)*.02)], [.055, .05], 10, 'white'); ball(g, h, (.045, .05, .045), 'Cloth', 1)
    g.tube('Cloth', [(-.24, -.20, 1.05), (-.27, .12, .92), (-.30, .52, .72)], [.02, .026, .02], 8, 'black'); g.tube('Cloth', [(-.225, -.32, 1.12), (-.24, -.20, 1.05)], .018, 6, 'ochre')
    x, y = H[0], H[1]
    if not kind: g.lathe('Cloth', [(.016, .02), (.016, 2.25)], 8, (x, y), 'red'); g.lathe('Iron', [(.02, 2.25), (.028, 2.30), (.016, 2.34), (.045, 2.42), (.03, 2.55), (.0, 2.72)], 8, (x, y), sc=(1, .35)); g.lathe('Cloth', [(.02, 2.25), (.07, 2.18), (.055, 2.05), (.02, 2.02)], 10, (x, y), 'rred')
    else: g.lathe('Cloth', [(.014, .78), (.018, 1.42), (.0, 1.44)], 8, (x, y), 'ochre')
    b = g.mesh(f'GuardBody{kind}'); l = Geo(); l.tube('Cloth', [(0, 0, 0), (0, -.01, -.42), (0, 0, -.66)], [.085, .075, .058], 12, 'white' if not kind else 'char'); l.tube('Cloth', [(0, 0, -.52), (0, 0, -.74), (0, -.01, -.80)], [.075, .064, .060], 12, 'black'); ball(l, (0, -.055, -.815), (.055, .125, .045), 'Cloth', 2); k = l.b['Cloth']; m = 80*3; k['uv'][-m*1:] = [uvc('black')]*m; return b, l.mesh(f'GuardLeg{kind}')
# 자리: [종류, x, y, 바라보는 방향]. 화면에서는 이 자리를 처음 위치로 삼는다
POSTS = [(0, -3.9, -7.6, 0), (0, 3.9, -7.6, 0), (1, -1.9, -9.4, 0), (0, -9.2, -7.6, 0), (0, 9.2, -7.6, 0), (0, -4.6, 7.6, pi), (0, 4.6, 7.6, pi)]
def guards():
    M = [guard(0), guard(1)]
    for i, (k, x, y, r) in enumerate(POSTS):
        place(M[k][0], (x, y, 0), r, name=f'guard_body_{i}')
        for s in (1, -1): c, q = cos(r), sin(r); place(M[k][1], (x+c*s*.10, y+q*s*.10, .86), r, name=f'guard_leg{"L" if s > 0 else "R"}_{i}')
def lights():      # 밤에 석축과 처마를 비추는 등기구
    g = Geo()
    for x in (-12, -8, -4.6, 4.6, 8, 12): g.box('Iron', (x-.22, YF-3.3, .02), (x+.22, YF-3.0, .26)); g.quad('Lamp', [(x-.18, YF-3.05, .275), (x+.18, YF-3.05, .275), (x+.18, YF-2.98, .10), (x-.18, YF-2.98, .10)])
    for x in (-12, -8, -4.6, 4.6, 8, 12): g.box('Iron', (x-.22, -YF+3.0, .02), (x+.22, -YF+3.3, .26)); g.quad('Lamp', [(x-.18, -YF+3.05, .275), (x+.18, -YF+3.05, .275), (x+.18, -YF+2.98, .10), (x-.18, -YF+2.98, .10)])
    d = (Vector(EAST[2])-Vector(EAST[1])).normalized()
    for s in range(3, 48, 4): p = Vector(EAST[1])+d*s-Vector((-d.y, d.x))*1.6; g.lathe('Iron', [(.14, 0), (.14, .16)], 12, tuple(p)); g.lathe('Lamp', [(.115, .163), (.0, .165)], 12, tuple(p))
    h = mound(1)
    for i in range(4): x, y = 20.3+i*.55, -4.6+i*.62; z = h(x, y); g.box('Iron', (x-.10, y-.15, z+.22), (x+.10, y+.15, z+.48)); g.box('Lamp', (x-.112, y-.12, z+.26), (x-.10, y+.12, z+.44)); g.box('Iron', (x-.03, y-.03, z-.1), (x+.03, y+.03, z+.22))      # 비탈 위의 투광등
    place(g.mesh('Floodlights'))

sys.dont_write_bytecode = True; import inside
pavilion(); inside.build(); podium(); citywall(1); citywall(-1); plaza(); office(); flags(); guards(); lights()
objs = list(GATE.objects); print('model', round(time.time()-T0, 1), 's  objects', len(objs), 'tris', tris(objs), 'unique', sum(len(p.vertices)-2 for m in {o.data for o in objs} for p in m.polygons), flush=True)
if os.environ.get('STAT'): print(sorted([(tris([o]), o.data.name) for o in {o.data.name: o for o in objs}.values()])[::-1][:14])
bpy.context.view_layer.update()
def export():
    root = bpy.data.objects.new('Sungnyemun', None); GATE.objects.link(root)
    for o in objs: o.parent = root
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; root.select_set(True); bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/sungnyemun.glb', use_selection=True, export_apply=False, export_image_format='AUTO', export_tangents=False)
    if ONLY != 'glb': outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/sungnyemun.usdz', selected_objects_only=True, use_instancing=True, export_textures=True)
    print('export', round(time.time()-T0, 1), [(f, os.path.getsize(f'{OUT}/{f}')//1024) for f in ('sungnyemun.glb', 'sungnyemun.usdz') if os.path.exists(f'{OUT}/{f}')], flush=True)
if not PREVIEW: export()
if ONLY == 'glb': sys.exit()

# ───────────────────────────── 10. .blend에만 들어가는 해, 하늘, 카메라, 둘레의 땅
mat('Road', (.075, .077, .082), .92); g = Geo(); g.quad('Road', [(-400, -400, -.17), (400, -400, -.17), (400, 400, -.17), (-400, 400, -.17)]); place(g.mesh('Road'), c=AROUND)
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.42, .58, .80, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .9
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; L.energy = 3.8; L.color = (1, .94, .84); so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); so.rotation_euler = Vector((-.45, -.70, .62)).to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); AROUND.objects.link(cam); SC.camera = cam; cam.data.clip_end = 5000; cam.data.clip_start = .1
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 16; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
SHOTS = dict(office=((10, -88, 7), (36, -66, 1), 32), front=((0, -62, 1.7), (0, 0, 9), 36), q34=((-34, -46, 8), (2, 0, 8), 34), under=((-9, -19, 1.7), (-1, 0, 13.2), 34), sign=((1.5, -30, 2), (0, 0, 14.3), 110), ceil=((0, 9.5, 1.6), (0, -1.5, 5.6), 18), rear=((22, 34, 3), (2, 0, 8), 28), east=((40, 14, 3), (12, -4, 7), 26), sky=((38, -96, 52), (8, -8, 4), 34), guard=((-1.2, -13.5, 1.5), (-1.9, -9.4, 1.2), 42), wall=((8, -34, 1.7), (28, -22, 5), 26), corner=((-26, -14, 9), (-13, -4, 13.5), 45), in2=((-9.6, -.95, 13.95), (3, .25, 14.55), 17), in2up=((-6, -1.6, 13.9), (-1, .8, 17), 16), in1=((-3, 2.6, 9.1), (5.5, .6, 10.2), 16), win=((8.6, -.9, 13.4), (11, -.5, 13.35), 20))
def shot(n):
    for o in objs:      # 안을 그릴 때는 판문을 연다
        if o.name.startswith('leaf_'): k = 1.5*(n[:2] == 'in' or n == 'win')*(1 if '_L_' in o.name else -1); o.rotation_euler.z += k-o.get('open', 0.); o['open'] = k
    p, t, lens = SHOTS[n]; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; k = float(os.environ.get('RES', .7)); r.resolution_x, r.resolution_y = int(1400*k), int(880*k); r.image_settings.file_format = 'JPEG'; r.filepath = f'{os.environ["PDIR"]}/{n}.jpg'; bpy.ops.render.render(write_still=True)
if PREVIEW: [shot(n) for n in (SHOTS if PREVIEW == 'all' else PREVIEW.split(','))]; sys.exit()
def blank():      # 내 컴퓨터의 경로를 .blend에 남기지 않는다. 앞의 긴 값은 버퍼에 남은 글자를 덮는다
    r.filepath = '/'*1000; r.filepath = '//'
    for im in bpy.data.images:
        for o in [im, *im.packed_files]:
            for v in ('/'*1000, '//'+im.name+'.jpg'): o.filepath = v
p, t, lens = SHOTS['q34']; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
bpy.context.preferences.filepaths.save_version = 0; blank(); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/sungnyemun.blend', compress=True); print('done', round(time.time()-T0, 1), flush=True)
