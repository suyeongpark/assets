"""다리들. 자리와 폭은 지도와 서울시설공단의 수치, 모양은 사진을 보고 줄여 그렸다."""
import numpy as np
from math import pi, sin, cos
from kit import part
from shape import *
from canyon import W, w1, sweep, gname, yaw, rg
dk = lambda s, t: float(deck(s, t))
def across(g, m, s0, s1, prof, smooth=False, wall=False, flip=False):
    """물길을 가로지르는 띠: (t, z) 점들을 s0에서 s1까지"""
    ss = np.linspace(s0, s1, max(2, int((s1-s0)/3)+1)); sweep(g, m, ss, prof[::-1] if flip else prof, smooth, wall)
def face(g, m, s, low, up, out):
    """다리 옆면: 아래 선 low(t), 위 선 up(t) 사이. out은 바깥 방향(+1 하류)"""
    P = np.stack([W(np.full(len(low), s), [t for t, _ in q], [z for _, z in q]) for q in (low, up)], 1); U = np.stack([np.array(q, float) for q in (low, up)], 1); P, U = (P, U) if out > 0 else (P[::-1], U[::-1]); part(g, m).grid(P, U)
def parapet(g, m, s, t0, t1, out, step=2., h=1.12, bud=True, z0=lambda s, t: dk(s, t)):
    """돌난간: 기둥(연봉), 돌란대, 작은 동자기둥, 아랫돌"""
    n = max(1, round((t1-t0)/step)); T = np.linspace(t0, t1, n+1); p, q = part(g, m), part(g, m, True); a = yaw(s)
    for t, u in zip(T[:-1], T[1:]):
        k = (t+u)/2; f = lambda x, z: w1(s, x, z0(s, x)+z); p.beam(f(t, .13), f(u, .13), .30, .26); p.beam(f(t, h-.30), f(u, h-.30), .20, .17, sides=8 if bud else 4)
        for x in ((k,) if bud else (t+(u-t)*.3, t+(u-t)*.7)): c = f(x, 0); p.slab((c[0], c[1], c[2]+.45), (.16, .34, .40), a, .04); p.slab((c[0], c[1], c[2]+.70), (.20, .50, .10), a, .03) if bud else None
    for t in T:
        c = w1(s, t, z0(s, t)); p.slab((c[0], c[1], c[2]+.45), (.32, .32, 1.0), a, .03)
        if bud: q.lathe([(.001, .95), (.13, .95), (.17, 1.0), (.10, 1.05), (.15, 1.12), (.17, 1.20), (.13, 1.30), (.05, 1.37), (.001, 1.39)], 10, c)
def slab(g, name, s0, s1, th, m='Concrete', edge='Granite', lift=.32):
    """평평한 상판과 옆면"""
    ss = np.linspace(s0, s1, max(2, int((s1-s0)/3)+1)); hn, hs = at(HN, ss), at(HS, ss); f = [deck(s0, x) for x in (0, 1)]; T = np.linspace(-1, 1, 9)
    prof = lambda z: [(np.where(k < 0, hs, hn)*k, z(k)) for k in T]
    top = [(np.where(k < 0, hs, hn)*k, deck(s0, k*float(at(HN, s0)))-.02) for k in T]; bot = [(x, z-th) for x, z in top]; sweep(g, 'Asphalt', ss, top); sweep(g, m, ss, bot[::-1])
    for s, o in ((s0, -1), (s1, 1)):
        H = [np.interp(s, ss, x) for x, _ in top]; zt = [float(z) for _, z in top]; face(g, edge, s, [(x, z-th) for x, z in zip(H, zt)], [(x, z+.02) for x, z in zip(H, zt)], o)
        e = s-o*.55; part(g, edge).add([w1(q, x, z+.03) for q in (min(s, e), max(s, e)) for x, z in zip(H, zt)], [[j, 9+j, 9+j+1, j+1] for j in range(8)], open=True)
