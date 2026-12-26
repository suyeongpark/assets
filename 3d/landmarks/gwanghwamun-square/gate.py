"""광화문과 월대, 해치상, 궁궐 담, 그 뒤로 보이는 큰 전각.
  3d/landmarks/gyeongbokgung/palace.py의 gwanghwamun, frame_fill, gate_extras, palace_walls, lhall을 가져와 이 모델에 맞게 줄였다.
  자리는 광화문의 가운데가 원점이고, 궁궐 바닥을 찻길보다 GATE만큼 높였다."""
from kit import *
from site_plan import GATE
BR5 = bracket(5)
GY = 6.6; GX = 15.45; ZS, ZP = 7.9, 9.1; PLZ = -.9
ground = lambda x, y: PLZ*(lambda t: t*t*(3-2*t))(min(1, max(0, (-8-y)/44)))      # 광화문 앞에서 사직로로 낮아지는 땅
def gwanghwamun():
    g = Geo(); ar = [(0, arch(5.54, 5.39)), (9.4, arch(4.46, 4.92))]; xs = sorted(set([0., GX]+[round(c+x, 4) for c, p in ar for x, _ in p if c+x >= 0]))
    def top(x):
        for c, p in ar:
            if abs(x-c) < p[-1][0]-1e-3: return max(0, np.interp(x-c, [q[0]+1e-6*i for i, q in enumerate(p)], [q[1] for q in p]))
    for a, b in zip(xs, xs[1:]):
        t = top((a+b)/2); za, zb = (0, 0) if t is None else [next(np.interp(x-c, [q[0]+1e-6*i for i, q in enumerate(p[1:-1])], [q[1] for q in p[1:-1]]) for c, p in ar if abs((a+b)/2-c) < p[-1][0]) for x in (a, b)]
        g.add('Stone', [(a, GY, za), (b, GY, zb), (b, GY-.12, ZS), (a, GY-.12, ZS)], [[0, 1, 2, 3]], [[(a/3.6, za/2.4), (b/3.6, zb/2.4), (b/3.6, ZS/2.4), (a/3.6, ZS/2.4)]])
    g.add('Stone', [(GX, 0, 0), (GX, GY, 0), (GX-.12, GY-.12, ZS), (GX-.12, 0, ZS)], [[0, 1, 2, 3]], [[(0, 0), (GY/3.6, 0), (GY/3.6, ZS/2.4), (0, ZS/2.4)]])
    for c, p in ar:
        q = [(c+x, z) for x, z in p if c+x >= -1e-6]; n = len(q); cum = np.concatenate([[0], np.cumsum([hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(q, q[1:])])]); mid = np.array([c, p[1][1]])
        v = [(x, y, z) for x, z in q for y in (GY+.05, 0)]; g.add('Stone', v, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n-1)], [[(GY/3.6, cum[i]/2.4), (0, cum[i]/2.4), (0, cum[i+1]/2.4), (GY/3.6, cum[i+1]/2.4)] for i in range(n-1)])
        # 홍예석
        o = []
        for x, z in q: d = np.array([x-c, z-mid[1]]) if z > mid[1] else np.array([x-c, 0.]); d = d/(np.linalg.norm(d)+1e-9); o.append((max(x+d[0]*.72, 0), z+d[1]*.72))
        v = [(x, GY+.05, z) for x, z in q]+[(x, GY+.05, z) for x, z in o]+[(x, GY-.05, z) for x, z in o]
        for i in range(n-1): k = .93+.10*((i*7) % 5)/5; g.add('Granite', [v[i], v[i+1], v[i+1+n], v[i+n], v[i+n], v[i+1+n], v[i+1+2*n], v[i+2*n]], [[0, 1, 2, 3], [4, 5, 6, 7]])
        for i in range(1, n-1): a, b = Vector(v[i]), Vector(v[i+n]); d = Vector((b.z-a.z, 0, -(b.x-a.x))).normalized()*.012; g.solid('tile', [a-d+Vector((0, .004, 0)), a+d+Vector((0, .004, 0)), b+d+Vector((0, .004, 0)), b-d+Vector((0, .004, 0))], [[0, 1, 2, 3]], m='Deco')
        ztop = max(z for _, z in q); [ball(g, 'Granite', (c+x if c else abs(x), GY+.14, ztop+.42+z), (r, .16, r)) for x, z, r in ((0, 0, .26), (.13, .13, .10), (0, -.12, .13))]
    g.box('Granite', (0, 0, ZS), (GX+.06, GY+.06, ZS+.16), skip='-x -y'); w = 2.13      # 여장
    for i in range(7):
        n = 'parapet2' if i % 4 == 0 else 'parapet'; a, b = max(0, i*w-w/2), i*w+w/2; g.quad('Deco', [(a, GY-.12, ZS+.16), (b, GY-.12, ZS+.16), (b, GY-.12, ZP), (a, GY-.12, ZP)], uvr(n, .5 if i == 0 else 0, 0, 1, 1))
    a = 6.5*w; g.quad('Deco', [(a, GY-.12, ZS+.16), (GX-.12, GY-.12, ZS+.16), (GX-.12, GY-.12, ZP), (a, GY-.12, ZP)], uvr('parapet', 0, 0, .22, 1))
    for i in range(3): a, b = i*w, (i+1)*w+(.09 if i == 2 else 0); g.quad('Deco', [(GX-.12, a, ZS+.16), (GX-.12, b, ZS+.16), (GX-.12, b, ZP), (GX-.12, a, ZP)], uvr('parapet'))
    for (x0, y0), (x1, y1) in (((0, GY-.42), (GX-.02, GY-.02)), ((GX-.42, 0), (GX-.02, GY-.42))): g.box('Deco', (x0, y0, ZP), (x1, y1, ZP+.12), 'tile'); g.box('Deco', (x0, y0+.1 if x0 == 0 else y0, ZP+.12), (x1-.1, y1-.1 if x0 == 0 else y1, ZP+.2), 'tile')
    g.box('Deco', (0, 0, ZS+.1), (GX-.4, GY-.4, ZS+.2), 'tile', skip='-x -y -z')      # 문루 바닥
    for x in (2.95, 6.3, 12.6): g.box('Granite', (x-.13, GY-.1, 7.05), (x+.13, GY+.62, 7.28)); ball(g, 'Granite', (x, GY+.62, 7.2), (.19, .22, .18))      # 석루조
    # 문루
    k = 24.6/77; xs, ys = [13.5*k, 38.5*k], [0, 10*k]; core(g, xs[-1]-.25, ys[-1]-.25, 8, 13.2); columns(g, xs, ys, 8.05, 9.72, .27, inner=[(xs[0], 0)]); band(g, xs, ys, 9.15, .55, .22, 1.75); frame_fill(g, xs, ys, 8.1, 9.15)
    build_roof(g, Roof('skirt', 17.5, 8.25, 1.1, 1.0, 11.85, 1.55, zr=13.62, xi=11.85, yi=2.75), 12.15, xs[-1]+.72, ys[-1]+.72)
    xu, yu = [13.5*k, 11.7], [0, 2.6]; core(g, xu[-1]-.2, yu[-1]-.2, 13.2, 17.3); columns(g, xu, yu, 13.5, 15.2, .24, base=False); windows(g, xu, yu, 13.98, 14.52); band(g, xu, yu, 14.66, .54, .22, 1.75)
    build_roof(g, Roof('hip', 16.6, 7.45, 1.0, 1.0, 16.75, 2.05, zr=20.25, xi=9.2, sag=.42), 17.4, xu[-1]+.72, yu[-1]+.72)
    quarter(g.mesh('Gwanghwamun'), (0, 0, 0)); set_brackets(BR5, xs, ys, 9.92, (0, 0, 0)); set_brackets(BR5, xu, yu, 15.42, (0, 0, 0))
    s = place(sign('SignGwanghwamun', '光化門', 4.1, 1.18), (0, -(yu[-1]+1.62), 15.98)); s.rotation_euler.x = -.20
