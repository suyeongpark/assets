"""축 바깥의 전각과 침전. 지붕 가운데 토막, 지붕 끝, 한 칸 벽을 부품으로 만들어 두고 크기에 맞게 늘어놓는다.
같은 부품을 여러 번 쓰므로 서까래, 부연, 기왓골까지 만들어도 파일이 커지지 않는다."""
from kit import *
CLS = (2.4, 2.9, 3.5, 4.2, 5.0, 6.0, 7.2, 8.8); STEP = .36; MW = STEP*12; MODS = {}; SOLID = []      # SOLID: 화면에서 막을 곳 [x, y, 반너비, 반깊이, 각도, 아래, 위]
over = lambda Y: min(1.35, Y*.30); rise = lambda Y, kind: Y*(.62 if kind != 'm' else .56)+.25
def mod(key, f):
    if key not in MODS: MODS[key] = f()
    return MODS[key]
def prof_roof(Y, h): return Roof('gable', 50, Y, 0, 0, 0, 0, zr=h, xi=49, xf=49.5, yi=Y*.5, k=.3)
def crown(g, Y, h, L0, L1):      # 용마루 토막
    ridge(g, [(L0, 0, h+.03), (L1, 0, h+.03)], .34 if Y > 3.3 else .28, .55 if Y > 5 else .42 if Y > 3.3 else .32, base=.25)
def roof_mid(Y, kind, top):
    """지붕 가운데 토막 (너비 MW, 앞쪽 절반): 기와, 서까래, 부연, 도리"""
    g = Geo(); h = rise(Y, kind); R = prof_roof(Y, h); wy = Y-over(Y); zp = R.F(0, wy)-.42; n = max(2, ceil(Y/1.5)); H = MW/2; E = Vector((0, Y-.02, -.18)); I = Vector((0, wy+.05, zp+.12)); M = I.lerp(E, .60); M.z -= .07
    for i in range(12):
        x = -H+(i+.5)*STEP; X = Vector((x, 0, 0)); tilerow(g, [(x, y, R.F(0, y)) for y in np.linspace(0, Y, n+1)], (-1, 0, 0), STEP, False)
        g.tube('Deco', [X+I-Vector((0, 0, .08)), X+I+(M-I)*1.12-Vector((0, 0, .08))], .068, 5, uv='rafter', cap='flower'); b = M+(E-M)*(-.25); g.bar('Deco', X+b, X+E, .09, .10, uv='fly', cap='flyend', skip_top=True)
    A, B = Vector((-H, 0, 0)), Vector((H, 0, 0)); U = lambda p, z=0, y=0: p+Vector((0, y, z))
    for a, b in ((I, M), (M, E)): g.solid('dark', [A+a, B+a, B+b, A+b], [[0, 1, 2, 3]])
    g.solid('leaf', [U(A+E, -.05, .04), U(B+E, -.05, .04), U(B+E, .02, .04), U(A+E, .02, .04)], [[0, 1, 2, 3]]); g.solid('brown', [U(A+E, .02, .05), U(B+E, .02, .05), U(B+E, .13, .05), U(A+E, .13, .05)], [[0, 1, 2, 3]])
    wall_top(g, [(-H, H)], wy, zp); crown(g, Y, h, -H, H) if top else crown0(g, h, -H, H); return g.mesh('HallRoof')
def crown0(g, h, a, b): g.tube('Deco', [(a, 0, h+.02), (b, 0, h+.02)], .16, 6, 'tile')      # 용마루 없는 지붕(무량각)
def wall_top(g, spans, wy, zp, side=None):      # 기둥 위 도리와 장혀
    for a, b in spans:
        T = (lambda u, o, z: (u, wy+o, z)) if side is None else (lambda u, o, z: (side+o, u, z)); g.quad('Deco', [T(a, .04, -.27), T(b, .04, -.27), T(b, .04, zp+.16), T(a, .04, zp+.16)], uvr('beam2', .22, 0, .78, 1)); g.tube('Deco', [T(a, .06, zp), T(b, .06, zp)], .13, 6, 'noerok')
def roof_end(Y, kind, top, chw):
    """지붕 끝(4분의 1): 부챗살 서까래, 추녀, 합각"""
    g = Geo(); h = rise(Y, kind); o = over(Y); X = XE(Y, kind); R = Roof('hip', X, Y, .30, .30, 0, .52, zr=h, xi=.30, k=.3, step=STEP) if kind == 'h' else Roof('gable', X, Y, .30, .30, 0, .52, zr=h, xi=.42, xf=.86, yi=Y*.5, k=.3, step=STEP)
    zp = prof_roof(Y, h).F(0, Y-o)-.42; build_roof(g, R, zp, X-o+.05, Y-o+.05, japs=0, rs=.62, chw=chw if top else 0)
    if not top and kind != 'h': crown0(g, h, 0, .42)
    wall_top(g, [(0, X-o)], Y-o, zp); wall_top(g, [(0, Y-o)], 0, zp, side=X-o); return g.mesh('HallEnd')
