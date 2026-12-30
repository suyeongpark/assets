"""성당의 바깥: 종탑, 측랑과 신랑의 벽, 익랑, 제단부와 그 뒤의 낮은 방, 지붕. 치수의 근거는 README에 적었다"""
from kit import *
from gothic import *
from glass import cell
import kit
G = 'Out'
P_ = lambda m, sm=False: part(G, m, sm)
P1 = lambda m, sm=False: part('Glass', m, sm)
class Side(Face):
    """신랑과 나란한 벽. s = 1이면 +y쪽, -1이면 -y쪽을 본다. A(x)로 x를 벽을 따라간 거리로 바꾼다"""
    def __init__(s, g, k, y): Face.__init__(s, g, (0, k*y), pi if k > 0 else 0.); s.k = k
    def A(s, x): return -x if s.k > 0 else x
    def R(s, x0, x1): return sorted((s.A(x0), s.A(x1)))
def roof(p, Q, m='Copper', back=True):
    """지붕면. Q의 첫 두 점이 처마(왼쪽, 오른쪽). 이음매가 물 흐르는 쪽으로 가게 그림을 붙인다"""
    Q = [np.array(q, float) for q in Q]; u = Q[1]-Q[0]; u /= np.linalg.norm(u); n = np.cross(Q[1]-Q[0], Q[2]-Q[1]); n /= np.linalg.norm(n); v = np.cross(n, u); UV = [((q-Q[0])@u, (q-Q[0])@v) for q in Q]; p(m).add(Q, [list(range(len(Q)))], UV)
    if back: p('CopperDark').add([q-n*.12 for q in Q], [list(range(len(Q)))[::-1]])
def seams(p, a, b, c, d, st=.5, h=.045):
    """지붕의 세로 이음매를 도드라지게 세운다. a-b 처마, d-c 마루"""
    a, b, c, d = (np.array(q, float) for q in (a, b, c, d)); n = max(1, int(np.linalg.norm(b-a)/st)); up = np.cross(b-a, d-a); up /= np.linalg.norm(up)
    for i in range(1, n): t = i/n; p('CopperSeam').beam(a+(b-a)*t+up*h*.4, d+(c-d)*t+up*h*.4, .035, h, 4, False)
def gutter(p, a, b, m='CopperDark'): p(m).beam(a, b, .20, .20, 4)
def pipe(p, x, y, z0, z1): p('CopperGreen', True).lathe([(.065, z0), (.065, z1)], 8, (x, y, 0)); [p('CopperGreen', True).lathe([(.065, 0), (.09, .02), (.09, .10), (.065, .12)], 8, (x, y, z)) for z in np.arange(z0+1.2, z1-.3, 2.2)]
ORD = rolls(.42, .0, 2, .075, .14, .14)+[(0, -.29)]          # 창 둘레의 몰딩
def window(f, T, back=-.44, front=-.28, sill='Granite', lab=.44, tooth=True, bar=.9):
    a = T['arch']; orders(f, a, ORD, 'BrickGray'); tracery(f, T, back, front); label(f, a, lab)
    if tooth: teeth(f, (a[0], a[1], a[2], a[3], a[4]), .40, 'BrickGray')
    c, w, z0 = a[:3]; f.box(sill, c-w/2-.45, c+w/2+.45, z0-.20, z0-.06, -.3, .10); slope(f, sill, c-w/2-.45, c+w/2+.45, z0-.06, z0+.05, .10, -.28); bars(f, T, (back+front)/2-.03, bar)
def hole(T, d=.42): a = T['arch']; return apath(*a, d)
def impost(f, a, prof, z, h=.14, m='Granite'):
    """아치가 시작하는 자리의 머리돌: 문설주의 단면을 조금 키워 세운다"""
    c, w = a[:2]
    for s in (1, -1):
        L = [(c+s*(w/2+d), x) for d, x in prof]; Q = [(p+(-s*.05), x+.05) for p, x in L]+[(c+s*(w/2+prof[-1][0]), prof[-1][1]-.1), (c+s*(w/2+prof[0][0]+.12), prof[-1][1]-.1), (c+s*(w/2+prof[0][0]+.12), prof[0][1]+.05)]
        q = [f.P(u, 0, v) for u, v in Q]; f.pt(m).prism([(v[0], v[1]) for v in q], z-h, z)
AW, CW, TW = split2(2.5, 3.42, 6.55, 2.08), split2(1.95, 13.62, 15.25, 1.55), split3(4.1, 6.3, 10.35, 3.55)
def quatre(f, m, a0, a1, z0, z1, d0, d1, n, slopez=0.):
    """네잎 구멍이 이어진 난간. slopez: 끝에서 높아지는 만큼"""
    st = (a1-a0)/n; h = z1-z0; zz = lambda a: z0+slopez*(a-a0)/(a1-a0)
    for i in range(n):
        c = a0+st*(i+.5); z = zz(c)+h/2; r = min(st, h)*.19; H = []; dz = slopez/n/2
        o = [(c-st/2, z-h/2-dz), (c+st/2, z-h/2+dz), (c+st/2, z+h/2+dz), (c-st/2, z+h/2-dz)]; k = r*.88
        q = [];
        for e in range(4):
            t0 = e*pi/2; x, y = k*cos(t0), k*sin(t0); q += [(c+x+r*.98*cos(t0+t), z+y+r*.98*sin(t0+t)) for t in np.linspace(-pi*.5-.12, pi*.5+.12, 7)]
        f.sheet(m, o, [q], d1); f.sheet(m, o, [q], d0, True); f.reveal(m, q, d0, d1)
    V = lambda z, d: [f.P(a0, zz(a0)+z, d), f.P(a1, zz(a1)+z, d)]
    for za, zb, e in ((-.10, .03, .05), (h-.03, h+.10, .07)): A, B, C, D = V(za, d1+e), V(zb, d1+e), V(zb, d0-e), V(za, d0-e); f.pt(m).add(A+B+C+D, [[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6], [6, 7, 1, 0], [1, 7, 5, 3], [0, 2, 4, 6]])
