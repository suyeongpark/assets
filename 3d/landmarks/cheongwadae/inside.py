"""안: 본관 중앙홀과 붉은 양탄자의 큰 계단, 2층 홀, 영빈관 연회장. 일반에게 공개됐던 두 곳만 만든다.
짜임은 공개 사진을 보고 어림했고, 벽화와 천장 무늬, 등은 새로 디자인했다. 다른 방은 만들지 않고 문은 모두 닫힌 채로 둔다."""
from yard import *
X0, YF, YB, ZC, ZC2 = 13.6, 12.7, -11.1, 5.6, 11.75      # 홀의 반너비, 앞 유리, 뒷벽, 1층 천장, 2층 천장
WX, WY = 9.2, .6      # 뚫린 곳의 가장자리
def face(g, n, p, q, z0, z1, tex='hwall', reg=None, m='Deco', rep=None):      # 벽 한 장. p에서 q를 보며 왼쪽이 앞
    V = [(p[0], p[1], z0), (q[0], q[1], z0), (q[0], q[1], z1), (p[0], p[1], z1)]; g.quad(m, V, uvr(tex, *(reg or (0, 0, 1, 1))))
def walls(g, p, q, z0, z1, n, wain=.95, post=.16, door=(), r=.10):      # 나무 기둥과 회벽: 아래는 널, 위는 흰 벽
    p, q = A(*p, 0), A(*q, 0); d = (q-p)/np.linalg.norm(q-p); L = float(np.linalg.norm(q-p)); o = A(-d[1], d[0], 0); U = np.linspace(0, L, n+1); T = lambda s, z, k=0.: p+d*s+o*k+A(0, 0, z)
    for i, (a, b) in enumerate(zip(U, U[1:])):
        if i in door: w = min(1.05, (b-a)/2-.2); m = (a+b)/2; g.quad('Deco', [T(m-w, z0, .03), T(m+w, z0, .03), T(m+w, z0+2.5, .03), T(m-w, z0+2.5, .03)], uvr('wdoor')); [g.bar(T(m+s*(w+.07), z0, .05), T(m+s*(w+.07), z0+2.6, .05), .14, .14, 'woodd') for s in (-1, 1)]; g.bar(T(m-w-.14, z0+2.58, .05), T(m+w+.14, z0+2.58, .05), .14, .16, 'woodd'); S_ = [(a, m-w-.14), (m+w+.14, b)]; g.quad('Deco', [T(m-w-.1, z0+2.66, 0), T(m+w+.1, z0+2.66, 0), T(m+w+.1, z1, 0), T(m-w-.1, z1, 0)], uvc('hallw'))
        else: S_ = [(a, b)]
        for x, y in S_: g.quad('Deco', [T(x, z0, 0), T(y, z0, 0), T(y, z0+wain, 0), T(x, z0+wain, 0)], uvr('wain', 0, 0, min(1, (y-x)/2.6), 1)); g.quad('Deco', [T(x, z0+wain, 0), T(y, z0+wain, 0), T(y, z1, 0), T(x, z1, 0)], uvr('hwall', .06, .06, .94, .94)); g.bar(T(x, z0+wain, .04), T(y, z0+wain, .04), .08, .10, 'wood'); g.bar(T(x, z0+.06, .03), T(y, z0+.06, .03), .06, .14, 'woodd')
    [g.bar(T(u, z0, .05), T(u, z1, .05), .22, post, 'wood') for u in U]; [g.bar(T(0, z, .05), T(L, z, .05), .14, h, 'wood') for z, h in ((z1-.12, .24), (z1-.62, .14))]
def coffers(g, x0, x1, y0, y1, z, s=1.15, lit=2):      # 우물천장: 네모 칸마다 붉은 널, 한 칸 걸러 등
    nx, ny = max(1, round((x1-x0)/s)), max(1, round((y1-y0)/s)); a, b = (x1-x0)/nx, (y1-y0)/ny
    for i in range(nx):
        for j in range(ny): x, y = x0+i*a, y0+j*b; g.quad('Deco', [(x, y, z), (x, y+b, z), (x+a, y+b, z), (x+a, y, z)], uvr('coffer')); (i+j) % lit == 0 and g.add('Lamp', [(x+a/2+.11*cos(t), y+b/2+.11*sin(t), z-.015) for t in np.arange(8)[::-1]/8*2*pi], [list(range(8))], uvc('lamp'))
    [g.bar((x0+i*a, y0, z-.05), (x0+i*a, y1, z-.05), .13, .16, 'wood') for i in range(nx+1)]; [g.bar((x0, y0+j*b, z-.05), (x1, y0+j*b, z-.05), .13, .16, 'wood') for j in range(ny+1)]