XE = lambda Y, kind: Y*(.62 if kind == 'p' else .95)+.42 if kind != 'm' else 0
def gable_end(Y, top, brickw):
    """맞배지붕 끝(반쪽): 박공널, 목기연, 내림마루, 풍판"""
    g = Geo(); h = rise(Y, 'm'); R = prof_roof(Y, h); ys = np.linspace(0, Y, 9); F = lambda y: R.F(0, y)
    ridge(g, [(-.16, y, F(y)+.03) for y in ys[:-1]]+[(-.16, Y-.05, F(Y-.05)+.03)], .26, .24, base=.15)
    for a, b in zip(ys, ys[1:]): g.solid('red', [(.02, a, F(a)-.52), (.02, b, F(b)-.52), (.02, b, F(b)-.04), (.02, a, F(a)-.04)], [[0, 1, 2, 3]]); g.solid('brown', [(.02, a, F(a)-.52), (.02, b, F(b)-.52), (-.05, b, F(b)-.52), (-.05, a, F(a)-.52)], [[0, 1, 2, 3]]); g.solid('tile', [(.10, a, F(a)-.05), (.10, b, F(b)-.05), (.10, b, F(b)+.10), (.10, a, F(a)+.10)], [[0, 1, 2, 3]]); g.solid('tile', [(.10, a, F(a)+.10), (.10, b, F(b)+.10), (-.2, b, F(b)+.06), (-.2, a, F(a)+.06)], [[0, 1, 2, 3]])
    wy = Y-over(Y); Yv = np.linspace(0, wy, 6); v = [(-.72, y, z) for y in Yv for z in (-.3, F(y)-.3)]; g.add('Sago' if brickw else 'Deco', v, [[2*i, 2*i+2, 2*i+3, 2*i+1] for i in range(5)], None if brickw else uvc('red'))
    if not brickw: [g.box('Deco', (-.72, y-.03, -.3), (-.67, y+.03, F(y)-.45), 'red', skip='-x -z +z') for y in np.arange(.2, wy-.2, .42)]
    for y in np.arange(.25, Y-.2, .42): g.box('Deco', (-.7, y-.045, F(y)-.17), (.0, y+.045, F(y)-.07), 'noerok', skip='-x +x')
    return g.mesh('HallGable')
BW, BH = 3.2, 3.0
def bay(kind, brown):
    """한 칸 (너비 3.2, 높이 3.0). +y가 바깥, 왼쪽 끝에 기둥"""
    g = Geo(); T = lambda u, o, z: (u, o, z); a, b = -BW/2, BW/2; red = 'brown' if brown else 'red'; r = .17; c = dict(col='c_wood') if brown else dict(col='red'); m = 'Deco2' if brown else 'Deco'
    g.lathe(m, [(r, .06), (r*.96, 1.6), (r*.92, BH)], 8, (a, 0), **c); g.lathe('Granite', [(.30, -.02), (.28, .07), (.19, .10)], 8, (a, 0)); 
    if not brown: g.lathe('Deco', [(r*1.03, 2.36), (r*.98, 2.62)], 8, (a, 0), 'verm')
    F = lambda z, h, d=.09: g.solid(red, [(a, d, z), (b, d, z), (b, d, z+h), (a, d, z+h), (a, -.05, z), (b, -.05, z), (b, -.05, z+h), (a, -.05, z+h)], [[0, 1, 2, 3], [3, 2, 6, 7], [0, 4, 5, 1]]); P = lambda u, z0, z1, w=.11, d=.07: post(g, T, u, z0, z1, w, d, red); Q = lambda M, x0, x1, z0, z1, uv, o=.02: g.quad(M, [(x0, o, z0), (x1, o, z0), (x1, o, z1), (x0, o, z1)], uv)
    if brown: B2 = lambda z, h, d: g.box('Deco2', (a, -.05, z), (b, d, z+h), 'c_wood', skip='-x +x -y'); B2(2.62, .30, .10); B2(2.92, .1, .14)
    else: Q('Deco', a, b, 2.62, 2.95, uvr('beam'), .12); g.solid('verm', [(a, .12, 2.62), (b, .12, 2.62), (b, -.05, 2.62), (a, -.05, 2.62)], [[0, 1, 2, 3]]); g.solid('noerok', [(a, .12, 2.95), (b, .12, 2.95), (b, .02, 3.0), (a, .02, 3.0)], [[0, 1, 2, 3]])
    for z, l in ((2.60, .42), (2.80, .56)):      # 익공
        silhouette(g, [(0, 0), (l, .02), (l+.16, .16), (l*.72, .13), (l*.7, .20), (0, .20)], (a, .08, z), (0, 1, 0), .12, 'c_wood' if brown else 'verm', m=m, side='c_wood' if brown else 'noerok')
    A, B = a+r, b-r
    if kind == 'door':
        F(.0, .26); F(2.14, .12); n = 4; w = (B-A)/n; k = 'ttibrown' if brown else 'ttisal'
        for i in range(n): Q('Door2', A+i*w+.015, A+(i+1)*w-.015, .26, 2.14, uvr(k)); i and P(A+i*w, .26, 2.14, .045, .05)
        Q('Door2', A, B, 2.26, 2.62, uvr('winbrown' if brown else 'geumun')); P(A+.03, .2, 2.62, .08); P(B-.03, .2, 2.62, .08)
    else:
        g.box('Deco', (a+.12, -.05, .0), (b-.12, .10, .02), 'gray', skip='-z -y'); Q('Deco2', a+.12, b-.12, .02, 1.02 if kind == 'win' else 1.25, uvr('hwabang'), .13); g.solid('gray', [(a+.12, .13, 1.02 if kind == 'win' else 1.25), (b-.12, .13, 1.02 if kind == 'win' else 1.25), (b-.12, 0, 1.06 if kind == 'win' else 1.3), (a+.12, 0, 1.06 if kind == 'win' else 1.3)], [[0, 1, 2, 3]]); Q('Deco2', A, B, 1.0, 2.62, uvc('c_lime'), -.01)
        if kind == 'win': F(1.06, .11); F(2.10, .10); Q('Door2', -.78, .78, 1.17, 2.10, uvr('winbrown' if brown else 'win'), .03); P(-.83, 1.1, 2.62, .10); P(.83, 1.1, 2.62, .10); g.box('Deco', (-.8, .0, 1.12), (.8, .12, 1.19), red, skip='-y')
        else: F(1.92, .10); P(0, 1.25, 2.62, .10)
    return g.mesh('HallBay')
