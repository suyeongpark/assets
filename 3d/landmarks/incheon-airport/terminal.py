"""제2여객터미널의 겉모습, 제1여객터미널, 탑승동, 교통센터, 관제탑, 탑승교. 좌표는 prepare_data.py와 같다: y는 활주로를 따라 북서쪽, x는 북동쪽, 땅이 z=0.
바닥 모양은 OpenStreetMap의 외곽선(좌우를 대칭으로 다듬음, 차이 약 10m 이내), 높이와 지붕의 굽이는 공개된 천장 높이 24m와 사진에서 잡은 추정이다"""
import json, os
import numpy as np
from math import pi, cos, sin, hypot, atan2, radians, sqrt
from kit import Part, A3, unit, mat, empty
from aircraft import SPEC
F3, BAY = 11.2, 32.5                                       # 출발층(3층) 바닥, 지붕 한 칸의 너비
def materials():
    for a in [('RoofPanel', (.12, .15, .19), .3, .38), ('RoofWhite', (.80, .81, .81), .1, .42), ('Slat', (.78, .76, .72), 0, .6), ('Frame', (.72, .74, .75), .4, .4), ('FrameD', (.10, .11, .12), .4, .5), ('Wall', (.60, .61, .61), .05, .55), ('Concrete', (.46, .455, .44), 0, .85),
              ('T1Roof', (.10, .40, .37), .3, .4), ('Silver', (.62, .64, .65), .55, .35), ('GlassD', (.055, .085, .095), .2, .08), ('T1Glass', (.05, .17, .17), .2, .1), ('BridgeWhite', (.74, .75, .75), .1, .45), ('Accordion', (.13, .135, .14), 0, .8), ('Steel', (.55, .56, .57), .7, .38), ('Rubber', (.02, .02, .022), 0, .9),
              ('Paving', (.45, .43, .40), 0, .85), ('Asphalt', (.075, .077, .08), 0, .9), ('Lawn', (.13, .19, .05), 0, .95), ('Yellow', (.85, .55, .03), 0, .5), ('SignBlue', (.012, .05, .22), 0, .4), ('SignText', (.90, .91, .92), 0, .5)]: mat(*a)
    mat('Glass', (.55, .70, .70), 0., .05, alpha=.16); mat('RoofGlass', (.60, .76, .80), 0., .06, alpha=.30); mat('LampWhite', (1, .93, .80), 0, .3, emit=1.); mat('LampRed', (1, .05, .03), 0, .3, emit=1.)
# ── 지붕과 벽의 선. web/src/shape.js에도 같은 식이 있다
wall_y = lambda x: -14+.0006*x*x
edge_y = lambda x: 44+.00052*x*x
def roof_z(x, y):
    a = min(abs(x), 330)/330; z = 24+14.3*(1-a*a)**.8; d = max(0, min(1, (-60-y)/132)); z -= 10.5*(1-.8*a*a)*d**1.6
    if y > -14: z += 2.2*((y+14)/60)**2
    t = (x/BAY) % 1.; return z+1.1*(1-2*abs(t-.5))
thick = lambda x, y: .55+1.75*max(0, min(1, (edge_y(x)-2-y)/38.))
def resample(P, step):
    P = np.asarray(P, float); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]); n = max(1, round(L[-1]/step)); s = np.linspace(0, L[-1], n+1); return np.stack([np.interp(s, L, P[:, k]) for k in range(P.shape[1])], 1)
def facade(p, P, z0, z1, m='Glass', fr='Frame', step=3.25, rows=4., out=.14, w=.12, lean=0., heavy=0):
    """유리벽. P: 벽을 따라가는 점(바깥이 오른쪽). z1: 높이나 (x, y) -> 높이. lean: 위쪽이 밖으로 나온 거리"""
    P = resample(P, step); f = z1 if callable(z1) else (lambda x, y: z1); g = z0 if callable(z0) else (lambda x, y: z0); T = np.gradient(P, axis=0); T /= np.hypot(*T.T)[:, None]; N = np.stack([T[:, 1], -T[:, 0]], 1); Zb = [g(*q) for q in P]; Zt = [f(*q) for q in P]; uv, V, F = [], [], []; L = 0.
    for i, q in enumerate(P):
        if i: L += hypot(*(q-P[i-1]))
        V += [(*q, Zb[i]), (*(q+N[i]*lean), Zt[i])]; uv += [(L, Zb[i]), (L, Zt[i])]
        if i: F.append([2*i-2, 2*i, 2*i+1, 2*i-1])
    p.add(m, V, F, uv=uv)
    for i, q in enumerate(P):
        h = heavy and i % heavy == 0; a, b = A3((*(q+N[i]*out*.3), Zb[i])), A3((*(q+N[i]*(lean+out*.3)), Zt[i])); p.beam(fr, a, b, w*(2.2 if h else 1), out*(2.4 if h else 1), False)
    zs = np.arange(min(Zb)+rows, max(Zt)-.6, rows)
    for z in zs:
        for i in range(len(P)-1):
            if z < min(Zt[i], Zt[i+1])-.2 and z > max(Zb[i], Zb[i+1])+.2: a, b = [A3((*(P[j]+N[j]*(lean*(z-Zb[j])/(Zt[j]-Zb[j])+out*.25)), z)) for j in (i, i+1)]; p.beam(fr, a, b, w*.8, out*.8, False)
    return P, N

