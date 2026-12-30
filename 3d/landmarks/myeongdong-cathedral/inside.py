"""성당의 안: 다발 기둥과 아케이드, 2층 띠, 높은 창, 갈비뼈 볼트, 제단, 긴 의자, 설교대, 오르간과 성가대석.
사람이 그린 그림이나 조각 가운데 지은이의 권리가 남았거나 확실하지 않은 것은 모두 새로 디자인했다(README)"""
from kit import *
from gothic import *
import outside as O
G = 'In'
P_ = lambda m, sm=False: part(G, m, sm)
VH, AVH = 5.2, 3.5                # 높은 볼트와 측랑 볼트의 높이
LAMPS, RINGS, CANDLES, SEATS = [], [], [], []
fN, fA = arcf(4.25, VH), arcf(2.95, AVH)
def lun(w, z, h, z0, n=10):
    """볼트가 벽과 만나는 선까지의 벽: (너비, 볼트 시작 높이, 볼트 높이, 밑). 볼트보다 조금 높여 틈으로 빛이 새지 않게 한다"""
    S = samples(4.25, h, n) if h > 4 else samples(2.95, h, n); f = fN if h > 4 else fA; R = [(w/2*s+.02, z+.05+h*float(f(s))) for s in S[::-1]]; return [(-w/2, z0), (w/2, z0)]+R+[(-x, y) for x, y in R[::-1][1:]]
def over(b, z0, z1, a):
    """아치 위의 벽: 아래가 트였다"""
    c, w, _, zs, h = a; P = apath(c, w, z0, zs, h)[1:-1]; P = P if zs > z0+.01 else P; return [(-b, z0), (c-w/2, z0)]+P[::-1]+[(c+w/2, z0), (b, z0), (b, z1), (-b, z1)] if zs > z0+.01 else [(-b, z0)]+P[::-1]+[(b, z0), (b, z1), (-b, z1)]
def inwin(f, T, dg, m='BrickIn', splay=.34, n=9, teeth_=True, top=99.):
    """안쪽에서 본 창: 벌어진 문설주, 안쪽 창살, 둘레의 벽돌. dg: 유리까지의 깊이"""
    a = T['arch']; orders(f, a, [(splay, 0), (splay-.05, -.05), (splay-.05, -.12), (splay-.13, -.12), (.05, dg*.62), (0, dg*.62), (0, dg)], m, n)
    holes = [apath(*l, 0., 7) for l in T['lan']]+[circ(*c) for c in T['cir']]; d = dg+.10
    if len(holes) > 1: f.sheet(m, apath(*a), holes, d)
    for l in T['lan'] if len(holes) > 1 else []: orders(f, l, [(.09, d), (.05, d+.06), (0, d+.02), (0, dg)], m, 7)
    for c, z, r in T['cir']: mould(f, [circ(c, z, r+e) for e in (.09, .05, 0, 0)], [d, d+.06, d+.02, dg], m, closed=True)
    if teeth_: teeth(f, (a[0], a[1], a[2], a[3], a[4]), splay-.02, m, .13, .24, .012)
    c, w, z0 = a[:3]; slope(f, 'Granite', c-w/2-splay, c+w/2+splay, z0-.28, z0, .02, dg)
def cap(p, P, z, big=.13, m='BrickIn'): stack(p, P, [(0, z-.36), (.035, z-.35), (.035, z-.29), (0, z-.28), (big*.5, z-.14), (big, z-.10), (big, z), (0, z)], m)
def clust(R, r, n=4, k=8):
    """다발 기둥의 평면: 네모난 심과 둘레의 둥근 기둥이 이어진 선"""
    P = []
    for i in range(8):
        t = i*pi/4; q = r*(1.25 if i % 2 == 0 else .95); c = R*(1.0 if i % 2 == 0 else 1.06); a = 1.25; P += [(c*cos(t)+q*cos(t+u), c*sin(t)+q*sin(t+u)) for u in np.linspace(-a, a, k)]
    return P
def pier(p, R=.52, r=.135, wall=True, top=SPR):
    P = clust(R, r); p('Granite').prism([(x*1.30, y*1.30) for x, y in [(.62*cos(pi/8+i*pi/4)*1.12, .62*sin(pi/8+i*pi/4)*1.12) for i in range(8)]], FL, FL+.34); stack(p, P, [(.12, FL+.34), (.12, FL+.44), (.05, FL+.52), (.07, FL+.58), (0, FL+.64)], 'BrickIn'); outline(p, P, FL+.6, top-.30, 'BrickIn', True); cap(p, P, top); p('BrickIn').prism(grow(P, .13)[::2], top-.02, top)
def wallshaft(p, z0, z1, y=0., r=.13, z2=None):
    """신랑 벽을 타고 볼트까지 오르는 세 가닥 기둥. 벽은 +y 쪽"""
    Q = []
    for x, q, d in ((-.21, r*.8, 0), (0, r*1.15, -.10), (.21, r*.8, 0)): Q += [(x+q*sin(t), y+d-q*cos(t)) for t in np.linspace(-1.35, 1.35, 7)]
    Q = [(-.36, y+.25), (-.36, y)]+Q+[(.36, y), (.36, y+.25)]; outline(p, Q, z0, z1-.28, 'BrickIn', True); cap(p, Q, z1, .11)
ARC = (0, 3.72, SPR, SPR, 3.22)
def nave_bay(p):
    """신랑의 한 칸을 안에서 본 벽. 밑은 측랑으로 트인 아치"""
    f = L(p); b = BAY/2; T = O.CW; f.sheet('Plaster', over(b, SPR-.02, 10.0, (0, 3.72+.66, SPR-.02, SPR-.02, 3.22+.33)), (), 0.); f.sheet('Plaster', over(b, SPR-.02, 9.9, (0, 3.72+.66, SPR-.02, SPR-.02, 3.22+.33)), (), -.9, True)
    pr = [(.36, 0), (.33, .05), (.27, .06), (.22, .02), (.20, -.08), (.13, -.09), (.08, -.05), (.03, -.08), (0, -.16)]; orders(f, ARC, pr+[(d, -.9-x) for d, x in pr[::-1]], 'BrickIn', 11); teeth(f, ARC, .35, 'BrickIn', .10, .20, .012)
    string(f, -b, b, 10.12, 'BrickIn', .20, .12); f.box('BrickIn', -b, b, 10.12, 10.42, -.3, 0)
    # 2층 띠: 네 아치와 그 위의 작은 네잎
    st = (BAY-.72)/4; H = []; A = []
    for i in range(4): c = -b+.36+st*(i+.5); a = (c, st-.26, 10.42, 11.75, .62); A.append(a); H.append(apath(*a, .06, 6)); H.append(circ(c, 12.72, .17, 12))
    f.sheet('BrickIn', rect(-b, b, 10.36, 13.15), H); f.sheet('Plaster', rect(-b, b, 10.36, 13.1), (), -.34)
    for a in A: orders(f, a, [(.06, 0), (.03, .04), (0, 0), (0, -.32)], 'BrickIn', 6); label(f, a, .07, .07, .05, 'BrickIn', low=.05); f.reveal('BrickIn', circ(a[0], 12.72, .17, 12), -.3, 0.); ringed(f, a[0], 12.72, .16, 'BrickIn', -.02, .0, .05, 12)
    for i in range(5):
        q = f.P(-b+.36+st*i, 0, .05); shaft(p, q[0], q[1], .055, 10.42, 11.62, 'BrickIn', 8); p('BrickIn', True).lathe([(.055, 11.6), (.10, 11.72), (.10, 11.80)], 8, (q[0], q[1], 0)); p('BrickIn', True).lathe([(.10, 10.42), (.06, 10.52)], 8, (q[0], q[1], 0))
    dentil(f, -b, b, 13.18, 'BrickIn'); w = lun(BAY, VSP, VH, 13.2); f.sheet('Plaster', w, [apath(*T['arch'], .30)]); inwin(f, T, -.74, splay=.30)
    rib(p, [f.P(x, z, .03) for x, z in lun(BAY, VSP, VH, VSP)[2:]], .15, .16, side=tuple(f.n))