def wcolumn(g, x, y, z0, z1, r=.42):      # 굵은 나무 기둥: 놋쇠 띠와 첨차 머리
    g.lathe([(r*1.45, z0), (r*1.45, z0+.12), (r*1.15, z0+.2)], 16, (x, y), 'granl'); g.lathe([(r, z0+.18), (r, z0+1.6), (r*.94, z1-.95)], 18, (x, y), 'wood'); g.lathe([(r*.97, z1-1.02), (r*.97, z1-.92)], 18, (x, y), 'brass'); g.lathe([(r*.94, z1-.92), (r*.94, z1-.5)], 18, (x, y), 'woodl')
    for a in np.arange(4)*pi/2: silhouette(g, [(.2, -.62), (.62, -.50), (.78, -.34), (.95, -.26), (.95, -.06), (.2, -.06)], (x, y, z1), (cos(a), sin(a)), .24, 'wood', side='woodl')
    g.box((x-r*1.25, y-r*1.25, z1-.16), (x+r*1.25, y+r*1.25, z1), 'woodd')
def parapet(g, p, q, h=1.0, t=.16, post=False, z=None):      # 널을 댄 나무 난간벽. p, q는 (x, y, 바닥 높이)
    p, q = A(*p), A(*q); d = q-p; f = A(d[0], d[1], 0)/hypot(d[0], d[1]); o = A(-f[1], f[0], 0)*t/2; L = hypot(d[0], d[1]); n = max(1, round(L/1.25)); H = A(0, 0, h)
    for k in (1, -1): V = [p+o*k-A(0, 0, .22), q+o*k-A(0, 0, .22), q+o*k+H, p+o*k+H]; V = V if k > 0 else V[::-1]; g.c('wood', V, [[3, 2, 1, 0]])
    for i in range(n):
        for k in (1, -1): a, b = p+d*(i+.09)/n, p+d*(i+.91)/n; oo = o*k*1.06; V = [a+oo+H*.16, b+oo+H*.16, b+oo+H*.84, a+oo+H*.84]; g.c('woodd', V, [[3, 2, 1, 0]] if k > 0 else [[0, 1, 2, 3]]); W = [a+d*.03/n+oo*1.05+H*.21, b-d*.03/n+oo*1.05+H*.21, b-d*.03/n+oo*1.05+H*.79, a+d*.03/n+oo*1.05+H*.79]; g.c('woodl', W, [[3, 2, 1, 0]] if k > 0 else [[0, 1, 2, 3]])
    g.bar(p+H, q+H, t*1.7, .13, 'woodl'); g.bar(p+H+A(0, 0, .09), q+H+A(0, 0, .09), t*.7, .07, 'brass')
