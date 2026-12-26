"""서울스카이 118층(바닥 478m)의 안. 두 층 높이의 방, 가운데 승강기 벽, 119층 쉼터, 양 끝의 유리 바닥(스카이데크).
여기 좌표는 (u, v, z): u는 두 세로 틈을 잇는 축(+가 동남동 남한산성 쪽, -가 서북서 한강 쪽), v는 그와 직각이다.
방의 외곽선은 tower.py의 껍질과 둥근 유리 방에서 그대로 가져온다."""
import json, numpy as np
from math import pi, cos, sin, hypot, atan2, sqrt
from kit import Kit
F0, F1, FC = 478., 482., 485.3      # 118층 바닥, 119층 바닥, 천장
CORE = [(7.2, -4.8), (7.2, 4.8), (4.8, 7.2), (-4.8, 7.2), (-7.2, 4.8), (-7.2, -4.8), (-4.8, -7.2), (4.8, -7.2)]; EDGE = 12.2      # 유리 바닥이 시작하는 자리
MATS = [('DkFloor', (.46, .44, .41), 0, .22), ('DkCeil', (.80, .79, .76), 0, .7), ('DkWall', (.74, .73, .70), 0, .45), ('DkWood', (.36, .22, .12), 0, .55), ('DkFrame', (.23, .26, .25), .35, .42), ('DkSteel', (.62, .63, .64), .8, .28), ('DkBlack', (.025, .026, .03), .1, .4), ('DkLight', (.95, .93, .88), 0, .4),
        ('DkScreen', (.03, .05, .10), 0, .3), ('DkFabric', (.34, .30, .27), 0, .9), ('DkPlant', (.10, .20, .06), 0, .8), ('DkText', (.07, .08, .09), 0, .6), ('DkGlow', (.96, .95, .90), 0, .5), ('DkPane', (.60, .72, .72), 0, .05), ('DkFloorGlass', (.45, .62, .60), 0, .05), ('DkRail', (.60, .72, .72), 0, .05), ('DkAccent', (.62, .16, .10), 0, .55), ('DkPaper', (.78, .72, .60), 0, .7)]
