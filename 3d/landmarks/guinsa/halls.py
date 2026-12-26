"""건물: 층수, 발코니, 벽 칸, 지붕을 값으로 받아 콘크리트로 지은 여러 층 한옥을 세운다. 건물마다 제자리 좌표는 용마루가 x, 앞이 +y, 바닥이 z 0"""
from kit import *
from math import radians, atan2
from layout import Z0
import numpy as np
class Scene:
    """건물마다 몸체(늘 보이는 것), 가까운 지붕, 먼 지붕을 모으고, 공포와 난간 같은 되풀이 조각은 자리만 적는다"""
    def __init__(s): s.b = {}; s.inst = {}; s.lib = {}; s.flat_floor = []; s.solid = []; s.lamps = []
    def chunk(s, id, x, y, z, rz): s.b[id] = c = dict(body=Geo(), hi=Geo(), lo=Geo(), at=(x, y, z, rz), r=10.); return c
    def put(s, id, kind, x, y, z, rz=0., sx=1.): s.inst.setdefault(kind, []).append((id, x, y, z, rz, sx))
def place(c, p, rz=0.): x, y, z, r = c['at']; return x+p[0]*cos(r)-p[1]*sin(r), y+p[0]*sin(r)+p[1]*cos(r), z+p[2], r+rz
class Side:
    """한 면을 그 면의 자리에서 만든다: u는 면을 따라, o는 벽 중심에서 바깥으로"""
    def __init__(s, c, S, id, a, L, D): s.g = Geo(); s.c, s.S, s.id, s.a, s.L, s.D = c, S, id, a, L, D
    def q(s, u0, u1, z0, z1, o, tex, a=0., b=0., c=1., d=1.): s.g.quad('Deco', [(u1, s.D+o, z0), (u0, s.D+o, z0), (u0, s.D+o, z1), (u1, s.D+o, z1)], uvr(tex, a, b, c, d))
    def fill(s, u0, u1, z0, z1, o, col, m='Deco'): s.g.quad(m, [(u1, s.D+o, z0), (u0, s.D+o, z0), (u0, s.D+o, z1), (u1, s.D+o, z1)], uvc(col) if m == 'Deco' else [(u1/3, z0/3), (u0/3, z0/3), (u0/3, z1/3), (u1/3, z1/3)])
    def box(s, u0, u1, z0, z1, o0, o1, col='red', skip='', m='Deco'): s.g.box((u0, s.D+o0, z0), (u1, s.D+o1, z1), col, skip, m)
    def bar(s, a, b, *k, **q): s.g.bar((a[0], s.D+a[1], a[2]), (b[0], s.D+b[1], b[2]), *k, **q)
    def put(s, kind, u, o, z, sx=1., turn=0.): x, y = u, s.D+o; c, q = cos(s.a), sin(s.a); X = place(s.c, (x*c-y*q, x*q+y*c, z), s.a+turn); s.S.put(s.id, kind, X[0], X[1], X[2], X[3], sx)
    def done(s): s.c['body'].merge(s.g, rz=s.a)
def spans(L, w): n = max(1, round(L/w)); return np.linspace(-L/2, L/2, n+1)
BOARD = ('wall', 'wallw', 'wallg')
def bay(s, u0, u1, z0, z1, kind, r):
    """기둥 사이 한 칸. 아래 하방, 중방을 두르고 창, 문, 회벽, 그림 판을 끼운다"""
    o = -.13; w = u1-u0
    if kind == 'plain': s.fill(u0, u1, z0, z1, o, 'conc'); return
    if kind == 'garage': s.fill(u0, u1, z0, z1, o, 'conc'); s.fill(u0+.25, u1-.25, z0, z1-.55, o+.03, 'shutter'); [s.box(u0+.25, u1-.25, z, z+.03, o+.03, o+.05, 'gray', '-y') for z in np.arange(z0+.35, z1-.6, .35)]; return
    if kind == 'glass': s.fill(u0, u1, z0, z1, o, 'conc'); s.q(u0+.15, u1-.15, z0+.02, z1-.35, o+.04, 'glassdoor'); return
    s.box(u0, u1, z0, z0+.22, -.2, -.02, 'wine', '-x +x -y -z')
    if kind in ('door', 'doorr', 'doorg'): n = max(2, round(w/1.05)); [s.q(u0+w*i/n, u0+w*(i+1)/n, z0+.22, z1, o, kind) for i in range(n)]; s.box(u0, u1, z1-.1, z1, -.2, -.05, 'wine', '-x +x -y'); return
    m = z0+.22+(z1-z0-.22)*.30; s.box(u0, u1, m-.07, m+.07, -.2, -.04, 'wine', '-x +x -y')
    if kind in ('win', 'win2', 'win3'):
        if w > 3.0: t = w*.21; s.q(u0+t, u1-t, z0+.22, z1, o, kind); [(s.q(a, b, z0+.22, m, o, 'wall'), s.q(a, b, m, z1, o, r.choice(('mural3', 'wall', 'wallw')) if w > 3.4 else 'wall')) for a, b in ((u0, u0+t), (u1-t, u1))]; [s.box(u-.06, u+.06, z0+.22, z1, -.2, -.05, 'wine', '-y -z +z') for u in (u0+t, u1-t)]
        else: s.q(u0, u1, m, z1, o, kind); s.q(u0, u1, z0+.22, m, o, 'wall')
    elif kind == 'mural': s.q(u0, u1, z0+.22, m, o, 'wallg'); s.q(u0+w*.04, u1-w*.04, m, z1, o, f'mural{r.integers(6)}')
    else: s.q(u0, u1, z0+.22, m, o, kind if kind in BOARD else 'wall'); s.q(u0, u1, m, z1, o, kind if kind in BOARD else 'wall')
def sign(s, u, o, z, w, h, tex, tilt=.16):      # 현판: 앞으로 숙여 건다
    y = s.D+o; t = tilt*h; p = [(u+w/2, y, z), (u-w/2, y, z), (u-w/2, y+t, z+h), (u+w/2, y+t, z+h)]; s.g.quad('Deco', p, uvr(tex)); q = [(a, b-.1, c) for a, b, c in p]; s.g.c('verm', p+q, [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [4, 7, 6, 5]])
