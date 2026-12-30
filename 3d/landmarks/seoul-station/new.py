"""지금의 서울역(2003년에 지어 2004년 고속철도와 함께 열린 역사): 맞이방, 곡면 지붕, 유리벽, 정문 계단, 뒤쪽 건물과 상가, 서쪽 출입구"""
from kit import *
FZ, GZ, LZ = 5.4, 0., 11.0                   # 맞이방 바닥, 광장, 위층 복도의 높이
A, BE = np.array([74.8, -13.5]), np.array([102., -50.])       # 정문 유리벽의 두 끝
UE = (BE-A)/np.linalg.norm(BE-A); NE = np.array([-UE[1], UE[0]]); LE = float(np.linalg.norm(BE-A))
def curve(P, step=2.):
    """점을 지나는 부드러운 선을 step 간격으로"""
    P = np.array(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); o = []
    for i in range(1, len(Q)-2):
        a, b, c, d = Q[i-1:i+3]
        for t in np.arange(0, 1, .05): o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    o = np.array(o+[P[-1]]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]; n = max(1, round(s[-1]/step)); q = np.linspace(0, s[-1], n+1); return np.column_stack([np.interp(q, s, o[:, 0]), np.interp(q, s, o[:, 1])])
SOUTH = curve([(-66, -83), (-42, -91.3), (-18, -94.7), (4, -95.2), (26, -93.6), (55, -86.2), (72, -78.8)])
LOY = np.array([(-71, -85), (-66, -88), (-42, -96.5), (-18, -100), (4, -100.6), (26, -99), (55, -92), (76, -84.5), (84, -86), (125, -52.)]); HIY = np.array([(-71, -36), (66, -36), (66.2, -8.), (76, -7.), (90, -23.5), (112, -46.), (125, -47.5)])
ylo = lambda x: float(np.interp(x, *LOY.T)); yhi = lambda x: float(np.interp(x, *HIY.T))
def zr(x, y): a, b = ylo(x), max(yhi(x), ylo(x)+3); v = min(1, max(0, (y-a)/(b-a))); return 15.8+7.2*max(0, (x+71)/196)**1.25+1.3*sin(pi*(.18+.64*v))-1.3*v
# 승강장으로 내려가는 곳: 승강장 번호, 가운데 x, 계단 꼭대기의 y, 에스컬레이터가 있는지
GATES = [('13·14', -44.7, -98.), ('11·12', -26.9, -98.), ('9·10', -10.4, -98.), ('7·8', 8.2, -98.), ('5·6', 32.6, -98.), ('3·4', 57.2, -98.)]
RUN, DROP = 19.4, 9.5
# ── 계단과 에스컬레이터. 제자리 좌표: x가 내려가는 쪽, y가 왼쪽, z=0이 위
def flight(p, run, drop, w, y=0., m='Pave', rail=True, land=0, side='Wall'):
    n = round(drop/.158); L = [n//2] if land else []; t = (run-land*len(L))/n; x = z = 0; q = p(m); e = p('Tactile'); prof = [(0, 0)]
    for i in range(n):
        q.span(x, x+t+.03, y-w/2, y+w/2, z-drop/n-.02, z-drop/n) if i < n-1 else None; q.span(x-.02, x+.02, y-w/2, y+w/2, z-drop/n, z, skip='bt'); p('Joint').span(x-.02, x+.045, y-w/2, y+w/2, z, z+.004, skip='b'); z -= drop/n; x += t
        if i+1 in L: q.span(x, x+land, y-w/2, y+w/2, z-.02, z); x += land
        prof.append((x, z))
    for a in (y-w/2-.07, y+w/2+.07):      # 옆판
        lo = [(0, -.42)]+[(run*k, -drop*k-.42) for k in (.25, .5, .75, 1)]; up = [(0, .10)]+[(x_, z_+.10) for x_, z_ in [(run*k, -drop*k) for k in (.25, .5, .75, 1)]]
        if land: k = prof[n//2]; j = (k[0]-land, k[1]); up = [(0, .1), (j[0], j[1]+.1), (k[0], k[1]+.1), (run, -drop+.1)]; lo = [(a_, b_-.5) for a_, b_ in up]
        V = [(a_, a+e_, b_) for e_ in (-.07, .07) for a_, b_ in up+lo[::-1]]; N = len(up)+len(lo); p(side).add(V, [list(range(N))[::-1], list(range(N, 2*N))]+[[i, (i+1) % N, (i+1) % N+N, i+N] for i in range(N)])
        if rail:
            U = [np.array([a_, a, b_]) for a_, b_ in up]; r = p('Steel'); [r.beam(u+(0, 0, .98), v+(0, 0, .98), .055, sides=6) for u, v in zip(U, U[1:])]; [r.beam(u+(0, 0, h), v+(0, 0, h), .022, caps=False) for u, v in zip(U, U[1:]) for h in (.25, .45, .65, .80)]
            for u, v in zip(U, U[1:]): k = max(1, int(np.linalg.norm(v-u)/1.6)); [r.beam(u+(v-u)*i/k, u+(v-u)*i/k+(0, 0, .98), .04) for i in range(k+1)]
    V = [(a_, y+e_, b_+.18) for a_, b_ in lo for e_ in (-w/2, w/2)]; p(side).add(V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(lo)-1)])      # 밑판은 참이 있으면 함께 꺾인다
    if rail and w > 5: [p('Steel').beam((0, y+d, .95), (run*(.5 if land else 1)-(land/2), y+d, -drop*.5*(1 if land else 2)+.95), .05, sides=6) for d in ((0,) if w < 14 else (-w/4, 0, w/4))]
