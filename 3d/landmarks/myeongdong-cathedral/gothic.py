"""고딕의 부재: 뾰족아치, 몰딩, 창과 창살, 돌림띠, 버팀벽, 볼트. 치수는 모두 미터.
좌표: x는 정문(0)에서 제단 쪽, y는 제단을 바라볼 때 왼쪽(동북동), z는 위. 앞마당이 높이 0, 성당 바닥이 FL."""
from math import acos, atan2, cos, hypot, pi, sin, sqrt
import numpy as np
from kit import Face, part, ROOT, stamp, tris
FL = .9                                    # 성당 바닥
X0, BAY, NB = 9.9, 5.25, 6                 # 신랑의 시작, 한 칸, 칸 수
XT0, XT1, XC = 41.4, 50.8, 55.9            # 교차부의 앞뒤, 제단부 다각형의 가운데
YI, YO = 4.25, 5.35                        # 신랑 벽의 안쪽 면과 바깥쪽 면
AI, AO = 11.05, 11.9                       # 측랑 바깥벽의 안쪽 면과 바깥쪽 면
GI, GO = 12.7, 13.6                        # 익랑 끝벽
AEAVE, NEAVE, RIDGE = 9.9, 17.5, 23.43     # 측랑 처마, 신랑 처마, 용마루
XAO = 67.65; AMB = XAO-XC                  # 제단 뒤 회랑의 끝, 가운데에서 바깥벽까지
SPR, VSP = 6.0, 13.3                       # 아케이드와 높은 볼트가 시작하는 높이
bayx = lambda k: X0+BAY*(k+.5)
def apath(c, w, z0, zs, h, d=0., n=9, drop=0.):
    """뾰족아치의 선. 오른쪽 밑에서 꼭대기를 지나 왼쪽 밑까지. w 너비, h 아치의 높이, d 바깥으로 벌어진 거리(같은 중심의 호), drop: 밑변도 함께 내릴 거리"""
    a = w/2; R = (a*a+h*h)/(2*a); k = R-a; r = R+d; th = atan2(sqrt(max(1e-9, r*r-k*k)), k); q = [(c-k+r*cos(th*i/n), zs+r*sin(th*i/n)) for i in range(n+1)]
    return [(c+a+d, z0-drop)]+q+[(2*c-x, z) for x, z in q[::-1][1:]]+[(c-a-d, z0-drop)]
def circ(c, z, r, n=24): return [(c+r*cos(2*pi*i/n), z+r*sin(2*pi*i/n)) for i in range(n)]
class L(Face):
    """재질을 돌려주는 함수 p를 받는 벽면. 같은 모양을 여러 곳에 둘 때(stamp) 쓴다. 바깥은 -y 쪽"""
    def __init__(s, p, o=(0, 0), a=0.): Face.__init__(s, None, o, a); s.p = p
    def pt(s, m, sm=False): return s.p(m, sm)