# ── 제2여객터미널의 가운데 건물
def t2_roof(p, q):
    """p: 지붕의 윗면과 테두리, q: 천장. 칸마다 잎 모양의 천창이 하나씩 있다"""
    ny = 30; vs = np.linspace(0, 1, ny+1); yb = -198.
    lw = lambda y: .20*max(0., sin(pi*min(1, max(0, (y+168)/150))))**.8 if -168 < y < -18 else 0.
    for k in range(-6, 6):
        T = lambda y: [0, .17, .33, .5-lw(y)/2-.004, .5+lw(y)/2+.004, .67, .83, 1]; top, bot, ut = [], [], []
        for v in vs:
            row, rowb, ru = [], [], []
            for t in T(yb+v*(44-yb)): x = (k+t)*BAY; y = yb+v*(edge_y(x)-yb); x_ = min(max(x, k*BAY+1e-4), (k+1)*BAY-1e-4); z = roof_z(x_, y); row.append((x, y, z)); rowb.append((x, y, z-thick(x, y))); ru.append((x, y))
            top.append(row); bot.append(rowb); ut.append(ru)
        for c in range(7):
            sky = c == 3; col = lambda G: [[r[c], r[c+1]] for r in G]; p.grid('RoofGlass' if sky else 'RoofPanel', col(top), False, uv=col(ut), flip=True); q.grid('RoofGlass' if sky else 'Slat', col(bot), False, uv=col(ut))
            if sky: [q.grid('RoofWhite', [[a[j], b[j]] for a, b in zip(top, bot)], False, flip=j == 3) for j in (3, 4)]
        p.pipe('RoofWhite', [A3(r[0])+(0, 0, .12) for r in top], .16, 4)       # 칸 사이의 이음
        for j in range(7): a, b, c_, d = top[-1][j], top[-1][j+1], bot[-1][j+1], bot[-1][j]; p.quad('RoofWhite', a, b, c_, d); a, b, c_, d = top[0][j], top[0][j+1], bot[0][j+1], bot[0][j]; p.quad('RoofWhite', d, c_, b, a)
    for s in (1, -1): x = s*6*BAY*.99999; p.grid('RoofWhite', [[(x, y, roof_z(x, y)), (x, y, roof_z(x, y)-thick(x, y))] for y in np.linspace(yb, edge_y(x), 24)], False, flip=s > 0)
def t2_main(p, q, g):
    """p: 겉, q: 천장(안팎에서 함께 보인다), g: 유리벽"""
    t2_roof(p, q); X = 6*BAY; xs = np.linspace(X-.4, -X+.4, 41); under = lambda x, y: roof_z(np.clip(x, -X+.01, X-.01), y)-thick(x, y)
    facade(g, [(x, wall_y(x)) for x in xs], F3, under, 'Glass', 'Frame', 3.25, 4.2, .16, .11, heavy=5)
    for k in range(-6, 7):        # 앞의 비스듬한 기둥: 밑동에서 둘로 갈라져 처마를 받친다
        x = k*BAY*.995; y = wall_y(x)+4.6; top = lambda u, v: (u, v, under(u, v)+.15); b = (x, y, F3-.2); m = (x, y+.5, F3+5.2); p.beam('RoofWhite', b, m, 1.15, 1.5); p.beam('RoofWhite', m, top(x, y+15), .8, 1.1); p.beam('RoofWhite', m, top(x, y-3.4), .7, .8); [p.beam('RoofWhite', (x, y+7, m[2]+(top(x, y+15)[2]-m[2])*.45), top(np.clip(x+s*7, -X+.5, X-.5), y+13), .45, .6) for s in (1, -1)]
    # 남쪽(비행장 쪽) 유리벽. 가운데는 탑승구 구역이고 밑은 콘크리트
    S = [(-X, -196), (-120, -193.5), (0, -192), (120, -193.5), (X, -196)]; facade(g, S, F3-.3, under, 'Glass', 'Frame', 3.25, 3.6, .16, .11, heavy=5); base(p, S, F3-.3)
    # 1층: 도착층의 유리벽
    facade(p, [(x, wall_y(x)-1.2) for x in xs], 0, 8.4, 'GlassD', 'Frame', 4., 4.2, .12, .10); p.grid('Slat', [[(x, wall_y(x)-1.3, 8.4), (x, wall_y(x)+2, 8.4)] for x in xs], False)
    p.slab('Concrete', [(x, wall_y(x)+.2) for x in xs]+[(-X, -196), (X, -196)], 8.4, F3-.02, side=False)
    # 양옆의 낮은 건물
    for s in (1, -1):
        out = [(195, 11), (205, 15), (250, 26), (280, 37), (312, 50), (322, 60)]; W = [(s*x, y) for x, y in out]; h = lambda x, y: side_z(x)-1.; fw = W if s < 0 else W[::-1]
        facade(p, fw, 0, h, 'GlassD', 'Frame', 4.1, 4.0, .16, .12, heavy=6); back = [(195, -196), (245, -200), (285, -213), (312, -241)]; bw = [(s*x, y) for x, y in back]; bw = bw if s > 0 else bw[::-1]; facade(p, bw, 5.8, h, 'GlassD', 'Frame', 3.4, 3.6, .16, .12, heavy=5); base(p, bw, 5.8)
        n = 9; G, H, ug = [], [], []
        for i in range(n):
            x = 194+i/(n-1)*136; y0 = np.interp(x, [195, 245, 285, 312, 330], [-199, -203, -216, -244, -262]); y1 = np.interp(x, [195, 205, 250, 280, 312, 330], [17, 21, 32, 43, 56, 64]); ys = np.linspace(y0, y1, 9); G.append([(s*x, y, side_z(x)+.7*sin(pi*(j/8))) for j, y in enumerate(ys)]); H.append([(s*x, y, side_z(x)-1.) for y in ys]); ug.append([(s*x, y) for y in ys])
        p.grid('RoofPanel', G, True, flip=s < 0, uv=ug); p.grid('Slat', H, False, flip=s > 0, uv=ug); [p.grid('RoofWhite', [[a[j], b[j]] for a, b in zip(G, H)], False, flip=(s > 0) == (j == 0)) for j in (0, -1)]
        p.grid('Wall', [[(s*195.4, y, 8), (s*195.4, y, max(side_z(195)+.5, roof_z(194.9, y)-1.))] for y in np.linspace(-196, 14, 22)], False, flip=s < 0)
        for i in (2, 4, 6): x = 194+i/(n-1)*136; p.box('Silver', s*x-7, s*x+7, -120, -96, side_z(x), side_z(x)+2.6); p.box('Silver', s*x-5, s*x+5, -60, -44, side_z(x), side_z(x)+2.2)
