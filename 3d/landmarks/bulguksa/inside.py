"""대웅전과 극락전의 안쪽: 마루, 높은 기둥, 보, 우물천장, 안쪽 공포, 후불벽과 그림, 불단, 불상, 공양물, 문.
짜임과 칸 수는 백과사전 설명과 안쪽 사진에서 확인한 것이고 부재의 높이와 굵기는 사진 비례에서 어림한 값이다. bulguksa.py 가 setup(globals())로 도구를 넘긴다."""
import os, numpy as np, figures as fig, paintings as art
from math import pi, cos, sin, hypot
def setup(ns): globals().update({k: v for k, v in ns.items() if not k.startswith('__')})
BLACK, LACQ, WOOD, OLDW = (.014, .015, .014), (.10, .030, .018), (.62, .48, .36), (.50, .44, .36)
IZ = .175                                                         # 마루 윗면
def images():
    im, reg = art.atlas(); REG.update(reg); save('dan2', im, 'JPEG'); save('faces', Image.fromarray((np.clip(fig.paint_faces(), 0, 1)**(1/2.2)*255).astype('uint8')), 'JPEG'); save('taeng', art.assembly(), 'JPEG'); save('taengg', art.assembly(820, 912, True), 'JPEG')
    k = Image.new('RGB', (920, 1040)); k.paste(art.kings(1), (0, 0)); k.paste(art.kings(0), (460, 0)); save('king', k, 'JPEG'); w = im.crop((0, 390, 512, 770)).resize((512, 512), Image.LANCZOS); save('wood', w, 'JPEG'); E = .5/1024; [REG.__setitem__(n, r) for n, r in dict(taeng=(0, 0, 1, 1), kingL=(E, 0, .5-E, 1), kingR=(.5+E, 0, 1-E, 1)).items()]
    mat('Dan2', 'dan2', .60); mat('Wood', 'wood', .30); mat('Face', 'faces', .34, .70); mat('Skin', 'faces', .55); mat('Taeng', 'taeng', .85); mat('TaengG', 'taengg', .85); mat('King', 'king', .9); mat('Paper', None, .9); mat('Lantern', None, .6)

def sheet(g, m, o, u, v, nu, nv, reg=None, c=(1, 1, 1), ur=(0, 1), vr=(0, 1)):
    """o 에서 u, v 로 펼친 판. 빛을 정점에 구워 담으므로 잘게 나눈다"""
    o, u, v = (A(q, float) for q in (o, u, v)); P = [o+u*i/nu+v*j/nv for j in range(nv+1) for i in range(nu+1)]; F = [[j*(nu+1)+i, j*(nu+1)+i+1, (j+1)*(nu+1)+i+1, (j+1)*(nu+1)+i] for j in range(nv) for i in range(nu)]; U = None
    if reg: a, b, x, y = REG[reg]; f = lambda i, j: (lerp(a, x, lerp(*ur, i/nu)), lerp(b, y, lerp(*vr, j/nv))); U = [[f(i, j), f(i+1, j), f(i+1, j+1), f(i, j+1)] for j in range(nv) for i in range(nu)]
    return g.add(m, P, F, U, c)
def strip(g, reg, x0, x1, y, z0, z1, n, c=(1, 1, 1), m='Dan2'):
    """앞(-y)을 보는 그림 띠: 같은 무늬를 n 번 되풀이"""
    for i in range(n): a, b = lerp(x0, x1, i/n), lerp(x0, x1, (i+1)/n); sheet(g, m, (a, y, z0), (b-a, 0, 0), (0, 0, z1-z0), 2 if b-a > .5 else 1, 1, reg, c)
def tbox(g, m, x0, x1, y0, y1, z0, z1, c=(1, 1, 1), d=.5, skip=''):
    """면을 d 쯤으로 나눈 상자"""
    X, Y, Z = x1-x0, y1-y0, z1-z0; k = lambda L: max(1, int(round(L/d))); f = lambda n, o, u, v, a, b: n in skip or sheet(g, m, o, u, v, a, b, None, c)
    f('s', (x0, y0, z0), (X, 0, 0), (0, 0, Z), k(X), k(Z)); f('n', (x1, y1, z0), (-X, 0, 0), (0, 0, Z), k(X), k(Z)); f('e', (x1, y0, z0), (0, Y, 0), (0, 0, Z), k(Y), k(Z)); f('w', (x0, y1, z0), (0, -Y, 0), (0, 0, Z), k(Y), k(Z)); f('t', (x0, y0, z1), (X, 0, 0), (0, Y, 0), k(X), k(Y)); f('b', (x0, y1, z0), (X, 0, 0), (0, -Y, 0), k(X), k(Y))
def lath(g, m, prof, seg, c, at): 
    with g.at(*at): g.lathe(m, prof, seg, c)
def sculpt(g, parts, *a, flip=False, **k):
    """빚은 것을 줄여서(decimate) 놓는다"""
    with g.at(*a, **k):
        for p in parts:
            n, V, F, c, tris = p[:5]; V, T = shrink(V, F, int(tris*LEAN)); U = p[5](V) if len(p) > 5 else None; C = c(V) if callable(c) else c
            if flip: V = V*A([-1, 1, 1]); T = T[:, ::-1]
            g.add(n, V, T.tolist(), None if U is None else U[T], C)
SHR, LEAN = {}, .72                                               # 빚은 것의 삼각형을 줄이는 비율
def shrink(V, F, tris):
    key = (len(V), len(F), tris, float(V.sum()))
    if key not in SHR:
        me = bpy.data.meshes.new('tmp'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('tmp', me); SC.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris/(len(F)*2)); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
        W = np.empty(len(e.vertices)*3); e.vertices.foreach_get('co', W); T = np.empty(len(e.loop_triangles)*3, int); e.loop_triangles.foreach_get('vertices', T); SHR[key] = (W.reshape(-1, 3), T.reshape(-1, 3)); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return SHR[key]

# ══ 집 안의 뼈대
def pillar(g, x, y, z1, r, cuff=True):
    """높은 기둥: 아래는 붉은 칠, 위는 바랜 나뭇결, 머리에 단청 띠"""
    n = 18; R = lambda z: r*(1-.13*(z-IZ)/(z1-IZ)); zs = list(np.linspace(IZ-.02, 2.75, 7))+list(np.linspace(2.75, z1-.62, 5)); a = np.arange(n+1)/n*2*pi
    for lo, hi, c in ((0, 7, (.21, .060, .040)), (7, 12, (.42, .34, .26))):
        z = zs[lo:hi]; V = [(x+R(q)*cos(t), y+R(q)*sin(t), q) for q in z for t in a]; k = n+1; g.add('Wood', V, [[j*k+i, j*k+i+1, (j+1)*k+i+1, (j+1)*k+i] for j in range(len(z)-1) for i in range(n)], [[(z[j]*.35, i/n*1.3), (z[j]*.35, (i+1)/n*1.3), (z[j+1]*.35, (i+1)/n*1.3), (z[j+1]*.35, i/n*1.3)] for j in range(len(z)-1) for i in range(n)], c)
    if cuff:
        k = n+1; q0, q1 = z1-.62, z1; ra, rb, rc_, rd_ = REG['band']; V = [(x+R(q)*1.015*cos(t), y+R(q)*1.015*sin(t), q) for q in (q0, q1) for t in a]; g.add('Dan', V, [[i, i+1, i+k+1, i+k] for i in range(n)], [[(lerp(ra, rc_, i/n*2 % 1.0001), rb), (lerp(ra, rc_, i/n*2 % 1.0001+2/n), rb), (lerp(ra, rc_, i/n*2 % 1.0001+2/n), rd_), (lerp(ra, rc_, i/n*2 % 1.0001), rd_)] for i in range(n)], (.9, .9, .9))
