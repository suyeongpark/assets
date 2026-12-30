"""합천 해인사 장경판전 모델. 단위 m. 두 판전 사이 마당의 가운데가 원점이고 마당 바닥이 z=0. x는 건물의 긴 쪽(남남동), y는 앞(서남서)에서 뒤(동북동).
  SIGN_FONT=글꼴.otf python panjeon.py [출력 폴더]   -> janggyeong_panjeon.blend / .glb / .usdz, web/src/data/*, 미리보기 그림
  SIGN_FONT: 현판과 경판 글씨용 Noto Serif CJK KR Bold (SIL OFL 1.1)
  PREVIEW=none 이면 .glb와 화면 자료만, PREVIEW=day 처럼 주면 그 그림 하나만 작게 그린다
kit.py(도구) -> halls.py(수다라장과 법보전) -> 이 파일(사간전, 담과 문, 앞쪽 전각, 땅과 숲, 내보내기) 순서로 쓴다"""
import gzip, sys, os, time
sys.dont_write_bytecode = True
from halls import *
from mathutils import Matrix, Vector
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
PREVIEW = os.environ.get('PREVIEW'); T0 = time.time(); NAME = 'janggyeong_panjeon'
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
TEMPLE, AROUND = coll('Haeinsa'), coll('Surroundings'); DATA = np.load(HERE+'/data/haeinsa.npz')

# ══ 동사간전과 서사간전: 앞 2칸, 옆 1칸, 맞배지붕. 앞은 온통 살창이고 칸마다 널문이 있다
def natural(c=OUTW): EAVE.update(raf=tuple(A(c)*.95), top=tuple(A(c)*.7), mid=tuple(A(c)*.7), disc=False, barge=tuple(A(c)*.62))
def gable_roof(name, X, Y, H, ax, ay, zw, sp=.30, lift=.16): S = Roof(X, Y, H, None, lift, 0, .16, .08); roof_half(name, S, ax, ay, zw, False, sp, 10); return S
def timber(name):                                                # 단청 칠 대신 나무 재질로 바꾼다
    q = GEO[name].p
    if 'Paint' in q: p = q.pop('Paint'); w = q.get('Wood'); q['Wood'] = p if w is None else dict(v=w['v']+p['v'], c=w['c']+p['c'], f=w['f']+[[i+w['n'] for i in f] for f in p['f']], uv=w['uv']+p['uv'], n=w['n']+p['n'])
SBX, SBY, SH = 3.32, 1.72, 2.95                                   # 반폭 둘(긴 쪽이 x), 기둥 높이
def sagan():
    natural(); X, Y = 4.62, 3.0; g = Geo('Sagan'); S = Roof(X, Y, 1.75, None, .16, 0, .16, .08); ze = SH+.42-S.P(Y-SBY); roof_half('SaganRoof', S, SBX, SBY, SH+.16-ze, False, .30, 10); timber('SaganRoof')
    for x in (-SBX, 0, SBX): [column_(g, x, s*SBY, SH, .19) for s in (-1, 1)]; wood(g, x-.12, x+.12, -SBY, SBY, SH-.05, SH+.25, INW); [wood(g, x-.09, x+.09, s*1.0-.09, s*1.0+.09, SH+.25, SH+.80, INW) for s in (-1, 1)]; wood(g, x-.10, x+.10, -1.2, 1.2, SH+.80, SH+1.02, INW)
    for y, z in ((-SBY, SH+.16), (SBY, SH+.16)): pole(g, (-X+.15, y, z), (X-.15, y, z), .12, 9, OUTW); wood(g, -SBX, SBX, y-.08, y+.08, SH-.32, SH+.02, OUTW)
    for x0 in (-SBX, 0):
        a, b = x0+.19, x0+SBX-.19; m = (a+b)/2; wood(g, a, b, -SBY-.09, -SBY+.09, .02, .26, OUTW*.8)
        for z in (.98, 2.02): wood(g, a, b, -SBY-.05, -SBY+.05, z, z+.13, OUTW*.8)
        for u in (a, m-.62, m+.52, b-.10): wood(g, u, u+.10, -SBY-.06, -SBY+.06, .26, SH-.32, OUTW*.8)
        n = int((b-a)/.115)
        for i in range(n):
            u = a+(i+.5)*(b-a)/n; z0 = 2.02 if m-.6 < u < m+.6 else .26; wood(g, u-.021, u+.021, -SBY-.03, -SBY+.03, z0, SH-.32, OUTW*.72, 'bt')
        for i in range(6): wood(g, m-.52+i*.173, m-.52+i*.173+.169, -SBY-.13, -SBY-.08, .20, 2.05, DOORW*.85)
        for z in (.42, 1.10, 1.76): wood(g, m-.54, m+.54, -SBY-.165, -SBY-.13, z, z+.10, DOORW*.65)
        wall(g, a, b, .3, SH-.32, SBY, c=(.88, .74, .52)); wood(g, a, b, SBY-.09, SBY+.09, .02, .3); wood(g, a, b, SBY-.07, SBY+.07, 1.45, 1.62)
    for s in (-1, 1):
        x = s*SBX
        with g.at(x, 0, 0, s*pi/2): wall(g, -SBY+.17, SBY-.17, .3, SH-.05, 0, c=(.88, .74, .52)); wood(g, -SBY, SBY, -.09, .09, .02, .3); wood(g, -SBY, SBY, -.07, .07, 1.45, 1.62); g.add('Wall', [(-SBY, 0, SH), (SBY, 0, SH), (0, 0, SH+1.35)], [[0, 1, 2]], None, (.88, .74, .52))
    g.box('Ground', -SBX-1.0, SBX+1.0, -SBY-1.1, SBY+.9, -.3, -.01, (.56, .47, .34), 'b')
    for z in (.45, 1.1, 1.75, 2.4): wood(g, -SBX+.25, SBX-.25, .30, .42, z-.05, z+.04, INW); wood(g, -SBX+.25, SBX-.25, .95, 1.07, z-.05, z+.04, INW)
    for x in (-SBX+.3, -1.6, 0, 1.6, SBX-.3): [wood(g, x-.06, x+.06, y-.06, y+.06, 0, 2.8, INW) for y in (.36, 1.01)]
    kids = [('Sagan', np.eye(4)), ('SaganRoof', T(0, 0, ze)), ('SaganRoof', T(0, 0, ze, pi))]
    for z in (.45, 1.1, 1.75): kids += [(f'RowT{RG.integers(VAR)}', T(x, .34, z+.045)) for x in (-2.3, -.8, .8, 2.3)]
    return kids
SG_ = sagan(); group(SG_, 27.9, 0, .32, -pi/2); group(SG_, -26.7, -.2, .32, pi/2)

# ══ 담과 문
def cells(w, h, s, rg, jit=.42):
    """w x h 안을 서로 맞물린 볼록 다각형으로 나눈다"""
    ny = max(1, int(round(h/s/.72))); P = []
    for j in range(ny): n = max(1, int(round(w/s*(.8+.4*rg.random())))); P += [((i+.5+(rg.random()-.5)*jit*1.6)*w/n, (j+.5+(rg.random()-.5)*jit*.6)*h/ny) for i in range(n)]
    P = A(P); out = []
    for i, p in enumerate(P):
        poly = [A([0., 0]), A([w, 0.]), A([w, h]), A([0., h])]
        for k in np.argsort(((P-p)**2).sum(1))[1:14]:
            q = P[k]; n = q-p; n = n*A([1, 2.0]); c = n@(p+q)/2; new = []
            for a, b in zip(poly, poly[1:]+poly[:1]):
                da, db = a@n-c, b@n-c
                if da <= 0: new.append(a)
                if da*db < 0: new.append(a+(b-a)*da/(da-db))
            poly = new
            if len(poly) < 3: break
        if len(poly) >= 3: out.append(A(poly))
    return out
def roundpoly(P, n, gap):
    c = P.mean(0); Q = []
    for a, b in zip(P, np.roll(P, -1, 0)): Q += [a*.94+b*.06, a*.06+b*.94]
    Q = A(Q); d = np.r_[0, np.cumsum(np.linalg.norm(np.roll(Q, -1, 0)-Q, axis=1))]; t = np.arange(n)/n*d[-1]; Q = np.concatenate([Q, Q[:1]]); R = np.stack([np.interp(t, d, Q[:, k]) for k in (0, 1)], 1); v = R-c; l = np.linalg.norm(v, axis=1)[:, None]; return c+v*np.maximum(.3, 1-gap/l), c
