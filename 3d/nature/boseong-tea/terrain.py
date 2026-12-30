"""보성 녹차밭(대한다원)의 땅, 길, 차나무 이랑의 자리. 자료는 data/boseong.npz(출처는 README). 좌표: x 동쪽, y 북쪽, z = 해발 - 250 [m]
이랑은 등고선의 접선을 따라 같은 간격으로 뻗는 선이다. 실측한 배치가 아니라 땅 모양에서 셈한 것이다."""
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); D = np.load(HERE+'/data/boseong.npz'); Z0 = 250.
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
_T = np.random.RandomState(11).rand(1 << 16)
def _h(i, j, k=0): return _T[((i*73856093) ^ (j*19349663) ^ (k*83492791)) & 65535]
def noise(x, y, k=0):
    x, y = np.asarray(x, float), np.asarray(y, float); i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v)
    return (_h(i, j, k)*(1-u)+_h(i+1, j, k)*u)*(1-v)+(_h(i, j+1, k)*(1-u)+_h(i+1, j+1, k)*u)*v
def fbm(x, y, o=4, k=0):
    s = n = 0; a = .5
    for q in range(o): s = s+a*noise(x, y, k+q); n += a; a *= .5; x, y = x*2.03+17.3, y*2.03+9.1
    return s/n
def lines(n): return np.split(D[n]/10., np.cumsum(D[n+'_n'])[:-1])
def spline(g, x0, y0, h, x, y):       # 표고를 3차 B-스플라인으로 부드럽게 읽는다
    n, m = g.shape; u, v = np.clip((np.asarray(x, float)-x0)/h, 1, m-2.01), np.clip((np.asarray(y, float)-y0)/h, 1, n-2.01); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j
    W = lambda t: ((1-t)**3/6, (3*t**3-6*t*t+4)/6, (-3*t**3+3*t*t+3*t+1)/6, t**3/6); a, b = W(u), W(v); return sum(b[q]*sum(a[p]*g[j+q-1, i+p-1] for p in range(4)) for q in range(4))

# ── 1m 격자의 땅 쓰임새. 숲의 표고는 나무 꼭대기까지 잰 값이라 그만큼 낮춘다
R1, S1 = 3000, 2.                      # 반폭, 칸
def raster(polys, wide=None, r=R1, s=S1, cx=0, cy=0, blur=0):
    n = int(2*r/s); im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); q = lambda p: [((x-cx+r)/s, (y-cy+r)/s) for x, y in p]
    for k, p in enumerate(polys): d.polygon(q(p), fill=255) if wide is None else (d.line(q(p), fill=255, width=max(1, round(wide[k]/s)), joint='curve'))
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur/s))
    return np.asarray(im, np.float32)/255
def look(m, x, y, r=R1, s=S1, cx=0, cy=0): n = m.shape[0]; i, j = np.clip(((np.asarray(x)-cx+r)/s).astype(int), 0, n-1), np.clip(((np.asarray(y)-cy+r)/s).astype(int), 0, n-1); return m[j, i]
TEA = lines('tea'); ROADS = [p for p in lines('road')]; RW = D['road_w']; OPEN = np.maximum(raster(TEA+lines('farm')+lines('home')+lines('park')+lines('water')), raster(ROADS, RW+4))
_trees = raster([], None)+1-OPEN; TREES_ = _trees
for _ in range(3):                     # 네모 평균을 세 번 되풀이해 부드럽게 (넓이 약 15m)
    for ax in (0, 1): c = np.cumsum(np.pad(TREES_, [(9, 8), (0, 0)] if ax == 0 else [(0, 0), (9, 8)], mode='edge'), axis=ax, dtype=np.float64); n = TREES_.shape[ax]; TREES_ = ((np.take(c, range(17, n+17), ax)-np.take(c, range(0, n), ax))/17).astype(np.float32)
# 밭을 가로지르는 얕은 골: 사진의 굽이치는 이랑에 맞춰 정한 것 (이어지는 점, 폭, 깊이)
GULLY = [([(-215, 15), (-185, -25), (-160, -62), (-135, -92), (-105, -122)], 13, 2.6), ([(-62, 50), (-70, 15), (-64, -25), (-66, -62)], 12, 3.0), ([(-255, 40), (-240, -10), (-222, -50)], 14, 3.0), ([(-150, 105), (-140, 60), (-125, 25)], 16, 2.2), ([(-250, -235), (-200, -205), (-150, -185), (-105, -160), (-70, -150)], 22, 2.6)]
def spline2(m, x, y):
    n = len(m); u, v = np.clip((np.asarray(x, float)+R1)/S1-.5, 0, n-1.01), np.clip((np.asarray(y, float)+R1)/S1-.5, 0, n-1.01); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j; return (m[j, i]*(1-u)+m[j, i+1]*u)*(1-v)+(m[j+1, i]*(1-u)+m[j+1, i+1]*u)*v
