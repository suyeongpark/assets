"""순천만 습지 3D 모델. 실행: python suncheonman.py  (bpy 4.5, numpy)
환경 변수: WEB=1 (화면이 읽는 자료만 새로 만들고 끝낸다)
자료: 표고 - produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
      갯벌의 높낮이, 갈대, 논 - Contains modified Copernicus Sentinel data 2023-2026 / 물골 - 아리랑 2호 "순천만 습지"(한국항공우주연구원, 공공누리 제1유형)
      해안선, 길, 물, 건물 - (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽, z 평균 해수면에서의 높이 [m], 원점 북위 34.875도 동경 127.513도. 높이를 과장하지 않는다."""
import gzip, json, os, sys, time
from math import atan2, ceil, cos, hypot, pi, radians, sin
import numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time(); log = lambda *a: print(f'[{time.time()-T0:4.0f}s]', *a, flush=True)
R = np.random.RandomState(11); ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
Z = np.load(HERE+'/data/suncheonman.npz'); X0, Y0, HN, N = Z['near_grid']; N = int(N); H = Z['h'].astype(np.float32)/50
lines = lambda k: np.split(Z[k+'_xy'], np.cumsum(Z[k+'_n'])[:-1])
XS, YS = X0+(np.arange(N)+.5)*HN, Y0+(np.arange(N)+.5)*HN