def frame_fill(g, xs, ys, z0, z1):
    for T, cols in faces(xs, ys):
        for a, b, half in edge_bays(cols): n = 3 if half else 6; leaf.kind = 'window'; leaf(g, T, a, b, z0, z1, n); [post(g, T, a+(b-a)*i/n, z0, z1, .12) for i in range(n+1)]
def gate_extras():
    g = Geo()
    for c, w, h in ((0, 5.54, 5.39), (9.4, 4.46, 4.92), (-9.4, 4.46, 4.92)):      # 활짝 열린 문짝
        for s in (1, -1):
            x = c+s*(w/2-.12)
            for j in range(3): a, b = j*(h*.80)/3, (j+1)*(h*.80)/3; [g.quad('Deco', [(x-s*e, 1.2, a+.05), (x-s*e, 1.2+w*.46, a+.05), (x-s*e, 1.2+w*.46, b+.05), (x-s*e, 1.2, b+.05)], uvr('gate')) for e in (0, .12)]
            g.box('Deco', (min(x, x-s*.12), 1.16, .05), (max(x, x-s*.12), 1.2, h*.8+.05), 'brown')
        g.box('Deco', (c-w/2, 1.0, h*.80+.05), (c+w/2, 1.25, h*.80+.35), 'red'); g.box('Granite', (c-w/2, .9, 0), (c+w/2, 1.3, .06))
    for s in (1, -1):      # 양옆 날개벽
        a, b = sorted((s*GX, s*20.6)); g.box('Stone', (a, -2.4, -.1), (b, 2.4, 6.3)); g.box('Deco', (a, -2.5, 6.3), (b, 2.5, 6.42), 'tile'); g.box('Sago', (a, -2.35, 6.42), (b, -2.05, 7.05)); g.box('Sago', (a, 2.05, 6.42), (b, 2.35, 7.05))
        for y in (-2.2, 2.2): wallcap(g, (a, y), (b, y), 7.05, .42)
    # 월대: 길이 48.7, 너비 29.7
    y1, y0, X = -GY, -GY-48.7, 14.85; run = 1.7; ye = y0+run; g.box('Stone', (-X, ye, PLZ-.1), (X, y1, .04), skip='+z'); g.quad('Paving', [(-X, ye, .04), (X, ye, .04), (X, y1, .04), (-X, y1, .04)]); g.box('Granite', (-3.5, ye, .03), (3.5, y1, .075)); g.box('Granite', (-4.0, ye, .03), (-3.5, y1, .13)); g.box('Granite', (3.5, ye, .03), (4.0, y1, .13))
    for x in (-X+.2, X-.2): g.box('Granite', (x-.28, ye, .03), (x+.28, y1, .14))
    for i in range(5): z = .04-.188*(i+1); [g.box('Granite', (a, ye-.34*(i+1), PLZ-.1), (b, ye-.34*i, z+.188-.0-.188*(0)), skip='-z') for a, b in ((-X, -4.1), (-3.4, 3.4), (4.1, X))]
    for x in (-3.75, 3.75, -X+.2, X-.2): p = [(x+t, y, z) for t in (-.3, .3) for y, z in ((ye+.05, PLZ-.05), (ye-1.95, PLZ-.05), (ye-1.95, PLZ+.25), (ye+.05, .16))]; g.add('Granite', p, [[0, 1, 2, 3], [7, 6, 5, 4]]+[[i, (i+1) % 4, (i+1) % 4+4, i+4] for i in range(4)])
    for s in (1, -1):
        x = s*(X-.2); n = 19; Y = np.linspace(ye+.1, y1-.3, n+1)
        for i, y in enumerate(Y): place(LOTUS, (x, y, .12)); place(VASE, (x, (y+Y[i+1])/2, .12), pi/2, (.9, .9, .84)) if i < n else None
        g.tube('Granite', [(x, Y[0], .84), (x, Y[-1], .84)], .125, 8)
        m = Geo(); z0 = ground(0, -50); m.box('Granite', (-1.55, -1.0, z0-.1), (1.55, 1.0, z0+.22)); m.box('Granite', (-1.3, -.78, z0+.2), (1.3, .78, z0+1.0)); prof = [(1.05, z0+1.0), (1.18, z0+1.08), (1.18, z0+1.22), (1.02, z0+1.32), (.98, z0+1.55), (1.16, z0+1.66), (1.2, z0+1.85), (.02, z0+1.85)]; m.lathe('Granite', [(r*2**.5, z) for r, z in prof], 4, sc=(1.18, .72), a0=pi/4, smooth=False); place(m.mesh('HaetaePedestal'), (s*24, -50, 0)); place(HAETAE, (s*24+s*.1, -50, z0+1.84), 0, (-s*1.05, 1.05, 1.05))
    place(g.mesh('GwanghwamunWoldae'), (0, 0, 0))