def stone_base(G, X, Y, o, zf, x, y, rz, steps, front=1):
    """장대석 기단과 디딤돌"""
    g = Geo(); a, b = X-o+.75, Y-o+.75; g.box('Stone', (-a, -b, -.3), (a, b, zf-.16), skip='-z +z'); g.box('Granite', (-a-.06, -b-.06, zf-.16), (a+.06, b+.06, zf), skip='-z')
    for u, w in steps:
        n = max(1, round(zf/.2)); h = zf/n
        for i in range(1, n): [g.box('Granite', (u-w/2, s*b-(.32*(n-i) if s < 0 else 0), -.2), (u+w/2, s*b+(.32*(n-i) if s > 0 else 0), i*h), skip='-z') for s in ((-1, 1) if front == 2 else (-1,))]
    merge(G, g, x, y, rz)
def hall(i, spec, G, brown=False, top=None, front='door', back='win', ends='wall', nx=None, ny=None, steps=None, brickw=False):
    x, y, w, d, a, kind, zf, hc = spec; rz = a*pi/180+(pi/2 if d > w else 0); X, Y = max(w, d)/2, min(w, d)/2; Yc = min(CLS, key=lambda c: abs(c-Y)); sy = Y/Yc; o = over(Yc)*sy; h = rise(Y, kind); sz = h/rise(Yc, kind); zt = zf+hc; ze = zt+.27; M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z'); name = f'H{i}_'; big = zf >= .8 and kind != 'm' if top is None else top; chw = .62 if Y > 4 else .45
    put = lambda me, u, v, z, r, sc: place(me, M @ Vector((u, v, z)), rz+r, sc, name=name)
    xe = XE(Yc, kind); L = X-xe
    if L > .05:
        n = max(1, round(2*L/MW)); q = 2*L/n; me = mod(('mid', Yc, kind, top is not False), lambda: roof_mid(Yc, kind, top is not False))
        for k in range(n): [put(me, -L+(k+.5)*q, 0, ze, r, (q/MW, sy, sz)) for r in (0, pi)]
    if kind == 'm': me = mod(('gab', Yc, brickw), lambda: gable_end(Yc, True, brickw)); [put(me, s*X, 0, ze, 0, (s, t*sy, sz)) for s in (1, -1) for t in (1, -1)]
    else: me = mod(('end', Yc, kind, top is not False, chw), lambda: roof_end(Yc, kind, top is not False, chw)); [put(me, s*L, 0, ze, 0, (s, t*sy, sz)) for s in (1, -1) for t in (1, -1)]
    wx, wy = X-o if kind != 'm' else X-.75, Y-o
    for (r, l, dist, n, k) in ((pi, wx, wy, nx, front), (0, wx, wy, nx, back), (-pi/2, wy, wx, ny, ends), (pi/2, wy, wx, ny, ends)):
        n = n or max(1, round(2*l/3.0)); q = 2*l/n; R = Matrix.Rotation(r, 4, 'Z')
        for j in range(n):
            kk = k if isinstance(k, str) else k[min(j, n-1-j) % len(k)]; me = mod(('bay', kk, brown), lambda: bay(kk, brown)); p = R @ Vector((-l+(j+.5)*q, dist, zf)); put(me, p.x, p.y, p.z, r, (q/BW, 1, hc/BH))
    if G is not None: stone_base(G, X, Y, o if kind != 'm' else .75, zf, x, y, rz, steps if steps is not None else [(0, 2.4)] if X < 9 else [(-X*.45, 2.2), (X*.45, 2.2)], 1 if kind != 'm' else 1) if zf > .05 else None
    SOLID.append([round(x, 1), round(y, 1), round(wx+.35, 1), round(wy+.35, 1), round(rz, 3), 0, round(zt+h, 1)]); return dict(M=M, X=X, Y=Y, wx=wx, wy=wy, zt=zt, h=h, ze=ze, rz=rz)

