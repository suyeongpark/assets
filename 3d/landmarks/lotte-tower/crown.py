"""꼭대기 랜턴 가까이에서 보이는 것: 안쪽 점검 통로와 난간, 사다리, 가새, 철골이 만나는 곳의 판, 외벽 청소 크레인과 곤돌라.
크레인의 자리와 크기, 통로의 높이는 추정이다(공개된 도면이 없다). 곤돌라에 두 사람이 타는 모습은 청소 작업 보도 사진을 따랐다"""
import numpy as np
from math import pi, cos, sin
from kit import Kit, lean
TIPV, TIPZ = 19.7, 557.4                                                 # 크레인 팔 끝: 남쪽 껍질의 바깥, 높이
def build(T):
    for a in [('CrSteel', (.62, .64, .65), .3, .45), ('CrGrate', (.30, .31, .32), .2, .7), ('CrYellow', (.78, .52, .05), 0, .5), ('CrGrey', (.50, .54, .54), .1, .5), ('CrDark', (.05, .055, .06), 0, .6), ('CrLight', (1, .93, .80), 0, .4)]: T.mat(*a)
    L = lean(T.Part)('LanternInside')
    def at(s, z, o, sd): return T.world(T.shell(z, 0, o, [s])[0], z, sd)
    ring = lambda z, o, sd, n=36: T.world(T.shell(z, n, o), z, sd)
    for sd in (1, -1):
        for z in (514.2, 520, 533, 546.5):                                # 점검 통로: 격자 바닥, 발막이, 세 줄 난간
            a, b = ring(z, -1.9, sd), ring(z, -3.0, sd); L.grid('CrGrate', [a, b], smooth=False, flip=True); L.grid('CrGrate', [b-(0, 0, .14), a-(0, 0, .14)], smooth=False, flip=True); L.grid('CrSteel', [b-(0, 0, .14), b+(0, 0, .12)], smooth=False, flip=True)
            for h, w in ((1.1, .06), (.72, .035), (.38, .035)): [L.beam('CrSteel', p+(0, 0, h), q+(0, 0, h), w) for p, q in zip(b[:-1], b[1:])]
            for p in b[::2]: L.beam('CrSteel', p, p+(0, 0, 1.1), .05)
            for p, q in zip(ring(z, -.25, sd)[::4], b[::4]): L.beam('CrSteel', p-(0, 0, .3), q-(0, 0, .3), .16)
            for p in ring(z, -2.5, sd)[3::6]: L.beam('CrLight', p+(0, 0, 2.5), p+(0, 0, 2.56), .30); L.beam('CrSteel', p+(0, 0, 2.56), p+(0, 0, 3.0), .04)
        for s in (.14, .50, .86):                                         # 사다리
            for z0, z1 in ((514.2, 520), (520, 533), (533, 546.5)):
                S = [[at(s+e, z, -2.2, sd) for z in (z0, z1+1.1)] for e in (-.0065, .0065)]; [L.beam('CrYellow', *q, .06) for q in S]
                for t in np.linspace(.02, .97, int((z1-z0)/.42)): L.beam('CrYellow', *[q[0]*(1-t)+q[1]*t for q in S], .035)
        ss = np.linspace(.06, .94, 9); zs = (512.2, 520, 526, 533, 540, 546.5, 553)
        for i in range(8):                                                # 안쪽 기둥 사이의 가새와 가로대
            for z0, z1 in zip(zs[:-1], zs[1:]):
                p, q, r, t = [at(s, z, -1.6, sd) for s, z in ((ss[i], z0), (ss[i+1], z1), (ss[i+1], z0), (ss[i], z1))]; L.beam('CrSteel', t, q, .22)
                if i % 3 != 1: L.beam('CrSteel', p, q, .09); L.beam('CrSteel', r, t, .09); c = (p+q)/2; L.beam('CrSteel', c-(0, 0, .22), c+(0, 0, .22), .34, .12)
        for j in range(7):                                                # 마름모 철골이 만나는 곳: 덧판과 볼트
            for k1 in range(-4, 5):
                s = (k1+j/2)/4
                if not .02 < s < .98: continue
                zz = min(435+20*j, 554.0); c, e, u = at(s, zz, .36, sd), at(s+.01, zz, .36, sd), at(s, zz, .46, sd); n = (u-c)/np.linalg.norm(u-c); t = (e-c)/np.linalg.norm(e-c); K = Kit(L, lambda a, b, h, c=c, t=t, n=n: c+t*a+n*b+np.array((0, 0, h)))
                R = [(-.75, 0), (0, -1.5), (.75, 0), (0, 1.5)]; K.hexa('CrSteel', [(a, .0, h) for a, h in R]+[(a, .08, h) for a, h in R])
                for a, h in ((-.36, 0), (.36, 0), (0, -.85), (0, .85), (0, 0), (-.18, -.42), (.18, .42), (-.18, .42), (.18, -.42)): K.box('CrGrate', a-.05, a+.05, .08, .13, h-.05, h+.05)
    # 외벽 청소 크레인: 두 껍질을 잇는 다리 위에 선다. u는 옆, v는 남쪽 바깥
    R = lambda u, v, z: T.world(np.array((u, v), float), z, -1); K = Kit(L, R)
    K.box('CrGrate', -2.6, 2.6, -4.5, 7.5, 541.4, 541.55); K.box('CrSteel', -1.7, 1.7, .4, 3.8, 541.55, 542.3); K.tube('CrGrey', (0, 2.1, 542.3), (0, 2.1, 554.0), .75, 16); [K.box('CrYellow', -.95, .95, 1.15, 3.05, z, z+.12) for z in (546, 550)]
    for u in (-2.55, 2.55): [K.beam('CrSteel', (u, -4.5, 541.5+h), (u, 7.5, 541.5+h), .05) for h in (.5, 1.1)]; [K.beam('CrSteel', (u, v, 541.5), (u, v, 542.6), .05) for v in np.arange(-4.5, 7.6, 1.5)]
    K.tube('CrDark', (0, 2.1, 554.0), (0, 2.1, 554.5), 1.05, 18); K.box('CrGrey', -1.1, 1.1, -1.6, 4.4, 554.5, 556.2); K.box('CrDark', -1.12, 1.12, 2.6, 4.0, 555.1, 555.9); K.box('CrYellow', -1.25, 1.25, -4.6, -2.4, 554.7, 556.6); K.box('CrGrey', -.3, .3, -2.4, -1.6, 555, 556); K.box('CrGrey', -.7, .7, -.9, 1.1, 556.2, 557.0)
    c = [(-.55, 555.0), (.55, 555.0), (.55, 556.0), (-.55, 556.0)]; e = [(-.28, TIPZ-.35), (.28, TIPZ-.35), (.28, TIPZ+.1), (-.28, TIPZ+.1)]; P = lambda j, t: (c[j][0]*(1-t)+e[j][0]*t, 4.4+(TIPV-4.4)*t, c[j][1]*(1-t)+e[j][1]*t)
    for j in range(4): K.tube('CrYellow', P(j, 0), P(j, 1), .085, 8)
    for i in range(12):
        t, w = i/12, (i+1)/12
        for j in range(4): K.beam('CrYellow', P(j, t), P((j+1) % 4, t), .06); K.beam('CrYellow', P(j, t), P((j+1) % 4, w), .055)
    K.beam('CrSteel', (0, 1.4, 557), (0, 1.4, 559.2), .22); [K.tube('CrDark', (0, 1.4, 559.1), (0, *q), .03, 5) for q in ((TIPV*.62, 556.9), (TIPV-.4, TIPZ+.1), (-3.4, 556.6))]
    K.box('CrSteel', -1.35, 1.35, TIPV-.14, TIPV+.14, TIPZ-.45, TIPZ-.2)
    for u in (-1.2, 1.2): K.tube('CrDark', (u-.06, TIPV, TIPZ-.42), (u+.06, TIPV, TIPZ-.42), .26, 14)
    T.place('LanternInside', L.mesh())
    # 곤돌라(제자리 좌표, v=0이 줄): 바구니, 권상기, 벽에 닿는 바퀴, 물통. 두 사람의 자리는 SEATS에 남긴다
    o = R(0, TIPV, 0); G = T.Part('Gondola'); K = Kit(G, lambda u, v, z: R(u, v, z))
    K.box('CrGrate', -1.5, 1.5, -.38, .38, 0, .08); [K.box('CrGrey', *q, .08, .98) for q in ((-1.5, 1.5, .34, .38), (-1.5, 1.5, -.38, -.34), (-1.5, -1.46, -.34, .34), (1.46, 1.5, -.34, .34))]
    for u in (-1.5, 1.44): K.box('CrDark', u-.02, u+.08, -.42, .42, .94, 1.02); K.box('CrGrey', u-.02, u+.08, -.06, .06, .9, 2.25)
    for v in (-.40, .36): K.box('CrDark', -1.52, 1.52, v, v+.04, .96, 1.04); K.box('CrDark', -1.52, 1.52, v, v+.04, .02, .12)
    for u in (-1.2, 1.2): K.box('CrDark', u-.18, u+.18, -.16, .16, 1.0, 1.5); K.box('CrYellow', u-.12, u+.12, -.1, .1, 1.5, 1.75); K.beam('CrSteel', (u, 0, 1.7), (u, 0, 2.3), .06); K.tube('CrDark', (u-.08, -.62, .5), (u+.08, -.62, .5), .16, 12); K.beam('CrSteel', (u, -.36, .5), (u, -.62, .5), .06)
    K.text('CrDark', '외벽 관리', (0, .39, .56), (-1, 0, 0), (0, 0, 1), .26); K.lathe('CrYellow', 0, .1, [(.13, .08), (.15, .42), (.001, .42)], 12)
    d = R(0, -1, 0); T.SEATS['Gondola'] = [[*np.round(R(u, .05, .08), 3).tolist(), round(float(np.arctan2(d[1], d[0])), 3), 0] for u in (-.62, .58)]
    g = T.place('Gondola', G.mesh()); g.location = (o[0], o[1], 515.)
    C = T.Part('GondolaRope'); K = Kit(C, R); [K.tube('CrDark', (u+e, 0, -1), (u+e, 0, 0), .018, 5) for u in (-1.2, 1.2) for e in (-.05, .05)]
    r = T.place('GondolaRope', C.mesh()); r.location = (o[0], o[1], TIPZ-.5); r.scale = (1, 1, TIPZ-.5-517.2)
