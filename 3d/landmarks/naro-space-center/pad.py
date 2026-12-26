"""제2발사대: 발사대 받침과 화염유도로, 엄빌리컬 타워, 기립 장치, 이송 차량, 낙뢰 방지탑, 설비 건물. 제1발사대도 여기서 만든다.
화염유도로의 폭 8.5m, 충돌각 30도, 노즐에서 편향면까지 6.3m는 공개된 개념 설계 논문(한국추진공학회지 18권 6호, 2014)의 값이고, 길이와 방향은 지도의 자리에 맞췄다.
타워의 높이 48m는 공개된 값이다. 그 밖의 치수는 공개된 사진에서 어림했다.
발사대 자리(PadFrame)는 +y가 기립 장치가 눕는 쪽(북), -y가 불꽃이 나가는 쪽(남)이다. 지도의 화염유도로 방향에 맞춰 7.7도 돌아가 있다."""
from kit import *
from mathutils.geometry import tessellate_polygon
from mathutils import Vector
import rocket
ROT, BASE = .134, 1.25; HINGE = (0, 5.0, .4); T = (14.45, -11.); W = 5.; FL = [0, 3.7]+[3.7+4.03*i for i in range(1, 12)]; ARM = [20.6, 30.6, 34.9, 40.3]; COR = (T[0]-W-.35, T[1]+W-.4)
def materials():
    for a in (('concrete', (.50, .48, .44), 0, .88), ('concrete2', (.38, .37, .35), 0, .9), ('epoxy', (.56, .59, .62), 0, .22), ('line_y', (.75, .52, .05), 0, .7), ('line_w', (.75, .75, .73), 0, .7), ('trench', (.33, .31, .28), 0, .92), ('soot', (.06, .055, .05), 0, .95), ('t_green', (.012, .155, .062), .1, .45), ('t_green2', (.02, .21, .09), .1, .5), ('t_deck', (.016, .11, .05), .2, .7), ('p_green', (.02, .22, .10), .1, .4),
        ('e_white', (.68, .69, .68), .1, .45), ('e_blue', (.02, .17, .48), .1, .4), ('e_blue2', (.03, .23, .58), .1, .45), ('chrome', (.75, .75, .76), 1., .15), ('hose', (.02, .02, .022), 0, .6), ('hose_o', (.55, .20, .04), 0, .55), ('red', (.45, .025, .02), 0, .5), ('steel', (.40, .41, .42), .7, .45), ('galv', (.52, .54, .55), .5, .5), ('v_yellow', (.80, .36, .015), 0, .42), ('tire', (.018, .018, .02), 0, .85), ('hub', (.35, .35, .33), .6, .5), ('grille', (.10, .075, .04), .3, .7),
        ('m_orange', (.72, .13, .015), 0, .45), ('m_white', (.76, .76, .74), 0, .45), ('m_yellow', (.75, .40, .02), 0, .45), ('white', (.72, .72, .70), 0, .55), ('cream', (.66, .63, .55), 0, .6), ('panel', (.60, .60, .58), 0, .6), ('roof_blue', (.02, .14, .45), .2, .4), ('glass', (.05, .09, .12), .3, .08), ('brown', (.16, .07, .04), 0, .7), ('lamp', (.95, .95, .9), 0, .3), ('beacon', (.8, .03, .02), 0, .3), ('ink', (.012, .012, .014), 0, .5), ('fence', (.30, .31, .31), .5, .6)): mat(*a)
def tess(p, m, loops, z, up=True):
    """구멍 뚫린 평면"""
    F = tessellate_polygon([[Vector((*q[:2], 0)) for q in L] for L in loops]); V = [(*q[:2], z) for L in loops for q in L]; G = []
    for f in F: a, b, c = (V[i] for i in f); G.append(list(f) if ((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]) > 0) == up else list(f)[::-1])
    p.add(m, V, G)
