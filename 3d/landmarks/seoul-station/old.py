"""옛 서울역사(1925): 붉은 벽돌과 화강석 띠, 앞의 큰 반달 창, 돔, 작은 탑, 곁채, 그리고 중앙홀. 앞(+x)이 동쪽 광장을 본다"""
from kit import *
Y0, XB = 131., 66.5                          # 건물 가운데의 y, 뒷벽의 x
XM, XW, XC, UC, UW, UE = 82.4, 87.2, 93.6, 11., 25.6, 36.8      # 앞벽의 x(가운데 날개, 끝채, 정면), 정면의 반너비, 끝채의 시작과 끝
AZ, AR = 8.4, 5.1                            # 반달 창의 가운데 높이와 반지름
half = [(XB, UE), (XW, UE), (XW, UW), (XM, UW), (XM, 13.1), (82.75, 12.0), (83.55, 11.25), (84.6, UC), (XC, UC)]
def outline(d=0.): P = [(x, Y0-u) for x, u in half]+[(x, Y0+u) for x, u in half[::-1]]; return P      # 남쪽 뒤에서 앞을 돌아 북쪽 뒤로
G, B, C = 'Granite', 'Brick', 'Copper'
def glass(F, loop, d, lit='Pane'): F.sheet(lit, loop, d=d)
def window(F, c, z0, w, h, n=1, sill=True, hood=0, rows=4, gap=.30, d=-.24, top=None):
    """돌 테두리와 초록 나무 창. n: 돌기둥으로 나눈 칸 수, hood: 머리 장식(1 평평한 처마, 2 삼각)"""
    W = n*w+(n-1)*gap; a = c-W/2
    for i in range(n):
        a0 = a+i*(w+gap); a1 = a0+w; glass(F, rect(a0, a1, z0, z0+h), d-.05); f = 'Green'
        for x in (a0+.045, a1-.045, (a0+a1)/2): F.box(f, x-.045, x+.045, z0, z0+h, d-.05, d+.03)
        for z in (z0+.05, z0+h-.05, z0+h*.66): F.box(f, a0, a1, z-.05, z+.05, d-.05, d+.02)
        for k in range(1, rows): z = z0+h*.66*k/(rows-1); (k < rows-1) and F.box(f, a0, a1, z-.017, z+.017, d-.05, d-.02)
        F.box(f, a0, a1, z0+h*.83-.017, z0+h*.83+.017, d-.05, d-.02)
        if i: x = a0-gap/2; F.box(G, x-gap/2, x+gap/2, z0-.02, z0+h, d-.05, .06); F.box(G, x-gap/2-.04, x+gap/2+.04, z0+h-.22, z0+h, d, .11); F.box(G, x-gap/2-.04, x+gap/2+.04, z0, z0+.16, d, .11)
    for x0, x1 in ((a-.24, a), (a+W, a+W+.24)): F.box(G, x0, x1, z0, z0+h+.34, 0, .07)
    F.box(G, a, a+W, z0+h, z0+h+.34, 0, .07); [F.box(G, x-.13, x+.13, z0+h-.03, z0+h+.46, 0, .15) for x in ([c] if n == 1 else [a+w/2, a+W-w/2])]
    if sill: F.box(G, a-.32, a+W+.32, z0-.20, z0, 0, .20); [F.box(G, x-.11, x+.11, z0-.48, z0-.20, 0, .13) for x in (a+.12, a+W-.12)]
    if hood:
        z = z0+h+.46; F.box(G, a-.34, a+W+.34, z, z+.12, 0, .22); F.box(G, a-.46, a+W+.46, z+.12, z+.27, 0, .40); [F.box(G, x-.12, x+.12, z-.42, z, 0, .24) for x in (a-.20, a+W+.20)]
        if hood == 2: F.plate(G, [(a-.46, z+.27), (a+W+.46, z+.27), (c, z+.85)], 0, .34)
def hole(c, w, z0, h, n=1, gap=.30): W = n*w+(n-1)*gap; return rect(c-W/2, c+W/2, z0, z0+h)
def quoins(F, a, side, z0, z1, w=(1.35, .85), h=.56):
    """모서리의 돌. side: 벽 안쪽으로 뻗는 방향"""
    z, k = z0, 0
    while z < z1-.1: e = min(z+h, z1); F.box(G, *sorted((a, a+side*w[k % 2])), z, e, 0, .055) if k % 2 == 0 else None; z = e; k += 1
def courses(F, a0, a1, z0, z1, holes=(), h=.62):
    """아래층 돌벽: 가로 줄눈을 낸 화강석. holes: 비워 둘 [왼쪽, 오른쪽, 아래, 위]"""
    n = max(1, round((z1-z0)/h)); h = (z1-z0)/n
    for k in range(n):
        lo, hi = z0+k*h+.018, z0+(k+1)*h-.018; cut = sorted([(b0, b1) for b0, b1, c0, c1 in holes if c0 < hi-.02 and c1 > lo+.02]); x = a0
        for b0, b1 in cut+[(a1, a1)]:
            if b0-x > .12: F.box(G, x, b0, lo, hi, 0, .05)
            x = max(x, b1)
def leaf(F, a0, a1, z0, z1, d, m='Dark'):
    """짙은 나무 문 한 짝: 살과 놋쇠 손잡이, 위쪽은 유리"""
    F.box(m, a0, a1, z0, z1, d-.05, d); w = a1-a0; F.box('Pane', a0+.12, a1-.12, z0+1.25, z1-.18, d-.05, d+.006); F.box(m, a0+.12, a1-.12, z0+.28, z0+1.05, d, d+.02)
    for k in range(3): F.bar('Brass', (a0+.18+k*.07, z0+1.12+k*.14), (a1-.18, z0+1.52+k*.10), .022, d+.004, d+.03)
def radial(F, c, zs, r, m='Dark', n=8, d=-.2, t=.035, rings=(.45, .72)):
    """부챗살 창살"""
    for i in range(1, n): a = pi*i/n; F.bar(m, (c+r*rings[0]*cos(a), zs+r*rings[0]*sin(a)), (c+r*cos(a), zs+r*sin(a)), t, d-.03, d+.03)
    for k in rings: q = ring(c, zs, r*k, n=16); p = ring(c, zs, r*k-t, n=16); F.band(m, q, p, d-.03, d+.03)
CORN = [(0, 0), (.10, .02), (.10, .22), (.24, .30), (.30, .42), (.30, .52), (.78, .56), (.78, .74), (.86, .80), (.90, .94), (.90, 1.0), (0, 1.08)]
def cornice(g, path, z, k=1., m=G, dent=True, closed=False):
    part(g, m).sweep(path, [(d*k, z+h*k) for d, h in CORN], closed)
    if dent:      # 처마 밑의 이빨 장식
        for p, q in zip(path, path[1:]+(path[:1] if closed else [])):
            L = hypot(q[0]-p[0], q[1]-p[1])
            if L < 1.6: continue
            F = Face.of(g, p, q); n = int((L-.5)/.62); [F.box(m, a-.13, a+.13, z+.32*k, z+.52*k, .28*k, .56*k) for a in np.linspace(.35, L-.35, n+1)]