side_z = lambda x: 23.4-3.6*((abs(x)-194)/136)**1.4
def base(p, P, h):
    """비행장 쪽의 밑층: 콘크리트 벽, 짐 싣는 문, 들어간 띠"""
    P = resample(P, 8.); L = 0
    for i, (a, b) in enumerate(zip(P[:-1], P[1:])):
        d = unit((*(b-a), 0)); n = A3((d[1], -d[0], 0)); a3, b3 = A3((*a, 0)), A3((*b, 0)); p.quad('Concrete', a3, b3, b3+(0, 0, h), a3+(0, 0, h)); m = (a3+b3)/2; l = hypot(*(b-a))
        if i % 3 != 1: p.quad('Accordion', m-d*l*.36+n*.05+(0, 0, .1), m+d*l*.36+n*.05+(0, 0, .1), m+d*l*.36+n*.05+(0, 0, 4.2), m-d*l*.36+n*.05+(0, 0, 4.2))
        else: p.quad('GlassD', m-d*l*.4+n*.05+(0, 0, 1.), m+d*l*.4+n*.05+(0, 0, 1.), m+d*l*.4+n*.05+(0, 0, 3.6), m-d*l*.4+n*.05+(0, 0, 3.6))
        p.beam('Yellow', a3+n*.6, a3+n*.6+(0, 0, 1.1), .22)

# ── 탑승 날개: 가운데 선 (x, y, 반폭)을 따라가는 긴 건물. 유리벽은 위로 갈수록 밖으로 기울고 지붕은 둥글다
def pier(p, S, z0=5.8, z1=15.4, rise=4.4, roof='RoofPanel', glass='GlassD', over=2.6, step=9., ribs=1, ends=(True, True), skyl=True, frame='Frame'):
    S = resample(S, step); C = S[:, :2]; T = np.gradient(C, axis=0); T /= np.hypot(*T.T)[:, None]; N = np.stack([T[:, 1], -T[:, 0]], 1); W = S[:, 2]
    for s in (1, -1):
        P = C+N*W[:, None]*s; P = P if s > 0 else P[::-1]; facade(p, P, z0, z1, glass, frame, 4.5, 3.3, .18, .13, lean=1.3); base(p, P, z0)
    prof = [(-1, 0)]+[(sin(a), cos(a)-cos(1.25)) for a in np.linspace(-1.25, 1.25, 13)]+[(1, 0)]; k = sin(1.25); m = 1-cos(1.25); prof = [(-1.0, -.10)]+[(u/k, v/m) for u, v in prof[1:-1]]+[(1.0, -.10)]; G, H, ug = [], [], []; L = 0
    for i in range(len(S)):
        L += step; w = W[i]+1.3+over; r = rise*min(1, W[i]/18.); G.append([(*(C[i]+N[i]*w*u), z1+r*v) for u, v in prof]); H.append([(*(C[i]+N[i]*w*u), z1-.4) for u in (-1, 1)]); ug.append([(w*u, L) for u, v in prof])
    n = len(prof)
    for j in range(n-1): p.grid('RoofGlass' if skyl and j in (6, 7) else roof, [[r[j], r[j+1]] for r in G], True, uv=[[r[j], r[j+1]] for r in ug], flip=True)
    if skyl: p.grid('GlassD', [[(*(C[i]+N[i]*(W[i]+3.9)*.34*u), G[i][7][2]-.9) for u in (-1, 1)] for i in range(len(S))], False, flip=True)
    p.grid('Slat', H, False)
    if ribs:
        for i in range(0, len(S), ribs): p.pipe('RoofWhite', [A3(q)+(0, 0, .10) for q in G[i]], .17, 4)
    for j in (0, -1): p.pipe('RoofWhite', [A3(r[j]) for r in G], .34, 4)
    for e, i, on in ((0, 0, ends[0]), (1, -1, ends[1])):
        if on: q = G[i]; c = C[i]; a, b = c-N[i]*(W[i]+1.3), c+N[i]*(W[i]+1.3); facade(p, [a, b] if e == 0 else [b, a], 0, z1, glass, frame, 4.5, 3.3, .18, .13); p.add(glass, q, [list(range(n))[::(1 if e else -1)]])
    return G
# 동쪽 날개: 북쪽 끝에서 남쪽 끝까지. 서쪽은 뒤집는다
WING = [(352, 428, 31), (354, 385, 27.5), (350, 300, 24.5), (348, 216, 22.5), (340, 100, 20.5), (336, 0, 20), (331, -60, 21), (326, -110, 20), (320, -165, 24), (327, -218, 21), (338, -255, 20.5), (352, -302, 20), (366, -352, 19.5), (379, -400, 19), (389, -445, 19), (393, -470, 22), (394, -492, 31), (394, -512, 37), (394, -530, 34), (394, -542, 24), (394, -548, 9)]
TIP = [(318, 416), (278, 448), (250, 470), (258, 486), (265, 500), (305, 515), (345, 523), (370, 518), (386, 503), (392, 484), (386, 418)]; YARD = [(326, 452), (306, 484), (308, 492), (330, 500), (346, 501), (357, 492), (359, 474), (350, 456), (338, 450)]
def t2_wings(p):
    for s in (1, -1):
        pier(p, [(s*x, y, w) for x, y, w in WING], step=8.)
        O = [(s*x, y) for x, y in TIP]; I = [(s*x, y) for x, y in YARD]; h = 16.8; o = O if s < 0 else O[::-1]; c = np.mean(I, 0); A = np.linspace(-pi, pi, 41)
        def hit(P, a):
            d = A3((cos(a), sin(a)));  best = 0
            for u, v in zip(P, P[1:]+P[:1]):
                e = A3(v)-A3(u); D = d[0]*e[1]-d[1]*e[0]
                if abs(D) > 1e-9: w = A3(u)-c; t = (w[0]*e[1]-w[1]*e[0])/D; k = (w[0]*d[1]-w[1]*d[0])/D; best = max(best, t) if -1e-6 <= k <= 1+1e-6 and t > 0 else best
            return best
        ro, ri = [hit(O, a) for a in A], [hit(I, a) for a in A]; pt = lambda a, r, z: (c[0]+cos(a)*r, c[1]+sin(a)*r, z)
        p.grid('RoofPanel', [[pt(a, r+2.5, h), pt(a, (r+q)/2, h+2.2), pt(a, q-1., h+.4)] for a, r, q in zip(A, ro, ri)], True, uv=[[(r, a*40), (r/2, a*40), (0, a*40)] for a, r in zip(A, ro)]); p.grid('RoofWhite', [[pt(a, r+2.5, h), pt(a, r+2.5, h-.8)] for a, r in zip(A, ro)], False, flip=True); p.grid('RoofWhite', [[pt(a, q-1, h+.4), pt(a, q-1, h-.8)] for a, q in zip(A, ri)], False); p.grid('Slat', [[pt(a, r+2.5, h-.8), pt(a, q-1, h-.8)] for a, r, q in zip(A, ro, ri)], False, flip=True)
        facade(p, [pt(a, r, 0)[:2] for a, r in zip(A, ro)], 5.8, h-.8, 'GlassD', 'Frame', 4.5, 3.3, .18, .13); base(p, [pt(a, r, 0)[:2] for a, r in zip(A, ro)], 5.8); facade(p, [pt(a, q, 0)[:2] for a, q in zip(A[::-1], ri[::-1])], 5.8, h-.8, 'GlassD', 'Frame', 3.4, 3.3, .14, .1)
        p.slab('Lawn', I, 5.6, 5.8, side=False); g = (c[0], c[1]); pav(p, *g, 5.8)
