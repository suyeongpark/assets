"""배의 윗몸(상장): 방패판, 거북 등처럼 휜 덮개판(귀배판), 앞뒤의 벽, 선장과 장교의 방, 3층설의 윗갑판.
A는 전라좌수영 귀선(포 구멍 10, 문 2, 거북 무늬), B는 통제영 귀선(포 구멍 22, 문 12)이다."""
from kit import *
from hull import *
SH = 4.3*CHOK                                   # 현판 난간에서 방패 난간까지 4척 3촌
base = lambda x: H+.46+sheer(x)                 # 방패판이 서는 높이
eave = lambda x: base(x)+SH+.08                 # 덮개가 시작하는 높이
rise = lambda x: 1.70*(1-.90*np.clip(np.abs(A3(x)+.55)/10.9, 0, 1)**2.7)      # 덮개가 솟은 높이
def roof(x, q, out=0.):
    """덮개 위의 자리. q는 처마 0에서 등마루의 틈 1까지, out은 바깥으로 나간 거리"""
    B = half(x)+.05; z = B+(SLOT-B)*q; r = z/B; k = rise(x); y = eave(x)+k*(1-r**2.15); dy = -k*2.15*r**1.15/B; n = hypot(1, dy); return A3([x, y+out/n, z-out*dy/n])
girth = lambda x, q: q*(half(x)-SLOT+.05)*(1+.36*rise(x)**2/max(half(x), 1)**1.0*.35)
PORTY = .56                                     # 방패판에서 포 구멍의 높이
def keyhole(t):
    """동그란 구멍 위에 조준하는 작은 홈"""
    r = .152; x, y = r*cos(t), r*sin(t)
    if abs(x) < .052 and y > 0: y = .222; x = np.clip(x, -.05, .05)
    return x, y
def cloud(t, w=.52, h=.40):
    """안상 모양의 테: 네 귀가 구름처럼 말린다"""
    a = abs(cos(t)); b = abs(sin(t)); k = 1/max(a/w, b/h); d = 1-.17*np.exp(-((a/w*k-b/h*k)/.10)**2)-.05*np.exp(-((min(a/w, b/h)*k-.52)/.10)**2)*2; return cos(t)*k*d, sin(t)*k*d
def face(p, f, L, port=None, m='panel', trim=True):
    """방패판 한 칸. f(u, v, w): u 0~L 앞에서 뒤로, v 0~SH 위로. port: 포 구멍의 u"""
    lo, mid, hi = .07, .99, SH-.02
    f0 = f
    if port is None:
        for j in range(3): a = lo+(mid-lo)*j/3; p.plate(m, f0, .05, L-.05, a+.003, a+(mid-lo)/3-.003, .06, nu=3)
    else: p.plate(m, f0, .05, L-.05, lo, mid, .06, hole=(port, PORTY, keyhole), n=36)
    if trim: c = tint(.8, 1); w = min(.52, L/2-.10); p.plate(m, f0, .09, L-.09, lo+.03, mid-.03, .022, hole=(L/2 if port is None else port, PORTY-.02, lambda t: cloud(t, w, .40)), n=68, out=.022, col=c)
    p.plate('wood2', f0, 0, L, mid+.002, mid+.052, .085, out=.012, nu=2)                                  # 가운데 띠
    n = 3
    for i in range(n): a, b = .04+(L-.08)*i/n, .04+(L-.08)*(i+1)/n; p.plate(m, f0, a+.004, b-.004, mid+.055, hi, .05, nu=1)
def door(p, f, L, m='panel'):
    for i in range(4): a, b = .06+(L-.12)*i/4, .06+(L-.12)*(i+1)/4; p.plate(m, f, a+.002, b-.002, .08, SH-.09, .045, nu=1)
    for v in (.22, .98): p.plate('iron', f, .05, L-.12, v, v+.055, .012, out=.012, nu=2)                 # 돌쩌귀
    p.plate('iron', f, L-.17, L-.13, .52, .70, .02, out=.03, nu=1); [p.plate('wood2', f, a, b, .06, SH-.02, .09, out=.015, nu=1) for a, b in ((.0, .05), (L-.05, L))]; p.plate('wood2', f, .05, L-.05, SH-.085, SH-.02, .09, out=.015, nu=1)
