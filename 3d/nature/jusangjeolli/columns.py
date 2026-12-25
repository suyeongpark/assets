"""기둥 만들기: 흔들어 놓은 육각 격자의 보로노이 칸 하나가 기둥 하나다. 이웃보다 높이 솟은 옆면만 만들고, 높이에 따라 마디와 가로 금을 넣는다."""
import numpy as np
from land import ss, noise, fbm
def cells(box, s, rnd, jit=.15):
    """box 안의 칸들: 중심, 다각형 꼭짓점, 변마다 맞닿은 이웃 번호"""
    dy = s*.866; ny, nx = int((box[3]-box[2])/dy)+1, int((box[1]-box[0])/s)+1; j, i = np.mgrid[0:ny, 0:nx]; x = box[0]+(i+.5*(j % 2))*s; y = box[2]+j*dy; g = lambda k: noise(x/19+k, y/19)-.5
    C = np.stack([x+rnd.normal(0, jit*s, x.shape).clip(-.42*s, .42*s)+g(3)*3.6, y+rnd.normal(0, jit*s, x.shape).clip(-.42*s, .42*s)+g(31)*3.6], -1); poly, nb = {}, {}
    for a in range(ny):
        for b in range(nx):
            c = C[a, b]; P = np.array([(-9., -9.), (9, -9), (9, 9), (-9, 9)]); I = [-1]*4; Q = []
            for da in range(-3, 4):
                for db in range(-3, 4):
                    if (da or db) and 0 <= a+da < ny and 0 <= b+db < nx: d = C[a+da, b+db]-c; Q.append((d@d, (a+da)*nx+b+db, d))
            Q.sort(key=lambda q: q[0])
            for d2, n, d in Q:          # 이웃과의 수직이등분선으로 잘라 낸다
                f = P@d-d2/2
                if (f <= 1e-9).all():
                    if d2 > 4*(P*P).sum(1).max(): break
                    continue
                V, J = [], []; m = len(P)
                for k in range(m):
                    q = (k+1) % m
                    if f[k] <= 0: V.append(P[k]); J.append(I[k])
                    if (f[k] <= 0) != (f[q] <= 0):
                        t = f[k]/(f[k]-f[q]); V.append(P[k]+(P[q]-P[k])*t)
                        if f[k] <= 0: J.append(n)
                        else: J.append(I[k])
                P, I = np.array(V), J
            poly[a*nx+b] = P; nb[a*nx+b] = I
    return C.reshape(-1, 2), poly, nb
class Rock:             # 기둥 하나하나의 면을 모은다. 점마다 (색조, 틈의 깊이, 각 수, 마디 무늬)
    def __init__(s): s.V, s.F, s.A, s.C, s.n = [], [], [], [], 0
    def add(s, v, f, a, i): s.V.append(v); s.F.append(np.asarray(f)+s.n); s.A.append(a); s.C.append(np.full(len(v), i)); s.n += len(v)