def pav(p, x, y, z):
    """끝 정원의 네모 정자"""
    p.box('Paving', x-6, x+6, y-6, y+6, z, z+.5); mat('PavWood', (.30, .09, .04), 0, .7); mat('PavTile', (.10, .105, .11), 0, .8)
    for i in (-1, 1):
        for j in (-1, 1): p.box('PavWood', x+i*3.2-.16, x+i*3.2+.16, y+j*3.2-.16, y+j*3.2+.16, z+.5, z+3.7)
    p.box('PavWood', x-3.4, x+3.4, y-3.4, y+3.4, z+3.5, z+3.9); n = 9; R = lambda t, a, b: (x+a*(5.2*(1-t)+.35*t), y+b*(5.2*(1-t)+.35*t), z+3.9+3.0*t**1.45+.45*(1-t)**3*(abs(a)*abs(b))**4)
    for k in range(4): p.grid('PavTile', [[(lambda q: (x+(q[0]-x)*cos(k*pi/2)-(q[1]-y)*sin(k*pi/2), y+(q[0]-x)*sin(k*pi/2)+(q[1]-y)*cos(k*pi/2), q[2]))(R(t, u, -1)) for u in np.linspace(-1, 1, n)] for t in np.linspace(0, 1, 7)], True, flip=True)

# ── 출발층의 고가도로: 밑판과 기둥, 난간, 가운데 섬의 지붕
def dep_path():
    """고가도로 가운데 선. 북쪽 어귀에서 서쪽으로 들어와 터미널 앞을 지나 동쪽으로 나간다"""
    W = [(-50, 650), (-62, 610), (-92, 560), (-150, 490), (-215, 420), (-258, 355), (-285, 290), (-297, 220), (-296, 160), (-280, 112), (-245, 72), (-195, 47), (-130, 29), (-65, 20), (0, 17)]; return [(x, y) for x, y in W]+[(-x, y) for x, y in W[-2::-1]]
def ramp_z(s, L): h = lambda d: (lambda t: t*t*(3-2*t))(min(1, max(0, (d-30)/330))); return 10.9*min(h(s), h(L-s))
def t2_deck(p):
    P = resample(dep_path(), 7.); d = np.gradient(P, axis=0); d /= np.hypot(*d.T)[:, None]; N = np.stack([d[:, 1], -d[:, 0]], 1); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); Z = [ramp_z(s, L[-1]) for s in L]
    ro, li = 19., 17.5     # 오른쪽(터미널 쪽)과 왼쪽 끝까지
    def edge(i, s):        # 터미널 앞에서는 보도가 유리벽에 닿는다
        q = P[i]-N[i]*s
        if s < 0 and abs(P[i][0]) < 196 and P[i][1] < 60: q = A3((P[i][0], wall_y(P[i][0])-.05))
        return q
    A, B = [edge(i, -ro) for i in range(len(P))], [edge(i, li) for i in range(len(P))]
    top = [[(*a, z), (*b, z)] for a, b, z in zip(A, B, Z)]; bot = [[(*(a+(b-a)*.18), max(-.5, z-1.9)), (*(b+(a-b)*.18), max(-.5, z-1.9))] for a, b, z in zip(A, B, Z)]
    p.grid('Asphalt', top, False, flip=False, uv=[[(-float(np.hypot(*(np.asarray(a[:2])-c))), s), (li, s)] for a, c, s in zip(A, P, L)]); p.grid('Concrete', [[r[0], r[1]] for r in bot], False, flip=True); p.grid('Concrete', [[(*a, z), (*a, z-.7), b[0]] for a, b, z in zip(A, bot, Z)], False, flip=True); p.grid('Concrete', [[b[1], (*q, z-.7), (*q, z)] for q, b, z in zip(B, bot, Z)], False, flip=True)
    for i in range(len(P)):
        front = abs(P[i][0]) < 196 and P[i][1] < 60
        if Z[i] > .3 and i < len(P)-1 and Z[i+1] > .3:
            for Q, on in ((B, True), (A, not front)):
                if on: a, b = A3((*Q[i], Z[i]+.45)), A3((*Q[i+1], Z[i+1]+.45)); p.beam('Concrete', a, b, .35, .95, False); p.beam('Steel', a+(0, 0, .75), b+(0, 0, .75), .10, .10, False); p.beam('Steel', a, a+(0, 0, .75), .09)
        if Z[i] > 5 and i % 4 == 0:
            for t in ((.30, .74) if front else (.28, .72)): c = A[i]+(B[i]-A[i])*t; p.lathe('Concrete', (*c, 0), (0, 0, 1), [(0, 1.15), (Z[i]-4.2, 1.15), (Z[i]-1.9, 2.3)], 14)
    # 가운데 섬: 버스를 기다리는 곳의 유리 지붕
    Q = P[(np.abs(P[:, 0]) < 200) & (P[:, 1] < 60)]
    for x in np.arange(-150, 151, 12.):
        y = float(np.interp(x, Q[:, 0], Q[:, 1])); z = 10.9; p.beam('Frame', (x, y, z), (x, y, z+3.9), .28); [p.beam('Frame', (x, y, z+3.6), (x, y+s*2.9, z+4.3), .14, .22) for s in (1, -1)]; p.box('Paving', x-3, x+3, y-.3, y+.3, z+.16, z+.62)
        if x < 145: y2 = float(np.interp(x+12, Q[:, 0], Q[:, 1])); p.quad('Glass', (x, y-2.9, z+4.35), (x+12, y2-2.9, z+4.35), (x+12, y2+2.9, z+4.35), (x, y+2.9, z+4.35)); [p.beam('Frame', (x, y+s*2.9, z+4.3), (x+12, y2+s*2.9, z+4.3), .12, .2, False) for s in (1, 0, -1)]
    return P, L, Z
