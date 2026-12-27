"""건물 바깥: 본관, 영빈관, 춘추관, 상춘재, 침류각, 오운정, 정문과 문, 멀리 보이는 경복궁. 제자리 좌표는 용마루가 x, 앞이 +y, 바닥이 z 0"""
from kit import *
from math import radians, atan2, degrees
from layout import *
import numpy as np
class Scene:
    """건물마다 몸체(늘 보이는 것), 가까운 지붕, 먼 지붕을 모으고, 공포와 난간 같은 되풀이 조각은 자리만 적는다"""
    def __init__(s): s.b = {}; s.inst = {}; s.lib = {}; s.flat_floor = []; s.solid = []; s.lamps = []; s.tiles = []
    def chunk(s, id, x, y, z, rz): s.b[id] = c = dict(body=Geo(), hi=Geo(), lo=Geo(), at=(x, y, z, rz), r=10.); return c
    def put(s, id, kind, x, y, z, rz=0., sx=1.): s.inst.setdefault(kind, []).append((id, x, y, z, rz, sx))
def place(c, p, rz=0.): x, y, z, r = c['at']; return x+p[0]*cos(r)-p[1]*sin(r), y+p[0]*sin(r)+p[1]*cos(r), z+p[2], r+rz
class Side:
    """한 면을 그 면의 자리에서 만든다: u는 면을 따라, o는 벽 중심에서 바깥으로. off는 건물 안에서 면의 가운데를 옮긴 만큼"""
    def __init__(s, c, S, id, a, L, D, off=(0, 0)): s.g = Geo(); s.c, s.S, s.id, s.a, s.L, s.D, s.off = c, S, id, a, L, D, off
    def q(s, u0, u1, z0, z1, o, tex, a=0., b=0., c=1., d=1.): s.g.quad('Deco', [(u1, s.D+o, z0), (u0, s.D+o, z0), (u0, s.D+o, z1), (u1, s.D+o, z1)], uvr(tex, a, b, c, d))
    def wall(s, u0, u1, z0, z1, o, m='Block'): V = [(u1, s.D+o, z0), (u0, s.D+o, z0), (u0, s.D+o, z1), (u1, s.D+o, z1)]; s.g.stone(m, V, [[0, 1, 2, 3]], 3.)
    def glass(s, u0, u1, z0, z1, o, m='Glass'): s.g.quad(m, [(u1, s.D+o, z0), (u0, s.D+o, z0), (u0, s.D+o, z1), (u1, s.D+o, z1)], [(1, 0), (0, 0), (0, 1), (1, 1)])
    def fill(s, u0, u1, z0, z1, o, col): s.g.quad('Deco', [(u1, s.D+o, z0), (u0, s.D+o, z0), (u0, s.D+o, z1), (u1, s.D+o, z1)], uvc(col))
    def box(s, u0, u1, z0, z1, o0, o1, col='gran', skip='', m='Deco'): s.g.box((u0, s.D+o0, z0), (u1, s.D+o1, z1), col, skip, m)
    def bar(s, a, b, *k, **q): s.g.bar((a[0], s.D+a[1], a[2]), (b[0], s.D+b[1], b[2]), *k, **q)
    def put(s, kind, u, o, z, sx=1., turn=0.): x, y = u, s.D+o; c, q = cos(s.a), sin(s.a); X = place(s.c, (x*c-y*q+s.off[0], x*q+y*c+s.off[1], z), s.a+turn); s.S.put(s.id, kind, X[0], X[1], X[2], X[3], sx)
    def rail(s, kind, u0, u1, o, z): n = max(1, round((u1-u0)/RAIL)); [s.put(kind, u0+i*(u1-u0)/n, o, z, (u1-u0)/n/RAIL) for i in range(n)]
    def done(s): s.c['body'].merge(s.g, *s.off, rz=s.a)
def sides(l, w): return (0, l, w/2), (pi/2, w, l/2), (pi, l, w/2), (-pi/2, w, l/2)
def sign(s, u, o, z, w, h, tex, tilt=.16):      # 현판: 앞으로 숙여 건다
    y = s.D+o; t = tilt*h; p = [(u+w/2, y, z), (u-w/2, y, z), (u-w/2, y+t, z+h), (u+w/2, y+t, z+h)]; s.g.quad('Deco', p, uvr(tex)); q = [(a, b-.08, c) for a, b, c in p]; s.g.c('woodd', p+q, [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [4, 7, 6, 5]])
def gables(c, S, id, l, w, z, over, look='old', n=2, th=.26, rs=1., kind='gable', rise=None, chw=1., yi=None, lift=None, s=.34, xi=None, cx=.5, k=1., gap=1.65, step=.34, jap=0, bk='bk', off=(0, 0), oy=None, top=True, put=True):
    """공포 위에 지붕을 얹는다. l, w: 기둥 바깥 치수, z: 평방 윗면, k: 공포의 크기"""
    oy = over if oy is None else oy; X, Y = l/2+over, w/2+oy; H = (.2+(n+2)*th)*k; zp = z+H-.1; xp, yp = l/2+s*n*k, w/2+s*n*k; rise = rise or Y*.60; ze = zp+.42*max(1, k*.8)-.68*rise/Y*(Y-yp); yi = yi or Y*.50; lift = lift if lift is not None else .42+.013*l
    if kind == 'gable': xf = l/2-(Y-yi)*.42+over*.15 if xi is None else xi; R = Roof('gable', X, Y, ze, ze+rise, lift, cx, cx, xf-.55*max(1, rs*.8), yi, xf, step=step, jap=jap)
    elif kind == 'mat': R = Roof('mat', X, Y, ze, ze+rise, lift*.5, 0, .2, step=step)
    else: R = Roof('hip', X, Y, ze, ze+rise, lift, cx, cx, xf=max(0, X-Y), xi=max(0, X-Y), step=step, jap=jap)
    q = dict(rs=rs, chw=chw, top=top); h_, f_ = roof_hi(R, look, xp, yp, zp, **q), roof_lo(R, look, xp, yp, zp, **q); g = c['body']
    if off == (0, 0): c['hi'].merge(h_); c['lo'].merge(f_)      # 4분의 1만 둔다. 화면과 모델에서 네 번 거울처럼 놓는다
    for a, L, D in (sides(l, w) if put else ()):      # 공포 띠와 그 사이 벽
        if kind == 'mat' and a in (pi/2, -pi/2): continue
        d = Side(c, S, id, a, L, D, off); N = max(2, round(L/gap)); U = np.linspace(-L/2, L/2, N+1); [d.q(p, t, z, z+H, -.12*k, LOOKS[look]['po']) for p, t in zip(U, U[1:])]; n and [d.put(bk, u, 0, z, 1.) for u in (U[:-1] if kind != 'mat' else U)]; d.done()
    return R, zp