def aisle(s):
    f = Side(G, s, AO); A = f.A
    for k in range(5): glass(Side('Glass', s, AO), dict(lan=[(f.A(bayx(k))+c, w, a, b, h) for c, w, a, b, h in AW['lan']], cir=[(f.A(bayx(k))+c, z, r) for c, z, r in AW['cir']]), -.40, 'Stained', cell('aisle', (k if s > 0 else 4-k)+(0 if s > 0 else 5)))
    # 여섯째 칸: 옆문과 장미창
    a0, a1 = f.R(X0+BAY*5, XT0-.6); c = (a0+a1)/2; c = f.A(X0+BAY*5+2.35); door = (c, 1.15, FL, 2.45, 1.05); pr = rolls(.52, .0, 2, .07, .17, .16)+[(0, -.33), (0, -.75)]
    f.sheet('BrickRed', rect(a0, a1, 0, AEAVE), [apath(door[0], door[1], 0.02, *door[3:], .52), circ(c, 6.6, .95)]); orders(f, (c, 1.15, 0, 2.45, 1.05), pr, 'BrickGray'); label(f, door, .54); leaf2(f, door, -.42); f.box('Granite', c-1.10, c+1.10, .5, FL, AI-AO, 0); ringed(f, c, 6.6, .75, 'BrickGray', -.45, .02, .20); wheel(f, c, 6.6, .76, -.32); rose = dict(lan=[], cir=[(c, 6.6, .74)]); glass(Side('Glass', s, AO), rose, -.40, 'Stained', cell('rose', 0))
    f.box('Granite', a0, a1, 0, .62, 0, .10); bevel(f, 'Granite', a0, a1, .62, .72, .10, 0); f.box('Granite', c-1.0, c+1.0, 0, .75, 0, .9); f.box('Granite', c-1.0, c+1.0, 0, .56, .9, 1.25); f.box('Granite', c-1.0, c+1.0, 0, .37, 1.25, 1.6); f.box('Granite', c-1.0, c+1.0, 0, .18, 1.6, 1.95); corbels(f, a0, a1, AEAVE-.08)
    for x in (X0+BAY*5+.95+.1, XT0-1.15): buttress(f, f.A(x), .62, [(3.2, .72), (9.3, .55)], cap=.35)
    buttress(f, f.A(X0+BAY*5), .95, [(3.3, 1.15), (9.35, .86)], cap=.42); f.box('Granite', a0, a1, FL-.9, .02, -.7, 0)
def leaf2(f, a, d, m='DoorRed'):
    """두 짝의 뾰족한 나무 문. 띠쇠와 널판이 있다"""
    c, w, z0, zs, h = a; P = apath(c, w+.04, z0, zs, h, 0, 9); f.sheet(m, P, (), d); f.sheet(m, P, (), d-.05, True); n = int(w/.16); f.box(m, c-.035, c+.035, z0, zs+h*.93, d, d+.05)
    for i in range(1, n): x = c-w/2+w*i/n; t = abs(x-c); top = zs+h*.86*sqrt(max(0, 1-(t/(w/2))**1.6)); f.box('WoodDark', x-.008, x+.008, z0+.05, top, d, d+.012)
    f.box(m, c-w/2, c+w/2, zs-.06, zs+.10, d, d+.07)
    for z in (z0+.45, z0+1.45, zs-.28):
        for s in (1, -1): f.box('Iron', *sorted((c+s*w*.49, c+s*w*.09)), z-.03, z+.03, d, d+.022)
    [f.box('Brass', c+s*.09-.02, c+s*.09+.02, z0+.95, z0+1.22, d+.02, d+.07) for s in (1, -1)]
def wheel(f, c, z, r, d, m='BrickGray', n=8):
    """바퀴 모양 창살: 가운데 고리와 둘레의 작은 원들"""
    H = [circ(c, z, r*.20, 16)]+[circ(c+r*.62*cos(2*pi*(i+.5)/n), z+r*.62*sin(2*pi*(i+.5)/n), r*.205, 12) for i in range(n)]; f.sheet(m, circ(c, z, r, 32), H, d+.05)
    [f.reveal(m, h, d-.09, d+.05) for h in H]
def nave_bays():
    """측랑과 신랑의 한 칸. 좌우 열 칸이 같은 모양이다"""
    def aisle_bay(p):
        f = L(p); b = BAY/2; f.sheet('BrickRed', rect(-b, b, 0, AEAVE), [hole(AW)]); window(f, AW); string(f, -b, b, 3.30); corbels(f, -b, b, AEAVE-.08); f.box('Granite', -b, b, -.02, .62, 0, .10); bevel(f, 'Granite', -b, b, .62, .72, .10, 0)
    stamp('AisleBay', aisle_bay, G, [((bayx(k), s*AO, 0), pi if s > 0 else 0.) for k in range(5) for s in (1, -1)])
    def but(p): f = L(p); buttress(f, 0, .95, [(3.35, 1.15), (9.35, .86)], cap=.42); f.box('BrickGray', -.55, .55, 9.02, 9.12, 0, .92)
    stamp('Buttress', but, G, [((X0+BAY*k, s*AO, 0), pi if s > 0 else 0.) for k in range(1, 5) for s in (1, -1)])
    def clere(p):
        f = L(p); b = BAY/2; f.sheet('BrickRed', rect(-b, b, 12.6, NEAVE), [hole(CW, .36)]); a = CW['arch']; orders(f, a, rolls(.36, 0, 2, .065, .12, .12)+[(0, -.25)], 'BrickGray'); tracery(f, CW, -.40, -.24, wd=.085); label(f, a, .38, .12, .09); teeth(f, a, .34, 'BrickGray', .14, .24); f.box('Granite', -1.35, 1.35, 13.40, 13.56, -.3, .08); bars(f, CW, -.35, .75); corbels(f, -b, b, NEAVE-.08, st=.58)
    stamp('ClereBay', clere, G, [((bayx(k), s*YO, 0), pi if s > 0 else 0.) for k in range(6) for s in (1, -1)]+[((53.35, s*YO, 0), pi if s > 0 else 0.) for s in (1, -1)])
    def pil(p): f = L(p); f.box('BrickGray', -.40, .40, 12.8, 16.75, 0, .34); slope(f, 'BrickGray', -.40, .40, 16.75, 17.05, .34, .05)
    stamp('Pilaster', pil, G, [((X0+BAY*k, s*YO, 0), pi if s > 0 else 0.) for k in range(1, 6) for s in (1, -1)])
    for s in (1, -1):
        for k in range(7):
            x = bayx(k) if k < 6 else 53.35; f = Side('Glass', s, YO); glass(f, dict(lan=[(f.A(x)+c, w, a, b, h) for c, w, a, b, h in CW['lan']], cir=[(f.A(x)+c, z, r) for c, z, r in CW['cir']]), -.36, 'Stained', cell('clere', k+(3 if s > 0 else 0)))
        for k in range(1, 6): x = X0+BAY*k+.58; pipe(P_, x, s*(YO+.10), 13.2, 17.4); pipe(P_, x+.10, s*(AO+.10), 0., 9.9)