# ───────────────────────────── 여러 모 정자
def sector(n, R, r, z0, z1, zp, ap, lift=.35, step=.30, name='Sector', ridge_=True):
    """정다각형 지붕 한 면: R, r은 처마와 꼭대기의 안반지름, ap는 도리까지의 안반지름. +y가 바깥"""
    g = Geo(); t = 1/cos(pi/n)*sin(pi/n); K = R+.18; W = K*t; F = lambda x, y: z1+(z0-z1)*(lambda s: s*(1+.3*(1-s)))((y-r)/(K-r))+lift*(abs(x)/W)**2.6*((y-r)/(K-r))**2; m = max(1, int(2*W/step)); s = 2*W/m
    for i in range(m):
        x = -W+(i+.5)*s; y0 = max(r, abs(x)/t); y1 = K-.12*(1-(abs(x)/W)**2)
        if y1-y0 > .12: tilerow(g, [(x, y, F(x, y)) for y in np.linspace(y0, y1, max(2, ceil((y1-y0)/.9))+1)], (-1, 0, 0), s, False)
        e = Vector((x, y1-.02, F(x, y1)-.16)); u = x*(ap/K); I = Vector((u, ap, zp)); M = I.lerp(e, .62)-Vector((0, 0, .05)); g.tube('Deco', [I, I+(M-I)*1.1], .055, 5, uv='rafter', cap='flower'); g.bar('Deco', M+(e-M)*(-.2), e, .075, .085, uv='fly', cap='flyend', skip_top=True)
    X = np.linspace(-W, W, 9); E = [Vector((x, K-.12*(1-(abs(x)/W)**2)-.02, F(x, K)-.14)) for x in X]; g.solid('dark', E+[Vector((x*ap/K, ap, zp+.10)) for x in X], [[i, i+1, 10+i, 9+i] for i in range(8)]); g.solid('brown', E+[e+Vector((0, .02, .12)) for e in E], [[i, i+1, 10+i, 9+i] for i in range(8)]); g.solid('leaf', [e-Vector((0, 0, .06)) for e in E]+E, [[i, i+1, 10+i, 9+i] for i in range(8)])
    if ridge_: P = [Vector((y*t, y, F(y*t, y)+.03)) for y in np.linspace(max(r, .12), K*.985, 9)]; ridge(g, P, .24, .26, base=.14); d = (P[-1]-P[-2]); silhouette(g, TOSU, P[-1]+Vector((0, 0, -.12)), d, .16, 'tile', sc=.7)
    a, b = Vector((ap*t-.0, ap, zp-.05)), Vector((K*t, K, F(K*t, K)-.14)); g.bar('Deco', a, b, .15, .22, 'verm'); return g.mesh(name)
def poly_put(me, n, x, y, z, a0): [place(me, (x, y, z), a0+i*2*pi/n) for i in range(n)]
def side_mesh(n, ap, z0, z1, panels, sill, uv, name, beam=.34, rail=False, zr=None):
    """정자의 한 면: 기둥 하나, 문짝, 창방, 낙양각"""
    g = Geo(); t = tan_(pi/n); w = ap*t; g.lathe('Deco', [(.13, z0), (.12, z1)], 8, (w, ap), 'red'); T = lambda u, o, z: (u, ap+o, z)
    g.quad('Deco', [T(-w, .09, z1-beam), T(w, .09, z1-beam), T(w, .09, z1), T(-w, .09, z1)], uvr('beam')); g.solid('verm', [T(-w, .09, z1-beam), T(w, .09, z1-beam), T(w, -.09, z1-beam), T(-w, -.09, z1-beam)], [[0, 1, 2, 3]]); g.quad('Deco', [T(-w, .0, z1), T(w, .0, z1), T(w, .0, z1+.4), T(-w, .0, z1+.4)], uvr('panel'))
    zt = z1-beam-.42; q = 2*(w-.12)/panels
    for z, h in ((z0, .12), (zt, .08)): frame(g, T, -w, w, z, h, .06)
    for i in range(panels): u = -w+.12+i*q; g.quad('Door2', [T(u+.01, 0, z0+sill), T(u+q-.01, 0, z0+sill), T(u+q-.01, 0, zt), T(u+.01, 0, zt)], uvr(uv)); g.quad('Door2', [T(u+.01, 0, zt+.08), T(u+q-.01, 0, zt+.08), T(u+q-.01, 0, z1-beam), T(u+.01, 0, z1-beam)], uvr('geumun', i/panels, 0, (i+1)/panels, 1)); post(g, T, u, z0+.1, z1-beam, .05, .035, 'frame')
    if sill > .15: g.solid('frame', [T(-w, .0, z0+.1), T(w, .0, z0+.1), T(w, .0, z0+sill), T(-w, .0, z0+sill)], [[0, 1, 2, 3]])
    for s in (1, -1): p = [(0, 0), (-.55, 0), (-.48, -.12), (-.30, -.17), (-.20, -.36), (0, -.42)]; g.add('Deco', [(s*(w-.10+u), ap+.05, z1-beam+z) for u, z in p], [list(range(6))], uvc('blue'))
    if rail:
        A, k = ap+.62, (ap+.62)*t; g.box('Maru', (-k, ap-.1, z0-.10), (k, A+.06, z0-.02), skip='-y'); g.solid('red', [(-k, A+.06, z0-.24), (k, A+.06, z0-.24), (k, A+.06, z0), (-k, A+.06, z0)], [[0, 1, 2, 3]]); g.tube('Deco', [(-k, A, z0+.62), (k, A, z0+.62)], .035, 6, 'red'); g.tube('Deco', [(-k, A, z0+.42), (k, A, z0+.42)], .025, 5, 'red'); g.quad('Deco2', [(-k, A, z0+.02), (k, A, z0+.02), (k, A, z0+.34), (-k, A, z0+.34)], uvr('wanjaR', 0, .2, 1, .8)); g.lathe('Deco', [(.04, z0), (.04, z0+.78), (.06, z0+.82), (.01, z0+.88)], 6, (k, A), 'red'); [g.box('Deco', (u-.025, A-.025, z0), (u+.025, A+.025, z0+.62), 'red', skip='-z +z') for u in np.linspace(-k, k, 6)[1:-1]]
    return g.mesh(name)
