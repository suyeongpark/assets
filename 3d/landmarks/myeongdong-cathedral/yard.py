"""성당 둘레: 언덕의 계단과 담, 사도회관(옛 주교관), 문화관, 경내의 다른 벽돌 건물, 성모동산, 종탑의 종, 성탄의 구유"""
import json, os
from kit import *
from gothic import *
import outside as O, inside as I
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = json.load(open(HERE+'/web/src/site.json')); CITY = json.load(open(HERE+'/web/src/city.json')); GRID = np.array(SITE['z']).reshape(SITE['h'], SITE['w'])/100
G = 'Yard'
P_ = lambda m, sm=False: part(G, m, sm)
def H(x, y): a, b = min(SITE['w']-1.01, max(0, x-SITE['x0'])), min(SITE['h']-1.01, max(0, y-SITE['y0'])); i, j = int(a), int(b); u, v = a-i, b-j; return (GRID[j, i]*(1-u)+GRID[j, i+1]*u)*(1-v)+(GRID[j+1, i]*(1-u)+GRID[j+1, i+1]*u)*v
def land():
    """모델 파일에 넣는 땅. 화면은 같은 격자로 따로 만든다"""
    from PIL import Image
    M = np.asarray(Image.open(HERE+'/web/src/site.png').convert('RGB')); st = 2; V, F = [], {}; w, h = SITE['w'], SITE['h']; nx, ny = (w-1)//st+1, (h-1)//st+1
    for j in range(ny):
        for i in range(nx): V.append((SITE['x0']+i*st, SITE['y0']+j*st, float(GRID[j*st, i*st])-.02))
    for j in range(ny-1):
        for i in range(nx-1): p = M[M.shape[0]-1-int((j+.5)*st*4), int((i+.5)*st*4)]; m = 'Grass' if p[0] > 99 else 'Pave' if p[1] > 99 else 'Road' if p[2] > 99 else 'Concrete'; F.setdefault(m, []).append([j*nx+i, j*nx+i+1, (j+1)*nx+i+1, (j+1)*nx+i])
    for m, f in F.items(): ix = sorted({v for q in f for v in q}); t = {v: k for k, v in enumerate(ix)}; part('Ground', m).add([V[v] for v in ix], [[t[v] for v in q] for q in f])
AX = lambda x: float(np.interp(x, [-92, -87.5, -75, -70, -62, -58, -53, -47.3, -45.7, -41.5, -39.9, -35.7], [-9, -7.4, -7.4, -5.4, -5.2, -4.6, -4.6, -3.0, -3.0, -1.45, -1.45, 0]))
def rail(P, h=.95, n=3, m='Steel', st=1.6):
    """난간: 기둥과 가로대. P: 바닥의 점들"""
    P = [np.array(p, float) for p in P]
    for a, b in zip(P, P[1:]):
        k = max(1, round(np.linalg.norm(b-a)/st)); [part(G, m, True).beam(a+(b-a)*i/k, a+(b-a)*i/k+(0, 0, h), .05, .05, 6) for i in range(k+1)]; part(G, m, True).beam(a+(0, 0, h), b+(0, 0, h), .06, .06, 8); [part(G, m, True).beam(a+(0, 0, h*(i+.6)/n*.85), b+(0, 0, h*(i+.6)/n*.85), .028, .028, 6) for i in range(n)]
def wall(P, w=.42, cap=True, m='BrickNew', cm='Granite', base=0.):
    """벽돌 담. P: (x, y, 밑, 위)"""
    for a, b in zip(P, P[1:]):
        d = np.array([b[0]-a[0], b[1]-a[1]]); l = hypot(*d); d /= l; n = np.array([d[1], -d[0]])*w/2
        def bx(mm, k, z0, z1, e0=0.): V = [(q[0]+s*n[0]*k, q[1]+s*n[1]*k, z) for z_, q in ((0, a), (0, b)) for s in (1, -1) for z in (z0(q), z1(q))]; P_(mm).add(V, [[0, 4, 5, 1], [6, 2, 3, 7], [1, 5, 7, 3], [2, 0, 1, 3], [4, 6, 7, 5]], None)
        bx(m, 1, lambda q: q[2]-.4, lambda q: q[3])
        if cap: bx(cm, 1.25, lambda q: q[3], lambda q: q[3]+.09)
        block([a[:2], b[:2]], min(a[2], b[2])-1, max(a[3], b[3])+.2, False)