def build(K):
    G, U, shell, world, NM = K.G, K.U, K.shell, K.world, K.NM
    for m in MATS: K.mat(*m)
    for n, a in (('DkPane', .10), ('DkFloorGlass', .22), ('DkRail', .16)): K.glass(n, a)
    PT = K.Part('Deck'); D = Kit(PT, lambda u, v, z: K.world(np.array((u, v), float), z)); info = dict(cols=[], boxes=[], stair=[])
    def pod(z, n=11, off=0.):
        """둥근 유리 방의 평면: 끝에서 끝까지 같은 간격의 점"""
        P = K.pod(z, K.podk(z), 241); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); i0 = np.argmax(P[:, 0] > U(z)-.35); a, b = L[i0], L[-1]-L[i0]; t = np.linspace(a, b, n); Q = np.stack([np.interp(t, L, P[:, 0]), np.interp(t, L, P[:, 1])], 1)
        if off: c = np.array((U(z)-4.5, 0)); Q = Q+(c-Q)/np.hypot(*(c-Q).T)[:, None]*off
        return Q
    hall = lambda z, n, off, s=None: shell(z, n, -off, s)                  # 껍질 안쪽으로 off만큼
    flip = lambda P: -np.asarray(P)
    def outline(z, off, pods):
        A = hall(z, NM, off); q = pod(z, 11, off); L = list(A)             # +v 쪽 껍질: +u 끝에서 -u 끝까지
        L += list(flip(q)[::1] if 0 else [-p for p in q]) if pods else [(-EDGE, G(z)+.05), (-EDGE, -G(z)-.05)]
        L += [-p for p in A]; L += list(q) if pods else [(EDGE, -G(z)-.05), (EDGE, G(z)+.05)]; return [tuple(p) for p in L]
    # ── 바닥, 천장
    D.slab('DkFrame', outline(F0-.02, .05, False), F0-.55, F0, 'DkFloor')
    top = outline(FC, .02, True); D.slab('DkCeil', top, FC, FC+.5)
    for sd in (1, -1):
        S = Kit(PT, lambda u, v, z, sd=sd: K.world(np.array((u, v), float), z, sd))
        A0, A1 = hall(FC, NM, .06), hall(FC, NM, .34); S.ring('DkBlack', A1, A0, FC-.02, FC+.1)                       # 창가의 블라인드 홈
        for o, w, m in ((3.0, .10, 'DkLight'), (3.4, .05, 'DkBlack'), (6.3, .10, 'DkLight')): s_ = np.linspace(.10 if o < 5 else .22, .90 if o < 5 else .78, 60); S.ring(m, hall(FC, 0, o+w, s_), hall(FC, 0, o, s_), FC-.03, FC+.1)      # 천장의 빛줄
        for s_ in np.linspace(.06, .94, 24):                              # 내려 비추는 등
            for o in (1.6, 4.7):
                if o > 4 and not .14 < s_ < .86: continue
                p = hall(FC, 0, o, [s_])[0]; S.lathe('DkBlack', *p, [(.10, FC-.02), (.13, FC-.025), (.13, FC)], 10); S.lathe('DkLight', *p, [(.001, FC-.008), (.10, FC-.012)], 10)
        # ── 창: 껍질을 따라 두 칸마다 세로 창틀, 가로 창틀 둘, 아래 턱과 난간
        ZW = [F0, 480.3, 482.9, FC]; ks = list(range(0, NM+1, 2))
        for k in ks: a, b = hall(F0, 0, .17, [k/NM])[0], hall(FC, 0, .17, [k/NM])[0]; a, b = np.append(a, F0), np.append(b, FC); n = np.array(hall(F0, 0, .6, [k/NM])[0])-a[:2]; bar(S, 'DkFrame', a, b, n, .13, .26)
        for z in ZW[1:3]+[FC-.10]: P = hall(z, NM, .17); S.path('DkFrame', [(*p, z) for p in P], .14, .10)
        for z0, z1 in zip(ZW[:-1], ZW[1:]): PT.grid('DkPane', [world(hall(z, NM, .06), z, sd) for z in (z0, z1)], smooth=False)
        S.ring('DkWall', hall(F0, NM, .42), hall(F0, NM, .05), F0, F0+.20); S.ring('DkBlack', hall(F0, NM, .30), hall(F0, NM, .22), F0+.19, F0+.205)
        s_ = np.linspace(.03, .97, 58); S.pipe('DkSteel', [(*p, F0+1.06) for p in hall(F0, 0, .52, s_)], .026)
        for q in s_[::3]: p = hall(F0, 0, .52, [q])[0]; S.tube('DkSteel', (*p, F0), (*p, F0+1.06), .018, 6)
        # ── 둥근 유리 방
        Q = {z: pod(z, 11, .10) for z in ZW}
        for i in range(11): a, b = np.append(Q[F0][i], F0), np.append(Q[FC][i], FC); bar(S, 'DkFrame', a, b, np.array((U(F0)-4.5, 0))-a[:2], .13, .26)
        for z in ZW[1:3]+[FC-.10]: P = pod(z, 31, .10); S.path('DkFrame', [(*p, z) for p in P], .14, .11)
        for z0, z1 in zip(ZW[:-1], ZW[1:]): PT.grid('DkPane', [world(pod(z, 31, .02), z, sd) for z in (z0, z1)], smooth=False)
        R0, R1 = pod(F0, 31, .52), pod(F0, 31, .0); S.ring('DkWall', R1, R0, F0-.02, F0+.17)
        arc, chord = pod(F0, 11, .50), np.stack([np.full(11, EDGE), np.linspace(-G(F0)-.02, G(F0)+.02, 11)], 1)
        far = [chord[0]]+list(arc)+[chord[-1]]; S.slab('DkFloorGlass', [(EDGE, -G(F0)), *map(tuple, pod(F0, 31, .45)), (EDGE, G(F0))], F0-.055, F0-.005)
        for a, b in zip(chord, arc): S.beam('DkFrame', (*a, F0+.002), (*b, F0+.002), .085, .02); S.beam('DkFrame', (*a, F0-.34), (*b, F0-.34), .13, .50)
        for t in (.36, .70): P = chord+(arc-chord)*t; S.path('DkFrame', [(*p, F0+.001) for p in P], .05, .02)
        S.path('DkFrame', [(*p, F0-.34) for p in pod(F0, 21, .45)], .16, .5); S.box('DkSteel', EDGE-.22, EDGE+.02, -G(F0), G(F0), F0-.02, F0+.006)
        S.box('DkFrame', EDGE-.05, U(F0)-.4, G(F0)-.03, G(F0)+.12, F0-.55, F0+.004); S.box('DkFrame', EDGE-.05, U(F0)-.4, -G(F0)-.12, -G(F0)+.03, F0-.55, F0+.004)
        for i, t in enumerate(('여의도', '남산', '북한산', '잠실대교', '한강', '올림픽대교', '아차산', '천호') if sd < 0 else ('석촌동', '문정', '남한산성', '가락', '올림픽공원', '방이', '둔촌', '하남')):       # 턱에 적은 이름. 자리는 대강
            j = 1.5+i; a = np.array([np.interp(j, np.arange(11), arc[:, c]) for c in (0, 1)]); c0 = np.array((U(F0)-4.5, 0)); n = (c0-a)/np.hypot(*(c0-a)); r_ = np.array((n[1], -n[0])); a = a-n*.18; S.text('DkText', t, (*a, F0+.176), (*(-r_), 0), (*(-n), 0), .085)
        oval = lambda k, z=0: [(14.2+k*3.6*cos(t), k*3.3*sin(t)) for t in np.linspace(0, 2*pi, 41)]
        S.ring('DkBlack', oval(.97), oval(1.03), FC-.012, FC+.1); S.ring('DkLight', oval(.88), oval(.93), FC-.03, FC+.1)
        for t in np.linspace(0, 2*pi, 9)[:-1]: S.lathe('DkLight', 14.2+2*cos(t), 1.8*sin(t), [(.001, FC-.008), (.07, FC-.012)], 8)
        # ── 굵은 기둥
        for s_ in (.17, .385, .615, .83):
            u, v = hall(F0, 0, 1.75, [s_])[0]; r = .46; S.lathe('DkWall', u, v, [(r, F0+.12), (r, FC)], 24); S.lathe('DkBlack', u, v, [(r+.03, F0), (r+.03, F0+.12), (r, F0+.125)], 24); S.lathe('DkLight', u, v, [(r+.05, FC-.30), (r+.05, FC-.24)], 24); S.lathe('DkSteel', u, v, [(r, FC-.32), (r+.06, FC-.32), (r+.06, FC-.22), (r, FC-.22)], 24)
            info['cols'].append([round(float(u*sd), 2), round(float(v*sd), 2), .55])
        core(S, info, sd); gallery(S, info, sd, U, hall); things(S, info, sd, hall, G(F0))
    o = K.place('Deck', PT.mesh())
    # 웹 화면이 쓰는 값: 각도마다의 창까지 거리(바닥, 천장)와 창틀 칸의 위상, 막힌 곳
    def polar(z):
        P = np.array(outline(z, .10, True)); r = np.hypot(*P.T); a = np.arctan2(P[:, 1], P[:, 0]); T = -pi+(np.arange(512)+.5)/512*2*pi; R = np.zeros(512); q = np.concatenate([P, P[:1]])
        for i, t in enumerate(T):
            d = np.array((cos(t), sin(t)))
            for a_, b_ in zip(q[:-1], q[1:]):
                e = b_-a_; D_ = d[0]*-e[1]+d[1]*e[0]
                if abs(D_) < 1e-9: continue
                s_, k_ = (a_[0]*-e[1]+a_[1]*e[0])/D_, (d[0]*a_[1]-d[1]*a_[0])/D_
                if 0 <= k_ <= 1 and s_ > 0: R[i] = max(R[i], s_)
        return R
    bay = np.zeros(512); T = -pi+(np.arange(512)+.5)/512*2*pi; M = [(p, 0) for sd in (1, -1) for p in list(hall(F0, 0, .1, np.arange(0, NM+1, 2)/NM)*sd)+list(pod(F0, 11, .1)*sd)[1:-1]]; ma = np.sort([atan2(p[1], p[0]) for p, _ in M]); ma = np.concatenate([[ma[-1]-2*pi], ma, [ma[0]+2*pi]]); i = np.searchsorted(ma, T)-1; bay = (T-ma[i])/(ma[i+1]-ma[i]); wid = (ma[i+1]-ma[i])
    info.update(r0=[round(float(x), 3) for x in polar(F0)], r1=[round(float(x), 3) for x in polar(FC)], bay=[round(float(x), 3) for x in bay], wid=[round(float(x), 4) for x in wid], core=CORE, edge=EDGE, g=round(float(G(F0)), 3), floor=[F0, F1, FC])
    json.dump(info, open(K.HERE+'/web/src/deck.json', 'w'), separators=(',', ':')); return o
