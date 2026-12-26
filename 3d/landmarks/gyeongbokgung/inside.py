"""근정전 안과 경회루 2층. 칸 크기는 겉모습과 같은 공개 수치, 높이와 짜임은 공개된 사진에서 잰 비율이다. 무늬와 그림은 새로 그렸다."""
from kit import *
B2 = lambda g, col, a, b, skip='', tf=None: g.box('Deco2', a, b, 'c_'+col, tf, skip)
def slat(g, m, a, b, z0, z1, t, uv, bottom='noerok', flip=False):
    """a-b를 잇는 두께 t의 보. 양쪽 옆면에 무늬를 입힌다"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = (b-a).normalized(); s = Vector((-d.y, d.x, 0))*t/2; Z = lambda p, z: p+Vector((0, 0, z))
    for k in (1, -1): g.quad(m, [Z(a+s*k, z0), Z(b+s*k, z0), Z(b+s*k, z1), Z(a+s*k, z1)], uv)
    g.solid(bottom, [Z(a-s, z0), Z(b-s, z0), Z(b+s, z0), Z(a+s, z0)], [[0, 1, 2, 3]]); g.solid(bottom, [Z(a-s, z1), Z(b-s, z1), Z(b+s, z1), Z(a+s, z1)], [[0, 1, 2, 3]])
def inner_bracket(name, n, th, st, L=1.0):
    """안쪽 공포 한 벌: 층층이 나오는 첨차와, 물결처럼 이어지는 살미. +y가 방 안쪽"""
    g = Geo(); k = uvr('arm'); kt = uvr('serp', 0, 0, .3, 1)
    for j in range(n):
        y, z = .08+st*j, th*j; w, h = .10, th*.60; l = L*(.62 if j % 2 else 1.); p = [(-l/2, h), (-l/2, h*.45), (-l*.31, 0), (l*.31, 0), (l/2, h*.45), (l/2, h)]; v = [(x, y+t, z+q) for t in (w/2, -w/2) for x, q in p]
        g.add('Deco', v, [[0, 1, 2, 3, 4, 5]], [[(k[0][0]+(k[1][0]-k[0][0])*(x/l+.5), k[0][1]+(k[2][1]-k[0][1])*q/h) for x, q in p]]); g.solid('verm', v, [[1, 7, 8, 2], [2, 8, 9, 3], [3, 9, 10, 4]])
        for x in (-l/2+.07, l/2-.07): g.box('Deco', (x-.07, y-.07, z+h), (x+.07, y+.07, z+th), 'leaf', skip='+z -y')
    P = [(.0, 0)]      # 살미: 층마다 앞으로 부풀었다 들어가는 띠
    for j in range(n): y = .08+st*j; P += [(y+.20, th*(j+.08)), (y+.31, th*(j+.38)), (y+.22, th*(j+.72)), (y+.17, th*(j+.95))]
    m = len(P); cum = np.concatenate([[0], np.cumsum([hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(P, P[1:])])]); u = lambda i: kt[0][0]+(kt[1][0]-kt[0][0])*cum[i]/cum[-1]
    v = [(x, y, z) for y, z in P for x in (-.065, .065)]; g.add('Deco2', v, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(m-1)], [[(u(i), kt[0][1]), (u(i), kt[2][1]), (u(i+1), kt[2][1]), (u(i+1), kt[0][1])] for i in range(m-1)], True)
    for x in (-.065, .065): v = [(x, y, z) for y, z in P]+[(x, max(0, y-.24), z) for y, z in P]; g.solid('noerok', v, [[i, i+1, m+i+1, m+i] for i in range(m-1)])
    g.box('Deco', (-.13, 0, -.12), (.13, .30, .02), 'blue', skip='+z -y'); return g.mesh(name)
def spots(a, b, sp):
    n = max(1, round((b-a)/sp)); return [a+(b-a)*(i+.5)/n for i in range(n)]
def lattice_ceiling(g, x0, y0, x1, y1, z, s, cell, bar='verm', w=.13, h=.10, skip=None):
    """우물반자: 깊이가 있는 살과 그 위의 널"""
    nx, ny = max(1, round((x1-x0)/s)), max(1, round((y1-y0)/s)); a, b = (x1-x0)/nx, (y1-y0)/ny
    for i in range(nx):
        for j in range(ny):
            p = (x0+i*a, y0+j*b)
            if skip and skip(p[0]+a/2, p[1]+b/2): continue
            q = [(p[0], p[1], z), (p[0]+a, p[1], z), (p[0]+a, p[1]+b, z), (p[0], p[1]+b, z)]; g.quad('Deco2', q, uvr(cell))
            for (x, y), (X, Y) in (((0, 0), (a, w/2)), ((0, 0), (w/2, b)), ((0, b-w/2), (a, b)), ((a-w/2, 0), (a, b))): g.box('Deco', (p[0]+x, p[1]+y, z-h), (p[0]+X, p[1]+Y, z), bar, skip='+z')
def dragon(g, c, a0, R, z, s=1.):
    """발가락이 일곱인 용. 구름 속을 돌며 여의주를 향한다"""
    n = 34; P = []; r = []
    for i in range(n): t = i/(n-1); a = a0+s*t*1.45*pi; q = 1.02-.30*t**1.6+.13*sin(t*15); P.append(Vector((c[0]+cos(a)*R[0]*q, c[1]+sin(a)*R[1]*q, z+.06*sin(t*17)))); r.append(.035+.115*sin(min(1, t*1.25+.12)*pi*.62))
    g.tube('Gold', P, r, 9); H = P[-1]; d = (P[-1]-P[-4]).normalized(); q = Vector((-d.y, d.x, 0))
    for i in range(2, n-3): u = (P[i+1]-P[i]).normalized(); e = Vector((-u.y, u.x, 0)); g.solid('verm', [P[i]+e*r[i]*.8, P[i+1]+e*r[i]*.8, (P[i]+P[i+1])/2+e*(r[i]+.10)], [[0, 1, 2]])
    for k, sg in ((8, 1), (10, -1), (20, 1), (22, -1)):      # 다리와 일곱 발가락
        u = (P[k+1]-P[k]).normalized(); e = Vector((-u.y, u.x, 0))*sg; A = P[k]+e*.10; B = A+e*.22+u*.12; g.tube('Gold', [A, B, B+e*.10-u*.02], [.06, .045, .035], 6); F = B+e*.12
        for j in range(7): w = (j-3)*.42; D = (e*cos(w)+u*sin(w)); g.tube('Gold', [F, F+D*.09, F+D*.14-Vector((0, 0, .03))], [.018, .014, .004], 4)
    ball(g, 'Gold', H+d*.06, (.17, .17, .13), 2); ball(g, 'Gold', H+d*.24-Vector((0, 0, .02)), (.13, .11, .075), 2); ball(g, 'Gold', H+d*.20-Vector((0, 0, .10)), (.12, .09, .035), 2)
    for e in (1, -1):
        ball(g, 'Dark', H+d*.14+q*e*.09-Vector((0, 0, .09)), (.03, .03, .03)); g.tube('Gold', [H+q*e*.08, H-d*.16+q*e*.16, H-d*.30+q*e*.14], [.03, .02, .006], 5); g.tube('Gold', [H+d*.30+q*e*.06, H+d*.42+q*e*.18, H+d*.32+q*e*.30], [.014, .010, .004], 4)
        for j in range(4): g.solid('verm', [H-d*.02+q*e*.13, H-d*(.10+.05*j)+q*e*(.15+.02*j), H-d*(.22+.05*j)+q*e*(.26-.02*j)], [[0, 1, 2]])
def lantern(g, x, y, z, r=.42, h=1.35):      # 육모 걸등
    q = Matrix.Translation((x, y, z)); f = lambda R, a: (R*cos(a), R*sin(a))
    g.lathe('Lamp', [(r*.90, .12), (r*.90, h-.14)], 6, smooth=False, tf=q); g.lathe('Dark', [(.02, -.16), (r*.7, -.10), (r*1.06, 0), (r*1.06, .13), (r*.9, .13)], 6, smooth=False, tf=q); g.lathe('Dark', [(r*.9, h-.14), (r*1.22, h-.12), (r*1.22, h+.04), (r*.5, h+.24), (.03, h+.34)], 6, smooth=False, tf=q); g.lathe('Dark', [(.02, h+.3), (.02, h+1.5)], 5, tf=q)
    for i in range(6): a, b = f(r*.93, i*pi/3), f(r*.93, (i+1)*pi/3); g.bar('Dark', q @ Vector((*a, .1)), q @ Vector((a[0]+1e-4, a[1], h-.1)), .06, .06); [g.bar('Dark', q @ Vector((*a, u)), q @ Vector((*b, u)), .02, .03) for u in (h*.35, h*.62)]
def throne_hall(HY, xs, ys, zf):
    """근정전 안: 통층의 가운데 칸, 둘레의 퇴칸, 어탑과 어좌, 닫집, 천장의 용"""
    Z = lambda z: zf+z; X, Y = xs[-1], ys[-1]; A, B = xs[1], ys[1]; ZC = 12.3
    IA, IB = inner_bracket('InBracketLow', 4, .50, .20, .95), inner_bracket('InBracketHigh', 5, .52, .19, .98)
    g = Geo()
    for (x0, y0), (x1, y1), k in (((0, Y-.18), (X-.18, Y-.18), (0, -1)), ((X-.18, 0), (X-.18, Y-.18), (-1, 0))):      # 바깥 기둥 안쪽의 창방
        g.quad('Deco', [(x0, y0, Z(3.8)), (x1, y1, Z(3.8)), (x1, y1, Z(4.35)), (x0, y0, Z(4.35))], uvr('beam')); g.quad('Deco2', [(x0, y0, Z(4.35)), (x1, y1, Z(4.35)), (x1, y1, Z(4.62)), (x0, y0, Z(4.62))], uvr('floral')); g.quad('Deco2', [(x0, y0, Z(4.62)), (x1, y1, Z(4.62)), (x1, y1, Z(6.9)), (x0, y0, Z(6.9))], uvr('sal'))
    for a, b in ((0, xs[0]), (xs[0], A)):      # 고주 사이의 보 (앞뒤)
        h = a == 0; u = (.5 if h else 0, 0, 1, 1)
        slat(g, 'Deco', (a, B), (b, B), Z(7.25), Z(7.95), .42, uvr('beam', *u)); slat(g, 'Deco2', (a, B), (b, B), Z(8.02), Z(8.86), .20, uvr('slots', .5 if h else 0, 0, 1, 1), 'red'); slat(g, 'Deco', (a, B), (b, B), Z(8.90), Z(9.28), .44, uvr('beam2', *u)); slat(g, 'Deco2', (a, B), (b, B), Z(9.28), Z(9.62), .56, uvr('frieze', .5 if h else 0, 0, 1, 1)); slat(g, 'Deco', (a, B), (b, B), Z(6.55), Z(6.95), .26, uvr('beam2', *u))
    for a, b in ((0, ys[0]), (ys[0], B)):
        h = a == 0; u = (.5 if h else .0, 0, 1, 1)
        slat(g, 'Deco', (A, a), (A, b), Z(7.25), Z(7.95), .42, uvr('beam', *u)); slat(g, 'Deco2', (A, a), (A, b), Z(8.02), Z(8.86), .20, uvr('slots', 0, 0, .5, 1), 'red'); slat(g, 'Deco', (A, a), (A, b), Z(8.90), Z(9.28), .44, uvr('beam2', *u)); slat(g, 'Deco2', (A, a), (A, b), Z(9.28), Z(9.62), .56, uvr('frieze', 0, 0, .5, 1)); slat(g, 'Deco', (A, a), (A, b), Z(6.55), Z(6.95), .26, uvr('beam2', *u))
    for x, y in ((xs[0], B), (A, B), (A, ys[0])):      # 고주와 보 머리의 낙양각
        g.lathe('Deco', [(.36, Z(6.9)), (.345, Z(9.66))], 14, (x, y), 'red'); g.lathe('Deco', [(.375, Z(6.4)), (.372, Z(6.55))], 14, (x, y), 'iron')
        for dx, dy, ok in ((1, 0, x < A and y == B), (-1, 0, y == B), (0, 1, x == A and y < B), (0, -1, x == A)):
            if not ok: continue
            for t in (.07, -.07): p = [(.34, 7.25), (1.35, 7.25), (1.30, 7.05), (.98, 6.98), (.86, 6.78), (.60, 6.70), (.52, 6.42), (.34, 6.30)]; g.add('Deco2', [(x+dx*u+abs(dy)*t, y+dy*u+abs(dx)*t, Z(z)) for u, z in p], [list(range(len(p)))], [[(uvr('frieze')[0][0]+(uvr('frieze')[1][0]-uvr('frieze')[0][0])*(u-.34)*.8, uvr('frieze')[0][1]+(uvr('frieze')[2][1]-uvr('frieze')[0][1])*(z-6.3)) for u, z in p]])
    for p, q in (((xs[0], B), (xs[0], Y)), ((A, B), (A, Y)), ((A, ys[0]), (X, ys[0])), ((A, B), (X, B))):      # 퇴보
        slat(g, 'Deco', p, q, Z(5.55), Z(6.25), .38, uvr('beam')); slat(g, 'Deco', p, q, Z(4.95), Z(5.25), .22, uvr('beam2'))
    c0, c1 = Z(6.9), Z(7.9)      # 퇴칸의 기운 천장과 서까래
    g.solid('noerok', [(0, Y, c0), (X, Y, c0), (A, B, c1), (0, B, c1)], [[0, 1, 2, 3]]); g.solid('noerok', [(X, 0, c0), (X, Y, c0), (A, B, c1), (A, 0, c1)], [[0, 1, 2, 3]])
    for i in range(34):
        x = .22+i*.44
        if x > X: break
        t = max(0, (x-A)/(X-A)); y1 = B+(Y-B)*t; z1 = c1+(c0-c1)*t; g.bar('Deco', (x, Y, c0-.02), (x, y1, z1-.02), .16, .15, uv='rafter', skip_top=True)
    for i in range(24):
        y = .22+i*.44
        if y > Y: break
        t = max(0, (y-B)/(Y-B)); x1 = A+(X-A)*t; z1 = c1+(c0-c1)*t; g.bar('Deco', (X, y, c0-.02), (x1, y, z1-.02), .16, .15, uv='rafter', skip_top=True)
    for a, b in (((0, B), (A, B)), ((A, 0), (A, B))): g.quad('Deco2', [(*a, Z(9.62)), (*b, Z(9.62)), (*b, Z(ZC)), (*a, Z(ZC))], uvr('sal'))
    hole = (2.3, 1.75); xx = [0, hole[0], A]; yy = [0, hole[1], B]
    lattice_ceiling(g, hole[0], 0, A, hole[1], Z(ZC), .94, 'cofG'); lattice_ceiling(g, 0, hole[1], A, B, Z(ZC), .94, 'cofG')
    h0, h1 = Z(ZC), Z(ZC+1.0); g.quad('Deco2', [(hole[0], 0, h0-.1), (hole[0], hole[1], h0-.1), (hole[0]-.25, hole[1]-.25, h1), (hole[0]-.25, 0, h1)], uvr('sal', 0, 0, .3, 1)); g.quad('Deco2', [(0, hole[1], h0-.1), (hole[0], hole[1], h0-.1), (hole[0]-.25, hole[1]-.25, h1), (0, hole[1]-.25, h1)], uvr('sal', 0, 0, .4, 1))
    g.quad('Deco2', [(0, 0, h1), (hole[0]-.25, 0, h1), (hole[0]-.25, hole[1]-.25, h1), (0, hole[1]-.25, h1)], uvr('dragon', .5, .5, 1, 1)); g.box('Deco2', (hole[0]-.08, 0, h0-.16), (hole[0]+.10, hole[1]+.10, h0-.02), 'c_gold'); g.box('Deco2', (0, hole[1]-.08, h0-.16), (hole[0], hole[1]+.10, h0-.02), 'c_gold')
    quarter(g.mesh('InHall'), (0, HY, 0))
    for u in spots(-X, X, 1.15): [place(IA, (u, HY+s*(Y-.18), Z(4.75)), pi if s > 0 else 0) for s in (1, -1)]
    for u in spots(-Y+.3, Y-.3, 1.15): [place(IA, (s*(X-.18), HY+u, Z(4.75)), pi/2 if s > 0 else -pi/2) for s in (1, -1)]
    for u in spots(-A+.4, A-.4, 1.05): [place(IB, (u, HY+s*(B-.05), Z(9.72)), pi if s > 0 else 0) for s in (1, -1)]
    for u in spots(-B+.4, B-.4, 1.05): [place(IB, (s*(A-.05), HY+u, Z(9.72)), pi/2 if s > 0 else -pi/2) for s in (1, -1)]
    # 바닥의 전돌, 용, 걸등
    g = Geo(); g.quad('Jeondol', [(-X, -Y, Z(.02)), (X, -Y, Z(.02)), (X, Y, Z(.02)), (-X, Y, Z(.02))]); z = Z(ZC+.62); dragon(g, (0, 0), .2, (1.45, 1.02), z); dragon(g, (0, 0), .2+pi, (1.45, 1.02), z); ball(g, 'Gold', (0, 0, z-.05), (.15, .15, .15), 2); [g.tube('Gold', [(cos(a)*.17, sin(a)*.17, z-.05), (cos(a+.35)*.27, sin(a+.35)*.27, z-.02), (cos(a+.1)*.36, sin(a+.1)*.36, z)], [.035, .02, .004], 4) for a in np.arange(6)*pi/3]
    for s in (1, -1): lantern(g, s*(A-1.9), -B+.2, Z(4.0), .46, 1.5); lantern(g, s*(A-1.9), B-.3, Z(4.0), .46, 1.5); lantern(g, s*4.9, -Y+1.9, Z(3.6), .34, 1.05)
    place(g.mesh('InHallFloor'), (0, HY, 0)); place(throne(zf).mesh('InThrone'), (0, HY, 0)); props(HY, zf)
def rail_(g, a, b, z, h=.52):      # 어탑의 붉은 난간: 연잎 받침과 금빛 꽃봉오리
    a, b = Vector((*a, z)), Vector((*b, z)); L = (b-a).length; d = (b-a)/L; n = max(1, round(L/.62)); g.tube('Deco2', [a+Vector((0, 0, h)), b+Vector((0, 0, h))], .035, 6, 'c_lacquer'); g.bar('Deco2', a+Vector((0, 0, .10)), b+Vector((0, 0, .10)), .06, .10, 'c_lacquer'); g.bar('Deco2', a+Vector((0, 0, h*.56)), b+Vector((0, 0, h*.56)), .04, .05, 'c_lacquer')
    for k in range(n+1): p = a+d*L*k/n; g.lathe('Deco2', [(.032, 0), (.032, h-.10)], 6, (p.x, p.y), 'c_lacquer', tf=Matrix.Translation((0, 0, z))); g.lathe('Deco', [(.03, h-.14), (.085, h-.08), (.05, h-.02)], 6, (p.x, p.y), 'leaf', tf=Matrix.Translation((0, 0, z)))
    for p in (a, b): g.lathe('Deco2', [(.045, 0), (.045, h+.10)], 8, (p.x, p.y), 'c_lacquer', tf=Matrix.Translation((0, 0, z))); g.lathe('Gold', [(.03, h+.08), (.075, h+.16), (.06, h+.24), (.005, h+.32)], 8, (p.x, p.y), tf=Matrix.Translation((0, 0, z)))
def crest(g, w, h, y, z, n=5):      # 금빛 산 모양 장식
    T = np.linspace(-1, 1, 33); top = [h*(.32+.68*(1-abs(t))**1.2)*(1+.13*abs(sin(t*pi*n))) for t in T]; m = len(T); v = [(t*w/2, y+e, z+q*k) for e in (-.03, .03) for k in (0, 1) for t, q in zip(T, top)]; g.add('Gold', v, [[i, i+1, m+i+1, m+i] for i in range(m-1)]+[[2*m+i, 2*m+i+1, 3*m+i+1, 3*m+i] for i in range(m-1)]+[[m+i, m+i+1, 3*m+i+1, 3*m+i] for i in range(m-1)])
def throne(zf):
    g = Geo(); W, y0, y1, H = 3.05, 4.72, 9.0, 1.5; Z = lambda z: zf+z; g.box('Granite', (-W-.25, y0-.25, zf), (W+.25, y1+.1, Z(.16)), skip='-z')
    prof = [(.10, .16), (.10, .28), (.02, .34), (-.02, .44), (-.02, 1.14), (.04, 1.22), (.12, 1.28), (.12, 1.42), (.16, 1.44), (.16, H)]      # 어탑의 쇠시리
    for (a, za), (b, zb) in zip(prof, prof[1:]):
        r = lambda e: [(-W-e, y0-e), (W+e, y0-e), (W+e, y1), (-W-e, y1)]; p, q = r(a), r(b); g.add('Deco2', [(x, y, Z(za)) for x, y in p]+[(x, y, Z(zb)) for x, y in q], [[0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7]], uvc('c_lacquer'))
    for k in range(2):      # 널
        z = .50+k*.32
        for i in range(8): x = -W+.06+i*(2*W-.12)/8; w = (2*W-.12)/8-.05; (abs(x+w/2) > .75) and g.box('Deco2', (x, y0-.02-.045, Z(z)), (x+w, y0, Z(z+.27)), 'c_rust', skip='+y')
        for s in (1, -1): [g.box('Deco2', (min(s*(W-.02), s*(W+.065)), y0+.1+i*.7, Z(z)), (max(s*(W-.02), s*(W+.065)), y0+.72+i*.7, Z(z+.27)), 'c_rust') for i in range(6)]
    g.quad('Deco2', [(-W-.16, y0-.16, Z(H)), (W+.16, y0-.16, Z(H)), (W+.16, y1, Z(H)), (-W-.16, y1, Z(H))], uvc('c_lacquer')); g.box('Deco2', (-1.9, 5.5, Z(H)), (1.9, 7.6, Z(H+.03)), 'c_rust', skip='-z')
    def steps(x, y, w, rz, n=6, run=.30):
        M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z'); h = H/n
        for i in range(n): B2(g, 'lacquer', (-w/2, -(n-i)*run, zf), (w/2, -(n-i-1)*run, Z((i+1)*h-.03)), '-z', M); B2(g, 'rust', (-w/2, -(n-i)*run-.02, Z((i+1)*h-.05)), (w/2, -(n-i-1)*run, Z((i+1)*h)), '-z', M)
        for s in (1, -1):
            v = [(s*(w/2+.06)+t, u, Z(z)) for t in (-.05, .05) for u, z in ((-n*run-.1, 0), (-n*run-.1, .30), (0, H+.12), (0, 0))]; g.add('Deco2', v, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2]], uvc('c_lacquer'), tf=M); a, b = M @ Vector((s*(w/2+.06), -n*run-.05, Z(.62))), M @ Vector((s*(w/2+.06), .0, Z(H+.52))); g.tube('Deco2', [a, b], .035, 6, 'c_lacquer')
            g.lathe('Deco2', [(.05, 0), (.05, .72)], 8, (a.x, a.y), 'c_lacquer', tf=Matrix.Translation((0, 0, zf))); g.lathe('Gold', [(.03, .72), (.08, .80), (.06, .88), (.005, .96)], 8, (a.x, a.y), tf=Matrix.Translation((0, 0, zf)))
    steps(0, y0-.12, 1.5, 0); [steps(s*(W+.12), 7.6, 1.0, s*pi/2) for s in (1, -1)]
    for s in (1, -1): rail_(g, (s*.86, y0-.06), (s*(W+.08), y0-.06), Z(H)); rail_(g, (s*(W+.08), y0-.06), (s*(W+.08), 7.0), Z(H)); rail_(g, (s*(W+.08), 8.2), (s*(W+.08), y1-.05), Z(H))
    # 일월오봉도 병풍: 여덟 폭을 살짝 꺾어 세운다
    n = 8; w = 4.3; ys_ = 8.35; b0, b1 = Z(H+.12), Z(H+3.05)
    for i in range(n): a, b = -w/2+w*i/n, -w/2+w*(i+1)/n; e, f = (.10*(i % 2), .10*((i+1) % 2)); g.quad('Deco2', [(a, ys_+e, b0), (b, ys_+f, b0), (b, ys_+f, b1), (a, ys_+e, b1)], uvr('irwol', i/n, 0, (i+1)/n, 1)); g.quad('Dark', [(a, ys_+e+.04, b0-.1), (b, ys_+f+.04, b0-.1), (b, ys_+f+.04, b1), (a, ys_+e+.04, b1)])
    for x, e in ((-w/2-.05, .02), (w/2+.05, .02)): B2(g, 'rust', (x-.06, ys_-.05, Z(H)), (x+.06, ys_+.12, b1+.08))
    B2(g, 'rust', (-w/2-.1, ys_-.06, b1), (w/2+.1, ys_+.14, b1+.10)); B2(g, 'rust', (-w/2-.1, ys_-.06, Z(H)), (w/2+.1, ys_+.14, b0))
    # 곡병과 어좌
    for x0_, y0_, x1_, y1_ in ((-.95, 7.75, .95, 7.75), (-1.45, 7.25, -.95, 7.75), (.95, 7.75, 1.45, 7.25)): g.quad('Deco2', [(x0_, y0_, Z(H+.05)), (x1_, y1_, Z(H+.05)), (x1_, y1_, Z(H+1.95)), (x0_, y0_, Z(H+1.95))], uvr('gokb')); g.tube('Gold', [(x0_, y0_, Z(H+1.97)), (x1_, y1_, Z(H+1.97))], .035, 6)
    crest(g, 1.9, .42, 7.73, Z(H+1.97)); [g.tube('Gold', [(x, y, Z(H)), (x, y, Z(H+2.1))], .03, 6) for x, y in ((-.95, 7.74), (.95, 7.74), (-1.45, 7.24), (1.45, 7.24))]
    B2(g, 'lacquer', (-.80, 6.55, Z(H+.03)), (.80, 7.45, Z(H+.14))); B2(g, 'rust', (-.72, 6.62, Z(H+.14)), (.72, 7.42, Z(H+.46))); g.quad('Deco2', [(-.72, 6.615, Z(H+.16)), (.72, 6.615, Z(H+.16)), (.72, 6.615, Z(H+.45)), (-.72, 6.615, Z(H+.45))], uvr('eota')); B2(g, 'lacquer', (-.80, 6.55, Z(H+.46)), (.80, 7.45, Z(H+.55))); B2(g, 'gold', (-.62, 6.62, Z(H+.55)), (.62, 7.34, Z(H+.63)))
    g.quad('Deco2', [(-.72, 7.38, Z(H+.55)), (.72, 7.38, Z(H+.55)), (.72, 7.44, Z(H+1.42)), (-.72, 7.44, Z(H+1.42))], uvr('throne')); B2(g, 'lacquer', (-.76, 7.42, Z(H+.5)), (.76, 7.50, Z(H+1.45))); crest(g, 1.5, .34, 7.42, Z(H+1.43), 4)
    for s in (1, -1):
        g.quad('Deco2', [(s*.74, 6.66, Z(H+.55)), (s*.74, 7.42, Z(H+.55)), (s*.74, 7.42, Z(H+.98)), (s*.74, 6.66, Z(H+.86))], uvr('gokb', 0, 0, .8, .4)); g.tube('Gold', [(s*.74, 6.60, Z(H+.86)), (s*.74, 7.44, Z(H+1.0))], .035, 6); ball(g, 'Gold', (s*.74, 6.56, Z(H+.87)), (.06, .08, .06))
        g.lathe('Dark', [(.14, 0), (.17, .1), (.06, .18), (.05, .46), (.16, .52), (.19, .68), (.12, .74), (.02, .86)], 12, (s*1.75, 6.1), tf=Matrix.Translation((0, 0, Z(H))))      # 향로
    B2(g, 'lacquer', (-.55, 6.05, Z(H+.03)), (.55, 6.40, Z(H+.17))); B2(g, 'wood', (-.45, 5.55, Z(H+.30)), (.45, 5.85, Z(H+.35))); [B2(g, 'wood', (x-.02, y-.02, Z(H)), (x+.02, y+.02, Z(H+.31))) for x in (-.40, .40) for y in (5.6, 5.8)]      # 발받침과 책상
    # 닫집: 술, 널, 작은 공포, 밖으로 벌어진 띠
    y0, y1 = 5.0, 8.7; X = 2.65
    def ring_(e0, z0, e1, z1, uv, rep=1):
        c = lambda e: [(-X-e, y0-e), (X+e, y0-e), (X+e, y1), (-X-e, y1)]; p, q = c(e0), c(e1)
        for a, b, m in ((0, 1, rep), (1, 2, max(1, rep//2)), (3, 0, max(1, rep//2))):
            for k in range(m): f = lambda P, t, z: (P[a][0]+(P[b][0]-P[a][0])*t, P[a][1]+(P[b][1]-P[a][1])*t, Z(z)); g.quad('Deco2', [f(p, k/m, z0), f(p, (k+1)/m, z0), f(q, (k+1)/m, z1), f(q, k/m, z1)], uv)
    ring_(.02, 5.05, .02, 5.55, uvr('fringe'), 2); ring_(0, 5.50, 0, 6.42, uvr('danga'), 2); ring_(.10, 6.38, .10, 6.50, uvc('c_gold')); ring_(.06, 6.48, .52, 7.28, uvr('sal', 0, 0, .55, 1), 1); ring_(.54, 7.26, .54, 7.36, uvc('c_gold')); ring_(.50, 7.36, .66, 7.92, uvr('floral', 0, 0, .7, 1), 1); ring_(.74, 7.90, .74, 8.0, uvc('c_gold')); ring_(.74, 8.0, .2, 8.06, uvc('c_lacquer'))
    g.quad('Deco2', [(-X, y0, Z(6.4)), (X, y0, Z(6.4)), (X, y1, Z(6.4)), (-X, y1, Z(6.4))], uvc('c_gold')); lattice_ceiling(g, -X, y0, X, y1, Z(6.36), .62, 'cofH', 'red', .07, .06); g.quad('Deco2', [(-1.1, 6.1, Z(6.28)), (1.1, 6.1, Z(6.28)), (1.1, 7.7, Z(6.28)), (-1.1, 7.7, Z(6.28))], uvr('dragon')); dragon(g, (0, 6.9), 0, (.72, .5), Z(6.16)); g.box('Deco2', (-X-.4, y0-.3, Z(7.95)), (X+.4, y1, Z(8.0)), 'c_lacquer')
    for x in np.linspace(-X, X, 4): g.lathe('Deco2', [(.05, 4.72), (.05, 5.9)], 8, (x, y0-.03), 'c_lacquer', tf=Matrix.Translation((0, 0, zf))); g.lathe('Gold', [(.01, 4.45), (.07, 4.55), (.08, 4.66), (.03, 4.76)], 8, (x, y0-.03), tf=Matrix.Translation((0, 0, zf)))
    for x in (-X, X):
        for y in (6.3, 7.5): g.lathe('Deco2', [(.05, 4.72), (.05, 5.9)], 8, (x, y), 'c_lacquer', tf=Matrix.Translation((0, 0, zf))); g.lathe('Gold', [(.01, 4.45), (.07, 4.55), (.08, 4.66), (.03, 4.76)], 8, (x, y), tf=Matrix.Translation((0, 0, zf)))
        g.lathe('Deco2', [(.11, H), (.10, 6.4)], 10, (x*.985, y1-.12), 'c_lacquer', tf=Matrix.Translation((0, 0, zf)))
    for i in range(int(2*X/.30)+1): x = -X+i*.30; g.bar('Deco', (x, y0-.06, Z(6.56)), (x, y0-.50, Z(7.24)), .07, .10, 'verm')
    return g
def props(HY, zf):
    """의장물과 가구. 자리는 사진을 보고 어림했다"""
    st = Geo(); [B2(st, 'lacquer', (-.42, y-.05, .04), (.42, y+.05, .16)) for y in (-.22, .22)]; B2(st, 'lacquer', (-.05, -.28, .10), (.05, .28, .20)); [B2(st, 'lacquer', (x-.04, -.04, .1), (x+.04, .04, .95)) for x in (-.16, .16)]; B2(st, 'lacquer', (-.2, -.05, .55), (.2, .05, .63)); B2(st, 'lacquer', (-.2, -.05, .87), (.2, .05, .95)); stand = st.mesh('InStand'); P = []
    def pole(h, f): g = Geo(); g.lathe('Deco2', [(.028, .1), (.022, h)], 7, col='c_wood'); f(g, h); return g
    disc = lambda g, h, c, d, r=.34: (g.lathe('Deco2', [(.01, -.02), (r, -.02), (r, .02), (.01, .02)], 20, col=c, smooth=False, tf=Matrix.Translation((0, 0, h+r)) @ Matrix.Rotation(pi/2, 4, 'X')), g.lathe('Deco2', [(.01, -.03), (r*.62, -.03), (r*.62, .03), (.01, .03)], 20, col=d, smooth=False, tf=Matrix.Translation((0, 0, h+r)) @ Matrix.Rotation(pi/2, 4, 'X')))
    def fan(g, h): v = [(sin(a)*.30*(1+.25*cos(3*a)), 0, h+.42-cos(a)*.42) for a in np.linspace(0, 2*pi, 17)[:-1]]; g.add('Deco2', [(x, y+t, z) for t in (-.015, .015) for x, y, z in v], [list(range(16)), list(range(31, 15, -1))], uvc('c_gold'))
    def shade(g, h): g.lathe('Deco2', [(.02, h+.30), (.35, h+.24), (.66, h+.06), (.70, h+.02), (.70, h-.42), (.68, h-.42), (.66, h)], 18, col='c_lacquer'); g.lathe('Gold', [(.71, h-.02), (.71, h+.05)], 18); g.lathe('Gold', [(.02, h+.28), (.07, h+.36), (.01, h+.46)], 8)
    def spear(g, h): g.lathe('Gold', [(.03, h), (.07, h+.08), (.02, h+.2), (.045, h+.32), (.004, h+.62)], 8)
    kinds = [pole(2.3, fan), pole(2.6, spear), pole(2.35, lambda g, h: disc(g, h, 'c_lacquer', 'c_gold')), pole(2.35, lambda g, h: disc(g, h, 'c_lime', 'c_deep')), pole(2.55, shade)]; kinds = [k.mesh(f'InStaff{i}') for i, k in enumerate(kinds)]
    for s in (1, -1):
        for i in range(5): k = (0, 2 if s > 0 else 3, 1, 4, 1)[i]; p = (s*(4.6+.9*(i % 2)), HY+3.6-i*1.35, zf+.02); place(stand, p, pi/2); place(kinds[k], p, pi/2 if k != 4 else 0)
        b = Geo(); B2(b, 'wood', (-.75, -.17, .30), (.75, .17, .36)); [B2(b, 'wood', (x-.03, -.15, 0), (x+.03, .15, .30)) for x in (-.6, .6)]; b = b.mesh('InBench'); [place(b, (s*(2.9+.0*j), HY+.6-j*1.9, zf+.02), pi/2) for j in range(3)]
    g = Geo()      # 어보와 교서를 올린 상
    for x, col in ((-.62, 'lacquer'), (.45, 'gold')): B2(g, 'wood', (x-.42, -.28, .80), (x+.42, .28, .86)); B2(g, 'lacquer', (x-.36, -.24, .86), (x+.36, .24, .885)); [B2(g, 'wood', (x+a-.025, b-.025, 0), (x+a+.025, b+.025, .80)) for a in (-.36, .36) for b in (-.23, .23)]; B2(g, col, (x-.15, -.12, .885), (x+.15, .12, 1.10)); g.lathe('Gold', [(.10, 1.10), (.06, 1.17), (.01, 1.22)], 8, (x, 0))
    place(g.mesh('InTables'), (0, HY+1.3, zf+.02))

# ───────────────────────────── 경회루 2층: 바깥(외진), 안(내진), 가운데(중궁)로 갈수록 마루가 한 단씩 높다
ST = dict(x=15.7, w=1.05, y0=-14.6, y1=-8.78)      # 계단의 가운데 x, 반너비, 아래 끝과 위 끝
OPEN = lambda x, y: abs(abs(x)-ST['x']) < 1.2 and -13.9 < y < ST['y1']
def coffer_strip(g, x0, y0, x1, y1, z, s, cell, bar='verm', w=.10, h=.07):      # 우물반자(가볍게): 칸은 그림, 살은 긴 막대
    nx, ny = max(1, round((x1-x0)/s)), max(1, round((y1-y0)/s)); a, b = (x1-x0)/nx, (y1-y0)/ny; k = uvr(cell)
    v = [(x0+(i+u)*a, y0+(j+t)*b, z) for i in range(nx) for j in range(ny) for u, t in ((0, 0), (1, 0), (1, 1), (0, 1))]; g.add('Deco2', v, [[4*i, 4*i+1, 4*i+2, 4*i+3] for i in range(nx*ny)], [k]*(nx*ny))
    for i in range(nx+1): g.box('Deco', (x0+i*a-w/2, y0, z-h), (x0+i*a+w/2, y1, z), bar, skip='+z -y +y')
    for j in range(ny+1): g.box('Deco', (x0, y0+j*b-w/2, z-h*.8), (x1, y0+j*b+w/2, z), bar, skip='+z -x +x')
def chogak(g, x, y, dx, dy, z, l=.95, h=.62, t=.06):
    p = [(.18, 0), (l, 0), (l*.96, -h*.18), (l*.70, -h*.28), (l*.62, -h*.52), (l*.42, -h*.62), (l*.36, -h), (.18, -h)]; k = uvr('frieze')
    for e in (t, -t): g.add('Deco2', [(x+dx*u+abs(dy)*e, y+dy*u+abs(dx)*e, z+q) for u, q in p], [list(range(len(p)))], [[(k[0][0]+(k[1][0]-k[0][0])*(u-.18)*.6, k[0][1]+(k[2][1]-k[0][1])*(1+q/h)) for u, q in p]])
def pavilion_upper(PX, PY, xs, ys, zf, zp):
    g = Geo(); X, Y = xs[-1], ys[-1]; X1, Y1, X2, Y2 = xs[2], ys[1], xs[1], ys[0]; p1, p2 = zf+.28, zf+.56; zb = 9.0; zc = 9.74
    for (a, b, c, d) in ((0, Y1, X1, Y), (X1, 0, X, Y1), (X1, Y1, X, Y)): coffer_strip(g, a, b, c, d, zc, .82, 'cofR')
    coffer_strip(g, 0, Y2, X1, Y1, zc, .82, 'cofR'); coffer_strip(g, X2, 0, X1, Y2, zc, .82, 'cofR'); coffer_strip(g, 0, 0, X2, Y2, zc, .78, 'cofG')
    lines = [((a, y), (b, y), h) for y in ys[:-1] for a, b, h in edge_bays(xs)]+[((x, a), (x, b), h) for x in xs[:-1] for a, b, h in edge_bays(ys)]
    for a, b, h in lines: slat(g, 'Deco', a, b, zb, zb+.52, .30, uvr('beam', .5 if h else 0, 0, 1, 1)); slat(g, 'Deco2', a, b, zb+.52, zc, .16, uvr('floral', 0, 0, .5, 1))
    for x in xs[:-1]:
        for y in ys[:-1]: chogak(g, x, y, 1, 0, zb); chogak(g, x, y, 0, 1, zb); chogak(g, x, y, -1, 0, zb) if x > 3 else None; chogak(g, x, y, 0, -1, zb) if y > 3 else None; g.lathe('Granite', [(.30, zf), (.28, zf+.10), (.2, zf+.12)], 12, (x, y)) if y == ys[1] and x < 0 else None
    for (F, cols, out) in ((lambda u, o, z: (u, Y1+o, z), xs[:-1], 1), (lambda u, o, z: (X1+o, u, z), ys[:-1], 1)):      # 내진 둘레: 들어 올린 분합문
        for a, b, half in edge_bays(cols):
            frame(g, F, a, b, 8.36, .14, .08); frame(g, F, a, b, 8.90, .10, .08); g.quad('Door2', [F(a, 0, 8.5), F(b, 0, 8.5), F(b, 0, 8.9), F(a, 0, 8.9)], uvr('geumun', .5 if half else 0, 0, 1, 1)); n = 2 if half else 4; q = (b-a)/n
            for i in range(n):
                u0, u1 = a+q*i+.05, a+q*(i+1)-.05; w0, w1 = (F(u0, .16, 8.33), F(u1, .16, 8.33)), (F(u0, 2.15, 8.44), F(u1, 2.15, 8.44)); up = Vector((0, 0, .05))
                g.quad('Door2', [w0[0], w0[1], w1[1], w1[0]], uvr('ttisal')); g.quad('Door2', [Vector(w0[0])+up, Vector(w0[1])+up, Vector(w1[1])+up, Vector(w1[0])+up], uvc('c_lime')); r = [Vector(p) for p in (w0[0], w0[1], w1[1], w1[0])]; g.solid('frame', r+[p+up for p in r], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
                for u in (u0+.12, u1-.12): c = Vector(F(u, 1.9, 8.44)); g.box('Deco', tuple(c-Vector((.012, .012, 0))), tuple(c+Vector((.012, .012, zc-8.5))), 'iron', skip='-z +z')      # 들쇠
            s = F(0, 1, 0); g.box('Deco', *[tuple(v) for v in ((min(F(a, -.12, 0)[0], F(b, .24, 0)[0]), min(F(a, -.12, 0)[1], F(b, .24, 0)[1]), zf), (max(F(a, -.12, 0)[0], F(b, .24, 0)[0]), max(F(a, -.12, 0)[1], F(b, .24, 0)[1]), p1-.02))], 'red', skip='-z')
    for (F, cols, side) in ((lambda u, o, z: (u, Y2+o, z), xs[:2], 0), (lambda u, o, z: (X2+o, u, z), ys[:1], 1)):      # 중궁 둘레: 교창 두 줄, 모서리 칸의 문짝
        for a, b, half in edge_bays(cols):
            for z in (7.62, 8.30, 8.92): frame(g, F, a, b, z, .12, .08)
            n = 2 if half else 4; leaf.kind = 'wanja'; leaf(g, F, a, b, 7.74, 8.30, max(1, n//2), o=0, m='Door2'); g.quad('Door2', [F(a, 0, 8.42), F(b, 0, 8.42), F(b, 0, 8.92), F(a, 0, 8.92)], uvr('geumun', .5 if half else 0, 0, 1, 1)); [post(g, F, a+(b-a)*i/n, 7.6, 8.95, .08, .06) for i in range(n+1)]
            if not half: leaf.kind = 'wanja'; leaf(g, F, a+.2, b-.2, p1+.62, 7.62, 4, o=0, m='Door2'); g.solid('frame', [F(a, 0, p1), F(b, 0, p1), F(b, 0, p1+.62), F(a, 0, p1+.62)], [[0, 1, 2, 3]]); [frame(g, F, a, b, z, .06, .035, 'leaf') for z in (p1+.30, p1+.60)]; [post(g, F, a+.2+(b-a-.4)*i/4, p1+.25, 7.62, .07, .05, 'frame') for i in range(5)]
            else: leaf.kind = 'wanja'; w = .85; [g.quad('Door2', [F(b-.22-w*(1-t), .05+t*.10, p1+.3), F(b-.22-w*(1-t)+w*.98*(1), .05+t*.10, p1+.3), F(b-.22-w*(1-t)+w*.98, .05+t*.10, 7.6), F(b-.22-w*(1-t), .05+t*.10, 7.6)], uvr('wanja', 0, 0, .3, 1)) for t in (0,)]
            g.box('Deco', *[tuple(v) for v in ((min(F(a, -.1, 0)[0], F(b, .2, 0)[0]), min(F(a, -.1, 0)[1], F(b, .2, 0)[1]), p1), (max(F(a, -.1, 0)[0], F(b, .2, 0)[0]), max(F(a, -.1, 0)[1], F(b, .2, 0)[1]), p2-.02))], 'red', skip='-z')
    g.quad('Maru', [(0, 0, p1), (X1+.2, 0, p1), (X1+.2, Y1+.2, p1), (0, Y1+.2, p1)]); g.quad('Maru', [(0, 0, p2), (X2+.16, 0, p2), (X2+.16, Y2+.16, p2), (0, Y2+.16, p2)])
    for x, y in [(xs[i], Y) for i in range(4)]+[(X, ys[0]), (X, ys[1])]:      # 바깥 기둥과 안기둥을 잇는 보
        q = (x, ys[1]) if y == Y and x < X else (xs[2], y) if x == X and y < Y else None
        if q: slat(g, 'Deco', (x, y), q, zb-.04, zb+.48, .28, uvr('beam')); d = (Vector(q)-Vector((x, y))).normalized(); chogak(g, x, y, d.x, d.y, zb-.02)
    quarter(g.mesh('InGyeonghoeru'), (PX, PY, 0))
    # 바깥 마루와 1층의 우물반자: 남쪽 두 곳은 계단이 지나도록 비운다
    g = Geo(); T = X+.62, Y+.62; xc = sorted({-T[0], T[0], *[s*(ST['x']+e) for s in (1, -1) for e in (-1.2, 1.2)]}); yc = [-T[1], -13.9, ST['y1'], T[1]]
    for a, b in zip(xc, xc[1:]):
        for c, d in zip(yc, yc[1:]):
            if not OPEN((a+b)/2, (c+d)/2): g.quad('Maru', [(a, c, zf), (b, c, zf), (b, d, zf), (a, d, zf)])
    for s in (1, -1):
        x0, x1 = sorted((s*(ST['x']-1.2), s*(ST['x']+1.2))); y0, y1 = -13.9, ST['y1']
        for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x0, y1), (x0, y0))): g.solid('red', [(*a, zp-.05), (*b, zp-.05), (*b, zf), (*a, zf)], [[0, 1, 2, 3]]); hrail(g, a, b, zf)
        g.solid('red', [(x0, y1, zp-.05), (x1, y1, zp-.05), (x1, y1, zf), (x0, y1, zf)], [[0, 1, 2, 3]])
    s = 1.23; nx, ny = ceil((X+.3)/s), ceil((Y+.3)/s); k = uvr('ceil'); v = []
    for i in range(-nx, nx):
        for j in range(-ny, ny):
            a, b, c, d = max(-X-.3, i*s), min(X+.3, (i+1)*s), max(-Y-.3, j*s), min(Y+.3, (j+1)*s)
            if not OPEN((a+b)/2, (c+d)/2): v += [(a, c, zp), (b, c, zp), (b, d, zp), (a, d, zp)]
    g.add('Deco', v, [[i, i+1, i+2, i+3] for i in range(0, len(v), 4)], [k]*(len(v)//4)); place(g.mesh('GyeonghoeruFloor'), (PX, PY, 0))
def hrail(g, a, b, z, h=.82):      # 계단 둘레와 계단의 나무 난간
    a, b = Vector((*a, z)) if len(a) == 2 else Vector(a), Vector((*b, z)) if len(b) == 2 else Vector(b); L = (b-a).length; n = max(1, round(L/.95)); U = Vector((0, 0, 1)); g.tube('Deco', [a+U*h, b+U*h], .04, 6, 'red'); g.bar('Deco', a+U*.62, b+U*.62, .05, .05, 'red'); g.bar('Deco', a+U*.16, b+U*.16, .05, .08, 'red')
    q = [a+U*.18, b+U*.18, b+U*.56, a+U*.56]; g.quad('Deco2', q, uvr('eota', 0, 0, min(1, L/4), 1))
    for k in range(n+1): p = a.lerp(b, k/n); g.box('Deco', tuple(p-Vector((.04, .04, 0))), tuple(p+Vector((.04, .04, h+.06))), 'red', skip='-z')
def pavilion_stairs(PX, PY, z0, zf):
    e = Geo(); n = 24; y0, y1 = ST['y0'], ST['y1']; h = (zf-z0)/n; r = (y1-y0)/n
    for s in (1, -1):
        x = s*ST['x']; w = ST['w']-.1
        for i in range(n): z = z0+(i+1)*h; e.box('Maru', (x-w, y0+i*r-.03, z-.06), (x+w, y0+(i+1)*r+.02, z)); e.solid('red', [(x-w, y0+i*r+.04, z-h), (x+w, y0+i*r+.04, z-h), (x+w, y0+i*r+.04, z-.05), (x-w, y0+i*r+.04, z-.05)], [[0, 1, 2, 3]])
        for t in (-w-.05, w+.05): e.bar('Deco', (x+t, y0-.1, z0+.12), (x+t, y1, zf+.02), .10, .42, 'red'); hrail(e, (x+t, y0, z0+.05), (x+t, y1, zf-.03), 0)
    place(e.mesh('GyeonghoeruStairs'), (PX, PY, 0))