def roofs():
    e = AEAVE+.12; xe0, xe1 = 9.95, 40.85
    for s in (1, -1):
        o = lambda x, y, z: (x, s*y, z); q = lambda *P: [o(*p) for p in (P if s < 0 else (P[1], P[0], P[3], P[2]))]
        R = q((xe0, 12.38, e), (xe1, 12.38, e), (xe1, YO, 13.05), (xe0, YO, 13.05)); roof(P_, R); seams(P_, *R); gutter(P_, o(xe0, 12.42, e-.04), o(xe1, 12.42, e-.04)); P_('CopperDark').span(xe0, xe1, *sorted((s*AO, s*12.38)), e-.16, e-.06)
        R = q((XT1+.6, 12.38, e), (58.55, 12.38, e), (58.55, YO, 13.05), (XT1+.6, YO, 13.05)); roof(P_, R); seams(P_, *R); gutter(P_, o(XT1+.6, 12.42, e-.04), o(58.55, 12.42, e-.04))
        # 신랑과 익랑의 지붕. 만나는 골에서 비스듬히 잘라, 지붕이 볼트 속으로 들어가지 않게 한다
        yo = YO+.48; xm = (XT0+XT1)/2; h = (XT1-XT0)/2+.6+.35; ye = NEAVE+.08; xa, xb = xm-h, xm+h
        def tri_seam(E0, E1, A, st=.5):      # 처마 E0-E1, 꼭대기 A로 좁아지는 면의 이음매
            E0, E1, A = (np.array(v, float) for v in (E0, E1, A)); up = np.cross(E1-E0, A-E0); up /= np.linalg.norm(up); u = (E1-E0)/np.linalg.norm(E1-E0); L_ = np.linalg.norm(E1-E0); ap = (A-E0)@u; foot = E0+u*ap; v = A-foot
            for i in range(1, int(L_/st)+1):
                a = i*st; k = a/ap if a < ap else (L_-a)/(L_-ap) if L_ > ap else 0
                if .03 < k: q = E0+u*a; P_('CopperSeam').beam(q+up*.018, q+v*min(1, k)+up*.018, .035, .045, 4, False)
        for (p0, p1, r1, r0) in (((8.95, yo, ye), (xa, yo, ye), (xa, 0, RIDGE), (8.95, 0, RIDGE)), ((xb, yo, ye), (XC, yo, ye), (XC, 0, RIDGE), (xb, 0, RIDGE))): R = q(p0, p1, r1, r0); roof(P_, R); seams(P_, *R); gutter(P_, o(p0[0], yo+.05, NEAVE+.02), o(p1[0], yo+.05, NEAVE+.02)); P_('CopperDark').span(p0[0], p1[0], *sorted((s*YO, s*yo)), NEAVE-.10, NEAVE)
        for x0 in (xa, xb): T = [o(x0, yo, ye), o(xm, 0, RIDGE), o(x0, 0, RIDGE)]; T = T if (x0 == xa) == (s < 0) else [T[0], T[2], T[1]]; U = [(v[0], abs(v[1])*1.41) for v in T]; P_('Copper').add(T, [[0, 1, 2]], U); P_('WoodDark').add([(v[0], v[1], v[2]-.12) for v in T], [[2, 1, 0]])
        for t in (1, -1): R = [(xm+t*h, s*yo, ye), (xm+t*h, s*(GO-.1), ye), (xm, s*(GO-.1), RIDGE), (xm, 0, RIDGE)]; R = R if s*t > 0 else [R[1], R[0], R[3], R[2]]; roof(P_, R); gutter(P_, (xm+t*(h+.04), s*5.9, NEAVE), (xm+t*(h+.04), s*(GO-.2), NEAVE)); [P_('CopperSeam').beam((xm+t*(h*max(0, 1-0)), y, ye+.02), (xm+t*h*max(0, 1-min(1, 1)) if y > yo else xm, y, RIDGE+.02), .035, .045, 4, False) for y in ()]; [P_('CopperSeam').beam((xm+t*h*(1 if abs(y) > yo else abs(y)/yo), y, ye+.02 if abs(y) > yo else RIDGE-(RIDGE-ye)*abs(y)/yo+.02), (xm, y, RIDGE+.02), .035, .045, 4, False) for y in np.arange(.5, GO-.2, .5)*s]; P_('CopperDark').beam((xm+t*h, s*yo, ye+.03), (xm, 0, RIDGE+.03), .16, .05)
        P_('CopperDark').beam((xm, 0, RIDGE+.04), (xm, s*(GO-.2), RIDGE+.04), .24, .16)
        # 측랑 지붕의 작은 박공 환기창
        def vent(p):
            f = L(p); w, z0, h = 1.55, e-.05, 1.25; f.pt('WoodDark').add([f.P(-w, z0, 0), f.P(w, z0, 0), f.P(0, z0+h, 0)], [[0, 1, 2]])
            for i in range(9): z = z0+.10+i*.12; a = w*(1-(z-z0)/h)-.08; f.box('WoodDark', -a, a, z, z+.035, 0, .05) if a > .05 else 0
            f.box('Pew', -.05, .05, z0, z0+h*.96, 0, .07); b = -(h+.10)*(12.38-YO)/(13.05-e); v = lambda a, z, d: f.P(a, z, d); W = w+.30
            for t in (1, -1): Q = [v(t*W, z0-.12, .28), v(0, z0+h+.12, .28), v(0, z0+h+.12, b), v(t*W, z0-.12, .10)]; Q = Q if t < 0 else Q[::-1]; Q = [Q[1], Q[2], Q[3], Q[0]] if 0 else Q; f.pt('Copper').add(Q, [[0, 1, 2, 3]]); f.pt('CopperDark').add([q-np.array([0, 0, .10]) for q in Q], [[3, 2, 1, 0]]); f.pt('CopperDark').beam(f.P(t*W, z0-.14, .30), f.P(0, z0+h+.12, .30), .10, .16)
            q = f.P(0, z0+h+.15, .26); cross(p, q[0], q[1], q[2], .55, 'CopperDark', f.a)
        stamp(f'Vent{s}', vent, G, [((bayx(k), s*12.40, 0), pi if s > 0 else 0.) for k in (0, 2, 4)])
    P_('CopperDark').beam((8.9, 0, RIDGE+.05), (XC, 0, RIDGE+.05), .26, .18)