def turn(q, a=ROT): return (q[0]*cos(a)-q[1]*sin(a), q[0]*sin(a)+q[1]*cos(a))
def ground(root, D):
    P = D['plat'][:-1]; A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if A > 0 else P[::-1]
    hole = [turn(q) for q in ((-4.25, 4.4), (4.25, 4.4), (4.25, -37), (-4.25, -37))]; bay = [turn(q) for q in ((-3.6, 5.2), (3.6, 5.2), (3.6, 50.5), (-3.6, 50.5))]
    p = Part('PadGround'); tess(p, 'concrete', [P, hole, bay], 0); n = len(P); p.add('concrete2', [(*q, 0) for q in P]+[(*q, -3.) for q in P], [[(i+1) % n, i, i+n, (i+1) % n+n] for i in range(n)])
    with p.at(0, 0, 0, ROT):
        E = [(-16, 56), (-3.62, 56), (-3.62, -12), (-14, -12)]; tess(p, 'epoxy', [E], .02); tess(p, 'epoxy', [[(3.62, 56), (13, 56), (13, 3), (8.4, -4.8), (4.26, -4.8), (4.26, 4.42), (3.62, 4.42)]], .02); tess(p, 'epoxy', [[(-3.62, 56), (3.62, 56), (3.62, 50.6), (-3.62, 50.6)]], .02)
        # 화염유도로: 편향면, 바닥, 끝의 오르막
        L = [(4.4, -.1), (4.4, -3.2), (-3.9, -8.0), (-5.2, -8.4), (-24, -8.4), (-29, -7.4), (-37, -2.6)]
        for i, ((a, za), (b, zb)) in enumerate(zip(L[:-1], L[1:])): p.quad('soot' if i < 4 else 'trench', (-4.25, a, za), (-4.25, b, zb), (4.25, b, zb), (4.25, a, za))
        for s in (-1, 1):
            V = [(s*4.25, y, z) for y, z in L]+[(s*4.25, -37, 0), (s*4.25, 4.4, 0)]; p.add('trench', V, [list(range(len(V)))[::1 if s < 0 else -1]]); p.box('concrete', min(s*4.25, s*4.7), max(s*4.25, s*4.7), -37, -6, 0, .35)
            for y in np.arange(-34, -6, 3.5): p.box('concrete2', min(s*4.05, s*4.25), max(s*4.05, s*4.25), y, y+.35, -8.3 if y > -25 else -5, -.15)
            p.pipe('steel', [(s*4.0, 3.8, -.6), (s*4.0, -22, -.6)], .16, 10); [p.tube('steel', (s*4.0, y, -.6), (s*3.55, y-.15, -.95), .06, 8) for y in np.arange(3, -22, -1.6)]      # 물 분사관
        p.box('concrete', -4.7, 4.7, -37.5, -37, -3.2, .35)
        # 기립 장치가 눕는 자리
        for s in (-1, 1): p.box('concrete2', min(s*3.6, s*3.5), max(s*3.6, s*3.5), 5.2, 50.5, -2.2, .02)
        p.box('concrete2', -3.6, 3.6, 5.2, 50.5, -2.3, -2.2); p.box('concrete2', -3.6, 3.6, 50.4, 50.5, -2.2, .02); p.box('concrete2', -3.6, 3.6, 5.1, 5.2, -2.2, .02); [p.box('steel', min(s*1.42, s*3.52), max(s*1.42, s*3.52), y0, y1, -.06, .0) for s in (-1, 1) for y0, y1 in ((20.5, 35.4), (35.5, 50.4))]; [p.box('steel', min(s*2.4, s*3.52), max(s*2.4, s*3.52), 5.3, 20.4, -.06, .0) for s in (-1, 1)]
        # 콘크리트 덮개(쐐기꼴 엄폐 구조물)와 줄
        for x, y, a, k in ((-20, -13, .3, 1.), (-23, 12, 0, 1.2), (22, 13, pi, 1.), (-21, 40, 0, 1.1), (17.5, 44, pi, .9)):
            with p.at(x, y, 0, a, k): V = [(-3, -2, 0), (3, -2, 0), (3, 2, 0), (-3, 2, 0), (-1, -1.6, 1.7), (2.4, -1.6, 1.7), (2.4, 1.6, 1.7), (-1, 1.6, 1.7)]; p.add('concrete', V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]); p.box('steel', 2.42, 2.5, -.8, .8, .2, 1.3)
        for x0, x1, y0, y1 in ((-26, -25.8, -20, 56), (-26, 26, 56, 56.2), (25.8, 26, -2, 56)): p.box('line_y', x0, x1, y0, y1, 0, .012, bottom=False)
    for i in range(9): p.box('line_w', 26+i*2.7, 26.12+i*2.7, 88, 93, 0, .014, bottom=False)
    for a, b in zip(P, P[1:]+P[:1]): p.beam('concrete2', (*a, .1), (*b, .1), .5, .35)
    p.done(root)
    p = Part('Fence'); Q = np.array(P+[P[0]], float)      # 울타리: 기둥과 가로 철선
    for a, b in zip(Q[:-1], Q[1:]):
        L = np.hypot(*(b-a)); n = max(1, round(L/3))
        if max(a[1], b[1]) > 110 and min(a[0], b[0]) < -20: continue
        for k in range(n): q = a+(b-a)*k/n; p.beam('fence', (*q, .2), (*q, 2.5), .07, cap=False)
        for z in (.35, .8, 1.25, 1.7, 2.15, 2.5): p.beam('fence', (*a, z), (*b, z), .022, cap=False)
    p.done(root)
def table(F):
    p = Part('LaunchTable')
    for x0, x1, y0, y1 in ((-6.2, -2.6, -5.4, 5.), (2.6, 6.2, -5.4, 5.), (-2.6, 2.6, 2.6, 5.), (-2.6, 2.6, -5.4, -2.6)): p.box('p_green', x0, x1, y0, y1, -.55, .42)
    n = 32; p.lathe('steel', (0, 0, 0), (0, 0, 1), [(.42, 2.6), (.95, 2.55), (.95, 2.12), (.3, 2.05)], n); p.lathe('soot', (0, 0, 0), (0, 0, 1), [(.3, 2.05), (-.5, 2.2)][::-1], n)
    for a in np.arange(4)*pi/2+pi/4:      # 지상 고정 장치 넷
        with p.at(2.55*cos(a), 2.55*sin(a), 0, a):
            for s in (-1, 1): p.add('e_white', [(x, s*.42+d, z) for d in (-.09, .09) for x, z in ((-.35, .42), (1.5, .42), (1.3, 1.2), (.25, 2.7), (-.35, 2.9))], [[4, 3, 2, 1, 0], [5, 6, 7, 8, 9]]+[[i, (i+1) % 5, (i+1) % 5+5, i+5] for i in range(5)])
            p.beam('steel', (.9, 0, .9), (-.55, 0, 2.75), .42, .3); p.box('red', -.72, -.35, -.3, .3, 2.55, 2.95); p.tube('chrome', (1.2, 0, .7), (.2, 0, 2.1), .1, 12); [p.pipe('red', [(1.5, s*.3, .5), (1.9, s*.5, .9), (1.6, s*.8, .45)], .05, 6) for s in (-1, 1)]
    for x, y in ((4.4, -3.4), (4.5, 1.6)):      # 배관과 전기 설비가 든 흰 함
        p.box('white', x-1.25, x+1.25, y-1.2, y+1.2, .42, 3.5); V = [(x+a*1.35, y+b*1.3, 3.5) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]+[(x-.2, y, 4.5), (x+.2, y, 4.5)]; p.add('white', V, [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4], [3, 2, 1, 0]]); p.box('panel', x-1.3, x-1.24, y-.5, y+.5, .7, 2.7); [p.box('steel', x-1.27, x+1.27, y-1.22, y+1.22, z, z+.05) for z in (1.4, 2.5)]
        p.pipe('steel', [(x-1.2, y+.4, 1.), (x-2., y+.3, 1.3), (x-2.6, y*.5, 1.6)], .12, 8)
    for s in (-1, 1): rail(p, 'red', [(s*6.1, -5.3), (s*6.1, 4.9)], .42, step=1.7, w=.05)
    p.done(F)