def t2_front(p):
    """제2교통센터의 세 덩이와 단기 주차장(위는 정원)"""
    for s in (1, -1):
        with p.at(s*52, 262, 0, -s*.43, 1): shell(p, 46, 13, 15.5, 'Silver', 14)
    with p.at(-7, 280, 0, pi/2): shell(p, 33, 15, 19, 'Silver', 10)
    out = [(233, 112), (170, 100), (72, 87), (40, 115), (38, 170), (0, 172)]; out = [(x-7, y) for x, y in out]+[(-x-7, y) for x, y in out[::-1]]; back = [(-240, 118), (-240, 214), (-150, 196), (-45, 186), (31, 186), (136, 196), (226, 214), (226, 118)]; poly = out+back
    p.slab('Concrete', poly, 0, 7.6, top='Lawn'); ps = poly+poly[:1]
    for z in (2.6, 5.2): [p.beam('FrameD', (*a, z), (*b, z), .3, 1.1, False) for a, b in zip(ps[:-1], ps[1:])]
    [p.beam('RoofWhite', (*a, 7.8), (*b, 7.8), .5, 1.1, False) for a, b in zip(ps[:-1], ps[1:])]
    for s in (1, -1): p.slab('Paving', [(s*60-7, 110), (s*200-7, 122), (s*205-7, 136), (s*60-7, 126)], 7.6, 7.75, side=False)
    # 터미널로 건너가는 가운데 통로: 유리벽 위에 흰 지붕과 천창
    H = [(-48, 84), (-7, 92), (34, 84), (10, 200), (-7, 214), (-24, 200)]; big = [(-7+(x+7)*1.07, 148+(y-148)*1.03) for x, y in H]; p.slab('GlassD', H, 7.6, 12.7); p.slab('RoofWhite', big, 12.7, 13.5)
    for a, b in zip(H, H[1:]+H[:1]):
        n = max(1, int(hypot(b[0]-a[0], b[1]-a[1])/4)); [p.beam('RoofWhite', (a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n, 7.6), (a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n, 12.7), .3, cap=False) for i in range(n)]
    for y in np.arange(97, 197, 7.):
        w = 41-(y-92)*24/108-2.6
        for s in (1, -1): x0, x1 = sorted((-7+s*1.6, -7+s*w)); p.box('RoofPanel', x0, x1, y, y+4.8, 13.5, 13.72, bottom=False)
def shell(p, a, b, h, m, n, glass='GlassD', skew=0.):
    """갈비뼈가 드러나는 둥근 지붕: 반지름 a(긴 쪽), b, 높이 h"""
    f = lambda u, v: (a*u, b*sqrt(max(0, 1-abs(u)**2.4))*cos(v), h*max(0, 1-abs(u)**2.6)**.62*sin(v)); U = np.linspace(-1, 1, n*2+1); V = np.linspace(0, pi, 15)
    for i in range(len(U)-1): p.grid(m if i % 2 else glass, [[f(u, v) for v in V] for u in (U[i], U[i+1])], True, flip=True, uv=[[(u*a, v*b) for v in V] for u in (U[i], U[i+1])])
    for u in U[1:-1]: p.pipe('RoofWhite', [A3(f(u, v))*(1.005, 1.01, 1.01) for v in V], .24, 4)

# ── 관제탑 둘. 공개된 겉모습만: 네모난 몸통에 벌어진 머리(높이 약 100m), 둥근 계류장 관제탑
def towers(p):
    x, y = -12, -1010; p.box('Wall', x-22, x+22, y-15, y+15, 0, 15, top='RoofWhite'); [p.box('GlassD', x-22.06, x+22.06, y-15.06, y+15.06, z, z+1.7) for z in (3.4, 7.4, 11.4)]
    def ring(m, prof, n=8, o=pi/8, sm=False): p.add(m, [(x+r*cos(o+i/n*2*pi), y+r*sin(o+i/n*2*pi), z) for r, z in prof for i in range(n)], [[j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i] for j in range(len(prof)-1) for i in range(n)], sm)
    ring('Concrete', [(6.8, 14), (5.6, 40), (5.3, 72)]); ring('T1Glass', [(5.3, 72), (8.9, 80), (8.9, 80.6)]); ring('RoofWhite', [(8.9, 80.6), (10.2, 81), (10.2, 82.0), (8.6, 82.2)]); ring('T1Glass', [(8.6, 82.2), (10.2, 88)]); ring('RoofWhite', [(10.2, 88), (11.6, 88.4), (11.6, 89.4), (8.4, 89.6)]); ring('GlassD', [(8.4, 89.6), (9.6, 94.2)]); ring('RoofWhite', [(9.6, 94.2), (10.6, 94.4), (10.6, 95.2), (2.2, 96.2), (1.5, 97)]); p.lathe('RoofWhite', (x, y, 96.6), (0, 0, 1), [(0, 1.2), (.8, 2.), (2.2, 2.2), (3.4, 1.4), (3.8, .1)], 16)
    for i in range(8): a = pi/8+i/8*2*pi; p.beam('RoofWhite', (x+8.45*cos(a), y+8.45*sin(a), 89.6), (x+9.65*cos(a), y+9.65*sin(a), 94.2), .28); p.beam('RoofWhite', (x+5.3*cos(a), y+5.3*sin(a), 72), (x+10.2*cos(a), y+10.2*sin(a), 81), .4)
    p.lathe('LampRed', (x, y, 100.4), (0, 0, 1), [(0, .22), (.35, .2), (.5, .02)], 8)
    x, y = -9, -235; ring('Concrete', [(5.0, 0), (4.0, 20), (3.7, 48)], 20, 0, True); [p.pipe('RoofWhite', [(x+r*cos(a), y+r*sin(a), z) for r, z in ((5.2, 0), (4.3, 22), (4.4, 46), (7.6, 57))], .32, 5) for a in np.arange(10)/10*2*pi]; ring('T1Glass', [(3.9, 48), (7.2, 57)], 20, 0, True); ring('RoofWhite', [(7.2, 57), (8.2, 57.3), (8.2, 58.2), (6.8, 58.4)], 20, 0); ring('GlassD', [(6.8, 58.4), (8.1, 63.)], 20, 0, True); ring('RoofWhite', [(8.1, 63.), (9.0, 63.2), (9.0, 64), (1.4, 65.2)], 20, 0); p.lathe('RoofWhite', (x, y, 64.8), (0, 0, 1), [(0, .9), (.6, 1.5), (1.8, 1.6), (2.8, .9), (3.1, .1)], 14); p.lathe('LampRed', (x, y, 68.), (0, 0, 1), [(0, .2), (.3, .18), (.45, .02)], 8)