# ── 1. 땅의 높이. 전망대 마당과 주차장처럼 고른 곳을 다듬는다
OBS = np.array([(572, -204), (571.6, -209), (572.6, -214), (574.2, -218.6), (577.6, -223.4), (583, -228)], float)      # 전망대의 물가 쪽 둥근 테두리 (OpenStreetMap)
PZ = 74.0; FACE = np.array([-.905, -.425])                                                                   # 마당의 높이와 바라보는 쪽(약 245도)
def pad(cx, cy, r, z, soft): global H; i0, i1 = np.searchsorted(XS, [cx-r-soft, cx+r+soft]); j0, j1 = np.searchsorted(YS, [cy-r-soft, cy+r+soft]); X, Y = np.meshgrid(XS[i0:i1], YS[j0:j1]); k = ss(r+soft, r, np.hypot(X-cx, Y-cy)); H[j0:j1, i0:i1] = H[j0:j1, i0:i1]*(1-k)+z*k
pad(577, -216, 17, PZ, 9); pad(-315, 1172, 60, 3.4, 25); pad(-155, 1072, 24, 3.3, 10)
def bil(A, x, y): u = np.clip((np.asarray(x, float)-X0)/HN-.5, 0, N-1.001); v = np.clip((np.asarray(y, float)-Y0)/HN-.5, 0, N-1.001); i, j = u.astype(int), v.astype(int); a, b = u-i, v-j; return (A[j, i]*(1-a)+A[j, i+1]*a)*(1-b)+(A[j+1, i]*(1-a)+A[j+1, i+1]*a)*b
ground = lambda x, y: bil(H, x, y); near = lambda A, x, y: A[np.clip(((np.asarray(y)-Y0)/HN).astype(int), 0, N-1), np.clip(((np.asarray(x)-X0)/HN).astype(int), 0, N-1)]
WOOD = np.repeat(np.repeat(Z['wood'], 2, 0), 2, 1)[:N, :N].copy(); X_, Y_ = np.meshgrid(XS, YS); WOOD[np.hypot(X_-577, Y_+216) < 21] = 0; front = (X_-574)*FACE[0]+(Y_+216)*FACE[1]; side = np.abs(-(X_-574)*FACE[1]+(Y_+216)*FACE[0]); WOOD[(front > 0) & (front < 34) & (side < 26+front*.5)] = 0
def resample(p, st): p = np.asarray(p, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; t = np.linspace(0, d[-1], max(2, int(round(d[-1]/st))+1)); return np.stack([np.interp(t, d, p[:, k]) for k in range(p.shape[1])], 1)
def smooth(p, n=2):
    p = np.asarray(p, float)
    for _ in range(n): p = np.vstack([p[:1], np.stack([.75*p[:-1]+.25*p[1:], .25*p[:-1]+.75*p[1:]], 1).reshape(-1, p.shape[1]), p[-1:]])
    return p
# 나무 탐방로의 상판 높이: 갈대밭에서는 고른 높이, 둑에서는 둑을 따라간다. 무진교는 가운데가 솟은 둥근 다리
DECK = 2.75
def lift(p, base=DECK): z = np.maximum(base, ground(p[:, 0], p[:, 1])+.45); z = np.convolve(np.pad(z, 4, 'edge'), np.ones(9)/9, 'valid'); return np.c_[p[:, :2], np.maximum(z, ground(p[:, 0], p[:, 1])+.12)]
BR = resample(np.array([(-112., 1036.5), (-100, 1035.5), (42, 981)]), 2.0); t = np.r_[0, np.cumsum(np.hypot(*np.diff(BR, axis=0).T))]; t /= t[-1]; BR = np.c_[BR, 4.6*(1-t)+DECK*t+3.9*np.sin(pi*np.clip((t-.06)/.9, 0, 1))**1.0]; BR = np.c_[BR[:, :2], np.maximum(BR[:, 2], ground(BR[:, 0], BR[:, 1])+.15)]
BOARD = [(lift(resample(smooth(p, 1), 2.0)), 3.0 if k in (0, 3) else 2.4) for k, p in enumerate(lines('board')) if len(p) > 1 and np.hypot(*np.ptp(p, axis=0)) > 4]
TRAIL = [resample(smooth(p, 1), 2.5) for p in lines('trail')]; TRAIL = [np.c_[p, ground(p[:, 0], p[:, 1])+.10] for p in TRAIL]
log('땅', H.min(), H.max())

# ── 2. 부품을 모으는 그릇: 꼭짓점, 면, 색, uv(가로, 길이 방향의 미터)
class Part:
    def __init__(s): s.V, s.F, s.C, s.U, s.n = [], [], [], [], 0
    def add(s, V, F, c, uv=None):
        V = np.asarray(V, float).reshape(-1, 3); s.V.append(V); s.F += [tuple(int(i)+s.n for i in f) for f in F]; c = np.asarray(c, float); s.C.append(np.broadcast_to(c, (len(V), 3))); s.U.append(np.zeros((len(V), 2)) if uv is None else np.asarray(uv, float)); s.n += len(V); return s
    def box(s, c, size, col, a=0., tilt=None, skip=()):       # skip: 가려져 보이지 않는 면(0 아래, 1 위, 2 앞, 3 +x 끝, 4 뒤, 5 -x 끝)
        x, y, z = np.array(size)/2.; P = np.array([(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]); P = P if tilt is None else P+np.outer(P[:, 0], [0, 0, tilt]); Q = np.c_[P[:, 0]*cos(a)-P[:, 1]*sin(a), P[:, 0]*sin(a)+P[:, 1]*cos(a), P[:, 2]]+np.asarray(c, float)
        f = [v for k, v in enumerate([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]) if k not in skip]; return s.add(Q[np.ravel(f)], [(k, k+1, k+2, k+3) for k in range(0, 4*len(f), 4)], col)
    def tube(s, pts, r, col, n=8, cap=True):       # 점마다 반지름이 다른 관
        P = np.asarray(pts, float); r = np.broadcast_to(np.asarray(r, float), (len(P),)); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)+1e-9; up = np.array([0, 0, 1.]) if abs(T[:, 2]).mean() < .8 else np.array([1., 0, 0]); A = np.cross(T, up); A /= np.linalg.norm(A, axis=1, keepdims=True)+1e-9; B = np.cross(A, T); a = np.arange(n)/n*2*pi
        V = (P[:, None]+r[:, None, None]*(np.cos(a)[None, :, None]*A[:, None]+np.sin(a)[None, :, None]*B[:, None])).reshape(-1, 3); m = len(P); F = [(k*n+n+i, k*n+n+(i+1) % n, k*n+(i+1) % n, k*n+i) for k in range(m-1) for i in range(n)]
        if cap: F += [tuple(range(n)), tuple(range((m-1)*n, m*n))[::-1]]
        c = np.asarray(col, float); c = np.repeat(c, n, 0) if c.ndim == 2 else c; return s.add(V, F, c)
    def strip(s, A, B, col, uv=None): n = len(A); return s.add(np.vstack([A, B]), [(i, i+1, n+i+1, n+i) for i in range(n-1)], col, uv)
    def poly(s, P, col): return s.add(P, [tuple(range(len(P)))], col)
    def ball(s, c, r, col, n=10, m=6, f=None):
        th = np.linspace(0, pi, m+1)[1:-1]; a = np.arange(n)/n*2*pi; V = [(0, 0, 1)]+[(sin(t)*cos(q), sin(t)*sin(q), cos(t)) for t in th for q in a]+[(0, 0, -1)]; V = np.array(V)*np.asarray(r, float); V = f(V) if f else V; k = m-1; F = [(0, 1+i, 1+(i+1) % n) for i in range(n)]+[(1+j*n+i, 1+j*n+n+i, 1+j*n+n+(i+1) % n, 1+j*n+(i+1) % n) for j in range(k-1) for i in range(n)]+[(1+k*n, 1+(k-1)*n+(i+1) % n, 1+(k-1)*n+i) for i in range(n)]
        return s.add(V+np.asarray(c, float), F, col)
    def put(s, o, M, off, col=None):               # 다른 부품을 옮겨 넣는다
        V, C, U = np.vstack(o.V), np.vstack(o.C), np.vstack(o.U); s.V.append(V@np.asarray(M).T+off); s.F += [tuple(i+s.n for i in f) for f in o.F]; s.C.append(C if col is None else np.broadcast_to(col, C.shape)); s.U.append(U); s.n += len(V); return s
rot = lambda a, k=1.: np.array([[cos(a)*k, -sin(a)*k, 0], [sin(a)*k, cos(a)*k, 0], [0, 0, k]])
WOODC, WOODD, WOODL, CONC, STEEL, WHITE, DARK, GLASS = (.115, .052, .028), (.070, .032, .018), (.23, .165, .115), (.42, .41, .39), (.20, .21, .22), (.66, .66, .64), (.03, .032, .035), (.05, .09, .11)
side_ = lambda p: (lambda t: np.c_[-t[:, 1], t[:, 0]]/np.maximum(np.hypot(*t.T), 1e-6)[:, None])(np.gradient(p[:, :2], axis=0))
def deck(g, p, w, col=WOODL, thick=.14, rail=True, post=2.4, h=.78, legs=True, gap=None, hi=False):
    """길을 따라가는 나무 상판, 난간, 다리"""
    n = side_(p); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; e = lambda s, dz: np.c_[p[:, :2]+n*w/2*s, p[:, 2]+dz]
    m = len(p); S['Planks'].strip(e(-1, 0), e(1, 0), col, np.vstack([np.c_[np.full(m, 0.), L], np.c_[np.full(m, w), L]])); g.strip(e(1, -thick), e(-1, -thick), WOODD); g.strip(e(-1, -thick), e(-1, 0), WOODD); g.strip(e(1, 0), e(1, -thick), WOODD)
    if not rail: return
    k = np.arange(0, L[-1]+1e-6, post); q = np.stack([np.interp(k, L, v) for v in (*p.T, *n.T)], 1); lv = [(h-.05, .075, .10)]+([(h*.52, .05, .07)] if hi else [])
    for s in (1, -1):
        E = np.c_[q[:, :2]+q[:, 3:5]*(w/2-.09)*s, q[:, 2]]; ok = np.ones(len(E), bool) if gap is None else ~gap(E)
        for x, y, z in E[ok]: g.box((x, y, z+h/2-.10), (.15, .15, h+.36), WOODC, skip=(0, 1)); g.box((x, y, z+h+.10), (.18, .18, .04), WOODD)
        for i in range(len(E)-1):
            if ok[i] and ok[i+1]:
                d = E[i+1]-E[i]; l = hypot(d[0], d[1])
                for hz, wy, wz in lv: g.box((E[i]+E[i+1])/2+[0, 0, hz], (l, wy, wz), WOODC, atan2(d[1], d[0]), d[2]/l, (3, 5))
    if legs:
        for x, y, z, nx, ny in q[::3]:
            for s in (1, -1): b = float(ground(x+nx*w*.4*s, y+ny*w*.4*s)); g.box((x+nx*w*.4*s, y+ny*w*.4*s, (b-.5+z)/2-.06), (.16, .16, z-b+.4), WOODD, skip=(0, 1))

# ── 3. 사람이 만든 것
S = {'Planks': Part()}          # 이름 -> Part. Planks: 나무 상판의 윗면(uv: 가로, 길이 [m])
allb = np.vstack([p for p, _ in BOARD])
g = S['Boardwalk'] = Part()
for k, (p, w) in enumerate(BOARD):
    others = np.vstack([resample(q, .7) for j, (q, _) in enumerate(BOARD) if j != k]+[resample(BR, .7)]); deck(g, p, w, gap=lambda E: np.array([np.min(np.hypot(others[:, 0]-x, others[:, 1]-y)) < 1.75 for x, y, _ in E]))
SPOT = [(144, 903, 0), (231, 722, .1), (359, 726, 0), (54, 812, 0), (241, 768, 0)]      # 쉼터: 넓은 상판과 긴 의자
for x, y, a in SPOT:
    z = float(lift(np.array([(x, y)]*3, float))[1, 2]); q = np.array([(-3.4, -3.4), (3.4, -3.4), (3.4, 3.4), (-3.4, 3.4)]); S['Planks'].add(np.c_[q+[x, y], np.full(4, z+.015)], [(0, 1, 2, 3)], WOODL, q); g.box((x, y, z-.08), (6.8, 6.8, .16), WOODD)
    for s in (-1, 1): g.box((x+s*1.2, y, z+.42), (.45, 2.4, .07), WOODC); g.box((x+s*1.2, y-.9, z+.2), (.38, .12, .4), WOODD); g.box((x+s*1.2, y+.9, z+.2), (.38, .12, .4), WOODD)
g = S['Trail'] = Part()
for k, p in enumerate(TRAIL[:8]): deck(g, p, 1.9, WOODL if k in (4, 5, 2) else (.24, .185, .125), rail=k in (2, 4, 5), legs=k in (4, 5), h=1.0, hi=True)
# 무진교: 나무 상판의 둥근 다리. 강판 들보와 콘크리트 교각 (모양과 치수는 추정)
g = S['MujinBridge'] = Part(); deck(g, BR, 4.2, rail=True, post=2.0, h=1.05, legs=False, hi=True); n = side_(BR)
for s in (-1.45, 0, 1.45): a = np.c_[BR[:, :2]+n*(s-.14), BR[:, 2]-.14]; b = np.c_[BR[:, :2]+n*(s+.14), BR[:, 2]-.14]; dn = np.array([0, 0, -.72]); g.strip(a+dn, a, WOODD); g.strip(b, b+dn, WOODD); g.strip(b+dn, a+dn, WOODD)
for i in range(6, len(BR)-4, 8):
    x, y, z = BR[i]; a = atan2(n[i][1], n[i][0]); b = float(ground(x, y))
    if z-b < 1.6: continue
    g.box((x, y, z-1.05), (4.0, .9, .45), CONC, a)
    for s in (-1.2, 1.2): g.tube([(x+n[i][0]*s, y+n[i][1]*s, b-1.5), (x+n[i][0]*s, y+n[i][1]*s, z-1.2)], .38, CONC, 12)
# 용산전망대(2025년 새로 지음): 둥근 상판 두 층, 기둥, 난간, 뒤쪽 계단
g = S['Observatory'] = Part(); arc = resample(smooth(OBS, 2), 1.2); nn = side_(arc); nn *= np.sign((nn@FACE).mean()); W = 7.2; back = np.c_[arc-nn*W]
g.poly([(x, y, PZ+.06) for x, y in [*(arc+nn*5.5), *back[::-1]]], (.150, .118, .080))
for z in (PZ+2.7, PZ+5.6):
    m = len(arc); L = np.r_[0, np.cumsum(np.hypot(*np.diff(arc, axis=0).T))]; A, B = np.c_[arc, np.full(m, z)], np.c_[back, np.full(m, z)]; w_ = np.sign(np.cross(arc[1]-arc[0], back[0]-arc[0])); q = (B, A) if w_ > 0 else (A, B); S['Planks'].strip(*q, (.15, .075, .045), np.vstack([np.c_[np.zeros(m), L], np.c_[np.full(m, W), L]])); dn = np.array([0, 0, -.42]); g.strip(q[1]+dn, q[0]+dn, WOODD); g.strip(A, A+dn, WOODC); g.strip(A+dn*1.0+[0, 0, 0], A, WOODC); g.strip(B+dn, B, WOODC); g.strip(B, B+dn, WOODC)
    ring = np.vstack([arc-nn*.12, (back+nn*.12)[::-1], (arc-nn*.12)[:1]]); ring = resample(ring, 1.5)
    for (x0, y0), (x1, y1) in zip(ring[:-1], ring[1:]):
        if z < PZ+4 and np.hypot(x0-back[m//2][0], y0-back[m//2][1]) < 2: continue
        a = atan2(y1-y0, x1-x0); l = hypot(x1-x0, y1-y0); mid = np.array([(x0+x1)/2, (y0+y1)/2]); g.box((x0, y0, z+.55), (.09, .09, 1.1), WOODD); g.box((*mid, z+1.12), (l+.05, .11, .06), WOODC); g.box((*mid, z+.16), (l, .05, .05), WOODC)
        for k in range(1, 10): u = k/10; g.box((x0+(x1-x0)*u, y0+(y1-y0)*u, z+.62), (.028, .028, .95), WOODC, a, skip=(0, 1))
for i in range(1, m-1, 3):
    for d in (.35, 3.4, 6.7): x, y = arc[i]-nn[i]*d; g.tube([(x, y, PZ), (x, y, PZ+5.3)], .15, WOODD, 10); g.tube([(x, y, PZ), (x, y, PZ+.35)], .24, CONC, 10)
c = arc[m//2]-nn[m//2]*4.6; a = atan2(nn[m//2][1], nn[m//2][0]); t_ = np.array([-nn[m//2][1], nn[m//2][0]])
for f in range(2):
    for k in range(15): q = c+t_*(k-7)*.27*(1 if f else -1)+nn[m//2]*(.8 if f else -.8); g.box((*q, PZ+(k+.5)*(2.7/15)+f*2.85), (1.3, .30, .06), WOODC, a)
for s in (-1, 1):
    for d in (-1, 1): q = c+t_*s*2.4+nn[m//2]*d*1.6; g.box((*q, PZ+6.9), (.12, .12, 2.6), DARK, a)
g.box((*c, PZ+8.25), (3.6, 5.2, .12), DARK, a)
for k in (3, m//2-4, m-4): q = arc[k]-nn[k]*.55; g.tube([(*q, PZ+2.7), (*q, PZ+3.8)], .05, STEEL, 8); g.box((*q, PZ+3.95), (.42, .2, .26), (.32, .35, .36), atan2(nn[k][1], nn[k][0]))      # 망원경
g.ball((*(arc[m//2]+nn[m//2]*7), PZ-.1), (2.6, 1.7, .9), (.24, .22, .20))
# 순천만천문대와 자연생태관: 사진의 모양(둥근 유리벽, 나무 띠 두 줄, 은빛 돔)을 본떴다. 층 높이는 추정
g = S['Visitor'] = Part(); cx, cy, z = -338, 1195, 3.4; ci = lambda r, h, n=40: np.c_[cx+r*np.cos(np.arange(n+1)/n*2*pi), cy+r*np.sin(np.arange(n+1)/n*2*pi), np.full(n+1, z+h)]
cyl = lambda r0, h0, r1, h1, col: g.strip(ci(r0, h0), ci(r1, h1), col); disc = lambda r, h, col: g.poly(ci(r, h)[:-1], col)
cyl(9, 0, 9, 7.6, GLASS); cyl(9.6, 7.6, 9.6, 9.0, (.40, .29, .13)); disc(9.6, 9, WHITE); cyl(9.0, 9, 9.0, 11.4, GLASS); cyl(9.6, 11.4, 9.6, 13.2, (.40, .29, .13)); disc(9.6, 13.2, WHITE); cyl(4.6, 13.2, 4.6, 16.4, (.48, .40, .32)); g.ball((cx, cy, z+16.4), 4.2, (.55, .57, .60), 24, 14)
for k in range(24): q = k/24*2*pi; g.box((cx+9.08*cos(q), cy+9.08*sin(q), z+5.7), (.16, .22, 11.4), WHITE, q)
hs = [p for p in lines('house') if len(p) > 20 and abs(p[0][1]-1176) < 40][0]; hz = 9.5; p = hs[:-1] if np.allclose(hs[0], hs[-1]) else hs; ar = np.sum(p[:, 0]*np.roll(p[:, 1], -1)-p[:, 1]*np.roll(p[:, 0], -1)); p = p if ar > 0 else p[::-1]; q = np.vstack([p, p[:1]]); g.strip(np.c_[q, np.full(len(q), 3.2)], np.c_[q, np.full(len(q), 3.4+hz)], WHITE); g.poly(np.c_[p, np.full(len(p), 3.4+hz)], (.34, .33, .31))
for a, b in zip(q[:-1], q[1:]):
    l = hypot(*(b-a))
    if l > 5: [g.box((*(a+(b-a)*(k+.5)/int(l//3.2)), 3.4+h_), (l/int(l//3.2)-.7, .16, 1.7), GLASS, atan2(*(b-a)[::-1])) for k in range(int(l//3.2)) for h_ in (2.2, 5.8)]
# 대대선착장: 탐조선이 드나드는 부두(무진교 아래쪽 서쪽 둑). 자리는 추정
g = S['Pier'] = Part(); PIER = (-71., 905.); g.box((-86, 905, 3.6), (16, 3.2, .25), WOODL, .05); g.box((-71, 904.5, 1.05), (7, 24, .55), (.24, .22, .19), .10); g.box((-79, 905, 2.4), (10, 1.8, .14), STEEL, .05, .27); g.box((-101, 912, 2.6), (8.4, 5.4, 3.4), CONC, .1); g.box((-101, 912, 5.6), (9, 6, 2.9), WHITE, .1); g.box((-101, 912, 7.2), (10, 7, .3), (.10, .20, .30), .1)
# 마을의 집, 비닐집, 갈대밭 화장실
def gable(g, x, y, z, L, W_, h, a, wall, roof):
    e = .5; P = np.array([(-L/2, -W_/2, 0), (L/2, -W_/2, 0), (L/2, W_/2, 0), (-L/2, W_/2, 0), (-L/2, -W_/2, h), (L/2, -W_/2, h), (L/2, W_/2, h), (-L/2, W_/2, h), (-L/2, 0, h+W_*.24), (L/2, 0, h+W_*.24), (-L/2-e, -W_/2-e, h-.2), (L/2+e, -W_/2-e, h-.2), (L/2+e, 0, h+W_*.24+.08), (-L/2-e, 0, h+W_*.24+.08), (L/2+e, W_/2+e, h-.2), (-L/2-e, W_/2+e, h-.2)]); M = rot(a); Q = P@M.T+[x, y, z]
    g.add(Q[[0, 1, 5, 4, 2, 3, 7, 6]], [(0, 1, 2, 3), (4, 5, 6, 7)], wall); g.add(Q[[1, 2, 6, 9, 5, 3, 0, 4, 8, 7]], [(0, 1, 2, 3, 4), (5, 6, 7, 8, 9)], wall); g.add(Q[[10, 11, 12, 13, 13, 12, 14, 15]], [(0, 1, 2, 3), (4, 5, 6, 7)], roof)
g = S['Houses'] = Part(); kind, road, wetm, bund = Z['kind'], Z['road'], Z['wet'], Z['bund']; HOUSE = []; roofs = [(.035, .10, .26), (.30, .085, .03), (.14, .14, .145), (.05, .055, .06), (.07, .16, .12), (.24, .20, .15)]
occ = np.zeros((420, 420), bool)
for p in lines('minor'):
    p = resample(p, 13)
    if len(p) < 3: continue
    n = side_(p)
    for (x, y), (nx, ny) in zip(p, n):
        for s in (-1, 1):
            if R.rand() < .42: continue
            d = R.uniform(9, 14); hx, hy = x+nx*d*s, y+ny*d*s
            if not(X0+30 < hx < X0+N*HN-30 and Y0+30 < hy < Y0+N*HN-30): continue
            c = (int((hy-Y0)/11.2), int((hx-X0)/11.2)); smp = [(hx, hy), (hx+5, hy), (hx-5, hy), (hx, hy+5), (hx, hy-5)]
            if occ[c] or any(near(kind, *q) > 0 or near(WOOD, *q) > 60 or near(wetm, *q) > 0 or near(road, *q) < 62 for q in smp): continue
            occ[c[0]-0:c[0]+1, c[1]:c[1]+1] = True; gz = [float(ground(*q)) for q in smp]
            if max(gz)-min(gz) > 4 or max(gz) > 60 or hypot(hx+338, hy-1195) < 70: continue
            HOUSE.append((hx, hy)); L_, w_ = R.uniform(9, 14), R.uniform(6.5, 9); gable(g, hx, hy, min(gz)-.4, L_, w_, R.uniform(3.2, 4.4)+(max(gz)-min(gz)), atan2(ny, nx)+pi/2+R.uniform(-.1, .1), np.array((.52, .50, .46))*R.uniform(.7, 1.1), roofs[R.choice(6, p=[.26, .2, .24, .12, .08, .1])])
for p in lines('house'):
    if len(p) < 24 and abs(p[0][0]) < 2800 and -3000 < p[0][1] < 1450 and not(560 < p[0][0] < 600 and -240 < p[0][1] < -190): q = p[:-1]; c = q.mean(0); e = q[1]-q[0]; a = atan2(e[1], e[0]); r = (q-c)@np.array([[cos(a), -sin(a)], [sin(a), cos(a)]]); L_, w_ = np.ptp(r, axis=0); gable(g, *c, float(ground(*c))-.2, max(L_-1, 3), max(w_-1, 3), 4, a, (.50, .48, .44), roofs[R.randint(6)])
log('집', len(HOUSE)); g = S['Greenhouses'] = Part()
for x, y, a, w_, l in Z['vinyl']:
    a = float(a)
    if w_ > l: w_, l, a = l, w_, a+pi/2
    k = max(1, int((w_-3)//7.5)); L_ = l-7
    if L_ < 12: continue
    for i in range(k):
        o = (i-(k-1)/2)*7.5; t = np.linspace(0, pi, 7); pr = np.c_[o+3.2*np.cos(t), 2.9*np.sin(t)**.8]; E = [np.c_[pr[:, 0], np.full(7, s*L_/2), pr[:, 1]]@rot(a).T+[x, y, float(ground(x, y))] for s in (-1, 1)]; g.strip(E[1], E[0], (.62, .66, .68)); g.poly(E[0], (.50, .54, .56)); g.poly(E[1][::-1], (.50, .54, .56))
# 탐조선: 지붕만 있는 낮고 긴 배
g = S['Boat'] = Part(); st = np.linspace(-1, 1, 15); hw = 1.75*np.clip(1-np.maximum(0, (st-.35)/.65)**2.2*.93, .05, 1); hx = st*6.6
for (z0, k0, c0), (z1, k1, c1) in zip([(-.45, .55, 0), (.10, .92, 0), (.62, 1., 0)], [(.10, .92, (.05, .16, .30)), (.62, 1., WHITE), (.95, 1.02, WHITE)]):
    r0, r1 = z0+.5*np.maximum(0, st)**3*(z0 > 0), z1+.5*np.maximum(0, st)**3*(z1 > 0)
    for s in (1, -1): A, B = np.c_[hx, hw*k0*s, r0], np.c_[hx, hw*k1*s, r1]; g.strip(*((B, A) if s > 0 else (A, B)), c1)
    g.add([(-6.6, -hw[0]*k0, r0[0]), (-6.6, hw[0]*k0, r0[0]), (-6.6, hw[0]*k1, r1[0]), (-6.6, -hw[0]*k1, r1[0])], [(0, 3, 2, 1)], c1)
g.strip(np.c_[hx, -hw*.98, np.full(15, .55)], np.c_[hx, hw*.98, np.full(15, .55)], (.30, .24, .17))
for x in np.linspace(-5.4, 2.8, 5):
    for s in (-1, 1): g.tube([(x, s*1.55, .6), (x, s*1.55, 2.55)], .035, WHITE, 6)
g.box((-1.3, 0, 2.62), (9.4, 3.7, .12), WHITE); g.box((-1.3, 0, 2.55), (9.5, 3.8, .10), (.05, .16, .30)); g.box((3.0, 0, 1.45), (.9, 1.5, 1.1), WHITE); g.box((3.46, 0, 2.0), (.06, 1.7, .9), GLASS)
for x in np.linspace(-4.6, 1.6, 6): [g.box((x, s*.85, .88), (.42, 1.05, .08), (.42, .20, .07)) for s in (-1, 1)]
BOW = [(3.7, 1.42), (4.6, 1.12), (5.5, .66), (6.15, 0)]
for s in (-1, 1): [g.tube([(x, y*s, .55), (x, y*s, 1.32)], .016, STEEL, 6) for x, y in BOW[:3]]; [g.tube([(x, y*s, h) for x, y in BOW], .022, STEEL, 6) for h in (1.32,)]
g.box((-6.75, 0, .35), (.45, .6, 1.0), DARK)

# ── 4. 살아 있는 것의 원형. 머리는 +x쪽
GR, GD, NECK = (.190, .176, .160), (.075, .070, .066), (.74, .73, .70)
def crane(g, fly, feed=False):      # 흑두루미: 잿빛 몸, 흰 목, 붉은 정수리. 키 약 1m, 편 날개 약 1.8m
    b = .72 if not fly else 0; g.ball((0, 0, b), (.33, .135, .15), GR, 10, 7, lambda V: V*np.c_[np.ones(len(V)), 1-.35*np.maximum(0, -V[:, :1]/.33), 1-.3*np.maximum(0, -V[:, :1]/.33)]); g.ball((-.30, 0, b-.05), (.20, .09, .10), GD, 8, 5)
    if fly: g.tube([(.26, 0, .02), (.52, 0, .05), (.80, 0, .05), (.86, 0, .055)], [.065, .035, .036, .03], [GR, NECK, NECK, NECK], 7); g.tube([(.84, 0, .055), (.90, 0, .055)], [.044, .03], (.30, .03, .02), 7); g.tube([(.90, 0, .05), (1.05, 0, .035)], [.016, .004], (.25, .22, .14), 5); [g.tube([(-.25, s*.05, -.04), (-.85, s*.05, -.05), (-1.0, s*.05, -.06)], [.014, .011, .008], DARK, 5) for s in (-1, 1)]
    else:
        k = .84; T = lambda L: [(x*k, y*k, z*k) for x, y, z in L]      # 몸통은 달걀꼴, 꼬리 쪽으로 늘어진 셋째날개깃, 무릎이 있는 다리
        g.tube(T([(-.37, 0, .72), (-.28, 0, .745), (-.16, 0, .77), (-.02, 0, .785), (.12, 0, .79), (.22, 0, .80), (.29, 0, .82)]), [.012, .055, .095, .118, .112, .086, .056], [GD, GR, GR, GR, GR, GR, GR], 14)
        g.tube(T([(.02, 0, .865), (-.16, 0, .855), (-.31, 0, .78), (-.41, 0, .66), (-.46, 0, .54)]), [.02, .062, .072, .046, .006], [GR, GR, GD, GD, GD], 10)
        N = [(.27, 0, .815), (.35, 0, .80), (.42, 0, .70), (.46, 0, .54), (.50, 0, .36), (.525, 0, .22)] if feed else [(.27, 0, .815), (.335, 0, .88), (.355, 0, .97), (.345, 0, 1.06), (.355, 0, 1.15), (.395, 0, 1.215)]
        g.tube(T(N), [.062, .046, .036, .031, .029, .031], [GR, (.30, .30, .30), NECK, NECK, NECK, NECK], 10)
        hx, hz, dx, dz = (.535, .175, .10, -.99) if feed else (.425, 1.225, .98, -.17); g.ball((hx*k, 0, hz*k), (.036, .032, .046) if feed else (.050, .032, .034), NECK, 10, 7); g.ball(((hx+(.026 if feed else .022))*k, 0, (hz+(.0 if feed else .028))*k), (.018, .024, .026) if feed else (.030, .023, .016), (.30, .03, .02), 8, 5)
        g.tube(T([(hx+dx*.035, 0, hz+dz*.035), (hx+dx*.10, 0, hz+dz*.10), (hx+dx*.165, 0, hz+dz*.165)]), [.013, .008, .002], [(.20, .19, .13), (.28, .26, .17), (.30, .28, .20)], 7)
        for s in (-1, 1): o = s*.05; g.tube(T([(.03+o*.6, s*.055, .72), (.01+o, s*.058, .58), (-.01+o, s*.058, .52)]), [.046, .024, .012], [GR, GD, DARK], 8); g.tube(T([(-.01+o, s*.058, .54), (-.045+o, s*.058, .335), (-.04+o, s*.058, .31), (.0+o, s*.058, .015)]), [.0105, .0125, .0125, .008], DARK, 7); [g.tube(T([(.0+o, s*.058, .02), (.0+o+.085*cos(a), s*.058+.085*sin(a), .006)]), [.007, .003], DARK, 5) for a in (-.45, 0, .45, 3.1)]
g = S['CraneStand'] = Part(); crane(g, False); g = S['CraneFeed'] = Part(); crane(g, False, True); g = S['CraneFly'] = Part(); crane(g, True)
g = S['CraneWing'] = Part(); ys = np.array([0, .14, .30, .48, .66, .80, .92]); le = np.array([.13, .17, .17, .10, .02, -.06, -.16]); te = np.array([-.20, -.24, -.24, -.22, -.24, -.24, -.20]); top = np.c_[le, ys, np.zeros(7)]; bot = np.c_[te, ys, np.zeros(7)]; mid = (top+bot)/2+[0, 0, .012]; ca = np.array([GR]*3+[GD]*4)      # 왼쪽 날개(+y). 화면에서 뒤집어 오른쪽도 만든다
g.strip(mid, top, np.vstack([ca, ca])); g.strip(bot, mid, np.vstack([np.array([GD]*7), ca])); g.strip(top, mid, np.vstack([ca, ca])); g.strip(mid, bot, np.vstack([ca, np.array([GD]*7)]))
g = S['Egret'] = Part(); w = (.80, .80, .78); g.ball((0, 0, .50), (.24, .09, .10), w, 9, 6); g.tube([(.18, 0, .54), (.27, 0, .64), (.22, 0, .76), (.29, 0, .86)], [.05, .025, .022, .024], w, 6); g.ball((.31, 0, .87), (.05, .028, .028), w, 6, 4); g.tube([(.35, 0, .865), (.47, 0, .85)], [.010, .003], (.05, .05, .04), 5); [g.tube([(.0, s*.04, .42), (.0, s*.04, 0)], .009, DARK, 5) for s in (-1, 1)]
g = S['Duck'] = Part(); g.ball((0, 0, .06), (.24, .11, .10), (.20, .15, .10), 9, 6); g.tube([(.15, 0, .10), (.19, 0, .20)], [.05, .04], (.10, .05, .025), 6); g.ball((.21, 0, .23), (.06, .045, .045), (.12, .055, .025), 7, 5); g.box((.29, 0, .22), (.07, .04, .018), (.10, .11, .12)); g.ball((-.23, 0, .10), (.08, .05, .035), DARK, 6, 4)
g = S['Goby'] = Part(); x = np.array([.085, .075, .045, 0, -.04, -.075, -.092]); mud, spot = (.115, .100, .075), (.10, .20, .24); g.tube(np.c_[x, 0*x, np.array([.018, .021, .020, .016, .013, .012, .012])], [.006, .015, .0165, .014, .010, .006, .003], mud, 10)      # 짱뚱어: 튀어나온 눈, 큰 등지느러미, 푸른 점
[g.ball((.070, s*.008, .038), .0062, (.07, .06, .045), 8, 6) for s in (-1, 1)]; [g.ball((.0735, s*.0095, .0395), .003, (.02, .02, .02), 6, 4) for s in (-1, 1)]
def fin(base, tip, rows=4, thick=.0007, dark=(.045, .048, .046), web=(.085, .090, .080), dot=(.10, .26, .32), bend=.0035):
    """부챗살 지느러미: 살과 살 사이의 막은 끝이 오목하고, 두께와 휨이 있다"""
    B, T = np.array(base, float), np.array(tip, float); n = len(B); cols = 2*n-1; V, C = [], []
    for j in range(rows+1):
        u = j/rows
        for i in range(cols):
            a, f = i//2, (i % 2)*.5; b = min(a+1, n-1); q0 = B[a]*(1-f)+B[b]*f; q1 = T[a]*(1-f)+T[b]*f; w = u*(1. if i % 2 == 0 else .84); p = q0*(1-w)+q1*w; p[1] += bend*sin(u*1.8+i*.35)*u; V.append(p); C.append(dot if (i % 2 and j in (1, 3)) else dark if i % 2 == 0 else np.array(web)*(1-.25*u))
    V, C = np.array(V), np.array(C); F = [(j*cols+i, j*cols+i+1, (j+1)*cols+i+1, (j+1)*cols+i) for j in range(rows) for i in range(cols-1)]; o = np.array([0, thick, 0]); g.add(V+o, F, C); g.add(V-o, [f[::-1] for f in F], C); [g.tube([B[i], V[(rows//2)*cols+2*i], T[i]], [.0011, .0008, .0004], dark, 5) for i in range(n)]
fin([(.046, 0, .034), (.040, 0, .035), (.033, 0, .035), (.026, 0, .034), (.019, 0, .032)], [(.053, 0, .066), (.041, 0, .074), (.028, 0, .071), (.015, 0, .062), (.006, 0, .048)]); fin([(.010-.0085*i, 0, .031-.0014*i) for i in range(9)], [(.006-.0098*i, 0, .050-.0020*i-.0010*(i % 2)) for i in range(9)], 3)
fin([(-.088, 0, .0165-.0015*i) for i in range(6)], [(-.108-.011*sin(i/5*pi), 0, .027-.0050*i) for i in range(6)], 3, web=(.075, .070, .055))
for s in (-1, 1): g.tube([(.047, s*.012, .013), (.044, s*.024, .009), (.043, s*.029, .006)], [.005, .0042, .003], mud, 7); a = [(-.9+.36*i) for i in range(6)]; fin([(.043, s*.028, .006)]*6, [(.043+.017*sin(t), s*(.028+.017*cos(t)), .002) for t in a], 2, thick=.0004, web=(.10, .085, .060), dot=(.10, .085, .060), bend=0)
for k in range(26): t = k/25; s = (-1)**k; g.ball((.058-.13*t, s*(.0150-.0085*t), .021+.0045*sin(k*2.1)), .0011+.0005*(k % 3 == 0), spot, 5, 4)
g = S['Crab'] = Part(); sh = (.115, .055, .050); g.ball((0, 0, .020), (.0165, .0235, .0105), sh, 16, 9, lambda V: V*np.c_[np.ones(len(V)), 1+.18*V[:, :1]/.016, np.ones(len(V))])       # 게: 옆으로 걷는다. 앞(+x)에 눈자루와 집게
for s in (-1, 1):
    g.tube([(.012, s*.007, .027), (.014, s*.008, .038)], .0013, sh, 5); g.ball((.014, s*.008, .039), .0022, DARK, 6, 4); g.tube([(.010, s*.019, .018), (.024, s*.028, .016), (.032, s*.022, .015)], [.004, .0045, .006], (.42, .20, .08), 7); g.ball((.039, s*.017, .015), (.010, .006, .0065), (.50, .27, .12), 8, 5); g.tube([(.043, s*.013, .017), (.054, s*.009, .015)], [.003, .001], (.55, .33, .18), 5); g.tube([(.043, s*.019, .013), (.054, s*.012, .013)], [.0025, .001], (.55, .33, .18), 5)
    for k, a in enumerate((.62, .15, -.32, -.80)): d = np.array([sin(a), s*cos(a), 0]); q = np.array([.009-.006*k, s*.0175, .0165]); r_ = (.92, 1.06, 1.0, .80)[k]; g.tube([q, q+d*.012*r_+[0, 0, .0065], q+d*.0235*r_+[0, 0, -.0025], q+d*.030*r_+[0, 0, -.0165]], [.0030, .0034, .0022, .0007], (.17, .095, .070), 6)
g = S['Person'] = Part(); sk = (.42, .27, .18); g.tube([(0, 0, .82), (0, 0, 1.0), (0, 0, 1.25), (0, 0, 1.40), (0, 0, 1.44)], [.155, .15, .175, .16, .07], (1, 1, 1), 10); g.ball((.01, 0, 1.58), (.10, .085, .125), sk, 10, 7); g.ball((-.015, 0, 1.615), (.108, .095, .115), (.03, .025, .02), 10, 6)
for s in (-1, 1): g.tube([(0, s*.085, .84), (.01, s*.09, .45), (-.01, s*.09, .07)], [.085, .065, .05], (.06, .07, .10), 8); g.box((.03, s*.09, .035), (.24, .09, .07), (.05, .045, .04)); g.tube([(0, s*.185, 1.36), (.02, s*.225, 1.10), (.10, s*.21, .90)], [.055, .045, .035], (.92, .92, .92), 7); g.ball((.115, s*.21, .87), .04, sk, 6, 4)
log('부품', {k: len(v.F) for k, v in S.items()})

# ── 5. 화면(web/)이 읽는 자료
def pack(path):
    blobs, head, off = [], {}, 0
    def put(n, a):
        nonlocal off; a = np.ascontiguousarray(a); b = a.tobytes(); b += b'\0'*(-len(b) % 4); head[n] = [a.dtype.str[1:], off, a.size]; blobs.append(b); off += len(b)
    def hgt(n, a, k):       # 높이: 이웃과의 차이로 바꾸면 잘 줄어든다. 아래위 바이트를 나눠 담는다
        q = np.round(a*k).astype(np.int32); d = np.diff(q, axis=1, prepend=0); d[:, 0] = np.diff(q[:, 0], prepend=0); d = (d & 65535).astype(np.uint16); put(n+'.l', (d & 255).astype(np.uint8)); put(n+'.u', (d >> 8).astype(np.uint8)); head[n] = dict(n=a.shape[0], k=k)
    hgt('near', H, 50); hgt('mid', Z['mid']/5., 5); hgt('far', Z['far']/5., 5)
    for k in ('near', 'mid', 'far'): head[k+'_grid'] = [float(v) for v in Z[k+'_grid']]
    def d8(n, a): put(n, np.diff(a.astype(np.int16), axis=1, prepend=0).astype(np.uint8))
    for k in ('reed', 'dens', 'sua', 'road', 'bund', 'kind', 'hue'): d8(k, Z[k])
    d8('wood', WOOD[1::2, 1::2]); d8('wet', Z['wet'][1::2, 1::2]); d8('mid_wood', Z['mid_wood'])
    way = lambda n, L: (put(n+'.p', np.vstack(L).astype(np.float32)), put(n+'.n', np.array([len(p) for p in L], np.int32)))
    way('board', [p for p, _ in BOARD]); way('bridge', [BR]); way('trail', TRAIL[:8]); r = [p for p in lines('river')]; way('river', [np.c_[smooth(p[(np.abs(p[:, 0]) < 2500) & (p[:, 1] < 2600)], 2), np.zeros(len(smooth(p[(np.abs(p[:, 0]) < 2500) & (p[:, 1] < 2600)], 2)))] for p in r[1:]])
    put('house', np.array([(x, y, float(ground(x, y))) for x, y in HOUSE], np.float32)); head['obs'] = [*[float(v) for v in arc[len(arc)//2]-nn[len(arc)//2]*.9], PZ+5.6]; head['spots'] = [[x, y] for x, y, _ in SPOT]
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); raw = np.uint32(len(h)).tobytes()+h+b''.join(blobs); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); log('화면 자료', len(raw)//1024, 'KB ->', os.path.getsize(path)//1024, 'KB')
os.makedirs(HERE+'/web/src', exist_ok=True); pack(HERE+'/web/src/scene.bin.gz')
if os.environ.get('WEB'): sys.exit()

# ── 6. 블렌더에 올리기
import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; COL = {}
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); COL[n] = c; return c
LANDC, BUILT, LIFE, PLANT, AROUND = coll('Land'), coll('Built'), coll('Life'), coll('Plants'), coll('Around')
def mat(n, rough=.9, color=None, metal=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if color is None: a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*color, 1)
    return m
PAINT, EARTH, LEAF = mat('Paint', .75), mat('Earth', .95), mat('Leaf', .9)
def mesh(n, V, F, m, C=None, U=None, to=None, smooth_=False):
    me = bpy.data.meshes.new(n); ln = np.array([len(f) for f in F], np.int32) if not isinstance(F, np.ndarray) else np.full(len(F), F.shape[1], np.int32); li = np.concatenate([np.asarray(f, np.int32) for f in F]) if not isinstance(F, np.ndarray) else F.ravel().astype(np.int32)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', np.asarray(V, np.float32).ravel()); me.loops.add(len(li)); me.loops.foreach_set('vertex_index', li); me.polygons.add(len(ln)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(ln)[:-1]].astype(np.int32)); me.polygons.foreach_set('loop_total', ln); me.polygons.foreach_set('use_smooth', np.full(len(ln), smooth_)); me.update(calc_edges=True); me.materials.append(m)
    if C is not None: a = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); c = np.c_[np.asarray(C, np.float32), np.ones(len(V), np.float32)]; a.data.foreach_set('color', c.ravel()); me.color_attributes.active_color = a
    if U is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(U, np.float32)[li].ravel())
    if to is not None: o = bpy.data.objects.new(n, me); to.objects.link(o); return o
    return me
smoothed = {'Boat': 0, 'CraneStand': 1, 'CraneFeed': 1, 'CraneFly': 1, 'CraneWing': 1, 'Egret': 1, 'Duck': 1, 'Goby': 1, 'Crab': 1, 'Person': 1}; ME = {}
for k, g in S.items():
    V, C, U = np.vstack(g.V), np.vstack(g.C), np.vstack(g.U)
    if k == 'Planks': g.F = [f if np.cross(V[f[1]]-V[f[0]], V[f[2]]-V[f[0]])[2] > 0 else tuple(f[::-1]) for f in g.F]      # 상판은 모두 위를 본다
    ME[k] = mesh(k, V, g.F, PAINT, C, U if k == 'Planks' else None, None, bool(smoothed.get(k)))
def place(k, n, p, a=0., to=BUILT, s=1.): o = bpy.data.objects.new(n, ME[k]); o.location = p; o.rotation_euler = (0, 0, a); o.scale = (s,)*3; to.objects.link(o); return o
for k in ('Planks', 'Boardwalk', 'Trail', 'MujinBridge', 'Observatory', 'Visitor', 'Pier', 'Houses', 'Greenhouses'): place(k, k, (0, 0, 0))
# 물때는 평균 해수면(0m). 탐조선, 새, 사람을 제자리에 둔다
for i, (x, y, a) in enumerate([(330, -175, 1.35), (-420, -655, 3.05), (-68, 893, 1.47)]): place('Boat', f'Boat{i}', (x, y, .15), a, LIFE)
r = np.random.RandomState(4); n = 0
while n < 70:
    x, y = r.normal(-330, 95), r.normal(330, 60)
    if near(kind, x, y) > 0 and near(bund, x, y) > 12: place('CraneFeed' if n % 5 < 2 else 'CraneStand', f'Crane{n}', (x, y, float(ground(x, y))), r.rand()*6.28, LIFE, r.uniform(.92, 1.06)); n += 1
for i in range(15):
    s = 1 if i % 2 else -1; k = (i+1)//2; x, y, z = -150-k*3.2, 130+s*k*2.6, 46+r.uniform(-.5, .5); place('CraneFly', f'CraneFly{i}', (x, y, z), .2, LIFE)
    for w in (1, -1): o = place('CraneWing', f'CraneWing{i}{"LR"[w < 0]}', (x, y, z+.05), .2, LIFE); o.scale = (1, w, 1); o.rotation_euler = (w*.28*cos(i*1.7), 0, .2)
MUD = (-300., -250.); [place('Goby', f'Goby{i}', (x, y, float(ground(x, y))+.0), r.rand()*6.28, LIFE, r.uniform(.9, 1.2)) for i, (x, y) in enumerate(np.array(MUD)+r.uniform(-1.6, 1.6, (16, 2)))]; [place('Crab', f'Crab{i}', (x, y, float(ground(x, y))+.0), r.rand()*6.28, LIFE, r.uniform(.8, 1.2)) for i, (x, y) in enumerate(np.array(MUD)+r.uniform(-1.6, 1.6, (22, 2)))]
for i in range(9): x, y = r.uniform(-700, 100), r.uniform(-420, -250); place('Egret', f'Egret{i}', (x, y, float(ground(x, y))), r.rand()*6.28, LIFE)
for i in range(14): x, y = 395+r.normal(0, 9), 330+r.normal(0, 26); place('Duck', f'Duck{i}', (x, y, 0.), r.rand()*6.28, LIFE)
for i in range(46): p = BOARD[[0, 3][i % 2]][0]; k = r.randint(2, len(p)-2); s_ = side_(p)[k]*r.uniform(-.9, .9); d = p[k+1]-p[k]; o = place('Person', f'Person{i}', (p[k][0]+s_[0], p[k][1]+s_[1], p[k][2]), atan2(d[1], d[0])+(pi if r.rand() < .5 else 0), LIFE, r.uniform(.92, 1.06))
for i in range(12): a = r.randint(2, m-3); q = arc[a]-nn[a]*r.uniform(.9, 5); place('Person', f'Visitor{i}', (*q, PZ+(5.6 if r.rand() < .7 else 2.7)), atan2(FACE[1], FACE[0])+r.uniform(-.7, .7), LIFE, r.uniform(.92, 1.06))
log('올림')

# 땅: 4.5m 격자를 만든 뒤 면을 줄인다. 색은 갯벌, 칠면초, 논, 숲, 길
STEP = 3; hs_ = H[1::STEP, 1::STEP]; gx, gy = np.meshgrid(XS[1::STEP], YS[1::STEP]); q = lambda k: Z[k][1::STEP, 1::STEP].astype(np.float32); wd = WOOD[1::STEP, 1::STEP]/255.; wt = q('wet') > 0; kd, hu, su, rdm, bn = q('kind'), q('hue')/255, q('sua'), q('road'), q('bund'); sh = hs_.shape; rn = np.random.RandomState(8).rand(*sh); mixc = lambda a, b, t: a+(b-a)*np.asarray(t)[..., None]; c3 = lambda c: np.broadcast_to(np.array(c, float), (*sh, 3)).copy()
col = c3((.135, .130, .062)); col = mixc(col, c3((.045, .068, .024)), wd); ri = np.clip((kd-40)/180, 0, 1); pc = mixc(c3((.27, .20, .095)), c3((.36, .27, .055)), ri*.6+hu*.4); pc = mixc(pc, c3((.12, .17, .05)), (hu > .8)*.7); col = np.where((kd > 0)[..., None], pc*(.86+.28*hu[..., None]), col); col = np.where(((kd > 0) & (bn < 9))[..., None], (.13, .125, .06), col); col = np.where((rdm < 40)[..., None], (.27, .26, .24), col)
mudc = mixc(c3((.150, .135, .115)), c3((.075, .072, .066)), ss(.6, -1.2, hs_)); mudc = mixc(mudc, c3((.33, .045, .040)), ss(116, 140, su)*.92); col = np.where(wt[..., None], mudc, col)*(.93+.14*rn[..., None])
I = np.arange(gx.size).reshape(sh); F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4); o = mesh('Landform', np.c_[gx.ravel(), gy.ravel(), hs_.ravel()], F, EARTH, col.reshape(-1, 3), None, LANDC, True)
def thin(o, tris): md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris/sum(len(p.vertices)-2 for p in o.data.polygons)); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); old = o.data; nm = old.name; o.data = me; bpy.data.meshes.remove(old); me.name = nm; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); a = me.color_attributes; a.active_color = a['Col']
thin(o, 122000); E = N*HN/2; cx_, cy_ = X0+E, Y0+E; mesh('Water', [(cx_-E, cy_-E, 0), (cx_+E, cy_-E, 0), (cx_+E, cy_+E, 0), (cx_-E, cy_+E, 0)], [(0, 1, 2, 3)], mat('Water', .08, (.055, .085, .075)), None, None, LANDC); log('땅 면', len(o.data.polygons))
# 갈대밭: 물가에서 솟은 두께 2.3m의 덩어리. 윗면은 울퉁불퉁하게
ST = 3; rd_ = Z['reed'][1::ST, 1::ST] > 128; J_, I_ = np.nonzero(rd_); vid = np.full((rd_.shape[0]+1, rd_.shape[1]+1), -1); 
for dj in (0, 1):
    for di in (0, 1): vid[J_+dj, I_+di] = 0
vj, vi = np.nonzero(vid == 0); vid[vj, vi] = np.arange(len(vj)); s_ = ST*HN; vx, vy = X0+(vi+.0)*s_, Y0+(vj+.0)*s_; rr = np.random.RandomState(5); jx, jy = rr.uniform(-2, 2, len(vx)), rr.uniform(-2, 2, len(vx)); vx, vy = vx+jx, vy+jy; gz = ground(vx, vy); topz = gz+2.3+rr.uniform(-.28, .28, len(vx)); nv = len(vx); quad = np.stack([vid[J_, I_], vid[J_, I_+1], vid[J_+1, I_+1], vid[J_+1, I_]], 1); P_ = np.pad(rd_, 1); W_ = []
for dj, di, a, b in ((-1, 0, 0, 1), (0, 1, 1, 2), (1, 0, 2, 3), (0, -1, 3, 0)): e = ~P_[J_+1+dj, I_+1+di]; W_.append(np.stack([quad[e, a]+nv, quad[e, b]+nv, quad[e, b], quad[e, a]], 1))
rc = np.array((.31, .215, .100))*(.8+.4*rr.rand(nv))[:, None]; o = mesh('ReedBeds', np.vstack([np.c_[vx, vy, topz], np.c_[vx, vy, gz-.1]]), np.vstack([quad]+W_).astype(np.int32), LEAF, np.vstack([rc, rc*.38]), None, PLANT, True); thin(o, 60000); log('갈대밭 면', len(o.data.polygons))
# 탐방로 곁의 갈대 포기: 줄기, 잎, 이삭
def reed(seed):
    r = np.random.RandomState(seed); g = Part()
    for k in range(7):
        a, d = r.rand()*6.28, r.uniform(0, .38); x, y = d*cos(a), d*sin(a); h = r.uniform(1.9, 2.6); b = r.rand()*6.28; lx, ly = cos(b)*.22*h/2.4, sin(b)*.22*h/2.4; w = .012; q = [(x, y, 0), (x+lx*.3, y+ly*.3, h*.6), (x+lx, y+ly, h)]; n_ = np.array((-sin(b), cos(b), 0))*w
        for p0, p1 in zip(q[:-1], q[1:]): g.add([p0-n_, p0+n_, p1+n_, p1-n_], [(0, 1, 2, 3)], (.20, .165, .060))
        for j in range(4): z = h*(.28+.15*j); c = r.rand()*6.28; l = r.uniform(.35, .55); o_ = np.array((x+lx*.4, y+ly*.4, z)); d_ = np.array((cos(c), sin(c), 0)); s_ = np.array((-sin(c), cos(c), 0))*.017; g.add([o_-s_, o_+s_, o_+d_*l*.6+s_+[0, 0, l*.45], o_+d_*l*.6-s_+[0, 0, l*.45], o_+d_*l+[0, 0, l*.20]], [(0, 1, 2, 3), (3, 2, 4)], (.24, .185, .060))
        p = np.array(q[-1]); e = np.array((cos(b), sin(b), 0)); g.add([p-n_*2, p+n_*2, p+e*.10+n_*5+[0, 0, .16], p+e*.10-n_*5+[0, 0, .16], p+e*.27+[0, 0, .17]], [(0, 1, 2, 3), (3, 2, 4)], (.40, .30, .185))
    return g
CL = [reed(k) for k in range(4)]; g = Part(); r = np.random.RandomState(3); n = 0; ok = Z['reed']; line = np.vstack([p for p, _ in BOARD])
while n < 250:
    p = line[r.randint(len(line))]; a, d = r.rand()*6.28, r.uniform(2.1, 7); x, y = p[0]+d*cos(a), p[1]+d*sin(a)
    if near(ok, x, y) > 128 and np.min(np.hypot(line[:, 0]-x, line[:, 1]-y)) > 2.0: g.put(CL[n % 4], rot(r.rand()*6.28, r.uniform(.85, 1.15)), (x, y, float(ground(x, y)))); n += 1
mesh('ReedClumps', np.vstack(g.V), g.F, LEAF, np.vstack(g.C), None, PLANT, True)
# 소나무: 층층이 퍼진 가지 덩어리
def pine(seed, lo):
    r = np.random.RandomState(seed); g = Part(); k = 5 if lo else 9; h = 1.; g.tube([(0, 0, -.05), (.02, .01, .45), (0, 0, .9)], [.028, .02, .008], (.075, .045, .030), 4 if lo else 6, False)
    for t in range(3 if lo else 6): u = t/(2 if lo else 5); z = .38+.50*u; rad = (.30-.20*u)*r.uniform(.85, 1.15); a = np.arange(k)/k*6.28+r.rand(); V = np.r_[[(0, 0, z+.16)], np.c_[rad*np.cos(a)*r.uniform(.75, 1.2, k), rad*np.sin(a)*r.uniform(.75, 1.2, k), z+r.uniform(-.05, .03, k)], [(0, 0, z-.02)]]; c = np.array((.030, .058, .020))*(.75+.6*u); g.add(V, [(0, 1+i, 1+(i+1) % k) for i in range(k)]+[(k+1, 1+(i+1) % k, 1+i) for i in range(k)], np.vstack([[c*1.35], np.tile(c, (k, 1)), [c*.4]]))
    return g
PN = [pine(k, True) for k in range(4)]; g = Part(); r = np.random.RandomState(6); xx, yy = r.uniform(X0+20, X0+N*HN-20, 90000), r.uniform(Y0+20, Y0+N*HN-20, 90000); k = (near(WOOD, xx, yy) > 110) & (r.rand(90000) < np.where((xx > 380) & (xx < 1050) & (yy > -900) & (yy < 850), 1, .11)); xx, yy = xx[k], yy[k]; zz = ground(xx, yy)
for i, (x, y, z) in enumerate(zip(xx, yy, zz)): g.put(PN[i % 4], rot(r.rand()*6.28, r.uniform(8, 13)), (x, y, z))
mesh('Pines', np.vstack(g.V), g.F, LEAF, np.vstack(g.C), None, PLANT, True); log('소나무', len(xx))

# ── 7. 내보내기
MODEL = [o for c in (LANDC, BUILT, LIFE, PLANT) for o in c.objects]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in MODEL]
outward.fix(); bpy.ops.export_scene.gltf(filepath=HERE+'/suncheonman.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
# 맥의 바로 보기는 꼭짓점 색을 읽지 않는다. 색의 두 주성분을 UV로 삼아 64 x 64 색상표에서 찾게 한다 (seongsan.py와 같은 방법)
def palette(me):
    ca = me.color_attributes.active_color; c = np.empty(len(ca.data)*4, np.float32); ca.data.foreach_get('color', c); c = np.sqrt(c.reshape(-1, 4)[:, :3]); mu = c.mean(0); ax = np.linalg.svd((c-mu)[::max(1, len(c)//4000)], full_matrices=False)[2][:2]; ax = ax if len(ax) == 2 else np.eye(3)[:2]; w = (c-mu)@ax.T; lo, hi = w.min(0), w.max(0); uv = .5/64+(w-lo)/np.maximum(hi-lo, 1e-6)*63/64; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='st').data.foreach_set('uv', uv[li].astype(np.float32).ravel()); g = np.arange(64)/63; a, b = np.meshgrid(lo[0]+g*(hi[0]-lo[0]), lo[1]+g*(hi[1]-lo[1])); lin = np.clip(mu+a[..., None]*ax[0]+b[..., None]*ax[1], 0, 1)**2; srgb = np.where(lin < .0031308, lin*12.92, 1.055*lin**(1/2.4)-.055)
    nm = 'palette_'+me.name.lower().replace('.', '_'); im = bpy.data.images.new(nm, 64, 64); im.pixels.foreach_set(np.dstack([srgb, np.ones((64, 64))]).astype(np.float32).ravel()); im.update(); im.pack(); M = mat(nm, .85, (1, 1, 1)); nt = M.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = 'st'; nt.links.new(um.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); me.materials[0] = M
keep = {}; 
for o in MODEL:
    if o.data.name in keep or not o.data.color_attributes: continue
    keep[o.data.name] = o.data; c = o.data.copy(); c.name = o.data.name+'_u'; palette(c); keep[o.data.name] = (o.data, c)
back_ = [(o, o.data) for o in MODEL]
for o in MODEL:
    if o.data.name in keep: o.data = keep[o.data.name][1]
outward.fix(); bpy.ops.wm.usd_export(filepath=HERE+'/suncheonman.usdz', selected_objects_only=True, use_instancing=True, export_normals=False, export_animation=False, export_uvmaps=True, export_textures_mode='NEW')
for o, d in back_: o.data = d
for me in [x for x in bpy.data.meshes if not x.users]: bpy.data.meshes.remove(me)
for x in [x for x in bpy.data.materials if x.name.startswith('palette_')]: bpy.data.materials.remove(x)
for x in list(bpy.data.images): bpy.data.images.remove(x)
# 먼 산과 섬, 바다, 하늘, 해, 카메라는 .blend에만 넣는다
for n, k, st, c0 in (('MidLand', 'mid', 4, (.055, .080, .035)), ('FarLand', 'far', 2, (.075, .100, .060))):
    x0, y0, h, sz = Z[k+'_grid']; A = Z[k][::st, ::st]/5.; xs, ys = x0+(np.arange(0, int(sz), st)+.5)*h, y0+(np.arange(0, int(sz), st)+.5)*h; gx, gy = np.meshgrid(xs, ys); I = np.arange(gx.size).reshape(gx.shape); F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1); c = (A[:-1, :-1]+A[1:, 1:]) > -7.9; mx, my = (gx[:-1, :-1]+gx[1:, 1:])/2, (gy[:-1, :-1]+gy[1:, 1:])/2
    c &= ~((mx > X0+120) & (mx < X0+N*HN-120) & (my > Y0+120) & (my < Y0+N*HN-120)) if k == 'mid' else ~((np.abs(mx) < 17800) & (my > -23800) & (my < 11800)); F = F[c]; u, inv = np.unique(F, return_inverse=True); mesh(n, np.c_[gx.ravel(), gy.ravel(), A.ravel()-(.6 if k == 'mid' else 3)][u], inv.reshape(-1, 4), mat(n, 1, c0), None, None, AROUND, True)
a = np.arange(64)/64*2*pi; mesh('Sea', np.vstack([[[0, 0, -.05]], np.c_[60000*np.cos(a), 60000*np.sin(a), np.full(64, -.05)]]), [(0, i+1, (i+1) % 64+1) for i in range(64)], mat('Sea', .1, (.055, .085, .080)), None, None, AROUND)
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; tx = W.node_tree.nodes.new('ShaderNodeTexSky'); tx.sky_type = 'NISHITA'; tx.sun_disc = False; tx.sun_elevation = radians(24); tx.sun_rotation = radians(235); W.node_tree.links.new(tx.outputs[0], W.node_tree.nodes['Background'].inputs[0]); W.node_tree.nodes['Background'].inputs[1].default_value = .22
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.energy = 4; L_.color = (1, .90, .76); L_.angle = radians(.53); so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); v = Vector((cos(radians(24))*sin(radians(235)), cos(radians(24))*cos(radians(235)), sin(radians(24)))); so.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 90000; cam.data.clip_start = .5; cam.data.lens = 26; cam.location = (571, -218, PZ+7.4); cam.rotation_euler = (Vector((-300, -420, 0))-cam.location).to_track_quat('-Z', 'Y').to_euler(); SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.view_settings.view_transform = 'AgX'; SC.render.filepath = '//'
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'      # 내 컴퓨터의 경로를 파일에 남기지 않는다
bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=HERE+'/suncheonman.blend', compress=True)
log({f: os.path.getsize(f'{HERE}/suncheonman.{f}') for f in ('glb', 'usdz', 'blend')}, '삼각형', sum(len(p.vertices)-2 for o in MODEL for p in o.data.polygons))