def tan_(a): return sin(a)/cos(a)
def finial(g, x, y, z, h=1.5): g.lathe('Granite', [(.34, z-.2), (.40, z+.10), (.24, z+.22), (.33, z+.42), (.30, z+.62), (.16, z+.72), (.20, z+.86), (.12, z+h*.8), (.02, z+h)], 12, (x, y))
def hyangwon(HX, HYY):
    """향원정: 육각 두 층. 아래층은 창호, 위층은 마루와 난간"""
    a0 = 0; z = .55; g = Geo(); g.lathe('Granite', [(4.55, .0), (4.55, z-.14), (4.65, z-.14), (4.65, z), (.01, z)], 6, (HX, HYY), smooth=False, a0=pi/2-pi/6); g.lathe('Dark', [(2.9, z), (2.9, 9.3)], 6, (HX, HYY), smooth=False, a0=pi/2-pi/6); finial(g, HX, HYY, 11.4, 1.7)
    [g.box('Granite', (HX-.9, HYY-4.5-.3*(3-i), .1), (HX+.9, HYY-3.7, .1+.15*i), skip='-z') for i in range(1, 4)]; place(g.mesh('HyangBase'), (0, 0, 0))
    poly_put(side_mesh(6, 3.05, z, z+2.75, 4, .62, 'wanja', 'HyangSide1', rail=False), 6, HX, HYY, 0, a0); poly_put(side_mesh(6, 2.75, 5.35, 8.15, 4, .60, 'wanja', 'HyangSide2', rail=True), 6, HX, HYY, 0, a0)
    poly_put(sector(6, 4.55, 3.0, 3.75, 5.10, 3.86, 3.1, name='HyangRoof1'), 6, HX, HYY, 0, a0); poly_put(sector(6, 4.35, .28, 8.65, 11.45, 8.82, 2.8, .42, name='HyangRoof2'), 6, HX, HYY, 0, a0); SOLID.append([HX, HYY, 3.4, 3.1, 0, 0, 12])
def bridge(a, b):
    """취향교: 흰 칠을 한 나무 무지개다리 (2021년에 북쪽으로 되살린 모습)"""
    g = Geo(); a, b = Vector((*a, 0)), Vector((*b, 0)); d = (b-a).normalized(); s = Vector((-d.y, d.x, 0)); L = (b-a).length; n = 26; Z = lambda t: .22+1.55*sin(t*pi)**.9 if 0 < t < 1 else .22; q = [a.lerp(b, t/n)+Vector((0, 0, Z(t/n))) for t in range(n+1)]; U = Vector((0, 0, 1))
    for i, (p, r) in enumerate(zip(q, q[1:])):
        g.add('White', [p-s*.85, r-s*.85, r+s*.85, p+s*.85, p-s*.85-U*.07, r-s*.85-U*.07, r+s*.85-U*.07, p+s*.85-U*.07], [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [3, 2, 6, 7]])
        for e in (-.88, .88):
            for h, w, t in ((-.02, .12, .30), (1.0, .10, .09), (.62, .05, .06), (.30, .05, .06)): g.bar('White', p+s*e+U*h, r+s*e+U*h, w, t)
            if i % 2 == 0: g.box('White', tuple(p+s*e-Vector((.055, .055, .1))), tuple(p+s*e+Vector((.055, .055, 1.10))), skip='-z')
            g.bar('White', p+s*e+U*(.30 if i % 2 else .62), r+s*e+U*(.62 if i % 2 else .30), .035, .04)
    for k in (4, 9, 13, 17, 22):      # 물속의 다리 기둥
        c = q[k]; [g.lathe('White', [(.13, -1.7), (.11, c.z-.2)], 8, ((c+s*e).x, (c+s*e).y)) for e in (-.7, .7)]; g.bar('White', c-s*1.0-U*.32, c+s*1.0-U*.32, .16, .18); g.bar('White', Vector(((c-s*.7).x, (c-s*.7).y, -.7)), c+s*.7-U*.45, .07, .08); g.bar('White', Vector(((c+s*.7).x, (c+s*.7).y, -.7)), c-s*.7-U*.45, .07, .08)
    place(g.mesh('Chwihyanggyo'), (0, 0, 0)); return a, b