def bar(S, m, a, b, n, w, d):
    """창틀: 안쪽을 보는 방향 n으로 깊이 d, 폭 w"""
    n = np.asarray(n, float); n = n/np.hypot(*n); t = np.array((-n[1], n[0])); c = [t*x*w/2+n*y*d for x, y in ((-1, 0), (1, 0), (1, 1), (-1, 1))]; S.hexa(m, [(*(a[:2]+q), a[2]) for q in c]+[(*(b[:2]+q), b[2]) for q in c])
def core(S, info, sd):
    """승강기 벽. 유리 방을 보는 면에 승강기 두 대와 큰 화면, 모서리에는 나무 살"""
    P = CORE; X = 7.2; S.slab('DkWall', [P[0], P[1], (0, 4.8), (0, -4.8)], F0, FC); S.slab('DkWall', [P[1], P[2], P[3], (-4.8, 0), (4.8, 0)], F0, FC) if sd > 0 else S.slab('DkWall', [P[1], P[2], P[3], (-4.8, 0), (4.8, 0)], F0, FC)
    S.box('DkBlack', X, X+.03, -4.8, 4.8, F0, F0+.12)
    for v in (-2.2, 2.2):                                                 # 승강기: 문틀, 두 짝 문, 층 표시, 단추
        S.box('DkSteel', X, X+.10, v-.95, v-.72, F0, F0+2.62); S.box('DkSteel', X, X+.10, v+.72, v+.95, F0, F0+2.62); S.box('DkSteel', X, X+.10, v-.72, v+.72, F0+2.40, F0+2.62)
        for q in (-.72, .01): S.box('DkFrame', X+.012, X+.03, v+q, v+q+.71, F0+.01, F0+2.40); S.box('DkSteel', X+.03, X+.036, v+q+.10, v+q+.61, F0+.3, F0+2.2)
        S.box('DkBlack', X, X+.05, v-.34, v+.34, F0+2.72, F0+2.96); S.text('DkGlow', '118', (X+.056, v, F0+2.84), (0, 1, 0), (0, 0, 1), .15)
    S.box('DkBlack', X, X+.04, -.13, .13, F0+.95, F0+1.45); [S.lathe('DkLight', X+.03, 0, [(.02, F0+z), (.035, F0+z+.03), (.02, F0+z+.06)], 8) for z in (1.08, 1.24)]
    S.box('DkBlack', X, X+.10, -4.1, 4.1, F0+3.45, F0+6.55); S.quad('DkScreen', (X+.105, -4.0, F0+3.55), (X+.105, 4.0, F0+3.55), (X+.105, 4.0, F0+6.45), (X+.105, -4.0, F0+6.45))
    for v, t in ((-4.05, '승강기'), (4.05, '계단')): S.box('DkWood', X, X+.04, v-.55, v+.55, F0+.12, F0+2.62); S.text('DkGlow', t, (X+.05, v, F0+2.2), (0, 1, 0), (0, 0, 1), .16)
    S.text('DkText', '118층', (X+.02, 0, F0+2.35), (0, 1, 0), (0, 0, 1), .34); S.text('DkText', '478 m', (X+.02, 0, F0+1.88), (0, 1, 0), (0, 0, 1), .22)
    for (a, b) in ((P[1], P[2]), (P[7], P[0])):                           # 모서리의 나무 살
        a, b = np.array(a), np.array(b); d = b-a; L = np.hypot(*d); d = d/L; n = np.array((d[1], -d[0])); S.slab('DkBlack', [tuple(a), tuple(b), tuple(b+n*.02), tuple(a+n*.02)], F0, FC)
        for t in np.arange(.06, L, .155): p = a+d*t; S.slab('DkWood', [tuple(p), tuple(p+d*.07), tuple(p+d*.07+n*.09), tuple(p+n*.09)], F0, FC)