def quarter(g, q, at=(0, 0, 0), rz=0.):      # 4분의 1 지붕을 네 번 놓아 한 덩어리로
    for a, b in ((1, 1), (-1, 1), (1, -1), (-1, -1)): t = Geo(); t.merge(q, sx=a, sy=b); g.merge(t, *at, rz=rz)
def stairs(g, a, b, w, col='gran', m='Stone', rise=.17, nose=None):      # a에서 b로 오르는 계단. 옆은 막는다
    a, b = A(*a), A(*b); n = max(2, round(abs(b[2]-a[2])/rise)); d = b-a; q = np.array([-d[1], d[0], 0]); q = q/np.linalg.norm(q)*w/2; V = []; F = []
    for i in range(n): p, t = a+d*A(1, 1, 0)*i/n, a+d*A(1, 1, 0)*(i+1)/n; z0, z1 = a[2]+d[2]*i/n, a[2]+d[2]*(i+1)/n; k = len(V); V += [A(*(p-q)[:2], z0), A(*(p+q)[:2], z0), A(*(p+q)[:2], z1), A(*(p-q)[:2], z1), A(*(t+q)[:2], z1), A(*(t-q)[:2], z1), A(*(p-q)[:2], z0-.4), A(*(t-q)[:2], z1-.4), A(*(p+q)[:2], z0-.4), A(*(t+q)[:2], z1-.4)]; F += [[k+1, k, k+3, k+2], [k+2, k+3, k+5, k+4], [k+6, k+7, k+5, k+3], [k+9, k+8, k+2, k+4], [k+8, k+9, k+7, k+6]]
    if m == 'Deco': g.c(col, V, F)
    else: g.stone(m, V, F)
def cheeks(g, a, b, w, h=.45, t=.42, m='Stone', roll=True, at=(-1, 1)):      # 계단 양옆의 소맷돌. 끝은 북처럼 둥글게 말았다(새 디자인)
    a, b = A(*a), A(*b); d = b-a; q = np.array([-d[1], d[0], 0]); q /= np.linalg.norm(q); u = d*A(1, 1, 0)/np.linalg.norm(d[:2])
    for s in at:
        o = q*s*(w/2+t/2); P = [a+o-u*.3+A(0, 0, -.5), a+o-u*.3+A(0, 0, h*.8), b+o+A(0, 0, h), b+o+u*.3+A(0, 0, h), b+o+u*.3+A(0, 0, -.5)]; V = [p+q*k for k in (-t/2, t/2) for p in P]; n = 5; g.stone(m, V, [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]]+[[(i+1) % n, i, i+n, (i+1) % n+n] for i in range(n-1)])
        if roll: e = a+o-u*.35+A(0, 0, h*.62); g.tube([e-q*(t/2+.06), e+q*(t/2+.06)], h*.85, 14, m=m, cap=None); [g.add('Deco', [e+q*k*(t/2+.065)+u*cos(p)*h*.85+A(0, 0, sin(p)*h*.85) for p in np.arange(14)/14*2*pi], [list(range(14))], [[(uvr('send')[0][0]+(uvr('send')[1][0]-uvr('send')[0][0])*(.5+.48*cos(p)), uvr('send')[0][1]+(uvr('send')[2][1]-uvr('send')[0][1])*(.5+.48*sin(p))) for p in np.arange(14)/14*2*pi]]) for k in (-1, 1)]
