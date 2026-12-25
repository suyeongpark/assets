"""수원화성의 땅과 성벽선. data/hwaseong.npz 를 읽어 성벽 윗면의 높이, 성 안쪽 흙둔덕, 수원천, 용연을 넣은 땅의 높이를 만든다.
좌표는 x 동쪽, y 북쪽, 높이는 해발 [m]. 성벽선은 성 밖을 왼쪽에 두고 팔달문 서쪽 끝에서 시계 방향으로 돈다."""
import os, numpy as np
from math import pi, cos, sin, hypot, atan2
D = np.load(os.path.dirname(os.path.abspath(__file__))+'/data/hwaseong.npz')
def lists(n): c = np.cumsum(D[n+'_n'])[:-1]; return np.split(D[n].astype(float), c)
SS = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
X0, Y0, NX, NY, CS, SUB = -1040, -1600, 256, 256, 10, 4      # 가운데 땅: 10m 격자, 성벽과 물가는 2.5m
def bilin(A, x0, y0, st, x, y):
    fx = np.clip((np.asarray(x, float)-x0)/st, 0, A.shape[1]-1.001); fy = np.clip((np.asarray(y, float)-y0)/st, 0, A.shape[0]-1.001); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return (A[j, i]*(1-u)+A[j, i+1]*u)*(1-v)+(A[j+1, i]*(1-u)+A[j+1, i+1]*u)*v
CORE, MID, FAR = D['core'].astype(float), D['mid'].astype(float), D['far'].astype(float)
def polyd(L, x, y, val=None):
    """점마다 꺾은선 L까지의 거리, 왼쪽이 양수인 부호, 가장 가까운 곳의 길이 좌표, 끝을 벗어났는지"""
    x, y = np.ravel(np.asarray(x, float)), np.ravel(np.asarray(y, float)); A, B = L[:-1], L[1:]; d = B-A; l2 = (d**2).sum(1)+1e-12; l = np.sqrt(l2); s0 = np.concatenate([[0], np.cumsum(l)]); best = np.full(len(x), 1e18); sg, ss, end = np.zeros(len(x)), np.zeros(len(x)), np.zeros(len(x), bool)
    for i in range(len(A)):
        px, py = x-A[i, 0], y-A[i, 1]; t0 = (px*d[i, 0]+py*d[i, 1])/l2[i]; t = np.clip(t0, 0, 1); ex, ey = px-t*d[i, 0], py-t*d[i, 1]; q = ex*ex+ey*ey; c = (d[i, 0]*py-d[i, 1]*px)/l[i]
        m = (q < best-1e-6) | ((q < best+1e-6) & (abs(c) > abs(sg))); best = np.where(m, q, best); sg = np.where(m, c, sg); ss = np.where(m, s0[i]+t*l[i], ss); end = np.where(m, ((i == 0) & (t0 < -1e-6)) | ((i == len(A)-1) & (t0 > 1+1e-6)), end)
    return np.sqrt(best), np.where(sg >= 0, 1., -1.), ss, end