def newel(g, x, y, z, h=1.35, r=.24): g.lathe([(r*1.2, z), (r*1.2, z+.16), (r, z+.2), (r, z+h-.16), (r*1.18, z+h-.1), (r*1.18, z+h), (r*.5, z+h+.06)], 12, (x, y), 'wood'); g.lathe([(r*1.02, z+h-.34), (r*1.02, z+h-.26)], 12, (x, y), 'brass')
def flight(g, a, b, w, run=0., rise=.165):      # 나무 계단에 붉은 양탄자. run: 양탄자의 너비(0이면 온 너비)
    a, b = A(*a), A(*b); n = round((b[2]-a[2])/rise); d = b-a; q = A(-d[1], d[0], 0); q /= np.linalg.norm(q); D_ = d*A(1, 1, 0); r = (run or w)/2; U = uvr('runner')
    for i in range(n):
        p, t = a+D_*i/n, a+D_*(i+1)/n; z0, z1 = a[2]+(b[2]-a[2])*i/n, a[2]+(b[2]-a[2])*(i+1)/n; P = lambda c, s, z: A(*(c+q*s)[:2], z)
        g.c('woodl', [P(p, -w/2, z0), P(p, w/2, z0), P(p, w/2, z1), P(p, -w/2, z1)], [[1, 0, 3, 2]]); g.c('wood', [P(p, -w/2, z1), P(p, w/2, z1), P(t, w/2, z1), P(t, -w/2, z1)], [[1, 0, 3, 2]]); e = .012; u0, u1 = (i % 8)/8, (i % 8+.5)/8; X = lambda u, v: (U[0][0]+(U[1][0]-U[0][0])*u, U[0][1]+(U[2][1]-U[0][1])*v)
        s = D_/np.linalg.norm(D_)*e; g.quad('Deco', [P(p-s, r, z0), P(p-s, -r, z0), P(p-s, -r, z1+e), P(p-s, r, z1+e)], [X(u0, 1), X(u0, 0), X(u1, 0), X(u1, 1)]); g.quad('Deco', [P(p-s, r, z1+e), P(p-s, -r, z1+e), P(t-s, -r, z1+e), P(t-s, r, z1+e)], [X(u1, 1), X(u1, 0), X(min(1, u1+.06), 0), X(min(1, u1+.06), 1)]); g.tube([P(p-s*3, -r-.05, z0+.02), P(p-s*3, r+.05, z0+.02)], .014, 5, 'brass')
    zb = a[2]; V = [a-q*w/2, b*A(1, 1, 0)+A(0, 0, zb)-q*w/2, b-q*w/2, a+q*w/2, b*A(1, 1, 0)+A(0, 0, zb)+q*w/2, b+q*w/2]; g.c('wood', V, [[0, 1, 2], [2, 1, 0], [3, 5, 4], [4, 5, 3]])
def chandelier(g, x, y, z, k=1., drop=1.6, warm=True):      # 새로 디자인한 등: 연꽃잎 세 겹에 물방울 유리를 늘어뜨린다
    g.tube([(x, y, z), (x, y, z-drop*k)], .025*k, 6, 'brass'); g.lathe([(.28*k, z), (.22*k, z-.06*k), (.05*k, z-.12*k)], 14, (x, y), 'brass'); c = z-drop*k
    for r, dz, n in ((.95, -.10, 16), (.68, .12, 12), (.40, .32, 8)):
        g.lathe([(r*k*.96, c+(dz-.03)*k), (r*k*1.02, c+dz*k), (r*k*.96, c+(dz+.03)*k)], 24, (x, y), 'brass')
        for i in range(n): a = (i+.5)/n*2*pi; u, t = A(cos(a), sin(a), 0), A(-sin(a), cos(a), 0); C0 = A(x, y, c+dz*k); w = r*k*2*pi/n*.42; V = [C0+u*r*k*.80-A(0, 0, .20*k), C0+u*r*k*1.02-t*w-A(0, 0, .02*k), C0+u*r*k*1.20+A(0, 0, .17*k), C0+u*r*k*1.02+t*w-A(0, 0, .02*k)]; g.add('Lamp', V, [[0, 1, 2, 3], [3, 2, 1, 0]], uvc('lamp'))
    for r, dz, n in ((.80, -.18, 20), (.52, -.34, 14), (.26, -.50, 8)):
        for i in range(n): a = i/n*2*pi; g.lathe([(0, c+(dz-.24)*k), (.032*k, c+(dz-.16)*k), (.010*k, c+dz*k), (.006*k, c+.05*k)], 5, (x+cos(a)*r*k, y+sin(a)*r*k), m='Lamp', col='lamp')