# ───────────────────────────── 본관
def stonebay(d, u0, u1, z0, z1, m, low=.8, top=.95, tex='bit'):      # 돌기둥 사이: 돌 머름, 꽃살 창 여러 짝, 교창
    d.wall(u0, u1, z0, z0+low, -.22, 'Stone'); d.box(u0, u1, z0+low, z0+low+.14, -.30, -.04, m='Stone', skip='-x +x -y'); zt = z1-top; a, b = z0+low+.14, zt-.16; w = (u1-u0)/m
    [d.q(u0+w*i, u0+w*(i+1), a, b, -.20, tex) for i in range(m)]; d.box(u0, u1, b, zt, -.30, -.06, m='Stone', skip='-x +x -y'); n = max(1, m//2); w = (u1-u0)/n; [d.q(u0+w*i, u0+w*(i+1), zt, z1, -.20, 'bitt') for i in range(n)]; [d.box(u-.05, u+.05, a, b, -.24, -.12, 'slat', '-y -z +z') for u in np.linspace(u0, u1, m+1)[1:-1]]
def column(g, x, y, z0, z1, r, k=14, base=True, cap=True):      # 돌기둥: 둥근 주춧돌과 네모 머리
    g.lathe([(r*1.02, z0), (r, z0+(z1-z0)*.35), (r*.90, z1)], k, (x, y), m='Stone')
    if base: g.lathe([(r*1.55, z0-.02), (r*1.5, z0+.16), (r*1.22, z0+.26), (r*1.02, z0+.30)], k, (x, y), m='Stone')
    if cap: g.box((x-r*1.12, y-r*1.12, z1-.18), (x+r*1.12, y+r*1.12, z1+.02), m='Stone')
F2 = 6.4      # 2층 바닥
def bongwan(S, b=MAIN):
    """본관: 2층 본채와 앞 양옆의 단층 별채, 앞으로 나온 현관"""
    c = S.chunk('main', b['x'], b['y'], b['z']-Z0, radians(b['rz'])); c['r'] = 38; g = c['body']; id = 'main'; l, w = 49.05, 23.; G0 = -(b['z']-b['g'])
    g.box((-36, -26.5, G0-.6), (36, 16.9, -.02), m='Stone', skip='-z'); g.box((-36.2, 16.7, -.28), (-9.4, 17.1, 0), m='Stone'); g.box((9.4, 16.7, -.28), (36.2, 17.1, 0), m='Stone')
    # 뒤채: 공개된 사진이 없어 단순한 돌벽으로 둔다
    for a, L, D, off in ((pi, 62, 26, (0, 0)), (pi/2, 37.5, 31, (0, -7.25)), (-pi/2, 37.5, 31, (0, -7.25))):
        d = Side(c, S, id, a, L, D, off); d.wall(-L/2, L/2, 0, F2-.3, 0); d.box(-L/2, L/2, F2-.9, F2-.02, 0, .35, m='Stone', skip='-y'); n = round(L/5.4); U = np.linspace(-L/2, L/2, n+1); [(d.box(u-.4, u+.4, 0, F2-.9, 0, .22, m='Stone', skip='-y -z +z')) for u in U]; [stonebay(d, u+.9, v-.9, .9, F2-1.5, 2, .1, .8) for u, v in zip(U, U[1:])]; d.g.b.keys(); d.rail('railb', -L/2, L/2, -.1, F2); d.done()
    [g.stone('Stone', [(x0, y0, F2-.02), (x1, y0, F2-.02), (x1, y1, F2-.02), (x0, y1, F2-.02)], [[0, 1, 2, 3]]) for x0, x1, y0, y1 in ((-31, -13.8, -26, 16.6), (13.8, 31, -26, 16.6), (-13.8, 13.8, -26, -11.3), (-13.8, 13.8, 11.4, 16.6))]      # 가운데의 홀은 비워 둔다
    # 1층 앞: 바깥으로 기운 네모 돌기둥 사이의 유리 회랑, 위에 돌난간을 두른 발코니
    d = Side(c, S, id, 0, 72, 12.9); U = [31-i*5.45 for i in range(12)]; U = np.array([u for u in U if abs(u) > 8.5]+[-36, 36]); U.sort()
    for s in (-1, 1):
        a, e = (9.3, 36) if s > 0 else (-36, -9.3); [d.glass(p, q, .25, 5.0, 0, m_) for p, q, m_ in ((a, 14.3, 'GlassM'), (14.3, e, 'Glass')) if s > 0] or [d.glass(p, q, .25, 5.0, 0, m_) for p, q, m_ in ((a, -14.3, 'Glass'), (-14.3, e, 'GlassM'))]; d.fill(*sorted((s*14.2, s*36)), 0, 5.0, -1.2, 'dark'); d.box(a, e, 0, .25, -.15, .15, 'bronze', '-x +x -z'); d.box(a, e, 4.9, 5.1, -.15, .15, 'bronze', '-x +x'); d.box(a, e, 3.6, 3.72, -.08, .08, 'bronze', '-x +x'); [d.box(u-.05, u+.05, .2, 5.0, -.08, .08, 'bronze', '-z +z') for u in np.arange(a+.0, e+.1, 1.335)]
    d.box(-36, 36, 5.05, F2-.32, -.6, 3.3, m='Stone', skip=''); d.box(-36.2, 36.2, F2-.42, F2, -.6, 3.75, m='Stone', skip=''); [d.box(u-.42, u+.42, 4.35, 5.05, .2, 3.1, m='Stone', skip='+z -y') for u in U]
    for u in U:      # 밑이 안쪽으로 들어간 네모 기둥
        V = [(u+x, 12.9+y, z) for z, yy in ((0, (1.0, 2.15)), (4.5, (1.7, 3.1))) for x, y in ((-.46, yy[0]), (.46, yy[0]), (.46, yy[1]), (-.46, yy[1]))]; d.g.stone('Stone', V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    for a, e in ((-36, -10.4), (10.4, 36)): d.rail('railb', a, e, 3.45, F2)
    d.done()
    for s in (-1, 1): e = Side(c, S, id, -s*pi/2, 3.6, 36, (0, 14.7)); e.rail('railb', -1.8, 1.8, 0, F2); e.wall(-3.8, 1.6, 0, F2-.3, -.1); e.done()
    # 2층: 아홉 칸
    zc, bm = 10.95, .92; xs, ys = np.linspace(-l/2, l/2, 10), np.linspace(-w/2, w/2, 5)
    for k, ((a, L, D), U) in enumerate(zip(sides(l, w), (xs, ys, xs, ys))):
        d = Side(c, S, id, a, L, D)
        for u in U[:-1]: column(d.g, u, D, F2, zc, .47, 14)
        for p, q in zip(U, U[1:]):
            stonebay(d, p+.44, q-.44, F2, zc, 4); d.box(p, q, zc, zc+bm, -.34, .34, m='Stone', skip='-x +x -y'); d.q(p+.1, q-.1, zc+.12, zc+bm-.10, .352, 'sbeam', .0, .05, .5, .95); d.box(p, q, zc+bm, zc+bm+.2, -.44, .46, m='Stone', skip='-x +x -y')
        d.done()
    R, zp = gables(c, S, id, l, w, zc+bm+.2, 4.05, 'stone', 2, .26, rs=1.7, k=1.6, gap=1.82, step=.42, rise=11.1, chw=1.5, lift=1.25, cx=1.1, jap=7, bk='bks'); c['roof'] = R; S.main_roof = R
    S.solid += [(id, (-36, -13.2), (-26.5, 13.2), -2, 30), (id, (13.2, 36), (-26.5, 13.2), -2, 30), (id, (-13.7, 13.7), (-26.5, -10.75), -2, 30), (id, (-28, 28), (-15, 15.5), 12.4, 23), (id, (-24, 24), (-7, 7), 22, 26.5), (id, (-13.7, -3.75), (12.5, 13.3), -1, 6.2), (id, (3.75, 13.7), (12.5, 13.3), -1, 6.2), (id, (-13.7, 13.7), (11.1, 12.0), 6.3, 13)]
    S.flat_floor += [(id, 36, 16.9, 0., -26.5), (id, (-36, 36), 16.4, F2, 12.0)]; porch(S, c); [wing(S, c, i, s) for i, s in (('wingw', 1), ('winge', -1))]; return c
def porch(S, m):
    """현관: 둥근 돌기둥 위에 푸른 단청의 보와 공포, 청기와 팔작지붕"""
    c = S.chunk('porch', *place(m, (0, 21.4, 0))); c['r'] = 14; g = c['body']; id = 'porch'; l, w = 15.4, 12.4; xs, ys = np.array([-7.7, -2.85, 2.85, 7.7]), np.array([-6.2, 0, 6.2]); hc, bm = 4.55, .78
    g.box((-9.4, -8.6, -2.1), (9.4, 7.15, -.02), m='Stone', skip='-z'); g.box((-9.55, -8.6, -.26), (9.55, 7.3, 0), m='Stone', skip='-z')
    for (a, L, D), U in zip(sides(l, w), (xs, ys, xs, ys)):
        d = Side(c, S, id, a, L, D); U = U if a in (0, pi) else ys
        for u in U[:-1]: column(d.g, u, D, 0, hc, .50, 16); d.g.box((u-.6, D-.6, hc), (u+.6, D+.6, hc+.16), 'leaf'); d.g.lathe([(.52, hc-.62), (.52, hc-.02)], 16, (u, D), 'turq'); d.g.lathe([(.525, hc-.74), (.525, hc-.62)], 16, (u, D), 'verm')
        for p, q in zip(U, U[1:]): d.bar((p, 0, hc+.16+bm/2), (q, 0, hc+.16+bm/2), .5, bm, 'granl', uv='beam', top=False); d.box(p, q, hc+.16+bm, hc+.32+bm, -.34, .38, 'leaf', '-x +x -y +z'); d.box(p+.5, q-.5, hc-.10, hc+.16, -.13, .13, 'turq', '-x +x +z')
        d.done()
    z = hc+.32+bm; gables(c, S, id, l, w, z, 2.0, 'porch', 2, .24, rs=1.2, k=1.0, gap=1.6, step=.38, rise=4.3, chw=1.15, lift=.75, cx=.7, jap=5, bk='bkp')
    nx, ny = 12, 10; [g.quad('Deco', [(-7.5+15*i/nx, -6+12*j/ny, z-.1), (-7.5+15*i/nx, -6+12*(j+1)/ny, z-.1), (-7.5+15*(i+1)/nx, -6+12*(j+1)/ny, z-.1), (-7.5+15*(i+1)/nx, -6+12*j/ny, z-.1)], uvr('ceil')) for i in range(nx) for j in range(ny)]
    for y in (0,): g.bar((-7.7, y, hc+.6), (7.7, y, hc+.6), .46, .7, 'granl', uv='beam', top=False)
    for x in (-2.85, 2.85): g.bar((x, -6.2, hc+.6), (x, 6.2, hc+.6), .46, .7, 'granl', uv='beam', top=False)
    # 현관 유리벽. 가운데 문은 열려 있다
    d = Side(c, S, id, 0, 18, 12.9-21.4)
    for a, e in ((-9.3, -3.7), (3.7, 9.3)): d.glass(a, e, .2, 4.5, 0, 'GlassM'); [d.box(u-.07, u+.07, 0, 4.5, -.1, .1, 'bronze', '-z') for u in np.linspace(a, e, 4)]
    d.box(-9.3, 9.3, 4.3, 5.1, -.2, .2, 'bronze', '-z'); d.box(-3.7, 3.7, 3.25, 3.4, -.1, .1, 'bronze', '-x +x'); d.glass(-3.7, 3.7, 3.4, 4.3, 0, 'GlassM'); [d.box(u-.09, u+.09, 0, 4.3, -.12, .12, 'bronze', '-z') for u in (-3.7, -1.25, 1.25, 3.7)]
    [d.q(a, a+1.2, .03, 3.25, .02, 'gdoor') for a in (-3.65, -2.45, 1.28, 2.46)]
    for s in (-1, 1): V = [(s*1.2, d.D+.02, .03), (s*1.15, d.D+1.2, .03), (s*1.15, d.D+1.2, 3.25), (s*1.2, d.D+.02, 3.25)]; d.g.quad('Deco', V if s < 0 else V[::-1], uvr('gdoor')); d.g.quad('Deco', [(x+.03*s, y, z) for x, y, z in (V[::-1] if s < 0 else V)], uvr('gdoor'))
    d.done(); G0 = -1.5; a, b = (0, 7.2+3.4, G0), (0, 7.2, 0); stairs(g, a, b, 16.4, rise=.167); cheeks(g, a, b, 16.4, .5, .5); cheeks(g, a, b, 5.0, .34, .5)
    for s in (-1, 1):      # 차가 오르내리는 옆 비탈
        V = [(s*x, y, z) for x, z in ((9.4, 0), (24, G0)) for y in (-1.6, 4.4)]; W = [(x, y, G0-.4) for x, y, _ in V]; f = [[0, 1, 3, 2], [0, 2, 6, 4], [1, 5, 7, 3], [2, 3, 7, 6]]; g.stone('Stone', V+W, f if s < 0 else [q[::-1] for q in f]); S.flat_floor.append(('ramp', *place(c, (s*16.7, 1.4, 0), -s*pi/2)[:4], 3.0, 7.3, G0, 0.))
        for y in (-1.6, 4.4): P = [A(s*9.4, y, .0), A(s*24, y, G0)]; g.bar(P[0]+A(0, 0, .14), P[1]+A(0, 0, .14), .26, .34, 'granl')
    S.flat_floor += [(id, 9.5, 7.2, 0., -8.6), ('stair', *place(c, (0, 8.9, 0)), 8.6, 1.72, G0, 0.)]; S.solid += [(id, (x-.55, x+.55), (y-.55, y+.55), -1, 5) for x in xs for y in ys if y != 0 or abs(x) > 7]+[(id, 10.2, 8.4, 5.9, 9)]; S.lamps += [(*place(c, (x, y, 4.6))[:3], 1) for x in (-5, 0, 5) for y in (-3, 3)]
def wing(S, m, id, s):
    """별채: 합각이 앞을 보는 단층 팔작집. 용마루가 앞뒤로 놓인다"""
    c = S.chunk(id, *place(m, (s*43.6, 29.4, 0), pi/2)); c['r'] = 20; g = c['body']; l, w = 24., 17.4; G0 = -1.5; hc, bm = 5.7, .8
    g.box((-l/2-2.0, -w/2-1.7, G0-.6), (l/2+2.0, w/2+1.7, -.02), m='Stone', skip='-z'); g.box((-l/2-2.15, -w/2-1.85, -.26), (l/2+2.15, w/2+1.85, 0), m='Stone', skip='-z'); xs, ys = np.linspace(-l/2, l/2, 5), np.array([-w/2, -w/6, w/6, w/2])
    for k, ((a, L, D), U) in enumerate(zip(sides(l, w), (xs, ys, xs, ys))):
        d = Side(c, S, id, a, L, D)
        for u in U[:-1]: column(d.g, u, D, 0, hc, .46, 14)
        for p, q in zip(U, U[1:]): stonebay(d, p+.43, q-.43, 0, hc, 4, .7, 1.1, 'bit'); d.box(p, q, hc, hc+bm, -.32, .32, m='Stone', skip='-x +x -y'); d.q(p+.1, q-.1, hc+.1, hc+bm-.1, .332, 'sbeam', 0, .05, .5, .95); d.box(p, q, hc+bm, hc+bm+.18, -.42, .44, m='Stone', skip='-x +x -y')
        d.done()
    gables(c, S, id, l, w, hc+bm+.18, 3.4, 'stone', 2, .26, rs=1.45, k=1.35, gap=1.6, step=.42, rise=6.6, chw=1.25, lift=.95, cx=.95, jap=5, bk='bkw', yi=6.6)
    S.solid.append((id, l/2+.5, w/2+.5, -1.5, 16)); S.flat_floor.append((id, l/2+2, w/2+1.7, 0., -w/2-1.7))
    ww = 5.0; a, b = (l/2+2.0+3.2, 0, G0), (l/2+2.0, 0, 0); stairs(g, a, b, ww); cheeks(g, a, b, ww, .4, .4); S.flat_floor.append(('stair', *place(c, (l/2+3.6, 0, 0), -pi/2), ww/2, 1.6, G0, 0.))
# ───────────────────────────── 영빈관
def hipslab(g, x0, x1, y0, y1, z, h, rise, cut=0., soff=.35):      # 두꺼운 처마 띠와 골이 선 낮은 네모지붕
    V = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]; W = [(x, y, z+h) for x, y, _ in V]; e = .9; P = [(x0+e, y0+e, z-soff), (x1-e, y0+e, z-soff), (x1-e, y1-e, z-soff), (x0+e, y1-e, z-soff)]; g.stone('Stone', V+W, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); g.stone('Stone', P+V, [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [0, 1, 2, 3][::-1]])
    m = (y1-y0)/2 if x1-x0 > y1-y0 else (x1-x0)/2; k = m*(1-cut); T = [(x0+k, y0+k, z+h+rise), (x1-k, y0+k, z+h+rise), (x1-k, y1-k, z+h+rise), (x0+k, y1-k, z+h+rise)]; L = hypot(k, rise)
    for i in range(4):
        p, q, r, s = W[i], W[(i+1) % 4], T[(i+1) % 4], T[i]; ax = 0 if i % 2 == 0 else 1; f = lambda v: v[ax]/.5; g.add('CTileF', [p, q, r, s], [[0, 1, 2, 3]], [[(f(p), 0), (f(q), 0), (f(r), L/1.3), (f(s), L/1.3)]]); g.bar(A(*p)+A(0, 0, .05), A(*s)+A(0, 0, .05), .30, .22, 'copper')
    [g.bar(A(*T[i])+A(0, 0, .06), A(*T[(i+1) % 4])+A(0, 0, .06), .34, .26, 'copper') for i in range(4) if hypot(T[i][0]-T[(i+1) % 4][0], T[i][1]-T[(i+1) % 4][1]) > .3]; cut and g.quad('Deco', T, uvc('copper')); return T
def finial(g, x, y, z, k=1., col='tile'): g.lathe([(r*k, z+h*k) for r, h in ((.62, 0), (.66, .22), (.34, .34), (.30, .5), (.50, .72), (.52, .92), (.22, 1.16), (.18, 1.3), (.30, 1.45), (.28, 1.6), (.10, 1.78), (.05, 2.1), (0, 2.3))], 12, (x, y), col)      # 절병통
def yeongbin(S, b=YBG):
    c = S.chunk('ybg', b['x'], b['y'], b['z']-Z0, radians(b['rz'])); c['r'] = 34; g = c['body']; id = 'ybg'; G0 = -(b['z']-b['g']); H = 13.0; f2 = 6.3
    g.box((-27.6, -20.6, G0-.6), (27.6, 20.6, 0), m='Stone', skip='-z'); g.box((-15, 20.5, G0-.6), (15, 27.9, 0), m='Stone', skip='-z -y'); g.box((-27.8, -20.8, -.24), (27.8, 20.8, .02), m='Stone', skip='-z'); g.box((-15.2, 20.5, -.24), (15.2, 28.1, .02), m='Stone', skip='-z')
    wx, wy = 23.6, 17.2
    for k, (a, L, D) in enumerate(sides(2*wx, 2*wy)):
        d = Side(c, S, id, a, L, D)
        for z0, z1 in ((0, f2-.5), (f2, H)):
            if k: d.wall(-L/2, L/2, z0, z1, 0)
            else: [d.wall(u, v, z0, z1, 0) for u, v in ((-L/2, -12.6), (12.6, L/2))]
            U = np.linspace(-L/2, L/2, 6 if k in (1, 3) else 9)
            for u, v in zip(U, U[1:]):
                m = (u+v)/2
                if k == 0 and abs(m) < 14: continue
                if (k == 2 and abs(m) > 6) or k in (1, 3) and abs(m) > 4: d.box(m-1.0, m+1.0, z0+1.2, z0+4.3, .0, .10, m='Stone', skip='-y'); d.q(m-.82, m+.82, z0+1.35, z0+4.15, .11, 'ybwin', 0, 0, .5, 1)
                d.box(u-.24, u+.24, z0, z1, 0, .10, m='Stone', skip='-y -z +z')
            d.box(-L/2, L/2, z1-.7, z1, 0, .14, m='Stone', skip='-y')
        d.done()
    d = Side(c, S, id, 0, 25.2, 20.4)      # 앞 가운데: 두 층의 유리문과 유리창 세 칸
    for z0, z1, top in ((0, f2-.5, 0), (f2, H, 1)):
        for i in range(3):
            u0, u1 = -12.6+8.4*i+.9, -12.6+8.4*(i+1)-.9; d.glass(u0, u1, z0+(3.4 if not top else .5), z1-.7, 0); [d.box(u-.07, u+.07, z0, z1-.7, -.1, .1, 'bronze', '-z') for u in np.linspace(u0, u1, 5)]; d.box(u0, u1, z0+3.3, z0+3.45, -.12, .12, 'bronze', '-x +x')
            w_ = (u1-u0)/4; [(d.q(u0+w_*j, u0+w_*(j+1), z0+.02, z0+3.3, .03, 'gdoor') if not top else d.fill(u0+w_*j, u0+w_*(j+1), z0, z0+.5, .03, 'bronze')) for j in range(4)]
        [d.box(u-.9 if abs(u) < 12 else u-.45, u+.9 if abs(u) < 12 else u+.45, z0, z1, -.4, .25, m='Stone', skip='-z') for u in (-12.6, -4.2, 4.2, 12.6)]; d.box(-12.8, 12.8, z1-.75, z1, -.4, .3, m='Stone', skip='-y')
    d.done(); [g.stone('Block', [(s*12.6, 17.2, 0), (s*12.6, 20.6, 0), (s*12.6, 20.6, H), (s*12.6, 17.2, H)], [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]]) for s in (-1, 1)]
    # 돌기둥 열여덟: 앞 넷은 한 덩어리로 깎은 13m
    P = [(-13.2, 26.6), (-4.5, 26.6), (4.5, 26.6), (13.2, 26.6)]+[(s*26.2, y) for s in (-1, 1) for y in (19.4, 7, -6, -19.4)]+[(s*19.6, 19.4) for s in (-1, 1)]+[(s*x, -19.4) for s in (-1, 1) for x in (8.8, 17.5)]
    for x, y in P: r = .48 if y > 25 else .40; column(g, x, y, 0, H, r, 18, True, True); g.lathe([(r*.95, H-.6), (r*1.28, H-.42), (r*1.28, H-.18)], 18, (x, y), m='Stone')
    # 2층을 두른 발코니
    g.box((-27, -20.2, f2-.5), (27, 20.2, f2), m='Stone', skip=''); g.box((-14.6, 20.2, f2-.5), (14.6, 27.6, f2), m='Stone', skip='-y')
    for a, L, D, off in ((0, 29.2, 27.45, (0, 0)), (pi, 54, 20.05, (0, 0)), (pi/2, 40.4, 26.85, (0, 0)), (-pi/2, 40.4, 26.85, (0, 0)), (0, 12.4, 20.05, (20.8, 0)), (0, 12.4, 20.05, (-20.8, 0)), (pi/2, 7.3, 14.45, (0, 23.8)), (-pi/2, 7.3, 14.45, (0, 23.8))): d = Side(c, S, id, a, L, D, off); d.rail('railb', -L/2, L/2, 0, f2); d.box(-L/2, L/2, f2-.42, f2-.06, .15, .28, m='Stone', skip='-y'); d.done()
    q = c['body']; hipslab(q, -30, 30, -23, 23, H+.35, 1.15, 5.0, .012); T = hipslab(q, -17.8, 17.8, -14, 30.4, H+1.1, 1.35, 5.4, .012); finial(q, 0, 8.2, T[0][2]+.1, 1.05)
    a, e = (0, 27.9+2.2, G0), (0, 27.9, 0); stairs(g, a, e, 27, rise=.167); S.flat_floor += [(id, 27.7, 20.7, 0.), (id, 15.1, 28, 0., 20), ('stair', *place(c, (0, 29.0, 0)), 13.6, 1.1, G0, 0.)]
    S.solid += [(id, (-23.8, 23.8), (-17.4, 17.4), -1, 21), (id, (-12.8, -3.4), (17, 20.7), -1, 14), (id, (3.4, 12.8), (17, 20.7), -1, 14), (id, 30, 23, 12.6, 20), (id, 18, 30.4, 13.6, 20)]+[(id, (x-.55, x+.55), (y-.55, y+.55), -1, 13) for x, y in P]; S.lamps += [(*place(c, (x, 24, 5.4))[:3], 1) for x in (-9, 0, 9)]+[(*place(c, (x, 24, 11.6))[:3], 1) for x in (-9, 0, 9)]
    # 앞마당에서 길로 내려가는 세 갈래 계단
    z0, z1 = 49.9-b['z'], 52.3-b['z']; m_ = (z0+z1)/2
    for y0, y1, za, zb in ((69.4, 66.4, z0, m_), (65.2, 62.2, m_, z1)):
        for x, w_ in ((0, 8.), (-7.0, 4.6), (7.0, 4.6)): stairs(g, (x, y0, za), (x, y1, zb), w_); g.b['Stone']
        cheeks(g, (0, y0, za), (0, y1, zb), 8.4, .42, .5); cheeks(g, (0, y0, za), (0, y1, zb), 18.8, .42, .5); S.flat_floor.append(('stair', *place(c, (0, (y0+y1)/2, 0)), 9.6, 1.5, za, zb))
    g.box((-10, 65.1, z0-.4), (10, 66.5, m_), m='Stone', skip='-z'); S.flat_floor += [(id, 10, 66.5, m_, 65.1)]; return c
