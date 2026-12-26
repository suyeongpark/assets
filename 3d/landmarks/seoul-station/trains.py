"""열차 다섯 가지: 케이티엑스, 케이티엑스 산천, 아이티엑스 새마을, 무궁화호, 전동열차. 칸마다 한 벌씩 만들어 되풀이해 놓는다.
제자리 좌표: x가 앞, z=0이 레일 위. 회사의 무늬 글자는 넣지 않았다. 색은 정점에 적는다"""
import json, os
from kit import *
SEC = [(.86, 0), (.965, .035), (1, .10), (1, .20), (1, .28), (1, .34), (1, .44), (1, .55), (.995, .64), (.975, .72), (.93, .80), (.84, .87), (.68, .93), (.44, .975), (.20, .995), (0, 1)]
W_, GR, DG, BL, LB, RD, SL, YL, DK = (.80, .82, .83), (.40, .43, .46), (.16, .17, .185), (.030, .085, .34), (.10, .30, .62), (.56, .030, .035), (.55, .57, .58), (.80, .55, .05), (.035, .037, .042)
def body(p, X, w, zb, zt, col, glass=None, sec=SEC, cuts=()):
    """단면을 앞뒤로 민 몸. w, zb, zt: x의 함수(반너비, 밑, 위). col(x, y, z, j): 색. glass(x, y, z): 유리인 면. cuts: [(단면의 줄, x의 함수로 적은 높이)], 색이 갈리는 줄을 그 높이에 맞춰 경계가 계단지지 않게 한다"""
    def line(x):
        b, t = zb(x), zt(x); a, c = [0], [0]
        for i, h in cuts: a.append(sec[i][1]); c.append(min(max((h(x)-b)/(t-b), c[-1]+.02), 1-.012*(len(cuts)+1-len(a))))
        r = np.interp([q[1] for q in sec], a+[1], c+[1]); return [(float(np.interp(v, [q[1] for q in sec], [q[0] for q in sec])), float(v)) for v in r]
    full = lambda x: (lambda q: [(1, y, z) for y, z in q]+[(-1, y, z) for y, z in q[::-1][1:]])(line(x) if cuts else sec)
    m = 2*len(sec)-1; V = [[(x, s*w(x)*y, zb(x)+(zt(x)-zb(x))*z) for s, y, z in full(x)] for x in X]; F = {True: [], False: []}; C = []; b = p('TBody', True); g = p('TGlass', True); flat = [v for r in V for v in r]
    for i in range(len(X)-1):
        for j in range(m-1):
            q = [i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j]; c = np.mean([flat[k] for k in q], 0)      # X가 뒤에서 앞으로 커진다
            if glass and glass(*c): F[True].append(q)
            else: F[False].append(q); C.append(col(*c))
    b.add(flat, F[False], col=C); F[True] and g.add(flat, F[True])
    for i, e in ((0, 1), (-1, -1)): k = len(b.v); r = V[i]; b.add(r, [list(range(m))[::e]], col=DG)
def wheels(p, x, w=1.12):
    r = p('Iron')
    for s in (-1, 1):
        for d in (-1.3, 1.3): a = [(x+d+.45*cos(t), s*w-.06*s*k, .45+.45*sin(t)) for k in (0, 1) for t in np.arange(12)*pi/6]; p('Rail').add(a, [[i, (i+1) % 12, (i+1) % 12+12, i+12] if s < 0 else [i+12, (i+1) % 12+12, (i+1) % 12, i] for i in range(12)]+[list(range(12))[::(-1 if s > 0 else 1)]])
        r.span(x-1.75, x+1.75, s*(w+.02)-.08, s*(w+.02)+.08, .42, .72); [r.span(x+d-.2, x+d+.2, s*(w+.06)-.1, s*(w+.06)+.1, .3, .62) for d in (-1.3, 1.3)]
    r.span(x-.4, x+.4, -.95, .95, .5, .85)
def panto(p, x, z):
    k = p('Steel'); [k.beam((x+a, y, z), (x+a, y, z+.22), .08) for a in (-.6, .6) for y in (-.5, .5)]; [k.beam((x-.6, y, z+.22), (x+.9, y*.5, z+.62), .05) for y in (-.5, .5)]; [k.beam((x+.9, y*.5, z+.62), (x-.1, y*.7, 5.12), .04) for y in (-.5, .5)]; k.beam((x-.1, -.8, 5.14), (x-.1, .8, 5.14), .05); p('Wall').span(x-.9, x+.9, -.62, .62, z, z+.05)
