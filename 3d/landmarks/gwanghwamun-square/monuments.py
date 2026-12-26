"""두 동상의 받침대와 그 둘레: 배 두 척, 돋을새김, 글자, 혼천의, 측우기, 앙부일구, 열주.
  자리는 광장의 (u, v, z)이고 앞은 남쪽(-v)이다. 받침대는 자리와 크기만 실제에 맞췄고, 꾸밈과 그림, 글자는 이 모델에서 새로 디자인했다."""
from kit import *
from site_plan import *
from letters import G, JAMO28
mat('Pedestal', (.42, .405, .37), .8); mat('PedestalLight', (.46, .45, .425), .72); mat('PedestalDark', (.20, .20, .20), .62)
mat('BronzeDark', (.085, .070, .055), .42, .85); mat('BronzeGold', (.36, .25, .115), .42, .8); mat('BronzeText', (.22, .16, .085), .4, .9); mat('BronzeNew', (.42, .27, .11), .34, .9); mat('Uplight', (.9, .88, .8), .4, emit=(1, .86, .62))

def letters(g, m, text, F, size, w=.085, gap=1.16, depth=.05, down=True):
    """F(x, z, d) -> 자리. 한 글자의 한 변이 size. down이면 세로로 쓴다. 획마다 앞면과 옆면이 있다"""
    for i, ch in enumerate(text):
        ox, oz = (0, -i*size*gap) if down else (i*size*gap, 0)
        for k, s in enumerate(G[ch]):
            for a, b in zip(s, s[1:]):
                a, b = np.array(a), np.array(b); d = (b-a)/(np.linalg.norm(b-a)+1e-9); n = np.array([-d[1], d[0]])*w/2*(1.0 if abs(d[1]) < .5 else 1.15); a, b = a-d*w*.45, b+d*w*.45; q = [a-n, b-n, b+n, a+n]; e = depth*(1+.02*k)
                v = [F(ox+x*size, oz+z*size, e) for x, z in q]+[F(ox+x*size, oz+z*size, 0) for x, z in q]; g.add(m, v, [[0, 1, 2, 3]]+[[j, j+4, (j+1) % 4+4, (j+1) % 4] for j in range(4)])

SS = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def sheet(W, H, nx, fn, rim=.05, edge=.05):
    """청동 돋을새김 판. fn(X, Z) -> 높이[m]. 둘레에 테를 두른다"""
    nz = max(4, int(nx*H/W)); X, Z = np.meshgrid(np.linspace(0, W, nx), np.linspace(0, H, nz)); h = fn(X, Z); b = np.minimum(np.minimum(X, W-X), np.minimum(Z, H-Z)); h = np.where(b < rim, edge, h) if rim else h; i = np.arange(nx*nz).reshape(nz, nx); return np.stack([X.ravel(), h.ravel(), Z.ravel()], 1), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4).tolist()
def waves(X, Z, s=.34, a=.022):      # 겹친 부채꼴 물결
    h = np.zeros_like(X)
    for i in range(int(Z.max()/(s*.36))+3, -1, -1):
        zc = i*s*.36-s*.5; u = ((X/s+.5*(i % 2)) % 1-.5)*s; d = np.hypot(u, Z-zc)/(s*.56); h = np.where((d < 1) & (Z > zc), a*(.55+.45*np.cos(d*17)), h)
    return h
def crane_wing(W, H):
    """학익진: 옛 수군 진법 그림처럼 위에서 내려다본 배들이 날개를 편 모양으로 늘어섰다"""
    P = [(W/2+t*W*.41, H*(.40+.36*abs(t)**1.5), -t*.62) for t in np.linspace(-1, 1, 11)]+[(W/2, H*.17, 0)]
    def f(X, Z):
        h = waves(X, Z, .30, .014)
        for k, (cx, cz, a) in enumerate(P):
            c, n = np.cos(a), np.sin(a); x, z = (X-cx)*c+(Z-cz)*n, -(X-cx)*n+(Z-cz)*c; L = .235 if k < 11 else .27; w = L*.44*(1-.55*np.clip(z/L, 0, 1)**2.2-.25*np.clip(-z/L, 0, 1)**2); e = np.minimum(w-np.abs(x), L-np.abs(z)); m = SS(0, .012, e); deck = .036+.010*(e < .022)+.016*SS(.0, .01, np.minimum(w*.52-np.abs(x), L*.30-np.abs(z+L*.12)))+.006*(np.abs(((z/L*4) % 1)-.5) > .42); oar = (np.abs(((z/L*3.5) % 1)-.5) < .13) & (np.abs(x) < w+.055) & (np.abs(z) < L*.70); h = np.where(oar, np.maximum(h, .022), h); h = np.maximum(h*(1-m), deck*m)
        return h
    return f