# ───────────────────────────── 한옥
def house(S, id, at, l, w, nx, ny, h, look='wood', over=1.35, kind='gable', doors=('ddi', 'kyo'), wall='wall', rs=.8, nb=0, th=.2, rise=None, chw=.7, base=.6, col='wood', stone=1.1, open_=(), rail=None, tall=0., yi=None, xi=None, skipside=(), sig=None, bk='bk0', jap=0, r=.17):
    """기둥과 보로 짠 한옥 한 채. at: (x, y, z, rz), h: 기둥 높이"""
    c = S.chunk(id, *at); c['r'] = max(l, w)/2+2; g = c['body']; xs, ys = np.linspace(-l/2, l/2, nx+1), np.linspace(-w/2, w/2, ny+1); bm = .30*max(1, rs); wd = LOOKS[look]; dk = 'woodd' if look == 'wood' else 'red' if look == 'old' else 'gran'; tt = .24
    if base: g.box((-l/2-stone, -w/2-stone, -base-.8), (l/2+stone, w/2+stone, -.02), m='Stone', skip='-z'); g.box((-l/2-stone-.06, -w/2-stone-.06, -.18), (l/2+stone+.06, w/2+stone+.06, 0), m='Stone', skip='-z')
    fl = .42+tall; tall and g.box((-l/2, -w/2, fl-.2), (l/2, w/2, fl), dk)
    for k, ((a, L, D), U) in enumerate(zip(sides(l, w), (xs, ys, xs, ys))):
        d = Side(c, S, id, a, L, D); N = len(U)-1
        for u in U[:-1]: (d.g.tube([(u, D, tall-.2), (u, D, h)], r, 8, col) if r < .25 else column(d.g, u, D, tall, h, r)); d.g.box((u-r*1.5, D-r*1.5, 0 if tall else -.02), (u+r*1.5, D+r*1.5, tall+.12 if not tall else tall), m='Stone', skip='-z')
        for j in range(N):
            p, q = U[j]+r*.8, U[j+1]-r*.8; o = -.03; zt = h-bm; d.bar((U[j], 0, h-bm/2), (U[j+1], 0, h-bm/2), .24, bm, col, uv=wd['beam'] if look == 'old' else None, top=False)
            if k in skipside: continue
            if (k, j) in open_: d.box(p, q, fl-.16, fl, -.1, .1, dk, '-x +x'); rail and d.rail(rail, p, q, 0, fl); continue
            dn = doors[(j if N % 2 else j)*0+(0 if k in (0, 2) else 1)] if k != 2 or j % 2 == 0 else wall; zt2 = zt-(.62 if h > 2.9 else 0)
            d.box(p, q, fl-.18 if not tall else fl-.18, fl, -.12, .10, dk, '-x +x -z'); d.fill(p, q, -.02 if not tall else fl-.3, fl-.16, -.02, 'gran' if not tall else dk)
            if zt2 < zt: d.box(p, q, zt2, zt2+.12, -.1, .08, dk, '-x +x'); m = max(1, round((q-p)/1.3)); [d.q(p+(q-p)*i/m, p+(q-p)*(i+1)/m, zt2+.12, zt, o, 'kyod' if dn != wall else wall, 0, 0, 1, .45) for i in range(m)]
            if dn == wall: m0 = fl+.75; d.q(p, q, fl, m0, o, wall); d.box(p, q, m0-.05, m0+.05, -.1, .06, dk, '-x +x'); d.q(p, q, m0, zt2, o, wall)
            else: m = max(2, round((q-p)/.78)); [d.q(p+(q-p)*i/m, p+(q-p)*(i+1)/m, fl, zt2, o, dn) for i in range(m)]; [d.box(u-.03, u+.03, fl, zt2, -.05, .02, dk, '-y -z +z') for u in np.linspace(p, q, m+1)[1:-1]]
        if k == 0 and sig: sign(d, sig[1] if len(sig) > 1 else 0, .22+(.4 if nb else 0), h-.10, *(sig[2] if len(sig) > 2 else (1.5, .5)), sig[0])
        d.done()
    R, zp = gables(c, S, id, l, w, h, over, look, nb, th, rs=rs, kind=kind, rise=rise, chw=chw, gap=1.4, lift=.30+.012*l, cx=.35, bk=bk, yi=yi, xi=xi, jap=jap); S.solid.append((id, l/2+.2, w/2+.2, -1, h+4)); base and S.flat_floor.append((id, l/2+stone, w/2+stone, 0., -w/2-stone)); return c