def aisle_bay(p):
    f = L(p); T = O.AW; f.sheet('Plaster', lun(BAY, SPR, AVH, FL), [apath(*T['arch'], .34)]); inwin(f, T, -.45); f.box('Granite', -BAY/2, BAY/2, FL, FL+.45, 0, .05); f.box('BrickIn', -BAY/2, BAY/2, FL+.45, FL+.60, 0, .035)
def end_bay(p):
    """측랑의 끝 칸: 옆문과 장미창 (앞뒤가 바뀌어도 같은 모양이다)"""
    f = L(p); f.sheet('Plaster', lun(BAY, SPR, AVH, FL), []); f.box('Granite', -BAY/2, BAY/2, FL, FL+.45, 0, .05)
def vaults():
    for k in range(6): vault(P_, X0+BAY*k, X0+BAY*(k+1), -YI, YI, VSP, VH, ref=YI)
    vault(P_, XT0, XT1, -YI, YI, VSP, VH, ref=YI, rw=.2); vault(P_, XT1, XC, -YI, YI, VSP, VH, ref=YI)
    for k in range(1, 9):
        x = X0+BAY*k if k < 6 else (XT0, XT1, XC)[k-6]; S = samples(YI, VH, 11); rib(P_, [(x, t*YI, VSP+VH*float(fN(abs(t)))) for t in np.r_[-S[::-1], S[1:]]], .30 if k < 6 else .55, .34 if k < 6 else .5)
    for s in (1, -1):
        y0, y1 = 5.15, 11.05
        for k in range(6): vault(P_, X0+BAY*k, X0+BAY*(k+1), *sorted((s*y0, s*y1)), SPR, AVH, ref=2.95, rw=.14)
        [vault(P_, a, b, *sorted((s*y0, s*y1)), SPR, AVH, ref=2.95, rw=.14) for a, b in ((XT1, 54.55), (54.55, 58.3))]
        for x in [X0+BAY*k for k in range(1, 6)]+[54.55]: S = samples(2.95, AVH, 9); rib(P_, [(x, s*(8.1+t*2.95), SPR+AVH*float(fA(abs(t)))) for t in np.r_[-S[::-1], S[1:]]], .24, .28)
        vault(P_, XT0, XT1, *sorted((s*YI, s*GI)), VSP, VH, ref=YI, rw=.18); S = samples(YI, VH, 11); xm, hx = (XT0+XT1)/2, (XT1-XT0)/2; rib(P_, [(xm+t*hx, s*YI, VSP+VH*float(fN(abs(t)))) for t in np.r_[-S[::-1], S[1:]]], .55, .5)
def plan_walls():
    b = BAY/2; stamp('InBay', nave_bay, G, [((bayx(k), s*YI, 0), 0. if s > 0 else pi) for k in range(6) for s in (1, -1)]+[((53.35, s*YI, 0), 0. if s > 0 else pi, (5.1/BAY, 1, 1)) for s in (1, -1)])
    stamp('InAisle', aisle_bay, G, [((bayx(k), s*AI, 0), 0. if s > 0 else pi) for k in range(5) for s in (1, -1)])
    stamp('Pier', pier, G, [((X0+BAY*k, s*4.72, 0), 0.) for k in range(1, 6) for s in (1, -1)])
    stamp('BigPier', lambda p: pier(p, .74, .17), G, [((x, s*4.86, 0), 0.) for x in (XT0, XT1) for s in (1, -1)]); stamp('EndPier', lambda p: pier(p, .60, .14), G, [((x, s*4.86, 0), 0.) for x in (X0+.1, XC+.1) for s in (1, -1)])
    stamp('Shaft', lambda p: wallshaft(p, SPR-.1, VSP), G, [((X0+BAY*k, s*(YI-.02), 0), 0. if s > 0 else pi) for k in range(1, 6) for s in (1, -1)]); stamp('BigShaft', lambda p: wallshaft(p, SPR-.1, VSP, r=.17), G, [((x, s*(YI-.08), 0), 0. if s > 0 else pi) for x in (XT0, XT1, XC) for s in (1, -1)])
    stamp('AisleShaft', lambda p: (wallshaft(p, FL+.4, SPR, r=.12), p('Granite').box((0, -.02, FL+.2), (.86, .5, .4))), G, [((x, s*AI, 0), 0. if s > 0 else pi) for x in [X0+BAY*k for k in range(1, 6)]+[54.55] for s in (1, -1)])
    for s in (1, -1):
        w = lambda y: Face(G, (0, s*y), 0. if s > 0 else pi); A = lambda x: x*s
        # 여섯째 칸: 옆문, 장미창
        f = Face(G, (bayx(5), s*AI), 0. if s > 0 else pi); c = A(X0+BAY*5+2.35-bayx(5)); door = (c, 1.15, FL, 2.45, 1.05); f.sheet('Plaster', lun(BAY, SPR, AVH, FL), [circ(c, 6.6, .98), apath(*door, .2)[1:-1] if 0 else apath(c, 1.15, FL+.01, 2.45, 1.05, .2)]); orders(f, door, [(.2, 0), (.2, .03), (.05, .03), (0, 0), (0, -.45)], 'BrickIn'); teeth(f, door, .18, 'BrickIn', .10, .2); O.leaf2(f, door, -.30, 'Pew'); mould(f, [circ(c, 6.6, r) for r in (.98, .95, .80, .76)], [.0, .04, -.2, -.45], 'BrickIn', closed=True); f.box('Granite', -BAY/2, c-.8, FL, FL+.45, 0, .05); f.box('Granite', c+.8, BAY/2, FL, FL+.45, 0, .05)
        # 제단 옆 경당
        for x0, x1 in ((XT1, 54.55), (54.55, 58.3)): f = Face(G, ((x0+x1)/2, s*AI), 0. if s > 0 else pi); f.sheet('Plaster', lun(x1-x0, SPR, AVH, FL), []); f.box('Granite', -(x1-x0)/2, (x1-x0)/2, FL, FL+.45, 0, .05)
        for x0, x1 in ((XT1, 54.55), (54.55, 58.3)):      # 볼트의 어깨와 아치 사이를 막는 벽
            c = [((x0+x1)/2+u, z-.08) for u, z in lun(x1-x0, SPR, AVH, FL)[2:]]; [P_('Plaster').add([(a[0], s*5.17+e, a[1]), (b[0], s*5.17+e, b[1]), (b[0], s*5.17+e, 9.98), (a[0], s*5.17+e, 9.98)], [[0, 1, 2, 3] if e > 0 else [3, 2, 1, 0]]) for a, b in zip(c, c[1:]) for e in (.01, -.01)]
        P_('Plaster').span(55.72, 58.2, *sorted((s*4.96, s*5.74)), FL, 9.9); P_('Granite').span(55.9, 58.2, *sorted((s*5.0, s*5.79)), FL, FL+.45)
        f = Face(G, (58.0, s*8.1), -pi/2); c = -(s*8.65-s*8.1); f.sheet('Plaster', lun(5.9, SPR, AVH, FL), [circ(c, 8.25, 1.02, 28)]); mould(f, [circ(c, 8.25, r, 28) for r in (1.02, .98, .86, .84)], [0, .05, -.1, -.12], 'BrickIn', closed=True); O.wheel(f, c, 8.25, .85, -.18, 'BrickIn'); chapel(f, c, s)
        # 측랑의 앞벽과 옆문
        f = Face(G, (X0, s*8.1), pi/2); c = s*8.55-s*8.1; c = (s*8.55-s*8.1); door = (c, 1.5, FL, 2.85, 1.2); f.sheet('Plaster', lun(5.9, SPR, AVH, FL), [apath(c, 1.5, FL+.01, 2.85, 1.2, .2)]); orders(f, door, [(.2, 0), (.2, .03), (.05, .03), (0, 0), (0, -.4)], 'BrickIn'); teeth(f, door, .18, 'BrickIn', .10, .2); O.leaf2(f, door, -.08, 'Pew'); P_('BrickIn').span(9.7, 10.36, *sorted((s*4.2, s*6.45)), FL, SPR+.1)
        # 익랑
        f = Face(G, ((XT0+XT1)/2, s*GI), 0. if s > 0 else pi); W = XT1-XT0; T = O.TW; f.sheet('Plaster', lun(W, VSP, VH, FL), [apath(*T['arch'], .4)]); inwin(f, T, -.34, splay=.4, n=11); string(f, -W/2, W/2, 5.7, 'BrickIn', .2, .1); f.box('Granite', -W/2, W/2, FL, FL+.45, 0, .05); [confess(f, x) for x in (-3.0, 3.0)]
        for x, a in ((XT0, pi/2), (XT1, -pi/2)):
            k = 1 if a > 0 else -1; ym = s*(YI+GI)/2; f = Face(G, (x, ym), a); hw = (GI-YI)/2; c = k*(s*8.1-ym); ar = (c, 5.0, FL, SPR, 3.1); f.sheet('Plaster', lun(2*hw, VSP, VH, FL), [apath(c, 5.0, FL+.01, SPR, 3.1, .3)] if 1 else []); orders(f, ar, [(.3, 0), (.27, .05), (.18, .05), (.12, -.06), (.05, -.04), (0, -.12), (0, -.55)], 'BrickIn'); teeth(f, ar, .29, 'BrickIn', .10, .2); dentil(f, -hw, hw, 13.18, 'BrickIn'); string(f, -hw, hw, 10.12, 'BrickIn', .2, .12)
            for q in (c-1.2, c+1.2): t = (q, 1.5, 10.6, 11.7, .9); f.sheet('Dark', apath(*t), (), .01); orders(f, t, [(.12, .0), (.10, .05), (.02, .05), (0, .01)], 'BrickIn'); f.box('BrickIn', q-.05, q+.05, 10.6, 12.3, 0, .05)
    # 정면 안쪽: 문과 오르간 위로 트인 큰 아치
    f = Face(G, (X0, 0), pi/2); D = (0, 2.4, FL, 3.0, 1.6); U = (0, 4.6, 6.7, 13.2, 3.4); f.sheet('Plaster', lun(8.5, VSP, VH, FL), [apath(0, 2.4, FL+.01, 3.0, 1.6, .3), apath(*U, .3)]); orders(f, D, [(.3, 0), (.27, .05), (.15, .05), (.08, -.06), (0, -.06), (0, -1.2)], 'BrickIn'); teeth(f, D, .28, 'BrickIn', .1, .2); orders(f, U, [(.3, 0), (.27, .05), (.15, .05), (.08, -.06), (0, -.06), (0, -1.0)], 'BrickIn')
