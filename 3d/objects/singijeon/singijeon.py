"""신기전 네 가지와 문종 화차를 만들어 glb, usdz, blend로 내보낸다. bpy 4.5와 numpy가 필요하다.
   python3 singijeon.py    (FAST=1이면 그림을 작게, EXPORT=glb면 glb만, SHOT=파일이면 한 장 그려 봄)
단위 m, x가 쏘는 쪽, z가 위. 원점은 바퀴 축 바로 아래의 땅이다. 치수는 병기도설의 척촌을 1척 30.65cm로 바꾼 것이고, 웹페이지도 이 glb를 읽는다.
겉모습과 부분의 이름을 보여 주는 모형이다. 약통 안은 짜임을 알아볼 만큼만 단순하게 채웠다."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import *
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
C = .3065; SC = bpy.context.scene
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
def empty(n, col, parent=None, loc=(0, 0, 0)): o = bpy.data.objects.new(n, None); o.empty_display_size = .1; o.location = loc; col.objects.link(o); o.parent = parent; return o

# ── 신기전. 원점은 약통의 가운데를 지나는 화살대의 축이고 +x가 앞이다. 약통은 화살대의 아래(-z)에 묶는다
#   L 화살대 길이, r0 r1 앞끝과 뒤끝의 반지름, tl 약통 길이, tr 약통 반지름, gap 화살대 앞끝에서 약통 앞끝까지, fin 깃의 [뒤끝에서의 거리, 길이, 높이], node 마디 사이
KIND = {
    'so': dict(L=3.3 * C, r0=.0036, r1=.0042, tl=.47 * C, tr=.21 * C / 2 / pi, gap=.052, fin=(.035, .125, .0105), node=.19, head=.047, wall=.27),
    'mid': dict(L=4.5 * C, r0=.0043, r1=.0050, tl=.64 * C, tr=.28 * C / 2 / pi, gap=.060, fin=(.045, .160, .0125), node=.21, head=.048, wall=.27),
    'dae': dict(L=17 * C, r0=.1 * C / 2 / pi, r1=.3 * C / 2 / pi, tl=2.225 * C, tr=.96 * C / 2 / pi, gap=-.048, fin=(.55, .78, .030), node=.30, head=0, wall=.30, bomb=(.73 * C, .0375)),
    'san': dict(L=17 * C, r0=.1 * C / 2 / pi, r1=.3 * C / 2 / pi, tl=2.225 * C, tr=.96 * C / 2 / pi, gap=-.048, fin=(.55, .78, .030), node=.30, head=0, wall=.30)}
def hull(R0, r, d, n):
    """약통(반지름 R0, 아래로 d)과 화살대(반지름 r)를 함께 감는 끈의 자리"""
    out = []
    for i in range(n): a = i / n * 2 * pi; u = np.array([sin(a), cos(a)]); out.append(u * r if r > R0 - d * u[1] else u * R0 + (0, -d))
    return out
def rocket(k, col, parent):
    K = KIND[k]; big = k in ('dae', 'san'); L, tl, tr = K['L'], K['tl'], K['tr']; xf = tl / 2 + K['gap']; xb = xf - L; rad = lambda x: K['r0'] + (K['r1'] - K['r0']) * (xf - x) / L; d = tr + rad(0) + .0002; ax = (0, 0, -d); O = {}
    n = 20 if big else 12; NT = 40 if big else 22; h = tl / 2; ir = tr * (1 - K['wall']); D = 1 if big else .29
    def new(nm): O[nm] = Part(f'{k}_{nm}'); return O[nm]
    # 화살대: 마디가 조금 도드라지고 마디 아래에 흰 분이 앉는다
    p = new('shaft'); X, Y, Q = [xb, xb + .0008], [rad(xb) * .82, rad(xb)], [.7, .9]; x = xb + K['node'] * .55; nd = []
    while x < xf - .03: nd.append(x); x += K['node'] * R.uniform(.88, 1.12)
    ev = sorted([(v, 1., 1.) for v in np.linspace(xb + .02, xf - .004, 26 if big else 14) if min([abs(v - q) for q in nd] + [9]) > .02] + [(q + e * D, 1 + b, c) for q in nd for e, b, c in ((-.010, 0, 1.), (-.003, .035, .88), (-.0009, .10, .60), (.0009, .085, .50), (.004, -.012, .98), (.012, 0, 1.1))])
    for v, b, c in ev: X.append(v); Y.append(rad(v) * b); Q.append(c)
    X += [xf - .0008, xf]; Y += [rad(xf), rad(xf) * .85]; Q += [.95, .8]; p.lathe('Bamboo', (0, 0, 0), (1, 0, 0), list(zip(X, Y)), n, c=np.array(Q)); p.lathe('Bamboo', (xf - .0002, 0, 0), (1, 0, 0), [(0, rad(xf) * .86), (.0002, 0)], n, c=.7); p.lathe('Bamboo', (xb + .0002, 0, 0), (-1, 0, 0), [(0, rad(xb) * .83), (0, rad(xb) * .55), (-.02 * (D + .3), rad(xb) * .5), (-.02 * (D + .3), 0)], n, c=np.array([.75, .6, .2, .15]))
    # 쇠촉: 네모난 송곳 꼴. 슴베를 대나무에 박고 힘줄로 감는다
    if K['head']:
        p = new('head'); e = K['head']; r = K['r0']; p.lathe('Steel', (xf - .001, 0, 0), (1, 0, 0), [(0, r * .80), (e * .16, r * .66), (e * .24, r * .80), (e * .30, r * 1.28), (e * .42, r * 1.34), (e * .75, r * .78), (e * .97, r * .12), (e, 0)], 4, flat=True)
        q = [(xf - .024 + i / 80 * .023, *(np.array([sin(i / 80 * 2 * pi * 13), cos(i / 80 * 2 * pi * 13)]) * (r + .0003))) for i in range(81)] if k == 'x' else [(xf - .024 + i / 156 * .023, *(np.array([sin(i / 12 * 2 * pi), cos(i / 12 * 2 * pi)]) * (r + .0003))) for i in range(157)]; p.tube('Rope', q, .0009, 4, c=.95)
    # 약통: 종이를 여러 겹 말아 풀로 붙인 통. 끝을 접어 막는다
    def barrel(p, c, l, r0, r1, a0=0., a1=2 * pi, nn=NT, up=(0, 0, 1), cut=False, seam=True):
        h = l / 2; b = min(.004, r1 * .16); pr = [(-h, r0), (-h, r1 - b), (-h + b * .4, r1 - b * .25), (-h + b, r1)] + [(x, r1 * (1 + .006 * sin(x * 71 + r1 * 900))) for x in np.linspace(-h * .9, h * .9, 9)] + [(h - b, r1), (h - b * .4, r1 - b * .25), (h, r1 - b), (h, r0)]; q = np.array([.7, .85, .95] + [1.] * (len(pr) - 6) + [.95, .85, .7])
        p.lathe('Paper', c, (1, 0, 0), pr, nn, up, q, a0, a1); p.lathe('Paper', c, (1, 0, 0), [(h, r0), (-h, r0)], nn, up, .55, a0, a1)
        if seam and not cut:      # 마지막 겹의 끝
            _, u, t = frame((1, 0, 0), up); w = r1 * 1.0; p.sheet('Paper', [[A3(c) + (x, 0, 0) + (u * cos(g) + t * sin(g)) * (r1 + z) for x in np.linspace(-h * .985, h * .985, 12)] for g, z in ((2.30, .0012 * D), (2.34, .0013 * D), (2.75, .0004 * D), (2.9, -.0001))], [[(x / UV, 3 + j * w / UV / 3) for x in np.linspace(-h, h, 12)] for j in range(4)], c=np.repeat([.62, 1.05, 1.05, 1.], 12))
        if cut:      # 잘린 면. v는 안벽에서 바깥벽까지 0~1이라 겹이 보인다
            _, u, t = frame((1, 0, 0), up)
            for g, f in ((a0, 0), (a1, 1)): e = u * cos(g) + t * sin(g); G = [[A3(c) + (x, 0, 0) + e * r for r in (r0, r1)] for x in ((h, -h) if f else (-h, h))]; p.sheet('PaperCut', G, [[(x / UV, 0), (x / UV, 1)] for x in (-h, h)])
    def disc(p, m, x, s, r, c, cen=ax, a0=0., a1=2 * pi, up=(0, 0, 1), bulge=0., hole=0.): p.lathe(m, A3(cen) + (x, 0, 0), (s, 0, 0), [(0, r), (bulge * .6, r * .7), (bulge, r * .35 if not hole else hole)] + ([(bulge, 0)] if not hole else [(-.012 * D, hole)]), NT, up, c, a0, a1)
    nz = tr * .20; p = new('tube'); barrel(p, ax, tl, ir, tr)
    for s in (-1, 1):      # 접어 넣은 종이 마개. 뒤쪽 가운데에 심지가 나오는 구멍이 있다
        disc(p, 'Paper', s * (h - .004 * D), s, ir, .78, hole=nz if s < 0 else 0)
        for i in range(7): g = i / 7 * 2 * pi + .3; u = np.array([0, cos(g), sin(g)]); v = np.array([0, -sin(g), cos(g)]); x0 = A3(ax) + (s * (h - .0036 * D), 0, 0); p.sheet('Paper', [[x0 + u * ir * .98 + v * ir * .30, x0 + u * ir * .98 - v * ir * .30], [x0 + u * ir * .38 + v * ir * .22 + (s * .0022 * D, 0, 0), x0 + u * ir * .38 - v * ir * .12 + (s * .0022 * D, 0, 0)]][::-s], [[(i, 0), (i, .02)], [(i + .03, 0), (i + .03, .02)]], c=[.55, .95, .95, .8])
    if nz: p.lathe('Powder', A3(ax) + (-h + .003 * D, 0, 0), (-1, 0, 0), [(0, nz), (.0002, 0)], 14)
    # 단면: 보는 쪽(-y, 위)을 잘라 낸 약통과 속
    cu = unit((0, -.80, .60)); a0, a1 = 1.18, 2 * pi - 1.18; F = dict(a0=a0, a1=a1, up=(0, 0, 1))
    def cutlathe(p, m, c, prof, col=1.):      # 보는 쪽을 가운데로 둔 각으로 돌린다
        _, u, t = frame((1, 0, 0)); g0 = np.arctan2(cu @ t, cu @ u); P = A3(prof); p.lathe(m, c, (1, 0, 0), prof, NT, (0, 0, 1), col, g0 + a0, g0 + a1)
        for g, f in ((g0 + a0, 0), (g0 + a1, 1)): e = u * cos(g) + t * sin(g); G = [[A3(c) + (x, 0, 0) + e * r, A3(c) + (x, 0, 0)] for x, r in P]; G = G if f else [q[::-1] for q in G]; p.sheet(m, G, [[(x / UV, r / UV), (x / UV, 0)] if f else [(x / UV, 0), (x / UV, r / UV)] for x, r in P], .95)
    def cutbarrel(p, c, l, r0, r1): _, u, t = frame((1, 0, 0)); g0 = np.arctan2(cu @ t, cu @ u); barrel(p, c, l, r0, r1, g0 + a0, g0 + a1, cut=True)
    p = new('tubecut'); cutbarrel(p, ax, tl, ir, tr); p = new('fillcut'); q = tl * (.090 if big else .10); fr = h - q - (.128 * 1.0 if k == 'san' else (.030 if k == 'mid' else 0))
    cutlathe(p, 'Paper', ax, [(-h + .003 * D, 0), (-h + .003 * D, ir * .985), (-h + q, ir * .985), (-h + q, 0)], .85); cutlathe(p, 'Powder', ax, [(-h + q, 0), (-h + q, ir * .985), (fr, ir * .985), (fr, 0)])
    cutlathe(p, 'Paper', ax, [(fr, 0), (fr, ir * .985), (fr + q * .55, ir * .985), (fr + q * .55, 0)], .85)
    if k == 'san': cutlathe(p, 'Paper', ax, [(h - .008, 0), (h - .008, ir * .985), (h - .001, ir * .985), (h - .001, 0)], .9)
    if k == 'so': cutlathe(p, 'Paper', ax, [(h - q * .45, 0), (h - q * .45, ir * .985), (h - .001, ir * .985), (h - .001, 0)], .9)
    fw = .0030 if big else .0012
    # 앞쪽 발화통과, 약통에서 발화통으로 이어지는 심지
    def bomb(c, l, r, cut):
        i = r * .74
        if cut: cutbarrel(p, c, l, i, r); cutlathe(p, 'Powder', c, [(-l / 2 + l * .1, 0), (-l / 2 + l * .1, i * .985), (l / 2 - l * .1, i * .985), (l / 2 - l * .1, 0)]); [cutlathe(p, 'Paper', c, [(s * l / 2 * .995 + (-l * .1 if s > 0 else 0), 0), (s * l / 2 * .995 + (-l * .1 if s > 0 else 0), i * .985), (s * l / 2 * .995 + (0 if s > 0 else l * .1), i * .985), (s * l / 2 * .995 + (0 if s > 0 else l * .1), 0)], .85) for s in (-1, 1)]
        else: barrel(p, c, l, i, r); [disc(p, 'Paper', s * (l / 2 - .001), s, i, .82, cen=c, bulge=.002 * D) for s in (-1, 1)]
    if k == 'dae':
        l, r = K['bomb']; c = (h + l / 2 + .002, 0, -d); p = new('bomb'); bomb(c, l, r, False); p = new('bombcut'); bomb(c, l, r, True)
    if k == 'mid': l, r = .026, ir * .97; c = (h - l / 2 - .001, 0, -d); p = new('bomb'); bomb(c, l, r, False); p = new('bombcut'); bomb(c, l, r, True)
    if k == 'san':      # 지화와 작은 발화를 묶은 것. 낱개의 수는 추정
        p = new('jihwa'); r = .0125
        for i in range(4): g = i * pi / 2 + pi / 4; c = A3(ax) + (h - .070, cos(g) * r * 1.42, sin(g) * r * 1.42); barrel(p, c - (.012, 0, 0), .094, r * .6, r, nn=16, seam=False); disc(p, 'Paper', .035, 1, r * .7, .8, cen=c, bulge=.001); barrel(p, c + (.048, 0, 0), .024, r * .55, r * .82, nn=14, seam=False); disc(p, 'Paper', .060, 1, r * .6, .75, cen=c, bulge=.001); p.tube('Rope', [c + (-.058, 0, 0), c + (-.066, 0, 0), A3(ax) + (h - .140, 0, 0)], .0014, 5, c=.5)
        for x in (-.03, .02): p.tube('Rope', [A3(ax) + (h - .070 + x + i / 48 * .006, cos(i / 24 * 2 * pi) * r * 2.44, sin(i / 24 * 2 * pi) * r * 2.44) for i in range(49)], .0012, 5)
    if k != 'so': p = new('link'); x1 = {'dae': h + .030, 'mid': h - .022, 'san': h - .138}[k]; p.tube('Rope', [A3(ax) + (x, sin(x * 60) * fw * .3, cu[2] * fw) for x in np.linspace(fr - q * .5, x1, 8)], fw, 6, c=.42)
    # 뒤 심지: 분사구멍에서 나와 늘어진 꼬인 심지
    p = new('fuse'); l = .30 if big else .105; p.tube('Rope', [A3(ax) + (-h + .018 * D - l * t, .06 * l * sin(t * 5), -.22 * l * max(0, t - .12) ** 1.6) for t in np.linspace(0, 1, 12)], fw, 6, c=.55)
    # 묶은 끈
    p = new('bind'); w = .0021 if big else .00085; turns = 9 if big else 6
    for x in ((-h * .80, -h * .02, h * .80) if big else (-h * .78, h * .78)):
        H = hull(tr + w * .8, rad(x) + w * .8, d, 30 if big else 20); q = [(x + (i / len(H) - turns / 2) * w * 2.05, *H[i % len(H)]) for i in range(turns * len(H) + 1)]; p.tube('Rope', q, w, 5 if big else 4, c=1.); e = A3(q[-1]); p.tube('Rope', [e, e + (.004 * D, -.003 * D, .006 * D), e + (.010 * D, -.010 * D, .009 * D), e + (.030 * D, -.018 * D, -.002 * D)], w * .9, 5)
    if k == 'dae':      # 발화통을 화살대 끝과 약통에 붙들어 매는 끈
        l, r = K['bomb']; q = [(h + .012 + i / 24 * w * 2.05, *(np.array([sin(i / 24 * 2 * pi), cos(i / 24 * 2 * pi)]) * (r + w) + (0, -d))) for i in range(24 * 6 + 1)]; p.tube('Rope', q, w, 5); [p.tube('Rope', [A3(ax) + (h - .03, cos(g) * (tr + w), sin(g) * (tr + w)), A3(ax) + (h + .002, cos(g) * (tr + w) * .97, sin(g) * (tr + w) * .97), A3(ax) + (h + .020, cos(g) * (r + 2 * w), sin(g) * (r + 2 * w))], w, 5) for g in np.arange(6) / 6 * 2 * pi + .2]
    # 깃: 세 갈래. 큰 것은 깃을 이어 붙인 긴 날개
    p = new('fin'); o, l, ht = K['fin']; x0 = xb + o; m = 26
    for j in range(3):
        g = pi / 2 + j * 2 * pi / 3; u = np.array([0, cos(g), sin(g)]); v = np.array([0, -sin(g), cos(g)]); shp = lambda t: (sin(pi * min(1, t * 1.02) ** .62) ** .55 if 0 < t < 1 else 0) * (.55 + .45 * (1 - t)) if not big else sin(pi * t ** .75) ** .8
        G = [[A3((x0 + l * t, 0, 0)) + u * (rad(x0) * .92 + ht * shp(t) * s) + v * (.0010 * D * sin(s * 2.2)) for s in (0, .34, .67, 1)] for t in np.linspace(.001, .999, m)]; p.sheet('Feather', G, [[(l * t / UV, ht * shp(t) * s / UV) for s in (0, .34, .67, 1)] for t in np.linspace(0, 1, m)], np.tile([.7, .95, 1., 1.], m)); p.tube('Feather', [A3((x0 + l * t, 0, 0)) + u * rad(x0) * 1.02 for t in np.linspace(-.05, 1.04, 6)], [.0002, .0009 * (1 + big), .0008 * (1 + big), .0006, .0005, .0002], 4, c=1.25)
    for x in (x0 - .012 * (1 + big), x0 + l + .004): p.tube('Rope', [(x + i / 14 * w * 1.9, *(np.array([sin(i / 14 * 2 * pi), cos(i / 14 * 2 * pi)]) * (rad(x) + w * .7))) for i in range(14 * (8 if big else 9) + 1)], w * .9, 4)
    root = empty('Rocket_' + k, col, parent); o = {n: q.done(col, root, angle=.6) for n, q in O.items()}; return root, o, dict(xf=xf, xb=xb, d=d, tr=tr, h=h)

# ── 화차. 축의 높이가 AXH이고, 수레의 몸은 바퀴 축을 가운데로 앞뒤로 기울어 쏘는 각도를 정한다
RW = .435; AXH = RW; TOP = .68; XF, XR = .85, -1.45; SY = .335
def flower(p, c, n, r=.021):
    d, u, t = frame(n)
    for i in range(5): g = i / 5 * 2 * pi + .3; p.lathe('Iron', A3(c) + (u * cos(g) + t * sin(g)) * r * .62, n, [(0, r * .48), (.0025, r * .46), (.0045, r * .30), (.005, 0)], 9)
    p.lathe('Iron', c, n, [(0, r * .5), (.0055, r * .46), (.0085, r * .25), (.009, 0)], 10)
def cross(p, c, n, along, l=.085, w=.022):
    n = unit(n); a = unit(along); b = np.cross(n, a); p.plate('Iron', c, n, a, l, w); p.plate('Iron', A3(c) + n * .001, n, b, l * .8, w)
    for q in (a * l * .38, -a * l * .38, b * l * .29, -b * l * .29, a * 0): p.nail(A3(c) + q + n * .004, n, .0052)
def staple(p, x, y, w=.10, h=.052): z = TOP - .036; p.tube('Iron', [(x - w / 2, y, z + .006), (x - w / 2, y, z - h + .012), (x - w / 2 + .012, y, z - h), (x + w / 2 - .012, y, z - h), (x + w / 2, y, z - h + .012), (x + w / 2, y, z + .006)], .0065, 8)
def wheel(sd):
    p = Part('Wheel'); n = 14; ro = RW - .006; ri = ro - .066
    for i in range(7):
        a = i / 7 * 2 * pi; g = .0016; p.arc('Wood', 0, ri, ro, .056, a + g, a + 2 * pi / 7 - g, 12); b = a + pi / 7; p.arc('Iron', 0, ro - .0005, RW, .050, b + .004, b + 2 * pi / 7 - .004, 12, .0015)
        for j in range(5):
            for y in (-.014, .014): c = b + 2 * pi / 7 * (j + .5) / 5; e = A3((sin(c), 0, cos(c))); p.nail(e * (RW - .0006) + (0, y, 0), e, .0058, .0022)
        c = a; e = A3((sin(c), 0, cos(c))); [p.plate('Iron', e * (ri + ro) / 2 + (0, s * .0278, 0), (0, s, 0), np.cross(e, (0, 1, 0)), .062, .020, .0028) for s in (-1, 1)]; [p.nail(e * (ri + ro) / 2 + (0, s * .0306, 0) + np.cross(e, (0, 1, 0)) * q, (0, s, 0), .0045, .003) for s in (-1, 1) for q in (-.021, .021)]
    for i in range(n):
        a = (i + .5) / n * 2 * pi; e = A3((sin(a), 0, cos(a))); p.timber('Wood', e * .058, e * (ri + .012), .036, .046, .006, .026, .033, up=(0, 1, 0), step=.05)
    hb = [(-.100, .030), (-.100, .056), (-.096, .060), (-.066, .066), (-.050, .078), (-.030, .083), (.030, .083), (.050, .078), (.066, .066), (.096, .060), (.100, .056), (.100, .030)]; p.lathe('Wood', (0, 0, 0), (0, 1, 0), hb, 36, c=np.array([.5, .9, 1, 1, 1, 1, 1, 1, 1, 1, .9, .5]))
    for y, r in ((-.088, .0615), (-.058, .0725), (.058, .0725), (.088, .0615)): p.lathe('Iron', (0, y - .008, 0), (0, 1, 0), [(0, r - .006), (0, r + .0028), (.0015, r + .0038), (.0145, r + .0038), (.016, r + .0028), (.016, r - .006)], 36)
    for i in range(6): a = i / 6 * 2 * pi + sd; e = A3((sin(a), 0, cos(a))); p.nail(e * .0762 + (0, sd * .058, 0), e, .005)
    p.lathe('Iron', (0, sd * .098, 0), (0, sd, 0), [(0, .031), (0, .040), (.004, .040), (.005, .031)], 28); p.n = 'WheelL' if sd > 0 else 'WheelR'; return p
def cart(col, root):
    ax = Part('Axle'); ax.timber('Wood', (0, -.158, 0), (0, .158, 0), .10, .105, .008)
    for s in (-1, 1):
        ax.lathe('Wood', (0, s * .150, 0), (0, s, 0), [(0, .046), (.01, .032), (.236, .025), (.244, .021), (.244, 0)], 22, c=.85); ax.lathe('Iron', (0, s * .372, 0), (0, s, 0), [(0, .0262), (.016, .0262), (.017, .021)], 22); ax.timber('Iron', (0, s * .3795, -.043), (0, s * .3795, .046), .010, .007, .0015, up=(0, 1, 0)); ax.plate('Iron', (.0502, s * .10, 0), (1, 0, 0), (0, 0, 1), .10, .024); ax.plate('Iron', (-.0502, s * .10, 0), (-1, 0, 0), (0, 0, 1), .10, .024)
        for z in (-.035, 0, .035): ax.nail((.054, s * .10, z), (1, 0, 0)); ax.nail((-.054, s * .10, z), (-1, 0, 0))
    for s in (-1, 1): ax.timber('Wood', (0, s * .110, .050), (0, s * .110, TOP - .105), .064, .082, .007, up=(1, 0, 0)); [ax.timber('Wood', (q * .045, s * .110, .060), (q * .46, s * .110, TOP - .038), .046, .052, .006) for q in (-1, 1)]; ax.plate('Iron', (.0415, s * .110, .10), (1, 0, 0), (0, 0, 1), .11, .030); [ax.nail((.0455, s * .110, z), (1, 0, 0)) for z in (.065, .135)]
    ax.timber('Wood', (0, -.110, .30), (0, .110, .30), .044, .052, .005)
    b = Part('Body'); b.timber('Wood', (0, -.372, TOP - .071), (0, .372, TOP - .071), .090, .070, .008)      # 몸을 받치는 가로 받침
    for q in (-1, 1): b.timber('Wood', (q * .462, -.300, TOP - .012), (q * .462, .300, TOP - .012), .060, .050, .006)
    for s in (-1, 1):      # 긴 채 둘. 뒤로 갈수록 가늘고 둥글어 손잡이가 된다
        b.timber('Wood', (XF, s * SY, TOP), (-.55, s * SY, TOP), .070, .072, .009, step=.07); b.timber('Wood', (-.548, s * SY, TOP), (XR + .02, s * (SY + .012), TOP - .004), .070, .072, .010, .040, .041, step=.07); b.lathe('Wood', (XR + .024, s * (SY + .012), TOP - .004), (-1, 0, 0), [(0, .0195), (.008, .0215), (.018, .019), (.024, .010), (.025, 0)], 16)
        cross(b, (XF - .075, s * (SY + .035), TOP), (0, s, 0), (1, 0, 0)); cross(b, (.09, s * (SY + .035), TOP), (0, s, 0), (1, 0, 0)); cross(b, (-.44, s * (SY + .035), TOP), (0, s, 0), (1, 0, 0)); flower(b, (.60, s * (SY + .035), TOP), (0, s, 0)); flower(b, (-.17, s * (SY + .035), TOP), (0, s, 0))
        b.timber('Iron', (XF - .012, s * SY, TOP), (XF - .040, s * SY, TOP), .077, .079, .009, step=9); b.timber('Iron', (-.535, s * SY, TOP), (-.562, s * SY, TOP), .076, .078, .009, step=9); staple(b, -.80, s * (SY + .004)); b.tube('Iron', [(-.80 + .034 * cos(a), s * (SY + .004) + .002 * sin(3 * a), TOP - .125 + .034 * sin(a) * 1.05) for a in np.linspace(0, 2 * pi, 25)], .0048, 6, cap=False)
    z = TOP + .0365
    for x, w in ((XF - .115, .135), (-.055, .105), (-.445, .135)):      # 두 채를 잇는 넓은 널. 장부를 채 밖으로 내고 쐐기를 박았다
        b.timber('Wood', (x, -SY - .048, z + .011), (x, SY + .048, z + .011), w, .026, .005, step=.05)
        for s in (-1, 1): [b.nail((x + e, s * SY, z + .024), (0, 0, 1), .0085, .005) for e in (-w * .32, w * .32)]; b.plate('Iron', (x, s * (SY - .055), z + .024), (0, 0, 1), (1, 0, 0), w * 1.0, .026, .0032); flower(b, (x, s * (SY - .11), z + .0245), (0, 0, 1), .017)
    # 뒤쪽의 가로대: 두 사람이 나란히 끈다
    xg = XR + .13; b.timber('Wood', (xg, -.66, TOP + .042), (xg, .66, TOP + .042), .042, .042, .012, step=.08)
    for s in (-1, 1):
        for q in (-1, 1): b.tube('Rope', [(xg + q * (.012 + .0085 * (i // 28 - 1)) + .024 * cos(i / 28 * 2 * pi) * .55 * q, s * SY + (.0315 + .003) * sin(i / 28 * 2 * pi) * 1., TOP + .021 + .0505 * cos(i / 28 * 2 * pi)) for i in range(28 * 3 + 1)], .0042, 6)
        b.lathe('Iron', (xg, s * .652, TOP + .042), (0, s, 0), [(-.02, .0235), (.012, .0235), (.013, .018), (.013, 0)], 12)
    b.tube('Rope', [(xg + .030 * cos(i / 20 * 2 * pi), .46 + (i / 20 - 2) * .0085, TOP + .042 + .030 * sin(i / 20 * 2 * pi)) for i in range(81)], .0042, 6)
    # 신기전기: 네모난 나무통 100개를 7층으로 쌓았다. 맨 아래층은 10개, 나머지는 15개씩
    g = Part('Launcher'); q = .18 * C; dp = .75 * C; x0 = .215; x1 = x0 + dp; zb = z + .050; hw = 7.5 * q; W = 3.75 * C
    g.timber('Wood', ((x0 + x1) / 2, -W / 2, zb - .025), ((x0 + x1) / 2, W / 2, zb - .025), dp + .075, .048, .007, step=.05)
    slots = []; hr = .15 * C / 2
    for r in range(7):
        for c in range(15):
            if r == 0 and 5 <= c <= 9: continue
            y, zc, j = (c - 7) * q, zb + .004 + (r + .5) * q, R.uniform(-.0014, .0014); tn = R.uniform(.72, 1.1); slots.append((r, c, y, zc)); m = 24; e = q / 2 - .0006; bv = .0016; o = R.uniform(0, 9, 2)
            for x, s in ((x1 + j, 1), (x0 + j, -1)):
                V, U, CC = [], [], []
                for i in range(m + 1):
                    a = i / m * 2 * pi; u, v = cos(a), sin(a); k = 1 / max(abs(u), abs(v)); V += [(x - s * .0012, y + u * hr * .985, zc + v * hr * .985), (x, y + u * (hr + .001), zc + v * (hr + .001)), (x, y + u * k * (e - bv), zc + v * k * (e - bv)), (x - s * bv, y + u * k * e, zc + v * k * e)]; U += [(50 + c * .3 + (V[l][1] - y) / UV, 100 + r * .3 + (V[l][2] - zc) / UV) for l in range(-4, 0)]; CC += [tn * .6, tn * .95, tn, tn * .55]
                g.add('Wood', V, [[i * 4 + l, i * 4 + l + 1, i * 4 + l + 5, i * 4 + l + 4][::s] for i in range(m) for l in range(3)], U, CC)
            g.lathe('Wood', (x1 + j - .001, y, zc), (-1, 0, 0), [(0, hr * .985), (.03, hr * .985), (dp * .5, hr * .985), (dp - .03, hr * .985), (dp - .002, hr * .985)], 20, c=np.array([.55, .34, .22, .34, .55]) * tn, uo=o)
    zt = zb + .004 + 7 * q; ym = 2.5 * q; g.timber('Wood', (x0 + .002, 0, zb + .004 + q / 2), (x1 - .002, 0, zb + .004 + q / 2), 2 * ym - .002, q - .002, .003, step=.05)
    for x, s in ((x1 - .002, 1), (x0 + .002, -1)): g.plate('Iron', (x, 0, zb + .004 + q / 2), (s, 0, 0), (0, 1, 0), ym * 1.5, .024); [g.nail((x + s * .004, y, zb + .004 + q / 2), (s, 0, 0), .006) for y in (-.085, -.03, .03, .085)]
    g.timber('Wood', ((x0 + x1) / 2, -hw - .03, zt + .009), ((x0 + x1) / 2, hw + .03, zt + .009), dp + .006, .016, .003, step=.05)
    for s in (-1, 1):
        Y = s * (hw + .0275)
        for x in (x0 + .030, x1 - .030): g.timber('Wood', (x, Y, zb), (x, Y, zb + .555), .052, .056, .006, up=(1, 0, 0), step=.06); g.timber('Iron', (x, Y, zb + .532), (x, Y, zb + .546), .0565, .0605, .006, up=(1, 0, 0), step=9); cross(g, (x + (.029 if x > .33 else -.029), Y, zb + .035), (1 if x > .33 else -1, 0, 0), (0, 0, 1), .060, .018)
        g.timber('Wood', (x0 + .058, Y, zb + 7 * q / 2), (x1 - .058, Y, zb + 7 * q / 2), .030, 7 * q - .01, .004); g.timber('Wood', ((x0 + x1) / 2, s * (hw + .057), zb + .185), ((x0 + x1) / 2, s * (hw + .083), zb + .185), .20, .15, .006, up=(0, 0, 1)); g.tube('Iron', [((x0 + x1) / 2 + e, s * (hw + .083 + u), zb + .185) for e, u in ((-.05, -.004), (-.05, .026), (-.042, .034), (.042, .034), (.05, .026), (.05, -.004))], .0055, 7)
        for x in (x0 + .05, x1 - .05): g.nail((x, s * (hw + .083), zb + .235), (0, s, 0), .007); g.nail((x, s * (hw + .083), zb + .135), (0, s, 0), .007)
        g.timber('Wood', ((x0 + x1) / 2, s * .20, zb - .046), ((x0 + x1) / 2, s * .20, zb - .185), .060, .050, .005, up=(1, 0, 0)); g.timber('Wood', ((x0 + x1) / 2 - .075, s * .20, zb - .148), ((x0 + x1) / 2 + .075, s * .20, zb - .148), .020, .024, .003, .014, .016)
        g.timber('Wood', (x0 - .030, s * SY, z - .001), (x0 - .030, s * SY, z + .30), .046, .046, .005, up=(1, 0, 0))
    for x, zz in ((x0 + .030, zb + .490), (x1 - .030, zb + .490)): g.timber('Wood', (x, -hw - .055, zz), (x, hw + .055, zz), .030, .046, .005)
    g.timber('Wood', (x0 - .058, -W / 2 - .004, zb - .026), (x0 - .058, W / 2 + .004, zb - .026), .040, .056, .006, step=.05)      # 뒤쪽 받침목의 쇠 장식
    for y in (-.50, -.255, -.13, .13, .255, .50): g.plate('Iron', (x0 - .078, y, zb - .026), (-1, 0, 0), (0, 1, 0), .040, .036); g.nail((x0 - .082, y, zb - .026), (-1, 0, 0), .0085, .005)
    g.lathe('Iron', (x0 - .078, 0, zb - .026), (-1, 0, 0), [(0, .025), (.004, .025), (.006, .018), (.004, .012), (.004, 0)], 20)
    for y in (-.063, .063): g.lathe('Iron', (x0 - .078, y, zb - .026), (-1, 0, 0), [(0, .015), (.004, .014), (.006, .007), (.006, 0)], 14)
    for y in (-W / 2 + .03, W / 2 - .03): g.timber('Iron', (x0 - .03, y, zb - .025), (x1 + .042, y, zb - .025), .022, .053, .004, step=9)
    ax.shade([b, g]); b.shade([ax, g]); g.shade([b, ax], far=.22)
    body = empty('Cart', col, root, (0, 0, AXH)); oa, ob, og = ax.done(col, body), b.done(col, body), g.done(col, body)
    for s in (1, -1): w = wheel(s); w.shade(rays=20, far=.12); w.done(col, root, (0, s * .262, AXH))
    # 층마다 심지를 한데 모은 줄
    K = KIND['mid']; X = (x0 + x1) / 2
    for r in range(7):
        p = Part(f'Cord{r}'); S = [q_ for q_ in slots if q_[0] == r]; zz = S[0][3] - hr + K['tr']; xc = x0 - .075; ye = hw + .10
        p.tube('Rope', [(xc - .004 * sin(y * 9 + r), y, zz - .020 - .006 * sin(y * 23 + r)) for y in np.linspace(-hw + .02, hw + .02, 40)] + [(xc - .02, ye, zz - .035), (xc - .03 - .01 * (r % 3), ye + .02, zz - .11 - .02 * r)], .0022, 5, c=.6)
        for _, c, y, zc in S: p.tube('Rope', [(X - K['tl'] / 2 + .004, y, zz), (X - K['tl'] / 2 - .02, y, zz), (xc + .02, y + .003, zz - .006), (xc - .001, y + .006, zz - .019)], .0012, 4, c=.55)
        p.done(col, body)
    p = Part('Prop'); p.timber('Wood', (0, 0, 0), (0, 0, -(TOP + AXH + .03)), .040, .040, .012, .034, .034, up=(1, 0, 0), step=.1); p.lathe('Iron', (0, 0, -(TOP + AXH + .028)), (0, 0, 1), [(0, .012), (.01, .021), (.06, .0255), (.061, .02)], 12); p.done(col, body, (xg, .46, TOP + .042))
    return body, slots, (X, hr), og

# ── 전시대, 멍석 깐 긴 상, 큰 신기전을 걸쳐 쏘는 가위다리, 과녁과 깃대
def rack(col):
    p = Part('Rack')
    for x in (-2.05, .55, 2.05):
        p.timber('Wood', (x, .05, 0), (x, .05, 2.02), .085, .085, .010, step=.08, up=(1, 0, 0)); p.timber('Wood', (x, -.42, .04), (x, .52, .04), .09, .08, .010); [p.timber('Wood', (x, .05 + s * .40, .07), (x, .05 + s * .04, .56), .050, .055, .006) for s in (-1, 1)]
        for z in (.62, 1.02, 1.42, 1.72):
            if z > 1.3 and x < 0: continue
            y = -.115 if z > 1.3 else -.17; p.timber('Wood', (x, .02, z - .02), (x, y, z), .038, .040, .006); p.timber('Wood', (x, y + .012, z - .004), (x, y + .004, z + .055), .038, .020, .004, up=(1, 0, 0))
    for z in (1.98, .34): p.timber('Wood', (-2.25, .05, z), (2.25, .05, z), .060, .075, .008, step=.1)
    p.shade(floor=0, rays=20); p.done(col); return
def bench(col, name, l, w, h):
    p = Part(name); n = 5
    for i in range(n): y = (i - (n - 1) / 2) * w / n; p.timber('Wood', (-l / 2, y, h - .022), (l / 2, y, h - .022), w / n - .004, .040, .005, step=.14)
    for x in np.linspace(-l / 2 + .18, l / 2 - .18, max(2, round(l / 1.5) + 1)): p.timber('Wood', (x, -w / 2 + .01, h - .072), (x, w / 2 - .01, h - .072), .06, .06, .006); [p.timber('Wood', (x, s * (w / 2 - .09), 0), (x, s * (w / 2 - .09), h - .10), .065, .065, .008, up=(1, 0, 0)) for s in (-1, 1)]
    nx, ny = int(l / .05), 24; G, U, Q = [], [], []      # 상에 깐 무명
    for i in range(nx + 1):
        a, b = [], []
        for j in range(ny + 1):
            x = -l / 2 - .02 + (l + .04) * i / nx; v = (j / ny - .5) * (w + .34); e = abs(v) - w / 2 - .006; s = np.sign(v); f = .006 * sin(x * 9 + s) + .004 * sin(x * 23 + 2 * s); q = (s * (w / 2 + .010 + max(0, f * min(1, e * 9))), h - e) if e > 0 else (v, h + .0025 + .0009 * sin(x * 7 + v * 11)); a.append((x, *q)); b.append((x / UV, v / UV)); Q.append(1.)
        G.append(a); U.append(b)
    p.sheet('Cloth', G, U, Q); p.shade(floor=0, rays=20, far=.5); p.done(col)
def props(col):
    p = Part('Trestle'); H = 1.75
    for s in (-1, 1): p.timber('Wood', (0, s * .62, -.02), (0, -s * .13, H + .30), .062, .062, .010, .05, .05, up=(1, 0, 0), step=.1); p.timber('Wood', (.75, s * .30, -.02), (.02, s * .06, H - .12), .05, .05, .008, up=(0, 1, 0))
    p.timber('Wood', (.02, -.42, .62), (.02, .42, .62), .045, .05, .007); p.tube('Rope', [(.045 * cos(i / 16 * 2 * pi), (i / 48 - .5) * .10, H - .08 + .055 * sin(i / 16 * 2 * pi)) for i in range(16 * 5 + 1)], .006, 6); p.shade(floor=0, rays=18); p.done(col)
    p = Part('Target'); w, h, z = 2.4, 2.4, .55
    for s in (-1, 1): p.timber('Wood', (0, s * w / 2, -.1), (0, s * w / 2, z + h + .15), .09, .09, .01, up=(1, 0, 0), step=.4); p.timber('Wood', (.9, s * w / 2, 0), (.04, s * w / 2, z + h * .7), .06, .06, .008, up=(0, 1, 0), step=.4)
    for q in (z - .06, z + h + .06): p.timber('Wood', (0, -w / 2 - .12, q), (0, w / 2 + .12, q), .07, .07, .008, step=.4)
    m = 24; p.sheet('Cloth', [[(-.05 + .035 * sin(i * .55) * sin(j / m * pi) + .02 * sin(j * .9), (.5 - i / m) * (w - .16), z + h * j / m) for j in range(m + 1)] for i in range(m + 1)], [[(50 + (i / m - .5) * 2, 200 + (j / m - .5) * 2) for j in range(m + 1)] for i in range(m + 1)], 1.); p.shade(floor=0, rays=12); p.done(col)
    p = Part('Pole'); p.timber('Wood', (0, 0, -.1), (0, 0, 3.4), .045, .045, .014, .03, .03, up=(1, 0, 0), step=.6); p.lathe('Iron', (0, 0, 3.38), (0, 0, 1), [(0, .02), (.03, .022), (.06, .014), (.16, .003), (.165, 0)], 10); p.done(col)

A, Bc, Dc = coll('Hwacha'), coll('Singijeon'), coll('Range'); top = empty('Singijeon', A); body, slots, (X, hr), og = cart(A, top); ROC = {}
rows = {'dae': (.62, 0), 'san': (1.02, 0), 'mid': (1.42, .80), 'so': (1.72, .80)}; rk = empty('Display', Bc); rack(Bc); bpy.data.objects['Rack'].parent = rk
for k in KIND: root, o, info = rocket(k, Bc, rk); ROC[k] = (root, o, info); z, _ = rows[k]; big = k in ('dae', 'san'); rk_ = KIND[k]; xm = 2.62 - info['xf'] if big else 1.96 - info['xf'] - (.12 if k == 'so' else 0); root.location = (xm, -.150 if big else -.098, z + rk_['r1'] + .012); root['info'] = str({a: round(b, 5) for a, b in info.items()})
bench(Dc, 'BenchL', 3.0, .74, .72); bench(Dc, 'BenchS', 1.5, .60, .78); props(Dc)
bpy.data.objects['BenchL'].location = (0, -3.2, 0); bpy.data.objects['BenchS'].location = (2.6, -3.2, 0); bpy.data.objects['Trestle'].location = (0, 5.4, 0); bpy.data.objects['Target'].location = (9, 0, 0); bpy.data.objects['Pole'].location = (9, 3, 0); rk.location = (0, 3.2, 0)
import json
SC['slots'] = json.dumps([[r, c, round(y, 5), round(zc - hr + info['tr'] + info['d'] + .0005, 5)] for r, c, y, zc in slots]); top['slots'] = SC['slots']; top['cart'] = json.dumps(dict(x=X, axh=AXH, top=TOP, rear=[XR + .13, .46, TOP + .042], rocket={k: {a: round(b, 5) for a, b in v[2].items()} for k, v in ROC.items()}))
CUT = ('tubecut', 'fillcut', 'bombcut', 'jihwa'); E = os.environ.get('EXPORT', 'all')
for k, (root, o, info) in ROC.items():      # 반으로 가른 약통은 상 위에 눕혀 둔다
    big = k in ('dae', 'san'); cu = empty('Cut_' + k, Dc, bpy.data.objects['BenchL' if big else 'BenchS'], ({'dae': -.72, 'san': .62, 'so': -.30, 'mid': .26}[k], 0, (.72 if big else .78) + info['d'] + info['tr'] + .006))
    for n in CUT:
        if n in o: o[n].parent = cu
# 재워 둔 중신기전 100발. 한 발을 하나의 메시로 합쳐 함께 쓴다
root, o, info = ROC['mid']; src = [q for n, q in o.items() if n not in CUT]; dup = []
for q in src: d_ = q.copy(); d_.data = q.data.copy(); d_.parent = None; d_.matrix_world.identity(); d_.location = q.location; Bc.objects.link(d_); dup.append(d_)
bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); [d_.select_set(True) for d_ in dup]; bpy.context.view_layer.objects.active = dup[0]; bpy.ops.object.join(); one = bpy.context.view_layer.objects.active; one.data.name = 'LoadedArrow'; me = one.data; bpy.data.objects.remove(one)
for r, c, y, zc in slots: place(f'Loaded_{r}_{c:02d}', me, A, body, (X, y, zc - hr + info['tr'] + info['d'] + .0005))
bpy.context.view_layer.update(); print('면', {o.name: sum(len(q.vertices) - 2 for q in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})
bpy.ops.object.select_all(action='SELECT')
outward.fix(); bpy.ops.export_scene.gltf(filepath=HERE + '/singijeon.glb', use_selection=True, export_extras=True, export_image_format='JPEG', export_jpeg_quality=82, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
exec(open(HERE + '/scene.py', encoding='utf8').read()) if E != 'glb' or os.environ.get('SHOT') else None
print([(e, os.path.getsize(f'{HERE}/singijeon.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{HERE}/singijeon.{e}')])
