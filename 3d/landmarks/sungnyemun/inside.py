"""숭례문 문루의 안쪽: 마루, 고주와 대들보, 안쪽 공포, 연등천장, 판문, 나무 계단. gate.py가 불러 쓴다.
짜임은 실측 보고서를 다룬 논문과 2013년 복원 뒤의 사진을 보고 정했다(README). 단청 무늬와 글씨는 새로 그렸다."""
import __main__ as G
from __main__ import *
F1, F2 = 7.57, 12.41      # 아래층 어칸 마루, 위층 마루
BX = (3.5115, 7.3755)      # 고주와 대들보가 놓이는 x
HOLE, STAIR = (3.80, 6.05, .95, 2.35), (7.78, 3.56, 1.03, 2.27)      # 위층 바닥의 계단 구멍 [x0, x1, y0, y1], 계단 [아래 x, 위 x, y0, y1]

# ── 무늬. gate.py와 같은 크기의 그림을 한 장 더 쓴다. 맨 윗줄의 색 칸은 같은 자리에 둔다
im = Image.new('RGB', (AW*SS, AH*SS), C['noerok']); old, G.D = G.D, ImageDraw.Draw(im); D = G.D
for i, n in enumerate(C): D.rectangle([i*64*SS, 0, (i+1)*64*SS, 64*SS], fill=C[n])
INK, OAK, BOARD, GREEN = (30, 26, 22), (190, 152, 104), (112, 44, 32), (44, 92, 72)
def edge(P, w, h):      # 부재 아래위의 띠: 연녹색, 흰 줄, 검은 줄
    for a, b, c in ((0, .05, 'leaf'), (.05, .068, 'white'), (.068, .10, 'black')):
        for u, v in ((a, b), (1-b, 1-a)): D.rectangle([*P(0, h*u), *P(w, h*v)], fill=C[c])
P = region('gbeam', 0, 64, 1536, 208, GREEN); edge(P, 1536, 208); meori(P, 0, 10, 600, 188, False); D.rectangle([*P(600, 0), *P(606, 208)], fill=C['white'])      # 대들보: 기둥 쪽에만 머리초
P = region('gbeam2', 0, 272, 2048, 160, GREEN); edge(P, 2048, 160); meori(P, 0, 8, 470, 144, False); meori(P, 1578, 8, 470, 144, True)
P = region('gunder', 0, 432, 1536, 100, GREEN)      # 보 밑면의 주홍 띠
for a, b, c in ((14, 86, 'white'), (18, 82, 'verm'), (30, 70, 'ochre'), (33, 67, 'verm'), (47, 53, 'white')): D.rectangle([*P(0, a), *P(1536, b)], fill=C[c])
P = region('dori', 0, 532, 1536, 120, GREEN); meori(P, 0, 0, 420, 120, False); meori(P, 1116, 0, 420, 120, True)
P = region('script', 0, 652, 2048, 84, OAK); rr = np.random.default_rng(3)      # 상량문: 맨 나무에 먹글씨
for i in range(26): y = rr.random()*84; D.line([P(0, y), P(2048, y+rr.normal()*5)], fill=tuple(int(v*(.90+.08*rr.random())) for v in OAK), width=2*SS)
f = ImageFont.truetype(FONT, 50*SS); T = '西紀二千十二年三月八日復舊上樑'
for i, ch in enumerate(T):      # 보를 따라 세로쓰기로 이어지게 글자를 눕힌다
    t = Image.new('L', (64*SS, 64*SS)); ImageDraw.Draw(t).text((32*SS, 32*SS), ch, font=f, fill=235, anchor='mm'); p = P(520+i*70, 10); im.paste(INK, (int(p[0]), int(p[1])), t.rotate(90))
def maehwa(P, w, h, a, n):      # 첨차와 살미의 옆면: 녹색 테, 흰 줄, 검은 칸의 흰 점 다섯
    D.rectangle([*P(0, 0), *P(w, h)], fill=C[a]); D.rectangle([*P(9, 9), *P(w-9, h-9)], fill=C['white']); D.rectangle([*P(13, 13), *P(w-13, h-13)], fill=C['black'])
    for i in range(n):
        u = 13+(w-26)*(i+.5)/n; dot(P(u, h/2), 5*SS, 'white')
        for k in range(5): q = k/5*2*pi-pi/2; dot(P(u+cos(q)*17, h/2+sin(q)*17), 6.5*SS, 'white')
