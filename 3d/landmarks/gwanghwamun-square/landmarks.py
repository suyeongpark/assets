"""광장 둘레의 이름난 건물. 바닥 모양은 OpenStreetMap, 높이는 지도와 공개 자료, 벽면의 칸은 사진을 보고 만들었다.
  자리는 광장의 (u, v, z). 상표, 간판, 로고는 넣지 않았다."""
from kit import *
from site_plan import *
from plaza import flat, wall, inset, area2, rail
mat('SejongStone', (.45, .435, .405), .85); mat('SejongDark', (.105, .098, .092), .6); mat('SejongRoof', (.10, .12, .115), .7); mat('Lattice', (.045, .036, .030), .5, emit=(1, .66, .34)); mat('Relief', (.55, .535, .50), .82)
mat('GovStone', (.47, .46, .44), .8); mat('WinDark', (.022, .026, .032), .12, .2, emit=(1, .86, .62)); mat('WinBlue', (.05, .085, .11), .08, .4, emit=(.95, .92, .82)); mat('WinMedia', (.040, .030, .024), .12, .3, emit=(.35, .6, 1)); mat('WinBrown', (.040, .030, .024), .12, .3, emit=(1, .84, .60))
mat('KyoboTile', (.23, .115, .075), .6); mat('KyoboTile2', (.30, .16, .105), .6); mat('TanStone', (.47, .37, .27), .75); mat('Cream', (.60, .52, .39), .8); mat('CreamDark', (.36, .30, .21), .8); mat('LightPanel', (.60, .62, .63), .45, .2); mat('EmbassyWall', (.43, .41, .37), .8); mat('MuseumFin', (.66, .68, .69), .4, .3); mat('DarkFrame', (.085, .095, .115), .5, .3)
mat('MediaWall', (.02, .02, .025), .25, emit=(.35, .6, 1)); mat('MediaStone', (.52, .505, .47), .85, emit=(.35, .6, 1)); mat('CopperRoof', (.07, .085, .082), .7)
def edges(P):
    if area2(P) < 0: P = P[::-1]
    for a, b in zip(P, P[1:]+P[:1]):
        L = hypot(b[0]-a[0], b[1]-a[1])
        if L > .05: d = ((b[0]-a[0])/L, (b[1]-a[1])/L); yield a, d, (d[1], -d[0]), L
def slab(g, m, P, z0, z1, top=True, bottom=False, roof=None):
    if area2(P) < 0: P = P[::-1]
    n = len(P); g.add(m, [(*p, z) for z in (z0, z1) for p in P], [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)])
    if top: flat(g, roof or m, P, z=z1)
    if bottom: flat(g, m, P, z=z0); b = g.b[m]; k = len(P); 
