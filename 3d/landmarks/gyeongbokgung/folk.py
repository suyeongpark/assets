"""국립민속박물관. 자리와 바깥 크기는 OpenStreetMap 외곽선, 모양은 공개된 사진에서 잰 비율이다.
불국사 청운교와 백운교를 본뜬 계단과 돌 기단, 법주사 팔상전을 본뜬 다섯 층 탑,
화엄사 각황전을 본뜬 두 층 전각(북서), 금산사 미륵전을 본뜬 세 층 전각(동)으로 이루어진다."""
from kit import *
Z1, Z2, Z3 = 7., 11., 15.      # 세 단 기단의 높이
BASE = [(138.8, 582.4), (179.7, 582.4), (179.7, 613.9), (224, 613.9), (224, 673.9), (169.8, 673.9), (169.8, 692.3), (148.9, 692.3), (148.9, 710.1), (127.5, 710.1), (127.5, 713.5), (113.4, 713.5), (113.4, 625.1), (138.8, 625.1)]      # 맨 아랫단
T2, T3 = (142.7, 595.5, 175.2, 638), (146.5, 608.5, 171.8, 635); SX = 158.; TX, TY = 159.1, 623.9
box4 = lambda r: [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]
def light_vase():      # 난간의 하엽동자. 수가 많아 가볍게 만든다
    g = Geo(); g.lathe('Granite', [(.30, 0), (.32, .10), (.16, .26), (.18, .38), (.33, .52), (.28, .66)], 7, sc=(1, .45)); return g.mesh('FolkVase')
def post_mesh():
    g = Geo(); q = 2**.5; g.lathe('Granite', [(.17*q, -.1), (.17*q, .98), (.13*q, 1.02)], 4, a0=pi/4, smooth=False); g.lathe('Granite', [(.12, 1.0), (.20, 1.08), (.20, 1.18), (.12, 1.32), (.01, 1.40)], 8); return g.mesh('FolkPost')
def balustrade(g, a, b, z, zb=None, posts=(True, True), sp=2.0):
    a, b = Vector((*a, z)), Vector((*b, z if zb is None else zb)); L = (b-a).length
    if L < .5: return
    d = (b-a)/L; r = atan2(b.y-a.y, b.x-a.x); g.tube('Granite', [a+Vector((0, 0, .80)), b+Vector((0, 0, .80))], .125, 6); s = Vector((-d.y, d.x, 0)).normalized()*.17
    p = [q+t+Vector((0, 0, h)) for q in (a, b) for t in (-s, s) for h in (-.02, .10)]; g.add('Granite', p, [[0, 4, 5, 1], [2, 3, 7, 6], [1, 5, 7, 3]]); n = max(1, round(L/sp))
    for k in range(n): place(VASE_, a+d*(k+.5)*L/n+Vector((0, 0, .08)), r)
    m = max(1, round(L/8))
    for k in range(m+1):
        if 0 < k < m or posts[0] and k == 0 or posts[1] and k == m: place(POST_, a+d*k*L/m, r)