maehwa(region('iarm', 0, 736, 300, 100), 300, 100, 'leaf', 3); maehwa(region('itongue', 310, 736, 300, 100), 300, 100, 'leaf', 3)
P = region('npan', 620, 736, 512, 128, BOARD); D.rectangle([*P(0, 0), *P(512, 128)], outline=C['black'], width=9*SS); D.rectangle([*P(12, 12), *P(500, 116)], outline=C['white'], width=3*SS)      # 보 위의 널판
P = region('raf', 1140, 736, 512, 60, GREEN)
for a, b, c in ((0, 40, 'leaf'), (40, 46, 'white'), (46, 74, 'verm'), (74, 80, 'white'), (470, 476, 'white'), (476, 512, 'leaf')): D.rectangle([*P(a, 0), *P(b, 60)], fill=C[c])
P = region('gae', 0, 880, 512, 256, (40, 84, 66))
for v in range(0, 256, 32): D.rectangle([*P(0, v), *P(512, v+2)], fill=(22, 52, 42))
P = region('leafin', 520, 880, 256, 200, (134, 50, 36))
for u in (0, 84, 170): D.rectangle([*P(u, 0), *P(u+3, 200)], fill=(74, 28, 22))
P = region('wallb', 780, 880, 512, 200, (118, 44, 34))
for u in range(0, 512, 64): D.rectangle([*P(u, 0), *P(u+3, 200)], fill=(70, 26, 20))
P = region('paeryeon', 1300, 880, 256, 256, 'noerok')
for u, v, q in ((128, 70, 46), (60, 150, 40), (196, 150, 40), (128, 190, 36), (30, 226, 26), (226, 226, 26)): [dot(P(u, v), q*k*SS, c) for k, c in ((1, 'leaf'), (.80, 'white'), (.72, 'blue'), (.50, 'sky'), (.28, 'verm'))]
flower(*region('lotus', 1560, 880, 200, 200, 'noerok')(100, 100), 92*SS, 10, ('verm', 'pink', 'white', 'leaf', 'ochre'))
im = im.resize((AW, AH), Image.LANCZOS); x = np.asarray(im).astype(np.float32); x *= 1+.05*np.random.default_rng(6).normal(size=x.shape[:2])[..., None]; G.D = old
def boards():
    """장마루: 다섯 장이 나란하고 길이 이음이 어긋나는 옅은 소나무 널. 결은 널을 따라 흐른다"""
    n = 1024; r = np.random.default_rng(31); Y, X = np.mgrid[0:n, 0:n]/n; t = np.zeros((n, n, 3), np.float32)
    for j in range(5):
        c = r.random(2)*.5+np.array([0, .5]); m = (Y*5).astype(int) == j; k = np.where((X > c[0]) & (X < c[1]), 0, 1)
        for q in (0, 1):
            s = m & (k == q); b = np.array([214, 172, 120])*(.90+.15*r.random())*np.array([1, .985+.03*r.random(), .95+.08*r.random()]); v = (Y*5-j)+.035*np.sin(2*pi*(X+r.random()))+.02*np.sin(6*pi*X+r.random()*6); f = np.arange(80)/60-.15; g = 1-.16*np.interp(v, f, r.random(80)**2)-.09*np.interp(v*4 % 1.1, f, r.random(80)**3)
            t[s] = (b[None, None]*g[..., None])[s]
        t[m & ((np.abs(X-c[0]) < .0018) | (np.abs(X-c[1]) < .0018))] *= .45
    t[(Y*5) % 1 < .018] *= .42; return Image.fromarray(np.clip(t*(1+.03*r.normal(size=(n, n, 1))), 0, 255).astype(np.uint8))
TEX.update(Inner=(Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)), None), Board=(boards(), (3.6, 1.5))); mat('Inner', tex='Inner', rough=.68); mat('Board', tex='Board', rough=.55); mat('Earth', tex='Sand', rough=.95); MAT['Earth']['tile'] = (9., 9.)