def gables(c, S, id, l, w, z, over, look='gray', n=2, th=.34, rs=1., kind='gable', rise=None, chw=1., yi=None, lift=None, s=.34, xi=None, zr=None, cx=.5):
    """공포 위에 지붕을 얹는다. l, w: 기둥 바깥 치수, z: 평방 윗면"""
    X, Y = l/2+over, w/2+over; H = .2+(n+2)*th; zp = z+H-.1; xp, yp = l/2+s*n, w/2+s*n
    if kind == 'skirt': rise = zr-(z+H-.3); xi, yi = xi, yi; slope = .68*rise/(Y-yi); ze = zp+.42-min(slope*(Y-yp), 1.3); R = Roof('skirt', X, Y, ze, zr, lift if lift is not None else .35+.012*l, cx, cx, xi, yi, k=.34)
    else:
        rise = rise or Y*.60; ze = zp+.42-.68*rise/Y*(Y-yp); yi = yi or Y*.50; xf = l/2-(Y-yi)*.42+over*.15 if xi is None else xi; R = Roof('gable', X, Y, ze, ze+rise, lift if lift is not None else .42+.013*l, cx, cx, xf-.55, yi, xf)
    k = dict(rs=rs, chw=chw); q = roof_hi(R, look, xp, yp, zp, **k); f = roof_lo(R, look, xp, yp, zp, **k); c['hi'].merge(q); c['lo'].merge(f)      # 4분의 1만 둔다. 화면과 모델에서 네 번 거울처럼 놓는다
    for a, L, D in ((0, l, w/2), (pi/2, w, l/2), (pi, l, w/2), (-pi/2, w, l/2)):      # 공포 띠와 그 사이 벽
        d = Side(c, S, id, a, L, D); N = max(2, round(L/1.65)); U = np.linspace(-L/2, L/2, N+1); [d.q(p, t, z, z+H, -.12, LOOKS[look]['po']) for p, t in zip(U, U[1:])]; [d.put(f'bk{n}{"g" if look == "gold" else ""}', u, 0, z, 1.) for u in U[:-1]]; d.done()
    return R, zp
def flatroof(c, l, w, z, over, look='gray', inner=1.3, rise=1.05, deck='roofwhite', n=1):      # 가운데가 평평한 지붕: 둘레만 기와
    X, Y = l/2+over, w/2+over; R = Roof('skirt', X, Y, z-.15, z+rise, .30, .4, .4, l/2-inner, w/2-inner, k=.34); q, f = roof_hi(R, look, l/2+.3, w/2+.3, z+.15), roof_lo(R, look, l/2+.3, w/2+.3, z+.15); c['hi'].merge(q); c['lo'].merge(f)
    g = c['body']; a, b = l/2-inner, w/2-inner; g.quad('Deco', [(-a, -b, z+rise+.05), (a, -b, z+rise+.05), (a, b, z+rise+.05), (-a, b, z+rise+.05)], uvc(deck)); return z+rise+.05, a, b
def balcony(d, z, u0, u1, out, rail, r, look='gray', stairs=()):      # 내민 마루: 밑면의 연꽃 매듭 판, 붉은 테, 까치발, 난간
    n = max(1, round((u1-u0)/3.2)); U = np.linspace(u0, u1, n+1); d.box(u0, u1, z-.26, z, -.15, out, 'wine', '-x +x -y -z +z' if 0 else '-y -z', ); g = d.g
    for a, b in zip(U, U[1:]): g.quad('Deco', [(a, d.D-.15, z-.26), (b, d.D-.15, z-.26), (b, d.D+out, z-.26), (a, d.D+out, z-.26)][::-1], uvr('soffit')); d.q(a, b, z-.24, z-.03, out+.012, 'beam2' if r.random() < 2 else 'beam')
    for u in U[1:-1] if n > 2 else U: silhouette(g, [(0, -.75), (.12, -.72), (.30, -.50), (out*.62, -.30), (out*.86, -.26), (out*.86, 0), (0, 0)], (u, d.D-.05, z-.26), (0, 1), .16, 'verm', side='turq')
    k = max(1, round((u1-u0)/RAIL)); w = (u1-u0)/k; [d.put('railr' if rail == 'red' else 'railw', u0+i*w, out-.18, z, w/RAIL) for i in range(k)]