STONES = [(.36, .315, .245), (.40, .35, .27), (.32, .285, .235), (.38, .32, .24), (.29, .27, .235), (.42, .38, .31)]
def rubble(g, w, h, s, rg, n=13, depth=.10, gap=.012):
    """앞면이 -y인 막돌 벽"""
    g.add('Stone', [(0, .03, 0), (w, .03, 0), (w, .03, h), (0, .03, h)], [[0, 1, 2, 3]], None, (.16, .145, .12))
    for P in cells(w, h, s, rg):
        R, c = roundpoly(P, n, gap); d = depth*(.6+.7*rg.random()); col = A(STONES[rg.integers(len(STONES))])*(.72+.42*rg.random()); tilt = rg.normal(size=2)*.05; f = lambda k, y: [(c[0]+(q[0]-c[0])*k, y+(tilt@(q-c))*(k < .95), c[1]+(q[1]-c[1])*k) for q in R]; g.loft('Stone', [f(1, .03), f(.985, -d*.62), f(.90, -d*.97)], cap=(False, True), c=col)
for i in range(4): rubble(Geo(f'Rubble{i}'), 4.0, 2.0, .92, np.random.default_rng(20+i))
def stonewall(p, q, z0, z1, around=False, cap=True):              # p에서 q로 갈 때 오른쪽(-y 쪽)이 앞면
    p, q = A(p, float), A(q, float); L = np.hypot(*(q-p)); th = atan2(*(q-p)[::-1]); n = max(1, int(round(L/4))); [put(f'Rubble{RG.integers(4)}', *(p+(q-p)*i/n), z0, th, L/n/4, 1, (z1-z0)/2, around=around) for i in range(n)]
g = Geo('CapRow'); P = A([[0, -.50, -.20], [0, -.25, -.08], [0, 0, .06]])
for s in (1, -1): Q = P*A([1, s, 1]); tilerow(g, Q, X_, NY*s); pan(g, Q, Q+X_*SP, NY*s)
g = Geo('CapRidge'); ridge(g, [(0, 0, .02), (1, 0, .02)], .24, .20)
WALLC = (.66, .60, .56)
def tilewall(p, q, z0, z1, discs=True, around=False, w=.46):
    """기와를 켜켜이 박은 흙담. 지붕 기와를 얹고 앞면에 수막새를 박는다"""
    p, q = A(p, float), A(q, float); L = np.hypot(*(q-p)); th = atan2(*(q-p)[::-1]); M = T(*p, 0, th); n = f'TileWall{len([1 for k in GEO if k.startswith("TileWall")])}'; g = Geo(n); o = RG.random()*5; H = z1-z0
    for y, s in ((-w/2, 1), (w/2, -1)): g.add('TileWall', [(0, y, z0), (L, y, z0), (L, y, z1), (0, y, z1)], [[0, 1, 2, 3][::s]], [[(o, 0), (o+L/2.4, 0), (o+L/2.4, H/1.2), (o, H/1.2)][::s]], WALLC)
    for x, s in ((0, -1), (L, 1)): g.add('TileWall', [(x, -w/2, z0), (x, w/2, z0), (x, w/2, z1), (x, -w/2, z1)], [[0, 1, 2, 3][::s]], [[(0, 0), (.2, 0), (.2, H/1.2), (0, H/1.2)][::s]], WALLC)
    g.box('TileWall', 0, L, -w/2-.05, w/2+.05, z1-.02, z1+.05, WALLC); put(n, M=M, around=around)
    k = int(L/SP); [put('CapRow', (i+.02)*L/k, 0, z1+.22, 0, L/k/SP, 1, 1, M=M, around=around) for i in range(k)]; put('CapRidge', 0, 0, z1+.22, 0, L, 1, 1, M=M, around=around)
    if discs:
        for j, z in enumerate(np.arange(z0+.42, z1-.15, .42)): [g.lathe('Lime', [(.085, 0), (.085, .02), (.07, .028), (.02, .032)], 10, A((.62, .60, .55))*RG.uniform(.8, 1.1)) for x in np.arange(.7+(j % 2)*.65, L-.3, 1.3) for c_ in [setattr(g, 'M', T(x, -w/2, z)@A([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]))]]; g.M = np.eye(4)
# 앞담: 돌 축대 위의 기와 담. 가운데 보안문
Z1, Z2, Z3 = -5.6, -9.4, -13.4; YW = -20.6; WX = 35.5            # 대적광전 마당, 앞마당, 구광루 앞의 높이
for s, x0, x1 in ((-1, -WX, -1.95), (1, 1.95, WX)): tilewall((x0, YW), (x1, YW), -.35, 1.65); stonewall((x0, YW-.34), (x1, YW-.34), -2.35, -.33)
g = Geo('WallBase'); g.box('Stone', -WX, WX, YW-.20, YW+.5, -2.4, -.34, (.30, .27, .22), 's')
for x in np.arange(-WX, WX-.1, 1.42): g.cbox('Stone', x+.012, min(x+1.42, WX)-.012, YW+.2, -18.62, -.5, .028, .03, A((.40, .36, .30))*RG.uniform(.8, 1.15))
for y0, y1, z in ((-24.6, YW-.36, -2.32), (-28.0, -24.6, -3.98)): g.box('Ground', -WX-4, WX+4, y0-.02, y1, z-1.9, z, (.13, .20, .05), 'bs')
for y, z in ((-24.6, -2.32), (-28.0, -3.98)): [g.cbox('Stone', x+.01, x+1.59, y-.16, y+.35, z-.22, z+.03, .025, A((.52, .48, .41))*RG.uniform(.8, 1.1)) for x in np.arange(-WX-4, WX+4-.1, 1.6) if abs(x+.8) > 2.6]
put('WallBase'); stonewall((-WX-4, -24.6), (WX+4, -24.6), -3.98, -2.5); stonewall((-WX-4, -28.0), (WX+4, -28.0), Z1-.05, -4.16)
def flight(name, w, n, rise, run, cheek=.42, c=(.42, .38, .31)):   # 원점은 맨 위 앞 모서리. -y로 내려간다
    g = Geo(name)
    for i in range(n):
        x = -w/2; z = -i*rise
        while x < w/2-.01: l = min(w/2-x, RG.uniform(.9, 1.9)); l = w/2-x if w/2-x-l < .5 else l; g.cbox('Stone', x+.004, x+l-.004, -(i+1)*run, -i*run+.12, z-rise-.03, z-.008*RG.random(), .018, A(c)*RG.uniform(.80, 1.12)); x += l
    H, D_ = n*rise, n*run
    for s in (-1, 1): g.ext('Stone', [(.10, .06), (.10, -H), (-D_-.25, -H), (-D_-.25, -H+.10), (-.05, .06)], *sorted((s*w/2, s*(w/2+cheek))), 'x', A(c)*.95)