def terrace(g, poly, z0, z1, win=(), gaps={}, top=True, rough=False, rail=True):
    """돌 기단 한 단: 지대석, 판석 벽, 기둥돌, 넝쿨 띠, 갑석, 난간. gaps: 변 번호 -> 난간을 비울 구간(변의 처음부터 잰 거리)"""
    n = len(poly); H = z1-z0
    for i in range(n):
        a, b = Vector((*poly[i], 0)), Vector((*poly[(i+1) % n], 0)); L = (b-a).length; d = (b-a)/L; o = Vector((d.y, -d.x, 0)); P = lambda u, t, z: tuple(a+d*u+o*t+Vector((0, 0, z)))
        def slab(u0, u1, t, za, zb, m, uv=None):      # 바깥으로 t만큼 나온 띠
            g.add(m, [P(u0-t, t, za), P(u1+t, t, za), P(u1+t, t, zb), P(u0-t, t, zb), P(u1+t, -.02, zb), P(u0-t, -.02, zb), P(u1+t, -.02, za), P(u0-t, -.02, za)], [[0, 1, 2, 3], [3, 2, 4, 5], [1, 0, 7, 6]]+([[1, 6, 4, 2], [7, 0, 3, 5]] if uv is None else [])) if not uv else None
        W = [w for w in win if w[0] == i]; zb = z1-1.15; lo = z0+.55
        zs = [lo, *([W[0][3], W[0][4]] if W else []), zb]; cut = [0]+[x for w in W for x in (w[1], w[2])]+[L]
        for k, (za, zc) in enumerate(zip(zs, zs[1:])):
            for j in range(len(cut)-1):
                if W and k == 1 and j % 2: continue
                us = np.linspace(cut[j], cut[j+1], 2); g.quad('Stone' if rough and za < z0+H*.45 else 'WhiteG', [P(us[0], 0, za), P(us[1], 0, za), P(us[1], 0, zc), P(us[0], 0, zc)])
        for _, u0, u1, za, zc in W:      # 안으로 물러난 창
            q = .32; g.quad('Deco2', [P(u0, -q, za), P(u1, -q, za), P(u1, -q, zc), P(u0, -q, zc)], uvr('glass')); g.add('Granite', [P(u0, 0, za), P(u1, 0, za), P(u1, 0, zc), P(u0, 0, zc), P(u0, -q, za), P(u1, -q, za), P(u1, -q, zc), P(u0, -q, zc)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); slab(u0-.1, u1+.1, .10, za-.22, za, 'Granite')
        slab(0, L, .22, z0-.4, z0+.30, 'Granite'); slab(0, L, .12, z0+.30, lo, 'Granite')
        if rough: slab(0, L, .14, z0+H*.45-.12, z0+H*.45+.14, 'Granite')
        slab(0, L, .10, z1-1.28, z1-1.10, 'Granite'); m = max(1, round(L/6.2)); w = L/m
        for k in range(m): g.quad('Deco2', [P(k*w, .03, z1-1.10), P((k+1)*w, .03, z1-1.10), P((k+1)*w, .03, z1-.30), P(k*w, .03, z1-.30)], uvr('cloudband'))
        for k in range(m+1):      # 기둥돌
            u = min(L-.18, max(.18, k*w))
            if not any(w_[1]-.3 < u < w_[2]+.3 for w_ in W): p = [P(u-.24, 0, lo), P(u-.24, .11, lo), P(u+.24, .11, lo), P(u+.24, 0, lo), P(u-.24, 0, z1-1.28), P(u-.24, .11, z1-1.28), P(u+.24, .11, z1-1.28), P(u+.24, 0, z1-1.28)]; g.add('Granite', p, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6]])
        slab(0, L, .30, z1-.30, z1, 'Granite')
        if rail:
            at = lambda u: (a.x+d.x*u-o.x*.05, a.y+d.y*u-o.y*.05); c = [0]+[x for q in gaps.get(i, []) for x in q]+[L]
            for j in range(0, len(c), 2): balustrade(g, at(c[j]), at(c[j+1]), z1, posts=(True, j+2 < len(c) or c[j+1] < L-.01))
    if top:
        from mathutils.geometry import tessellate_polygon
        T = tessellate_polygon([[Vector((x, y, 0)) for x, y in poly]]); T = [t if (Vector((*poly[t[1]], 0))-Vector((*poly[t[0]], 0))).cross(Vector((*poly[t[2]], 0))-Vector((*poly[t[0]], 0))).z > 0 else t[::-1] for t in T]
        g.add('Paving', [(x, y, z1) for x, y in poly], [list(t) for t in T])