def esc(p, run, drop, y=0., w=1.0):
    """에스컬레이터 한 대: 발판, 유리 난간, 검은 손잡이"""
    n = round(drop/.21); t = run/n; s = p('Steel'); d = p('PanelDark'); k = p('Yellow')
    for i in range(n): x, z = i*t, -(i+.5)*drop/n; d.span(x, x+t+.04, y-w/2, y+w/2, z-.03, z, skip='b'); d.span(x+t-.02, x+t+.02, y-w/2, y+w/2, z-drop/n, z, skip='bt'); k.span(x+t-.04, x+t+.025, y-w/2, y+w/2, z, z+.004, skip='b')
    s.span(-1.3, .02, y-w/2, y+w/2, -.04, .004); s.span(run-.02, run+1.3, y-w/2, y+w/2, -drop-.04, -drop+.004); O = [(-1.4, 0), (0, 0), (run, -drop), (run+1.4, -drop)]
    for a in (y-w/2-.17, y+w/2+.17):
        for q, e in ((O[0], O[1]), (O[1], O[2]), (O[2], O[3])):
            V = lambda z0, z1, h: [(q[0], a-h, q[1]+z0), (e[0], a-h, e[1]+z0), (e[0], a+h, e[1]+z0), (q[0], a+h, q[1]+z0), (q[0], a-h, q[1]+z1), (e[0], a-h, e[1]+z1), (e[0], a+h, e[1]+z1), (q[0], a+h, q[1]+z1)]; Fq = [[0, 1, 5, 4], [2, 3, 7, 6], [4, 5, 6, 7], [3, 2, 1, 0], [1, 2, 6, 5], [3, 0, 4, 7]]
            p('Panel').add(V(-.75, .16, .16), Fq); p('GlassClear').add(V(.16, .92, .008), Fq[:2]); p('Rubber').add(V(.92, .99, .045), Fq)
        for u, z in ((-1.4, 0), (run+1.4, -drop)): e = -1 if u < 0 else 1; p('Rubber').line([(u+e*.41*sin(b), a, z+.545+.41*cos(b)) for b in np.linspace(0, pi, 7)], .07, .07); p('GlassClear').add([(u, a, z+.16), (u, a, z+.92)]+[(u+e*.38*sin(b), a, z+.54+.38*cos(b)) for b in np.linspace(.2, pi-.2, 6)], [[1, 2, 3, 4, 5, 6, 7, 0]])
def nav_ramp(o, a, run, drop, w, y=0., top=0.):
    """비탈의 바닥과 양옆 난간을 적는다"""
    f = np.array([cos(a), sin(a)]); l = np.array([-sin(a), cos(a)]); o = np.array(o[:2], float); q = lambda x, d: o+f*x+l*(y+d); floor([q(-.3, -w/2), q(run+.3, -w/2), q(run+.3, w/2), q(-.3, w/2)], top, top-drop, q(0, 0), q(run, 0))
    for d in (-w/2-.1, w/2+.1): [block([q(run*i/5, d), q(run*(i+1)/5, d)], top-drop*(i+1)/5-.4, top-drop*i/5+1., False) for i in range(5)]
def glasswall(g, P, z0, ztop, step, doors=(), rows=2.7, post=4, inside=1, first=0., thick=.09, glass='GlassClear'):
    """유리벽. P: 같은 간격의 점. ztop(x, y): 지붕 밑의 높이. doors: [(거리0, 거리1, 문 위의 높이)]"""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; K = part(g, 'Paint'); G = part(g, glass); D = lambda a: next((d for d in doors if d[0] < a < d[1]), None); H = [ztop(*p) for p in P]
    for i, p in enumerate(P):
        d = D(s[i]); b = d[2] if d else z0; K.beam((*p, b), (*p, H[i]), thick, .16, caps=False)
        if i == len(P)-1: break
        q = P[i+1]; d = D((s[i]+s[i+1])/2); b = d[2] if d else z0; G.add([(*p, b), (*q, b), (*q, H[i+1]), (*p, H[i])], [[0, 1, 2, 3]]); z = z0+rows; K.beam((*p, b), (*q, b), .12, .14, caps=False); K.beam((*p, H[i]-.1), (*q, H[i+1]-.1), .14, .22, caps=False)
        while z < max(H[i], H[i+1])-.5:
            if z > b+.4: K.beam((*p, z), (*q, z), .06, .10, caps=False)
            z += rows
    return s
def text(F, m, t, a, z, size, d, align='c'): F.text(m, t, a, z, size, d, align)
def roof():
    g = 'Roof'; X = np.r_[np.linspace(-71, 66, 35), 66.2, np.linspace(70, 125, 16)]; V = np.linspace(0, 1, 13); T = lambda x, v: (x, ylo(x)+(max(yhi(x), ylo(x)+3)-ylo(x))*v); top = [[(*T(x, v), zr(*T(x, v))+.55) for v in V] for x in X]; bot = [[(*T(x, v), zr(*T(x, v))) for v in V] for x in X]
    part(g, 'Panel', True).grid(top); part(g, 'White', True).grid(bot, None, True)
    for e in (0, -1): part(g, 'Paint').grid([[row[e] for row in bot], [row[e] for row in top]], None, e == 0)
    for e in (0, -1): part(g, 'Paint').grid([bot[e], top[e]], None, e == -1)
    # 지붕 위의 골과 밖으로 나온 처마의 살
    for x in np.arange(-70, 124, 3.): a, b = ylo(x), max(yhi(x), ylo(x)+3); q = [(x, y, zr(x, y)+.58) for y in np.linspace(a, b, 9)]; part(g, 'Panel').line(q, .07, .08)
    # 지붕틀: 남북으로 가는 트러스와 그 사이의 푸른 가로대
    K = part(g, 'Paint'); xs = np.arange(-60, 118, 9.)
    for x in xs:
        a, b = ylo(x)+1., (yhi(x) if x < 66 else yhi(x))-1.; n = max(3, round((b-a)/4.5)); y = np.linspace(a, b, n+1); tp = [np.array((x, v, zr(x, v)-.25)) for v in y]; dn = [np.array((x, v, zr(x, v)-.5-2.0*min(1, 3*min(i, n-i)/n+.12))) for i, v in enumerate(y)]
        K.line(tp, .16, .20); K.line(dn, .17, .17, 6); [K.beam(p, q, .09, sides=6, caps=False) for p, q in zip(tp, dn)]; [K.beam(tp[i] if i % 2 else dn[i], dn[i+1] if i % 2 else tp[i+1], .09, sides=6, caps=False) for i in range(n)]
    for v in np.linspace(.06, .94, 15): part(g, 'Blue').line([(*T(x, v), zr(*T(x, v))-.10) for x in np.arange(-69, 122, 4.5)], .10, .16)
    for v in (.25, .5, .75): K.line([(*T(x, v), zr(*T(x, v))-2.45) for x in xs[:15]], .08, .08, 6)
    # 천장의 등: 화면에서 밤낮으로 밝다
    for x in np.arange(-55.5, 62, 9.): [part(g, 'Tube').box((x, y, zr(x, y)-.32), (1.3, .5, .10)) for y in np.arange(ylo(x)+10, -42, 9.)]