def lens(P): return np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(P), axis=0).T))]
def mould(f, paths, depth, m, sm=False, u0=0., closed=False, flip=None):
    """선들 paths[i] 사이를 잇는 띠. depth[i]: 바깥으로 나온 거리. 벽돌은 선을 따라 쌓인다(uv의 v가 선의 길이)"""
    if closed: paths = [list(p)+[p[0]] for p in paths]
    P = np.array([[f.P(a, z, d) for a, z in p] for p, d in zip(paths, depth)]); D = np.r_[0, np.cumsum([hypot(paths[i+1][0][0]-paths[i][0][0]+(0 if paths[i+1][0][0] != paths[i][0][0] else paths[i+1][0][1]-paths[i][0][1]), depth[i+1]-depth[i]) for i in range(len(paths)-1)])]; ln = lens(paths[len(paths)//2]); UV = np.array([[(u0+D[i], ln[j]) for j in range(len(ln))] for i in range(len(paths))])
    # 앞면: 바깥쪽이면서 구멍을 향하는 쪽
    c = np.mean([f.P(a, z, 0) for a, z in paths[-1]], 0); s = 0
    for i in range(len(P)-1): v = np.cross(P[i+1, 0]-P[i, 0], P[i, 1]-P[i, 0]); s += v@(f.n+.02*(c-P[i, 0])/(np.linalg.norm(c-P[i, 0])+1e-9))
    if abs(s) < 1e-7: s = sum(np.cross(P[i+1, 0]-P[i, 0], P[i, 1]-P[i, 0])@(c-P[i, 0]) for i in range(len(P)-1))
    f.pt(m, sm).grid(P, UV, flip=s < 0 if flip is None else flip); return f
def rolls(d0, x0, n, r, step, back):
    """안으로 물러나는 둥근 몰딩 n개의 단면 [(d, 깊이)]"""
    out = [(d0, x0)]
    for i in range(n): d, x = d0-step*i, x0-back*i; out += [(d-step*.5+r*cos(t), x-back*.5+r*sin(t)) for t in np.linspace(.35, pi*.5+.95, 5)]+[(d-step, x-back)]
    return out
def orders(f, a, prof, m, n=9, drop=0., sm=False, z0=None):
    """아치 a = (가운데, 너비, 밑, 아치 시작, 아치 높이)를 따라 단면 prof [(d, 깊이)]를 민다"""
    c, w, zb, zs, h = a; zb = zb if z0 is None else z0; return mould(f, [apath(c, w, zb, zs, h, d, n, drop and drop*d) for d, _ in prof], [x for _, x in prof], m, sm)
def label(f, a, d, w=.13, out=.10, m='BrickGray', low=.35):
    """아치 위의 눈썹 몰딩"""
    c, W, zb, zs, h = a; z = zs-low; orders(f, a, [(d+w, 0), (d+w, out*.7), (d+w*.72, out), (d+.02, out), (d, out*.45), (d, 0)], m, z0=z)
    for s in (1, -1):      # 끝을 막는 작은 받침
        x = c+s*(W/2+d+w/2); f.box(m, x-w/2-.02, x+w/2+.02, z-.10, z, 0, out+.02)
def teeth(f, a, d, m, w0=.16, w1=.27, depth=.012, bottom=True, n=14):
    """창 둘레에 들쭉날쭉 물린 벽돌"""
    c, w, zb, zs, h = a; P = apath(c, w, zb, zs, h, d, n); ln = lens(P); st = .144; k = int(round(ln[-1]/st)); T = np.linspace(0, ln[-1], k+1); q = np.array(P); nrm = apath(c, w, zb, zs, h, d+1, n); nrm = np.array(nrm)-q; nrm /= np.linalg.norm(nrm, axis=1)[:, None]
    at = lambda t: (np.array([np.interp(t, ln, q[:, i]) for i in (0, 1)]), np.array([np.interp(t, ln, nrm[:, i]) for i in (0, 1)])); V, F, UV = [], [], []
    for i in range(k):
        o = w1 if i % 2 else w0; (p, u), (r, v) = at(T[i]), at(T[i+1]); b = len(V); V += [f.P(*p, depth), f.P(*(p+u*o), depth), f.P(*(r+v*o), depth), f.P(*r, depth)]; UV += [(0, T[i]), (o, T[i]), (o, T[i+1]), (0, T[i+1])]; F.append([b, b+1, b+2, b+3])
    f.pt(m).add(V, F, UV); return f
def lancet(f, a, m, d0, d1, wd=.10):
    """창살의 뾰족 구멍 둘레의 둥근 테"""
    orders(f, a, [(wd, d1), (wd*.8, d1+.05), (wd*.35, d1+.06), (0, d1+.02), (0, d0)], m, n=7)
def ringed(f, c, z, r, m, d0, d1, wd=.10, n=24):
    prof = [(wd, d1), (wd*.8, d1+.05), (wd*.35, d1+.06), (0, d1+.02), (0, d0)]; mould(f, [circ(c, z, r+d, n) for d, _ in prof], [x for _, x in prof], m, closed=True)
def split2(w, z0, zs, h):
    """두 쪽 창: 뾰족 구멍 둘과 그 위의 둥근 구멍"""
    a = w/2; R = (a*a+h*h)/(2*a); r = w*.215; g = w*.055; up = sqrt((R-r-g)**2-(R-a)**2); lw = w*.375; return dict(arch=(0, w, z0, zs, h), lan=[(s*w*.245, lw, z0+.04, zs-.05, lw*.86) for s in (-1, 1)], cir=[(0, zs+up, r)])
def split3(w, z0, zs, h): return dict(arch=(0, w, z0, zs, h), lan=[(c*w*.31, w*.25, z0+.04, zs-(.25 if c else .05), w*.25*.9) for c in (-1, 0, 1)], cir=[(-w*.17, zs+h*.32, w*.135), (w*.17, zs+h*.32, w*.135), (0, zs+h*.615, w*.15)])
def tracery(f, T, back, front, m='BrickRed', trim='BrickGray', wd=.10):
    """창살 판. back, front: 뒤와 앞의 깊이"""
    holes = [apath(*l, 0., 7) for l in T['lan']]+[circ(*c) for c in T['cir']]; f.sheet(m, apath(*T['arch']), holes, front)
    for l in T['lan']: lancet(f, l, trim, back, front, wd)
    for c in T['cir']: ringed(f, *c, trim, back, front, wd)
def glass(f, T, d, name, uv, back=False):
    """유리. uv(종류, 자리)가 그림 속의 자리를 돌려준다"""
    for k, l in enumerate(T['lan']):
        P = apath(*l, .02, 7); x = [p[0] for p in P]; z = [p[1] for p in P]; n = len(P); f.pt(name).add([f.P(*p, d) for p in P], [t[::-1] for t in tris(P)] if back else tris(P), [uv(k, (a-min(x))/(max(x)-min(x)), (b-min(z))/(max(z)-min(z))) for a, b in P])
    for k, (c, z, r) in enumerate(T['cir']): P = circ(c, z, r+.02); f.pt(name).add([f.P(*p, d) for p in P], [t[::-1] for t in tris(P)] if back else tris(P), [uv(10+k, .5+(a-c)/(2*r), .5+(b-z)/(2*r)) for a, b in P])
def bars(f, T, d, step=.9):
    """유리를 받치는 쇠막대"""
    for c, w, z0, zs, h in T['lan']:
        z = z0+step
        while z < zs+h*.35: f.box('Iron', c-w/2, c+w/2, z-.014, z+.014, d-.015, d+.015); z += step
    for c, z, r in T['cir']: f.box('Iron', c-r, c+r, z-.012, z+.012, d-.012, d+.012); f.box('Iron', c-.012, c+.012, z-r, z+r, d-.012, d+.012)
def string(f, a0, a1, z, m='BrickGray', h=.24, out=.13, ends=0.):
    """돌림띠: 위는 빗물이 흐르게 비스듬하고 밑은 오목하다"""
    prof = [(0, z-h), (out*.35, z-h), (out*.55, z-h*.62), (out, z-h*.5), (out, z-h*.14), (0, z+out*.55)]; V, UV, F = [], [], []; s = lens(prof)
    for a in (a0-ends, a1+ends): V += [f.P(a, zz, d) for d, zz in prof]; UV += [(a, s[i]) for i in range(len(prof))]
    n = len(prof); F = [[i, n+i, n+i+1, i+1] for i in range(n-1)]+[list(range(n))[::1], list(range(n, 2*n))[::-1]]; f.pt(m).add(V, F, UV); return f
def dentil(f, a0, a1, z, m='BrickGray', st=.23, h=.14, out=.10):
    n = max(1, round((a1-a0)/st)); st = (a1-a0)/n
    for i in range(n): f.box(m, a0+st*(i+.22), a0+st*(i+.78), z-h, z, 0, out)
    f.box(m, a0, a1, z, z+.075, 0, out+.03); return f
def corbels(f, a0, a1, z, m='BrickGray', st=.62, out=.09):
    """작은 아치를 이은 처마 띠"""
    n = max(1, round((a1-a0)/st)); st = (a1-a0)/n; r = st*.40
    for i in range(n):
        c = a0+st*(i+.5); P = [(c-st/2, z), (c-st/2, z-.30)]+[(c-r*cos(t), z-.30+r*sin(t)*.9) for t in np.linspace(0, pi, 7)]+[(c+st/2, z-.30), (c+st/2, z)]; f.sheet(m, P[::-1] if sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(P, P[1:]+P[:1])) < 0 else P, (), out)
        q = [(c-st/2, z-.30)]+[(c-r*cos(t), z-.30+r*sin(t)*.9) for t in np.linspace(0, pi, 7)]+[(c+st/2, z-.30)]; mould(f, [q, q], [out, 0], m, flip=False); f.box(m, c-st/2-.05, c-st/2+.05, z-.44, z-.30, 0, out+.02)
    f.box(m, a0, a1, z, z+.075, 0, out+.05); return f
def buttress(f, c, w, stages, m='BrickGray', cap=.55, foot=True, granite=.75, base=0.):
    """버팀벽. stages: [(여기까지의 높이, 튀어나온 거리), ...]. 단마다 비스듬한 어깨로 물러난다"""
    z = granite if foot else base
    if foot: f.box('Granite', c-w/2-.07, c+w/2+.07, 0, granite-.12, 0, stages[0][1]+.08); bevel(f, 'Granite', c-w/2-.07, c+w/2+.07, granite-.12, granite, stages[0][1]+.08, stages[0][1])
    for i, (z1, d) in enumerate(stages):
        e = stages[i+1][1] if i+1 < len(stages) else .02; s = min(cap, (d-e)*1.1) if i+1 < len(stages) else cap; f.box(m, c-w/2, c+w/2, z, z1-s, 0, d); slope(f, m, c-w/2, c+w/2, z1-s, z1, d, e); f.box(m, c-w/2-.035, c+w/2+.035, z1-s-.10, z1-s, 0, d+.045); z = z1
    return f
def slope(f, m, a0, a1, z0, z1, d0, d1):
    """깊이 d0에서 d1로 물러나는 비탈과 옆면"""
    l = hypot(z1-z0, d0-d1); V = [f.P(a0, z0, d0), f.P(a1, z0, d0), f.P(a1, z1, d1), f.P(a0, z1, d1), f.P(a0, z0, 0), f.P(a1, z0, 0), f.P(a1, z1, 0), f.P(a0, z1, 0)]; f.pt(m).add(V, [[0, 1, 2, 3], [1, 5, 6, 2], [4, 0, 3, 7]], [(a0, 0), (a1, 0), (a1, l), (a0, l), (a0+d0, 0), (a1+d0, 0), (a1+d0, l), (a0+d0, l)]); return f
bevel = slope
def pinnacle(p, x, y, z, w, h, m='CopperDark', cross=True, n=4, a0=pi/4):
    """작은 뾰족탑: 받침, 네모뿔, 꼭대기의 십자"""
    k = w/2/cos(pi/n); Q = p(m, False); Q.lathe([(k*1.18, 0), (k*1.18, .10), (k, .16), (k*.80, .30), (k*.22, h*.86), (k*.30, h*.90), (k*.12, h)], n, (x, y, z), a0=a0)
    if cross: s = max(.55, h*.24); Q.box((x, y, z+h+s*.42), (.05, .05, s)); Q.box((x, y, z+h+s*.52), (.05, s*.62, .05)); Q.box((x, y, z+h+s*.52), (s*.62, .05, .05))
def cross(p, x, y, z, s, m='Iron', a=0., t=.09):
    """끝이 세 갈래로 도톰한 십자"""
    Q = p(m, False); u = np.array([cos(a), sin(a)]); q = lambda e, h, d, r=t: Q.box((x+u[0]*e, y+u[1]*e, z+h), d, a); q(0, s*.5, (t, t, s)); q(0, s*.62, (s*.68, t, t))
    for e, h in ((-s*.34, s*.62), (s*.34, s*.62), (0, s)): q(e, h, (t*1.9, t*1.3, t*1.9))
# ── 볼트
def arcf(a, h):
    """가운데에서 거리 s(0~1, 1은 벽)일 때 뾰족아치의 높이(0~1)"""
    R = (a*a+h*h)/(2*a); return lambda s: np.sqrt(np.maximum(0, R*R-(np.abs(s)*a+R-a)**2))/h
def samples(a, h, n):
    """아치를 고르게 나눈 s의 값들 (0에서 1)"""
    R = (a*a+h*h)/(2*a); k = R-a; th = atan2(h, k); return np.array([(R*cos(th*(1-i/n))-k)/a for i in range(n+1)])
def vault(p, x0, x1, y0, y1, z, h, n=10, m='Plaster', ribs=True, rw=.17, ref=None):
    """네 쪽 볼트. ref: 아치의 곡선을 정하는 반너비(기본은 y쪽)"""
    a = ref or (y1-y0)/2; f = arcf(a, h); S = samples(a, h, n); cx, cy, ax, ay = (x0+x1)/2, (y0+y1)/2, (x1-x0)/2, (y1-y0)/2; T = np.r_[-S[::-1], S[1:]]; Q = p(m, True)
    for ex, ey in ((1, 0), (0, 1), (-1, 0), (0, -1)):      # 벽마다 세모꼴 한 쪽
        G = []
        for s in S:
            row = []
            for j, t in enumerate(T): w = t*s if False else np.sign(t)*S[min(n, int(round(np.interp(abs(t), S, np.arange(n+1)))))]; row.append((s, w))
            G.append(row)
        V, F, ix = [], [], {}
        def v(i, j):
            k = (i, j)
            if k not in ix: s, t = S[i], (S[abs(j)]*(1 if j >= 0 else -1)); u, w = (ex*s, t) if ex else (t, ey*s); ix[k] = len(V); V.append((cx+u*ax, cy+w*ay, z+h*float(f(t if abs(t) < s else s)) if False else z+h*float(f(min(abs(t), s)))))
            return ix[k]
        for i in range(n):
            for j in range(-i-1, i+1):
                if j == -i-1: F.append([v(i, -i), v(i+1, -i-1), v(i+1, -i)] if i else [v(0, 0), v(1, -1), v(1, 0)])
                elif j == i: F.append([v(i, i), v(i+1, i), v(i+1, i+1)])
                else: F.append([v(i, j), v(i+1, j), v(i+1, j+1), v(i, j+1)])
        A, B, C = (np.array(V[q]) for q in F[0][:3]); up = np.cross(B-A, C-A)[2] > 0; Q.add(V, [q[::-1] for q in F] if up else F)
    if ribs:
        for sx in (1, -1): rib(p, [(cx+t*ax, cy+sx*t*ay, z+h*float(f(abs(t)))) for t in T], rw)
        p('BrickRib', True).lathe([(0, -.36), (.10, -.33), (.17, -.24), (.24, -.12), (.24, .05)], 12, (cx, cy, z+h))
def rib(p, P, w, h=None, m='BrickRib', side=None):
    """곡선 P를 따라가는 갈비뼈. 밑은 둥근 단면"""
    P = np.array(P, float); n = len(P); h = h or w*1.25; T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; S = np.cross(T, (0, 0, 1)); S /= np.linalg.norm(S, axis=1)[:, None]+1e-9
    if side is not None: S = np.tile(np.array(side, float), (n, 1))
    N = np.cross(S, T); N *= np.sign(N[:, 2:3]+1e-9); prof = [(-.5, .05), (-.5, -.42), (-.36, -.55), (-.30, -.78), (-.15, -.96), (0, -1.0), (.15, -.96), (.30, -.78), (.36, -.55), (.5, -.42), (.5, .05)]; ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = lens([(a*w, b*h) for a, b in prof])
    G = np.array([[P[i]+S[i]*a*w+N[i]*b*h for a, b in prof] for i in range(n)]); UV = np.array([[(q[j], ln[i]) for j in range(len(prof))] for i in range(n)]); v = np.cross(G[1, 5]-G[0, 5], G[0, 6]-G[0, 5])@N[0]; p(m, True).grid(G, UV, flip=v > 0)
def shaft(p, x, y, r, z0, z1, m='BrickIn', n=10, a0=0., arc=2*pi): U = np.linspace(a0, a0+arc, n+1); p(m, True).grid([[(x+r*cos(t), y+r*sin(t), z) for z in (z0, z1)] for t in U], [[(r*(t-a0), z) for z in (z0, z1)] for t in U])
def outline(p, P, z0, z1, m, sm=False, top=False, bottom=False):
    """닫힌 바닥 모양 P를 세운 기둥. 벽돌 줄이 둘레를 따라 이어진다"""
    A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = list(P) if A > 0 else list(P)[::-1]; Q = P+[P[0]]; l = lens(Q); p(m, sm).grid([[(*q, z) for z in (z0, z1)] for q in Q], [[(l[i], z) for z in (z0, z1)] for i in range(len(Q))])
    if top or bottom: T = tris(P); top and p(m, sm).add([(*q, z1) for q in P], T, [(q[0], q[1]) for q in P]); bottom and p(m, sm).add([(*q, z0) for q in P], [t[::-1] for t in T], [(q[0], q[1]) for q in P])
def grow(P, d):
    """닫힌 모양을 바깥으로 d만큼 키운다"""
    P = np.array(P, float); A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, np.roll(P, -1, 0))); a = P-np.roll(P, 1, 0); b = np.roll(P, -1, 0)-P; a /= np.linalg.norm(a, axis=1)[:, None]+1e-9; b /= np.linalg.norm(b, axis=1)[:, None]+1e-9; n = lambda v: np.stack([v[:, 1], -v[:, 0]], 1); q = n(a)+n(b); q /= np.maximum(.5, (q*n(b)).sum(1))[:, None]; return [tuple(v) for v in P+q*d*(1 if A > 0 else -1)]
def stack(p, P, prof, m, sm=False):
    """바닥 모양 P의 둘레를 옆모습 prof [(바깥 거리, 높이)]로 두른다. 기둥머리와 받침"""
    A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = list(P) if A > 0 else list(P)[::-1]; R = [grow(P, d) for d, _ in prof]; l = lens(P+[P[0]]); s = lens(prof); n = len(P); p(m, sm).grid([[(*R[j][i % n], prof[j][1]) for j in range(len(prof))] for i in range(n+1)], [[(l[i], s[j]) for j in range(len(prof))] for i in range(n+1)])