def palujeong(x, y, a):
    """팔우정: 팔각 두 층. 아래는 기둥만, 위는 유리창"""
    a0 = a; g = Geo(); g.lathe('Granite', [(3.7, 0), (3.7, .62), (3.85, .62), (3.85, .80), (.01, .80)], 8, (x, y), smooth=False, a0=a0+pi/2-pi/8); g.lathe('Dark', [(1.4, .8), (1.4, 4.2)], 8, (x, y), smooth=False, a0=a0+pi/2-pi/8); g.lathe('Dark', [(2.35, 4.2), (2.35, 7.3)], 8, (x, y), smooth=False, a0=a0+pi/2-pi/8); finial(g, x, y, 9.2, 1.4); place(g.mesh('PaluBase'), (0, 0, 0))
    q = Geo(); t = tan_(pi/8); ap = 2.75; w = ap*t; q.lathe('Deco', [(.14, .8), (.13, 3.75)], 8, (w, ap), 'red'); q.quad('Deco', [(-w, ap+.08, 3.42), (w, ap+.08, 3.42), (w, ap+.08, 3.78), (-w, ap+.08, 3.78)], uvr('beam')); q.solid('noerok', [(-w, ap, 3.78), (w, ap, 3.78), (w, ap, 4.2), (-w, ap, 4.2)], [[0, 1, 2, 3]])
    N = 13; T = np.linspace(-1, 1, N); W = lambda u: .16+.62*max(0, abs(u)-.55)**1.0*1.4+.05*abs(sin(u*14)); q.add('Deco', [(u*(w-.1), ap+.03, 3.44) for u in T]+[(u*(w-.1), ap+.03, 3.44-W(u)) for u in T], [[i, i+1, N+i+1, N+i] for i in range(N-1)], [[(uvr('nakyang')[0][0]+(uvr('nakyang')[1][0]-uvr('nakyang')[0][0])*c/N, uvr('nakyang')[2 if e else 0][1]) for c, e in ((i, 1), (i+1, 1), (i+1, 0), (i, 0))] for i in range(N-1)]); q.box('Maru', (-w, 1.2, 4.05), (w, ap, 4.15)); poly_put(q.mesh('PaluSide1'), 8, x, y, 0, a0)
    poly_put(sector(8, 3.75, 2.4, 4.25, 5.15, 4.34, 2.8, .25, name='PaluRoof1', ridge_=True), 8, x, y, 0, a0); poly_put(side_mesh(8, 2.4, 5.1, 7.25, 3, .5, 'wanja', 'PaluSide2', .28), 8, x, y, 0, a0); poly_put(sector(8, 3.6, .3, 7.62, 9.3, 7.76, 2.45, .30, name='PaluRoof2'), 8, x, y, 0, a0); SOLID.append([x, y, 2.6, 2.6, 0, 0, 10])