def building(S, b):
    """층마다 기둥, 보, 벽 칸, 발코니를 쌓고 공포와 지붕을 얹는다"""
    r = np.random.default_rng(sum(map(ord, b['id']))); id = b['id']; l, w, F = b['l'], b['w'], b['floors']; rz = radians(b['ang'])+(0 if b['front'] == 1 else pi); c = S.chunk(id, b['x'], b['y'], b['z']-Z0, rz); c['r'] = max(l, w)/2+2; g = c['body']; look = b.get('look', 'gray'); over = b.get('over', 2.); rail = b.get('rail'); n = len(F); top = sum(F); L_ = LOOKS[look]; H0 = .32
    small = w < 9; nb = b.get('gong', 1 if small else 2); th = .27 if small else .32; beam = .38 if small else .46; roof = b.get('roof', 'gable'); xs, ys = spans(l, 3.5 if l > 16 else 3.1), spans(w, 3.6)
    g.box((-l/2-.7, -w/2-.7, -.9), (l/2+.7, w/2+.7, H0 if n < 3 and not b.get('shop') else .12), m='Stone', skip='-z'); S.solid.append((id, l/2+.45, w/2+.45, -1, top+4))
    lower = ('win', 'win2', 'win3')[r.integers(3)]; z = .12 if n >= 3 or b.get('shop') else H0
    for i, h in enumerate(F):
        z1 = z+h-(z-0 if i == 0 else 0); last = i == n-1; zt = z1-beam-(.16 if last else 0)
        for k, (a, L, D, U) in enumerate(((0, l, w/2, xs), (pi/2, w, l/2, ys), (pi, l, w/2, xs), (-pi/2, w, l/2, ys))):
            d = Side(c, S, id, a, L, D); N = len(U)-1; mid = N//2; front = k == 0; side = k in (1, 3)
            for u in U[:-1]: d.g.tube([(u, D, z-.02), (u, D, zt)], .19 if small else .23, 7, 'red'); d.g.tube([(u, D, zt-.42), (u, D, zt)], (.20 if small else .24), 7, 'turq'); d.g.tube([(u, D, zt-.50), (u, D, zt-.42)], (.205 if small else .245), 7, 'verm')
            for j in range(N):
                if i == 0 and b.get('garage'): kind = 'garage' if front and j % 2 == 0 else 'glass' if front else 'plain'
                elif i == 0 and b.get('shop') and front: kind = 'glass'
                elif i == 0 and b.get('entry') and front: kind = 'glass' if abs(j-mid) <= 0 else lower
                elif last and n > 1 and (front or side) and roof == 'gable': kind = ('door' if (j+mid) % 2 == 0 else 'mural') if front else ('mural', 'win2')[j % 2]
                elif n == 1 and front: kind = 'doorr' if j == mid or N > 5 and abs(j-mid) == 2 else 'win2'
                elif k == 2: kind = ('win2', 'wall', 'wallw')[(j+i) % 3]
                else: kind = lower if front or j % 2 == 0 else 'wallw'
                bay(d, U[j]+.1, U[j+1]-.1, z, zt, kind, r); d.bar((U[j], 0, zt+beam/2), (U[j+1], 0, zt+beam/2), .34, beam, 'turq', uv=L_['beam'] if last or i % 2 else L_['beam2'], top=False)
                if last and roof == 'gable': d.box(U[j], U[j+1], z1-.16, z1, -.2, .27, L_['a1'], '-x +x -y +z')
            if front or side and n > 1:      # 주련
                if last and roof == 'gable' and front: [d.q(u-.13, u+.13, z+.5, zt-.7, .245, 'juryeon') for u in U[1:-1]]
            if front and last and b.get('sign'): sw = 2.5 if w > 12 else 1.9; sign(d, 0, .32 if roof == 'gable' else .25, z1-.52, sw, sw*.33, b['sign'])
            if front and last and i: S.lamps += [(*place(c, (u, w/2+1., z+2.4))[:3], 0) for u in xs[1:-1:2]]
            sk = b.get('skirt', ())
            if i and rail and (front or side) and i not in sk:
                kind = 'white' if rail == 'white' and i == n-1 or rail == 'mix' and i == 1 else 'red'; out = 1.45 if front else 1.05; u0, u1 = (-L/2-1.05, L/2+1.05) if front else (-L/2, L/2+.02) if k == 1 else (-L/2-.02, L/2); u0, u1 = (-L/2-1.05, L/2+1.05) if front else ((-L/2, L/2+1.45) if k == 3 else (-L/2-1.45, L/2)); u0, u1 = (u0, u1) if front else ((-L/2+0., L/2+1.45) if k == 3 else (-L/2-1.45, L/2)); balcony(d, z, u0, u1, out, kind, r)
            d.done()
        if i in b.get('skirt', ()): gables(c, S, id, l, w, z-1.15, 1.75, look, 1, .24, kind='skirt', yi=w/2+.05, xi=l/2+.05, zr=z+.55, lift=.4)
        z = z1
    if roof == 'gable': gables(c, S, id, l, w, z, over, look, nb, th)
    else:
        zd, a, e = flatroof(c, l, w, z, over, look, .9 if roof == 'deck' else 1.6); c['deck'] = zd
        if roof == 'deck': S.flat_floor.append((id, a, e, zd)); [(d := Side(c, S, id, A_, L, D)) and [d.put('railw', -L/2+i*L/max(1, round(L/1.6)), 0, zd, L/max(1, round(L/1.6))/RAIL) for i in range(max(1, round(L/1.6)))] for A_, L, D in ((0, 2*a, e), (pi/2, 2*e, a), (pi, 2*a, e), (-pi/2, 2*e, a))]
        else: d = Side(c, S, id, 0, 2*a, e); g.box((-a, -e, zd), (a, -e+.12, zd+.5), 'roofwhite', '-z'); g.box((-a, e-.12, zd), (a, e, zd+.5), 'roofwhite', '-z'); g.box((-a, -e, zd), (-a+.12, e, zd+.5), 'roofwhite', '-z'); g.box((a-.12, -e, zd), (a, e, zd+.5), 'roofwhite', '-z'); g.box((-2, -1.5, zd), (1.6, 1.5, zd+2.2), 'roofwhite', '-z')
    if b.get('stair'):      # 옆에 붙은 바깥 계단
        z = 0; u = l/2+1.35
        for i, h in enumerate(F[:-1]): s = 1 if i % 2 == 0 else -1; stairs(g, (u, -s*w*.36, z+.1), (u, s*w*.36, z+h), 1.3, 'conc'); g.box((u-.7, s*w*.36-(.0 if s > 0 else 1.3), z+h-.16), (u+.7, s*w*.36+(1.3 if s > 0 else 0), z+h), 'conc'); z += h
    if b.get('steps'): stairs(g, (0, w/2+5.6, -.2), (0, w/2+1.0, F[0]), 3.2, 'stone', m='Stone')
    if b.get('garage'): g.box((-l/2-6.5, -w*.36, -.6), (-l/2-.6, w*.30, 7.2), 'conc', '-z'); g.box((-l/2-6.8, -w*.36-.3, 7.2), (-l/2-.4, w*.30+.3, 7.5), 'roofwhite', '-z'); g.lathe([(.38, 0), (.38, 19), (.45, 19), (.45, 19.4), (.3, 19.4)], 10, (-l/2-5.2, -w*.2), 'shutter'); [g.box((-l/2-6.54, -w*.2+k*2.4, 3.2), (-l/2-6.5, -w*.2+k*2.4+1.3, 4.6), 'glass') for k in range(3)]; stairs(g, (-l/2-3.4, w*.30+5.2, 0), (-l/2-3.4, w*.30+.6, 3.4), 2.2, 'conc')
    if id == 'gwangmyeong': g.lathe([(.75, -1), (.68, 27), (.78, 27), (.78, 27.8), (.5, 27.8)], 14, (l/2-4, -w/2-4), 'shutter'); g.box((l/2-7, -w/2-7.5, -1), (l/2+1, -w/2-1.2, 4.2), 'conc', '-z'); g.box((-l/2-3.6, -4, 0), (-l/2-.4, 4, top-.6), 'conc', '-z'); g.box((-l/2-3.8, -4.2, top-.6), (-l/2-.4, 4.2, top-.3), 'roofwhite', '-z')
    return c