def front():
    """측랑 앞벽: 비스듬한 난간, 옆문, 모서리의 버팀벽과 작은 뾰족탑"""
    x = 9.2
    for s in (1, -1):
        f = Face(G, (x, 0), -pi/2); c = -s*8.55; door = (c, 1.5, FL, 2.85, 1.45); pr = rolls(.62, 0, 3, .07, .155, .15)+[(0, -.46), (0, -.75)]; y0, y1 = 5.2, AO; zt = lambda y: 13.45-(y-y0)/(y1-y0)*2.65; Q = [(-s*y0, 0), (-s*y1, 0), (-s*y1, zt(y1)), (-s*y0, zt(y0))]; Q = Q if s < 0 else Q[::-1]
        f.sheet('BrickRed', Q, [apath(c, 1.5, .02, 2.85, 1.45, .62)]); orders(f, (c, 1.5, 0, 2.85, 1.45), pr, 'BrickGray'); label(f, door, .64); teeth(f, (c, 1.5, 0, 2.85, 1.45), .60, 'BrickGray', .14, .24)
        # 문: 위쪽은 판, 아래는 두 짝 문
        f.sheet('DoorRed', apath(c, 1.54, 3.05, 3.05, 1.24, 0, 9)[1:-1], (), -.50); f.sheet('DoorRed', apath(c, 1.54, 3.05, 3.05, 1.24, 0, 9)[1:-1], (), -.55, True); f.box('Granite', c-.80, c+.80, 2.90, 3.08, -.50, -.36); f.box('DoorRed', c-.77, c+.77, FL, 2.90, -.52, -.48)
        for t in (1, -1):
            for za, zb in ((FL+.12, FL+.85), (FL+.97, 2.80)): f.box('WoodDark', *sorted((c+t*.08, c+t*.70)), za, zb, -.48, -.465); f.box('DoorRed', *sorted((c+t*.14, c+t*.64)), za+.06, zb-.06, -.465, -.445)
            f.box('Brass', *sorted((c+t*.05, c+t*.085)), FL+.95, FL+1.25, -.47, -.42)
        ringed(f, c, 3.62, .20, 'DoorRed', -.50, -.45, .05, 16)
        string(f, *sorted((-s*6.2, -s*11.2)), 9.6); f.box('Granite', *sorted((-s*5.4, -s*AO)), 0, .62, 0, .12); bevel(f, 'Granite', *sorted((-s*5.4, -s*AO)), .62, .72, .12, 0)
        a0, a1 = -s*6.15, -s*11.15; z0, z1 = zt(6.15)+.12, zt(11.15)+.12
        if a0 < a1: quatre(f, 'Granite', a0, a1, z0, z0+.62, -.45, -.12, 9, z1-z0)
        else: quatre(f, 'Granite', a1, a0, z1, z1+.62, -.45, -.12, 9, z0-z1)
        f.box('BrickGray', *sorted((-s*5.2, -s*AO)), 9.0, 9.05, -.7, 0)
        for t, zz in ((0, 0),): V = [f.P(-s*y0, zt(y0), 0), f.P(-s*y1, zt(y1), 0), f.P(-s*y1, zt(y1), -.72), f.P(-s*y0, zt(y0), -.72)]; f.pt('Granite').add(V, [[3, 2, 1, 0] if s > 0 else [0, 1, 2, 3]]); b = [f.P(-s*y0, zt(y0), -.72), f.P(-s*y1, zt(y1), -.72), f.P(-s*y1, 9.6, -.72), f.P(-s*y0, 9.6, -.72)]; f.pt('BrickRed').add(b, [[3, 2, 1, 0] if s > 0 else [0, 1, 2, 3]])
        # 모서리 버팀벽: 앞으로 하나, 옆으로 하나
        buttress(f, -s*11.42, 1.05, [(3.6, 1.35), (8.0, 1.0), (10.3, .70)], cap=.45); g = Side(G, s, AO); buttress(g, g.A(x+.5), 1.05, [(3.6, 1.35), (8.0, 1.0), (10.3, .70)], cap=.45)
        P_('BrickGray').span(x-.02, x+1.02, *sorted((s*10.92, s*(AO+.02))), 9.4, 12.0); P_('Granite').span(x-.10, x+1.10, *sorted((s*10.84, s*(AO+.10))), 11.95, 12.12)
        for dx, dy in ((.24, 11.66), (.78, 11.16)): P_('BrickGray').box((x+dx, s*dy, 12.45), (.46, .46, .70)); pinnacle(P_, x+dx, s*dy, 12.78, .50, 1.15, cross=False); [P_('CopperDark').box((x+dx+a, s*dy+b, 13.80), (.10, .10, .14)) for a, b in ((.1, 0), (-.1, 0), (0, .1), (0, -.1))]; P_('CopperDark').ball((x+dx, s*dy, 14.0), .10, 6, 4)
        # 옆문 앞의 계단과 문턱. 문턱은 벽 두께만큼 깊어 문 밑에 틈이 없다
        f.box('Granite', c-1.37, c+1.37, .5, FL, x-X0, 0)
        for i in range(4): f.box('Granite', c-1.35-.32*i, c+1.35+.32*i, 0, .75-.185*i, 0, 1.15+.36*i)