def beam3(g, p, q, w, h, reg='bm1', c=(.85, .82, .78)):
    """모를 굴린 보: 옆면 단청, 밑면 붉은 칠"""
    p, q = A(p, float), A(q, float); d = q-p; L = np.linalg.norm(d[:2]); u = A([-d[1], d[0], 0])/L; e = min(w, h)*.18; n = max(2, int(L/.7)); Z = A([0, 0, 1.])
    for s in (-1, 1): a, b = (p, d) if s < 0 else (q, -d); sheet(g, 'Dan2', a+u*s*w/2-Z*(h/2-e), b, Z*(h-e), n, 1, reg, c); a0 = a+u*s*w/2-Z*(h/2-e); a1 = a+u*s*(w/2-e)-Z*h/2; P = [a1+b*i/n for i in range(n+1)]+[a0+b*i/n for i in range(n+1)]; g.add('Paint', P, [[i, i+1, i+n+2, i+n+1] for i in range(n)], None, (.13, .045, .03))
    sheet(g, 'Dan2', p+u*(w/2-e)-Z*h/2, d, -u*(w-2*e), n, 1, 'vine', (.75, .66, .6)); sheet(g, 'Paint', p-u*w/2+Z*h/2, d, u*w, n, 1, None, (.10, .05, .035))
def floor(g, ax, ay):
    """우물마루: 긴 귀틀 사이에 널을 가로로 끼운다"""
    r = np.random.default_rng(12); xs = np.linspace(-ax, ax, int(round(2*ax/1.32))+1); w0 = .20; g.box('Paint', -ax, ax, -ay, ay, IZ-.05, IZ-.022, (.010, .007, .005), 'b')
    def board(x0, x1, y0, y1, ax_, z, c):
        L = (x1-x0) if ax_ == 'x' else (y1-y0); n = max(1, int(round(L/.42))); e = .004; c = A(c); a, b, u = r.random(), r.random(), .36
        if ax_ == 'x': P = [(lerp(x0+e, x1-e, i/n), y, z) for y in (y0+e, y1-e) for i in range(n+1)]; U = [[(a+u*lerp(0, L, k/n), b+u*q*(y1-y0)) for k, q in ((i, 0), (i+1, 0), (i+1, 1), (i, 1))] for i in range(n)]
        else: P = [(x, lerp(y0+e, y1-e, i/n), z) for x in (x1-e, x0+e) for i in range(n+1)]; U = [[(a+u*lerp(0, L, k/n), b+u*q*(x1-x0)) for k, q in ((i, 0), (i+1, 0), (i+1, 1), (i, 1))] for i in range(n)]
        g.add('Wood', P, [[i, i+1, i+n+2, i+n+1] for i in range(n)], U, c)
    for x in xs:
        y = -ay
        while y < ay-.05: q = min(ay, y+3.0+r.random()*1.6); q = ay if ay-q < 1 else q; board(max(-ax, x-w0/2), min(ax, x+w0/2), y, q, 'y', IZ+r.random()*.003, A(WOOD)*(.60+.25*r.random())); y = q
    for a, b in zip(xs, xs[1:]):
        y = -ay
        while y < ay-.02: q = min(ay, y+.27+r.random()*.13); q = ay if ay-q < .16 else q; board(a+w0/2, b-w0/2, y, q, 'x', IZ+r.random()*.003, A(WOOD)*(.52+.42*r.random())); y = q
def coffer(g, x0, x1, y0, y1, z, s=.56, d=.10, seed=0):
    """우물천장: 격자 틀과 그 안의 꽃 그림"""
    r = np.random.default_rng(seed); nx, ny = max(1, round((x1-x0)/s)), max(1, round((y1-y0)/s)); a, b = (x1-x0)/nx, (y1-y0)/ny; t = .034; c = (.082, .040, .026)
    for i in range(nx):
        for j in range(ny): X, Y = x0+i*a, y0+j*b; k = .74+.22*r.random(); sheet(g, 'Dan2', (X+t, Y+b-t, z), (a-2*t, 0, 0), (0, 2*t-b, 0), 1, 1, f'pan{(i+j) % 2}', (k, k*.96, k*.90))
    for i in range(nx+1): X = x0+i*a; tbox(g, 'Paint', X-t, X+t, y0, y1, z-d, z, c, 1.1, 'tns')
    for j in range(ny+1): Y = y0+j*b; tbox(g, 'Paint', x0, x1, Y-t, Y+t, z-d+.012, z, c, 1.1, 'tew')
    for i in range(nx+1):
        for j in range(ny+1): X, Y = x0+i*a, y0+j*b; g.box('Paint', X-t*1.5, X+t*1.5, Y-t*1.5, Y+t*1.5, z-d-.012, z-d+.03, (.30, .20, .07), 't')
def inbracket(g, z0, H, tiers, col=.95):
    """안쪽으로 네 단(극락전은 두 단) 내민 공포. 원점은 평방 위, 안쪽이 -y"""
    st = .30; hh = H/(tiers+.8); k = A([col]*3)*.62; J, G_, C_ = A(JADE)*k*1.3, A(GREEN)*k*1.6, A(CREAM)*k*.8
    arm = lambda L, h: [(-L/2, h*.7), (-L/2, h*.40), (-L/2+.05, h*.16), (-L/2+.15, 0), (L/2-.15, 0), (L/2-.05, h*.16), (L/2, h*.40), (L/2, h*.7)]
    for i in range(tiers+1):
        z = z0+i*hh; y = -i*st
        for yy, L in ([(y, .70 if i else .8)]+([(y+st, 1.04)] if i else [])):
            with g.at(0, yy, z): g.ext('Paint', arm(L, hh), -.055, .055, 'y', J if i % 2 else A((.15, .085, .055))*col); [g.box('Paint', x-.07, x+.07, -.08, .08, hh*.70, hh*.97, G_) for x in (-L/2+.08, 0, L/2-.08)]; [g.box('Paint', q-.006, q+.006, -.048, .048, hh*.34, hh*.66, C_) for q in (-L/2-.006, L/2+.006)]
        if i == tiers: break
        with g.at(0, 0, z):                                       # 살미 끝: 연꽃 봉오리로 말린 장식
            g.ext('Paint', [(.05, 0), (y-.24, 0), (y-.40, hh*.18), (y-.50, hh*.52), (y-.44, hh*.80), (y-.33, hh*.60), (y-.24, hh*.72), (.05, hh*.72)], -.05, .05, 'x', A((.17, .10, .06))*col if i % 2 else J)
            with g.at(0, y-.455, hh*.80): g.lathe('Paint', [(.022, -.05), (.060, .0), (.070, .05), (.045, .11), (.0, .15)], 8, A((.36, .10, .07))*col)
