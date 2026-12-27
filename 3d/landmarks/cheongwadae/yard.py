"""마당의 것: 정문과 담, 등기둥, 석등, 표지석, 바위, 못, 분수대, 석조여래좌상, 신무문"""
from halls import *
from sculpt import *
def lotus(g, z, r, h, n=16, m='Stone', at=(0, 0), up=True, sq=False):      # 연꽃잎을 두른 받침
    g.lathe([(r*.72, z), (r*.95, z+h*.45), (r, z+h), (0, z+h)] if up else [(r, z), (r*.95, z+h*.5), (r*.72, z+h)], 24, at, m=m)
    for i in range(n): a = i/n*2*pi; c, s = cos(a), sin(a); p = [(.80, 0, .0), (.93, .11, .3), (1.0, 0, .98), (.93, -.11, .3), (1.05, 0, .42)]; V = [(at[0]+r*(x*c-y*s*1.), at[1]+r*(x*s+y*c), z+(t if up else 1-t)*h) for x, y, t in p]; g.stone(m, V, [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]] if up else [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]])
def seokdeung():      # 석등
    g = Geo(); g.lathe([(.62, -.2), (.62, .18)], 8, m='Stone', smooth=False); lotus(g, .18, .52, .24, 8, up=False); g.lathe([(.20, .42), (.17, 1.0), (.20, 1.62)], 8, m='Stone', smooth=False); lotus(g, 1.62, .50, .22, 8); g.lathe([(.32, 1.84), (.32, 2.36)], 8, m='Stone', smooth=False); g.lathe([(.32, 2.36), (.66, 2.40), (.70, 2.48), (.34, 2.72), (.12, 2.80), (.17, 2.94), (0, 3.12)], 8, m='Stone', smooth=False)
    for i in range(4): a = i*pi/2; c, s = cos(a), sin(a); o = .325; g.add('Lamp', [(x*c-o*s, x*s+o*c, z) for x, z in ((.085, 1.94), (-.085, 1.94), (-.085, 2.27), (.085, 2.27))], [[0, 1, 2, 3]], uvc('cream'))
    return g
def rock(seed, n=10):      # 바위
    r = np.random.default_rng(seed); g = Geo(); ph = r.random(4)*6; prof = [(0.05, -.42), (.62, -.36), (1, -.05), (.92, .28), (.55, .52), (.0, .60)]; V = []
    for q, z in prof: V += [(q*cos(a)*(1+.20*sin(2*a+ph[0])+.12*sin(3*a+ph[1])), q*sin(a)*.86*(1+.16*sin(2*a+ph[2])), z*(1+.22*sin(a+ph[3]))) for a in np.arange(n)/n*2*pi]
    F = [[i*n+j, i*n+(j+1) % n, i*n+n+(j+1) % n, i*n+n+j] for i in range(5) for j in range(n)]; g.add('Rock', V, F, [[(V[q][0]*.4+V[q][1]*.2, V[q][2]*.4+V[q][1]*.2) for q in f] for f in F], True); return g
def lantern_box(g, x, y, z, k=1.):      # 네모난 창호등
    a = .15*k; h = .40*k; g.add('Lamp', [(x-a, y-a, z), (x+a, y-a, z), (x+a, y+a, z), (x-a, y+a, z), (x-a*1.15, y-a*1.15, z+h), (x+a*1.15, y-a*1.15, z+h), (x+a*1.15, y+a*1.15, z+h), (x-a*1.15, y+a*1.15, z+h)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0]], uvc('lamp')); g.box((x-a*1.5, y-a*1.5, z+h), (x+a*1.5, y+a*1.5, z+h+.05*k), 'granl'); g.lathe([(a*1.4, z+h+.05*k), (.02, z+h+.20*k)], 4, (x, y), 'granl', smooth=False); [g.box((x+i*a*1.05-.015, y+j*a*1.05-.015, z-.02), (x+i*a*1.05+.015, y+j*a*1.05+.015, z+h), 'granl', '-z +z') for i in (-1, 1) for j in (-1, 1)]
def lamppost(col='granl', arms=3):      # 흰 기둥에 네모난 등을 매단 길가 등
    g = Geo(); g.lathe([(.17, 0), (.17, .10), (.11, .22), (.075, .7), (.06, 3.9), (.075, 3.95), (.02, 4.1)], 10, col=col)
    for z, L in ((3.55, .72), (3.75, .40)): g.box((-L, -.03, z), (L, .03, z+.06), col); g.box((-.03, -L, z), (.03, L, z+.06), col)
    for i in range(4): a = i*pi/2; x, y = .64*cos(a), .64*sin(a); lantern_box(g, x, y, 3.02); g.box((x-.012, y-.012, 3.5), (x+.012, y+.012, 3.56), col)
    return g