def walls(p, B):
    """양쪽 뱃전의 방패. 멍에 사이마다 한 칸"""
    X = [XF]+BEAMS[::-1]+[XA]
    for sg in (1, -1):
        def F(x0): return lambda u, v, w: (lambda x: A3([x, base(x)+v, sg*(half(x)+w)]))(x0-u)
        for i, (a, b) in enumerate(zip(X[:-1], X[1:])):
            L = a-b; f = F(a) if sg < 0 else (lambda u, v, w, g=F(a), L=L: g(L-u, v, w))
            fu = (lambda u: u) if sg < 0 else (lambda u, L=L: L-u)
            if i in (0, len(X)-2): face(p, f, L)                                                     # 앞뒤 끝의 좁은 칸
            elif not B: face(p, f, L, L/2 if i <= 10 else None)                                      # 앞에서부터 열 칸에 포 구멍
            else:                                                                                    # 칸마다 문 하나와 양옆의 포 구멍: 문 12, 포 구멍 22
                for j, (u0, u1) in enumerate(((0, .47), (.47, L-.47), (L-.47, L))):
                    g = lambda u, v, w, u0=u0, f=f: f(u0+u, v, w)
                    side_ = j if sg < 0 else 2-j
                    if j == 1: door(p, g, u1-u0)
                    else: face(p, g, u1-u0, None if (i == 1 and side_ == 0) or (i == 12 and side_ == 2) else .235, trim=False)
        for x in X[:-1]: z = sg*float(half(x)); p.box('wood2', x-.065, x+.065, float(base(x))-.22, float(eave(x))-.04, z-.075, z+.075, col=tint(.74, .92))
        g = np.linspace(XF+.05, XA-.05, 28); p.sweep('wood2', [[(x, eave(x)+a, sg*(half(x)+b)) for a, b in ((-.09, .12), (.05, .12), (.05, -.10), (-.09, -.10))] for x in g], .82)       # 위 도리(언방)
def ends(p, B):
    """앞벽과 뒷벽"""
    for x, d in ((XF, 1), (XA, -1)):
        W = float(half(x)); y0 = float(base(x)); f = (lambda u, v, w: A3([x+d*w, y0+v, -d*(u-W)])); n = 5; e = np.linspace(0, 2*W, n+1)
        for i in range(n):
            g = lambda u, v, w, i=i: f(e[i]+u, v, w); L = e[1]
            if i == 2 and d > 0: [p.plate('panel', g, .05, L-.05, a, a+.40, .06, nu=1) for a in (.05, .455)] if not B else None
            elif B and d > 0: (door(p, g, L) if i in (1, 3) else face(p, g, L, L/2))                # 거북 머리 아래에 문 둘, 문 곁에 포 구멍 하나씩
            elif d < 0 and i == 2: [p.plate('panel', g, .05, L-.05, a, b, .06, nu=1) for a, b in ((.05, .30), (.305, .56), (1.03, SH-.02))]       # 키의 손잡이가 드나드는 틈
            elif d < 0: door(p, g, L) if i in (1, 3) else face(p, g, L, L/2)                         # 꼬리 아래의 포 구멍은 행록을 따랐다
            else: face(p, g, L, L/2 if i in (0, 4) else None)                                       # 용머리 아래의 포 구멍 둘
        for u in e: q = f(u, 0, 0); p.box('wood2', x-.075, x+.075, y0-.22, float(eave(x))-.03, q[2]-.065, q[2]+.065, col=tint(.74, .92))
        for y in (y0-.10, float(eave(x))-.02): p.box('wood2', x-.10, x+.10, y-.09, y+.09, -W-.10, W+.10, col=.8)
        # 처마와 덮개 사이의 반달 모양 널
        for i in range(12):
            q0, q1 = i/12, (i+1)/12
            for sg in (1, -1): a, b = roof(x, q0), roof(x, q1); p.sweep('panel', [[(x+t, float(eave(x))+.03, sg*q[2]), (x+t, q[1]-.02, sg*q[2])][::1]+[(x+t-.05, q[1]-.02, sg*q[2]), (x+t-.05, float(eave(x))+.03, sg*q[2])] for q in (a, b) for t in (.03,)], .86)
        if SLOT: y = roof(x, 1)[1]; p.box('panel', x-.02, x+.03, float(eave(x))+.03, y-.02, -SLOT, SLOT, col=.84)