# ── 제1여객터미널과 탑승동: 청록 유리 지붕의 활 모양 건물
def arc(cx, cy, R, a0, a1, n): return [(cx+R*sin(a), cy+R*cos(a)) for a in np.linspace(a0, a1, n)]
def t1(p):
    cx, cy = -9, -3045; a1, a2 = .765, 1.0; n = 30
    pier(p, [(cx+525*sin(a), cy+525*cos(a), 28) for a in np.linspace(-a2, a2, 34)], 5.8, 17., 5.2, 'T1Roof', 'T1Glass', 2.6, 18., 1, skyl=False)
    # 가운데 홀: 앞은 유리벽, 지붕은 물결치며 높아진다
    A = np.linspace(-a1, a1, n*2+1); f = arc(cx, cy, 398, -a1, a1, 40); facade(p, f, 9.2, 27, 'T1Glass', 'Frame', 5., 4.2, .2, .14, heavy=5); facade(p, f, 0, 8, 'GlassD', 'Frame', 5., 4., .16, .12); G, ug = [], []
    for i, a in enumerate(A):
        r = np.linspace(380, 508, 11); w = 1.5*abs(sin(a*20)); h = lambda t: 26.5+7.5*sin(pi*min(1, t*.62+.30))**1.1*(1-.25*(a/a1)**2)+w*sin(pi*t)-9*max(0, t-.72)**1.1; G.append([(cx+q*sin(a), cy+q*cos(a), h(k/10)) for k, q in enumerate(r)]); ug.append([(a*440, q) for q in r])
    p.grid('Silver', G, True, uv=ug, flip=False); p.grid('Slat', [[A3(r[0])-(0, 0, .8), A3(r[4])-(0, 0, 3.)] for r in G], False, flip=True); p.grid('RoofWhite', [[A3(r[0]), A3(r[0])-(0, 0, .8)] for r in G], False, flip=True)
    for r in G[::4]: p.pipe('RoofWhite', [A3(q)+(0, 0, .15) for q in r], .28, 4)
    for s in (0, -1): [p.add('T1Glass', G[s]+[(*G[s][-1][:2], 0), (*G[s][0][:2], 0)], [list(range(13))[::e]]) for e in (1, -1)]      # 같은 점을 쓰는 앞뒤 두 면은 블렌더가 하나로 합치므로 따로 넣는다
    for s in (1, -1): b = (cx+s*182, -2528); e = (cx+s*283, -2215); d = unit((e[0]-b[0], e[1]-b[1], 0)); pier(p, [(b[0], b[1], 24), (b[0]+(e[0]-b[0])*.55, b[1]+(e[1]-b[1])*.55, 23), (b[0]+(e[0]-b[0])*.9, b[1]+(e[1]-b[1])*.9, 27), (e[0], e[1], 33), (e[0]+d[0]*16, e[1]+d[1]*16, 31), (e[0]+d[0]*30, e[1]+d[1]*30, 18), (e[0]+d[0]*36, e[1]+d[1]*36, 6)], 5.8, 16, 4.6, 'T1Roof', 'T1Glass', 2.4, 9., 2, skyl=False)
    # 고가도로와 앞마당의 교통센터
    q = arc(cx, cy, 384, -.95, .95, 40); q2 = arc(cx, cy, 356, -.95, .95, 40); p.grid('Concrete', [[(*a, 9), (*b, 9)] for a, b in zip(q, q2)], False, flip=True); p.grid('Concrete', [[(*a, 7.4), (*b, 7.4)] for a, b in zip(q, q2)], False); p.grid('Concrete', [[(*b, 7.4), (*b, 10)] for b in q2], False); [p.lathe('Concrete', (*(A3(a)*.5+A3(b)*.5), 0), (0, 0, 1), [(0, 1.2), (5, 1.2), (7.4, 2.4)], 10) for a, b in zip(q[1::3], q2[1::3])]
    with p.at(cx, -2838, 0, pi/2): shell(p, 82, 74, 33, 'Silver', 9, 'T1Glass')
    for s in (1, -1):
        with p.at(cx+s*160, -2852, 0, -s*.03): shell(p, 112, 16, 13, 'Silver', 14, 'T1Glass')
def concourse(p):
    y = -1681; pier(p, [(-460, y, 9), (-455, y, 18), (-440, y, 22), (0, y, 22), (455, y, 22), (470, y, 18), (475, y, 9)], 5.8, 15.2, 4.6, 'T1Roof', 'T1Glass', 2.4, 15., 1); p.slab('T1Glass', [(-85, y-43), (100, y-43), (100, y+43), (-85, y+43)], 5.8, 19); base(p, [(-85, y+43), (100, y+43)][::-1], 5.8); base(p, [(-85, y-43), (100, y-43)], 5.8); shell_roof = [[(x, y+v*46, 19+5.5*(1-v*v)) for v in np.linspace(-1, 1, 11)] for x in np.linspace(-88, 103, 14)]; p.grid('T1Roof', shell_roof, True, uv=[[(q[0], q[1]) for q in r] for r in shell_roof]); [p.pipe('RoofWhite', [A3(q)+(0, 0, .12) for q in r], .2, 4) for r in shell_roof]; [p.add('T1Glass', shell_roof[i], [list(range(11))[::e]]) for i in (0, -1) for e in (1, -1)]

