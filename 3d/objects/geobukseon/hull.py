"""배의 아랫몸: 밑판, 뱃전의 판자 일곱 쪽, 이물비우와 고물비우, 멍에와 가룡, 포판(갑판), 포판 아래의 방 스물네 칸.
치수는 『이충무공전서』 귀선도설의 통제영 귀선을 따르고, 적혀 있지 않은 너비와 굽은 정도는 추정이다."""
from kit import *
H = 7.5*CHOK                                    # 현판의 높이 7척 5촌
DECK = H+.32                                    # 포판의 윗면(가운데)
BEAMS = [-9+1.5*i for i in range(13)]           # 멍에의 자리: 사이가 열두 칸
XF, XA = 9.75, -10.45                           # 상장(방패를 두른 윗몸)의 앞과 뒤
SLOT = 1.5*CHOK/2                               # 돛대를 눕히는 틈의 반너비
SEC = lambda x: np.abs(x)/11.
sheer = lambda x: .55*SEC(x)**2.4               # 앞뒤로 갈수록 들리는 정도
deck = lambda x: DECK+sheer(x)
half = lambda x: 4.35*(1-.36*(np.abs(A3(x)+.3)/11.3)**2.6)     # 상장의 반너비
gun = lambda x: half(x)-.72                     # 뱃전 윗가장자리의 반너비
def edge(k, t):
    """현판 k번째 이음선(0 밑, 7 위)에서 t(0 이물, 1 고물)의 자리"""
    t = A3(t); v = k/7; xb, xt = 10.05+2.1*v**.85, -9.55-2.25*v; s = 2*t-1; x = (xb+xt)/2-(xb-xt)/2*s; f = np.abs(s)**2.6; g = np.abs(s)**2.9
    zb, zm, zt = 1.82+.62*v, 2.2+1.42*v**.8, 1.6+.6*v; yb, yt = .40+2.45*v, .30+2.52*v; bow = s < 0
    return np.stack([x, H*v+(np.where(bow, yb, yt)-H*v)*g, zm+(np.where(bow, zb, zt)-zm)*f], -1)
def wing(k, w):
    """고물비우 뒤로 치켜 올라간 날개. 위쪽 판자 넷이 길게 나가 한 점으로 모인다"""
    e = 1e-3; p0 = edge(k, 1.); d0 = (edge(k, 1.)-edge(k, 1-e))/e; d0 = d0/np.linalg.norm(d0)*8.2; a = k-5; p1 = A3([-19.1-.10*a*.55, 7.45+.10*a*.35, 2.62]); d1 = A3([-1.6, 7.2, .5]); w = A3(w)[..., None]
    return (2*w**3-3*w**2+1)*p0+(w**3-2*w**2+w)*d0+(3*w**2-2*w**3)*p1+(w**3-w**2)*d1
def side(k, t): t = np.atleast_1d(A3(t)); return np.where((t <= 1)[:, None], edge(k, np.minimum(t, 1)), wing(k, np.clip(t-1, 0, 1)))
def inner(x, y):
    """배 안쪽 벽의 반너비 (높이 y에서)"""
    t = np.clip((12.1-x)/23.9, 0, 1); q = np.array([edge(k, t) for k in range(8)]); return float(np.interp(y, q[:, 1], q[:, 2]))-.16