# ── 조각
def beam(g, p, q, w, h, side='gbeam', under='gunder', u=(0, 1), c=.05):
    """보: p에서 q로. 위 가운데가 기준선이고 모서리를 접었다. side 그림의 왼쪽이 p"""
    p, q = Vector(p), Vector(q); d = (q-p).normalized(); a = d.cross(Vector((0, 0, 1))).normalized(); Z = Vector((0, 0, 1)); O = lambda e, s, z: e+a*s-Z*z; k = uvr(side, u[0], 0, u[1], 1); m = lambda i, j, t: (k[i][0]+(k[j][0]-k[i][0])*t, k[i][1]+(k[j][1]-k[i][1])*t)
    for s in (1, -1): g.quad('Inner', [O(p, s*w/2, h-c), O(q, s*w/2, h-c), O(q, s*w/2, 0), O(p, s*w/2, 0)], [m(0, 3, .08), m(1, 2, .08), k[2], k[3]]); g.quad('Inner', [O(p, s*(w/2-c), h), O(q, s*(w/2-c), h), O(q, s*w/2, h-c), O(p, s*w/2, h-c)], [k[0], k[1], m(1, 2, .08), m(0, 3, .08)])
    if under: g.quad('Inner', [O(p, w/2-c, h), O(q, w/2-c, h), O(q, c-w/2, h), O(p, c-w/2, h)], uvr(under, u[0], 0, u[1], 1))
    g.solid('noerok', [O(p, w/2, 0), O(q, w/2, 0), O(q, -w/2, 0), O(p, -w/2, 0)], [[0, 1, 2, 3]], m='Inner')
def inner(n, th, levels=None, s=ST):
    """안쪽 공포 한 벌. -y가 안쪽, 원점은 평방 위. levels: 보를 받치는 자리에서는 보 밑까지만"""
    g = Geo(); levels = levels or n+2
    def arm(y, z, L):
        w, h = .11, th*.64; c = [(L/2-.17*(1-sin(a)), h*.62*(1-cos(a))) for a in np.linspace(0, pi/2, 5)]; p = [(-L/2, h)]+[(-x, q) for x, q in c[::-1]]+c+[(L/2, h)]; N = len(p); v = [(x, y+t, z+q) for t in (-w/2, w/2) for x, q in p]; k = uvr('iarm'); U = lambda x, q: (k[0][0]+(k[1][0]-k[0][0])*(x/L+.5), k[0][1]+(k[2][1]-k[0][1])*q/h)
        g.add('Inner', v, [list(range(N))], [[U(*q) for q in p]]); g.solid('verm', v, [[i, i+N, i+1+N, i+1] for i in range(N-1)], m='Inner')
        for x in (-L/2+.09, 0, L/2-.09): g.box('Inner', (x-.08, y-.08, z+h+.02), (x+.08, y+.08, z+th), 'leaf', skip='+z +y')
    for j in range(levels):
        z = .18+j*th; o = s*min(j+1, n); h = th*.68; e = .16 if j < n else .24+.06*(j-n)
        prof = [(-.05, 0), (o, 0), (o+e*.55, .015), (o+e*.95, h*.34), (o+e*.80, h*.62), (o+e*1.02, h), (-.05, h)]; silhouette(g, prof, (0, 0, z), (0, -1, 0), .13, 'white', side='noerok', m='Inner'); k = uvr('itongue')
        for a, b in zip(prof[1:], prof[2:-1]): d = Vector((0, a[0]-b[0], b[1]-a[1])); q = Vector((0, -d.z, d.y)).normalized()*.004; q = q if q.y < 0 or q.z < 0 else -q; A, B = Vector((0, -a[0], z+a[1]))+q, Vector((0, -b[0], z+b[1]))+q; e1 = Vector((.044, 0, 0)); g.solid('verm', [A-e1, A+e1, B+e1, B-e1], [[0, 1, 2, 3]], m='Inner')
        for t in (.067, -.067): g.quad('Inner', [(t, .05, z+.012), (t, -o-.02, z+.012), (t, -o-.02, z+h-.012), (t, .05, z+h-.012)], k)
        if j < n+1:
            for q in range(0, min(j, n)+1): arm(-s*q, z, .80 if q == j else 1.06)
    return g.mesh(f'InnerBracket{n}{levels}')
def rafter(g, a, b, r=.082): g.tube('Inner', [a, b], r, 7, uv='raf')