def polydist(x, y, P):                 # 꺾은선까지의 거리와 그 자리(0~1)
    P = np.asarray(P, float); best = np.full(np.shape(x), 1e18); at = np.zeros(np.shape(x)); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
    for k in range(len(P)-1): d = P[k+1, :2]-P[k, :2]; l = max(d@d, 1e-9); t = np.clip(((x-P[k, 0])*d[0]+(y-P[k, 1])*d[1])/l, 0, 1); e = (x-P[k, 0]-t*d[0])**2+(y-P[k, 1]-t*d[1])**2; m = e < best; best = np.where(m, e, best); at = np.where(m, L[k]+t*np.sqrt(l), at)
    return np.sqrt(best), at/L[-1]
def base(x, y):
    h = spline(D['near'], -3600, -3600, 30, x, y)/10.-Z0-9*spline2(TREES_, x, y); near = ss(520, 380, np.hypot(x, y))
    for P, w, d in GULLY: e, t = polydist(x, y, P); h = h-d*np.exp(-(e/w)**2)*ss(0, .3, t)
    return h+(fbm(x/38., y/38., 3)-.5)*(2.2+1.0*near)

# ── 길: 지도의 선을 다듬고, 땅을 길에 맞춰 고른다. (이름, 점, 폭, 0 흙 1 포장 2 나무 계단)
def smoothline(p, st=1., it=2):
    p = np.array(p, float)
    for _ in range(it): p = np.vstack([p[:1], np.stack([.75*p[:-1]+.25*p[1:], .25*p[:-1]+.75*p[1:]], 1).reshape(-1, 2), p[-1:]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = d > np.r_[-1, d[:-1]]; p, d = p[k], d[k]; t = np.linspace(0, d[-1], max(2, int(d[-1]/st)+1)); return np.c_[np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])]
_ids = {int(i): p for n in ('path', 'steps') for i, p in zip(D[n+'_id'], lines(n))}; _p = lambda i: _ids[i]
_w = _p(721428788); _k = int(np.argmin(np.hypot(*(_w-(-272, 121)).T)))
WAYS = dict(cedar=(_p(540004471), 3.6, 1), plaza=(_p(712587015)[:3], 5., 1), stair=(_p(712587016), 3.0, 2), mid=(_p(540004473), 2.6, 0), east=(_p(712587017)[:13], 2.8, 0), north=(_p(712587018), 2.6, 0), rim=(_w[:5], 2.2, 0), zig=(_w[4:_k+1], 1.7, 2), back=(_w[_k:], 1.5, 0), low=(_p(721428789), 2.6, 1),
    south=(_p(721428790), 2.6, 1), bamboo=(_p(721428791), 2.0, 0), gate=(_p(712587023), 2.6, 1))