def gallery(S, info, sd, U, hall):
    """119층 쉼터: 승강기 벽에서 내민 바닥, 유리 난간, 오르는 계단"""
    V0, V1 = 7.2, 10.2; S.slab('DkCeil', [(-7.6, V0), (7.6, V0), (6.4, V1), (-6.4, V1)], F1-.34, F1, 'DkFloor'); S.path('DkLight', [(-6.2, V1-.35, F1-.345), (6.2, V1-.35, F1-.345)], .08, .02)
    for u in np.arange(-5, 5.1, 2.): S.lathe('DkLight', u, 8.6, [(.001, F1-.350), (.08, F1-.354)], 8)
    n = 24; u0, du = -6.6, .29; h = (F1-F0)/n; vA, vB = 10.32, 11.55; uE = u0+(n-1)*du
    def rail(P, z=0.):
        for a, b in zip(P[:-1], P[1:]):
            S.quad('DkRail', (*a[:2], a[2]+.06), (*b[:2], b[2]+.06), (*b[:2], b[2]+1.02), (*a[:2], a[2]+1.02)); S.tube('DkSteel', (*a[:2], a[2]+1.05), (*b[:2], b[2]+1.05), .028, 8); S.beam('DkSteel', (*a[:2], a[2]+.03), (*b[:2], b[2]+.03), .05, .08)
        for p in P: S.tube('DkSteel', p, (*p[:2], p[2]+1.05), .02, 6)
    rail([(-7.45, V0+.3, F1), (-6.35, V1-.08, F1), (-3.2, V1-.08, F1), (0, V1-.08, F1)]+[(uE+.02, V1-.08, F1)]); rail([(uE+1.5, V1-.08, F1), (4.2, V1-.08, F1), (6.35, V1-.08, F1), (7.45, V0+.3, F1)])
    S.slab('DkCeil', [(uE, V1-.02), (uE+1.45, V1-.02), (uE+1.45, vB), (uE, vB)], F1-.24, F1, 'DkFloor'); rail([(uE, vB-.05, F1), (uE+1.40, vB-.05, F1), (uE+1.40, V1+.05, F1)])
    for i in range(n-1): S.box('DkWood', u0+i*du, u0+(i+1)*du+.03, vA+.06, vB-.06, F0+(i+1)*h-.05, F0+(i+1)*h)
    for v in (vA, vB): S.hexa('DkFrame', [(u0-.05, v-.03, F0), (u0+.28, v-.03, F0), (u0+.28, v+.03, F0), (u0-.05, v+.03, F0), (uE-.05, v-.03, F1-.05), (uE+.02, v-.03, F1-.33), (uE+.02, v+.03, F1-.33), (uE-.05, v+.03, F1-.05)][:4]+[(uE-.02, v-.03, F1-.02), (uE, v-.03, F1-.34), (uE, v+.03, F1-.34), (uE-.02, v+.03, F1-.02)])
    slope = [(u0+i*du*5.5, vB, F0+.18+i*h*5.5) for i in range(5)]; rail(slope); info['stair'].append([round(x, 3) for x in (u0, uE, vA, vB, uE+1.45)])
    # 쉼터의 계산대와 탁자, 의자
    S.box('DkWood', -4.6, -1.2, 7.9, 8.5, F1, F1+1.02, 'DkWall'); S.box('DkWall', -4.7, -1.1, 7.85, 8.6, F1+1.02, F1+1.07); S.box('DkBlack', -4.6, -1.2, 7.21, 7.30, F1+1.0, F1+2.7); S.text('DkGlow', '구름 쉼터', (-2.9, 7.315, F1+2.35), (-1, 0, 0), (0, 0, 1), .22)
    for i, t in enumerate(('따뜻한 차', '커피', '하늘 소다', '구름 솜사탕')): S.text('DkGlow', t, (-1.7-i*.82, 7.315, F1+1.85), (-1, 0, 0), (0, 0, 1), .10)
    for u in (-4.0, -3.4, -2.0): S.lathe('DkSteel', u, 8.1, [(.10, F1+1.07), (.10, F1+1.35), (.05, F1+1.42)], 10)
    for u in (3.4, 5.6): table(S, u, 8.7, F1)
    S.text('DkText', '119층', (1.2, 7.21, F1+1.9), (-1, 0, 0), (0, 0, 1), .30); S.path('DkLight', [(-7, 7.24, FC-.45), (7, 7.24, FC-.45)], .05, .05)