def approach():
    y0, y1 = -7., .6
    def flight(x0, x1, z0, z1, ya, yb):
        n = max(2, round((z1-z0)/.16)); t = (x1-x0)/n
        for i in range(n): P_('Granite').span(x0+t*i, x1+.02, ya, yb, z0+(z1-z0)*i/n-.3, z0+(z1-z0)*(i+1)/n); P_('Granite').span(x0+t*i-.02, x0+t*i+.03, ya, yb, z0+(z1-z0)*(i+1)/n-.04, z0+(z1-z0)*(i+1)/n+.001)
        floor([(x0, ya), (x1, ya), (x1, yb), (x0, yb)], z0, z1, (x0, 0), (x1, 0))
    def flat(x0, x1, z0, z1, ya=y0, yb=y1): P_('Pave').add([(x0, ya, z0), (x1, ya, z1), (x1, yb, z1), (x0, yb, z0)], [[0, 1, 2, 3]]); P_('Granite').add([(x0, ya, z0-.6), (x1, ya, z1-.6), (x1, ya, z1), (x0, ya, z0), (x0, yb, z0-.6), (x1, yb, z1-.6), (x1, yb, z1), (x0, yb, z0)], [[0, 1, 2, 3], [5, 4, 7, 6]]); floor([(x0, ya), (x1, ya), (x1, yb), (x0, yb)], z0, z1, (x0, 0), (x1, 0))
    flight(-92, -87.5, -9, -7.4, -10.5, 10); [P_('Granite').span(-92.2, -87.2, y-.25, y+.25, -9.6, -7.0) for y in (-10.7, 10.2)]
    flat(-87.5, -75, -7.38, -7.38, -10.5, 14.5); flight(-75, -70, -7.4, -5.4, y0, y1); flat(-70, -62, -5.4, -5.2); flight(-62, -58, -5.2, -4.6, y0, y1); flat(-58, -53, -4.6, -4.6); flight(-53, -47.3, -4.6, -3., y0, y1); flat(-47.3, -45.7, -3., -3.); flight(-45.7, -41.5, -3., -1.45, y0, y1); flat(-41.5, -39.9, -1.45, -1.45); flight(-39.9, -35.7, -1.45, 0, y0, y1); flat(-35.7, -34.5, 0, 0)
    xs = [-75, -70, -62, -58, -53, -47.3, -45.7, -41.5, -39.9, -35.7]
    wall([(x, y1+.22, AX(x)-.6, min(1.0, AX(x)+1.15)) for x in xs]); wall([(-75, y1+.22, -7.4, -6.2), (-75.2, 14.5, -7.4, -6.2)]); wall([(-35.7, y1+.22, 0, 1.0), (-35.9, 5.2, 0, 1.0)])
    for a, b in zip(xs, xs[1:]): V = [(a, y0-.3, AX(a)-.5), (b, y0-.3, AX(b)-.5), (b, y0-.3, AX(b)+.18), (a, y0-.3, AX(a)+.18), (a, y0, AX(a)-.5), (b, y0, AX(b)-.5), (b, y0, AX(b)+.18), (a, y0, AX(a)+.18)]; P_('Granite').add(V, [[0, 1, 2, 3], [5, 4, 7, 6], [3, 2, 6, 7]])
    rail([(x, y0-.15, AX(x)+.18) for x in xs]); rail([(x, y1-.12, AX(x)) for x in xs[4:]], .9, 1); block([(x, y0-.15) for x in xs], -9, 2, False)
    wall([(-75.2, -11, -7.4, -6.6), (-75.2, y0-.3, -7.4, -6.6)]); wall([(-88, -11, -8., -6.7), (-75.2, -11, -7.4, -6.6)])
    # 앞마당의 둘레 담과 북쪽 축대
    wall([(-36.6, -7.6, -.3, .55), (-35.6, -13, -.3, .55), (-31, -18.4, -.3, .55), (-27.6, -28.6, -.4, .55)]); wall([(-36.4, 5.2, -1, 1.), (-24.8, 20.3, -3, 1.), (-13, 13.6, -.5, 1.)], .45) if 0 else None
    wall([(-36.4, 5.2, -4, 1.), (-25, 20.4, -5.6, 1.), (-22, 22, -5.6, 1.), (.5, 53., -5.6, 1.), (7, 47, -1, 1.)])
    # 들머리의 표지석: 글자만 새긴 돌
    P_('Granite').box((-80.5, -8.6, -6.55), (2.6, .55, 1.7)); P_('Granite').box((-80.5, -8.6, -7.35), (3.0, .9, .2)); f = Face(G, (-80.5, -8.32), pi); f.text('Ink', '명동성당', 0, -6.55, .42, .006); f = Face(G, (-80.5, -8.875), 0.); f.text('Ink', '명동성당', 0, -6.55, .42, .006); block([(-81.9, -8.9), (-79.1, -8.9), (-79.1, -8.3), (-81.9, -8.3)], -8, -5)
    # 게시판, 화단의 갓돌
    for x, y, a in ((-20, 12.5, -.8), (-16.4, 15.9, -.8)): f = Face(G, (x, y), a); f.box('Iron', -1.1, -1.03, 0, 2.1, -.04, .04); f.box('Iron', 1.03, 1.1, 0, 2.1, -.04, .04); f.box('Iron', -1.1, 1.1, .85, 2.05, -.05, .05); f.box('White', -1.0, 1.0, .93, 1.97, .05, .058); [f.box('Granite' if i % 2 else 'BrickNew', -.9+i*.38, -.6+i*.38, 1.08+.1*(i % 3), 1.75, .058, .062) for i in range(5)]