def narthex():
    """종탑 밑의 현관. 앞과 양옆이 트였다"""
    x0, x1, h = 2.62, 8.75, 2.55; P_('Granite').span(.0, X0+.01, -2.6, 2.6, FL-.2, FL+.004)
    for s in (1, -1): f = Face(G, (5.45, s*h), 0. if s > 0 else pi); f.sheet('BrickIn', [(-2.85, FL-.2), (3.3, FL-.2), (3.3, 6.3), (-2.85, 6.3)] if s > 0 else [(-3.3, FL-.2), (2.85, FL-.2), (2.85, 6.3), (-3.3, 6.3)], [apath(0, 2.5, FL-.19, 2.95, 2.0, .1)]); orders(f, (0, 2.5, FL-.2, 2.95, 2.0), [(.1, 0), (.08, .04), (0, .02), (0, -.40)], 'BrickIn')
    f = Face(G, (2.62, 0), pi/2); f.sheet('BrickIn', rect(-h, h, FL-.2, 6.3), [apath(0, 2.3, FL-.19, 2.95, 1.95, .02)]); f = Face(G, (8.75, 0), -pi/2); f.sheet('BrickIn', rect(-h, h, FL-.2, 6.3), [apath(0, 2.4, FL-.19, 3.0, 1.6, .05)]); orders(f, (0, 2.4, FL-.2, 3.0, 1.6), [(.05, 0), (.28, .05), (.28, .08), (.02, .10), (0, 0), (0, -.1)], 'BrickGray')
    vault(P_, x0, x1, -h, h, 4.3, 1.9, n=7, rw=.16)
    for s in (1, -1):      # 열어 둔 청동문. 무늬는 새로 디자인했다: 포도 덩굴과 밀 이삭, 둥근 테
        a = -pi/2+s*.12 if 0 else (pi-.10 if s > 0 else .10); f = Face(G, (8.55, s*1.42), pi if s < 0 else 0.); f = Face(G, (7.35 if s > 0 else 8.55, s*1.62), 0. if s > 0 else pi); W = 1.2; f.box('Bronze', 0, W, FL+.02, 3.75, .005, .09); [f.box('Bronze', *q, .09, .12) for q in ((0, .07, FL+.02, 3.75), (W-.07, W, FL+.02, 3.75), (0, W, FL+.02, FL+.14), (0, W, 3.63, 3.75), (0, W, 1.80, 1.88), (0, W, 2.70, 2.78))]
        for j, z in enumerate((1.42, 2.29, 3.20)):
            mould(f, [circ(W/2, z, r, 20) for r in (.33, .30, .27)], [.09, .125, .09], 'Bronze', closed=True); [f.box('Bronze', W/2-a_, W/2+a_, z-b_, z+b_, .09, .13) for a_, b_ in ((.035, .20), (.14, .035))] if j == 1 else [P_('Bronze', True).ball(f.P(W/2+.10*cos(t), z+.10*sin(t), .10), .055, 7, 5) for t in np.arange(0, 2*pi, 1.05)]+[P_('Bronze', True).ball(f.P(W/2, z, .11), .05, 7, 5)] if j == 0 else [f.bar('Bronze', (W/2, z-.2), (W/2+t*.16, z+.14), .03, .09, .125) for t in (-1, -.5, 0, .5, 1)]
    P_('BrickIn').span(8.8, 9.95, -4.0, 4.0, 5.2, 6.6); floorslab = P_('Wood'); floorslab.span(2.4, 9.95, -2.6, 2.6, 6.55, 6.66)      # 오르간 뒤 종탑 2층
    for s in (1, -1): f = Face(G, (5.45, s*2.75), 0. if s > 0 else pi); T = O.TWIN; f.sheet('BrickIn', rect(-3.0, 4.4, 6.6, 18.4) if s > 0 else rect(-4.4, 3.0, 6.6, 18.4), [apath(*T['arch'], .2)]); inwin(f, T, -.18, splay=.2, teeth_=False)
    f = Face(G, (2.72, 0), pi/2); f.sheet('BrickIn', rect(-2.75, 2.75, 6.6, 18.4), [apath(*O.TWIN['arch'], .2)]); inwin(f, O.TWIN, -.20, splay=.2, teeth_=False); P_('WoodDark').add([(2.4, -2.8, 18.4), (9.9, -2.8, 18.4), (9.9, 2.8, 18.4), (2.4, 2.8, 18.4)], [[3, 2, 1, 0]])