def turtle_ship(g, tf, m='BronzeDark'):
    """거북선. 길이 약 2.9m(뱃머리 -y). 배 몸, 판자 덮개와 송곳, 용머리, 노, 방패판의 구멍, 거북 꼬리"""
    n = 15; Y = np.linspace(-1.25, 1.2, n); hw = lambda y: .50*(1-.42*np.clip((-y-.45)/.9, 0, 1)**2-.30*np.clip((y-.5)/.8, 0, 1)**2); up = lambda y: .10*np.clip((abs(y)-.6)/.7, 0, 1)**2; rows = [(.42, 0), (.74, .10), (.92, .24), (1.0, .38), (1.16, .39), (1.16, .43), (1.0, .43), (1.0, .66)]
    V = []; F = []
    for s in (-1, 1):
        k = len(V)
        for y in Y: V += [(s*hw(y)*a, y, z+up(y)) for a, z in rows]
        F += [[k+i*8+j, k+i*8+j+1, k+(i+1)*8+j+1, k+(i+1)*8+j][::-s] for i in range(n-1) for j in range(7)]
    g.add(m, V, F, None, False, tf)
    for y, s in ((-1.25, -1), (1.2, 1)): P = [(a*b*hw(y), y, z+up(y)) for b in (-1, 1) for a, z in (rows[:4]+rows[7:])[::b]]; g.add(m, P, [list(range(len(P)))[::s]], None, False, tf)
    # 덮개: 볼록한 등에 여섯모 판을 새기고 송곳을 꽂는다
    A = np.linspace(-1, 1, 25); T = np.linspace(-1.32, 1.28, 53); top = lambda a, y: (hw(y)*1.06*a, y, .66+up(y)+.36*(1-abs(a)**2.3)*(1-.28*(abs(y)/1.3)**3)); V = []
    for y in T:
        for a in A: X, _, z = top(a, y); u, w = a*4, y/.22; i = round(w); c = abs(w-i); d = abs(u-(i % 2)*.5-round(u-(i % 2)*.5)); z -= .018*(max(c*1.15+d*.6, d) > .44); V.append((X, y, z))
    g.add(m, V, [[i*25+j, i*25+j+1, (i+1)*25+j+1, (i+1)*25+j] for i in range(52) for j in range(24)], None, True, tf); k = [top(a, -1.32) for a in A]; [g.add(m, [top(a, y) for a in A]+[(x*.98, y, .62+up(y)) for x, _, _ in (top(1, y), top(-1, y))], [list(range(27))[::s]], None, False, tf) for y, s in ((-1.32, 1), (1.28, -1))]
    for i in range(-5, 6):
        for j in range(-3, 4):
            a = (j+(i % 2)*.5)/4
            if abs(a) < .92: x, y, z = top(a, i*.22); g.add(m, [(x-.016, y-.016, z-.01), (x+.016, y-.016, z-.01), (x+.016, y+.016, z-.01), (x-.016, y+.016, z-.01), (x*1.06, y, z+.105)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], None, False, tf)
    for s in (-1, 1):      # 노와 대포 구멍
        for i in range(8): y = -.84+i*.24; x = s*hw(y); g.add(m, *oar(x, y, s), None, False, tf)
        for i in range(7): y = -.75+i*.25; x = s*(hw(y)+.004); g.add('PedestalDark', [(x, y-.045, .50+up(y)), (x, y+.045, .50+up(y)), (x, y+.045, .59+up(y)), (x, y-.045, .59+up(y))], [[0, 1, 2, 3][::s]], None, False, tf)
    # 용머리
    for c, r in (((0, -1.40, .80), (.10, .16, .11)), ((0, -1.53, .92), (.10, .12, .10)), ((0, -1.66, .95), (.085, .13, .055)), ((0, -1.63, .855), (.07, .11, .035)), ((.055, -1.58, 1.005), (.03, .035, .03)), ((-.055, -1.58, 1.005), (.03, .035, .03)), ((0, -1.775, .975), (.05, .03, .03))): ball(g, m, c, r, 2, tf)
    for s in (-1, 1): [g.add(m, *spike((s*.05, -1.50, 1.0), (s*(.10+.05*i), -1.28+.04*i, 1.18-.09*i), .022), None, False, tf) for i in range(4)]
    g.add(m, *spike((0, 1.25, .60), (.05, 1.66, .84), .05), None, False, tf)