def shell(g):
    P = outline(); part(g, G).sweep(P, [(.14, 0), (.14, .82), (.0, .96)])      # 굽도리
    X = lambda p, q: Face.of(g, p, q); H1, H2 = 4.36, 11.0; O = [p for p in P]
    def face(p, q, low, up, hold=None, qu=(1, 1)):
        """벽 한 면: 아래는 돌, 위는 벽돌. low, up: 구멍의 고리"""
        F = X(p, q); L = hypot(q[0]-p[0], q[1]-p[1]); F.sheet(G, rect(0, L, .8, H1), [h for h in low if h[2][1] <= H1+.01 or True]); F.sheet(B, rect(0, L, H1, H2), up)
        for h in low+up: F.reveal(G, h, 0, -.30)
        b = [(min(a for a, _ in h), max(a for a, _ in h), min(z for _, z in h), max(z for _, z in h)) for h in low]; courses(F, 0, L, .96, H1, [(x0-.26, x1+.26, z0-.22, z1+.36) for x0, x1, z0, z1 in b])
        u = [(min(a for a, _ in h), max(a for a, _ in h)) for h in up]
        if L > 2.5:
            F.box(G, 0, L, H1, H1+.30, 0, .13); F.box(G, 0, L, 6.10, 6.42, 0, .11); [F.box(G, x, y, 9.95, 10.25, 0, .05) for x, y in [(0, L)]]
            if qu[0]: quoins(F, 0, 1, H1+.42, H2)
            if qu[1]: quoins(F, L, -1, H1+.42, H2)
        return F, L
    n = len(P)
    for s in (0, 1):      # 남쪽과 북쪽은 거울처럼 같다
        def M(i, j):      # half의 i에서 j로 가는 벽을 그 쪽의 도는 방향으로
            return (P[i], P[j]) if s == 0 else (P[n-1-j], P[n-1-i])
        rv = lambda L, c: c if s == 0 else L-c
        # 끝채의 옆벽: 창 두 겹 네 줄
        p, q = M(0, 1); L = XW-XB; cs = [3.0, 7.9, 12.8, 17.6]; low = [hole(rv(L, c), 1.0, 1.5, 2.3, 2) for c in cs if c > 12]; up = [hole(rv(L, c), .85, 7.1, 2.45, 2) for c in cs]; F, _ = face(p, q, low, up); [window(F, rv(L, c), 7.1, .85, 2.45, 2) for c in cs]; [window(F, rv(L, c), 1.5, 1.0, 2.3, 2, hood=1) for c in cs if c > 12]
        # 끝채의 앞벽
        p, q = M(1, 2); L = UE-UW; F, _ = face(p, q, [hole(L/2, 1.0, 1.35, 2.35, 2)], [hole(L/2, 1.0, 6.95, 2.7, 2, .42)]); window(F, L/2, 1.35, 1.0, 2.35, 2, hood=1); window(F, L/2, 6.95, 1.0, 2.7, 2, gap=.42)
        # 앞날개로 꺾이는 벽
        p, q = M(2, 3); L = XW-XM; F, _ = face(p, q, [], [hole(L/2, .85, 7.1, 2.45, 1)]); window(F, L/2, 7.1, .85, 2.45)
        # 앞날개: 둥근 머리의 창과 문 셋, 위에는 겹창 셋
        p, q = M(3, 4); L = UW-13.1; cs = [2.2, 6.25, 10.3]; low = [arch(c, 1.9, 1.0 if i != 1 else 1.3, 3.75, 10, .62) for i, c in enumerate(cs)]; F, _ = face(p, q, low, [hole(c, .85, 7.1, 2.45, 2) for c in cs], qu=(0, 0))
        for i, c in enumerate(cs):
            window(F, c, 7.1, .85, 2.45, 2); z = 1.0 if i != 1 else 1.3; zs = 3.75; glass(F, arch(c, 1.9, z, zs, 10, .62), -.27); F.band(G, ring(c, zs, 1.32, n=10, k=.7), ring(c, zs, .95, n=10, k=.62), 0, .10); F.box(G, c-.14, c+.14, zs+.55, zs+.98, 0, .18); F.box('Green', c-.95, c+.95, 2.95, 3.07, -.27, -.18)
            [F.bar('Green', (c, 3.07), (c+.95*cos(a), 3.75+.59*sin(a)), .05, -.27, -.2) for a in (pi*.5, pi*.22, pi*.78)]
            if i == 1: [F.box('Green', x-.04, x+.04, z, 2.95, -.27, -.18) for x in (c-.9, c-.3, c+.3, c+.9)]
            else: leaf(F, c-.94, c-.01, .3, 2.95, -.18, 'Green'); leaf(F, c+.01, c+.94, .3, 2.95, -.18, 'Green'); F.box(G, c-1.2, c+1.2, 0, .30, 0, .75); F.box(G, c-1.35, c+1.35, 0, .15, 0, 1.1)
        canopy(g, F, .5, L-.5, 3.28, 1.75, 5)
        # 둥글게 꺾이는 모서리
        for i in range(4, 7): p, q = M(i, i+1); face(p, q, [], [])
        # 정면 채의 옆벽
        p, q = M(7, 8); L = XC-84.6; cs = [2.5, 6.6]; F, _ = face(p, q, [hole(rv(L, c), .95, 1.45, 2.3, 2) for c in cs], [hole(rv(L, c), .85, 7.1, 2.45, 1+(c > 5)) for c in cs], qu=(s == 1, s == 0))
        for c in cs: window(F, rv(L, c), 7.1, .85, 2.45, 1+(c > 5)); window(F, rv(L, c), 1.45, .95, 2.3, 2, hood=1)
        for x, y in ((XM+.13, 13.4), (XM+.13, 25.3), (84.8, UC+.13), (XB+10.6, UE+.13)):      # 빗물 홈통
            q = (x, Y0+(-1, 1)[s]*y); part(g, 'Iron').beam((*q, .1), (*q, 10.7), .13, sides=6, caps=False); part(g, 'Iron').box((*q, 10.7), (.30, .30, .34)); [part(g, 'Iron').box((*q, z), (.2, .2, .07)) for z in (2.6, 5.2, 8.)]
    # 뒷벽
    F = X((XB, Y0+UE), (XB, Y0-UE)); L = 2*UE; cs = np.linspace(3, L-3, 15); up = [hole(c, .85, 7.1, 2.45, 2) for c in cs]; F.sheet(G, rect(0, L, -4.8, H1)); F.sheet(B, rect(0, L, H1, H2), up); [F.reveal(G, h, 0, -.3) for h in up]; [window(F, c, 7.1, .85, 2.45, 2) for c in cs]; F.box(G, 0, L, H1, H1+.3, 0, .13); F.box(G, 0, L, 6.1, 6.42, 0, .11); courses(F, 0, L, .3, H1)
    front(g)
    # 처마. 정면의 큰 아치가 있는 곳은 비운다
    F = Face(g, (XC, Y0-UC), pi/2); a = 6.75; i = len(half)-1; left = P[:i+1]+[(XC, Y0-a)]; right = [(XC, Y0+a)]+P[i+1:]; [cornice(g, q, H2) for q in (left, right)]; cornice(g, [(XB, Y0+UE), (XB, Y0-UE)], H2)
    # 처마 위의 낮은 난간벽
    for q in (left, right): part(g, G).sweep(q, [(.02, 12.05), (.02, 12.72), (.12, 12.76), (.12, 12.94), (-.42, 12.94), (-.42, 12.05)])
def canopy(g, F, a0, a1, z, w, n):
    """쇠와 유리로 된 처마: 까치발과 고리 장식"""
    m = 'Iron'; F.box(m, a0, a1, z+.02, z+.14, w-.06, w); F.box(m, a0, a1, z+.34, z+.42, 0, .08); s = F.pt('Awning'); A = [F.P(a0, z+.36, .05), F.P(a1, z+.36, .05), F.P(a1, z+.13, w), F.P(a0, z+.13, w)]; s.add(A, [[3, 2, 1, 0]]); s.add(A, [[0, 1, 2, 3]])
    for a in np.linspace(a0+.06, a1-.06, n):
        F.pt(m).beam(F.P(a, z+.34, 0), F.P(a, z+.08, w), .06, .09); F.pt(m).beam(F.P(a, z-.55, .04), F.P(a, z+.10, w*.62), .05, .07); F.box(m, a-.04, a+.04, z-.75, z+.4, 0, .07); q = [F.P(a, z-.30+.15*sin(t), .20+.15*cos(t)) for t in np.linspace(0, 2*pi, 9)]; F.pt(m).line(q, .025)
    for a in np.linspace(a0+.3, a1-.3, max(3, int((a1-a0)/.55))): F.pt(m).beam(F.P(a, z+.355, .05), F.P(a, z+.125, w), .022, .03, caps=False)