def apse():
    R = 4.45/cos(pi/10); An = [(-90+36*i)*pi/180 for i in range(6)]; V = [(XC+R*cos(t), R*sin(t)) for t in An]; fr = lambda r: VSP+VH*float(fN(r)); top = 17.3
    F = arcf(1.45, 3.1); S = samples(1.45, 3.1, 7); T_ = np.r_[-S[::-1], S[1:]]; RS = samples(YI, VH, 10); num = 0
    for i in range(5):
        p, q = V[i+1], V[i]; f = Face.of(G, p, q); w = hypot(q[0]-p[0], q[1]-p[1])/2; f.o = np.array([(p[0]+q[0])/2, (p[1]+q[1])/2, 0.]); LT = dict(arch=(0, 1.22, 8.35, 14.75, 1.42), lan=[(0, 1.22, 8.35, 14.75, 1.42)], cir=[]); f.sheet('Plaster', [(-w, FL), (w, FL)]+[(t*w, VSP+(top-VSP)*float(F(abs(t)))) for t in T_[::-1]], [apath(*LT['arch'], .26)]); inwin(f, LT, -.50, splay=.26); rib(P_, [f.P(t*w, VSP+(top-VSP)*float(F(abs(t))), .03) for t in T_], .14, .15, side=tuple(f.n))
        # 볼트의 면
        Gd = []; c = np.array([XC, 0.]); m = np.array([(p[0]+q[0])/2, (p[1]+q[1])/2]); h = (np.array(q)-np.array(p))/2; cr = lambda r: VSP+VH-(VSP+VH-top)*r*r
        for r in RS: Gd.append([(*(c+(m+h*t-c)*r), fr(r)+(cr(r)-fr(r))*float(F(abs(t)))) for t in T_])
        P_('Plaster', True).grid(Gd, flip=False); string(f, -w, w, 7.75, 'BrickIn', .22, .12); string(f, -w, w, 6.35, 'WoodDark', .16, .16)
        # 제대 뒤의 그림 칸. 열넷: 셋, 셋, 둘, 셋, 셋
        n = 2 if i == 2 else 3; f.box('WoodDark', -w, w, 2.4, 3.55, 0, .10); f.box('Gold', -w, w, 3.50, 3.56, .10, .13); st = 2*w/3
        for k in range(3):
            c0 = -w+st*(k+.5)
            if n == 2 and k == 1: continue
            a = (c0, st-.16, 3.62, 5.15, .52); f.sheet('Paint', apath(*a), (), .02); f.pt('Paint').col.update({}); saint(f, a, num); num += 1; orders(f, a, [(.08, .02), (.06, .12), (.02, .12), (0, .03)], 'Gold', 6); f.sheet('WoodDark', rect(c0-st/2, c0+st/2, 3.56, 6.2), [apath(*a, .07)], .06); [f.box('Gold', x-.02, x+.02, 3.56, 5.5, .06, .13) for x in (c0-st/2+.02, c0+st/2-.02)]
            f.pt('Gold').beam(f.P(c0-st*.46, 5.52, .10), f.P(c0, 6.12, .10), .05, .06); f.pt('Gold').beam(f.P(c0+st*.46, 5.52, .10), f.P(c0, 6.12, .10), .05, .06)
        f.box('Granite', -w, w, FL+.4, 2.4, 0, .06)
    [rib(P_, [(XC+R*r*cos(t), R*r*sin(t), fr(r)) for r in RS], .17) for t in An[1:5]]; [P_('BrickIn', True) and shaft(P_, XC+(R-.06)*cos(t), (R-.06)*sin(t), .15, 6.4, VSP) for t in An[1:5]]; [cap(P_, circ(XC+(R-.06)*cos(t), (R-.06)*sin(t), .15, 10), VSP+.02, .10) for t in An[1:5]]; P_('BrickRib', True).lathe([(0, -.45), (.14, -.42), (.30, -.25), (.32, .05)], 12, (XC, 0, VSP+VH))
def paintp(c, P, f, d): p = f.pt('Paint'); k = len(p.f); f.sheet('Paint', P, (), d); [p.col.__setitem__(i, c) for i in range(k, len(p.f))]
def saint(f, a, i):
    """새로 디자인한 인물 그림: 금빛 바탕에 색 옷을 입은 단순한 모습. 특정한 사람을 가리키지 않는다"""
    c, w, z0, zs, h = a; p = f.pt('Paint'); k0 = len(p.f)
    for q in range(max(0, k0-60), k0): p.col.setdefault(q, (.62, .42, .13))
    R = [((.42, .05, .05), (.10, .22, .42)), ((.07, .17, .42), (.62, .58, .46)), ((.09, .27, .13), (.52, .30, .07)), ((.28, .08, .32), (.62, .56, .40)), ((.55, .32, .06), (.20, .06, .05)), ((.62, .58, .50), (.30, .06, .06)), ((.12, .28, .36), (.50, .12, .07))][i % 7]; H = zs+h-z0; q = lambda P: [(c+x*w, z0+y*H) for x, y in P]; e = 1 if i % 2 else -1
    paintp((.10, .16, .07), q([(-.5, 0), (.5, 0), (.5, .10), (-.5, .12)]), f, .024); paintp(R[0], q([(-.27, .05), (.27, .05), (.25, .45), (.19, .68), (.07, .74), (-.07, .74), (-.19, .68), (-.25, .45)]), f, .028); paintp(R[1], q([(-.27, .05), (.02, .05), (-.02, .42), (.17, .67), (.07, .74), (-.07, .74), (-.19, .68), (-.25, .45)] if e > 0 else [(-.02, .05), (.27, .05), (.25, .45), (.19, .68), (.07, .74), (-.07, .74), (-.17, .67), (.02, .42)]), f, .032)
    paintp((.78, .58, .20), circ(c, z0+.80*H, .155*w, 18), f, .026); paintp((.10, .055, .03), circ(c, z0+.805*H, .098*w, 12), f, .032); paintp((.60, .40, .27), [(c+.075*w*cos(t), z0+.795*H+.095*w*sin(t)) for t in np.arange(12)*pi/6], f, .036); i % 3 == 0 and paintp((.12, .06, .035), q([(-.06, .775), (0, .72), (.06, .775), (.04, .785), (-.04, .785)]), f, .038)
    [paintp((.60, .40, .27), circ(c+x*w, z0+.50*H, .045*w, 8), f, .038) for x in (-.07, .06)]; paintp((.66, .60, .42), q([(-.10+e*.02, .52), (.08+e*.02, .52), (.08+e*.02, .60), (-.10+e*.02, .60)]), f, .036) if i % 3 == 1 else paintp((.30, .18, .07), q([(e*.21, .05), (e*.21+.03, .05), (e*.21+.03, .74), (e*.21, .74)]), f, .036) if i % 3 == 2 else None
def mary(p, x, y, z, k=1., a=0., m='White'):
    """새로 디자인한 단순한 성모상: 두 손을 모으고 긴 베일을 쓴 모습"""
    C, S = cos(a), sin(a); T = lambda u, v, w: (x+(u*C-v*S)*k, y+(u*S+v*C)*k, z+w*k); n = 20; prof = [(.27, 0), (.285, .05), (.25, .30), (.215, .60), (.205, .85), (.235, 1.08), (.215, 1.24), (.12, 1.36), (.105, 1.42), (.125, 1.50), (.115, 1.60), (.07, 1.66), (0, 1.68)]; V = []
    for i in range(n):
        t = 2*pi*i/n
        for r, h in prof: fold = 1+.075*cos(t*7+h*1.4)*max(0, 1-h/1.25); d = .80 if h < 1.3 else 1.; V.append(T(r*fold*cos(t)*d+(.02 if h > 1.4 else 0), r*fold*sin(t), h))
    m_ = len(prof); p(m, True).add(V, [[i*m_+j, (i+1) % n*m_+j, (i+1) % n*m_+j+1, i*m_+j+1] for i in range(n) for j in range(m_-1)]); p(m, True).ball(T(.075, 0, 1.50), .078*k, 12, 9, (.9, .85, 1.2)); p(m, True).ball(T(.215, 0, 1.12), .05*k, 8, 6, (.9, .7, 1.7))
    for s in (1, -1): p(m, True).beam(T(.02, s*.205, 1.18), T(.13, s*.17, .98), .11*k, .11*k, 8, True, w1=.09*k); p(m, True).beam(T(.12, s*.175, .98), T(.215, s*.01, 1.10), .085*k, .085*k, 8, True, w1=.05*k)