def sangchunjae(S, b=SCJ):
    at = lambda u, v, rz=0.: (*loc(b, u, v), b['z']-Z0, radians(b['rz'])+rz)
    c = house(S, 'scj', at(1.6, 0), 21.6, 7.8, 7, 2, 3.25, rise=3.5, sig=('s_sang', 1.4, (1.7, .56)), over=1.55, rs=.9, chw=.8); house(S, 'scjw', at(-7.9, 4.4, pi/2), 14.4, 7.6, 5, 2, 3.25, rise=3.45, over=1.5, rs=.9, chw=.8, skipside=())
    g = c['body']; a, e = (1.6, 7.0, -.9), (1.6, 5.05, 0); stairs(g, a, e, 3.4); cheeks(g, a, e, 3.4, .22, .3, roll=False); S.flat_floor.append(('stair', *place(c, (1.6, 6.05, 0)), 1.8, 1.0, -.9, 0.))
    a, e = (2.7, 20.6, 61.0-b['z']), (2.7, 12.5, 64.38-b['z']); stairs(g, a, e, 2.8); cheeks(g, a, e, 2.8, .3, .4, roll=False); S.flat_floor.append(('stair', *place(c, (2.7, 16.5, 0)), 1.5, 4.0, 61.0-b['z'], 64.4-b['z'])); S.lamps += [(*place(c, (u, 4.9, 2.6))[:3], 0) for u in (-1, 4, 9)]