def tower(F):
    x0, y0 = T; X = [x0-W, x0, x0+W]; Y = [y0-W, y0, y0+W]; H = FL[-1]; p = Part('Tower')
    for i, x in enumerate(X):
        for j, y in enumerate(Y):
            if i == j == 1: continue
            p.beam('t_green', (x, y, 3.7), (x, y, H), .5, cap=False); p.tube('t_green2', (x, y, 0), (x, y, 3.7), .3, 14); p.box('concrete', x-.6, x+.6, y-.6, y+.6, 0, .35)
    sides_ = [((X[0], Y[0]), (X[2], Y[0])), ((X[2], Y[0]), (X[2], Y[2])), ((X[2], Y[2]), (X[0], Y[2])), ((X[0], Y[2]), (X[0], Y[0]))]
    for f, z in enumerate(FL[1:], 1):
        for a, b in sides_: p.beam('t_green', (*a, z), (*b, z), .34, .5, cap=False)
        p.beam('t_green', (X[1], Y[0], z), (X[1], Y[2], z), .22, .4, cap=False); p.beam('t_green', (X[0], Y[1], z), (X[2], Y[1], z), .22, .4, cap=False)
        # 바닥판: 승강기와 계단 자리를 비운다
        for bx in ((X[0], X[1]+.4, Y[0], Y[2]), (X[1]+.4, X[2], Y[1]+.6, Y[2]), (X[1]+3., X[2], Y[0], Y[1]+.6)): p.box('t_deck', *bx, z+.18, z+.24)
        if f < len(FL)-1:
            zt = FL[f+1]
            for k, (a, b) in enumerate(sides_):
                a, b = A3((*a, z)), A3((*b, z)); up = (0, 0, zt-z)
                for h in (0, .5):
                    l, r = a+(b-a)*h, a+(b-a)*(h+.5); m = (l+r)/2
                    if k == 2 and h == 0: continue
                    p.beam('t_green', l, m+up, .24, cap=False); p.beam('t_green', r, m+up, .24, cap=False)
                if k in (0, 1) and f in (7, 8, 9, 10): p.quad('t_green2', a+(0, 0, .3), b+(0, 0, .3), b+up, a+up) if (f+k) % 2 else None
            rail(p, 't_green2', [(X[2]-.3, Y[0]+.3), (X[0]+.3, Y[0]+.3), (X[0]+.3, Y[2]-.3), (X[2]-.3, Y[2]-.3), (X[2]-.3, Y[0]+.3)], z+.24, step=2.4, w=.05)
            # 계단: 두 번 꺾는다
            xs = X[1]+.55; ym = (Y[0]+Y[1])/2+.4
            for s, (ya, yb, za, zb) in enumerate(((Y[1]+.5, Y[0]+.9, z+.24, (z+zt)/2+.24), (Y[0]+.9, Y[1]+.5, (z+zt)/2+.24, zt+.24))):
                x = xs+s*1.15; n = 9; p.beam('t_green2', (x-.05, ya, za), (x-.05, yb, zb), .08, .26); p.beam('t_green2', (x+.95, ya, za), (x+.95, yb, zb), .08, .26); [p.box('t_deck', x, x+.9, ya+(yb-ya)*q/n-.13, ya+(yb-ya)*q/n+.13, za+(zb-za)*q/n, za+(zb-za)*q/n+.04) for q in range(1, n)]; p.beam('t_green2', (x+.95, ya, za+1.), (x+.95, yb, zb+1.), .05)
            p.box('t_deck', xs, xs+2.2, Y[0]+.1, Y[0]+.95, (z+zt)/2+.18, (z+zt)/2+.24)
    p.box('t_green2', x0-2.3, x0+.1, y0-.2, y0+2.2, .2, H+2.4)      # 승강기
    for k, (a, m, r) in enumerate(((-3.6, 'steel', .16), (-3.1, 'galv', .22), (-2.5, 'steel', .12), (-1.9, 'white', .28), (1.2, 'steel', .16), (1.7, 'galv', .2), (2.3, 'steel', .1))): p.tube(m, (x0+a, y0+3.6, 1.), (x0+a, y0+3.6, ARM[3 if k % 2 else 1]+1), r, 10, cap=False)      # 추진제와 가스 배관
    p.pipe('steel', [(x0-1.9, y0+3.6, 1.), (x0-1.9, y0+7, 1.), (x0+6, y0+26, .8), (x0+10, y0+48, .8)], .28, 10); p.pipe('galv', [(x0-1.2, y0+3.6, .7), (x0-1.2, y0+7.2, .7), (x0+6.7, y0+26, .5), (x0+10.7, y0+48, .5)], .16, 8)
    # 꼭대기: 지붕, 난간, 기중기
    p.box('t_green2', X[0]-.4, X[2]+.4, Y[0]-.4, Y[2]+.4, H+.24, H+.4); rail(p, 't_green2', [(X[0]-.3, Y[0]-.3), (X[2]+.3, Y[0]-.3), (X[2]+.3, Y[2]+.3), (X[0]-.3, Y[2]+.3), (X[0]-.3, Y[0]-.3)], H+.4, w=.06)
    p.tube('t_green', (x0+2.6, y0-1.5, H+.4), (x0+2.6, y0-1.5, H+2.6), .35, 14); p.box('t_green', x0+.9, x0+4., y0-2.4, y0-.6, H+2.6, H+4.1); p.beam('t_green', (x0+1., y0-1.5, H+3.1), (x0-5.6, y0-1.5, H+3.2), .5, .6); p.tube('hose', (x0-5.2, y0-1.5, H+3.), (x0-5.2, y0-1.5, H+1.8), .03, 6); p.box('red', x0-5.35, x0-5.05, y0-1.65, y0-1.35, H+1.4, H+1.8)
    p.tube('galv', (x0+4.2, y0+4.2, H+.4), (x0+4.2, y0+4.2, H+5.5), .05, 6); p.done(F)
    # ── 작업 발판 넷: 발사 전에는 로켓을 감싸고, 발사 때는 타워에 붙는다. 원점은 경첩, +x가 뻗는 쪽
    n = ('Arm0', 'Arm1', 'Arm2', 'Arm3'); reach = np.hypot(*COR); aim = np.arctan2(-COR[1], -COR[0])
    for i, z in enumerate(ARM):
        h = z+BASE; e = empty(n[i], F, (*COR, h)); e.rotation_euler[2] = -pi/2-.03; e['aim'] = aim; p = Part('Platform%d' % i); r = (rocket.R1 if i == 0 else rocket.R2)+.32; r = r*(.86 if i == 0 else 1); L = reach-r
        for s in (-1, 1): p.add('t_green', [(x, s*.62+d, z) for d in (-.07, .07) for x, z in ((-.3, -.1), (-.3, -1.7), (2.6, -1.7), (L-1.2, -.55), (L-1.2, -.1))], [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]]+[[(k+1) % 5, k, k+5, (k+1) % 5+5] for k in range(5)]); [p.tube('t_deck', (x, s*.50, -.62), (x, s*.76, -.62), .30-.03*k, 12) for k, x in enumerate((3.4, 4.7, 6.))]
        for x in np.arange(.4, L-1., 1.4): p.box('t_green', x-.05, x+.05, -1.9, 1.9, -.32, -.1)
        B = [(-.4, -1.0), (1.4, -2.1), (L-1.6, -2.1), (L+.5, -2.6), (L+1.1, -r-.55)]; arc = [(reach+r*cos(t), r*sin(t)) for t in np.linspace(-pi*.62, -pi, 9)]; P = B+[q for q in arc]+[(x, -y) for x, y in arc[::-1][1:]]+[(x, -y) for x, y in B[::-1]]
        tess(p, 't_deck', [P], 0); tess(p, 't_green', [P], -.1, False); N = len(P); A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); Q = P if A > 0 else P[::-1]; p.add('t_green', [(*q, -.1) for q in Q]+[(*q, 0) for q in Q], [[k, (k+1) % N, (k+1) % N+N, k+N] for k in range(N)])
        for s in (-1, 1): rail(p, 't_green2', [(x, s*y) for x, y in ((0, 1.0), (1.4, 2.02), (L-1.6, 2.02), (L+.5, 2.5), (L+1., r+.6))], 0, step=1.5, w=.05)
        p.tube('t_green', (0, 0, -1.9), (0, 0, 1.4), .22, 14); p.beam('t_green2', (-.1, 0, 1.4), (5.2, -.9, .05), .07); p.beam('t_green2', (-.1, 0, 1.4), (5.2, .9, .05), .07); p.box('red', L-1.6, L-.9, 1.2, 1.9, 0, 1.0); p.box('steel', 1.8, 2.6, -1.9, -1.4, 0, 1.2); p.done(e)
        # 엄빌리컬 팔: 발사 순간까지 붙어 있다가 떨어지며 젖혀진다
        b = empty('Boom%d' % i, F, (T[0]-W-.2, T[1]+1.6, h+1.6)); v = A3((-(T[0]-W-.2), -(T[1]+1.6), .3)); D_ = np.hypot(v[0], v[1]); b.rotation_euler[2] = np.arctan2(v[1], v[0]); q = Part('BoomB%d' % i); E = D_-(rocket.R1 if i == 0 else rocket.R2)*(.80 if i == 0 else 1)
        for s in (-1, 1):
            q.beam('t_green2', (0, s*.45, 0), (E-2.2, s*.28, .1), .1); q.beam('t_green2', (0, s*.45, .8), (E-2.2, s*.28, .55), .1)
            for k in range(6): u, w_ = k/6, (k+1)/6; f = lambda t, up: (t*(E-2.2), s*(.45-.17*t), (.8-.25*t if up else .1*t)); q.beam('t_green2', f(u, k % 2), f(w_, (k+1) % 2), .06)
        for k, (m, r_, s) in enumerate((('hose', .09, -.25), ('hose', .11, 0.), ('hose_o', .07, .22), ('hose', .05, .36))): q.pipe(m, [(0, s, .9), (E*.3, s*.9, .75), (E-2.4, s*.8, .7), (E-1.5, s*.7, .35), (E-.7, s*.6, -.15), (E-.12, s*.5, .05)], r_, 8)
        q.box('red', E-.22, E-.02, -.34, .34, -.25, .32); q.beam('t_green2', (E-2.3, 0, .3), (E-.2, 0, .05), .12); q.done(b)