def chapel(f, c, s):
    f.box('Marble', c-1.1, c+1.1, FL, FL+.16, 0, 1.6); f.box('Marble', c-.85, c+.85, FL+.16, FL+1.02, .15, .75); f.box('Marble', c-.95, c+.95, FL+1.02, FL+1.12, .08, .85); f.box('Cloth', c-.55, c+.55, FL+1.115, FL+1.13, .12, .88); a = (c, 1.2, 3.2, 4.8, .9); f.sheet('BrickHall' if 0 else 'Plaster', apath(*a), (), .012); orders(f, a, [(.16, 0), (.14, .10), (.03, .10), (0, .01)], 'Marble', 8)
    if s > 0: mary(P_, *f.P(c, 0, .42)[:2], 3.15, .92, f.a-pi/2); f.box('Marble', c-.38, c+.38, 3.0, 3.15, 0, .75)
    else: q = f.P(c, 3.25, .10); cross(P_, *q, 1.9, 'WoodDark', f.a, .11)
    for x in (-.65, .65): candle(*f.P(c+x, FL+1.12, .45), .34)
    if s > 0:              # 초를 바치는 자리
        q = f.P(c-1.75 if 0 else c+1.95*1, 0, 1.2); X, Y = q[0], q[1]
        for r in range(4): P_('Iron').span(X-.75+r*.0-.0, X+.75, Y-.34+r*.17-.075, Y-.34+r*.17+.075, FL+.62+r*.15, FL+.645+r*.15); [(P_('CandleRed' if (i*3+r) % 5 else 'CandleBlue', True).lathe([(.030, 0), (.040, .075), (0, .062)], 8, (X-.66+i*.12, Y-.34+r*.17, FL+.645+r*.15)), CANDLES.append([X-.66+i*.12, Y-.34+r*.17, FL+.70+r*.15, .5])) for i in range(12)]
        for x, y in ((-.7, -.35), (.7, -.35), (-.7, .2), (.7, .2)): P_('Iron').beam((X+x, Y+y, FL), (X+x, Y+y, FL+.62+(.45 if y > 0 else 0)), .04)
        block([(X-.8, Y-.45), (X+.8, Y-.45), (X+.8, Y+.35), (X-.8, Y+.35)], FL, 2)
def candle(x, y, z, h, r=.028, stand=.10): stand and P_('Brass', True).lathe([(.07, 0), (.075, .015), (.02, .03), (.018, stand), (.045, stand+.015), (0, stand+.015)], 10, (x, y, z)); P_('Wax', True).lathe([(r, stand), (r, stand+h), (0, stand+h)], 8, (x, y, z)); CANDLES.append([x, y, z+stand+h+.03, 1.])
def confess(f, x):
    """고해소: 가운데와 양옆의 세 칸"""
    f.box('Pew', x-1.5, x+1.5, FL, FL+.14, 0, 1.25); f.box('Pew', x-1.45, x+1.45, FL+.14, 3.35, 0, 1.1); f.box('WoodDark', x-1.55, x+1.55, 3.35, 3.5, 0, 1.2)
    for c, m in ((-.95, 'Cloth'), (0, 'WoodDark'), (.95, 'Cloth')): a = (x+c, .68, FL+.2, 2.5, .55); f.sheet('Carpet' if m == 'Cloth' else m, apath(*a), (), 1.104); orders(f, a, [(.07, 1.1), (.05, 1.15), (.01, 1.15), (0, 1.1)], 'Wood', 6); f.pt('Wood').beam(f.P(x+c-.47, 3.5, 1.12), f.P(x+c, 4.05, 1.12), .07, .08); f.pt('Wood').beam(f.P(x+c+.47, 3.5, 1.12), f.P(x+c, 4.05, 1.12), .07, .08); f.sheet('Pew', [(x+c-.46, 3.5), (x+c+.46, 3.5), (x+c, 4.03)], (), 1.10)
