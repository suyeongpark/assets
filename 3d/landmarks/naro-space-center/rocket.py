"""누리호(KSLV-II). 전체 길이 47.2m, 1단 지름 3.5m, 2단과 3단 지름 2.6m는 공개된 값이고, 단 연결부와 덮개의 자리는 공개된 사진에서 쟀다.
z = 0은 1단 엔진 노즐의 끝, 위쪽이 +z. 글자가 있는 쪽은 -x(서쪽), 엄빌리컬이 붙는 쪽은 +x(동쪽)다.
떨어져 나가는 것마다 따로 묶는다: S1, S2, S3, FairL, FairR, Sat, Cube00~11. 겉껍질은 이름이 _shell로 끝나서 화면에서 잘라 속을 볼 수 있다."""
from kit import *
R1, R2 = 1.75, 1.30
ZS = dict(skirt=1.35, ker0=4.4, inter=7.4, lox0=8.75, cone=17.6, band=21.3, sep1=22.6, s2=23.3, com2=26.3, top2=31.6, sep2=35.2, fair=39.3, nose=44.4, tip=47.2)
CLUSTER = [(sx*.80, sy*.80) for sx in (-1, 1) for sy in (-1, 1)]
def materials():
    for a in (('r_white', (.80, .81, .82), 0, .38), ('r_rib', (.72, .73, .74), 0, .45), ('r_pod', (.76, .77, .78), 0, .4), ('r_red', (.30, .02, .02), 0, .5), ('r_dark', (.02, .02, .022), .2, .5), ('r_ink', (.012, .012, .014), 0, .5), ('r_flagr', (.60, .02, .03), 0, .45), ('r_flagb', (.01, .05, .28), 0, .45), ('r_paper', (.86, .86, .86), 0, .45),
        ('r_nozzle', (.10, .095, .09), .85, .38), ('r_nozin', (.045, .04, .038), .6, .55), ('r_steel', (.42, .42, .43), .9, .32), ('r_brass', (.45, .30, .14), .85, .35), ('r_foil', (.70, .70, .72), .95, .24), ('r_wire', (.02, .025, .05), 0, .5), ('r_yellow', (.72, .50, .03), 0, .5),
        ('r_lox', (.62, .70, .74), .75, .30), ('r_ker', (.66, .60, .50), .75, .32), ('r_in', (.30, .32, .30), .3, .6), ('r_he', (.10, .10, .11), .3, .3), ('r_gold', (.72, .44, .10), .95, .26), ('r_cell', (.012, .02, .075), .5, .2), ('r_edge', (.55, .56, .58), .4, .4)): mat(*a)
def dome(r, z, up, k=.42, n=9): return [(z+up*r*k*sin(t), max(.002, r*cos(t))) for t in np.linspace(0, pi/2, n)]
def tank(p, m, r, z0, z1, k=.42):
    """반타원 뚜껑이 달린 탱크"""
    P = dome(r, z0, -1, k)[::-1]+dome(r, z1, 1, k); p.lathe(m, (0, 0, 0), (0, 0, 1), P, 48); p.lathe('r_in', (0, 0, 0), (0, 0, 1), [(a, max(.001, b-.03)) for a, b in P][::-1], 48); [ring(p, 'r_edge', r-.01, z, .05, .03, 48) for z in np.arange(z0, z1+.01, max(.8, (z1-z0)/max(1, round((z1-z0)/1.5))))]