def hall():
    g = 'Hall'; k = 1.
    P = [tuple(p) for p in SOUTH]+[(81.6, -70.2), tuple(BE), tuple(A), (65., -13.5), (65., -36), (-61.5, -36)]
    part(g, 'Hall').add([(*p, FZ) for p in P], tris(P)); part('New', 'Concrete').prism(P, FZ-1.3, FZ-.01, top=False); floor(P, FZ)
    # 유리벽과 그 안쪽의 관 기둥
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(SOUTH, axis=0).T))]; doors = []
    for n, x, y in GATES: a = float(np.interp(x-3.3, SOUTH[:, 0], s)); b = float(np.interp(x+3.3, SOUTH[:, 0], s)); i, j = np.argmin(abs(s-a)), np.argmin(abs(s-b)); doors.append((s[i], s[j], FZ+2.7))
    top = lambda x, y: zr(x, y)-.05; glasswall('New', SOUTH, FZ, top, 2., doors)
    SE = curve([tuple(SOUTH[-1]), (81.6, -70.2), tuple(BE)]); glasswall('New', SE, FZ, top, 2.); W = curve([(-61.5, -36), (-66, -83)]); glasswall('New', W, FZ, top, 2.)
    E = np.array([A+UE*t for t in np.linspace(0, LE, 23)]); s2 = LE/22; dr = [(s2*i, s2*(i+2), FZ+2.7) for i in (6, 9, 12, 15)]; glasswall('New', E, FZ, top, s2, dr); glasswall('New', np.array([A+(-9.8+2.45*i, 0) for i in range(5)]), FZ, top, 2.45)
    # 문: 열린 자동문
    F = Face.of('New', A, BE)
    F = Face('New', A, math.atan2(UE[1], UE[0])); O = -1      # 바깥은 왼쪽이므로 두께를 거꾸로 준다
    for a, b, z in dr: F.box('Steel', a, b, z, z+.5, -.45, .45); [F.box('Steel', *sorted((e, e+q*.08)), FZ, z, -.12, .12) for e, q in ((a, 1), (b, -1))]; [F.sheet('GlassClear', rect(*q, FZ, z), d=.05) for q in ((a+.1, a+1.0), (b-1.0, b-.1))]; [F.box('Steel', q-.03, q+.03, FZ, z, .02, .08) for q in (a+1., b-1.)]
    # 막힌 곳
    si = 0
    def solid(P, D, z=FZ):
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; run = [tuple(P[0])]
        for i in range(len(P)-1):
            m = (s[i]+s[i+1])/2
            if any(d[0] < m < d[1] for d in D): (len(run) > 1 and block(run, z-.5, z+8, False)); run = [tuple(P[i+1])]
            else: run.append(tuple(P[i+1]))
        len(run) > 1 and block(run, z-.5, z+8, False)
    solid(SOUTH[::1], doors); solid(SE, []); solid(W, []); solid(E, dr); block([tuple(A), (65, -13.5), (65, -36.), (64.5, -40)], FZ-.5, FZ+12, False); block([(65, -40), (-62, -40)], FZ-.5, FZ+4.4, False)
    # 관 기둥: 위에서 갈라진다
    def tree(p, h):
        q = p('Paint', True); r = .42; [q.beam((r*cos(a), r*sin(a), 0), (r*cos(a), r*sin(a), h-4.2), .20, sides=8, caps=False) for a in np.arange(4)*pi/2+pi/4]; [p('Steel').lathe([(.52, z), (.66, z), (.66, z+.14), (.52, z+.14)], 12) for z in (.0, 3., h-4.3)]; [q.beam((r*cos(a), r*sin(a), h-4.2), (3.0*cos(a), 3.0*sin(a), h-.2), .17, sides=8, caps=False) for a in np.arange(4)*pi/2+pi/4]; [q.beam((r*cos(a), r*sin(a), h-4.2), (1.1*cos(a), 1.1*sin(a), h-.2), .13, sides=6, caps=False) for a in np.arange(4)*pi/2]
    for x in np.arange(-51, 60, 18.): y = -52.2; stamp(f'Tree{int(x)}', lambda p, h=zr(x, y)-2.3-FZ: tree(p, h), g, [((x, y, FZ), 0, 1)]); block([(x-.6, y-.6), (x+.6, y-.6), (x+.6, y+.6), (x-.6, y+.6)], FZ-.5, FZ+8)
    for x in np.arange(-51, 73, 9.): y = float(np.interp(x, *SOUTH.T))+1.1; h = zr(x, y)-2.; part(g, 'Paint', True).beam((x, y, FZ), (x, y, h), .34, sides=10, caps=False); [part(g, 'Paint').beam((x, y, z), (x, y-1.05, z), .10) for z in np.arange(FZ+2.7, h, 2.7)]; block([(x-.25, y-.25), (x+.25, y-.25), (x+.25, y+.25), (x-.25, y+.25)], FZ-.5, FZ+8)
    for t in (3, 15.5, 30, 42.5): p = A+UE*t-NE*1.2; h = zr(*p)-2.; part(g, 'Paint', True).beam((*p, FZ), (*p, h), .40, sides=10, caps=False); block([p+(-.3, -.3), p+(.3, -.3), p+(.3, .3), p+(-.3, .3)], FZ-.5, FZ+8)
    counters(g); upper(g); seats(g)
    # 바닥의 밝은 띠와 노란 점자 길
    B_ = part(g, 'Tactile'); w = .3; mid = [(-52, -64), (-10, -66), (40, -64), (70, -48), tuple(A+UE*s2*10-NE*1.5)]; [B_.beam((*p, FZ+.004), (*q, FZ+.004), w, .008) for p, q in zip(mid, mid[1:])]
    for n, x, y in GATES: B_.beam((x-1.6, -65 if x < 45 else -62.5, FZ+.004), (x-1.6, float(np.interp(x, *SOUTH.T))+.6, FZ+.004), w, .008)
    for n, x, y in GATES:      # 승강장으로 나가는 문
        yw = float(np.interp(x, *SOUTH.T)); F = Face(g, (x+4.2, yw+1.3), pi); F.box('Navy', 0, 8.4, FZ+2.75, FZ+4.0, -.30, .12); F.box('Steel', 0, 8.4, FZ+2.68, FZ+2.76, -.32, .14); text(F, 'Letter', n, 1.5, FZ+3.37, .78, .13); text(F, 'Letter', '타는 곳', 3.7, FZ+3.50, .46, .13, 'l'); text(F, 'Letter', 'Tracks', 3.7, FZ+3.05, .24, .13, 'l'); [F.box('Steel', *sorted((a, a+e)), FZ, FZ+4, -.3, .1) for a, e in ((0, .25), (8.4, -.25))]
        for a in (1.2, 3.2, 5.2, 7.2): F.box('Panel', a-.10, a+.10, FZ, FZ+1.02, .5, 1.7); F.box('Rubber', a-.11, a+.11, FZ+1.02, FZ+1.05, .5, 1.7); F.box('Tube', a-.07, a+.07, FZ+.95, FZ+1.0, 1.7, 1.71); block([F.P(a, 0, .5), F.P(a, 0, 1.7)], FZ-.5, FZ+1.1, False)
        BOARDS.append(dict(k='gate', n=n, p=[round(float(v), 3) for v in F.P(6.9, FZ+3.37, .135)], a=round(F.a-pi/2, 4), w=2.4, h=.95)); F.box('Screen', 5.65, 8.13, FZ+2.86, FZ+3.88, .1, .13)
        land = Face(g, (x-3.0, yw), -pi/2); L = yw-y; part('New', 'Plat').prism([(x-3., yw+.2), (x+3., yw+.2), (x+3., y), (x-3., y)], FZ-.5, FZ); floor([(x-3, yw+.9), (x+3., yw+.9), (x+3., y-.1), (x-3., y-.1)], FZ); [(part('New', 'GlassClear').add([(x+e*2.95, yw, FZ+.1), (x+e*2.95, y, FZ+.1), (x+e*2.95, y, FZ+1.05), (x+e*2.95, yw, FZ+1.05)], [[0, 1, 2, 3]]), part('New', 'Steel').beam((x+e*2.95, yw, FZ+1.08), (x+e*2.95, y, FZ+1.08), .06, sides=6), block([(x+e*2.95, yw), (x+e*2.95, y)], FZ-.5, FZ+1.1, False)) for e in (-1, 1)]
    spots = [((x, y, FZ), -pi/2, 1) for n, x, y in GATES]
    stamp('Down', lambda p: (flight(p, RUN, DROP, 3.3, -1.15, 'Plat', side='Panel'), esc(p, RUN, DROP, 1.75, 1.0)), 'New', spots)
    for n, x, y in GATES: nav_ramp((x, y), -pi/2, RUN, DROP, 3.3, -1.15, FZ); nav_ramp((x, y), -pi/2, RUN, DROP, 1.1, 1.75, FZ); block([(x-3, y-9), (x+3, y-9), (x+3, y-RUN+3.), (x-3, y-RUN+3.)], -5, -2.6)
    # 1·2번으로 가는 계단은 동남쪽 유리벽 끝에서 내려간다
    stamp('Down12', lambda p: flight(p, RUN, DROP, 2.6, 0, 'Plat', side='Panel'), 'New', [((77.6, -75.6, FZ), -pi/2, 1)]); nav_ramp((77.6, -75.6), -pi/2, RUN, DROP, 2.6, 0, FZ)