def windows(p, xs, w, z0, z1, y, sy=(-1, 1), m='TWin', tilt=0.):
    for x in xs:
        for s in sy: v = [(x-w/2, s*(y+.012), z0), (x+w/2, s*(y+.012), z0), (x+w/2, s*(y+.012-tilt), z1), (x-w/2, s*(y+.012-tilt), z1)]; p(m).add(v, [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]]); 
def doors(p, xs, w, z0, z1, y, c):
    for x in xs:
        for s in (-1, 1): p('TBody').span(x-w/2, x+w/2, *sorted((s*(y-.02), s*(y+.022))), z0, z1, col=c); v = [(x-w*.22, s*(y+.03), z0+1.0), (x+w*.22, s*(y+.03), z0+1.0), (x+w*.22, s*(y+.03), z1-.18), (x-w*.22, s*(y+.03), z1-.18)]; p('TWin').add(v, [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]]); p('Steel').span(x-w/2, x+w/2, *sorted((s*y, s*(y+.10))), z0-.06, z0-.02)
def lights(p, x, y, z, r, n=(1, 0, 0)):
    for s in (-1, 1): p('TLight').ball((x, s*y, z), r, 10, 6, col=(1, 1, 1))
cons = lambda v: (lambda x: v)
def coach(p, L, c, h=3.55, w=1.45, zb=.72, win=(), wz=(1.95, 2.72), wy=None, dr=(), dc=BL, dz=(1.05, 3.02), bog=None, roof=None, tilt=0., band=None):
    X = np.linspace(-L/2, L/2, 5); body(p, X, cons(w), cons(zb), cons(h), c); y = w
    if band: [p('TBody').add([(-L/2+.3, s*(y+.006), band[0]), (L/2-.3, s*(y+.006), band[0]), (L/2-.3, s*(y+.006-tilt), band[1]), (-L/2+.3, s*(y+.006-tilt), band[1])], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]], col=band[2]) for s in (-1, 1)]
    win and windows(p, win[0], win[1], *wz, y, tilt=tilt); doors(p, dr, .92 if len(dr) < 3 else 1.3, *dz, y, dc); p('Rubber').span(-L/2-.62, -L/2, -.95, .95, .95, h-.35); p('Iron').span(-L/2+1, L/2-1, -1.12, 1.12, .35, zb+.05)
    [wheels(p, b) for b in (bog if bog is not None else (-L/2+2.6, L/2-2.6))]
    for i in range(roof or 0): x = -L/2+L*(i+.5)/roof; p('TBody').box((x, 0, h+.05), (L/roof*.55, 1.7, .22), col=SL)
def nose(L, x0, wmax, tp, bt, wd):
    """머리: x0부터 앞으로 갈수록 좁아지고 낮아진다. tp, bt, wd: [(0에서 1, 값)]"""
    f = lambda T, x: float(np.interp((x-x0)/(L/2-x0), *zip(*T))); sm = lambda T: (lambda x: T[0][1] if x <= x0 else .5*f(T, x)+.25*f(T, min(L/2, x+.18))+.25*f(T, x-.18)); return sm(wd), sm(bt), sm(tp)