def quoined(f, a, m='BrickGray'): orders(f, a, [(.22, 0), (.20, .05), (.03, .05), (0, 0), (0, -.22)], m, 7)
def cellwin(f, x0, x1, z0, z1, a, wallm='BrickRed', pane='PaneWarm', trim=True, k=.55):
    """창 하나가 있는 벽 한 칸. a: 둥근 창 (가운데, 너비, 밑, 아치 시작), k: 아치의 높이 비율"""
    c, w, zb, zs = a; h = max(.02, w/2*k); L_ = arch(c, w, zb, zs, 8, k); f.sheet(wallm, rect(x0, x1, z0, z1), [L_]); f.reveal(wallm, L_, -.2, 0); f.sheet(pane, L_, (), -.18); f.box('White', c-.03, c+.03, zb, zs+h, -.18, -.14); [f.box('White', c-w/2, c+w/2, z-.02, z+.02, -.18, -.14) for z in (zb+(zs-zb)*.5, zs)]
    if trim:
        O_ = arch(c, w+.44, zb-.02, zs, 8, k*(w/(w+.44)+.18)); f.band('BrickGray', O_[1:], L_[1:], 0, .045) if len(O_) == len(L_) else None; f.box('BrickGray', c+w/2, c+w/2+.22, zb, zs, 0, .045) if 0 else None; f.box('Granite', c-w/2-.26, c+w/2+.26, zb-.14, zb, 0, .10)
def hip(p, P, z, e, rise, m='Slate', th=.16):
    """네모난 건물의 모임지붕. P: 네 모서리(왼쪽으로 도는 차례), 첫 변이 긴 쪽"""
    Q = [np.array(q, float) for q in grow(P, e)]; u = Q[1]-Q[0]; L_ = np.linalg.norm(u); u /= L_; w = np.linalg.norm(Q[2]-Q[1])
    if w > L_: Q = Q[1:]+Q[:1]; u = Q[1]-Q[0]; L_, w = np.linalg.norm(u), L_; u /= L_
    m0, m1 = (Q[0]+Q[3])/2+u*w/2, (Q[1]+Q[2])/2-u*w/2; t = lambda q, h: (q[0], q[1], h); a, b, c, d = Q; O.roof(p, [t(a, z), t(b, z), t(m1, z+rise), t(m0, z+rise)], m, False); O.roof(p, [t(c, z), t(d, z), t(m0, z+rise), t(m1, z+rise)], m, False); O.roof(p, [t(b, z), t(c, z), t(m1, z+rise)], m, False); O.roof(p, [t(d, z), t(a, z), t(m0, z+rise)], m, False); p('CopperDark').prism([tuple(q) for q in Q], z-th, z, True, False)
    for q, r in ((a, m0), (d, m0), (b, m1), (c, m1), (m0, m1)): p('CopperDark').beam(t(q, z+.03 if q is not m0 else z+rise+.03), t(r, z+rise+.03), .16, .10)
    return m0, m1
def balus(f, m, a0, a1, z, h=.85, d=0., st=.26):
    f.box(m, a0, a1, z, z+.10, d-.11, d+.11); f.box(m, a0, a1, z+h-.12, z+h, d-.13, d+.13); n = max(1, round((a1-a0)/st)); [part(f.g, m, True).lathe([(.05, .10), (.085, .28), (.045, .50), (.06, h-.12)], 7, tuple(f.P(a0+(a1-a0)*(i+.5)/n, z, d))) for i in range(n)]