def counters(g):
    """표 사는 곳과 가게: 위층 복도 밑"""
    y = -40.; F = Face(g, (-62, y), 0); X = lambda x: x+62; W = part(g, 'Wall'); z = FZ; top = 4.4
    F.sheet('Wall', rect(0, 127, z, z+top), d=0.); F.sheet('Wall', rect(0, 127, z, z+top), d=-.02, back=True); F.box('PanelDark', X(-41), X(21), z+3.0, z+4.0, 0, 1.1)
    F.box('Panel', X(-40), X(20), z, z+1.02, 1.2, 1.9); F.box('White', X(-40.2), X(20.2), z+1.02, z+1.08, 1.05, 2.1); F.box('Wood', X(-40), X(20), z+.25, z+.95, 1.9, 1.93); F.box('Blue', X(-40), X(20), z+.12, z+.22, 1.9, 1.91); block([(20, y+0), (20, y-2.1), (-40, y-2.1), (-40, y)], z-.5, z+3, False)
    for i in range(15):
        a = X(18-4*i); F.box('GlassClear', a-1.8, a+1.8, z+1.08, z+2.1, 1.55, 1.57); [F.box('Steel', b-.03, b+.03, z+1.08, z+3., 1.52, 1.6) for b in (a-1.9, a+1.9)]; F.box('Screen', a-.75, a+.75, z+2.35, z+2.85, 1.45, 1.6); text(F, 'Letter', f'{i+1}', a-.45, z+2.6, .40, 1.61); text(F, 'Letter', '매표', a+.22, z+2.6, .30, 1.61); F.box('PanelDark', a-.3, a+.3, z+1.08, z+1.42, 1.25, 1.3)
    text(F, 'Letter', '표 사는 곳', X(-14), z+3.55, .62, 1.12, 'l'); text(F, 'Letter', 'Tickets', X(-10.4), z+3.50, .40, 1.12, 'l')
    # 가게: 빛나는 간판과 진열장 (이름은 물건 이름으로만)
    R = np.random.default_rng(4)
    def shop(x0, x1, name, c, sign='Letter'):
        a0, a1 = X(x0), X(x1); F.box(c, a0+.1, a1-.1, z+3.05, z+3.95, 0, 1.0); text(F, sign, name, (a0+a1)/2, z+3.5, .52, 1.01); F.box('White', a0+.05, a1-.05, z+.0, z+.03, -.0, 1.); F.sheet('PaneIn', rect(a0+.3, a1-.3, z+.1, z+2.95), d=.03); [F.box('Steel', b-.05, b+.05, z, z+3.05, .85, 1.0) for b in (a0+.12, a1-.12)]
        for h in (.5, 1.05, 1.6, 2.15): F.box('White', a0+.5, a1-.5, z+h-.03, z+h, .04, .5); b = a0+.6
        for h in (.5, 1.05, 1.6, 2.15):
            b = a0+.6
            while b < a1-.8: w = .12+.2*R.random(); q = .16+.26*R.random(); col = [(.62, .12, .08), (.80, .55, .10), (.10, .34, .55), (.16, .45, .22), (.80, .78, .72), (.42, .20, .45)][int(R.integers(6))]; F.pt('Tint').add([F.P(u, v, d) for u, v, d in ((b, z+h, .4), (b+w, z+h, .4), (b+w, z+h+q, .4), (b, z+h+q, .4), (b, z+h+q, .1), (b+w, z+h+q, .1))], [[0, 1, 2, 3], [3, 2, 5, 4]], col=col); b += w+.03
        F.box('Wood', a0+.6, a1-2.0, z, z+.95, .9, 1.5); F.box('White', a0+.55, a1-1.95, z+.95, z+1.0, .85, 1.55); block([(a0+.6-62, y), (a0+.6-62, y-1.5), (a1-2.-62, y-1.5), (a1-2.-62, y)], z-.5, z+1.1, False)
    for q in ((22, 31, '빵', 'Wood'), (31, 40, '도시락', 'Red'), (40, 49, '편의점', 'Blue'), (49, 58, '책과 문구', 'Navy'), (-50, -41, '커피', 'PanelDark'), (-59, -50, '약국', 'Navy')): shop(*q)