def engine(p, x, y, z0, L=2.9, rx=.56, rc=.20, rt=.13, vac=False, rot=0., small=1.):
    """터보펌프식 케로신 엔진: 노즐, 재생냉각 관, 연소실, 터보펌프, 가스발생기, 배기관, 배관. z0 노즐 끝"""
    k = small; zt = z0+L*(.66 if vac else .50); ze = zt+.55*k; n = 40
    with p.at(x, y, 0, rot):
        bell = [(zt-(zt-z0)*t, rt+(rx-rt)*(1-(1-t)**1.85)**.80) for t in np.linspace(0, 1, 15)][::-1]; cham = [(zt+.10*k, rt+.02), (zt+.22*k, rc), (ze, rc), (ze+.05*k, rc+.03*k), (ze+.12*k, rc+.03*k), (ze+.2*k, rc*.6), (ze+.24*k, .02)]
        p.lathe('r_nozzle', (0, 0, 0), (0, 0, 1), bell+cham, n); p.lathe('r_nozin', (0, 0, 0), (0, 0, 1), [(z, r-.018) for z, r in bell][::-1], n); p.lathe('r_nozzle', (0, 0, 0), (0, 0, 1), [(z0, rx-.018), (z0, rx)], n, False)
        zm = z0+(zt-z0)*(.36 if vac else .46); rm = np.interp(zm, [b[0] for b in bell], [b[1] for b in bell]); T = np.linspace(0, 2*pi, 13)
        p.lathe('r_steel', (0, 0, 0), (0, 0, 1), [(zm+.055*k*sin(a), rm+.02*k+.055*k*(1+cos(a))*.6) for a in T], n)
        for q in (.10, .62, .80): z = z0+(zt-z0)*q; r = np.interp(z, [b[0] for b in bell], [b[1] for b in bell]); ring(p, 'r_nozzle', r, z, .03*k, .012, n)
        if vac:
            for q in np.arange(.08, .34, .06): z = z0+(zt-z0)*q; ring(p, 'r_nozzle', np.interp(z, [b[0] for b in bell], [b[1] for b in bell]), z, .02, .014, n)
        # 냉각 연료가 드는 관
        p.pipe('r_steel', [(rm+.05, 0, zm), (rm+.13*k, 0, zm+.10*k), (rc+.16*k, 0, zt+.1*k), (rc+.13*k, .05*k, ze), (rc+.2*k, .1*k, ze+.3*k)], .045*k, 8)
        # 터보펌프: 세로로 놓인 산화제 펌프와 연료 펌프와 터빈
        tx = rc+.30*k; p.lathe('r_steel', (-tx, 0, 0), (0, 0, 1), [(ze-.42*k, .05*k), (ze-.40*k, .15*k), (ze-.28*k, .17*k), (ze-.25*k, .11*k), (ze-.12*k, .11*k), (ze-.08*k, .20*k), (ze+.06*k, .20*k), (ze+.1*k, .12*k), (ze+.2*k, .12*k), (ze+.24*k, .19*k), (ze+.40*k, .19*k), (ze+.46*k, .10*k), (ze+.62*k, .10*k)], 20)
        p.pipe('r_brass', [(-tx, -.17*k, ze-.34*k), (-tx-.04*k, -.30*k, ze-.5*k), (-tx+.10*k, -.36*k, zt-.05*k), (-tx+.12*k, -.40*k, zt-.45*k)], .075*k, 12); p.lathe('r_nozzle', (-tx+.12*k, -.40*k, 0), (0, 0, 1), [(zt-.78*k, .125*k), (zt-.45*k, .075*k)], 16)      # 터빈 배기
        p.pipe('r_steel', [(-tx+.15*k, 0, ze), (-rc*.4, .12*k, ze+.30*k), (0, 0, ze+.34*k), (0, 0, ze+.2*k)], .06*k, 10); p.pipe('r_foil', [(-tx, .15*k, ze+.32*k), (-tx+.1*k, .3*k, ze+.35*k), (rc, .28*k, ze+.32*k), (rc+.2*k, .1*k, ze+.3*k)], .05*k, 8)
        p.lathe('r_steel', (-tx+.02*k, .30*k, 0), (0, 0, 1), [(ze-.42*k, .02), (ze-.38*k, .085*k), (ze-.12*k, .085*k), (ze-.08*k, .04*k)], 14)      # 가스발생기
        for i, a in enumerate(np.linspace(.4, 5.6, 9)): c, s = cos(a), sin(a); r0 = rc+.05*k; p.pipe('r_wire' if i % 3 else 'r_steel', [(c*r0, s*r0, zt+.15*k), (c*(r0+.10*k), s*(r0+.10*k), zt+.32*k), (c*(r0+.05*k), s*(r0+.12*k), ze+.05*k), (c*(r0+.16*k), s*(r0+.02*k), ze+.3*k)], .012*k, 5)
        # 짐벌 고리와 받침 뼈대
        for sx in (-1, 1):
            for sy in (-1, 1): p.beam('r_dark', (sx*.10*k, sy*.10*k, ze+.22*k), (sx*.42*k, sy*.42*k, ze+.78*k), .05*k)
        for a in (.8, 2.4): c, s = cos(a), sin(a); p.tube('r_steel', (c*(rc+.02), s*(rc+.02), zt+.3*k), (c*(rc+.45*k), s*(rc+.45*k), ze+.62*k), .035*k, 8); p.tube('r_steel', (c*(rc+.2*k), s*(rc+.2*k), zt+.5*k), (c*(rc+.45*k), s*(rc+.45*k), ze+.62*k), .05*k, 8)