def table(S, u, v, z):
    S.lathe('DkSteel', u, v, [(.24, z), (.24, z+.02), (.03, z+.04), (.03, z+.70), (.12, z+.72)], 12); S.lathe('DkWood', u, v, [(.36, z+.72), (.38, z+.735), (.38, z+.75), (.001, z+.752)], 20)
    for a in (.3, 2.4, 4.5):
        C = S.at(u+.68*cos(a), v+.68*sin(a), a+pi/2, z); C.box('DkFabric', -.21, .21, -.20, .20, .43, .49); C.hexa('DkFabric', [(-.20, -.22, .46), (.20, -.22, .46), (.20, -.17, .46), (-.20, -.17, .46), (-.19, -.30, .86), (.19, -.30, .86), (.19, -.26, .86), (-.19, -.26, .86)]); [C.beam('DkSteel', (x*.18, y*.17, 0), (x*.17, y*.15, .43), .025) for x in (-1, 1) for y in (-1, 1)]
def things(S, info, sd, hall, g):
    box = lambda u, v, r: info['boxes'].append([round(float(u*sd), 2), round(float(v*sd), 2), r])
    # 망원경: 발판, 기둥, 두 눈
    for s_ in (.10, .285, .5, .715, .90):
        p, q = hall(F0, 0, 1.05, [s_])[0], hall(F0, 0, 0, [s_])[0]; a = atan2(q[1]-p[1], q[0]-p[0]); C = S.at(*p, a, F0); box(*p, .45); C.lathe('DkBlack', 0, 0, [(.24, 0), (.24, .03), (.06, .06)], 14); C.lathe('DkSteel', 0, 0, [(.05, .05), (.05, 1.12), (.09, 1.15), (.09, 1.22)], 12)
        C.box('DkWall', -.17, .16, -.15, .15, 1.22, 1.46); [C.tube('DkBlack', (.16, y, 1.36), (.36, y, 1.37), .058, 12, .068) for y in (-.085, .085)]; [C.tube('DkBlack', (-.17, y, 1.35), (-.25, y, 1.35), .035, 10) for y in (-.05, .05)]; C.tube('DkBlack', (-.02, -.24, 1.30), (-.02, .24, 1.30), .016, 6); C.quad('DkAccent', (-.171, .13, 1.24), (-.171, -.13, 1.24), (-.171, -.13, 1.29), (-.171, .13, 1.29))
    # 둥근 긴 의자와 화분
    for s0, s1 in ((.235, .34), (.655, .76)):
        s_ = np.linspace(s0, s1, 12); A, B, C_ = (hall(F0, 0, o, s_) for o in (3.75, 3.2, 3.68)); S.ring('DkBlack', hall(F0, 0, 3.68, s_), hall(F0, 0, 3.27, s_), F0, F0+.10); S.ring('DkWood', A, B, F0+.10, F0+.36); S.ring('DkFabric', hall(F0, 0, 3.73, s_), hall(F0, 0, 3.22, s_), F0+.36, F0+.45); [box(*hall(F0, 0, 3.47, [t])[0], .42) for t in np.linspace(s0, s1, 5)]
    rg = np.random.default_rng(5+(sd > 0))
    for s_ in (.125, .455, .545, .875):
        u, v = hall(F0, 0, 1.0 if .2 < s_ < .8 else 1.25, [s_])[0]; box(u, v, .42); S.lathe('DkWall', u, v, [(.24, F0), (.32, F0+.52), (.34, F0+.55), (.29, F0+.55), (.28, F0+.48)], 16); S.lathe('DkBlack', u, v, [(.28, F0+.48), (.001, F0+.50)], 12)
        for i in range(26):                                               # 잎: 뿌리에서 휘어 나가는 긴 잎
            a = i*2.4; h = .55+.75*rg.random(); r = .20+.34*rg.random(); w = .035+.02*rg.random(); c, d = cos(a), sin(a); L = [(0.02, .5, w*.5), (r*.35, .5+h*.62, w), (r*.75, .5+h, w*.8), (r*1.25, .5+h*.92, .004)]
            for (r0, z0, w0), (r1, z1, w1) in zip(L[:-1], L[1:]): S.quad('DkPlant', (u+c*r0-d*w0, v+d*r0+c*w0, F0+z0), (u+c*r1-d*w1, v+d*r1+c*w1, F0+z1), (u+c*r1+d*w1, v+d*r1-c*w1, F0+z1), (u+c*r0+d*w0, v+d*r0-c*w0, F0+z0))
    # 안내대: 비스듬한 화면에 창밖 풍경의 이름
    for s_, t in ((.19, '한강' if sd > 0 else '석촌호수'), (.335, '남산' if sd > 0 else '올림픽공원'), (.665, '아차산' if sd > 0 else '남한산성'), (.81, '북한산' if sd > 0 else '관악산')):
        p, q = hall(F0, 0, 1.35, [s_])[0], hall(F0, 0, 0, [s_])[0]; a = atan2(q[1]-p[1], q[0]-p[0])-pi/2; C = S.at(*p, a, F0); box(*p, .55); C.box('DkFrame', -.05, .05, -.05, .05, 0, .92); C.box('DkFrame', -.25, .25, -.16, .16, 0, .03)
        C.hexa('DkWall', [(-.48, -.22, .90), (.48, -.22, .90), (.48, .20, 1.06), (-.48, .20, 1.06), (-.48, -.23, .94), (.48, -.23, .94), (.48, .19, 1.10), (-.48, .19, 1.10)]); f = lambda x, y, o=.012: (x, -.23+y*.42, .94+y*.16+o); C.quad('DkScreen', f(-.45, .06), f(.45, .06), f(.45, .94), f(-.45, .94)); C.text('DkGlow', t, f(-.40, .80, .02), (1, 0, 0), (0, .42, .16), .062, 'l')
        L = [(x, .22+.20*abs(sin(x*7+s_*20))+.12*abs(sin(x*17+3))) for x in np.linspace(-.42, .42, 22)]; C.path('DkGlow', [f(x, y, .018) for x, y in L], .006, .004)      # 능선 그림
    # 매단 안내판과 바닥 글씨
    name = ('남한산성 전망', 'NAMHANSANSEONG VIEW') if sd > 0 else ('한강 전망', 'HAN RIVER VIEW'); u = EDGE-1.1
    for y in (-1.9, 1.9): S.tube('DkSteel', (u, y, F0+3.30), (u, y, FC), .012, 6)
    S.box('DkBlack', u-.05, u+.05, -2.2, 2.2, F0+2.66, F0+3.30)
    for q, r_ in ((-.056, -1), (.056, 1)): S.text('DkGlow', name[0], (u+q, 0, F0+3.07), (0, r_, 0), (0, 0, 1), .26); S.text('DkGlow', name[1], (u+q, 0, F0+2.79), (0, r_, 0), (0, 0, 1), .11)
    S.text('DkText', '유리 바닥에서는 천천히 걸어 주세요', (EDGE-.75, 0, F0+.006), (0, -1, 0), (1, 0, 0), .20); S.text('DkText', '발아래 478 m', (EDGE-1.25, 0, F0+.006), (0, -1, 0), (1, 0, 0), .30)
    for y in (-3.9, 3.9):                                                 # 유리 바닥 앞의 안내 기둥
        p = (EDGE-.6, y); box(*p, .3); S.box('DkBlack', p[0]-.05, p[0]+.05, y-.26, y+.26, F0, F0+1.75); S.quad('DkScreen', (p[0]-.056, y+.23, F0+.55), (p[0]-.056, y-.23, F0+.55), (p[0]-.056, y-.23, F0+1.65), (p[0]-.056, y+.23, F0+1.65)); S.text('DkGlow', '덧신을\n신어 주세요', (p[0]-.06, y, F0+1.40), (0, -1, 0), (0, 0, 1), .07)
    # 119층 아래: 기념품 진열대와 사진 찍는 곳
    S.box('DkWood', -4.8, 4.8, 7.2, 7.26, F0+.1, F1-.34)
    if sd > 0:
        for i, u0 in enumerate((-4.4, -2.2, 0)):
            S.box('DkBlack', u0, u0+2.0, 7.26, 7.66, F0, F0+.12)
            for z in (.12, .62, 1.12, 1.62, 2.12): S.box('DkWood', u0, u0+2.0, 7.26, 7.66, F0+z, F0+z+.035); S.path('DkLight', [(u0+.05, 7.62, F0+z-.008), (u0+1.95, 7.62, F0+z-.008)], .02, .012) if z > .2 else None
            S.box('DkWood', u0, u0+.04, 7.26, 7.66, F0, F0+2.15); S.box('DkWood', u0+1.96, u0+2.0, 7.26, 7.66, F0, F0+2.15)
            for z in (.155, .655, 1.155, 1.655):
                x = u0+.12
                while x < u0+1.8:
                    w = .07+.10*rg.random(); h = .10+.24*rg.random(); m = ('DkAccent', 'DkPaper', 'DkWall', 'DkFabric', 'DkPlant')[rg.integers(5)]
                    if rg.random() < .3: S.lathe(m, x+w/2, 7.46, [(w*.5, F0+z), (w*.55, F0+z+h*.6), (w*.2, F0+z+h*.8), (w*.2, F0+z+h)], 9)
                    else: S.box(m, x, x+w, 7.40, 7.54, F0+z, F0+z+h)
                    x += w+.03+.05*rg.random()
        S.box('DkWood', 2.6, 4.4, 8.3, 8.85, F0, F0+.95, 'DkWall'); box(3.0, 8.6, .5); box(4.0, 8.6, .5); [box(x, 7.5, .45) for x in (-4, -3.2, -2.4, -1.6, -.8, 0, .8, 1.6)]; S.box('DkBlack', 3.2, 3.55, 8.45, 8.6, F0+.95, F0+1.25); S.text('DkGlow', '기념품', (3.4, 7.275, F0+2.75), (-1, 0, 0), (0, 0, 1), .26)
    else:
        S.box('DkBlack', -3.6, 3.6, 7.26, 7.34, F0+.45, F0+3.0); S.quad('DkScreen', (3.5, 7.345, F0+.55), (-3.5, 7.345, F0+.55), (-3.5, 7.345, F0+2.9), (3.5, 7.345, F0+2.9)); S.text('DkGlow', '하늘 사진관', (0, 7.275, F0+3.28), (-1, 0, 0), (0, 0, 1), .22)
        for x in (-1, 1): S.tube('DkBlack', (x*.0+.0, 9.9, F0), (0, 9.9, F0+1.4), .03, 8) if x > 0 else S.lathe('DkBlack', 0, 9.9, [(.25, F0), (.25, F0+.03), (.03, F0+.05)], 12)
        S.box('DkBlack', -.12, .12, 9.82, 9.98, F0+1.38, F0+1.56); box(0, 9.9, .35)