def lower():
    g = Geo(); X, Y = XS[-1], YS[-1]; zb = 10.78
    g.box('Board', (0, 0, ZT), (XS[0], Y+.42, F1), skip='-x -y -z'); g.box('Earth', (XS[0], 0, ZT), (X+.02, Y+.02, F1-.04), skip='-x -y -z')      # 어칸만 마루, 나머지는 다진 바닥
    for a, b in (((XS[0], Y+.02, ZT), (X+.55, Y+.55, F1-.05)), ((X+.02, 0, ZT), (X+.55, Y+.02, F1-.05))): g.box('Granite', a, b, skip='-z')
    for x in BX: beam(g, (x, Y+.1, zb), (x, .2, zb), .424, .518); g.lathe('Inner', [(.25, zb), (.25, F2+.02)], 16, (x, YU[-1]), 'red')      # 대들보와 그 위에 선 위층 기둥
    beam(g, (X+.1, 0, zb), (BX[1]+.2, 0, zb), .424, .518)
    column(g, XU[-1], YU[-1], F1-.03, F2+.02, .27)      # 두 층을 잇는 귀고주
    beam(g, (XU[-1]-.1, YU[-1], zb-.05), (BX[1], YU[-1], zb-.05), .22, .34, 'gbeam2', None); beam(g, (0, YU[-1], zb-.05), (BX[1], YU[-1], zb-.05), .22, .34, 'gbeam2', None, (.5, 1))
    # 위층 마루를 받치는 귀틀. 계단 구멍은 upper_floor에서 비운다
    for y in (.0, YU[-1]-.02): beam(g, (0, y, F2-.065), (XU[-1], y, F2-.065), .27, .37, 'gbeam2', None, (.5, 1))
    for x in (XU[-1],): beam(g, (x, 0, F2-.065), (x, YU[-1], F2-.065), .27, .37, 'gbeam2', None, (.5, 1))
    # 처마 안쪽: 내목도리, 서까래와 개판
    y0, y1, z0, z1 = 3.05, 4.62, 12.385, 11.955; yd, d = Y-ST*2, X-Y
    g.tube('Inner', [(0, yd, 12.10), (yd+d, yd, 12.10)], .17, 10, uv='dori'); g.tube('Inner', [(yd+d, 0, 12.10), (yd+d, yd, 12.10)], .17, 10, uv='dori')
    for t in (11.56, 11.24): g.box('Inner', (0, yd-.07, t), (yd+d+.07, yd+.07, t+.27), 'noerok', skip='-x'); g.box('Inner', (yd+d-.07, 0, t), (yd+d+.07, yd-.07, t+.27), 'noerok', skip='-y +y'); [g.solid('verm', q, [[0, 1, 2, 3]], m='Inner') for q in ([(0, yd-.073, t), (yd+d, yd-.073, t), (yd+d, yd-.073, t+.05), (0, yd-.073, t+.05)], [(yd+d-.073, 0, t), (yd+d-.073, yd, t), (yd+d-.073, yd, t+.05), (yd+d-.073, 0, t+.05)])]
    for i in range(34): x = (i+.5)*.33; k = max(y0, x-d); rafter(g, (x, y1, z1), (x, k, z1+(z0-z1)*(y1-k)/(y1-y0))) if k < y1-.1 and x < y1+d else None
    for i in range(14): y = (i+.5)*.33; k = max(y0, y); rafter(g, (y1+d, y, z1), (k+d, y, z1+(z0-z1)*(y1-k)/(y1-y0))) if k < y1-.1 else None
    gae(g, [(0, y0, z0), (y0+d, y0, z0), (y1+d, y1, z1), (0, y1, z1)], .10); gae(g, [(y0+d, 0, z0), (y1+d, 0, z1), (y1+d, y1, z1), (y0+d, y0, z0)], .10); beam(g, (y1+d, y1, z1+.02), (y0+d-.1, y0-.1, z0+.02), .24, .30, 'gbeam', 'gunder', (.45, 1))      # 추녀 뒷몸
    quarter(g.mesh('In1Frame')); spread('In1Bracket', 2, .37, XS, YS, 9.70, 1)
def gae(g, p, up):      # 개판: 서까래 위의 널. 결이 서까래를 가로지른다
    p = [Vector(q)+Vector((0, 0, up)) for q in p]; e = (p[1]-p[0]).normalized(); h = [q-p[0] for q in p]; n = e.cross((p[2]-p[0]).normalized()).normalized(); f = n.cross(e); x0, y0, w, hh = REG['gae']; L = max(1, max(abs(q.dot(e)) for q in h)/2.); H = max(abs(q.dot(f)) for q in h)
    m = max(1, ceil(L)); P = lambda t, s: (p[0].lerp(p[1], t)).lerp(p[3].lerp(p[2], t), s)
    for i in range(m): g.quad('Inner', [P(i/m, 0), P((i+1)/m, 0), P((i+1)/m, 1), P(i/m, 1)], uvr('gae'))