def flight(g, x, y0, z0, y1, z1, w, side='Granite'):
    """남쪽 y0,z0 에서 북쪽 y1,z1 로 오르는 계단과 양옆 소맷돌, 난간"""
    n = max(2, round((z1-z0)/.172)); h = (z1-z0)/n; r = (y1-y0)/n
    e, t = .035, .05      # 디딤돌이 앞으로 나온 길이와 그 두께. 아래 앞면은 어두운 돌이라 멀리서도 단이 보인다
    for i in range(n):
        a, z = y0+i*r, z0+i*h; q = lambda m, *p: g.quad(m, [(X, Y, Z) for (Y, Z), X in zip((p[0], p[0], p[1], p[1]), (x-w/2, x+w/2, x+w/2, x-w/2))])
        q('Stone', (a, z), (a, z+h-t)); q('Stone', (a, z+h-t), (a-e, z+h-t)); q('Granite', (a-e, z+h-t), (a-e, z+h)); q('Granite', (a-e, z+h), (a+r, z+h))
    for s in (-1, 1):
        X = x+s*(w/2+.2); v = [(X+t, y, z) for t in (-.22, .22) for y, z in ((y0-.4, z0-.4), (y0-.4, z0+.35), (y1, z1+.22), (y1+.3, z1+.22), (y1+.3, z0-.4))]; g.add('Granite', v, [[4, 3, 2, 1, 0], [5, 6, 7, 8, 9], [0, 1, 6, 5], [1, 2, 7, 6], [2, 3, 8, 7]])
        balustrade(g, (X, y0-.1), (X, y1), z0+.30, z1+.18, sp=2.2)
def storey(g, xs, ys, z0, sill, head, zb, H, s, doors_=None):
    """탑과 전각의 한 층: 기둥, 창, 창방과 평방, 공포. s: 공포의 크기"""
    columns(g, xs, ys, z0, zb+.3, .21, base=False, seg=10); core(g, xs[-1]-.2, ys[-1]-.2, z0-.3, zb+H+.6)
    if doors_: [frame(g, T, a, b, z0, .22) or frame(g, T, a, b, head, .14) or (setattr(leaf, 'kind', 'ttisal'), leaf(g, T, a+(0 if half else .2), b-.2, z0+.22, head, 1 if half else max(2, round((b-a)/.75)), m='Door2')) for T, c in faces(xs, ys) for a, b, half in edge_bays(c)]
    else: windows(g, xs, ys, sill, head, 1.35); [g.solid('white', [T(0, -.03, z0), T(c[-1], -.03, z0), T(c[-1], -.03, sill), T(0, -.03, sill)], [[0, 1, 2, 3]]) for T, c in faces(xs, ys)]
    band(g, xs, ys, zb, .36, .16, H, sp=1.2*s/.62 if s > .5 else 1., d=.12)
def brackets(xs, ys, z, loc, s, rz=0., sp=1.15):
    M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z'); put = lambda x, y, a, k=(1, 1, 1): place(BR5, M @ Vector((x, y, z)), a+rz, (s*k[0], s*k[1], s*k[2])); X, Y = xs[-1], ys[-1]
    for u in bracket_u(xs, sp)[1:-1]: put(u, Y, 0); put(u, -Y, pi)
    for u in bracket_u(ys, sp)[1:-1]: put(X, u, -pi/2); put(-X, u, pi/2)
    for sx in (1, -1):
        for sy in (1, -1): put(sx*X, sy*Y, atan2(-sx, sy), (.9, 1.38, 1))
def quarter_at(g, name, x, y, z, rz=0.):
    m = g.mesh(name)
    for sx in (1, -1):
        for sy in (1, -1): place(m, (x, y, z), rz, (sx, sy, 1))
