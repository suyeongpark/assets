"""가을 등불: 물에 띄우는 등 다섯 가지와 줄에 매다는 둥근 등. 모두 새로 디자인했다."""
import numpy as np
from math import sin, cos, pi
from kit import Part, copies, part, ROOT, OBJ
from shape import *
from canyon import w1, yaw
C = dict(pink=(1, .30, .42), white=(1, .90, .74), gold=(1, .62, .14), red=(1, .13, .05), blue=(.12, .38, 1), green=(.20, .85, .34), violet=(.55, .25, 1), cream=(1, .80, .48))
def petal(p, a, r0, r1, z0, z1, w, col, bend=.5):
    n = 6; P = []; ca, sa = cos(a), sin(a)
    for i in range(n): u = i/(n-1); r = r0+(r1-r0)*u; z = z0+(z1-z0)*(u**(1+bend)); h = w*sin(pi*min(1, .12+u*.88))**.8+.01; P.append([(r*ca-k*h*sa, r*sa+k*h*ca, z+.10*abs(k)*w) for k in (-1, 0, 1)])
    p.grid(P, col=col); p.grid([q[::-1] for q in P], col=col)
def lotus():
    p = Part('Lotus', 'Lantern', 'Festival', True)
    for k, (n, r1, z1, w, c) in enumerate(((10, 1.05, .34, .30, 'pink'), (10, .82, .66, .27, 'pink'), (8, .50, .86, .22, 'white'))): [petal(p, i/n*2*pi+k*.3, .16, r1, .10, z1, w, C[c]) for i in range(n)]
    p.ball((0, 0, .42), .22, 12, 8, col=C['gold']); [petal(p, i/7*2*pi, .3, 1.35, .06, .12, .34, C['green'], 0) for i in range(7)]; return p
