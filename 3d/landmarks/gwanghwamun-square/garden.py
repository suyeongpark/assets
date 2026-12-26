"""감사의 정원. 자리와 개수(23), 높이(6.25m), 남북 한 줄, 나라의 차례만 실제를 따르고 생김새는 이 모델에서 새로 디자인했다.
  지상: 스물세 나라의 돌로 세운 여섯모 기둥과, 기둥마다 뻗은 줄이 한 점으로 모이는 바닥. 지하: 프리덤 홀. 영상은 웹 화면(garden.js)에서 새로 그린다."""
from plaza import *
from letters import words
# 참전한 차례: 나라, 그 나라 말, 돌의 빛깔, 글자를 밝게 새길지. 돌은 기증한 7개국만 자료에 있는 종류를 따르고 나머지 빛깔은 이 모델에서 골랐다
NATIONS = [('미국', 'UNITED STATES OF AMERICA', (.40, .40, .41), 1), ('영국', 'UNITED KINGDOM', (.60, .57, .49), 0), ('호주', 'AUSTRALIA', (.42, .20, .12), 1), ('네덜란드', 'NEDERLAND', (.72, .75, .76), 0), ('캐나다', 'CANADA', (.46, .33, .29), 1), ('프랑스', 'FRANCE', (.66, .59, .45), 0), ('뉴질랜드', 'NEW ZEALAND', (.125, .165, .135), 1), ('필리핀', 'PILIPINAS', (.62, .55, .46), 0), ('스웨덴', 'SVERIGE', (.085, .10, .09), 1), ('튀르키예', 'TÜRKİYE', (.68, .62, .52), 0), ('태국', 'ไทย', (.27, .29, .26), 1), ('남아프리카공화국', 'SOUTH AFRICA', (.055, .055, .06), 1),
 ('인도', 'भारत', (.58, .38, .29), 0), ('그리스', 'ΕΛΛΑΔΑ', (.76, .76, .75), 0), ('벨기에', 'BELGIË', (.13, .15, .17), 1), ('룩셈부르크', 'LËTZEBUERG', (.60, .50, .31), 0), ('덴마크', 'DANMARK', (.52, .52, .53), 0), ('에티오피아', 'ኢትዮጵያ', (.20, .15, .12), 1), ('콜롬비아', 'COLOMBIA', (.50, .45, .27), 0), ('노르웨이', 'NORGE', (.075, .10, .13), 1), ('이탈리아', 'ITALIA', (.78, .77, .74), 0), ('독일', 'DEUTSCHLAND', (.45, .45, .43), 0), ('대한민국', 'REPUBLIC OF KOREA', (.62, .57, .52), 0)]
for i, (_, _, c, _) in enumerate(NATIONS): mat(f'GS{i:02d}', c, .5)
mat('InkLight', (.86, .80, .66), .35, .6); mat('InkDark', (.045, .043, .040), .45); mat('GLine', (.62, .50, .28), .35, .8, emit=(1, .82, .5)); mat('CoreStone', (.060, .064, .068), .12); mat('GardenLamp', (.85, .84, .80), .4, emit=(1, .95, .86))
mat('HallFloor', (.10, .10, .105), .35); mat('HallWall', (.055, .057, .062), .8); mat('HallCeil', (.030, .030, .033), .9); mat('HallBench', (.09, .085, .08), .6); mat('HallLamp', (.8, .75, .65), .5, emit=(1, .86, .62))
for n, c in (('HallTri', (.30, .20, .16)), ('HallStar', (.03, .05, .13)), ('HallWord', (.05, .05, .06)), ('HallWordA', (.05, .05, .06)), ('HallWordB', (.05, .05, .06)), ('HallPool', (.03, .12, .14))): mat(n, c, .4, emit=tuple(min(1, x*3) for x in c))
def ink(g, m, S, F, size, w=.085):
    """획을 얇은 띠로 새긴다. F(x, z) -> 자리"""
    for s in S:
        for a, b in zip(s, s[1:]):
            a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b-a)
            if L < 1e-6: continue
            d = (b-a)/L; n = np.array([-d[1], d[0]])*w/2; a, b = a-d*w*.42, b+d*w*.42; g.add(m, [F(*(q*size)) for q in (a-n, b-n, b+n, a+n)], [[0, 1, 2, 3]])