flight('StairGate', 4.4, 26, 5.6/26, .30); put('StairGate', 0, -22.95, .0)
g = Geo('GateFloor'); g.box('Stone', -2.6, 2.6, -23.05, -19.6, -5.2, .0, A((.50, .46, .39)), 'b'); put('GateFloor')
def gate():                                                      # 보안문: 한 칸 맞배지붕
    natural(); g = Geo('Boanmun'); X, Y, ax, ay = 2.85, 2.2, 1.55, .95; h = 2.75; S = Roof(X, Y, 1.35, None, .16, 0, .15, .06); ze = h+.42-S.P(Y-ay); roof_half('BoanmunRoof', S, ax, ay, h+.18-ze, False, .30, 9); timber('BoanmunRoof')
    for x in (-ax, ax):
        for y in (-ay, ay): column_(g, x, y, h, .17)
        wood(g, x-.10, x+.10, -ay-.3, ay+.3, h-.02, h+.24); g.add('Wood', [(x, -ay, h+.2), (x, ay, h+.2), (x, 0, h+1.05)], [[0, 1, 2]], [[(0, 0), (1, 0), (.5, .6)]], OUTW*.8); wood(g, x-.05, x+.05, -ay, ay, .1, h, DOORW*.8)
    for y in (-ay, ay): pole(g, (-X+.15, y, h+.20), (X-.15, y, h+.20), .11, 9); wood(g, -ax, ax, y-.09, y+.09, h-.30, h-.02)
    wood(g, -ax, ax, -.12, .12, .0, .24); wood(g, -ax, ax, -.10, .10, 2.25, 2.45); [wood(g, i*.24-1.45, i*.24-1.45+.235, -.04, .04, 2.45, h, DOORW) for i in range(12)]
    for s in (-1, 1): wood(g, *sorted((s*.95, s*1.10)), -.10, .10, .1, 2.3); [wood(g, *sorted((s*(1.14+.0), s*1.40)), -.04, .04, .1, 2.3, DOORW)]; [wood(g, *sorted((s*.97, s*1.03)), .10+i*.23, .10+i*.23+.225, .16, 2.24, DOORW) for i in range(4)]
    for i, s in ((4, 1), (5, -1)): x = s*ax; g.pic(f'jr{i}', [(x-.15, -ay-.24, .75), (x+.15, -ay-.24, .75), (x+.15, -ay-.22, 2.35), (x-.15, -ay-.22, 2.35)], m='Sign'); wood(g, x-.16, x+.16, -ay-.235, -ay-.17, .73, 2.37, DOORW*.8, 's')
    P = lambda w, z, H, y: [(-w/2, y, z), (w/2, y, z), (w/2, y-.16, z+H), (-w/2, y-.16, z+H)]
    g.pic('eight', P(1.95, 2.52, .49, -ay-.30), m='Sign'); g.loft('Wood', [[(a, b+e, c) for a, b, c in P(1.95, 2.52, .49, -ay-.30)] for e in (.004, .06)], cap=(False, True), uv=(1, 1), c=DOORW*.5); g.pic('boan', P(1.1, 1.92, .39, -.13), m='Sign'); g.loft('Wood', [[(a, b+e, c) for a, b, c in P(1.1, 1.92, .39, -.13)] for e in (.004, .05)], cap=(False, True), uv=(1, 1), c=DOORW*.5)
    return [('Boanmun', np.eye(4)), ('BoanmunRoof', T(0, 0, ze)), ('BoanmunRoof', T(0, 0, ze, pi))]
group(gate(), 0, -21.6, .0)
# 옆담과 뒤쪽 축대, 비탈을 오르내리는 담
def stepwall(P, seg=2.4):                                        # 땅을 따라 계단처럼 층이 지는 담
    P = [A(p, float) for p in P]
    for a, b in zip(P, P[1:]):
        L = np.hypot(*(b-a)); n = max(1, int(round(L/seg)))
        for i in range(n): p, q = a+(b-a)*i/n, a+(b-a)*(i+1)/n; z = max(float(height(*p)), float(height(*q)), float(height(*((p+q)/2)))); lo = min(float(height(*p)), float(height(*q))); tilewall(p, q, z+.05, z+1.15, False, w=.42); M = (p+q)/2; g = GEO[INST[-1][0]]; stonewall(p+(q-p)*0, q, lo-.4, z+.10) if n else None

# ══ 땅: Copernicus DEM(나무 높이가 섞인 표면)을 낮추고, 절터의 단은 사진과 계단 수로 정한다
MID, FAR = DATA['mid']/10.-651, DATA['far']/2.-651; ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
def bil(G_, r, s, x, y): n = G_.shape[0]; u, v = np.clip((np.asarray(x, float)+r)/s, 0, n-1.001), np.clip((np.asarray(y, float)+r)/s, 0, n-1.001); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j; return (G_[j, i]*(1-u)+G_[j, i+1]*u)*(1-v)+(G_[j+1, i]*(1-u)+G_[j+1, i+1]*u)*v
fr = np.random.default_rng(4).random((64, 64))
def nz(x, y): i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); f = lambda a, b: fr[a % 64, b % 64]; return (f(i, j)*(1-u)+f(i+1, j)*u)*(1-v)+(f(i, j+1)*(1-u)+f(i+1, j+1)*u)*v
fb = lambda x, y: nz(x, y)*.55+nz(x*2.1+7, y*2.1+3)*.28+nz(x*4.3+1, y*4.3+9)*.17
box = lambda x, y, x0, x1, y0, y1: np.hypot(np.maximum(0, np.maximum(x0-x, x-x1)), np.maximum(0, np.maximum(y0-y, y-y1)))
BL, NM = DATA['bld'], list(DATA['names']); PADS = []
def natural_ground(x, y): return bil(MID, 1050, 30, x, y)-5.0+(fb(x*.05+9, y*.05)-.5)*2.4*ss(40, 90, np.hypot(x, y+30))
def terraces(x, y):
    h = natural_ground(x, y); yard = np.where(y > -20.0, 0., np.where(y > -26.4, -4.2, np.where(y > -60.0, Z1, np.where(y > -111, Z2, Z3+np.minimum(0, (y+132)*.09))))); w = 1-ss(0, 15, box(x, y, -56, 64, -176, 19)); back = 1.35+np.maximum(0, y-20.5)*.40; b = 1-ss(0, 26, box(x, y, -40, 44, 20.5, 37)); h = h*(1-b)+np.minimum(back, h+3)*b
    k = (1-ss(0, 6, box(x, y, -WX-.3, WX+.3, -30, 60)))*(y > -20.0)+(y <= -20.0)*1.; yard = np.where(y > -20.0, np.where(np.abs(x) > WX+.3, 0+(h-0)*(1-k), 0.), yard); return np.where(y > 21.6, h, h*(1-w)+yard*w)
def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); h = terraces(x, y)
    for x0, x1, y0, y1, z, f in PADS: w = 1-ss(0, f, box(x, y, x0, x1, y0, y1)); h = h*(1-w)+z*w
    return h
def zone(x, y): return None if not (-70 < x < 78 and -178 < y < -21) else Z1 if y > -61.9 else Z2 if y > -111 else float(terraces(x, y))
SKIP = {'장경판전', '대적광전', '구광루'}; HALLS = []
for (x, y, w, d, a), n in zip(BL, NM):
    if n in SKIP or np.hypot(x, y) > 420 or (abs(x) < 34 and -24 < y < 28): continue
    z = zone(x, y); z = z if z is not None else float(np.mean([terraces(x+i*w/2, y+j*d/2) for i in (-1, 0, 1) for j in (-1, 0, 1)])); r = max(w*abs(cos(a))+d*abs(sin(a)), 1)/2, max(d*abs(cos(a))+w*abs(sin(a)), 1)/2; HALLS.append((x, y, w, d, a, z, n)); PADS.append((x-r[0]-1, x+r[0]+1, y-r[1]-1, y+r[1]+1, z, 7 if abs(x) > 60 or y < -175 or y > -22 else 1.5))
# 법보전 둘레의 담과 축대
stonewall((-WX, 20.4), (WX, 20.4), -.1, 1.45); g = Geo('BackCurb'); [g.cbox('Stone', x+.01, x+1.59, 20.2, 20.75, 1.32, 1.50, .025, A((.52, .48, .41))*RG.uniform(.8, 1.1)) for x in np.arange(-WX, WX-.1, 1.6)]; g.box('Ground', -WX, WX, 20.7, 23.4, .2, 1.46, (.13, .20, .05), 'b'); put('BackCurb')
tilewall((WX, YW), (WX, 20.6), -.2, 1.45, False); stepwall([(-WX, 21.2), (-44, 50)]); stepwall([(-44, 50), (-53, 30), (-56, 14)]); tilewall((-WX, 6), (-WX, 20.4), -.2, 1.45, False); tilewall((-WX, YW), (-WX, -6.5), -.2, 1.45, False)
stonewall((WX+.35, YW-3), (WX+.35, 21), -4.2, -.15)