# ── 수원천: 화홍문에서 한 단 떨어지고 성 안에서는 석축 사이로 흐른다
RIV = D['river'].astype(float); RS = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(RIV, axis=0).T))])
R_HONG = polyd(RIV, [321], [279])[2][0]; R_NAM = polyd(RIV, [422], [-741])[2][0]      # 두 수문의 길이 좌표
rhw = lambda s: np.interp(s, [R_HONG-60, R_HONG-14, R_HONG-10, R_HONG+8, R_HONG+30, R_NAM-20, R_NAM-9, R_NAM+9, R_NAM+40], [8.5, 9, 15.4, 15.4, 11.5, 11.5, 14.2, 14.2, 8.5])
_s = np.arange(0, RS[-1], 20.); _p = np.stack([np.interp(_s, RS, RIV[:, k]) for k in (0, 1)], 1); _in = (abs(_p[:, 0]-240) < 1250) & (abs(_p[:, 1]+320) < 1240)
_g = np.where(_in, bilin(CORE, X0, Y0, 8, _p[:, 0], _p[:, 1]), bilin(MID, -3000, -3000, 30, _p[:, 0], _p[:, 1])); _k = np.exp(-.5*(np.arange(-20, 21)/9.)**2); _g = np.convolve(np.pad(_g, 20, 'edge'), _k/_k.sum(), 'valid'); _g = np.minimum.accumulate(_g)
bed = lambda s: np.interp(s, _s, _g)-3.4-1.3*SS(R_HONG+6.5, R_HONG+9, s)+1.3*SS(R_HONG+200, R_HONG+900, s)      # 물바닥
bank = lambda s: np.interp(s, _s, _g)+.2
# ── 고르게 다듬는 자리: [중심 x, y, 반폭 u, v, 방향, 높이(None이면 가운데의 땅), 번지는 폭]
def g0(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); e = np.minimum.reduce([x-X0, X0+NX*CS-x, y-Y0, Y0+NY*CS-y]); m = bilin(MID, -3000, -3000, 30, x, y); w = SS(10, 90, e); return m*(1-w)+bilin(CORE, X0, Y0, 8, x, y)*w
JANG, PAL, CHANG, HWASEO = (14.2, 430.2), (244.5, -821.), (983.5, 309.6), (-388., 66.)
ang = lambda dx, dy: atan2(dy, dx)+pi/2      # 성 밖 방향 -> 건물의 회전각 (모형의 앞은 -y)
FLAT = [(*JANG, 40, 30, .585, None, 26), (*PAL, 40, 36, 0, None, 30), (CHANG[0]+4, CHANG[1], 24, 19, 0, None, 20), (HWASEO[0]-6, HWASEO[1], 24, 18, 0, None, 18), (-62, -322, 72, 74, -.05, None, 30), (-100, -200, 36, 30, 0, None, 20), (800, 368, 34, 40, .57, None, 14), (-338, -474, 24, 20, -.7, None, 10), (921, 474, 12, 11, .1, None, 14)]
FLAT = [f if f[5] is not None else (*f[:5], float(np.mean(g0([f[0]+a*f[2]*.6 for a in (-1, 0, 1) for b in (-1, 0, 1)], [f[1]+b*f[3]*.6 for a in (-1, 0, 1) for b in (-1, 0, 1)]))), f[6]) for f in FLAT]
POND = (385., 330., 31., 27.)      # 용연: 중심과 반지름. 방화수류정 언덕 쪽(남쪽)은 편평하다
def pondd(x, y): u, v = (np.asarray(x, float)-POND[0])/POND[2], (np.asarray(y, float)-POND[1])/POND[3]; v = np.where(v < 0, v*1.12, v); return (np.hypot(u, v)-1)*29      # 물가까지의 거리(어림), 안쪽이 음수
PZ = float(g0(385, 335))-1.6
def base(x, y):
    """성벽과 물길을 넣기 전의 땅"""
    z = g0(x, y); x, y = np.asarray(x, float), np.asarray(y, float)
    for cx, cy, hu, hv, a, h, f in FLAT: u = abs((x-cx)*cos(a)+(y-cy)*sin(a))-hu; v = abs(-(x-cx)*sin(a)+(y-cy)*cos(a))-hv; d = np.hypot(np.maximum(u, 0), np.maximum(v, 0)); w = 1-SS(0, f, d); z = z*(1-w)+h*w
    b = 6.5*np.exp(-((x-366)/22)**2-((y-279)/17)**2); z = z+b      # 방화수류정이 앉은 바위 언덕
    w = 1-SS(1, 16, pondd(x, y)); return z*(1-w)+np.minimum(z, PZ+.9)*w
# ── 성벽 윗면: 바깥 땅에서 4~5.5m, 완만하게 이은 선
SEC = [];
for k, L in enumerate(lists('sec')):
    P = [L[0]]
    for a, b in zip(L, L[1:]):
        l = np.hypot(*(b-a))
        if l > .4: n = max(1, int(np.ceil(l/3))); P += [a+(b-a)*(i+1)/n for i in range(n)]
    P = np.array(P); d = np.diff(P, axis=0); l = np.hypot(*d.T); s = np.concatenate([[0], np.cumsum(l)]); t = d/l[:, None]; nn = np.stack([-t[:, 1], t[:, 0]], 1); a, b = np.vstack([nn[:1], nn]), np.vstack([nn, nn[-1:]]); m = a+b; m /= np.maximum(np.hypot(*m.T), .5)[:, None]; m /= np.maximum((m*b).sum(1), .6)[:, None]      # 모서리에서 벌어지는 방향
    g = base(P[:, 0]+m[:, 0]*2.5, P[:, 1]+m[:, 1]*2.5); hill = SS(66, 84, g); h = 5.3-1.1*hill; u = np.arange(0, s[-1]+1, 1.); q = np.interp(u, s, g+h); r = np.exp(-.5*(np.arange(-40, 41)/11.)**2); q = np.convolve(np.pad(q, 40, 'edge'), r/r.sum(), 'valid')
    SEC.append(dict(P=P, s=s, m=m, g=g, z=np.interp(s, u, q), L=s[-1]))