def jibokjae(i, spec, G):
    """집옥재: 양옆이 벽돌인 청나라풍 서재. 둥근 창과 반달 창, 용마루 끝의 이무기 장식"""
    q = hall(i, spec, G, front='door', back='wall', ends='wall', nx=5, steps=[], brickw=True); g = Geo(); wx, wy, zf, zt = q['wx'], q['wy'], spec[6], q['zt']
    for s in (1, -1):      # 벽돌 옆벽과 창
        x = s*(wx+.22); P = lambda y, z, t=0: (x+s*t, y, z); n = 6
        for k in range(n):
            y0, y1 = -wy-.35+(2*wy+.7)*k/n, -wy-.35+(2*wy+.7)*(k+1)/n; g.quad('Deco2', [P(y0, zf), P(y1, zf), P(y1, zf+(zt-zf)*.5), P(y0, zf+(zt-zf)*.5)], uvr('hwabang', 0, .55, 1, 1)); g.quad('Deco2', [P(y0, zf+(zt-zf)*.5), P(y1, zf+(zt-zf)*.5), P(y1, zt+.5), P(y0, zt+.5)], uvr('hwabang', 0, .55, 1, 1))
        for e in (1, -1): g.box('Deco2', (min(s*(wx-.5), x), e*(wy+.18)-.18, zf), (max(s*(wx-.5), x), e*(wy+.18)+.18, zt+.45), 'c_graybrick', skip='-z')
        for yc, R, half in ((-wy*.52, 1.0, True), (wy*.0, 1.15, False), (wy*.52, 1.0, True)):
            A = np.linspace(0, pi if half else 2*pi, 15 if half else 25); c = [(yc+cos(t)*R, zf+2.3+sin(t)*R) for t in A]; g.add('Deco2', [P(yc, zf+2.3, .06)]+[P(y, z, .06) for y, z in c], [[0, j+1, j+2] for j in range(len(c)-1)], [[(lambda p: (uvr('wanja')[0][0]+(uvr('wanja')[1][0]-uvr('wanja')[0][0])*((p[0]-yc)/R*.48+.5), uvr('wanja')[0][1]+(uvr('wanja')[2][1]-uvr('wanja')[0][1])*((p[1]-zf-2.3)/R*.48+.5)))(p) for p in ((yc, zf+2.3), c[j], c[j+1])] for j in range(len(c)-1)]); g.tube('Deco', [P(y, z, .08) for y, z in c], .09, 6, 'red'); half and g.bar('Deco', P(yc-R, zf+2.36, .08), P(yc+R, zf+2.36, .08), .16, .14, 'red')
    zr = q['ze']+q['h']
    for s in (1, -1): silhouette(g, [(-.6, 0), (.35, 0), (.62, .3), (.55, .8), (.85, 1.1), (.70, 1.5), (.30, 1.42), (.36, 1.1), (.05, .95), (-.15, .6), (-.6, .5)], (s*(q['X']-.55), 0, zr+.35), (s, 0, 0), .30, 'tile', sc=.95)
    b = wy+.75      # 앞의 넓은 계단과 답도
    for u, w in ((0, 6.4),): n = 8; h = zf/n; [g.box('Granite', (-w/2, -b-(n-k)*.34, -.2), (w/2, -b, k*h), skip='-z') for k in range(1, n)]; g.add('Stone', [(-.9, -b-n*.34-.1, .05), (.9, -b-n*.34-.1, .05), (.9, -b+.05, zf+.1), (-.9, -b+.05, zf+.1)], [[0, 1, 2, 3]]); [g.add('Granite', [(e*w/2+t, y, z) for t in (-.18, .18) for y, z in ((-b, -.1), (-b-n*.34-.3, -.1), (-b-n*.34-.3, .35), (-b, zf+.28))], [[0, 1, 2, 3], [7, 6, 5, 4], [1, 5, 6, 2], [2, 6, 7, 3]]) for e in (1, -1)]
    s = place(jib_sign(), q['M'] @ Vector((0, -wy-.62, zt-.35)), q['rz']); s.rotation_euler.x = -.16; place(g.mesh('Jibokjae'), q['M'].translation, q['rz'])
def jib_sign():
    return sign('SignJibokjae', '集玉齋', 2.34, .74)
# ───────────────────────────── 꽃담과 굴뚝
def cball(g, m, col, c, r, sub):      # 한 가지 색의 공
    n = len(g.b[m]['uv']) if m in g.b else 0; ball(g, m, c, r, sub); u = g.b[m]['uv']; u[n:] = [uvc(col)]*(len(u)-n)
def yeonga(g, x, y, z, s=1.):      # 굴뚝 위의 작은 기와집 모양 연가
    g.box('Deco2', (x-.13*s, y-.13*s, z), (x+.13*s, y+.13*s, z+.26*s), 'c_graybrick', skip='-z'); g.lathe('Deco', [(.25*s, z+.24*s), (.08*s, z+.44*s), (.05*s, z+.46*s), (.07*s, z+.54*s), (.01, z+.62*s)], 4, (x, y), 'tile', a0=pi/4, smooth=False); [g.box('Dark', (x+a*.131*s-.05*s*abs(b)-.004*abs(a), y+b*.131*s-.05*s*abs(a)-.004*abs(b), z+.05*s), (x+a*.131*s+.05*s*abs(b)+.004*abs(a), y+b*.131*s+.05*s*abs(a)+.004*abs(b), z+.18*s)) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
def tiny_roof(g, x0, x1, y, z, w=.55): wallcap(g, (x0, y), (x1, y), z, w, .26, .34)
def sipjang_chimney(x, y, rz):
    """자경전 십장생 굴뚝: 너비 약 3.8m, 높이 약 2.4m의 담 모양 굴뚝에 연가 열 개"""
    g = Geo(); g.box('Granite', (-2.05, -.45, -.1), (2.05, .45, .28)); g.box('Deco2', (-1.95, -.33, .28), (1.95, .33, 2.25), 'c_brick', skip='-z')
    for s in (1, -1): g.quad('Deco2', [(-s*1.95, -s*.335, .28), (s*1.95, -s*.335, .28), (s*1.95, -s*.335, .62), (-s*1.95, -s*.335, .62)], uvr('kkot', 0, 0, 1, .17)); g.quad('Deco2', [(-s*1.95, -s*.335, .62), (s*1.95, -s*.335, .62), (s*1.95, -s*.335, 1.95), (-s*1.95, -s*.335, 1.95)], uvr('sipjang')); g.quad('Deco2', [(-s*1.95, -s*.335, 1.95), (s*1.95, -s*.335, 1.95), (s*1.95, -s*.335, 2.25), (-s*1.95, -s*.335, 2.25)], uvr('kkot', 0, .82, 1, 1)); g.quad('Deco2', [(s*1.955, -s*.33, .28), (s*1.955, s*.33, .28), (s*1.955, s*.33, 2.25), (s*1.955, -s*.33, 2.25)], uvr('amisan'))
    tiny_roof(g, -2.0, 2.0, 0, 2.25); [yeonga(g, -1.7+i*3.4/9, 0, 2.62) for i in range(10)]; place(g.mesh('SipjangChimney'), (x, y, 0), rz); SOLID.append([x, y, 2.3, .8, rz, 0, 3])
def flower_wall(pts):
    """자경전 서쪽 꽃담"""
    g = Geo(); g.box('Stone', (-1.37, -.30, -.2), (1.37, .30, .42), skip='-z -x +x'); [g.quad('Deco2', [(-s*1.37, -s*.24, .42), (s*1.37, -s*.24, .42), (s*1.37, -s*.24, 1.90), (-s*1.37, -s*.24, 1.90)], uvr('kkot')) for s in (1, -1)]; wallcap(g, (-1.37, 0), (1.37, 0), 1.90, .55, .274, .40); me = g.mesh('FlowerWall')
    for a, b in zip(pts, pts[1:]): L = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(L/2.74)); r = atan2(b[1]-a[1], b[0]-a[0]); [place(me, (a[0]+(b[0]-a[0])*(i+.5)/n, a[1]+(b[1]-a[1])*(i+.5)/n, 0), r, (L/n/2.74, 1, 1)) for i in range(n)]; SOLID.append([(a[0]+b[0])/2, (a[1]+b[1])/2, L/2, .6, r, 0, 2.6])