bays = lambda half, n: [half*2/n*(i+.5) for i in range(n//2+1)] if n % 2 else [half*2/n*i for i in range(n//2+1)]
def cols_of(half, n): return [half*(2*i+1)/n for i in range((n+1)//2)] if n % 2 else [half*2*i/n for i in range(n//2+1)]
def pagoda():
    """다섯 층 탑. 위로 갈수록 몸체와 처마가 함께 줄고, 몸체가 아래 지붕 위에서 이어진다"""
    B = [6.1, 5.2, 4.0, 2.75, 1.9]; E = [8.7, 7.8, 6.35, 5.15, 4.15]; ZE = [3.05, 6.05, 8.85, 11.35, 13.75]; N = [5, 5, 3, 3, 1]; zt = 0.
    for i in range(5):
        g = Geo(); b, e, ze = B[i], E[i], ZE[i]; xs = cols_of(b, N[i]); s = .56; h = .80; zp = ze+.42; zb = zp-h-.52; last = i == 4
        if i == 0: g.box('Granite', (0, 0, -.1), (b+.9, b+.9, .28), skip='-x -y -z'); storey(g, xs, xs, .28, 0, zb-.02, zb, h, s, True)
        else: storey(g, xs, xs, zt-.45, zt+.12, zb-.06, zb, h, s)
        if last: R = Roof('hip', e, e, .45, .45, ze, .62, zr=ze+2.55, xi=.12, sag=0, step=.34)
        else: zt = ZE[i]+1.45; R = Roof('skirt', e, e, .55, .55, ze, .75, zr=zt, xi=B[i+1]+.12, yi=B[i+1]+.12, step=.34)
        build_roof(g, R, zp, b+.45, b+.45, japs=0, rs=.62, chw=0)
        quarter_at(g, f'FolkTower{i+1}', TX, TY, Z3); brackets(xs, xs, zb+.52, (TX, TY, Z3), s, sp=1.02)
    g = Geo(); z = ZE[4]+2.3; q = 2**.5      # 상륜부: 노반, 복발, 앙화, 보륜, 수연과 보주
    g.lathe('Granite', [(.72*q, z), (.72*q, z+.42), (.86*q, z+.46), (.86*q, z+.62), (.01, z+.62)], 4, a0=pi/4, smooth=False); g.lathe('Dark', [(.62, z+.60), (.60, z+.84), (.36, z+1.02), (.20, z+1.05), (.42, z+1.22), (.46, z+1.30), (.10, z+1.32), (.085, z+4.9), (.02, z+6.4)], 12)
    for k in range(7): r = .44-k*.034; g.lathe('Dark', [(r, z+1.62+k*.42), (r+.05, z+1.68+k*.42), (r, z+1.74+k*.42), (.09, z+1.68+k*.42)], 14)
    for a in range(4): c, s_ = cos(a*pi/2), sin(a*pi/2); g.add('Dark', [(c*.08, s_*.08, z+4.6), (c*.42, s_*.42, z+4.85), (c*.30, s_*.30, z+5.2), (c*.06, s_*.06, z+5.5)], [[0, 1, 2, 3]])
    ball(g, 'Dark', (0, 0, z+5.7), (.13, .13, .16)); place(g.mesh('FolkFinial'), (TX, TY, Z3))
def big_hall(name, x, y, rz, S):
    """여러 층 전각. S: 층마다 (몸 반너비 X,Y, 칸 X,Y, 처마 반너비 X,Y, 처마 높이)"""
    zt = 0.; n = len(S)
    for i, (bx, by, nx, ny, ex, ey, ze) in enumerate(S):
        g = Geo(); xs, ys = cols_of(bx, nx), cols_of(by, ny); s = .60; h = .86; zp = ze+.45; zb = zp-h-.52
        if i == 0: g.box('Granite', (0, 0, -.1), (bx+1.3, by+1.3, .5), skip='-x -y -z'); storey(g, xs, ys, .5, 0, zb-.02, zb, h, s, True)
        else: storey(g, xs, ys, zt-.45, zt+.14, zb-.06, zb, h, s)
        if i < n-1: zt = ze+1.9; R = Roof('skirt', ex, ey, .7, .7, ze, .95, zr=zt, xi=S[i+1][0]+.12, yi=S[i+1][1]+.12, step=.36)
        else: R = Roof('gable', ex, ey, .7, .7, ze, 1.1, zr=ze+ey*.56, xi=ex-ey*.50, xf=ex-ey*.50+.5, yi=ey*.55, sag=.22, step=.36)
        build_roof(g, R, zp, bx+.5, by+.5, japs=0, rs=.72, chw=.62); quarter_at(g, f'{name}{i+1}', x, y, Z1, rz); brackets(xs, ys, zb+.52, (x, y, Z1), s, rz)
def stairs_and_arch():
    g = Geo(); y0, y1 = 559.8, 575.; a = 2.9; w = 5.6; xf = a+.42+w/2      # 청운교·백운교 꼴: 홍예를 사이에 둔 두 갈래 계단
    for k in range(5): g.box('Granite', (SX-13+k*.35, y0-3.6+k*.36, -.3), (SX+13-k*.35, y0+.5, .15*(k+1)), skip='-z +y')      # 앞의 낮은 단
    for s in (-1, 1): flight(g, SX+s*xf, y0, .75, y1, Z1, w)
    X = xf+w/2+.46; ye = 582.5; A = arch(4.9, 5.6, 14); zt = Z1-.02
    for s, (u0, u1) in ((-1, (-a, a)),):      # 홍예 앞면과 안쪽
        p = A; g.add('WhiteG', [(SX-a, y1, 0), (SX+p[0][0], y1, 0), *[(SX+x, y1, z) for x, z in p[1:-1]], (SX+p[-1][0], y1, 0), (SX+a, y1, 0), (SX+a, y1, zt), (SX-a, y1, zt)], [[0, 1, 2, len(p)+3], *[[k, k+1, len(p)+3] for k in range(2, len(p)//2)], [len(p)//2, len(p)//2+1, len(p)+2, len(p)+3], *[[k, k+1, len(p)+2] for k in range(len(p)//2+1, len(p)-1)], [len(p)-1, len(p), len(p)+1, len(p)+2]])
        v = [(SX+x, y, z) for x, z in p for y in (y1, ye)]; g.add('Stone', v, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(p)-1)], None, False)
        o = [(SX+x*1.17, y1-.10, z if i in (0, len(p)-1) else z+.42*(z-3.15 > 0)*(z-3.15)/2.45) for i, (x, z) in enumerate(p)]; q = [(SX+x, y1-.10, z) for x, z in p]; m = len(p); g.add('Granite', q+o+[(x, y1, z) for x, _, z in o], [[i, i+1, m+i+1, m+i] for i in range(m-1)]+[[m+i, m+i+1, 2*m+i+1, 2*m+i] for i in range(m-1)])
    g.quad('Dark', [(SX-2.6, ye-.3, 0), (SX+2.6, ye-.3, 0), (SX+2.6, ye-.3, 5.8), (SX-2.6, ye-.3, 5.8)]); g.quad('Deco2', [(SX-1.9, ye-.34, .05), (SX+1.9, ye-.34, .05), (SX+1.9, ye-.34, 3.0), (SX-1.9, ye-.34, 3.0)], uvr('entry'))
    for s in (-1, 1):      # 계단 옆과 층계참의 옆벽, 옆으로 난 작은 홍예
        x = SX+s*X; g.quad('WhiteG', [(x, y1, -.3), (x, ye, -.3), (x, ye, zt), (x, y1, zt)]); q = arch(3.0, 4.3, 10); yc = (y1+ye)/2; g.add('Dark', [(x+s*.02, yc+u, z) for u, z in q], [list(range(len(q)))]); B = [(u*1.2, z+.34*(z > 0)) for u, z in q]; g.add('Granite', [(x+s*.12, yc+u, z) for u, z in q]+[(x+s*.12, yc+u, z) for u, z in B], [[i, i+1, len(q)+i+1, len(q)+i] for i in range(len(q)-1)])
        g.quad('WhiteG', [(SX+s*(a-.04), y0+.3, -.3), (SX+s*(a-.04), y1, -.3), (SX+s*(a-.04), y1, zt), (SX+s*(a-.04), y0+.3, .8)])
        v = [(x, y0, -.3), (x, y1, -.3), (x, y1, zt), (x, y0, .8)]; g.quad('WhiteG', v); balustrade(g, (x, y1+.2), (x, ye), Z1, posts=(False, True))
    g.box('Granite', (SX-X-.1, y1-.12, Z1-.34), (SX+X+.1, ye+.3, Z1), skip='-z'); balustrade(g, (SX-a, y1+.05), (SX+a, y1+.05), Z1)
    flight(g, SX, 584., Z1, T3[1]-.1, Z3, 6.2)
    for s in (-1, 1): g.add('WhiteG', [(SX+s*3.5, 584, Z1), (SX+s*3.5, T3[1], Z1), (SX+s*3.5, T3[1], Z3-.05), (SX+s*3.5, 584.3, Z1+.1)], [[0, 1, 2, 3]])
    place(g.mesh('FolkStair'), (0, 0, 0))
def canopy():
    g = Geo(); x0, y0, x1, y1 = 116.4, 610.5, 136.1, 625.4      # 서쪽 들머리의 넓은 차양과 유리문
    g.box('White', (x0, y0, 4.55), (x1, y1, 5.0)); g.box('Granite', (x0-.12, y0-.12, 4.98), (x1+.12, y1, 5.14)); [g.box('Slab', (x0+.4+i*2.42, y0+.4, 4.50), (x0+.55+i*2.42, y1-.2, 4.56), skip='+z') for i in range(8)]
    for x in (118.1, 134.5): g.lathe('White', [(.42, 0), (.42, 4.56)], 18, (x, 612.4)); g.lathe('Granite', [(.62, -.05), (.62, .14), (.44, .18)], 18, (x, 612.4))
    for k in range(4): g.box('Granite', (x0+1+k*.3, 617.5+k*.38, -.2), (x1-1-k*.3, y1, .15*(k+1)), skip='-z +y')
    for i in range(3): a = 118.6+i*5.4; g.box('Dark', (a, y1-.18, .6), (a+4.6, y1+.2, 4.1), skip='-z +y'); g.quad('Deco2', [(a+.1, y1-.20, .62), (a+4.5, y1-.20, .62), (a+4.5, y1-.20, 4.0), (a+.1, y1-.20, 4.0)], uvr('entry')); g.box('Granite', (a-.2, y1-.32, 4.0), (a+4.8, y1, 4.4))
    place(g.mesh('FolkCanopy'), (0, 0, 0))
    g = Geo(); g.box('White', (180, 611.2, 3.6), (188.6, 616, 4.1)); g.box('Dark', (180.2, 612.4, 0), (188.2, 614.2, 3.6), skip='-z'); g.quad('Deco2', [(180.2, 612.36, .05), (188.2, 612.36, .05), (188.2, 612.36, 3.4), (180.2, 612.36, 3.4)], uvr('entry')); place(g.mesh('FolkKids'), (0, 0, 0))      # 어린이박물관 들머리
def folk_museum():
    global VASE_, POST_
    VASE_, POST_ = light_vase(), post_mesh(); g = Geo(); w = lambda i, us, za, zb, l=3.4: [(i, u, u+l, za, zb) for u in us]
    X = 9.42; terrace(g, BASE, 0, Z1, rough=True, win=w(3, (6, 14, 22, 30, 38, 48), 3.5, 4.7)+w(4, (5, 13, 21, 29, 37, 45, 53), 3.5, 4.7)+w(11, (8, 18, 28, 38, 48, 58, 68, 78), 3.5, 4.7)+w(7, (3, 10, 16), 3.5, 4.7)+w(9, (4, 13), 3.5, 4.7), gaps={0: [(SX-X-138.8, SX+X-138.8)]})
    q = box4(T2); terrace(g, q, Z1, Z2, win=w(0, (2.2, 26.4), 8.0, 9.2)+w(1, (4, 12, 20, 30, 37), 8.0, 9.2)+w(2, (4, 14, 24), 8.0, 9.2)+w(3, (2, 9, 18, 26, 34), 8.0, 9.2), gaps={0: [(SX-3.8-T2[0], SX+3.8-T2[0])]})
    q = box4(T3); terrace(g, q, Z2, Z3, win=w(1, (4, 12, 20), 12.1, 13.2)+w(2, (5, 15), 12.1, 13.2)+w(3, (4, 12, 20), 12.1, 13.2), gaps={0: [(SX-3.8-T3[0], SX+3.8-T3[0])]})
    place(g.mesh('FolkTerrace'), (0, 0, 0)); stairs_and_arch(); canopy(); LOOK.update(tile='TileB', body='Deco2', cap='c_glaze', capm='Deco2')
    pagoda(); big_hall('FolkGakhwang', 141, 677.2, 0, [(13.4, 8.6, 7, 5, 16.6, 11.8, 4.0), (11.2, 6.6, 7, 3, 14.6, 9.9, 8.3)]); big_hall('FolkMireuk', 205.4, 656.3, pi/2, [(8.6, 7.4, 5, 5, 11.6, 10.5, 3.9), (7.5, 6.3, 5, 3, 10.4, 9.3, 7.9), (6.3, 5.1, 3, 3, 9.1, 8.0, 11.7)])
    LOOK.update(tile='Tile', body='Plaster', cap='tile', capm='Deco')