WALL_L = 3.0
def palace_walls():
    g = Geo(); g.box('Stone', (-1.5, -.48, -1.9), (1.5, .48, .75), skip='-z -x +x'); g.box('Sago', (-1.5, -.42, .75), (1.5, .42, 4.25), skip='-z -x +x'); wallcap(g, (-1.5, 0), (1.5, 0), 4.25, .92); [g.box('Deco', (x-.07, -.86, 4.12), (x+.07, .86, 4.26), 'red') for x in np.arange(-1.29, 1.5, .43)]; me = g.mesh('PalaceWall'); e = Geo(); e.box('Sago', (-.03, -.42, -.5), (.03, .42, 4.25)); e.add('Deco', [(x, y, z) for x in (-.04, .04) for y, z in ((-.9, 4.2), (.9, 4.2), (.45, 4.62), (0, 4.95), (-.45, 4.62))], [[0, 1, 2, 3, 4], [5, 6, 7, 8, 9]], uvc('tile')); e = e.mesh('WallEnd')
    def line(pts, m=me, c=PALACE, z=0., steps=0, name=None):
        for a, b in zip(pts, pts[1:]):
            a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; n = max(1, round(L/WALL_L)); d = (b-a)/L; r = atan2(d.y, d.x)
            for i in range(n):
                zz = max(0, 1.05-.35*(i//4)) if steps else 0; place(m, a+d*(i+.5)*L/n+Vector((0, 0, z+zz)), r, (L/n/WALL_L, 1, 1), c, name)
                if steps and i % 4 == 3 and zz > 0: place(e, a+d*(i+1)*L/n+Vector((0, 0, z+zz)), r, 1., c)
    line([(20.6, 0), (98, 1)], steps=1); line([(-20.6, 0), (-55, -.5), (-120, 0)], steps=1); line([(98, 1), (134, 6), (157, 11), (180, 17), (202, 50), (217, 74)]); line([(-120, 0), (-196, 0), (-210, 9), (-217, 46)])
def lhall(w, d, kind, zf, hc, stone=False):
    g = Geo(); X, Y = max(w, d)/2, min(w, d)/2
    if kind == 'b':      # 박물관: 돌 벽, 어두운 창 띠, 얹은 지붕선
        g.box('Granite', (-X, -Y, -.3), (X, Y, hc), skip='-z'); g.box('Plaster', (-X-.3, -Y-.3, hc-.7), (X+.3, Y+.3, hc+.4)); g.box('Slab', (-X+.4, -Y+.4, hc+.3), (X-.4, Y-.4, hc+.45), skip='-z')
        for k in range(int(hc//4)): z = 1.2+k*4; g.box('Dark', (-X-.05, -Y+1.2, z), (X+.05, Y-1.2, z+1.7), skip='-z +z -y +y'); g.box('Dark', (-X+1.2, -Y-.05, z), (X-1.2, Y+.05, z+1.7), skip='-z +z -x +x')
        return g
    o = min(1.25, Y*.30); wx, wy = X-o, Y-o; zt = zf+hc; g.box('Stone', (-wx-.7, -wy-.7, -.3), (wx+.7, wy+.7, zf), skip='-z') if not stone else None; h = Y*(.62 if kind != 'm' else .56)+.25
    for F, L in ((lambda u, z: (u, -wy, z), wx), (lambda u, z: (wx, u, z), wy), (lambda u, z: (-u, wy, z), wx), (lambda u, z: (-wx, -u, z), wy)):
        n = max(1, round(2*L/3.4)); front = L == wx and F(0, 0)[1] < 0
        for i in range(n): a, b = -L+2*L*i/n, -L+2*L*(i+1)/n; g.quad('Wall', [F(a, zf), F(b, zf), F(b, zt), F(a, zt)], uvr('screen' if front else 'cwall'))
        for i in range(n+1): a = -L+2*L*i/n; q = [F(a-.15, zf), F(a+.15, zf), F(a+.15, zt), F(a-.15, zt)]; k = Vector(F(0, 0)).normalized()*.06; g.solid('red', [Vector(p)+k for p in q], [[0, 1, 2, 3]])
    lroof(g, X, Y, zt+.25, zt+.25+h, kind, .55, wx, wy, zt); return g
def tiers(x, y, w1, d1, w2, d2, zf, h1, h2, base=None):
    """지붕이 두 겹인 큰 전각(근정전, 흥례문 등)의 겉모습"""
    g = Geo()
    if base: a, b, h = base; g.box('Granite', (-a, -b, -.3), (a, b, h*.5)); g.box('Granite', (-a+3, -b+3, h*.5), (a-3, b-3, h)); [g.box('Granite', (s*a-.1, -b, h*.5), (s*a+.1, b, h*.5+.9)) for s in (1, -1)]; zf += h
    merge(g, lhall(w1, d1, 'h', zf, h1), 0, 0, 0, 0); merge(g, lhall(w2, d2, 'p', 0, h2, True), 0, 0, 0, zf+h1+d1*.13); place(g.mesh('PalaceHall'), (x, y, 0))
def build_gate():
    gwanghwamun(); gate_extras(); palace_walls()
    tiers(0, 114.8, 31, 15.5, 24, 9.5, .7, 5.2, 2.4); tiers(0, 201.5, 31, 15.5, 24, 9.5, 1.0, 5.2, 2.4)      # 흥례문, 근정문
    tiers(0, 291, 37, 27, 29, 18, .6, 7.2, 4.0, (30, 26, 2.6))      # 근정전
    g = Geo()      # 경회루: 돌기둥 위의 큰 팔작지붕
    for i in range(8):
        for j in range(6): a, b = -17+i*34/7, -14+j*28/5; g.box('Granite', (a-.4, b-.4, 0), (a+.4, b+.4, 4.6))
    g.box('Deco', (-17.6, -14.6, 4.6), (17.6, 14.6, 5.2), 'red'); merge(g, lhall(41, 34, 'p', 0, 4.4, True), 0, 0, 0, 5.2); place(g.mesh('Gyeonghoeru'), (-93.7, 418, 0))
    for o in PALACE.objects: o.location.z += GATE