def tower():
    cx, hw = 5.45, 3.45; F0 = {'w': Face(G, (cx-hw, 0), -pi/2), 's': Face(G, (cx, -hw), 0.), 'n': Face(G, (cx, hw), pi), 'e': Face(G, (cx+hw, 0), pi/2)}
    BW = 2.45
    for k, f in F0.items():
        if k == 'e': f.sheet('BrickRed', rect(-hw, hw, 17., 23.9)); string(f, -hw, hw, 19.3); string(f, -hw, hw, 23.95); clock(f, k); continue
        side = k != 'w'; door = (0, 2.3, 0, 2.95, 1.95) if not side else (0, 2.5, 0, 2.95, 2.0); pd = rolls(.60, 0, 3, .07, .15, .16)+[(0, -.50), (0, -1.2)] if side else [(1.12, 0), (1.12, -.02)]
        f.sheet('BrickRed', rect(-hw, hw, 0, 23.9), [apath(0, door[1], 0.02, *door[3:], .60 if side else 1.12), apath(*TWIN['arch'], .48), circ(0, 21.55, 1.24, 40)]); g = Face('Glass', f.o, f.a); a = TWIN['arch']; orders(f, a, rolls(.48, 0, 3, .07, .12, .13)+[(0, -.40)], 'BrickGray'); tracery(f, TWIN, -.56, -.39, wd=.11); label(f, a, .50, .14, .11, low=.6); teeth(f, a, .46, 'BrickGray'); bars(f, TWIN, -.50, .95); glass(g, TWIN, -.52, 'Stained', cell('tower', 0)); f.box('Granite', -2.0, 2.0, 7.45, 7.62, -.3, .12); slope(f, 'Granite', -2.0, 2.0, 7.62, 7.80, .12, -.38)
        string(f, -hw, hw, 19.3); string(f, -hw, hw, 23.95); string(f, -hw, hw, 7.35) if side else 0; clock(f, k)
        if side: orders(f, door, pd, 'BrickGray'); impost(f, door, pd, 2.95); label(f, (0, 2.5, FL, 2.95, 2.0), .62); teeth(f, door, .58, 'BrickGray', .14, .24); [f.box('Granite', s*1.62-.17, s*1.62+.17, FL-.15, FL+.42, .25, .6) for s in (1, -1)]
        for s in (1, -1):
            if side and s*(1 if k == 's' else -1) > 0: continue      # 뒤쪽 모서리는 계단탑이 선다
            buttress(f, s*2.95, 1.0, [(7.6, 1.95), (12.7, 1.45), (19.3, 1.0), (24.0, .55)] if not side else [(7.6, 1.45), (12.7, 1.10), (19.3, .80), (24.0, .42)], cap=.5); f.box('BrickGray', *sorted((s*2.45, s*hw)), 0, 23.7, 0, .10)
    # 정문: 버팀벽 사이를 채운 앞판, 여러 겹의 아치, 뾰족한 박공
    f = Face(G, (.62, 0), -pi/2); d = (0, 2.3, 0, 2.95, 1.95); o = apath(0, 2.3, 0, 2.95, 1.95, 1.42); top = 5.55; f.sheet('BrickRed', rect(-BW, BW, 0, top), [[(max(-BW+.01, min(BW-.01, x)), z) for x, z in o]])
    dd = 1.42; z = 0.
    for i in range(6): m = 'BrickGray' if i % 2 else 'BrickRed'; r = .085; prof = [(dd, z), (dd-.03, z-.0)]+[(dd-.125+r*cos(t), z-.125+r*sin(t)) for t in np.linspace(.2, pi*.5+1.1, 6)]+[(dd-.235, z-.235)]; orders(f, d, prof, m, 11); dd -= .235; z -= .235
    orders(f, d, [(dd, z), (0, z-.02), (0, z-.35)], 'BrickGray', 11); pr = [(1.42-.235*i, -.235*i) for i in range(7)]; pr = [q for i in range(6) for q in (pr[i], (pr[i+1][0], pr[i][1]))]+[(0, -1.45), (0, -1.75)]; impost(f, d, pr, 2.95, .16)
    for s in (1, -1):       # 박공의 비탈 갓돌, 그 위의 잎 장식
        a, b = (s*2.40, 3.95), (0, 7.75); f.pt('Granite').beam(f.P(a[0], a[1], .12), f.P(b[0], b[1], .12), .26, .34); f.pt('BrickGray').beam(f.P(a[0]*.93, a[1]+.02, .05), f.P(b[0], b[1]-.32, .05), .14, .16)
        for i in range(1, 7): t = i/7; q = f.P(a[0]*(1-t), a[1]+(b[1]-a[1])*t+.22, .12); f.pt('Granite', True).ball(q, .095, 6, 4, (.9, 1.2, 1.1))
    f.sheet('BrickGray', [(-1.45, top-.05), (1.45, top-.05), (0, 7.6)], [circ(0, 6.75, .20, 14), circ(-.30, 6.22, .20, 14), circ(.30, 6.22, .20, 14)], .02); [ringed(f, x, zz, .19, 'Granite', -.12, .05, .06, 14) for x, zz in ((0, 6.75), (-.30, 6.22), (.30, 6.22))]; f.sheet('BrickIn', [(-1.3, top), (1.3, top), (0, 7.3)], (), -.12); f.sheet('BrickGray', [(-1.45, top-.05), (1.45, top-.05), (0, 7.6)], (), -.25, True); q = f.P(0, 7.78, .10); cross(P_, q[0], q[1], q[2], 1.0, 'Granite', pi/2, .10)
    f.box('Granite', -BW, BW, top-.02, top+.10, -1.38, .10); corbels(f, -BW, -1.45, top-.02, st=.40); corbels(f, 1.45, BW, top-.02, st=.40)
    for s in (1, -1): quatre(f, 'Granite', *sorted((s*1.30, s*2.45)), top+.18, top+.72, -.16, .0, 2); [pinnacle(P_, .70, s*y, top+.80, .20, .55, 'Granite', False) for y in (1.55, 2.0, 2.42)]
    f.box('Granite', -4.9, 4.9, 0, .72, -1.36, -1.30) if 0 else None
    # 시계가 있는 층 위: 종을 단 층
    H = 3.2; z0, z1 = 23.95, 30.5; BL = dict(lan=[(s*.74, 1.12, 24.75, 27.75, 1.25) for s in (1, -1)], cir=[]); P_('Granite').span(cx-hw, cx+hw, -hw, hw, z0-.07, z0+.01)      # 아래층 벽과 안으로 들어선 종루 벽 사이의 턱
    for k, a, o in (('w', -pi/2, (cx-H, 0)), ('s', 0., (cx, -H)), ('n', pi, (cx, H)), ('e', pi/2, (cx+H, 0))):
        f = Face(G, o, a); f.sheet('BrickRed', rect(-H, H, z0, z1), [apath(*l, .30) for l in BL['lan']]); f.box('BrickGray', -1.75, 1.75, 24.42, 24.62, 0, .14); f.box('BrickGray', -.15, .15, 24.62, 27.6, -.2, .06)
        for l in BL['lan']:
            orders(f, l, rolls(.30, 0, 2, .06, .11, .12)+[(.0, -.30), (0, -.62)], 'BrickGray'); label(f, l, .30, .11, .10, low=.5); z = 24.75
            while z < 28.7:
                w = .56 if z < 27.6 else .56*sqrt(max(.02, 1-((z-27.6)/1.4)**1.5)); V = [f.P(l[0]+s*w, z+dz, d) for dz, d in ((0, -.12), (.03, -.12), (.42, -.50), (.39, -.50)) for s in (-1, 1)]; f.pt('WoodDark').add(V, [[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6], [6, 7, 1, 0]]); z += .40
        for s in (1, -1): f.box('BrickGray', *sorted((s*2.42, s*H)), z0, z1-.55, 0, .14)
        corbels(f, -H, H, z1-.28, st=.53, out=.13); f.box('Granite', -H-.2, H+.2, z1-.20, z1, 0, .30); f.box('CopperDark', -H-.42, H+.42, z1, z1+.14, -.2, .42)
    P_('CopperDark').prism(rect(cx-H-.3, cx+H+.3, -H-.3, H+.3), z1+.10, z1+.16)
    crown(cx, z1+.14)
    # 계단탑
    for s in (1, -1):
        c = (8.9, s*4.95); r = 1.42/cos(pi/8); oc = lambda k: [(c[0]+k*cos(pi/8+i*pi/4), c[1]+k*sin(pi/8+i*pi/4)) for i in range(8)]; outline(P_, oc(r*1.06), 0, .75, 'Granite', top=True); outline(P_, oc(r), .75, 20.4, 'BrickGray')
        for z in (7.4, 12.8, 19.4): stack(P_, oc(r), [(0, z-.22), (.05, z-.22), (.12, z-.10), (.12, z), (0, z+.10)], 'BrickGray')
        stack(P_, oc(r), [(0, 20.0), (.10, 20.12), (.10, 20.30), (.22, 20.36), (.22, 20.52), (.30, 20.56), (.30, 20.66)], 'CopperDark'); P_('Scale').lathe([(r*1.22, 20.62), (r*1.05, 20.95), (.12, 24.1)], 8, (*c, 0), a0=pi/8); P_('CopperDark').lathe([(.16, 24.0), (.20, 24.12), (.08, 24.3)], 8, (*c, 0)); cross(P_, *c, 24.25, .75, 'CopperDark', pi/2)
        for i in range(8):
            t = i*pi/4
            if cos(t) < .3 and s*sin(t) > -.3 or 1:
                f = Face(G, (c[0]+1.42*cos(t), c[1]+1.42*sin(t)), t+pi/2); [f.box('Dark', -.11, .11, z, z+.95, -.0, .012) for z in ((18.2, 19.55-1.6) if 0 else (18.05,))]
                if i % 2 == 0: [f.box('Dark', -.12, .12, z, z+1.0, 0, .012) for z in (3.0, 9.4, 14.6)]