def stairs(g, a, b, w, col='stone', m='Deco', rise=.17, solid=True):      # a에서 b로 오르는 계단. 옆은 막는다
    a, b = A(*a), A(*b); n = max(2, round(abs(b[2]-a[2])/rise)); d = b-a; q = np.array([-d[1], d[0], 0]); q = q/np.linalg.norm(q)*w/2; V = []; F = []
    for i in range(n): p, t = a+d*A(1, 1, 0)*i/n, a+d*A(1, 1, 0)*(i+1)/n; z0, z1 = a[2]+d[2]*i/n, a[2]+d[2]*(i+1)/n; k = len(V); lo = A(0, 0, z1-max(.4, .5)); V += [A(*(p-q)[:2], z0), A(*(p+q)[:2], z0), A(*(p+q)[:2], z1), A(*(p-q)[:2], z1), A(*(t+q)[:2], z1), A(*(t-q)[:2], z1), A(*(p-q)[:2], z0-.4), A(*(t-q)[:2], z1-.4), A(*(p+q)[:2], z0-.4), A(*(t+q)[:2], z1-.4)]; F += [[k+1, k, k+3, k+2], [k+2, k+3, k+5, k+4], [k+6, k+7, k+5, k+3], [k+9, k+8, k+2, k+4], [k+8, k+9, k+7, k+6]]
    if m == 'Deco': g.c(col, V, F)
    else: g.stone(m, V, F)
def cheeks(g, a, b, w, h=.5, t=.32, m='Stone'):      # 계단 양옆의 소맷돌
    a, b = A(*a), A(*b); d = b-a; q = np.array([-d[1], d[0], 0]); q /= np.linalg.norm(q); u = d*A(1, 1, 0)/np.linalg.norm(d[:2])
    for s in (-1, 1):
        o = q*s*(w/2+t/2); P = [a+o-u*.3+A(0, 0, -.5), a+o-u*.3+A(0, 0, h*.8), b+o+A(0, 0, h), b+o+A(0, 0, -.5)]; V = [p+q*k for k in (-t/2, t/2) for p in P]; g.stone(m, V, [[0, 1, 2, 3], [7, 6, 5, 4], [1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7]] if 1 else []); g.lathe([(0, .42), (.10, .38), (.17, .24), (.14, .10), (.10, 0)][::-1], 8, tuple((a+o-u*.1)[:2]), m=m) if 0 else None
def gongpo_side(d, z, L, n, look='gray', H=None, step=1.65): pass
# ───────────────────────────── 이름난 건물
def daebeoptang(S, h):
    """5층 대법당: 네 층은 수행처와 기도실, 맨 위 마당에 설법보전. x 자리: 앞(동쪽)이 +y"""
    c = S.chunk('hall', h['x'], h['y'], h['base']-Z0, radians(-90)); g = c['body']; r = np.random.default_rng(5); W, Dp = 37.6, 36.; c['r'] = 26; Hh = h['z']-h['base']; F = [Hh/4]*4; yc = 0; xs, ys = spans(W, 4.2), spans(Dp, 4.5); g.box((-W/2-.6, -Dp/2, -1), (W/2+.6, Dp/2+.6, .12), m='Stone', skip='-z'); z = .1
    for i, fh in enumerate(F):
        z1 = z+fh; zt = z1-.55
        for k, (a, L, D, U) in enumerate(((0, W, Dp/2, xs), (pi/2, Dp, W/2, ys), (pi, W, Dp/2, xs), (-pi/2, Dp, W/2, ys))):
            d = Side(c, S, 'hall', a, L, D); N = len(U)-1
            for u in U[:-1]: d.g.tube([(u, D, z-.02), (u, D, zt)], .30, 8, 'red'); d.g.tube([(u, D, zt-.5), (u, D, zt)], .31, 8, 'turq'); d.g.tube([(u, D, zt-.6), (u, D, zt-.5)], .315, 8, 'verm')
            for j in range(N): kind = 'plain' if k == 2 else ('glass' if i == 0 and k == 0 and abs(j-N/2+.5) < 2 else 'win3' if k == 0 else ('win3', 'mural')[(j+i) % 2]); bay(d, U[j]+.14, U[j+1]-.14, z, zt, kind, r); d.bar((U[j], 0, zt+.27), (U[j+1], 0, zt+.27), .4, .55, 'turq', uv='beam', top=False)
            if i and k != 2: u0, u1 = (-L/2-1.2, L/2+1.2) if k == 0 else ((-L/2, L/2+1.6) if k == 3 else (-L/2-1.6, L/2)); balcony(d, z, u0, u1, 1.6 if k == 0 else 1.2, 'red', r)
            if i == 3: zz = z1; u0, u1 = (-L/2-1.4, L/2+1.4) if k in (0, 2) else (-L/2-1.4, L/2+1.4); d.box(u0, u1, zz-.35, zz+.0, -.3, 1.4, 'stone', '-z', m='Stone'); m = round((u1-u0)/1.6); (k != 2) and [d.put('railw', u0+q*(u1-u0)/m, 1.2, zz, (u1-u0)/m/RAIL) for q in range(m)]
            d.done()
        z = z1
    zf = z; g.quad('Deco', [(-W/2-1, -Dp/2-1, zf), (W/2+1, -Dp/2-1, zf), (W/2+1, Dp/2+1, zf), (-W/2-1, Dp/2+1, zf)], uvc('roofwhite')); S.solid.append(('hall', W/2+.5, Dp/2+.5, -1, Hh-.6)); S.flat_floor.append(('hall', W/2+1, Dp/2+1, zf))
    # 설법보전: 돌기단 2m, 정면 일곱 칸, 청록 꽃살문
    l, w = 32.2, 16.2; y0 = -7.6; zb = zf+2.0; s = S.chunk('seolbeop', *place(c, (0, y0, zb))[:3], radians(-90)); s['r'] = 20; q = s['body']; q.box((-l/2-1.9, -w/2-1.2, -2.0), (l/2+1.9, w/2+2.7, 0), m='Stone', skip='-z'); q.box((-l/2-2.1, -w/2-1.4, -.18), (l/2+2.1, w/2+2.9, .02), m='Stone')
    xs, ys = np.linspace(-l/2, l/2, 8), np.linspace(-w/2, w/2, 5); hc = 5.3; Fl = .35
    q.box((-l/2-.35, -w/2-.35, 0), (l/2+.35, w/2+.35, Fl), m='Stone', skip='-z')
    for k, (a, L, D, U) in enumerate(((0, l, w/2, xs), (pi/2, w, l/2, ys), (pi, l, w/2, xs), (-pi/2, w, l/2, ys))):
        d = Side(s, S, 'seolbeop', a, L, D); N = len(U)-1
        for u in U[:-1]: d.g.tube([(u, D, Fl), (u, D, hc)], .30, 10, 'red'); d.g.tube([(u, D, hc-.75), (u, D, hc)], .31, 10, 'turq'); d.g.tube([(u, D, hc-.85), (u, D, hc-.75)], .315, 10, 'verm'); d.g.lathe([(.42, Fl), (.40, Fl+.12), (.32, Fl+.16)], 10, (u, D), m='Stone')
        for j in range(N):
            open_ = k == 0 and j in (1, 3, 5)      # 가운데와 양옆 칸의 문은 열어 둔다
            if open_: doorway(d, U[j]+.22, U[j+1]-.22, Fl, 3.75, 'door')
            elif k == 0: d.box(U[j], U[j+1], Fl, Fl+.25, -.2, -.02, 'wine', '-x +x -y -z'); m = 4; ww = (U[j+1]-U[j]-.44)/m; [d.q(U[j]+.22+ww*t, U[j]+.22+ww*(t+1), Fl+.25, 3.75, -.1, 'door') for t in range(m)]
            else: bay(d, U[j]+.2, U[j+1]-.2, Fl, 3.75, ('win3', 'mural')[j % 2] if k != 2 else 'mural', r)
            d.box(U[j], U[j+1], 3.75, 3.95, -.18, .05, 'wine', '-x +x -y'); m = 3; ww = (U[j+1]-U[j]-.4)/m; [d.q(U[j]+.2+ww*t, U[j]+.2+ww*(t+1), 3.95, hc-.6, -.1, 'mural5' if t == 1 else 'mural3') for t in range(m)]; d.bar((U[j], 0, hc-.3), (U[j+1], 0, hc-.3), .42, .6, 'turq', uv='beam', top=False); d.box(U[j], U[j+1], hc, hc+.18, -.24, .32, 'verm', '-x +x -y +z')
        if k == 0: [d.q(u-.17, u+.17, 1.3, hc-1.1, .32, 'juryeon') for u in U[1:-1]]; sign(d, 0, .55, hc+.25, 3.6, 1.2, 's_seolbeop')
        d.done()
    gables(s, S, 'seolbeop', l, w, hc+.18, 3.3, 'gray', 3, .34, rs=1.15, chw=1.25, rise=7.0)
    for x, ww in ((0, 5.), (-9.2, 3.6), (9.2, 3.6)): a, b = (x, w/2+2.7+3.4, -2.0), (x, w/2+2.7, 0); stairs(q, a, b, ww, m='Stone'); cheeks(q, a, b, ww); S.flat_floor.append(('stair', *place(s, (x, w/2+4.4, 0)), ww/2, 1.7, -2., 0.))
    e = w/2+2.62      # 기단의 난간: 계단 자리는 비운다
    for a, b in ((-l/2-1.9, -11.3), (-7.1, -2.8), (2.8, 7.1), (11.3, l/2+1.9)): m = max(1, round((b-a)/1.6)); [S.put('seolbeop', 'railw', *place(s, (a+i*(b-a)/m, e, 0))[:4], (b-a)/m/RAIL) for i in range(m)]
    S.flat_floor.append(('seolbeop', l/2+1.9, w/2+2.7, 0., -w/2-1.2)); censer(q, (-4.9, w/2+5.2, -2.0), 1.); censer(q, (4.9, w/2+5.2, -2.), 1.); S.lamps += [(*place(s, (u, w/2+1.6, 3.6))[:3], 0) for u in (-13, -4.6, 4.6, 13)]
    return c, s