def oar(x, y, s): a, b = Vector((x*1.02, y, .41)), Vector((x+s*.34, y+.10, .03)); return spike(b, a, .022, .012)
def spike(a, b, r, r1=.002):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); p = d.orthogonal().normalized(); q = d.cross(p); C = [(cos(i*pi/2), sin(i*pi/2)) for i in range(4)]; return [a+(p*c+q*s)*r for c, s in C]+[b+(p*c+q*s)*r1 for c, s in C], [[i, (i+1) % 4, (i+1) % 4+4, i+4] for i in range(4)]+[[3, 2, 1, 0], [4, 5, 6, 7]]

def panokseon(g, tf, m='BronzeDark'):
    """판옥선. 평평한 배 밑, 노를 젓는 층 위에 싸우는 갑판과 방패판, 가운데의 장대와 돛대 둘"""
    n = 13; Y = np.linspace(-1.35, 1.3, n); hw = lambda y: .46*(1-.22*np.clip((-y-.6)/.75, 0, 1)**2-.16*np.clip((y-.7)/.6, 0, 1)**2); up = lambda y: .13*np.clip((abs(y)-.5)/.85, 0, 1)**2; rows = [(.62, 0), (.84, .14), (.98, .34), (1.0, .42), (1.22, .43), (1.22, .70), (1.30, .71), (1.30, .92), (1.24, .92), (1.24, .73)]; k = len(rows); V, F = [], []
    for s in (-1, 1): b = len(V); V += [(s*hw(y)*a, y, z+up(y)) for y in Y for a, z in rows]; F += [[b+i*k+j, b+i*k+j+1, b+(i+1)*k+j+1, b+(i+1)*k+j][::-s] for i in range(n-1) for j in range(k-1)]
    g.add(m, V, F, None, False, tf); g.add(m, [(s*hw(y)*1.24, y, .73+up(y)) for y in Y for s in (-1, 1)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n-1)], None, False, tf)
    for y, s in ((Y[0], -1), (Y[-1], 1)): P = [(q*a*hw(y), y, z+up(y)) for q in (-1, 1) for a, z in rows[:8][::q]]; g.add(m, P, [list(range(16))[::s]], None, False, tf)
    for s in (-1, 1):
        for i in range(9): y = -1.0+i*.25; g.add(m, *oar(s*abs(hw(y)), y, s), None, False, tf)
        for i in range(11): y = -1.12+i*.225; x = s*(hw(y)*1.30+.004); q = up(y); g.add('PedestalDark', [(x, y-.05, .77+q), (x, y+.05, .77+q), (x, y+.05, .86+q), (x, y-.05, .86+q)], [[0, 1, 2, 3][::s]], None, False, tf)
    # 장대: 네 기둥 위의 기와지붕
    [g.box(m, (a-.022, b-.022, .72), (a+.022, b+.022, 1.24), tf=tf) for a in (-.20, .20) for b in (.0, .42)]; g.box(m, (-.25, -.05, .72), (.25, .47, .86), tf=tf); R = [(-.36, -.14, 1.22), (.36, -.14, 1.22), (.36, .56, 1.22), (-.36, .56, 1.22), (-.05, .10, 1.44), (-.05, .32, 1.44), (.05, .10, 1.44), (.05, .32, 1.44)]; g.add(m, R, [[0, 1, 6, 4], [1, 2, 7, 6], [2, 3, 5, 7], [3, 0, 4, 5], [4, 6, 7, 5], [3, 2, 1, 0]], None, False, tf)
    for y, H in ((-.62, 2.0), (.72, 1.75)): g.add(m, *spike((0, y, .70), (0, y+.06, H), .032, .020), None, False, tf); g.box(m, (-.30, y-.03, H-.34), (.30, y+.03, H-.24), tf=tf)      # 돛대와 말아 올린 돛