def upper(g):
    """위층 복도: 흰 난간벽, 식당과 카페의 유리, 올라가는 에스컬레이터"""
    P = [(-61.5, -52), (46, -52), (50, -49), (65, -49), (65, -40), (-61.5, -40)]; part(g, 'Hall').add([(*p, LZ) for p in P], tris(P)); part(g, 'White').prism(P, LZ-1.2, LZ-.01, top=False); floor([(-61, -51.6), (46, -51.6), (50, -48.6), (64.6, -48.6), (64.6, -42.6), (-61, -42.6)], LZ)
    gap = (34.6, 39.4); segs = [((-61.5, -52), (gap[0], -52)), ((gap[1], -52), (46, -52)), ((46, -52), (50, -49)), ((50, -49), (65, -49))]
    for p, q in segs: F = Face.of(g, p, q); L = hypot(q[0]-p[0], q[1]-p[1]); F.box('Paint', 0, L, LZ-1.25, LZ+.35, -.06, .10); F.sheet('GlassClear', rect(0, L, LZ+.35, LZ+1.1), d=0.); F.box('Steel', 0, L, LZ+1.08, LZ+1.15, -.05, .05); block([p, q], LZ-.4, LZ+1.2, False); [F.box('Tube', a, a+1.6, LZ-1.30, LZ-1.25, -1.6, -1.35) for a in np.arange(1, L-2, 4.)]
    for x in np.arange(-56, 60, 6.): [part(g, 'Tube').box((x, y, LZ-1.24), (1.5, .3, .08)) for y in (-49.5, -45.5)]
    for x in np.arange(-60, 62, 9.): part(g, 'Wall', True).beam((x, -50.6, FZ), (x, -50.6, LZ-1.2), .7, sides=14, caps=False); block([(x-.4, -51), (x+.4, -51), (x+.4, -50.2), (x-.4, -50.2)], FZ-.5, FZ+4)
    F = Face(g, (-62, -42.4), 0); X = lambda x: x+62; h = 3.6; F.sheet('Wall', rect(0, 127, LZ+h, 21.), d=0); F.sheet('Wall', rect(0, 127, LZ+h, 21.), d=-.02, back=True); F.sheet('PaneIn', rect(0, 127, LZ+.1, LZ+h), d=-.05); F.box('PanelDark', 0, 127, LZ+h, LZ+h+.9, 0, .3); block([(65, -42.4), (-62, -42.4)], LZ-.4, LZ+4, False)
    for i, (x, n) in enumerate(((52, '국수'), (40, '비빔밥'), (24, '카페'), (8, '식당가'), (-8, '돈가스'), (-24, '김밥'), (-40, '찻집'), (-54, '수유실'))): text(F, 'Letter', n, X(x), LZ+h+.45, .55, .31); c = ('Red', 'Wood', 'PanelDark', 'Navy', 'Wood', 'Red', 'Green', 'Blue')[i]; F.box(c, X(x)-3.4, X(x)-2.6, LZ, LZ+h, 0, .35); F.box(c, X(x)+2.6, X(x)+3.4, LZ, LZ+h, 0, .35)
    for a in np.arange(1, 127, 3.): F.box('Steel', a-.04, a+.04, LZ, LZ+h, -.04, .06)
    stamp('Up', lambda p: (esc(p, 10.4, LZ-FZ, -.95), esc(p, 10.4, LZ-FZ, .95)), g, [((37, -52.05, LZ), -pi/2, 1)]); [nav_ramp((37, -52.05), -pi/2, 10.4, LZ-FZ, 1.1, e, LZ) for e in (-.95, .95)]; floor([(35, -52.4), (39, -52.4), (39, -51.4), (35, -51.4)], LZ); block([(35.2, -57), (38.8, -57), (38.8, -53.2), (35.2, -53.2)], FZ-.5, FZ+2)
    # 출발 안내 전광판: 위층 복도 앞에 매단 큰 판. 글자는 화면에서 그린다
    w, h = 15.6, 4.1; x = -6.
    YB = -55.7; part(g, 'Screen').span(x-w/2-.2, x+w/2+.2, YB+.05, YB+.5, LZ+1.5, LZ+1.7+h); part(g, 'Steel').span(x-w/2-.28, x+w/2+.28, YB, YB+.55, LZ+1.7+h, LZ+1.8+h); part(g, 'Steel').span(x-w/2-.28, x+w/2+.28, YB, YB+.55, LZ+1.42, LZ+1.5); [part(g, 'Paint').beam((x+e, YB+.3, LZ+1.8+h), (x+e, YB+.3, zr(x+e, YB)-2.3), .10, sides=6) for e in (-6, -2, 2, 6)]
    BOARDS.append(dict(k='main', p=[x, YB-.01, LZ+1.6+h/2], a=round(-pi/2, 4), w=w, h=h))
    for x in (-38., 22., 56.): BOARDS.append(dict(k='side', p=[x, -63.81, FZ+4.55], a=round(-pi/2, 4), w=5.2, h=1.9)); part(g, 'Screen').span(x-2.7, x+2.7, -63.8, -63.5, FZ+3.5, FZ+5.6); BOARDS.append(dict(k='side', p=[x, -63.49, FZ+4.55], a=round(pi/2, 4), w=5.2, h=1.9)); [part(g, 'Paint').beam((x+e, -63.65, FZ+5.6), (x+e, -63.65, zr(x+e, -63.65)-.3), .07, sides=6) for e in (-2.2, 2.2)]
