"""석촌호수 서호의 섬: 성과 다리, 바위 요새, 나무 뼈대 집, 놀이기구. 섬과 건물 자리는 OpenStreetMap, 모양은 공개된 사진을 눈으로 보고
새로 만든 것이라 층수와 높이, 창 수는 추정이다. 움직이는 부분은 이름이 Ride로 시작하는 물체로 따로 두고 web/src/rides.js가 움직인다.
사람은 만들지 않는다. 탈 자리와 방향을 web/src/isle.json에 남기면 웹 화면이 사람을 앉힌다"""
import json, numpy as np
from math import pi, cos, sin, hypot, atan2, sqrt
from kit import Lined as Kit, lean
Z0 = .6                                                                 # 섬 바닥 높이
# 순환 열차와 바위 요새를 도는 궤도: (x, y, 높이). web으로도 보낸다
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
    for a in [('IsleGround', (.40, .35, .29), 0, .92), ('IsleBank', (.26, .20, .13), 0, .95), ('IsWall', (.80, .765, .70), 0, .75), ('IsPlaster', (.80, .75, .65), 0, .8), ('IsRose', (.62, .40, .34), 0, .8), ('IsStone', (.52, .47, .41), 0, .85), ('IsSand', (.62, .50, .39), 0, .85), ('IsRock', (.36, .30, .25), 0, .95), ('IsTimber', (.13, .070, .040), 0, .7), ('IsWin', (.10, .13, .15), 0, .15), ('IsFrame', (.70, .68, .62), 0, .6), ('IsDeep', (.045, .035, .03), 0, .8), ('IsBlue', (.18, .44, .60), 0, .6), ('IsLilac', (.50, .36, .58), 0, .6), ('IsGreen', (.15, .33, .22), 0, .6), ('IsTile', (.36, .16, .10), 0, .7), ('IsSlate', (.30, .31, .32), 0, .8), ('IsGold', (.78, .52, .12), .5, .35), ('IsTrack', (.42, .64, .76), .1, .45), ('IsYellow', (.80, .52, .04), 0, .45), ('IsRed', (.62, .06, .05), 0, .55), ('IsSteel', (.78, .79, .80), .1, .45), ('IsCheck', (.82, .84, .86), 0, .45), ('IsDark', (.05, .055, .07), 0, .5), ('IsLamp', (1, .92, .76), 0, .4), ('IsCloth', (.06, .20, .52), 0, .8)]: T.mat(*a)
    CT, pts = T.CT, T.pts; Part = lean(T.Part); IP = Part('MagicIsle'); W = Kit(IP); FP = [pts(q) for q in CT['isleb']]
    # ── 도움 함수
    sides = lambda K, w, d: [(K.at(0, d/2, 0), w), (K.at(0, -d/2, pi), w), (K.at(w/2, 0, -pi/2), d), (K.at(-w/2, 0, pi/2), d)]
    def pane(K, u, z, w, h, arch=False, fr='IsFrame', bars=True):
        """창: 벽(v=0)에서 조금 나온 틀, 안으로 들어간 유리, 창살"""
        A = (lambda w, h, o: [(w/2, -o), (-w/2, -o), (-w/2, h*.62), (-w*.29, h*.86), (0, h), (w*.29, h*.86), (w/2, h*.62)]) if arch else (lambda w, h, o: [(w/2, -o), (-w/2, -o), (-w/2, h), (w/2, h)])
        o, i = A(w+.28, h+.14, .14), A(w, h, 0); n = len(o); K.p.add(fr, [K.V(u+a, .07, z+b) for a, b in o]+[K.V(u+a, .07, z+b) for a, b in i]+[K.V(u+a, 0, z+b) for a, b in o], [[j, (j+1) % n, (j+1) % n+n, j+n] for j in range(n)]+[[(j+1) % n, j, j+2*n, (j+1) % n+2*n] for j in range(n)])
        K.quad('IsWin', *[(u+a, .025, z+b) for a, b in i])
        if bars: K.quad(fr, (u+.03, .06, z), (u-.03, .06, z), (u-.03, .06, z+h*.95), (u+.03, .06, z+h*.95)); K.quad(fr, (u+w/2, .06, z+h*.52), (u-w/2, .06, z+h*.52), (u-w/2, .06, z+h*.52+.06), (u+w/2, .06, z+h*.52+.06))
    def crenel(K, P, z, s=1.15, m='IsWall', h=.75, w=.42):
        for a, b in zip(P[:-1], P[1:]):
            L = hypot(b[0]-a[0], b[1]-a[1]); Q = K.at(a[0], a[1], atan2(b[1]-a[1], b[0]-a[0])); n = max(1, round(L/s))
            for i in range(n): c = (i+.5)*L/n; Q.box(m, c-L/n*.29, c+L/n*.29, -w/2, w/2, z, z+h)
            Q.box(m, -w*.6, L+w*.6, -w*.62, w*.62, z-.32, z)
    def cone(K, u, v, r, z, h, m, n=16): K.lathe(m, u, v, [(.001, z-.02), (r, z), (r*.80, z+h*.16), (r*.40, z+h*.56), (.03, z+h)], n); K.tube('IsGold', (u, v, z+h-.15), (u, v, z+h+1.5), .05, 5); K.ball('IsGold', u, v, z+h+.25, .16, 6)
    def turret(K, u, v, r, h, c, m='IsBlue', z0=Z0, wall='IsWall', crown=True, n=16, win=4.2, flag=False):
        P = [(r*1.10, z0), (r*1.10, z0+.5), (r, z0+.8), (r, h-1.5), (r*1.20, h-.8), (r*1.20, h)]; K.lathe(wall, u, v, P+[(r*1.02, h), (r*1.02, h-.3), (.001, h-.3)] if crown else P[:4]+[(r, h)], n)
        k = max(6, round(r*5))
        if crown:
            for i in range(k): Q = K.at(u, v, (i+.5)/k*2*pi); Q.box(wall, -r*.34 if k < 7 else -r*1.9/k, r*.34 if k < 7 else r*1.9/k, r*1.01, r*1.20, h, h+.6)
        if c: cone(K, u, v, r*(1.0 if crown else 1.22), h+(.1 if crown else -.05), c, m, n)
        for j, z in enumerate(np.arange(z0+2.6, h-3.0, win)):
            for i in range(2 if r < 2 else 3): pane(K.at(u, v, j*1.1+i*2*pi/(2 if r < 2 else 3)).at(0, r*.985), 0, z, min(.8, r*.42), 1.5, True, bars=r > 2)
        if flag: K.quad('IsCloth', (u, v, h+c+1.5), (u+1.1, v, h+c+1.25), (u, v, h+c+.95))
    def gable(K, w, d, h, rh, m, o=.55, wall='IsPlaster', tim=True):
        """용마루가 u를 따르는 박공지붕: 두께와 처마, 박공벽과 나무 뼈대"""
        s = rh/(d/2)
        for e in (1, -1):
            A = lambda t: [(-w/2-o, e*(d/2+o), h-o*s+t), (w/2+o, e*(d/2+o), h-o*s+t), (w/2+o, 0, h+rh+t), (-w/2-o, 0, h+rh+t)]; f = 1 if e < 0 else -1; K.hexa(m, A(.03)[::f]+A(.24)[::f])
        K.box(m, -w/2-o, w/2+o, -.14, .14, h+rh+.16, h+rh+.42)
        for e in (1, -1):
            Q = K.at(e*w/2, 0, -e*pi/2); Q.quad(wall, (d/2, 0, h), (-d/2, 0, h), (0, 0, h+rh))
            if tim:
                for g in (1, -1): Q.beam('IsTimber', (g*(d/2+o*.7), .42, h-o*s*.7-.06), (0, .42, h+rh-.06), .14, .26)
                Q.box('IsTimber', -d*.28, d*.28, 0, .07, h+rh*.42, h+rh*.42+.16); Q.box('IsTimber', -.08, .08, 0, .07, h, h+rh*.95)
            if rh > 2.6 and d > 5: pane(Q, -.62, h+.5, .8, 1.0); pane(Q, .62, h+.5, .8, 1.0)
    def wallface(K, w, h, wall, tim, door=None, shop=False):
        """벽 한 면의 꾸밈: 돌 밑단, 나무 뼈대, 층마다 창"""
        z0 = Z0; K.box('IsStone', -w/2-.05, w/2+.05, 0, .09, z0, z0+.75); fl = np.arange(z0+.9, h-1.7, 3.1); n = max(1, int((w-.9)//2.35)); st = (w-.7)/n
        for j, z in enumerate(fl):
            for i in range(n):
                u = -w/2+.35+(i+.5)*st
                if shop and j == 0 or door is not None and j == 0 and abs(u-door) < 1.25: continue
                if n > 3 and (i*3+j*2+int(w*7)) % 5 == 0 and tim: K.beam('IsTimber', (u-st*.42, .035, z-.1), (u+st*.42, .035, z+2.0), .15, .07); K.beam('IsTimber', (u+st*.42, .035, z-.1), (u-st*.42, .035, z+2.0), .15, .07); continue
                pane(K, u, z+.35, min(1.15, st*.5), 1.45, fr='IsTimber' if tim else 'IsFrame')
                if (i+j) % 3 == 1 and not tim: [K.box('IsBlue', u+e*.92-.24, u+e*.92+.24, .02, .08, z+.32, z+1.86) for e in (-1, 1)]
        if tim:
            for u in np.linspace(-w/2+.09, w/2-.09, n+1): K.box('IsTimber', u-.09, u+.09, 0, .075, z0+.75, h)
            for z in [*(fl+2.45), h-.2]: K.box('IsTimber', -w/2, w/2, 0, .09, z-.1, z+.1)
        if door is not None: K.box('IsTimber', door-.72, door+.72, .02, .12, z0, z0+2.45); K.box('IsStone', door-.95, door+.95, 0, .7, z0, z0+.12); K.quad('IsWin', (door+.45, .13, z0+1.2), (door-.45, .13, z0+1.2), (door-.45, .13, z0+2.1), (door+.45, .13, z0+2.1)); K.ball('IsLamp', door+1.05, .3, z0+2.3, .12, 8)
        if shop:                                                        # 차양 달린 가게
            K.box('IsTimber', -w/2+.3, w/2-.3, 0, .10, z0+.75, z0+2.7); K.quad('IsWin', (w/2-.5, .11, z0+.9), (-w/2+.5, .11, z0+.9), (-w/2+.5, .11, z0+2.5), (w/2-.5, .11, z0+2.5)); m = max(3, int(w//1.2)); [K.box('IsTimber', u-.05, u+.05, .1, .15, z0+.9, z0+2.5) for u in np.linspace(-w/2+.5, w/2-.5, m)]
            for i in range(m): a, b = -w/2+.3+(w-.6)*i/m, -w/2+.3+(w-.6)*(i+1)/m; K.hexa('IsRed' if i % 2 == 0 else 'IsFrame', [(a, .1, 3.35), (b, .1, 3.35), (b, 1.5, 2.75), (a, 1.5, 2.75), (a, .1, 3.42), (b, .1, 3.42), (b, 1.5, 2.82), (a, 1.5, 2.82)])
            K.box('IsLamp', -w/2+.6, w/2-.6, .2, .26, 3.2, 3.26)
    def house(K, w, d, h, m='IsBlue', wall='IsPlaster', tim=True, k=.95, dorm=0, chim=1, door=0., shop=False):
        """용마루가 u를 따르는 집. 앞은 +v"""
        rh = d/2*k; K.box(wall, -w/2, w/2, -d/2, d/2, Z0, h); gable(K, w, d, h, rh, m, wall=wall, tim=tim)
        for j, (Q, l) in enumerate(sides(K, w, d)): wallface(Q, l, h, wall, tim, door=door if j == 0 else None, shop=shop and j == 0)
        for i in range(dorm):                                           # 지붕창
            for e in (0, pi):
                u = (i+.5)*w/dorm-w/2; Q = K.at(0, 0, e).at(u, d*.30); zb = h+rh*.24; Q.box(wall, -.75, .75, -1.6, .55, zb, zb+1.45); pane(Q.at(0, .55), 0, zb+.25, .8, 1.0, fr='IsTimber' if tim else 'IsFrame')
                for g in (1, -1): R = [(0, -2.6, 2.35), (0, .8, 2.35), (g*1.05, .8, 1.30), (g*1.05, -2.6, 1.30)][::-g]; Q.hexa(m, [(a, b, zb+c) for a, b, c in R]+[(a, b, zb+c+.15) for a, b, c in R])
                Q.quad(wall, (.75, .55, zb+1.45), (-.75, .55, zb+1.45), (0, .55, zb+2.3))
        for i in range(chim): u, v = w*(.30-.62*i), -d*.16; K.box('IsStone', u-.5, u+.5, v-.42, v+.42, h, h+rh+1.5); K.box('IsRose', u-.62, u+.62, v-.54, v+.54, h+rh+1.3, h+rh+1.6); [K.tube('IsTile', (u+e, v, h+rh+1.6), (u+e, v, h+rh+2.2), .14, 8) for e in (-.24, .24)]
    def rect(P):
        """가장 작은 사각형: 가운데, 방향, 긴 변, 짧은 변"""
        b = None
        for a, c in zip(P, np.roll(P, -1, 0)):
            if hypot(*(c-a)) < 1.5: continue
            u = (c-a)/hypot(*(c-a)); v = np.array((-u[1], u[0])); s, t = np.ptp(P@u), np.ptp(P@v)
            if b is None or s*t < b[0]: b = (s*t, u, v, s, t)
        _, u, v, s, t = b; c = u*((P@u).min()+(P@u).max())/2+v*((P@v).min()+(P@v).max())/2; a = atan2(u[1], u[0]); return (*c, a, s, t) if s > t else (*c, a+pi/2, t, s)
    def loop(P): return [tuple(p) for p in P]+[tuple(P[0])]
    def rail(P, z, m='IsWall', s=3.2):
        for a, b in zip(P[:-1], P[1:]):
            L = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(L/s)); Q = W.at(a[0], a[1], atan2(b[1]-a[1], b[0]-a[0]), z)
            for i in range(n): Q.box(m, i*L/n-.18, i*L/n+.18, -.18, .18, 0, 1.15); Q.ball(m, i*L/n, 0, 1.28, .17, 6)
            for h in (.35, .95): Q.box(m, 0, L, -.06, .06, h, h+.10)
            for u in np.arange(.4, L, .8): Q.beam(m, (u, 0, .4), (u, 0, .95), .07)
    # ── 섬 바닥과 비탈, 난간
    area = lambda P: sum(P[j][0]*P[(j+1) % len(P)][1]-P[(j+1) % len(P)][0]*P[j][1] for j in range(len(P)))
    for q in CT['water']['isle']:
        P = pts(q); m = len(P); P = P if area(P) > 0 else P[::-1]; IP.prism('IsleGround', P, -.2, Z0, wall=False); e = np.roll(P, -1, 0)-np.roll(P, 1, 0); e /= np.hypot(*e.T)[:, None]; N = np.stack([e[:, 1], -e[:, 0]], 1); O = P+N*2.4
        IP.add('IsleBank', [(*p, Z0) for p in P]+[(*p, -5.) for p in O], [[j, j+m, (j+1) % m+m, (j+1) % m] for j in range(m)]); rail(loop(P-N*.7), Z0)
    # ── 성: 문은 남남동. 층층이 물러나는 몸채, 문루, 뾰족탑
    cx, cy, ca = -236., -405.5, np.radians(207.5); C = W.at(cx, cy, ca)
    C.box('IsWall', -11, 11, -12.5, 10.5, Z0, 12.5); crenel(C, loop([(-11, -12.5), (11, -12.5), (11, 10.5), (-11, 10.5)]), 12.8)
    for Q, w in sides(C.at(0, -1), 22, 23):
        Q.box('IsStone', -w/2-.1, w/2+.1, 0, .16, Z0, Z0+1.1); Q.box('IsWall', -w/2, w/2, 0, .14, 6.3, 6.6)
        for u in np.linspace(-w/2+4, w/2-4, 5): pane(Q, u, 2.6, 1.2, 2.6, True); pane(Q, u, 7.8, 1.0, 2.5, True); Q.box('IsWall', u+1.9, u+2.4, 0, .3, Z0, 11.6) if u < w/2-5 else None
    G = C.at(0, 10.5); G.box('IsWall', -5.6, 5.6, 0, 4.2, 7.6, 13.2); [G.box('IsWall', *q, 0, 4.2, Z0, 7.6) for q in ((-5.6, -2.5), (2.5, 5.6))]; F = G.at(0, 4.2); crenel(G, [(-5.6, 0), (-5.6, 4.2), (5.6, 4.2), (5.6, 0)], 13.5)      # 문루와 아치문
    ar = [(2.5, 0), (-2.5, 0), (-2.5, 3.6), (-1.75, 5.2), (-.9, 6.2), (0, 6.9), (.9, 6.2), (1.75, 5.2), (2.5, 3.6)]
    F.quad('IsWall', (-2.5, 0, Z0+3.6), (-2.5, 0, 7.7), (0, 0, 7.7), (0, 0, 7.5), (-.9, 0, Z0+6.2), (-1.75, 0, Z0+5.2)); F.quad('IsWall', (2.5, 0, Z0+3.6), (1.75, 0, Z0+5.2), (.9, 0, Z0+6.2), (0, 0, 7.5), (0, 0, 7.7), (2.5, 0, 7.7)); G.quad('IsDeep', *[(a, .06, Z0+b) for a, b in ar]); [G.box('IsLamp', u-.12, u+.12, .1, .3, 3.2, 3.7) for u in (-1.9, 1.9)]
    [F.beam('IsStone', (a[0]*1.06, .06, Z0+a[1]*1.02), (b[0]*1.06, .06, Z0+b[1]*1.02), .40, .34) for a, b in zip(ar[1:], ar[2:]+ar[:1]) if a[1]+b[1] > 0]
    [F.box('IsTimber', a-.05, a+.05, -.4, -.32, Z0+3.0, Z0+6.6-abs(a)*1.1) for a in np.arange(-2, 2.1, .5)]; F.box('IsTimber', -2.4, 2.4, -.42, -.3, Z0+3.0, Z0+3.2); F.lathe('IsGold', 0, .1, [(.001, 9.2), (.55, 9.6), (.72, 10.3), (.55, 11.0), (.001, 11.4)], 12)
    for u in (-4.1, 4.1): F.box('IsCloth', u-.62, u+.62, .05, .12, 5.4, 11.6); F.box('IsGold', u-.75, u+.75, .04, .2, 11.6, 11.75); F.ball('IsGold', u, .12, 9.0, .32, 10); F.box('IsFrame', u-.62, u+.62, .05, .13, 5.4, 5.6); F.box('IsFrame', u-.62, u+.62, .05, .13, 7.0, 7.12)
    for u, v, r, h, c in ((-11, -12.5, 2.5, 17, 8), (11, -12.5, 2.5, 16, 8), (-11, 10.5, 2.6, 15.5, 8), (11, 10.5, 2.6, 16.5, 8), (-5.8, 14.4, 1.5, 16.5, 6), (5.8, 14.4, 1.5, 16.5, 6), (-11, -1, 1.8, 15.5, 6.5), (11, -1, 1.8, 15.5, 6.5)): turret(C, u, v, r, h, c)
    C.box('IsWall', -8, 8, -10.5, 6, 12.5, 20); crenel(C, loop([(-8, -10.5), (8, -10.5), (8, 6), (-8, 6)]), 20.2)
    for Q, w in sides(C.at(0, -2.25), 16, 16.5): [pane(Q, u, 14.6, 1.1, 3.2, True) for u in np.linspace(-w/2+2.6, w/2-2.6, 5)]; Q.box('IsWall', -w/2, w/2, 0, .12, 13.6, 13.8)
    for u in (-4.4, 0, 4.4): Q = C.at(u, 3.2, pi/2, 20); Q.box('IsWall', -2.8, 2.8, -2, 2, -.2, 1.6); gable(Q, 5.6, 4.0, 1.6, 3.6, 'IsBlue', .3, 'IsWall', False); pane(Q.at(2.8, 0, -pi/2), 0, .7, 1.0, 2.2, True)
    for u, v, r, h, c in ((-8, 6, 1.5, 24, 6.5), (8, 6, 1.5, 24, 6.5), (-8, -10.5, 1.6, 26, 7), (8, -10.5, 1.6, 25, 7)): turret(C, u, v, r, h, c, z0=12.5)
    turret(C, 0, -4.2, 4.3, 32.5, 0, z0=19.5, n=24, win=4.4); [C.at(0, -4.2, i/8*2*pi+.39).box('IsWall', -.28, .28, 4.1, 4.75, 19.5, 30.5) for i in range(8)]
    for i, (h, c) in enumerate(((38, 6), (35.5, 5.5), (37, 6), (34.5, 5.5))): a = i*pi/2+.6; turret(C, 4.0*cos(a), -4.2+4.0*sin(a), 1.15, h, c, z0=29, crown=i % 2 == 0, n=12, win=3)
    turret(C, 0, -4.2, 2.0, 39.5, 9.5, z0=32, n=18, win=3, flag=True)
    # 성 앞 돌다리, 뒤로 호수를 건너는 다리, 바깥으로 도는 비탈길
    def bridge(a, b, w, z0, z1, rise, arches, banners=False):
        a, b = np.array(a, float), np.array(b, float); L = hypot(*(b-a)); Q = W.at(*a, atan2(b[1]-a[1], b[0]-a[0])); n = 24; Z = [z0+(z1-z0)*t+rise*sin(pi*t) for t in np.linspace(0, 1, n+1)]; U = np.linspace(0, L, n+1); d = L/arches
        low = lambda u, z: min(z-.45, -2.6+3.25*sqrt(max(0., 1-(2*((u/d) % 1)-1)**2)))
        for i in range(n):
            u0, u1, y0, y1 = U[i], U[i+1], Z[i], Z[i+1]; b0, b1 = low(u0+1e-3, y0), low(u1-1e-3, y1); Q.quad('IsStone', (u0, -w/2, y0), (u1, -w/2, y1), (u1, w/2, y1), (u0, w/2, y0)); Q.quad('IsStone', (u0, w/2, b0), (u1, w/2, b1), (u1, -w/2, b1), (u0, -w/2, b0))
            for e in (1, -1):
                v = e*w/2; q = [(u0, v, b0), (u1, v, b1), (u1, v, y1), (u0, v, y0)]; Q.quad('IsWall', *(q[::-1] if e > 0 else q)); r = [(u0, v-.14), (u1, v-.14), (u1, v+.14), (u0, v+.14)]; zz = (y0, y1, y1, y0); Q.hexa('IsWall', [(*p, z+.95) for p, z in zip(r, zz)]+[(*p, z+1.12) for p, z in zip(r, zz)])
                for t in (.2, .5, .8): u = u0+(u1-u0)*t; z = y0+(y1-y0)*t; Q.box('IsWall', u-.08, u+.08, v-.08, v+.08, z-.05, z+.96)
                if i % 4 == 2: Q.box('IsWall', u0-.25, u0+.25, v-.25, v+.25, y0-.2, y0+1.3); Q.lathe('IsRose', u0, v, [(.16, y0+1.3), (.28, y0+1.62), (.001, y0+1.62)], 10); Q.ball('IsGreen', u0, v, y0+1.72, .26, 8)
                if banners and i % 4 == 0 and 0 < i: Q.tube('IsDark', (u0, v, y0), (u0, v, y0+4.6), .06, 6); Q.ball('IsLamp', u0, v, y0+4.75, .2, 8); f = Q.at(u0, v, pi/2); f.quad('IsCloth', (.65, 0, y0+4.2), (-.65, 0, y0+4.2), (-.32, 0, y0+2.2), (0, 0, y0+1.7), (.32, 0, y0+2.2))
    w2 = lambda u, v: tuple(C.f(u, v, 0)[:2]); bridge(w2(0, 14.7), w2(0, 31), 6, Z0, Z0, .9, 1, True); bridge(w2(0, -12.5), w2(0, -78), 7, 5.6, 2.2, .8, 4, True)
    for u in (-6.2, 6.2):
        for v, h in ((-29, 13), (-43, 11)): turret(C, u, v, 1.7, h, 7.5, z0=-3)
    C.box('IsWall', -6, 6, -29.3, -28.7, 9.2, 11.4); crenel(C, [(-5, -29), (5, -29)], 11.6); C.text('IsGold', '마법의 섬', (0, -29.32, 10.3), (1, 0, 0), (0, 0, 1), 1.1)
    for i in range(16):
        t0, t1 = i/16, (i+1)/16; a0, a1 = -.1+t0*1.75, -.1+t1*1.75; z = Z0+5.8*(1-t0); p = lambda r, a: (10+r*cos(a), 1.5+r*sin(a))
        for r in (6.6, 8.6): C.quad('IsWall', (*p(r, a0), Z0), (*p(r, a1), Z0), (*p(r, a1), z+.9), (*p(r, a0), z+.9))
        C.quad('IsStone', (*p(6.6, a0), z), (*p(8.6, a0), z), (*p(8.6, a1), z), (*p(6.6, a1), z)); C.quad('IsStone', (*p(6.6, a1), z), (*p(8.6, a1), z), (*p(8.6, a1), z-.36), (*p(6.6, a1), z-.36))
    # ── 바위 요새(서쪽): 바위 위의 모래빛 성벽, 둥근 지붕, 양파 지붕 첨탑
    B = np.array([(-324, -402), (-326, -412), (-321, -421), (-309, -426.5), (-298, -427), (-291.5, -422), (-290.5, -412), (-299, -404), (-308, -402), (-315, -401), (-316, -398), (-320, -397)], float)
    def rock(B, zs, ins, amp, n=72, seed=1):
        r = np.random.default_rng(seed); S = spline(np.c_[B, B[:, 0]*0], 8)[:, :2]; S = S[np.linspace(0, len(S), n, endpoint=False).astype(int)]; S = S if area(S) > 0 else S[::-1]; c = S.mean(0); D = S-c; l = np.hypot(*D.T)[:, None]; D /= l; f = r.normal(size=n); f = (f+np.roll(f, 1)+np.roll(f, -1))/2; G_ = []
        for z, i in zip(zs, ins): q = f*.6+r.normal(size=n)*.5; G_.append(np.c_[c+D*(l-i+amp*q[:, None]), z+r.normal(size=n)*.35*(z > 1)])
        G_ = np.array(G_); V = np.r_[G_[-1], [[*c, zs[-1]]]]; IP.grid('IsRock', np.concatenate([G_, G_[:, :1]], 1), smooth=False); IP.add('IsRock', V, [[i, (i+1) % n, n] for i in range(n)])
    rock(B, (-.5, 2.4, 4.6, 6.6, 8.4, 9.2), (-.6, .3, .9, 1.2, 2.2, 3.2), .7); rock(np.array([(-300, -425), (-303, -430), (-291, -449), (-283, -447), (-292, -427)], float), (0, 2.0, 3.4, 4.2), (.2, .8, 1.4, 2.2), .45, 40, 5)
    A_ = W.at(-308.5, -412.5, np.radians(-20)); A_.box('IsSand', -13, 13, -8.2, 8, 6, 15.5, 'IsSlate'); crenel(A_, loop([(-13, -8.2), (13, -8.2), (13, 8), (-13, 8)]), 15.8, 1.5, 'IsSand', .9, .5); A_.box('IsSand', -12, 1, -6.5, 6.5, 15.5, 19); crenel(A_, loop([(-12, -6.5), (1, -6.5), (1, 6.5), (-12, 6.5)]), 19.2, 1.3, 'IsSand', .7)
    for Q, w in sides(A_.at(0, -.1), 26, 16.2):
        for u in np.linspace(-w/2+2.4, w/2-2.4, round(w/4.2)): pane(Q, u, 10.4, 1.4, 3.4, True, 'IsSand'); Q.box('IsSand', u-1.6, u-1.2, 0, .3, 7, 14.8)
        Q.box('IsSand', -w/2, w/2, 0, .22, 9.2, 9.5); Q.box('IsStone', -w/2, w/2, 0, .1, 14.4, 14.7)
    onion = lambda K, u, v, r, z, m='IsGold': (K.lathe(m, u, v, [(r*.8, z), (r*1.12, z+r*.5), (r*1.15, z+r*.95), (r*.8, z+r*1.6), (r*.3, z+r*2.2), (.03, z+r*3.0)], 14), K.tube('IsGold', (u, v, z+r*2.9), (u, v, z+r*3+1.1), .05, 5))
    def minaret(K, u, v, r, z0, h):
        K.lathe('IsSand', u, v, [(r*1.15, z0), (r, z0+.6), (r, h-2.6), (r*1.45, h-2.0), (r*1.45, h-1.3), (r*.95, h-1.3), (r*.85, h)], 14); onion(K, u, v, r*.95, h)
        for i in range(8): a = i/8*2*pi; K.beam('IsSand', (u+r*1.38*cos(a), v+r*1.38*sin(a), h-1.3), (u+r*1.38*cos(a), v+r*1.38*sin(a), h-.6), .14)
        for j, z in enumerate(np.arange(z0+2, h-4.5, 3.4)): [pane(K.at(u, v, j*1.3+k*pi).at(0, r*.98), 0, z, r*.5, 1.6, True, 'IsSand', False) for k in (0, 1)]
    A_.lathe('IsSand', -5.5, 0, [(6.2, 19), (6.2, 21.2), (6.5, 21.4), (6.5, 21.8)], 28); A_.lathe('IsSlate', -5.5, 0, [(6.2*cos(t), 21.8+5.6*sin(t)) for t in np.linspace(0, 1.42, 9)], 28)
    for i in range(14): a = i/14*2*pi; A_.path('IsSand', [(-5.5+6.28*cos(t)*cos(a), 6.28*cos(t)*sin(a), 21.8+5.68*sin(t)) for t in np.linspace(0, 1.4, 7)], .22); pane(A_.at(-5.5, 0, a+.22).at(0, 6.15), 0, 19.5, .8, 1.4, True, 'IsSand', False)
    A_.lathe('IsSand', -5.5, 0, [(1.1, 27.1), (1.0, 28.8), (1.3, 29)], 12); onion(A_, -5.5, 0, 1.1, 29)
    for u, v, r, h in ((4.5, -4.5, 1.7, 27), (8.5, -1.5, 1.4, 31), (5.5, 2.8, 1.2, 25), (11, -6.0, 1.3, 23), (13, 8, 1.5, 20), (-13, 8, 1.4, 19.5), (13, -8.2, 1.6, 20.5), (-13, -8.2, 1.5, 20)): minaret(A_, u, v, r, 6.5 if abs(u) > 12 else 15.4, h)
    Q = A_.at(4, -8.2, pi); a5 = [(a*1.15, b) for a, b in ar]; Q.quad('IsDeep', *[(a, .06, 7.4+b*.95) for a, b in a5]); [Q.beam('IsStone', (a[0], .1, 7.4+a[1]*.95), (b[0], .1, 7.4+b[1]*.95), .5, .4) for a, b in zip(a5[1:], a5[2:]+a5[:1]) if a[1]+b[1] > 0]
    D_ = W.at(-280.5, -456); D_.lathe('IsSand', 0, 0, [(9.2, Z0-.4), (9.2, 1.6), (8.8, 1.8), (8.8, 5.6), (9.3, 5.8), (9.3, 6.3), (8.2, 6.5), (7.9, 7.4), (6.6, 9.4), (4.2, 11.0), (2.0, 11.6), (2.0, 12.4), (.001, 12.4)], 32); onion(D_, 0, 0, 1.2, 12.4)
    for a in np.arange(16)/16*2*pi: pane(D_.at(0, 0, a).at(0, 8.78), 0, 2.2, 1.6, 2.7, True, 'IsSand'); D_.at(0, 0, a+.196).box('IsSand', -.3, .3, 8.7, 9.15, 1.6, 5.8); D_.at(0, 0, a).box('IsStone', -.12, .12, 7.4, 8.0, 7.0, 8.0)
    # ── 나무 뼈대 집들
    M = W.at(-207, -449, np.radians(210)); M.box('IsPlaster', -18, 16, -11.5, 8, Z0, 10, 'IsSlate'); crenel(M, loop([(-18, -11.5), (16, -11.5), (16, 8), (-18, 8)]), 10.2, 2.4, 'IsPlaster', .4, .3); [wallface(Q, w, 10, 'IsPlaster', True) for Q, w in sides(M.at(-1, -1.75), 34, 19.5)]
    for u, v in ((-10, -5), (-6, -5.6), (-2, -4.8), (3, -6), (7, -5), (10, -1), (-12, 0), (4, 0)): M.box('IsSteel', u-1.1, u+1.1, v-.8, v+.8, 10.05, 11.5); M.lathe('IsDark', u, v, [(.6, 11.5), (.6, 11.62), (.001, 11.62)], 12)
    H = lambda K, u, v, a, *q, **k: house(K.at(u, v, np.radians(a)), *q, **k)
    H(M, .2, 11.4, 0, 12.5, 9.5, 8.6, 'IsBlue', 'IsRose', dorm=2, shop=True, door=None); H(M, 10.4, 10.2, 90, 11, 7.4, 8.0, 'IsBlue'); H(M, 17.8, 5.5, 90, 10, 6.5, 12.5, 'IsBlue', 'IsStone', False, k=1.5); H(M, 18.4, -4, 90, 7.5, 5.6, 14.5, 'IsBlue', 'IsStone', False, k=1.7, chim=0); H(M, -9.6, 9.6, 90, 8.6, 6.2, 7.4, 'IsBlue', 'IsWall', chim=0); H(M, -16.5, 2.2, 0, 10.5, 8.4, 7.6, 'IsBlue', dorm=2, shop=True, door=None); H(M, -19.5, -7.2, 90, 8.6, 7, 7.0, 'IsBlue'); H(M, 1, -10.4, 180, 13, 6.4, 8.2, 'IsBlue', dorm=2); H(M, 12.6, -10.2, 180, 9, 6.6, 9.2, 'IsBlue', 'IsRose')
    def spire(K, u, v, s, h, c, m='IsBlue', wall='IsPlaster', tim=True):
        Q = K.at(u, v); Q.box(wall, -s, s, -s, s, Z0, h); [wallface(R, 2*s, h, wall, tim) for R, _ in sides(Q, 2*s, 2*s)]; e = s+.55; g = s*.42; P = [(a*k, b*k, z) for k, z in ((e, h-.25), (g, h+c*.42)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]+[(0, 0, h+c)]
        Q.p.add(m, [Q.V(*p) for p in P], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 8], [5, 6, 8], [6, 7, 8], [7, 4, 8], [3, 2, 1, 0]]); Q.tube('IsGold', (0, 0, h+c-.2), (0, 0, h+c+1.2), .06, 5)
    spire(M, -3.8, 4.4, 2.3, 14.5, 7.5); spire(M, -24.6, 6.8, 1.8, 8.5, 4, wall='IsWall', tim=False); M.box('IsWall', -22.8, -18, 5.6, 7.8, 5.0, 7.2); crenel(M, [(-22.8, 6.7), (-18, 6.7)], 7.4)
    for x, y, a, w, d, h, m, wl, dn in ((-159, -385.5, 30, 17, 8.6, 6.6, 'IsBlue', 'IsWall', 3), (-166.8, -400, 77, 17, 8.4, 5.6, 'IsTile', 'IsWall', 2), (-163.6, -416.5, -61, 14, 8.6, 6.6, 'IsSlate', 'IsStone', 2)): H(W, x, y, a+180, w, d, h, m, wl, wl != 'IsStone', dorm=dn, chim=2)
    spire(W.at(-172, -409.5, .3), 0, 0, 2.3, 13, 7, wall='IsStone', tim=False); spire(W.at(-154.5, -391, .5), 0, 0, 1.7, 9, 5, 'IsSlate'); turret(W, -158.5, -421, 2.6, 9.5, 5.5, 'IsSlate', wall='IsStone', crown=False)
    for i, h, m, wl, dn in ((1, 5.6, 'IsBlue', 'IsPlaster', 1), (2, 5.2, 'IsLilac', 'IsRose', 1), (3, 5.0, 'IsBlue', 'IsPlaster', 1), (5, 5.0, 'IsGreen', 'IsWall', 0), (10, 5.4, 'IsSlate', 'IsPlaster', 3), (15, 4.4, 'IsGreen', 'IsRose', 2), (16, 5.0, 'IsBlue', 'IsRose', 1), (21, 5.2, 'IsLilac', 'IsPlaster', 2)):
        x, y, a, w, d = rect(FP[i]); d = min(d, 9.5); shop = i in (1, 5, 16, 21); house(W.at(x, y, a+(0 if i % 2 else pi)), w*.92, d*.86, h, m, wl, k=.85 if d < 8 else .7, dorm=dn, shop=shop, door=None if shop else 0.)
    H(W, -246.5, -434.6, -16, 6, 5, 3.6, 'IsTile', 'IsPlaster', k=.9, chim=0)
    for x, y, a, w, d, h in ((-201.5, -407, 30, 8.4, 6.4, 4.2), (-181.5, -406.5, -58, 7, 5, 3.8), (-176, -417.5, -58, 7, 5, 3.6)): H(W, x, y, a, w, d, h, 'IsLilac', k=1.25, chim=0)
    spire(W, -205.2, -410.4, 1.6, 7, 6.5, 'IsLilac'); spire(W, -200.9, -399.6, 1.3, 4.6, 3.6, 'IsLilac')
    # ── 하얀 요새(북동)
    P = FP[19] if area(FP[19]) > 0 else FP[19][::-1]; IP.prism('IsWall', P, Z0, 8, 'IsSlate'); crenel(W, loop(P), 8.2, 1.3)
    for a, b in zip(P, np.roll(P, -1, 0)):
        L = hypot(*(b-a)); K = W.at(*((a+b)/2), atan2(b[1]-a[1], b[0]-a[0])+pi)
        if L > 4: [pane(K, u, 3.6, 1.0, 2.4, True) for u in np.linspace(-L/2+1.8, L/2-1.8, int(L//3.4))]; K.box('IsStone', -L/2, L/2, 0, .12, Z0, 1.6)
    turret(W, -195.6, -330.6, 4.3, 14, 0, n=24); turret(W, -188.6, -329.0, 2.6, 21, 0, n=20); turret(W, -183, -344.4, 2.0, 11.5, 0); turret(W, -176.6, -341.4, 2.0, 11.5, 0)
    # ── 놀이기구. ride()는 따로 움직이는 물체를 제자리 좌표로 만들고, seat()은 탈 자리를 적는다: 엉덩이 자리(u, v, z), 보는 쪽 각, 앉음 1
    a_ = np.arange(12)/12*2*pi
    def ride(name, x, y, z, yaw=0.):
        p = Part(name); T.SEATS[name] = []
        def end(): o = T.place(name, p.mesh()); o.location = (x, y, z); o.rotation_euler = (0, 0, yaw)
        return Kit(p), end, lambda K, u, v, z, du=0, dv=1: T.SEATS[name].append([*np.round(K.V(u, v, z), 3).tolist(), round(float(atan2(*(K.V(du, dv, 0)-K.V(0, 0, 0))[1::-1])), 3), 1])
    # 회전목마와 초록 둥근 지붕 정자, 둥근 매점
    K = W.at(-201.5, -356); K.lathe('IsStone', 0, 0, [(5.7, Z0), (5.7, .85), (.001, .85)], 32); K.lathe('IsCloth', 0, 0, [(5.7, 4.7), (5.7, 5.3)], 24); K.lathe('IsGold', 0, 0, [(5.8, 5.2), (5.85, 5.4)], 24); K.lathe('IsRed', 0, 0, [(.9, 7.4), (.9, 8.2), (1.1, 8.3), (.04, 9.6)], 12); K.ball('IsGold', 0, 0, 9.7, .2, 8)
    for i in range(24): a = i/24*2*pi; K.ball('IsLamp', 5.82*cos(a), 5.82*sin(a), 5.02, .09, 6); K.quad('IsCloth' if i % 2 else 'IsFrame', (5.72*cos(a), 5.72*sin(a), 5.36), (5.72*cos(a+.262), 5.72*sin(a+.262), 5.36), (.95*cos(a+.262), .95*sin(a+.262), 7.48), (.95*cos(a), .95*sin(a), 7.48))
    [K.tube('IsGold', (5.45*cos(a), 5.45*sin(a), .85), (5.45*cos(a), 5.45*sin(a), 4.9), .07, 6) for a in a_]
    K, end, seat = ride('RideHorse', -201.5, -356, 0); K.lathe('IsTimber', 0, 0, [(5.1, .88), (5.1, 1.05), (.001, 1.05)], 28); K.lathe('IsFrame', 0, 0, [(1.3, 1.05), (1.2, 4.9)], 12); [K.at(0, 0, a).box('IsGold', -.12, .12, 1.18, 1.34, 1.05, 4.8) for a in a_[::2]]
    for i in range(20):
        r = 4.3 if i % 2 else 2.8; a = i/20*2*pi; h = .35*sin(i*2.1); Q = K.at(r*cos(a), r*sin(a), a+pi/2, 1.55+h); m = ('IsFrame', 'IsWall', 'IsTimber', 'IsRose')[i % 4]; Q.tube('IsGold', (0, 0, -.5-h), (0, 0, 3.3-h), .03, 5); Q.tube(m, (-.45, 0, .1), (.42, 0, .14), .20, 8, .17); Q.tube(m, (.34, 0, .18), (.62, 0, .62), .13, 7, .09); Q.tube(m, (.58, 0, .62), (.86, 0, .44), .10, 7, .06); [Q.tube(m, (x, e*.1, .02), (x+(.18 if x > 0 else -.12), e*.1, -.52), .045, 5) for x in (-.36, .34) for e in (1, -1)]; Q.box('IsRed', -.18, .16, -.19, .19, .28, .36); Q.tube('IsGold', (-.45, 0, .12), (-.7, 0, -.2), .05, 5, .02)
        if i % 3: seat(Q, -.06, 0, .36, 1, 0)
    end()
    K = W.at(-201.5, -337); K.lathe('IsStone', 0, 0, [(3.9, Z0), (3.9, .9), (.001, .9)], 20); [K.tube('IsFrame', (3.3*cos(a), 3.3*sin(a), .9), (3.3*cos(a), 3.3*sin(a), 4), .16, 8) for a in np.arange(8)/8*2*pi]; K.lathe('IsGreen', 0, 0, [(4.2, 3.9), (4.2, 4.2), (3.6, 5.2), (2.2, 6.3), (.05, 7.0)], 20); K.ball('IsGold', 0, 0, 7.1, .2, 8); K.box('IsTimber', -1, 1, -1, 1, .9, 2.0); K.ball('IsLamp', 0, 0, 3.6, .2, 8)
    K = W.at(-177, -362); K.lathe('IsPlaster', 0, 0, [(4.7, Z0), (4.7, 4.4)], 20); K.lathe('IsGreen', 0, 0, [(5.6, 4.1), (5.6, 4.3), (4.4, 5.8), (2.0, 7.2), (.05, 7.7)], 20); [pane(K.at(0, 0, a).at(0, 4.62), 0, 1.6, 1.3, 1.9) for a in np.arange(9)/9*2*pi]; IP.prism('IsPlaster', np.array([(-190, -350.5), (-188, -349), (-182, -353), (-177, -358), (-180, -360), (-185, -354.5)]), Z0, 3.4, 'IsGreen')
    # 떨어지는 탑: 흰 기둥, 아래쪽 푸른 바둑판
    gx, gy = -187.5, -423.5; K = W.at(gx, gy); K.lathe('IsStone', 0, 0, [(7.2, Z0), (7.2, .95), (.001, .95)], 28); K.lathe('IsCloth', 0, 0, [(2.9, .95), (2.9, 2.6), (.001, 2.6)], 16)
    for a, b in zip(a_, np.roll(a_, -1)): A1, A2 = (4.9*cos(a), 4.9*sin(a), .95), (4.9*cos(b), 4.9*sin(b), .95); K.beam('IsYellow', A1, (2.1*cos(a), 2.1*sin(a), 4.6), .28); K.beam('IsYellow', A1, A2, .24); K.beam('IsYellow', A1, (2.1*cos(b), 2.1*sin(b), 4.6), .16)
    K.lathe('IsCheck', 0, 0, [(1.95, z) for z in (1, 34, 66)], 24); [K.at(0, 0, a).box('IsSteel', -.12, .12, 1.93, 2.12, 3, 65.5) for a in (.4, .4+pi/2, .4+pi, .4+pi*1.5)]
    K.lathe('IsSteel', 0, 0, [(1.95, 66), (3.1, 66.4), (3.1, 66.8), (2.6, 66.9), (2.6, 70.4), (3.0, 70.6), (3.0, 71.0), (.001, 71.2)], 8, False); K.lathe('IsRed', 0, 0, [(2.68, 67.8), (2.68, 69.4)], 8, False); K.lathe('IsLamp', 0, 0, [(3.12, 66.5), (3.14, 66.7)], 24); K.tube('IsSteel', (0, 0, 71), (0, 0, 75.5), .10, 6); [K.beam('IsYellow', (3.0*cos(a), 3.0*sin(a), 70.9), (3.0*cos(a), 3.0*sin(a), 72.1), .06) for a in a_]; [K.beam('IsYellow', (3*cos(a), 3*sin(a), 72.1), (3*cos(b), 3*sin(b), 72.1), .06) for a, b in zip(a_, np.roll(a_, -1))]
    for a in (np.radians(200), np.radians(20)): [K.at(0, 0, a).text('IsDark', t, (0, 2.02, 60-i*3.4), (-1, 0, 0), (0, 0, 1), 2.1) for i, t in enumerate('하늘낙하')]
    rail([(gx+6.6*cos(a), gy+6.6*sin(a)) for a in np.linspace(.6, 6.0, 20)], .95, 'IsSteel', 2.2)
    K, end, seat = ride('RideDrop', gx, gy, 5.); K.lathe('IsYellow', 0, 0, [(2.35, -.2), (3.3, -.3), (3.3, .5), (2.35, .5), (2.35, -.2)], 28, False); K.lathe('IsRed', 0, 0, [(3.32, 0), (3.32, .2)], 28); K.lathe('IsLamp', 0, 0, [(3.31, .56), (3.0, .64)], 28)
    for i in range(28): Q = K.at(0, 0, i/28*2*pi); Q.box('IsDark', -.26, .26, 3.3, 3.75, -.95, -.85); Q.box('IsCloth' if i % 2 else 'IsRed', -.26, .26, 3.3, 3.42, -.9, .45); Q.beam('IsYellow', (-.3, 3.3, .45), (-.3, 3.74, -.3), .07); seat(Q, 0, 3.56, -.85)
    end()
    # 튕기는 탑
    K = W.at(-219.5, -371.5); K.lathe('IsStone', 0, 0, [(4.6, Z0), (4.6, .9), (.001, .9)], 24); K.box('IsSteel', -.85, .85, -.85, .85, .9, 30); [K.box('IsCloth', -.9, .9, -.9, .9, z, z+.3) for z in (4, 9, 14, 19, 24, 29)]; c4 = ((-.8, -.8), (.8, -.8), (.8, .8), (-.8, .8))
    for a, b in c4: K.tube('IsSteel', (a, b, 30), (a, b, 38), .09, 6)
    for z in np.arange(30, 38, 1.6): [(K.beam('IsSteel', (*p, z), (*q, z+1.6), .06), K.beam('IsSteel', (*p, z), (*q, z), .06)) for p, q in zip(c4, c4[1:]+c4[:1])]
    K.box('IsYellow', -1.2, 1.2, -1.2, 1.2, 38, 38.5); K.tube('IsSteel', (0, 0, 38.5), (0, 0, 40.5), .06, 5); K.ball('IsRed', 0, 0, 40.6, .18, 8)
    K, end, seat = ride('RideBungee', -219.5, -371.5, 3.)
    for a in (0, pi/2, pi, -pi/2): Q = K.at(0, 0, a); Q.box('IsYellow', -1.5, 1.5, .98, 1.3, -.3, 1.1); Q.box('IsDark', -1.4, 1.4, 1.3, 1.75, -.1, 0); [(seat(Q, u, 1.55, 0), Q.beam('IsRed', (u+.28, 1.3, .7), (u+.28, 1.75, .1), .07)) for u in (-.95, -.32, .32, .95)]
    end()
    # 흔들리는 원반: 흰 버팀대 네 개에 매달린 팔
    sx, sy, sa, sh = -259.2, -473.4, np.radians(27.5), 21.; K = W.at(sx, sy, sa); K.box('IsCloth', -7.4, 7.4, -8.5, 8.5, Z0, 1.05, 'IsStone')
    for u in (-6.2, 6.2):
        for v in (-8, 8): K.tube('IsSteel', (u, v, 1), (u*.80, 0, sh+.6), .42, 12, .32); K.lathe('IsRed', u, v, [(.8, 1.05), (.8, 1.5), (.001, 1.5)], 12); K.ball('IsLamp', u*.9, v*.5, 11.4, .5, 8)
        K.tube('IsSteel', (u*.87, -2.9, 14), (u*.87, 2.9, 14), .18, 8); K.box('IsGold', u*.80-.7, u*.80+.7, -1.5, 1.5, sh-.7, sh+2.6); K.box('IsCloth', u*.80-.75, u*.80+.75, -1.1, 1.1, sh, sh+1.9)
    K.tube('IsSteel', (-4.6, 0, sh), (4.6, 0, sh), .55, 14)
    K, end, seat = ride('RideSwing', sx, sy, sh, sa); K.tube('IsRed', (0, 0, -.8), (0, 0, -14.6), .42, 12, .5); K.at(0, 0).tube('IsGold', (-1.1, 0, 0), (1.1, 0, 0), .95, 16); K.lathe('IsYellow', 0, 0, [(.6, -14.9), (1.5, -14.6), (1.3, -14.0), (.5, -13.2)], 16); end()
    K, end, seat = ride('RideDisc', sx, sy, sh-15.2, sa); K.lathe('IsDark', 0, 0, [(.3, -.3), (1.3, -.4), (1.3, .1), (.3, .2)], 16); K.lathe('IsRed', 0, 0, [(4.0, -.35), (4.6, -.35), (4.6, .15), (4.0, .15), (4.0, -.35)], 36, False); K.lathe('IsLamp', 0, 0, [(4.61, -.2), (4.62, 0)], 36)
    for i in range(24):
        Q = K.at(0, 0, i/24*2*pi)
        if i % 3 == 0: Q.beam('IsYellow', (0, .9, 0), (0, 4.1, -.1), .22)
        Q.box('IsCloth', -.24, .24, 3.8, 3.95, 0, .78); Q.box('IsDark', -.24, .24, 3.35, 3.8, 0, .1); seat(Q, 0, 3.6, .1, 0, -1)
    end()
    # 반원 궤도 위의 원반
    hx, hy, ha, HR = -175.5, -381.2, np.radians(-12.7), 8.8; K = W.at(hx, hy, ha); K.box('IsStone', -9, 9, -4.2, 4.2, Z0, .9); ph = np.linspace(-1.62, 1.62, 33); A = lambda r, p, v: (r*sin(p), v, 1.9+HR-r*cos(p))
    for v in (-1.3, 1.3): K.path('IsYellow', [A(HR, p, v) for p in ph], .34, .5); K.path('IsYellow', [A(HR+1.0, p, v) for p in ph], .22)
    for p in ph[::2]: [K.beam('IsYellow', A(HR, p, v), A(HR+1.0, p, v), .14) for v in (-1.3, 1.3)]; K.beam('IsYellow', A(HR+1.0, p, -1.3), A(HR+1.0, p, 1.3), .2); K.beam('IsRed', A(HR+.3, p, -1.1), A(HR+.3, p, 1.1), .12)
    [K.tube('IsYellow', tuple(np.array(A(HR+1.0, e*p, v))), (e*(HR+x), v*1.7, .9), .20, 8) for e in (1, -1) for v in (-1.3, 1.3) for p, x in ((1.55, 3.4), (.95, 1.2))]
    K, end, seat = ride('RideDisk', hx, hy, 1.9, ha); K.lathe('IsYellow', 0, 0, [(.8, .3), (2.9, .75), (3.0, 1.0), (1.4, 1.25), (1.1, 1.9), (.001, 2.1)], 28); K.lathe('IsRed', 0, 0, [(3.02, .78), (3.08, .98)], 28); [K.box('IsDark', u-.25, u+.25, -1.45, 1.45, .25, .5) for u in (-.8, .8)]; [seat(K.at(0, 0, i/16*2*pi), 0, 2.45, 1.16) for i in range(16)]; K.lathe('IsLamp', 0, 0, [(1.14, 1.6), (1.14, 1.75)], 20); end()
    # 순환 열차 선로와 요새 둘레 물길 궤도
    S = spline(LOOP, 8); isle = pts(CT['water']['isle'][0])
    for a, b in zip(S, np.roll(S, -1, 0)):
        d = (b-a)/np.linalg.norm(b-a); n = np.array((-d[1], d[0], 0)); z = lambda h: np.array((0, 0, h)); IP.beam('IsTrack', a-z(.55), b-z(.55), .7, .75)
        for e in (1, -1): IP.beam('IsTrack', a+n*e*.62-z(.1), b+n*e*.62-z(.1), .16, .22); IP.beam('IsSteel', a+n*e*1.05+z(.75), b+n*e*1.05+z(.75), .05); IP.beam('IsTrack', a+n*e*1.05-z(.3), a+n*e*1.05+z(.75), .05)
        IP.beam('IsTrack', a+n*1.1-z(.22), a-n*1.1-z(.22), .16, .1)
    for p in S[4::9]:
        if hypot(p[0]-gx, p[1]-gy) > 7.5: W.tube('IsTrack', (p[0], p[1], Z0 if T.inside(isle, p[:1], p[1:2])[0] else -4), (p[0], p[1], p[2]-.9), .34, 10); W.lathe('IsTrack', p[0], p[1], [(.34, p[2]-1.8), (.8, p[2]-.9)], 10)
    S2 = spline(FLUME, 8)
    for i, (a, b) in enumerate(zip(S2, np.roll(S2, -1, 0))):
        d = b-a; n = np.array((-d[1], d[0], 0))/hypot(d[0], d[1]); IP.beam('IsRock', a-(0, 0, .5), b-(0, 0, .5), 2.0, .3); [IP.beam('IsSand', a+n*e, b+n*e, .22, 1.1) for e in (1, -1)]; IP.beam('IsTrack', a-(0, 0, .32), b-(0, 0, .32), 1.7, .06)
        if i % 5 == 2: [IP.beam('IsTimber', a+n*e*.8-(0, 0, .6), (*(a+n*e*1.3)[:2], Z0), .26) for e in (1, -1)]
    K, end, seat = ride('RideCar', *LOOP[0]); K.box('IsRed', -1.55, 1.55, -.85, .85, .15, 1.0, 'IsDark'); K.box('IsFrame', -1.57, 1.57, -.87, .87, .78, .88); K.box('IsRed', -1.6, 1.6, -.95, .95, 2.55, 2.68); K.box('IsFrame', -1.4, 1.4, -.7, .7, 2.68, 2.78); [K.box('IsFrame', u-.05, u+.05, v-.05, v+.05, 1, 2.55) for u in (-1.5, 0, 1.5) for v in (-.8, .8)]; [K.box('IsDark', u-.35, u+.35, v-.12, v+.12, -.15, .2) for u in (-1, 1) for v in (-.62, .62)]; [seat(K, u, v, 1.0, 1, 0) for u in (-.9, .1, 1.0) for v in (-.38, .38)]; end()
    K, end, seat = ride('RideBoat', *FLUME[0]); K.hexa('IsTimber', [(-1.6, -.5, .0), (1.5, -.45, .0), (1.5, .45, .0), (-1.6, .5, .0), (-1.8, -.75, .7), (2.0, -.6, .8), (2.0, .6, .8), (-1.8, .75, .7)]); K.box('IsGold', -1.9, 2.05, -.78, .78, .62, .70, 'IsDark'); [seat(K, u, v, .70, 1, 0) for u in (-1.1, 0, 1.0) for v in (-.33, .33)]; end()
    # ── 광장의 살림: 가로등, 파라솔 탁자, 수레 가게, 긴 의자
    LM = [(-203, -424), (-196, -414), (-181, -434), (-172, -431), (-184, -395), (-196, -391), (-203, -386), (-212, -364), (-209, -349), (-193, -360), (-213, -343), (-222, -340), (-189, -350), (-168, -366), (-271, -410), (-270, -392), (-268, -426), (-257, -440), (-236, -441), (-232, -472), (-246, -484), (-222, -476), (-205, -474), (-187, -462), (-178, -447), (-272, -480), (-286, -475), (-275, -437), (-280, -412), (-292, -398), (-226, -390), (-250, -391), (-252, -416), (-226, -423), (-165, -433), (-146, -425), (-143, -405), (-141, -390), (-150, -398), (-233, -462)]
    for x, y in LM: K = W.at(x, y, 0, Z0); K.lathe('IsDark', 0, 0, [(.22, 0), (.18, .5), (.06, .7), (.05, 3.6)], 8); K.box('IsDark', -.5, .5, -.03, .03, 3.3, 3.36); [(K.ball('IsLamp', u, 0, 3.62, .19, 8), K.lathe('IsDark', u, 0, [(.24, 3.80), (.02, 3.98)], 8)) for u in (-.5, .5)]
    for i, (x, y) in enumerate([(-206, -419), (-201, -420.5), (-179, -437), (-207, -345), (-211, -346.5), (-198, -345.5), (-188, -356), (-223, -346), (-226, -478), (-216, -475.5), (-199, -470.5), (-265, -438), (-243, -444), (-172, -374.5), (-148, -416), (-146, -412)]):
        K = W.at(x, y, i*.7, Z0); K.tube('IsSteel', (0, 0, 0), (0, 0, 2.6), .03, 6); K.lathe('IsFrame', 0, 0, [(.5, .72), (.5, .76), (.001, .76)], 14); K.lathe(('IsRed', 'IsCloth', 'IsYellow', 'IsGreen')[i % 4], 0, 0, [(1.45, 2.12), (1.4, 2.16), (.03, 2.65)], 8, False)
        for a in (0, 2.1, 4.2): Q = K.at(0, 0, a); Q.box('IsTimber', -.22, .22, .75, 1.15, .40, .46); Q.box('IsTimber', -.22, .22, 1.11, 1.15, .46, .95); [Q.beam('IsDark', (u, v, 0), (u, v, .42), .03) for u in (-.18, .18) for v in (.8, 1.1)]; T.SEATS.setdefault('IsleSit', []).append([*np.round(Q.V(0, .92, .46), 3).tolist(), round((a+i*.7-pi/2) % (2*pi), 3), 1])
    for i, (x, y, a, t) in enumerate([(-194, -404, 1.2, '솜사탕'), (-206, -365, 2.4, '풍선'), (-268, -432, 0, '군밤'), (-236, -475.5, .2, '츄러스'), (-183.5, -451, -1, '팝콘'), (-221, -347, .4, '붕어빵')]):
        K = W.at(x, y, a, Z0); m = ('IsRed', 'IsCloth', 'IsGreen')[i % 3]; K.box('IsFrame', -1.1, 1.1, -.55, .55, .35, 1.1, 'IsTimber'); K.box(m, -1.12, 1.12, .54, .6, .75, 1.08); K.text('IsGold', t, (0, .61, .915), (-1, 0, 0), (0, 0, 1), .22); [K.tube('IsDark', (u, v-.05, .3), (u, v+.05, .3), .3, 12) for u in (-.75, .75) for v in (-.6, .6)]; [K.tube('IsGold', (u, v, 1.1), (u, v, 2.15), .03, 5) for u in (-1, 1) for v in (-.5, .5)]
        for j in range(8):
            a0, b0 = -1.3+j*.325, -1.3+(j+1)*.325
            for e in (1, -1): K.quad(m if j % 2 else 'IsFrame', (a0, e*.8, 2.1), (b0, e*.8, 2.1), (b0, 0, 2.6), (a0, 0, 2.6))
        K.box('IsLamp', -.9, .9, -.03, .03, 2.05, 2.09)
        if t == '풍선': [K.ball(('IsRed', 'IsCloth', 'IsGreen', 'IsFrame', 'IsYellow')[j % 5], -1.1+.32*cos(j*2.4)*sqrt(j/9), .3+.32*sin(j*2.4)*sqrt(j/9), 2.9+(j % 3)*.32, .19, 8, 1.2) for j in range(10)]; K.beam('IsDark', (-1.1, .3, 1.1), (-1.1, .3, 3), .02)
    for x, y, a in ((-264, -395, 1.6), (-265, -412, 1.4), (-192, -391.5, 2.8), (-240, -480, .1), (-211, -477, .35), (-181, -457, 1), (-214, -352, -1), (-205, -331.5, 2.6)):
        K = W.at(x, y, a, Z0); K.box('IsTimber', -.9, .9, -.2, .22, .40, .46); K.box('IsTimber', -.9, .9, -.24, -.18, .55, .9); [K.box('IsDark', u-.04, u+.04, *q) for u in (-.75, .75) for q in ((-.24, .2, 0, .42), (-.24, -.2, .4, .9))]
        T.SEATS['IsleSit'].append([*np.round(K.V(.4, .02, .46), 3).tolist(), round(a+pi/2, 3), 1])
    T.place('MagicIsle', IP.mesh()); keep = [(cx, cy, 27), (gx, gy, 8), (-219.5, -371.5, 5), (sx, sy, 19), (hx, hy, 12), (-201.5, -337, 5)]+[(x, y, 1.8) for x, y in LM]
    json.dump(dict(loop=np.round(S, 2).tolist(), flume=np.round(S2, 2).tolist(), lamps=LM, keep=keep, half=[HR, 1.9, ha], arm=15.2, seats=T.SEATS), open(T.HERE+'/web/src/isle.json', 'w'), separators=(',', ':'))