def bishop():
    """사도회관: 1890년에 지은 옛 주교관. 남쪽 끝은 두 층의 아케이드와 양쪽으로 오르는 돌계단"""
    g = 'Bishop'; C_ = [(-43, -68.1), (-30.4, -71.), (-23.1, -40.2), (-35.6, -37.3)]; z1, zm, ze = -1.2, 3.05, 7.05; p = lambda m, sm=False: part(g, m, sm); f = Face.of(g, C_[0], C_[1]); w = hypot(C_[1][0]-C_[0][0], C_[1][1]-C_[0][1]); block(C_, -5, 7); base = [H(*q) for q in C_]
    # 남쪽 앞: 세 칸의 깊은 아케이드
    st = w/3; D = 2.4; f.box('Granite', 0, w, -4.6, z1-.18, -.5, .06); f.box('Granite', -.05, w+.05, z1-.18, z1, -.5, .14)
    for fl, z0, zt in ((0, z1, zm), (1, zm, ze)):
        H_ = []
        for i in range(3):
            c = st*(i+.5); a = arch(c, 2.75, z0+.85 if (i != 1 or fl) else z0+.02, z0+2.15, 12, 1.); H_.append(arch(c, 2.75, z0+.02, z0+2.15, 12)); O_ = arch(c, 3.3, z0+.02, z0+2.15, 12); f.band('BrickGray', O_[1:], H_[-1][1:], -.45, .06); f.box('BrickGray', c+1.375, c+1.65, z0+.02, z0+2.15, 0, .06); f.box('BrickGray', c-1.65, c-1.375, z0+.02, z0+2.15, 0, .06); f.reveal('BrickRed', H_[-1], -.45, 0); [f.box('Granite', c+s*1.52-.24, c+s*1.52+.24, z0+2.05, z0+2.2, 0, .12) for s in (1, -1)]
            if i != 1 or fl: f.box('Granite', c-1.375, c+1.375, z0+.02, z0+.16, -.3, .04); f.box('Granite', c-1.375, c+1.375, z0+.80, z0+.92, -.3, .04); O.quatre(f, 'BrickGray', c-1.375, c+1.375, z0+.17, z0+.78, -.22, -.04, 5)
            b = Face(g, tuple(f.P(0, 0, -D))[:2], f.a); hw = arch(c, 1.3, z0+(.9 if i != 1 or fl else .02), z0+2.2, 10, 1. if i == 1 else .4); b.sheet('BrickRed', rect(st*i, st*(i+1), z0, zt), [hw]); b.sheet('Wood' if i == 1 and not fl else 'PaneWarm', hw, (), -.15); b.reveal('BrickRed', hw, -.15, 0); b.box('White', c-.03, c+.03, z0+.9, z0+2.4, -.15, -.10)
        f.sheet('BrickRed', rect(0, w, z0, zt), H_); f.sheet('BrickHall', rect(0, w, z0, zt), H_, -.45, True)
        for s in (0, w): V = [f.P(s, z, d) for z in (z0, zt) for d in (-.45, -D)]; p('BrickRed').add(V, [[0, 1, 3, 2]] if s == 0 else [[1, 0, 2, 3]]); e = -.02 if s == 0 else .02; p('BrickRed').add([f.P(s+e, z, d) for z in (z0, zt) for d in (-.45, -D)], [[1, 0, 2, 3]] if s == 0 else [[0, 1, 3, 2]])
        p('Plaster').add([f.P(0, zt-.12, 0), f.P(w, zt-.12, 0), f.P(w, zt-.12, -D), f.P(0, zt-.12, -D)], [[0, 1, 2, 3]] if 0 else [[3, 2, 1, 0]]); p('Tile').add([f.P(0, z0+.012, 0), f.P(w, z0+.012, 0), f.P(w, z0+.012, -D), f.P(0, z0+.012, -D)], [[0, 1, 2, 3]])
    for i in range(4): c = min(w-.24, max(.24, st*i)); f.box('BrickRed', c-.24, c+.24, z1, ze-.1, 0, .12)
    f.box('Granite', -.05, w+.05, zm-.10, zm+.06, 0, .10); dentil(f, 0, w, ze-.2, 'BrickGray')
    # 두 갈래 돌계단
    c = w/2; d1 = 2.5; f.box('Granite', c-2.0, c+2.0, -4.6, z1-.02, 0, d1); f.box('Dark', c-.75, c+.75, -4.2, -2.35, d1, d1+.02); f.band('Granite', arch(c, 2.1, -4.2, -2.6, 8, .5)[1:], arch(c, 1.6, -4.2, -2.6, 8, .4)[1:], d1, d1+.06); balus(f, 'Granite', c-2., c+2., z1, .85, d1-.15)
    for s in (1, -1):
        n = 17; L_ = 4.7; hh = (z1+4.05)/n
        for i in range(n): a = c+s*(2.0+L_*(n-1-i)/n); f.box('Granite', *sorted((a, a+s*L_/n)), -4.6, -4.05+hh*(i+1), .9, d1)
        A, B = f.P(c+s*2.0, z1, d1-.15), f.P(c+s*(2.0+L_), -4.05, d1-.15); [p('Granite').beam(A+(0, 0, q), B+(0, 0, q), .24, t) for q, t in ((.80, .13), (.12, .16))]; [p('Granite', True).lathe([(.06, .15), (.09, .32), (.05, .52), (.06, .78)], 7, tuple(A+(B-A)*(i+.5)/11)) for i in range(11)]
        for q, zz in ((f.P(c+s*2.0, 0, d1-.15), z1), (f.P(c+s*(2.0+L_), 0, d1-.15), -4.05)): p('Granite').box((q[0], q[1], zz+.45), (.34, .34, 1.1), f.a); p('Granite', True).ball((q[0], q[1], zz+1.12), .17, 10, 7)
    # 긴 옆면과 북쪽 면
    for k, (a, b) in enumerate(zip(C_[1:], C_[2:]+C_[:1])):
        f = Face.of(g, a, b); L_ = hypot(b[0]-a[0], b[1]-a[1]); n = 3 if k == 1 else 9; s0 = 0 if k == 1 else (D if k == 0 else 0); s1 = L_ if k != 2 else L_-D; st = (s1-s0)/n; f.box('Granite', 0, L_, -5.2, z1-.12, 0, .08); f.box('Granite', 0, L_, z1-.12, z1+.02, 0, .13)
        for e0, e1 in ((0, s0), (s1, L_)):
            if e1-e0 > .1: f.sheet('BrickRed', rect(e0, e1, z1, ze), [arch((e0+e1)/2, 1.3, z+.9, z+2.2, 8) for z in (z1, zm)]); [f.reveal('BrickRed', arch((e0+e1)/2, 1.3, z+.9, z+2.2, 8), -.4, 0) for z in (z1, zm)]; [f.band('BrickGray', arch((e0+e1)/2, 1.75, z+.9, z+2.2, 8)[1:], arch((e0+e1)/2, 1.3, z+.9, z+2.2, 8)[1:], 0, .05) for z in (z1, zm)]
        for i in range(n):
            for z0, zt in ((z1, zm), (zm, ze)): c = s0+st*(i+.5); cellwin(f, s0+st*i, s0+st*(i+1), z0, zt, (c, 1.15, z0+(.95 if not (k == 1 and i == 1 and z0 == z1) else .05), z0+2.45), pane='PaneWarm' if not (k == 1 and i == 1 and z0 == z1) else 'Pew')
        for i in range(n+1): c = min(L_-.2, max(.2, s0+st*i)); f.box('BrickRed', c-.19, c+.19, z1, ze-.1, 0, .09)
        string(f, 0, L_, zm+.08, 'BrickGray', .2, .10); corbels(f, 0, L_, ze-.1, 'BrickGray', .5, .08)
    m0, m1 = hip(p, C_, ze+.10, .5, 3.1, 'Slate')
    for t in (.28, .72): q = m0+(m1-m0)*t; p('BrickRed').box((q[0], q[1], ze+3.2), (.75, 1.1, 2.0), .23); p('Granite').box((q[0], q[1], ze+4.25), (.9, 1.25, .14), .23)