def doorway(d, u0, u1, z0, z1, tex):      # 열어 둔 문: 문짝을 양옆으로 접어 바깥으로 젖힌다
    w = (u1-u0)/4; d.box(u0, u1, z0, z0+.12, -.22, .0, 'wine', '-x +x -z')
    for s, u in ((1, u0), (-1, u1)): V = [(u, d.D-.05, z0+.12), (u+s*.12, d.D+w*1.7, z0+.12), (u+s*.12, d.D+w*1.7, z1), (u, d.D-.05, z1)]; g = d.g; k = uvr(tex); g.quad('Deco', V, k); g.quad('Deco', [(a+s*.05, b, c) for a, b, c in V][::-1], k[::-1])
def censer(g, p, s=1.):      # 청동 향로: 세 발, 둥근 배, 여섯 기둥의 지붕
    q = Geo(); q.lathe([(.62, 0), (.62, .10), (.5, .14)], 8, col='iron'); [q.tube([(.42*cos(a), .42*sin(a), .12), (.46*cos(a), .46*sin(a), .4), (.36*cos(a), .36*sin(a), .62)], [.07, .09, .13], 6, 'iron') for a in (0, 2.09, 4.19)]; q.lathe([(.12, .55), (.46, .66), (.60, .92), (.52, 1.18), (.42, 1.25), (.50, 1.32), (.46, 1.36), (0, 1.33)], 14, col='iron'); [q.tube([(.36*cos(a), .36*sin(a), 1.3), (.36*cos(a), .36*sin(a), 2.05)], .035, 5, 'iron') for a in np.arange(6)*pi/3]; q.lathe([(.44, 2.05), (.80, 2.02), (.84, 2.07), (.50, 2.26), (.22, 2.46), (.10, 2.52), (.13, 2.62), (0, 2.76)], 12, col='iron'); g.merge(q, *p, sx=s, sy=s, sz=s)