# ══ 대적광전과 앞마당. 단청이 있는 전각은 kit.hall
Q = lambda *b: list(np.cumsum([0, *b])-sum(b)/2); EAVE.update(raf=GREEN, top=REDD, mid=JADE, disc=True, barge=None)
DJ = hall('Daejeok', Q(4.7, 5.1, 5.6, 5.1, 4.7), Q(4.4, 4.7, 4.7, 4.4), 4.3, 1.45, (3.3, 3.1), 6.9, 10.6, dict(S=['door', 'door', 'open', 'door', 'door'], N=['wall', 'door', 'door', 'door', 'wall'], E=['door', 'wall', 'wall', 'door'], W=['door', 'wall', 'wall', 'door']), dict(S=[2, 2, 3, 2, 2], N=[2, 2, 3, 2, 2], E=[2], W=[2]), .95, .34, base=(2.4, 2.4, 2.6, 2.2, 1.0, [(0, 0, 11.75, 4.2)]), r=.30, sp=.33)
for nm, y, w, z in (('daejeok', -9.1-1.0, 1.5, 2.95), ('daebang', None, 3.3, 4.55)):
    g = GEO['Daejeok']; a, b, c, d = REG[nm]; H = w*(190/140 if nm == 'daejeok' else 110/460); s = 1 if y else -1; y0 = y or 10.5; q = [(-s*w/2, y0, z), (s*w/2, y0, z), (s*w/2, y0-s*.28, z+H), (-s*w/2, y0-s*.28, z+H)]; g.pic(nm, q, m='Sign'); g.loft('Paint', [[(u, v+s*e, t) for u, v, t in q] for e in (.01, .09)], cap=(False, True), c=REDD)
group(DJ, 3.8, -45.7, Z1+1.0)
def lowhall(name, w, d, hc, H, G, bays, nb=3, white=True, fac='door', base=.6, sp=.36, lift=.55):
    """곁 전각: 처마와 기와는 같은 방식, 벽은 회벽과 문. 공포는 놓지 않는다"""
    ox, oy = 1.55, 1.6; ax, ay = w/2-ox, d/2-oy; hip = G is not None; EAVE.update(raf=GREEN, top=REDD, mid=JADE, disc=False); S = Roof(w/2, d/2, H, G, lift if hip else .25, .2 if hip else 0, .3, .3 if hip else .12); ze = hc+.42-S.P(oy); roof_half(name+'Roof', S, ax, ay, hc+.12-ze, False, sp, 5, .75 if sp < .6 else 1.4); g = Geo(name)
    nx = max(2, int(round(2*ax/2.9))) if bays is None else bays; ny = max(1, int(round(2*ay/3.0))); xs, ys = np.linspace(-ax, ax, nx+1), np.linspace(-ay, ay, ny+1); C_ = (.78, .72, .60) if white else YEL
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            if i in (0, nx) or j in (0, ny): g.loft('Paint', [[(x+.17*cos(t), y+.17*sin(t), z) for t in np.arange(8)*pi/4] for z in (0, hc)], c=RED)
    for th, us, q, front in ((0, xs, ay, 1), (pi, -xs[::-1], ay, 0), (pi/2, ys, ax, 0), (-pi/2, -ys[::-1], ax, 0)):
        with g.at(0, 0, 0, th):
            g.box('Paint', us[0], us[-1], -q-.10, -q+.10, hc-.34, hc+.10, GREEN); 
            for i, (a, b) in enumerate(zip(us, us[1:])):
                m = 'door' if front else 'wall' if i % 2 else 'window'; a, b = a+.15, b-.15; g.box('Paint', a, b, -q-.08, -q+.08, 0, .18, RED); g.box('Paint', a, b, -q-.07, -q+.07, hc-.75, hc-.62, RED); panel(g, a, b, -q, hc-.62, hc-.34, C_, False)
                if m == 'door':
                    n = max(2, int(round((b-a)/.8))); k = (b-a)/n; [g.pic('doorD' if white else 'door', [(a+j*k+.01, -q-.04, .18), (a+(j+1)*k-.01, -q-.04, .18), (a+(j+1)*k-.01, -q-.04, hc-.75), (a+j*k+.01, -q-.04, hc-.75)], (1.25, 1.2, 1.1)) for j in range(n)]
                else:
                    g.box('Paint', a, b, -q-.07, -q+.07, 1.0, 1.12, RED); panel(g, a, b, -q, .18, 1.0, C_, False); panel(g, a, b, -q, 1.12, hc-.75, C_, False)
                    if m == 'window' and b-a > 1.3: c = (a+b)/2; g.pic('doorD', [(c-.5, -q-.06, 1.2), (c+.5, -q-.06, 1.2), (c+.5, -q-.06, hc-.85), (c-.5, -q-.06, hc-.85)], (1.25, 1.2, 1.1), v=(.35, 1))
    g.box('Paint', -ax, ax, -ay, ay, hc-.4, hc-.3, (.05, .05, .04)); g.box('Stone', -ax-1.0, ax+1.0, -ay-1.1, ay+1.0, -base-1.5, -.02, (.50, .46, .39), 'b'); [g.box('Stone', -1.2, 1.2, -ay-1.1-(i+1)*.3, -ay-1.1, -base-.2, -(i+1)*base/4, (.54, .50, .43), 'bn') for i in range(3)]
    return [(name, np.eye(4)), (name+'Roof', T(0, 0, ze)), (name+'Roof', T(0, 0, ze, pi))]
FRONTS = {'궁현당': pi/2, '관음전': -pi/2, '경학원': pi/2, '보경당': -pi/2}   # 앞마당을 보는 쪽
lib = {}
for x, y, w, d, a, z, n in HALLS:
    if min(w, d) < 5.5 and np.hypot(x, y) > 200: continue
    th = 0. if w >= d else pi/2; th = FRONTS.get(n, th); L_, D_ = max(w, d), min(w, d); near = np.hypot(x, y+50) < 88; L_, D_ = (L_, D_) if near else (max(7., round(L_/4.5)*4.5), max(5.4, round(D_/3.6)*3.6)); D_ = min(D_, 16.5); hc = 2.6+.055*D_+(.35 if near else 0); H = D_*.265; hip = L_/D_ < 1.9 and D_ > 8 or n in ('궁현당', '관음전', '보경당'); key = (round(L_*2), round(D_*2), hip)
    if key not in lib: lib[key] = lowhall(f'Hall{len(lib)}', L_, D_, hc, H, L_/2-D_*.27 if hip else None, None, white=len(lib) % 3 > 0, base=.7, sp=.46 if near else .85)
    group(lib[key], x, y, z+.7, a+th)
def gugwang():                                                   # 구광루: 앞은 두 층, 뒤(앞마당 쪽)는 한 층
    k = lowhall('Gugwang', 29.0, 14.6, 3.6, 4.3, 14.5-3.6, 7, fac='door', base=.5); g = GEO['Gugwang']; g.box('Paint', -12.6, 12.6, -5.5, 5.4, -4.6, -.5, (.13, .035, .025)); g.box('Stone', -13.6, 13.6, -6.6, 6.0, -5.5, -3.9, (.50, .46, .39), 'b')
    for i in range(7): x = -10.8+i*3.6; [g.pic('doorD', [(x+q*.8-.38, -5.52, -3.6), (x+q*.8+.38, -5.52, -3.6), (x+q*.8+.38, -5.52, -1.0), (x+q*.8-.38, -5.52, -1.0)]) for q in (-1, 0, 1)]
    a = GEO['Gugwang']; w = 2.2; [a.pic('s_gu', [(-w/2, -5.9, 2.75), (w/2, -5.9, 2.75), (w/2, -6.15, 2.75+w*.41), (-w/2, -6.15, 2.75+w*.41)])]; return k