def carp():
    p = Part('Carp', 'Lantern', 'Festival', True); n, m = 18, 12; V = []; F = []; col = []
    for i in range(n):
        u = i/(n-1); x = -1.25+2.2*u; r = .46*sin(pi*(.06+.90*u**.75))**.8; zc = .55+.12*sin(u*5+.4)
        for j in range(m): a = j/m*2*pi; V.append((x, r*.62*cos(a)+.10*sin(u*6), zc+r*sin(a)))
    for i in range(n-1):
        for j in range(m): F.append([i*m+j, i*m+(j+1) % m, (i+1)*m+(j+1) % m, (i+1)*m+j]); col.append(C['white'] if (i//2+j//2) % 3 == 0 or i > 14 else C['red'] if (i+j//3) % 5 else C['gold'])
    p.add(V, F, col=col); y = .10*sin(6)
    for z1, c in ((1.25, 'red'), (.02, 'gold')): P = [[(-1.15, 0, .60), (-1.2, 0, .5)], [(-1.55, .05, (.6+z1)/2+.1), (-1.5, .05, (.6+z1)/2-.12)], [(-1.95, .12, z1), (-1.75, .1, .62)]]; p.grid(P, col=C[c]); p.grid([q[::-1] for q in P], col=C[c])
    P = [[(-.6+.18*i, .0, .95+.02*i), (-.7+.18*i, .0, 1.22+.16*sin(i*.7))] for i in range(6)]; p.grid(P, col=C['gold']); p.grid([q[::-1] for q in P], col=C['gold'])
    for f in (1, -1): petal(p, f*2.1, .2, .85, .45, .30, .16, C['gold']); p.ball((.66, f*.17+.03, .72), .07, 8, 6, col=(.02, .02, .02))
    return p
def jar():
    p = Part('Jar', 'Lantern', 'Festival', True); p.lathe([(.001, .08), (.24, .08), (.40, .22), (.60, .50), (.66, .78), (.60, 1.05), (.42, 1.28), (.26, 1.36), (.28, 1.48), (.20, 1.48), (.18, 1.38)], 24, col=C['cream'])
    for i in range(3):      # 몸통의 매화 가지
        a0 = i*2.1; r = lambda z: .672 if .6 < z < .95 else .60; q = [((np.interp(z, [.3, .5, .78, 1.05, 1.2], [.47, .605, .672, .61, .51]))*cos(a0+.5*sin(z*4)), (np.interp(z, [.3, .5, .78, 1.05, 1.2], [.47, .605, .672, .61, .51]))*sin(a0+.5*sin(z*4)), z) for z in np.linspace(.3, 1.15, 9)]; p.tube(q, .022, 5, col=(.10, .05, .03)); [p.ball(q[k], .055, 8, 5, col=C['pink']) for k in (2, 4, 6, 8)]
    return p
def boat():
    p = Part('Boat', 'Lantern', 'Festival'); A = [(-1.2, 0, .62), (-.55, .46, .34), (.55, .46, .34), (1.2, 0, .62), (.55, -.46, .34), (-.55, -.46, .34), (-.62, 0, 0), (.62, 0, 0)]; F = [[0, 6, 1], [1, 6, 7, 2], [2, 7, 3], [3, 7, 4], [4, 7, 6, 5], [5, 6, 0]]; p.add(A, F+[f[::-1] for f in F], col=C['blue'], open=True); S = [(-.52, 0, .16), (.52, 0, .16), (0, .02, 1.25)]; p.add([(-.5, .22, .2), (.5, .22, .2), (.5, -.22, .2), (-.5, -.22, .2), (0, 0, 1.2)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [4, 1, 0], [4, 2, 1], [4, 3, 2], [4, 0, 3]], col=C['white'], open=True); return p
def hanok():
    p = Part('Hanok', 'Lantern', 'Festival'); p.slab((0, 0, .12), (2.0, 1.4, .18), 0, .02, col=(.35, .16, .07)); p.box((0, 0, .60), (1.5, 1.0, .78), col=C['cream'])
    for x in (-.75, -.25, .25, .75): [p.box((x, y, .60), (.07, .07, .80), col=(.45, .06, .03)) for y in (-.5, .5)]
    for z in (.45, .75): [p.box((0, y, z), (1.5, .03, .03), col=(.35, .16, .07)) for y in (-.51, .51)]
    n = 9; R = [[(x, s*(.92-.72*v**.8), 1.0+.46*v+.10*(abs(x)/1.15)**3+.05*(1-v)**2) for x in np.linspace(-1.15, 1.15, n)] for s, vs in ((1, np.linspace(0, 1, 5)), (-1, np.linspace(1, 0, 5))) for v in vs]; p.grid([q[::1] for q in R][::-1], col=C['blue']); p.grid(R, col=C['blue']); p.beam((-1.18, 0, 1.56), (1.18, 0, 1.56), .10, col=C['violet']); return p
def ball(n, c, d):
    p = Part(n, 'Lantern', 'Festival', True); p.lathe([(.05, -.40), (.16, -.38), (.33, -.20), (.38, 0), (.33, .20), (.16, .38), (.05, .40)], 12, col=C[c]); p.lathe([(.001, -.44), (.10, -.42), (.10, -.37), (.001, -.36)], 8, col=C[d]); p.lathe([(.001, .36), (.10, .37), (.10, .42), (.001, .44)], 8, col=C[d]); p.tube([(0, 0, -.42), (.02, 0, -.62), (0, 0, -.85)], [.02, .045, .06], 5, col=C[d]); return p
def build():
    rg = np.random.default_rng(12); M = [f().mesh() for f in (lotus, carp, jar, boat, hanok)]; place = [[] for _ in M]; bad = lambda s: any(abs(s-r) < 5.5 for r in ROWS) or any(-3 < s-r < 5 for r in RIFFLE) or any(a-1 < s < b+1 for a, b in (BR['gwangtong'],))
    s, k = 22., 0; order = [4, 0, 1, 2, 0, 3, 1, 0, 2, 3]
    while s < 342:
        if not bad(s):
            i = order[k % 10]; c, h = (at(TN, s)+at(TS, s))/2, (at(TN, s)-at(TS, s))/2; big = [1.5, 1.45, 1.35, 1.2, 1.35][i]
            for f in ((-.45, .45) if i in (0, 3) else (0,)): t = c+h*(f+rg.normal()*.06); place[i].append((w1(s+f*3, t, float(at(WATER, s))-.02), (0, 0, yaw(s)+(pi if i == 1 else rg.normal()*.25)), big*(.92+.16*rg.random())))
            k += 1
        s += 5.2 if k < 10 else 7.4
    for m, L in zip(M, place): copies('Festival', m, L)
    B = [ball(f'Ball{i}', *q).mesh() for i, q in enumerate((('red', 'gold'), ('gold', 'red'), ('green', 'gold'), ('pink', 'white'), ('blue', 'white')))]; hang = [[] for _ in B]; p = part('Festival', 'Metal'); j = 0
    for s in np.arange(84, 342, 12.9):
        if BR['gwangtong'][0]-3 < s < BR['gwangtong'][1]+3: continue
        a, b = float(at(HS, s))+.2, float(at(HN, s))+.2; z = lambda t: 4.3-1.1*(1-((t-(b-a)/2)/((a+b)/2))**2); T = np.linspace(-a, b, 13); p.line([w1(s, t, z(t)) for t in T], .022)
        for t in (-a, b): p.beam(w1(s, t, 0), w1(s, t, 4.4), .09, sides=6)
        for t in T[1:-1:1]: hang[j % 5].append((w1(s, t, z(t)-.46), (0, 0, rg.random()*3), 1.)); j += 1
        j += 2
    for m, L in zip(B, hang): copies('Festival', m, L)
    print('등', sum(map(len, place)), sum(map(len, hang)))
