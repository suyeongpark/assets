"""동상을 빚는 도구. 거리 함수(안은 음수, 밖은 양수)를 더하고 빼서 덩어리를 만들고, 표면을 삼각형으로 뽑는다. 단위 m."""
import numpy as np
F = np.float32
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
bump = lambda x, c, w: np.exp(-((x-c)/w)**2)


class Field:
    """조각을 차례로 더한다. 조각마다 상자(lo, hi)를 두어 멀리 있는 것은 계산하지 않는다."""
    def __init__(self): self.ops = []; self.lo = np.full(3, 1e9); self.hi = -self.lo
    def put(self, fn, lo, hi, k=.02, op='+'):
        lo, hi = np.array(lo, F), np.array(hi, F); self.ops.append((fn, lo-k-.03, hi+k+.03, k, op))
        if op == '+': self.lo = np.minimum(self.lo, lo); self.hi = np.maximum(self.hi, hi)
        return self
    def __call__(self, P):
        lo, hi = P.min(0), P.max(0); d = np.full(len(P), 1., F)
        for fn, a, b, k, op in self.ops:
            if (lo > b).any() or (hi < a).any(): continue
            if op == '*': d = fn(P, d); continue
            e = fn(P)
            if op == '-': e = -e; h = np.clip(.5-.5*(d-e)/k, 0, 1); d = d+(e-d)*h+k*h*(1-h)
            else: h = np.clip(.5+.5*(d-e)/k, 0, 1); d = d+(e-d)*h-k*h*(1-h)
        return d.astype(F)
    # ── 기본 조각
    def ball(self, c, r, k=.02, op='+', R=None):
        c, r = np.array(c, F), np.array([r]*3 if np.isscalar(r) else r, F); M = None if R is None else np.array(R, F); m = r.max()
        def f(P): q = P-c; q = q if M is None else q@M; a = np.linalg.norm(q/r, axis=1); b = np.linalg.norm(q/(r*r), axis=1); return a*(a-1)/np.maximum(b, 1e-6)
        return self.put(f, c-(r if M is None else m), c+(r if M is None else m), k, op)
    def cone(self, a, b, ra, rb=None, k=.02, op='+', flat=None):      # 굵기가 바뀌는 막대. flat: (방향, 배율) 그 방향으로 납작하게
        a, b = np.array(a, F), np.array(b, F); rb = ra if rb is None else rb; v = b-a; L = float(v@v)
        if flat: n = np.array(flat[0], F); n /= np.linalg.norm(n)
        def f(P):
            q = P-a; t = np.clip(q@v/L, 0, 1); w = q-t[:, None]*v
            if flat: w = w+np.outer(w@n, n)*(1/flat[1]-1)
            return (np.linalg.norm(w, axis=1)-(ra+(rb-ra)*t))*(flat[1] if flat else 1)
        m = max(ra, rb); return self.put(f, np.minimum(a, b)-m, np.maximum(a, b)+m, k, op)
    def tube(self, pts, r, k=.02, op='+'):      # 점들을 잇는 굵은 선
        pts = [np.array(p, F) for p in pts]; rs = [r]*len(pts) if np.isscalar(r) else r; seg = [(a, b-a, max(float((b-a)@(b-a)), 1e-9), p, q-p) for a, b, p, q in zip(pts, pts[1:], rs, rs[1:])]
        def f(P):
            d = np.full(len(P), 9., F); o = (P.min(0)+P.max(0))/2; R = np.linalg.norm(P[0]-o)+.25
            for a, v, L, p, dr in seg:
                if np.linalg.norm(o-a-v*np.clip((o-a)@v/L, 0, 1)) > R+max(p, p+dr): continue      # 멀리 있는 마디는 건너뛴다
                q = P-a; t = np.clip(q@v/L, 0, 1); e = np.linalg.norm(q-t[:, None]*v, axis=1)-(p+dr*t); d = np.minimum(d, e)
            return d
        A = np.array(pts); m = max(rs); return self.put(f, A.min(0)-m, A.max(0)+m, k, op)
    def box(self, c, h, r=.01, k=.01, op='+', R=None):
        c, h = np.array(c, F), np.array(h, F); M = None if R is None else np.array(R, F); m = np.linalg.norm(h) if M is not None else h
        def f(P): q = P-c; q = np.abs(q if M is None else q@M)-h+r; return np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0)-r
        return self.put(f, c-m, c+m, k, op)
    def loft(self, secs, p=2., k=.02, op='+', disp=None, extra=.12, cap=True):
        """높이마다 가로 단면을 바꿔 가며 쌓은 몸. secs: (z, cx, cy, a, b). disp(P, th, d): 바깥으로 부풀리는 양"""
        S = np.array(secs, F); z0, z1 = S[0, 0], S[-1, 0]; m = np.gradient(S[:, 1:], S[:, 0], axis=0)
        def at(z):
            i = np.clip(np.searchsorted(S[:, 0], z)-1, 0, len(S)-2); h = S[i+1, 0]-S[i, 0]; t = np.clip((z-S[i, 0])/h, 0, 1); t2, t3 = t*t, t*t*t
            return [(2*t3-3*t2+1)*S[i, j+1]+(t3-2*t2+t)*h*m[i, j]+(-2*t3+3*t2)*S[i+1, j+1]+(t3-t2)*h*m[i+1, j] for j in range(4)]
        def f(P):
            z = P[:, 2]; cx, cy, a, b = at(z); x, y = (P[:, 0]-cx), (P[:, 1]-cy); u, v = np.abs(x)/a, np.abs(y)/b; r = np.maximum((u**p+v**p)**(1/p), 1e-6)
            g = np.sqrt((u/r)**(2*p-2)/a**2+(v/r)**(2*p-2)/b**2); d = (r-1)/np.maximum(g, 1e-6)
            if disp: d = d-disp(P, np.arctan2(x, -y), d)      # th: 0이 앞(-y), 양수가 +x
            return np.maximum(d, np.maximum(z0-z, z-z1)) if cap else d
        e = extra if disp else 0; lo = [(S[:, 1]-S[:, 3]).min()-e, (S[:, 2]-S[:, 4]).min()-e, z0]; hi = [(S[:, 1]+S[:, 3]).max()+e, (S[:, 2]+S[:, 4]).max()+e, z1]
        return self.put(f, lo, hi, k, op)
    def ribbon(self, pts, up, w, th, k=.01, op='+', fold=0., n=9):
        """너비 2w, 두께 2th의 띠. pts: 지나는 점, up: 점마다의 너비 방향. fold: 너비를 따라 접힌 물결의 높이"""
        T = np.linspace(0, len(pts)-1, (len(pts)-1)*n+1); A = np.array(pts, float); C = np.stack([catmull(A[:, i], T) for i in range(3)], 1).astype(F); U = np.array(up, float); U = np.repeat(U[None], len(pts), 0) if U.ndim == 1 else U; U = np.stack([np.interp(T, np.arange(len(pts)), U[:, i]) for i in range(3)], 1); W = np.interp(T, np.arange(len(pts)), [w]*len(pts) if np.isscalar(w) else w).astype(F); D = np.gradient(C, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]; U -= D*(U*D).sum(1)[:, None]; U = (U/np.linalg.norm(U, axis=1)[:, None]).astype(F); N = np.cross(D, U).astype(F); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
        m = W.max()+th+abs(fold)
        def f(P):
            best = np.full(len(P), 9., F); o = (P.min(0)+P.max(0))/2; R = np.linalg.norm(P[0]-o)+.25+m
            for i in range(len(C)-1):
                v = C[i+1]-C[i]
                if np.linalg.norm(o-C[i]-v*np.clip((o-C[i])@v/float(v@v), 0, 1)) > R: continue
                q = P-C[i]; t = np.clip(q@v/float(v@v), 0, 1); a = (q*(U[i]+(U[i+1]-U[i])*t[:, None])).sum(1); b = (q*(N[i]+(N[i+1]-N[i])*t[:, None])).sum(1); g = np.linalg.norm(q-t[:, None]*v-a[:, None]*U[i]-b[:, None]*N[i], axis=1); ww = W[i]+(W[i+1]-W[i])*t
                if fold: b = b-fold*np.sin(a/ww*4.2+(L[i]+t*(L[i+1]-L[i]))*1.7)
                x, y = np.abs(a)-ww+th*.6, np.abs(b)-th*.4; d = np.hypot(np.maximum(x, 0), np.maximum(y, 0))+np.minimum(np.maximum(x, y), 0)-th*.6; d = np.hypot(np.maximum(d, 0), g)+np.minimum(d, 0); best = np.minimum(best, d)
            return best*(.8 if fold else 1)
        return self.put(f, C.min(0)-m, C.max(0)+m, k, op)
    def hair(self, parts, lines, amp=.006, k=.02):
        """털 뭉치. parts: 타원체 [(가운데, 반지름)], lines(P): 결을 따라 일정한 값(2파이마다 한 가닥)"""
        q = Field(); [q.ball(c, r, .05) for c, r in parts]
        def f(P): g = lines(P); return q(P)-amp*(np.abs(np.cos(g*.5))*1.3-.8+.45*np.cos(g*1.63+1))
        return self.put(f, q.lo, q.hi, k)
    def fist(self, c, axis, reach, rod, s=1., k=.012):
        """막대를 쥔 주먹. c: 쥔 자리, axis: 새끼손가락에서 엄지로 가는 막대의 방향, reach: 손목에서 손으로 가는 방향, rod: 막대 반지름. 손목의 자리를 돌려준다"""
        c = np.array(c, float); A = np.array(axis, float); A /= np.linalg.norm(A); K = np.array(reach, float); K -= A*(K@A); K /= np.linalg.norm(K); q = s*.30
        def make(sg):
            N = np.cross(A, K)*sg; p = lambda a, x, y: tuple(c+A*a*q+K*x*q+N*y*q); r = rod/q
            self.box(p(-.02, -.16, r+.20), (.52*q, .40*q, .13*q), .11*q, .05*s, R=np.stack([A, K, N], 1)); self.ball(p(.30, -.42, r+.06), (.22*q,)*3, .05*s); self.ball(p(-.30, -.40, r+.08), (.20*q,)*3, .05*s)      # 손등, 엄지 두덩, 손날
            for i in range(4):
                a = (.42-.28*i); e = (1, 1.05, 1, .88)[i]; w = (.155, .162, .155, .138)[i]*q; y = r+.17
                self.tube([p(a, .20*e, y+.04), p(a*1.02, .20*e+.24, y-.12), p(a*1.0, .30, -r-.10), p(a*.97, .02, -r-.17), p(a*.95, -.16, -r-.10)], [w*1.04, w*1.02, w*.97, w*.90, w*.78], k*s); self.ball(p(a, .21*e, y+.07), w*1.12, k*s*1.5); self.ball(p(a*1.02, .20*e+.24, y-.12), w*1.08, k*s)
            self.tube([p(.34, -.44, r+.02), p(.60, -.28, -r-.02), p(.54, .02, -r-.30), p(.38, .22, -r-.38)], [.20*q, .185*q, .165*q, .13*q], k*s*1.4); self.ball(p(.54, .02, -r-.30), .172*q, k*s)
            return np.array(p(-.02, -.72, r+.12))
        return make
    def shape(self, fn, lo, hi): return self.put(lambda P, d: d-fn(P, d)*(np.abs(d) < .25), lo, hi, 0, '*')      # 이미 있는 겉면을 부풀리거나 판다


