"""석촌호수 서호의 섬에 새로 디자인한 놀이공원. 실제 매직아일랜드의 성, 바위 요새, 집, 놀이기구의 모양은 저작권과 상표 때문에 옮기지 않았다.
섬의 자리와 전체 크기만 OpenStreetMap에 맞추고 나머지는 지어냈다: 꽃잎 지붕을 포갠 누각과 달항아리 모양의 등, 다섯 봉우리 바위산과 폭포,
조각보 지붕의 가게, 연꽃 온실, 구름 놀이관, 대나무 탑, 솟대 탑. 움직이는 부분은 이름이 Ride로 시작하는 물체로 따로 두고 web/src/rides.js가 움직인다.
사람은 만들지 않는다. 탈 자리와 방향을 web/src/isle.json에 남기면 웹 화면이 사람을 앉힌다"""
import json, numpy as np
from math import pi, cos, sin, hypot, atan2, sqrt
from kit import Lined as Kit, lean
Z0 = .6                                                                 # 섬 바닥 높이
# 꽃가마 열차와 바위산을 도는 물길: (x, y, 높이). web으로도 보낸다
LOOP = [(-262, -374, 10), (-268, -386, 10), (-267, -403, 10), (-262, -420, 10), (-250, -431.5, 10), (-235, -436, 10), (-219, -433.5, 10), (-205, -425, 10), (-198, -430, 10), (-187, -434.5, 10), (-177.5, -430, 10), (-175.5, -418, 10), (-179, -403, 10), (-187, -392, 10), (-198, -388.5, 10), (-211, -386, 10), (-221, -378, 10), (-233, -372, 10.5), (-248, -369, 10.5)]
FLUME = [(-283, -444, 6.5), (-292, -434, 9.5), (-301, -430.5, 12), (-314, -428, 11.5), (-326, -420, 9), (-331, -409, 8), (-327, -397.5, 10), (-315, -395, 12), (-301, -399, 11.5), (-289.5, -406, 9), (-285.5, -418, 6.5), (-282, -432, 5.2)]
def spline(P, n):
    """닫힌 고리를 매끄럽게 잇는다"""
    P = np.array(P, float); m = len(P); o = []
    for i in range(m):
        a, b, c, d = P[i-1], P[i], P[(i+1) % m], P[(i+2) % m]
        for t in np.arange(n)/n: o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o)