def bongwan_in(S):
    """본관 안: 현관 유리문에서 중앙홀, 큰 계단, 층계참, 양쪽 계단, 2층 홀과 난간 회랑"""
    m = S.b['main']['at']; c = S.chunk('in_main', *m); c['r'] = 22; g = c['body']; id = 'in_main'; Z2 = F2+.02
    # 1층 바닥: 붉은 양탄자와 가운데 길
    nx, ny = 9, 9; xs, ys = np.linspace(-X0, X0, nx+1), np.linspace(YB, YF, ny+1); [g.quad('Deco', [(a, p, .02), (b, p, .02), (b, q, .02), (a, q, .02)], uvr('rug')) for a, b in zip(xs, xs[1:]) for p, q in zip(ys, ys[1:])]
    for i in range(6): y0, y1 = YF-i*2.02, YF-(i+1)*2.02; g.quad('Deco', [(-1.7, y0, .035), (-1.7, y1, .035), (1.7, y1, .035), (1.7, y0, .035)], [(uvr('runner')[0][0], uvr('runner')[0][1]), (uvr('runner')[1][0], uvr('runner')[0][1]), (uvr('runner')[1][0], uvr('runner')[2][1]), (uvr('runner')[0][0], uvr('runner')[2][1])])
    # 1층 벽: 옆은 닫힌 문
    walls(g, (X0, YF), (X0, YB), 0, ZC, 7, door=(1, 4), wain=1.0); walls(g, (-X0, YB), (-X0, YF), 0, ZC, 7, door=(2, 5), wain=1.0); [walls(g, (s*X0 if s > 0 else -4.2, YB+.02), (4.2 if s > 0 else -X0, YB+.02), 0, 3.0, 3) for s in (1, -1)]
    # 1층 천장과 보
    coffers(g, -7.0, 7.0, WY+.3, YF-.2, ZC); [coffers(g, a, b, WY+.3, YF-.2, ZC-.0, 1.3, 3) for a, b in ((-X0, -7.4), (7.4, X0))]; [coffers(g, a, b, YB, WY, ZC, 1.4, 3) for a, b in ((-X0, -WX), (WX, X0))]
    for x in (-7.2, 7.2): g.box((x-.28, WY, ZC-.62), (x+.28, YF, ZC+.02), 'wood'); [g.box((x+s*.29-.02, WY+.3, ZC-.30), (x+s*.29+.02, YF-.3, ZC-.12), 'lamp', '', 'Lamp') for s in (-1, 1)]
    for y in (WY+.12, 6.6): g.box((-X0, y-.24, ZC-.52), (X0, y+.24, ZC+.02), 'wood')
    for x, y in ((-7.2, 1.0), (7.2, 1.0), (-7.2, 6.6), (7.2, 6.6), (-7.2, 11.8), (7.2, 11.8), (-WX-.5, -4.6), (WX+.5, -4.6), (-WX-.5, -9.9), (WX+.5, -9.9)): wcolumn(g, x, y, 0, ZC-.40 if abs(x) < 8 else ZC); S.solid.append((id, (x-.5, x+.5), (y-.5, y+.5), -1, ZC))
    # 큰 계단과 층계참
    yl, zl = -7.7, 3.3; flight(g, (0, WY-.1, 0), (0, yl, zl), 7.2, 3.6)
    for s in (-1, 1): parapet(g, (s*3.7, WY-.1, .0), (s*3.7, yl, zl)); newel(g, s*3.7, WY+.02, 0); newel(g, s*3.7, yl, zl)
    g.quad('Deco', [(-WX, YB, zl), (WX, YB, zl), (WX, yl, zl), (-WX, yl, zl)], uvr('rug')); g.c('wood', [(-WX, yl, 0), (WX, yl, 0), (WX, yl, zl), (-WX, yl, zl)], [[0, 1, 2, 3]]); g.quad('Deco', [(-WX, yl+.01, 0), (-3.7, yl+.01, 0), (-3.7, yl+.01, zl), (-WX, yl+.01, zl)][::-1], uvr('wain')); g.quad('Deco', [(3.7, yl+.01, 0), (WX, yl+.01, 0), (WX, yl+.01, zl), (3.7, yl+.01, zl)][::-1], uvr('wain')); [g.c('wood', [(s*WX, YB, 0), (s*WX, yl, 0), (s*WX, yl, zl), (s*WX, YB, zl)], [[0, 1, 2, 3], [3, 2, 1, 0]]) for s in (-1, 1)]; [parapet(g, (s*3.7, yl, zl), (s*5.3, yl, zl)) for s in (-1, 1)]
    # 양쪽 계단: 층계참에서 앞으로 돌아 2층으로
    for s in (-1, 1):
        x = s*7.2; flight(g, (x, yl, zl), (x, WY, Z2), 3.6, 0); parapet(g, (s*5.3, yl, zl), (s*5.3, WY, Z2)); parapet(g, (s*(WX-.05), yl, zl), (s*(WX-.05), WY, Z2)); newel(g, s*5.3, yl, zl); newel(g, s*5.3, WY, Z2, 1.25); S.flat_floor.append(('stair', *place(c, (x, (yl+WY)/2, 0), pi), 1.8, (WY-yl)/2, zl, Z2)); S.solid += [(id, (s*5.3-.2, s*5.3+.2), (yl, WY), zl-3.2, 8.2), (id, (s*3.7-.2, s*3.7+.2), (yl, WY), -1, 4.6)]
    S.flat_floor += [('stair', *place(c, (0, (yl+WY-.1)/2, 0)), 3.6, (WY-.1-yl)/2, 0., zl), (id, WX, yl, zl, YB), (id, X0, YF, .02, YB)]
    # 층계참의 벽화
    g.quad('Deco', [(6.4, YB+.12, 4.1), (-6.4, YB+.12, 4.1), (-6.4, YB+.12, 10.7), (6.4, YB+.12, 10.7)], uvr('mural')); [g.bar(A(*p), A(*q), .22, .22, 'goldd') for p, q in (((-6.5, YB+.12, 4.0), (6.5, YB+.12, 4.0)), ((-6.5, YB+.12, 10.8), (6.5, YB+.12, 10.8)), ((-6.5, YB+.12, 4.0), (-6.5, YB+.12, 10.8)), ((6.5, YB+.12, 4.0), (6.5, YB+.12, 10.8)))]; walls(g, (X0, YB), (6.6, YB), F2, ZC2, 2); walls(g, (-6.6, YB), (-X0, YB), F2, ZC2, 2); g.quad('Deco', [(6.6, YB+.02, zl), (-6.6, YB+.02, zl), (-6.6, YB+.02, ZC2), (6.6, YB+.02, ZC2)], uvc('woodd')); [g.quad('Deco', [(b, YB+.03, zl), (a, YB+.03, zl), (a, YB+.03, F2), (b, YB+.03, F2)], uvr('wain')) for a, b in ((-WX, -6.6), (6.6, WX))]
    # 2층 바닥
    n = 10; xs = np.linspace(-X0, X0, n+1); [g.quad('Deco', [(a, p, Z2), (b, p, Z2), (b, q, Z2), (a, q, Z2)], uvr('maru')) for a, b in zip(xs, xs[1:]) for p, q in zip(np.linspace(WY, 11.2, 5), np.linspace(WY, 11.2, 5)[1:])]; [g.quad('Deco', [(a, p, Z2), (b, p, Z2), (b, q, Z2), (a, q, Z2)], uvr('maru')) for a, b in ((-X0, -WX), (WX, X0)) for p, q in zip(np.linspace(YB, WY, 6), np.linspace(YB, WY, 6)[1:])]
    [g.quad('Deco', [(a, p, Z2+.012), (b, p, Z2+.012), (b, q, Z2+.012), (a, q, Z2+.012)], uvr('rug')) for a, b, p, q in ((-WX+.4, -2, 1.6, 10), (-2, 2, 1.6, 10), (2, WX-.4, 1.6, 10), (-X0+.7, -WX-.7, YB+.6, -5), (-X0+.7, -WX-.7, -5, 3), (WX+.7, X0-.7, YB+.6, -5), (WX+.7, X0-.7, -5, 3))]
    [g.quad('Deco', [(b, WY, ZC-.1), (a, WY, ZC-.1), (a, WY, Z2), (b, WY, Z2)], uvr('wain')) for a, b in ((-5.3, 0), (0, 5.3))]; [g.quad('Deco', [(s*WX, a, ZC-.1), (s*WX, b, ZC-.1), (s*WX, b, Z2), (s*WX, a, Z2)][::(1 if s < 0 else -1)], uvr('wain')) for s in (-1, 1) for a, b in ((YB, -5), (-5, WY))]
    parapet(g, (-5.3, WY+.05, Z2), (5.3, WY+.05, Z2)); [parapet(g, (s*(WX+.06), YB, Z2), (s*(WX+.06), WY, Z2)) for s in (-1, 1)]
    S.flat_floor += [(id, X0, 11.2, Z2, WY), (id, (WX, X0), WY+.1, Z2, YB), (id, (-X0, -WX), WY+.1, Z2, YB)]; S.solid += [(id, (-5.3, 5.3), (WY-.15, WY+.25), F2, F2+1.2)]+[(id, (s*(WX+.06)-.15, s*(WX+.06)+.15), (YB, WY), F2, F2+1.2) for s in (-1, 1)]+[(id, (-X0, X0), (WY+.2, YF), ZC+.05, F2-.1), (id, (WX, X0), (YB, WY), ZC+.05, F2-.1), (id, (-X0, -WX), (YB, WY), ZC+.05, F2-.1)]
    S.solid += [(id, (-X0, X0), (10.9, 12.2), F2, ZC2+.3), (id, (-X0, X0), (YB, 12.9), ZC2, ZC2+1.2), (id, (-X0, X0), (12.4, 16), 4.2, 6.4)]+[(id, tuple(sorted((s*1.25, s*X0))), (12.7, 13.15), -1, 4.4) for s in (-1, 1)]
    # 2층 벽: 옆은 닫힌 문, 앞은 꽃살 창으로 대정원이 보인다
    walls(g, (X0, 10.95), (X0, YB), F2, ZC2, 7, door=(1, 5)); walls(g, (-X0, YB), (-X0, 10.95), F2, ZC2, 7, door=(1, 5)); bs = np.arange(-2, 3)*5.45; zb, zt = F2+.94, F2+3.6
    P = lambda a, b, z0, z1, col='hallw': g.quad('Deco', [(a, 10.92, z0), (b, 10.92, z0), (b, 10.92, z1), (a, 10.92, z1)], uvc(col))
    for u in bs: a, b = max(-X0, u-2.28), min(X0, u+2.28); g.quad('Deco', [(a, 10.92, F2), (b, 10.92, F2), (b, 10.92, zb), (a, 10.92, zb)], uvr('wain')); P(a, b, F2+4.56, ZC2); g.box((a, 10.75, zb-.06), (b, 11.3, zb), 'woodl', '+y'); g.box((a, 10.8, zt), (b, 11.24, zt+.17), 'wood', '+y')
    for a, b in [(-X0, bs[0]-2.28)]*(bs[0]-2.28 > -X0)+[(u+2.28, v-2.28) for u, v in zip(bs, bs[1:])]: P(a, b, F2, ZC2, 'wood'); g.quad('Deco', [(a+.14, 10.89, F2+1.0), (b-.14, 10.89, F2+1.0), (b-.14, 10.89, ZC2-.6), (a+.14, 10.89, ZC2-.6)], uvc('hallw'))
    [g.bar((-X0, 10.86, z), (X0, 10.86, z), .14, h, 'wood') for z, h in ((ZC2-.12, .24), (F2+4.66, .16), (F2+.07, .14))]
    # 2층 천장: 둘레의 간접 등과 한 단 올린 가운데
    ex, e0, e1 = 10.2, YB+2.0, 8.6; [g.quad('Deco', [(a, p, ZC2), (a, q, ZC2), (b, q, ZC2), (b, p, ZC2)], uvc('hallw')) for a, b, p, q in ((-X0, X0, YB, e0), (-X0, X0, e1, 11.2), (-X0, -ex, e0, e1), (ex, X0, e0, e1))]; zc = ZC2+.55
    for p, q in (((-ex, e0), (ex, e0)), ((ex, e0), (ex, e1)), ((ex, e1), (-ex, e1)), ((-ex, e1), (-ex, e0))): g.quad('Lamp', [(*q, ZC2+.02), (*p, ZC2+.02), (*p, zc), (*q, zc)], uvc('lamp')); g.bar((*p, ZC2-.03), (*q, ZC2-.03), .34, .20, 'wood')
    i_ = 1.5; [g.quad('Deco', [(a, p, zc), (a, q, zc), (b, q, zc), (b, p, zc)], uvc('hallw')) for a, b, p, q in ((-ex, ex, e0, e0+i_), (-ex, ex, e1-i_, e1), (-ex, -ex+i_, e0+i_, e1-i_), (ex-i_, ex, e0+i_, e1-i_))]; g.quad('Deco', [(-ex+i_, e0+i_, zc+.1), (-ex+i_, e1-i_, zc+.1), (ex-i_, e1-i_, zc+.1), (ex-i_, e0+i_, zc+.1)], uvr('dome')); [g.bar((*p, zc+.02), (*q, zc+.02), .26, .22, 'wood') for p, q in (((-ex+i_, e0+i_), (ex-i_, e0+i_)), ((ex-i_, e0+i_), (ex-i_, e1-i_)), ((ex-i_, e1-i_), (-ex+i_, e1-i_)), ((-ex+i_, e1-i_), (-ex+i_, e0+i_)))]
    chandelier(g, 0, (e0+e1)/2, zc+.05, 1.35, 1.2); [chandelier(g, s*6.2, 5.6, zc, .72, 1.3) for s in (-1, 1)]; [chandelier(g, s*6.2, -6.2, zc, .72, 1.3) for s in (-1, 1)]
    for s in (-1, 1):
        for y in (-8.6, -2.6, 4, 8.4):      # 벽등
            for z in (F2+2.5,): g.box((s*(X0-.16)-.05, y-.06, z-.2), (s*(X0-.16)+.05, y+.06, z), 'brass'); lantern_box(g, s*(X0-.32), y, z, .7)
    # 줄 세움대와 긴 의자
    for s in (-1, 1): [g.lathe([(.16, .02), (.15, .05), (.025, .08), (.025, .95), (.045, .99), (0, 1.05)], 10, (s*4.6, y), 'brass') for y in (2.2, 4.4)]; g.tube([(s*4.6, 2.2+2.2*t, .88-.26*sin(t*pi)) for t in np.linspace(0, 1, 9)], .022, 6, 'carpet'); [(g.box((s*10.6-.35, y-1.1, .28), (s*10.6+.35, y+1.1, .46), 'cream'), [g.box((s*10.6+a*.28-.04, y+b*.98-.04, .02), (s*10.6+a*.28+.04, y+b*.98+.04, .30), 'woodd') for a in (-1, 1) for b in (-1, 1)]) for y in (4.0, 9.4)]
    return c