def obox(g, m, a, d, n, s0, s1, e0, e1, z0, z1, skip=''):      # 벽을 따라 s0~s1, 바깥으로 e0~e1인 상자
    P = [(a[0]+d[0]*s+n[0]*e, a[1]+d[1]*s+n[1]*e) for s, e in ((s0, e1), (s1, e1), (s1, e0), (s0, e0))]; V = [(*p, z) for z in (z0, z1) for p in P][::1]; F = [[0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]; g.add(m, V, F)
def facade(g, P, z0, z1, nf, bay, stone, glass, band=.34, bd=.25, pier=.5, pd=.4, off=0, ends=True, top=True, roof='SejongRoof', lobby=0., media=None):
    """유리 벽 위에 층마다 가로 띠, 칸마다 세로 기둥을 붙인다. 유리의 uv는 (칸, 층)이라 밤에 창마다 불을 켤 수 있다"""
    H = (z1-z0)/nf
    for q, (a, d, n, L) in enumerate(edges(P)):
        nb = max(1, round(L/bay)); w = L/nb; c = lambda s, z: (a[0]+d[0]*s, a[1]+d[1]*s, z); g.quad(media if media and n[0] < -.9 else glass, [c(0, z0), c(L, z0), c(L, z1), c(0, z1)], [(q*37, 0), (q*37+nb, 0), (q*37+nb, nf), (q*37, nf)])
        if band:
            for i in range(nf+1): zc = z0+i*H; lo, hi = max(z0, zc-H*band*.5), min(z1, zc+H*band*.5); obox(g, stone, a, d, n, -bd if ends else 0, L+bd if ends else L, 0, bd, lo, hi) if hi-lo > .02 and not (lobby and i == 1 and z0 == 0) else None
        if pier:
            for i in range(nb+1):
                s = i*w; k = pier*(1.0 if 0 < i < nb else 1.0); obox(g, stone, a, d, n, max(-pd, s-k/2), min(L+pd, s+k/2), 0, pd, z0, z1)
    flat(g, roof, P if area2(P) > 0 else P[::-1], z=z1) if top else None
def parapet(g, m, P, z, h=1.2, w=.5): wall(g, m, P, z-.05, z+h, w)
def mech(g, P, z, h=4.5, m='LightPanel', k=.25):      # 옥상 기계실
    c = np.mean(P, 0); Q = [tuple(c+(np.array(p)-c)*(1-2*k)) for p in P]; slab(g, m, Q, z, z+h)
R4 = lambda u0, v0, u1, v1: [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

def fascia(g, P, z0, z1, e0, e1, e2, step=.62):
    """세종문화회관의 처마: 짙은 세로 골 판이 위로 갈수록 밖으로 기운다"""
    P = P if area2(P) > 0 else P[::-1]; A, B = inset(P, -e0), inset(P, -e1); C = inset(P, -e2); n = len(P); f = lambda Q, R, za, zb, m: g.add(m, [(*p, za) for p in Q]+[(*p, zb) for p in R], [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)])
    f(P, A, z0-.0, z0, 'SejongDark'); f(A, A, z0, z0+.7, 'SejongStone'); f(A, B, z0+.7, z1-1.0, 'SejongDark'); f(B, C, z1-1.0, z1-.9, 'SejongDark'); f(C, C, z1-.9, z1, 'SejongStone'); flat(g, 'SejongRoof', C, z=z1)
    for i in range(n):
        a0, a1, b0, b1 = np.array(A[i]), np.array(A[(i+1) % n]), np.array(B[i]), np.array(B[(i+1) % n]); L = np.linalg.norm(a1-a0); k = int(L/step); d = (a1-a0)/L; o = np.array([d[1], -d[0]])
        for j in range(1, k): t = j/k; p, q = a0+(a1-a0)*t, b0+(b1-b0)*t; w = d*.10; h = o*.16; g.add('SejongDark', [(*(p-w), z0+.7), (*(p+w), z0+.7), (*(p+h), z0+.62), (*(q-w), z1-1), (*(q+w), z1-1), (*(q+h), z1-1.08)], [[0, 2, 5, 3], [2, 1, 4, 5]])
def octcol(g, u, v, r, z0, z1): g.lathe('SejongStone', [(r*1.0, z0), (r*.94, z1-1.4), (r*1.02, z1-1.3), (r*1.02, z1)], 8, (u, v), smooth=False, a0=pi/8); g.box('SejongStone', (u-r*1.25, v-r*1.25, z0), (u+r*1.25, v+r*1.25, z0+.35))
def lattice_wall(g, a, b, z0, z1, out):
    """창살 유리벽: 바탕 유리와 격자. 밤에는 안에서 불이 비친다"""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b-a); d = (b-a)/L; n = np.array(out, float); c = lambda s, z, e=0: (*(a+d*s+n*e), z); g.quad('Lattice', [c(0, z0), c(L, z0), c(L, z1), c(0, z1)][::1 if d[1]*n[0]-d[0]*n[1] > 0 else -1], [(0, 0), (L/3, 0), (L/3, 4), (0, 4)][::1 if d[1]*n[0]-d[0]*n[1] > 0 else -1])
    for i in range(int(L/1.5)+1): s = i*L/int(L/1.5); obox(g, 'SejongDark', a, d, n, s-.07, s+.07, 0, .18, z0, z1)
    for z in np.arange(z0, z1+.1, 1.5): obox(g, 'SejongDark', a, d, n, 0, L, 0, .16, z-.05, z+.05)
    for i in range(int(L/6)): s = (i+.5)*L/int(L/6); obox(g, 'SejongStone', a, d, n, s-.3, s+.3, 0, .3, z0, z1)