group(gugwang(), 6.2, -106.6, Z2+.55)
# 앞마당 축대와 계단: 대적광전 앞
g = Geo('FrontTerrace'); 
for x0, x1 in ((-56, -3.2), (10.8, 64)): stonewall((x0, -62.0), (x1, -62.0), Z2-.05, Z1-.18); [g.cbox('Stone', x+.01, min(x+1.6, x1)-.01, -62.25, -61.7, Z1-.20, Z1+.04, .025, A((.56, .52, .45))*RG.uniform(.85, 1.1)) for x in np.arange(x0, x1-.1, 1.6)]
g.box('Stone', -3.3, 10.9, -62.0, -61.0, Z2-.1, Z1-.01, (.50, .46, .39), 'bn'); [g.box('Ground', a, b, -61.8, -58.4, Z1-1, Z1+.06, (.13, .20, .05), 'b') for a, b in ((-56, -16.2), (-12.8, -3.3), (10.9, 20.3), (23.7, 64))]; [g.box('Stone', a, b, -62.0, -58.4, Z1-3.5, Z1+.03, (.42, .38, .31), 'b') for a, b in ((-3.3, 10.9), (-16.2, -12.8), (20.3, 23.7))]; put('FrontTerrace'); flight('StairMain', 6.6, 19, (Z1-Z2)/19, .34, .5, (.47, .42, .34)); put('StairMain', 3.8, -62.0, Z1)
flight('StairSide', 2.6, 19, (Z1-Z2)/19, .34, .35); put('StairSide', -14.5, -62.0, Z1); put('StairSide', 22, -62.0, Z1)
def pagoda(name, H, w0, c=(.40, .355, .285), n=3):
    """정중삼층석탑: 이중 기단, 세 층, 상륜. 비율은 사진에서 쟀다"""
    g = Geo(name); k = H/6.0; cv = lambda: A(c)*RG.uniform(.88, 1.08); s = lambda P, q=None: g.sq('Stone', [(a*k, b*k) for a, b in P], cv() if q is None else q)
    s([(2.35, -.1), (2.35, .16), (2.28, .20)]); s([(1.95, .18), (1.95, .46), (1.90, .50)]); s([(1.38, .48), (1.38, 1.30)]); s([(1.62, 1.28), (1.62, 1.42), (1.55, 1.46), (1.0, 1.52)]); z = 1.50
    for i in range(4):
        with g.at(r=i*pi/2): [g.box('Stone', *sorted((q*1.24*k, q*1.40*k)), -1.40*k, -1.3*k, .5*k, 1.28*k, cv(), 'btn') for q in (-1, 1)]; g.box('Stone', -.08*k, .08*k, -1.40*k, -1.3*k, .5*k, 1.28*k, cv(), 'btn')
    for w, h, r, hr in ((.76, .98, 1.18, .42), (.62, .40, 1.02, .40), (.52, .36, .88, .38))[:n]:
        s([(w, z), (w, z+h)])
        for i in range(4):
            with g.at(r=i*pi/2): [g.box('Stone', *sorted((q*(w-.12)*k, q*(w+.02)*k)), -(w+.02)*k, -(w-.05)*k, z*k, (z+h)*k, cv(), 'btn') for q in (-1, 1)]
        z += h; st = [(w+.02+(r-w-.16)*(i+1)/4, z+.20*(i+j)/4+(.0008 if j else 0)) for i in range(4) for j in (0, 1)]; s([(w-.02, z)]+st); z += .20; R = [(r*k*a, z*k) for a in (.88,)]
        g.sq('Stone', [(r*.88*k, z*k), (r*k, (z+.004)*k), (r*k, (z+.10)*k), (r*.70*k, (z+.18)*k), (r*.52*k, (z+.30)*k), (r*.50*k, (z+hr-.04)*k)], cv(), .07*k); z += hr-.05
    s([(.30, z), (.30, z+.16), (.36, z+.18), (.36, z+.24)]); z += .22; [g.lathe('Stone', [(a*k, (z+b)*k) for a, b in P], 14, cv()) for P in ([(.24, 0), (.27, .10), (.16, .22), (.10, .24)], [(.10, .22), (.24, .30), (.24, .36), (.10, .42)], [(.09, .42), (.21, .50), (.21, .56), (.09, .62)], [(.08, .60), (.17, .70), (.14, .84), (.03, .95), (0, .97)])]
pagoda('Pagoda', 6.0, 1.3); put('Pagoda', 5.6, -79.5, Z2)
def balustrade():                                                # 탑을 두른 돌난간
    g = Geo('Balustrade'); c = A((.50, .46, .38)); R_, n = 4.0, 4
    for i in range(4):
        with g.at(r=i*pi/2):
            for j in range(n): x = -R_+j*2*R_/n; g.cbox('Stone', x-.13, x+.13, -R_-.13, -R_+.13, -.05, 1.02, .03, c*RG.uniform(.85, 1.1)); x += .13; w = 2*R_/n-.26; g.cbox('Stone', x, x+w, -R_-.08, -R_+.08, .66, .82, .03, c*RG.uniform(.85, 1.1)); g.cbox('Stone', x, x+w, -R_-.10, -R_+.10, -.05, .16, .02, c*RG.uniform(.85, 1.1)); g.cbox('Stone', x+w/2-.16, x+w/2+.16, -R_-.07, -R_+.07, .15, .67, .03, c*RG.uniform(.85, 1.1))
balustrade(); put('Balustrade', 5.6, -79.5, Z2)
def seokdeung():                                                 # 앞마당 석등
    g = Geo('StoneLantern'); c = (.44, .395, .32); O = lambda r, z: [(r*cos(a), r*sin(a), z) for a in pi/8+np.arange(8)*pi/4]; g.cbox('Stone', -.62, .62, -.62, .62, -.05, .34, .03, c); g.lathe('Stone', [(.42, .33), (.45, .42), (.40, .52), (.24, .58)], 24, c); g.loft('Stone', [O(.185, .56), O(.165, 1.45)], c=c); g.lathe('Stone', [(.20, 1.42), (.30, 1.48), (.42, 1.60), (.43, 1.72)], 24, c); g.loft('Stone', [O(.41, 1.72), O(.41, 1.80)], cap=(False, True), c=c)
    for i in range(8): a = pi/8+i*pi/4; g.rod('Stone', (.27*cos(a), .27*sin(a), 1.8), (.27*cos(a), .27*sin(a), 2.35), .055, 6, c)
    g.box('Lamp', -.10, .10, -.10, .10, 1.85, 2.15, (1, .8, .55)); g.loft('Stone', [O(.30, 2.33), O(.55, 2.37), O(.55, 2.45), O(.34, 2.57), O(.14, 2.70)], cap=(True, True), c=c); g.lathe('Stone', [(.13, 2.68), (.15, 2.75), (.09, 2.82), (.13, 2.90), (.05, 3.0), (0, 3.02)], 12, c)
seokdeung(); put('StoneLantern', -1.6, -84.5, Z2); put('StoneLantern', -8.5, -34.0, Z1, 0, .8); put('StoneLantern', 16.5, -58.5, Z1, 0, .9); put('StoneLantern', -8.6, -58.5, Z1, 0, .9)
def flagpole():                                                  # 당간과 괘불대
    g = Geo('Flagpole'); RD = (.36, .075, .055)
    for x in (-.75, .75): pole(g, (x, 0, 0), (x, 0, 7.4), .065, 8, RD, m='Paint'); g.box('Stone', x-.38, x-.13, -.18, .18, 0, 1.25, (.58, .55, .48), 'b'); g.box('Stone', x+.13, x+.38, -.18, .18, 0, 1.25, (.58, .55, .48), 'b')
    for z in (5.4, 6.0): pole(g, (-.75, 0, z), (.75, 0, z), .035, 6, RD, m='Paint')
flagpole(); put('Flagpole', -7.5, -65.5, Z2); put('Flagpole', 15.0, -65.5, Z2)
def summit():                                                    # 판전 뒤 비탈의 수미정상탑(간략)
    g = Geo('SummitPagoda'); c = (.80, .78, .72); g.sq('Stone', [(1.7, -.4), (1.7, .5), (1.5, .55)], c); g.sq('Stone', [(1.2, .5), (1.2, 1.5)], c); z = 1.5
    for i in range(7): w = 1.05*(1-.085*i); g.sq('Stone', [(w*1.35, z), (w*1.45, z+.10), (w*1.42, z+.20), (w*.95, z+.42)], c, .06); g.lathe('Stone', [(w*.72, z+.4), (w*.74, z+.4+.72*(1-.06*i))], 8, c); z += .40+.72*(1-.06*i)
    g.sq('Stone', [(.62, z), (.70, z+.1), (.30, z+.45)], c); g.lathe('Stone', [(.2, z+.4), (.24, z+.6), (.10, z+.8), (.14, z+1.1), (0, z+1.5)], 10, c)
summit(); SPX, SPY = 15.5, 47.; put('SummitPagoda', SPX, SPY, float(height(SPX, SPY)))
# 안내줄과 말뚝: 마당에서 기단으로 오르지 못하게 두른다
g = Geo('Post'); pole(g, (0, 0, 0), (0, 0, .82), .042, 8, (.33, .10, .06), m='Paint'); g.lathe('Paint', [(.05, .80), (.055, .85), (0, .89)], 8, (.36, .11, .07)); g.lathe('Stone', [(.13, 0), (.12, .05), (.05, .07)], 10, (.62, .60, .55)); g = Geo('Rope'); R_ = [(x, 0, .70-.13*(1-(2*x-1)**2)) for x in np.linspace(0, 1, 9)]; g.loft('Paint', [[(x, y, z+q) for y, q in ((-.011, 0), (0, .011), (.011, 0), (0, -.011))] for x, _, z in R_], c=(.45, .07, .045))
def fence(x0, x1, y, n):
    for i in range(n+1): put('Post', lerp(x0, x1, i/n), y, 0)
    for i in range(n): put('Rope', lerp(x0, x1, i/n), y, 0, 0, (x1-x0)/n, 1, 1)