def yeongbin_in(S):
    """영빈관 2층 연회장: 금줄을 두른 벽판, 타원 천장, 둥근 식탁"""
    m = S.b['ybg']['at']; c = S.chunk('in_ybg', m[0], m[1], m[2]+6.32, m[3]); c['r'] = 20; g = c['body']; id = 'in_ybg'; W, D0, D1, H = 15., -13., 7., 6.48; oy = (D0+D1)/2
    nx, ny = 4, 3; xs, ys = np.linspace(-W, W, nx+1), np.linspace(D0, D1, ny+1); [g.quad('Deco', [(a, p, .02), (b, p, .02), (b, q, .02), (a, q, .02)], uvr('yrug')) for a, b in zip(xs, xs[1:]) for p, q in zip(ys, ys[1:])]
    for p, q, n, door in (((W, D1), (W, D0), 6, (1, 4)), ((W, D0), (-W, D0), 9, ()), ((-W, D0), (-W, D1), 6, (1, 4)), ((-W, D1), (W, D1), 9, (4,))):
        p, q = A(*p, 0), A(*q, 0); d = (q-p); L = float(np.linalg.norm(d)); d /= L; o = A(-d[1], d[0], 0); U = np.linspace(0, L, n+1); T = lambda s, z, k=0.: p+d*s+o*k+A(0, 0, z); hc = H-.9
        for i, (a, b) in enumerate(zip(U, U[1:])):
            g.quad('Deco', [T(a+.25, 0), T(b-.25, 0), T(b-.25, hc), T(a+.25, hc)], uvr('ypanel')); [g.quad('Deco', [T(x, 0, .0), T(y, 0, .0), T(y, hc, .0), T(x, hc, .0)], uvc('ivory')) for x, y in ((a, a+.25), (b-.25, b))]
            if i in door: g.quad('Deco', [T((a+b)/2-1.0, 0, .05), T((a+b)/2+1.0, 0, .05), T((a+b)/2+1.0, 2.7, .05), T((a+b)/2-1.0, 2.7, .05)], uvc('ivory')); [g.quad('Deco', [T((a+b)/2+s, .1+z, .06), T((a+b)/2+s+.88, .1+z, .06), T((a+b)/2+s+.88, .1+z+h, .06), T((a+b)/2+s, .1+z+h, .06)], uvr('ypanel', .05, .03, .95, .22)) for s in (-.94, .06) for z, h in ((0, .8), (.9, 1.6))]; g.bar(T((a+b)/2-1.15, 2.78, .08), T((a+b)/2+1.15, 2.78, .08), .2, .22, 'goldd')
        for u in U: g.bar(T(u, 0, .10), T(u, hc, .10), .42, .16, 'ivory'); g.bar(T(u, .5, .19), T(u, hc-.4, .19), .05, .03, 'gold'); g.box(tuple(np.minimum(T(u-.28, hc-.32, 0), T(u+.28, hc, .30))), tuple(np.maximum(T(u-.28, hc-.32, 0), T(u+.28, hc, .30))), 'gold')
        for z, k, h, cl in ((hc+.06, .26, .16, 'ivory'), (hc+.24, .36, .10, 'gold'), (hc+.42, .48, .2, 'ivory'), (hc+.60, .62, .10, 'goldd')): g.bar(T(0, z, k/2), T(L, z, k/2), k, h, cl)
        g.quad('Lamp', [T(0, hc+.66, .5), T(L, hc+.66, .5), T(L, H-.02, .3), T(0, H-.02, .3)], uvc('lamp'))
    g.quad('Deco', [(-W, D0, H), (-W, D1, H), (W, D1, H), (W, D0, H)], uvr('yoval')); [chandelier(g, x, oy, H, 1.15 if x == 0 else .9, 1.35) for x in (-8.2, 0, 8.2)]
    r = np.random.default_rng(4)
    for i in range(4):
        for j in range(2):
            x, y = -10.5+i*7, oy-4.6+j*9.0; g.lathe([(.98, .74), (1.0, .72), (1.02, .30), (1.06, .04)], 24, (x, y), 'paper'); g.lathe([(1.0, .745), (0, .75)], 24, (x, y), 'paper'); g.lathe([(.13, .75), (.17, .84), (.12, .92)], 10, (x, y), 'brass'); [g.lathe([(0, .90+.05*r.random()), (.07, 1.0), (.0, 1.08)], 6, (x+.13*cos(a), y+.13*sin(a)), ('cream', 'pink', 'white')[k % 3]) for k, a in enumerate(np.arange(7)*.9)]
            for k in range(8): a = k/8*2*pi+.2; S.put(id, 'chair', *place(c, (x+1.45*cos(a), y+1.45*sin(a), .02), a+pi/2)[:4]); g.lathe([(.12, .757), (.13, .765)], 12, (x+.74*cos(a), y+.74*sin(a)), 'white')
            S.solid.append((id, (x-1.2, x+1.2), (y-1.2, y+1.2), -1, 1.1))
    S.flat_floor.append((id, W, D1, .02, D0)); S.solid += [(id, (-W-1, -W+.3), (D0-1, D1+1), -1, 9), (id, (W-.3, W+1), (D0-1, D1+1), -1, 9), (id, (-W, W), (D0-1, D0+.3), -1, 9), (id, (-W, W), (D1-.3, D1+1), -1, 9), (id, (-W, W), (D0, D1), H-.3, 9)]; return c
def chair():      # 연회장 의자. 앞이 +y
    g = Geo(); [g.bar((x*.19, y*.18, 0), (x*.19, y*.18, .44), .035, .035, 'woodl') for x in (-1, 1) for y in (-1, 1)]; g.box((-.23, -.22, .42), (.23, .22, .50), 'sand'); [g.bar((x*.20, -.20, .46), (x*.20, -.27, 1.02), .035, .035, 'woodl') for x in (-1, 1)]; g.bar((-.21, -.27, 1.02), (.21, -.27, 1.02), .04, .06, 'woodl'); V = [(-.15, -.215, .58), (.15, -.215, .58), (.15, -.26, .97), (-.15, -.26, .97)]; g.c('sand', V, [[0, 1, 2, 3], [3, 2, 1, 0]]); return g