# ── 주기장. [이름, 기종, 코끝 x, y, 기수 방향(도, x축에서 반시계), 탑승교를 다는 벽 위의 점(없으면 None), 움직이는 비행기의 자리인지]
def stands():
    S = []; add = lambda n, k, x, y, a, w=None, live=0: S.append(dict(n=n, k=k, x=round(float(x), 2), y=round(float(y), 2), a=round(float(a) % 360, 2), w=None if w is None else [round(float(v), 2) for v in w], live=live))
    for i, (x, k) in enumerate([(-212, 'narrow'), (-142, 'wide'), (-66, 'wide'), (62, 'quad'), (142, 'wide'), (212, 'narrow')]): add(f'S{i}', k, x, -211 if k != 'narrow' else -213, 90, (x-(13 if k == 'narrow' else 22), -196+abs(x)*.0-(-2 if abs(x) < 130 else 0)), 1)
    def face(P, ts, ks, tag, side, gap=17, live=0):
        """벽 P를 따라 ts[m] 자리에 코를 벽으로 향해 세운다. side: 벽을 따라갈 때 비행기가 있는 쪽(1 오른쪽)"""
        P = np.asarray(P, float); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        for i, (t, k) in enumerate(zip(ts, ks)):
            c = A3([np.interp(t, L, P[:, j]) for j in (0, 1)]); e = A3([np.interp(t+2, L, P[:, j])-np.interp(t-2, L, P[:, j]) for j in (0, 1)]); e /= hypot(*e); nrm = A3((e[1], -e[0]))*side; nose = c+nrm*gap; h = atan2(-nrm[1], -nrm[0]); left = A3((-sin(h), cos(h))); add(f'{tag}{i}', k, *nose, h*180/pi, c+left*(20 if k != 'narrow' else 12), live)
    inner = [(318, -262), (332, -309), (346.5, -358), (360, -406), (370, -450)]
    for s in (1, -1):
        m = lambda P: [(s*x, y) for x, y in P]; t = 'E' if s > 0 else 'W'
        face(m(inner), [44, 112, 176], ['wide', 'narrow', 'narrow'], t+'i', s, live=1); S[-3]['live'] = 0; face(m([(352, -120), (349, -218), (359, -262), (373, -306), (387, -356), (400, -404), (409, -448)]), [28, 98, 168, 236, 300], ['wide', 'narrow', 'wide', 'wide', 'narrow'], t+'o', -s)
        face(m([(361, 0), (362, 100), (371, 216), (375, 300), (382, 385), (384, 430)]), [40, 108, 176, 252, 330], ['wide', 'wide', 'quad', 'wide', 'wide'], t+'n', -s)
    for i, x in enumerate(np.arange(-420, 460, 66.)):
        if not -95 < x < 110: add(f'Cn{i}', ['wide', 'narrow', 'wide'][i % 3], x, -1681+22+20, 270, (x+21, -1681+24)); add(f'Cs{i}', ['narrow', 'wide', 'wide'][i % 3], x, -1681-22-20, 90, (x-21, -1681-24))
    cx = -9
    for s in (1, -1):
        b, e = A3((cx+s*182, -2528)), A3((cx+s*283, -2215)); d = unit(e-b); n = A3((d[1], -d[0]))
        for q in (1, -1):
            for i, t in enumerate((62, 132, 204, 275)):
                if t < 90 and q*s < 0: continue
                c = b+d*t+n*q*25; nose = c+n*q*19; h = atan2(-(n*q)[1], -(n*q)[0]); lf = A3((-sin(h), cos(h))); add(f'T{s}{q}{i}', ['narrow', 'wide', 'narrow', 'wide'][i], *nose, h*180/pi, c+lf*20)
        for i, a in enumerate((.60, .74, .88)): r = 553; c = A3((cx+s*r*sin(a), -3045+r*cos(a))); n_ = A3((s*sin(a), cos(a))); h = atan2(-n_[1], -n_[0]); lf = A3((-sin(h), cos(h))); add(f'T{s}a{i}', ['wide', 'narrow', 'wide'][i], *(c+n_*20), h*180/pi, c+lf*20)
    # 먼 계류장: 탑승교 없이 세운 비행기
    for i, x in enumerate((-560, -490, -420, 120, 200, 280, 360, 440, 510)): add(f'R{i}', ['narrow', 'wide', 'narrow', 'narrow', 'wide', 'wide', 'narrow', 'wide', 'narrow'][i], x, -920, 90)
    for i, x in enumerate((-520, -430, -340, -250, 150, 250, 350, 450)): add(f'Q{i}', ['wide', 'quad', 'wide', 'narrow', 'wide', 'narrow', 'wide', 'wide'][i], x, -1185, 90)
    for i, x in enumerate((1880, 1990, 2100, 2210, 2430, 2540)): add(f'K{i}', 'cargo' if i % 3 else 'wide', x, -985, 270)
    for i, x in enumerate((1900, 2030, 2160, 2380, 2560, 2690)): add(f'L{i}', 'cargo' if i % 2 else 'wide', x, -1665, 90)
    for i, y in enumerate((900, 990, 1140, 1240, 1330)): add(f'H{i}', ['wide', 'narrow', 'wide', 'quad', 'narrow'][i], 395, y, 180)
    for i, y in enumerate((1080, 1190, 1300)): add(f'G{i}', ['narrow', 'wide', 'cargo'][i], -400, y, 0)
    return S