def hall():
    """문화관(꼬스트홀): 둥근 아케이드가 있는 벽돌 건물"""
    g = 'Hall'; p = lambda m, sm=False: part(g, m, sm); W1 = [(-6.3, -51.3), (13., -51.3), (13., -39.), (-6.3, -39.)]; W2 = [(13., -57.), (43.5, -57.), (43.5, -38.3), (13., -38.3)]; block(W1, -6, 12); block(W2, -6, 12)
    def run(a, b, floors, st, kinds, zb=0.):
        f = Face.of(g, a, b); L_ = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(L_/st)); s = L_/n; f.box('Granite', 0, L_, -6.5, .55, 0, .10); z = 0.
        for (h, k) in zip(floors, kinds):
            for i in range(n):
                c = s*(i+.5)
                if k == 'arc': cellwin(f, s*i, s*(i+1), z, z+h, (c, s*.62, z+(.55 if z < 1 else .8), z+h*.56), k=1.)
                elif k == 'three':
                    H_ = [arch(c+e*s*.25, s*.17, z+1.0, z+h*.55, 7) for e in (-1, 0, 1)]; f.sheet('BrickRed', rect(s*i, s*(i+1), z, z+h), H_); [(f.reveal('BrickRed', q, -.2, 0), f.sheet('PaneWarm', q, (), -.18)) for q in H_]; [f.band('BrickGray', arch(c+e*s*.25, s*.17+.22, z+1., z+h*.55, 7)[1:], arch(c+e*s*.25, s*.17, z+1., z+h*.55, 7)[1:], 0, .04) for e in (-1, 0, 1)]; f.box('Granite', c-s*.40, c+s*.40, z+.86, z+1., 0, .10)
                else: cellwin(f, s*i, s*(i+1), z, z+h, (c, s*.42, z+1.0, z+h*.68), k=.35)
            z += h; string(f, 0, L_, z, 'BrickGray', .22, .12) if z < sum(floors)-.1 else corbels(f, 0, L_, z-.08, 'BrickGray', .55, .08)
        for a_ in (0, L_): f.box('BrickRed', *sorted((a_, a_+(.45 if a_ == 0 else -.45))), 0, z, 0, .10)
        return f
    fl = (4.0, 3.7, 3.4)
    for i in range(4): run(W2[i], W2[(i+1) % 4], fl, 3.6, ('arc', 'arc', 'three') if i in (2, 3) else ('win', 'win', 'win'))
    for i in (0, 2, 3): run(W1[i], W1[(i+1) % 4], fl[:2], 3.2, ('arc', 'win'))
    hip(p, W2, 11.2, .7, 3.6); hip(p, W1, 7.8, .5, 2.6)
    # 현관
    f = Face(g, (15.6, -33.9), pi); f2 = Face(g, (15.6, -34.), pi); a = arch(0, 3.0, .02, 2.6, 14); f.sheet('BrickRed', rect(-3.1, 3.1, 0, 5.2), [a]); f.reveal('BrickRed', a, -.5, 0); f.band('BrickGray', arch(0, 3.6, .02, 2.6, 14)[1:], a[1:], -.02, .07); f.box('Granite', -3.2, 3.2, 5.1, 5.3, -.5, .14); balus(f, 'Granite', -3.0, 3.0, 5.3, .9, -.2)
    for s in (1, -1): q = Face(g, (15.6+s*3.1, -36.1), pi/2 if s > 0 else -pi/2); b = arch(0, 2.2, .02, 2.8, 12); q.sheet('BrickRed', rect(-2.2, 2.2, 0, 5.2), [b]); q.reveal('BrickRed', b, -.5, 0); q.band('BrickGray', arch(0, 2.7, .02, 2.8, 12)[1:], b[1:], 0, .07); block([(15.6+s*1.6, -34), (15.6+s*3.1, -34), (15.6+s*3.1, -38.4)], 0, 5, False)
    p('Concrete').span(12.5, 18.7, -38.3, -34., 4.95, 5.12); [p('Granite').span(13.2-e, 18.0+e, -33.9, -33.3+e, 0, .3-.1*i) for i, e in enumerate((0, .35, .7))]