def melody(g, m, F, s, seed=0):
    """벽의 돋을새김: 소리가 산과 물을 지나 퍼지는 모습을 물결 띠와 고리로 그린 새 도안. 실제 벽의 부조와는 관계없다"""
    n = 130; X, Z = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); h = np.full_like(X, -1.); r = np.random.default_rng(seed)
    for i in range(9):      # 다섯 줄 악보처럼 흐르는 띠. 가운데로 갈수록 크게 물결친다
        t = i-4; amp = .20*np.exp(-(X/.62)**2); c = t*.135+amp*np.sin(X*5.2+t*.32+seed)*(1-.08*abs(t))+.05*np.sin(X*2.1+1); w = .030+.020*np.cos(X*3+i*1.3+seed)**2; end = .92-.05*abs(t)-np.abs(X); e = np.minimum(w-np.abs(Z-c), end*.6); h = np.maximum(h, np.where(e > 0, np.sqrt(np.clip(1-(1-np.clip(e/w, 0, 1))**2, 0, 1))*.045, -.05))
    for i in range(7):      # 띠 위에 얹힌 고리와 구슬
        x = -.72+.24*i; t = int(r.integers(-3, 4)); z = t*.135+.20*np.exp(-(x/.62)**2)*np.sin(x*5.2+t*.32+seed)*(1-.08*abs(t))+.05*np.sin(x*2.1+1); R = .075+.030*r.random(); d = np.hypot(X-x, Z-z); h = np.where(d < R+.028, np.maximum(.030*(d < R), .075*np.sqrt(np.clip(1-((d-R*.86)/.030)**2, 0, 1))), h); h = np.maximum(h, np.where(d < R*.42, .085*np.sqrt(np.clip(1-(d/(R*.42))**2, 0, 1)), -1))
    i = np.arange(n*n).reshape(n, n); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); k = h.ravel(); q = q[(k[q].max(1) > 0)]; use = np.unique(q); mp = -np.ones(n*n, int); mp[use] = np.arange(len(use)); g.add(m, [F(x*s, z*s, max(y, -.02)*s*.62) for x, z, y in zip(X.ravel()[use], Z.ravel()[use], k[use])], mp[q].tolist(), None, True)