def stone(i):
    """기둥 하나. 아래는 곧은 여섯모, 위는 30도 비틀며 가늘어진다. 바닥 가운데가 원점, 동쪽 면이 광장을 본다"""
    ko, own, _, lite = NATIONS[i]; g = Geo(); m = f'GS{i:02d}'; R0 = .50; hx = lambda r, z, a=0: [(r*cos(pi/6+k*pi/3+a), r*sin(pi/6+k*pi/3+a), z) for k in range(6)]; ring = [[k, (k+1) % 6, 6+(k+1) % 6, 6+k] for k in range(6)]
    g.add('Curb', hx(.66, 0)+hx(.66, .12), ring+[[6, 7, 8, 9, 10, 11]]); g.add(m, hx(R0, .12)+hx(R0, 2.42), ring); g.add('GardenLamp', hx(R0-.035, 2.42)+hx(R0-.035, 2.47), ring); g.add(m, hx(R0, 2.47), [[5, 4, 3, 2, 1, 0]]); g.add(m, hx(R0, 2.42), [[0, 1, 2, 3, 4, 5]])
    n, T = 9, 6.25; V = []; cut = lambda x, r: .34*(x+r)/(2*r)      # 꼭대기는 동쪽으로 비스듬히 깎는다. 가장 높은 곳이 6.25m
    for j in range(n+1): t = j/n; r = R0-.10*t; V += [(x, y, z-cut(x, r)*t**4*1.0) for x, y, z in hx(r, 2.47+(T-2.47)*t, pi/6*t)]
    g.add(m, V, [[j*6+k, j*6+(k+1) % 6, j*6+6+(k+1) % 6, j*6+6+k] for j in range(n) for k in range(6)]); top = V[-6:]; c = np.mean(top, 0); q = [tuple(c+(np.array(p)-c)*.62) for p in top]; g.add(m, top+q, [[k, (k+1) % 6, 6+(k+1) % 6, 6+k] for k in range(6)]); g.add('GardenLamp', [(x, y, z-.004) for x, y, z in q], [[0, 1, 2, 3, 4, 5]])
    A = R0*cos(pi/6)+.004; col = 'InkLight' if lite else 'InkDark'; S, W = words(own); h = min(.078, 1.72/W)
    for s in (1, -1):      # 동쪽과 서쪽 면: 한글은 세로로, 그 나라 말은 옆에 눕혀 새긴다
        for k, ch in enumerate(ko): ink(g, col, words(ch)[0], lambda x, z, k=k: (s*A, s*(x-.175), 2.06-k*.196+z), .165, .088)
        ink(g, col, S, lambda x, z: (s*A, s*(.095+z), 2.225-x), h, .13)
    return g