def others():
    """경내의 다른 건물: 바닥은 지도의 모양, 높이와 창은 단순하게"""
    g = 'Around'; p = lambda m, sm=False: part(g, m, sm)
    for t, h, q in CITY['b']:
        if t < 7: continue
        P = [(q[i]/10, q[i+1]/10) for i in range(0, len(q), 2)]; A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if A > 0 else P[::-1]; z = [H(*v) for v in P]; zb = max(z)+.1 if t != 7 else -7.0; n = {7: 8, 8: 4, 9: 2}[t]; fh = 3.7 if t == 7 else 3.4; top = zb+n*fh+.4; block(P, zb-6, top)
        for a, b in zip(P, P[1:]+P[:1]):
            f = Face.of(g, a, b); L_ = hypot(b[0]-a[0], b[1]-a[1]); wm = 'White' if t == 7 else 'BrickRed'; lo = min(z)-1
            if t == 7:
                f.sheet('Concrete', rect(0, L_, lo, zb), ())
                for k in range(n): zz = zb+k*fh; f.box(wm, 0, L_, zz, zz+1.0, -.25, 0); f.sheet('Pane' if 0 else 'PaneWarm', rect(0, L_, zz+1.0, zz+fh), (), -.18); m = max(1, round(L_/1.6)); [f.box('Steel' if i % 3 else wm, L_*i/m-(.04 if i % 3 else .16), L_*i/m+(.04 if i % 3 else .16), zz+1., zz+fh, -.2, .02 if i % 3 else .10) for i in range(m+1)]
                f.box(wm, -.1, L_+.1, zb+n*fh, top+.7, -.4, .12)
            else:
                f.sheet('Granite', rect(0, L_, lo, zb), ()); m = max(1, round(L_/3.1)); s = L_/m
                for k in range(n):
                    zz = zb+k*fh
                    if s < 1.9: f.sheet(wm, rect(0, L_, zz, zz+fh)); continue
                    for i in range(m): cellwin(f, s*i, s*(i+1), zz, zz+fh, (s*(i+.5), min(1.5, s*.5), zz+1.0, zz+2.55), k=.25 if t == 9 else .02, trim=t == 9)
                    string(f, 0, L_, zz+fh, 'BrickGray' if t == 9 else 'Granite', .16, .07)
                f.sheet(wm, rect(0, L_, zb+n*fh, top)); f.box('Granite', -.05, L_+.05, top-.05, top+.12, -.3, .12)
        p('Concrete').add([(*v, top-.1) for v in P], tris(P)) if t != 9 else hip(p, [(10., 25.2), (48.4, 25.2), (48.6, 37.6), (10.4, 38.2)], top+.1, .6, 2.9)
def garden():
    """성모동산: 낮은 벽돌 담으로 둘러싼 자리에 새로 디자인한 단순한 흰 성모상"""
    x, y = 82.4, 0.; mary(x, y); [P_('Granite').lathe([(2.35-i*.35, .18*i), (2.35-i*.35, .18*(i+1)), (2.0-i*.35, .18*(i+1))], 28, (x, y, 0)) for i in range(2)]; A = [pi*.5-pi*.95+pi*1.9*i/18-pi/2 for i in range(19)]; wall([(x+.6+6.2*cos(t), y+6.2*sin(t), 0, 1.0) for t in np.linspace(-1.75, 1.75, 15)], .4)
    for t in np.linspace(-1.9, 1.9, 5): pass
    for s in (1, -1):        # 초를 켜 두는 유리 상자와 무릎 꿇는 틀
        X, Y = 78.6, s*3.1; P_('Granite').box((X, Y, .4), (.7, 1.8, .8)); P_('Iron').box((X, Y, 1.55), (.78, 1.9, .06)); [P_('Iron').beam((X+a, Y+b, .8), (X+a, Y+b, 1.53), .04) for a in (-.34, .34) for b in (-.88, .88)]; block([(X-.4, Y-1), (X+.4, Y-1), (X+.4, Y+1), (X-.4, Y+1)], 0, 2)
        for i in range(3):
            for j in range(8): q = (X-.2+i*.2, Y-.75+j*.21, .80); P_('CandleRed' if (i+j) % 3 else 'CandleBlue', True).lathe([(.034, 0), (.045, .09)], 8, q); I.CANDLES.append([q[0], q[1], .87, .6])
    P_('Pew').box((76.9, 0, .5), (.35, 2.2, .08)); P_('Pew').box((76.55, 0, .18), (.30, 2.2, .12)); [P_('Pew').box((76.95, s*1.0, .25), (.25, .08, .5)) for s in (1, -1)]
    block([(x-1.9, -1.4), (x+1.4, -1.8), (x+1.4, 1.8), (x-1.9, 1.4)], 0, 4)