def spread(name, n, th, xs, ys, z, levels):
    """안쪽 공포를 네 면에 늘어놓는다. 기둥 자리는 보를 받치는 낮은 것, 귀는 비스듬히"""
    A, B = inner(n, th), inner(n, th, levels); X, Y = xs[-1], ys[-1]
    def run(cols, f):
        for u in bracket_u(cols):
            if abs(abs(u)-cols[-1]) > .01: f(B if any(abs(abs(u)-c) < .01 for c in cols) else A, u)
    run(xs, lambda m, u: (place(m, (u, Y, z), 0, name=name), place(m, (u, -Y, z), pi, name=name))); run(ys, lambda m, u: (place(m, (X, u, z), -pi/2, name=name), place(m, (-X, u, z), pi/2, name=name)))
    for sx in (1, -1):
        for sy in (1, -1): place(A, (sx*X, sy*Y, z), atan2(-sx, sy), (1, 1.36, 1), name=name)

def upper():
    g = Geo(); X, Y = XU[-1], YU[-1]; zb = 15.50; ym, xm, zm = 1.446, 8.8, 16.95; yn, xn = Y-ST*2, X-ST*2
    for x in BX:
        beam(g, (x, Y+.05, zb), (x, .2, zb), .401, .462); y0, y1 = .28, ym-.02
        for s in (.05, -.05): g.quad('Inner', [(x+s, .2, zb), (x+s, Y-.1, zb), (x+s, Y-.1, 15.92), (x+s, .2, 15.92)], uvr('npan'))      # 보 위의 널판과 중방
        beam(g, (x, Y-.05, 16.14), (x, .2, 16.14), .20, .22, 'gbeam2', None); g.box('Inner', (x-.15, ym-.16, zb), (x+.15, ym+.16, 16.42), 'red', skip='-z +z')      # 동자주
        g.box('Inner', (x-.24, ym-.26, 16.22), (x+.24, ym+.26, 16.40), 'leaf'); beam(g, (x, ym+.34, 16.83), (x, 0, 16.83), .308, .447, 'gbeam2', 'gunder', (0, .5))      # 종보
        g.box('Inner', (x-.24, 0, 16.16), (x+.24, .26, 16.385), 'leaf', skip='-y'); g.solid('leaf', [(x-.24, .26, 16.16), (x+.24, .26, 16.16), (x+.24, 0, 16.16), (x-.24, 0, 16.16)], [[0, 1, 2, 3]], m='Inner')      # 고주 머리의 주두
        p = [(0, 0), (.50, 0), (.56, .10), (.42, .20), (.46, .30), (.30, .40), (.32, .52), (.17, .62), (.16, .74), (0, .74)]; k = uvr('paeryeon', .5, 0, 1, 1); U = lambda a, b: (k[0][0]+(k[1][0]-k[0][0])*a/.56, k[0][1]+(k[2][1]-k[0][1])*b/.74)      # 파련대공
        for s in (.08, -.08): g.add('Inner', [(x+s, a, 16.83+b) for a, b in p], [list(range(len(p)))], [[U(a, b) for a, b in p]])
        v = [(x+s, a, 16.83+b) for s in (.08, -.08) for a, b in p]; N = len(p); g.solid('white', v, [[i, i+1, i+1+N, i+N] for i in range(1, N-2)], m='Inner')
    beam(g, (X+.05, 0, zb), (BX[1]+.2, 0, zb), .401, .462)
    for s in (.05, -.05): g.quad('Inner', [(BX[1]+.2, s, zb), (X-.1, s, zb), (X-.1, s, 15.92), (BX[1]+.2, s, 15.92)], uvr('npan'))
    beam(g, (X-.05, 0, 16.14), (BX[1]+.2, 0, 16.14), .20, .22, 'gbeam2', None); g.box('Inner', (xm-.15, 0, zb), (xm+.15, .15, 16.70), 'red', skip='-z +z -y')
    for x in BX:      # 심고주에 앞뒤로 붙은 네모 기둥(문선)
        g.box('Inner', (x-.09, .22, F2), (x+.09, .44, zb-.44), 'red', skip='-y -z +z')
    # 중도리, 종도리와 그 밑의 장여. 가운데 칸 장여 밑에 상량문
    g.tube('Inner', [(0, ym, zm), (xm+.32, ym, zm)], .20, 12, uv='dori'); g.tube('Inner', [(xm, 0, zm), (xm, ym+.32, zm)], .20, 12, uv='dori'); g.box('Inner', (0, ym-.065, 16.55), (xm+.25, ym+.065, 16.80), 'noerok', skip='-x'); g.box('Inner', (xm-.065, 0, 16.55), (xm+.065, ym+.25, 16.80), 'noerok', skip='-y')
    for z, r in ((16.55, .10), (16.45, .16), (16.32, .12), (16.24, .04)): g.lathe('Inner', [(r*.8, z), (r, z-.05), (r*.6, z-.10)], 12, (xm, ym), 'verm' if r > .13 else 'leaf')      # 외기도리가 만나는 곳의 달동자
    g.tube('Inner', [(0, 0, 17.75), (7.62, 0, 17.75)], .20, 12, uv='dori'); g.box('Inner', (BX[0]+.1, 0, 17.27), (7.55, .075, 17.57), 'noerok', skip='-y -x'); beam(g, (0, 0, 17.18), (BX[1]+.4, 0, 17.18), .278, .34, 'gbeam2', 'gunder', (.5, 1))
    for x in np.arange(.55, 7.4, 1.1): g.box('Inner', (x-.10, 0, 17.17), (x+.10, .10, 17.28), 'leaf', skip='-y -z +z')
    # 내목도리와 장여
    g.tube('Inner', [(0, yn, 16.60), (xn, yn, 16.60)], .19, 12, uv='dori'); g.tube('Inner', [(xn, 0, 16.60), (xn, yn, 16.60)], .19, 12, uv='dori')
    for t in (16.14, 15.82): g.box('Inner', (0, yn-.07, t), (xn+.07, yn+.07, t+.26), 'noerok', skip='-x'); g.box('Inner', (xn-.07, 0, t), (xn+.07, yn-.07, t+.26), 'noerok', skip='-y +y'); [g.solid('verm', q, [[0, 1, 2, 3]], m='Inner') for q in ([(0, yn-.073, t), (xn, yn-.073, t), (xn, yn-.073, t+.05), (0, yn-.073, t+.05)], [(xn-.073, 0, t), (xn-.073, yn, t), (xn-.073, yn, t+.05), (xn-.073, 0, t+.05)])]
    # 연등천장: 서까래와 개판. 네 모서리는 추녀에서 끊는다
    y1, x1, z0, z1, z2 = 4.20, 11.57, 17.98, 17.19, 16.235; xr = 7.5; L = lambda a, b, t: tuple(np.array(a)+(np.array(b)-np.array(a))*t); s = .33
    for i in range(36):
        x = (i+.5)*s
        if x < xm: a = max(0, (x-xr)/(xm-xr))*ym; rafter(g, (x, a, z0+(z1-z0)*a/ym), (x, ym+.12, z1-.03))
        b = max(ym, ym+(x-xm)*(y1-ym)/(x1-xm))
        if b < y1-.12: rafter(g, (x, b, z1+(z2-z1)*(b-ym)/(y1-ym)), (x, y1, z2))
    for i in range(13):
        y = (i+.5)*s
        if y < ym: a = xr+(xm-xr)*y/ym; rafter(g, (a, y, z0+(z1-z0)*(a-xr)/(xm-xr)), (xm+.12, y, z1-.03))
        b = max(xm, xm+(y-ym)*(x1-xm)/(y1-ym))
        if b < x1-.12: rafter(g, (b, y, z1+(z2-z1)*(b-xm)/(x1-xm)), (x1, y, z2))
    A, B, C_, E = (0, 0, z0), (xr, 0, z0), (xm, ym, z1), (0, ym, z1); u = .10
    gae(g, [E, C_, B, A], u); gae(g, [(0, y1, z2), (x1, y1, z2), C_, E], u); gae(g, [(xm, 0, z1), C_, B, (xr, 0, z0)], u); gae(g, [(x1, 0, z2), (x1, y1, z2), C_, (xm, 0, z1)], u)
    beam(g, (x1, y1, z2+.04), (xm-.15, ym-.15, z1+.05), .26, .32, 'gbeam', 'gunder', (.45, 1)); beam(g, (xm, ym, z1+.02), (xr, .0, z0), .16, .16, 'gbeam', 'gunder', (.45, 1))
    # 창 밑의 널벽과 문지방 안쪽, 창방 안쪽 면은 band가 만든다
    for q in ([(0, Y-.09, F2), (X-.09, Y-.09, F2), (X-.09, Y-.09, 12.90), (0, Y-.09, 12.90)], [(X-.09, 0, F2), (X-.09, Y-.09, F2), (X-.09, Y-.09, 12.90), (X-.09, 0, 12.90)]):
        a, b = Vector(q[0]), Vector(q[1]); m = max(1, round((b-a).length/1.6)); [g.quad('Inner', [a.lerp(b, i/m), a.lerp(b, (i+1)/m), a.lerp(b, (i+1)/m)+Vector((0, 0, .49)), a.lerp(b, i/m)+Vector((0, 0, .49))], uvr('wallb')) for i in range(m)]
    g.box('Inner', (0, Y-.17, F2), (X-.17, Y-.08, F2+.14), 'red', skip='-x -z +y'); g.box('Inner', (X-.17, 0, F2), (X-.08, Y-.08, F2+.14), 'red', skip='-y -z +x')
    quarter(g.mesh('In2Frame')); spread('In2Bracket', 3 and 2, .305, XU, YU, 14.18, 3)
    t = Geo(); [t.quad('Inner', q, u) for q, u in (([(-BX[0]+.1, .08, 17.265), (BX[0]-.1, .08, 17.265), (BX[0]-.1, -.08, 17.265), (-BX[0]+.1, -.08, 17.265)], uvr('script')),)]; [t.box('Inner', (-BX[0]+.1, min(0, s*.08), 17.268), (BX[0]-.1, max(0, s*.08), 17.57), 'ochre', skip='-x +x -z '+('-y' if s > 0 else '+y')) for s in (1, -1)]; place(t.mesh('In2Script'))