def build(T):
    for a in [('IsleGround', (.42, .37, .31), 0, .92), ('IsleBank', (.30, .27, .23), 0, .95), ('IsWall', (.82, .79, .73), 0, .75), ('IsPlaster', (.80, .73, .60), 0, .8), ('IsClay', (.60, .33, .22), 0, .8), ('IsStone', (.52, .49, .45), 0, .85), ('IsRock', (.37, .36, .35), 0, .95), ('IsMoss', (.080, .135, .042), 0, .95), ('IsTimber', (.24, .125, .062), 0, .7), ('IsWin', (.10, .14, .15), 0, .15), ('IsPane', (.33, .52, .50), .1, .12), ('IsFrame', (.80, .77, .69), 0, .6), ('IsDeep', (.045, .035, .03), 0, .8),
              ('IsPersimmon', (.70, .235, .060), 0, .6), ('IsMustard', (.74, .47, .10), 0, .6), ('IsMint', (.36, .62, .50), 0, .6), ('IsPlum', (.36, .13, .22), 0, .6), ('IsTeal', (.045, .27, .29), 0, .6), ('IsPink', (.80, .42, .44), 0, .6), ('IsSlate', (.30, .31, .32), 0, .8), ('IsGold', (.78, .52, .12), .5, .35), ('IsTrack', (.78, .73, .60), .1, .45), ('IsSteel', (.78, .79, .80), .1, .45), ('IsBamboo', (.26, .47, .13), 0, .45), ('IsDark', (.05, .055, .07), 0, .5), ('IsLamp', (1, .92, .76), 0, .4), ('IsLantern', (.92, .82, .64), 0, .5), ('IsMoon', (.90, .89, .85), 0, .35), ('IsFall', (.72, .86, .90), 0, .25)]: T.mat(*a)
    CT, pts = T.CT, T.pts; Part = lean(T.Part); IP = Part('PlayIsle'); W = Kit(IP); FP = [pts(q) for q in CT['isleb']]; PATCH = ('IsPersimmon', 'IsMustard', 'IsFrame', 'IsMint', 'IsTeal', 'IsPink', 'IsPlum'); TAU = 2*pi
    # ── 도움 함수
    sides = lambda K, w, d: [(K.at(0, d/2, 0), w), (K.at(0, -d/2, pi), w), (K.at(w/2, 0, -pi/2), d), (K.at(-w/2, 0, pi/2), d)]
    arc = lambda r, a0, a1, n, c=(0, 0): [(c[0]+r*cos(a), c[1]+r*sin(a)) for a in np.linspace(a0, a1, n)]
    def pane(K, u, z, w, h, arch=True, fr='IsFrame', bars=True):
        """창: 위가 반원인 유리와 도톰한 틀, 부챗살 창살"""
        A = lambda e: [(w/2+e, -e), (-w/2-e, -e)]+[(-(w/2+e)*cos(a), h-w/2+(w/2+e)*sin(a)) for a in np.linspace(0, pi, 7)] if arch else [(w/2+e, -e), (-w/2-e, -e), (-w/2-e, h+e), (w/2+e, h+e)]
        o, i = A(.15), A(0); n = len(o); K.p.add(fr, [K.V(u+a, .08, z+b) for a, b in o]+[K.V(u+a, .08, z+b) for a, b in i]+[K.V(u+a, 0, z+b) for a, b in o], [[j, (j+1) % n, (j+1) % n+n, j+n] for j in range(n)]+[[(j+1) % n, j, j+2*n, (j+1) % n+2*n] for j in range(n)])
        K.quad('IsWin', *[(u+a, .025, z+b) for a, b in i])
        if bars:
            s = h-w/2 if arch else h*.55; K.quad(fr, (u+.03, .06, z), (u-.03, .06, z), (u-.03, .06, z+s), (u+.03, .06, z+s)); K.quad(fr, (u+w/2, .06, z+s-.03), (u-w/2, .06, z+s-.03), (u-w/2, .06, z+s+.03), (u+w/2, .06, z+s+.03))
            if arch: [K.quad(fr, (u, .06, z+s), (u+w/2*cos(a+.05), .06, z+s+w/2*sin(a+.05)), (u+w/2*cos(a-.05), .06, z+s+w/2*sin(a-.05))) for a in (pi/3, 2*pi/3)]
    def round_win(K, u, z, r, fr='IsFrame'):
        """둥근 창과 꽃살"""
        n = 18 if r > .8 else 12; o, i = arc(r+.18, 0, TAU, n+1, (u, z))[:-1], arc(r, 0, TAU, n+1, (u, z))[:-1]; K.p.add(fr, [K.V(a, .10, b) for a, b in o]+[K.V(a, .10, b) for a, b in i]+[K.V(a, 0, b) for a, b in o], [[(j+1) % n, j, j+n, (j+1) % n+n] for j in range(n)]+[[j, (j+1) % n, (j+1) % n+2*n, j+2*n] for j in range(n)]); K.quad('IsWin', *[(a, .03, b) for a, b in i[::-1]])
        for a in np.arange(6 if r > .5 else 4)/(6 if r > .5 else 4)*TAU: c, s = cos(a), sin(a); K.quad(fr, (u-.03*s, .06, z+.03*c), (u+.03*s, .06, z-.03*c), (u+r*c+.03*s, .06, z+r*s-.03*c), (u+r*c-.03*s, .06, z+r*s+.03*c))
    def petals(K, u, v, n, r0, r1, z, drop, lift, mats, a0=0., thick=.16, wide=1.06, under='IsFrame', ns=7, nv=5):
        """꽃잎 지붕: 가운데에서 늘어졌다가 끝이 살짝 들리는 잎 n장. 옆 잎과 조금씩 겹친다"""
        s = np.linspace(0, 1, ns)[:, None]; q = np.linspace(-1, 1, nv)[None]; half = pi/n*wide
        for i in range(n):
            tip = s*(1-.16*np.abs(q)**2.2*s**2); r = r0+(r1-r0)*tip; a = a0+(i+.5)/n*TAU+q*half*np.where(s < .55, 1, np.sqrt(np.maximum(0, 1-((s-.55)/.45)**2*.72))); zz = z-drop*s**.8+lift*s**3.2-.07*(r1-r0)*q*q*(.3+s)+(.05*(i % 2))
            P = np.stack([u+r*np.cos(a), v+r*np.sin(a), zz+0*q], -1); X = np.array([[K.V(*p) for p in row] for row in P]); Y = np.array([[K.V(p[0], p[1], p[2]-thick) for p in row] for row in P]); m = mats[i % len(mats)]; IPg = K.p
            IPg.grid(m, X)
            if thick < .12: continue
            IPg.grid(under, Y, flip=True); E_ = lambda A, B, f: IPg.grid(m, np.stack([A, B], 0), smooth=False, flip=f); E_(X[-1], Y[-1], True); E_(X[:, 0], Y[:, 0], True); E_(X[:, -1], Y[:, -1], False)
    def lantern(K, u, v, z, r, sz=1.15, cap='IsPersimmon'):
        """한지 등: 살이 있는 둥근 등과 위아래 마개"""
        big = r > .55; K.ball('IsLantern' if big else 'IsLamp', u, v, z, r, 16 if big else 8 if r > .24 else 6, sz)
        if big: [K.quad(cap, *[(u+q*sin(t)*cos(a+w), v+q*sin(t)*sin(a+w), z-q*sz*cos(t)) for t, w in ((t0, -.05), (t0, .05), (t1, .05), (t1, -.05))]) for q in (r*1.03,) for a in np.arange(8)/8*TAU for t0, t1 in zip(np.linspace(.35, pi-.35, 8)[:-1], np.linspace(.35, pi-.35, 8)[1:])]
        for e in (1, -1): K.lathe('IsGold' if big else cap, u, v, [(r*.44, z+e*r*sz*.90-r*.10), (r*.44, z+e*r*sz*.90+r*.10), (.001, z+e*r*sz*.90+r*.12)][:3 if e > 0 or big else 2], 10 if big else 6, False)
    def scallop(K, w, z, m, r=.42, v=.10):
        """처마 밑의 반달 장식"""
        n = max(3, round(w/(r*2.4))); R = w/n/2
        for i in range(n): c = -w/2+(i+.5)*2*R; K.quad(m if i % 2 else 'IsFrame', *[(c+R*cos(a), v, z-R*1.1*sin(a)) for a in np.linspace(0, pi, 6)])
    def wallface(K, w, h, wall, seed, door=None, shop=False):
        """벽 한 면의 꾸밈: 돌 밑단, 반원 창, 반달 장식"""
        K.box('IsStone', -w/2-.06, w/2+.06, 0, .10, Z0, Z0+.6); fr = ('IsFrame', 'IsTeal', 'IsMustard', 'IsPlum')[seed % 4]; n = max(1, int((w-.8)//2.9)); st = (w-.6)/n
        for j, z in enumerate(np.arange(Z0+1.1, h-2.4, 3.3)):
            if j: K.box(fr, -w/2, w/2, 0, .10, z-.42, z-.26)
            for i in range(n):
                u = -w/2+.3+(i+.5)*st
                if j == 0 and (shop or door is not None and abs(u-door) < 1.45): continue
                round_win(K, u, z+1.0, min(.72, st*.30), fr) if (i+j+seed) % 3 == 2 else pane(K, u, z, min(1.25, st*.5), 2.0, True, fr)
        scallop(K, w, h-.05, fr)
        if door is not None: D = arc(.78, 0, pi, 9, (door, Z0+1.75)); K.quad('IsTimber', (door+.78, .05, Z0), (door-.78, .05, Z0), *[(a, .05, b) for a, b in D[::-1]]); [K.beam(fr, (a[0], .07, a[1]), (b[0], .07, b[1]), .2, .16) for a, b in zip([(door+.86, Z0)]+arc(.86, 0, pi, 9, (door, Z0+1.75)), arc(.86, 0, pi, 9, (door, Z0+1.75))+[(door-.86, Z0)])]; round_win(K, door, Z0+1.8, .34, 'IsGold'); K.box('IsStone', door-1.1, door+1.1, 0, .8, Z0, Z0+.14); lantern(K, door+1.35, .42, Z0+2.5, .2)
        if shop:                                                        # 진열창과 조각보 차양
            K.box('IsTimber', -w/2+.3, w/2-.3, 0, .10, Z0+.6, Z0+2.75); K.quad('IsWin', (w/2-.5, .11, Z0+.95), (-w/2+.5, .11, Z0+.95), (-w/2+.5, .11, Z0+2.6), (w/2-.5, .11, Z0+2.6)); m = max(3, int(w//1.5)); [K.box('IsTimber', u-.05, u+.05, .1, .16, Z0+.95, Z0+2.6) for u in np.linspace(-w/2+.5, w/2-.5, m)]
            for i in range(m):
                a, b = -w/2+.3+(w-.6)*i/m, -w/2+.3+(w-.6)*(i+1)/m; c = PATCH[(i*3+seed) % 7]; S = [(.1+1.5*sin(t), 3.55-.95*(1-cos(t))) for t in np.linspace(0, 1.5, 4)]
                for (v0, z0), (v1, z1) in zip(S[:-1], S[1:]): K.quad(c, (b, v0, z0), (a, v0, z0), (a, v1, z1), (b, v1, z1)); K.quad('IsFrame', (a, v0, z0-.04), (b, v0, z0-.04), (b, v1, z1-.04), (a, v1, z1-.04))
                K.quad(c, *[((a+b)/2+(b-a)/2*cos(t), 1.6, 2.63-.34*sin(t)) for t in np.linspace(0, pi, 5)])
            K.box('IsLamp', -w/2+.6, w/2-.6, .2, .26, 3.1, 3.16)
    def quilt(K, w, d, h, rise, seed, o=.5, pal=PATCH):
        """조각보 지붕: 둥근 통 모양에 색 조각을 이어 붙이고 솔기를 두른다. 양 끝 벽은 반달 모양에 둥근 창"""
        r = np.random.default_rng(seed); nu, nv = max(3, round((w+2*o)/2.1)), max(3, round((d+rise)/2.3)); n = nv*2; R = [(-(d/2+o)*cos(t), h-.12+(rise+.12)*sin(t)) for t in np.linspace(0, pi, n+1)]; U = np.linspace(-w/2-o, w/2+o, nu+1); last = None
        for i in range(nu):
            for j in range(nv):
                c = pal[int(r.integers(len(pal)))]; c = pal[(pal.index(c)+1) % len(pal)] if c == last else c; last = c; e = .015*r.random()
                for k in (2*j, 2*j+1): (v0, z0), (v1, z1) = R[k], R[k+1]; K.quad(c, (U[i], v0, z0+.2+e), (U[i+1], v0, z0+.2+e), (U[i+1], v1, z1+.2+e), (U[i], v1, z1+.2+e))
        for (v0, z0), (v1, z1) in zip(R[:-1], R[1:]):
            K.quad('IsFrame', (U[0], v1, z1), (U[-1], v1, z1), (U[-1], v0, z0), (U[0], v0, z0)); [K.quad('IsMustard', *((U[k], v0, z0), (U[k], v1, z1), (U[k], v1, z1+.22), (U[k], v0, z0+.22))[::f]) for k, f in ((0, -1), (-1, 1))]
        for i in range(1, nu): [K.quad('IsGold', (U[i]-.05, a[0], a[1]+.235), (U[i]+.05, a[0], a[1]+.235), (U[i]+.05, b[0], b[1]+.235), (U[i]-.05, b[0], b[1]+.235)) for a, b in zip(R[:-1], R[1:])]
        for j in range(1, nv): v, z = R[2*j]; dv, dz = .05*np.sin(pi*j/nv), -.05*np.cos(pi*j/nv); K.quad('IsGold', (U[0], v-dv, z+dz+.24), (U[-1], v-dv, z+dz+.24), (U[-1], v+dv, z-dz+.24), (U[0], v+dv, z-dz+.24))
        for e in (1, -1):
            Q = K.at(e*w/2, 0, -e*pi/2); Q.quad('IsWall', *[(-d/2*cos(t), 0, h+(rise-.05)*sin(t)) for t in np.linspace(0, pi, 15)][::-1]); [Q.beam('IsTimber', (-(d/2-.1)*cos(a), .05, h+(rise-.15)*sin(a)), (-(d/2-.1)*cos(b), .05, h+(rise-.15)*sin(b)), .2, .16) for a, b in zip(np.linspace(0, pi, 9)[:-1], np.linspace(0, pi, 9)[1:])]
            if rise > 1.9: round_win(Q, 0, h+rise*.40, min(1.0, rise*.27), 'IsGold')
    def house(K, w, d, h, seed=1, wall='IsPlaster', door=0., shop=False, rise=None, star=True):
        """조각보 지붕의 집. 앞은 +v"""
        rise = rise or d*.36; K.box(wall, -w/2, w/2, -d/2, d/2, Z0, h); quilt(K, w, d, h, rise, seed)
        for j, (Q, l) in enumerate(sides(K, w, d)): wallface(Q, l, h, wall, seed+j, door=door if j == 0 else None, shop=shop and j == 0)
        if star:                                                        # 용마루에 세운 바람개비
            u = w*(.28 if seed % 2 else -.28); z = h+rise; K.tube('IsTimber', (u, 0, z), (u, 0, z+1.9), .05, 6); Q = K.at(u, .08, 0)
            for i in range(6): a = i/6*TAU; b = a+.75; Q.quad(PATCH[(i+seed) % 7], (0, 0, z+1.9), (.80*cos(a), 0, z+1.9+.80*sin(a)), (.62*cos(b), .16, z+1.9+.62*sin(b))); Q.quad(PATCH[(i+seed) % 7], (.62*cos(b), .15, z+1.9+.62*sin(b)), (.80*cos(a), -.01, z+1.9+.80*sin(a)), (0, -.01, z+1.9))
            Q.ball('IsGold', 0, .05, z+1.9, .12, 8)
    def beacon(K, u, v, r, h, seed=0, wall='IsWall'):
        """등롱 탑: 둥근 탑 위의 꽃잎 받침과 커다란 한지 등"""
        K.lathe(wall, u, v, [(r*1.12, Z0), (r*1.12, Z0+.5), (r, Z0+.8), (r*.90, h), (r*1.25, h+.35), (r*1.25, h+.55), (.001, h+.55)], 18); c = ('IsPersimmon', 'IsTeal', 'IsPlum', 'IsMustard')[seed % 4]
        for j, z in enumerate(np.arange(Z0+1.6, h-2.0, 3.4)): K.lathe(c, u, v, [(r*1.0, z-.55), (r*1.04, z-.5), (r*1.04, z-.32), (r*1.0, z-.27)], 18); [round_win(K.at(u, v, j*.8+i*TAU/3).at(0, r*(1-.1*(z-Z0-.1)/(h-Z0-.8))), 0, z+.7, min(.55, r*.32), 'IsGold') for i in range(3)]
        petals(K, u, v, 8, r*.7, r*1.75, h+.75, .25, .55, (c, 'IsFrame'), thick=.10, ns=6, nv=5); R = r*.98; lantern(K, u, v, h+.9+R*1.1, R, 1.1, c); petals(K, u, v, 6, .05, r*.8, h+1.0+R*2.25, .5, .15, (c,), thick=.08, ns=5, nv=5); K.ball('IsGold', u, v, h+1.1+R*2.3, .16, 8)
    def rect(P):
        """가장 작은 사각형: 가운데, 방향, 긴 변, 짧은 변"""
        b = None
        for a, c in zip(P, np.roll(P, -1, 0)):
            if hypot(*(c-a)) < 1.5: continue
            u = (c-a)/hypot(*(c-a)); v = np.array((-u[1], u[0])); s, t = np.ptp(P@u), np.ptp(P@v)
            if b is None or s*t < b[0]: b = (s*t, u, v, s, t)
        _, u, v, s, t = b; c = u*((P@u).min()+(P@u).max())/2+v*((P@v).min()+(P@v).max())/2; a = atan2(u[1], u[0]); return (*c, a, s, t) if s > t else (*c, a+pi/2, t, s)
    def loop(P): return [tuple(p) for p in P]+[tuple(P[0])]
    def wavy(K, m, L, w=.045):
        """난간 살: 얇은 판을 지그재그로"""
        for a, b in zip(L[:-1], L[1:]): K.quad(m, (a[0]-w, a[1], a[2]), (a[0]+w, a[1], a[2]), (b[0]+w, b[1], b[2]), (b[0]-w, b[1], b[2]))
    def rail(P, z, m='IsWall', s=4.2):
        """난간: 둥근 기둥 머리와 물결 모양 살"""
        for a, b in zip(P[:-1], P[1:]):
            L = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(L/s)); Q = W.at(a[0], a[1], atan2(b[1]-a[1], b[0]-a[0]), z)
            for i in range(n):
                Q.box(m, i*L/n-.16, i*L/n+.16, -.16, .16, 0, 1.05); Q.ball('IsPersimmon' if i % 2 else 'IsTeal', i*L/n, 0, 1.18, .19, 5); k = max(1, round(L/n/1.1)); U = np.linspace(i*L/n+.16, (i+1)*L/n-.16, k*2+1); wavy(Q, m, [(u, 0, .57+(.30 if j % 2 else -.30)) for j, u in enumerate(U)])
            for h in (.20, .95): Q.box(m, 0, L, -.05, .05, h, h+.09)
    # ── 섬 바닥과 비탈, 난간
    area = lambda P: sum(P[j][0]*P[(j+1) % len(P)][1]-P[(j+1) % len(P)][0]*P[j][1] for j in range(len(P)))
    for q in CT['water']['isle']:
        P = pts(q); m = len(P); P = P if area(P) > 0 else P[::-1]; IP.prism('IsleGround', P, -.2, Z0, wall=False); e = np.roll(P, -1, 0)-np.roll(P, 1, 0); e /= np.hypot(*e.T)[:, None]; N = np.stack([e[:, 1], -e[:, 0]], 1); O = P+N*2.4
        IP.add('IsleBank', [(*p, Z0) for p in P]+[(*p, -5.) for p in O], [[j, j+m, (j+1) % m+m, (j+1) % m] for j in range(m)]); rail(loop(P-N*.7), Z0)
    # ── 달빛 누각: 아치 회랑 위에 꽃잎 지붕을 네 겹 포개고, 맨 위 꽃 속에 달항아리 모양의 큰 등을 얹었다
    cx, cy, ca = -236., -405.5, np.radians(207.5); C = W.at(cx, cy, ca); ZT = 5.6; n8 = 12; cs = cos(pi/n8)
    poly = lambda r, a0=0.: [(r*cos(a0+(i+.5)/n8*TAU), r*sin(a0+(i+.5)/n8*TAU)) for i in range(n8)]
    def drum(r, z0, z1, m, a0=0.):
        """열두 모 몸통. 면마다 가운데가 v=0인 자리를 돌려준다"""
        P = poly(r, a0); V = [C.V(*p, z) for z in (z0, z1) for p in P]; IP.add(m, V, [[i, (i+1) % n8, (i+1) % n8+n8, i+n8] for i in range(n8)]); IP.add(m, V[n8:], [list(range(n8))]); return [C.at(0, 0, a0+(i+1)/n8*TAU-pi/2).at(0, r*cs) for i in range(n8)], 2*r*sin(pi/n8)
    F, w = drum(14.2, Z0, ZT, 'IsStone')
    for i, Q in enumerate(F):
        ar = [(1.75, Z0), (-1.75, Z0)]+[(-1.75*cos(a), Z0+2.35+1.75*sin(a)) for a in np.linspace(0, pi, 11)]; Q.quad('IsDeep', *[(a, .04, b) for a, b in ar]); [Q.beam('IsWall', (a[0]*1.06, .08, a[1]), (b[0]*1.06, .08, b[1]), .42, .30) for a, b in zip(ar[1:], ar[2:]+ar[:1])]; Q.box('IsWall', -w/2, w/2, 0, .28, ZT-.45, ZT-.05); lantern(Q, w/2, .34, 3.9, .34); lantern(Q, 0, .30, 3.0, .26, 1.2, 'IsMustard') if i % 2 else None
    rail(loop([tuple(C.V(*p, 0)[:2]) for p in poly(13.7)]), ZT, 'IsWall', 3.6)
    z = ZT
    for k, (r, h, c) in enumerate(((10.4, 6.0, ('IsPersimmon', 'IsPersimmon', 'IsMustard')), (8.5, 5.4, ('IsTeal', 'IsTeal', 'IsMint')), (6.7, 4.8, ('IsPersimmon', 'IsPersimmon', 'IsMustard')), (5.0, 4.4, ('IsTeal', 'IsTeal', 'IsMint')))):
        F, w = drum(r, z, z+h, 'IsWall', (k % 2)*pi/n8)
        for i, Q in enumerate(F):
            Q.box('IsTimber', w/2-.17, w/2+.17, -.10, .24, z, z+h); g = w/2-.42; q = [(g, .05, z+.7), (-g, .05, z+.7), (-g, .05, z+h-1.5), (g, .05, z+h-1.5)]; Q.quad('IsPane', *q); Q.box('IsTimber', -w/2, w/2, 0, .20, z+.42, z+.68); Q.box('IsTimber', -w/2, w/2, 0, .20, z+h-1.5, z+h-1.24); H_ = h-2.2      # 빛이 비치는 창과 마름모 꽃살
            nn = 3 if k < 2 else 2; mm = max(2, round(H_/(2*g/nn)))
            for a in range(nn):
                for b in range(mm): u0, u1, z0_, z1_ = -g+2*g*a/nn, -g+2*g*(a+1)/nn, z+.7+H_*b/mm, z+.7+H_*(b+1)/mm; [Q.quad('IsFrame', (a0+.06, .10, z0_), (a0-.06, .10, z0_), (a1-.06, .10, z1_), (a1+.06, .10, z1_)) for a0, a1 in ((u0, u1), (u1, u0))]
            [Q.box('IsFrame', u-.05, u+.05, .02, .13, z+.7, z+h-1.5) for u in np.linspace(-g, g, nn+1)]
        z += h; petals(C, 0, 0, 12, r*.62, r+3.1-.25*k, z+1.5, 2.15, 1.0, c, a0=(k % 2)*pi/12, thick=.26, ns=8, nv=7)
        for i in range(12): a = (k % 2)*pi/12+(i+.5)/12*TAU; q = (r+2.75-.25*k); lantern(C, q*cos(a), q*sin(a), z-.25, .27 if k < 2 else .22)      # 꽃잎 끝마다 단 등
        z += 1.3
    C.lathe('IsWall', 0, 0, [(3.3, z-1.2), (2.7, z+.6), (2.5, z+1.6), (3.2, z+2.2), (2.2, z+2.4), (1.75, z+3.5), (.001, z+3.5)], 24); petals(C, 0, 0, 10, .8, 6.0, z+1.6, -1.6, 2.4, ('IsPink', 'IsFrame'), thick=.18, ns=8, nv=7); petals(C, 0, 0, 10, .8, 4.9, z+1.9, -2.7, 3.0, ('IsFrame', 'IsPink'), a0=pi/10, thick=.18, ns=8, nv=7)
    zm = z+7.4; C.lathe('IsMoon', 0, 0, [(1.7, zm-4.1), (2.0, zm-3.75), (3.35, zm-2.5), (4.12, zm-1.0), (4.2, zm+.15), (3.9, zm+1.6), (2.9, zm+3.0), (1.75, zm+3.7), (1.62, zm+3.95), (1.80, zm+4.3), (1.55, zm+4.3), (1.4, zm+3.7), (.001, zm+3.5)], 40)
    for t in np.linspace(0, TAU, 40)[:-1]: a, b = t, t+TAU/39; C.beam('IsGold', (5.0*cos(a), 0, zm+5.0*sin(a)), (5.0*cos(b), 0, zm+5.0*sin(b)), .16+.24*max(0, -sin(a)), .30)      # 달을 두른 고리
    E_ = C.at(0, 13.75); E_.box('IsStone', -4.2, 4.2, -.2, 2.0, Z0, Z0+.35); [beacon(C, u, 15.2, .8, 5.0, 2) for u in (-4.6, 4.6)]
    # 누각 앞 돌다리, 뒤로 호수를 건너는 다리
    def bridge(a, b, w, z0, z1, rise, arches, lamps=False):
        a, b = np.array(a, float), np.array(b, float); L = hypot(*(b-a)); Q = W.at(*a, atan2(b[1]-a[1], b[0]-a[0])); n = 16; Z = [z0+(z1-z0)*t+rise*sin(pi*t) for t in np.linspace(0, 1, n+1)]; U = np.linspace(0, L, n+1); d = L/arches
        low = lambda u, z: min(z-.45, -2.6+3.25*sqrt(max(0., 1-(2*((u/d) % 1)-1)**2)))
        for i in range(n):
            u0, u1, y0, y1 = U[i], U[i+1], Z[i], Z[i+1]; b0, b1 = low(u0+1e-3, y0), low(u1-1e-3, y1); Q.quad('IsStone', (u0, -w/2, y0), (u1, -w/2, y1), (u1, w/2, y1), (u0, w/2, y0)); Q.quad('IsStone', (u0, w/2, b0), (u1, w/2, b1), (u1, -w/2, b1), (u0, -w/2, b0))
            for e in (1, -1):
                v = e*w/2; q = [(u0, v, b0), (u1, v, b1), (u1, v, y1), (u0, v, y0)]; Q.quad('IsWall', *(q[::-1] if e > 0 else q)); r = [(u0, v-.14), (u1, v-.14), (u1, v+.14), (u0, v+.14)]; zz = (y0, y1, y1, y0); Q.hexa('IsWall', [(*p, z+.95) for p, z in zip(r, zz)]+[(*p, z+1.12) for p, z in zip(r, zz)])
                wavy(Q, 'IsWall', [(u0+(u1-u0)*t, v, y0+(y1-y0)*t+s) for t, s in ((0, .05), (.25, .95), (.5, .05), (.75, .95), (1, .05))], .06)
                if i % 3 == 1: Q.box('IsWall', u0-.22, u0+.22, v-.22, v+.22, y0-.2, y0+1.3); Q.ball('IsPersimmon' if i % 2 else 'IsTeal', u0, v, y0+1.5, .27, 10)
                if lamps and i % 3 == 0 and 0 < i: Q.tube('IsTimber', (u0, v, y0), (u0, v, y0+4.4), .07, 6); Q.beam('IsTimber', (u0, v, y0+4.3), (u0, v-e*1.3, y0+4.3), .10); lantern(Q, u0, v-e*1.2, y0+3.75, .36, 1.2, ('IsPersimmon', 'IsTeal')[i // 3 % 2])
    w2 = lambda u, v: tuple(C.f(u, v, 0)[:2]); bridge(w2(0, 15.6), w2(0, 31), 6, Z0, Z0, .9, 1, True); bridge(w2(0, -13.6), w2(0, -78), 7, 5.6, 2.2, .8, 4, True)
    # 다리 위의 둥근 달문
    G = C.at(0, -30); zg = 9.4; t = np.linspace(-.92, pi+.92, 33); R0, R1 = 4.55, 6.3
    for a, b in zip(t[:-1], t[1:]): q = lambda r, a, v: (r*cos(a), v, zg+r*sin(a)); G.hexa('IsWall', [q(R0, a, -.7), q(R0, b, -.7), q(R0, b, .7), q(R0, a, .7), q(R1, a, -.7), q(R1, b, -.7), q(R1, b, .7), q(R1, a, .7)][::1])
    for a, b in zip(t[4:-5], t[5:-4]): G.beam('IsPersimmon' if int(a*8) % 2 else 'IsMustard', (6.45*cos(a), 0, zg+6.45*sin(a)), (6.45*cos(b), 0, zg+6.45*sin(b)), .5, 2.0)
    [G.tube('IsStone', (e*4.7, 0, -3), (e*4.7, 0, zg-4.4), 1.35, 14) for e in (1, -1)]; G.box('IsTeal', -3.4, 3.4, -.95, -.72, 14.0, 15.5); G.text('IsGold', '물빛 놀이섬', (0, -.97, 14.75), (1, 0, 0), (0, 0, 1), .92); [lantern(G, e*3.9, 0, zg+1.2, .5) for e in (1, -1)]; [G.beam('IsGold', (e*3.9, 0, zg+1.7), (e*3.9, 0, zg+2.3), .05) for e in (1, -1)]
    # ── 다섯 봉우리 바위산(서쪽): 이끼 낀 봉우리, 두 줄기 폭포, 봉우리를 잇는 흔들다리와 정자
    B = np.array([(-324, -402), (-326, -412), (-321, -421), (-309, -426.5), (-298, -427), (-291.5, -422), (-290.5, -412), (-299, -404), (-308, -402), (-315, -401), (-316, -398), (-320, -397)], float)
    def rock(B, zs, ins, amp, n=72, seed=1, top='IsRock'):
        r = np.random.default_rng(seed); S = spline(np.c_[B, B[:, 0]*0], 8)[:, :2]; S = S[np.linspace(0, len(S), n, endpoint=False).astype(int)]; S = S if area(S) > 0 else S[::-1]; c = S.mean(0); D = S-c; l = np.hypot(*D.T)[:, None]; D /= l; f = r.normal(size=n); f = (f+np.roll(f, 1)+np.roll(f, -1))/2; G_ = []
        for z, i in zip(zs, ins): q = f*.6+r.normal(size=n)*.5; G_.append(np.c_[c+D*(l-i+amp*q[:, None]), z+r.normal(size=n)*.35*(z > 1)])
        G_ = np.array(G_); V = np.r_[G_[-1], [[*c, zs[-1]]]]; IP.grid('IsRock', np.concatenate([G_, G_[:, :1]], 1), smooth=False); IP.add(top, V, [[i, (i+1) % n, n] for i in range(n)])
    rock(B, (-.5, 2.0, 3.6, 5.0, 6.2, 6.8), (-.6, .3, .9, 1.2, 2.2, 3.2), .7, top='IsMoss'); rock(np.array([(-300, -425), (-303, -430), (-291, -449), (-283, -447), (-292, -427)], float), (0, 1.8, 3.0, 3.6), (.2, .8, 1.4, 2.2), .45, 40, 5, 'IsMoss')
    def peak(x, y, r, z0, h, seed, sq=1., yaw=0.):
        """둥글게 솟은 봉우리: 세로로 갈라진 바위 결, 위쪽은 이끼와 풀"""
        g = np.random.default_rng(seed); n, m = 34, 19; a = np.arange(n+1)/n*TAU; T_ = np.linspace(0, 1, m); f1, f2 = g.random(6)*6, g.random(6)*6; G_ = []
        for t in T_:
            e = r*(1-t**2.6)**.52*(1-.18*t); crack = sum(np.cos(k*a+f1[j]+t*1.5*sin(f2[j]))*w_ for j, (k, w_) in enumerate(((3, .10), (5, .07), (8, .05), (13, .035)))); led = .05*np.sin(t*23+f2[3]+2*np.sin(a*2+f1[2])); q = g.normal(size=n+1)*.012; q[-1] = q[0]; R_ = e*(1+crack*(1-t*.5)+led*(1-t)+q); X, Y = R_*np.cos(a), R_*np.sin(a)*sq; G_.append(np.c_[x+X*cos(yaw)-Y*sin(yaw), y+X*sin(yaw)+Y*cos(yaw), np.full(n+1, z0+(h-z0)*(1-(1-t)**1.25))])
        G_ = np.array(G_); k = 14; IP.grid('IsRock', G_[:k+1]); IP.grid('IsMoss', G_[k:])
    for q in ((-309.5, -411.5, 7.6, 4, 33.5, 11, .85, .3), (-318.6, -409.5, 5.6, 4, 26.0, 12, .9, 1.0), (-299.5, -414.8, 6.2, 4, 27.5, 13, .9, -.4), (-316.5, -418.0, 4.4, 4, 18.0, 14), (-300.0, -422.2, 3.6, 4, 15.5, 15), (-308.5, -404.5, 3.6, 4, 17., 16)): peak(*q)
    def fall(P, w0, w1):
        """폭포: 점 P를 따라 떨어지는 물막"""
        P = np.array(P, float); q = np.linspace(-1, 1, 7); G_ = []
        for i, p in enumerate(P): d = P[min(i+1, len(P)-1)]-P[max(i-1, 0)]; s = np.array((-d[1], d[0])); s = s/max(1e-6, hypot(*s)) if hypot(*s) > .05 else np.array((1., 0)); w = w0+(w1-w0)*i/(len(P)-1); G_.append([(p[0]+s[0]*w*e, p[1]+s[1]*w*e, p[2]+.10*cos(e*7+i)) for e in q])
        IP.grid('IsFall', np.array(G_))
    fall([(-305, -415.2, 20.8), (-305.0, -417.4, 20.6), (-305.1, -418.6, 18.8), (-305.2, -419.3, 14), (-305.3, -419.9, 9.4), (-305.4, -421.4, 8.1), (-305.5, -424.6, 7.4), (-305.7, -426.6, 6.6), (-305.9, -427.6, 4.2), (-306.1, -428.2, .9)], .9, 2.1); fall([(-313.5, -414.4, 16.2), (-313.4, -416.8, 15.9), (-313.2, -418.2, 14), (-313, -419.4, 9.2), (-312.8, -422.0, 7.6), (-312.4, -424.8, 6.8), (-312.0, -426.2, 4.2), (-311.7, -427, .9)], .6, 1.4)
    [W.ball('IsFall', x, y, 1.0, r, 8, .5) for x, y, r in ((-306.1, -428.6, 1.2), (-304.6, -428.4, .8), (-307.6, -428.3, .9), (-311.6, -427.4, .9), (-305.4, -421.6, .8), (-312.8, -422, .6))]
    a, b = np.array((-306.2, -412.6, 29.3)), np.array((-301.2, -414.2, 27.0)); s = np.linspace(0, 1, 15); P_ = [tuple(a+(b-a)*t-np.array((0, 0, 1.0*sin(pi*t)))) for t in s]; n_ = np.array((-(b-a)[1], (b-a)[0], 0))/hypot(*(b-a)[:2])*.7      # 흔들다리
    for p, q in zip(P_[:-1], P_[1:]): IP.beam('IsTimber', p, q, 1.3, .10); [(IP.beam('IsTrack', np.array(p)+n_*e+(0, 0, 1.0), np.array(q)+n_*e+(0, 0, 1.0), .06), IP.beam('IsTrack', np.array(p)+n_*e, np.array(p)+n_*e+(0, 0, 1.0), .04)) for e in (1, -1)]
    def arbor(K, u, v, z, r, c):
        """여섯 기둥 정자와 꽃잎 지붕"""
        K.lathe('IsStone', u, v, [(r*1.15, z-1.6), (r*1.15, z), (.001, z)], 18); [K.tube('IsTimber', (u+r*.92*cos(a), v+r*.92*sin(a), z), (u+r*.92*cos(a), v+r*.92*sin(a), z+r*1.25), r*.06, 8) for a in np.arange(6)/6*TAU]; petals(K, u, v, 6, .05, r*1.55, z+r*2.05, r*.85, r*.35, c, thick=.13); K.ball('IsGold', u, v, z+r*2.12, r*.11, 8); lantern(K, u, v, z+r*1.1, r*.17); K.p.beam('IsGold', K.V(u, v, z+r*1.3), K.V(u, v, z+r*1.9), .04)
    arbor(W, -299.5, -414.8, 27.4, 1.9, ('IsPersimmon', 'IsMustard')); arbor(W, -318.6, -409.5, 25.9, 1.6, ('IsTeal', 'IsMint')); arbor(W, -316.5, -418.0, 17.9, 1.5, ('IsPersimmon', 'IsPink')); arbor(W, -300.0, -422.2, 15.4, 1.3, ('IsMint', 'IsFrame'))
    # 연꽃 온실: 유리 돔을 겹겹이 두른 꽃잎
    D_ = W.at(-280.5, -456); D_.lathe('IsStone', 0, 0, [(9.2, Z0-.4), (9.2, 1.5), (8.7, 1.6)], 32); D_.lathe('IsPane', 0, 0, [(8.4*cos(q), 1.6+9.0*sin(q)) for q in np.linspace(0, 1.45, 11)], 32)
    for i in range(16):
        a = i/16*TAU; D_.path('IsFrame', [(8.45*cos(q)*cos(a), 8.45*cos(q)*sin(a), 1.6+9.05*sin(q)) for q in np.linspace(0, 1.45, 11)], .16)
    for q in (.28, .58, .90): D_.path('IsFrame', [(8.45*cos(q)*cos(a), 8.45*cos(q)*sin(a), 1.6+9.05*sin(q)) for a in np.linspace(0, TAU, 33)], .12)
    petals(D_, 0, 0, 12, 7.4, 10.6, 1.5, -2.6, 1.6, ('IsPink', 'IsFrame'), thick=.16, ns=7, nv=7); petals(D_, 0, 0, 12, 7.9, 9.3, 1.5, -4.6, .8, ('IsFrame', 'IsPink'), a0=pi/12, thick=.11, wide=.9, ns=7, nv=5)
    D_.lathe('IsGold', 0, 0, [(1.2, 10.4), (1.3, 10.7), (.9, 10.9)], 16); petals(D_, 0, 0, 8, .1, 2.0, 10.8, -1.1, .7, ('IsPink',), thick=.10, ns=6, nv=5); lantern(D_, 0, 0, 12.0, .75)
    for i in range(14): a = i*2.4; r = 1.4+5.0*sqrt(i/14); h = 2.0+2.2*((i*7) % 5)/5; D_.tube('IsTimber', (r*cos(a), r*sin(a), .7), (r*cos(a), r*sin(a), h), .12, 6); D_.ball('IsMoss', r*cos(a), r*sin(a), h+.5, 1.2, 8, .8)      # 안의 나무
    # ── 조각보 지붕의 가게들. 자리는 지도의 바닥 모양, 높이와 모양은 지어낸 것
    M = W.at(-207, -449, np.radians(210)); M.box('IsPlaster', -18, 16, -11.5, 8, Z0, 8.2, 'IsSlate'); [wallface(Q, w, 8.2, 'IsPlaster', 3+j) for j, (Q, w) in enumerate(sides(M.at(-1, -1.75), 34, 19.5))]
    P = [(-18, -11.5), (16, -11.5), (16, 8), (-18, 8)]; [M.path('IsFrame', [(a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, 8.45+.45*abs(sin(t*L*.9))) for t in np.linspace(0, 1, int(L*3))], .30, .5) for a, b in zip(P, P[1:]+P[:1]) for L in [hypot(b[0]-a[0], b[1]-a[1])]]
    H = lambda K, u, v, a, *q, **k: house(K.at(u, v, np.radians(a)), *q, **k)
    H(M, .2, 11.4, 0, 12.5, 9.5, 6.2, 21, 'IsClay', shop=True, door=None); H(M, 10.4, 10.2, 90, 11, 7.4, 9.0, 22, 'IsWall'); H(M, 17.8, 5.5, 90, 10, 6.5, 6.6, 23, 'IsPlaster'); H(M, 18.4, -4, 90, 7.5, 5.6, 8.8, 24, 'IsWall', star=False); H(M, -9.6, 9.6, 90, 8.6, 6.2, 8.6, 25, 'IsWall'); H(M, -16.5, 2.2, 0, 10.5, 8.4, 5.6, 26, 'IsClay', shop=True, door=None); H(M, -19.5, -7.2, 90, 8.6, 7, 8.0, 27); H(M, 1, -10.4, 180, 13, 6.4, 6.0, 28, 'IsWall'); H(M, 12.6, -10.2, 180, 9, 6.6, 7.4, 29, 'IsClay')
    for i, (u, v, w, d) in enumerate(((-9, -4, 9, 7), (3, -1.6, 10, 6.5))): Q = M.at(u, v); Q.box('IsWall', -w/2, w/2, -d/2, d/2, 8.2, 9.6); quilt(Q, w, d, 9.6, 2.4, 40+i)
    beacon(M, -3.8, 4.4, 2.2, 15.5, 1); beacon(M, 13.0, 2.4, 1.6, 11.5, 2); beacon(M, -24.6, 6.8, 1.5, 7.5, 0)
    for i, (x, y, a, w, d, h, wl) in enumerate(((-159, -385.5, 30, 17, 8.6, 7.4, 'IsWall'), (-166.8, -400, 77, 17, 8.4, 4.8, 'IsClay'), (-163.6, -416.5, -61, 14, 8.6, 5.6, 'IsPlaster'))): H(W, x, y, a+180, w, d, h, 51+i, wl)
    beacon(W, -172, -409.5, 1.9, 11, 3); beacon(W, -154.5, -391, 1.4, 8, 0); beacon(W, -158.5, -421, 2.3, 9, 1)
    for i, h, wl in ((1, 4.8, 'IsPlaster'), (2, 5.4, 'IsClay'), (3, 4.6, 'IsWall'), (5, 5.2, 'IsWall'), (10, 4.8, 'IsPlaster'), (15, 4.6, 'IsClay'), (16, 5.6, 'IsWall'), (21, 4.8, 'IsPlaster')):
        x, y, a, w, d = rect(FP[i]); d = min(d, 9.5); shop = i in (1, 5, 16, 21); house(W.at(x, y, a+(0 if i % 2 else pi)), w*.92, d*.86, h, 60+i, wl, shop=shop, door=None if shop else 0.)
    H(W, -246.5, -434.6, -16, 6, 5, 3.9, 81, 'IsWall', star=False)
    for i, (x, y, a, w, d, h) in enumerate(((-201.5, -407, 30, 8.4, 6.4, 4.2), (-181.5, -406.5, -58, 7, 5, 3.8), (-176, -417.5, -58, 7, 5, 3.6))): H(W, x, y, a, w, d, h, 90+i, ('IsClay', 'IsWall', 'IsPlaster')[i], star=i == 0)
    beacon(W, -205.2, -410.4, 1.3, 7, 3); beacon(W, -200.9, -399.6, 1.0, 4.6, 0)
    # ── 구름 놀이관(북동): 몽실몽실한 지붕과 무지개
    P = FP[19] if area(FP[19]) > 0 else FP[19][::-1]; IP.prism('IsWall', P, Z0, 6.6, 'IsMint'); g = np.random.default_rng(8)
    for a, b in zip(P, np.roll(P, -1, 0)):
        L = hypot(*(b-a)); K = W.at(*((a+b)/2), atan2(b[1]-a[1], b[0]-a[0])+pi); K.box('IsMint', -L/2, L/2, 0, .12, Z0, 1.5)
        if L > 4: [round_win(K, u, 3.7, 1.0, ('IsPersimmon', 'IsTeal', 'IsMustard', 'IsPlum')[i % 4]) for i, u in enumerate(np.linspace(-L/2+2, L/2-2, max(1, int(L//3.6))))]
        for u in np.arange(.6, L, 1.5): r = 1.05+.55*g.random(); W.ball('IsMoon', *(a+(b-a)*u/L-(np.array((b-a)[::-1]*(1, -1))/L)*-.4), 6.5+.5*r, r, 10, .9)
    for x, y, r, z in ((-195.6, -330.6, 4.6, 9.0), (-191.0, -331.5, 3.6, 12.2), (-188.0, -329.4, 3.2, 9.4), (-199.0, -333.0, 2.8, 8.4), (-183, -343.6, 3.2, 8.2), (-179.4, -342.4, 2.7, 9.4), (-176.6, -341.4, 2.5, 8.0)): W.ball('IsMoon', x, y, z, r, 18, .82); W.lathe('IsWall', x, y, [(r*.75, Z0), (r*.75, z-r*.3)], 16)
    x0, y0, x1, y1 = -196.5, -332.5, -179.8, -342.6; Q = W.at((x0+x1)/2, (y0+y1)/2, atan2(y1-y0, x1-x0)); R_ = hypot(x1-x0, y1-y0)/2
    for i, c in enumerate(('IsPersimmon', 'IsMustard', 'IsMint', 'IsTeal', 'IsPlum')): r = R_+1.6-i*.72; Q.path(c, [(-r*cos(q), 0, 8.0+r*1.05*sin(q)) for q in np.linspace(0, pi, 29)], 1.3, .72)
    # ── 놀이기구. ride()는 따로 움직이는 물체를 제자리 좌표로 만들고, seat()은 탈 자리를 적는다: 엉덩이 자리(u, v, z), 보는 쪽 각, 앉음 1
    a_ = np.arange(12)/12*2*pi
    def ride(name, x, y, z, yaw=0.):
        p = Part(name); T.SEATS[name] = []
        def end(): o = T.place(name, p.mesh()); o.location = (x, y, z); o.rotation_euler = (0, 0, yaw)
        return Kit(p), end, lambda K, u, v, z, du=0, dv=1: T.SEATS[name].append([*np.round(K.V(u, v, z), 3).tolist(), round(float(atan2(*(K.V(du, dv, 0)-K.V(0, 0, 0))[1::-1])), 3), 1])
    # 꽃잎 지붕 회전목마, 정자, 둥근 매점
    K = W.at(-201.5, -356); K.lathe('IsStone', 0, 0, [(5.7, Z0), (5.7, .85), (.001, .85)], 32); K.lathe('IsGold', 0, 0, [(5.5, 4.75), (5.62, 4.85), (5.62, 5.05), (5.5, 5.15)], 24); petals(K, 0, 0, 12, .3, 6.7, 8.0, 3.3, .9, ('IsPersimmon', 'IsFrame', 'IsTeal', 'IsFrame'), thick=.14, ns=8); K.lathe('IsWall', 0, 0, [(.7, 7.4), (.55, 8.4), (.9, 8.7), (.001, 8.8)], 12); lantern(K, 0, 0, 9.6, .75)
    for i in range(12): a = (i+.5)/12*TAU; lantern(K, 6.35*cos(a), 6.35*sin(a), 5.2, .2, 1.2, 'IsMustard')
    [K.tube('IsGold', (5.45*cos(a), 5.45*sin(a), .85), (5.45*cos(a), 5.45*sin(a), 4.9), .07, 6) for a in a_]
    K, end, seat = ride('RideHorse', -201.5, -356, 0); K.lathe('IsTimber', 0, 0, [(5.1, .88), (5.1, 1.05), (.001, 1.05)], 28); K.lathe('IsFrame', 0, 0, [(1.3, 1.05), (1.2, 4.9)], 12); [K.at(0, 0, a).box('IsGold', -.12, .12, 1.18, 1.34, 1.05, 4.8) for a in a_[::2]]
    for i in range(20):
        r = 4.3 if i % 2 else 2.8; a = i/20*2*pi; h = .35*sin(i*2.1); Q = K.at(r*cos(a), r*sin(a), a+pi/2, 1.55+h); m = ('IsFrame', 'IsWall', 'IsTimber', 'IsClay')[i % 4]; Q.tube('IsGold', (0, 0, -.5-h), (0, 0, 3.3-h), .03, 5); Q.tube(m, (-.45, 0, .1), (.42, 0, .14), .20, 8, .17); Q.tube(m, (.34, 0, .18), (.62, 0, .62), .13, 7, .09); Q.tube(m, (.58, 0, .62), (.86, 0, .44), .10, 7, .06); [Q.tube(m, (x, e*.1, .02), (x+(.18 if x > 0 else -.12), e*.1, -.52), .045, 5) for x in (-.36, .34) for e in (1, -1)]; Q.box(PATCH[i % 7], -.18, .16, -.19, .19, .28, .36); Q.tube('IsGold', (-.45, 0, .12), (-.7, 0, -.2), .05, 5, .02)
        if i % 3: seat(Q, -.06, 0, .36, 1, 0)
    end()
    arbor(W, -201.5, -337, .9, 3.0, ('IsMint', 'IsTeal')); K = W.at(-201.5, -337, 0, .9); [K.box('IsTimber', -.5+2.0*cos(a), .5+2.0*cos(a), -.5+2.0*sin(a), .5+2.0*sin(a), 0, .45) for a in (.5, 2.6, 4.7)]
    K = W.at(-177, -362); K.lathe('IsPlaster', 0, 0, [(4.7, Z0), (4.7, 4.4)], 24); petals(K, 0, 0, 10, .1, 6.3, 7.9, 4.2, 1.0, ('IsMustard', 'IsPersimmon')); lantern(K, 0, 0, 8.6, .6); [pane(K.at(0, 0, a).at(0, 4.70), 0, 1.6, 1.3, 2.0) for a in np.arange(9)/9*2*pi]; IP.prism('IsPlaster', np.array([(-190, -350.5), (-188, -349), (-182, -353), (-177, -358), (-180, -360), (-185, -354.5)]), Z0, 3.4, 'IsMint')
    # 떨어지는 탑: 하늘로 자란 대나무 한 그루. 마디마다 도톰하고 꼭대기에 잎이 돋는다
    gx, gy = -187.5, -423.5; K = W.at(gx, gy); K.lathe('IsStone', 0, 0, [(7.2, Z0), (7.2, .95), (.001, .95)], 28); K.lathe('IsRock', 0, 0, [(3.4, .95), (3.1, 1.7), (2.3, 2.3), (1.9, 2.4)], 14, False); NODE = 5.5; prof = [(1.9, 1.0)]
    for i in range(12): z = 2.4+i*NODE; prof += [(1.80, z), (2.02, z+.18), (2.02, z+.34), (1.80, z+.52), (1.74, z+NODE*.5)]
    K.lathe('IsBamboo', 0, 0, prof+[(1.80, 68.2), (2.02, 68.4), (2.02, 68.6), (1.7, 68.8), (1.7, 70.6), (.001, 70.8)], 28); [K.at(0, 0, a).box('IsSteel', -.12, .12, 1.80, 2.10, 3, 67.5) for a in (.4, .4+pi/2, .4+pi, .4+pi*1.5)]
    def blade(K, a, r0, z, L, up, w, m='IsBamboo'):
        """댓잎 한 장: 길고 끝이 뾰족하며 처진다"""
        t = np.linspace(0, 1, 10); q = np.array([-1, 0, 1.]); G_ = [[(r0+L*s*cos(a)*1-w*sin(pi*s**.6)*e*sin(a) if False else (r0+L*s)*cos(a)-w*sin(pi*s**.6)*e*sin(a), (r0+L*s)*sin(a)+w*sin(pi*s**.6)*e*cos(a), z+L*(up*s-1.0*s*s)-.12*abs(e)*w*0+(.10*abs(e)*w)) for e in q] for s in t]; X = np.array([[K.V(*p) for p in row] for row in G_]); K.p.grid(m, X); K.p.grid(m, X-(0, 0, .05), flip=True)
    for i in range(15): blade(K, i*2.39996, 1.5, 70.2-.55*(i % 3), 4.6-.7*(i % 3), 1.25-.28*(i % 3), .52)
    for i, z in enumerate((13.4, 24.4, 35.4, 46.4, 57.4)): K.beam('IsBamboo', (0, 0, 70.8), (0, 0, 72.5), .12) if i == 0 else None
    for i in range(9): a = i/9*TAU+.2; r = 4.1+.9*(i % 2); h = 1.6+1.4*((i*4) % 3)/2; K.lathe('IsBamboo', r*cos(a), r*sin(a), [(.42, .9), (.46, 1.3), (.30, .95+h*.6), (.02, .95+h)], 9); blade(K.at(r*cos(a), r*sin(a)), a, .1, .95+h*.6, 1.3, 1.1, .16)      # 밑동의 죽순
    for a in (np.radians(200), np.radians(20)): [K.at(0, 0, a).text('IsGold', t, (0, 2.12, 60-i*3.4), (-1, 0, 0), (0, 0, 1), 1.9) for i, t in enumerate('대숲오름')]
    rail([(gx+6.6*cos(a), gy+6.6*sin(a)) for a in np.linspace(.6, 6.0, 20)], .95, 'IsSteel', 2.2)
    K, end, seat = ride('RideDrop', gx, gy, 5.); K.lathe('IsMustard', 0, 0, [(2.35, -.2), (3.3, -.3), (3.3, .5), (2.35, .5), (2.35, -.2)], 28, False); K.lathe('IsPersimmon', 0, 0, [(3.32, 0), (3.32, .2)], 28); K.lathe('IsLamp', 0, 0, [(3.31, .56), (3.0, .64)], 28); petals(K, 0, 0, 14, 2.6, 4.3, 1.75, -.05, .25, ('IsPink', 'IsFrame'), thick=.07, ns=6, nv=5); K.lathe('IsFrame', 0, 0, [(2.5, .5), (2.5, 1.8), (2.7, 1.85)], 28)
    for i in range(28): Q = K.at(0, 0, i/28*2*pi); Q.box('IsDark', -.26, .26, 3.3, 3.75, -.95, -.85); Q.box(PATCH[i % 7], -.26, .26, 3.3, 3.42, -.9, .45); Q.beam('IsGold', (-.3, 3.3, .45), (-.3, 3.74, -.3), .07); seat(Q, 0, 3.56, -.85)
    end()
    # 튕기는 탑: 마을 어귀의 솟대. 장대에 색띠를 감고 꼭대기에 나무 오리 세 마리
    K = W.at(-219.5, -371.5); K.lathe('IsStone', 0, 0, [(4.6, Z0), (4.6, .9), (.001, .9)], 24); K.lathe('IsRock', 0, 0, [(2.0, .9), (1.7, 1.5), (.9, 1.9)], 10, False); K.lathe('IsTimber', 0, 0, [(.78, .9), (.74, 20), (.62, 36.6), (.001, 36.7)], 16); [K.lathe(c, 0, 0, [(.80, z), (.80, z+.9)], 16) for i, z in enumerate((6, 13, 20, 27, 33.6)) for c in [('IsPersimmon', 'IsTeal', 'IsMustard', 'IsFrame', 'IsPlum')[i]]]
    def duck(K, u, v, z, s=1., m='IsTimber'):
        K.tube(m, (u, v, z-.9*s), (u, v, z), .09*s, 6); K.tube(m, (u-1.05*s, v, z+.30*s), (u-.1*s, v, z+.12*s), .10*s, 9, .44*s); K.tube(m, (u-.1*s, v, z+.12*s), (u+.62*s, v, z+.30*s), .44*s, 9, .24*s); K.ball(m, u+.60*s, v, z+.32*s, .26*s, 9); K.tube(m, (u+.58*s, v, z+.35*s), (u+.86*s, v, z+.98*s), .20*s, 8, .15*s); K.ball(m, u+.92*s, v, z+1.08*s, .25*s, 9); K.tube('IsMustard', (u+1.08*s, v, z+1.05*s), (u+1.52*s, v, z+1.0*s), .11*s, 7, .05*s)
    K.beam('IsTimber', (-2.0, 0, 36.7), (2.0, 0, 36.7), .24); duck(K, 0, 0, 38.0, 1.5); duck(K, -1.75, 0, 37.7, .95); duck(K, 1.75, 0, 37.7, .95)
    K, end, seat = ride('RideBungee', -219.5, -371.5, 3.)
    for i, a in enumerate((0, pi/2, pi, -pi/2)): Q = K.at(0, 0, a); c = ('IsPersimmon', 'IsTeal', 'IsMustard', 'IsMint')[i]; Q.box(c, -1.5, 1.5, .98, 1.3, -.3, .9); Q.quad(c, *[(1.5*cos(t), 1.3, .9+.75*sin(t)) for t in np.linspace(0, pi, 11)]); Q.quad(c, *[(-1.5*cos(t), .98, .9+.75*sin(t)) for t in np.linspace(0, pi, 11)]); [Q.quad(c, (1.5*cos(b), .98, .9+.75*sin(b)), (1.5*cos(t), .98, .9+.75*sin(t)), (1.5*cos(t), 1.3, .9+.75*sin(t)), (1.5*cos(b), 1.3, .9+.75*sin(b))) for t, b in zip(np.linspace(0, pi, 11)[:-1], np.linspace(0, pi, 11)[1:])]; Q.box('IsDark', -1.4, 1.4, 1.3, 1.75, -.1, 0); [(seat(Q, u, 1.55, 0), Q.beam('IsGold', (u+.28, 1.3, .7), (u+.28, 1.75, .1), .07)) for u in (-.95, -.32, .32, .95)]
    end()
    # 꽃그네: 초승달 모양 기둥 한 쌍 사이에서 커다란 꽃이 흔들린다
    sx, sy, sa, sh = -259.2, -473.4, np.radians(27.5), 21.; K = W.at(sx, sy, sa); K.box('IsTeal', -7.4, 7.4, -8.5, 8.5, Z0, 1.05, 'IsStone')
    for u in (-6.2, 6.2):
        t = np.linspace(0, pi, 33); out = [(-8.0*cos(q), 1.0+(sh+2.4)*sin(q)**.80) for q in t]; inn = [(-(8.0-.7-2.6*sin(q)**2)*cos(q), 1.0+(sh-1.6)*sin(q)**.80) for q in t]
        for i in range(32):
            q = lambda L, k, e: (u+e*(.28+.30*sin(t[k])), L[k][0], L[k][1]); K.hexa('IsTeal', [q(inn, i, -1), q(inn, i+1, -1), q(out, i+1, -1), q(out, i, -1), q(inn, i, 1), q(inn, i+1, 1), q(out, i+1, 1), q(out, i, 1)][::1]); K.beam('IsFrame', (u, *np.multiply(out[i], (1.01, 1.008))), (u, *np.multiply(out[i+1], (1.01, 1.008))), .35, .22)
            if i % 4 == 2: [K.ball('IsLamp', u+e*(.34+.30*sin(t[i])), (inn[i][0]+out[i][0])/2, (inn[i][1]+out[i][1])/2, .20, 8) for e in (1, -1)]
        [K.lathe('IsPink', u, v, [(1.1, 1.05), (1.0, 1.6), (.001, 1.6)], 12) for v in (-7.7, 7.7)]; lantern(K, u*1.13, 0, sh+.4, .7, 1.0, 'IsPersimmon')
    K.tube('IsSteel', (-6.2, 0, sh), (6.2, 0, sh), .55, 14)
    K, end, seat = ride('RideSwing', sx, sy, sh, sa); K.tube('IsBamboo', (0, 0, -.8), (0, 0, -14.6), .40, 12, .5); K.at(0, 0).tube('IsGold', (-1.1, 0, 0), (1.1, 0, 0), .95, 16); [blade(K, a, .35, z, 2.0, .9, .34) for a, z in ((.6, -6.5), (3.7, -7.4), (2.2, -10), (5.3, -10.8))]; K.lathe('IsMustard', 0, 0, [(.6, -15.0), (1.5, -14.6), (1.3, -14.0), (.5, -13.2)], 16); end()
    K, end, seat = ride('RideDisc', sx, sy, sh-15.2, sa); K.lathe('IsDark', 0, 0, [(.3, -.3), (1.3, -.4), (1.3, .1), (.3, .2)], 16); K.lathe('IsMustard', 0, 0, [(4.0, -.35), (4.6, -.35), (4.6, .15), (4.0, .15), (4.0, -.35)], 36, False); K.lathe('IsLamp', 0, 0, [(4.61, -.2), (4.62, 0)], 36); petals(K, 0, 0, 8, .8, 6.0, -.30, .25, .95, ('IsPink', 'IsFrame'), thick=.14, wide=1.0)
    for i in range(24):
        Q = K.at(0, 0, i/24*2*pi)
        if i % 3 == 0: Q.beam('IsGold', (0, .9, 0), (0, 4.1, -.1), .22)
        Q.box(PATCH[i % 7], -.24, .24, 3.8, 3.95, 0, .78); Q.box('IsDark', -.24, .24, 3.35, 3.8, 0, .1); seat(Q, 0, 3.6, .1, 0, -1)
    end()
    # 물결 북: 물결 모양 판 사이의 반원 궤도를 오가는 커다란 북
    hx, hy, ha, HR = -175.5, -381.2, np.radians(-12.7), 8.8; K = W.at(hx, hy, ha); K.box('IsStone', -9, 9, -4.2, 4.2, Z0, .9); ph = np.linspace(-1.62, 1.62, 33); A = lambda r, p, v: (r*sin(p), v, 1.9+HR-r*cos(p))
    for v in (-1.3, 1.3): K.path('IsSteel', [A(HR, p, v) for p in ph], .34, .5)
    for e in (-1, 1):
        for k, c in enumerate(('IsTeal', 'IsMint', 'IsFrame')):          # 겹친 물결 판 세 겹
            v0, v1 = e*(1.5+.38*k), e*(1.5+.38*(k+1)); W_ = lambda p: max(.35, (1.0+.72*(2-k))*(1+.22*cos(p*9+k*2.0)))
            for p, q in zip(ph[:-1], ph[1:]):
                f = lambda r, a, v: (A(r, a, v)[0], v, max(.85, A(r, a, v)[2])); P_ = [f(HR+.1, p, v0), f(HR+.1, q, v0), f(HR+.1+W_(q), q, v0), f(HR+.1+W_(p), p, v0)]; Q_ = [(a, v1, z) for a, _, z in P_]; K.hexa(c, (P_+Q_) if e < 0 else (Q_+P_))
        for g in (1, -1): K.lathe('IsGold', 0, 0, [(.001, 0), (.001, 0)], 3) if False else K.ball('IsMoon', *A(HR+1.5, g*1.66, e*2.1), .75, 12)
    for p in ph[::2]: K.beam('IsTimber', A(HR+.2, p, -1.4), A(HR+.2, p, 1.4), .2)
    K, end, seat = ride('RideDisk', hx, hy, 1.9, ha); K.lathe('IsPersimmon', 0, 0, [(2.2, .30), (2.95, .45), (3.08, .75), (2.95, 1.0), (1.4, 1.05)], 28); K.lathe('IsFrame', 0, 0, [(1.35, 1.05), (1.42, 1.5), (1.3, 1.95), (.001, 2.05)], 24); K.lathe('IsGold', 0, 0, [(3.02, .62), (3.12, .70), (3.12, .80), (3.02, .88)], 28); [K.ball('IsGold', 2.98*cos(a), 2.98*sin(a), .52, .09, 6) for a in np.arange(20)/20*TAU]; [K.box('IsDark', u-.25, u+.25, -1.45, 1.45, .25, .5) for u in (-.8, .8)]; [seat(K.at(0, 0, i/16*2*pi), 0, 2.45, 1.16) for i in range(16)]; K.lathe('IsLamp', 0, 0, [(1.44, 1.45), (1.44, 1.60)], 20); end()
    # 꽃가마 열차의 선로와 바위산 둘레 물길
    S = spline(LOOP, 8); isle = pts(CT['water']['isle'][0])
    for i, (a, b) in enumerate(zip(S, np.roll(S, -1, 0))):
        d = (b-a)/np.linalg.norm(b-a); n = np.array((-d[1], d[0], 0)); z = lambda h: np.array((0, 0, h)); IP.beam('IsTrack', a-z(.55), b-z(.55), .7, .75)
        for e in (1, -1): IP.beam('IsTeal', a+n*e*.62-z(.1), b+n*e*.62-z(.1), .16, .22); IP.beam('IsGold', a+n*e*1.05+z(.75), b+n*e*1.05+z(.75), .05); IP.beam('IsTrack', a+n*e*1.05-z(.3), a+n*e*1.05+z(.75), .05) if i % 2 else None
        if i % 2: IP.beam('IsTrack', a+n*1.1-z(.22), a-n*1.1-z(.22), .16, .1)
    for i, p in enumerate(S[4::9]):
        if hypot(p[0]-gx, p[1]-gy) > 7.5: W.lathe('IsTrack', p[0], p[1], [(.34, Z0 if T.inside(isle, p[:1], p[1:2])[0] else -4), (.30, p[2]-3.2), (.42, p[2]-2.4), (1.0, p[2]-.9)], 12); W.lathe(('IsPersimmon', 'IsTeal')[i % 2], p[0], p[1], [(.33, p[2]-4.0), (.40, p[2]-3.9), (.40, p[2]-3.5), (.32, p[2]-3.4)], 12)
    S2 = spline(FLUME, 8)
    for i, (a, b) in enumerate(zip(S2, np.roll(S2, -1, 0))):
        d = b-a; n = np.array((-d[1], d[0], 0))/hypot(d[0], d[1]); IP.beam('IsRock', a-(0, 0, .5), b-(0, 0, .5), 2.0, .3); [IP.beam('IsTimber', a+n*e, b+n*e, .22, 1.1) for e in (1, -1)]; IP.beam('IsFall', a-(0, 0, .32), b-(0, 0, .32), 1.7, .06)
        if i % 5 == 2: [IP.beam('IsTimber', a+n*e*.8-(0, 0, .6), (*(a+n*e*1.3)[:2], Z0), .26) for e in (1, -1)]
    K, end, seat = ride('RideCar', *LOOP[0]); K.box('IsPersimmon', -1.55, 1.55, -.85, .85, .15, .95, 'IsDark'); [K.quad(('IsMustard', 'IsTeal', 'IsFrame')[i % 3], *[(-1.2+i*.6+.26*cos(q), e*.865, .55+.26*sin(q)) for q in np.linspace(0, e*TAU, 11)[:-1]]) for i in range(5) for e in (1, -1)]; [K.tube('IsTimber', (u, v, .95), (u, v, 2.45), .05, 6) for u in (-1.45, 1.45) for v in (-.78, .78)]      # 꽃가마 모양의 차
    R_ = [(-.98*cos(t), 2.42+.55*sin(t)) for t in np.linspace(0, pi, 9)]
    for i, (p, q) in enumerate(zip(R_[:-1], R_[1:])): [K.quad(PATCH[(i*2+j*3) % 7], (u0, *p), (u1, *p), (u1, *q), (u0, *q)) for j, (u0, u1) in enumerate(((-1.75, -.6), (-.6, .6), (.6, 1.75)))]; K.quad('IsFrame', (-1.75, q[0], q[1]-.05), (1.75, q[0], q[1]-.05), (1.75, p[0], p[1]-.05), (-1.75, p[0], p[1]-.05))
    [K.ball('IsGold', u, v, z, .11, 8) for u in (-1.75, 1.75) for v, z in ((-.98, 2.42), (.98, 2.42), (0, 3.0))]; [K.box('IsDark', u-.35, u+.35, v-.12, v+.12, -.15, .2) for u in (-1, 1) for v in (-.62, .62)]; [seat(K, u, v, 1.0, 1, 0) for u in (-.9, .1, 1.0) for v in (-.38, .38)]; end()
    K, end, seat = ride('RideBoat', *FLUME[0]); K.hexa('IsTimber', [(-1.6, -.5, .0), (1.5, -.45, .0), (1.5, .45, .0), (-1.6, .5, .0), (-1.8, -.75, .7), (2.0, -.6, .8), (2.0, .6, .8), (-1.8, .75, .7)]); K.box('IsTeal', -1.9, 2.05, -.78, .78, .62, .70, 'IsDark'); K.beam('IsTimber', (1.95, 0, .7), (2.15, 0, 1.75), .07); lantern(K, 2.17, 0, 1.55, .16, 1.2); [seat(K, u, v, .70, 1, 0) for u in (-1.1, 0, 1.0) for v in (-.33, .33)]; end()      # 등을 단 나룻배
    # ── 광장의 살림: 가로등, 파라솔 탁자, 수레 가게, 긴 의자
    LM = [(-203, -424), (-196, -414), (-181, -434), (-172, -431), (-184, -395), (-196, -391), (-203, -386), (-212, -364), (-209, -349), (-193, -360), (-213, -343), (-222, -340), (-189, -350), (-168, -366), (-271, -410), (-270, -392), (-268, -426), (-257, -440), (-236, -441), (-232, -472), (-246, -484), (-222, -476), (-205, -474), (-187, -462), (-178, -447), (-272, -480), (-286, -475), (-275, -437), (-280, -412), (-292, -398), (-226, -390), (-250, -391), (-252, -416), (-226, -423), (-165, -433), (-146, -425), (-143, -405), (-141, -390), (-150, -398), (-233, -462)]
    for x, y in LM: K = W.at(x, y, 0, Z0); K.lathe('IsTeal', 0, 0, [(.22, 0), (.18, .5), (.06, .7), (.05, 3.6)], 6); K.beam('IsTeal', (-.55, 0, 3.65), (.55, 0, 3.65), .06); [(K.ball('IsLamp', u, 0, 3.32, .20, 6, 1.25), K.lathe('IsPersimmon', u, 0, [(.12, 3.54), (.10, 3.64)], 6, False)) for u in (-.5, .5)]
    for i, (x, y) in enumerate([(-206, -419), (-201, -420.5), (-179, -437), (-207, -345), (-211, -346.5), (-198, -345.5), (-188, -356), (-223, -346), (-226, -478), (-216, -475.5), (-199, -470.5), (-265, -438), (-243, -444), (-172, -374.5), (-148, -416), (-146, -412)]):
        K = W.at(x, y, i*.7, Z0); K.tube('IsSteel', (0, 0, 0), (0, 0, 2.6), .03, 6); K.lathe('IsFrame', 0, 0, [(.5, .72), (.5, .76), (.001, .76)], 14); K.lathe(('IsPersimmon', 'IsTeal', 'IsMustard', 'IsMint')[i % 4], 0, 0, [(1.45, 2.12), (1.4, 2.16), (.03, 2.65)], 8, False)
        for a in (0, 2.1, 4.2): Q = K.at(0, 0, a); Q.box('IsTimber', -.22, .22, .75, 1.15, .40, .46); Q.box('IsTimber', -.22, .22, 1.11, 1.15, .46, .95); [Q.beam('IsDark', (u, v, 0), (u, v, .42), .03) for u in (-.18, .18) for v in (.8, 1.1)]; T.SEATS.setdefault('IsleSit', []).append([*np.round(Q.V(0, .92, .46), 3).tolist(), round((a+i*.7-pi/2) % (2*pi), 3), 1])
    for i, (x, y, a, t) in enumerate([(-194, -404, 1.2, '솜사탕'), (-206, -365, 2.4, '풍선'), (-268, -432, 0, '군밤'), (-236, -475.5, .2, '츄러스'), (-183.5, -451, -1, '팝콘'), (-221, -347, .4, '붕어빵')]):
        K = W.at(x, y, a, Z0); m = ('IsPersimmon', 'IsTeal', 'IsPlum')[i % 3]; K.box('IsFrame', -1.1, 1.1, -.55, .55, .35, 1.1, 'IsTimber'); K.box(m, -1.12, 1.12, .54, .6, .75, 1.08); K.text('IsGold', t, (0, .61, .915), (-1, 0, 0), (0, 0, 1), .22); [K.tube('IsDark', (u, v-.05, .3), (u, v+.05, .3), .3, 12) for u in (-.75, .75) for v in (-.6, .6)]; [K.tube('IsGold', (u, v, 1.1), (u, v, 2.15), .03, 5) for u in (-1, 1) for v in (-.5, .5)]
        for j in range(8):
            a0, b0 = -1.3+j*.325, -1.3+(j+1)*.325
            for e in (1, -1): K.quad(m if j % 2 else 'IsFrame', (a0, e*.8, 2.1), (b0, e*.8, 2.1), (b0, 0, 2.6), (a0, 0, 2.6))
        K.box('IsLamp', -.9, .9, -.03, .03, 2.05, 2.09)
        if t == '풍선': [K.ball(('IsPersimmon', 'IsTeal', 'IsMint', 'IsFrame', 'IsMustard')[j % 5], -1.1+.32*cos(j*2.4)*sqrt(j/9), .3+.32*sin(j*2.4)*sqrt(j/9), 2.9+(j % 3)*.32, .19, 8, 1.2) for j in range(10)]; K.beam('IsDark', (-1.1, .3, 1.1), (-1.1, .3, 3), .02)
    for x, y, a in ((-264, -395, 1.6), (-265, -412, 1.4), (-192, -391.5, 2.8), (-240, -480, .1), (-211, -477, .35), (-181, -457, 1), (-214, -352, -1), (-205, -331.5, 2.6)):
        K = W.at(x, y, a, Z0); K.box('IsTimber', -.9, .9, -.2, .22, .40, .46); K.box('IsTimber', -.9, .9, -.24, -.18, .55, .9); [K.box('IsDark', u-.04, u+.04, *q) for u in (-.75, .75) for q in ((-.24, .2, 0, .42), (-.24, -.2, .4, .9))]
        T.SEATS['IsleSit'].append([*np.round(K.V(.4, .02, .46), 3).tolist(), round(a+pi/2, 3), 1])
    T.place('PlayIsle', IP.mesh()); keep = [(cx, cy, 27), (gx, gy, 8), (-219.5, -371.5, 5), (sx, sy, 19), (hx, hy, 12), (-201.5, -337, 5)]+[(x, y, 1.8) for x, y in LM]
    json.dump(dict(loop=np.round(S, 2).tolist(), flume=np.round(S2, 2).tolist(), lamps=LM, keep=keep, half=[HR, 1.9, ha], arm=15.2, seats=T.SEATS), open(T.HERE+'/web/src/isle.json', 'w'), separators=(',', ':'))