def clock(f, k):
    """시계: 흰 테와 옅은 판, 숫자 눈금. 바늘은 따로 둔다(HANDS에 자리를 적는다)"""
    ringed(f, 0, 21.55, 1.02, 'BrickGray', -.30, .03, .22, 40); mould(f, [circ(0, 21.55, r, 40) for r in (1.03, 1.0, .90, .86)], [-.16, -.06, -.06, -.14], 'White', closed=True); f.sheet('Dial', circ(0, 21.55, .90, 40), (), -.13); HANDS.append([[round(float(v), 3) for v in f.P(0, 21.55, -.10)], round(f.a, 4)])
    for i in range(12): t = i*pi/6; f.bar('Ink', (.80*sin(t), 21.55+.80*cos(t)), (.62*sin(t), 21.55+.62*cos(t)), .055 if i % 3 else .10, -.13, -.115)
    for i in range(60): t = i*pi/30; f.bar('Ink', (.845*sin(t), 21.55+.845*cos(t)), (.82*sin(t), 21.55+.82*cos(t)), .012, -.13, -.118) if i % 5 else None
    f.box('Ink', -.05, .05, 21.50, 21.60, -.13, -.09); g = f.g; f.g = 'Hands'; f.bar('Ink', (0, 21.55), (.30, 21.83), .075, -.118, -.105); f.bar('Ink', (0, 21.55), (-.10, 22.28), .05, -.105, -.092); f.g = g      # 화면에서는 바늘이 돌아가므로 Hands 묶음을 읽지 않는다
HANDS = []; TWIN = split2(2.75, 7.75, 14.6, 2.7)
def crown(cx, z0):
    """종탑의 머리: 네 귀퉁이의 작은 정자, 가운데 박공창, 여덟모 뾰족지붕"""
    def pav(p):      # 귀퉁이의 정자. 네 기둥과 뾰족아치
        w = .72; h = 1.55; p('BrickGray').box((0, 0, .16), (1.62, 1.62, .32))
        for a in range(4):
            f = L(p, (sin(a*pi/2)*w, -cos(a*pi/2)*w), a*pi/2); arch_ = (0, .72, .32, 1.35, .72); f.sheet('BrickRed', rect(-w, w, .32, 2.55), [apath(*arch_, .10)]); orders(f, arch_, [(.10, .02), (0, .02), (0, -.22)], 'BrickGray', 6); label(f, arch_, .12, .10, .08, low=.1); f.box('BrickGray', -w-.02, -w+.20, .32, 2.2, 0, .05); f.box('BrickGray', w-.20, w+.02, .32, 2.2, 0, .05); f.sheet('BrickIn', rect(-w, w, .32, 2.5), [apath(*arch_)], -.22, True); f.box('Granite', -w-.12, w+.12, 2.42, 2.58, -.1, .14); f.box('CopperDark', -w-.16, w+.16, 2.58, 2.68, -.1, .20)
        k = .88*sqrt(2); p('Copper').lathe([(k, 2.66), (k*.70, 2.95), (.06, 5.55)], 4, a0=pi/4); p('CopperDark').lathe([(.10, 5.45), (.13, 5.55), (.05, 5.7)], 8); cross(p, 0, 0, 5.62, .60, 'CopperDark', pi/2)
        for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)): pinnacle(p, a*.74, b*.74, 2.66, .20, .75, cross=False)
    stamp('Pavilion', pav, G, [((cx+a*2.42, b*2.42, z0), 0.) for a in (1, -1) for b in (1, -1)])
    def dorm(p):     # 가운데의 박공창
        f = L(p); w = .86; a = (0, .92, .30, 1.55, .85); f.box('BrickGray', -w-.1, w+.1, 0, .30, -.9, .06); f.sheet('BrickRed', [(-w, .3), (w, .3), (w, 2.75), (0, 4.0), (-w, 2.75)], [apath(*a, .12)]); orders(f, a, [(.12, .02), (.04, .06), (0, 0), (0, -.35)], 'BrickGray', 7); label(f, a, .14, .11, .09, low=.1); f.sheet('Dark', rect(-.6, .6, .3, 2.6), (), -.5)
        for s in (1, -1):
            shaft(p, *f.P(s*.70, 0, .10)[:2], .11, .30, 1.85, 'BrickGray', 8); q = f.P(s*.70, 0, .10); p('Granite', True).lathe([(.12, 1.80), (.13, 1.86), (.19, 2.02), (.19, 2.12)], 8, (q[0], q[1], 0)); f.box('BrickGray', *sorted((s*.52, s*.90)), 2.10, 2.55, 0, .22); p('Granite').beam(f.P(s*(w+.16), 2.62, .10), f.P(0, 4.12, .10), .20, .26); pinnacle(p, *f.P(s*.86, 0, .10)[:2], 2.55, .22, .85, cross=False)
            V = [f.P(s*(w+.05), 2.72, .02), f.P(0, 4.05, .02), f.P(0, 4.05, -2.3), f.P(s*(w+.05), 2.72, -1.6)]; p('CopperDark').add(V, [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]]); V = [f.P(s*w, .3, 0), f.P(s*w, 2.75, 0), f.P(s*w, 2.75, -1.6), f.P(s*w, .3, -1.6)]; p('BrickRed').add(V, [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]])
        q = f.P(0, 4.15, .10); cross(p, *q, .5, 'CopperDark', 0.)
    H = 2.95; stamp('Dormer', dorm, G, [((cx-H, 0, z0), -pi/2), ((cx, -H, z0), 0.), ((cx, H, z0), pi), ((cx+H, 0, z0), pi/2)])
    k = 1/cos(pi/8); P_('Copper').lathe([(3.0*k, z0+.05), (2.62*k, z0+1.6), (2.25*k, z0+3.5), (1.86*k, z0+5.4), (.17, 46.2)], 8, (cx, 0, 0), a0=pi/8)
    for i in range(8): t = pi/8+i*pi/4; c, s = cos(t), sin(t); P_('CopperDark').line([(cx+c*r, s*r, z) for r, z in ((3.02*k, z0+.05), (2.64*k, z0+1.6), (2.27*k, z0+3.5), (1.88*k, z0+5.4), (.18, 46.2))], .10, .10)
    P_('CopperDark', True).lathe([(.20, 46.0), (.30, 46.12), (.30, 46.3), (.16, 46.42), (.22, 46.55), (.10, 46.70), (.05, 46.85)], 10, (cx, 0, 0)); cross(P_, cx, 0, 46.70, 1.75, 'Iron', pi/2, .07)
    for s in (1, -1): P_('Iron').beam((cx, s*.12, 47.35), (cx, s*.42, 47.62), .04); P_('Iron').beam((cx, s*.42, 47.95), (cx, s*.12, 48.2), .04)
    def eye(p):      # 지붕 위쪽의 작은 창
        f = L(p); p('CopperDark').box((0, -.05, .45), (.62, 1.0, .9)); f.box('Dark', -.20, .20, .2, .78, .45, .57); [p('CopperDark').add([f.P(s*.46, .78, .72), f.P(0, 1.42, .72), f.P(0, 1.42, -.9), f.P(s*.46, .78, -.6)], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]]) for s in (1, -1)]; p('CopperDark').add([f.P(-.40, .85, .58), f.P(.40, .85, .58), f.P(0, 1.36, .58)], [[0, 1, 2]]); p('CopperDark').ball(f.P(0, 1.5, .70), .08, 6, 4)
    stamp('Eye', eye, G, [((cx+1.28*cos(t), 1.28*sin(t), z0+7.0), t+pi/2) for t in (pi/4, 3*pi/4, 5*pi/4, 7*pi/4)])