def lamp_low(): g = Geo(); g.box((-.16, -.16, 0), (.16, .16, .12), m='Stone', skip='-z'); g.box((-.11, -.11, .12), (.11, .11, .62), m='Stone', skip='-z'); g.box((-.12, -.12, .62), (.12, .12, .80), 'lamp', '-z', 'Lamp'); g.box((-.2, -.2, .80), (.2, .2, .88), m='Stone'); return g
def damjang():      # 담 한 칸(2m): 사고석 벽과 기와 얹은 머리. 높이는 바깥에서 보이는 만큼만
    g = Geo(); w = 2.; h = 2.15
    for y, o in ((.26, 1), (-.26, -1)): P = [(w, y, -1), (0, y, -1), (0, y, .45), (w, y, .45)][::o]; g.stone('Block', P, [[0, 1, 2, 3]]); P = [(w, y, .45), (0, y, .45), (0, y, h), (w, y, h)][::o]; U = [(1, 0), (0, 0), (0, .85), (1, .85)][::o]; g.quad('Sago', P, U); g.c('plaster', [(w, y*1.03, h-.16), (0, y*1.03, h-.16), (0, y*1.03, h), (w, y*1.03, h)][::o], [[0, 1, 2, 3]])
    g.c('tile', [(0, -.62, h-.02), (w, -.62, h-.02), (w, 0, h+.42), (0, 0, h+.42), (0, .62, h-.02), (w, .62, h-.02)], [[0, 1, 2, 3], [3, 2, 5, 4], [1, 0, 4, 5]]); [g.tube([(x, -.62, h+.03), (x, 0, h+.46), (x, .62, h+.03)], .065, 5, 'tile') for x in np.arange(.166, 2, .333)]; g.box((0, -.11, h+.40), (w, .11, h+.62), 'tiled', '-z -x +x'); [g.c('granl', [(0, y, h+.44), (w, y, h+.44), (w, y, h+.55), (0, y, h+.55)][::(1 if y < 0 else -1)], [[0, 1, 2, 3]]) for y in (-.115, .115)]; return g
def bench(): g = Geo(); g.box((-.8, -.2, .38), (.8, .2, .45), 'wood'); [g.box((x-.12, -.17, 0), (x+.12, .17, .38), m='Stone', skip='-z') for x in (-.55, .55)]; return g
def bollard(): g = Geo(); g.lathe([(.13, 0), (.12, .55), (.15, .60), (.15, .66), (.0, .80)], 10, m='Stone'); return g
def arch(g, L, W, H, holes, n=12, m='Block'):      # 무지개문을 낸 석축. holes: (가운데, 반지름, 높이)
    for y in (W/2, -W/2):
        prev = -L/2; f = (lambda q: q) if y > 0 else (lambda q: q[::-1])
        def face(a, b, c, d): g.stone(m, [(a[0], y, a[1]), (b[0], y, b[1]), (c[0], y, c[1]), (d[0], y, d[1])], [f([3, 2, 1, 0])])
        for x, r, t in holes:
            sp = t-r; face((prev, -.6), (x-r, -.6), (x-r, H), (prev, H)); A_ = [(x-r*cos(a), sp+r*sin(a)) for a in np.linspace(0, pi, n+1)]
            for p, q in zip(A_, A_[1:]): face(p, q, (q[0], H), (p[0], H))
            for a in range(n): t0, t1 = pi*a/n, pi*(a+.94)/n; V = [(x-R_*cos(t), y+(.09 if y > 0 else -.09), sp+R_*sin(t)) for R_, t in ((r, t0), (r, t1), (r+.5, t1), (r+.5, t0))]; g.stone('Stone', V, [f([3, 2, 1, 0])], 2.5)
            prev = x+r
        face((prev, -.6), (L/2, -.6), (L/2, H), (prev, H))
    for x, r, t in holes:
        sp = t-r; A_ = [(x-r, -.6)]+[(x-r*cos(a), sp+r*sin(a)) for a in np.linspace(0, pi, n+1)]+[(x+r, -.6)]
        for p, q in zip(A_, A_[1:]): g.stone(m, [(p[0], -W/2, p[1]), (q[0], -W/2, q[1]), (q[0], W/2, q[1]), (p[0], W/2, p[1])], [[0, 1, 2, 3]])
    g.box((-L/2, -W/2, -.6), (L/2, W/2, H), m=m, skip='-y +y -z')