def front(g):
    """정면: 아치문 셋, 큰 반달 창과 시계, 둥근 처마"""
    F = Face(g, (XC, Y0-UC), pi/2); L = 2*UC; c = UC; D = [c-3.75, c, c+3.75]; side = [c-8.95, c+8.95]; doors = [arch(d, 2.9, .02, 4.0, 14) for d in D]; lo = [hole(a, 1.1, 1.45, 2.3) for a in side]
    F.sheet(G, rect(0, L, 0, 6.42), doors+lo); [F.reveal(G, h, 0, -.55) for h in doors]; [F.reveal(G, h, 0, -.3) for h in lo]; courses(F, 0, c-6.6, .96, 4.36, [(side[0]-.8, side[0]+.8, 1.2, 4.2)]); courses(F, c+6.6, L, .96, 4.36, [(side[1]-.8, side[1]+.8, 1.2, 4.2)])
    big = [(c-AR, 7.35)]+[(c+AR, 7.35)]+ring(c, AZ, AR, n=32); hu = [hole(a, 1.1, 7.1, 2.45) for a in side]; mid = rect(c-6.75, c+6.75, 6.42, AZ); F.sheet(B, rect(0, c-6.75, 6.42, 11), hu[:1]); F.sheet(B, rect(c+6.75, L, 6.42, 11), hu[1:]); [F.reveal(G, h, 0, -.3) for h in hu]
    F.sheet(G, [(c-6.75, 6.42), (c+6.75, 6.42), (c+6.75, AZ)]+ring(c, AZ, 6.75, n=32), [big], .0); F.reveal(G, big, .22, -.75)
    for i, a in enumerate(side): window(F, a, 1.45, 1.1, 2.3, hood=1); window(F, a, 7.1, 1.1, 2.45); quoins(F, 0 if i == 0 else L, 1 if i == 0 else -1, 4.8, 11); quoins(F, c+(-1, 1)[i]*6.75, (-1, 1)[i], 6.8, 11, (1.0, .6))
    F.box(G, 0, L, 6.10, 6.42, 0, .16); F.box(G, 0, c-6.6, 4.36, 4.66, 0, .13); F.box(G, c+6.6, L, 4.36, 4.66, 0, .13)
    # 문 사이의 돌기둥과 아치돌
    for a in (c-5.62, c-1.875, c+1.875, c+5.62): F.box(G, a-.40, a+.40, 0, 4.02, 0, .22); F.box(G, a-.46, a+.46, 0, .5, 0, .30); F.box(G, a-.48, a+.48, 3.86, 4.10, 0, .32)
    for d in D:
        n = 11; [F.band(G, ring(d, 4.0, 1.98, pi*i/n+.012, pi*(i+1)/n-.012, 2), ring(d, 4.0, 1.46, pi*i/n+.012, pi*(i+1)/n-.012, 2), 0, .10+.07*(i == n//2)) for i in range(n)]
        glass(F, arch(d, 2.9, 3.0, 4.0, 14), -.42, 'PaneWarm'); radial(F, d, 4.0, 1.42, n=8, d=-.36); F.box('Dark', d-1.45, d+1.45, 2.94, 3.14, -.5, -.28); F.box('Dark', d-1.45, d+1.45, 3.94, 4.04, -.45, -.3); [F.box('Dark', a-.035, a+.035, 3.1, 4.0, -.45, -.33) for a in np.linspace(d-1.4, d+1.4, 6)]
        [F.box('Dark', a-.06, a+.06, 0, 3.0, -.5, -.3) for a in (d-1.40, d+1.40)]
        if d != c: [leaf(F, a, a+.66, .03, 2.94, -.36) for a in np.linspace(d-1.34, d+.68, 4)]
        else:      # 가운데 문은 열려 있다. 문짝은 안쪽으로 젖혔다
            for q, e in ((d-1.36, 1), (d+1.36, -1)): E_ = Face(g, F.P(q, 0, -.5)[:2], pi/2+e*1.45 if e > 0 else pi/2+pi-1.45); leaf(E_, 0, 1.3, .03, 2.94, 0)
    canopy(g, F, c-6.1, c+6.1, 6.0, 3.1, 4)
    for a in (c-3.75, c, c+3.75): F.pt('Iron').beam(F.P(a, 6.1, 2.2), F.P(a, 5.72, 2.2), .03); F.pt('Lamp', True).ball(F.P(a, 5.55, 2.2), .19)
    # 반달 창: 초록 난간판, 가운데 돌기둥 둘과 시계집, 철살
    glass(F, big, -.62, 'PaneArch'); F.box('Green', c-AR, c+AR, 7.35, 7.47, -.6, -.3); F.box('Green', c-AR, c+AR, 8.30, 8.46, -.6, -.28)
    for a in np.linspace(c-AR+.3, c+AR-.3, 15): F.box('Green', a-.03, a+.03, 7.45, 8.32, -.55, -.42); q = [(a+.17*cos(t)+.17, 7.88+.24*sin(t)) for t in np.linspace(0, 2*pi, 9)]; a < c+AR-.5 and [F.bar('Green', u, v, .03, -.53, -.45) for u, v in zip(q, q[1:])]
    for a in (c-1.62, c+1.62): F.box(G, a-.30, a+.30, 8.46, 13.05, -.6, -.08)
    F.box(G, c-1.95, c+1.95, 11.55, 11.80, -.6, -.02)
    for i in range(1, 16):
        t = pi*i/16; x, z = AR*cos(t), AR*sin(t)
        if abs(x) > 1.95: F.bar('Iron', (c+(1.95 if x > 0 else -1.95), AZ+max(.1, z*1.95/abs(x)) if z*1.95/abs(x) < 4.6 else AZ+4.2), (c+x, AZ+z), .045, -.58, -.50)
    for r in (2.9, 3.7, 4.45): [F.band('Iron', ring(c, AZ, r, a0, a1, 10), ring(c, AZ, r-.045, a0, a1, 10), -.58, -.50) for a0, a1 in ((.03, math.acos(1.95/r)), (pi-math.acos(1.95/r), pi-.03))]
    for z in (9.4, 10.3, 11.2, 12.4): F.box('Iron', c-1.32, c+1.32, z-.02, z+.02, -.58, -.50)
    for a in (-.88, -.44, 0, .44, .88): F.box('Iron', c+a-.02, c+a+.02, 8.46, 13.2, -.58, -.50)
    # 시계집과 지름 1.6m 시계
    F.box(G, c-1.45, c+1.45, 7.55, 8.05, -.4, .42); F.box(G, c-1.20, c+1.20, 8.05, 9.95, -.45, .26); F.box(G, c-1.42, c+1.42, 9.95, 10.16, -.45, .46); F.plate(G, [(c-1.42, 10.16), (c+1.42, 10.16), (c+.5, 10.72), (c, 10.86), (c-.5, 10.72)], -.4, .40); [F.box(G, *sorted((c+e*1.2, c+e*1.52)), 7.9, 9.0, -.4, .20) for e in (-1, 1)]
    clock(g, F, c, 9.02, .27, .80)
    # 아치돌, 둥근 처마
    n = 23; [F.band(G, ring(c, AZ, 6.72, pi*i/n+.006, pi*(i+1)/n-.006, 2), ring(c, AZ, AR+.02, pi*i/n+.006, pi*(i+1)/n-.006, 2), 0, .14+.12*(i == n//2)) for i in range(n)]
    A = [(6.75, .02), (6.90, .20), (7.02, .26), (7.48, .28), (7.52, .80), (7.70, .84), (7.95, .90)]; t0 = .03
    for (r0, d0), (r1, d1) in zip(A, A[1:]): q = ring(c, AZ, r0, t0, pi-t0, 40); p = ring(c, AZ, r1, t0, pi-t0, 40); F.pt(G).add([F.P(a, z, d0) for a, z in q]+[F.P(a, z, d1) for a, z in p], [[i, i+1, i+42, i+41][::-1] for i in range(40)])
    q, p = ring(c, AZ, 7.95, t0, pi-t0, 40), ring(c, AZ, 6.75, t0, pi-t0, 40); F.pt(G).add([F.P(a, z, .90) for a, z in q]+[F.P(a, z, .94) for a, z in ring(c, AZ, 8.12, t0, pi-t0, 40)], [[i, i+1, i+42, i+41][::-1] for i in range(40)])
    F.pt(G).add([F.P(a, z, .94) for a, z in ring(c, AZ, 8.12, t0, pi-t0, 40)]+[F.P(a, z, -.6) for a, z in ring(c, AZ, 8.12, t0, pi-t0, 40)], [[i, i+1, i+42, i+41][::-1] for i in range(40)])
    for t in np.linspace(.16, pi-.16, 25):      # 둥근 처마 밑의 까치발
        d = .12/7.2; F.band(G, ring(c, AZ, 7.53, t-d, t+d, 1), ring(c, AZ, 7.10, t-d, t+d, 1), .1, .62)
    F.sheet(G, ring(c, AZ, 8.1, t0, pi-t0, 40)+[(c-6.75, AZ), (c+6.75, AZ)], [ring(c, AZ, 6.7, .01, pi-.01, 40)], -.5, True)
    # 아치 뒤의 둥근 지붕
    N = 24; a0 = math.asin((12.0-AZ)/8.1); T = [a0+(pi-2*a0)*i/N for i in range(N+1)]; part(g, 'Slate', True).grid([[(x, Y0+8.1*cos(t), AZ+8.1*sin(t)) for t in T] for x in (XC-.6, 88.2)], [[(x/2.4, t*8.1/2.4) for t in T] for x in (0, 5.4)])
def clock(g, F, a, z, d, r):
    """시계: 놋쇠 테, 흰 판, 로마 숫자 자리의 눈금. 바늘은 화면에서 돌리려고 따로 둔다"""
    q = lambda k, e: [F.P(a+k*cos(t), z+k*sin(t), e) for t in np.linspace(0, 2*pi, 49)[:-1]]; f = [[i, (i+1) % 48, (i+1) % 48+48, i+48] for i in range(48)]; m = F.pt('Iron')
    m.add(q(r*1.12, d)+q(r*1.10, d+.10), f); m.add(q(r*1.10, d+.10)+q(r*.99, d+.10), f); m.add(q(r*.99, d+.10)+q(r*.99, d+.03), f); F.pt('Dial').add(q(r, d+.035), [list(range(48))])
    for i in range(12): t = pi/2-i*pi/6; F.bar('Ink', (a+r*.72*cos(t), z+r*.72*sin(t)), (a+r*.90*cos(t), z+r*.90*sin(t)), r*(.085 if i % 3 == 0 else .045), d+.035, d+.045)
    for i in range(60): t = i*pi/30; F.bar('Ink', (a+r*.93*cos(t), z+r*.93*sin(t)), (a+r*.97*cos(t), z+r*.97*sin(t)), r*.012, d+.035, d+.044)
    HANDS.append([[round(float(v), 3) for v in F.P(a, z, d+.06)], round(F.a-pi/2, 4), r])
HANDS = []
def roofs(g):
    S = 'Slate'
    for s in (-1, 1):
        # 앞날개의 지붕: 앞뒤로 비탈진 슬레이트. 눈썹 모양 지붕창 셋
        Y = lambda u: Y0+s*u; r = 74.4; zr, ze = 15.9, 12.35; q = lambda P: part(g, S).add(P, [[0, 1, 2, 3]] if s > 0 else [[3, 2, 1, 0]])
        q([(XM-.3, Y(8), ze), (XM-.3, Y(31.2), ze), (r+3.2, Y(31.2), zr-.35), (r+3.2, Y(8), zr-.35)]); q([(r+3.2, Y(8), zr-.35), (r+3.2, Y(31.2), zr-.35), (r-3.2, Y(31.2), zr-.35), (r-3.2, Y(8), zr-.35)]); q([(r-3.2, Y(8), zr-.35), (r-3.2, Y(31.2), zr-.35), (XB+.3, Y(31.2), ze), (XB+.3, Y(8), ze)]); part(g, 'Lead').box((r+3.2, Y(19.6), zr-.32), (.3, 23.2, .14))
        for u in (15.3, 19.35, 23.4):      # 지붕창
            F = Face(g, (XM-1.1, Y(u)-1.3 if s > 0 else Y(u)-1.3), pi/2); e = [(1.3+1.25*cos(t), 13.0+.78*sin(t)) for t in np.linspace(0, pi, 11)]; F.sheet('Pane', e, d=.0); [F.bar('Green', (1.3, 13.0), (1.3+1.2*cos(t), 13+.74*sin(t)), .05, 0, .05) for t in (pi*.25, pi*.5, pi*.75)]; o = [(1.3+1.45*cos(t), 12.98+.96*sin(t)) for t in np.linspace(0, pi, 11)]; F.band('Lead', o, e, -.02, .12); part(g, 'Lead', True).add([F.P(a, z, .12) for a, z in o]+[F.P(a, z, -2.6) for a, z in o], [[i, i+1, i+12, i+11][::-1] for i in range(10)])
        # 끝채의 지붕: 앞뒤로 뻗은 용마루
        c, w = Y(31.2), 5.35; zt = 16.2
        for e in (-1, 1): P = [(XW-.5, c+e*w, 12.35), (XB+.3, c+e*w, 12.35), (XB+3.6, c, zt), (XW-.5, c, zt)]; part(g, S).add(P, [[0, 1, 2, 3]] if e > 0 else [[3, 2, 1, 0]])
        part(g, S).add([(XB+.3, c+w, 12.35), (XB+.3, c-w, 12.35), (XB+3.6, c, zt)], [[0, 1, 2]]); part(g, 'Lead').beam((XW-.5, c, zt), (XB+3.6, c, zt), .26, .16)
        # 끝채의 박공: 소용돌이 어깨와 완만한 꼭대기, 반달 창
        F = Face(g, (XW, c-5.6), pi/2); q = 5.6; R = [(5.5, 12.0), (5.5, 12.95), (4.6, 13.05), (4.15, 13.5), (3.95, 14.3), (3.4, 14.75), (2.75, 14.85), (2.6, 16.3), (2.2, 16.45), (1.2, 16.95), (0, 17.12)]; loop = [(q+a, z) for a, z in R]+[(q-a, z) for a, z in R[::-1][1:]]; loop = loop; w3 = arch(q, 3.3, 12.75, 13.35, 14); F.plate(G, loop, -.7, .06, [w3]); F.sheet(G, loop, [], -.7, True); glass(F, w3, -.3)
        for a in (q-.62, q+.62): F.box(G, a-.13, a+.13, 12.75, 14.85, -.3, .02)
        F.box('Green', q-1.6, q+1.6, 13.55, 13.66, -.3, -.2); F.band(G, ring(q, 13.35, 2.02, n=14), ring(q, 13.35, 1.66, n=14), .06, .20); F.box(G, q-.18, q+.18, 14.9, 15.7, .06, .30)
        O_ = [(q+a, z) for a, z in [(2.9, 16.25), (2.4, 16.55), (1.25, 17.1), (0, 17.30), (-1.25, 17.1), (-2.4, 16.55), (-2.9, 16.25)]]; I_ = [(q+a, z) for a, z in [(2.6, 16.02), (2.2, 16.3), (1.2, 16.8), (0, 16.98), (-1.2, 16.8), (-2.2, 16.3), (-2.6, 16.02)]]; F.band(G, O_, I_, -.8, .34)
        for e in (-1, 1):
            for z, a, r0 in ((13.55, 4.75, .52), (14.35, 3.55, .34)): t = np.linspace(0, 2*pi, 15); V = [F.P(q+e*a+r0*cos(x), z+r0*sin(x), .22) for x in t[:-1]]; F.pt(G).add(V+[F.P(q+e*a+r0*cos(x), z+r0*sin(x), .0) for x in t[:-1]], [list(range(14))]+[[i, (i+1) % 14, (i+1) % 14+14, i+14][::-1] for i in range(14)]); F.pt(G).add([F.P(q+e*a+r0*.45*cos(x), z+r0*.45*sin(x), .30) for x in t[:-1]], [list(range(14))])
            F.box(G, *sorted((q+e*4.95, q+e*5.75)), 12.94, 13.25, -.75, .12)
    # 둥근 지붕과 옆 난간벽 사이의 평평한 지붕
    for s in (-1, 1): part(g, 'Lead').span(84.5, XC-.4, *sorted((Y0+s*7.4, Y0+s*UC)), 11.94, 12.04)
    # 정면 모서리의 작은 탑 둘
    for s in (-1, 1): turret(g, (91.9, Y0+s*9.35))
def turret(g, c):
    m = part(g, G); m.box((c[0], c[1], 13.05), (3.1, 3.1, 2.1)); path = lambda h: [(c[0]-h, c[1]-h), (c[0]-h, c[1]+h), (c[0]+h, c[1]+h), (c[0]+h, c[1]-h)][::-1]; m.sweep(path(1.55), [(0, 13.95), (.14, 14.02), (.24, 14.18), (.24, 14.30), (0, 14.42)], True); m.box((c[0], c[1], 14.35), (3.1, 3.1, .3))
    V = []; Q = [(1.30, 14.4), (1.12, 15.0), (1.0, 15.3), (.92, 17.5), (1.04, 17.62)]
    for h, z in Q: V += [(c[0]+x*h, c[1]+y*h, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m.add(V, [[k*4+i, k*4+(i+1) % 4, k*4+4+(i+1) % 4, k*4+4+i] for k in range(4) for i in range(4)]); m.sweep(path(1.0), [(0, 17.55), (.12, 17.6), (.30, 17.78), (.30, 17.9), (0, 17.96)], True)
    for a in range(4):      # 둥근 창과 귀퉁이 벽기둥
        F = Face(g, (c[0]+sin(a*pi/2)*.965-cos(a*pi/2)*1., c[1]-cos(a*pi/2)*.965-sin(a*pi/2)*1.), a*pi/2); e = [(1+.40*cos(t), 16.45+.60*sin(t)) for t in np.linspace(0, 2*pi, 17)[:-1]]; F.sheet('PaneWarm', e, d=.03); o = [(1+.56*cos(t), 16.45+.78*sin(t)) for t in np.linspace(0, 2*pi, 17)]; i = [(1+.40*cos(t), 16.45+.60*sin(t)) for t in np.linspace(0, 2*pi, 17)]; F.band(G, o[::1], i, 0, .13); [F.bar('Green', (1+x, 16.45-.55*(1-abs(x)*1.4)), (1+x+.22, 16.45+.5*(1-abs(x)*1.4)), .03, .03, .06) for x in (-.25, -.05, .12)]; F.box(G, .06, .34, 15.3, 17.5, -.02, .12); F.box(G, 1.66, 1.94, 15.3, 17.5, -.02, .12); F.box(G, .7, 1.3, 17.05, 17.32, 0, .2)
        H = Face(g, (c[0]+sin(a*pi/2)*1.55-cos(a*pi/2)*1.55, c[1]-cos(a*pi/2)*1.55-sin(a*pi/2)*1.55), a*pi/2); H.sheet('Pane', ring(1.55, 12.95, .62, n=10), d=.01); H.band(G, ring(1.55, 12.95, .85, n=10), ring(1.55, 12.95, .62, n=10), 0, .12); H.box(G, 1.4, 1.7, 13.5, 13.9, 0, .2)
    k = part(g, C, True); k.lathe([(1.42, 17.95), (1.40, 18.05), (1.05, 18.28), (.92, 18.7), (.70, 19.15), (.30, 19.42), (.12, 19.5), (.10, 19.75), (.17, 19.85), (.06, 19.98), (.02, 20.7)], 8, (c[0], c[1], 0), a0=pi/8)
def dome(g):
    """돔: 네 면의 반달 창, 귀퉁이 탑, 구리 지붕, 꼭대기 등"""
    X, h = 81.5, 6.3; m = part(g, G); c = (X, Y0); R, zs = 4.35, 17.9
    for a in range(4):
        u = a*pi/2; F = Face(g, (X+sin(u)*h-cos(u)*h, Y0-cos(u)*h-sin(u)*h), u); L = 2*h; q = h; F.sheet(B, rect(0, L, 12, 17.1)); [F.box(G, 0, L, z, z+.42, 0, .05) for z in (12.9, 13.8, 14.7, 15.6)]; F.box(G, 0, L, 16.5, 17.1, 0, .16); F.box(G, 0, L, 17.1, 17.4, -.5, .34)
        w = [(q-R+.5, 17.4), (q+R-.5, 17.4)]+ring(q, zs, R-.5, n=28); F.sheet(G, [(q-R-.35, 17.4), (q+R+.35, 17.4)]+ring(q, zs, R+.35, n=28), [w], .06); F.reveal(G, w, .06, -.4); F.sheet('PaneDome', w, d=-.36); F.box(G, 0, L, 17.4, 17.55, -.5, .1)
        F.band(G, ring(q, zs, R+.62, n=28), ring(q, zs, R+.02, n=28), .06, .46); F.band(G, ring(q, zs, R+.78, n=28), ring(q, zs, R+.40, n=28), .46, .62)
        for t in np.linspace(0, pi, 13)[1:-1]: F.bar('Iron', (q+1.1*cos(t), zs+1.1*sin(t)), (q+(R-.5)*cos(t), zs+(R-.5)*sin(t)), .05, -.34, -.27)
        for r in (1.1, 2.0, 2.85): F.band('Iron', ring(q, zs, r, n=20), ring(q, zs, r-.05, n=20), -.34, -.27)
        N = 28; T = [pi*i/N for i in range(N+1)]; part(g, C, True).grid([[F.P(q+(R+.78)*cos(t), zs+(R+.78)*sin(t), d) for t in T] for d in (.60, -4.6)])      # 반달 창 위의 둥근 덮개
        # 귀퉁이 탑
        p = (X+(h-.75)*(1 if a in (0, 1) else -1), Y0+(h-.75)*(1 if a in (1, 2) else -1)); m.box((*p, 18.35), (1.9, 1.9, 2.5)); s = [(p[0]-.95, p[1]-.95), (p[0]+.95, p[1]-.95), (p[0]+.95, p[1]+.95), (p[0]-.95, p[1]+.95)]; m.sweep(s, [(0, 19.4), (.10, 19.45), (.26, 19.62), (.26, 19.78), (0, 19.86)], True); m.lathe([(.95, 19.8), (.80, 20.1), (.42, 20.35), (.30, 20.55), (.44, 20.75), (.46, 20.95), (.28, 21.2), (0, 21.26)], 12, (*p, 0)); [m.box((p[0], p[1], z), (2.02, 2.02, .3)) for z in (17.6, 18.3, 19.0)]
    prof = [(6.32, 18.9), (6.32, 19.1), (6.12, 19.2), (6.05, 20.0), (5.72, 21.3), (5.12, 22.6), (4.25, 23.75), (3.15, 24.65), (2.0, 25.2), (1.62, 25.32), (1.55, 25.5), (1.72, 25.58), (1.72, 25.72), (1.30, 25.78)]; k = part(g, C, True); k.lathe(prof, 48, (*c, 0))
    for i in range(24): a = i*pi/12; part(g, C).line([(X+(r+.03)*cos(a), Y0+(r+.03)*sin(a), z) for r, z in prof[2:9]], .09, .09)
    k.lathe([(1.02, 25.7), (1.02, 27.2)], 16, (*c, 0)); [part(g, C).beam((X+1.22*cos(a), Y0+1.22*sin(a), 25.75), (X+1.22*cos(a), Y0+1.22*sin(a), 27.15), .17, sides=6) for a in np.arange(8)*pi/4]; k.lathe([(1.62, 27.1), (1.66, 27.28), (1.40, 27.4), (1.18, 27.8), (.72, 28.25), (.34, 28.45), (.18, 28.55), (.20, 28.75), (.32, 28.9), (.20, 29.08), (.05, 29.2), (.025, 30.6), (0, 30.62)], 24, (*c, 0))
    for k in (-1, 1): part(g, 'Slate').span(X-7.6, X+7.2, *sorted((Y0+k*6.75, Y0+k*8.6)), 12.0, 12.9); part(g, 'Lead').span(X+7.2, XC-.6, *sorted((Y0+k*7.9, Y0+k*10.8)), 11.9, 12.2)
    part(g, 'Lead').span(XB+.2, X-6.75, Y0-8.6, Y0+8.6, 12.0, 12.85)
def wings(g):
    """남쪽과 북쪽의 낮은 곁채: 매점과 옛 화물 창구, 뒤쪽 승강장으로 나가는 길"""
    for s in (0, 1):
        x1, y0, y1 = (81., 74., Y0-UE) if s == 0 else (80.2, Y0+UE, 212.2); P = [(XB, y0), (x1, y0), (x1, y1), (XB, y1)]; L = y1-y0; h = 5.7; F = Face(g, (x1, y0), pi/2)
        gate = 15.2 if s else 13.0; n = 7 if s else 4; cs = [c for c in np.linspace(3., L-3., n) if abs(c-gate) > 4.0]; H = [arch(c, 1.9, 1.0, 3.5, 10, .45) for c in cs]+[rect(gate-3.1, gate+3.1, 0, 3.9)]
        F.sheet(G, rect(0, L, 0, h), H); [F.reveal(G, q, 0, -.3 if i < len(cs) else -13.6) for i, q in enumerate(H)]
        for i, c in enumerate(cs):
            glass(F, H[i], -.26); [F.box('Green', a-.04, a+.04, 1.0, 3.9, -.26, -.18) for a in (c-.9, c, c+.9)]; [F.box('Green', c-.95, c+.95, z-.035, z+.035, -.26, -.19) for z in (1.05, 1.9, 2.8, 3.5)]; F.band(G, ring(c, 3.5, 1.25, n=10, k=.55), ring(c, 3.5, .95, n=10, k=.45), 0, .10); F.box(G, c-.14, c+.14, 3.85, 4.3, 0, .18); F.box(G, c-1.2, c+1.2, .8, 1.0, 0, .16)
        lim = [0, *sorted([v for c in cs for v in (c-1.35, c+1.35)]+[gate-3.5, gate+3.5]), L]; [F.box(B, a, b, 2.3, 4.7, 0, .035) for a, b in zip(lim[::2], lim[1::2]) if b-a > .3]; F.box(G, 0, L, 4.7, 5.0, 0, .12); courses(F, 0, L, .1, 2.3, [(c-1.3, c+1.3, .7, 4) for c in cs]+[(gate-3.4, gate+3.4, -1, 5)]); [F.box(G, *sorted((a, a+e*.45)), 0, 4.3, 0, .16) for a, e in ((gate-3.1, -1), (gate+3.1, 1))]
        cornice(g, [(x1, y0), (x1, y1)] if s else [(XB, y0), (x1, y0), (x1, y1)], h, .72, dent=False); part(g, G).sweep([(XB, y0), (x1, y0), (x1, y1), (XB, y1)] if s else [(XB, y0), (x1, y0), (x1, y1)], [(0, h+.78), (0, h+1.35), (.08, h+1.38), (.08, h+1.52), (-.3, h+1.52), (-.3, h+.7)]); part(g, 'Lead').prism(P, h+.5, h+.8, False)
        for p, q in (((XB, y0), (x1, y0)), ((x1, y1), (XB, y1))):
            E_ = Face.of(g, p, q)
            if not (s == 0 and p[1] == y1) and not (s == 1 and p[1] == y0): E_.sheet(B, rect(0, x1-XB, 0, h)); E_.box(G, 0, x1-XB, 0, .9, 0, .08); quoins(E_, 0, 1, .9, h); quoins(E_, x1-XB, -1, .9, h); [window(E_, c, 1.6, .95, 2.4, 2) for c in (3.6, 9.4)]
        E_ = Face(g, (XB, y1), -pi/2); gb = L-gate; E_.sheet(G, rect(0, L, -4.8, h), [rect(gb-3.1, gb+3.1, 0, 3.9)]); E_.box(G, 0, L, 4.7, 5.0, 0, .12)
        canopy(g, F, gate+4 if s else 1., L-1.2 if s else gate+3.6, 4.15, 2.3, 8 if s else 6); part(g, 'OldFloor').span(XB, x1, y0+gate-3.1, y0+gate+3.1, -.05, .02); floor([(XB-.1, y0+gate-2.7), (x1+.4, y0+gate-2.7), (x1+.4, y0+gate+2.7), (XB-.1, y0+gate+2.7)], .02); part(g, 'White').span(XB+.3, x1-.3, y0+gate-3.05, y0+gate+3.05, 3.86, 3.9); [part(g, 'Tube').span(x-.6, x+.6, y0+gate-.08, y0+gate+.08, 3.80, 3.86) for x in np.arange(XB+1.6, x1, 2.6)]
        block([(XB, y0), (x1, y0), (x1, y0+gate-3.1), (XB, y0+gate-3.1)], -5, 6.5); block([(XB, y0+gate+3.1), (x1, y0+gate+3.1), (x1, y1), (XB, y1)], -5, 6.5)
def hall():
    """중앙홀. 바닥은 0.03m. 열두 기둥이 네모로 서고 가운데가 돔 밑까지 트였다"""
    g = 'OldIn'; I = 'GraniteIn'; X, z0 = 81.5, .03; xw, xe, yh, q = 71.6, 93.05, 10.4, 6.6; top = 14.3; m = part(g, I)
    # 바닥: 검은 띠와 별 모양 무늬
    fl = part(g, 'OldFloor'); fl.add([(xw, Y0-yh, z0), (xe, Y0-yh, z0), (xe, Y0+yh, z0), (xw, Y0+yh, z0)], [[0, 1, 2, 3]]); K = lambda n: part(g, 'Inlay'+n)
    def tile(n, P, dz): T = tris(P); K(n).add([(X+a, Y0+b, z0+dz) for a, b in P], T)
    def frame(n, r0, r1, dz, X0=0.): [tile(n, P, dz) for P in ([(-r1, -r1), (r1, -r1), (r1, -r0), (-r1, -r0)], [(-r1, r0), (r1, r0), (r1, r1), (-r1, r1)], [(-r1, -r0), (-r0, -r0), (-r0, r0), (-r1, r0)], [(r0, -r0), (r1, -r0), (r1, r0), (r0, r0)])]
    frame('Red', 5.35, 5.6, .004); frame('Black', 5.15, 5.25, .004); frame('Black', 3.75, 3.85, .004); circ = lambda r, n=48, a0=0.: [(r*cos(a0+2*pi*i/n), r*sin(a0+2*pi*i/n)) for i in range(n)]
    tile('Black', circ(3.35), .004); tile('Pale', circ(3.2), .007); star = lambda n, a, b, t=0.: [(r*cos(t+pi*i/n), r*sin(t+pi*i/n)) for i in range(2*n) for r in ((a if i % 2 == 0 else b),)]
    tile('Red', star(16, 3.05, 1.9), .010); tile('Pale', circ(1.95), .013); tile('Black', star(8, 1.85, .95, pi/8), .016); tile('Red', star(8, 1.35, .7), .019); tile('Pale', circ(.5, 24), .022)
    for a in (-1, 1):
        for b in (-1, 1): tile('Red', [(a*4.5+r*cos(t), b*4.5+r*sin(t)) for t, r in [(pi/4*i, .42 if i % 2 == 0 else .2) for i in range(8)]], .004)
        for k in np.arange(-9, 9.1, 1.8): tile('Black', [(a*8.4+x*.5+k*0, k+y*.5) for x, y in ((-.36, 0), (0, -.36), (.36, 0), (0, .36))], .004)
    # 바깥 벽: 아치문과 아치 창
    def inner(p, q_, doors, lit, open_=()):
        F = Face.of(g, p, q_); L = hypot(q_[0]-p[0], q_[1]-p[1]); H = [arch(c, 2.1, 0, 2.75, 12) for c in doors]; F.sheet(I, rect(0, L, 0, 6.7), H)
        for c, h in zip(doors, H):
            F.reveal(I, h, 0, -.45); n = 9; [F.band(I, ring(c, 2.75, 1.55, pi*i/n+.012, pi*(i+1)/n-.012, 2), ring(c, 2.75, 1.06, pi*i/n+.012, pi*(i+1)/n-.012, 2), 0, .07+.06*(i == n//2)) for i in range(n)]
            F.sheet(lit, arch(c, 2.1, 2.5, 2.75, 12), d=-.17); radial(F, c, 2.75, 1.03, n=8, d=-.13); F.box('Dark', c-1.05, c+1.05, 2.42, 2.60, -.42, -.22); [leaf(F, a, a+1.0, .02, 2.42, -.30) for a in (c-1.02, c+.02)]
        F.box(I, 0, L, 0, .42, 0, .10); F.box(I, 0, L, 5.75, 6.05, 0, .12)
        return F, L
    W1 = inner((xw, Y0-yh), (xw, Y0+yh), [6.0, 10.4, 14.8], 'PaneIn')      # 서쪽(승강장 쪽)
    W2 = inner((xw, Y0+yh), (xe, Y0+yh), [5.5, 9.9, 14.3], 'PaneIn'); W3 = inner((xe, Y0-yh), (xw, Y0-yh), [xe-xw-14.3, xe-xw-9.9, xe-xw-5.5], 'PaneIn')
    # 문 쪽 벽: 바깥 문과 같은 자리에 아치 셋
    F = Face(g, (xe, Y0+yh), -pi/2); c = yh; H = [arch(d, 2.9, 0, 4.0, 14) for d in (c-3.75, c, c+3.75)]; F.sheet(I, rect(0, 2*yh, 0, 6.7), H); [F.band(I, ring(d, 4., 1.9, n=14), ring(d, 4., 1.47, n=14), 0, .08) for d in (c-3.75, c, c+3.75)]; F.box(I, 0, 2*yh, 5.75, 6.05, 0, .12); [F.box(I, a, b, 0, .42, 0, .1) for a, b in ((0, c-5.3), (c+5.3, 2*yh))]
    # 매표 창구: 앞문 양옆
    for a in (2.6, 2*yh-2.6): F.box(I, a-1.5, a+1.5, .9, 1.15, 0, .35); F.box('Dark', a-1.35, a+1.35, 1.15, 2.7, 0, .06); F.box('PaneIn', a-1.2, a+1.2, 1.25, 2.55, .05, .07); [F.box('Brass', a+k-.012, a+k+.012, 1.2, 2.6, .06, .10) for k in np.linspace(-1.2, 1.2, 13)]; F.box(I, a-1.6, a+1.6, 2.7, 2.95, 0, .22)
    # 기둥 열둘과 보
    pos = sorted({(round(X+a, 3), round(Y0+b, 3)) for a in (-q, -2.2, 2.2, q) for b in (-q, q)}|{(round(X+a, 3), round(Y0+b, 3)) for b in (-2.2, 2.2) for a in (-q, q)})
    def col(p):
        s = p('GraniteIn', True); b = p('GraniteIn'); b.box((0, 0, .45), (1.04, 1.04, .84)); b.box((0, 0, .90), (.94, .94, .10)); s.lathe([(.47, .95), (.50, 1.02), (.47, 1.10), (.40, 1.14), (.405, 1.3), (.40, 3.), (.345, 5.62), (.36, 5.64), (.39, 5.70), (.345, 5.74), (.345, 5.86), (.42, 5.93), (.47, 6.02)], 28); b.box((0, 0, 6.08), (.98, .98, .13))
        i = p('Iron'); l = p('Lamp', True); s2 = p('Brass', True); s2.lathe([(.375, 4.52), (.41, 4.56), (.41, 4.68), (.375, 4.72)], 20)
        for a in range(4): u, v = cos(a*pi/2+pi/4), sin(a*pi/2+pi/4); i.beam((u*.38, v*.38, 4.62), (u*.66, v*.66, 4.55), .035, .035, 6); l.ball((u*.70, v*.70, 4.44), .12, 10, 6)
    stamp('HallColumn', col, g, [((x, y, z0-.03), 0, 1) for x, y in pos]); [block([(x-.52, y-.52), (x+.52, y-.52), (x+.52, y+.52), (x-.52, y+.52)], -1, 6) for x, y in pos]
    bw = .46; sq = lambda r: [(X-r, Y0-r), (X+r, Y0-r), (X+r, Y0+r), (X-r, Y0+r)]
    m = part(g, I); m.sweep(sq(q+bw), [(0, 7.3), (0, 6.62), (.05, 6.58), (.05, 6.14)][::-1], True); m.sweep(sq(q-bw)[::-1], [(0, 6.14), (0, 6.42), (.05, 6.46), (.05, 6.80), (.12, 6.86), (.22, 7.0), (.34, 7.10), (.34, 7.28), (.02, 7.34)], True); fr = lambda z, up, r0, r1, M: [M.add([(X+a, Y0+b, z) for a, b in P], [[0, 1, 2, 3]] if up else [[3, 2, 1, 0]]) for P in ([(-r1, -r1), (r1, -r1), (r1, -r0), (-r1, -r0)], [(-r1, r0), (r1, r0), (r1, r1), (-r1, r1)], [(-r1, -r0), (-r0, -r0), (-r0, r0), (-r1, r0)], [(r0, -r0), (r1, -r0), (r1, r0), (r0, r0)])]; fr(6.14, False, q-bw, q+bw, m)
    # 둘레 복도의 천장: 우물반자
    cz = 6.62; cl = part(g, 'White')
    def ceil(x0, x1, y0, y1): cl.add([(x0, y0, cz), (x1, y0, cz), (x1, y1, cz), (x0, y1, cz)], [[3, 2, 1, 0]]); cl.add([(x0, y0, cz+.02), (x1, y0, cz+.02), (x1, y1, cz+.02), (x0, y1, cz+.02)], [[0, 1, 2, 3]]); nx, ny = max(1, round((x1-x0)/2.2)), max(1, round((y1-y0)/2.2)); [cl.span(x-.11, x+.11, y0, y1, cz-.22, cz, skip='t') for x in np.linspace(x0, x1, nx+1)]; [cl.span(x0, x1, y-.11, y+.11, cz-.22, cz, skip='t') for y in np.linspace(y0, y1, ny+1)]
    a = q+bw; ceil(xw, X-a, Y0-yh, Y0+yh); ceil(X+a, xe, Y0-yh, Y0+yh); ceil(X-a, X+a, Y0-yh, Y0-a); ceil(X-a, X+a, Y0+a, Y0+yh)
    for x, y in [(X-a-1.4, Y0+k) for k in (-6.6, 0, 6.6)]+[(X+a+1.6, Y0+k) for k in (-6.6, 0, 6.6)]+[(X+k, Y0+e*8.7) for k in (-2.2, 2.2) for e in (-1, 1)]: part(g, 'Brass', True).lathe([(.02, 6.0), (.16, 6.02), (.18, 6.1), (.03, 6.14), (.025, 6.6)], 12, (x, y, 0)); part(g, 'Lamp', True).lathe([(0, 5.72), (.17, 5.76), (.24, 5.9), (.20, 6.03), (.02, 6.03)], 14, (x, y, 0))
    # 위 벽: 이오니아 벽기둥과 막힌 아치. 앞(동쪽)은 반달 창을 향해 트였다
    r = q-.30
    for i, (p, e) in enumerate((((X-r, Y0-r), (X-r, Y0+r)), ((X-r, Y0+r), (X+r, Y0+r)), ((X+r, Y0-r), (X-r, Y0-r)))):
        F = Face.of(g, p, e); L = 2*r; cs = [L/2-4.35, L/2, L/2+4.35]; H = [arch(c, 1.9, 8.1, 10.9, 14) for c in cs]; F.sheet(I, rect(0, L, 7.2, top), H); [(F.reveal(I, h, 0, -.24), F.sheet(I, h, d=-.24), F.band(I, ring(c, 10.9, 1.12, n=14), ring(c, 10.9, .96, n=14), 0, .06), F.box(I, c-1.12, c-.96, 8.1, 10.9, 0, .06), F.box(I, c+.96, c+1.12, 8.1, 10.9, 0, .06), F.box(I, c-1.2, c+1.2, 7.94, 8.1, 0, .12)) for c, h in zip(cs, H)]
        for a in (L/2-2.18, L/2+2.18, .30, L-.30):
            F.box(I, a-.30, a+.30, 7.34, 7.6, 0, .36); F.box(I, a-.24, a+.24, 7.6, 12.45, 0, .28); F.box(I, a-.34, a+.34, 12.72, 12.86, 0, .40)
            for e2 in (-1, 1): t = np.linspace(0, 2*pi, 13)[:-1]; V = [F.P(a+e2*.25+.13*cos(x), 12.58+.13*sin(x), .37) for x in t]; F.pt(I).add(V+[F.P(a+e2*.25+.13*cos(x), 12.58+.13*sin(x), .02) for x in t], [list(range(12))]+[[j, (j+1) % 12, (j+1) % 12+12, j+12][::-1] for j in range(12)]); F.pt(I).add([F.P(a+e2*.25+.06*cos(x), 12.58+.06*sin(x), .40) for x in t], [list(range(12))])
            F.box(I, a-.24, a+.24, 12.45, 12.72, 0, .30)
    Fw = Face(g, (X+r, Y0+r), -pi/2); q0 = r; Fw.sheet(I, [(0, 7.2), (2*r, 7.2), (2*r, top), (0, top)], [[(q0-AR, 7.34), (q0+AR, 7.34)]+ring(q0, AZ, AR, n=32)]); N = 32; T = [pi*i/N for i in range(N+1)]; vault = part(g, I, True); vault.grid([[(x, Y0+AR*cos(t), AZ+AR*sin(t)) for t in T] for x in (X+r, XC-.62)], None, False); m.add([(X+r, Y0+e*AR, z) for z in (7.3, AZ) for e in (1,)]+[(XC-.62, Y0+AR, z) for z in (7.3, AZ)], [[2, 3, 1, 0]]); m.add([(X+r, Y0-AR, z) for z in (7.3, AZ)]+[(XC-.62, Y0-AR, z) for z in (7.3, AZ)], [[0, 1, 3, 2]]); m.span(X+q+bw-.02, XC-.6, Y0-AR, Y0+AR, 7.0, 7.32)
    [Fw.band(I, ring(q0, AZ, AR+.55, n=32), ring(q0, AZ, AR+.02, n=32), 0, .10)]; Fw.sheet('PaneSky', [(q0-AR, 7.35), (q0+AR, 7.35)]+ring(q0, AZ, AR, n=32), d=-(XC-.66-X-r))
    # 안에서 보는 반달 창의 살과 시계
    E = Face(g, (XC-.66, Y0+r), -pi/2)
    for a in (-1.62, 1.62): E.box(I, q0+a-.30, q0+a+.30, 8.46, 13.05, 0, .35)
    E.box('Green', q0-AR, q0+AR, 8.30, 8.46, 0, .2); E.box(I, q0-1.95, q0+1.95, 11.55, 11.8, 0, .4)
    for i in range(1, 16):
        t = pi*i/16; x, z = AR*cos(t), AR*sin(t)
        if abs(x) > 1.95: E.bar('Iron', (q0+(1.95 if x > 0 else -1.95), AZ+min(4.2, max(.1, z*1.95/abs(x)))), (q0+x, AZ+z), .05, 0, .08)
    for r_ in (2.9, 3.7, 4.45): [E.band('Iron', ring(q0, AZ, r_, a0, a1, 10), ring(q0, AZ, r_-.05, a0, a1, 10), 0, .08) for a0, a1 in ((.03, math.acos(1.95/r_)), (pi-math.acos(1.95/r_), pi-.03))]
    [E.box('Iron', q0-1.32, q0+1.32, z-.025, z+.025, 0, .08) for z in (9.4, 10.3, 11.2, 12.4)]; [E.box('Iron', q0+a-.025, q0+a+.025, 8.46, 13.2, 0, .08) for a in (-.88, -.44, 0, .44, .88)]
    E.box(I, q0-1.2, q0+1.2, 8.05, 9.95, 0, .4); E.box(I, q0-1.42, q0+1.42, 9.95, 10.16, 0, .5); clock(g, E, q0, 9.02, .42, .72)
    # 천장: 격자 우물과 둥근 색유리
    m = part(g, 'White'); m.sweep(sq(r)[::-1], [(0, 13.0), (.10, 13.05), (.10, 13.3), (.30, 13.5), (.52, 13.6), (.52, 13.85), (.70, 14.0), (.70, 14.3)], True); R = 4.45; h = .50; C_ = [(X+a, Y0+b) for a, b in [(-r, -r), (r, -r), (r, r), (-r, r)]]; hole_ = [(X+R*cos(2*pi*i/64), Y0+R*sin(2*pi*i/64)) for i in range(64)]; T = tris(C_, [hole_]); m.add([(*p, top+h) for p in C_+hole_], [t[::-1] for t in T])
    for a in np.arange(-r+.9, r, 1.32):      # 우물반자의 살: 둥근 자리에서 끊는다
        k = sqrt(max(0, (R+.5)**2-a*a)) if abs(a) < R+.5 else 0
        for lo, hi in (((-r, -k), (k, r)) if k else ((-r, r),)): m.span(X+a-.16, X+a+.16, Y0+lo, Y0+hi, top-.02, top+h, skip='t'); m.span(X+lo, X+hi, Y0+a-.16, Y0+a+.16, top-.02, top+h, skip='t')
    m2 = part(g, 'White', True); m2.lathe([(R+.62, top+h), (R+.62, top+.02), (R+.52, top-.10), (R+.28, top-.12), (R+.20, top+.04), (R+.08, top+.10), (R, top+.35), (R, top+h+.35)][::-1], 64, (X, Y0, 0)); stained(g, X, Y0, top+h+.32, R)
    floor([(xw+.45, Y0-yh+.45), (xe+1.2, Y0-yh+.45), (xe+1.2, Y0+yh-.45), (xw+.45, Y0+yh-.45)], z0); floor([(XC-.7, Y0-1.4), (XC+1., Y0-1.4), (XC+1., Y0+1.4), (XC-.7, Y0+1.4)], .02)
    part(g, 'OldFloor').span(xe, XC, Y0-5.3, Y0+5.3, -.02, z0)
    P = outline(); d = 1.35; e = (XC, Y0-d), (XC, Y0+d); L_ = [p for p in P]; i = len(half); block([*L_[:i], (XC, Y0-d), (xe-.0, Y0-d), (xe-.0, Y0-yh+.3), (xw+.3, Y0-yh+.3), (xw+.3, Y0+yh-.3), (xe, Y0+yh-.3), (xe, Y0+d), (XC, Y0+d), *L_[i:]], -5, 13)
def stained(g, x, y, z, R):
    """색유리 천장. 실제 도안(태극과 강강술래)을 따르지 않고, 역에서 뻗는 철길과 네 철의 꽃잎을 새로 짰다. 색은 정점에 적는다"""
    p = part(g, 'Stained'); lead = part(g, 'Iron'); rs = np.random.default_rng(12); J = lambda c, v=.10: tuple(float(np.clip(q*(1+v*(rs.random()*2-1)), 0, 1)) for q in c)
    rings_ = [0, .42, .95, 1.62, 2.30, 2.95, 3.62, 4.10, R]; n = 48; amber, teal, blue, rose, green, pale = (1., .66, .20), (.10, .62, .62), (.10, .26, .74), (.90, .24, .30), (.28, .62, .22), (1., .93, .74)
    V = lambda r, a: (x+r*cos(a), y+r*sin(a), z-.10*sqrt(max(0, 1-(r/R)**2))*-1)
    for k, (a, b) in enumerate(zip(rings_, rings_[1:])):
        m = n if k > 1 else 24
        for i in range(m):
            t0, t1 = 2*pi*i/m, 2*pi*(i+1)/m; s = i % 12 if m == 48 else (i*2) % 12
            if k == 0: c = amber
            elif k == 1: c = pale if i % 2 else amber
            elif k == 2: c = (amber if s in (5, 6) else teal if s in (3, 4, 7, 8) else pale)
            elif k == 3: c = (rose if (i//12) == 0 else green if (i//12) == 1 else amber if (i//12) == 2 else pale) if s in (4, 5, 6, 7) else teal if s in (2, 3, 8, 9) else blue
            elif k == 4: c = (rose if (i//12) == 0 else green if (i//12) == 1 else (.95, .45, .12) if (i//12) == 2 else (.72, .84, .96)) if s in (3, 4, 5, 6, 7, 8) else blue
            elif k == 5: c = blue if s in (0, 11, 1, 10) else (.16, .42, .80) if s in (2, 9) else pale
            elif k == 6: c = pale if i % 2 else teal
            else: c = blue if i % 4 else amber
            lean = .10*(k in (3, 4)); P = [V(a, t0+lean*0), V(b, t0), V(b, t1), V(a, t1)]
            if k in (3, 4) and s in (5, 6): tm = (t0+t1)/2; p.add([V(a, t0), V(b, t0), V(b, t1), V(a, t1)], [[3, 2, 1, 0]], col=[J(tuple(min(1, q*1.12) for q in c))])
            else: p.add(P, [[3, 2, 1, 0]] if a > 0 else [[2, 1, 0]], col=[J(c)])
    for r in rings_[1:]: q = [np.array(V(r, 2*pi*i/64))-(0, 0, .02) for i in range(65)]; lead.line(q, .045 if r in (.95, 2.95, R) else .028, .03)
    for i in range(48): t = 2*pi*i/48; lead.beam(np.array(V(1.62 if i % 2 else .95, t))-(0, 0, .02), np.array(V(R, t))-(0, 0, .02), .045 if i % 12 == 0 else .022, .03, caps=False)
    for i in range(12): t = 2*pi*i/12; lead.beam(np.array(V(.42, t))-(0, 0, .02), np.array(V(.95, t))-(0, 0, .02), .025, .03, caps=False)
def build():
    shell('Old'); roofs('Old'); dome('Old'); wings('Old'); hall()