def seats(g):
    """긴 의자, 안내소, 표 파는 기계, 가방 두는 곳, 화분"""
    def bench(p):
        s = p('Seat'); f = p('Steel'); f.span(-1.42, 1.42, -.05, .05, .30, .38)
        for i in range(5): x = -1.16+.58*i; s.add([(x-.26, .30, .47), (x+.26, .30, .47), (x+.26, -.18, .42), (x-.26, -.18, .42), (x-.26, -.36, .88), (x+.26, -.36, .88), (x-.26, .30, .43), (x+.26, .30, .43), (x+.26, -.2, .37), (x-.26, -.2, .37), (x-.26, -.40, .87), (x+.26, -.40, .87)], [[3, 2, 1, 0], [4, 5, 2, 3], [0, 1, 7, 6], [6, 7, 8, 9], [9, 8, 11, 10], [5, 4, 10, 11], [1, 2, 8, 7], [2, 5, 11, 8], [3, 0, 6, 9], [4, 3, 9, 10]])
        for x in (-1.45, 0, 1.45): f.beam((x, .28, .02), (x, -.3, .02), .05, .04); f.beam((x, -.05, 0), (x, -.05, .34), .06); (x and f.line([(x, .22, .42), (x, .22, .64), (x, -.26, .66)], .035))
    sp = []; SEATS.clear()
    for x0 in (-46, -30, -14, 12, 50):
        for j, y in enumerate((-69.2, -70.6, -74.4, -75.8)):
            for i in range(3 if x0 < 50 else 2): r = 0 if j % 2 else pi; sp.append(((x0+i*3.2, y, FZ), r, 1))
        block([(x0-1.6, -68.7), (x0+(8 if x0 < 50 else 4.8), -68.7), (x0+(8 if x0 < 50 else 4.8), -71.1), (x0-1.6, -71.1)], FZ-.5, FZ+.9); block([(x0-1.6, -73.9), (x0+(8 if x0 < 50 else 4.8), -73.9), (x0+(8 if x0 < 50 else 4.8), -76.3), (x0-1.6, -76.3)], FZ-.5, FZ+.9)
    stamp('Bench', bench, g, sp); SEATS.extend([[round(p[0]+e, 2), round(p[1], 2), round(r, 3)] for p, r, _ in sp for e in (-1.16, -.58, 0, .58, 1.16)])
    c = (30., -62.5); m = part(g, 'Wood', True); m.lathe([(2.2, 0), (2.2, 1.0)], 32, (*c, FZ)); part(g, 'White', True).lathe([(2.35, 1.0), (2.35, 1.06), (1.6, 1.06), (1.6, 0)], 32, (*c, FZ)); part(g, 'Steel', True).beam((*c, FZ), (*c, FZ+3.4), .16, sides=10); part(g, 'Navy', True).lathe([(0, 2.75), (1.5, 2.75), (1.5, 3.4), (0, 3.4)], 32, (*c, FZ)); block([(c[0]+2.4*cos(a), c[1]+2.4*sin(a)) for a in np.arange(12)*pi/6], FZ-.5, FZ+1.2)
    for a in range(4): F = Face(g, (c[0]+sin(a*pi/2)*1.52-cos(a*pi/2), c[1]-cos(a*pi/2)*1.52-sin(a*pi/2)), a*pi/2); text(F, 'Letter', '안내', .75, FZ+3.07, .36, .0); text(F, 'Letter', 'i', 1.42, FZ+3.07, .44, .0)
    def kiosk(p): p('Panel').span(-.36, .36, -.28, .28, 0, 1.25); p('Blue').add([(-.36, .28, 1.25), (.36, .28, 1.25), (.36, -.12, 1.78), (-.36, -.12, 1.78), (-.36, -.28, 1.78), (.36, -.28, 1.78), (-.36, -.28, 1.25), (.36, -.28, 1.25)], [[1, 0, 3, 2], [2, 3, 4, 5], [5, 4, 6, 7], [0, 6, 4, 3], [1, 2, 5, 7]]); p('PaneIn').add([(.28, .24, 1.33), (-.28, .24, 1.33), (-.28, -.06, 1.73), (.28, -.06, 1.73)], [[0, 1, 2, 3]])
    ks = [((x, -57.2, FZ), 0, 1) for x in (-24, -23, -22, -21)]+[((x, -57.2, FZ), 0, 1) for x in (6, 7, 8, 9)]+[((x, -57.9, FZ), pi, 1) for x in (-24, -23, -22, -21, 6, 7, 8, 9)]; stamp('Ticket', kiosk, g, ks); [block([(x-.5, -58.3), (x+3.5, -58.3), (x+3.5, -56.8), (x-.5, -56.8)], FZ-.5, FZ+1.8) for x in (-24, 6)]
    # 매점 둘
    for x, n, m in ((-36., '호두과자', 'Wood'), (62., '커피', 'Green')):
        y = -60. if x < 0 else -56; p = part(g, m); p.span(x-2.2, x+2.2, y-1.5, y+1.5, FZ, FZ+1.05); part(g, 'White').span(x-2.3, x+2.3, y-1.6, y+1.6, FZ+1.05, FZ+1.1); [part(g, 'Steel').beam((x+a*2.1, y+b*1.4, FZ+1.1), (x+a*2.1, y+b*1.4, FZ+2.5), .07) for a in (-1, 1) for b in (-1, 1)]; p.span(x-2.35, x+2.35, y-1.65, y+1.65, FZ+2.5, FZ+3.15); part(g, 'PaneIn').span(x-2.1, x+2.1, y-1.4, y+1.4, FZ+2.44, FZ+2.5)
        for a, o in ((0, (x-2.35, y-1.65)), (pi, (x+2.35, y+1.65))): text(Face(g, o, a), 'Letter', n, 2.35, FZ+2.83, .42, .01)
        rs = np.random.default_rng(int(x)+99); [part(g, 'Tint').box((x+a, y+b, FZ+1.1+h/2), (.22, .22, h), col=[(.72, .42, .16), (.85, .80, .70), (.62, .12, .08), (.25, .45, .25)][int(rs.integers(4))]) for a in np.arange(-1.8, 1.9, .42) for b in (-1.2, 1.2) for h in [.12+.3*rs.random()]]; block([(x-2.4, y-1.7), (x+2.4, y-1.7), (x+2.4, y+1.7), (x-2.4, y+1.7)], FZ-.5, FZ+2)