def floors():
    """위층 바닥: 계단 구멍을 비운 장마루와 밑에서 받치는 동귀틀. 나무 계단과 난간"""
    g = Geo(); X, Y = XU[-1]-.08, YU[-1]-.08; x0, x1, y0, y1 = HOLE; t = .065
    for a, b in (((-X, -Y), (x0, Y)), ((x1, -Y), (X, Y)), ((x0, -Y), (x1, y0)), ((x0, y1), (x1, Y))): g.quad('Board', [(a[0], a[1], F2), (b[0], a[1], F2), (b[0], b[1], F2), (a[0], b[1], F2)]); g.quad('Board', [(a[0], b[1], F2-t), (b[0], b[1], F2-t), (b[0], a[1], F2-t), (a[0], a[1], F2-t)])
    for x in np.arange(-10.0, 10.3, 1.0):
        for s in (1, -1):
            a, b = sorted((s*.13, s*(Y-.05)))
            for p, q in (((a, y0-.1), (y1+.1, b)) if s > 0 and x0-.12 < x < x1+.12 else ((a, b),)): g.box('Inner', (x-.108, p, F2-t-.185), (x+.108, q, F2-t), 'noerok', skip='+z'); g.solid('verm', [(x-.05, p, F2-t-.187), (x+.05, p, F2-t-.187), (x+.05, q, F2-t-.187), (x-.05, q, F2-t-.187)], [[0, 1, 2, 3]], m='Inner')
    for a, b in (((x0-.10, y0-.10), (x1+.10, y0)), ((x0-.10, y1), (x1+.10, y1+.10)), ((x0-.10, y0), (x0, y1)), ((x1, y0), (x1+.10, y1))): g.box('Inner', (*a, F2-t-.22), (*b, F2), 'red')
    f = Geo(); a, b, c, d = STAIR; n = 17; z0 = F1-.04; h = (F2-z0)/n; w = (a-b)/n      # 계단: 옆판 둘과 디딤판
    for y in (c, d): p, q = Vector((a+.12, y, z0+.02)), Vector((b+.05, y, F2-.02)); f.bar('Inner', p, q, .08, .30, 'red')
    for i in range(1, n): x = a-w*(i-1); f.box('Board', (x-w-.03, c+.03, z0+h*i-.045), (x, d-.03, z0+h*i))
    rail = lambda P, z=.84: [f.tube('Inner', [Vector(p)+Vector((0, 0, k)) for p in P], r, 6, 'red') for k, r in ((z, .036), (z*.52, .024))]
    for y in (c, d): P = [Vector((a-w*k, y, z0+h*(k+.6))) for k in (.3, 8, n-2.2)]; [f.box('Inner', (p.x-.035, y-.035, p.z-.2), (p.x+.035, y+.035, p.z+.90), 'red') for p in P]; rail(P)
    R = [(x0+.05, y0-.05, F2), (x1+.05, y0-.05, F2), (x1+.05, y1+.05, F2), (x0+.05, y1+.05, F2)]; [f.box('Inner', (x-.04, y-.04, F2), (x+.04, y+.04, F2+.92), 'red') for x, y, _ in R+[((x0+x1)/2, y0-.05, 0), ((x0+x1)/2, y1+.05, 0)]]; [rail((p, q)) for p, q in zip(R, R[1:])]
    place(g.mesh('In2Floor')); place(f.mesh('In1Stair')); l = Geo()
    for sx in (1, -1):      # 밤에 켜는 사방등. 사진에는 없고 연출이다
        for x in BX:
            for z, y in ((F2, -.62), (F2, .66), (F1-.03 if x > 4 else F1, -.62)): c0 = (sx*x, y); [l.box('Inner', (c0[0]-.13, c0[1]-.13, z+k), (c0[0]+.13, c0[1]+.13, z+k+.03), 'black') for k in (0, .40)]; [l.box('Inner', (c0[0]+u*.115-.012, c0[1]+v*.115-.012, z), (c0[0]+u*.115+.012, c0[1]+v*.115+.012, z+.42), 'black') for u in (1, -1) for v in (1, -1)]; l.box('Lamp', (c0[0]-.105, c0[1]-.105, z+.03), (c0[0]+.105, c0[1]+.105, z+.40), skip='-z +z')
    place(l.mesh('In0Lantern'))