def ground():
    g = Geo(); U, V0, P, N = ROW; cu, cv = CORE; r0 = 1.9
    for i in range(N):      # 기둥에서 둥근 돌로 모이는 스물세 줄
        a = np.array([U, V0+i*P]); d = np.array([cu, cv])-a; L = np.hypot(*d); d /= L; n = np.array([-d[1], d[0]])*.022; p, q = a+d*.78, a+d*(L-r0); g.quad('GLine', [(*(p-n), .008), (*(q-n), .008), (*(q+n), .008), (*(p+n), .008)])
    g.lathe('Curb', [(r0, 0), (r0, .40), (r0-.24, .44), (r0-.24, .40)], 48, (cu, cv), smooth=False); g.lathe('CoreStone', [(r0-.24, .405), (.01, .405)], 48, (cu, cv), smooth=False)
    for a0 in (-1.02, .30): g.add('Curb', *arc_bench(cu, cv, 4.05, a0, a0+.72, .5, .43, 10))
    # 이름돌: 물길 쪽에서 보인다
    g.box('PedestalDark', (-24.0, 225.6, 0), (-23.62, 229.4, .98)); g.box('Curb', (-24.12, 225.4, 0), (-23.5, 229.6, .10)); S, W = words('감사의 정원'); ink(g, 'InkLight', S, lambda x, z: (-23.612, 227.5-W*.17+x, .50+z), .34, .09); S, W = words('GARDEN OF GRATITUDE'); ink(g, 'InkLight', S, lambda x, z: (-23.612, 227.5-W*.045+x, .28+z), .09, .11)
    # 계단: 북쪽에서 남쪽으로 내려간다
    a, b, s, t = STAIR; rise = DEEP/GSTEP; c = s-.4
    for k in range(GSTEP): v = t-k*GTREAD; z = -(k+1)*rise; g.quad('PaverRamp', [(a, v-GTREAD, z), (b, v-GTREAD, z), (b, v, z), (a, v, z)]); g.quad('Curb', [(b, v, z), (a, v, z), (a, v, z+rise), (b, v, z+rise)])
    for u, w in ((a, 1), (b, -1)):
        q = [(u, s, -DEEP), (u, t, -DEEP), (u, t, 0), (u, s, 0)]; g.quad('Curb', q[::-1] if w > 0 else q); x = lambda d: u+w*d
        for k in range(3, GSTEP, 5): v = t-(k+.5)*GTREAD; z = -(k+1)*rise+.42; g.box('StepLight', (min(x(0), x(.02)), v-.10, z), (max(x(0), x(.02)), v+.10, z+.07))
        zz = lambda v: max(-DEEP, -(t-v)/GTREAD*rise)+.92; g.tube('Steel', [(x(.10), v, zz(v)) for v in (t-.1, t-GSTEP*GTREAD, s-1.2)], .024, 6)
    m = (a+b)/2; g.tube('Steel', [(m, v, max(-DEEP, -(t-v)/GTREAD*rise)+.92) for v in (t-.1, t-GSTEP*GTREAD)], .024, 6); [g.box('Steel', (m-.02, v-.02, -(t-v)/GTREAD*rise-.16), (m+.02, v+.02, -(t-v)/GTREAD*rise+.92)) for v in np.linspace(t-.1, t-GSTEP*GTREAD+.1, 6)]
    g.box('Curb', (a-.45, c, .0), (a, t, .20)); g.box('Curb', (b, c, .0), (b+.45, t, .20)); g.box('Curb', (a, c, -1.05), (b, s, .20)); rail(g, [(a-.22, t-.1), (a-.22, c+.2), (b+.22, c+.2), (b+.22, t-.1)], .20, .95)
    S, W = words('감사의 정원'); S2, W2 = words('프리덤 홀'); G_ = lambda u0, z0: lambda x, z: (u0-x, s+.008, z0+z); ink(g, 'InkDark', S, G_(m+2.45, -.60), .40, .09); ink(g, 'InkDark', S2, G_(m-.75, -.60), .40, .09)
    return g