def doorleaf(g, w, h, kind='hex', c=(.050, .165, .145), light=True, back=True):
    """문짝 하나. 원점은 돌쩌귀 아래, 문짝은 +x 로 뻗고 안쪽이 +y. 울거미, 살, 종이, 궁판"""
    t = .028; fr = .075; low = h*.24; b = lambda x0, x1, z0, z1, k=t, q=1.: g.box('Paint', x0, x1, -k, k, z0, z1, A(c)*q); b(0, fr, 0, h); b(w-fr, w, 0, h); b(fr, w-fr, 0, fr); b(fr, w-fr, h-fr, h); b(fr, w-fr, low-.05, low+.03); b(fr, w-fr, low*.55, low*.55+.05)
    for z0, z1, r in ((fr, low*.55, 'cartR'), (low*.55+.05, low-.05, 'cartG')):
        for s in (-1, 1): sheet(g, 'Dan2', (fr if s < 0 else w-fr, s*.012, z0), ((w-2*fr)*-s, 0, 0), (0, 0, z1-z0), 1, 1, r, (.9, .9, .9))
    sheet(g, 'Paper', (w-fr, -.004, low+.03), (2*fr-w, 0, 0), (0, 0, h-low-fr-.03), 1, 3, None, (.80, .62, .30)); sheet(g, 'Paper', (fr, -.006, low+.03), (w-2*fr, 0, 0), (0, 0, h-low-fr-.03), 1, 3, None, (.80, .62, .30))
    W, H = w-2*fr, h-low-fr-.03; s = .118
    def bar(p, q):                                                # 살: 종이 앞뒤로 도드라진다
        d = A([q[0]-p[0], q[1]-p[1]]); L = np.linalg.norm(d); n = A([-d[1], d[0]])/L*.0085; o = A([fr, low+.03]); V = [(*(o+v)[:1], y, (o+v)[1]) for y in (-.022, .022) for v in (A(p)-n, A(q)-n, A(q)+n, A(p)+n)]; g.add('Paint', V, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [2, 6, 7, 3]], None, A(c)*1.1)
    def clip(p, d):
        T_ = [-1e9, 1e9]
        for k, M in ((0, W), (1, H)):
            if abs(d[k]) < 1e-9: 
                if not 0 < p[k] < M: return
                continue
            a, e = sorted(((0-p[k])/d[k], (M-p[k])/d[k])); T_ = [max(T_[0], a), min(T_[1], e)]
        T_[1]-T_[0] > .02 and bar(p+d*T_[0], p+d*T_[1])
    dirs = ((60, 1), (120, 1), (0, 1)) if kind == 'hex' else ((45, 1), (135, 1))
    for a, _ in dirs:
        d = A([cos(np.radians(a)), sin(np.radians(a))]); n = A([-d[1], d[0]])
        for i in range(-40, 41): clip(A([W/2, H/2])+n*i*s*(1 if kind == 'hex' else 1.05), d)
    [g.rod('Paint', (.0, 0, z), (.0, 0, z+.10), .022, 8, (.05, .05, .05)) for z in (h*.15, h*.5, h*.85)]
def ring_(g, m, c, r, t, n=20, k=6, col=(1, 1, 1)): g.loft(m, [[(c[0]+(r+t*cos(b))*cos(a), c[1]+(r+t*cos(b))*sin(a), c[2]+t*sin(b)) for b in np.arange(k)/k*2*pi] for a in np.linspace(0, 2*pi, n+1)], c=col)

# ══ 공양물
BRASS, FLAME, INBR = (.80, .55, .20), [], {}
def candle(g, x, y, z, s=1., h=.62, M=(0, 0, 0)):
    lath(g, 'Gold', [(r*s, q*s) for r, q in ((.115, 0), (.12, .02), (.085, .045), (.045, .08), (.030, .12), (.040, .15), (.028, .18), (.022, .30), (.045, .36), (.050, .39), (.028, .43), (.020, .52), (.055, h-.05), (.085, h-.02), (.085, h), (.03, h))], 16, BRASS, (x, y, z)); lath(g, 'Paint', [(.030*s, h*s-.005), (.029*s, (h+.20)*s), (.012*s, (h+.205)*s), (0, (h+.205)*s)], 12, (.80, .76, .66), (x, y, z)); g.rod('Paint', (x, y, z+(h+.20)*s), (x, y, z+(h+.225)*s), .003, 5, (.02, .02, .02)); FLAME.append((g.n, x, y, z+(h+.215)*s, s))
def censer(g, x, y, z, s=1.):
    lath(g, 'Gold', [(r*s, q*s) for r, q in ((.06, .055), (.13, .09), (.165, .15), (.155, .20), (.135, .225), (.165, .245), (.165, .26), (.135, .26), (.125, .22), (0, .215))], 24, BRASS, (x, y, z)); lath(g, 'Paint', [(.128*s, .236*s), (0, .245*s)], 16, (.30, .28, .25), (x, y, z)); [g.rod('Gold', (x+.10*s*cos(a), y+.10*s*sin(a), z+.10*s), (x+.125*s*cos(a), y+.125*s*sin(a), z), .022*s, 7, BRASS, r2=.016*s) for a in (pi/2, pi/2+2.094, pi/2+4.189)]
    for k in (-1, 1): g.loft('Gold', [[(x+k*(.165+.055*sin(t))*s+.014*s*cos(b)*sin(t), y+.014*s*sin(b), z+(.17+.085*(1-cos(t))*.9)*s+.014*s*cos(b)*cos(t)) for b in np.arange(6)*pi/3] for t in np.linspace(.2, pi, 8)], c=BRASS)
    [g.rod('Paint', (x+q*s, y, z+.23*s), (x+q*1.6*s, y+.01, z+.46*s), .0035, 4, (.25, .10, .05)) for q in (-.03, 0, .03)]; FLAME.append((g.n, x, y, z+.46*s, -s))
def bowl(g, x, y, z, r=.07, h=.075, lid=False, m='Gold', c=BRASS): lath(g, m, [(r*.5, 0), (r*.55, h*.12), (r*.92, h*.5), (r, h), (r*.93, h), (r*.8, h*.5), (0, h*.35)] if not lid else [(r*.5, 0), (r*.55, h*.12), (r*.95, h*.5), (r, h), (r*1.06, h*1.04), (r*.8, h*1.45), (r*.3, h*1.75), (r*.16, h*1.8), (r*.2, h*2.0), (0, h*2.15)], 16, c, (x, y, z))
def fruit(g, x, y, z, r, col, n=4, seed=0):
    """굽 달린 그릇에 쌓은 과일"""
    k = np.random.default_rng(seed); lath(g, 'Gold', [(.085, 0), (.09, .015), (.04, .04), (.035, .09), (.10, .125), (.155, .14), (.155, .155), (0, .15)], 18, BRASS, (x, y, z)); L = 0
    for m_ in range(n, 0, -1):
        for i in range(m_*m_-m_+1): a = i*2.4; q = r*(m_-1)*(((i+.5)/(m_*m_-m_+1))**.5)*1.15; c = A(col)*(.75+.5*k.random()); lath(g, 'Paint', [(0, -r*.92), (r*.55, -r*.80), (r*.95, -r*.25), (r, .1*r), (r*.78, r*.66), (r*.3, r*.90), (.0, r*.80)], 7, c, (x+q*cos(a), y+q*sin(a), z+.15+r+L))
        L += r*1.5