BOARDS, SEATS = [], []
def entrance():
    """정문 앞: 처마, 높은 마당, 광장으로 내려가는 넓은 계단과 에스컬레이터"""
    g = 'New'; q = lambda s, d: A+UE*s+NE*d; D = 9.; W = 'Wall'
    P = [q(-6, 0), q(LE+1, 0), q(LE+1, D), q(-6, D)]; part(g, 'Pave').add([(*p, FZ) for p in P], tris(P)); part(g, W).prism(P, 0, FZ-.01, top=False); floor(P, FZ)
    mass = [(63.2, -69.8), (81.4, -69.8), tuple(BE), tuple(A), (63.2, -13.5)]; part(g, W).prism(mass, 0, FZ-1.3, top=False)
    run = 13.6; a = math.atan2(NE[1], NE[0]); mid = 19.5; o = q(mid, D); stamp('Grand', lambda p: flight(p, run, FZ, 25., 0, 'Pave', land=1.6), g, [((*o, FZ), a, 1)]); nav_ramp(o, a, run, FZ, 25., 0, FZ)
    for s in (4.6, 34.4): stamp(f'GrandEsc{int(s)}', lambda p: (esc(p, 11.2, FZ, -.8), esc(p, 11.2, FZ, .8)), g, [((*q(s, D), FZ), a, 1)]); [nav_ramp(q(s, D), a, 11.2, FZ, 1.1, e, FZ) for e in (-.8, .8)]; part(g, W).prism([q(s-1.6, D), q(s+1.6, D), q(s+1.6, D+.3), q(s-1.6, D+.3)], 0, FZ-.3)
    # 마당 가의 난간과 화단
    for s0, s1 in ((-6, 2.8), (36.2, LE+1)): p, r = q(s0, D), q(s1, D); F = Face.of(g, r, p); L = s1-s0; F.box('Steel', 0, L, FZ+1.05, FZ+1.12, -.05, .05); F.sheet('GlassClear', rect(0, L, FZ+.1, FZ+1.05)); [F.box('Steel', b-.03, b+.03, FZ, FZ+1.05, -.03, .03) for b in np.linspace(.05, L-.05, max(2, int(L/1.8)))]; block([p, r], FZ-.5, FZ+1.2, False)
    for p, r in ((q(-6, 0), q(-6, D)), (q(LE+1, D), q(LE+1, 0))): F = Face.of(g, p, r); F.box('Steel', 0, D, FZ+1.05, FZ+1.12, -.05, .05); F.sheet('GlassClear', rect(0, D, FZ+.1, FZ+1.05)); block([p, r], FZ-.5, FZ+1.2, False)
    block([q(-6, D), q(3, D)], 0, FZ-.7, False); block([q(6.2, D), q(6.9, D)], 0, FZ+1., False); block([q(32.1, D), q(32.8, D)], 0, FZ+1., False); block([q(36, D), q(LE+1, D), q(LE+1, 0), (81.4, -69.8)], 0, FZ-.7, False)
    # 유리 처마와 비스듬한 기둥
    F = Face(g, A, math.atan2(UE[1], UE[0])); z = FZ+4.6; V = [q(11, .1), q(35, .1), q(35, 5.4), q(11, 5.4)]; part(g, 'GlassRoof').add([(*p, z+.18+(.5 if i > 1 else 0)) for i, p in enumerate(V)], [[0, 1, 2, 3], [3, 2, 1, 0]]); K = part(g, 'Paint')
    for s in np.arange(11, 35.1, 3.): K.beam((*q(s, .1), z+.05), (*q(s, 5.4), z+.55), .10, .22)
    for d, h in ((.3, .1), (2.8, .32), (5.3, .55)): K.beam((*q(11, d), z+h), (*q(35, d), z+h), .12, .16)
    for s in (13, 21, 29, 34): K.beam((*q(s, 3.4), FZ), (*q(s-1.3, 4.9), z+.4), .18, sides=8); K.beam((*q(s, 3.4), FZ), (*q(s+1.3, 4.9), z+.4), .18, sides=8); block([q(s-.25, 3.2), q(s+.25, 3.2), q(s+.25, 3.7), q(s-.25, 3.7)], FZ-.5, FZ+3)
    # 유리벽 앞에 단 역 이름
    B_ = Face(g, BE, math.atan2(-UE[1], -UE[0])); text(B_, 'Letter', '서울역', LE-22.5, FZ+9.3, 2.5, .35); text(B_, 'Letter', 'Seoul Station', LE-22.5, FZ+7.3, 1.05, .35); [B_.box('Steel', LE-27.5, LE-17.5, FZ+h, FZ+h+.07, .1, .3) for h in (8.7, 9.9, 7.3)]