def erector(F):
    hx, hy, hz = HINGE; f = lambda p: (setattr(p, 'v', [(x, y-hy, z-hz) for x, y, z in p.v]), p)[1]
    e = empty('Beam', F, HINGE); p = Part('BeamB')      # 흰 기립 팔
    S = [(5.45, 6.4, .55, .5), (5.45, 7.2, 1.35, 5.0), (5.45, 7.3, 1.35, 30.), (5.45, 6.9, 1.1, 44.)]      # y 앞뒤, 반폭, 높이
    for (a0, b0, w0, z0), (a1, b1, w1, z1) in zip(S[:-1], S[1:]): p.add('e_white', [(-w0, a0, z0), (w0, a0, z0), (w0, b0, z0), (-w0, b0, z0), (-w1, a1, z1), (w1, a1, z1), (w1, b1, z1), (-w1, b1, z1)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    a, b, w, z = S[-1]; p.quad('e_white', (-w, a, z), (w, a, z), (w, b, z), (-w, b, z)); [p.box('steel', -1.37, 1.37, 5.9, 6.2, z, z+.12) for z in np.arange(6, 42, 5.)]
    for s in (-1, 1): p.tube('steel', (s*1.9, 5.0, .4), (s*.5, 5.0, .4), .32, 14); p.box('e_white', min(s*1.0, s*1.5), max(s*1.0, s*1.5), 4.6, 5.8, 0, 1.2)
    for z in np.arange(8, 42, 1.): p.box('steel', 1.36, 1.7, 6.2, 6.26, z, z+.05)
    p.tube('steel', (1.7, 6.2, 8), (1.7, 6.2, 42), .03, 6); f(p).done(e); g = empty('Grip', e, (0, .5, 0)); p = Part('GripB'); [p.box('e_blue', min(s*1.35, s*1.0), max(s*1.35, s*1.0), -2.3, 0, z-hz, z-hz+.5) for z in (15., 20., 25.5) for s in (-1, 1)]; p.done(g)      # 이송 틀을 붙드는 집게
    e = empty('Ram', F, (0, 13.5, -1.6)); p = Part('RamA'); [p.tube('steel', (s*1.9, 0, 0), (s*1.9, 0, 5.2), .30, 16) for s in (-1, 1)]; p.done(e); e2 = empty('RamRod', F, (0, 13.5, -1.6)); p = Part('RamB'); [p.tube('chrome', (s*1.9, 0, 0), (s*1.9, 0, 5.4), .2, 16) for s in (-1, 1)]; p.done(e2)
    e = empty('Cradle', F, HINGE); p = Part('CradleB'); z0, z1 = 1.4, 34.6      # 파란 틀
    for s in (-1, 1):
        p.box('e_blue', min(s*1.55, s*1.05), max(s*1.55, s*1.05), 2.3, 3.2, z0, z1)
        # 아래 받침: 세모꼴 옆판과 집게
        P = [(3.2, 2.0), (3.2, 9.4), (2.2, 9.4), (.2, 6.0), (.0, 4.6), (.35, 3.6), (1.2, 2.0)]; hole = [(2.6, 4.6), (2.6, 7.4), (1.2, 5.2)]; a = s*2.0
        for d, up in ((-.13, s < 0), (.13, s > 0)):
            F_ = tessellate_polygon([[Vector((y, z, 0)) for y, z in L] for L in (P, hole)]); V = [(a+s*d*s, y, z) for L in (P, hole) for y, z in L]; V = [(a+d, y, z) for L in (P, hole) for y, z in L]
            G = []
            for t in F_: q = [A3(V[i]) for i in t]; nx = np.cross(q[1]-q[0], q[2]-q[0])[0]; G.append(list(t) if (nx > 0) == (d > 0) else list(t)[::-1])
            p.add('e_blue2', V, G)
        for L, o in ((P, 1), (hole, -1)): k = len(L); V = [(a+d, y, z) for d in (-.13, .13) for y, z in L]; p.add('e_blue2', V, [[(i+1) % k, i, i+k, (i+1) % k+k][::o] for i in range(k)])
        p.box('e_blue2', min(s*1.5, s*2.1), max(s*1.5, s*2.1), 2.4, 3.2, 2.0, 9.4); p.tube('e_blue', (s*1.98, 0, 3.5), (s*1.98, 0, 5.2), .34, 16); p.tube('chrome', (s*1.98, 0, 5.2), (s*1.98, .9, 6.4), .14, 12); p.box('e_blue', min(s*1.72, s*2.2), max(s*1.72, s*2.2), -.35, .35, 4.2, 4.8)
        p.tube('tire', (s*1.5, 3.3, 2.1), (s*1.8, 3.3, 2.1), .34, 16)
    for z in (z0, 6., 10., 14.5, 19., 23.5, 28., 31., 34.2): p.box('e_blue', -1.1, 1.1, 2.4, 3.1, z, z+.42)
    for za, zb in ((10.4, 14.5), (19.4, 23.5), (28.4, 31.)): p.beam('e_blue2', (-1.05, 2.75, za), (1.05, 2.75, zb), .2); p.beam('e_blue2', (1.05, 2.75, za), (-1.05, 2.75, zb), .2)
    zc = 32.7; p.box('e_blue', -1.6, 1.6, 1.6, 3.0, zc-1., zc+1.); n = 22      # 위 집게: 로켓을 감싸는 반달
    for s in (-1, 1):
        A = [pi/2-s*t for t in np.linspace(.15, 2.25, n)]; r0, r1 = rocket.R2+.07, rocket.R2+.42
        for i in range(n-1):
            if i % 5 == 2: continue
            V = [(r*cos(t), r*sin(t), z) for z in (zc-.28, zc+.28) for t in (A[i], A[i+1]) for r in (r0, r1)]; q = [[0, 1, 3, 2], [4, 6, 7, 5], [1, 5, 7, 3], [0, 2, 6, 4], [0, 4, 5, 1], [2, 3, 7, 6]]; p.add('e_blue2', V, q if s > 0 else [g[::-1] for g in q])
        V = [(r*cos(t), r*sin(t), z) for z in (zc-.2, zc+.2) for t in A for r in (r0, r1)]
        k = 2*n; p.add('e_blue2', V, [g for i in range(n-1) for j in (0, k) for g in ([[j+2*i, j+2*i+1, j+2*i+3, j+2*i+2][::(1 if (j == 0) == (s > 0) else -1)]])]+[g for i in range(n-1) for g in ([2*i+1, 2*i+1+k, 2*i+3+k, 2*i+3][::s], [2*i, 2*i+2, 2*i+2+k, 2*i+k][::s])]); p.tube('chrome', (s*1.5, 2.2, zc), (s*1.72, .6, zc), .1, 10); p.box('e_blue', min(s*1.45, s*1.85), max(s*1.45, s*1.85), .1, .7, zc-.35, zc+.35)
    p.box('e_blue2', 1.0, 1.5, 1.4, 2.4, 19.6, 21.2); p.pipe('hose', [(1.8, 2.7, 8), (1.8, 2.7, 24)], .16, 8); p.pipe('hose', [(1.8, 2.7, 8), (1.8, 2.2, 7.5), (1.8, 1.7, 8), (1.8, 1.7, 16)], .16, 8)
    f(p).done(e)
    for n in ('Beam', 'Cradle'): bpy.data.objects[n].rotation_euler[0] = -pi/2
def truck(root):
    """이송 차량 두 대와 공조 장치. 원점은 바닥, +x가 로켓의 머리 쪽, x = 0이 노즐 끝"""
    e = empty('Truck', root, (24, 62, 0)); e.rotation_euler[2] = ROT+pi/2; p = Part('TruckB')
    def unit_(x0, n, cab):
        x1 = x0+n*1.5; p.box('v_yellow', x0, x1, -1.45, 1.45, 1.02, 1.45); p.box('v_yellow', x0+.3, x1-.3, -1.3, 1.3, 1.45, 2.2)
        for k in range(n):
            x = x0+.75+k*1.5; p.box('v_yellow', x-.16, x+.16, -1.5, 1.5, .85, 1.1)
            for s in (-1, 1): p.box('v_yellow', x-.2, x+.2, s*.86-.1, s*.86+.1, .5, 1.05); [(p.tube('tire', (x, s*.86+q-.14, .46), (x, s*.86+q+.14, .46), .46, 20), p.tube('hub', (x, s*.86+q-.145, .46), (x, s*.86+q+.145, .46), .22, 12)) for q in (-.34, .34)]
        a, b = (x1, x1+5.2) if cab > 0 else (x0-5.2, x0); c = 1 if cab > 0 else -1; lo = .55; V = [(a if c > 0 else b, y, z) for y in (-1.45, 1.45) for z in (.95, 1.75)]+[(b if c > 0 else a, y, z) for y in (-1.45, 1.45) for z in (lo+.25, 1.65)]
        q = [[0, 4, 5, 1], [2, 3, 7, 6], [1, 5, 7, 3], [0, 2, 6, 4], [4, 6, 7, 5], [0, 1, 3, 2]]; p.add('v_yellow', V, q if c > 0 else [g[::-1] for g in q]); xe = b if c > 0 else a; p.box('grille', min(xe, xe+c*.03), max(xe, xe+c*.03), -.9, 1.2, .95, 1.55); p.box('white', min(xe, xe+c*.05), max(xe, xe+c*.05), -1.38, -1.0, .95, 1.55)
        for s in (-1, 1): p.box('grille', a+1., a+2.6, min(s*1.45, s*1.47), max(s*1.45, s*1.47), 1.05, 1.55); p.box('white', a+2.9, a+4.2, min(s*1.45, s*1.47), max(s*1.45, s*1.47), 1.05, 1.55); p.tube('beacon', (xe-c*.3, s*1.25, 1.65), (xe-c*.3, s*1.25, 1.88), .08, 10); p.box('lamp', min(xe, xe+c*.04), max(xe, xe+c*.04), s*1.2-.12, s*1.2+.12, .75, .87)
    unit_(-1.2, 9, -1); unit_(27.6, 9, 1)
    p.box('white', 35.4, 40.4, -1.25, 1.25, 2.2, 4.2); [p.box('panel', 35.6+k*.62, 36.1+k*.62, s*1.25-.02, s*1.25+.02, 2.5, 3.9) for k in range(7) for s in (-1, 1)]; p.tube('white', (35.7, 0, 4.2), (35.7, 0, 4.4), .1, 8); p.pipe('hose', [(40.4, .3, 3.6), (41.4, .3, 3.5), (41.9, .3, 2.6), (42.6, .3, 1.95), (44.2, .2, 1.9), (44.8, 0, 2.4), (44.8, 0, 4.15)], .17, 12); p.box('steel', 44.6, 45., -.2, .2, 4.02, 4.2)
    p.done(e)
def masts(root, D):
    def mast(name, cols, H=73.):
        p = Part(name); z = np.linspace(.4, H, 9); r = lambda q: 1.02-.72*q/H
        for i in range(8): p.lathe(cols[i % 2], (0, 0, 0), (0, 0, 1), [(z[i], r(z[i])), (z[i+1], r(z[i+1]))], 14)
        p.box('concrete', -1.8, 1.8, -1.8, 1.8, 0, .4); p.tube('galv', (0, 0, H), (0, 0, H+4.5), .05, 6, .02)
        for q in (25., 40., 47.5, 62., H-.6):
            R = r(q)+1.3; p.lathe('galv', (0, 0, q), (0, 0, 1), [(0, r(q)), (0, R)][::-1], 20, False); p.lathe('galv', (0, 0, q), (0, 0, 1), [(-.1, r(q)), (-.1, R), (.05, R)], 20, False)
            for k in range(20): a = k*pi/10; b = a+pi/10; P = lambda t, h: (R*cos(t), R*sin(t), q+h); p.beam('galv', P(a, 0), P(a, 1.1), .05, cap=False); [p.beam('galv', P(a, h), P(b, h), .045, cap=False) for h in (.55, 1.1)]; p.beam('galv', P(a, -.05), (r(q-1.9)*cos(a), r(q-1.9)*sin(a), q-1.9), .06, cap=False) if k % 2 == 0 else None
        for s in (-.22, .22): p.tube('galv', (r(0)+.15, s, .5), (r(H)+.15, s, H-1), .03, 5)
        for h in np.arange(1, H-1, .9): p.beam('galv', (r(h)+.15, -.22, h), (r(h)+.15, .22, h), .03, cap=False)
        p.tube('beacon', (0, .5, H-.4), (0, .5, H+.1), .14, 10); return p
    P = []
    for i, z, poly, t in D['bld']:
        if t.get('tower:type') == 'lighting': c = np.mean(poly, 0); P.append(c)
    P.sort(key=lambda c: c[0]); near = [c for c in P if c[0] < 60]; farr = [c for c in P if c[0] >= 60]
    a, b = mast('MastA', ('m_orange', 'm_white')).mesh(), mast('MastB', ('m_yellow', 'm_white')).mesh()
    for k, c in enumerate(near+farr): o = bpy.data.objects.new('Mast%d' % k, a if k < len(near) else b); o.location = (*c, 0); o.rotation_euler[2] = 2.2+k; bpy.context.scene.collection.objects.link(o); o.parent = root
    p = Part('Wires')      # 탑 꼭대기를 잇는 피뢰선
    for G in (near, farr):
        for c, d in zip(G, G[1:]+G[:1]): Q = [(c[0]+(d[0]-c[0])*t, c[1]+(d[1]-c[1])*t, 76.5-9*t*(1-t)) for t in np.linspace(0, 1, 13)]; [p.beam('ink', u, v, .035, cap=False) for u, v in zip(Q[:-1], Q[1:])]
    p.done(root); p2 = Part('FloodB'); H = 11.; p2.tube('galv', (0, 0, 0), (0, 0, H), .16, 10, .11); p2.lathe('galv', (0, 0, H), (0, 0, 1), [(-.05, .11), (-.05, .85), (.02, .85)], 12, False)
    for k in range(12): a = k*pi/6; b = a+pi/6; f = lambda t, h: (.85*cos(t), .85*sin(t), H+h); p2.beam('galv', f(a, 0), f(a, 1.), .035, cap=False); [p2.beam('galv', f(a, h), f(b, h), .03, cap=False) for h in (.5, 1.)]
    for s in (-.4, 0., .4): p2.box('steel', .55, .8, s-.15, s+.15, H+.55, H+.95); p2.quad('lamp', (.81, s-.13, H+.58), (.81, s+.13, H+.58), (.81, s+.13, H+.92), (.81, s-.13, H+.92))
    p2.box('steel', -.2, .2, -.3, .3, .6, 1.5); me = p2.mesh(); R = [(-22, -22), (-30, 24), (-20, 52), (24, 24), (24, 56), (12, -32), (-14, -36), (36, -18), (70, -20), (110, -28)]
    for k, q in enumerate(R): x, y = turn(q); o = bpy.data.objects.new('Flood%d' % k, me); o.location = (x, y, 0); o.rotation_euler[2] = np.arctan2(-y, -x); bpy.context.scene.collection.objects.link(o); o.parent = root
def things(root, D):
    """발사장 위의 설비 건물과 저장 탱크"""
    B = {i: (z, q) for i, z, q, t in D['bld']}; p = Part('PadBuildings'); big = [(i, q) for i, (z, q) in B.items() if -10 < np.mean(q, 0)[0] < 130 and 30 < np.mean(q, 0)[1] < 105 and np.ptp(np.array(q), 0).max() > 12]
    big.sort(key=lambda e: -np.ptp(np.array(e[1]), 0).max()); hs = {0: 7.2, 1: 2.4, 2: 8.6}
    for k, (i, q) in enumerate(big):
        h = hs.get(k, 5); p.slab('panel', q, 0, h, top='concrete2'); Q = np.array(q); Q = Q if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(q, q[1:]+q[:1])) > 0 else Q[::-1]
        for a, b in zip(Q, np.roll(Q, -1, 0)):
            d = b-a; L = np.hypot(*d); d = d/L; nn = np.array((d[1], -d[0])); p.beam('white', (*a, h+.2), (*b, h+.2), .4, .5)
            if L < 6: continue
            for j in range(int(L//5)):
                c = a+d*(2.5+j*5); [p.beam('concrete2', (*(c+nn*.03+d*2.4), .1), (*(c+nn*.03+d*2.4), h), .05, cap=False)]
                if k == 0 and j % 3 == 1: u, v = c+nn*.06-d*1.1, c+nn*.06+d*1.1; p.quad('glass', (*u, 3.6), (*v, 3.6), (*v, 4.9), (*u, 4.9)); p.beam('white', (*u, 3.55), (*v, 3.55), .12, cap=False)
                if k == 0 and j % 5 == 3: u, v = c+nn*.05-d*1.6, c+nn*.05+d*1.6; p.quad('steel', (*u, .05), (*v, .05), (*v, 3.2), (*u, 3.2))
        c = Q.mean(0)
        if k == 0:
            for j in range(10): x, y = c+np.array((cos(.13), sin(.13)))*(-6+(j % 5)*2.6)+np.array((-sin(.13), cos(.13)))*(6-(j//5)*3); p.box('galv', x-.9, x+.9, y-.9, y+.9, h, h+1.3); p.tube('hose', (x, y, h+1.3), (x, y, h+1.42), .6, 14)
        if k == 2:
            m = Q; r = Q.mean(0); R_ = [(*(r+(w-r)*1.08), h) for w in m[:4]]; e0, e1 = (A3(R_[0])+A3(R_[1]))/2+(0, 0, 2.2), (A3(R_[2])+A3(R_[3]))/2+(0, 0, 2.2); p.add('roof_blue', R_+[e0, e1], [[0, 1, 4], [1, 2, 5, 4], [2, 3, 5], [3, 0, 4, 5]])
    def htank(x, y, a, L, r, m='white', z=1.0):
        with p.at(x, y, 0, a):
            p.lathe(m, (0, 0, z+r), (1, 0, 0), [(-L/2-.35*r*sin(t)*1.6, max(.01, r*cos(t))) for t in np.linspace(pi/2, 0, 7)]+[(L/2+.35*r*sin(t)*1.6, max(.01, r*cos(t))) for t in np.linspace(0, pi/2, 7)], 28); [p.box('concrete', s*L*.33-.35, s*L*.33+.35, -r*.8, r*.8, 0, z+r*.35) for s in (-1, 1)]; [p.lathe('galv', (x_, 0, z+r), (1, 0, 0), [(-.05, r+.02), (.05, r+.02)], 28, False) for x_ in np.linspace(-L*.4, L*.4, 4)]; p.pipe('steel', [(-L*.3, 0, z+2*r), (-L*.3, 0, z+2*r+.5), (-L*.3, r+.6, z+2*r+.5), (-L*.3, r+.6, .3)], .1, 8)
            for s in (-1, 1): p.beam('galv', (-L*.4, s*.35, z+2*r+.08), (L*.4, s*.35, z+2*r+.08), .05)
    for j in range(2): htank(58+j*1.2, 108-j*4.6, .12, 19, 2.0)
    htank(37, 98, 1.7, 8, 1.5); htank(41.5, 98.6, 1.7, 8, 1.5); [htank(176+j*5, 66+j*1.4, 1.5, 7, 1.5) for j in range(3)]
    # 초소: 둥근 방에 창띠
    p.lathe('white', (-24, 104, 0), (0, 0, 1), [(0, 3.1), (1.1, 3.1)], 24); p.lathe('glass', (-24, 104, 0), (0, 0, 1), [(1.1, 3.0), (2.4, 3.0)], 24); p.lathe('white', (-24, 104, 0), (0, 0, 1), [(2.4, 3.1), (2.5, 3.5), (3.6, 3.5), (3.7, 3.3), (3.7, .02)], 24); [p.beam('white', (-24+3.06*cos(a), 104+3.06*sin(a), 1.1), (-24+3.06*cos(a), 104+3.06*sin(a), 2.4), .14, cap=False) for a in np.arange(12)*pi/6]
    for x, y, w, d, h, m in ((-36, 64, 7, 3, 2.8, 'cream'), (-36, 70, 5, 2.4, 2.4, 'galv'), (38, -26, 6, 4, 3., 'white'), (120, -6, 9, 5, 3.4, 'panel'), (92, 24, 4, 4, 2.6, 'white'), (168, 28, 8, 4, 3.2, 'white'), (198, 52, 6, 4, 3., 'cream')): p.box(m, x-w/2, x+w/2, y-d/2, y+d/2, 0, h, top='concrete2'); p.box('steel', x-.5, x+.5, y-d/2-.03, y-d/2, .05, 2.1); p.box('galv', x-w/2+.4, x-w/2+1.5, y-.5, y+.5, h, h+.8)
    # 물 분사 배관과 높은 배기관
    p.pipe('white', [(*turn(q), z) for q, z in (((-22, -20), 0), ((-22, -20), .9), ((-9, -24.5), .9), ((-9, -35), .9), ((-9, -35), 0))], .3, 12); p.pipe('white', [(*turn((-9, -24.5)), .9), (*turn((-9, -24.5)), .2)], .3, 12); x, y = turn((8.6, -26)); p.tube('m_white', (x, y, 0), (x, y, 26), .75, 20, .7); p.lathe('m_white', (x, y, 26), (0, 0, 1), [(0, .7), (.3, 1.05), (1.3, 1.05), (1.5, .8)], 20); [p.lathe('galv', (x, y, z), (0, 0, 1), [(0, .8), (.2, .8)], 20, False) for z in (8, 17)]
    for q, a in (((-12, -9), .6), ((-15, 9), -.3), ((-13, 30), -1.2), ((13, 6), 2.6)):      # 발사 장면을 찍는 카메라 받침
        x, y = turn(q); p.tube('white', (x, y, 0), (x, y, 1.1), .42, 16); p.tube('white', (x, y, 1.1), (x, y, 1.35), .12, 10); d = np.array((cos(a), sin(a), 0))*.16; c = A3((x, y, 1.95)); p.tube('white', c-d, c+d, .62, 24)
    p.done(root)
    # ── 제1발사대(나로호): 정사각 받침, 짧은 화염유도로, 눕혀 둔 기립 장치
    c = np.mean(next(q for i, z, q, t in D['bld'] if '제1발사대' in t.get('name', '')), 0); p = Part('Pad1')
    with p.at(*c, 0, -.12):
        p.box('epoxy', -26, 14, -13, 13, .0, .03); p.box('p_green', -6, 6, -5.5, 5.5, .02, .5); p.lathe('soot', (0, 0, 0), (0, 0, 1), [(.51, 2.3), (.55, 2.6), (.7, 2.6), (.7, 2.3)], 28); p.box('concrete', -4.6, 4.6, -27, -6, .02, .5, top='trench'); p.box('soot', -3.6, 3.6, -26, -6.5, .5, .52)
        for s in (-1, 1): p.box('e_blue', 6, 34, s*1.4-.25, s*1.4+.25, .9, 1.7); [p.box('concrete', x-.4, x+.4, s*1.4-.5, s*1.4+.5, 0, .9) for x in (8, 20, 32)]
        for x in range(8, 34, 4): p.box('e_blue2', x, x+.3, -1.4, 1.4, 1., 1.4)
        for x, y in ((-20, -8), (-20, 8)): V = [(x-3, y-2, 0), (x+3, y-2, 0), (x+3, y+2, 0), (x-3, y+2, 0), (x-1, y-1.6, 1.8), (x+2.4, y-1.6, 1.8), (x+2.4, y+1.6, 1.8), (x-1, y+1.6, 1.8)]; p.add('white', V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]])
    p.done(root)
def build(root, D):
    materials(); ground(root, D); F = empty('PadFrame', root); F.rotation_euler[2] = ROT; table(F); tower(F); erector(F); truck(root); masts(root, D); things(root, D)
