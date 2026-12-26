"""조립동(속까지), 발사통제동과 통제실, 시험동, 우주과학관과 나로호 실물 크기 모형, 추적 안테나, 땅과 바다.
건물의 자리와 바닥 모양은 오픈스트리트맵, 땅은 코페르니쿠스 표고다. 건물의 높이와 겉모습, 안의 배치는 공개된 사진을 보고 간단하게 만든 것이다.
추적 안테나의 자리는 실제 자리가 아니다. 통제동 옆의 빈터에 놓아 두었다."""
from kit import *
import rocket
from mathutils.geometry import tessellate_polygon
from mathutils import Vector
MAB, MCC, MCC2, MUSEUM, NARO, WATER = 814352679, 666802100, 1003887484, 483154610, 814352683, 1003630973
def materials():
    for a in (('b_wall', (.66, .66, .64), 0, .6), ('b_wall2', (.56, .57, .57), 0, .6), ('b_beige', (.55, .47, .34), 0, .7), ('b_roof', (.36, .37, .37), 0, .8), ('b_blue', (.05, .13, .26), .5, .10), ('b_seam', (.42, .43, .42), 0, .7), ('b_in', (.74, .74, .72), 0, .7), ('b_floor', (.33, .43, .40), 0, .22), ('b_steel', (.45, .47, .49), .3, .5), ('b_lamp', (1., .97, .9), 0, .4), ('c_yellow', (.78, .46, .02), 0, .4), ('d_blue', (.03, .16, .42), .1, .45), ('m_wall', (.10, .12, .15), 0, .7), ('m_carpet', (.045, .06, .085), 0, .95), ('m_desk', (.42, .36, .29), 0, .5), ('m_desk2', (.06, .065, .075), 0, .5), ('m_ceil', (.20, .21, .23), 0, .9), ('screen', (.02, .05, .10), 0, .4), ('mon', (.02, .05, .10), 0, .4), ('n_white', (.78, .78, .77), 0, .4), ('n_blue', (.02, .08, .30), 0, .4),
        ('land_forest', (.045, .085, .025), 0, .95), ('land_rock', (.26, .22, .17), 0, .95), ('land_bare', (.36, .33, .27), 0, .9), ('road', (.10, .10, .105), 0, .9), ('water', (.012, .07, .10), 0, .12), ('b_glass', (.07, .11, .14), .4, .06),
        ('b_curtain', (.13, .24, .27), .45, .07), ('b_mull', (.72, .74, .74), .1, .4), ('b_dark', (.05, .05, .055), 0, .7), ('b_brown', (.085, .065, .055), .1, .5), ('b_deck', (.34, .31, .28), 0, .8), ('dome', (.74, .77, .80), 1., .10), ('silver', (.70, .72, .74), .9, .25), ('poster', (.012, .02, .055), .2, .12), ('poster2', (.05, .16, .34), 0, .4),
        ('lawn', (.115, .185, .035), 0, .95), ('redway', (.36, .105, .070), 0, .9), ('plaza', (.50, .48, .43), 0, .8), ('plaza2', (.17, .17, .17), 0, .8), ('curb', (.62, .61, .58), 0, .7), ('asphalt', (.10, .10, .105), 0, .9), ('soil', (.13, .085, .05), 0, .95), ('hedge', (.035, .085, .018), 0, .95), ('flower', (.62, .09, .16), 0, .9), ('flower2', (.72, .46, .04), 0, .9), ('flower3', (.42, .16, .52), 0, .9), ('board', (.03, .09, .20), 0, .4), ('n_stone', (.40, .39, .37), 0, .8), ('n_red', (.62, .03, .025), 0, .4), ('n_blue2', (.03, .16, .50), 0, .4), ('b_wood', (.42, .30, .17), 0, .8), ('mon2', (.04, .16, .24), 0, .3), ('led_g', (.1, .9, .3), 0, .4), ('led_r', (.9, .12, .05), 0, .4), ('line_g', (.03, .30, .14), 0, .6), ('n_orange', (.80, .20, .02), 0, .5), ('n_grey', (.34, .35, .36), .2, .5), ('n_line', (.70, .70, .68), 0, .7), ('n_seam', (.50, .50, .49), 0, .6)): mat(*a)
def ccw(q): return list(q) if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(q, q[1:]+q[:1])) > 0 else list(q)[::-1]
def flat(p, m, q, z):
    V = [Vector((*a, 0)) for a in q]; G = []
    for a, b, c in tessellate_polygon([V]): u, v = V[b]-V[a], V[c]-V[a]; G.append([a, b, c] if u.x*v.y-u.y*v.x > 0 else [a, c, b])
    p.add(m, [(*a, z) for a in q], G)