def strakes(p):
    """뱃전. 위쪽 판자가 아래쪽 판자의 턱에 걸터앉아 아랫변이 도드라진다. 판자마다 세 토막에서 다섯 토막을 이었다"""
    for sg in (1, -1):
        for k in range(7):
            end = 1. if k < 3 else 2.; cuts = [0.]+sorted(np.clip(np.arange(.24, 1, .26)+.13*(k % 2)+R.uniform(-.02, .02), 0, 1).tolist())
            cuts = [c for c in cuts if c < .93]+[end]
            for a, b in zip(cuts[:-1], cuts[1:]):
                g = np.linspace(a+.0001*(a > 0), b-.0001*(b < end), max(6, int((b-a)*46))); lo, hi = side(k, g), side(k+1, g); T = unit(np.gradient((lo+hi)/2, axis=0)); N = unit(np.cross(hi-lo, T)); N *= np.sign(N[len(N)//2, 2]); th = .4*CHOK*np.where(g > 1, 1-.62*(g-1), 1)[:, None]; w = np.clip(np.linalg.norm(hi-lo, axis=1), .02, 1)[:, None]; dn = unit(lo-hi)*np.minimum(.045, w*.2)
                C = np.stack([lo+dn+N*th*.98, hi+N*th*.52, hi-N*th*.48, lo+dn-N*th*.02], 1)*(1, 1, sg); p.sweep('wood', C, tint(.80, 1.08))
                if b < end: h = np.linspace(b-.0028, b+.0028, 3); l2, h2 = side(k, h), side(k+1, h); m = N[-1]*th[-1]; p.sweep('wood2', np.stack([l2-m*.03, h2-m*.49, h2-m*.49-N[-1]*.03, l2-m*.03-N[-1]*.03], 1)*(1, 1, sg), .7, cap=True)      # 맞댄 이음의 안쪽에 덧댄 널
                # 판자를 꿰뚫은 나무못(피삭)의 머리
                for i in range(2, len(g)-1, 3):
                    if g[i] < 1.02: q = (lo[i]*.80+hi[i]*.20+N[i]*th[i]*.90)*(1, 1, sg); n = N[i]*(1, 1, sg); t = T[i]*.045; u = np.cross(n, t); u = unit(u)*.022; p.sweep('wood2', [[q-t-u+n*e, q-t+u+n*e, q+t+u+n*e, q+t-u+n*e] for e in (-.02, .016)], .62, cap=True)
def bottom(p):
    """밑판 열 쪽"""
    g = np.linspace(0, 1, 40); E = edge(0, g)
    for i in range(10):
        a, b = -1+.2*i, -1+.2*(i+1); cut = .30+.4*((i*3) % 5)/5
        for u0, u1 in ((0, cut), (cut, 1)):
            h = np.linspace(u0+.0002, u1-.0002, 22); e = edge(0, h); z = e[:, 2]+.10; P = lambda s, y: np.stack([e[:, 0], e[:, 1]+y, z*s], -1); p.sweep('wood', np.stack([P(a+.002, 0), P(b-.002, 0), P(b-.002, .20), P(a+.002, .20)], 1), tint(.62, .85))
def bowpt(v, q, bulge=.42): e = edge(7*v, 0.); return A3([e[0]+bulge*(1-q*q), e[1]+.12*(1-q*q)*v, (e[2]+.06)*q])
def bow(p):
    """이물비우: 판자 열한 쪽을 세워 붙인 뱃머리(전라좌수영 귀선 그림을 따랐다)"""
    for i in range(11):
        a, b = -1+2*i/11, -1+2*(i+1)/11; G = np.linspace(-.02, 1.13, 12); C = []
        for v in G: e = 1e-3; F = lambda q: bowpt(max(v, 0) if v < 1 else 1, q)+(A3([.36, .40, 0])*(v-1)*7*.33 if v > 1 else 0); m = unit(np.cross(bowpt(.5, (a+b)/2+e)-bowpt(.5, (a+b)/2-e), (-.25, 1, 0))); m = m*np.sign(m[0]); C.append([F(a+.004)+m*.12, F(b-.004)+m*.12, F(b-.004), F(a+.004)])
        p.sweep('wood', C, tint(.78, 1.04))
    # 비우를 물고 있는 두꺼운 가장자리
    for sg in (1, -1): p.sweep('wood2', [[bowpt(v, 1)*(1, 1, sg)+A3(d)*(1, 1, sg) for d in ((.17, 0, -.02), (.17, 0, .17), (-.10, 0, .19), (-.10, 0, -.02))] for v in np.linspace(0, 1, 12)], .7)
def stern(p):
    """고물비우(축판) 일곱 쪽. 여섯째 판 한가운데에 치(키)를 꽂는 구멍이 있다"""
    f = lambda q, v, w: (lambda e: A3([e[0]-w-.10*(1-q*q), e[1], (e[2]-.02)*q]))(edge(7*v, 1.))
    for k in range(7):
        v0, v1 = k/7+.0015, (k+1)/7-.0015
        if k == 5:
            for a, b in ((-.999, -.16), (.16, .999)): p.plate('wood', lambda u, v, w: f(-u, v, w), a, b, v0, v1, .12, nu=5, out=.10, uvf=lambda u, v: (u*2, v*2.4))
            p.plate('wood', lambda u, v, w: f(-u, v, w), -.158, .158, v0, v1, .12, hole=(0, (v0+v1)/2, lambda t: (.088*cos(t), .064*sin(t))), out=.10)
        else: p.plate('wood', lambda u, v, w: f(-u, v, w), -.999, .999, v0, v1, .12, nu=8, out=.10, uvf=lambda u, v, o=R.uniform(0, 9): (u*2+o, v*2.4))
def beams(p):
    """멍에: 뱃전 위에 건너지른 굵은 들보. 끝이 방패 밖으로 나온다. 가룡: 양쪽 판자를 이어 주는 가는 들보"""
    for x in BEAMS+[-10.6]: z = float(half(x))+.20; y = H+sheer(x)+.13; p.bar('wood2', (x, y, -z), (x, y, z), .24, .26, k=2, col=tint(.72, .9))
    for x in BEAMS:
        for k in (2, 5): t = np.clip((12.1-x)/23.9, 0, 1); e = edge(k, t); p.tube('wood2', [(x+.05, e[1], -e[2]+.05), (x+.05, e[1], e[2]-.05)], .065, 8, .7)
    # 이물멍에: 뱃머리를 누르는 둥근 통나무
    p.tube('wood2', [(10.95, H+.62, -2.95), (10.95, H+.62, 2.95)], .17, 14, .82)
    # 상장을 따라 놓이는 아래 도리(신방)와 뱃전 위의 받침
    for sg in (1, -1):
        g = np.linspace(XF, XA, 26); p.sweep('wood2', [[(x, H+sheer(x)+a, sg*(half(x)+b)) for a, b in ((.26, .09), (.46, .09), (.46, -.09), (.26, -.09))] for x in g], .85); p.sweep('wood2', [[(x, H+sheer(x)+a, sg*(gun(x)+b)) for a, b in ((-.10, .02), (.02, .02), (.02, -.22), (-.10, -.22))] for x in g], .7)
HATCH = ((3.05, 4.4, 1), (-7.4, -6.1, -1))      # 아래층으로 내려가는 구멍: 앞, 뒤, 어느 쪽
MASTS = (6.35, -.85)                            # 이물돛대와 허리돛대의 자리
OARS_A = [BEAMS[i]+.32 for i in range(3, 11)]; OARS_B = [BEAMS[i]+.32 for i in range(2, 12)]
def open_at(x, z): return any(a < x < b and .30 < z*s < 1.25 for a, b, s in HATCH) or any(abs(x-m) < .42 and abs(z) < .30 for m in MASTS)
def floor(p):
    """포판. 멍에 위에 길이로 깐 널. 노가 드나드는 틈과 돛대 자리, 오르내리는 구멍을 비운다"""
    X = [XA+.05]+BEAMS+[XF-.05]; n = 30
    for a, b in zip(X[:-1], X[1:]):
        for i in range(n):
            s0, s1 = -1+2*i/n, -1+2*(i+1)/n; mid = (s0+s1)/2; w = half((a+b)/2)-.10; z = mid*w; x0, x1 = a+.004, b-.004
            if abs(z) > gun((a+b)/2)-.02 and any(a <= o < b for o in OARS_B): x0 = a+.62          # 노 틈
            if x1-x0 < .1: continue
            seg = [(x0, x1)]
            if open_at((a+b)/2, z) or any(open_at(q, z) for q in np.linspace(x0, x1, 9)):
                q = np.linspace(x0, x1, 31); ok = np.array([not open_at(c, z) for c in q]); seg = []; st = None
                for c, o in zip(q, ok):
                    if o and st is None: st = c
                    if not o and st is not None: seg.append((st, c)); st = None
                if st is not None: seg.append((st, x1))
            c = tint(.78, 1.06); lift = R.uniform(-.003, .003)
            for u, v in seg:
                if v-u < .08: continue
                p.sweep('wood', [[(x, deck(x)+d+lift, s*(half(x)-.10)) for s, d in ((s0+.0012, 0), (s1-.0012, 0), (s1-.0012, -.055), (s0+.0012, -.055))][::-1] for x in (u, v)], c)
    for a, b, s in HATCH:       # 구멍의 테와 사다리
        z0, z1 = sorted((.30*s, 1.25*s)); y = float(deck((a+b)/2))
        for q in (z0, z1): p.box('wood2', a-.05, b+.05, y-.06, y+.09, q-.045, q+.045)
        for q in (a, b): p.box('wood2', q-.045, q+.045, y-.06, y+.09, z0, z1)
        lo, hi = A3([b-.05, .36, 0]), A3([a+.16, y+.02, 0])
        for q in (z0+.14, z1-.14): p.bar('wood2', lo+(0, 0, q), hi+(0, 0, q), .06, .12, up=(1, 0, 0))
        for i in range(8): c = lo+(hi-lo)*(i+.6)/8; p.box('wood', c[0]-.11, c[0]+.11, c[1]-.02, c[1]+.02, z0+.12, z1-.12)
def platforms(p):
    """상장 앞뒤의 바닥: 닻을 다루는 이물 쪽과 키를 다루는 고물 쪽"""
    for x0, x1, n in ((XF+.06, 12.0, 8), (-11.72, XA-.06, 5)):
        for i in range(n):
            a, b = x0+(x1-x0)*i/n, x0+(x1-x0)*(i+1)/n-.004; m = (a+b)/2; w = float(np.interp(m, [-11.8, -9, 9, 12.15], [2.02, 2.6, 2.75, 2.28])); w = min(w, 2.6) if m > 0 else w
            if m > 11.5: w -= .1
            y = float(deck(min(abs(m), 10.8))); p.box('wood', a, b, y-.06, y, -w, w, col=tint(.74, .98))
    # 뱃전 윗변과 바닥 사이를 막는 널과 가장자리의 테
    t = np.linspace(0, 1, 400); e = edge(7, t); W = lambda x: float(np.interp(x, [-11.8, -9, 9, 12.15], [2.02, 2.6, 2.75, 2.28]))-(.1 if x > 11.5 else 0)
    for x0, x1 in ((XF-.05, 11.98), (-11.70, XA+.05)):
        X = np.linspace(x0, x1, 12)
        for sg in (1, -1):
            lo = [A3([x, np.interp(-x, -e[:, 0], e[:, 1])-.05, np.interp(-x, -e[:, 0], e[:, 2])-.02]) for x in X]; hi = [A3([x, float(deck(min(abs(x), 10.8)))-.07, min(W(x), 2.6 if x > 0 else 9)-.03]) for x in X]
            for j in range(2): p.sweep('wood', [[(a+(b-a)*(j*.5+.01)+(0, 0, .05))*(1, 1, sg), (a+(b-a)*(j*.5+.49)+(0, 0, .05))*(1, 1, sg), (a+(b-a)*(j*.5+.49))*(1, 1, sg), (a+(b-a)*(j*.5+.01))*(1, 1, sg)] for a, b in zip(lo, hi)], tint(.72, .95))
            p.sweep('wood2', [[(b+(0, o, d))*(1, 1, sg) for o, d in ((-.09, .10), (.10, .10), (.10, -.02), (-.09, -.02))] for b in hi], .80)
    # 이물비우와 고물비우의 위를 막는 널. 고물의 가운데는 키가 지나므로 비운다
    n = 12
    for i in range(n):
        q = np.array([-1+2*i/n+.001, -1+2*(i+1)/n-.001]); y1 = float(deck(10.8))-.03; lo = [bowpt(1., k)+(0, -.04, 0) for k in q]; hi = [A3([12.0, y1, k*2.12]) for k in q]; p.sweep('wood', [[l+(.02, 0, 0), h+(.02, 0, 0), h-(.035, 0, 0), l-(.035, 0, 0)][::-1] for l, h in zip(lo, hi)], tint(.72, .96))
        m = abs(q.mean()); e = edge(7, 1.)
        if m > .22: lo = [A3([e[0]-.03, e[1]-.08, k*(e[2]-.02)]) for k in q]; hi = [A3([-11.74, y1, k*1.98]) for k in q]; p.sweep('wood', [[l+(.02, 0, 0), h+(.02, 0, 0), h-(.035, 0, 0), l-(.035, 0, 0)][::-1] for l, h in zip(lo, hi)], tint(.72, .96))
def rooms(p):
    """포판 아래의 방: 멍에 사이마다 좌우 한 칸씩 스물넷. 가운데는 복도"""
    for i in range(12):         # 바닥
        a, b = BEAMS[i], BEAMS[i+1]
        for s0 in np.linspace(-1, 1, 13)[:-1]: p.sweep('wood', [[(x, .36+(.05 if abs(x) > 7 else 0)+d, z*(inner(x, .5)-.02)) for z, d in ((s0+.002, 0), (s0+.165, 0), (s0+.165, -.05), (s0+.002, -.05))][::-1] for x in (a+.01, b-.01)], tint(.62, .84))
    p.box('wood2', -9.2, 9.2, .22, .30, -.16, .16, col=.62)       # 바닥 밑을 지나는 가운데 받침
    for i, x in enumerate(BEAMS):       # 칸막이. 가운데 복도는 비운다
        for s in (1, -1):
            for j in range(6):
                y0, y1 = .38+.325*j, .38+.325*(j+1)-.006; z = inner(x, (y0+y1)/2)-.03
                if y1 < H-.02+sheer(x): p.box('wood', x-.02, x+.02, y0, y1, *sorted((s*.52, s*z)), col=tint(.66, .9))
            p.box('wood2', x-.055, x+.055, .36, H+sheer(x), s*.50-.05, s*.50+.05, col=.7)
    for i in range(12):         # 복도 쪽 벽: 아래는 판자, 위는 살창
        a, b = BEAMS[i]+.06, BEAMS[i+1]-.06
        for s in (1, -1):
            hatch = any(h[0] < (a+b)/2 < h[1] and h[2] == s for h in HATCH)
            if hatch: continue
            d = a+.52
            for j in range(3): p.box('wood', d, b, .38+.30*j, .67+.30*j, s*.50-.018, s*.50+.018, col=tint(.66, .92))
            p.box('wood2', a, b, 1.28, 1.35, s*.50-.035, s*.50+.035, col=.72); p.box('wood2', d-.05, d, .36, 1.30, s*.50-.035, s*.50+.035, col=.72)
            for q in np.arange(d+.08, b, .105): p.box('wood2', q-.013, q+.013, 1.35, 2.08+min(sheer(a), sheer(b)), s*.50-.013, s*.50+.013, col=.8)
def build(P):
    p = Part('Hull'); bottom(p); strakes(p); stern(p); beams(p); rooms(p); f = Part('Deck'); floor(f); platforms(f); b = Part('Bow'); bow(b); return [p, f, b]