def ktxP(p, L=22.5):
    x0 = L/2-7.2; T = [(0, 4.05), (.10, 4.02), (.25, 3.82), (.40, 3.42), (.56, 2.72), (.70, 2.30), (.85, 1.86), (.94, 1.42), (1, .98)]; B = [(0, .55), (.6, .50), (.9, .52), (1, .74)]; Wd = [(0, 1.45), (.3, 1.42), (.55, 1.30), (.75, 1.10), (.9, .78), (.97, .46), (1, .14)]; w, b, t = nose(L, x0, 1.45, T, B, Wd); X = np.r_[np.linspace(-L/2, x0, 9), np.linspace(x0, L/2, 34)[1:]]; u = lambda x: (x-x0)/(L/2-x0)
    up = lambda k: .60+.27*min(1, max(0, (.50-k)/.48))
    def col(x, y, z):
        k = u(x); r = (z-b(x))/(t(x)-b(x))
        if z < .92 and k < .8: return BL
        if k > .50 and k < .90 and r > .585: return BL if k < .84 else W_
        if k > .02 and k <= .50 and r > up(k) and r < .97: return BL
        if k <= .02 and (.86 < r < .93): return BL
        return GR if r > .93 and k < .3 else W_
    body(p, X, w, b, t, col, lambda x, y, z: .32 < u(x) < .555 and (z-b(x))/(t(x)-b(x)) > .80, cuts=((3, lambda x: .92), (9, lambda x: b(x)+up(u(x))*(t(x)-b(x))))); windows(p, [x0-.3], .9, 2.2, 2.85, 1.45, m='TGlass'); doors(p, [x0-1.6], .75, 1.1, 2.95, 1.44, W_)
    for i in range(4): [p('Panel').span(-L/2+1.5+2.6*i, -L/2+3.6+2.6*i, *sorted((s*1.44, s*1.462)), 2.2, 3.0) for s in (-1, 1)]
    q = L/2-2.05; [p('TLight').add([(q+.35-.15*k, s*(w(q+.35-.15*k)*.985+.02), 1.42+.0*k) for k in (0, 4)]+[(q-.35, s*(w(q-.35)*.97+.02), 1.78), (q+.25, s*(w(q+.25)*.96+.02), 1.66)], [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], col=(1, 1, 1)) for s in (-1, 1)]
    p('Panel').span(-5, 0, -.7, .7, 4.0, 4.28); panto(p, -7.5, 4.05); p('Rubber').span(-L/2-.62, -L/2, -.95, .95, .95, 3.4); p('Iron').span(-L/2+1, L/2-4.5, -1.1, 1.1, .3, .62); [wheels(p, x) for x in (-6.9, L/2-8.0)]
def ktxC(p, L=18.7):
    c = lambda x, y, z: BL if z < .98 else GR if z > 3.25 else W_
    coach(p, L, c, 3.52, 1.45, .62, (np.arange(-7.2, 5.7, 1.84), 1.38), (1.92, 2.62), dr=(L/2-1.7,), dc=LB, bog=(-L/2-.3,), roof=0, band=(1.84, 2.70, DG))
def sanP(p, L=22.7):
    x0 = L/2-8.2; T = [(0, 4.05), (.14, 3.98), (.32, 3.62), (.50, 2.98), (.68, 2.28), (.85, 1.62), (.95, 1.22), (1, .92)]; B = [(0, .5), (.7, .45), (1, .66)]; Wd = [(0, 1.45), (.35, 1.42), (.6, 1.26), (.8, .98), (.93, .60), (1, .16)]; w, b, t = nose(L, x0, 1.45, T, B, Wd); X = np.r_[np.linspace(-L/2, x0, 9), np.linspace(x0, L/2, 34)[1:]]; u = lambda x: (x-x0)/(L/2-x0)
    def col(x, y, z):
        k = u(x); r = (z-b(x))/(t(x)-b(x)); return DG if k > .28 and k < .72 and r > .74 else BL if z < 1.05 and k < .75 else BL if (k < .3 and .56 < r < .64) else SL if r > .9 else W_
    body(p, X, w, b, t, col, lambda x, y, z: .30 < u(x) < .56 and (z-b(x))/(t(x)-b(x)) > .80, cuts=((3, lambda x: 1.05),)); windows(p, [x0-.2], .8, 2.2, 2.8, 1.45, m='TGlass'); q = L/2-2.3
    [p('TLight').add([(q+.6, s*(w(q+.6)*.95+.03), 1.26), (q-.5, s*(w(q-.5)*.985+.03), 1.44), (q-.55, s*(w(q-.55)*.97+.03), 1.62), (q+.5, s*(w(q+.5)*.93+.03), 1.40)], [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], col=(1, 1, 1)) for s in (-1, 1)]
    doors(p, [x0-1.5], .75, 1.1, 2.95, 1.44, W_); p('Panel').span(-4, 0, -.7, .7, 4.0, 4.25); panto(p, -7.5, 4.05); p('Rubber').span(-L/2-.62, -L/2, -.95, .95, .95, 3.4); p('Iron').span(-L/2+1, L/2-5, -1.1, 1.1, .28, .55); [wheels(p, x) for x in (-6.9, L/2-8.6)]
def sanC(p, L=18.9):
    c = lambda x, y, z: BL if z < 1.08 else GR if z > 3.28 else W_
    coach(p, L, c, 3.55, 1.45, .62, (np.arange(-7.3, 5.6, 1.84), 1.42), (1.92, 2.64), dr=(L/2-1.7,), dc=GR, bog=(-L/2-.3,), band=(1.80, 2.74, DK))