def pin(k, end, z, n=26):      # 성문과 만나는 끝의 높이를 맞춘다
    S = SEC[k]; e = S['s'] if end == 0 else S['L']-S['s']; w = 1-SS(2, n, e); S['z'] = S['z']*(1-w)+z*w
zg = lambda p: float(base(*p)); JZ, PZG, CZ, HZ = zg(JANG), zg(PAL), zg(CHANG), zg(HWASEO)
pin(0, 1, HZ+4.6); pin(1, 0, HZ+4.6); pin(1, 1, JZ+5.4); pin(2, 0, JZ+5.4); pin(3, 1, CZ+4.8); pin(4, 0, CZ+4.8); HONG = (320.2, 280.); HGZ = float(bank(R_HONG))+.5
pin(2, 1, HGZ+.6, 34); pin(3, 0, HGZ+.6, 18); BANG = (363.2, 281.9); BGZ = max(zg((359, 279)), zg((367, 283)), zg((363, 283)))+.15; _w = SS(4, 15, SEC[3]['s'])*(1-SS(48, 70, SEC[3]['s'])); SEC[3]['z'] = SEC[3]['z']*(1-_w)+(BGZ-.05)*_w      # 방화수류정 둘레의 성벽 윗면은 정자의 기단과 같은 높이
NAM = (422.5, -741.); NGZ = float(bank(R_NAM))+.4; pin(4, 1, NGZ+.9, 30); pin(5, 0, NGZ+.9, 20)
LOOP = np.vstack([S['P'] for S in SEC]+[SEC[0]['P'][:1]])      # 닫힌 성곽선
def inside(x, y):
    x, y = np.ravel(x), np.ravel(y); r = np.zeros(len(x), bool); P = LOOP
    for (a, b), (c, d) in zip(P, np.roll(P, -1, 0)): r ^= ((b > y) != (d > y)) & (x < (c-a)*(y-b)/(d-b+1e-12)+a)
    return r
# 길이 성벽 밑을 지나는 곳: (구간, 지나는 점, 폭, 이름)
OPEN = [(2, (53, 455), 27, '정조로'), (3, (963, 447), 17, '창룡대로'), (0, (-389.6, 44), 10, '화서문로'), (2, (294, 294), 9, '수원천로'), (4, (443, -743), 7.5, '수원천로'), (0, (-471, -219), 8.5, '팔달산로'), (0, (-37, -850.6), 8.5, '팔달산로'), (4, (874.5, -56), 7, '')]
GAP = []
for k, p, w, n in OPEN: s = polyd(SEC[k]['P'], [p[0]], [p[1]])[2][0]; GAP.append((k, max(1.5, s-w/2), min(SEC[k]['L']-1.5, s+w/2), n)); S = SEC[k]; e = abs(S['s']-s); g = float(base(*p)); q = 1-SS(w/2+6, w/2+36, e); S['z'] = S['z']*(1-q)+np.maximum(S['z'], g+6.1)*q
crest = lambda k, s: np.interp(s, SEC[k]['s'], SEC[k]['z'])
def at(k, s): S = SEC[k]; return np.array([np.interp(s, S['s'], S['P'][:, 0]), np.interp(s, S['s'], S['P'][:, 1])])
def hill(x, y): x, y = np.asarray(x, float), np.asarray(y, float); return (g0(x, y) > 67+3*np.sin(x*.021+1)*np.sin(y*.017)) & (x > -640) & (x < 70) & (y > -1260) & (y < -60)      # 지도에 외곽선이 없는 팔달산 숲: 높이로 가른다
WALK = 3.7      # 여장 안쪽 길의 끝
def height(x, y, emb=True):
    """성벽 안쪽의 흙둔덕, 물길, 연못까지 넣은 땅의 높이"""
    sh = np.shape(x); x, y = np.ravel(np.asarray(x, float)), np.ravel(np.asarray(y, float)); z = base(x, y)
    if emb:
        ins = inside(x, y); zz = z.copy()
        for k, S in enumerate(SEC):
            n = np.where((x > S['P'][:, 0].min()-30) & (x < S['P'][:, 0].max()+30) & (y > S['P'][:, 1].min()-30) & (y < S['P'][:, 1].max()+30))[0]
            if not len(n): continue
            d, sg, s, end = polyd(S['P'], x[n], y[n]); c = crest(k, s)-.22; ok = (d < 24) & (sg < 0) & (d > 3.4) & ~end; ok &= ins[n] | (d < 6)
            for kk, a, b, _ in GAP:
                if kk == k: ok &= ~((s > a-.6) & (s < b+.6))
            h = c-np.maximum(0, d-WALK-.3)/1.9; zz[n] = np.where(ok & (h > zz[n]), h, zz[n])
        z = zz
    d, sg, s, _ = polyd(RIV, x, y); hw = rhw(s); bk = bank(s); w = 1-SS(hw+3, hw+16, d); z = z*(1-w)+np.minimum(np.maximum(z, bk-.4), bk+1.2)*w; z = np.where(d < hw+.9, np.minimum(z, bed(s)-.25), z)
    p = pondd(x, y); z = np.where(p < 5.5, np.minimum(z, PZ+.32), z); z = np.where(p < .5, PZ-1.1+.4*SS(-6, 0, p), z); return z.reshape(sh)