def mary(x, y): f = Face(G, (x-.62, y), -pi/2); P_('Granite').box((x, y, .36+.16), (1.5, 1.5, .32)); P_('Granite').box((x, y, 1.45), (1.2, 1.2, 1.6)); P_('Granite').box((x, y, 2.32), (1.42, 1.42, .16)); f.box('Granite', -.035, .035, 1.2, 1.95, 0, .03); f.box('Granite', -.20, .20, 1.62, 1.69, 0, .03); I.mary(P_, x, y, 2.40, 1.35, pi)
def pave_things():
    """마당의 돌 의자와 소나무 둘레돌, 성당 옆 화단의 갓돌"""
    for x, y in ((7.2, -17.6), (-24., 10.5)): P_('Granite').lathe([(1.7, 0), (1.7, .34), (1.35, .34), (1.35, .05)], 24, (x, y, 0)); P_('Soil').lathe([(1.36, .22), (0, .30)], 20, (x, y, 0)); block([(x+1.6*cos(t), y+1.6*sin(t)) for t in np.arange(8)*pi/4], -.2, 1.2)
    for a, b, c in ((9.2, 32., -15.25), (9.2, 40, 15.25)): P_('Granite').span(a, b, c-.08, c+.08, 0, .16)
    for x, y, r in ((-29, -8, 1.3), (-29, 3.4, 1.7)): pass
def bells():
    """종탑의 종. 나무 틀에 세 개가 걸렸다. 종마다 따로 흔들 수 있게 나누었다"""
    g = 'Belfry'; p = lambda m, sm=False: part(g, m, sm); cx = 5.45; p('Wood').span(cx-3, cx+3, -3, 3, 23.9, 24.1); p('WoodDark').span(cx-3, cx+3, -3, 3, 30.2, 30.3)
    for a, o in ((pi/2, (cx-2.7, 0)), (-pi/2, (cx+2.7, 0)), (0., (cx, 2.7)), (pi, (cx, -2.7))): f = Face(g, o, a); f.sheet('BrickHall', rect(-2.7, 2.7, 24.1, 30.2), [apath(s*.74, 1.12, 24.75, 27.75, 1.25) for s in (1, -1)]); [orders(f, (s*.74, 1.12, 24.75, 27.75, 1.25), [(0, 0), (0, -.2)], 'BrickIn', 8) for s in (1, -1)]
    for y in (-2.2, 2.2): [p('Wood').beam((cx+s*2.2, y, 24.1), (cx+s*1.2, y, 28.6), .26, .26) for s in (1, -1)]; p('Wood').beam((cx-2.3, y, 25.2), (cx+2.3, y, 25.2), .2, .24)
    for x in (cx-1.25, cx+1.25): p('Wood').beam((x, -2.6, 28.6), (x, 2.6, 28.6), .28, .30)
    prof = [(0, -.02), (.30, -.02), (.40, -.10), (.435, -.24), (.46, -.45), (.52, -.66), (.64, -.86), (.80, -.98), (.82, -1.02), (.77, -1.04), (.62, -.92), (.48, -.68), (.42, -.45), (.38, -.18), (0, -.10)]
    for i, (y, z, k) in enumerate(((0., 28.35, 1.05), (-1.55, 28.35, .62), (1.45, 28.35, .72))):
        n = f'Bell{i+1}'; o = group(n, 'Myeongdong Cathedral') if n not in ROOT else ROOT[n]; o.location = (cx, y, z); q = lambda m, sm=False: part(n, m, sm); q('Wood').box((0, 0, .06), (2.5, .30*max(.7, k), .26)); q('Iron').beam((-1.3, 0, 0), (1.3, 0, 0), .07, .07, 8); q('Bronze', True).lathe([(r*k, h*k-.10) for r, h in prof][::-1], 28); [q('Bronze', True).lathe([((r-.002)*k, h*k-.10), ((r+.018)*k, (h+.012)*k-.10), ((r-.002)*k, (h+.03)*k-.10)], 28) for r, h in ((.462, -.45), (.53, -.68), (.79, -.96))]; [q('Iron').beam((s*.18*k, 0, -.12), (s*.18*k, 0, .16), .05) for s in (1, -1)]
        q('Iron', True).lathe([(.03, -.78*k), (.03, -.12)], 6); q('Iron', True).ball((0, 0, -.90*k), .095*k, 10, 7); q('Iron').box((0, .34*k, .16), (.08, .5*k, .08)); BELLS.append([cx, y, z, k])