def flag(p, ang, z, w, r):
    """태극기: 바탕, 태극, 네 괘. 자리와 비율은 국기 규격(2:3, 태극 지름 1/2, 괘 1/3 x 1/4)을 따른다"""
    h = w*2/3; R = r+.012; P = lambda u, v, l=0.: ((R+l)*cos(ang+u/R), (R+l)*sin(ang+u/R), z+v)
    G = [[P(-w/2+w*i/16, -h/2+h*j) for i in range(17)] for j in (0, 1)]; p.grid('r_paper', G, flip=True); d = h/2; th = math_atan = np.arctan2(2, 3); c, s = cos(th), -sin(th); T = lambda x, y: P(x*c-y*s, x*s+y*c, .004); n = 24
    # 태극: 위 빨강, 아래 파랑. 반원 넷을 이어 그린다
    A = [(d/2*cos(t), d/2*sin(t)) for t in np.linspace(0, pi, n)]; small = lambda x0, a0, a1: [(x0+d/4*cos(t), d/4*sin(t)) for t in np.linspace(a0, a1, n//2)]
    S = small(-d/4, pi, 0)[::1]; red = A+[(x, -y if x < 0 else y) for x, y in small(-d/4, pi, 2*pi)[:0]]
    lo = [(-d/2+d*i/40, 0) for i in range(41)]; wave = lambda x: (-1 if x < 0 else 1)*(max(0, (d/4)**2-(abs(x)-d/4)**2))**.5
    for i in range(40):
        a, b = lo[i][0], lo[i+1][0]; ya, yb = (max(0, d*d/4-a*a))**.5, (max(0, d*d/4-b*b))**.5; wa, wb = wave(a), wave(b)
        p.add('r_flagr', [T(a, wa), T(b, wb), T(b, yb), T(a, ya)], [[0, 1, 2, 3]]); p.add('r_flagb', [T(a, -ya), T(b, -yb), T(b, wb), T(a, wa)], [[0, 1, 2, 3]])
    for (sx, sy), code in (((-1, 1), '111'), ((1, -1), '000'), ((1, 1), '010'), ((-1, -1), '101')):
        q = np.arctan2(sy*2, sx*3); ux, uy = cos(q), sin(q); m0 = d*.75+d/8*0
        for i, b in enumerate(code):
            e = d*(.62+.125*i+.04); L = d/4
            for t0, t1 in (((-L, L),) if b == '1' else ((-L, -L*.08), (L*.08, L))):
                k = 4; row = [[P(ux*(e+dd)-uy*(t0+(t1-t0)*j/k), uy*(e+dd)+ux*(t0+(t1-t0)*j/k), .004) for j in range(k+1)] for dd in (0, d/12)]; p.grid('r_ink', row)
def shell(p, m, prof, n=72): p.lathe(m, (0, 0, 0), (0, 0, 1), prof, n)
def lining(p, m, prof, n=48): p.lathe(m, (0, 0, 0), (0, 0, 1), prof[::-1], n)
def plates(p, r, z0, z1, n, seed, r1=None):
    """점검창과 나사 자국: 얇게 도드라진 네모"""
    g = np.random.default_rng(seed)
    for i in range(n):
        a, z, w, h = g.uniform(0, 2*pi), g.uniform(z0+.3, z1-.3), g.uniform(.14, .34), g.uniform(.18, .42); rr = r+(r1-r)*(z-z0)/(z1-z0) if r1 else r
        patch(p, 'r_rib', rr, a-w/2/rr, a+w/2/rr, z-h/2, z+h/2, 3, 1, lift=.010)
def build(root):
    materials(); Z = ZS; E = {}; node = lambda n, z: E.setdefault(n, empty(n, root, (0, 0, z)))
    def new(n): return Part(n)
    def end(p, n, z): p.done(node(n, z), loc=(0, 0, 0))
    def put(p, n):      # 묶음의 원점(무게중심 높이)에 맞춰 놓는다
        z = E[n].location.z; p.v = [(x, y, w-z) for x, y, w in p.v]; p.done(E[n])
    for n, z in (('S1', 9.), ('S2', 27.), ('S3', 37.), ('FairL', 42.), ('FairR', 42.), ('Sat', 41.6)): node(n, z)
    # ── 1단
    p = new('S1_shell'); shell(p, 'r_white', [(Z['skirt']+.16, R1), (3.7, R1)]); shell(p, 'r_red', [(Z['skirt'], R1-.06), (Z['skirt'], R1+.012), (Z['skirt']+.16, R1+.012)]); shell(p, 'r_rib', [(3.7, R1), (4.4, R1)]); shell(p, 'r_white', [(4.4, R1), (7.4, R1)]); shell(p, 'r_rib', [(7.4, R1), (8.75, R1)]); shell(p, 'r_white', [(8.75, R1), (17.6, R1)])
    shell(p, 'r_white', [(17.6, R1), (18.2, R1-.02), (19.4, R1-.17), (20.6, R1-.36), (21.3, R2+.02), (Z['sep1'], R2+.005)])
    ribs(p, 'r_rib', R1, 1.55, 3.66, 54, .045, .022); ribs(p, 'r_white', R1, 3.74, 4.38, 96, .06, .035); ribs(p, 'r_white', R1, 7.44, 8.71, 96, .06, .035)
    for z in (2.55, 3.7, 4.4, 7.4, 8.75, 17.6): ring(p, 'r_white', R1, z, .07, .02, 72)
    for z in (6., 10.6, 12.4, 14.2, 16.): ring(p, 'r_white', R1, z, .025, .006, 72)
    ring(p, 'r_rib', R2+.02, 21.3, .06, .02); ring(p, 'r_dark', R2+.004, Z['sep1']-.012, .02, .003)
    for i, a in enumerate(np.arange(4)*pi/2+pi/4):      # 연료 탱크 바깥을 지나는 산화제 배관의 덮개와 그 위아래 끝
        pod(p, 'r_pod', R1, a, 3.9, 8.45, .30, .24); pod(p, 'r_pod', R1, a+.30, 7.55, 8.6, .26, .17); pod(p, 'r_pod', R1, a-.30, 7.55, 8.6, .26, .17); pod(p, 'r_pod', R1, a+.12, 2.7, 3.35, .30, .15)
    for a in np.arange(4)*pi/2+.12: pod(p, 'r_pod', R2+.06, a, 21.35, 22.35, .42, .24)      # 1단 역추진 모터 덮개
    for a in (.55, 2.0, 3.65, 5.2):      # 배선 덮개(가는 줄과 고정쇠)
        p.tube('r_edge', ((R1+.05)*cos(a), (R1+.05)*sin(a), 9.), ((R1+.05)*cos(a), (R1+.05)*sin(a), 17.3), .025, 6)
        for z in np.arange(9.2, 17.3, .9): patch(p, 'r_edge', R1, a-.035, a+.035, z, z+.06, 2, lift=.05)
    plates(p, R1, 1.6, 3.6, 16, 3); plates(p, R1, 9.2, 17.2, 7, 5); plates(p, R1, 17.8, 21., 7, 9, R2+.05)
    for a in (0., pi/2, pi, 3*pi/2): pod(p, 'r_dark', R1, a+.05, 1.9, 2.2, .16, .10)
    lining(p, 'r_in', [(1.35, R1-.05), (17.6, R1-.05), (21.3, R2-.04), (Z['sep1'], R2-.04)]); shell(p, 'r_white', [(Z['sep1'], R2-.04), (Z['sep1'], R2+.005)])
    wrap(p, 'r_ink', '누리', 14.6, pi, 1.25, R1, gap=2.55); wrap(p, 'r_ink', '누리', 14.6, 0, 1.25, R1, gap=2.55); put(p, 'S1')
    p = new('S1_in'); p.lathe('r_dark', (0, 0, 0), (0, 0, 1), [(1.56, R1-.06), (1.55, .05)][::1], 48); p.lathe('r_foil', (0, 0, 0), (0, 0, -1), [(-1.62, R1-.07), (-1.60, .05)], 48)
    for i, (x, y) in enumerate(CLUSTER):
        engine(p, x, y, 0, rot=np.arctan2(y, x)+pi); p.box('r_foil', x*1.32-.24, x*1.32+.24, y*1.32-.24, y*1.32+.24, 1.12, 1.66)
        for s in (-1, 1): p.tube('r_nozzle', (x*1.55-s*y*.42, y*1.55+s*x*.42, .92), (x*1.55-s*y*.42, y*1.55+s*x*.42, 1.4), .10, 12, .07)
    for i in range(4): a = i*pi/2; p.box('r_foil', 1.38*cos(a)-.22, 1.38*cos(a)+.22, 1.38*sin(a)-.22, 1.38*sin(a)+.22, 1.05, 1.62)
    for a in np.arange(8)*pi/4: p.beam('r_edge', (0, 0, 3.55), (1.68*cos(a), 1.68*sin(a), 3.55), .12, .26); p.beam('r_edge', (.8*cos(a), .8*sin(a), 3.4), (1.68*cos(a), 1.68*sin(a), 2.2), .07)
    q = new('S1_tank_shell'); tank(q, 'r_ker', R1-.10, 5.1, 7.2); tank(q, 'r_lox', R1-.10, 9.3, 17.1); put(q, 'S1')
    for a in np.arange(4)*pi/2+pi/4: c, s = cos(a), sin(a); p.pipe('r_lox', [(.5*c, .5*s, 8.75), (1.5*c, 1.5*s, 8.45), (1.86*c, 1.86*s, 8.0), (1.86*c, 1.86*s, 4.2), (1.5*c, 1.5*s, 3.7), (.9*c, .9*s, 3.0)], .10, 10)
    p.tube('r_ker', (0, 0, 4.6), (0, 0, 2.9), .14, 12); [p.lathe('r_he', (1.15*cos(a), 1.15*sin(a), 18.9), (0, 0, 1), [(-.33*cos(t), .33*sin(t)+.001) for t in np.linspace(0, pi, 11)], 16) for a in np.arange(5)*2*pi/5+.3]; put(p, 'S1')
    # ── 2단
    p = new('S2_shell'); shell(p, 'r_rib', [(Z['sep1'], R2), (23.3, R2)]); shell(p, 'r_white', [(23.3, R2), (31.55, R2), (31.6, R2+.03), (31.66, R2+.03), (31.7, R2), (Z['sep2'], R2)]); ribs(p, 'r_white', R2, 22.64, 23.28, 72, .06, .035)
    for z in (23.3, 25.9, 26.7): ring(p, 'r_white', R2, z, .06, .016)
    for z in (28.2, 29.9, 33.4): ring(p, 'r_white', R2, z, .022, .005)
    for a in (1.45, 4.6): pod(p, 'r_pod', R2, a, 23.0, 31.9, .24, .15); 
    for a in (.75, 2.35, 3.95, 5.5): pod(p, 'r_pod', R2, a, 32.2, 33.1, .26, .16)
    for a in (0.62, 2.6, 3.7, 5.75):
        p.tube('r_edge', ((R2+.04)*cos(a), (R2+.04)*sin(a), 23.5), ((R2+.04)*cos(a), (R2+.04)*sin(a), 31.3), .02, 6)
        for z in np.arange(23.8, 31.3, .8): patch(p, 'r_edge', R2, a-.035, a+.035, z, z+.05, 2, lift=.045)
    plates(p, R2, 23.4, 25.8, 6, 11); plates(p, R2, 31.9, 35., 12, 13); p.box('r_steel', R2-.02, R2+.16, -.24, .24, 32.0, 32.5); p.box('r_dark', R2+.14, R2+.20, -.16, .16, 32.08, 32.42)
    wrap(p, 'r_ink', '대한민국', 29.25, pi, .74, R2, gap=1.0); wrap(p, 'r_ink', 'KSLV', 29.6, .32, .62, R2, gap=.78); wrap(p, 'r_ink', 'II', 27.4, .32, .62, R2, gap=.7); lining(p, 'r_in', [(Z['sep1'], R2-.04), (Z['sep2'], R2-.04)]); ring(p, 'r_dark', R2+.002, Z['sep2']-.012, .02, .003); put(p, 'S2')
    p = new('S2_in'); engine(p, 0, 0, 18.75, 3.9, 1.0, .20, .13, True, rot=.4); p.lathe('r_foil', (0, 0, 0), (0, 0, -1), [(-23.2, R2-.05), (-23.1, .05)], 48); q = new('S2_tank_shell'); tank(q, 'r_ker', R2-.08, 23.95, 25.7); tank(q, 'r_lox', R2-.08, 27.0, 31.1); put(q, 'S2'); p.pipe('r_lox', [(0, 0, 26.5), (1.05, .3, 26.3), (1.18, .3, 25.8)], .08, 8); p.tube('r_ker', (0, 0, 23.5), (0, 0, 22.9), .1, 10)
    for a in np.arange(6)*pi/3: p.beam('r_edge', (.2*cos(a), .2*sin(a), 23.0), (1.24*cos(a), 1.24*sin(a), 23.1), .08, .16)
    [p.lathe('r_he', (.86*cos(a), .86*sin(a), 32.2), (0, 0, 1), [(-.24*cos(t), .24*sin(t)+.001) for t in np.linspace(0, pi, 11)], 14) for a in np.arange(4)*pi/2+.3]; put(p, 'S2')
    # ── 3단
    p = new('S3_shell'); shell(p, 'r_white', [(Z['sep2'], R2), (39.0, R2), (39.05, R2+.02), (39.28, R2+.04)]); [ring(p, 'r_white', R2, z, .05, .014) for z in (35.3, 38.1)]; plates(p, R2, 35.4, 39., 14, 17); flag(p, pi, 37.25, 1.62, R2); flag(p, 0.0, 37.25, 1.62, R2); lining(p, 'r_in', [(Z['sep2'], R2-.04), (39.25, R2-.04)]); p.lathe('r_in', (0, 0, 0), (0, 0, 1), [(39.24, R2-.04), (39.26, .85)], 48)
    p.box('r_steel', R2-.02, R2+.15, .5, .95, 36.0, 36.4); pod(p, 'r_pod', R2, 1.1, 38.2, 38.9, .3, .18); put(p, 'S3')
    p = new('S3_in'); engine(p, 0, 0, 33.05, 2.1, .47, .11, .06, True, small=.55); q = new('S3_tank_shell'); tank(q, 'r_ker', R2-.10, 35.95, 36.35, .34); tank(q, 'r_lox', R2-.10, 37.3, 38.1, .40); put(q, 'S3'); [p.lathe('r_he', (.86*cos(a), .86*sin(a), 35.45), (0, 0, 1), [(-.2*cos(t), .2*sin(t)+.001) for t in np.linspace(0, pi, 11)], 14) for a in np.arange(6)*pi/3]
    for a in np.arange(8)*pi/4: p.box('r_gold' if int(a*4/pi) % 2 else 'r_dark', .98*cos(a)-.14, .98*cos(a)+.14, .98*sin(a)-.14, .98*sin(a)+.14, 39.27, 39.55)
    p.lathe('r_edge', (0, 0, 0), (0, 0, 1), [(39.24, .72), (40.25, .50), (40.45, .50), (40.45, .42)], 36); ribs(p, 'r_edge', .72, 39.28, 40.2, 18, .04, .03, r1=.51)
    for i in range(12): a = i*pi/6+.13; c, s = cos(a), sin(a); r = .93; Q = Part('q'); p.add('r_edge', [(r*c-s*u+c*v, r*s+c*u+s*v, z) for z in (39.62, 40.08) for u, v in ((-.13, -.13), (.13, -.13), (.13, .15), (-.13, .15))], [[3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); p.beam('r_edge', (.55*c, .55*s, 39.6), (r*c, r*s, 39.7), .05)
    put(p, 'S3')
    # ── 페어링 두 쪽. 갈라지는 면은 y = 0
    prof = [(Z['fair'], R2+.045), (39.75, R2+.05), (Z['nose'], R2+.05), (44.6, R2+.035), (46.55, .50), (46.8, .385), (47.0, .25), (47.13, .12), (Z['tip'], .004)]
    for n, a0 in (('FairL', 0.), ('FairR', pi)):
        p = new(n+'_shell'); k = 36; G = [[(r*cos(a0+pi*i/k), r*sin(a0+pi*i/k), z) for i in range(k+1)] for z, r in prof]; p.grid('r_white', G, flip=True); H = [[((r-.05)*cos(a0+pi*i/k) if r > .06 else 0, (r-.05)*sin(a0+pi*i/k) if r > .06 else 0, min(z, 47.14)) for i in range(k+1)] for z, r in prof]; p.grid('r_in', H)
        for i in (0, k): p.grid('r_edge', [[g[i] for g in G], [h[i] for h in H]], False, flip=i == 0)
        p.grid('r_edge', [G[0], H[0]], False)
        for z in (39.8, 42.2, 44.4): patch(p, 'r_white', R2+.05, a0+.02, a0+pi-.02, z-.03, z+.03, 32, lift=.014)
        for e in (a0+.035, a0+pi-.035): patch(p, 'r_white', R2+.05, e-.022, e+.022, 39.8, 44.4, 1, lift=.018); [patch(p, 'r_edge', R2+.05, e-.05, e+.05, z, z+.12, 2, lift=.022) for z in np.arange(40.2, 44.3, .55)]
        patch(p, 'r_rib', R2+.05, a0+1.3, a0+1.75, 41.0, 41.6, 6, lift=.012); pod(p, 'r_steel', R2+.05, a0+2.2, 40.1, 40.35, .2, .06); put(p, n)
    # ── 위성: 차세대중형위성 크기의 네모난 몸과 접은 태양전지판(모양은 새로 만든 것), 꼬마 위성 열둘
    p = new('Sat_body'); p.box('r_gold', -.52, .52, -.52, .52, 40.5, 42.5); [p.box('r_edge', x-.03, x+.03, y-.03, y+.03, 40.46, 42.55) for x in (-.53, .53) for y in (-.53, .53)]; p.tube('r_dark', (0, 0, 42.5), (0, 0, 43.05), .30, 24); p.tube('r_edge', (0, 0, 42.5), (0, 0, 42.62), .37, 24); p.lathe('r_paper', (.36, .36, 42.5), (0, 0, 1), [(.0, .03), (.16, .03), (.18, .06), (.26, .15)], 14); p.tube('r_edge', (0, 0, 40.45), (0, 0, 40.52), .46, 24); p.box('r_foil', -.4, .1, -.55, -.52, 40.8, 41.6); put(p, 'Sat')
    for s in (-1, 1):      # 태양전지판 세 장씩. 접혀 있다가 경첩에서 차례로 펴진다
        up = E['Sat']
        for i in range(3):
            w = empty('Wing%s%d' % ('LR'[s > 0], i), up, (s*.57, -.5, 0) if i == 0 else (s*1.02, 0, 0)); p = new('Panel%s%d' % ('LR'[s > 0], i)); q = lambda u: s*u; w.rotation_euler[2] = s*(pi/2 if i == 0 else pi*(.985 if i == 1 else -.985))
            p.box('r_cell', min(q(.02), q(1.)), max(q(.02), q(1.)), -.02, .02, -.95, .95); [p.box('r_edge', min(q(.02), q(1.)), max(q(.02), q(1.)), -.024, .024, z-.006, z+.006) for z in (-.95, -.475, 0, .475, .95)]; [p.box('r_edge', q(u)-.006, q(u)+.006, -.024, .024, -.95, .95) for u in (.02, .5, 1.)]; p.done(w); up = w
    for i in range(12):
        a = i*pi/6+.13; e = empty('Cube%02d' % i, root, (1.02*cos(a), 1.02*sin(a), 40.12)); p = new('CubeB%02d' % i); h = (.17, .11, .23)[i % 3]; p.box('r_cell', -.055, .055, -.055, .055, -h, h, top='r_foil'); [p.box('r_edge', x-.008, x+.008, y-.008, y+.008, -h-.01, h+.01) for x in (-.055, .055) for y in (-.055, .055)]; p.tube('r_yellow', (0, 0, h), (.0, .0, h+.18), .004, 4); p.done(e)
    # ── 탱크에 든 추진제. 탱크 안쪽을 따르는 모양이고, 화면에서 높이만큼 잘라 그린다
    for n, st, r, z0, z1, k, m in (('Liq1K', 'S1', R1-.14, 5.1, 7.2, .42, 'liq_ker'), ('Liq1L', 'S1', R1-.14, 9.3, 17.1, .42, 'liq_lox'), ('Liq2K', 'S2', R2-.12, 23.95, 25.7, .42, 'liq_ker'), ('Liq2L', 'S2', R2-.12, 27.0, 31.1, .42, 'liq_lox'), ('Liq3K', 'S3', R2-.14, 35.95, 36.35, .34, 'liq_ker'), ('Liq3L', 'S3', R2-.14, 37.3, 38.1, .40, 'liq_lox')):
        z = z0-r*k; p = Part(n); p.lathe(m, (0, 0, -z), (0, 0, 1), dome(r, z0, -1, k)[::-1]+dome(r, z1, 1, k), 40); o = p.done(E[st]); o.location = (0, 0, z-E[st].location.z)
    return E