for y in (YH-HY-2.15, -YH+HY+2.15): fence(-24, -2.4, y, 8); fence(2.4, 24, y, 8)

# ══ 나무 모양. 가까이, 중간, 멀리 세 단계
def fir(n, seed, H, tiers, per, size, half=0, k=7):               # 전나무
    r = np.random.default_rng(seed); g = Geo(n); tube(g, [(0, 0, -.3), (.05, 0, H*.5), (0, .05, H*.98)], H*.020, H*.003, k, (.10, .075, .055)); P, N, C_ = [], [], []
    for i in range(tiers):
        t = .12+.86*i/(tiers-1); R = H*.165*(1.06-t)**.8
        for j in range(per): a = (j+r.random()*.7)/per*2*pi+i*1.3; q = R*(.35+.65*r.random()**.6); P.append(A([q*cos(a), q*sin(a), H*t-q*.34+r.normal()*H*.008])); N.append(A([cos(a)*.35, sin(a)*.35, 1.])); C_.append(A((.052, .088, .046))*(.45+.75*(q/R)*(.6+.4*r.random())+.15*r.random()))
    cards(g, P, N, size, half, C_, r); SOFT[n] = 1
def oak(n, seed, H, blobs, per, size, half=1, k=7):               # 느티나무와 참나무: 잎이 지면 가지가 드러난다
    r = np.random.default_rng(seed); g = Geo(n); bark = (.15, .125, .10); fork = A([r.normal()*.3, r.normal()*.3, H*.30]); tube(g, [(0, 0, -.4), (.08, .02, H*.14), fork], H*.030, H*.021, k, bark); P, N, C_ = [], [], []; ctr = A([0, 0, H*.62])
    for i in range(blobs):
        q = (i+.5)/blobs; a = i*2.4+r.random()*.8; L = H*.36*q**.5*(.85+.3*r.random()); c = A([cos(a)*L, sin(a)*L, H*(.86-.36*q+.10*r.random())]); m = lerp(fork, c, .5)+A([cos(a)*L*.10, sin(a)*L*.10, H*.03]); k > 3 and tube(g, [fork-A([0, 0, .15]), m, c], H*.014, H*.004, 5 if k > 5 else 4, bark); R = H*.175*(.8+.4*r.random())
        if k > 5:
            for _ in range(3): d = r.normal(size=3); d[2] = abs(d[2])*.7; d /= np.linalg.norm(d); tube(g, [lerp(m, c, .4), lerp(m, c, .8)+d*R*.5, c+d*R], H*.005, H*.0015, 3, bark)
        for _ in range(per): d = r.normal(size=3); d /= np.linalg.norm(d); p = c+d*A([R, R, R*.70])*(.55+.45*r.random()); P.append(p); u = p-ctr; N.append(u/np.linalg.norm(u)+A([0, 0, .35])); C_.append(A((.60, .60, .60))*(.42+.45*clamp(d[2]*.5+.5)+.30*clamp((p[2]/H-.45)*1.8)+.18*r.random()))
    cards(g, P, N, size, half, C_, r); SOFT[n] = 1
for i in range(2): pine(f'Pine{i}', 30+i, 15., 12, 34); fir(f'Fir{i}', 60+i, 21., 26, 15, .95); oak(f'Oak{i}', 70+i, 14., 15, 34, .80)
pine('PineM', 33, 15., 8, 13, 4, 1.35, .40); fir('FirM', 62, 21., 13, 9, 1.7, 0, 4); oak('OakM', 72, 14., 9, 12, 1.45, 1, 4)
pine('PineF', 50, 14., 5, 3, 3, 2.5, .32); fir('FirF', 63, 21., 6, 4, 2.9, 2, 3); oak('OakF', 73, 14., 5, 4, 2.7, 2, 3)
g = Geo('Bush'); r = np.random.default_rng(9); P = r.normal(size=(120, 3)); P /= np.linalg.norm(P, axis=1)[:, None]; P[:, 2] = abs(P[:, 2]); cards(g, P*A([.9, .9, .8]), P, .34, 1, [A((.55, .60, .50))*(.6+.6*r.random()) for _ in P], r); SOFT['Bush'] = 1
TREEM = ['Pine0', 'Pine1', 'PineM', 'PineF', 'Fir0', 'Fir1', 'FirM', 'FirF', 'Oak0', 'Oak1', 'OakM', 'OakF', 'Bush']
# 자리: 절터와 길, 건물을 비우고 숲을 채운다. 0 소나무 1 전나무 2 넓은잎나무 3 떨기나무
TR = np.random.default_rng(123); TREES = []; ways = []; k = 0; WAY = DATA['way']
for n, t in zip(DATA['way_n'], DATA['way_k']): ways.append((WAY[k:k+n], t)); k += n
segs = A([(*a, *b, 3.4 if t in (2, 4) else 1.6) for w, t in ways for a, b in zip(w, w[1:])])
def dway(x, y): p = segs[:, :2]; d = segs[:, 2:4]-p; q = A([x, y])-p; t = np.clip((q*d).sum(1)/np.maximum((d*d).sum(1), 1e-6), 0, 1); return (np.hypot(*(q-d*t[:, None]).T)-segs[:, 4]).min()
def clear(x, y, m=0):
    if -57-m < x < 65+m and -176 < y < 21: return False
    if -36 < x < 40 and 21 <= y < 38+m: return False
    if -56 < x < -30 and 5 < y < 50 and x > -53-(y-30)*.2-3: return False
    if hypot(x-SPX, y-SPY) < 7+m: return False
    if ((np.abs(x-BL[:, 0]) < BL[:, 2]/2+3.5+m) & (np.abs(y-BL[:, 1]) < BL[:, 3]/2+3.5+m)).any(): return False
    return hypot(x, y) > 420 or dway(x, y) > 1.6+m
def tree(k, x, y, s): TREES.append((x, y, float(HT(x, y))-.15, s, TR.random()*2*pi, k))
HT = height; cellset = set()
def scatter(n, r0, r1, gap):
    c = 0
    for _ in range(n*6):
        if c >= n: break
        a, r = TR.random()*2*pi, (r0*r0+(r1*r1-r0*r0)*TR.random())**.5; x, y = r*cos(a), r*sin(a)-30; key = (round(x/gap), round(y/gap))
        if key in cellset or not clear(x, y): continue
        cellset.add(key); m = fb(A(x*.013+5), A(y*.013+2))+TR.normal()*.10; q = 0 if m > .50 else 2 if m > .33 else (1 if TR.random() < .35 else 2); tree(q, x, y, TR.uniform(.72, 1.28)*(1.0 if q != 1 else .9)); c += 1
scatter(1500, 45, 165, 5.0); scatter(3600, 165, 360, 6.0); scatter(15000, 360, 1000, 8.0)
for x, y, q, s in ((-30, -58, 0, .5), (-36, -66, 2, .55), (-44, -29, 1, 1.15), (-47, -23, 2, .8), (48, -20, 2, .75), (43, 26, 0, .9), (-40, 44, 0, 1.0), (30, 40, 0, 1.05), (4, 44, 0, 1.0), (-10, 43, 1, 1.05), (-24, 42, 2, 1.0), (46, 36, 2, .9), (24, 52, 0, 1.1), (8, 54, 2, 1.1), (62, -20, 0, .8), (-58, -30, 0, .9), (-60, -64, 2, .8), (68, -60, 1, .95), (-34, -118, 2, .7), (30, -116, 0, .75), (-10, -121, 2, .7), (48, -150, 1, .8), (-56, -112, 1, .9)): tree(q, x, y, s)
for x in np.arange(-34, 60, 2.6):
    if abs(x-3.8) > 8.0 and abs(x+14.5) > 2.8 and abs(x-22) > 2.8: tree(3, x+TR.normal()*.4, -60.2+TR.normal()*.3, TR.uniform(.7, 1.35)); TR.random() < .6 and tree(3, x+1.3, -59.4, TR.uniform(.5, .9))