def chimnyugak(S, b=CRG):
    at = lambda u, v, rz=0.: (*loc(b, u, v), b['z']-Z0, radians(b['rz'])+rz); k = dict(doors=('ddid', 'ddid'), wall='walld', col='woodd', rs=.85, chw=.75, over=1.4, base=.8)
    c = house(S, 'crg', at(1.2, -1.2), 10.4, 5.2, 4, 2, 3.2, rise=2.9, sig=('s_chim', 0, (1.5, .5)), open_=((0, 1), (0, 2)), **k); g = c['body']; g.box((-2.6, -1.2, .22), (2.6, 2.6, .42), 'woodd'); d = Side(c, S, 'crg', 0, 5.2, -.6); [d.q(-2.6+i*.87, -2.6+(i+1)*.87, .42, 2.3, 0, 'ddid') for i in range(6)]; d.fill(-2.6, 2.6, 2.3, 2.95, 0, 'plaster'); d.done(); g.quad('Deco', [(-2.6, 2.6, 2.9), (-2.6, -.6, 2.9), (2.6, -.6, 2.9), (2.6, 2.6, 2.9)], uvc('woodd'))
    house(S, 'crgw', at(-5.4, 1.0, pi/2), 8.6, 3.0, 3, 1, 3.2, rise=2.3, open_=((0, 2), (1, 0), (2, 0)), rail='railm', **{**k, 'over': 1.25}); stairs(g, (0, 5.2, -.85), (0, 3.7, 0), 2.2); S.lamps += [(*place(c, (0, 2.4, 2.4))[:3], 0)]