CLEAR = dict(tomb=(-166, 52, 13.), plaza=(-82, -107, 13.), foot=(-92, -100, 5.5), cafe=(-58, -99, 14.), pond=(-176, -104, 11.), deck1=(-110, 9, 8.), deck2=(-178, 120, 6.), gap1=(-205, 20, 4.5), log=(24, 108, 8.))
_flat = {}
def _wayz():
    for n, (p, w, k) in WAYS.items():
        q = smoothline(p, 1.); z = base(q[:, 0], q[:, 1]); m = min(14 if k != 2 else 9, max(1, len(z)//3)); h = np.hanning(2*m+1); z = np.convolve(np.pad(z, m, mode='edge'), h/h.sum(), 'valid'); WAYS[n] = (q, w, k, z)
    for n, (q, w, k, z) in WAYS.items():         # 만나는 길의 높이를 맞춘다
        for e in (0, -1):
            b = min((np.hypot(*(o[0]-q[e]).T).min(), m) for m, o in WAYS.items() if m != n)
            if b[0] < 4: o = WAYS[b[1]]; j = np.argmin(np.hypot(*(o[0]-q[e]).T)); g = (o[3][j]-z[e]); t = np.arange(len(z)) if e == 0 else np.arange(len(z))[::-1]; z += g*ss(min(30, len(z)*.6), 0, t)
_wayz()
for n, (x, y, r) in CLEAR.items(): _flat[n] = float(base(np.array([x]), np.array([y]))[0])
_flat['cafe'] = _flat['plaza'] = float(WAYS['plaza'][3][len(WAYS['plaza'][3])//2])
def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); h = base(x, y); sh = h.shape; h = h.ravel().copy(); X, Y = x.ravel(), y.ravel(); near = np.nonzero((X > -470) & (X < 230) & (Y > -370) & (Y < 300))[0]
    for n in ('tomb', 'plaza', 'cafe', 'pond', 'log'): a, b, r = CLEAR[n]; e = np.hypot(X-a, Y-b); t = ss(r+7, r-2, e); s = .10*((X-a)*0+(Y-b)) if n == 'tomb' else 0; h += (_flat[n]+s-h)*t
    if len(near):
        d2 = np.full(len(near), 1e9); zz = np.zeros(len(near)); wd = np.zeros(len(near)); xn, yn = X[near], Y[near]
        for q, w, k, z in WAYS.values():
            c, r = q.mean(0), np.hypot(*(q-q.mean(0)).T).max()+12; m = np.nonzero(np.hypot(xn-c[0], yn-c[1]) < r)[0]
            for s in range(0, len(q), 1): e = (xn[m]-q[s, 0])**2+(yn[m]-q[s, 1])**2; u = e < d2[m]; g = m[u]; d2[g] = e[u]; zz[g] = z[s]; wd[g] = w
        d = np.sqrt(d2)-wd/2; t = ss(np.where(wd < 2.1, 2.6, 4.5), .4, d); h[near] += (zz-h[near])*t
    return h.reshape(sh)

# ── 땅 격자 셋. 물체는 모두 이 격자의 삼각면 위에 놓는다
NX0, NX1, NY0, NY1, NS = -480, 420, -400, 400, 2.5; MS, MR = 20., 3000.
def tri(G, x0, y0, s, x, y):
    n, m = G.shape; u, v = np.clip((np.asarray(x, float)-x0)/s, 0, m-1.001), np.clip((np.asarray(y, float)-y0)/s, 0, n-1.001); i, j = u.astype(int), v.astype(int); a, b = u-i, v-j; p, q, r, t = G[j, i], G[j, i+1], G[j+1, i+1], G[j+1, i]
    return np.where(a >= b, p+(q-p)*a+(r-q)*b, p+(r-t)*a+(t-p)*b)
_c = os.environ.get('CACHE'); 
def cached(n, f):
    if _c and os.path.exists(f'{_c}/{n}.npz'): z = np.load(f'{_c}/{n}.npz'); return [z[k] for k in z.files]
    r = f(); _c and np.savez(f'{_c}/{n}.npz', *r); return r
def _grids():
    X, Y = np.meshgrid(np.arange(NX0, NX1+.1, NS), np.arange(NY0, NY1+.1, NS)); a = height(X, Y); u = np.arange(-MR, MR+.1, MS); X, Y = np.meshgrid(u, u); b = base(X, Y); i = (X >= NX0) & (X <= NX1) & (Y >= NY0) & (Y <= NY1); b[i] = tri(a, NX0, NY0, NS, X[i], Y[i])
    # 가까운 격자의 가장자리를 가운데 격자의 면에 맞춘다
    X, Y = np.meshgrid(np.arange(NX0, NX1+.1, NS), np.arange(NY0, NY1+.1, NS)); e = np.minimum.reduce([X-NX0, NX1-X, Y-NY0, NY1-Y]); t = ss(40, 0, e); a = a+(tri(b, -MR, -MR, MS, X, Y)-a)*t; return a, b
NEAR, MID = cached('grids', _grids); FAR = D['far']/2.-Z0
def ground(x, y): x, y = np.asarray(x, float), np.asarray(y, float); return np.where((x >= NX0) & (x <= NX1) & (y >= NY0) & (y <= NY1), tri(NEAR, NX0, NY0, NS, x, y), tri(MID, -MR, -MR, MS, x, y))

# ── 이랑
NAMES = {612608715: 2., 612608714: 2., 775984483: 2.}; MAIN = 257727324; SP = 1.95; SF = 2.7
LONE = [(-193, 34, 4.5), (-131, 58, 3.2), (-140, 63, 0), (-222, 28, 2.2), (-228, 20, 2.), (-214, 33, 0), (-100, 78, 2.5), (-60, 20, 2.5), (-248, 62, 2.)]      # 밭 가운데의 나무 (x, y, 비워 두는 반지름)
def wayside(p):                        # 점마다 가장 가까운 길의 가장자리까지의 거리. 길 위는 음수
    return np.min([np.hypot(p[:, None, 0]-q[None, :, 0], p[:, None, 1]-q[None, :, 1]).min(1)-w/2 for q, w, k, z in WAYS.values()], axis=0)
def trim(p):                           # 길을 디딘 줄은 다른 줄의 끝과 같은 데(길가에서 .95m)까지 줄이고, 갈라지면 토막마다 한 줄로 삼는다
    d = wayside(p)
    if d.min() > .3: return [p]
    return [s for s in np.split(p, np.nonzero(np.diff(d < .95))[0]+1) if wayside(s[:1])[0] >= .95 and len(s) > 6]
def join(ps, kind):                    # 끝이 마주 보는 두 줄은 부드럽게 이어 한 줄로 만든다. 길 건너로는 잇지 않는다
    sp, st = (SP, .8) if kind == 0 else (SF, 1.6); R = sp*2.4; E = []; ps = list(ps)
    for i, p in enumerate(ps):
        for e in (0, 1): q = p if e else p[::-1]; m = min(4, len(q)-1); d = q[-1]-q[-1-m]; E.append((i, e, q[-1], d/np.linalg.norm(d)))
    cell = {}; [cell.setdefault((int(x[2][0]//R), int(x[2][1]//R)), []).append(n) for n, x in enumerate(E)]; pair = []
    for n, (i, e, a, d) in enumerate(E):
        for u in (-1, 0, 1):
            for v in (-1, 0, 1):
                for m in cell.get((int(a[0]//R)+u, int(a[1]//R)+v), ()):
                    if m <= n or E[m][0] == i: continue
                    w = E[m][2]-a; l = np.hypot(*w); c = w/max(l, 1e-6)
                    if l < R and (l < .5 or c@d > .60 and -(c@E[m][3]) > .60) and d@E[m][3] < -.55 and wayside(a+w*np.linspace(0, 1, 13)[:, None]).min() > .9: pair.append((l*(2-c@d), n, m))
    link = {}
    for _, n, m in sorted(pair):
        if n not in link and m not in link: link[n] = m; link[m] = n
    out, seen = [], set()
    def walk(i, e):                    # i번 줄을 e쪽 끝으로 나가며 잇는다
        q = [ps[i] if e else ps[i][::-1]]; seen.add(i)
        while (n := i*2+e) in link and E[link[n]][0] not in seen:
            m = link[n]; a, d, b, f = E[n][2], E[n][3], E[m][2], E[m][3]; l = np.hypot(*(b-a)); k = max(1, int(l/st)); t = (np.arange(1, k)/k)[:, None]; h = l; q.append((2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*d*h+(3*t**2-2*t**3)*b+(t**3-t**2)*(-f)*h); i, e = E[m][0], 1-E[m][1]; seen.add(i); q.append(ps[i] if e else ps[i][::-1])
        return np.vstack(q)
    for ends in (1, 2):                # 끝이 트인 줄부터, 그다음 고리
        for i in range(len(ps)):
            if i in seen: continue
            if i*2 not in link: out.append(walk(i, 1))
            elif i*2+1 not in link: out.append(walk(i, 0))
            elif ends == 2: out.append(walk(i, 1))
    for _ in range(2): out = [np.vstack([p[:1], (p[:-2]+2*p[1:-1]+p[2:])/4, p[-1:]]) if len(p) > 3 else p for p in out]
    return [(kind, s) for p in out for s in trim(p)]
def rows():
    RR, s = 1200, .5; n = int(2*RR/s); ids = D['tea_id']; ok = np.zeros((n, n), bool); far = np.zeros((n, n), bool); near_poly = []
    for i, p in zip(ids, TEA):
        if np.abs(p).max() > RR or i in (612608703,): continue
        m = raster([p], None, RR, s) > .5; (ok if i == MAIN or i in NAMES else far)[m] = True
    bad = Image.new('L', (n, n)); d = ImageDraw.Draw(bad); q = lambda a, b: ((a+RR)/s, (b+RR)/s)
    for w_ in WAYS.values(): d.line([q(*c) for c in w_[0]], fill=255, width=round((w_[1]+1.9)/s), joint='curve')
    for a, b, r in list(CLEAR.values())+[(a, b, r+.6) for a, b, r in LONE]: u, v = q(a, b); d.ellipse((u-r/s, v-r/s, u+r/s, v+r/s), fill=255) if r > 1 else None
    d.polygon([q(*c) for c in [(-285, -178), (-212, -108), (-150, -112), (-100, -128), (-78, -138), (-100, -150), (-160, -142), (-215, -150), (-262, -200)]], fill=255)      # 밭을 가르는 삼나무 띠
    for p, w in zip(ROADS, RW): d.line([q(*c) for c in p], fill=255, width=round((w+2)/s))
    for p in lines('bld')+lines('park'): d.polygon([q(*c) for c in p], fill=255)
    bad = np.asarray(bad) > 0; ok &= ~bad; far &= ~bad & ~ok
    # 등고선의 방향: 땅을 조금 더 다듬은 뒤의 기울기
    a = np.arange(-RR, RR, 3.); X, Y = np.meshgrid(a, a); H = ground(X, Y)
    for _ in range(3): P = np.pad(H, 1, mode='edge'); H = (P[1:-1, 1:-1]*4+P[:-2, 1:-1]*2+P[2:, 1:-1]*2+P[1:-1, :-2]*2+P[1:-1, 2:]*2+P[:-2, :-2]+P[2:, 2:]+P[:-2, 2:]+P[2:, :-2])/16
    gy, gx = np.gradient(H, 3.); m = len(a); gx, gy = gx.tolist(), gy.tolist()
    def tang(x, y):
        u, v = (x+RR)/3, (y+RR)/3; i, j = int(u), int(v); u -= i; v -= j
        if i < 0 or j < 0 or i > m-2 or j > m-2: return 0, 0
        A = gx[j][i]*(1-u)*(1-v)+gx[j][i+1]*u*(1-v)+gx[j+1][i]*(1-u)*v+gx[j+1][i+1]*u*v; B = gy[j][i]*(1-u)*(1-v)+gy[j][i+1]*u*(1-v)+gy[j+1][i]*(1-u)*v+gy[j+1][i+1]*u*v; l = (A*A+B*B)**.5+1e-9; return -B/l, A/l
    out = []
    for mask, sp, st, kind in ((ok, SP, .8, 0), (far, SF, 1.6, 1)):
        M = mask; cell = {}; rng = np.random.default_rng(4); inside = lambda x, y: -RR < x < RR and -RR < y < RR and M[int((y+RR)/s), int((x+RR)/s)]
        def free(x, y, d, skip=None):
            i, j = int(x//sp), int(y//sp)
            for a in (i-1, i, i+1):
                for b in (j-1, j, j+1):
                    for px, py, k in cell.get((a, b), ()):
                        if k != skip and (px-x)**2+(py-y)**2 < d*d: return False
            return True
        def grow(x, y):
            L = [[], []]
            for q_, sg in ((0, 1), (1, -1)):
                px, py = x, y; dx, dy = tang(px, py); dx, dy = dx*sg, dy*sg
                for it in range(900):
                    a, b = tang(px+dx*st*.5, py+dy*st*.5); 
                    if a*dx+b*dy < 0: a, b = -a, -b
                    c = a*dx+b*dy; 
                    if c < .62: a, b = a+dx*.8, b+dy*.8; l = (a*a+b*b)**.5; a, b = a/l, b/l
                    px, py = px+a*st, py+b*st; dx, dy = a, b
                    if not inside(px, py) or not free(px, py, sp*.80): break
                    if it > 12 and (px-x)**2+(py-y)**2 < (sp*.8)**2: break
                    if it > 24 and any((px-u)**2+(py-v)**2 < (sp*.7)**2 for u, v in L[q_][:-int(3*sp/st)-2:3]): break
                    L[q_].append((px, py))
            return L[1][::-1]+[(x, y)]+L[0]
        ys, xs = np.nonzero(M[::8, ::8]); o = rng.permutation(len(xs)); seeds = [(xs[k]*8*s-RR+.2, ys[k]*8*s-RR+.2) for k in o]; kid = 0; Q = deque()
        for x0, y0 in seeds:
            Q.append((x0, y0))
            while Q:
                x, y = Q.popleft()
                if not inside(x, y) or not free(x, y, sp*.965): continue
                p = grow(x, y)
                if (len(p)-1)*st < (5 if kind == 0 else 9): continue
                kid += 1
                for a, b in p: cell.setdefault((int(a//sp), int(b//sp)), []).append((a, b, kid))
                p = np.array(p); out.append((kind, p)); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-9
                for k in range(0, len(p), 5): [Q.append((p[k, 0]-t[k, 1]*sp*sg, p[k, 1]+t[k, 0]*sp*sg)) for sg in (1, -1)]
    out = [(k, p) for q in (0, 1) for k, p in join([p for a, p in out if a == q], q)]
    P = np.concatenate([p for _, p in out]); return P, np.array([len(p) for _, p in out]), np.array([k for k, _ in out])
ROWP, ROWN, ROWK = cached('rows', rows)