def rivets(u, v, w, r):
    """줄지어 박은 둥근 못 머리(두정). 0~1"""
    a, b = u-np.round(u/w)*w, v-np.round(v/w)*w; return np.sqrt(np.maximum(0, 1-(a*a+b*b)/(r*r)))


class Relief:
    """돋을새김 그림. 붓 자국을 쌓아 높이 그림을 만들고 표면에서 읽는다. 좌표는 -1..1"""
    def __init__(self, n=512): self.n = n; self.h = np.zeros((n, n), F); a = np.linspace(-1, 1, n, dtype=F); self.X, self.Y = np.meshgrid(a, a)
    def dab(self, x, y, r, z=1.):
        n = self.n; i0, i1 = [int(np.clip((q+1)/2*n, 0, n)) for q in (x-r, x+r+.01)]; j0, j1 = [int(np.clip((q+1)/2*n, 0, n)) for q in (y-r, y+r+.01)]
        if i1 <= i0 or j1 <= j0: return
        s = np.s_[j0:j1, i0:i1]; d = ((self.X[s]-x)**2+(self.Y[s]-y)**2)/r**2; self.h[s] = np.maximum(self.h[s], z*np.sqrt(np.maximum(0, 1-d)))
    def line(self, pts, r, z=1., m=80):
        P = np.array(pts, F); rs = np.full(len(P), r, F) if np.isscalar(r) else np.array(r, F); t = np.linspace(0, len(P)-1, m*(len(P)-1)//2+2)
        c = lambda V: catmull(V, t)
        for x, y, q in zip(c(P[:, 0]), c(P[:, 1]), np.interp(t, np.arange(len(P)), rs)): self.dab(x, y, max(q, .004), z)
    def __call__(self, u, v):      # 밖은 0
        n = self.n; x, y = (u+1)/2*(n-1), (v+1)/2*(n-1); ok = (x > 0) & (y > 0) & (x < n-1.01) & (y < n-1.01); x, y = np.clip(x, 0, n-1.01), np.clip(y, 0, n-1.01); i, j = x.astype(int), y.astype(int); a, b = x-i, y-j; h = self.h
        return ok*(h[j, i]*(1-a)*(1-b)+h[j, i+1]*a*(1-b)+h[j+1, i]*(1-a)*b+h[j+1, i+1]*a*b)
def catmull(V, t):
    n = len(V); i = np.clip(np.floor(t).astype(int), 0, n-2); f = t-i; g = lambda k: V[np.clip(k, 0, n-1)]; a, b, c, d = g(i-1), g(i), g(i+1), g(i+2)
    return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f**2+(3*b-a-3*c+d)*f**3)