def daejosajeon(S, h):
    """대조사전: 겉은 세 층, 안은 한 통. 황금빛 기와와 금빛 꽃살문. 앞이 +y"""
    c = S.chunk('daejo', h['x'], h['y'], h['z']-Z0+1.7, radians(h['ang'])); c['r'] = 18; g = c['body']; id = 'daejo'; l, w = 18.6, 14.4; base = -1.7
    g.box((-l/2-3.2, -w/2-2.6, base-.6), (l/2+3.2, w/2+4.2, 0), m='Stone', skip='-z'); g.box((-l/2-3.4, -w/2-2.8, -.2), (l/2+3.4, w/2+4.4, .02), m='Stone'); g.box((-l/2-3.4, -w/2-2.8, base-.6), (l/2+3.4, w/2+4.4, base+.22), m='Stone', skip='-z')
    U0 = np.arange(-l/2-2.6, l/2+2.7, 1.86); [g.box((u-.07, w/2+4.18, base+.25), (u+.07, w/2+4.26, -.22), m='Stone') for u in U0]
    Fl = .4; g.box((-l/2-.45, -w/2-.45, 0), (l/2+.45, w/2+.45, Fl), m='Stone', skip='-z'); r = np.random.default_rng(3)
    def tier(l, w, z0, z1, nx, ny, low):
        xs, ys = np.linspace(-l/2, l/2, nx+1), np.linspace(-w/2, w/2, ny+1); R_ = .36 if low else .26; bm = .62 if low else .46; zt = z1-bm-.2
        for k, (a, L, D, U) in enumerate(((0, l, w/2, xs), (pi/2, w, l/2, ys), (pi, l, w/2, xs), (-pi/2, w, l/2, ys))):
            d = Side(c, S, id, a, L, D); N = len(U)-1
            for u in U[:-1]: d.g.tube([(u, D, z0), (u, D, zt+bm)], R_, 12, 'red'); d.g.lathe([(R_+.012, zt-(1.1 if low else .5)), (R_+.012, zt+.02)], 12, (u, D), uv='gcol'); low and d.g.lathe([(.52, z0), (.50, z0+.14), (R_+.03, z0+.2)], 12, (u, D), m='Stone')
            for j in range(N):
                a_, b_ = U[j]+R_*.7, U[j+1]-R_*.7
                if low and k == 0 and 0 < j < N-1: top_ = z0+3.5; doorway(d, a_, b_, z0, top_, 'doorg') if j == N//2 else [d.q(a_+(b_-a_)*t/4, a_+(b_-a_)*(t+1)/4, z0+.2, top_, -.1, 'doorg') for t in range(4)]; d.box(a_, b_, z0, z0+.2, -.2, 0, 'wine', '-x +x -y -z') if j != N//2 else None; d.box(U[j], U[j+1], top_, top_+.2, -.2, .06, 'goldd', '-x +x -y'); m = 3; [d.q(a_+(b_-a_)*t/m, a_+(b_-a_)*(t+1)/m, top_+.2, zt, -.1, 'gceil') for t in range(m)]
                elif low: d.box(U[j], U[j+1], z0, z0+.25, -.2, 0, 'wine', '-x +x -y -z'); m0 = z0+1.3; m = 2; [(d.q(a_+(b_-a_)*t/m, a_+(b_-a_)*(t+1)/m, z0+.25, m0, -.1, 'altar', 0, .1, .25, .9), d.q(a_+(b_-a_)*t/m, a_+(b_-a_)*(t+1)/m, m0, zt, -.1, 'doorg' if k == 0 or j % 2 == 0 and k != 2 else 'wallw')) for t in range(m)]; d.box(U[j], U[j+1], m0-.08, m0+.08, -.2, -.02, 'goldd', '-x +x -y')
                else: m = 3; [d.q(a_+(b_-a_)*t/m, a_+(b_-a_)*(t+1)/m, z0, zt, -.1, 'winl', .334*(t % 3), 0, .334*(t % 3)+.33, 1) for t in range(m)]
                d.bar((U[j], 0, zt+bm/2), (U[j+1], 0, zt+bm/2), .44 if low else .34, bm, 'maroon', uv='gbeam', top=False); d.box(U[j], U[j+1], z1-.2, z1, -.26, .34, 'goldd', '-x +x -y +z')
            if low and k == 0: [d.q(u-.17, u+.17, z0+.9, zt-1.25, .385, 'juryeon') for u in U[1:-1]]
            if not low and k == 0 and z0 > 12: sign(d, 0, .5, z1-.3, 3.0, 1.0, 's_daejo')
            d.done()
    l2, w2, l3, w3 = 14.6, 10.6, 11.2, 7.4
    tier(l, w, Fl, 5.9, 5, 4, True); gables(c, S, id, l, w, 5.9, 3.5, 'gold', 2, .33, kind='skirt', xi=l2/2, yi=w2/2, zr=9.7, rs=1.05, lift=.85); g.box((-l2/2+.1, -w2/2+.1, 9.2), (l2/2-.1, w2/2-.1, 9.6), 'maroon', '-z')
    tier(l2, w2, 9.7, 11.2, 5, 4, False); gables(c, S, id, l2, w2, 11.2, 3.0, 'gold', 2, .30, kind='skirt', xi=l3/2, yi=w3/2, zr=14.6, lift=.75)
    tier(l3, w3, 14.6, 16.1, 5, 3, False); gables(c, S, id, l3, w3, 16.1, 2.7, 'gold', 2, .30, rise=3.9, chw=1.15, rs=1.05, lift=.7)
    ww = 6.4; a, b = (0, w/2+4.2+3.1, base), (0, w/2+4.2, 0); stairs(g, a, b, ww, m='Stone'); cheeks(g, a, b, ww); S.flat_floor.append(('stair', *place(c, (0, w/2+4.2+1.55, 0)), ww/2, 1.55, base, 0.)); S.flat_floor.append((id, l/2+3.2, w/2+4.2, 0., -w/2-2.6))
    for a, b in ((-l/2-3.1, -3.6), (3.6, l/2+3.1)): m = round((b-a)/1.6); [S.put(id, 'railw', *place(c, (a+i*(b-a)/m, w/2+4.05, 0))[:4], (b-a)/m/RAIL) for i in range(m)]
    for s in (-1, 1): L = w+6.6; m = round(L/1.6); [S.put(id, 'railw', *place(c, (s*(l/2+3.05), -w/2-2.5+i*L/m, 0), pi/2)[:4], L/m/RAIL) for i in range(m)]
    S.lamps += [(*place(c, (u, w/2+1.8, 4.6))[:3], 1) for u in (-7.4, -3.7, 0, 3.7, 7.4)]
    return c