def sejong():
    """세종문화회관: 대극장(1978, 엄덕문)과 작은 극장 묶음, 그 사이의 넓은 계단"""
    g = Geo(); E, W, S, N = -54.4, -127.7, 143.6, 216.8; Z = 17.0; c = 10.5; D = 7.0      # 큰 건물
    g.box('SejongStone', (W, S-.6, -.2), (E+.9, N+.6, 1.0)); [g.box('SejongStone', (E+.9+i*.42, S+c, -.2), (E+1.32+i*.42, N-c, .84-i*.2)) for i in range(4)]
    for v0, v1 in ((S, S+c), (N-c, N)): g.box('SejongStone', (E-c, v0, 0), (E, v1, Z))
    g.box('SejongStone', (W, S, 0), (-98.4, N, Z)); g.box('SejongDark', (-98.5, S+D, 1), (E-D-.1, N-D, Z)); g.quad('SejongStone', [(-98.4, S, 1.01), (E, S, 1.01), (E, N, 1.01), (-98.4, N, 1.01)]); g.quad('SejongDark', [(-98.4, N, Z-.01), (E, N, Z-.01), (E, S, Z-.01), (-98.4, S, Z-.01)])
    lattice_wall(g, (E-D, S+c), (E-D, N-c), 1, Z, (1, 0)); lattice_wall(g, (-98.4, S+D), (E-c, S+D), 1, Z, (0, -1)); lattice_wall(g, (E-c, N-D), (-98.4, N-D), 1, Z, (0, 1))
    for i in range(6): octcol(g, E-1.1, S+c+(N-S-2*c)*(i+.5)/6, 1.02, 1, Z)
    for i in range(4): u = -98.4+3+(E-c+98.4-3)*(i+.35)/4; octcol(g, u, S+1.2, 1.02, 1, Z); octcol(g, u, N-1.2, 1.02, 1, Z)
    melody(g, 'Relief', lambda x, z, d: (E+d, S+c/2+x, 9.2+z), 4.4); melody(g, 'Relief', lambda x, z, d: (E+d, N-c/2+x, 9.2+z), 4.4, 2); melody(g, 'Relief', lambda x, z, d: (E-c/2+x, S-d, 9.2+z), 4.4, 4)
    [g.box('WinDark', (W+3+i*3.6, N-.02, z), (W+4.3+i*3.6, N+.03, z+1.5)) for i in range(7) for z in (4, 8.2, 12.4)]
    fascia(g, R4(W, S, E, N), Z, 24.2, 1.0, 4.4, 4.8); g.box('SejongStone', (-126, S+3.5, 24.2), (E-13, N-3.5, 29.4)); slab(g, 'CopperRoof', R4(-125.4, S+4.1, E-13.6, N-4.1), 29.4, 29.9); g.box('SejongStone', (E-13, S+20, 24.2), (E-7, S+30, 27)); g.box('SejongStone', (E-13, N-26, 24.2), (E-8, N-18, 26.4))
    slab(g, 'SejongStone', R4(-154.4, 137.4, W, 211), 0, 38); g.box('SejongStone', (-150, 150, 38), (-130, 200, 43.5)); slab(g, 'SejongStone', R4(-177, 137.4, -154.4, 171), 0, 22); slab(g, 'SejongStone', R4(-177, 171, -154.4, 212), 0, 26)
    [g.box('SejongRoof', (a+.5, b+.5, z), (c_-.5, d-.5, z+.06)) for a, b, c_, d, z in ((-154.4, 137.4, W, 211, 38), (-150, 150, -130, 200, 43.5), (-177, 137.4, -154.4, 171, 22), (-177, 171, -154.4, 212, 26))]
    # 작은 건물(체임버홀과 미술관)
    e, w, s, n = -55.6, -93.2, 79.6, 109.2; z = 13.5; g.box('SejongStone', (w, s-1.5, 0), (e+1.5, n+1.5, 3.6)); rail(g, [(w, s-1.4), (e+1.4, s-1.4), (e+1.4, n+1.4)], 3.6); g.box('Lattice', (e+1.46, s+2, .5), (e+1.52, n-2, 3.0))
    for v0, v1 in ((s, s+4.5), (n-4.5, n)): g.box('SejongStone', (e-4.5, v0, 3.6), (e, v1, z))
    g.box('SejongDark', (w+1, s+3.5, 3.6), (e-3.6, n-3.5, z)); g.box('MediaWall', (e-1.2, s+7.6, 5.2), (e-.7, n-7.6, 12.4)); g.box('SejongDark', (e-1.6, s+7.2, 4.8), (e-1.2, n-7.2, 12.8)); lattice_wall(g, (w+1, s+3.5), (e-4.5, s+3.5), 3.6, z, (0, -1)); lattice_wall(g, (e-4.5, n-3.5), (w+1, n-3.5), 3.6, z, (0, 1)); [octcol(g, u, y, .75, 3.6, z) for u in (-88, -78, -68) for y in (s+.9, n-.9)]
    fascia(g, R4(w, s, e, n), z, 19.4, .7, 3.2, 3.5); g.box('SejongStone', (w+3, s+4, 19.4), (e-7, n-4, 23.6)); g.box('CopperRoof', (w+3.5, s+4.5, 23.6), (e-7.5, n-4.5, 23.9)); slab(g, 'SejongStone', R4(-128, 79.6, w, 144.6), 0, 24); g.box('SejongRoof', (-127.4, 80.2, 24), (w-.6, 144, 24.06)); g.box('SejongStone', (-126, 84, 24), (-100, 112, 31))
    # 두 건물 사이의 큰 계단
    u0, u1, k = -57.5, -77.5, 36; [g.box('Curb', (u0-(i+1)*(u0-u1)/k, 111.2, 0), (u0-i*(u0-u1)/k, 143.0, (i+1)*6.0/k), skip='-z -y +y -x') for i in range(k)]; g.box('Curb', (-93.2, 109.2, 0), (u1, 143.6, 6.0)); [g.tube('Steel', [(u0, v, 1.0), (u1, v, 7.0)], .035, 6) or [g.box('Steel', (u0-(u0-u1)*t-.03, v-.03, 6*t), (u0-(u0-u1)*t+.03, v+.03, 6*t+1)) for t in np.arange(9)/8] for v in (119.2, 127.1, 135.0)]; g.box('SejongStone', (u1-1, 110.6, 0), (u0, 111.2, 2.2)); [g.box('WinDark', (-93.3, 113+i*5, 6.6), (-93.1, 117+i*5, 10.5)) for i in range(6)]
    return g