BELLS = []
def crib():
    """성탄의 구유와 별: 새로 디자인한 단순한 모습. 화면에서는 성탄 때에만 보인다"""
    g = 'Xmas'; p = lambda m, sm=False: part(g, m, sm); X, Y = -14.5, 8.6; A = -.35; c, s = cos(A), sin(A); T = lambda u, v, z: (X+u*c-v*s, Y+u*s+v*c, z)      # u: 뒤쪽, v: 옆
    [p('Wood').beam(T(u, v, 0), T(u, v, 2.2 if abs(v) > 1 else 3.2), .14, .14) for u in (-.9, .9) for v in (-1.9, 1.9)]; 
    for sg in (1, -1): V = [T(-1.3, 0, 3.2), T(1.2, 0, 3.2), T(1.2, sg*2.4, 1.95), T(-1.3, sg*2.4, 1.95)]; V2 = [tuple(np.array(v)-(0, 0, .1)) for v in V]; p('Pew').add(V+V2, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 3, 7, 4], [3, 2, 6, 7], [2, 1, 5, 6]] if sg > 0 else [[3, 2, 1, 0], [4, 5, 6, 7], [4, 7, 3, 0], [7, 6, 2, 3], [6, 5, 1, 2]]); [p('Wood').beam(T(-1.3+i*.28, 0, 3.24), T(-1.3+i*.28, sg*2.4, 1.99), .12, .05) for i in range(10)]
    for i in range(16): v = -1.9+i*.25; p('WoodDark').beam(T(.95, v, 0), T(.95, v, 2.1+(1.9-abs(v))*.52), .22, .04)
    r = np.random.default_rng(3); [p('Gold').beam(T(a, b, .03+.05*r.random()), T(a+.3*(r.random()-.5), b+.3*(r.random()-.5), .05+.08*r.random()), .012) for a, b in zip(r.random(220)*1.9-1.1, r.random(220)*3.6-1.8)]; p('Soil').add([T(-1.4, -2.2, .015), T(1.0, -2.2, .015), T(1.0, 2.2, .015), T(-1.4, 2.2, .015)], [[0, 1, 2, 3], [3, 2, 1, 0]])
    # 구유의 아기, 무릎 꿇은 어머니, 지팡이를 든 요셉
    [p('Wood').beam(T(-.25+a, b, 0), T(-.25-a, b, .55), .06) for a in (-.22, .22) for b in (-.32, .32)]; p('Pew').box(T(-.25, 0, .46), (.5, .84, .16), A); p('Gold').box(T(-.25, 0, .55), (.44, .76, .06), A); q = part(g, 'Cloth', True); q.ball(T(-.25, .05, .62), .11, 12, 8, (1, 2.1, .8)); part(g, 'Skin', True).ball(T(-.25, -.24, .66), .075, 12, 8)
    for v, m, veil, k in ((-1.0, 'BlueCloth', 'Cloth', .86), (1.05, 'BrownCloth', 'BrownCloth', 1.08)):
        prof = [(.30, 0), (.31, .06), (.27, .35), (.22, .75), (.24, .98), (.21, 1.14), (.09, 1.25)]; part(g, m, True).lathe([(r_*k, h*k) for r_, h in prof], 18, T(.05, v, 0)); part(g, 'Skin', True).ball(T(.03, v*.97, 1.38*k), .105, 12, 9, (1, 1, 1.2)); part(g, veil, True).ball(T(.09, v*1.02, 1.42*k), .135, 12, 9, (1, 1, 1.15)); [part(g, m, True).beam(T(-.02, v+e*.2*k, 1.08*k), T(-.26, v*.86+e*.05, .88*k), .11, .11, 8, True, w1=.08) for e in (1, -1)]; part(g, 'Skin', True).ball(T(-.28, v*.86, .88*k), .055, 8, 6)
    p('WoodDark').beam(T(-.28, 1.42, 0), T(-.24, 1.40, 1.75), .04, .04, 6)
    for u, v, k in ((.1, -1.62, .8), (-.75, 1.62, .62), (-.85, -1.55, .55)): part(g, 'Cloth', True).ball(T(u, v, .42*k+.05), .30*k, 12, 8, (1.5, .9, .85)); part(g, 'Cloth', True).ball(T(u-.42*k, v, .66*k), .14*k, 9, 7, (1.25, .9, 1)); [p('WoodDark').beam(T(u+a*k, v+b*k, 0), T(u+a*k, v+b*k, .36*k), .06*k) for a in (-.24, .24) for b in (-.12, .12)]
    # 지붕 위의 별
    P = [(.42*(1 if i % 2 == 0 else .42)*sin(i*pi/8), .42*(1 if i % 2 == 0 else .42)*cos(i*pi/8)) for i in range(16)]; f = Face(g, T(-1.28, 0, 0)[:2], A-pi/2); f.sheet('Star', [(a, 3.85+b) for a, b in P[::-1]], (), .03); f.sheet('Star', [(a, 3.85+b) for a, b in P[::-1]], (), -.03, True); p('WoodDark').beam(T(-1.25, 0, 3.2), T(-1.25, 0, 3.5), .05); block([T(-1.2, -2)[:2] if 0 else T(-1.2, -2, 0)[:2], T(1, -2, 0)[:2], T(1, 2, 0)[:2], T(-1.2, 2, 0)[:2]], -.1, .2)
def build():
    land(); approach(); garden(); pave_things(); bishop(); hall(); others(); bells(); crib(); return dict(bells=BELLS)