def ounjeong(S, b=OUJ):
    c = house(S, 'ouj', (b['x'], b['y'], b['z']-Z0, radians(b['rz'])), 3.4, 3.4, 1, 1, 2.75, 'old', 1.35, 'hip', nb=1, th=.2, rise=2.1, rs=.7, col='red', open_=[(k, 0) for k in range(4)], rail='railr', base=.75, stone=.9, chw=0, sig=('s_oun', 0, (1.05, .36)), bk='bko'); g = c['body']; R, zp = gables(dict(hi=Geo(), lo=Geo(), body=Geo()), S, 'ouj', 3.4, 3.4, 2.75, 1.35, 'old', 1, .2, .7, 'hip', 2.1, put=False)
    finial(g, 0, 0, R.zr+.02, .42); g.quad('Deco', [(-1.7, -1.7, 2.9), (-1.7, 1.7, 2.9), (1.7, 1.7, 2.9), (1.7, -1.7, 2.9)], uvr('ceil')); stairs(g, (0, 3.6, -.75), (0, 2.6, 0), 1.6); g.box((-1.65, -1.65, .24), (1.65, 1.65, .42), 'woodd')
def chunchu(S, b=CCG):
    """춘추관: 맞배지붕을 얹은 세 층 건물과 동쪽의 낮은 채. 창과 벽의 짜임은 단순하게 어림했다"""
    G0 = -(b['z']-b['g'])
    for id, (u, v), l, w, fl, over, rise in (('ccg', (0, 0), 28., 20., (4.4, 3.8, 3.8), 2.3, 6.6), ('ccge', (-29.2, -1.), 29., 17., (4.4, 3.8), 2.0, 5.6)):
        x, y = loc(b, u, v); c = S.chunk(id, x, y, b['z']-Z0, radians(b['rz'])); c['r'] = 18; g = c['body']; H = sum(fl); g.box((-l/2-1.2, -w/2-1.2, G0-.6), (l/2+1.2, w/2+1.2, 0), m='Stone', skip='-z'); n = round(l/4.67)
        for k, ((a, L, D), U) in enumerate(zip(sides(l, w), (np.linspace(-l/2, l/2, n+1), np.linspace(-w/2, w/2, 5))*2)):
            d = Side(c, S, id, a, L, D); z = 0
            for i, h in enumerate(fl):
                d.wall(-L/2, L/2, z, z+(.9 if i else h), -.02, 'Block' if i == 0 else 'Stone'); i and d.fill(-L/2, L/2, z+.9, z+h, -.02, 'plaster')
                for p, q in zip(U, U[1:]):
                    if k == 0 and i == 0 and id == 'ccg' and abs(p+q) < 9: d.glass(p+.4, q-.4, .1, h-.7, .02); [d.box(x_-.05, x_+.05, 0, h-.7, 0, .10, 'bronze', '-y -z') for x_ in np.linspace(p+.4, q-.4, 4)]; continue
                    m = 3; a_, e = p+.75, q-.75; d.box(a_-.12, e+.12, z+1.0, z+h-.75, 0, .08, m='Stone', skip='-y'); [d.q(a_+(e-a_)*t/m, a_+(e-a_)*(t+1)/m, z+1.12, z+h-.87, .09, 'kyod') for t in range(m)]
                z += h; d.box(-L/2-.05, L/2+.05, z-.5, z-.08, 0, .16, m='Stone', skip='-y')
            [d.g.box((u-.28, D-.1, 0), (u+.28, D+.30, H), m='Stone', skip='-z -y') for u in (U if k in (0, 2) else U[1:-1])]
            if k == 0 and id == 'ccg': sign(d, 0, .4, H-3.2, 3.6, 1.24, 's_chun', .05)
            d.done()
        gables(c, S, id, l, w, H, over, 'plain', 1, .24, rs=1.25, k=1.2, gap=4.67/3, step=.38, rise=rise, kind='mat', chw=1.1, lift=.8, bk='bkc', oy=2.2); S.solid.append((id, l/2+.4, w/2+.4, -1, H+7)); S.flat_floor.append((id, l/2+1.2, w/2+1.2, 0., -w/2-1.2))
    c = S.b['ccg']; g = c['body']; stairs(g, (0, 13.4, G0), (0, 11.2, 0), 14); S.flat_floor.append(('stair', *place(c, (0, 12.3, 0)), 7, 1.1, G0, 0.)); g.box((-7.4, 10.0, 4.1), (7.4, 14.2, 4.5), m='Stone'); [column(g, x, 13.3, 0 if abs(x) < 5 else G0, 4.1, .3) for x in (-6.8, 6.8)]; S.lamps += [(*place(c, (u, 12, 3.6))[:3], 1) for u in (-4, 4)]
    x0, y0 = 10.4, 13.9; hz = 1.62+G0; Yd = np.linspace(-.85, .85, 9); rd = 1.02-.16*(Yd/.85)**2; [g.tube([(x0, y0+s*y, hz) for y in Yd], rd, 24, 'red', cap='drum') for s in (1, -1)]
    for s in (-1, 1): g.tube([(x0, y0+s*y, hz) for y in (.66, .84)], [.945, .885], 24, 'gold'); [g.box((x0+q*.62-.09, y0+s*.52-.09, G0), (x0+q*.62+.09, y0+s*.52+.09, hz-.55), 'woodd') for q in (-1, 1)]; g.box((x0-.95, y0+s*.52-.08, hz-.86), (x0+.95, y0+s*.52+.08, hz-.68), 'woodd'); g.box((x0+s*.62-.08, y0-.8, G0+.12), (x0+s*.62+.08, y0+.8, G0+.30), 'woodd')      # 큰 북