def itx(p, L, cab):
    c0 = lambda x, y, z: RD if z < 1.35 else W_ if z < 1.60 else DK if z < 2.95 else RD if z < 3.22 else SL
    if cab:
        x0 = L/2-3.4; T = [(0, 3.72), (.2, 3.68), (.45, 3.30), (.75, 2.35), (.92, 1.62), (1, 1.12)]; B = [(0, .62), (1, .66)]; Wd = [(0, 1.45), (.45, 1.42), (.8, 1.25), (1, .92)]; w, b, t = nose(L, x0, 1.45, T, B, Wd); X = np.r_[np.linspace(-L/2, x0, 5), np.linspace(x0, L/2, 18)[1:]]; u = lambda x: (x-x0)/(L/2-x0)
        body(p, X, w, b, t, lambda x, y, z: (c0(x, y, z) if u(x) < .15 else DK if z > 1.60 else RD), lambda x, y, z: .28 < u(x) < .84 and (z-b(x))/(t(x)-b(x)) > .74, cuts=((3, lambda x: 1.35), (5, lambda x: 1.60))); windows(p, np.arange(-8.4, 6.4, 1.9), 1.4, 1.95, 2.72, 1.45); doors(p, [-L/2+1.7, x0-.8], .92, 1.05, 3.0, 1.45, RD); q = L/2-.42
        [p('TLight').ball((q, s*.86, 1.38), .15, 10, 6, (.7, 1.2, .8), col=(1, 1, 1)) for s in (-1, 1)]; p('Rubber').span(-L/2-.62, -L/2, -.95, .95, .95, 3.3); p('Iron').span(-L/2+1, L/2-1.5, -1.12, 1.12, .35, .68); [wheels(p, x) for x in (-L/2+2.6, L/2-4.3)]; [p('TBody').box((x, 0, 3.8), (3.2, 1.7, .22), col=SL) for x in (-6, 1)]
    else: coach(p, L, c0, 3.72, 1.45, .62, (np.arange(-8.4, 8.6, 1.9), 1.4), (1.95, 2.72), dr=(-L/2+1.7, L/2-1.7), dc=RD, dz=(1.05, 3.0), roof=3)
def loco(p, L=19.5):
    x0 = L/2-1.3; T = [(0, 3.86), (.35, 3.80), (.55, 3.45), (.9, 1.75), (1, 1.60)]; B = [(0, .72), (1, .72)]; Wd = [(0, 1.48), (.5, 1.46), (1, 1.36)]; f = lambda T_, x: float(np.interp((abs(x)-x0)/(L/2-x0), *zip(*T_))); w, b, t = (lambda x: f(Wd, x)), (lambda x: f(B, x)), (lambda x: f(T, x)); e = np.linspace(x0, L/2, 9); X = np.r_[-e[::-1], [-L/2+3.2, -4, 0, 4, L/2-3.2], e]; u = lambda x: (abs(x)-x0)/(L/2-x0)
    body(p, X, w, b, t, lambda x, y, z: (RD if (z-b(x))/(t(x)-b(x)) > .34 else W_) if u(x) > .40 else BL if z < 1.12 else W_ if z < 1.85 else (RD if abs(x) > L/2-3.2 else W_ if z < 3.1 else RD) if z < 3.45 else GR, lambda x, y, z: .50 < u(x) < .90 and (z-b(x))/(t(x)-b(x)) > .74, cuts=[(i, (lambda x, i=i, h=h: h if u(x) < .40 else b(x)+SEC[i][1]*(t(x)-b(x)))) for i, h in ((2, 1.12), (5, 1.85), (10, 3.1), (12, 3.45))])
    for s in (-1, 1):
        for x in (-5.2, -2.6, 0, 2.6, 5.2): p('Panel').span(x-.95, x+.95, *sorted((s*1.47, s*1.50)), 2.05, 2.85)
        [windows(p, [s*(L/2-2.0)], .8, 2.35, 3.05, 1.48, m='TGlass')]; doors(p, [s*(L/2-3.0)], .7, 1.1, 3.05, 1.48, RD)
        F = Face('Trains', (0, 0), 0); r = s*(L/2+.01); [p('TLight').ball((r, y, 1.45), .13, 10, 6, col=(1, 1, 1)) for y in (-.95, .95)] if s > 0 else None; p('Yellow').span(*sorted((s*L/2, s*(L/2+.12))), -1.3, 1.3, .55, .9); p('Iron').span(*sorted((s*L/2, s*(L/2+.45))), -.2, .2, .75, 1.05); [p('Iron').beam((s*(L/2), y, .95), (s*(L/2+.38), y, .95), .3, sides=10) for y in (-.9, .9)]
    panto(p, -4.6, 3.9); panto(p, 4.6, 3.9); p('Panel').span(-2.4, 2.4, -.8, .8, 3.8, 4.15); p('Iron').span(-L/2+1, L/2-1, -1.15, 1.15, .4, .75); [wheels(p, x) for x in (-5.4, 5.4)]
