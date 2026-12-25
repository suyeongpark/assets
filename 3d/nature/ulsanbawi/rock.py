"""울산바위의 바위벽. 화강암 기둥 하나하나를 '모서리가 닳은 상자'의 거리장으로 세우고 합쳐서 한 장의 면을 뽑는다.
기둥의 자리는 절리로 갈라진 칸(보로노이), 꼭대기는 terrain.envelope의 겉모양을 따른다."""
import numpy as np
import terrain as T
from terrain import ss, noise, fbm, ridge, h1
from mesher import nets
A0, A1, B0, B1, Z0, Z1 = -1036., 992., -196., 236., 486., 892.
def scatter(P, W, gap, rs):
    """면 위에 서로 gap만큼 떨어진 점을 고르게 뿌린다"""
    o = rs.permutation(len(P))[:]; o = o[rs.rand(len(o)) < W[o]]; g = {}; keep = []
    for i in o:
        p = P[i]; c = tuple((p//gap).astype(int)); ok = True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for q in g.get((c[0]+dx, c[1]+dy, c[2]+dz), ()):
                        if ((P[q]-p)**2).sum() < gap*gap: ok = False
        if ok: g.setdefault(c, []).append(i); keep.append(i)
    return np.array(keep)
def blocks():
    """바위 덩어리 목록: 가운데, 축 셋(옆·밖·위), 반 크기 셋, 모서리 둥글기, 번호"""
    rs = np.random.RandomState(7); s = 3.; aa, bb = np.arange(A0+12, A1-12, s), np.arange(B0+6, B1-6, s); A, B = np.meshgrid(aa, bb, indexing='ij'); E, t, G = T.envelope(A, B); S = E
    for _ in range(5): S = (S+np.roll(S, 1, 0)+np.roll(S, -1, 0)+np.roll(S, 1, 1)+np.roll(S, -1, 1))/5
    gx, gy = np.gradient(S, s); L = np.sqrt(1+gx*gx+gy*gy); m = (E > G+3) & (t < 1.12); P = np.c_[A[m], B[m], E[m]]; N = np.c_[-gx[m], -gy[m], np.ones(m.sum())]/L[m][:, None]; G = G[m]; L = np.minimum(L[m], 6)/6
    bc = T.crest(P[:, 0])[0]; dome = ss(215, 300, P[:, 0])*ss(790, 640, P[:, 0])*ss(30, -10, P[:, 1]-bc); near = np.hypot(P[:, 0]-453, P[:, 1]-12); out = []
    big = np.clip(.5+1.5*(noise(P[:, 0]/90+4, P[:, 1]/70, P[:, 2]/80)-.5), 0, 1)
    def add(kind, gap, w, d, h, r, W, poke):
        for i in scatter(P, W, gap, rs):
            n = N[i]; u = rs.rand(8); k = 1+.30*dome[i]*(kind < 2)+.45*(big[i]-.5); up = np.array([0, 0, 1.])-n*n[2]; l = np.linalg.norm(up); up = up/max(l, 1e-6)*ss(.25, .7, l)*.8+np.array([0, 0, .45]); tilt = 1.1*(noise(P[i, 0]/75+20, P[i, 1]/60, P[i, 2]/70)-.5)+.55*(u[0]-.5); up = up+np.array([tilt*(1-.7*dome[i]), 0, 0]); up /= np.linalg.norm(up)
            q = n+rs.normal(0, .20*(1-.5*dome[i]), 3); q = q-up*(q@up); q[2] *= .9
            if np.linalg.norm(q) < .3: q = np.array([rs.normal(), rs.normal(), 0]); q -= up*(q@up)
            q /= np.linalg.norm(q); q = q-up*(q@up); q /= np.linalg.norm(q); sd = np.cross(q, up); z = np.array([(w[0]+(w[1]-w[0])*u[1])*k, (d[0]+(d[1]-d[0])*u[2])*(1+.3*dome[i]), (h[0]+(h[1]-h[0])*u[3]**1.3)*k*(1+.35*dome[i])]); c = P[i]-q*z[1]*(1-poke*(.35+u[4]))-up*z[2]*(u[5]-.5)*.5
            lim = min(P[i, 2]+(6 if kind else 3), 870); topz = c[2]+abs(up[2])*z[2]
            if topz > lim: c = c-up*(topz-lim)
            if near[i] < 60 and c[2]+z[2] > 783-.12*near[i]: c = c-up*(c[2]+z[2]*abs(up[2])-(782-.12*near[i])) if c[2]+z[2]*abs(up[2]) > 782-.12*near[i] else c
            out.append((c, sd, q, up, z, r*(.7+.6*u[6])*min(z[0], z[1]), len(out)))
    foot = ss(60, 20, P[:, 2]-G)
    add(0, 27, (10, 19), (8, 14), (34, 74), .30, L, .62)
    add(1, 20, (5, 11), (5, 10), (18, 44), .34, L*(1-.45*dome), .85)
    add(2, 13, (3, 6), (3, 6), (5, 13), .62, np.clip(1.25-L*1.5, .06, .6)*(1-.7*dome), .8)
    # 능선의 탑: 하늘선을 만드는 덩어리
    a = A0+30
    while a < A1-120:
        bc, H, S, N_ = T.crest(a); g = T.ground(*T.xy(a, bc)); u = rs.rand(8); w = 6+7*u[0]
        if H-g > 30 and not 395 < a < 520:
            up = np.array([.30*(u[1]-.5), .22*(u[2]-.5), 1]); up /= np.linalg.norm(up); y = np.array([.5*(u[3]-.5), 1, 0]); y -= up*(y@up); y /= np.linalg.norm(y); z = np.array([w, 6+6*u[4], 22+22*u[5]]); top = min(H+2, 871)-(4+13*u[6] if u[7] < .42 else 0); out.append((np.array([a, bc+10*(u[4]-.5), top])-up*z[2], np.cross(y, up), y, up, z, .4*w, len(out)))
        a += w*1.5
    return out
def build(h=2.):
    aa, bb, zz = np.arange(A0, A1, h, dtype=np.float32), np.arange(B0, B1, h, dtype=np.float32), np.arange(Z0, Z1, h, dtype=np.float32); A, B = np.meshgrid(aa, bb, indexing='ij'); E, t, G = (v.astype(np.float32) for v in T.envelope(A, B)); X, Y = T.xy(A, B)
    # 탐방로가 지나는 바위: 길 밑은 채우고 길 위는 비운다
    p = T.CLIMB[T.KROCK-6:]; d = np.full(A.shape, 1e9); pz = np.zeros(A.shape)
    for q in p: e = np.hypot(X-q[0], Y-q[1]); m = e < d; d = np.where(m, e, d); pz = np.where(m, q[2], pz)
    e = np.hypot(X-T.TOP[0], Y-T.TOP[1])-5.6; m = e < d; d = np.where(m, e, d); pz = np.where(m, T.TOPZ, pz); d, pz = d.astype(np.float32), pz.astype(np.float32)
    F = np.full((len(aa), len(bb), len(zz)), -4, np.float32); ID = np.zeros(F.shape, np.uint8); gx, gy = np.gradient(E, h); cs = (1/np.sqrt(1+gx*gx+gy*gy)).astype(np.float32); dome = ss(250, 330, A)*ss(760, 600, A)*ss(20, -20, B)
    for k, z in enumerate(zz): F[:, :, k] = np.clip((E-z)*cs-(7+8*noise(A/27., B/27., z/50.)-6*dome), -9, 9)         # 속살: 덩어리 사이 깊은 틈의 바닥
    for c, sx, sy, sz, s, r, n in blocks():
        R = np.stack([sx, sy, sz]); e = np.abs(R.T)@s+2.5; lo = np.maximum(((c-e-(A0, B0, Z0))/h).astype(int), 0); hi = np.minimum(((c+e-(A0, B0, Z0))/h).astype(int)+2, F.shape)
        if (hi <= lo).any(): continue
        a, b, z = np.meshgrid(aa[lo[0]:hi[0]]-c[0], bb[lo[1]:hi[1]]-c[1], zz[lo[2]:hi[2]]-c[2], indexing='ij'); x, y, w = (R[i, 0]*a+R[i, 1]*b+R[i, 2]*z for i in range(3)); u = lambda i: h1(n, i, 31)
        W = w/s[2]; x = x+min(s[0]*.22, 2.4)*(noise(w/22.+n*3.7, y/22.+n)-.5)*2; y = y+min(s[1]*.30, 2.6)*(noise(w/30.+n*1.3, x/16.+n*2.1)-.5)*2; y = y+s[1]*.85*np.clip(-W-.15, 0, 1); k = 1-.16*np.clip(W, -1, 1)-.10*W*W; dx, dy, dz = np.abs(x)-(s[0]*k-r), np.abs(y)-(s[1]*k-r), np.abs(w)-(s[2]-r)
        f = r-np.sqrt(np.maximum(dx, 0)**2+np.maximum(dy, 0)**2+np.maximum(dz, 0)**2)-np.minimum(np.maximum(np.maximum(dx, dy), dz), 0)
        for q in range(3):         # 비스듬히 떨어져 나간 면
            th = 6.283*u(q*3); g = 1.3*u(q*3+1)-.25; v = np.array([np.cos(th)*np.cos(g), np.sin(th)*np.cos(g), np.sin(g)]); D = (np.abs(v)*s).sum()*(.60+.34*u(q*3+2)); g = D-(x*v[0]+y*v[1]+w*v[2]); K = 1.5; f = np.minimum(f, g)-np.maximum(K-np.abs(f-g), 0)**2/(4*K)
        V = F[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]; m = f > V; V[m] = f[m]; ID[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]][m] = 1+int(253*h1(n, 77, 3))
    for k, z in enumerate(zz):
        f = F[:, :, k]; m = np.abs(f) < 5; a, b = A[m], B[m]; f[m] += (fbm(a/9., b/9., z/44., 3)-.5)*(2.2-.6*dome[m])+(noise((a+b*.4)/3.6, (b-a*.3)/3.6, z/60.)-.5)*1.2
        n = (d < 40) & (np.abs(pz-z) < 60); D, P = d[n], pz[n]; f = F[:, :, k][n]; rib = np.minimum(P-.7-z, 3.2+np.maximum(P-z, 0)*.42+2.*noise(A[n]/5., B[n]/5., z/9.)-D); f = np.maximum(f, np.minimum(rib, 4)); cut = np.minimum(1.9+.32*(z-P)-D, z-P+.55); F[:, :, k][n] = np.minimum(f, -cut)
    F[:, :, 0] = np.maximum(F[:, :, 0], np.where(E > zz[0], 1, -1)); F[0] = F[-1] = -1; F[:, 0] = F[:, -1] = -1; F[:, :, -1] = -1
    return F, ID, (aa, bb, zz)
def blur(o, r):
    for ax in range(3): c = np.cumsum(np.concatenate([np.repeat(np.take(o, [0], ax), r+1, ax), o, np.repeat(np.take(o, [-1], ax), r, ax)], ax), ax, dtype=np.float32); n = o.shape[ax]; o = (np.take(c, range(2*r+1, n+2*r+1), ax)-np.take(c, range(0, n), ax))/(2*r+1)
    return o
def tri(V, F, h, p):
    q = [np.clip((p[:, i]-o)/h, 0, n-1.001) for i, (o, n) in enumerate(zip((A0, B0, Z0), F.shape))]; I = [v.astype(int) for v in q]; f = [v-i for v, i in zip(q, I)]; r = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1): r = r+F[I[0]+x, I[1]+y, I[2]+z]*(f[0] if x else 1-f[0])*(f[1] if y else 1-f[1])*(f[2] if z else 1-f[2])
    return r
def keep_big(P, Q, least=400):
    """떠 있는 작은 조각을 버린다"""
    L = np.arange(len(P))
    while True:
        m = L[Q].min(1); N = L.copy(); [np.minimum.at(N, Q[:, k], m) for k in range(Q.shape[1])]; N = N[N]; N = N[N]
        if (N == L).all(): break
        L = N
    n = np.bincount(L, minlength=len(P)); g = n[L] > least; Q = Q[g[Q].all(1)]; u, i = np.unique(Q, return_inverse=True); return P[u], i.reshape(Q.shape)
def surface(h=2.):
    F, ID, ax = build(h); P, Q = nets(F, np.array([A0, B0, Z0]), h); P, Q = keep_big(P, Q); return P, Q, F, ID