def transept():
    x0, x1 = XT0-.6, XT1+.6; xm = (x0+x1)/2; b = (x1-x0)/2
    for s in (1, -1):
        f = Face(G, (xm, s*GO), pi if s > 0 else 0.); a = TW['arch']; f.sheet('BrickRed', [(-b, 0), (b, 0), (b, NEAVE), (0, RIDGE+.35), (-b, NEAVE)], [hole(TW, .56)]); orders(f, a, rolls(.56, 0, 3, .075, .14, .14)+[(0, -.43)], 'BrickGray', 11); T = TW; tracery(f, T, -.60, -.42, wd=.12); label(f, a, .58, .15, .12, low=.5); teeth(f, a, .54, 'BrickGray'); bars(f, T, -.53, .95); f.box('Granite', -2.7, 2.7, 6.0, 6.18, -.4, .12); g = Face('Glass', f.o, f.a); glass(g, T, -.55, 'Stained', cell('transept', 0 if s > 0 else 1))
        string(f, -b, b, 5.55); f.box('Granite', -b, b, 0, .62, 0, .12); bevel(f, 'Granite', -b, b, .62, .72, .12, 0)
        for t in (1, -1):
            buttress(f, t*(b-.5), 1.0, [(5.6, 1.05), (10.4, .85), (15.6, .60)], cap=.5); f.pt('Granite').beam(f.P(t*(b+.1), NEAVE-.05, -.1), f.P(0, RIDGE+.42, -.1), .22, .50); f.pt('BrickGray').beam(f.P(t*(b-.35), NEAVE-.15, .08), f.P(0, RIDGE-.10, .08), .16, .24)
            w = Face(G, (x1 if t > 0 else x0, s*(GO-.5)), pi/2 if t > 0 else -pi/2); buttress(w, 0, 1.0, [(5.6, .95), (10.4, .75), (15.6, .5)], cap=.5); xx = xm+t*(b-.45); P_('BrickGray').span(xx-.52, xx+.52, *sorted((s*(GO-.99), s*(GO+.05))), 15.6, 19.2); P_('Granite').span(xx-.60, xx+.60, *sorted((s*(GO-1.07), s*(GO+.13))), 18.0, 18.16)
            for d in (.26, -.26): P_('BrickGray').box((xx+d, s*(GO-.47+.26*(1 if d > 0 else -1)), 19.4), (.44, .44, .9)); pinnacle(P_, xx+d, s*(GO-.47+.26*(1 if d > 0 else -1)), 19.8, .50, 1.05, cross=False); P_('CopperDark').ball((xx+d, s*(GO-.47+.26*(1 if d > 0 else -1)), 20.9), .10, 6, 4)
            h = Face(G, (x1 if t > 0 else x0, 0), pi/2 if t > 0 else -pi/2); A = lambda y: y*(1 if t > 0 else -1); h.sheet('BrickRed', rect(*sorted((A(s*YO), A(s*GO))), 9.75, NEAVE)); h.sheet('BrickRed', rect(*sorted((A(s*AO), A(s*GO))), 0, 9.75)); corbels(h, *sorted((A(s*(YO+.2)), A(s*(GO-1.)))), NEAVE-.08, st=.58)
        q = f.P(0, RIDGE+.6, -.1); P_('Granite').box(q, (.40, .40, .5)); cross(P_, q[0], q[1], q[2]+.2, 1.1, 'Granite', 0., .13)
def small(f, c, z0=3.1, w=.80, zs=4.35, h=.75, g=True):
    """낮은 방의 뾰족한 작은 창. 회색 벽돌로 둘렀다"""
    a = (c, w, z0, zs, h); orders(f, a, [(.30, 0), (.30, .04), (.05, .04), (0, 0), (0, -.35)], 'BrickGray', 7); teeth(f, a, .28, 'BrickGray', .12, .22, .03); f.box('Granite', c-w/2-.3, c+w/2+.3, z0-.16, z0, -.3, .10); f.sheet('PaneWarm', apath(*a, .02, 7), (), -.30); f.box('Iron', c-.015, c+.015, z0, zs+h, -.30, -.26); [f.box('Iron', c-w/2, c+w/2, z-.012, z+.012, -.30, -.26) for z in (z0+.45, z0+.9, z0+1.35)]
    return apath(*a, .28, 7)