def mojeon():
    """모전교: 옹벽에서 옹벽까지 걸친 낮은 돌 아치와 흰 돌난간"""
    s0, s1 = BR['mojeon']; g = 'Mojeon'; A = np.linspace(pi, 0, 33); arc = [(11.78*cos(a), -3.05+2.32*sin(a)**.9) for a in A]; across(g, 'Ashlar', s0, s1, arc, False, False, True)
    for sd in (1, -1): across(g, 'Granite', s0, s1, [(sd*11.7, -3.05), (sd*11.45, -3.05), (sd*11.45, -3.32), (sd*11.7, -3.32)][::-sd])
    for s, o in ((s0, -1), (s1, 1)):
        up = [(t, dk(s, t)-.02) for t, _ in arc]; face(g, 'Granite', s, arc, up, o); p = part(g, 'White'); n = 31; B = np.linspace(pi, 0, n+1)
        for i in range(n):      # 홍예돌
            a, b = B[i]+.006, B[i+1]-.006; a, b = max(a, b), min(a, b); f = lambda q, k, d: w1(s+o*d, (11.78+k)*cos(q), -3.05+(2.32+k*.85)*max(0, sin(q))**.9); q = [f(x, k, d) for d in (0, .07) for x, k in ((a, 0), (b, 0), (b, .52), (a, .52))]; p.add(q, [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
        T = np.linspace(-11.8, 11.8, 13)
        for t, u in zip(T[:-1], T[1:]): p.beam(w1(s+o*.05, t, dk(s, t)-.10), w1(s+o*.05, u, dk(s, u)-.10), .34, .24)
        parapet(g, 'White', s-o*.18, -11.75, 11.75, o, 1.96)
    ss = np.linspace(s0, s1, 11); T = np.linspace(-11.8, 11.8, 13); sweep(g, 'Asphalt', ss, [(t, dk(50, t)-.02) for t in T])
def relief(p, s, t, z, w, h, kind, k):
    """새로 그린 부조: 구름 소용돌이, 덩굴, 서 있는 사람 모양. 광통교 신장석의 도안을 옮긴 것이 아니다"""
    P = lambda u, v, d=.0: w1(s+u, t-d, z+v)
    if kind == 0:
        for x, y, r, f in ((-.32*w, .15*h, .20*h, 1), (.05*w, -.12*h, .24*h, -1), (.36*w, .14*h, .18*h, 1)):
            q = [P(x+f*r*(1-i/15)*cos(i*.62), y+r*(1-i/15)*sin(i*.62), .03) for i in range(14)]; p.tube(q, [.045*(1-i/20) for i in range(14)], 5)
        p.tube([P(-.46*w+.92*w*i/12, -.36*h+.05*h*sin(i*1.1), .02) for i in range(13)], .03, 5)
    elif kind == 1:
        p.tube([P(-.45*w+.9*w*i/16, .16*h*sin(i*.8), .03) for i in range(17)], .035, 5)
        for i in range(7): x = -.38*w+.76*w*i/6; y = .16*h*sin((x/w+.45)/.9*16*.8); p.ball(P(x, y+(.2*h if i % 2 else -.2*h), .0), .11*h, 8, 5, (1, .5, .8))
    else:
        p.ball(P(0, .33*h, 0), .085*h, 10, 6, (1, .7, 1)); p.tube([P(0, .25*h, 0), P(0, .05*h, .02), P(0, -.22*h, .02), P(0, -.42*h, 0)], [.07*h, .13*h, .16*h, .20*h], 8)
        for f in (1, -1): p.tube([P(f*.09*h, .19*h, .02), P(f*.17*h, .02*h, .04), P(f*.02*h, .02*h, .09)], [.05*h, .06*h, .04*h], 6); p.tube([P(f*.17*h, .02*h, 0), P(f*.26*h, -.12*h, 0), P(f*.22*h, -.34*h, 0)], [.05*h, .04*h, .015*h], 5)
        p.tube([P(.24*h*cos(a), .33*h+.2*h*sin(a), -.02) for a in np.linspace(0, 2*pi, 17)[:-1]], .02*h, 4, close=True)
def gwangtong():
    """광통교: 북쪽은 옛 돌다리(돌기둥 두 줄, 멍에돌, 난간), 남쪽은 물 위에 새로 이은 칸"""
    s0, s1 = BR['gwangtong']; g = 'Gwangtong'; p = part(g, 'Old'); T = np.linspace(-13.5, 13.5, 19); S = np.linspace(s0, s1, 6); sweep(g, 'OldSlab', S, [(t, dk(210, t)-.01) for t in T])
    fl = float(at(PATH, 212)); zb = lambda t: dk(210, t)-.62      # 바닥돌 아래
    sweep(g, 'Old', S, [(t, zb(t)) for t in T][::-1])
    for s, o in ((s0, -1), (s1, 1)):
        face(g, 'Old', s, [(t, zb(t)) for t in T], [(t, dk(s, t)+.0) for t in T], o)
        for t, u in zip(T[:-1], T[1:]): p.beam(w1(s+o*.06, t, dk(s, t)-.13), w1(s+o*.06, u, dk(s, u)-.13), .36, .26)
        parapet(g, 'Old', s-o*.16, -13.3, 13.3, o, 1.9)
    for t in (3.9, 8.1):      # 돌기둥과 멍에돌
        for i, s in enumerate(np.linspace(s0+.55, s1-.55, 8)): c = w1(s, t+rg.normal()*.03, fl); h = zb(t)-.62-fl; a = yaw(s); p.slab((c[0], c[1], c[2]+h*.27), (.66, .62, h*.54+.1), a+rg.normal()*.02, .05); p.slab((c[0], c[1], c[2]+h*.77), (.60, .58, h*.46), a+rg.normal()*.02, .05); p.slab((c[0], c[1], c[2]+.06), (.95, .9, .16), a, .04)
        ss = np.linspace(s0-.28, s1+.28, 5); [p.beam(w1(x, t, zb(t)-.31), w1(y, t, zb(t)-.31), .72, .62) for x, y in zip(ss[:-1], ss[1:])]
    for t0, t1, m in ((12.0, 13.6, 'Old'), (-1.75, -.10, 'Ashlar'), (-13.6, -12.05, 'Ashlar')):      # 받침벽
        ss = np.linspace(s0+.02, s1-.02, 5); z0 = fl-1.4; sweep(g, m, ss, [(t0, z0), (t0, zb(t0)), ][::-1], wall=True); sweep(g, m, ss, [(t1, z0), (t1, zb(t1))][::1], wall=True) if False else None
        sweep(g, m, ss, [(t1, zb(t1)), (t1, z0)][::1], wall=True)
        for s, o in ((s0+.02, -1), (s1-.02, 1)): face(g, m, s, [(t0, z0), (t1, z0)], [(t0, zb(t0)), (t1, zb(t1))], o)
    r = part(g, 'Old', True)
    for i, (k, w) in enumerate(((0, 1.7), (2, 1.0), (1, 1.7), (2, 1.0), (0, 1.7), (2, 1.0), (1, 1.7), (2, 1.0), (0, 1.4))): s = s0+.95+[0, 1.5, 3.0, 4.5, 6.0, 7.5, 9.0, 10.5, 12.0][i]; relief(r, s, 11.98, fl+1.35+(.35 if k < 2 else .1), w*.8, 1.15 if k < 2 else 1.9, k, i)
def foot():
    """광통교 아래쪽의 낮은 나무다리"""
    s0, s1 = BR['foot']; s = (s0+s1)/2; g = 'Foot'; a, b = float(at(ES, s))-.2, float(at(EN, s))+.2; T = np.linspace(a, b, 34); z0 = float(at(PATH, s)); z = lambda t: z0+.06+.62*sin(pi*(t-a)/(b-a)); w, m = part(g, 'Wood'), part(g, 'Metal')
    for t, u in zip(T[:-1], T[1:]): k = (t+u)/2; w.beam(w1(s0+.08, k, z(k)), w1(s1-.08, k, z(k)), (u-t)*.93, .06)
    for q in (s0+.12, s1-.12):
        for t, u in zip(T[:-1], T[1:]): m.beam(w1(q, t, z(t)-.17), w1(q, u, z(u)-.17), .10, .26)
        for t in T[::3]: m.beam(w1(q, t, z(t)-.1), w1(q, t, z(t)+1.05), .05)
        for h, d in ((1.05, .06), (.72, .022), (.42, .022)): m.line([w1(q, t, z(t)+h) for t in T[::3]], d)
def gwanggyo():
    """광교: 넓은 찻길 다리. 네모 기둥 두 줄과 주황 불빛, 옆면은 얕게 휜 보"""
    s0, s1 = BR['gwanggyo']; g = 'Gwanggyo'; slab(g, g, s0, s1, 1.0); c = part(g, 'Granite'); k = part(g, 'Concrete')
    for sd in (1, -1):
        for s in np.linspace(s0+1.1, s1-1.1, 8): t = sd*7.6; z = float(at(PATH, s)); q = w1(s, t, z); c.slab((q[0], q[1], (z-1.7)/2-.1), (.95, .95, -1.7-z+.2), yaw(s), .06)
        ss = np.linspace(s0+.2, s1-.2, 16); [k.beam(w1(x, sd*7.6, -1.42), w1(y, sd*7.6, -1.42), 1.1, .86) for x, y in zip(ss[:-1], ss[1:])]
    for s in np.arange(s0+3, s1-1, 3.2): k.beam(w1(s, -7.6, -1.22), w1(s, 7.6, -1.22), .5, .5); [part(g, 'Warm').box(w1(s+1.6, t, -1.05), (.9, .22, .05), yaw(s)) for t in (-9.6, 0, 9.4)]
    for s, o in ((s0, -1), (s1, 1)):
        T = np.linspace(-12.3, 12.3, 25); lo = [(t, -1.02-.55*(abs(t)/12.3)**2.2) for t in T]; q = s+o*.05; face(g, 'White', q, lo, [(t, .10) for t in T], o); across(g, 'White', min(q, q-o*.35), max(q, q-o*.35), [(t, z) for t, z in lo], flip=True); across(g, 'White', min(q, q-o*.35), max(q, q-o*.35), [(t, .10) for t in T])
        n = 7; T = np.linspace(-12.2, 12.2, n)
        for t in T: x = w1(s-o*.15, t, 0); part(g, 'White').slab((x[0], x[1], .68), (.42, .42, 1.2), yaw(s), .04); part(g, 'Globe', True).ball((x[0], x[1], 1.45), .16, 16, 10); part(g, 'Rail').lathe([(.10, 1.27), (.10, 1.33), (.05, 1.33)], 12, x)
        for t, u in zip(T[:-1], T[1:]):
            for h, d in ((1.05, .08), (.35, .05), (.60, .03), (.82, .03)): part(g, 'Rail').beam(w1(s-o*.15, t, h), w1(s-o*.15, u, h), d)
def jangtong():
    """장통교: 걸어서 건너는 좁은 다리. 돌기둥 두 줄 위에 얇은 상판"""
    s0, s1 = BR['jangtong']; g = 'Jangtong'; ss = np.linspace(s0, s1, 5); slab(g, g, s0, s1, .55, 'Granite'); sweep(g, 'Pave', ss, [(-at(HS, ss), -.003), (at(HN, ss), -.003)]); c = part(g, 'Granite')
    for sd in (1, -1):
        t = sd*6.05
        for s in np.linspace(s0+.8, s1-.8, 5): z = float(at(PATH, s)); q = w1(s, t, 0); c.slab((q[0], q[1], (z-1.0)/2), (.62, .62, -1.0-z), yaw(s), .05); c.slab((q[0], q[1], z+.1), (.9, .9, .3), yaw(s), .05)
        c.beam(w1(s0+.1, t, -.80), w1(s1-.1, t, -.80), .7, .46)
    for s, o in ((s0, -1), (s1, 1)): parapet(g, 'White', s-o*.18, -11.2, 11.2, o, 1.6, 1.05, False, lambda s, t: 0.)
    for s in np.linspace(s0+1.5, s1-1.5, 4): part(g, 'Warm').box(w1(s, 0, -.60), (.7, .2, .05), yaw(s))
def samil():
    """삼일교: 넓은 콘크리트 판 다리. 접은 금속판을 줄지은 난간이 특징이다"""
    s0, s1 = BR['samil']; g = 'Samil'; slab(g, g, s0, s1, .95); k = part(g, 'Concrete')
    for sd in (1, -1):
        ss = np.linspace(s0+.4, s1-.4, 13); [k.beam(w1(x, sd*6.9, -1.3), w1(y, sd*6.9, -1.3), .9, .8) for x, y in zip(ss[:-1], ss[1:])]
        for s in np.linspace(s0+1.6, s1-1.6, 7): z = float(at(PATH, s)); part(g, 'Concrete', True).lathe([(.42, z-.1), (.42, -1.6), (.62, -1.35)], 14, w1(s, sd*6.9))
    for s in np.arange(s0+3, s1, 4.): [part(g, 'Cool').box(w1(s, t, -1.0), (1.2, .16, .05), yaw(s)) for t in (-8.6, 0, 8.6)]
    for s, o in ((s0, -1), (s1, 1)):
        m = part(g, 'Steel'); n = 38; T = np.linspace(-11.1, 11.1, n+1); face(g, 'White', s+o*.06, [(-11.2, -1.1), (11.2, -1.1)], [(-11.2, .16), (11.2, .16)], o)
        for i in range(n):
            t, u = T[i], T[i+1]; h = 1.12+.55*max(0, cos(T[i]/11.1*pi*1.5))**2; e = o*(.22 if i % 2 else -.02); f = o*(-.02 if i % 2 else .22); q = [(t+.07, .1, 0), (u-.07, .1, 0), (u-.07, h, f), (t+.07, h, e)]; V = [w1(s-o*.2+d+k, x, z) for k in (0, .035) for x, z, d in q]; m.add(V, [[2, 1, 0], [3, 2, 0], [4, 5, 6], [4, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], open=True)      # 비틀린 판이라 앞뒤를 같은 대각선으로 나눈다
        m.beam(w1(s-o*.45, -11.1, 1.05), w1(s-o*.45, 11.1, 1.05), .07)
def far():
    """아래쪽 다리들: 상판과 기둥, 알아볼 만한 윗모양만"""
    g = 'Far'; W2, S2 = part(g, 'White'), part(g, 'Steel')
    for k, (a, b) in FAR.items():
        slab(g, k, a, b, .8)
        for s, o in ((a, -1), (b, 1)): e = float(at(HN, s)); parapet(g, 'White', s-o*.2, -e+.4, e-.4, o, 3.0, 1.05, False, lambda s, t: 0.)
        for sd in (1, -1):
            for s in np.linspace(a+1, b-1, max(2, int((b-a)/6))): z = float(at(PATH, s)); q = w1(s, sd*5.6); part(g, 'Concrete').slab((q[0], q[1], (z-.7)/2), (.8, .8, -.7-z), yaw(s), .05)
        m = (a+b)/2; e = float(at(HN, m))
        if k == 'narae':      # 날개를 편 듯한 두 아치
            for o in (1, -1): P = [w1(m+o*(3.6+4.2*sin(x)), e*cos(x), 7.2*sin(x)) for x in np.linspace(0, pi, 15)]; part(g, 'White', True).tube(P, .22, 8); [S2.beam(P[i], w1(m+o*3.6, e*cos(np.linspace(0, pi, 15)[i]), .1), .05) for i in range(2, 13)]
        if k == 'majeon':     # 한쪽 기둥에서 뻗은 줄
            for o in (a+.6, b-.6): part(g, 'White').beam(w1(o, 0, 0), w1(o, 0, 9.5), .55, w1=.3); [S2.beam(w1(o, 0, 9.2), w1(o, t, .1), .05) for t in np.linspace(-e*.9, e*.9, 8)]
        if k == 'saebyeok':   # 천막 지붕
            for t in (-6, 0, 6): c = w1(m, t); part(g, 'White', True).lathe([(.05, 6.4), (.7, 5.2), (1.8, 4.2), (3.4, 3.6), (3.4, 3.63), (1.8, 4.23), (.7, 5.23), (.05, 6.43)], 12, c); S2.beam(c, w1(m, t, 6.4), .16)
        if k == 'beodeul':    # 버들잎처럼 휜 기둥
            for o in (a+.6, b-.6):
                for t in (-5, 5): W2.tube([w1(o, t+q*q*.05*(1 if t > 0 else -1), q) for q in np.linspace(0, 6, 7)], .12, 6)
        if k == 'ogansu':     # 다섯 물길문 모양
            for i in range(5): t = -7.2+3.6*i; q = [(t-1.35, -5.6), (t-1.35, -3.4)]+[(t-1.35*cos(x), -3.4+1.35*sin(x)) for x in np.linspace(.3, pi-.3, 6)]+[(t+1.35, -3.4), (t+1.35, -5.6)]; W2.line([w1(a-.4, x, z) for x, z in q], .5, .35)
def build():
    for f in (mojeon, gwangtong, foot, gwanggyo, jangtong, samil, far): f()