def maingate(S, z):
    """정문: 화강석 문기둥 넷과 흰 쇠문. 쇠문의 금빛 장식은 새로 그린 꽃 무늬다. 가운데 문은 열어 둔다"""
    x, y, a = GATES['main']; c = S.chunk('mgate', x, y, z-Z0, radians(180+a)); c['r'] = 14; g = c['body']
    for u, k in ((-9.6, 0), (-5.4, 1), (5.4, 1), (9.6, 0)):
        w = .92 if k else .8; h = 3.7 if k else 3.2; g.box((u-w-.12, -w-.12, -.6), (u+w+.12, w+.12, .5), m='Stone', skip='-z'); g.box((u-w, -w, .5), (u+w, w, h), m='Block', skip='-z'); g.box((u-w-.16, -w-.16, h), (u+w+.16, w+.16, h+.22), m='Stone'); g.box((u-w*.55, -w*.55, h+.22), (u+w*.55, w*.55, h+.80), m='Stone'); [g.add('Lamp', [(u+(p*cos(t)-(w*.56)*sin(t)), p*sin(t)+(w*.56)*cos(t), q) for p, q in ((.3, h+.32), (-.3, h+.32), (-.3, h+.72), (.3, h+.72))], [[0, 1, 2, 3]], uvc('lamp')) for t in np.arange(4)*pi/2]
        V = [(u+sx*w*1.35, sy*w*1.35, h+.80) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; g.stone('Stone', V+[(p, q, r+.12) for p, q, r in V]+[(u, 0, h+1.45)], [[3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 8], [5, 6, 8], [6, 7, 8], [7, 4, 8]]); S.solid.append(('mgate', (u-w, u+w), (-w, w), -1, 5))
    def leaf(p, q, L):      # 쇠문 한 짝. p에서 q 쪽으로
        p, q = A(*p, 0), A(*q, 0); d = (q-p)/np.linalg.norm(q-p); n = round(L/.16); T = lambda s, z: p+d*s+A(0, 0, z); [g.bar(T(0, z), T(L, z), .07, .09, 'granl') for z in (.16, 1.0, 2.05, 2.25)]; [g.bar(T(s, .1), T(s, 2.35), .08, .08, 'granl') for s in (.04, L-.04)]; [g.bar(T(s, .2), T(s, 2.2), .028, .028, 'granl', top=False) for s in (np.arange(n-1)+1)*L/n]; e = A(-d[1], d[0], 0)
        for o in (.05, -.05): U = uvr('flower'); r = .34; V = [T(L/2+a_*r, 1.52+b_*r)+e*o for a_, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; k = 16; C0 = T(L/2, 1.52)+e*o; g.c('gold', [C0+d*cos(t)*R_+A(0, 0, sin(t)*R_) for R_ in (.34, .28) for t in np.arange(k)/k*2*pi], [[i, (i+1) % k, (i+1) % k+k, i+k] for i in range(k)]); [g.c('gold', [C0+d*cos(t)*.08+A(0, 0, sin(t)*.08), C0+d*cos(t+.28)*.17+A(0, 0, sin(t+.28)*.17), C0+d*cos(t)*.26+A(0, 0, sin(t)*.26), C0+d*cos(t-.28)*.17+A(0, 0, sin(t-.28)*.17)], [[0, 1, 2, 3]]) for t in np.arange(8)/8*2*pi]
        [g.lathe([(.03, 2.3), (.05, 2.38), (0, 2.5)], 5, tuple(T(s, 0)[:2]), 'gold') for s in np.arange(.2, L, .5)]
    for s in (-1, 1): leaf((s*4.4, .1), (s*4.1, -4.1), 4.2); leaf((s*6.4, 0), (s*8.7, 0), 2.35)
    S.solid += [('mgate', (s*7.5-1.2, s*7.5+1.2), (-.2, .2), -1, 3) for s in (-1, 1)]+[('mgate', (s*4.25-.25, s*4.25+.25), (-4.2, .1), -1, 3) for s in (-1, 1)]; S.lamps += [(*place(c, (u, s, 4.2))[:3], 0) for u in (-5.4, 5.4) for s in (-1.5, 1.5)]
def gatehouse(S, id, z, sig=None):
    """길가의 문: 흰 기둥에 맞배지붕을 얹은 가운데 칸과 낮은 양옆 칸"""
    x, y, a = GATES[id]; id = 'g_'+id; c = S.chunk(id, x, y, z-Z0, radians(180+a)); c['r'] = 9; g = c['body']; l, w, h = 6.0, 2.6, 4.0; g.box((-7, -2.2, -.8), (7, 2.2, .08), m='Stone', skip='-z')
    for u in (-3, 3): column(g, u, 0, .08, h, .30, 12); [g.box((u-.12, s*1.2-.12, .08), (u+.12, s*1.2+.12, h), 'granl') for s in (-1, 1)]
    for s in (-1, 1): d = Side(c, S, id, 0 if s > 0 else pi, 6, 0); [d.fill(p, p+1.42, .12, 3.0, -.06, 'granl') for p in (-2.9, -1.46, .04, 1.48)]; [d.box(p+.05, p+1.37, q, q+.06, -.06, .0, 'gran', '-y') for p in (-2.9, -1.46, .04, 1.48) for q in (.5, 1.5, 2.5)]; d.box(-3, 3, 3.0, 3.3, -.12, .12, 'granl'); d.fill(-3, 3, 3.3, h, -.05, 'plaster'); (s > 0 and sig) and sign(d, 0, .62, 3.1, 2.2, .76, sig, .08); d.done()
    g.box((-3.3, -1.35, h-.35), (3.3, 1.35, h), 'granl'); gables(c, S, id, l, w, h, 1.2, 'plain', 0, .2, rs=.8, rise=1.9, kind='mat', chw=.8, lift=.5, gap=2, oy=1.3)
    for s in (-1, 1): q = S.chunk(f'{id}{s}', *place(c, (s*5.0, 0, 0))); q['r'] = 5; q['body'].box((-1.7, -.16, .08), (1.7, .16, 2.9), 'plaster'); q['body'].box((-1.0, -.2, .1), (1.0, .2, 2.4), 'granl'); gables(q, S, f'{id}{s}', 3.2, 1.8, 2.9, .7, 'plain', 0, .2, rs=.7, rise=1.5, kind='mat', chw=.6, lift=.3, gap=2, oy=1.1)
    S.solid.append((id, 6.6, .5, -1, 7)); S.lamps += [(*place(c, (u, 1.6, 3.2))[:3], 0) for u in (-2, 2)]
def sinmumun(S, x, y, z, rz):      # 신무문: 경복궁의 북문. 무지개문 하나를 낸 석축 위의 누각
    c = S.chunk('sinmu', x, y, z-Z0, rz); c['r'] = 14; g = c['body']; arch(g, 18, 9, 5.6, [(0, 2.0, 4.3)]); g.box((-9.2, -4.7, 5.6), (9.2, 4.7, 5.9), m='Stone'); [g.box((-9.1, s*4.5-.2, 5.9), (9.1, s*4.5+.2, 6.7), 'grand') for s in (-1, 1)]; d = Side(c, S, 'sinmu', 0, 3.4, 4.5); d.done(); [g.quad('Deco', [(s*1.95, q, .05), (s*.05, q, .05), (s*.05, q, 3.0), (s*1.95, q, 3.0)][::(1 if s > 0 else -1)], uvc('red')) for s in (-1, 1) for q in (.2,)]
    house(S, 'sinmuh', (*place(c, (0, 0, 5.9))[:3], rz), 10.4, 4.6, 3, 2, 3.0, 'old', 1.8, rise=2.9, rs=.95, nb=1, base=0, col='red', doors=('ddig', 'ddig'), chw=.9, bk='bko'); S.solid.append(('sinmu', 9, 4.5, -1, 6))
def fountain(S, x, y, z):
    """분수대 광장: 둥근 못과 단, 한가운데의 새 조각. 실제 조각은 저작물이라 새로 디자인했다"""
    c = S.chunk('foun', x, y, z-Z0, 0); c['r'] = 14; g = c['body']; g.lathe([(11.2, -.4), (11.2, .75), (10.6, .75), (10.6, .1), (0, .1)], 40, m='Stone', smooth=False); g.lathe([(11.35, .62), (11.35, .80), (10.45, .80), (10.45, .62)], 40, m='Stone', smooth=False)
    for r, a, h in ((5.6, .1, 1.5), (3.6, 1.5, 2.6), (2.1, 2.6, 3.6)): g.lathe([(r*.72, a), (r*.80, h-.5), (r, h-.22), (r, h), (r*.9, h), (r*.84, h-.09), (0, h-.09)], 40, m='Stone'); lotus(g, h-.62, r*.97, .5, 24)
    q = Geo(); mold(q, bloom, (-.8, -.8, -.1), (.8, .8, 4.7), .075, 'Bronze'); [q.add('Bronze', *petal(i), (0., 0.), True) for i in range(5)]; g.merge(q, 0, 0, 3.5); S.solid.append(('foun', 11, 11, -1, 8)); S.lamps += [(*place(c, (8*cos(a), 8*sin(a), .6))[:3], 0) for a in np.arange(6)/6*2*pi]
def seokbul(S, b=BUD):
    """석조여래좌상: 9세기의 불상과 연꽃을 새긴 네모난 위 받침돌. 가운데와 아래 받침돌은 없어져 무늬 없는 돌로 받쳤다. 앉은키 1.08m"""
    import seokbul as sb; c = S.chunk('bud', b['x'], b['y'], b['z']-Z0, radians(b['rz'])); c['r'] = 5; g = c['body']; g.box((-3.6, -2.8, -.6), (3.6, 2.6, .16), m='Old', skip='-z')
    for a, z0, z1 in ((.98, .16, .34), (.72, .34, .56), (.50, .56, 1.07)): q = .018; g.box((-a, -a, z0), (a, a, z1-q), m='Old', skip='-z +z'); g.stone('Old', [(x*r, y*r, z) for r, z in ((a, z1-q), (a-q, z1)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], .9)      # 모서리를 접은 받침
    L = .42
    for V, F in sb.seokbul(): V = V+[0, 0, 1.06]; k = np.abs(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])).argmax(1); ax = np.array([(1, 2), (0, 2), (0, 1)])[k]; U = np.stack([np.take_along_axis(V[F[:, i]], ax, 1) for i in range(3)], 1)/L; g.add('Old', V, F.tolist(), U.tolist(), True)      # 면마다 바라보는 쪽에서 무늬를 펴 늘어지지 않게 한다
    S.solid.append(('bud', 1.1, 1.1, -1, 3.2))
def seat(S, b=None):      # 석불을 덮은 보호각: 네 기둥과 단순한 지붕
    b = BUD; c = house(S, 'budh', (b['x'], b['y'], b['z']-Z0+.02, radians(b['rz'])), 4.6, 4.6, 1, 1, 3.7, 'old', 1.1, 'gable', rise=1.9, rs=.75, base=0, col='red', open_=[(k, 0) for k in range(4)], chw=.6, stone=.2); S.solid.pop(); return c
def marker(S, id, x, y, z, rz):      # 표지석: 받침 위의 자연석. 글자는 새기지 않는다
    c = S.chunk(id, x, y, z, rz); c['r'] = 3; g = c['body']; g.box((-1.3, -.7, -.4), (1.3, .7, .35), m='Stone', skip='-z'); q = rock(5, 14); g.merge(q, 0, 0, .75, sx=1.0, sy=.45, sz=1.1); g.box((-.6, .30, .55), (.6, .44, 1.15), 'black')
def library():
    L = LOOKS; k = dict(bks=(scaled(bracket('stone', 2, th=.26), 1.6), scaled(bracket_lo('stone', 2, th=.26), 1.6)), bkw=(scaled(bracket('stone', 2, th=.26), 1.35), scaled(bracket_lo('stone', 2, th=.26), 1.35)), bkp=(bracket('porch', 2, th=.24), bracket_lo('porch', 2, th=.24)), bkc=(scaled(bracket('plain', 1, th=.24), 1.2), scaled(bracket_lo('plain', 1, th=.24), 1.2)), bko=(bracket('old', 1, th=.2), bracket_lo('old', 1, th=.2)), bk0=(bracket('wood', 0, th=.2), bracket_lo('wood', 0, th=.2)), bk=(bracket('plain', 0, th=.2), bracket_lo('plain', 0, th=.2)))
    return dict(railb=(rail_block(1), rail_block(0)), railw=(rail_stone(1), rail_stone(0)), railm=(rail_wood(1), rail_wood(0)), railr=(rail_red(1), None), **k, seokdeung=(seokdeung(), None), lamp=(lamppost(), None), lampb=(lamppost('rust'), None), lampl=(lamp_low(), None), dam=(damjang(), None), bench=(bench(), None), bollard=(bollard(), None), **{f'rock{i}': (rock(i), None) for i in range(4)})