HOLES_A = [(x, .20) for x in (8.1, 6.6, 1.9, .1, -4.4, -6.2)]; HOLES_B = [(8.15-1.42*i, .20) for i in range(12)]
LIDS = ((3.3, 5.1), (-3.3, -1.5))               # 덮개의 문(좌우에 둘씩)
def roofs(B, sg):
    """덮개 한쪽: 널 열한 쪽을 비늘처럼 겹쳐 덮는다. 아래 서까래가 받친다"""
    p = Part(f'Roof{"R" if sg > 0 else "L"}_{"B" if B else "A"}'); N = 11; holes = HOLES_B if B else HOLES_A; X0, X1 = XF+.10, XA-.10; uv = lambda x, q: ((X0-x)/(X0-X1), .5+sg*.5*(1-q)*.98+sg*.004)
    for k in range(N):
        q0, q1 = k/N, (k+1)/N; cut = [X0]+[X0-(X0-X1)*c for c in ((.31, .66) if k % 3 == 0 else (.22, .52, .80) if k % 3 == 1 else (.42, .74))]+[X1]; gaps = []
        for i, (a, b) in enumerate(zip(cut[:-1], cut[1:])): gaps.append((a-.002, b+.002, None))
        def split(x0, x1, tag):      # x0 > x1 구간을 비우거나 구멍 난 판으로 바꾼다
            out = []
            for a, b, t in gaps:
                if t is not None or b >= x0 or a <= x1: out.append((a, b, t)); continue
                if a > x0: out.append((a, x0, None))
                out.append((min(a, x0), max(b, x1), tag))
                if b < x1: out.append((x1, b, None))
            return out
        if not B and k in (3, 4, 5):
            for a, b in LIDS: gaps = split(b, a, 'open')
        for x, q in holes:
            if int(q*N) == k: gaps = split(x+.24, x-.24, (x, q))
        for a, b, t in gaps:
            if t == 'open' or a-b < .01: continue
            c = tint(.80, 1.08)
            def f(u, v, w): x = u; return roof(x, v, w+.030*(1-(v-q0)/(q1-q0)))*(1, 1, sg)
            if t is None: p.plate('roof', f, *((a, b) if sg > 0 else (b, a)), q0-.012, q1, .055, col=c, uvf=uv, nu=max(1, int((a-b)/.42)))
            else:
                s = girth(t[0], 1); p.plate('roof', (lambda u, v, w: f(-u, v, w)) if sg > 0 else f, *((-a, -b) if sg > 0 else (b, a)), q0-.012, q1, .055, hole=(-t[0] if sg > 0 else t[0], (q0+q1)/2, lambda th: (.135*cos(th), .135*sin(th)/s)), col=c, uvf=(lambda u, v: uv(-u, v)) if sg > 0 else uv, rim='wood2')
    for x in [XF-.12]+BEAMS[::-1]+[XA+.12]:     # 서까래: 멍에와 같은 자리에서 휘어 올라간다
        g = np.linspace(0, 1, 9); p.sweep('wood2', [[roof(x+o, q, d)*(1, 1, sg) for o, d in ((-.055, -.065), (.055, -.065), (.055, -.19), (-.055, -.19))] for q in g], tint(.66, .86))
    g = np.linspace(X0, X1, 40); p.sweep('wood2', [[A3(roof(x, 1, d))*(1, 1, sg)+(0, 0, sg*o) for o, d in ((.10, .05), (.10, -.09), (-.015, -.09), (-.015, .05))] for x in g], .8)       # 등마루 틈의 테
    if not B:       # 문: 테를 두르고 뚜껑을 닫아 둔다
        for a, b in LIDS:
            q0, q1 = 3/N, 6/N
            for u0, u1, v0, v1 in ((a-.05, a+.05, q0-.01, q1+.01), (b-.05, b+.05, q0-.01, q1+.01)): p.sweep('wood2', [[roof(x, v, d)*(1, 1, sg) for x, d in ((u0, .10), (u1, .10), (u1, -.06), (u0, -.06))] for v in np.linspace(v0, v1, 5)], .82)
            for v in (q0, q1): p.sweep('wood2', [[roof(x, v+e, d)*(1, 1, sg) for e, d in ((-.012, .10), (.012, .10), (.012, -.06), (-.012, -.06))] for x in np.linspace(a, b, 5)], .82)
            for i in range(5): u0, u1 = a+.06+(b-a-.12)*i/5, a+.06+(b-a-.12)*(i+1)/5; p.sweep('panel', [[roof(x, v, d)*(1, 1, sg) for x, d in ((u0+.003, .075), (u1-.003, .075), (u1-.003, .035), (u0+.003, .035))] for v in np.linspace(q0+.02, q1-.02, 5)], tint())
            for v in (q0+.07, q1-.07): p.sweep('iron', [[roof(x, v+e, d)*(1, 1, sg) for e, d in ((-.007, .087), (.007, .087), (.007, .07), (-.007, .07))] for x in np.linspace(a+.05, b-.05, 5)])
    return p
def spikes():
    """덮개에 꽂은 쇠못과 칼날의 자리 [x, y, z, 법선 y, 법선 z, 종류]. 가운데와 허리에 열십자로 좁은 길을 비운다"""
    P = []
    for k in range(9):
        q = (k+.45)/11; n = 46
        for i in range(n):
            x = XF-.25-(XF-XA-.5)*(i+.5*(k % 2)+.25)/n
            if abs(x+.55) < .42: continue
            if any(a-.12 < x < b+.12 and 2.7/11 < q < 6.4/11 for a, b in LIDS) or any(abs(x-h[0]) < .26 and abs(q-h[1]) < .06 for h in HOLES_A): continue
            for sg in (1, -1): a, b = roof(x, q, .02), roof(x, q, 1.02); d = b-a; P.append((a[0], a[1], a[2]*sg, d[1], d[2]*sg, (i+k) % 3))
    return np.array(P)