def dragon(seed=0, clouds=9):
    """구름 속의 용. 몸은 물결치는 선, 등에 갈기, 다리 넷, 머리에 뿔과 수염"""
    R = Relief(); rg = np.random.default_rng(seed); f = 1 if seed % 2 else -1
    B = [(.60, -.62), (.20, -.78), (-.30, -.70), (-.58, -.38), (-.30, -.10), (.18, -.16), (.52, .06), (.40, .42), (.02, .46), (-.18, .28)]
    B = [(x*f, y) for x, y in B]; n = len(B); w = [.03+.085*np.sin(np.pi*min(1, .12+i/(n-1)*.72)) for i in range(n)]
    for i in range(clouds*3):      # 구름
        a, q = i*2.399, np.sqrt((i+.7)/(clouds*3))*.93; x, y = q*np.cos(a), q*np.sin(a); s = rg.choice([-1, 1]); R.line([(x+s*t*.22*(1-t)*np.cos(t*7)+t*.10*s, y+.10*np.sin(t*7)*(1-t)) for t in np.linspace(0, 1, 7)], .026, .42); R.line([(x-s*.02, y-.05), (x-s*.12, y-.08), (x-s*.24, y-.05)], [.028, .02, .008], .36)
    T = np.linspace(0, n-1, 90); X, Y = catmull(np.array([b[0] for b in B], F), T), catmull(np.array([b[1] for b in B], F), T); W = np.interp(T, np.arange(n), w); dx, dy = np.gradient(X), np.gradient(Y); L = np.hypot(dx, dy)+1e-9; nx, ny = -dy/L, dx/L
    for i in range(0, 90, 3): R.line([(X[i], Y[i]), (X[i]+nx[i]*W[i]*1.7+dx[i]/L[i]*-.05, Y[i]+ny[i]*W[i]*1.7+dy[i]/L[i]*-.05)], [.022, .006], .6, 12)      # 갈기
    for k in (22, 30, 58, 66):      # 다리와 발톱
        s = 1 if k % 4 else -1; x, y = X[k], Y[k]; px, py = x+nx[k]*s*.20+.06, y+ny[k]*s*.20-.04; qx, qy = px+.10*s, py-.10; R.line([(x, y), (px, py), (qx, qy)], [.055, .04, .026], .75, 24)
        for a in (-1.1, -.5, .1, .7, 1.9): R.line([(qx, qy), (qx+.085*np.cos(a-.8), qy+.085*np.sin(a-.8))], [.018, .006], .7, 16)      # 발톱 다섯
    for i, (x, y, r) in enumerate(zip(X, Y, W)): R.dab(x, y, r, .90)
    for i in range(6, 84, 3):      # 비늘
        for s in (-.5, 0, .5): R.dab(X[i]+nx[i]*W[i]*s, Y[i]+ny[i]*W[i]*s, W[i]*.30, 1.12)
    x, y = X[-1], Y[-1]; g = np.array([-f*.85, .25]); g /= np.linalg.norm(g); h = lambda a, b: (x+g[0]*a-g[1]*b, y+g[1]*a+g[0]*b)      # 머리
    R.dab(*h(.06, 0), .115, 1.); R.dab(*h(.18, .02), .075, 1.); R.dab(*h(.25, .035), .055, 1.05); R.line([h(.10, -.07), h(.20, -.085), h(.27, -.06)], [.03, .026, .012], .9, 16); [R.dab(*h(.10, s), .03, 1.2) for s in (.055, -.01)]
    for s in (1, -1): R.line([h(.02, s*.06), h(-.12, s*.10), h(-.26, s*.06+.06)], [.026, .018, .007], 1., 24); R.line([h(.26, s*.02), h(.36, s*.10), h(.30, s*.2), h(.38, s*.26)], [.014, .011, .008, .004], .8, 24)
    for a in np.linspace(-1.2, 1.2, 7): R.line([h(0, .02*a), h(-.10, .10*a), h(-.20, .16*a+.03)], [.03, .02, .006], .8, 16)
    q = Relief(R.n); q.h = np.minimum(R.h, 1.1); return q