def mugC(p, L=23.5):
    c = lambda x, y, z: BL if abs(x) > L/2-1.6 and z < 3.2 else W_ if z < 1.72 else RD if z < 2.92 else BL if z < 3.22 else SL
    coach(p, L, c, 3.78, 1.46, .82, (np.arange(-8.6, 8.7, 1.72), 1.05), (1.92, 2.68), dr=(-L/2+.85, L/2-.85), dc=BL, dz=(1.1, 3.05), roof=5)
def emu(p, L, cab):
    c = lambda x, y, z: BL if 1.28 < z < 1.55 or 3.02 < z < 3.2 else SL if z < 3.4 else GR; X = np.linspace(-L/2, L/2, 7); w = 1.56; body(p, X, cons(w), cons(.95), cons(3.78), c); dx = (-7.5, -2.5, 2.5, 7.5) if not cab else (-7.5, -2.5, 2.5, 6.6)
    windows(p, (-5, 0, 5) if not cab else (-5, 0, 4.6), 1.9, 2.0, 2.85, w); doors(p, dx, 1.3, 1.10, 2.98, w, W_); p('Rubber').span(-L/2-.6, -L/2, -1.0, 1.0, 1.1, 3.4); p('Iron').span(-L/2+1, L/2-1, -1.2, 1.2, .35, .98); [wheels(p, x) for x in (-6.9, 6.9)]; [p('TBody').box((x, 0, 3.9), (3.4, 1.9, .30), col=SL) for x in (-5, 5)]
    if cab:
        F = [(L/2+.02, y, z) for y, z in ((-1.30, 1.95), (1.30, 1.95), (1.22, 3.05), (-1.22, 3.05))]; p('TGlass').add(F, [[0, 1, 2, 3]]); p('TBody').add([(L/2+.015, y, z) for y, z in ((-1.5, 1.05), (1.5, 1.05), (1.5, 1.9), (-1.5, 1.9))], [[0, 1, 2, 3]], col=BL); p('TBody').span(L/2-.2, L/2+.10, -1.35, 1.35, .45, 1.0, col=DG); p('Screen').span(L/2, L/2+.03, -.7, .7, 3.12, 3.38); [p('TLight').ball((L/2+.03, y, 1.5), .13, 10, 6, col=(1, 1, 1)) for y in (-1.1, 1.1)]
    else: panto(p, 0, 3.8)
KIND = dict(ktx=('ktxP', 'ktxC', 18.7, 'ktxP'), san=('sanP', 'sanC', 18.9, 'sanP'), itx=('itxP', 'itxC', 23.7, 'itxP'), mug=('loco', 'mugC', 23.5, 'loco'), emu=('emuP', 'emuC', 20., 'emuP'))
MAKE = dict(ktxP=ktxP, ktxC=ktxC, sanP=sanP, sanC=sanC, itxP=lambda p: itx(p, 23.7, True), itxC=lambda p: itx(p, 23.7, False), loco=loco, mugC=mugC, emuP=lambda p: emu(p, 20., True), emuC=lambda p: emu(p, 20., False))
def build():
    D = json.load(open(os.path.dirname(os.path.abspath(__file__))+'/web/src/plan.json')); S = {k: [] for k in MAKE}
    for t in D['trains']:
        P = np.array(t['arr'], float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; at = lambda q: np.array([np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1])]); x = t['stop'][0]; n = len(t['cars']); a, m, L0, z = KIND[t['kind']]
        for i, L in enumerate(t['cars']):
            c = x-L/2; f, r = at(c+L*.36), at(c-L*.36); o = (f+r)/2; h = math.atan2(*(f-r)[::-1]); k = a if i == 0 else z if i == n-1 else m; S[k].append(((*o, -4.6), h+(pi if i == n-1 else 0), (L/L0, 1, 1) if k == m else 1)); x -= L+.6
    for k, f in MAKE.items(): stamp('Car'+k, f, 'Trains', S[k] or [((0, 0, -4.6), 0, 1)])