for _ in range(90): x, y = TR.uniform(-38, 38), TR.uniform(23, 37); tree(3, x, y, TR.uniform(.3, .8)) if TR.random() < .5 else None
TREES = A(TREES); print('trees', len(TREES), np.bincount(TREES[:, 5].astype(int)), flush=True)

# ══ 땅 메시: 가까운 곳 1.6 m, 가운데 14 m, 먼 산 100 m
def gridmesh(name, r, s, cx, cy, hole=None, f=height, drop=0.):
    a = np.arange(-r, r+.01, s); X, Y = np.meshgrid(a+cx, a+cy, indexing='ij'); Z = f(X, Y)-drop; n = len(a); g = Geo(name); F = [[i*n+j, (i+1)*n+j, (i+1)*n+j+1, i*n+j+1] for i in range(n-1) for j in range(n-1) if hole is None or not (abs(a[i]+s/2+cx-hole[0]) < hole[2]-s and abs(a[j]+s/2+cy-hole[1]) < hole[2]-s)]; slope = np.hypot(*np.gradient(Z, s)); g.add('Soil', np.stack([X, Y, Z], -1).reshape(-1, 3), F, None, GROUND(X, Y, Z, slope).reshape(-1, 3)); put(name, around=True); return Z
mat('Soil', 'granite', .96)
def yardmask(x, y): return np.maximum.reduce([(np.abs(x) < WX+3)*(y > -21)*(y < 20.6), (x > -56)*(x < 64)*(y < -28)*(y > -176)*1., (x > -56)*(x < -34)*(np.abs(y+4) < 16)*1.])
def GROUND(X, Y, Z, sl):
    y = yardmask(X, Y)[..., None]; k = (.8+.4*fb(X*.15, Y*.15))[..., None]; w = np.zeros(X.shape)
    if abs(X).max() < 200:
        for x0, y0, x1, y1, q in segs:
            if max(abs(x0), abs(x1)) < 220 and max(abs(y0), abs(y1)) < 260: dx, dy = x1-x0, y1-y0; t = np.clip(((X-x0)*dx+(Y-y0)*dy)/max(dx*dx+dy*dy, 1e-6), 0, 1); w = np.maximum(w, np.hypot(X-x0-dx*t, Y-y0-dy*t) < q)
    lawn = ((Y > 20.6)*(Y < 38)*(np.abs(X) < 42))[..., None]; y = np.maximum(y, w[..., None]*(1-lawn)); return (A((.58, .47, .32))*y+(1-y)*np.where(lawn, A((.12, .19, .045)), A((.105, .095, .050))))*k
midh = lambda x, y: np.where(np.hypot(x, y) < 1040, height(x, y), bil(FAR, 12000, 100, x, y)-5.)
def far(x, y): r = np.maximum(np.abs(x), np.abs(y)); t = ss(850, 1040, r); return bil(MID, 1050, 30, x, y)*(1-t)+bil(FAR, 12000, 100, x, y)*t-5.
NR, NS, NCY = 136, 1.6, -40; near_z = gridmesh('TerrainNear', NR, NS, 0, NCY); mid_z = gridmesh('TerrainMid', 1008, 14, 0, 0, (0, NCY, NR), midh, .25); far_z = gridmesh('TerrainFar', 11000, 100, 0, 0, (0, 0, 960), far, 6.)

# ══ 메시로 바꾸고 놓기
tri = {}; used = {n for n, _, _ in INST}; roots = {}
for n in sorted(used | set(TREEM)): build(GEO[n]); tri[n] = sum(len(p.vertices)-2 for p in ME[n].polygons)
for ar, c, nm in ((False, TEMPLE, 'Haeinsa Janggyeong Panjeon'), (True, AROUND, 'Around')): roots[ar] = bpy.data.objects.new(nm, None); c.objects.link(roots[ar])
for n, M, ar in INST: o = bpy.data.objects.new(n, ME[n]); o.matrix_world = Matrix(M.tolist()); (AROUND if ar else TEMPLE).objects.link(o); o.parent = roots[ar]
cnt = lambda ar: sum(tri[n] for n, _, a in INST if a == ar); print('unique tris', sum(tri[n] for n in {n for n, _, a in INST if not a}), 'placed', cnt(False), 'objects', sum(not a for *_, a in INST), 'trees', {n: tri[n] for n in TREEM}, round(time.time()-T0), 's', flush=True); print(sorted(((t, n) for n, t in tri.items()), reverse=True)[:24], flush=True)