def pew(p, W, back=True):
    """긴 의자. x쪽을 보고 앉는다. 끝판은 위가 뾰족하다"""
    e = .055; S = [(-.42, 0), (.18, 0), (.18, .44), (.10, .52), (-.18, .56), (-.22, .92), (-.33, 1.06), (-.44, .94)]
    for s in (1, -1):
        y = s*W/2; V = [(x, y-e/2, z) for x, z in S]+[(x, y+e/2, z) for x, z in S]; n = len(S); T = tris(S); p('Pew').add(V, [t for t in T]+[[i+n for i in t[::-1]] for t in T]+[[i, i+n, (i+1) % n+n, (i+1) % n] for i in range(n)]); p('Pew').box((-.12, y, .04), (.72, .10, .08))
    p('Pew').span(-.26, .16, -W/2, W/2, .415, .455); V = [(-.24, .45), (-.36, .93), (-.395, .92), (-.275, .44)]; Q = [(x, s*W/2, z) for s in (-1, 1) for x, z in V]; p('Pew').add(Q, [[4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]); p('Pew').span(-.42, -.33, -W/2, W/2, .92, .965); p('Pew').span(-.56, -.41, -W/2+.03, W/2-.03, .66, .68); p('Pew').span(-.565, -.545, -W/2+.03, W/2-.03, .66, .74); p('WoodDark').span(-.66, -.50, -W/2+.05, W/2-.05, .15, .20); p('WoodDark').box((-.10, 0, .21), (.06, .05, .42)); p('WoodDark').box((-.34, 0, .25), (.05, .05, .5))
def pews():
    st = .96; A = [17.0+st*i for i in range(24)]; stamp('Pew', lambda p: pew(p, 2.95), G, [((x, s*2.62, FL), 0.) for x in A for s in (1, -1)]); B = [12.6+st*i for i in range(28)]; stamp('PewWide', lambda p: pew(p, 4.3), G, [((x, s*7.95, FL), 0.) for x in B for s in (1, -1)]); C_ = [43.2+st*i for i in range(6)]; stamp('PewSide', lambda p: pew(p, 4.6), G, [((x, s*8.6, FL), 0.) for x in C_ for s in (1, -1)])
    for L_, y, w in ((A, 2.62, 2.95), (B, 7.95, 4.3), (C_, 8.6, 4.6)):
        for s in (1, -1):
            for i, x in enumerate(L_): block([(x-.36, s*y-w/2+.05), (x-.36, s*y+w/2-.05)], FL, FL+1.0, False); n = int(w/.62); [SEATS.append([round(x-.02, 2), round(s*y-w/2+.42+j*(w-.84)/(n-1), 2)]) for j in range(n)]
    # 성가책: 의자 등의 선반에 꽂힌 책
    r = np.random.default_rng(4)
    for x in A[1:]:
        for s in (1, -1): [P_('Cloth' if r.random() < .5 else 'Ink').box((x-.485, s*2.62+y, FL+.70+.035), (.11, .15, .03), r.random()*.3) for y in (-1.05, -.35, .35, 1.05) if r.random() < .6]
def lights():
    """기둥마다 수정 장식이 달린 벽등, 볼트 꼭대기의 고리등"""
    def sconce(p):
        p('Brass', True).lathe([(0, 0), (.09, .01), (.11, .05), (.05, .10), (.03, .32)], 10, (0, -.34, -.26)); p('Brass').beam((0, 0, -.05), (0, -.34, 0), .035, .035, 6); p('Brass', True).lathe([(.05, 0), (.10, .02), (.06, .05)], 10, (0, -.02, -.10))
        for i in range(5):
            t = -pi/2+(i-2)*.72; x, y = .25*cos(t), -.34+.25*sin(t); p('Brass').line([(0, -.34, -.10), (x*.6, -.34+(y+.34)*.6, -.16), (x, y, -.02)], .022, .022, 5); p('Crystal', True).lathe([(.015, -.03), (.055, -.01), (.06, .0), (.015, .0)], 8, (x, y, 0)); p('Wax', True).lathe([(.015, 0), (.015, .09)], 6, (x, y, 0)); p('Lamp', True).lathe([(0, .09), (.022, .105), (.020, .135), (0, .175)], 6, (x, y, 0)); [p('Crystal').lathe([(0, -.13), (.016, -.09), (0, -.04)], 4, (x*k, -.34+(y+.34)*k, -.02)) for k in (.82, 1.0, 1.14)]
    spots = [((x, s*4.02, 5.05), 0. if s > 0 else pi) for x in [X0+BAY*k for k in range(1, 6)] for s in (1, -1)]+[((x, s*3.88, 5.05), 0. if s > 0 else pi) for x in (XT0, XT1) for s in (1, -1)]+[((x, s*(AI-.42), 4.9), 0. if s > 0 else pi) for x in [X0+BAY*k for k in range(1, 6)] for s in (1, -1)]
    stamp('Sconce', sconce, G, spots); LAMPS.extend([[round(p[0], 2), round(p[1]+(-.34 if a == 0 else .34), 2), round(p[2]+.12, 2), 1.] for p, a in spots])
    def ringl(p):
        p('Iron').lathe([(.02, -.95), (.02, .3)], 5); [p('Iron', True).lathe([(r-.018, z), (r, z-.018), (r+.018, z), (r, z+.018), (r-.018, z)], 18) for r, z in ((.34, -.95), (.20, -.72))]
        for i in range(6): t = i*pi/3; p('Iron').beam((0, 0, -.62), (.34*cos(t), .34*sin(t), -.95), .018); p('Lamp', True).ball((.34*cos(t), .34*sin(t), -.89), .045, 8, 6)
    R = [((bayx(k), 0, VSP+VH-.3), 0.) for k in range(1, 6)]+[((46.1, 0, VSP+VH-.3), 0.), ((53.35, 0, VSP+VH-.3), 0.)]+[((46.1, s*8.4, VSP+VH-.3), 0.) for s in (1, -1)]+[((bayx(k), s*8.1, SPR+AVH-.25), 0.) for k in range(0, 6) for s in (1, -1)]+[((56.4, s*8.1, SPR+AVH-.25), 0.) for s in (1, -1)]+[((5.69, 0, 6.1), 0.)]; stamp('RingLamp', ringl, G, R); RINGS.extend([[round(p[0], 2), round(p[1], 2), round(p[2]-.9, 2), .8] for p, a in R])
def altar():
    # 바닥
    P_('Tile').add([(X0, -AI, FL), (58.3, -AI, FL), (58.3, AI, FL), (X0, AI, FL)], [[0, 1, 2, 3]], [(a*.7071-b*.7071, a*.7071+b*.7071) for a, b in ((X0, -AI), (58.3, -AI), (58.3, AI), (X0, AI))])
    for s in (1, -1): Q = [(XT0, s*AI), (XT1, s*AI), (XT1, s*GI), (XT0, s*GI)]; Q = Q if s > 0 else Q[::-1]; P_('Tile').add([(*q, FL) for q in Q], [[0, 1, 2, 3]], [(a*.7071-b*.7071, a*.7071+b*.7071) for a, b in Q])
    P_('Granite').span(X0-.02, X0+.4, -1.2, 1.2, FL, FL+.006)
    R = 4.45/cos(pi/10); ap = [(XC+R*cos((-90+36*i)*pi/180), R*sin((-90+36*i)*pi/180)) for i in range(6)]
    for i in range(3): x = 49.9+.36*i; P_('Marble').prism([(x, -4.05), *[(a, b) for a, b in ap], (x, 4.05)], FL+.16*i, FL+.16*(i+1), False)
    fl = FL+.48; P_('Carpet').prism([(50.75, -1.5), (57.2, -1.5), (57.2, 1.5), (50.75, 1.5)], fl, fl+.012, False); [P_('Carpet').span(49.9+.36*i+.02, 50.2+.36*i, -1.5, 1.5, FL+.16*(i+1), FL+.16*(i+1)+.012) for i in range(2)]
    # 신자들을 마주 보는 제대
    f = Face(G, (52.5, 0), -pi/2); P_('Marble').span(52.35, 53.35, -1.45, 1.45, fl, fl+.10); P_('Marble').span(52.5, 53.2, -1.25, 1.25, fl+.10, fl+.88); P_('Marble').span(52.35, 53.35, -1.42, 1.42, fl+.88, fl+1.0); P_('Cloth').span(52.33, 53.37, -.95, .95, fl+.80, fl+1.012); [orders(f, (c, .5, fl+.14, fl+.52, .28), [(.05, 0), (.04, .035), (0, .0), (0, -.05)], 'Gold', 6) for c in (-.93, -.31, .31, .93)]; [candle(52.6, y, fl+1.0, .22, .03, .12) for y in (-1.2, 1.2)]
    # 높은 제대: 대리석 단과 뾰족한 감실 지붕
    X = 58.55; [P_('Marble').span(X-1.0+i*.32, 60.1, -2.2+i*.22, 2.2-i*.22, fl+i*.16, fl+(i+1)*.16) for i in range(3)]; z = fl+.48; f = Face(G, (X+.25, 0), -pi/2); P_('Marble').span(X+.25, 59.95, -1.55, 1.55, z, z+.92); P_('Marble').span(X+.13, 60.0, -1.68, 1.68, z+.92, z+1.04); P_('Cloth').span(X+.11, X+.6, -1.25, 1.25, z+1.03, z+1.052)
    for c in (-1.16, -.58, 0, .58, 1.16): a = (c, .42, z+.12, z+.52, .26); orders(f, a, [(.06, 0), (.05, .04), (0, .0), (0, -.06)], 'White', 6); f.sheet('Gold', apath(*a), (), .003)
    z += 1.04; P_('Marble').span(59.15, 60.0, -1.6, 1.6, z, z+.42); P_('Gold').span(59.02, 59.2, -.24, .24, z+.05, z+.62); f = Face(G, (59.02, 0), -pi/2); f.box('Gold', -.17, .17, z+.12, z+.52, 0, .02); f.box('White', -.012, .012, z+.20, z+.46, .02, .03); f.box('White', -.08, .08, z+.35, z+.374, .02, .03)
    for y, w, h in ((-1.25, .56, 1.5), (-.68, .50, 1.9), (.68, .50, 1.9), (1.25, .56, 1.5)): f = Face(G, (59.35, y), -pi/2); f.box('Marble', -w/2, w/2, z+.42, z+h-.3, -.45, 0); a = (0, w*.55, z+.5, z+h-.85, .22); f.sheet('Gold', apath(*a), (), .004); orders(f, a, [(.05, 0), (.04, .035), (0, .005)], 'White', 6); pinnacle(P_, 59.57, y, z+h-.3, w*.85, .95, 'White', False); P_('Gold').ball((59.57, y, z+h+.70), .05, 8, 6)
    f = Face(G, (59.2, 0), -pi/2); a = (0, .74, z+.9, z+2.35, .62); f.box('Marble', -.55, .55, z+.42, z+.86, -.6, .06); f.sheet('Paint', apath(*a), (), -.52); p = P_('Paint'); [p.col.setdefault(i, (.10, .17, .40)) for i in range(len(p.f))]; orders(f, a, [(.14, .0), (.12, .06), (.02, .06), (0, 0), (0, -.52)], 'White', 8); f.sheet('Marble', [(-.55, z+.86), (.55, z+.86), (.55, z+3.0), (0, z+3.9), (-.55, z+3.0)], [apath(*a, .13)]); [f.pt('Gold').beam(f.P(s*.58, z+2.98, .03), f.P(0, z+3.96, .03), .06, .08) for s in (1, -1)]; [pinnacle(P_, 59.2, s*.58, z+2.9, .20, 1.0, 'White', False) for s in (1, -1)]; cross(P_, 59.22, 0, z+3.95, .55, 'Gold', pi/2, .04); mary(P_, 59.45, 0, z+.90, .92, pi); P_('Marble').span(59.3, 59.95, -.55, .55, z+.42, z+3.0) if 0 else None
    [candle(59.12, s*y, z+.42, .42, .026, .16) for s in (1, -1) for y in (.42, .92, 1.38)]
    # 독서대, 부활초, 의자, 옆의 작은 탁자
    P_('Marble').prism([(51.15+.24*cos(t), -2.75+.24*sin(t)) for t in np.arange(8)*pi/4], fl, fl+1.0); P_('Pew').add([(50.85, -3.05, fl+1.02), (50.85, -2.45, fl+1.02), (51.40, -2.45, fl+1.28), (51.40, -3.05, fl+1.28), (50.85, -3.05, fl+1.0), (50.85, -2.45, fl+1.0), (51.40, -2.45, fl+1.26), (51.40, -3.05, fl+1.26)], [[3, 2, 1, 0], [4, 5, 6, 7]]+[[i, (i+1) % 4, (i+1) % 4+4, i+4] for i in range(4)]); P_('Cloth').box((51.12, -2.75, fl+1.17), (.34, .42, .03)); P_('Brass', True).lathe([(.18, 0), (.19, .04), (.04, .08), (.035, .85), (.09, .92), (0, .92)], 12, (51.3, 2.7, fl)); P_('Wax', True).lathe([(.045, .92), (.045, 1.85), (0, 1.85)], 10, (51.3, 2.7, fl)); CANDLES.append([51.3, 2.7, fl+1.89, 1.])
    for s in (1, -1):
        for i in range(5): x = 53.1+i*.72; P_('Pew').span(x-.26, x+.26, *sorted((s*3.35, s*3.80)), fl+.40, fl+.46); P_('Pew').span(x-.28, x+.28, *sorted((s*3.80, s*3.86)), fl, fl+1.35); P_('Pew').beam((x-.28, s*3.83, fl+1.35), (x, s*3.83, fl+1.62), .06, .06); P_('Pew').beam((x+.28, s*3.83, fl+1.35), (x, s*3.83, fl+1.62), .06, .06); [P_('Pew').span(q-.03, q+.03, *sorted((s*3.38, s*3.84)), fl, fl+.68) for q in (x-.30, x+.30)]
        for y, h in ((4.45, 1.0),):      # 제단과 익랑 사이의 낮은 난간
            P_('Marble').span(50.9, 51.0, *sorted((s*3.0, s*4.0)), fl, fl+.0) if 0 else None
    cross(P_, 58.72, 0, 6.35+.0, .01, 'Gold', 0) if 0 else None
def pulpit():
    """나무 설교대: 여덟모 몸통, 뾰족한 지붕, 돌아 오르는 계단. 무늬는 새로 디자인했다"""
    x, y = 40.15, 3.35; oc = lambda r: [(x+r*cos(pi/8+i*pi/4), y+r*sin(pi/8+i*pi/4)) for i in range(8)]; z0, z1 = 2.75, 3.85; P_('WoodDark').prism(oc(.30), FL, 2.2); stack(P_, oc(.30), [(.16, FL), (.16, FL+.18), (0, FL+.34)], 'WoodDark'); stack(P_, oc(.30), [(0, 2.0), (.10, 2.15), (.36, 2.62), (.42, 2.66), (.42, 2.78)], 'Pew'); P_('Pew').prism(oc(.68), z0, z1); stack(P_, oc(.68), [(0, z1-.1), (.06, z1-.06), (.06, z1+.02), (0, z1+.02)], 'WoodDark')
    for i in range(8): t = i*pi/4; f = Face(G, (x+.68*cos(pi/8)*cos(t), y+.68*cos(pi/8)*sin(t)), t+pi/2); a = (0, .34, z0+.14, z0+.62, .22); f.sheet('WoodDark', apath(*a), (), .006); orders(f, a, [(.05, 0), (.04, .035), (0, .006)], 'Wood', 6); f.box('Wood', -.26, -.22, z0, z1, 0, .03); f.box('Wood', .22, .26, z0, z1, 0, .03); f.box('Gold', -.012, .012, z0+.26, z0+.62, .008, .02); f.box('Gold', -.07, .07, z0+.48, z0+.50, .008, .02)
    P_('WoodDark').span(x-.05, x+.05, y+.6, y+.72, 3.85, 5.8) ; zc = 5.75; P_('Pew').prism(oc(.86), zc, zc+.16); stack(P_, oc(.86), [(0, zc+.16), (.05, zc+.18), (.05, zc+.26), (0, zc+.26)], 'WoodDark'); P_('Pew').lathe([(.88, zc+.24), (.55, zc+.62), (.30, zc+1.15), (.05, zc+2.6)], 8, (x, y, 0), a0=pi/8); cross(P_, x, y, zc+2.55, .42, 'Gold', pi/2, .035)
    for i in range(8): t = pi/8+i*pi/4; X, Y = x+.84*cos(t), y+.84*sin(t); pinnacle(P_, X, Y, zc+.2, .11, .62, 'WoodDark', False); f = Face(G, (x+.80*cos(t+pi/8), y+.80*sin(t+pi/8)), t+pi/8+pi/2); f.sheet('Pew', [(-.33, zc+.2), (.33, zc+.2), (0, zc+.82)], (), .04); f.sheet('Pew', [(-.33, zc+.2), (.33, zc+.2), (0, zc+.82)], (), .02, True); [f.pt('Gold').beam(f.P(s*.34, zc+.22, .06), f.P(0, zc+.86, .06), .035) for s in (1, -1)]
    for i in range(8): t = pi*.98+i*.20; r = 1.25; X, Y = x+r*cos(t), y+r*sin(t); P_('Pew').box((x-1.05+.0-i*0 if 0 else x-.95-(7-i)*.24, y+.42, FL+.23*(i+1)-.03), (.28, .72, .05))
    for s in (.06, .78): P_('WoodDark').beam((x-.85-7*.24-.1, y+s, FL+.08), (x-.62, y+s, z0), .06, .22); P_('WoodDark').beam((x-.85-7*.24-.1, y+s, FL+1.0), (x-.62, y+s, z0+.95), .05, .07); [P_('WoodDark').beam((x-.95-(7-i)*.24, y+s, FL+.23*i+.1), (x-.95-(7-i)*.24, y+s, FL+.23*i+1.05), .03) for i in range(0, 8)]
    block(oc(.55), FL, 6); block([(x-2.8, y+.1), (x-.5, y+.1), (x-.5, y+.85), (x-2.8, y+.85)], FL, 4)
def loft():
    """성가대석과 오르간. 2026년에 오르간을 걷어 내기 전의 배치이며 오르간의 생김새는 새로 디자인했다"""
    g = 'InOrgan'; q = lambda m, sm=False: part(g, m, sm); xe = X0+BAY+.35; q('Pew').span(X0+.02, xe, -4.15, 4.15, 6.28, 6.62); q('Wood').add([(X0, -4.15, 6.625), (xe, -4.15, 6.625), (xe, 4.15, 6.625), (X0, 4.15, 6.625)], [[0, 1, 2, 3]]); f = Face(g, (xe, 0), pi/2)
    for x in (X0+1.6, X0+3.3): q('WoodDark').span(x, x+.18, -4.15, 4.15, 6.10, 6.28)
    f.box('Pew', -4.15, 4.15, 6.62, 7.55, -.08, 0); f.box('WoodDark', -4.15, 4.15, 7.52, 7.64, -.13, .06); f.box('WoodDark', -4.15, 4.15, 6.22, 6.66, -.08, .05); n = 14; st = 8.3/n
    for i in range(n): c = -4.15+st*(i+.5); a = (c, st-.16, 6.76, 7.12, .24); f.sheet('WoodDark', apath(*a), (), .004); orders(f, a, [(.045, 0), (.035, .035), (0, .004)], 'Wood', 6); f.box('Wood', c-st/2-.025, c-st/2+.025, 6.62, 7.52, 0, .05)
    for y in (-2.7, 2.7):     # 떠받치는 쇠기둥과 뾰족아치
        q('Pew', True).lathe([(.20, FL), (.20, FL+.14), (.12, FL+.26), (.10, FL+.34), (.10, 5.3), (.13, 5.38), (.20, 5.62), (.20, 5.70)], 12, (xe-.35, y, 0)); block([(xe-.5, y-.15), (xe-.2, y-.15), (xe-.2, y+.15), (xe-.5, y+.15)], FL, 5)
    fr = Face(g, (xe-.30, 0), pi/2)
    for a in ((0, 5.0, 5.70, 5.70, .001),): pass
    for c, w in ((0, 5.0), (-3.45, 1.1), (3.45, 1.1)): h = .50; P = [(c-w/2, 6.25), (c+w/2, 6.25), (c+w/2, 5.62)]+[(c+w/2-w*t, 5.62+h*(1-abs(2*t-1)**1.7)) for t in np.linspace(.02, .98, 14)]+[(c-w/2, 5.62)]; fr.sheet('Pew', P, (), 0); fr.sheet('Pew', P, (), -.12, True)
    # 오르간: 양쪽으로 나뉜 두 채와 가운데의 낮은 한 채
    def case(cx, cy, w, d, hs, z=6.62):
        q('Pew').span(cx-d/2, cx+d/2, cy-w/2, cy+w/2, z, z+2.1); f = Face(g, (cx+d/2, cy), pi/2); f.box('WoodDark', -w/2-.05, w/2+.05, z+2.02, z+2.16, 0, .08); n = len(hs); st = w/n
        for i in range(int(w/.5)): c = -w/2+w/int(w/.5)*(i+.5); a = (c, .32, z+.3, z+1.4, .28); f.sheet('WoodDark', apath(*a), (), .004); orders(f, a, [(.05, 0), (.04, .03), (0, .004)], 'Wood', 6)
        q('WoodDark').span(cx-d/2, cx-d/2+.1, cy-w/2, cy+w/2, z+2.1, z+2.1+max(hs)*.86)
        for i, h in enumerate(hs):
            c = -w/2+st*(i+.5); m = max(3, int(st/.135)); m += 1-m % 2; tower_ = i % 2 == 0
            for k in range(m): u = (k-(m-1)/2)/((m-1)/2 or 1); r = st*.46/m; hh = h*(1-.16*abs(u)) if tower_ else h*(.80+.12*abs(u)); y = c+u*st*.42; dep = .02+(.16*(1-u*u) if tower_ else 0); X = f.P(y, 0, dep); q('Pipe', True).lathe([(r*.35, z+2.16), (r, z+2.16+.42), (r, z+2.16+hh-.45)], 9, (X[0], X[1], 0)); q('Dark').lathe([(r*.9, z+2.16+hh-.45), (0, z+2.16+hh-.5)], 6, (X[0], X[1], 0)); f.box('Dark', y-r*.5, y+r*.5, z+2.16+.44, z+2.16+.50, dep+r*.86, dep+r+.004)
            for s in (-1, 1): f.box('Pew', c+s*st/2-.035, c+s*st/2+.035, z+2.1, z+2.16+h, -.3, .10)
            top = z+2.16+h; f.box('Pew', c-st/2, c+st/2, top-.42, top-.30, -.3, .16+(.10 if tower_ else 0)); f.box('WoodDark', c-st/2-.04, c+st/2+.04, top, top+.10, -.3, .16)
            f.sheet('Pew', [(c-st/2, top+.1), (c+st/2, top+.1), (c, top+.1+st*.95)], (), .10); f.sheet('Pew', [(c-st/2, top+.1), (c+st/2, top+.1), (c, top+.1+st*.95)], (), .02, True); [f.pt('Gold').beam(f.P(c+s*st/2, top+.10, .12), f.P(c, top+.12+st*.95, .12), .045) for s in (1, -1)]; pinnacle(q, *f.P(c-st/2, 0, .08)[:2], top+.08, .13, .75, 'WoodDark', False); pinnacle(q, *f.P(c+st/2, 0, .08)[:2], top+.08, .13, .75, 'WoodDark', False)
            for k in range(m-1): u = (k+.5-(m-1)/2)/((m-1)/2); f.pt('Gold').ball(f.P(c+u*st*.42, top-.50, .20 if tower_ else .06), .05, 6, 4)
    case(11.6, -3.18, 1.75, 1.3, [4.6, 3.5, 5.2]); case(11.6, 3.18, 1.75, 1.3, [5.2, 3.5, 4.6]); case(13.9, 0, 2.3, .55, [1.05, .75, 1.25, .75, 1.05], 5.55)
    q('Pew').span(12.35, 13.0, -.75, .75, 6.62, 7.75); q('White').span(12.10, 12.36, -.62, .62, 7.28, 7.32); q('White').span(12.02, 12.28, -.62, .62, 7.18, 7.22); q('Pew').span(11.45, 11.85, -.6, .6, 7.02, 7.08); [q('Pew').span(11.5, 11.8, s*.55-.03, s*.55+.03, 6.62, 7.02) for s in (1, -1)]
def stations():
    """십자가의 길 열네 자리: 숫자 없는 단순한 십자와 색 돌판. 모양은 새로 디자인했다"""
    for i in range(14):
        s = 1 if i < 7 else -1; j = i % 7
        if j < 5: f = Face(G, (bayx(j), s*AI), 0. if s > 0 else pi)
        else: f = Face(G, (XT0 if j == 5 else XT1, s*12.0), pi/2 if j == 5 else -pi/2)
        f.box('Marble', -.34, .34, 2.02, 2.86, 0, .04); f.box('Bronze', -.28, .28, 2.08, 2.72, .04, .055); k = .10*sin(i*1.3); f.bar('Gold', (-.10+k, 2.14), (.06+k, 2.66), .04, .055, .075); f.bar('Gold', (-.16+k, 2.50), (.17+k, 2.41), .035, .055, .075); P_('Bronze', True).ball(f.P(.12-k, 2.30, .06), .05, 7, 5); f.pt('Bronze').beam(f.P(.12-k, 2.25, .06), f.P(.15-k, 2.10, .06), .09, .05, 6); f.box('Gold', -.05, .05, 2.86, 2.90, 0, .05); f.box('Gold', -.012, .012, 2.86, 3.08, 0, .03); f.box('Gold', -.06, .06, 2.99, 3.012, 0, .03)
def nav():
    R = 4.3/cos(pi/10); ap = [(XC+R*cos((-90+36*i)*pi/180), R*sin((-90+36*i)*pi/180)) for i in range(6)]
    floor([(.2, -2.55), (X0+.1, -2.55), (X0+.1, 2.55), (.2, 2.55)], FL); floor([(X0, -AI), (58.3, -AI), (58.3, AI), (X0, AI)], FL); floor([(XT0, -GI), (XT1, -GI), (XT1, GI), (XT0, GI)], FL); floor([(50.6, -4.2), *ap, (50.6, 4.2)], FL+.48); floor([(49.8, -4.05), (50.75, -4.05), (50.75, 4.05), (49.8, 4.05)], FL, FL+.48, (49.8, 0), (50.7, 0))
    rc = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; floor(rc(-2.66, -1.35, -5.2, 5.2), 0, .74, (-2.66, 0), (-1.35, 0)); floor(rc(-1.36, 2.4, -4.95, 4.95), .74); floor(rc(-.3, .3, -2.4, 2.4), FL)      # 정문과 옆문의 계단
    for s in (1, -1): floor(rc(-1.36, 2.6, *sorted((s*4.94, s*6.2))), .74, 0, (0, s*4.95), (0, s*6.2)); floor(rc(4.15, 6.75, *sorted((s*2.5, s*3.52))), FL); floor(rc(3.4, 7.5, *sorted((s*3.5, s*4.9))), FL, 0, (0, s*3.5), (0, s*4.9)); [block([(x, s*2.55), (x, s*3.5)], 0, 6, False) for x in (4.12, 6.78)]
    sq = lambda x, y, r: block([(x+r*cos(t), y+r*sin(t)) for t in np.arange(6)*pi/3], FL, 9); [sq(X0+BAY*k, s*4.72, .62) for k in range(0, 6) for s in (1, -1)]; [sq(x, s*4.86, .85) for x in (XT0, XT1, XC) for s in (1, -1)]
    for s in (1, -1): block([(X0, s*1.25), (X0, s*AI), (XT0, s*AI), (XT0, s*GI), (XT1, s*GI), (XT1, s*AI), (58.0, s*AI), (58.0, s*4.6)], FL, 20, False); block([(2.0, s*1.2), (2.6, s*2.55), (4.15, s*2.55)], 0, 6, False); block([(6.75, s*2.55), (8.75, s*2.55), (8.75, s*1.25), (X0, s*1.25)], 0, 6, False); block([(XC, s*4.3), (54.6, s*4.6), (53.0, s*4.6)], FL, 9, False)
    block(ap, FL, 20, False); block([(52.35, -1.45), (53.35, -1.45), (53.35, 1.45), (52.35, 1.45)], FL, 2.6); block([(57.6, -2.2), (60, -2.2), (60, 2.2), (57.6, 2.2)], FL, 6)
def build():
    if not PARTS_READY: pass
    vaults(); plan_walls(); narthex(); apse(); altar(); pews(); pulpit(); loft(); lights(); stations(); nav(); return dict(lamps=LAMPS, rings=RINGS, candles=[[round(v, 3) for v in c] for c in CANDLES], seats=SEATS)
PARTS_READY = True