TRI = 2.30      # 삼각 빛판의 한 변
def hall():
    """프리덤 홀: 지하 5.4m. 벽 네 곳과 가운데 탁자가 영상이다"""
    g = Geo(); a, b, s, t = HALLBOX; sa, sb, ss_, st = STAIR; D = -DEEP; C = -.95; c = ss_-.4; land = st-GSTEP*GTREAD
    for q in ([(a, s), (b, s), (b, t), (a, t)], [(sa, t), (sb, t), (sb, land), (sa, land)]): g.quad('HallFloor', [(*p, D) for p in q])
    for q in ([(a, s), (b, s), (b, t), (a, t)], [(sa, t), (sb, t), (sb, c), (sa, c)]): g.quad('HallCeil', [(*p, C) for p in q[::-1]])
    W = lambda p, q: g.quad('HallWall', [(*p, D), (*q, D), (*q, C), (*p, C)])      # 안쪽이 p에서 q로 갈 때 왼쪽이 되게
    for p, q in (((b, s), (a, s)), ((b, t), (b, s)), ((a, s), (a, t)), ((a, t), (sa, t)), ((sb, t), (b, t)), ((sa, t), (sa, ss_)), ((sb, ss_), (sb, t))): W(p, q)
    # 동쪽: 스물세 삼각 빛판을 엇갈려 이은 띠
    h = TRI*sqrt(3)/2; z0 = D+1.05; v0 = (s+t)/2-6*TRI; gap = .045
    for i in range(23):
        v = v0+i*TRI/2; up = i % 2 == 0; P = [(v, z0), (v+TRI, z0), (v+TRI/2, z0+h)] if up else [(v, z0+h), (v+TRI/2, z0), (v+TRI, z0+h)]; k = np.mean(P, 0); r = h/3; P = [k+(np.array(p)-k)*(1-gap/r) for p in P]
        g.add('HallTri', [(b-.07, *p) for p in P], [[0, 2, 1]], [[(i+.5, 0), (i+.5, 1), (i+.5, .5)]]); g.add('HallBench', [(b-.07, *p) for p in P]+[(b, *p) for p in P], [[j, (j+1) % 3, 3+(j+1) % 3, 3+j] for j in range(3)])
    # 남쪽: 별의 벽, 서쪽: 낱말의 벽, 들어오는 길의 두 벽: 스물세 나라 말
    g.quad('HallStar', [(b-1.6, s+.05, D+.45), (a+1.6, s+.05, D+.45), (a+1.6, s+.05, C-.35), (b-1.6, s+.05, C-.35)], [(1, 0), (0, 0), (0, 1), (1, 1)][::1]); L, M = 231., 251.
    g.quad('HallWord', [(a+.05, M, D+.6), (a+.05, L, D+.6), (a+.05, L, D+3.94), (a+.05, M, D+3.94)], [(1, 0), (0, 0), (0, 1), (1, 1)])
    g.quad('HallWordA', [(sa+.03, 261.2, D+1.25), (sa+.03, 256.2, D+1.25), (sa+.03, 256.2, D+3.75), (sa+.03, 261.2, D+3.75)], [(1, 0), (0, 0), (0, 1), (1, 1)]); g.quad('HallWordB', [(sb-.03, 256.2, D+1.25), (sb-.03, 261.2, D+1.25), (sb-.03, 261.2, D+3.75), (sb-.03, 256.2, D+3.75)], [(1, 0), (0, 0), (0, 1), (1, 1)])
    # 가운데: 물결 탁자
    pu, pv = -35.5, 240.; g.lathe('HallBench', [(1.25, D), (1.40, D+.62), (1.75, D+.70), (1.75, D+.76), (1.66, D+.76)], 40, (pu, pv), smooth=False); g.lathe('HallPool', [(1.66, D+.755), (.01, D+.755)], 40, (pu, pv), smooth=False)
    for v in (230.5, 243.5): g.box('HallBench', (-30.6, v, D), (-30.05, v+6, D+.44))
    for i in range(23): q = i/23*2*pi; d = np.array([cos(q), sin(q)]); n = np.array([-d[1], d[0]])*.03; p0, p1 = np.array([pu, pv])+d*2.0, np.array([pu, pv])+d*(6.6 if i % 2 else 5.0); g.quad('HallLamp', [(*(p0+n), C-.01), (*(p1+n), C-.01), (*(p1-n), C-.01), (*(p0-n), C-.01)])
    for u in (sa+.05, sb-.05): g.box('HallLamp', (u-.03, t+.2, D+.02), (u+.03, c-.2, D+.06))
    # 유리문: 가운데를 열어 두었다
    v = 259.9; m = (sa+sb)/2
    for u0, u1 in ((sa, m-1.9), (m+1.9, sb)): rail(g, [(u0, v), (u1, v)], D, 2.6, gap=1.6)
    g.box('SteelDark', (sa, v-.06, D+2.6), (sb, v+.06, D+2.72))
    return g
def build(put, place, SQUARE, TILT):
    put(ground(), 'Garden'); put(hall(), 'FreedomHall')
    for i in range(23): o = place(stone(i).mesh(f'Stone{i+1:02d}_{NATIONS[i][0]}'), (*sq(ROW[0], ROW[1]+i*ROW[2]), 0), TILT, c=SQUARE)