def leaves():
    """위층 창의 널문. 바깥 면에 태극, 안쪽 면에 띳장과 고리. 경첩을 원점에 두어 화면에서 안으로 연다"""
    W = {}; i = 0; H = .54
    def leaf(w, s):      # s: 경첩이 있는 쪽(+1이면 문짝이 +x로 뻗는다). 바깥이 -y
        k = (round(w, 3), s)
        if k in W: return W[k]
        g = Geo(); a, b = sorted((0, s*w)); g.quad('Deco', [(a, -.022, 0), (b, -.022, 0), (b, -.022, H), (a, -.022, H)], uvr('taeguk')); g.quad('Inner', [(b, .022, 0), (a, .022, 0), (a, .022, H), (b, .022, H)], uvr('leafin')); g.box('Inner', (a, -.022, 0), (b, .022, H), 'red', skip='-y +y')
        for z in (.09, .40): g.box('Inner', (a+.05, .022, z), (b-.05, .058, z+.06), 'red', skip='-y'); g.box('Iron', (min(0, s*.17), .056, z+.012), (max(0, s*.17), .064, z+.048), skip='-y')
        x = s*(w-.10); g.lathe('Iron', [(.052, 0), (.052, .012), (0, .014)], 8, smooth=False, tf=Matrix.Translation((x, .022, H/2)) @ Matrix.Rotation(-pi/2, 4, 'X')); g.tube('Iron', [Vector((x+cos(t)*.034, .044, H/2-.035+sin(t)*.034)) for t in np.linspace(0, 2*pi, 9)], .006, 5)
        W[k] = g.mesh(f'Leaf{len(W)}'); return W[k]
    for rz, cols, o in ((0, XU, YU[-1]), (pi, XU, YU[-1]), (pi/2, YU, XU[-1]), (-pi/2, YU, XU[-1])):
        M = Matrix.Rotation(rz, 4, 'Z'); c = sorted(set([-q for q in cols]+list(cols)))
        for a, b in zip(c, c[1:]):
            a, b = a+.24, b-.24; n = {True: 8, False: 4}[b-a > 5] if b-a > 2.8 else 3; w = (b-a)/n
            for j in range(n): s = 1 if j % 2 == 0 else -1; x = a+w*j+.047 if s > 0 else a+w*(j+1)-.047; place(leaf(w-.094, s), tuple(M @ Vector((x, -o-.02, 12.95))), rz, name=f'leaf_{"L" if s > 0 else "R"}_{i}'); i += 1
def build(): lower(); upper(); floors(); leaves()