def cakes(g, x, y, z, c, seed=0):
    k = np.random.default_rng(seed); lath(g, 'Gold', [(.085, 0), (.09, .015), (.04, .04), (.035, .09), (.10, .125), (.155, .14), (.155, .155), (0, .15)], 18, BRASS, (x, y, z))
    for j in range(9): w = .125-.004*j; lath(g, 'Paint', [(0, 0), (w, .0), (w+.006, .012), (w, .025), (0, .026)], 20, A(c)*(.85+.3*k.random()), (x, y, z+.155+j*.0265))
def blossoms(g, x, y, z, s, seed, col=(.62, .24, .27)):
    """꽃병에 꽂은 종이꽃"""
    r = np.random.default_rng(seed); lath(g, 'Gold', [(q*s, h*s) for q, h in ((.09, 0), (.095, .02), (.06, .05), (.085, .12), (.125, .22), (.12, .30), (.065, .37), (.060, .41), (.095, .46), (.085, .46), (.05, .40))], 18, A(BRASS)*.8, (x, y, z)); O = A([x, y, z+.42*s])
    for i in range(16):
        a, e = r.random()*2*pi, r.random()**.7*1.15; L = s*(.55+.45*r.random()); d = A([sin(e)*cos(a)*.72, sin(e)*sin(a)*.55, cos(e)]); t = O+d*L; g.rod('Paint', O, t, .006*s, 4, (.10, .13, .05), (False, False), .003*s)
        for j in range(5):
            q = lerp(O, t, .48+.13*j)+r.normal(size=3)*.045*s; w = .046*s*(.7+.6*r.random()); n = fig.N_(r.normal(size=3)+d+A([0, -.8, .2])); u = fig.N_(np.cross(n, (0, 0, 1.)+r.normal(size=3)*.2)); v = np.cross(n, u); c = A(col)*(.65+.8*r.random()) if j % 5 != 1 else A((.10, .16, .06)); V = [q-n*w*.3]+[q+w*(u*cos(b)+v*sin(b))+n*w*.25*(k % 2) for k, b in enumerate(np.arange(10)*pi/5)]; g.add('Paint', V, [[0, 1+k, 1+(k+1) % 10] for k in range(10)], None, [c*.6]+[c*(1.15 if k % 2 else .9) for k in range(10)])
def cushion(g, x, y, w=.72, d=.72, h=.10, c=None, th=0., z=IZ, reg='floral'):
    """방석"""
    n = 6; e = np.linspace(-1, 1, n+1); e = np.sign(e)*abs(e)**.6; f = lambda a: (1-abs(a)**5)
    with g.at(x, y, z, th):
        for s in (1, -1):
            V = [(a*w/2*(1-.05*abs(b)**4), b*d/2*(1-.05*abs(a)**4), h/2+s*h*.5*(f(a)*f(b))**.45) for b in e for a in e]; k = n+1; F = [[j*k+i, j*k+i+1, (j+1)*k+i+1, (j+1)*k+i][::s] for j in range(n) for i in range(n)]; a0, b0, a1, b1 = REG[reg if c is None else 'plain']; U = [[(lerp(a0, a1, (V[q][0]/w+.5)*.98+.01), lerp(b0, b1, (V[q][1]/d+.5)*.98+.01)) for q in fc] for fc in F]; g.add('Dan2', V, F, U, (.9, .8, .8)) if c is None else g.add('Paint', V, F, None, c)
