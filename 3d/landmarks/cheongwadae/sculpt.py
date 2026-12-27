"""조각: 거리 함수를 더해 덩어리를 빚고 표면을 그물로 뜬다(surface nets). 분수대의 새 조각에 쓴다. 석조여래좌상은 seokbul.py 가 빚는다"""
from kit import *
def nets(f, lo, hi, h):      # f(P) < 0 이 안쪽
    ax = [np.arange(a, b+h, h) for a, b in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = f(G.reshape(-1, 3)).reshape(G.shape[:3]); n = np.array(D.shape)-1; s = D < 0; C = np.zeros(tuple(n)+(3,)); K = np.zeros(tuple(n)); cor = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; at = lambda a, c: a[c[0]:c[0]+n[0], c[1]:c[1]+n[1], c[2]:c[2]+n[2]]
    for a in cor:
        for d in range(3):
            if a[d]: continue
            b = tuple(a[i]+(i == d) for i in range(3)); da, db = at(D, a), at(D, b); m = (da < 0) != (db < 0); t = np.where(m, da/np.where(m, da-db, 1), 0); p = np.zeros(tuple(n)+(3,)); p[..., 0], p[..., 1], p[..., 2] = a; p[..., d] += t; C += p*m[..., None]; K += m
    on = K > 0; ix = -np.ones(tuple(n), int); ix[on] = np.arange(on.sum()); I = np.argwhere(on); V = (I+C[on]/K[on][:, None])*h+np.array(lo); F = []
    for d in range(3):
        e, g = [(1, 2), (2, 0), (0, 1)][d]; a = s; b = np.roll(s, -1, d); m = a != b; m[tuple(slice(-1, None) if i == d else slice(None) for i in range(3))] = False; q = np.argwhere(m); q = q[(q[:, e] > 0) & (q[:, g] > 0) & (q < n).all(1)]
        for off in ((0, 0),): u = np.eye(3, dtype=int); c = [ix[tuple((q-u[e]*i-u[g]*j).T)] for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]; o = a[tuple(q.T)]; Q = np.stack(c, 1); Q[~o] = Q[~o][:, ::-1]; F.append(Q)
    return V, np.vstack(F)
def mold(g, f, lo, hi, h, m='Stone', L=.9): V, F = nets(f, lo, hi, h); g.add(m, V, F.tolist(), [[((V[i][0]+V[i][1]*.6)/L, (V[i][2]+V[i][1]*.3)/L) for i in q] for q in F], True)
def petal(i, n=5):      # 분수대의 새 조각: 다섯 갈래의 꽃잎이 감아 오르며 둥근 해를 받친다. 꽃잎 하나를 얇은 띠로 뜬다
    V, F, m, k = [], [], 40, 12
    for t in np.linspace(0, 1, m+1):
        c = lambda t: (lambda b, R: np.array([cos(b)*R, sin(b)*R, .1+4.4*t]))(i/n*2*pi+t*1.35, .30+1.0*np.sin(max(0, t)*pi*.62)**1.3-.12*t)
        d = c(t+.01)-c(t-.01); d /= np.linalg.norm(d); b = i/n*2*pi+t*1.35; o = np.array([cos(b), sin(b), 0]); e = np.cross(d, o); e /= np.linalg.norm(e); o = np.cross(e, d); w = .05+.40*np.sin(min(1, t*1.02)*pi)**.75*(1-.25*t); h = .035+.05*(1-t)
        for a in np.arange(k)/k*2*pi: u = cos(a)*w; V.append(c(t)+e*u+o*(sin(a)*h-.55*u*u))
    for a in range(m):
        for b in range(k): F.append([a*k+k+b, a*k+k+(b+1) % k, a*k+(b+1) % k, a*k+b])
    return V, F
def bloom(P):      # 가운데의 줄기와 둥근 해
    x, y, z = P.T; r = np.hypot(x, y); d = np.maximum(np.maximum(r-.30-.10*np.exp(-z*2.5)+np.maximum(0, z-1.8)*.10, z-3.6), -z); return np.minimum(d, np.linalg.norm(P-np.array([0, 0, 3.95]), axis=1)-.62)