def bldg(p, q, z, h, style='panel', wall='b_wall', roof='b_roof', fl=3.9):
    """바닥 모양을 세운 건물. panel 창고와 시험동, office 층마다 창띠, glass 유리벽"""
    q = ccw(q); n = len(q); p.add(wall, [(*a, z-2) for a in q]+[(*a, z+h) for a in q], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]); flat(p, roof, q, z+h)
    for a, b in zip(q, q[1:]+q[:1]):
        a, b = A3(a), A3(b); L = np.hypot(*(b-a)); d = (b-a)/max(L, .01); nn = A3((d[1], -d[0])); p.beam(wall, (*a, z+h+.3), (*b, z+h+.3), .35, .7); w = lambda u, y, o=.04: (*(a+d*u+nn*o), z+y)
        if L < 3: continue
        if style == 'panel':
            for u in np.arange(6, L-1, 6): p.beam('b_seam', w(u, .1), w(u, h), .06, cap=False)
            for y in np.arange(5, h-1, 5): p.beam('b_seam', w(0, y), w(L, y), .05, cap=False)
            for k in range(int((L-4)//12)): u = 5+k*12; p.quad('b_glass', w(u, h-2.6), w(u+4, h-2.6), w(u+4, h-1.6), w(u, h-1.6)); [p.quad('b_steel', w(u+6, 0), w(u+10, 0), w(u+10, 4.4), w(u+6, 4.4)) for _ in [0] if k % 3 == 1]
        elif style == 'office':
            for f in range(int(h//fl)):
                p.quad('b_glass', w(.8, f*fl+1.0), w(L-.8, f*fl+1.0), w(L-.8, f*fl+2.7), w(.8, f*fl+2.7)); [p.beam(wall, w(u, f*fl+1.0, .06), w(u, f*fl+2.7, .06), .12, cap=False) for u in np.arange(2.4, L-1, 1.8)]; p.beam('b_seam', w(0, f*fl+3.5), w(L, f*fl+3.5), .06, cap=False)
        else:
            p.quad('b_blue', w(.25, .3), w(L-.25, .3), w(L-.25, h-.8), w(.25, h-.8)); [p.beam('b_steel', w(u, .3, .06), w(u, h-.8, .06), .07, cap=False) for u in np.arange(.25, L, 2.2)]; [p.beam('b_wall', w(0, y, .08), w(L, y, .08), .10, .5, cap=False) for y in np.arange(fl, h, fl)]
def frame(q):
    """네모난 바닥의 가운데, 긴 쪽의 방향(동쪽을 보게), 길이, 폭"""
    q = [A3(a) for a in ccw(q)]; c = sum(q)/4; e = [q[1]-q[0], q[2]-q[1]]; k = int(np.hypot(*e[1]) > np.hypot(*e[0])); d = e[k]/np.hypot(*e[k]); d = d if d[0] > 0 else -d; return c, np.arctan2(d[1], d[0]), np.hypot(*e[k]), np.hypot(*e[1-k])
def hall(root, B):
    z, q = B[MAB]; c, a, L, W = frame(q); e = empty('Mab', root, (*c, z)); e.rotation_euler[2] = a; H = 21.; x, y = L/2, W/2; p = Part('MabOut'); dw, dh = 7.2, 14.
    for s in (-1, 1): p.quad('b_wall', *[(-s*x if i in (0, 3) else s*x, s*y, zz) for i, zz in ((0, -2), (1, -2), (1, H), (0, H))][::-1] if s > 0 else [(-x, -y, -2), (x, -y, -2), (x, -y, H), (-x, -y, H)])
    p.quad('b_wall', (-x, y, -2), (-x, -y, -2), (-x, -y, H), (-x, y, H)); p.quad('b_wall', (x, -y, -2), (x, -dw, -2), (x, -dw, H), (x, -y, H)); p.quad('b_wall', (x, dw, -2), (x, y, -2), (x, y, H), (x, dw, H)); p.quad('b_wall', (x, -dw, dh), (x, dw, dh), (x, dw, H), (x, -dw, H)); p.quad('b_wall', (x, -dw, -2), (x, dw, -2), (x, dw, 0), (x, -dw, 0))
    p.box('b_wall', -x-.3, x+.3, -y-.3, y+.3, H, H+1., top='b_roof'); p.box('b_beige', x, x+3.2, -dw-1.2, dw+1.2, dh+.4, dh+1.5); [p.box('b_beige', x, x+.7, s*(dw+.6)-.6, s*(dw+.6)+.6, 0, dh+.4) for s in (-1, 1)]
    for s in (-1, 1):
        for u in np.arange(-x+6, x, 6): p.beam('b_seam', (u, s*(y+.03), 0), (u, s*(y+.03), H), .07, cap=False)
        for h in (5, 10, 15): p.beam('b_seam', (-x, s*(y+.03), h), (x, s*(y+.03), h), .06, cap=False)
        p.quad('b_blue', *[(u, s*(y+.05), h) for u, h in ((-x+4, 16.6), (x-4, 16.6), (x-4, 18.4), (-x+4, 18.4))][::1 if s < 0 else -1])
        for u in (-x+20, 0, x-22): p.quad('b_steel', *[(u+w, s*(y+.05), h) for w, h in ((-2.4, 0), (2.4, 0), (2.4, 5), (-2.4, 5))][::1 if s < 0 else -1])
    for i in range(6): p.box('b_steel', -x+10+i*18, -x+14+i*18, 4, 8, H+1, H+2.6); p.tube('b_seam', (-x+12+i*18, 6, H+2.6), (-x+12+i*18, 6, H+2.8), 1.2, 16)
    p.done(e); d = Part('MabDoorB'); dn = empty('MabDoor', e, (x-.35, 0, 0)); d.box('b_wall2', -.1, .1, -dw-.3, dw+.3, .05, dh+.3); [d.box('b_steel', -.16, .16, -dw-.3, dw+.3, h, h+.14) for h in np.arange(1.4, dh, 1.4)]; d.done(dn)
    # 속: 기둥, 지붕틀, 천장 기중기, 등, 바닥의 줄
    p = Part('MabIn'); t = .4; x, y = x-t, y-t; p.quad('b_floor', (-x, -y, .03), (x+t, -y, .03), (x+t, y, .03), (-x, y, .03)); p.quad('b_in', (-x, y, H-.1), (x, y, H-.1), (x, -y, H-.1), (-x, -y, H-.1)); p.quad('b_in', (x, y, 0), (-x, y, 0), (-x, y, H), (x, y, H)); p.quad('b_in', (-x, -y, 0), (x, -y, 0), (x, -y, H), (-x, -y, H)); p.quad('b_in', (-x, y, 0), (-x, -y, 0), (-x, -y, H), (-x, y, H))
    for y0, y1, z0, z1 in ((-y, -dw, 0, H), (dw, y, 0, H), (-dw, dw, dh+.35, H)): p.quad('b_in', (x, y1, z0), (x, y0, z0), (x, y0, z1), (x, y1, z1))
    for s in (-1, 1):
        for u in np.arange(-x+1, x, 8.): p.box('b_steel', u-.25, u+.25, min(s*y, s*(y-.6)), max(s*y, s*(y-.6)), 0, H-.2); p.box('b_steel', u-.2, u+.2, min(s*y, s*(y-1.1)), max(s*y, s*(y-1.1)), 13.2, 13.9)
        p.box('c_yellow', -x, x, min(s*(y-.7), s*(y-1.1)), max(s*(y-.7), s*(y-1.1)), 13.9, 14.6); p.box('line_y', -x+2, x, s*4.6-.08, s*4.6+.08, .035, .045); p.box('b_seam', -x, x, min(s*y, s*(y-.05)), max(s*y, s*(y-.05)), 0, 1.3)
        for u in np.arange(-x+5, x-2, 8.): p.quad('b_glass', *[(u+w, s*(y-.03), h) for w, h in ((-1.6, 16.6), (1.6, 16.6), (1.6, 18.4), (-1.6, 18.4))][::1 if s > 0 else -1])
    for u in np.arange(-x+1, x, 8.):
        p.beam('b_steel', (u, -y, H-.5), (u, y, H-.5), .22, .3); p.beam('b_steel', (u, -y, H-2.1), (u, y, H-2.1), .18, .24)
        for k in range(12): v0, v1 = -y+2*y*k/12, -y+2*y*(k+1)/12; p.beam('b_steel', (u, v0, H-(2.1 if k % 2 else .5)), (u, v1, H-(.5 if k % 2 else 2.1)), .10, cap=False)
    for u in np.arange(-x+5, x, 8.):
        for v in (-y*.62, 0, y*.62): p.tube('b_steel', (u, v, H-2.3), (u, v, H-2.75), .22, 10, .42); p.lathe('b_lamp', (u, v, H-2.75), (0, 0, -1), [(0, .40), (.02, .01)], 14, False)
    for u in (-24., 21.):      # 천장 기중기 두 대
        for o in (-1.1, 1.1): p.box('c_yellow', u+o-.35, u+o+.35, -y+.6, y-.6, 14.6, 16.0)
        p.box('b_steel', u-1.6, u+1.6, -3.2, -.8, 16., 17.); p.box('c_yellow', u-1., u+1., -2.6, -1.4, 13.9, 14.6); [p.tube('b_steel', (u+o, -2., 9.5), (u+o, -2., 14.), .03, 5) for o in (-.25, .25)]; p.box('c_yellow', u-.45, u+.45, -2.3, -1.7, 8.8, 9.5); p.lathe('b_steel', (u, -2., 8.4), (0, 1, 0), [(-.08, .22), (-.08, .32), (.08, .32), (.08, .22)], 16)
    # 태극기를 벽에
    p.quad('r_paper', *[(-20+w*s_, y-.05, 9+h) for s_, w, h in [(1, *v) for v in ((3.6, -2.4), (-3.6, -2.4), (-3.6, 2.4), (3.6, 2.4))]]); sub = Part('f'); rocket.flag(sub, 0, 0, 7.2, 400.); k = len(p.v); p.v += [(-20-b, y-.05-(a_-400.012)-.004, 9+c_) for a_, b, c_ in sub.v]; p.f += [[i+k for i in f] for f in sub.f]; p.mi += sub.mi; p.sm += [False]*len(sub.f); p.uv += [(0., 0.)]*len(sub.v)
    # 바퀴 달린 받침대와 작업대
    def dolly(u, v, r, l=3.4):
        with p.at(u, v, 0):
            zc = 2.35+0*r
            for s in (-1, 1): p.box('d_blue', -l/2, l/2, min(s*(r+.05), s*(r-.25)), max(s*(r+.05), s*(r-.25)), .45, .75); [p.tube('tire', (o, s*(r-.1)-.12, .24), (o, s*(r-.1)+.12, .24), .24, 14) for o in (-l*.4, l*.4)]; [p.box('d_blue', o-.12, o+.12, min(s*(r-.05), s*(r-.25)), max(s*(r-.05), s*(r-.25)), .7, zc-.2) for o in (-l*.36, l*.36)]
            for o in (-l*.36, l*.36):
                p.box('d_blue', o-.12, o+.12, -r, r, .5, .75); A = np.linspace(pi, 2*pi, 15); G = [(o_, (r+w)*cos(t_), zc+(r+w)*sin(t_)) for o_ in (o-.14, o+.14) for t_ in A for w in (.02, .22)]; n = 30; p.add('c_yellow', G, [g for i in range(14) for g in ([2*i+1, 2*i+1+n, 2*i+3+n, 2*i+3][::-1], [2*i, 2*i+2, 2*i+2+n, 2*i+n][::-1], [2*i, 2*i+1, 2*i+3, 2*i+2], [n+2*i, n+2*i+2, n+2*i+3, n+2*i+1])])
    def stand(u, v, h, s):
        with p.at(u, v, 0, 0 if s > 0 else pi):
            for a_, b in ((-2, -.9), (2, -.9), (2, .9), (-2, .9)): p.box('c_yellow', a_-.06, a_+.06, b-.06, b+.06, 0, h)
            p.box('b_steel', -2.05, 2.05, -.95, .95, h, h+.08); rail(p, 'c_yellow', [(-2, .9), (-2, -.9), (2, -.9)], h+.08, step=1.3); [p.box('b_steel', 2+.28*(8-k)-.14, 2+.28*(8-k)+.14, -.9, .0, h*k/9, h*k/9+.05) for k in range(1, 9)]; [p.beam('c_yellow', (4.4, b, .05), (2.05, b, h), .08, .2) for b in (-.93, .03)]
    for u, v, r in ((-46, 8.6, 1.8), (-32.5, 8.6, 1.8), (-20, 8.6, 1.36), (-12.5, 8.6, 1.36), (-2, 8.6, 1.36)): dolly(u, v, r)
    for u, v, h, s in ((-39, 11.6, 2.2, 1), (-16, 11.6, 2., 1), (-26, -9.5, 2.4, -1), (4, -9.5, 2.4, -1), (28, -9.5, 2.4, -1)): stand(u, v, h, s)
    for k, (u, v) in enumerate(((-52, -12.6), (-47, -12.6), (-42, -12.6), (12, 12.4), (18, 12.4), (24, 12.4), (-10, -12.8), (38, 12.4))): p.box(('b_steel', 'd_blue', 'white')[k % 3], u-1.3, u+1.3, v-.5, v+.5, 0, 1.0+.8*(k % 2)); p.box('m_desk2', u-.4, u+.3, v-.2, v+.1, 1.0+.8*(k % 2), 1.4+.8*(k % 2))
    p.done(e); shop(e, x, y); return e
def shop(e, X, Y):
    """조립동의 살림: 로켓 둘레의 비계와 사다리차, 작업대와 공구함, 계측함과 바닥의 케이블, 가스통, 바닥 표시와 이름"""
    p = Part('MabShop'); g = np.random.default_rng(12)
    def scaf(u, v, w, d, h, n=2, open_=0):      # 틀비계: 기둥, 가로대, 엇갈린 버팀대, 발판
        with p.at(u, v):
            for a in np.linspace(-w/2, w/2, n+1):
                for b in (-d/2, d/2): p.tube('c_yellow', (a, b, .12), (a, b, h+(1.1 if b != open_*d/2 else 0)), .032, 7, cap=False); p.box('b_steel', a-.1, a+.1, b-.1, b+.1, .03, .12)
                for q in np.arange(1.9, h+.1, 1.9): p.beam('c_yellow', (a, -d/2, q), (a, d/2, q), .045, cap=False)
            for q in np.arange(.4, h, 1.9): [p.beam('c_yellow', (-w/2, b, q), (w/2, b, q), .045, cap=False) for b in (-d/2, d/2)]
            for a, a1 in zip(np.linspace(-w/2, w/2, n+1)[:-1], np.linspace(-w/2, w/2, n+1)[1:]): [p.beam('b_steel', (a, b, q), (a1, b, q+1.6), .03, cap=False) for q in np.arange(.4, h-1.5, 1.9) for b in (-d/2, d/2)]
            for q in np.arange(1.9, h+.1, 1.9): p.box('b_wood', -w/2, w/2, -d/2+.03, d/2-.03, q, q+.05); p.box('b_steel', -w/2, w/2, d/2-.02, d/2+.01, q, q+.17)
            p.box('b_wood', -w/2, w/2, -d/2+.03, d/2-.03, h, h+.05)
            for b in (-d/2, d/2):
                if b != open_*d/2: [p.beam('c_yellow', (-w/2, b, h+q), (w/2, b, h+q), .04, cap=False) for q in (.55, 1.1)]
            [p.beam('b_steel', (w/2+.08, -d/2+.2, .1), (w/2+.08, -d/2+.2, h+1.), .04), p.beam('b_steel', (w/2+.08, d/2-.35, .1), (w/2+.08, d/2-.35, h+1.), .04)]; [p.beam('b_steel', (w/2+.08, -d/2+.2, q), (w/2+.08, d/2-.35, q), .03, cap=False) for q in np.arange(.4, h+.9, .32)]
    def bench(u, v, a, w=2.4):      # 작업대: 서랍, 바이스, 공구, 부품 상자, 노트북
        with p.at(u, v, 0, a):
            p.box('b_wood', -w/2, w/2, -.4, .4, .86, .92); [p.box('d_blue', x-.03, x+.03, y-.03, y+.03, 0, .86) for x in (-w/2+.06, w/2-.06) for y in (-.34, .34)]; p.box('d_blue', -w/2+.1, -w/2+.7, -.36, .34, .30, .84); [p.box('b_steel', -w/2+.3, -w/2+.5, -.385, -.36, q, q+.03) for q in (.42, .58, .74)]; p.box('b_steel', -w/2+.1, w/2-.1, -.34, .34, .20, .23)
            p.box('b_steel', w/2-.42, w/2-.18, -.30, -.10, .92, 1.10); p.box('m_desk2', -.18, .20, -.18, .10, .92, .94); p.quad('mon2', (-.18, .10, .94), (.20, .10, .94), (.20, .17, 1.19), (-.18, .17, 1.19))
            for k in range(9): x, y, c = g.uniform(-w/2+.1, w/2-.6), g.uniform(-.32, .3), ('n_red', 'c_yellow', 'b_steel', 'm_desk2', 'd_blue', 'white')[k % 6]; l = g.uniform(.05, .17); abs(x) > .3 and p.box(c, x-l, x+l, y-l*.35, y+l*.35, .92, .92+g.uniform(.02, .14))
    def chest(u, v, a, c='n_red'):      # 바퀴 달린 공구함
        with p.at(u, v, 0, a): p.box(c, -.45, .45, -.25, .25, .14, 1.0, top='m_desk2'); [p.box('b_steel', -.36, .36, -.275, -.25, q, q+.025) for q in (.26, .42, .58, .72, .84, .94)]; [p.tube('tire', (x, y-.02, .07), (x, y+.02, .07), .07, 10) for x in (-.36, .36) for y in (-.18, .18)]; p.tube('b_steel', (-.55, -.2, .9), (-.55, .2, .9), .015, 6); [p.box(m, x-.09, x+.09, -.05+y, .05+y, 1.0, h) for m, x, y, h in (('c_yellow', -.2, .02, 1.12), ('b_steel', .14, -.08, 1.06), ('d_blue', .26, .1, 1.18))]
    def rack(u, v, a, n=2):      # 계측함: 불빛 든 판과 화면
        with p.at(u, v, 0, a):
            for k in range(n): o = k*.68; p.box('m_desk2', o-.32, o+.32, -.36, .36, .08, 1.95); [p.box('b_steel', o-.28, o+.28, -.375, -.36, q, q+.13) for q in (.3, .47, .64, .81)]; p.quad('mon2', (o-.25, -.37, 1.24), (o+.25, -.37, 1.24), (o+.25, -.37, 1.62), (o-.25, -.37, 1.62)); [p.box(('led_g', 'led_g', 'led_r')[(i+k) % 3], o-.24+i*.08, o-.21+i*.08, -.385, -.36, 1.08, 1.11) for i in range(6)]; [p.tube('tire', (o+x, -.03, .04), (o+x, .03, .04), .04, 8) for x in (-.25, .25)]
    def cable(P, m='hose', r=.026):      # 바닥에 늘어놓은 케이블: 곧은 선 대신 조금씩 흐트러뜨린다
        A = A3(P); T_ = np.linspace(0, len(A)-1, (len(A)-1)*7+1); i = np.minimum(T_.astype(int), len(A)-2); f = (T_-i)[:, None]; f = f*f*(3-2*f); Q = A[i]*(1-f)+A[i+1]*f; Q[1:-1, :2] += g.normal(0, .045, (len(Q)-2, 2)); p.pipe(m, [tuple(q) for q in Q], r, 6)
    def lift(u, v, a, h):      # 가위 모양 고소 작업대
        with p.at(u, v, 0, a):
            p.box('n_orange', -1.2, 1.2, -.55, .55, .22, .55); [p.tube('tire', (x, y-.1, .2), (x, y+.1, .2), .2, 14) for x in (-.9, .9) for y in (-.52, .52)]; k = max(2, round(h/.9)); d = (h-.6)/k
            for i in range(k): [p.beam('b_steel', (-1.*s, y, .6+i*d), (1.*s, y, .6+(i+1)*d), .07, .10) for s in (-1, 1) for y in (-.45, .45)]; p.tube('b_steel', (0, -.5, .6+(i+.5)*d), (0, .5, .6+(i+.5)*d), .04, 8)
            p.box('n_orange', -1.25, 1.25, -.6, .6, h, h+.12); rail(p, 'n_orange', [(-1.2, -.55), (1.2, -.55), (1.2, .55), (-1.2, .55), (-1.2, -.55)], h+.12, 1.05, 1.2, .045); p.box('m_desk2', .7, 1.1, -.5, -.3, h+.8, h+1.15)
    # 1단과 2단 사이의 문 모양 비계, 노즐 쪽과 옆의 작업 발판
    scaf(-24.2, 5.7, 4.6, 1.2, 3.8, 2, -1); scaf(-24.2, 11.7, 4.6, 1.2, 3.8, 2, -1); p.box('b_wood', -25.6, -22.8, 5.2, 12.2, 4.62, 4.70); [p.beam('c_yellow', (u, 5.1, 4.55), (u, 12.3, 4.55), .10, .16) for u in (-25.6, -22.8)]; rail(p, 'c_yellow', [(-25.6, 5.1), (-25.6, 12.3)], 4.7, 1.05, 1.5, .04); rail(p, 'c_yellow', [(-22.8, 5.1), (-22.8, 12.3)], 4.7, 1.05, 1.5, .04)
    scaf(-7.2, 11.6, 3.6, 1.2, 1.9, 2); scaf(-34., 12.0, 5.4, 1.2, 3.8, 3); scaf(-53., 5.6, 2.4, 1.2, 1.9, 1); lift(-42.5, 5.2, 0, 2.6); lift(7.6, 6.4, .5, 3.4)
    for u, v, a in ((-37.2, 5.35, 0), (-18.6, 5.15, 0), (-9.6, 5.3, 0), (3.2, 5.25, .05), (-13.6, 12.6, pi), (-46, 12.9, pi), (12.5, -11.4, pi), (-22, -11.6, pi), (-4, -11.6, pi)): bench(u, v, a)
    for u, v, a, c in ((-34.9, 5.2, .1, 'n_red'), (-15.9, 5.3, -.12, 'd_blue'), (-7.0, 5.2, .2, 'n_red'), (-29.6, 5.6, .5, 'd_blue'), (5.6, 4.2, -.4, 'n_red'), (-48.4, 5.4, 0, 'n_red'), (15, -11.2, pi, 'd_blue'), (-.8, 12.4, pi, 'n_red')): chest(u, v, a, c)
    for u, v, a, n in ((-12.9, 5.5, 0, 2), (-31.8, 5.5, 0, 2), (.4, 5.6, 0, 1), (-20.6, 12.8, 0, 3), (-41.5, 12.7, 0, 3), (30, -11.8, pi, 3)): rack(u, v, a, n)
    for P, m, r in (([(-12.6, 5.9, .06), (-12.9, 6.6, .05), (-14.4, 6.9, .05), (-15.2, 7.6, 1.0), (-15.2, 8.0, 1.12)], 'hose_o', .03), ([(-31.6, 5.9, .06), (-31.2, 6.7, .05), (-33.6, 6.9, .05), (-35, 7.5, .5), (-35, 7.6, 1.0)], 'hose', .035), ([(-31.0, 5.9, .06), (-28.6, 6.6, .05), (-27.6, 8.6, .05), (-27.7, 8.8, 1.6)], 'c_yellow', .03), ([(.5, 6.0, .06), (.2, 6.6, .05), (-1.2, 6.8, .05), (-2.2, 7.6, 1.05)], 'hose_o', .03), ([(-12.3, 5.1, .04), (-10.5, 4.3, .04), (-13.6, 3.2, .04), (-17.6, 3.7, .04), (-21, 2.6, .04), (-24.5, 3.9, .04), (-30.5, 4.2, .04), (-31.7, 5.1, .04)], 'hose', .032), ([(-12.0, 5.1, .04), (-9.4, 3.9, .04), (-5, 4.2, .04), (-1.4, 3.6, .04), (.3, 5.1, .04)], 'hose', .028), ([(-20.4, 12.4, .04), (-19, 11, .04), (-17, 10.7, .04), (-16, 9.8, .9)], 'hose', .03), ([(-41, 12.3, .04), (-40, 11, .04), (-38, 10.8, .04), (-38, 10.2, .9)], 'hose_o', .035)): cable(P, m, r)
    for u in (-14.6, 1.8): [p.box('c_yellow' if k % 2 else 'm_desk2', u-.24, u+.24, -4.4+k*.9, -3.55+k*.9, .035, .085) for k in range(10)]; cable([(u, 5.2, .1), (u, 0, .1), (u, -10.8, .06)], 'hose', .03)      # 길을 가로지르는 케이블 덮개
    for k in range(6):      # 가스통 묶음
        for u0 in (-28.9, 9.6): u, v = u0+(k % 3)*.30, 12.9+(k//3)*.32; p.lathe(('e_blue', 'n_grey', 'n_grey')[k % 3], (u, v, .06), (0, 0, 1), [(0, .13), (1.35, .13), (1.5, .06), (1.62, .045), (1.62, .01)], 12)
    for u0 in (-28.9, 9.6): [p.box('c_yellow', u0-.2, u0+.8, 12.72+o, 12.76+o, q, q+.05) for q in (.4, 1.05) for o in (0, .64)]
    for u, v, r in ((-26.8, 13., .55), (-2.4, 3.7, .42), (12.4, 10.2, .6)): p.lathe('b_wood', (u-.35, v, r), (1, 0, 0), [(0, .05), (0, r), (.06, r), (.06, r*.45), (.60, r*.45), (.60, r), (.66, r), (.66, .05)], 24, False); p.lathe('hose', (u-.35, v, r), (1, 0, 0), [(.07, r*.8), (.59, r*.8)], 24)
    for u, v in ((-26.9, 4.5), (-21.6, 4.5), (-44.4, 4.5), (-40.4, 4.4), (8.6, 4.2), (5.0, 8.0), (-1.0, 4.4)): p.lathe('n_orange', (u, v, .03), (0, 0, 1), [(0, .20), (.04, .20), (.05, .14), (.30, .085)], 14); p.lathe('white', (u, v, .03), (0, 0, 1), [(.30, .088), (.42, .06)], 14); p.lathe('n_orange', (u, v, .03), (0, 0, 1), [(.42, .06), (.62, .02), (.63, .001)], 14)
    for u, v, w, h, m in ((14, 5.6, 1.6, 1.1, 'white'), (16.4, 5.4, 1.2, .8, 'b_wood'), (-56.5, 11.5, 1.8, 1.3, 'b_wood'), (-56.8, 8.6, 1.6, 1.0, 'white'), (-17.4, 13.1, 1.2, 1.0, 'white')): p.box('b_wood', u-w/2, u+w/2, v-.6, v+.6, .05, .16); p.box(m, u-w/2+.04, u+w/2-.04, v-.55, v+.55, .16, h); [p.box('b_steel', u+x-.04, u+x+.04, v-.57, v+.57, .16, h+.015) for x in (-w*.3, w*.3)]
    for u, l in ((13.5, 5.2), (21., 5.2)):      # 페어링 반쪽의 받침
        [p.box('c_yellow', u-1.5, u+1.5, 8.4+o-.1, 8.4+o+.1, .4, .62) for o in (-2.4, 0, 2.2)]; [p.box('c_yellow', u+s*1.45-.08, u+s*1.45+.08, 5.8, 10.8, .42, .60) for s in (-1, 1)]; [p.tube('tire', (u+s*1.45-.06, 8.4+o, .2), (u+s*1.45+.06, 8.4+o, .2), .2, 12) for s in (-1, 1) for o in (-2.3, 2.1)]
    with p.at(-19.5, -3.0, 0, .12):      # 견인차와 부품 수레
        p.box('c_yellow', -1.3, 1.3, -.7, .7, .32, .78); p.box('c_yellow', .35, 1.3, -.7, .7, .78, 1.12); p.box('m_desk2', -.55, -.1, -.5, .5, .78, .98); p.box('m_desk2', -.72, -.55, -.5, .5, .78, 1.45); p.tube('m_desk2', (.12, .2, 1.28), (.2, .2, 1.32), .19, 14); p.tube('b_steel', (.2, .2, 1.3), (.42, .2, .95), .025, 6); [p.tube('tire', (x, y-.1, .3), (x, y+.1, .3), .3, 16) for x in (-.85, .85) for y in (-.62, .62)]; [p.box('white', 1.3, 1.32, y-.09, y+.09, .9, 1.02) for y in (-.45, .45)]; p.tube('b_steel', (-1.3, 0, .4), (-2.3, 0, .4), .04, 6)
        for k in range(2): x = -4.-k*3.4; p.box('d_blue', x-1.4, x+1.4, -.75, .75, .38, .50); [p.tube('tire', (x+a, y-.06, .19), (x+a, y+.06, .19), .19, 12) for a in (-1., 1.) for y in (-.6, .6)]; p.tube('b_steel', (x-1.4, 0, .42), (x-2.0, 0, .42), .04, 6) if not k else None; p.box('white' if k else 'b_wood', x-1.1, x+.1, -.6, .6, .5, 1.25+.2*k); p.box('n_grey', x+.3, x+1.2, -.5, .5, .5, 1.0); p.lathe('b_steel', (x+.75, 0, 1.0), (0, 0, 1), [(0, .36), (.35, .36), (.42, .28), (.42, .01)], 16)
    # 바닥의 표시: 자리의 네모, 이름, 빗금
    for u0, u1, t in ((-52.5, -27.2, '1단'), (-21, -11.2, '2단'), (-6.6, 2.6, '3단'), (10.4, 24.2, '페어링')):
        [p.box('line_w', a, b, c, d, .034, .042, bottom=False) for a, b, c, d in ((u0, u1, 6.12, 6.22), (u0, u1, 11.0, 11.1), (u0, u0+.1, 6.12, 11.1), (u1-.1, u1, 6.12, 11.1))]; p.text('line_w', t, ((u0+u1)/2, 3.5, .034), (1, 0, 0), (0, 1, 0), 1.1, depth=.008)
        c = round(((u0+u1)/2+61.57)/8)*8-61.57; p.box('d_blue', c-1.3, c+1.3, Y-.12, Y-.05, 5.3, 6.5); p.text('n_white', t, (c, Y-.13, 5.9), (1, 0, 0), (0, 0, 1), .72, depth=.02)
    for s in (-1, 1): [p.add('line_y' if k % 2 else 'm_desk2', [(u+k*.3+o, s*4.72+(q*.36*s), .036) for o, q in ((0, 0), (.3, 0), (.5, 1), (.2, 1))], [[0, 1, 2, 3][::s]]) for u in np.arange(-X+3, X-3, 24.) for k in range(12)]
    [p.box('line_g', -X+2, X-1, v-.04, v+.04, .034, .040, bottom=False) for v in (-.8, .8)]
    # 벽: 관과 전선 길, 소화전, 알림판, 배전함, 지붕에 매단 작업등
    for s in (-1, 1):
        [p.tube(m, (-X, s*(Y-.16-.0*q), q), (X, s*(Y-.16), q), r, 10, cap=False) for q, r, m in ((7.4, .11, 'n_red'), (7.9, .07, 'e_blue'), (8.25, .07, 'c_yellow'))]; p.box('b_steel', -X, X, min(s*Y, s*(Y-.35)), max(s*Y, s*(Y-.35)), 9.0, 9.12)
        for u in np.arange(-X+7, X-4, 16.): p.box('n_red', u-.4, u+.4, min(s*Y, s*(Y-.28)), max(s*Y, s*(Y-.28)), .5, 1.7); p.box('b_steel', u+2.2, u+3.4, min(s*Y, s*(Y-.3)), max(s*Y, s*(Y-.3)), .6, 2.4); p.box('b_dark', u+5, u+6.1, min(s*Y, s*(Y-.06)), max(s*Y, s*(Y-.06)), .05, 2.2); p.box('line_g', u+5.2, u+5.9, min(s*Y, s*(Y-.09)), max(s*Y, s*(Y-.09)), 2.35, 2.6); p.box('n_white', u-3.6, u-1.4, min(s*Y, s*(Y-.05)), max(s*Y, s*(Y-.05)), 1.3, 2.7); [p.box(('d_blue', 'n_red', 'line_g')[k], u-3.45+k*.7, u-2.9+k*.7, min(s*Y, s*(Y-.06)), max(s*Y, s*(Y-.06)), 1.5+.1*k, 2.5) for k in range(3)]
    p.box('line_g', -11, -1, Y-.08, Y-.04, 10.2, 11.6); p.text('n_white', '안전 제일', (-6, Y-.09, 10.9), (1, 0, 0), (0, 0, 1), .95, depth=.02); p.done(e)
def lying(E, root, mab):
    """조립동 안의 다음 로켓: 단을 눕혀 받침대에 올린다. 메시는 발사대의 로켓과 함께 쓴다"""
    g = empty('HallParts', mab)
    for n, u, v in (('S1', -39.5, 8.6), ('S2', -16., 8.6), ('S3', -2., 8.6), ('FairL', 13.5, 8.4), ('FairR', 21., 8.4)):
        h = empty('Hall'+n, g, (u, v, 2.35 if n[0] == 'S' else 1.2)); h.rotation_euler = (0, pi/2, 0) if n[0] == 'S' else (pi/2 if n == 'FairL' else -pi/2, 0, pi/2) 
        for o in E[n].children:
            if o.type != 'MESH' or o.name.startswith('Liq'): continue
            c = bpy.data.objects.new('H_'+o.name, o.data); c.location = o.location; bpy.context.scene.collection.objects.link(c); c.parent = h
def control(root, B):
    """발사통제동과 그 안의 통제실. 방의 +y가 큰 화면 쪽"""
    z, q = B[MCC]; z2, q2 = B[MCC2]; p = Part('MccOut'); bldg(p, q, z, 13.2, 'glass', roof='b_roof', fl=4.2); bldg(p, q2, z2, 9.6, 'office', fl=4.4); c = np.mean(q, 0)
    for k in range(3):      # 지붕의 접시 안테나
        with p.at(c[0]-8+k*8, c[1]+4-k*3, z+13.2): dish(p, 1.6, .8, .5+k*.7)
    p.done(root); e = empty('Mdc', root, (*c, z+.4)); a, b, H = 13., 10., 7.2; p = Part('MdcRoom')
    p.quad('m_carpet', (-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)); p.quad('m_ceil', (-a, b, H), (a, b, H), (a, -b, H), (-a, -b, H)); p.quad('m_wall', (a, b, 0), (-a, b, 0), (-a, b, H), (a, b, H)); p.quad('m_wall', (-a, -b, 0), (a, -b, 0), (a, -b, H), (-a, -b, H)); p.quad('m_wall', (-a, b, 0), (-a, -b, 0), (-a, -b, H), (-a, b, H)); p.quad('m_wall', (a, -b, 0), (a, b, 0), (a, b, H), (a, -b, H))
    for x in (-9.2, -4.6, 0, 4.6, 9.2):
        for y in (-7, -3.2, .6, 4.4): p.box('b_lamp', x-.7, x+.7, y-.12, y+.12, H-.05, H-.02)
    for s in (-1, 1):
        for y in np.arange(-b+1, b, 2.4): p.box('m_desk2', min(s*a, s*(a-.12)), max(s*a, s*(a-.12)), y, y+1.8, .9, 5.4)
    p.box('m_desk2', -11.6, 11.6, b-.5, b-.05, 1.5, 6.5)
    for n, x0, x1 in (('ScreenMain', -4.6, 4.6), ('ScreenL', -11.3, -4.9), ('ScreenR', 4.9, 11.3)): sc = Part(n); h = (x1-x0)*9/16 if n == 'ScreenMain' else 5.175*.84; y0 = 1.62 if n == 'ScreenMain' else 1.9; sc.add('screen', [(x0, b-.52, y0), (x1, b-.52, y0), (x1, b-.52, min(6.4, y0+h)), (x0, b-.52, min(6.4, y0+h))], [[0, 1, 2, 3]], uv=[(0, 0), (1, 0), (1, 1), (0, 1)]); sc.done(e)
    m = Part('Monitors'); g = np.random.default_rng(4)
    for r in range(4):      # 뒤로 갈수록 높아지는 책상 네 줄
        y, z0 = 4.2-r*3.5, r*.32; p.box('m_carpet', -a, a, -b, y+1.5, z0-.32, z0) if r else None
        for s in (-1, 1): p.box('m_desk', min(s*.9, s*10.6), max(s*.9, s*10.6), y-.45, y+.45, z0+.70, z0+.75); p.box('m_desk2', min(s*.9, s*10.6), max(s*.9, s*10.6), y+.38, y+.45, z0, z0+1.02); [p.box('m_desk2', s*x-.03, s*x+.03, y-.4, y+.4, z0, z0+.7) for x in (.95, 4.1, 7.3, 10.55)]
        for x in SEATS:
            for o in (-.34, .34):
                xc = x+o; p.box('m_desk2', xc-.31, xc+.31, y+.10, y+.14, z0+.86, z0+1.25); p.box('m_desk2', xc-.03, xc+.03, y+.12, y+.18, z0+.75, z0+.95); p.box('m_desk2', xc-.12, xc+.12, y+.04, y+.24, z0+.75, z0+.765); k = int(g.integers(0, 8)); u, v = (k % 4)/4, (k//4)/2; m.add('mon', [(xc-.295, y+.095, z0+.875), (xc+.295, y+.095, z0+.875), (xc+.295, y+.095, z0+1.235), (xc-.295, y+.095, z0+1.235)], [[0, 1, 2, 3]], uv=[(u, v), (u+.25, v), (u+.25, v+.5), (u, v+.5)])
            p.box('b_steel', x-.2, x+.2, y-.22, y-.08, z0+.752, z0+.765); p.box('b_in', x+.34, x+.55, y-.28, y+.0, z0+.752, z0+.757)
            with p.at(x, y-.75, z0): p.box('m_desk2', -.25, .25, -.24, .24, .40, .48); p.box('m_desk2', -.23, .23, -.30, -.24, .52, 1.0); p.tube('b_steel', (0, 0, .08), (0, 0, .4), .03, 8); [p.beam('m_desk2', (0, 0, .07), (.28*cos(t), .28*sin(t), .05), .05) for t in np.arange(5)*2*pi/5]
    m.done(e); p.done(e)
SEATS = [-9.6, -7.8, -6.0, -4.2, -2.4, 2.4, 4.2, 6.0, 7.8, 9.6]
def dish(p, r, tilt, az):
    """접시 안테나: 받침, 갈래, 접시"""
    p.tube('n_white', (0, 0, 0), (0, 0, r*.7), r*.28, 14); d = A3((cos(az)*cos(tilt), sin(az)*cos(tilt), sin(tilt))); o = A3((0, 0, r*1.15)); s = A3((-sin(az), cos(az), 0)); [p.beam('n_white', o+s*k*r*.36-(0, 0, r*.6), o+s*k*r*.36, r*.12, r*.3) for k in (-1, 1)]; P = [(r*.32*(t*t), max(.01, r*t)) for t in np.linspace(0, 1, 7)]
    p.lathe('n_white', o, d, P, 28); p.lathe('b_wall2', o+d*.03, d, P[::-1], 28); [p.beam('b_steel', o+d*r*.32+(s*cos(t)+np.cross(d, s)*sin(t))*r*.96, o+d*r*.86, r*.03, cap=False) for t in (.5, 2.6, 4.7)]; p.tube('n_white', o+d*r*.78, o+d*r*.95, r*.09, 10)
# 과학관 둘레의 자리는 큰길을 기준으로 잡는다: u는 길을 따라 동남쪽, v는 공원(바다) 쪽
YARD = (-1527., 2518., -.6121)
PARK = [(27, 3.1), (172, 3.1), (166, 58), (141, 86), (116, 108), (60, 114), (46, 92), (27, 88)]
FORE = [(43, -3.1), (122, -3.1), (123, -36), (118, -57), (109, -70), (98, -82), (87, -87), (70, -82), (51, -71), (45, -62), (40, -45), (38, -26)]
CAR_LOT = [(-1465, 2606), (-1518, 2554), (-1532, 2531), (-1524, 2524), (-1511, 2520), (-1504, 2529), (-1488, 2531), (-1443, 2598), (-1453, 2596)]
def yard_xy(u, v): x, y, a = YARD; return x+u*cos(a)-v*sin(a), y+u*sin(a)+v*cos(a)
def yard_uv(x, y): x0, y0, a = YARD; x, y = x-x0, y-y0; return x*cos(a)+y*sin(a), -x*sin(a)+y*cos(a)
def yards(): return [[yard_xy(*q) for q in P] for P in (PARK, FORE)]+[CAR_LOT]
def disk(c, r, n=48, a0=0., a1=2*pi): return [(c[0]+r*cos(a0+(a1-a0)*i/n), c[1]+r*sin(a0+(a1-a0)*i/n)) for i in range(n if a1-a0 > 6.28 else n+1)]
def annulus(p, m, c, r0, r1, z, n=64, a0=0., a1=2*pi):
    A, B = ([(c[0]+r*cos(a0+(a1-a0)*i/n), c[1]+r*sin(a0+(a1-a0)*i/n), z) for i in range(n+1)] for r in (r0, r1)); p.grid(m, [A, B], False)
def curb(p, P, z, w=.16, h=.12, m='curb', closed=True): [p.beam(m, (*a, z+h/2), (*b, z+h/2), w, h, cap=False) for a, b in zip(P, P[1:]+(P[:1] if closed else []))]
def lane(p, m, P, w, z):
    """가운데 줄 P를 따라가는 길과 양쪽의 흰 경계석"""
    A = A3(P); d = np.gradient(A, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1)/np.hypot(*d.T)[:, None]*w/2; p.grid(m, [[(*(a+b), z) for a, b in zip(A, n)], [(*(a-b), z) for a, b in zip(A, n)]], False); [curb(p, [tuple(a+s*b) for a, b in zip(A, n)], z-.03, closed=False) for s in (-1, 1)]
def bez(a, b, c, n=14): return [tuple((1-t)**2*A3(a)+2*t*(1-t)*A3(b)+t*t*A3(c)) for t in np.linspace(0, 1, n)]
def bed(p, P, hedge=True, flower='flower'):
    """화단: 경계석, 흙, 꽃, 둘레의 낮은 생울타리"""
    c = np.mean(A3(P), 0); inn = lambda k: [tuple(c+(A3(a)-c)*k) for a in P]; curb(p, P, .02, .22, .26, 'curb'); flat(p, 'soil', P, .16)
    if hedge: A, B_ = inn(.95), inn(.80); n = len(P); p.add('hedge', [(*a, .15) for a in A]+[(*a, .62) for a in A]+[(*a, .62) for a in B_]+[(*a, .15) for a in B_], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+[[i+n, (i+1) % n+n, (i+1) % n+2*n, i+2*n] for i in range(n)]+[[i+2*n, (i+1) % n+2*n, (i+1) % n+3*n, i+3*n] for i in range(n)])
    flat(p, flower, inn(.76 if hedge else .92), .36); curb(p, inn(.76 if hedge else .92), .1, .02, .26, flower)
def board(p, u, v, a, title, sub=None, w=1.7):
    """안내판: 두 다리와 비스듬한 판"""
    with p.at(u, v, 0, a):
        [p.box('b_steel', s*w*.38-.04, s*w*.38+.04, -.04, .04, 0, 1.0) for s in (-1, 1)]; o, U = A3((0, -.10, 1.2)), unit((0, .5, .86)); N = np.cross((1, 0, 0), U); f = lambda x, y, d=.05: o+A3((x, 0, 0))+U*y+N*d; p.add('board', [f(x, y, d) for d in (-.03, .05) for x, y in ((-w/2, -.48), (w/2, -.48), (w/2, .48), (-w/2, .48))], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
        p.text('n_white', title, f(0, .26), (1, 0, 0), U, .17); [p.quad('n_white', *[f(x, y, .058) for x, y in ((-w*.40, .02-k*.12), (w*(.40-.22*(k == 3)), .02-k*.12), (w*(.40-.22*(k == 3)), .055-k*.12), (-w*.40, .055-k*.12))]) for k in range(4)]
def garden(root, z):
    """과학관 앞 공원과 앞마당: 잔디, 붉은 포장 길, 둥근 돌 광장, 화단, 안내판, 주차장"""
    e = empty('Garden', root); p = Part('GardenM'); g = np.random.default_rng(3); C, Q = yard_uv(*NARO_AT), (82., -42.)      # C 나로호 모형, Q 앞마당의 둥근 광장
    flat(p, 'asphalt', CAR_LOT, z+.05); p.add('asphalt', [(*a, z+q) for q in (-1.2, .05) for a in ccw(CAR_LOT)], [[i, (i+1) % 9, (i+1) % 9+9, i+9] for i in range(9)]); ex, ey = cos(.886), sin(.886)
    for off, n in ((6.2, 27), (-6.2, 27), (-11.4, 19)):
        for k in range(n+1): t = 26+k*2.7-1.35; o = lambda q: (-1527+ex*t-ey*q, 2518+ey*t+ex*q, z+.075); p.beam('n_white', o(off-2.4), o(off+2.4), .10, .01, cap=False)
    with p.at(*YARD[:2], z, YARD[2]):
        for P in (PARK, FORE): n = len(P); p.add('soil', [(*a, q) for q in (-1.2, .02) for a in ccw(P)], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)])
        flat(p, 'lawn', PARK, .02); flat(p, 'plaza', FORE, .02)
        # 공원: 길가의 붉은 보도, 가운데 큰 길, 모형 둘레의 둥근 마당, 바닷가로 도는 산책길
        flat(p, 'redway', [(27, 3.1), (172, 3.1), (171, 9.4), (C[0]+12, 9.4), (C[0]+6, 16), (C[0]+6, 60), (C[0]-6, 60), (C[0]-6, 16), (C[0]-12, 9.4), (27, 9.4)], .06); [curb(p, q, .03, closed=False) for q in ([(27, 9.4), (C[0]-12, 9.4), (C[0]-6, 16), (C[0]-6, 58.5)], [(171, 9.4), (C[0]+12, 9.4), (C[0]+6, 16), (C[0]+6, 58.5)], [(27, 3.35), (172, 3.35)], [(43, -3.35), (122, -3.35)])]
        flat(p, 'redway', disk(C, 19.6, 72), .07); annulus(p, 'plaza', C, 8.6, 13.5, .08); annulus(p, 'plaza2', C, 13.5, 13.9, .085); annulus(p, 'plaza2', C, 16.8, 17.0, .085); [curb(p, disk(C, 19.6, 48, a+.33, a+w-.33), .04, closed=False) for a, w in ((-pi/2, pi/2+.35), (.35, pi-.7), (pi-.35, pi/2+.35))]
        lane(p, 'redway', bez((C[0]+18.4, C[1]+7), (136, 78), (150, 48))+bez((150, 48), (156, 26), (152, 9.6))[1:], 3.6, .055); lane(p, 'redway', bez((C[0]-18.4, C[1]+7), (54, 88), (42, 70))+bez((42, 70), (31, 52), (33, 9.6))[1:], 3.6, .055)
        for k in range(8): p.box('n_stone', C[0]-.7, C[0]+.7, 17+k*5-.3, 17+k*5+.3, .05, .47)
        for s in (-1, 1): bed(p, disk((C[0]+s*21, 30), 4.2, 24), flower='flower' if s < 0 else 'flower2'); bed(p, disk((C[0]+s*36, 21), 2.8, 20), flower='flower3'); bed(p, [(C[0]+s*x, y) for x, y in ((8, 40), (11, 40), (11, 55), (8, 55))][::s], flower='flower2' if s < 0 else 'flower3')
        n = 40; bed(p, disk(C, 8.5, n), flower='flower'); p.lathe('n_stone', (*C, 0), (0, 0, 1), [(0, 6.0), (.55, 6.0), (.55, 5.4), (.62, 5.4), (1.0, 4.4), (1.0, .01)], 48, False)
        for u, v, a, t in ((C[0]-4.2, C[1]-15.4, 0, '나로호 KSLV-I'), (C[0]+17.6, C[1]-14.6, .75, '과학로켓'), (C[0]-9.5, 12.6, 0, '우주과학관 안내'), (C[0]-17, C[1]+14.6, -2.4, '발사대는 이쪽')): board(p, u, v, a, t)
        # 과학로켓 모형: 1단형, 2단형, 액체 로켓
        for i, (u, v, h, r) in enumerate(((C[0]+27, C[1]-9, 6.7, .21), (C[0]+31, C[1]-11, 11.1, .21), (C[0]+27.5, C[1]-17, 14., .5))):
            with p.at(u, v, 0):
                p.lathe('n_stone', (0, 0, 0), (0, 0, 1), [(0, 1.6), (.35, 1.6), (.35, .01)], 24, False); p.tube('b_steel', (0, 0, .35), (0, 0, .8), r*.8, 14); p.lathe('n_white', (0, 0, .8), (0, 0, 1), [(0, r), (h*.80, r), (h*.88, r*.72), (h*.95, r*.36), (h, .01)], 24)
                for a in np.arange(4)*pi/2+.4: V = [(q*cos(a)-s*sin(a), q*sin(a)+s*cos(a), .8+zz) for s in (-.02, .02) for q, zz in ((r*.98, .05), (r+.28+r*.9, .0), (r+.28+r*.9, .5+r), (r*.98, 1.1+r))]; p.add('n_red' if i < 2 else 'n_white', V, [[0, 1, 2, 3], [7, 6, 5, 4]]+[[(j+1) % 4, j, j+4, (j+1) % 4+4] for j in range(4)])
                for zz in ((.30, .34), (.48, .5)) if i < 2 else (): p.lathe('n_red', (0, 0, .8), (0, 0, 1), [(h*zz[0], r+.006), (h*zz[1], r+.006)], 24)
                if i == 2: [p.lathe('n_red', (0, 0, .8), (0, 0, 1), [(q, r+.008), (q+.12, r+.008)], 28) for q in (4.0, 6.0, 9.6)]; [patch(p, 'n_red', r, a, a+.18, q+.12, q+1.5, 2, lift=.008) for q in (2.5, 4.5) for a in np.arange(12)*pi/6]
        for u, v in ((138, 18), (150, 74)):      # 전시용 접시 안테나
            with p.at(u, v, 0): p.lathe('n_stone', (0, 0, 0), (0, 0, 1), [(0, 2.2), (.4, 2.2), (.4, .01)], 28, False)
            with p.at(u, v, .4): dish(p, 2.6, .75, 1.9)
        # 앞마당: 둥근 광장의 짙은 동심원, 양쪽 잔디와 화단, 길 건너는 줄무늬
        for r in (5., 9., 13., 17., 21.): annulus(p, 'plaza2', Q, r, r+.7, .035, 72)
        for k in range(12): a = k*pi/6+.26; p.beam('plaza2', (Q[0]+5.7*cos(a), Q[1]+5.7*sin(a), .03), (Q[0]+21*cos(a), Q[1]+21*sin(a), .03), .4, .012, cap=False)
        bed(p, disk(Q, 3.4, 28), flower='flower2')
        for P in ([(46, -7.5), (71, -7.5), (71, -16), (64, -23), (58, -33), (57, -44), (49, -52), (45, -44), (42, -27)], [(94, -7.5), (119, -7.5), (119, -30), (109, -34), (106, -27), (99, -19), (94, -16)]): flat(p, 'lawn', P, .06); curb(p, P, .03)
        bed(p, disk((60, -14), 2.6, 20), flower='flower'); bed(p, disk((108, -14), 2.8, 20), flower='flower3')
        for k in range(8): v = -2.95+k*.74; p.box('n_line', C[0]-2.6, C[0]+2.6, v-.2, v+.2, .115, .135, bottom=False)
        for u, m in ((76.6, 'n_red'), (80.2, 'n_blue2'), (83.8, 'n_red'), (87.4, 'n_blue2')):      # 네모난 문 모양의 조형물
            with p.at(u, -21.5+.5*(m == 'n_red'), .02, .12): [p.box(m, x-.16, x+.16, y-.16, y+.16, 0, 3.) for x in (-1.5, 1.5) for y in (-1.1, 1.1)]; [p.box(m, -1.66, 1.66, y-.16, y+.16, 3., 3.32) for y in (-1.1, 1.1)]; [p.box(m, x-.16, x+.16, -.94, .94, 3., 3.32) for x in (-1.5, 1.5)]
        for k in range(3): p.tube('b_steel', (70+k*1.8, -20, 0), (70+k*1.8, -20, 9), .06, 8, .035); p.lathe('b_steel', (70+k*1.8, -20, 0), (0, 0, 1), [(0, .3), (.3, .3), (.3, .01)], 12, False)
        board(p, 74.5, -9.5, 0, '우주과학관', w=2.2)
    p.done(e)
NARO_AT = (-1414.6, 2533.2)
def museum(root, B):
    """우주과학관: 오목하게 휜 유리 본관, 지붕보다 높은 유리 입구 탑, 북쪽의 흰 상자, 남동쪽의 은빛 돔. 돔과 본관은 다리로 이어진다"""
    z, q = B[MUSEUM]; p = Part('Museum'); main, dome = q[13:69], q[:13]+q[69:]; H = 11.4; W = lambda P: [tuple(a) for a in P]; EPS = .04
    def wall(a, b, z0, z1, m='b_wall'): p.quad(m, (*a, z+z0), (*b, z+z0), (*b, z+z1), (*a, z+z1))
    def face(a, b):      # 바깥에서 볼 때 왼쪽이 a인 벽의 자리: u 벽을 따라, y 높이, o 밖으로
        a, b = A3(a), A3(b); L = np.hypot(*(b-a)); d = (b-a)/L; n = A3((d[1], -d[0])); return L, lambda u, y, o=EPS: (*(a+d*u+n*o), z+y)
    north = {(i, i+1) for i in range(42, 49)}; glass = {(i, i+1) for i in range(49, 57)} | {(i, i+1) for i in range(60, 68)}
    roof = ccw(main); flat(p, 'b_roof', roof, z+H)
    for k in range(13, 69):      # 지도의 차례는 시계 방향이라 거꾸로 세운다
        b, a = q[k], q[k+1 if k < 68 else 13]; L, f = face(a, b); key = (k, k+1); hh = H+3.2 if key in north else H
        if key in glass:
            p.quad('b_curtain', f(0, 0, -.02), f(L, 0, -.02), f(L, H, -.02), f(0, H, -.02)); n = max(1, round(L/1.9)); [p.beam('b_mull', f(L*i/n, 0, .06), f(L*i/n, H, .06), .09, .16, cap=False) for i in range(n+1)]; [p.beam('b_mull', f(0, y, .05), f(L, y, .05), .09, .10, cap=False) for y in (.12, 2.6, 7.6, 9.4)]; p.beam('b_wall', f(0, 5.0, .05), f(L, 5.0, .05), .95, .22, cap=False)
            p.quad('b_wall', f(-.2, H, 1.7), f(L+.2, H, 1.7), f(L+.2, H, -.3), f(-.2, H, -.3)); p.quad('b_wall', f(-.2, H+.75, 1.7), f(L+.2, H+.75, 1.7), f(L+.2, H+.75, -.3), f(-.2, H+.75, -.3)); p.quad('b_wall', f(-.2, H, 1.7), f(L+.2, H, 1.7), f(L+.2, H+.75, 1.7), f(-.2, H+.75, 1.7))
            for i in range(0, n, 3): p.tube('b_wall', f(L*(i+.5)/n, 0, 1.25), f(L*(i+.5)/n, H, 1.25), .22, 12, cap=False)
        elif key in north:
            p.quad('b_dark', f(0, -1.5, -.9), f(L, -1.5, -.9), f(L, 3.4, -.9), f(0, 3.4, -.9)); p.quad('b_wall', f(0, 3.4, 0), f(L, 3.4, 0), f(L, hh, 0), f(0, hh, 0)); p.quad('b_wall2', f(0, 3.4, 0), f(L, 3.4, 0), f(L, 3.4, -1.), f(0, 3.4, -1.)); n = max(1, round(L/4)); [p.tube('b_wall', f(L*i/n, -1.5, -.3), f(L*i/n, 3.4, -.3), .28, 12, cap=False) for i in range(n+1)]; [p.beam('b_seam', f(0, y), f(L, y), .035, cap=False) for y in (5.2, 7., 8.8, 10.6, 12.4)]; [p.beam('b_seam', f(u, 3.4), f(u, hh), .035, cap=False) for u in np.arange(1.8, L, 1.8)]; p.beam('b_wall', f(0, hh+.25, 0), f(L, hh+.25, 0), .5, .4)
            if L > 6: p.quad('b_blue', f(.8, 9.2, .05), f(L-.8, 9.2, .05), f(L-.8, 12.6, .05), f(.8, 12.6, .05)); [p.beam('b_steel', f(.8, y, .12), f(L-.8, y, .12), .05, .12, cap=False) for y in np.arange(9.4, 12.7, .4)]; [p.quad('b_blue', f(u, 5.4, .05), f(u+1., 5.4, .05), f(u+1., 7.2, .05), f(u, 7.2, .05)) for u in np.arange(1.4, L-1.6, 2.4)]
        else:
            p.quad('b_wall', f(0, -2, 0), f(L, -2, 0), f(L, H, 0), f(0, H, 0)); p.beam('b_wall', f(0, H+.35, 0), f(L, H+.35, 0), .4, .7); [p.beam('b_seam', f(0, y), f(L, y), .035, cap=False) for y in (2.4, 4.8, 7.2, 9.6)]
            if L > 4: [p.quad('b_blue', f(.6, y), f(L-.6, y), f(L-.6, y+1.5), f(.6, y+1.5)) for y in (2.7, 7.5)]; [p.beam('b_mull', f(u, y, .06), f(u, y+1.5, .06), .07, cap=False) for y in (2.7, 7.5) for u in np.arange(.6, L-.5, 1.7)]
    # 북쪽 상자의 지붕과, 본관 지붕 위의 채광창과 기계
    P = q[41:51]+[(-1536., 2462.)]; flat(p, 'b_roof', ccw(P), z+H+3.2); a, b = q[50], (-1536., 2462.); [wall(s, t, H, H+3.2, 'b_wall2') for s, t in ((a, b), (b, q[41]))]
    for i in range(6): t = .35+i*.32; c = A3((-1492., 2424.))+A3((-cos(t), -sin(t)))*49; p.box('b_steel', c[0]-1.4, c[0]+1.4, c[1]-1.2, c[1]+1.2, z+H, z+H+1.5)
    # 입구 탑: 짙은 유리에 별과 로켓을 그린 큰 그림, 이름, 차양과 문, 넓은 계단과 경사로
    b, a = A3(q[59]), A3(q[60]); L, f = face(a, b); D_ = -7.; T = 18.; [p.quad('b_wall', *Q_) for Q_ in ([f(0, 0, D_), f(0, 0, 1.2), f(0, T, 1.2), f(0, T, D_)], [f(L, 0, 1.2), f(L, 0, D_), f(L, T, D_), f(L, T, 1.2)], [f(L, 0, D_), f(0, 0, D_), f(0, T, D_), f(L, T, D_)], [f(0, T, 1.2), f(L, T, 1.2), f(L, T, D_), f(0, T, D_)])]
    p.quad('b_blue', f(.5, .9, 1.0), f(L-.5, .9, 1.0), f(L-.5, 4.7, 1.0), f(.5, 4.7, 1.0)); p.quad('poster', f(.5, 5.4, 1.1), f(L-.5, 5.4, 1.1), f(L-.5, T-.5, 1.1), f(.5, T-.5, 1.1)); [p.beam('b_wall', *s, .5, .5) for s in ((f(.25, 0, 1.15), f(.25, T, 1.15)), (f(L-.25, 0, 1.15), f(L-.25, T, 1.15)), (f(0, T-.25, 1.15), f(L, T-.25, 1.15)))]; R, N = A3(f(1, 0))-A3(f(0, 0)), A3(f(0, 0, 1.))-A3(f(0, 0, 0.)); O = lambda u, y, o=1.12: A3(f(u, y, o))
    g = np.random.default_rng(8); [p.quad('n_white', *[O(u+x, y+w) for x, w in ((-r, 0), (0, -r), (r, 0), (0, r))]) for u, y, r in zip(g.uniform(.9, L-.9, 60), g.uniform(8.2, T-1, 60), g.uniform(.03, .09, 60))]
    p.add('poster2', [O(L*.5+(3.1+(j % 2)*.0)*cos(t)*(.98 if j else .0)*k_, 11.6+3.1*sin(t)*k_*(1 if j else 0), 1.125) for j, k_ in ((0, 0), (1, 1)) for t in np.linspace(0, 2*pi, 33)], [[i, 33+i, 34+i] for i in range(32)]); p.add('n_white', [O(L*.5+x, y, 1.14) for x, y in ((-.42, 8.8), (.42, 8.8), (.42, 13.2), (.30, 14.2), (0, 15.2), (-.30, 14.2), (-.42, 13.2))], [list(range(7))]); [p.add('n_red', [O(L*.5+s*x, y, 1.14) for x, y in ((.42, 8.8), (1.0, 8.5), (.42, 10.2))], [[0, 1, 2][::s]]) for s in (-1, 1)]
    p.text('n_white', '우주과학관', O(L*.5, 6.6), R, (0, 0, 1), 1.35, depth=.03)
    [p.beam('b_mull', f(u, .9, 1.06), f(u, 4.7, 1.06), .09, cap=False) for u in np.arange(.5, L, 1.24)]; p.beam('b_mull', f(.5, 3.3, 1.06), f(L-.5, 3.3, 1.06), .09, cap=False); p.quad('b_wall', f(1, 5.1, 4.6), f(L-1, 5.1, 4.6), f(L-1, 5.1, 1.0), f(1, 5.1, 1.0)); p.quad('b_wall', f(1, 4.8, 4.6), f(L-1, 4.8, 4.6), f(L-1, 4.8, 1.0), f(1, 4.8, 1.0)); [p.quad('b_wall', f(u0, 4.8, o0), f(u1, 4.8, o1), f(u1, 5.1, o1), f(u0, 5.1, o0)) for u0, u1, o0, o1 in ((1, L-1, 4.6, 4.6), (1, 1, 1., 4.6), (L-1, L-1, 4.6, 1.))]; [p.tube('b_steel', f(u, .9, 4.2), f(u, 4.8, 4.2), .12, 12, cap=False) for u in (1.5, L-1.5)]
    for k in range(6): o1 = 8.6-k*.4 if k else 9.; y1 = .9-k*.15; o = 5.6+k*.4; p.add('n_stone', [f(u, y, w) for y in (-.2, y1) for u, w in ((-2.5, 1.), (-2.5, o), (L+2.5, o), (L+2.5, 1.))], [[4, 5, 6, 7], [1, 2, 6, 5], [0, 1, 5, 4], [2, 3, 7, 6]])
    for u in (-2.3, L*.5, L+2.3): p.beam('b_steel', f(u, 1.85, 5.2), f(u, .95, 8.), .06); p.beam('b_steel', f(u, .9, 5.2), f(u, 1.85, 5.2), .05); p.beam('b_steel', f(u, 0, 8.), f(u, .95, 8.), .05)
    p.add('n_stone', [f(L+2.5, 0, 1.), f(L+2.5, 0, 3.), f(L+14, 0, 3.4), f(L+14, 0, 1.8), f(L+2.5, .9, 1.), f(L+2.5, .9, 3.)], [[4, 5, 2, 3], [1, 2, 5]])
    # 돔 영상관: 짙은 갈색 받침 건물 위에 세모난 은빛 판으로 덮은 돔
    c = A3((-1444.6, 2398.4)); P = ccw(dome); n = len(P); Y = 5.4; flat(p, 'b_deck', P, z+Y)
    for a, b in zip(P, P[1:]+P[:1]):
        L, f = face(a, b); p.quad('b_brown', f(0, -2, -.6), f(L, -2, -.6), f(L, Y, -.6), f(0, Y, -.6)); p.beam('b_brown', f(-.1, Y-.35, .1), f(L+.1, Y-.35, .1), .9, .7); k = max(1, round(L/3.2)); [p.tube('b_brown', f(L*i/k, 0, -.1), f(L*i/k, Y-.6, -.1), .2, 10, cap=False) for i in range(k+1)]
        if L > 3: p.quad('b_blue', f(.3, .5, -.55), f(L-.3, .5, -.55), f(L-.3, Y-1., -.55), f(.3, Y-1., -.55)); [p.beam('b_mull', f(u, .5, -.5), f(u, Y-1., -.5), .06, cap=False) for u in np.arange(.3, L, 1.6)]
        rail(p, 'b_steel', [f(.1, 0, -.3)[:2], f(L-.1, 0, -.3)[:2]], z+Y, 1.1, 1.8, .04)
    R_, n, m = 14.6, 44, 13; t0 = -.30; G = [[(*(c+A3((cos((i+.5*(j % 2))/n*2*pi), sin((i+.5*(j % 2))/n*2*pi)))*R_*cos(t)), z+Y+R_*sin(-t0)+R_*sin(t)) for i in range(n)] for j in range(m) for t in [t0+(pi/2-t0)*j/m]]+[[(*c, z+Y+R_*sin(-t0)+R_)]*n]; V = [v for r in G for v in r]; F = []
    for j in range(m):
        for i in range(n):
            a, b, d, e = j*n+i, j*n+(i+1) % n, (j+1)*n+i, (j+1)*n+(i+1) % n
            if j == m-1: F.append([a, b, d]); continue
            F += [[a, b, d], [b, e, d]] if j % 2 == 0 else [[a, e, d], [a, b, e]]
    p.add('dome', V, F); K = A3((*c, z+Y+R_*sin(-t0))); done = set()
    for f_ in F:
        for a, b in zip(f_, f_[1:]+f_[:1]):
            if (min(a, b), max(a, b)) in done or np.allclose(V[a], V[b]): continue
            done.add((min(a, b), max(a, b))); s, t = A3(V[a]), A3(V[b]); w = unit(np.cross(unit(t-s), unit((s+t)/2-K)))*.035; o = unit((s+t)/2-K)*.03; p.add('b_seam', [s-w+o, t-w+o, t+w+o, s+w+o], [[0, 1, 2, 3]])
    p.lathe('b_wall2', (*c, z+Y), (0, 0, 1), [(0, 15.0), (.7, 15.0), (.7, 14.0)], 48, False)
    s, t = A3((-1457.2, 2399.6, z+9.4)), A3((-1480.5, 2395.2, z+9.4)); p.tube('silver', s, t, 2.5, 28); d = unit(t-s); [p.lathe('b_seam', s+d*x, d, [(0, 2.53), (.1, 2.53)], 28, False) for x in np.arange(1.5, np.linalg.norm(t-s), 2.4)]; [p.tube('b_wall', (*(s+d*x)[:2], z), (*(s+d*x)[:2], z+7.1), .35, 12, cap=False) for x in (6., 12.)]
    L, f = face(dome[3], dome[2]); p.text('n_white', '돔영상관', f(L*.62, Y-.35, .58), A3(f(1, 0))-A3(f(0, 0)), (0, 0, 1), .62, depth=.02)      # 돔 앞의 계단과 이름
    for k in range(12): h = Y*(12-k)/12; p.add('b_deck', [f(u, y, o) for y in (0, h) for u, o in ((3, k*.42), (3, (k+1)*.42), (9, (k+1)*.42), (9, k*.42))], [[4, 5, 6, 7], [1, 2, 6, 5], [0, 1, 5, 4], [2, 3, 7, 6]])
    [p.beam('b_steel', f(u, Y+1., 0), f(u, 1., 5.), .06) for u in (3, 6, 9)]; [p.beam('b_steel', f(u, Y*(1-o/5.), o), f(u, Y*(1-o/5.)+1., o), .05) for u in (3, 6, 9) for o in (0, 1.7, 3.4, 5.)]; p.done(root); garden(root, z)
    # 나로호 실물 크기 모형: 받침 위의 높이 33.5m. 위로 갈수록 가늘어진다. 기관의 표지는 넣지 않았다
    p = Part('Naro'); r0, r1, Z = 1.45, .99, 1.0
    with p.at(*NARO_AT, z):
        body = lambda m, P: p.lathe(m, (0, 0, Z), (0, 0, 1), P, 56); body('n_white', [(0, r0), (25.4, r0)]); ribs(p, 'n_white', r0, Z+.1, Z+4.8, 56, .07, .04); ribs(p, 'n_white', r0, Z+25.5, Z+28.2, 48, .07, .05, r1=r1); body('n_white', [(25.4, r0+.02), (25.5, r0+.02), (28.2, r1+.02), (28.3, r1)]); body('n_grey', [(28.3, r1+.012), (28.7, r1+.012)]); body('n_white', [(28.7, r1), (31.0, r1), (31.6, .90), (32.6, .56), (33.2, .30), (33.45, .12), (33.5, .01)]); [body('n_seam', [(h, r+.006), (h+.05, r+.006)]) for h, r in ((4.95, r0), (9.6, r0), (14.4, r0), (19.4, r0), (25.3, r0+.02), (31.0, r1))]; p.lathe('n_grey', (0, 0, Z), (0, 0, 1), [(0, 1.7), (.12, 1.7), (.12, 1.4)], 48, False)
        for a in np.arange(4)*pi/2+.3: V = [(r*cos(a)-s*sin(a), r*sin(a)+s*cos(a), Z+h) for s in (-.05, .05) for r, h in ((1.44, 2.1), (2.35, 2.1), (2.35, 2.9), (1.44, 4.3))]; p.add('n_white', V, [[0, 1, 2, 3], [7, 6, 5, 4]]+[[(i+1) % 4, i, i+4, (i+1) % 4+4] for i in range(4)])
        for a in (.95, 3.6): p.lathe('n_white', (1.47*cos(a), 1.47*sin(a), Z+5.), (0, 0, 1), [(0, .02), (.3, .10), (20., .10), (20.3, .02)], 8)
        for a in (NARO_FACE, NARO_FACE+pi): wrap(p, 'r_ink', 'KOREA', Z+17.4, a, .95, r0, gap=1.22); wrap(p, 'r_ink', '나로호', Z+10.6, a, .72, r0, gap=.95); rocket.flag(p, a, Z+23.6, 1.7, r0+.012)
    p.done(root)
NARO_FACE = .55
def others(root, B, D):
    G = {814352678: (12, 'office'), 814352680: (15, 'panel'), 814352681: (15, 'panel'), 916800261: (12, 'office'), 995819953: (13, 'office'), 1003630975: (14, 'panel'), 1003630976: (10, 'panel'), 1003630977: (9, 'panel'), 1003630978: (9, 'panel'), 1003630979: (12, 'panel'), 1003630980: (18, 'panel'), 1003630982: (9, 'panel'), 1003630983: (10, 'panel'), 1003630984: (12, 'panel'), 1003630985: (13, 'panel'), 1003887476: (20, 'panel'), 1003887477: (12, 'panel'), 1003887478: (9, 'panel'), 1003887479: (8, 'panel'), 1003887483: (7, 'office'), 1003887487: (7, 'office'), 1005352239: (6, 'office')}
    p = Part('Buildings')
    for i, (h, s) in G.items(): z, q = B[i]; bldg(p, q, z, h, s, wall='b_wall' if i % 2 else 'b_wall2')
    z, q = B[1003630981]; p.tube('white', (*np.mean(q, 0), z), (*np.mean(q, 0), z+7), 3.6, 28); z, q = B[WATER]; c = np.mean(q, 0); r = np.ptp(np.array(q), 0).mean()/2; p.tube('white', (*c, z-1), (*c, z+9), r, 40); p.lathe('b_wall2', (*c, z), (0, 0, 1), [(9, r+.1), (9.5, r+.1), (10.6, .1)], 40); rail(p, 'galv', [(c[0]+r*cos(t), c[1]+r*sin(t)) for t in np.linspace(0, 2*pi, 25)], z+9.5, step=3)
    c = B[1003630980][1]; c = np.mean(c, 0); z = B[1003630980][0]; p.box('b_wall2', c[0]-9, c[0]+9, c[1]-6, c[1]+6, z+18, z+34); p.box('concrete', c[0]-30, c[0]-24, c[1]-20, c[1]-8, z-1, z+7)      # 엔진 시험동의 높은 부분
    z = B[MCC][0]; p.box('concrete', -318, -296, 1700, 1722, z-.5, z+.15)
    with p.at(-307, 1711, z+.15): p.tube('b_wall', (0, 0, 0), (0, 0, 5), 3.4, 24); dish_at(p, 5., 5.5)
    p.lathe('n_white', (-283, 1735, z), (0, 0, 1), [(0, 3.2), (3.2, 3.2)]+[(3.2+4*sin(t)+2.4, max(.02, 4*cos(t))) for t in np.linspace(-.64, pi/2, 11)], 28); p.done(root)
def dish_at(p, z, r):
    with p.at(0, 0, z): dish(p, r, .7, -1.9)
def land(root, D, arr):
    """땅: 5m 칸을 20m로 솎아 만든 메시와 바다. 화면(web)에서는 더 잘게 새로 그리므로 쓰지 않는다"""
    h, cl = arr('h')/20., arr('clear'); x0, y0, S, w, hh = D['near']; k = 4; H = h[::k, ::k]; C = cl[::k, ::k]; n, m = H.shape; asl = D['asl']; p = Part('Land'); ids = {}; V = []; F = {}
    P = D['plat']; px = x0+np.arange(m)*S*k; py = y0+np.arange(n)*S*k
    Q = [P]+yards()
    def inside(x, y): return any(sum((a[1] > y) != (b[1] > y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a, b in zip(P, P[1:]+P[:1])) % 2 for P in Q)
    for j in range(n-1):
        for i in range(m-1):
            q = [(i, j), (i+1, j), (i+1, j+1), (i, j+1)]; z = [H[b, a] for a, b in q]
            if max(z) < -asl-6: continue
            lo = [-.35 if inside(px[a], py[b]) else 0 for a, b in q]; g = max(z)-min(z); t = 'land_bare' if C[j, i] else 'land_rock' if max(z) < -asl+14 or g > 19 else 'land_forest'; ix = []
            for (a, b), zz, l in zip(q, z, lo):
                if (a, b) not in ids: ids[a, b] = len(V); V.append((px[a], py[b], zz+l))
                ix.append(ids[a, b])
            F.setdefault(t, []).append(ix)
    p.v = V; p.uv = [(0., 0.)]*len(V)
    for t, f in F.items(): p.f += f; p.mi += [t]*len(f); p.sm += [True]*len(f)
    p.done(root); p = Part('Roads')
    for kind, w_, c, P_ in D['road']:
        A = A3(P_); d = np.gradient(A[:, :2], axis=0) if len(A) > 1 else None; nn = np.stack([-d[:, 1], d[:, 0]], 1)/np.maximum(1e-6, np.hypot(*d.T))[:, None]*w_/2; p.grid('road', [[(*(a[:2]-b), a[2]+.12), (*(a[:2]+b), a[2]+.12)] for a, b in zip(A[::2] if len(A) > 6 else A, nn[::2] if len(A) > 6 else nn)], False)
    p.done(root); p = Part('Sea'); p.quad('water', (x0-1500, y0-1500, -asl), (x0+w*S+3000, y0-1500, -asl), (x0+w*S+3000, y0+hh*S+1500, -asl), (x0-1500, y0+hh*S+1500, -asl)); p.done(root)
def build(root, D, arr, E=None):
    materials(); B = {i: (z, q) for i, z, q, t in D['bld']}; mab = hall(root, B)
    if E: lying(E, root, mab)
    control(root, B); museum(root, B); others(root, B, D); land(root, D, arr)