# ══ 내보내기
def shrink(path):
    """꼭짓점 색을 실수 셋에서 바이트 넷으로 바꿔 .glb를 줄인다(glTF 기본 규격 안)"""
    import json, struct; f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20+n]); D = f[28+n:]; V, Ac = j['bufferViews'], j['accessors']; col = {p['attributes']['COLOR_0'] for m in j['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}; new, out = {}, b''
    for a in col: v = V[Ac[a]['bufferView']]; o = v.get('byteOffset', 0)+Ac[a].get('byteOffset', 0); c = np.frombuffer(D, '<f4', Ac[a]['count']*3, o).reshape(-1, 3); new[Ac[a]['bufferView']] = np.c_[np.round(np.clip(c, 0, 1)*255), np.full(len(c), 255)].astype('u1').tobytes(); Ac[a].update(componentType=5121, normalized=True, type='VEC4'); [Ac[a].pop(k, 0) for k in ('min', 'max', 'byteOffset')]
    for m in j['meshes']:                                       # 그림이 없는 재질은 UV도 뺀다
        for p in m['primitives']:
            if j['materials'][p['material']]['name'] in ('Paint', 'Lamp', 'Gold') and (a := p['attributes'].pop('TEXCOORD_0', None)) is not None: new[Ac[a]['bufferView']] = bytes(8); Ac[a]['count'] = 1; [Ac[a].pop(k, 0) for k in ('min', 'max')]
    for i, v in enumerate(V): b = new.get(i) or D[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']]; v['byteOffset'] = len(out); v['byteLength'] = len(b); out += b+bytes(-len(b) % 4)
    j['buffers'][0]['byteLength'] = len(out); t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' '*(-len(t) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28+len(t)+len(out))+struct.pack('<I4s', len(t), b'JSON')+t+struct.pack('<I4s', len(out), b'BIN\0')+out)
def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; t = time.time()
    if path.endswith('.glb'): outward.fix(); bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_apply=False, export_vertex_color='ACTIVE', export_animations=False, export_skins=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False, export_image_format='AUTO'); shrink(path)
    else: outward.fix(); bpy.ops.wm.usd_export(filepath=path, selected_objects_only=True, use_instancing=True, export_animation=False)
    print(os.path.basename(path), round(os.path.getsize(path)/1e6, 2), 'MB', round(time.time()-t, 1), 's', flush=True)
def export_usdz(objs, path):
    """그림이 없는 재질(Paint 등)의 면을 따로 떼어 UV 없이 담는다. 모양은 같고 용량만 준다"""
    import bmesh; plain = ('Paint', 'Lamp', 'Gold', 'Lime'); parts, tmp = {}, []
    for o in objs:
        m = o.data
        if m is None: tmp.append(o); continue
        if m.name not in parts:
            idx = {i for i, k in enumerate(m.materials) if k.name in plain}; parts[m.name] = [m] if not idx else []
            for keep in ((True, False) if idx else ()):
                c = m.copy(); b = bmesh.new(); b.from_mesh(c); bmesh.ops.delete(b, geom=[f for f in b.faces if (f.material_index in idx) != keep], context='FACES'); n = len(b.faces); b.to_mesh(c); b.free()
                if keep and c.uv_layers: c.uv_layers.remove(c.uv_layers[0])
                if n: used_ = sorted({p.material_index for p in c.polygons}); ms = [m.materials[i] for i in used_]; mi = [used_.index(p.material_index) for p in c.polygons]; c.materials.clear(); [c.materials.append(k) for k in ms]; c.polygons.foreach_set('material_index', mi); parts[m.name].append(c)
        for c in parts[m.name]: p = bpy.data.objects.new(o.name, c); p.matrix_world = o.matrix_world.copy(); TEMPLE.objects.link(p); p.parent = o.parent; p.matrix_world = o.matrix_world.copy(); tmp.append(p)
    export(tmp, path); [bpy.data.objects.remove(p) for p in tmp if p.data]
if PREVIEW in (None, 'none'):
    g = Geo('Woodblock'); L_, H_, D_ = .62, .238, .026; g.box('Block', -L_/2, L_/2, -D_/2+.002, D_/2-.002, 0, H_, (.17, .12, .085), 'sn')                                             # 가까이 보는 경판 한 장. 글자면은 화면에서 새김의 높낮이를 준다
    for s in (-1, 1): g.add('Carve', [(-s*L_/2, s*D_/2, 0), (s*L_/2, s*D_/2, 0), (s*L_/2, s*D_/2, H_), (-s*L_/2, s*D_/2, H_)][::1], [[0, 1, 2, 3]], [[(1, 0), (0, 0), (0, 1), (1, 1)]]) if s < 0 else g.add('Carve', [(L_/2, D_/2, 0), (-L_/2, D_/2, 0), (-L_/2, D_/2, H_), (L_/2, D_/2, H_)], [[0, 1, 2, 3]], [[(1, 0), (0, 0), (0, 1), (1, 1)]])
    for s in (-1, 1):
        a, b = sorted((s*L_/2, s*(L_/2+.045))); wood(g, a, b, -.021, .021, -.004, H_+.004, (.20, .13, .09), m='Block')
        for z in (.018, H_-.040): [g.box('Gold', *sorted((s*(L_/2-.035), s*(L_/2+.040))), *sorted((q*.0205, q*.0222)), z, z+.022, (.30, .20, .09)) for q in (-1, 1)]; [g.rod('Gold', (s*(L_/2+x), -.0222, z+.011), (s*(L_/2+x), -.0236, z+.011), .003, 6, (.35, .24, .11)) for x in (-.025, .0, .028)]
    build(g); wb = bpy.data.objects.new('Woodblock', ME['Woodblock']); TEMPLE.objects.link(wb); wb.parent = roots[False]; wb.location = (-1.86, -YH+3.2, ZF+.005); wb.rotation_euler.z = pi/2   # 수다라장 가운데 칸의 벽 앞에 세워 둔다
    main = list(TEMPLE.objects); export(main, f'{OUT}/{NAME}.glb'); PREVIEW is None and export_usdz([o for o in main if o != wb], f'{OUT}/{NAME}.usdz')
    tr = [bpy.data.objects.new(n, ME[n]) for n in TREEM]; [SC.collection.objects.link(o) for o in tr]; f = f'{OUT}/web/src/data/around.glb'; export(tr, f); open(f+'.gz', 'wb').write(gzip.compress(open(f, 'rb').read(), 9, mtime=0)); os.remove(f); [bpy.data.objects.remove(o) for o in tr]
    q = lambda a, k: np.round(A(a)*k).astype('<i2').tobytes(); T_ = TREES; head = dict(near=(len(near_z), NS, 0, NCY), mid=(len(mid_z), 14, 0, 0), far=(len(far_z), 100, 0, 0), trees=len(T_)); import json
    blob = q(near_z.T, 50)+q(mid_z.T, 20)+q(far_z.T, 10)+q(T_[:, :2], 25)+q(T_[:, 2], 25)+np.round(T_[:, 3]*100).astype('u1').tobytes()+np.round(T_[:, 4]*40).astype('u1').tobytes()+T_[:, 5].astype('u1').tobytes(); open(f'{OUT}/web/src/data/land.bin', 'wb').write(gzip.compress(blob, 9, mtime=0)); json.dump(head, open(f'{OUT}/web/src/data/land.json', 'w'))
    yard = np.zeros((272, 272), 'u1'); a = np.arange(272)-135.5; X, Y = np.meshgrid(a, a-40); m = yardmask(X, Y)*1.
    for x0, y0, x1, y1, w in segs:
        if max(abs(x0), abs(x1)) < 220 and max(abs(y0), abs(y1)) < 260: dx, dy = x1-x0, y1-y0; t = np.clip(((X-x0)*dx+(Y-y0)*dy)/max(dx*dx+dy*dy, 1e-6), 0, 1); m = np.maximum(m, (np.hypot(X-x0-dx*t, Y-y0-dy*t) < w)*(Y < 20))
    lawn = (Y > 20.6)*(Y < 38)*(np.abs(X) < 42); im = np.stack([m*(1-lawn), lawn*1., np.zeros_like(m)], -1); Image.fromarray((im*255).astype('u1')).filter(ImageFilter.GaussianBlur(.9)).quantize(64).save(f'{OUT}/web/src/data/yard.png', optimize=True)
    json.dump([[round(float(v), 2) for v in (x, y, w, d, a, z)] for x, y, w, d, a, z, n in HALLS if hypot(x, y) < 330], open(f'{OUT}/web/src/data/halls.json', 'w'))
    for n in ('land.bin', 'around.glb.gz', 'yard.png', 'print.png'): print(n, round(os.path.getsize(f'{OUT}/web/src/data/{n}')/1e6, 2), 'MB')
    bpy.data.objects.remove(wb)
if PREVIEW == 'none': sys.exit()

# ══ 미리보기 그림과 .blend
rg = np.random.default_rng(2); LEAFM = []
for i, c in enumerate(((.115, .20, .040), (.16, .22, .045), (.09, .165, .038))):                                                             # 넓은잎나무의 빛깔
    m = MAT['Leaf'].copy(); m.name = f'LeafGreen{i}'; nt = m.node_tree; x = next(n for n in nt.nodes if n.type == 'MIX'); y = nt.nodes.new('ShaderNodeMix'); y.data_type = 'RGBA'; y.blend_type = 'MULTIPLY'; y.inputs[0].default_value = 1; y.inputs[7].default_value = (*c, 1); nt.links.new(x.outputs[2], y.inputs[6]); nt.links.new(y.outputs[2], nt.nodes['Principled BSDF'].inputs['Base Color']); LEAFM.append(m)
for x, y, z, s, a, k in TREES:
    r = hypot(x, y+30); L_ = 0 if r < 130 else 1 if r < 420 else 2; n = ('Bush' if k == 3 else (('Pine', 'Fir', 'Oak')[int(k)]+(str(rg.integers(2)) if L_ == 0 else 'M' if L_ == 1 else 'F'))); o = bpy.data.objects.new(n, ME[n]); o.location = (x, y, z); o.rotation_euler.z = a; o.scale = (s, s, s); AROUND.objects.link(o); o.parent = roots[True]
    if k >= 2: i = next(i for i, m in enumerate(o.data.materials) if m.name == 'Leaf'); o.material_slots[i].link = 'OBJECT'; o.material_slots[i].material = LEAFM[rg.integers(3)]
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
ramp.color_ramp.elements[0].color = (.62, .74, .86, 1); ramp.color_ramp.elements[1].color = (.10, .25, .55, 1); ramp.color_ramp.elements[1].position = .7; bg.inputs[1].default_value = .85
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; L.energy = 4; L.color = (1, .91, .78); so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); so.rotation_euler = Vector((.10, -.72, .60)).to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 20000; cam.data.clip_start = .1
R = SC.render; R.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 8 if PREVIEW else 32; SC.eevee.shadow_pool_size = '1024'; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; R.image_settings.file_format = 'JPEG'; R.image_settings.quality = 90
SH = dict(day=((-40, -46, 13), (6, -4, 1.5), 28), court=((-21, 1.0, 1.9), (10, 4.5, 3.4), 22), air=((-70, -110, 62), (0, -25, -4), 28), front=((3.8, -98, Z2+3), (3.8, -45, -1), 28), gate=((-9, -36, Z1+2.5), (0, -21, -.5), 24), back=((-34, 44, 21), (8, -10, 0), 26), stone=((-16, -92, Z2+2.4), (4, -66, -5), 26))
def clean():                                                     # 내 컴퓨터의 경로를 파일에 남기지 않는다
    R.filepath = '//'
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
for n in (PREVIEW.split(',') if PREVIEW else ()):                 # README의 그림은 web 화면에서 찍는다
    p, t, f = SH[n]; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; R.resolution_x, R.resolution_y = 1050, 680; R.filepath = f'{OUT}/b_{n}.jpg'; bpy.ops.render.render(write_still=True); print(n, flush=True)
if not PREVIEW: p, t, f = SH['day']; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; bpy.context.preferences.filepaths.save_version = 0; clean(); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{NAME}.blend', compress=True); print('blend', round(os.path.getsize(f'{OUT}/{NAME}.blend')/1e6, 2), 'MB')
