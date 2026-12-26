"""견주어 볼 판옥선. 행록에 귀선의 크기는 판옥선만 하다고 적혀 있어 아랫몸은 귀선과 같은 것을 쓰고, 윗몸만 판옥(판자로 두른 방)과 그 위의 열린 갑판, 장대로 바꾼다."""
from kit import *
from hull import *
from upper import base, half, sheer, XF, XA, door
UPH = 1.86                                      # 판옥의 높이(포판 난간에서 윗갑판까지)
top = lambda x: float(base(x)+UPH)
def walls(p):
    X = [XF]+BEAMS[::-1]+[XA]
    for sg in (1, -1):
        for i, (a, b) in enumerate(zip(X[:-1], X[1:])):
            L = a-b; f0 = lambda u, v, w, a=a: (lambda x: A3([x, base(x)+v, sg*(half(x)+w)]))(a-u); f = f0 if sg < 0 else (lambda u, v, w, L=L, g=f0: g(L-u, v, w))
            for j in range(3): p.plate('panel', f, .05, L-.05, .06+.27*j, .06+.27*(j+1)-.005, .055, nu=3)
            wide = i not in (0, 13)
            if wide:        # 살창
                for v in (.90, 1.46): p.plate('wood2', f, .05, L-.05, v, v+.055, .07, nu=2)
                n = 9; [p.plate('wood2', f, .10+(L-.2)*(k+.5)/n-.018, .10+(L-.2)*(k+.5)/n+.018, .955, 1.46, .04, nu=1) for k in range(n)]
            else: p.plate('panel', f, .05, L-.05, .88, 1.50, .055, nu=2)
            p.plate('panel', f, .05, L-.05, 1.52, UPH-.10, .055, nu=3)
            # 윗갑판의 여장: 낮은 방패를 두르고 칸마다 포를 내미는 틈을 둔다
            g = lambda u, v, w, f=f: f(u, UPH+.10+v, w+.24)
            if wide and i % 2 == 0:
                for u0, u1 in ((.03, L/2-.26), (L/2+.26, L-.03)): [p.plate('panel', g, u0, u1, .02+.30*k, .02+.30*(k+1)-.005, .05, nu=1) for k in range(3)]
                p.plate('panel', g, L/2-.255, L/2+.255, .02, .22, .05, nu=1)
            else: [p.plate('panel', g, .03, L-.03, .02+.30*k, .02+.30*(k+1)-.005, .05, nu=2) for k in range(3)]
        for x in X: z = sg*float(half(x)); p.box('wood2', x-.07, x+.07, float(base(x))-.22, top(x), z-.08, z+.08, col=tint(.74, .92)); p.box('wood2', x-.05, x+.05, top(x), top(x)+1.10, z+sg*.24-.045, z+sg*.24+.045, col=tint(.74, .92))
        g = np.linspace(XF+.1, XA-.1, 28)
        for y0, y1, o in ((UPH-.12, UPH+.02, 0), (UPH+1.0, UPH+1.09, .24)): p.sweep('wood2', [[(x, base(x)+a, sg*(half(x)+o+b)) for a, b in ((y0, .10), (y1, .10), (y1, -.10), (y0, -.10))] for x in g], .84)
    for x, d in ((XF, 1), (XA, -1)):
        W = float(half(x)); y0 = float(base(x)); f = lambda u, v, w: A3([x+d*w, y0+v, -d*(u-W)]); e = np.linspace(0, 2*W, 6)
        for i in range(5):
            g = lambda u, v, w, i=i: f(e[i]+u, v, w); L = e[1]
            if i in (1, 3) or d < 0 and i == 2: continue
            [p.plate('panel', g, .05, L-.05, .05+.30*k, .05+.30*(k+1)-.005, .055, nu=1) for k in range(6)]
        for i in range(5): [p.plate('panel', lambda u, v, w, i=i: f(e[i]+u, UPH+.10+v, w+.24), .02, e[1]-.02, .02+.30*k, .02+.30*(k+1)-.005, .05, nu=1) for k in range(3)]
        for u in e: q = f(u, 0, 0); p.box('wood2', x-.08, x+.08, y0-.22, y0+UPH, q[2]-.07, q[2]+.07); p.box('wood2', x+d*.24-.045, x+d*.24+.045, y0+UPH, y0+UPH+1.10, q[2]-.045, q[2]+.045)
        for y in (y0-.10, y0+UPH-.05): p.box('wood2', x-.10, x+.10, y-.09, y+.09, -W-.12, W+.12, col=.8)
        p.box('wood2', x+d*.24-.09, x+d*.24+.09, y0+UPH+1.0, y0+UPH+1.09, -W-.3, W+.3, col=.84)
def updeck(p):
    X = [XF]+BEAMS[::-1]+[XA]
    for x in X[1:-1]: y = top(x)-.02; z = float(half(x))+.42; p.bar('wood2', (x, y-.10, -z), (x, y-.10, z), .16, .18, col=.76)
    for a, b in zip(X[:-1], X[1:]):
        n = 28
        for i in range(n):
            s0, s1 = -1+2*i/n, -1+2*(i+1)/n; w = lambda x: float(half(x))+.26; m = (s0+s1)/2*w((a+b)/2)
            if abs(m) < .32 and any(b-.1 < t < a+.1 for t in MASTS): continue
            if 3.05 < (a+b)/2 < 4.4 and .30 < m < 1.25: continue
            p.sweep('wood', [[(x, top(x)+.05+d, s*w(x)) for s, d in ((s0+.0014, 0), (s1-.0014, 0), (s1-.0014, -.05), (s0+.0014, -.05))][::-1] for x in (b+.003, a-.003)], tint(.80, 1.06))
    lo, hi = A3([4.6, float(deck(4)), 0]), A3([3.2, top(4)+.05, 0])
    for z in (.40, 1.15): p.bar('wood2', lo+(0, 0, z), hi+(0, 0, z), .06, .11, up=(1, 0, 0))
    for i in range(7): c = lo+(hi-lo)*(i+.6)/7; p.box('wood', c[0]-.11, c[0]+.11, c[1]-.02, c[1]+.02, .42, 1.13)