def apse():
    R = YO/cos(pi/10); An = [(-90+36*i)*pi/180 for i in range(6)]; V = [(XC+R*cos(t), R*sin(t)) for t in An]; LT = lambda i: dict(arch=(0, 1.22, 8.35, 14.75, 1.42), lan=[(0, 1.22, 8.35, 14.75, 1.42)], cir=[])
    for i in range(5):
        p, q = V[i], V[i+1]; f = Face.of(G, p, q); w = hypot(q[0]-p[0], q[1]-p[1])/2; f.o = np.array([(p[0]+q[0])/2, (p[1]+q[1])/2, 0.]); a = LT(i)['arch']; f.sheet('BrickRed', rect(-w, w, 6.2, NEAVE), [apath(*a, .34)]); orders(f, a, rolls(.34, 0, 2, .065, .12, .12)+[(0, -.25), (0, -.44)], 'BrickGray'); label(f, a, .36, .11, .09); teeth(f, a, .32, 'BrickGray', .12, .22); bars(f, LT(i), -.36, .9); f.box('Granite', -1.0, 1.0, 8.12, 8.28, -.3, .10); g = Face('Glass', f.o, f.a); glass(g, LT(i), -.40, 'Stained', cell('apse', i)); corbels(f, -w, w, NEAVE-.08, st=.55); string(f, -w, w, 7.95)
        e0, e1 = (XC+(R+.52)*cos(An[i]), (R+.52)*sin(An[i])), (XC+(R+.52)*cos(An[i+1]), (R+.52)*sin(An[i+1])); roof(P_, [(*e0, NEAVE+.08), (*e1, NEAVE+.08), (XC, 0, RIDGE)]); gutter(P_, (*e0, NEAVE), (*e1, NEAVE)); P_('CopperDark').beam((*e0, NEAVE+.12), (XC, 0, RIDGE+.04), .12, .10)
    P_('CopperDark').beam((XC+(R+.52)*cos(An[5]), (R+.52), NEAVE+.12), (XC, 0, RIDGE+.04), .12, .10); P_('CopperDark').lathe([(.22, RIDGE-.1), (.26, RIDGE+.2), (.08, RIDGE+.5)], 8, (XC, 0, 0)); cross(P_, XC, 0, RIDGE+.4, 1.1, 'Iron', pi/2, .07)
    for i, (t, v) in enumerate(zip(An, V)): f = Face(G, v, t+pi/2); buttress(f, 0, .78, [(16.7, .62)], foot=False, cap=.55, base=12.6 if i in (0, 5) else 6.4)      # 낮은 지붕 위에서만 밖에 있다
    for s in (1, -1): P_('BrickGray').box((XC-.4, s*(YO+.45), 17.9), (.75, .75, 3.0)); pinnacle(P_, XC-.4, s*(YO+.45), 19.4, .80, 1.7)
    # 측랑의 끝: 뒤쪽 벽과 장미창
    for s in (1, -1):
        f = Face(G, (58.3, 0), pi/2); Q = [(s*YO, 5.0), (s*AO, 5.0), (s*AO, AEAVE), (s*YO, 13.15)]; c = s*8.65; f.sheet('BrickRed', Q if s > 0 else Q[::-1], [circ(c, 8.25, 1.05, 32)]); ringed(f, c, 8.25, .84, 'BrickGray', -.45, .02, .21, 32); wheel(f, c, 8.25, .85, -.32); glass(Face('Glass', f.o, f.a), dict(lan=[], cir=[(c, 8.25, .83)]), -.40, 'Stained', cell('rose', 1)); f.pt('Granite').beam(f.P(s*(AO+.4), AEAVE+.10, -.05), f.P(s*YO, 13.32, -.05), .20, .45); g = Side(G, s, AO); a0, a1 = g.R(XT1+.6, 58.3); g.sheet('BrickRed', rect(a0, a1, 5.0, AEAVE)); corbels(g, a0, a1, AEAVE-.08); f.box('BrickRed', *sorted((s*5.35, s*5.6)), 7.8, 9.6, .0, .02)
        # 제단 뒤의 낮은 방
    O = [(XT1+.6, -13.2), (63.2, -13.2), (63.2, -9.95), (XAO, -3.8), (XAO, 3.8), (63.2, 9.95), (63.2, 13.2), (XT1+.6, 13.2)]
    for i in range(7):
        p, q = O[i], O[i+1]; f = Face.of(G, p, q); w = hypot(q[0]-p[0], q[1]-p[1]); n = {0: 4, 1: 0, 2: 3, 3: 3, 4: 3, 5: 0, 6: 4}[i]; H = [small(f, w*(k+.5)/n) for k in range(n)] if n else []
        if not n: ringed(f, w/2, 4.1, .42, 'BrickGray', -.35, .05, .18, 20); H = [circ(w/2, 4.1, .55, 20)]; f.sheet('PaneWarm', circ(w/2, 4.1, .44, 20), (), -.3); wheel(f, w/2, 4.1, .43, -.26, n=6)
        for k in range(n): c = w*(k+.5)/n; ringed(f, c, 1.45, .26, 'BrickGray', -.3, .04, .14, 16); H.append(circ(c, 1.45, .38, 16)); f.sheet('PaneWarm', circ(c, 1.45, .28, 16), (), -.25)
        f.sheet('BrickRed', rect(0, w, 0, 5.75), H); string(f, 0, w, 2.55, h=.2, out=.09); f.box('Granite', 0, w, 0, .62, 0, .10); bevel(f, 'Granite', 0, w, .62, .72, .10, 0); corbels(f, 0, w, 5.55, st=.5, out=.07)
        for a in (0, w): f.box('BrickGray', *((a, a+.42) if a == 0 else (a-.42, a)), .72, 5.2, 0, .06)
    E = [tuple(q) for q in grow([*O, (55, 13.2), (55, -13.2)][:8], .45)]; ze = 5.86; I = {2: ((58.3, -YO, 7.35),), }; A_ = [(XC+(YO+.05)/cos(pi/10)*cos(t), (YO+.05)/cos(pi/10)*sin(t), 7.95) for t in An]
    ed = lambda i, z=ze: (E[i][0], E[i][1], z); R3 = [[ed(3), ed(4), A_[3], A_[2]], [ed(2), ed(3), A_[2], A_[1]], [ed(4), ed(5), A_[4], A_[3]], [ed(1), ed(2), A_[1], (58.3, -YO, 7.6), (58.3, -13.0, 6.75)], [ed(5), ed(6), (58.3, 13.0, 6.75), (58.3, YO, 7.6), A_[4]], [(XT1+.55, -13.65, ze), ed(1), (58.3, -13.0, 6.75), (58.3, -AO, 6.9), (XT1+.55, -AO, 6.9)], [ed(6), (XT1+.55, 13.65, ze), (XT1+.55, AO, 6.9), (58.3, AO, 6.9), (58.3, 13.0, 6.75)]]
    for q in R3:
        for j in range(1, len(q)-1): roofT(q, j)
        gutter(P_, tuple(np.array(q[0])-(0, 0, .06)), tuple(np.array(q[1])-(0, 0, .06)))
    for i, t in ((3, A_[2]), (4, A_[3]), (2, A_[1]), (5, A_[4])): P_('CopperDark').beam(ed(i, ze+.05), (t[0], t[1], t[2]+.05), .13, .10)
    for q in O[1:7]: P_('CopperDark').box((q[0], q[1], 5.72), (.5, .5, .10))
def roofT(q, j):
    Q = [np.array(v, float) for v in q]; u = Q[1]-Q[0]; u /= np.linalg.norm(u); v = np.cross((0, 0, 1), u); T = [Q[0], Q[j], Q[j+1]]; n = np.cross(T[1]-T[0], T[2]-T[0]); T = T if n[2] > 0 else [T[0], T[2], T[1]]; P_('Copper').add(T, [[0, 1, 2]], [((t-Q[0])@u, (t-Q[0])@v*1.06) for t in T])
def steps():
    """정문 앞의 낮은 돌계단. 성당 바닥까지 다섯 단"""
    for i in range(4): e = .38*i; P_('Granite').span(-1.35-e, 2.6, -4.95-e, 4.95+e, 0, .74-.185*i)
    P_('Granite').span(-.30, 9.0, -2.4, 2.4, .70, FL)
    for s in (1, -1):       # 종탑 옆문의 문턱과 계단
        P_('Granite').span(4.18, 6.72, *sorted((s*2.3, s*3.50)), .5, FL)
        for i in range(4): P_('Granite').span(3.75-.12*i, 7.15+.12*i, *sorted((s*3.30, s*(3.82+.34*i))), 0, .72-.18*i)
def linings():
    """단면으로 잘랐을 때 보이는 안쪽 면: 시계 층, 익랑 박공, 제단 뒤의 낮은 방"""
    for o, t in (((2.61, 0), pi/2), ((8.29, 0), -pi/2), ((5.45, 2.84), 0.), ((5.45, -2.84), pi)): Face(G, o, t).sheet('BrickIn', rect(-2.84, 2.84, 18.5, 23.9))
    for s in (1, -1): b = (XT1-XT0)/2+.5; Face(G, ((XT0+XT1)/2, s*(GO-.45)), 0. if s > 0 else pi).sheet('BrickIn', [(-b, NEAVE-1.5), (b, NEAVE-1.5), (b, NEAVE-.2), (0, RIDGE), (-b, NEAVE-.2)])
    Q = [(XT1+1., -12.8), (62.8, -12.8), (62.8, -10.1), (XAO-.4, -3.6), (XAO-.4, 3.6), (62.8, 10.1), (62.8, 12.8), (XT1+1., 12.8)]
    for p, q in zip(Q, Q[1:]): Face.of(G, q, p).sheet('Plaster', rect(0, hypot(q[0]-p[0], q[1]-p[1]), 0, 5.6))
def build():
    linings(); nave_bays(); [aisle(s) for s in (1, -1)]; roofs(); front(); tower(); transept(); apse(); steps(); return dict(clocks=HANDS)