def spike_mesh(P):
    p = Part('Spikes')
    for x, y, z, ny, nz, t in P:
        o, d = A3([x, y, z]), A3([0, ny, nz]); L = .23
        if t: r = .013; u = A3([1, 0, 0])*r; v = np.cross(d, u); p.add('iron', [o+u, o+v, o-u, o-v, o+d*L], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]])
        else: u = A3([1, 0, 0])*.026; v = unit(np.cross(d, u))*.005; p.add('iron', [o+u, o+v, o-u, o-v, o+d*L*1.15+u*.35], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]])
    return p
UP = DECK+1.72                                  # 3층설의 윗갑판
def deck3():
    """3층설: 노군이 있는 포판 위에 포를 놓는 갑판을 한 층 더 둔다. 덮개도 그만큼 높아진다"""
    p = Part('Deck3'); X = [XF-.4]+BEAMS[1:-1][::-1]+[XA+2.6]; w = lambda x: float(half(x))-1.28
    for x in X[1:-1]: y = UP+sheer(x)*.6; p.bar('wood2', (x, y-.12, -w(x)-.06), (x, y-.12, w(x)+.06), .15, .16, col=.76); [p.box('wood2', x-.07, x+.07, float(deck(x)), y-.2, s*(w(x)-.02)-.07, s*(w(x)-.02)+.07, col=.74) for s in (1, -1)]
    for a, b in zip(X[:-1], X[1:]):
        n = 20
        for i in range(n):
            s0, s1 = -1+2*i/n, -1+2*(i+1)/n; m = (s0+s1)/2*w((a+b)/2)
            if abs(m) < .32 and any(min(a, b)-.2 < t < max(a, b)+.2 for t in MASTS): continue
            if 3.05 < (a+b)/2 < 4.4 and -1.25 < m < -.30: continue
            p.sweep('wood', [[(x, UP+sheer(x)*.6+d, s*w(x)) for s, d in ((s0+.0014, 0), (s1-.0014, 0), (s1-.0014, -.045), (s0+.0014, -.045))][::-1] for x in (b+.003, a-.003)], tint(.78, 1.04))
    lo, hi = A3([4.6, float(deck(4)), 0]), A3([3.25, UP+.05, 0])
    for z in (-1.15, -.42): p.bar('wood2', lo+(0, 0, z), hi+(0, 0, z), .06, .11, up=(1, 0, 0))
    for i in range(6): c = lo+(hi-lo)*(i+.6)/6; p.box('wood', c[0]-.11, c[0]+.11, c[1]-.02, c[1]+.02, -1.17, -.40)
    return p
def cabins():
    """포판 위의 방 둘: 왼쪽은 선장, 오른쪽은 장교. 가운데로 키의 손잡이가 드나든다"""
    p = Part('Cabins'); a, b = -10.32, -8.15
    for s in (1, -1):
        z0 = .62; y0 = float(deck(-9.5)); z1 = lambda x: float(half(x))-.55
        for j in range(5): p.box('panel', a, b, y0+.30*j, y0+.30*(j+1)-.005, s*z0-.02, s*z0+.02, col=tint(.8, 1)) if j < 5 else 0
        for j in range(5):
            for u0, u1 in ((z0, z0+.45), (z0+1.15, z1(b))): p.box('panel', b-.02, b+.02, y0+.30*j, y0+.30*(j+1)-.005, *sorted((s*u0, s*u1)), col=tint(.8, 1))
        for z in (z0, z0+.45, z0+1.15, z1(b)): p.box('wood2', b-.05, b+.05, y0, y0+1.62, s*z-.05, s*z+.05, col=.76)
        p.box('wood2', b-.05, b+.05, y0+1.50, y0+1.62, *sorted((s*z0, s*z1(b))), col=.76); p.box('wood2', a, b, y0+1.50, y0+1.62, s*z0-.05, s*z0+.05, col=.76)
        p.box('mat', a+.25, b-.12, y0+.002, y0+.022, *sorted((s*(z0+.10), s*(z1(b)-.05))))                                                    # 자리
        p.box('wood', -9.55, -8.75, y0+.24, y0+.27, *sorted((s*1.55, s*1.95)), col=.62); [p.box('wood', x-.02, x+.02, y0, y0+.24, *sorted((s*1.57, s*1.93)), col=.58) for x in (-9.50, -8.80)]     # 서안
        p.box('paper', -9.35, -9.0, y0+.27, y0+.29, *sorted((s*1.62, s*1.87)))
    return p
def build():
    out = []
    for B in (0, 1): p = Part('Shield_'+'AB'[B]); walls(p, B); ends(p, B); out.append(p); out += [roofs(B, 1), roofs(B, -1)]
    return out+[deck3(), cabins()]