def lowtable(g, x, y, w, d, h, c=(.20, .075, .035)):
    """다리가 휜 나무 경상"""
    with g.at(x, y, IZ):
        g.cbox('Paint', -w/2-.05, w/2+.05, -d/2-.03, d/2+.03, h-.035, h, .008, c, True); g.box('Paint', -w/2, w/2, -d/2, d/2, h-.17, h-.035, A(c)*.9); [g.box('Paint', lerp(-w/2, w/2, i/3)+.02, lerp(-w/2, w/2, (i+1)/3)-.02, -d/2-.006, -d/2, h-.155, h-.05, A(c)*1.35) for i in range(3)]; [lath(g, 'Gold', [(.012, 0), (.012, .006), (0, .008)], 8, BRASS, (lerp(-w/2, w/2, (i+.5)/3), -d/2-.008, h-.10)) for i in range(3)]
        for sx in (-1, 1):
            for sy in (-1, 1): X, Y = sx*(w/2-.03), sy*(d/2-.03); g.loft('Paint', [[(X+sx*o+a*k, Y+sy*o*.6+b*k, q) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, o, k in ((h-.17, 0, .032), (h*.45, .030, .028), (h*.18, .012, .020), (.03, .022, .026), (0, .030, .030))], c=A(c)*.8, cap=(True, False))
def moktak(g, x, y, z, s=.12):
    V, F = fig.mesh(lambda P: fig.smax(fig.smin(fig.ell(P, (0, 0, .5), (.62, .56, .5)), fig.rc(P, (.55, 0, .30), (.95, 0, .30), .16, .13), .12), -fig.ell(P, (-.45, 0, .32), (.6, .8, .045)), .02), (-.8, -.7, -.1), (1.2, .7, 1.1), .06); sculpt(g, [('Paint', V, F, (.24, .085, .035), 700)], x, y, z, .5, s); g.rod('Paint', (x-.12, y-.13, z+.012), (x+.10, y-.16, z+.012), .009, 6, (.35, .20, .10)); g.rod('Paint', (x+.09, y-.16, z+.014), (x+.13, y-.165, z+.014), .017, 7, (.35, .20, .10))

# ══ 불단: 단마다 그림 띠와 검은 턱
def ledge(g, w, y, z, out, h=.055, back=.3): g.ext('Paint', [(y+back, z), (y-out*.55, z), (y-out, z+h*.35), (y-out, z+h), (y+back, z+h)], -w, w, 'x', BLACK)
def tier(g, w, y, yb, z, bands, top=.045):
    """bands: (높이, 무늬, 되풀이, 앞으로 내민 정도)"""
    for h, reg, n, o in bands:
        if reg is None: g.ext('Paint', [(yb, z), (y-o, z), (y-o-.012, z+h*.5), (y-o, z+h), (yb, z+h)], -w-o, w+o, 'x', BLACK)
        else:
            tbox(g, 'Paint', -w, w, y, yb, z, z+h, BLACK, .8, 'tb'); strip(g, reg, -w, w, y-.004, z, z+h, n)
            for s in (-1, 1): m = max(1, round((yb-y)/(2*w/n))); [sheet(g, 'Dan2', (s*(w+.004), lerp(y, yb, (i if s > 0 else m-i)/m), z), (0, s*(yb-y)/m, 0), (0, 0, h), 1, 1, reg) for i in range(m)]
        z += h
    return z
def altar(g, w, y0, y1, zt, seal=True):
    """수미단. 아래 단(앞)과 위 단(뒤). 높이는 바닥에서 zt"""
    k = (zt-IZ)/1.36; Z = IZ; n = int(round(2*w/.34)); half = int(round(2*w/.62))
    a = tier(g, w, y0, y1, Z, [(.11*k, None, 0, .10), (.105*k, 'cartW', half, 0), (.045*k, None, 0, .07), (.135*k, 'cartG', half, 0), (.045*k, None, 0, .05), (.31*k, 'seal' if seal else 'tabU', n, 0), (.055*k, None, 0, .07)]); tbox(g, 'Paint', -w-.05, w+.05, y0-.05, y1, a-.012, a+.002, BLACK, .5, 'bsnew'); yb = y0+.72; w2 = w-.36
    b = tier(g, w2, yb, y1, a, [(.05*k, None, 0, .04), (.14*k, 'cartR', half, 0), (.05*k, None, 0, .06), (.18*k, 'cartG', half, 0), (.055*k, None, 0, .10)]); tbox(g, 'Paint', -w2-.08, w2+.08, yb-.08, y1, b-.012, b+.002, BLACK, .5, 'bsnew'); return a, b, yb
def table(g, w, y0, y1, zt):
    """불단 앞의 공양 상"""
    h = zt-IZ; tbox(g, 'Paint', -w, w, y0, y1, IZ, zt-.05, (.045, .060, .062), .5, 'tb'); n = 6; strip(g, 'tabL', -w+.05, w-.05, y0-.004, IZ+.12, IZ+.12+h*.33, n); strip(g, 'tabU', -w+.05, w-.05, y0-.004, IZ+.14+h*.33, zt-.10, n); [sheet(g, 'Dan2', (s*(w+.004), y0 if s > 0 else y1, IZ+.14+h*.33), (0, s*(y1-y0), 0), (0, 0, h*.67-.24), 1, 1, 'tabU') for s in (-1, 1)]; g.cbox('Gold', -w-.04, w+.04, y0-.05, y1, zt-.05, zt, .008, (.30, .29, .26), True)
def lotus_seat(g, w, d, z, h, c=(.30, .055, .035)):
    """불상을 올린 붉은 대좌: 다리와 난간, 연꽃 띠"""
    tbox(g, 'Paint', -w, w, -d, d, z+h*.62, z+h, c, .5, 'b'); strip(g, 'cartR', -w, w, -d-.004, z+h*.66, z+h*.96, 5); g.box('Paint', -w-.05, w+.05, -d-.05, d, z+h*.56, z+h*.64, A(c)*.6)
    [g.box('Paint', x-.03, x+.03, -d+.0, -d+.06, z, z+h*.58, A(c)*.9) for x in np.linspace(-w+.04, w-.04, 8)]; g.box('Paint', -w+.05, w-.05, -d+.12, d, z, z+h*.6, (.05, .02, .015)); g.box('Paint', -w-.04, w+.04, -d-.04, d, z, z+h*.12, A(c)*.7)
    [g.loft('Gold', [[(x+q*.5*a, -d-.02-b, z+h*(1.0-.30*e)) for a, b in ((-.9, 0), (-.5, .03), (0, .045), (.5, .03), (.9, 0))] for e, q, in ((0, .7*w/7), (.5, w/7), (1., .25*w/7))], closed=False, c=(.70, .40, .14)) for x in np.linspace(-w*.93, w*.93, 14)]

def framewall(g, x0, x1, y, z0, z1, reg, m, zp0, zp1, pw):
    """후불벽 한 칸: 널벽, 그림과 테, 위아래 띠. 앞은 -y"""
    c = (x0+x1)/2; k = max(1, round((x1-x0)/.42)); w = (x1-x0)/k; r = np.random.default_rng(5)
    for i in range(k):                                            # 세워 댄 널
        for a, b, Y, C in ((x0+i*w, x0+(i+1)*w, y, (.30, .19, .125)), (x0+(i+1)*w, x0+i*w, y+.09, (.40, .30, .22))): e = .004 if b > a else -.004; q = np.linspace(z0, z1, 7); u, v = r.random(2); g.add('Wood', [p for z in q for p in ((a+e, Y, z), (b-e, Y, z))], [[2*j, 2*j+1, 2*j+3, 2*j+2] for j in range(6)], [[(u+q[m//2]*.36, v+(m % 2)*w*.36) for m in (2*j, 2*j+1, 2*j+3, 2*j+2)] for j in range(6)], A(C)*(.8+.4*r.random()))
    g.box('Paint', x0, x1, y+.02, y+.07, z0, z1, (.02, .012, .008), 'tb'); sheet(g, m, (c-pw/2, y-.035, zp0), (pw, 0, 0), (0, 0, zp1-zp0), 8, 10, reg); f = .055; [g.box('Paint', a, b, y-.07, y, p, q, (.20, .055, .035)) for a, b, p, q in ((c-pw/2-f, c-pw/2, zp0-f, zp1+f), (c+pw/2, c+pw/2+f, zp0-f, zp1+f), (c-pw/2, c+pw/2, zp1, zp1+f), (c-pw/2, c+pw/2, zp0-f, zp0))]

def shell(g, H):
    """마루, 기둥, 보, 천장, 안쪽 공포"""
    xs, ys, ix, iy, hc, zt, za, zi, r, ti = (H[k] for k in ('xs', 'ys', 'ix', 'iy', 'hc', 'zt', 'za', 'zi', 'r', 'ti')); ax, ay, jx, jy = xs[-1], ys[-1], ix[-1], iy[-1]; floor(g, ax-.03, ay-.03); [pillar(g, x, y, zi-.02, r) for x in ix for y in iy]
    # 천장: 가운데는 높고 둘레는 한 단 낮다
    cut = [-jx]+[x for x in ix[1:-1]]+[jx]; [coffer(g, a+(.16 if i else .05), b-(.16 if i < len(cut)-2 else .05), -jy+.05, jy-.05, zi, seed=i) for i, (a, b) in enumerate(zip(cut, cut[1:]))]
    e = .1; [coffer(g, *q, za, seed=9+i) for i, q in enumerate(((-ax+e, ax-e, -ay+e, -jy-.05), (-ax+e, ax-e, jy+.12, ay-e), (-ax+e, -jx-.05, -jy+.02, jy+.05), (jx+.05, ax-e, -jy+.02, jy+.05)))]
    # 가운데와 둘레 사이의 벽: 단청 부재와 별화
    zb = za-.42
    for a, b, th in ((-jx, jx, 0), (-jy, jy, pi/2), (-jx, jx, pi), (-jy, jy, -pi/2)):
        D_ = jy if th in (0, pi) else jx
        with g.at(0, 0, 0, th):
            y = -D_; k = sorted(q if th in (0, pi/2) else -q for q in (ix if th in (0, pi) else iy))
            for p, q in zip(k, k[1:]):
                beam3(g, (p+r*.8, y, zb+.21), (q-r*.8, y, zb+.21), .24, .40); n = max(1, round((q-p)/.62)); w = (q-p)/n
                for s in (-1, 1):
                    for i in range(n): X = p+i*w; sheet(g, 'Dan2', ((X if s < 0 else X+w), y+s*.05, zb+.40), (-s*w, 0, 0), (0, 0, zi-zb-.40), 1, 2, f'pb{i % 3}' if n > 4 and 0 < i < n-1 and s > 0 else 'vine', (.80, .78, .72))
    # 대들보: 가운데 칸 양쪽 기둥을 앞뒤로 잇는다
    for x in ix[1:-1]: beam3(g, (x, -jy+r*.8, zi-.42), (x, jy-r*.8, zi-.42), .40, .56, 'bm1', (.80, .76, .70))
    # 툇보와 용머리
    dr = fig.dragon(); zq = hc+.62
    for x in ix:
        for s in (-1, 1): beam3(g, (x, s*(jy+r*.7), zq), (x, s*(ay-.06), zq), .30, .40, 'bm2', (.70, .64, .56))
    for y in iy:
        for s in (-1, 1): beam3(g, (s*(jx+r*.7), y, zq), (s*(ax-.06), y, zq), .30, .40, 'bm2', (.70, .64, .56))
    for x, y, th in H['dragons']: sculpt(g, dr, x, y, zq+.10, th, .62)
    # 안쪽 공포
    SD = dict(S=(0, xs, ay), N=(pi, [-x for x in xs[::-1]], ay), E=(pi/2, ys, ax), W=(-pi/2, [-y for y in ys[::-1]], ax)); hB = za-.12-(hc+.20); H['put'] = []
    for sd, (th, us, q) in SD.items():
        with g.at(0, 0, 0, th+pi):
            for i, (a, b) in enumerate(zip(us, us[1:])):
                n = H['inter'][sd][i % len(H['inter'][sd])]; u = np.linspace(a, b, n+2)
                for x in u[(1 if i == 0 else 0):-1]:
                    if min(x-us[0], us[-1]-x) < .55: continue
                    H['put'].append(g.M@T(-x, q-.08, hc+.20))
            tbox(g, 'Paint', -us[-1]+.1, us[-1]-.1, q-.08-ti*.30-.09, q-.08-ti*.30+.09, za-.16, za-.02, (.07, .11, .075), .8, 'tew')
    b = Geo(g.n+'Bracket'); inbracket(b, 0, hB, ti); INBR[g.n] = (b.n, H['put'])
def lanterns(g, P, top, r=.13):
    """옆 칸에 줄지어 건 붉은 등"""
    b = Geo(g.n+'Lantern'); lath(b, 'Lantern', [(.03, -r*1.0), (r*.62, -r*.86), (r, -.35*r), (r, .35*r), (r*.62, r*.86), (.03, r*1.0)], 16, (.62, .05, .03), (0, 0, 0)); b.rod('Paint', (0, 0, r), (0, 0, top-P[0][2]), .004, 4, (.1, .06, .04)); b.box('Paint', -.035, .035, -.002, .002, -r-.20, -r-.03, (.70, .62, .46)); INBR[b.n] = (b.n, [g.M@T(*p) for p in P])

# ══ 대웅전
def daeungjeon(xs, ys, hc, zt):
    g = Geo('InDae'); ix, iy = [xs[1], xs[2], xs[3], xs[4]], [ys[1], ys[4]]; yw = iy[1]; r = .27; zi, za = 6.62, 5.66
    shell(g, dict(xs=xs, ys=ys, ix=ix, iy=iy, hc=hc, zt=zt, za=za, zi=zi, r=r, ti=4, inter=dict(S=[1, 1, 3, 1, 1], N=[1, 1, 3, 1, 1], E=[1], W=[1]), dragons=[(ix[0], iy[1]-.62, 0), (ix[3], iy[1]-.62, 0)]))
    dr = fig.dragon(); [sculpt(g, dr, x, iy[0]+.42, zi-.98, pi, .55) for x in ix[1:3]]                          # 어간 기둥머리의 용머리는 안쪽(불단)을 본다
    # 불단
    a, b, yb = altar(g, 6.30, 1.10, yw-.10, 1.52); table(g, 1.56, .42, 1.06, 1.14)
    framewall(g, ix[1], ix[2], yw, IZ, zi, 'taeng', 'Taeng', b+.06, zi-.08, 4.47)
    for i, k in ((0, 'kingL'), (2, 'kingR')): framewall(g, ix[i], ix[i+1], yw, IZ, zi, k, 'King', b+.06, b+4.25, 1.88); x = (ix[i]+ix[i+1])/2; [strip(g, q, ix[i]+.2, ix[i+1]-.2, yw-.012, z0, z1, n) for q, z0, z1, n in (('vine', b+4.38, b+4.66, 2), ('cartG', b+4.70, zi-.04, 3))]
    by = 3.02; lotus_ = (1.46, 1.02); g.M = T(0, by, 0); lotus_seat(g, *lotus_, b, .36); g.M = np.eye(4)
    F = Geo('InDaeFigures'); S = fig.buddha('S'); sculpt(F, S, 0, by+.10, b+.355, 0, 3.32); B = fig.bodhi()
    for s in (-1, 1): sculpt(F, B, s*2.32, 2.98, b+.12, s*-.10, 2.92, flip=s > 0); lath(F, 'Gold', [(.36, 0), (.40, .02), (.34, .05), (.36, .09), (.42, .125), (.38, .13), (0, .13)], 28, (.62, .36, .12), (s*2.32, 2.98, b-.005))
    sculpt(F, fig.monk(False), -3.98, 3.02, b, .16, 2.42); sculpt(F, fig.monk(True), 3.98, 3.02, b, -.16, 2.34)
    # 공양
    for x in (-1.42, 1.42): candle(g, x, .78, 1.14, 1.0, .60); candle(g, x*1.14+(.1 if x > 0 else -.1), 1.42, a, .9, .62)
    for x in (-3.2, 3.2): candle(g, x, 1.45, a, 1.25, .62)
    censer(g, 0, .70, 1.14, 1.0); [bowl(g, x, .66, 1.14, .062, .07, True) for x in (-.40, .40)]; [bowl(g, x, .58, 1.14, .045, .06) for x in (-1.15, -1.02, 1.02, 1.15)]; lath(g, 'Gold', [(.06, 0), (.065, .015), (.03, .05), (.028, .10), (.055, .16), (.075, .22), (.085, .26), (.078, .26), (.05, .2), (0, .16)], 18, BRASS, (.86, .74, 1.14)); lath(g, 'Gold', [(.07, 0), (.12, .06), (.125, .11), (.09, .13), (.02, .14), (.025, .17), (0, .19)], 18, BRASS, (-.80, .74, 1.14))
    for i, (x, c) in enumerate(((-2.35, (.62, .30, .04)), (-1.95, (.50, .06, .035)), (1.95, (.62, .42, .10)), (2.35, (.55, .10, .04)))): fruit(F, x, 1.42, a, .052, c, 3, i)
    for i, (x, c) in enumerate(((-2.75, (.70, .62, .50)), (2.75, (.42, .16, .16)))): cakes(g, x, 1.42, a, c, i)
    for i, (x, y, z, s) in enumerate(((-3.30, 2.18, b, 1.05), (3.30, 2.18, b, 1.05), (-4.85, 2.30, b, 1.15), (4.85, 2.30, b, 1.15), (-5.65, 2.55, b, 1.0), (5.65, 2.55, b, 1.0))): blossoms(F, x, y, z, s, i)
    blossoms(F, -1.85, 2.0, b, .55, 11, (.42, .20, .46)); blossoms(F, 1.85, 2.0, b, .55, 12, (.66, .30, .10))
    lowtable(g, 0, -.62, 1.30, .46, .42); cushion(g, .38, -.62, .26, .26, .05, None, 0, IZ+.42); moktak(g, .36, -.62, IZ+.465); g.box('Paint', -.42, -.08, -.76, -.50, IZ+.42, IZ+.445, (.60, .54, .42)); g.box('Paint', -.43, -.07, -.77, -.49, IZ+.418, IZ+.424, (.07, .09, .16))
    for i, (x, y, c) in enumerate(((0, -1.45, None), (-1.75, -1.35, (.085, .088, .10)), (1.75, -1.35, (.085, .088, .10)), (-1.75, -2.45, (.085, .088, .10)), (1.75, -2.45, (.11, .050, .036)), (-4.0, -1.5, (.085, .088, .10)), (4.0, -1.5, (.11, .050, .036)))): cushion(g, x, y, .74 if i else .86, .74 if i else .86, .09, c)
    [cushion(g, 6.9, -3.35, .70, .70, .085, ((.085, .088, .10), (.11, .050, .036))[i % 2], .1*sin(i*2.), IZ+i*.082) for i in range(8)]                            # 쌓아 둔 방석
    # 문 옆의 책상과 불전함, 등
    for s in (-1, 1): x = s*6.15; tbox(g, 'Wood', x-.62, x+.62, -5.55, -4.95, IZ, IZ+.52, (.62, .40, .20), .6); g.box('Paint', x-.66, x+.66, -5.59, -4.91, IZ+.52, IZ+.55, (.36, .20, .09)); [g.box('Paint', x-.5+.27*i, x-.5+.27*i+.20, -5.45, -5.18, IZ+.55, IZ+.58+.02*(i % 3), ((.55, .50, .40), (.10, .13, .24), (.40, .08, .05))[i % 3]) for i in range(4)]
    tbox(g, 'Paint', -.42, .42, -4.86, -4.36, IZ, IZ+.55, (.17, .055, .035), .5); g.box('Gold', -.22, .22, -4.67, -4.61, IZ+.55, IZ+.553, (.10, .07, .03)); [g.box('Gold', x-.03, x+.03, -4.87, -4.35, IZ+.0, IZ+.553, BRASS, 'b') for x in (-.36, .36)]
    for s in (-1, 1): blossoms(F, s*.92, -4.75, IZ, .72, 30+s, (.52, .16, .40))
    lanterns(g, [(s*(5.95+.62*(i % 3)), -3.2+.62*(i//3), 4.02) for s in (-1, 1) for i in range(24) if -3.2+.62*(i//3) < 1.0], za-.02)
    return g

# ══ 극락전
def geungnakjeon(xs, ys, hc, zt):
    g = Geo('InGe'); ix, iy = [xs[1], xs[2]], [ys[1], ys[2]]; yw = iy[1]; zi, za = 5.55, 4.78
    shell(g, dict(xs=xs, ys=ys, ix=ix, iy=iy, hc=hc, zt=zt, za=za, zi=zi, r=.24, ti=2, inter=dict(S=[1, 3, 1], N=[1, 3, 1], E=[1], W=[1]), dragons=[])); dr = fig.dragon(); [sculpt(g, dr, x, iy[0]+.36, zi-.92, pi, .46) for x in ix]
    a, b, yb = altar(g, 2.55, -.42, yw-.10, 1.36, False); table(g, 1.02, -.98, -.46, 1.02); framewall(g, ix[0], ix[1], yw, IZ, zi, 'taeng', 'TaengG', b+.08, b+3.86, 3.40); strip(g, 'cartG', ix[0]+.2, ix[1]-.2, yw-.012, b+3.98, zi-.05, 6); 
    g.M = T(0, 1.05, 0); lotus_seat(g, .92, .62, b, .42); g.M = np.eye(4); F = Geo('InGeFigures'); sculpt(F, fig.buddha('A'), 0, 1.10, b+.415, 0, 1.66)
    for x in (-.86, .86): candle(g, x, -.72, 1.02, .85, .56); candle(g, x*2.2, -.12, a, 1.0, .60)
    censer(g, 0, -.74, 1.02, .85); [bowl(g, x, -.76, 1.02, .052, .06, True) for x in (-.36, .36)]; fruit(F, -1.35, -.12, a, .048, (.62, .30, .04), 3, 5); fruit(F, 1.35, -.12, a, .048, (.50, .06, .035), 3, 6); cakes(g, -1.0, -.12, a, (.70, .62, .50), 7); cakes(g, 1.0, -.12, a, (.42, .16, .16), 8)
    for i, (x, s) in enumerate(((-1.75, .85), (1.75, .85))): blossoms(F, x, .85, b, s, 20+i)
    lowtable(g, 0, -1.62, .95, .40, .38); moktak(g, .24, -1.62, IZ+.38, .11); cushion(g, 0, -2.30, .82, .82, .09); [cushion(g, x, y, .72, .72, .085, c) for x, y, c in ((-1.45, -2.35, (.085, .088, .10)), (1.45, -2.35, (.11, .050, .036)))]
    tbox(g, 'Paint', 3.35, 4.05, -3.95, -3.45, IZ, IZ+.52, (.17, .055, .035), .5); g.box('Gold', 3.5, 3.9, -3.73, -3.67, IZ+.52, IZ+.523, (.10, .07, .03)); lanterns(g, [(s*(3.3+.62*(i % 3)), -1.4+.62*(i//3), 3.55) for s in (-1, 1) for i in range(15)], za-.02); return g

def leaves(g, x0, x1, y, z0, z1, kind, hinge, n, w, swing=1.78):
    """벽 한 칸의 안쪽 문짝. hinge: 열어 둔 문짝의 돌쩌귀 자리 [(x, 방향)]. 바깥은 -y"""
    for i in range(n):
        with g.at(x0+i*w+.008, y+.012, z0): doorleaf(g, w-.016, z1-z0, kind)
    for x, s in hinge:
        with g.at(x, y+.06, z0, swing if s > 0 else pi-swing): doorleaf(g, w-.02, z1-z0, kind)

# ══ 빛 굽기: 열린 문과 창호지로 드는 하늘빛(낮)과 촛불, 등(밤)을 면마다 구워 둘째 UV 에 담는다. 화면은 시각에 따라 둘을 섞는다
def bake(halls, spp=int(os.environ.get('BAKE', 128))):
    import json; out = {}; wd = bpy.data.worlds.new('Bake'); SC.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1)
    SC.render.engine = 'CYCLES'; SC.cycles.samples = spp; SC.cycles.max_bounces = 6; SC.cycles.diffuse_bounces = 5; SC.cycles.sample_clamp_indirect = 4
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; SC.cycles.device = 'GPU'
    except Exception: SC.cycles.device = 'CPU'
    C = coll('Bake'); gm = bpy.data.materials.new('BakeGround'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.42, .36, .28, 1); wm = bpy.data.materials.new('BakeWhite'); wm.use_nodes = True
    glow = lambda n, c, e: (MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].__setattr__('default_value', (*c, 1)), MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].__setattr__('default_value', e))
    for hn, (outer, (ox, oy, oz)) in halls.items():
        L = []; zc = oz-1.15; me = bpy.data.meshes.new('gp'); me.from_pydata([(ox-40, oy-60, zc), (ox+40, oy-60, zc), (ox+40, oy+40, zc), (ox-40, oy+40, zc)], [], [(0, 1, 2, 3)]); me.materials.append(gm); L.append(bpy.data.objects.new('gp', me)); big = hn == 'InDae'
        def lamp(p, e, size=.15): l = bpy.data.lights.new('b', 'POINT'); l.energy = e; l.color = (1, 1, 1); l.shadow_soft_size = size; o = bpy.data.objects.new('b', l); o.location = (ox+p[0], oy+p[1], oz+p[2]); L.append(o); return l
        [lamp((x, y, z+.06), 9*abs(s), .05) for n, x, y, z, s in FLAME if n == hn and s > 0]+[lamp(p, e, .12) for p, e in (((-2.2, .2, 5.35), 62), ((2.2, .2, 5.35), 62), ((-5.6, .4, 5.2), 34), ((5.6, .4, 5.2), 34), ((0, -4.9, 5.0), 26))[:5 if big else 0]]+([lamp((0, -1.0, 4.35), 62, .12), lamp((0, -3.6, 4.2), 18, .12)] if not big else [])
        tg = [o for o in TEMPLE.objects if o.data and o.data.name in (hn, hn+'Figures', outer)]; keep = [o for o in TEMPLE.objects if o.data and (o.data.name.startswith((hn, outer)) or o.data.name.startswith('Bracket') and hypot(o.matrix_world.translation.x-ox, o.matrix_world.translation.y-oy) < 14)]; PV, PN, own = [], [], []
        for o in tg:
            m = o.data; n = len(m.loops); vi = np.empty(n, int); m.loops.foreach_get('vertex_index', vi); V = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3)[vi]; N = np.empty(n*3, 'f4'); m.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); st = np.empty(len(m.polygons), int); ct = st.copy(); m.polygons.foreach_get('loop_start', st); m.polygons.foreach_get('loop_total', ct); own.append((m, vi, N, st, ct))
            cen = np.repeat(np.add.reduceat(V, st)/ct[:, None], ct, 0); fn = np.empty(len(m.polygons)*3, 'f4'); m.polygons.foreach_get('normal', fn); fn = np.repeat(fn.reshape(-1, 3), ct, 0); d = cen-V; l = np.linalg.norm(d, axis=1)[:, None]; PV.append(V+d*np.minimum(.10, .05/np.maximum(l, 1e-6))+fn*.004+A(o.matrix_world.translation)); PN.append(N)
        # 살핌 점: 돌아다니는 사람과 되풀이해 놓은 공포를 위해 몇 자리의 밝기도 네 방향으로 잰다
        base = sum(len(v) for v in PV); gx, gy = (9, 8) if big else (7, 6); hx, hy = (7.2, 6.0) if big else (4.9, 4.5); G = [(ox+lerp(-hx, hx, i/(gx-1)), oy+lerp(-hy, hy, j/(gy-1)), oz+1.25) for j in range(gy) for i in range(gx)]; Q = []
        for p in G: Q += [(A(p), A(d)) for d in ((1., 0, 0), (-1., 0, 0), (0, 1., 0), (0, -1., 0))]
        qv, qn = [], []
        for p, d in Q: d = d/np.linalg.norm(d); u = np.cross(d, (0, .1, 1.)); u /= np.linalg.norm(u); w = np.cross(d, u); qv += [p+.02*u, p+.02*w, p-.02*u-.02*w]; qn += [d]*3
        P = np.concatenate(PV+[A(qv)]); Nn = np.concatenate(PN+[A(qn)]); ct = np.concatenate([c for *_, c in own]+[np.full(len(Q), 3)]); me = bpy.data.meshes.new('proxy'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f').ravel()); me.loops.add(len(P)); me.loops.foreach_set('vertex_index', np.arange(len(P))); me.polygons.add(len(ct)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(ct)[:-1]]); me.polygons.foreach_set('loop_total', ct); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', [True]*len(ct)); me.normals_split_custom_set(Nn.tolist()); me.materials.append(wm); ca = me.color_attributes.new('B', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca; po = bpy.data.objects.new('proxy', me); L.append(po); [C.objects.link(o) for o in L]
        for k in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(po, 'visible_'+k, False)
        hid = [o for o in TEMPLE.objects if o not in keep]; [setattr(o, 'hide_render', True) for o in hid]; R_ = []
        for day in (1, 0):
            bg.inputs[1].default_value = day
            for o in L:
                if o.type == 'LIGHT': o.hide_render = bool(day)
            glow('Paper', (1, .84, .58), .30 if day else 0); glow('Lantern', (1, .3, .1), 0 if day else 2.5); bpy.ops.object.select_all(action='DESELECT'); po.select_set(True); bpy.context.view_layer.objects.active = po; t = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c = np.empty(len(P)*4, 'f4'); ca.data.foreach_get('color', c); R_.append(c.reshape(-1, 4)[:, :3].mean(1)); print('bake', hn, 'day' if day else 'lamp', len(P), round(time.time()-t, 1), 's', np.percentile(R_[-1], (5, 50, 95)).round(3), flush=True)
        B = np.stack(R_, 1); k = 0; av = B[base:].reshape(-1, 3, 2).mean(1); out[hn] = dict(grid=[gx, gy, hx, hy], probe=[[round(float(x), 4) for x in q] for q in av], flame=[[round(ox+x, 3), round(oy+y, 3), round(oz+z, 3), s] for n, x, y, z, s in FLAME if n == hn], at=[ox, oy, round(oz+IZ, 3)])
        for m, vi, N, st, ct in own:                              # 같은 점, 같은 방향의 값은 평균해서 정점이 늘지 않게 한다
            b = B[k:k+len(vi)]; k += len(vi); key = np.c_[vi, np.round(N*6).astype(int)]; _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); s = np.stack([np.bincount(inv, b[:, i])/np.bincount(inv) for i in (0, 1)], 1)[inv]; act = m.uv_layers.active.name; m.uv_layers.new(name='Light').data.foreach_set('uv', np.clip(s, 0, 8).astype('f4').ravel()); m.uv_layers[act].active = True; m.uv_layers[act].active_render = True
        [setattr(o, 'hide_render', False) for o in hid]; [bpy.data.objects.remove(o) for o in L]
    glow('Paper', (1, .84, .58), 0); glow('Lantern', (1, .3, .1), 0); bpy.data.collections.remove(C); SC.world = None; json.dump(out, open(f'{OUT}/web/src/inside.json', 'w'), separators=(',', ':'))
def unbake(): [m.uv_layers.remove(m.uv_layers['Light']) for m in bpy.data.meshes if 'Light' in m.uv_layers]