# ───────────────────────────── 멀리 보이는 경복궁: 지붕과 몸체만
def palace(S, city):
    c = S.chunk('palace', 0, 0, 0, 0); c['r'] = 900; g = c['body']; ROOF = {}
    for x, y, a, l, w, bs, h in city['halls']:
        z = bs; k = max(.6, min(1.5, h/4)); g_ = Geo(); g_.box((-l/2-.8, -w/2-.8, -1.5), (l/2+.8, w/2+.8, bs), m='Stone', skip='-z')
        for (t, L, D) in sides(l, w): d = Side(dict(body=g_, at=(0, 0, 0, 0)), S, '', t, L, D); n = max(1, round(L/3.2)); U = np.linspace(-L/2, L/2, n+1); [d.q(p, q, bs, bs+h*.86, 0, ('ddig', 'walld')[(i+(t != 0)) % 2]) for i, (p, q) in enumerate(zip(U, U[1:]))]; d.fill(-L/2, L/2, bs+h*.86, bs+h, .05, 'turq'); d.done()
        ov = 1.2+.25*h*k*.5; X, Y = l/2+ov, w/2+ov; R = Roof('gable' if l > 9 else 'gable', X, Y, bs+h-.1, bs+h+Y*.62, .4, .4, .4, max(.5, l/2-Y*.2), Y*.5, max(.6, l/2-Y*.2+.3)); quarter(g_, roof_lo(R, 'old', l/2+.2, w/2+.2, bs+h, rs=k*.8, chw=k*.8)); ROOF[(x, y)] = g_; yield float(x), float(y), radians(float(a)), g_