def government():
    """정부서울청사: 1970년, 19층 84m. 흰 세로 기둥 사이로 어두운 유리"""
    g = Geo(); P = R4(-166.5, 388.0, -137.4, 491.5); facade(g, P, 5.0, 80.5, 18, 5.25, 'GovStone', 'WinDark', .20, .10, 1.55, 1.15, roof='SejongRoof', top=False); slab(g, 'GovStone', inset(P, -1.35), 80.5, 84.0, roof='SejongRoof'); parapet(g, 'GovStone', inset(P, -1.35), 84, 1.0); mech(g, P, 84, 6, 'GovStone', .22)
    facade(g, inset(P, 1.4), 0, 5.0, 1, 5.25, 'GovStone', 'WinDark', 0, .1, .7, 1.6, top=False); slab(g, 'GovStone', R4(-137.5, 424, -126, 455), 4.4, 5.6, bottom=True); [g.box('GovStone', (-127.4, v-.5, 0), (-126.4, v+.5, 4.4)) for v in (425.5, 434.5, 444.5, 453.5)]
    for Q, h in ((R4(-204.5, 366.2, -168.7, 405.8), 27), (R4(-205.2, 469.6, -184.7, 499.6), 27), (R4(-191.5, 406, -166.6, 469.6), 13)): facade(g, Q, 0, h, max(2, round(h/4)), 4.2, 'GovStone', 'WinDark', .4, .2, .7, .35)
    # 광장 쪽의 흰 울타리와 문
    L = [(-126, 372), (-72, 383), (-64, 440), (-66, 462)]
    for a, b in zip(L, L[1:]):
        a, b = np.array(a, float), np.array(b, float); D = np.linalg.norm(b-a); d = (b-a)/D; m = np.array([d[1], -d[0]]); k = int(D/3.2)
        for i in range(k):
            if a[0] == -72 and 7 < i < 11: continue
            p = a+d*D*i/k; g.box('White2', (p[0]-.22, p[1]-.22, 0), (p[0]+.22, p[1]+.22, 2.0)); q = p+d*D/k; obox(g, 'White2', p, d, m, .2, D/k-.2, -.12, .12, 0, .5); obox(g, 'White2', p, d, m, .2, D/k-.2, -.04, .04, 1.6, 1.7); [obox(g, 'White2', p, d, m, .3+j*.27, .33+j*.27, -.02, .02, .5, 1.6) for j in range(10)]
    g.box('White2', (-73.5, 404, 0), (-69, 408.5, 3.2)); g.box('WinDark', (-68.98, 404.6, 1), (-68.94, 407.9, 2.5)); g.box('SejongRoof', (-74, 403.5, 3.2), (-68.5, 409, 3.45)); return g
def museum():
    """대한민국역사박물관: 8층 32m. 흰 가로 살로 감싼 앞면과 큰 영상 화면"""
    g = Geo(); P = R4(69.0, 297.7, 92.6, 357.4); facade(g, P, 0, 29.0, 7, 4.2, 'MuseumFin', 'WinBlue', .16, .3, .16, .32); Q = R4(92.6, 344.2, 116, 358.2); facade(g, Q, 0, 24, 6, 4.2, 'MuseumFin', 'WinBlue', .3, .25, .4, .3)
    for i in range(34): z = 9.2+i*.55; g.box('MuseumFin', (68.1, 322, z), (68.55, 357.9, z+.13)); g.box('MuseumFin', (68.1, 357.7, z), (92, 358.1, z+.13))
    for v in np.arange(322, 358.1, 5.1): g.box('MuseumFin', (68.5, v-.07, 9), (69, v+.07, 28))
    g.box('SejongDark', (67.6, 299.0, 9.6), (68.9, 321.0, 27.4)); g.box('MediaWall', (67.45, 299.6, 10.2), (67.6, 320.4, 26.8)); slab(g, 'MuseumFin', R4(67.8, 296.6, 93.4, 358.6), 29, 30.2); rail(g, [(68.4, 297.2), (68.4, 358)], 30.2, 1.2); slab(g, 'WinBlue', R4(74, 304, 90, 350), 30.2, 33.4, roof='LightPanel'); slab(g, 'MuseumFin', R4(66, 318, 69, 336), 4.4, 4.9, bottom=True); [g.lathe('Steel', [(.14, 0), (.14, 4.4)], 10, (66.6, v)) for v in (319.5, 327, 334.5)]; return g