def amisan(x, y):
    """교태전 뒤 아미산: 장대석으로 네 단을 쌓은 꽃동산과 육각 굴뚝 넷"""
    g = Geo(); W = 13.5; D = [0, 3.2, 6.4, 9.4, 12.6]; H = .78
    for i in range(4): g.box('Stone', (-W, D[i], -.2 if i == 0 else i*H-.05), (W, D[4]+.4, (i+1)*H-.14), skip='-z +z'); g.box('Granite', (-W-.05, D[i]-.05, (i+1)*H-.14), (W+.05, D[i]+.34, (i+1)*H), skip='-z'); g.quad('Grass', [(-W, D[i]+.3, (i+1)*H-.03), (W, D[i]+.3, (i+1)*H-.03), (W, D[i+1], (i+1)*H-.03), (-W, D[i+1], (i+1)*H-.03)])
    r = np.random.default_rng(6)
    for i in range(46):      # 화초와 떨기나무
        k = r.integers(4); u, v = r.uniform(-W+1, W-1), r.uniform(D[k]+.7, D[k+1]-.5); q = r.uniform(.28, .55)
        if k == 1 and min(abs(u-c) for c in (-7.5, -2.5, 2.5, 7.5)) < 1.6: continue
        cball(g, 'Deco2', 'c_moss', (u, v, (k+1)*H+q*.5), (q, q, q*.8), 2); [cball(g, 'Deco', ('pink', 'verm', 'white')[i % 3], (u+r.normal()*q*.5, v+r.normal()*q*.5, (k+1)*H+q*1.05), (.08, .08, .07), 1) for _ in range(5)] if i % 2 else None
    for u, v in ((-5, D[0]+1.8), (5, D[0]+1.8), (0, D[2]+1.6)): z = H*(1 if v < 3 else 3); g.lathe('Granite', [(.02, z), (.32, z), (.24, z+.2), (.30, z+.42), (.62, z+.52), (.66, z+.78), (.52, z+.80), (.46, z+.62), (.02, z+.60)], 10, (u, v))      # 석지
    q = Geo(); q.lathe('Granite', [(.86, 0), (.86, .22)], 6, smooth=False); a = [(.76*cos(k*pi/3), .76*sin(k*pi/3)) for k in range(7)]
    for (p, s), (u, v) in zip(a, a[1:]): q.quad('Deco2', [(p, s, .2), (u, v, .2), (u, v, 2.45), (p, s, 2.45)], uvr('amisan')); q.quad('Deco', [(p*1.12, s*1.12, 2.42), (u*1.12, v*1.12, 2.42), (u*1.12, v*1.12, 2.62), (p*1.12, s*1.12, 2.62)], uvc('noerok')); q.quad('Deco', [(p*1.12, s*1.12, 2.42), (u*1.12, v*1.12, 2.42), (u*.9, v*.9, 2.42), (p*.9, s*.9, 2.42)], uvc('brown'))
    q.lathe('TileF', [(1.12, 2.62), (.7, 2.92), (.05, 3.06)], 6, smooth=False); q.b['TileF']['uv'] = [(v[0]*1.6, v[1]*1.6) for v in [(p[0], p[1]) for f in q.b['TileF']['f'] for p in [np.concatenate(q.b['TileF']['v'])[j] for j in f]]]; [yeonga(q, cos(k*pi/2+.8)*.34, sin(k*pi/2+.8)*.34, 2.86, 1.05) for k in range(4)]; q = q.mesh('AmisanChimney')
    for u in (-7.5, -2.5, 2.5, 7.5): place(q, (x+u, y+D[1]+1.6, 2*H-.03), .3*u)
    place(g.mesh('Amisan'), (x, y, 0)); SOLID.append([x, y+6.4, W+.3, 6.6, 0, 0, 3.4])