def blocks_():
    """맞이방 뒤의 건물, 둥근 유리 건물, 상가와 옥상 주차장, 서쪽 출입구"""
    g = 'Mart'; S = 4.2; part('New', 'Panel').prism([(-60, -36), (65, -36), (65, 28), (-60, 28)], S, 17.4)
    for p, q_ in (((65, -36), (65, 28)), ((65, 28), (-60, 28)), ((-60, 28), (-60, -36))): F = Face.of('New', p, q_); L = hypot(q_[0]-p[0], q_[1]-p[1]); [F.sheet('Glass', rect(1.5, L-1.5, z, z+2.2), d=.05) for z in (6.4, 10.2, 13.8)]; [F.box('Paint', 0, L, z-.35, z-.15, 0, .25) for z in (6.4, 10.2, 13.8, 17.2)]; [F.box('Paint', b-.05, b+.05, 4.6, 17., 0, .16) for b in np.arange(1.5, L-1, 3.)]
    R = np.random.default_rng(6)
    for i in range(16): x, y = -52+7.4*i+R.random()*3, -24+40*R.random(); part('New', 'Panel').box((x, y, 18.3), (3.2, 2.4, 1.9)); part('New', 'PanelDark').box((x, y, 19.3), (2.4, 1.6, .16))
    # 둥근 유리 건물
    c = (60., 26.); r = 15.; H = 17.6; N = 48; T = [2*pi*i/N for i in range(N)]
    part('New', 'Glass', True).lathe([(r, S), (r, H)], N, (*c, 0)); part('New', 'Paint', True).lathe([(r, H), (r+.7, H), (r+.7, H+.5), (r-.5, H+.7), (0, H+1.8)], N, (*c, 0)); K = part('New', 'Paint')
    for t in T: K.beam((c[0]+(r+.06)*cos(t), c[1]+(r+.06)*sin(t), S if c[0]+r*cos(t) < 63.5 else 0), (c[0]+(r+.06)*cos(t), c[1]+(r+.06)*sin(t), H), .08, .14, caps=False)
    for z in np.arange(4.6, H, 2.6): K.line([(c[0]+(r+.06)*cos(t), c[1]+(r+.06)*sin(t), z) for t in T+[0]], .08, .10)
    A0 = math.acos(3.2/r); part('New', 'Glass', True).grid([[(c[0]+r*cos(t), c[1]+r*sin(t), z) for z in (0, S)] for t in np.linspace(-A0, A0, 24)]); block([(c[0]+r*cos(t), c[1]+r*sin(t)) for t in np.linspace(-A0, A0, 16)], 0, 9, False); part('New', 'Wall').span(62.8, 64.4, -13.5, 13, 0, S); block([(64.4, -13.5), (64.4, 12.)], 0, 6, False); F = Face('New', (76.4, 20.), pi/2); F.box('Steel', 3.5, 8.5, 3.0, 3.3, -1.5, 1.2); F.box('PaneIn', 3.8, 8.2, 0, 3., -1.5, -.95)
    # 상가: 흰 판과 가로 줄, 큰 색 면, 옥상 주차장의 물결 지붕
    m = part(g, 'Panel'); V = [(-62, 51), (-42, 51), (-42, 48), (37.5, 48), (37.5, 51), (42, 51), (42, 107), (59, 107), (59, 162), (-73, 162), (-73, 107), (-62, 107)]; h = 19.5; m.prism(V, S, h); n = len(V)
    west = [(-110, 82), (-76, 82), (-76, 107), (-73, 107), (-73, 180), (-110, 180)]; m.prism(west, 0, h-1.5)
    cols = {0: 'Panel'}
    for L_, z0, hh in ((V, S, h), (west, 0, h-1.5)):
        for p, q_ in zip(L_, L_[1:]+L_[:1]):
            F = Face.of(g, p, q_); L = hypot(q_[0]-p[0], q_[1]-p[1])
            if L < 6: continue
            [F.box('Paint', 0, L, z, z+.18, 0, .18) for z in np.arange(z0+1.4, hh, 3.6)]; F.box('Paint', 0, L, hh-.05, hh+1.1, -.3, .3); F.sheet('Glass', rect(2, L-2, z0+1.8, z0+4.4), d=.06); [F.box('Paint', b-.05, b+.05, z0+1.6, z0+4.6, 0, .14) for b in np.arange(2, L-1.5, 3.)]
            if L > 30: F.sheet('Glass', rect(L*.30, L*.62, z0+5.3, hh-2.2), d=.08); [F.box('Paint', b-.05, b+.05, z0+5.2, hh-2.1, 0, .18) for b in np.arange(L*.30, L*.62+.1, 2.4)]
    F = Face(g, (59, 107), pi/2); F.box('Navy', 6, 26, 12.4, 16.4, 0, .4); text(F, 'Letter', '역사 상가', 16, 14.4, 2.1, .42)
    F = Face(g, (-110, 180), -pi/2); F.box('Navy', 30, 52, 11.5, 15.5, 0, .4); text(F, 'Letter', '역사 상가', 41, 13.5, 2.1, .42)
    for i in range(6): x = -58+18*i; q_ = [[(x+13*(j/8), y, h+3.2+1.3*sin(pi*j/8)) for j in range(9)] for y in (56, 100)]; part(g, 'Paint', True).grid(q_, None, True); part(g, 'Panel', True).grid(q_); [part(g, 'Paint').beam((x+e, y, h), (x+e, y, h+3.3), .14) for e in (.6, 12.4) for y in (58, 78, 98)] if x < 28 else None
    part(g, 'Panel').box((10, 135, h+2.2), (46, 22, 4.4)); part(g, 'Concrete').box((-40, 138, h+1.6), (26, 14, 3.2)); [part(g, 'PanelDark').box((a, b, h+4.7), (3, 3, .6)) for a in (-6, 2, 10, 18, 26) for b in (129, 141)]
    for x0 in (-40.5, 34.): part(g, 'Glass').span(x0, x0+4.5, 28, 48, S+1.2, 10.5); part(g, 'Paint').span(x0-.2, x0+4.7, 28, 48, 10.5, 10.9); part(g, 'Paint').span(x0-.2, x0+4.7, 28, 48, S, S+1.2)
    # 서쪽 출입구: 휘어 돌아가는 유리벽과 얇은 지붕
    o = curve([(-85, -72), (-94, -86), (-104.5, -98), (-108, -108), (-108.6, -130), (-108.6, -152)], 3.); i_ = curve([(-67, -82), (-74, -90), (-81.5, -99), (-82, -110), (-82, -130), (-82, -152)], 3.); H = lambda t: 11.5+5*t; n = len(o); i_ = np.column_stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(i_)), i_[:, k]) for k in (0, 1)])
    for P_, s in ((o, 1), (i_, -1)): V = [(*p, z) for p in P_ for z in (0, 11.)]; part(g, 'Glass').add(V, [[2*k, 2*k+1, 2*k+3, 2*k+2][::-s] for k in range(n-1)]); [part(g, 'Paint').beam((*p, 0), (*p, 11.), .10, .2, caps=False) for p in P_]; [part(g, 'Paint').line([(*p, z) for p in P_], .10, .12) for z in (3.3, 5.9, 8.5, 11.)]; block([tuple(p) for p in P_[::2]], 0, 8, False)
    Z_ = lambda f: 11.3+1.9*sin(pi*(.12+.8*f)); q_ = [[(*(o[k]*(1-f)+i_[k]*f+(o[k]-i_[k])/26*(1.6 if f == 0 else -1.6 if f == 1 else 0)), Z_(f)) for f in np.linspace(0, 1, 9)] for k in range(n)]; part(g, 'Panel', True).grid(q_); part(g, 'Paint', True).grid([[(*p[:2], p[2]-.35) for p in r_] for r_ in q_], None, True); [part(g, 'Paint').grid([[r_[e] for r_ in q_], [(*r_[e][:2], r_[e][2]-.36) for r_ in q_]], None, e == 8) for e in (0, 8)]; [part(g, 'Paint').grid([q_[e], [(*p[:2], p[2]-.36) for p in q_[e]]], None, e == 0) for e in (0, -1)]
    F = Face(g, (-108.6, -152), 0); F.sheet('Glass', rect(0, 26.6, 0, 11.4)); [F.box('Paint', b-.05, b+.05, 0, 11.6, 0, .16) for b in np.arange(0, 26.7, 2.66)]; F.box('Steel', 8, 19, 3.2, 3.6, 0, 3.4); block([(-82, -152), (-108.6, -152)], 0, 8, False); F.box('PaneIn', 9, 18, .05, 3.2, 0, .06); F.box('Navy', 7, 20, 4.4, 5.8, .1, .4); text(F, 'Letter', '서울역 서쪽 나들목', 13.5, 5.1, .85, .41)
    F = Face.of(g, (-67, -82), (-61.5, -40)); part(g, 'Glass').add([(-85, -72, 0), (-61.5, -34, 0), (-61.5, -34, 12.), (-85, -72, 11.)], [[3, 2, 1, 0]]); part(g, 'Panel').add([(-85, -72, 11.2), (-61.5, -34, 12.2), (-61.5, -40, 12.2), (-66, -83, 11.2)], [[3, 2, 1, 0]]); block([(-85, -72), (-61.5, -34)], 0, 9, False)
def build():
    roof(); hall(); entrance(); blocks_(); return dict(boards=BOARDS, seats=SEATS, gates=[[n, x, y] for n, x, y in GATES])