def embassy():      # 겉모습의 덩어리만
    g = Geo(); P = R4(71.8, 216.6, 94, 276.6); facade(g, P, 0, 27, 8, 3.4, 'EmbassyWall', 'WinDark', .42, .16, 1.0, .3); parapet(g, 'EmbassyWall', P, 27, 1.0, .4); mech(g, P, 27, 3.4, 'EmbassyWall', .2); w = R4(60.5, 211, 100, 281); wall(g, 'EmbassyWall', w, 0, 2.6, .35); return g
def kt():
    """KT 광화문빌딩 웨스트: 1986년, 15층 59.4m. 황갈색 돌 띠와 띠창, 1층은 기둥만 남긴 회랑"""
    g = Geo(); P = R4(65.5, 85.6, 102.1, 175.4); P = [(65.5, 88.5), (69.0, 85.6), (98.9, 85.6), (102.1, 88.9), (102.1, 171.5), (98.9, 175.4), (69.2, 175.4), (65.5, 172)]; facade(g, P, 7.2, 56.6, 13, 5.6, 'TanStone', 'WinBrown', .46, .38, .5, .30, media='WinMedia'); slab(g, 'TanStone', inset(P, -.4), 56.4, 59.4, roof='SejongRoof'); mech(g, P, 59.4, 5, 'TanStone', .28)
    slab(g, 'WinBrown', inset(P, 4.2), 0, 7.2, top=False); flat(g, 'TanStone', P[::1] if area2(P) < 0 else P, z=7.2); [g.box('TanStone', (66.0, v-.7, 0), (67.4, v+.7, 7.2)) for v in np.arange(90, 173, 8.1)]; [g.box('TanStone', (u-.7, s, 0), (u+.7, s+1.3, 7.2)) for u in (74, 84, 94) for s in (86, 173.6)]
    return g
def kyobo():
    """교보생명빌딩: 1980년, 22층 87.1m(시저 펠리). 붉은 갈색 타일의 두 판이 어긋나 붙은 모양"""
    g = Geo()
    for A, h in ((R4(68.1, -47.9, 101.4, 45.2), 87.1), (R4(101.4, -14.3, 122.6, 22.5), 81.0)):
        P = A; facade(g, P, 9.0, h-4.2, 19, 90, 'KyoboTile', 'WinBrown', .50, .16, 0, 0, top=False); slab(g, 'KyoboTile2', inset(P, -.16), h-4.2, h, roof='SejongRoof'); parapet(g, 'KyoboTile2', inset(P, -.16), h, .8)
        for (a, d, n, L) in edges(P):      # 모서리의 굵은 기둥과 얇은 창틀
            for s in (0, L): obox(g, 'KyoboTile2', a, d, n, max(-.5, s-3.2) if s else -.5, s+3.2 if not s else s+.5, 0, .5, 0, h-4.1)
            for i in range(1, int(L/2.4)): s = i*L/int(L/2.4); obox(g, 'KyoboTile', a, d, n, s-.06, s+.06, 0, .10, 9, h-4.2)
            nb = int(L/9.3)
            for i in range(1, nb): s = i*L/nb; obox(g, 'KyoboTile2', a, d, n, s-.55, s+.55, -1.6, .3, 0, 9)
        slab(g, 'WinBrown', inset(P, 3.6), 0, 9, top=False); flat(g, 'KyoboTile2', P, z=9.0); mech(g, P, h, 5, 'KyoboTile2', .24)
    return g