def mesh():
    """가운데 땅의 점, 삼각형. 성벽과 물가의 칸만 2.5m로 나누고, 이웃한 큰 칸과는 변 위의 높이를 맞춰 틈을 없앤다"""
    gx, gy = X0+np.arange(NX+1)*CS, Y0+np.arange(NY+1)*CS; GX, GY = np.meshgrid(gx, gy); Z = height(GX, GY); cx, cy = np.meshgrid(gx[:-1]+CS/2, gy[:-1]+CS/2); fine = np.zeros(cx.shape, bool)
    for S in SEC: d, sg, *_ = polyd(S['P'], cx, cy); fine |= ((d < 14) & ((sg < 0) | (d < 9))).reshape(cx.shape)
    d, _, s, _ = polyd(RIV, cx, cy); fine |= (abs(d-rhw(s)) < 9).reshape(cx.shape); fine |= abs(pondd(cx, cy)) < 9
    V = [np.stack([GX.ravel(), GY.ravel(), Z.ravel()], 1)]; F = []; n = (NX+1)*(NY+1); j, i = np.where(~fine); a = j*(NX+1)+i; F += [np.stack([a, a+1, a+NX+2], 1), np.stack([a, a+NX+2, a+NX+1], 1)]
    J, I = np.where(fine); m = SUB+1; t = np.arange(m)*CS/SUB; keys = {}; pts = []; idx = np.zeros((len(J), m, m), int)
    for q, (j, i) in enumerate(zip(J, I)):
        for v in range(m):
            for u in range(m):
                if u % SUB == 0 and v % SUB == 0: idx[q, v, u] = (j+v//SUB)*(NX+1)+i+u//SUB; continue
                k = (i*SUB+u, j*SUB+v); r = keys.get(k)
                if r is None: r = keys[k] = n+len(pts); pts.append(k)
                idx[q, v, u] = r
    pts = np.array(pts); px, py = X0+pts[:, 0]*CS/SUB, Y0+pts[:, 1]*CS/SUB; pz = height(px, py)
    for ax in (0, 1):      # 큰 칸과 맞닿은 변
        on = np.where(pts[:, ax] % SUB == 0)[0]; o = 1-ax; c = pts[on, ax]//SUB; r = pts[on, o]//SUB; f = (pts[on, o] % SUB)/SUB
        def fin(c, r): jj, ii = (r, c) if ax == 0 else (c, r); ok = (ii >= 0) & (jj >= 0) & (ii < NX) & (jj < NY); return ok & fine[np.clip(jj, 0, NY-1), np.clip(ii, 0, NX-1)]
        e = ~(fin(c, r) & fin(c-1, r)); z0, z1 = (Z[r, c], Z[np.minimum(r+1, NY), c]) if ax == 0 else (Z[c, r], Z[c, np.minimum(r+1, NX)]); pz[on[e]] = (z0*(1-f)+z1*f)[e]
    V.append(np.stack([px, py, pz], 1)); a = idx[:, :-1, :-1].ravel(); b = idx[:, :-1, 1:].ravel(); c = idx[:, 1:, 1:].ravel(); d = idx[:, 1:, :-1].ravel(); F += [np.stack([a, b, c], 1), np.stack([a, c, d], 1)]
    return np.vstack(V), np.vstack(F)
if __name__ == '__main__':
    import time; t = time.time(); V, F = mesh(); print(len(V), len(F), round(time.time()-t, 1), 'crest', [(round(S['z'].min(), 1), round(S['z'].max(), 1)) for S in SEC], 'wall h', [(round((S['z']-S['g']).min(), 1), round((S['z']-S['g']).max(), 1)) for S in SEC]); print('gates', JZ, PZG, CZ, HZ, 'hong', HGZ, float(bed(R_HONG)), float(bed(R_HONG+20)), 'nam', NGZ, float(bed(R_NAM)), 'pond', PZ, 'bang', zg((363, 281)), GAP)