def cheonwangmun(S, h):
    """사천왕문: 큰 무지개문 하나와 작은 문 둘을 낸 돌 석축 위의 세 칸 누각. 길은 y를 따라 지난다"""
    c = S.chunk('cheon', h['x'], h['y'], h['z']-Z0, radians(h['ang'])); c['r'] = 13; g = c['body']; id = 'cheon'; L, W, H = 17.5, 8.6, 6.4; r = np.random.default_rng(1)
    arch(g, L, W, H, [(0, 3.05, 5.0), (-6.0, 1.05, 3.1), (6.0, 1.05, 3.1)]); g.box((-L/2-.25, -W/2-.25, H), (L/2+.25, W/2+.25, H+.35), m='Stone')
    for a, l_, D in ((0, L, W/2), (pi/2, W, L/2), (pi, L, W/2), (-pi/2, W, L/2)): d = Side(c, S, id, a, l_, D); m = round(l_/1.6); [d.put('railw', -l_/2+i*l_/m, -.05, H+.35, l_/m/RAIL) for i in range(m)]
    l, w = 12.6, 5.4; z0 = H+.35; hc = z0+3.9; xs, ys = np.linspace(-l/2, l/2, 4), np.linspace(-w/2, w/2, 3)
    for k, (a, L_, D, U) in enumerate(((0, l, w/2, xs), (pi/2, w, l/2, ys), (pi, l, w/2, xs), (-pi/2, w, l/2, ys))):
        d = Side(c, S, id, a, L_, D); N = len(U)-1
        for u in U[:-1]: d.g.tube([(u, D, z0), (u, D, hc)], .26, 9, 'red'); d.g.tube([(u, D, hc-.6), (u, D, hc)], .27, 9, 'turq'); d.g.lathe([(.4, z0), (.36, z0+.18)], 9, (u, D), m='Stone')
        for j in range(N): bay(d, U[j]+.18, U[j+1]-.18, z0, hc-.5, 'doorr' if j == 1 and k in (0, 2) else 'mural', r); d.bar((U[j], 0, hc-.25), (U[j+1], 0, hc-.25), .36, .5, 'turq', uv='beam', top=False); d.box(U[j], U[j+1], hc, hc+.16, -.22, .28, 'verm', '-x +x -y +z')
        if k in (0, 2): sign(d, 0, .4, hc+.1, 2.7, .9, 's_cheon')
        d.done()
    gables(c, S, id, l, w, hc+.16, 2.7, 'gray', 2, .32, rise=4.0, yi=2.9)
    for s in (-1, 1): a, b = (s*(L/2+1.4), -W/2-6.0, .0), (s*(L/2+1.4), W/2-1.4, H+.3); stairs(g, a, b, 2.2, m='Stone'); cheeks(g, a, b, 2.2, .7); g.box((s*(L/2+1.4)-1.4, W/2-1.4, -.5), (s*(L/2+1.4)+1.4, W/2, H+.3), m='Stone', skip='-z')
    S.solid += [(id, (-L/2, -3.3), (-W/2, W/2), -1, H), (id, (3.3, L/2), (-W/2, W/2), -1, H), (id, (-L/2, L/2), (-W/2, W/2), 5.2, H+9)]; S.lamps += [(*place(c, (0, s*4.6, 4.))[:3], 0) for s in (-1, 1)]; return c
def arch(g, L, W, H, holes, n=12):      # 무지개문을 낸 석축. holes: (가운데, 반지름, 높이)
    holes = sorted(holes); xs = [-L/2]
    for y in (W/2, -W/2):
        P = []; prev = -L/2; f = (lambda q: q) if y > 0 else (lambda q: q[::-1])
        def face(a, b, c, d): g.stone('Block', [(a[0], y, a[1]), (b[0], y, b[1]), (c[0], y, c[1]), (d[0], y, d[1])], [f([3, 2, 1, 0])])
        for x, r, t in holes:
            sp = t-r; face((prev, -.6), (x-r, -.6), (x-r, H), (prev, H)); A_ = [(x-r*cos(a), sp+r*sin(a)) for a in np.linspace(0, pi, n+1)]
            for p, q in zip(A_, A_[1:]): face(p, q, (q[0], H), (p[0], H))
            for a in range(n):      # 홍예돌
                t0, t1 = pi*a/n, pi*(a+.94)/n; V = [(x-R_*cos(t), y+(.09 if y > 0 else -.09), sp+R_*sin(t)) for R_, t in ((r, t0), (r, t1), (r+.5 if r > 2 else r+.32, t1), (r+.5 if r > 2 else r+.32, t0))]; g.stone('Stone', V, [f([3, 2, 1, 0])], 2.5)
            prev = x+r
        face((prev, -.6), (L/2, -.6), (L/2, H), (prev, H))
    for x, r, t in holes:
        sp = t-r; A_ = [(x-r, -.6)]+[(x-r*cos(a), sp+r*sin(a)) for a in np.linspace(0, pi, n+1)]+[(x+r, -.6)]
        for p, q in zip(A_, A_[1:]): g.stone('Block', [(p[0], -W/2, p[1]), (q[0], -W/2, q[1]), (q[0], W/2, q[1]), (p[0], W/2, p[1])], [[0, 1, 2, 3]])
    g.box((-L/2, -W/2, -.6), (L/2, W/2, H), m='Block', skip='-y +y -z')
def iljumun(S, h):
    """일주문: 굵은 기둥 둘 위에 겹겹의 다포와 큰 지붕. 앞뒤로 비스듬한 버팀 기둥"""
    c = S.chunk('ilju', h['x'], h['y'], h['z']-Z0, radians(h['ang'])); c['r'] = 9; g = c['body']; id = 'ilju'; l, w = 7.4, 1.7; hc = 5.0
    for s in (-1, 1):
        x = s*l/2; g.lathe([(.95, 0), (.98, .25), (.78, .45), (.62, .62)], 12, (x, 0), m='Stone'); g.tube([(x, 0, .6), (x, 0, hc)], [.52, .46], 12, 'red'); g.lathe([(.53, hc-1.0), (.53, hc)], 12, (x, 0), uv='gcol')
        for t in (-1, 1): g.tube([(x, t*2.5, .3), (x, t*.35, 3.6)], .20, 8, 'red'); g.lathe([(.42, 0), (.4, .25), (.28, .36)], 8, (x, t*2.5), m='Stone'); g.bar((x, t*.2, 3.0), (x, t*1.35, 2.35), .16, .26, 'turq')
    for z, h_, u in ((hc-.95, .5, 'beam2'), (hc-.35, .62, 'beam')): g.bar((-l/2-.7, 0, z), (l/2+.7, 0, z), .42, h_, 'turq', uv=u, cap='flower')
    for y in (-w/2, w/2): g.bar((-l/2-.6, y, hc+.12), (l/2+.6, y, hc+.12), .4, .34, 'verm', uv='beam2')
    for x in (-l/2-.4, l/2+.4): g.bar((x, -w/2-.2, hc+.12), (x, w/2+.2, hc+.12), .4, .34, 'verm', uv='beam2')
    g.box((-l/2-.8, -w/2-.2, hc+.28), (l/2+.8, w/2+.2, hc+.42), 'verm'); d = Side(c, S, id, 0, l, w/2); sign(d, 0, .5, hc+.25, 2.6, .86, 's_ilju'); d.done(); d = Side(c, S, id, pi, l, w/2); sign(d, 0, .5, hc+.25, 2.6, .86, 's_temple'); d.done()
    gables(c, S, id, l+1.2, w, hc+.42, 3.0, 'gray', 3, .33, rise=3.6, yi=1.7, xi=l/2+1.4, rs=1.05, lift=.7); S.solid += [(id, (s*l/2-.7, s*l/2+.7), (-2.9, 2.9), -1, 4) for s in (-1, 1)]+[(id, (-l/2-1.5, l/2+1.5), (-2, 2), 4.3, 11)]; S.lamps += [(*place(c, (0, s*2., 4.4))[:3], 0) for s in (-1, 1)]; return c