def tower(p):
    """장대: 장수가 올라 지휘하는 누각"""
    x0, x1, w = -6.5, -3.3, 1.65; y = top(-5)+.05; fl = y+.75; h = 2.15
    for x in (x0, (x0+x1)/2, x1):
        for z in (-w, w): p.box('wood2', x-.075, x+.075, y, fl+h, z-.075, z+.075, col=(.95, .42, .30))
    for i in range(11): z = -w-.25+(2*w+.5)*i/11; p.box('wood', x0-.25, x1+.25, fl-.05, fl, z, z+(2*w+.5)/11-.005, col=tint(.84, 1.06))
    for z in (-w-.2, w+.2): p.box('wood2', x0-.25, x1+.25, fl-.20, fl-.05, z-.05, z+.05)
    for x in (x0-.2, x1+.2): p.box('wood2', x-.05, x+.05, fl-.20, fl-.05, -w-.25, w+.25)
    def rail(a, b):
        a, b = A3(a), A3(b); L = np.linalg.norm(b-a); n = max(2, round(L/.55))
        for i in range(n+1): q = a+(b-a)*i/n; p.box('wood2', q[0]-.03, q[0]+.03, fl, fl+.62, q[2]-.03, q[2]+.03, col=(.95, .42, .30))
        for v in (.30, .60): p.bar('wood2', a+(0, v, 0), b+(0, v, 0), .05, .06, col=(.95, .42, .30))
    for z in (-w-.18, w+.18): rail((x0-.18, fl, z), (x1+.18, fl, z))
    rail((x0-.18, fl, -w-.18), (x0-.18, fl, w+.18)); rail((x1+.18, fl, -w-.18), (x1+.18, fl, -.5)); rail((x1+.18, fl, .5), (x1+.18, fl, w+.18))
    for i in range(4): p.box('wood', x1+.28+.22*(3-i)-.22, x1+.30+.22*(3-i), y+.17*(i+1)-.03, y+.17*(i+1), -.45, .45)
    ye = fl+h; E = .75; cx = (x0+x1)/2; rx, rz = (x1-x0)/2+E, w+E; rl = .85      # 우진각 지붕: 처마가 조금 들린다
    for z in (-w, w): p.box('wood2', x0-.3, x1+.3, ye-.16, ye+.02, z-.07, z+.07, col=(.55, .85, .70))
    for x in (x0, x1): p.box('wood2', x-.07, x+.07, ye-.16, ye+.02, -w-.3, w+.3, col=(.55, .85, .70))
    def pt(t, k):       # t: 둘레의 각, k: 0 처마 ~ 1 마루
        c, s = cos(t), sin(t); m = max(abs(c), abs(s)); u, v = c/m, s/m; lift = .16*(abs(u*v))**3; a, b = u*rx, v*rz; kx = np.clip(a, -rl, rl); q = k**.86; return A3([cx+a+(kx-a)*k if abs(a) > rl else cx+a, ye-.05+lift*(1-k)+1.25*q-.18*sin(pi*k), b*(1-k)])
    A = np.linspace(0, 2*pi, 73); A = np.sort(np.r_[A, [pi/4, 3*pi/4, 5*pi/4, 7*pi/4]])
    for j in range(7):
        k0, k1 = j/7, (j+1)/7
        for a, b in zip(A[:-1], A[1:]): lo, hi = [pt(a, k0), pt(b, k0)], [pt(a, k1), pt(b, k1)]; up = A3([0, .05, 0]); p.add('panel', [lo[0]+up, lo[1]+up, hi[1]+up*.3, hi[0]+up*.3], [[3, 2, 1, 0]], [(a*2.2, j*.3), (b*2.2, j*.3), (b*2.2, j*.3+.29), (a*2.2, j*.3+.29)], None, tint(.62, .86)); p.add('panel', [lo[0]-up*.3, lo[1]-up*.3, lo[1]+up, lo[0]+up], [[3, 2, 1, 0]], None, None, .55)
    for a, b in zip(A[:-1], A[1:]): p.add('wood2', [pt(a, 0)-(0, .03, 0), pt(b, 0)-(0, .03, 0), pt(b, 1)-(0, .06, 0), pt(a, 1)-(0, .06, 0)], [[0, 1, 2, 3]], None, None, .7)
    p.bar('wood2', (cx-rl-.1, ye+1.24, 0), (cx+rl+.1, ye+1.24, 0), .16, .14, col=.6)
    p.box('mat', x0+.3, x0+1.4, fl+.002, fl+.02, -.8, .8); p.box('wood2', x0+.45, x0+.95, fl, fl+.42, -.27, .27, col=(.8, .35, .28))        # 장수의 의자
def build(): p = Part('Panok'); walls(p); updeck(p); tower(p); return [p]