def ilmin():
    """일민미술관(옛 동아일보 사옥, 1926년부터 여러 번 넓힘): 5층, 밝은 황토색 타일과 돌, 모서리의 둥근 벽"""
    g = Geo(); R = 3.4; c = (49.3+R+.2, -141.6+R); P = [(49.4, -108.6), (49.3, -138.2)]+[(c[0]-R*cos(a), c[1]-R*sin(a)) for a in np.linspace(.1, 1.45, 7)]+[(58.5, -142.4), (62.4, -146.8), (62.8, -108.6)]; P = P if area2(P) > 0 else P[::-1]; H = 20.4; slab(g, 'Cream', P, 0, H, roof='SejongRoof')
    for a, d, n, L in edges(P):
        nb = max(1, round(L/3.0)); w = L/nb
        for i in range(nb):
            for f in range(5):
                z = .9+f*3.9+(.3 if f == 0 else 0); hh = 2.9 if f == 0 else 2.15; ww = min(1.7, w*.62); s = (i+.5)*w; q = 1 if L < 2 else 2
                obox(g, 'WinDark', a, d, n, s-ww/2, s+ww/2, .0, .03, z, z+hh); obox(g, 'CreamDark', a, d, n, s-.05, s+.05, .03, .07, z, z+hh) if q == 2 else None; obox(g, 'CreamDark', a, d, n, s-ww/2, s+ww/2, .03, .07, z+hh*.62, z+hh*.62+.07); obox(g, 'Relief', a, d, n, s-ww/2-.12, s+ww/2+.12, 0, .16, z-.16, z)
        [obox(g, 'Cream', a, d, n, i*w-.24, i*w+.24, 0, .22, 5.0, H-1.6) for i in range(nb+1)] if L > 2 else None
        for z0, z1, e in ((0, .7, .2), (4.5, 5.0, .34), (H-1.7, H-1.2, .30), (H-.2, H+.5, .36)): obox(g, 'Relief', a, d, n, -e*.4, L+e*.4, 0, e, z0, z1)
    slab(g, 'WinBlue', inset(P, 2.2), H, H+3.4, roof='LightPanel'); return g
def donga():      # 일민미술관 뒤의 둥근 모서리 유리 건물(동아미디어센터)
    g = Geo(); P = [(56.2, -162.9), (56.9, -165.0), (58.1, -166.9), (59.9, -168.6), (62.1, -169.7), (64.7, -170.5), (68.6, -169.5), (114.8, -172.5), (114.8, -161.6), (109.4, -159.8), (109.4, -153.6), (68.9, -153.0), (66.5, -152.8), (63.5, -153.0), (61.1, -153.7), (59.1, -155.0), (57.6, -156.6), (56.6, -158.6), (56.2, -160.7)]
    facade(g, P, 0, 88, 20, 3.0, 'LightPanel', 'WinBlue', .22, .12, .10, .16); parapet(g, 'LightPanel', P, 88, 2.4, .3); c = (66.2, -161.8); g.lathe('WinBlue', [(9.4, 88), (9.4, 96)], 40, c); g.lathe('LightPanel', [(9.6, 96), (9.6, 97), (.1, 97)], 40, c); [g.lathe('LightPanel', [(9.4, z), (9.62, z), (9.62, z+.5), (9.4, z+.5)], 40, c, smooth=False) for z in (88, 90.6, 93.2)]; return g
def towers():
    g = Geo(); P = [(-89.4, -181.2), (-62, -180.8)]+[(-62+6*sin(a), -174.8-6*cos(a)) for a in np.linspace(.2, 1.4, 6)]+[(-56, -174), (-56.6, -128.4), (-89.4, -128.8)]; facade(g, P, 0, 82, 19, 3.6, 'LightPanel', 'WinBlue', .40, .22, 0, 0); parapet(g, 'LightPanel', P, 82, 2.6); mech(g, P, 82, 5)      # 광화문빌딩
    P = [(-91.0, -3.2), (-81, -19.4), (-50.0, -18.8), (-50.6, 15.6), (-91.0, 15.0)]; facade(g, P, 6.5, 54.5, 14, 3.0, 'DarkFrame', 'WinDark', .24, .55, .55, .75); slab(g, 'DarkFrame', inset(P, -.75), 54.5, 57); slab(g, 'WinDark', inset(P, 3), 0, 6.5, top=False); flat(g, 'DarkFrame', P, z=6.5); [g.box('DarkFrame', (-52.2, v-.5, 0), (-51.2, v+.5, 6.5)) for v in np.arange(-16, 15, 6)]; mech(g, P, 57, 4, 'DarkFrame')      # 현대해상
    P = [(-114.6, -7), (-166.5, -7.8), (-166.3, -19), (-164.6, -46), (-158.4, -57), (-116, -57.4)]; facade(g, P, 0, 97, 25, 2.6, 'LightPanel', 'WinBlue', .10, .10, .30, .55); slab(g, 'LightPanel', inset(P, -.6), 97, 101); return g      # 포시즌스 호텔