def mesh(f, h, lo=None, hi=None, B=28, pad=.05):
    """거리 함수의 0인 면을 네모로 뽑는다(surface nets). 표면이 지나는 칸 묶음만 계산한다"""
    lo, hi = np.array(f.lo if lo is None else lo, float)-pad, np.array(f.hi if hi is None else hi, float)+pad; N = np.ceil((hi-lo)/h).astype(int)+1; nb = np.ceil(N/B).astype(int); key = lambda i, j, k: (i.astype(np.int64)*(N[1]+3)+j)*(N[2]+3)+k; K, V, Q = [], [], []
    g = np.arange(-1, B+1); G = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1).reshape(-1, 3); c = np.linspace(-1, B, 6); C = np.stack(np.meshgrid(c, c, c, indexing='ij'), -1).reshape(-1, 3); m = B+2
    E = [((a, b, c), tuple(np.add((a, b, c), np.eye(3, dtype=int)[ax]))) for ax in range(3) for a in (0, 1) for b in (0, 1) for c in (0, 1) if (a, b, c)[ax] == 0]
    for bi in np.ndindex(*nb):
        o = np.array(bi)*B; d = f(((o+C)*h+lo).astype(F)); lim = (B+1)/5*h*1.5
        if d.min() > lim or d.max() < -lim: continue
        D = f(((o+G)*h+lo).astype(F)).reshape(m, m, m); s = D < 0
        if s.all() or not s.any(): continue
        sl = lambda q: D[q[0]:m-1+q[0], q[1]:m-1+q[1], q[2]:m-1+q[2]]; cnt = np.zeros((m-1,)*3, F); acc = np.zeros((m-1,)*3+(3,), F)
        for p, q in E:
            a, b = sl(p), sl(q); x = (a < 0) != (b < 0); t = np.where(x, a/np.where(x, a-b, 1), 0); cnt += x
            for ax in range(3): acc[..., ax] += x*(p[ax]+(q[ax]-p[ax])*t)
        ix = np.argwhere(cnt > 0); v = acc[tuple(ix.T)]/cnt[tuple(ix.T)][:, None]; gi = ix-1+o; K.append(key(*(gi+1).T)); V.append((gi+v)*h+lo)
        for ax in range(3):      # 격자 변마다 둘레의 네 칸을 잇는다
            u, w = (ax+1) % 3, (ax+2) % 3; a = [slice(1, m-1)]*3; b = [slice(1, m-1)]*3; b[ax] = slice(2, m); A, Bb = s[tuple(a)], s[tuple(b)]; e = np.argwhere(A != Bb)
            if not len(e): continue
            fl = A[tuple(e.T)]; e = e+1-1+o; q = []
            for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)): r = e.copy(); r[:, u] += du; r[:, w] += dw; q.append(key(*(r+1).T))
            q = np.stack(q, 1); Q.append(np.where(fl[:, None], q, q[:, ::-1]))
    K, V, Q = np.concatenate(K), np.concatenate(V), np.concatenate(Q); uk, first = np.unique(K, return_index=True); V = V[first]; Q = np.searchsorted(uk, Q); used = np.unique(Q); re = np.zeros(len(V), int); re[used] = np.arange(len(used)); return V[used].astype(F), re[Q]
def occlusion(f, V, N, r=(.03, .08, .2)):
    """움푹한 곳은 어둡게(0), 튀어나온 곳은 밝게(1)"""
    o = np.zeros(len(V), F)
    for i in range(0, len(V), 4000):
        p, n = V[i:i+4000], N[i:i+4000]
        for q in r: o[i:i+4000] += np.clip(f((p+n*q).astype(F))/q, 0, 1)/len(r)
    return o