def jonggak(S, h):
    """종각: 아래에 큰 종, 위에 큰 북을 둔 두 층 누각"""
    c = S.chunk('bell', h['x'], h['y'], h['z']-Z0, h['ang']); c['r'] = 8; g = c['body']; id = 'bell'; l, w = 8.6, 8.6; r = np.random.default_rng(2); g.box((-5.3, -5.3, -.8), (5.3, 5.3, .5), m='Stone', skip='-z'); U = np.linspace(-l/2, l/2, 4)
    for z0, z1, top in ((.5, 4.6, False), (4.85, 8.3, True)):
        for k in range(4):
            a = k*pi/2; d = Side(c, S, id, a, l, w/2)
            for u in U[:-1]: d.g.tube([(u, w/2, z0), (u, w/2, z1-.4)], .24, 9, 'red'); d.g.tube([(u, w/2, z1-1.0), (u, w/2, z1-.4)], .25, 9, 'turq')
            for a_, b_ in zip(U, U[1:]): d.bar((a_, 0, z1-.22), (b_, 0, z1-.22), .34, .46, 'turq', uv='beam', top=False); top and d.box(a_, b_, z1, z1+.15, -.2, .28, 'verm', '-x +x -y +z'); d.box(a_, b_, z1-.62, z1-.5, -.05, .05, 'verm', '-x +x')
            if top: balcony(d, 4.85, -w/2-1.1, w/2+1.1, 1.1, 'red', r); k in (0, 2) and sign(d, 0, .36, z1-.35, 2.0, .66, 's_jong')
            d.done()
        if top: g.box((-l/2, -w/2, 4.6), (l/2, w/2, 4.85), 'woodd')
    gables(c, S, id, l, w, 8.45, 2.6, 'gray', 2, .30, rise=4.2, yi=3.4)
    g.tube([(-l/2+.3, 0, 4.0), (l/2-.3, 0, 4.0)], .2, 8, 'verm'); g.lathe([(0, 1.0), (1.02, 1.0), (1.08, 1.0), (1.10, 1.12), (1.02, 1.6), (.96, 2.4), (.80, 3.05), (.48, 3.28), (.0, 3.34)], 24, uv='bell'); [g.tube([(s*.3, 0, 3.3), (s*.18, 0, 3.62), (0, 0, 3.78)], .07, 6, 'iron') for s in (-1, 1)]; g.tube([(0, 0, 3.7), (0, 0, 4.0)], .05, 5, 'iron'); g.tube([(1.5, 0, 1.75), (3.6, 0, 1.75)], .13, 8, 'wood')
    g.tube([(-.95, 0, 6.75), (.95, 0, 6.75)], [1.02, 1.02], 22, 'verm', cap='drum'); g.lathe([(1.02, 0), (0, .02)], 22) if 0 else None; g.quad('Deco', [(-.96, -.98, 5.77), (-.96, -.98, 7.73), (-.96, .98, 7.73), (-.96, .98, 5.77)][::1], uvr('drum')) if 0 else None; [g.box((x-.12, -.9, 4.85), (x+.12, .9, 5.85), 'red') for x in (-.6, .6)]
    S.solid.append((id, 1.6, 1.6, 0, 4)); return c
def corridor(S, id, a, b, w, z0, z1, legs_to, h=2.7):      # 지붕 덮인 구름다리. a, b: 양 끝, z0, z1: 마루 높이
    A_, B_ = np.array(a, float), np.array(b, float); L = float(np.hypot(*(B_-A_))); m = (A_+B_)/2; rz = atan2(*(B_-A_)[::-1]); c = S.chunk(id, m[0], m[1], (z0+z1)/2-Z0, rz); c['r'] = L/2+2; g = c['body']; r = np.random.default_rng(9); xs = spans(L, 3.1); g.box((-L/2, -w/2, -.42), (L/2, w/2, 0), 'woodd')
    for k, a_ in ((0, 0), (1, pi)):
        d = Side(c, S, id, a_, L, w/2); [d.g.tube([(u, w/2, 0), (u, w/2, h)], .15, 7, 'red') for u in xs]; n = round(L/1.6); [d.put('railr', -L/2+i*L/n, -.02, 0, L/n/RAIL) for i in range(n)]; [d.bar((p, 0, h-.17), (q, 0, h-.17), .24, .34, 'turq', uv='beam2', top=False) for p, q in zip(xs, xs[1:])]; [d.q(p, q, -.42, -.02, .02, 'beam2') for p, q in zip(xs, xs[1:])]; d.done()
    gables(c, S, id, L, w, h, 1.15, 'gray', 0, .22, rise=1.5, yi=.9, xi=L/2+.3, lift=.25, cx=.25)
    for u in xs[1:-1:2]: g.lathe([(.42, legs_to-(z0+z1)/2-.5), (.36, -.42)], 9, (u, 0), 'red'); g.box((u-.25, -w/2, -.85), (u+.25, w/2, -.42), 'turq')
    S.flat_floor.append((id, L/2, w/2, 0.)); return c