def door(s, i):
    """주기한 비행기의 왼쪽 i번째 문의 자리와 바닥 높이"""
    p = SPEC[s['k']]; a = radians(s['a']); f, l = A3((cos(a), sin(a))), A3((-sin(a), cos(a))); d = p['doors'][i]; c = A3((s['x'], s['y']))-f*d+l*p['D'][0]*.98; return c, f, l, p['zc']+p['door_z']-.43
def bridge(p, s, i, W, q=None, q2=None, lite=False):
    """탑승교 하나. p: 건물에 붙은 고정 통로와 둥근 축, q: 축을 따라 도는 통로, q2: 그 안에서 들고 나는 통로와 머리"""
    c, f, l, zd = door(s, i); W = A3(W); R = W-f*7.5; D = c+l*1.1; zr = max(4.6, zd+.8)     # W 벽, R 둥근 축, D 문 앞
    def tunnel(P, a, b, za, zb, w, h, glass=True):
        d = unit((*(b-a), zb-za)); s_ = unit((d[1], -d[0], 0)); u = np.cross(s_, d); O, E = A3((*a, za)), A3((*b, zb)); V = [q_+s_*x*w/2+u*y for q_ in (O, E) for x, y in ((-1, 0), (1, 0), (1, h), (-1, h))]; P.add('BridgeWhite', V, [[0, 4, 5, 1], [2, 6, 7, 3], [0, 1, 2, 3], [7, 6, 5, 4]]); L = np.linalg.norm(E-O); n = max(2, round(L/3.))
        for x in (-1, 1):
            g = [O+s_*x*w/2+u*y+d*t*L for t in (0, 1) for y in (0, h)]; P.add('GlassD', g, [[0, 2, 3, 1] if x > 0 else [1, 3, 2, 0]]); [P.beam('BridgeWhite', O+s_*x*(w/2+.03)+u*y+d*.0, E+s_*x*(w/2+.03)+u*y, .12, .5, False) for y in (.25, h-.25)]
            for k in range(0 if lite else n+1): t = O+d*L*k/n+s_*x*(w/2+.04); P.beam('BridgeWhite', t, t+u*h, .16, .10); k < n and P.beam('BridgeWhite', t+u*(.5 if k % 2 else h-.5), t+d*L/n+u*(h-.5 if k % 2 else .5), .08, .08, False)
        return d, s_, u
    tunnel(p, W+f*.3, R, 8.0, zr, 2.6, 2.7); p.lathe('BridgeWhite', (*R, 0), (0, 0, 1), [(0, .75), (zr-.6, .75), (zr-.3, 1.9)], 12); p.lathe('BridgeWhite', (*R, zr-.3), (0, 0, 1), [(0, 2.2), (3.4, 2.2), (3.6, 1.9), (3.7, .2)], 18)
    m = R+(D-R)*.56; q = q or p; Q = q2 or q; d, sd, u = tunnel(q, R+unit(D-R)*1.6, m, zr, zr+(zd-zr)*.56, 2.9, 2.75); tunnel(Q, m-unit(D-R)*(7. if q2 else 2.5), D+unit(R-D)*2.6, zr+(zd-zr)*(.56-7/np.linalg.norm(D-R) if q2 else .5), zd, 2.5, 2.5)
    # 문 앞의 머리: 둥근 방과 주름 덮개
    h2 = D+unit(R-D)*2.2; Q.lathe('Accordion', (*h2, zd-.2), (0, 0, 1), [(0, 1.9), (2.8, 1.9)], 16); Q.lathe('BridgeWhite', (*h2, zd+2.6), (0, 0, 1), [(0, 2.05), (.25, 2.0), (.35, .1)], 16); Q.lathe('BridgeWhite', (*h2, zd-.45), (0, 0, 1), [(0, .2), (.02, 1.95), (.3, 1.95)], 16)
    a = A3((*(D-l*.95), zd-.1)); b = A3((*(h2+l*.2), zd-.1)); F_ = A3((*f, 0)); n = 7
    for k in range(n):
        t = k/(n-1); c0 = b+(a-b)*(.35+.65*t); g = 1.55+.12*(k % 2); H = 2.75+.12*(k % 2); V = [c0+F_*g, c0-F_*g, c0-F_*g+(0, 0, H), c0+F_*g+(0, 0, H)]
        if k: Q.add('Accordion', prev+V, [[i_, (i_+1) % 4, (i_+1) % 4+4, i_+4] for i_ in range(4)]); Q.add('Accordion', prev+V, [[i_, i_+4, (i_+1) % 4+4, (i_+1) % 4] for i_ in range(4)])
        prev = V
    Q.quad('BridgeWhite', a+F_*1.9+(0, 0, -.1), a-F_*1.9+(0, 0, -.1), b-F_*1.9+(0, 0, -.1), b+F_*1.9+(0, 0, -.1)); Q.quad('BridgeWhite', b+F_*1.9+(0, 0, -.08), b-F_*1.9+(0, 0, -.08), a-F_*1.9+(0, 0, -.08), a+F_*1.9+(0, 0, -.08)); w = m+(D-m)*.35; zw = zr+(zd-zr)*.7
    for s_ in (1, -1): Q.beam('BridgeWhite', (*(w+sd[:2]*s_*1.5), .9), (*(w+sd[:2]*s_*1.5), zw+.1), .32); Q.tube('Rubber', (*(w+sd[:2]*s_*1.2), .55), (*(w+sd[:2]*s_*1.8), .55), .55, 14)
    Q.beam('BridgeWhite', (*(w-sd[:2]*1.9), .95), (*(w+sd[:2]*1.9), .95), .4, .4); Q.box('Yellow', w[0]-.35, w[0]+.35, w[1]-.35, w[1]+.35, 1.2, 1.9); st = w+sd[:2]*1.9; e = st-d[:2]*4.2; Q.beam('Steel', (*st, zw), (*e, .3), .8, .12); [Q.beam('Yellow', (*(st+sd[:2]*x), zw+1.), (*(e+sd[:2]*x), 1.3), .05, .05, False) for x in (.42, -.42)]
    Q.lathe('LampWhite', (*(D-l*.2+f*2.0), zd+2.3), (*-l, -.5), [(0, .10), (.06, .12), (.1, .02)], 8)
    return [round(float(v), 2) for v in R], round(float(atan2(*(D-R)[::-1])), 4)