def build(C, poly, nb, top, make, low, rough, rnd, tone):
    """top: 기둥 윗면 높이(없으면 -99), make: 실제로 만들 기둥인지, low: 바닥, rough(x, y, z): 0 매끈 ~ 1 껍질이 벗겨져 울퉁불퉁"""
    R = Rock()
    for i in poly:
        h = top[i]
        if h < -50 or not make[i]: continue
        P, I = poly[i], nb[i]; m = len(P)
        if -1 in I: continue
        e = np.roll(P, -1, 0)-P; L = np.hypot(*e.T); rad = np.hypot(*P.T).mean(); sides = int((L > .16*rad).sum()); c = C[i]
        # 윤곽: 꼭짓점은 안으로 당겨 모서리를 둥글리고, 변의 가운데는 이웃과 맞닿는다
        cor = P*(1-rnd.uniform(.05, .115, (m, 1))); mid = P+e*.5; ring = np.empty((2*m, 2)); ring[0::2] = cor; ring[1::2] = mid
        T = np.array([top[k] if k >= 0 else -99 for k in I]); T = np.where(T < -50, low, T); prv = np.roll(T, 1)          # I[k]: k번 변 너머의 이웃
        seg = []            # 반쪽 변마다 드러나기 시작하는 높이
        for k in range(m): seg.append(min(T[k], prv[k])); seg.append(min(T[k], T[(k+1) % m]))
        seg = np.array(seg)-.35; hid = np.empty(2*m); hid[0::2] = np.minimum(T, prv); hid[1::2] = T          # 이 높이 아래에서는 이웃에 가린다
        tl = rnd.normal(0, .04, 2); dome = rnd.uniform(-.03, .035); bev = rnd.uniform(.05, .13)+.05*rough(c[0], c[1], h); tn = np.clip(tone(*c)+rnd.normal(0, .13), 0, 1); tz = lambda q: h+q@tl
        tz_ = np.stack([np.r_[c+q, tz(q)+dz] for q, dz in [*((q*.985, -bev) for q in ring), *((q*.86, -.012) for q in ring), (np.zeros(2), dome)]]); w = np.zeros((4*m+1, 4)); w[:, 0] = tn; w[:2*m, 1] = np.where(h-hid < .25, 1, .15); w[:, 2] = sides/8.; w[2*m:4*m, 1] = .12
        a = np.arange(2*m); b = (a+1) % (2*m); R.add(tz_, np.vstack([np.c_[a, b, 2*m+b], np.c_[a, 2*m+b, 2*m+a], np.c_[2*m+a, 2*m+b, np.full(2*m, 4*m)]]), w, i)
        z0 = seg.min()
        if h-bev-z0 < .02: continue
        # 마디: 불규칙한 간격의 가로 금마다 한 바퀴 안으로 들어간다
        z, zs, din, kind = h-bev, [h-bev], [0.], [0.]; r = rough(c[0], c[1], h)
        while z > z0:
            r = float(rough(c[0], c[1], z)); st = rnd.uniform(.6, 1.9)*(1-.55*r); q = z-st
            if q < z0+.3: zs.append(z0); din.append(0.); kind.append(0.); break
            g = rnd.uniform(.03, .07)+rnd.uniform(.0, .13)*r; hw = rnd.uniform(.03, .06)+.05*r; bulge = rnd.uniform(-.02, .035)*(1+2*r); zs += [q+hw+.02, q, q-hw]; din += [-bulge, g, -bulge*.5+rnd.uniform(0, .05)*r]; kind += [0, 1, 0]; z = q-hw
        zs, din, kind = np.array(zs), np.array(din), np.array(kind); K = len(zs); wob = rnd.normal(0, 1, (K, 2*m))*(.006+.030*np.array([float(rough(c[0], c[1], q)) for q in zs]))[:, None]
        free = zs[:, None] > hid[None]+.05; d = np.where(free, din[:, None]+wob, 0.); d[0] = 0; sc = 1-d/rad; XY = ring[None]*sc[..., None]*np.where(np.arange(K) == 0, .985, 1.)[:, None, None]
        v = np.empty((K, 2*m, 3)); v[..., :2] = c+XY; v[..., 2] = zs[:, None]+(ring@tl)[None]*np.where(np.arange(K) == 0, 1, .4)[:, None]; at = np.empty((K, 2*m, 4)); at[..., 0] = tn; at[..., 1] = np.where(free, .1, 1.); at[:, 0::2, 1] = np.maximum(at[:, 0::2, 1], .18); at[..., 1] = np.maximum(at[..., 1], kind[:, None]*.75); at[..., 2] = sides/8.; at[..., 3] = 1.
        f = []
        for k in range(2*m):
            q = (k+1) % (2*m); s0 = seg[k]
            for l in range(K-1):
                if zs[l] < s0: break
                A, B, G, H = l*2*m+k, l*2*m+q, (l+1)*2*m+k, (l+1)*2*m+q; f += [[A, G, H], [A, H, B]]
        if f:
            f = np.array(f); u, inv = np.unique(f, return_inverse=True); R.add(v.reshape(-1, 3)[u], inv.reshape(-1, 3), at.reshape(-1, 4)[u], i)
    return np.vstack(R.V), np.vstack(R.F), np.vstack(R.A), np.concatenate(R.C)
