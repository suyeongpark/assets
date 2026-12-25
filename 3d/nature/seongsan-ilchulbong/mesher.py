"""부호 있는 거리장에서 면을 뽑는다 (surface nets). 수직 절벽, 오목한 벽, 해식동굴까지 한 장의 면으로 만들 수 있다."""
import numpy as np
def nets(f, org, h):
    """f[ix,iy,iz] > 0 이 땅속. 점과 사각면(바깥이 앞)을 돌려준다."""
    nx, ny, nz = f.shape; s = f > 0; c = np.zeros((nx-1, ny-1, nz-1), np.uint8)
    for a in (0, 1):
        for b in (0, 1):
            for d in (0, 1): c += s[a:nx-1+a, b:ny-1+b, d:nz-1+d]
    act = (c > 0) & (c < 8); I = np.argwhere(act); idx = np.full(act.shape, -1, np.int32); idx[act] = np.arange(len(I)); g = lambda a, b, d: f[I[:, 0]+a, I[:, 1]+b, I[:, 2]+d]
    P = np.zeros((len(I), 3)); n = np.zeros(len(I)); K = [(0, 0), (0, 1), (1, 0), (1, 1)]
    for ax in range(3):
        for u, v in K:
            o = [u, v]; o.insert(ax, 0); q = list(o); q[ax] = 1; A, B = g(*o), g(*q); m = (A > 0) != (B > 0); t = np.where(m, A/np.where(m, A-B, 1), 0); e = np.array(o, float)[None].repeat(len(I), 0); e[:, ax] = t; P[m] += e[m]; n += m
    P = (I+P/n[:, None])*h+org; Q = []
    for ax in range(3):
        o = [slice(None)]*3; q = [slice(None)]*3; o[ax] = slice(0, -1); q[ax] = slice(1, None); A, B = s[tuple(o)], s[tuple(q)]; E = np.argwhere(A != B); u, v = [k for k in range(3) if k != ax]; E = E[(E[:, u] > 0) & (E[:, v] > 0) & (E[:, u] < f.shape[u]-1) & (E[:, v] < f.shape[v]-1)]
        d = np.zeros(3, int); du, dv = d.copy(), d.copy(); du[u] = 1; dv[v] = 1; c4 = [idx[tuple((E-a).T)] for a in (du+dv, dv, d, du)]; q4 = np.stack(c4, 1); fl = A[tuple(E.T)]; fl = ~fl if ax != 1 else fl; q4[fl] = q4[fl][:, ::-1]; Q.append(q4)
    return P, np.concatenate(Q)