def yi_base():
    """이순신 장군상 받침대: 높이 10.5m. 모를 깎은 돌기둥과 팔각 앞단. 앞단에서 거북선과 판옥선이 나란히 나아가고, 옆에는 학익진을 새겼다"""
    g = Geo(); H = 10.5; W = 1.95; y0, back = -2.10, 2.25; zn = 1.62; c = .42
    def ring(z, e=0.): k = .13*(H-z)/H+e; return [(-W-k, back+k-c), (-W-k, y0-k+c), (-W-k+c, y0-k), (W+k-c, y0-k), (W+k, y0-k+c), (W+k, back+k-c), (W+k-c, back+k), (-W-k+c, back+k)]
    def wall(R, m): V = [(x, y, z) for z, r in R for x, y in r]; g.add(m, V, [[i*8+j, i*8+(j+1) % 8, (i+1)*8+(j+1) % 8, (i+1)*8+j] for i in range(len(R)-1) for j in range(8)], None, False)
    lv = [zn, 2.05, 4.30]+list(np.linspace(4.30, H-.72, 7))[1:]; R = []
    for a, b in zip(lv, lv[1:]): R += [(a+.012, ring(a)), (b-.012, ring(b)), (b-.012, ring(b, -.02)), (b+.012, ring(b, -.02))]      # 돌 켜마다 얇은 줄눈 홈
    wall(R[:-2], 'Pedestal'); wall([(H-.72, ring(H-.72)), (H-.72, ring(H, .05)), (H-.60, ring(H, .05)), (H-.52, ring(H, -.02)), (H-.34, ring(H, -.02)), (H-.24, ring(H, .11)), (H-.09, ring(H, .11)), (H-.05, ring(H, .07))], 'Pedestal'); g.add('Pedestal', [(x, y, H-.05) for x, y in ring(H, .07)], [list(range(8))]); g.box('Pedestal', (-1.55, -1.45, H-.06), (1.55, 1.45, H))
    # 팔각 앞단: 켜를 물리고 물결 띠를 두른다
    N = [(-W-.12, back), (-W-.12, -3.05), (-W+.95, -4.15), (W-.95, -4.15), (W+.12, -3.05), (W+.12, back)]; n = 6
    for z0, z1, k in ((.32, .56, 1.04), (.56, 1.40, 1.), (1.40, zn, 1.03)): V = [(x*k, y*k if y < 0 else y, z) for z in (z0, z1) for x, y in N]; g.add('Pedestal', V, [[j, (j+1) % n, n+(j+1) % n, n+j] for j in range(n)]+[list(range(n, 2*n))])
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5)):
        p, q = np.array(N[a]), np.array(N[b]); L = np.linalg.norm(q-p); d = (q-p)/L; o = np.array([d[1], -d[0]]); P, f = sheet(L, .62, int(L*30), lambda X, Z: waves(X, Z, .31, .030), 0); g.add('BronzeDark', [(*(p+d*x+o*(.012+h)), .67+z) for x, h, z in P], f, None, True)
    [g.box('BronzeDark', (x-.045, y-.045, .64), (x+.045, y+.045, 1.32)) for x, y in N[1:5]]; [g.tube('BronzeDark', [(*(np.array(p)*1.006), z) for p in N], .028, 6) for z in (.655, 1.305)]
    # 낮은 받침단: 길쭉한 팔각
    for k, z0, z1 in ((1., 0, .17), (.93, .17, .34)): V = [(x*k, -.55+y*k, z) for z in (z0, z1) for x, y in ((-3.1, 3.9), (-3.1, -3.9), (-1.7, -5.4), (1.7, -5.4), (3.1, -3.9), (3.1, 3.9), (1.7, 5.4), (-1.7, 5.4))]; g.add('PedestalLight', V, [[j, (j+1) % 8, 8+(j+1) % 8, 8+j] for j in range(8)]+[list(range(8, 16))], None, False)
    T = lambda x, a, k: Matrix.Translation((x, -3.10, zn-.02)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Scale(k, 4); turtle_ship(g, T(-.88, -.10, .60)); panokseon(g, T(.90, .10, .62))
    F = lambda x, z, d: (x, y0-.13*(H-z)/H-d, z); letters(g, 'BronzeText', '이순신장군', lambda x, z, d: F(x-.46, z+8.02, d), .92, w=.12, gap=1.22, depth=.055)
    for s in (-1, 1):      # 양옆의 학익진
        P, f = sheet(3.3, 1.9, 180, crane_wing(3.3, 1.9)); X = W+.13*(H-3.2)/H+.05; g.add('BronzeDark', [(s*(X+h), s*(x-1.65)+.07, 2.22+z) for x, h, z in P], f, None, True); g.box('BronzeDark', (min(s*W, s*X), -1.62, 2.18), (max(s*W, s*X), 1.76, 4.16))
    for y, z, a, b in ((back+.10, 3.5, 1.5, 1.1), (back+.11, 2.2, 1.3, .8)): g.box('BronzeDark', (-a/2, y-.05, z), (a/2, y+.06, z+b)); [g.box('BronzeText', (-a/2+.12, y+.06, z+b-.16-.10*i), (a/2-.12-(.3 if i % 4 == 3 else 0), y+.066, z+b-.12-.10*i)) for i in range(int((b-.2)/.10))]
    for s in (-1, 1):
        for y in (-4.75, 3.6): g.lathe('Uplight', [(.001, .37), (.12, .37), (.14, .34)], 10, (s*1.7, y))
    return g

def sejong_base():
    """세종대왕상 받침대: 낮은 바닥단, 비스듬한 단, 네모난 몸. 뒤에는 지하 전시관 세종이야기로 가는 문"""
    g = Geo(); g.box('PedestalLight', (-6.15, -6.15, 0), (6.15, 6.15, .22)); g.box('PedestalLight', (-5.8, -5.8, .22), (5.8, 5.8, .42)); A, B = [(5.5, 4.6), (3.7, 3.4)]; Z0, Z1 = .42, 2.2
    ring = lambda t: [(sx*(A[0]+(B[0]-A[0])*t), sy*(A[1]+(B[1]-A[1])*t), Z0+(Z1-Z0)*t) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; n = 4      # 비스듬한 돌단 네 켜
    for i in range(n):
        a, b = ring(i/n), ring((i+1)/n-.012); c = [(x*.995, y*.995, z+.02) for x, y, z in ring((i+1)/n-.012)]; g.add('PedestalLight', a+b+c, [[j, (j+1) % 4, (j+1) % 4+4, j+4] for j in range(4)]+[[j+4, (j+1) % 4+4, (j+1) % 4+8, j+8] for j in range(4)])
    g.add('PedestalLight', ring(1), [[0, 1, 2, 3]])
    for z0, z1, e in ((2.2, 2.74, 0), (2.76, 3.30, 0)): g.box('PedestalLight', (-3.0-e, -3.1-e, z0), (3.0+e, 3.1+e, z1))
    g.box('PedestalDark', (-2.98, -3.08, 2.7), (2.98, 3.08, 2.8), skip='-z +z')
    sl = (A[1]-B[1])/(Z1-Z0); fy = lambda z: -(A[1]-sl*(z-Z0)); letters(g, 'BronzeGold', '세종대왕', lambda x, z, d: (x-1.93, -3.1-d, z+2.33), .84, w=.115, gap=1.20, depth=.06, down=False)      # 이름은 몸의 앞면에
    for r in range(2): letters(g, 'BronzeText', JAMO28[r*14:r*14+14], lambda x, z, d, r=r: (x-3.18, fy(z+1.42-.62*r)-d, z+1.42-.62*r), .36, w=.12, gap=1.31, depth=.03, down=False)      # 비탈에는 스물여덟 자
    # 뒤쪽 문: 어두운 문틀과 유리문, 지붕 판
    g.box('PedestalDark', (-2.9, 3.0, .22), (2.9, 5.55, 2.95)); g.box('Dark', (-2.45, 5.5, .22), (2.45, 5.58, 2.55)); g.box('DoorGlow', (-2.35, 5.56, .26), (2.35, 5.60, 2.45)); g.box('PedestalLight', (-3.2, 3.0, 2.95), (3.2, 5.9, 3.12)); [g.box('SteelDark', (x-.03, 5.58, .22), (x+.03, 5.66, 2.5)) for x in (-2.35, -1.17, 0, 1.17, 2.35)]
    for s in (-1, 1):      # 옆면: 산과 물결의 긴 띠
        def hills(X, Z): h = waves(X, Z, .30, .022)*(Z < .34); [h := np.maximum(h, (Z > .24)*(.040-.006*i)*SS(0, .035, w*(1-((np.abs(X-c)/w)**1.6))-(Z-.24)*w/t)*(.72+.28*np.cos((X-c)*34))) for i, (c, w, t) in enumerate(((1.8, .50, .52), (.95, .46, .40), (2.65, .46, .40), (.35, .34, .28), (3.25, .34, .28)))]; return h
        P, f = sheet(3.6, .9, 130, hills, .045, .045); g.add('PedestalLight', [(s*(3.0+h), s*(x-1.8), 2.30+z) for x, h, z in P], f, None, True)
    for x in (-5.0, -2.5, 0, 2.5, 5.0): g.box('Uplight', (x-.35, -6.0, .22), (x+.35, -5.9, .26))
    return g

def constellation(X, Z, W, H, seed):      # 둥근 하늘과 별자리
    r = np.random.default_rng(seed); cx, cz, R = W/2, H*.60, W*.40; d = np.hypot(X-cx, Z-cz); h = .020*(np.abs(d-R) < .014)+.012*(np.abs(d-R*.55) < .009)
    for i in range(7):
        a = i*.9+r.random(); q = R*(.25+.6*r.random()); P = [(cx+q*np.cos(a+j*.28), cz+q*np.sin(a+j*.28)+.04*r.normal()) for j in range(3)]
        for (x0, z0), (x1, z1) in zip(P, P[1:]): v = (x1-x0, z1-z0); t = np.clip(((X-x0)*v[0]+(Z-z0)*v[1])/(v[0]**2+v[1]**2+1e-9), 0, 1); h = np.maximum(h, .012*(np.hypot(X-x0-t*v[0], Z-z0-t*v[1]) < .008))
        for x, z in P: h = np.maximum(h, .034*np.sqrt(np.maximum(0, 1-((X-x)**2+(Z-z)**2)/.024**2)))
    return np.maximum(h, waves(X, Z, .21, .018)*(Z < H*.24))
def score(X, Z, W, H, seed):      # 정간보: 우물 정 자로 칸을 나눈 악보. 칸의 점은 지어낸 가락이다
    r = np.random.default_rng(seed); nx, nz = 4, 8; u, v = (X-.09)/(W-.18)*nx, (Z-.09)/(H-.18)*nz; m = (u > 0) & (u < nx) & (v > 0) & (v < nz); a, b = u-np.floor(u), v-np.floor(v); g = (np.minimum(a, 1-a) < .05) | (np.minimum(b, 1-b) < .055); on = r.random((nz+1, nx+1)) < .55; i, j = np.clip(np.floor(u).astype(int), 0, nx), np.clip(np.floor(v).astype(int), 0, nz); d = np.hypot((a-.5)*(W-.18)/nx, (b-.5)*(H-.18)/nz); return m*np.maximum(.016*g, on[j, i]*.032*np.sqrt(np.maximum(0, 1-(d/.045)**2)))
def pillars():
    """동상 뒤의 열주 여섯: 자리와 크기만 실제에 맞췄다. 그림은 별자리, 정간보, 자모로 새로 디자인했다"""
    B = Geo(); B.box('PedestalLight', (-.62, -.62, 0), (.62, .62, .28)); B.box('PedestalLight', (-.44, -.44, .28), (.44, .44, 3.6)); B.box('PedestalLight', (-.52, -.52, 3.6), (.52, .52, 3.8)); F = []; W, H = .74, 2.30
    for q in range(3):
        g = Geo(); P, f = sheet(W, H, (40, 40, 12)[q], [lambda X, Z: constellation(X, Z, W, H, 3), lambda X, Z: score(X, Z, W, H, 5), lambda X, Z: X*0][q], .035, .026); g.add('BronzeNew', [(x-W/2, -.445-h, .85+z) for x, h, z in P], f, None, True)
        if q == 2: [letters(g, 'BronzeText', c, lambda x, z, d, a=a, b=b: (x-.30+.33*a, -.447-d, z+2.70-.355*b), .24, w=.13, depth=.022) for (b, a), c in zip(np.ndindex(6, 2), 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌ')]
        F.append(g.mesh(f'PillarRelief{q}'))
    b = B.mesh('Pillar'); return [((s*4.6, 13.2+i*4.2), b, [F[(i+q+(s > 0)) % 3] for q in range(4)]) for s in (-1, 1) for i in range(3)]

def ring_(g, m, tf, r, w, t, seg=64):      # 납작한 고리
    P = [(r-w/2, -t/2), (r+w/2, -t/2), (r+w/2, t/2), (r-w/2, t/2), (r-w/2, -t/2)]; g.lathe(m, P, seg, tf=tf, smooth=False)
def instruments():
    g = Geo()
    # 앙부일구: 오목한 해시계. 안쪽에 절기선과 시각선, 그림자 바늘
    c = uv(29.6, -356.4); T = Matrix.Translation((*c, 0)); g.lathe('PedestalLight', [(1.7, 0), (1.7, .16), (1.45, .16), (1.45, .34), (1.0, .34), (.01, .34)], 8, tf=T, smooth=False, a0=pi/8); R = 1.0; zc = 1.72
    for a in (pi/4, 3*pi/4, 5*pi/4, 7*pi/4): g.tube('BronzeNew', [Vector((*c, 0))+Vector((cos(a)*r, sin(a)*r, z)) for r, z in ((.95, .34), (.92, .60), (.70, .84), (.62, 1.0))], [.10, .07, .06, .09], 8); ball(g, 'BronzeNew', (c[0]+cos(a)*.95, c[1]+sin(a)*.95, .42), (.13, .13, .09), 1)
    A = np.linspace(.03, pi/2, 9); g.lathe('BronzeNew', [(R*1.06*sin(a), zc-R*1.06*cos(a)) for a in A]+[(R*1.18, zc), (R*1.18, zc+.05), (R*.99, zc+.05), (R*.98, zc)]+[(R*.98*sin(a), zc-R*.98*cos(a)) for a in A[::-1]], 40, tf=T)
    ax = Vector((0, cos(radians(37.6)), sin(radians(37.6)))); e1 = Vector((1, 0, 0)); e2 = ax.cross(e1); C = Vector((*c, zc))
    for k in range(-3, 4): d = radians(k*7.8); g.tube('BronzeText', [C+(-ax*sin(d)+(e1*cos(t)+e2*sin(t))*cos(d))*R*.972 for t in np.linspace(0, 2*pi, 49) if (-ax*sin(d)+(e1*cos(t)+e2*sin(t))*cos(d)).z < -.03], .008, 4)
    for h in range(-6, 7): t = -pi/2+h*pi/12; s_ = 1 if (e1*cos(-pi/2)+e2*sin(-pi/2)).z < 0 else -1; g.tube('BronzeText', [C+(-ax*sin(d)+(e1*cos(t*s_)+e2*sin(t*s_))*cos(d))*R*.972 for d in np.linspace(-.41, .41, 9) if (-ax*sin(d)+(e1*cos(t*s_)+e2*sin(t*s_))*cos(d)).z < -.03] or [C, C], .007, 4)
    g.add('BronzeNew', *spike(C-ax*R*.96, C, .06, .006))
    # 측우기: 돌 받침 위의 쇠통
    c = uv(30.0, -360.6); T = Matrix.Translation((*c, 0)); g.box('PedestalLight', (-1.0, -1.0, 0), (1.0, 1.0, .18), tf=T); g.box('PedestalLight', (-.62, -.62, .18), (.62, .62, 1.12), tf=T); g.box('PedestalDark', (-.5, -.625, .45), (.5, .62, .85), tf=T, skip='-z +z'); g.lathe('BronzeNew', [(.01, 1.12), (.30, 1.12), (.30, 1.16), (.27, 1.17), (.27, 1.62), (.295, 1.63), (.295, 1.68), (.27, 1.69), (.27, 2.10), (.295, 2.11), (.295, 2.18), (.24, 2.18), (.24, 1.2), (.01, 1.2)], 28, tf=T)
    # 혼천의: 용 네 마리가 받치는 겹고리
    c = uv(30.3, -364.5); C = Vector((*c, 2.75)); T = Matrix.Translation((*c, 0)); g.lathe('PedestalLight', [(2.5, 0), (2.5, .16), (2.2, .16), (2.2, .32), (.01, .32)], 8, tf=T, smooth=False, a0=pi/8)
    B = Matrix.Translation(C); tilt = Matrix.Rotation(radians(90-37.6), 4, 'X'); ring_(g, 'BronzeNew', B, 1.62, .20, .07); ring_(g, 'BronzeNew', B @ Matrix.Rotation(pi/2, 4, 'Y'), 1.50, .16, .09); ring_(g, 'BronzeNew', B @ Matrix.Rotation(pi/2, 4, 'X'), 1.50, .13, .06)
    ring_(g, 'BronzeNew', B @ tilt, 1.32, .13, .06); ring_(g, 'BronzeNew', B @ tilt @ Matrix.Rotation(radians(23.5), 4, 'Y'), 1.32, .13, .05); [ring_(g, 'BronzeNew', B @ tilt @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(pi/2, 4, 'Y'), 1.14, .09, .05) for a in (.4, .4+pi/2)]; ax = (B @ tilt).to_3x3() @ Vector((0, 0, 1)); g.add('BronzeNew', *spike(C-ax*1.5, C+ax*1.5, .03, .03)); ball(g, 'BronzeNew', C, (.42, .42, .42), 3)
    sd = np.random.default_rng(2).normal(size=(70, 3)); sd /= np.linalg.norm(sd, axis=1)[:, None]; [ball(g, 'BronzeText', C+Vector(p)*.42, (.017, .017, .017), 1) for p in sd]
    for a in (pi/4, 3*pi/4, 5*pi/4, 7*pi/4):      # 용이 감고 오르는 기둥
        P = [Vector((*c, 0))+Vector((cos(a+.35*sin(t*7))*(1.72-.12*sin(t*pi))+0, sin(a+.35*sin(t*7))*(1.72-.12*sin(t*pi)), .32+2.38*t)) for t in np.linspace(0, 1, 22)]; g.tube('BronzeNew', P, [.115-.045*i/21 for i in range(22)], 8); q = P[-1]; o = Vector((cos(a), sin(a), 0))
        for d, r in ((.0, .15), (.16, .12), (.30, .08)): ball(g, 'BronzeNew', q+o*d+Vector((0, 0, .04)), (r, r, r*.8), 2)
        [g.add('BronzeNew', *spike(q+Vector((0, 0, .1)), q-o*.28+Vector((-o.y*s*.12, o.x*s*.12, .30)), .03)) for s in (-1, 1)]; [g.add('BronzeNew', *spike(p, p+(p-Vector((*c, p.z))).normalized()*.13+Vector((0, 0, .10)), .05)) for p in P[2:-2:2]]
    g.tube('BronzeNew', [(*c, .32), (*c, .9), (*c, 1.25)], [.35, .16, .12], 12); ball(g, 'BronzeNew', (*c, 1.2), (.2, .2, .14), 2); return g
