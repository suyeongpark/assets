"""거리 높이에서 보이는 것: 몰과 타워의 1층 가게와 입구, 연석, 횡단보도와 노면 화살표, 신호등, 버스 정류장, 지하철 출입구, 화단, 의자.
길과 화단, 지하철 출입구의 자리는 OpenStreetMap 자료, 가게 이름과 안내 문구는 모두 만든 것이다."""
import json, numpy as np
from math import pi, cos, sin, hypot, atan2
from kit import Kit
MATS = [('StStone', (.36, .345, .32), 0, .7), ('StCurb', (.47, .46, .44), 0, .85), ('StMetal', (.10, .105, .11), .5, .45), ('StSteel', (.60, .61, .62), .6, .35), ('StShop', (.10, .11, .11), .2, .12), ('StSign', (.92, .90, .84), 0, .5), ('StWhite', (.80, .80, .78), 0, .5), ('StWood', (.33, .20, .11), 0, .7),
        ('StRed', (.55, .07, .05), 0, .6), ('StGreen', (.05, .27, .13), 0, .6), ('StBlue', (.03, .13, .42), 0, .5), ('StCream', (.72, .64, .50), 0, .7), ('StPaint', (.78, .78, .76), 0, .7), ('StGuide', (.62, .20, .28), 0, .7), ('StTactile', (.68, .50, .08), 0, .8), ('StHedge', (.07, .13, .04), 0, .95), ('StFlower', (.60, .22, .30), 0, .9), ('StBed', (.07, .13, .04), 0, .95), ('StBedPink', (.60, .22, .30), 0, .9), ('StPane', (.62, .74, .74), 0, .06), ('StTile', (.62, .63, .61), 0, .35), ('StScreen', (.03, .05, .08), 0, .3), ('StLamp', (.95, .92, .84), 0, .4), ('StPink', (.72, .10, .30), 0, .5)]
SHOPS = ['소담 빵집', '달빛 서점', '모퉁이 커피', '하루 문구', '초록 식탁', '구름 신발', '별별 안경', '온기 그릇', '꽃피는 집', '소리 음반', '나래 옷집', '솔솔 향기', '푸른 여행', '작은 시계방', '한입 만두', '포근 이불', '자라는 책방', '느린 찻집', '새벽 우유', '도란 식당']
def build(K, SW, NW, e0, e1):
    for m in MATS: K.mat(*m)
    K.glass('StPane', .16); CT, pts = K.CT, K.pts; rg = np.random.default_rng(11); info = dict(signals=[], ped=[], pits=[], shelters=[], keep=[], beds=[])
    # ── 가게
    PT = K.Part('Shops'); shop_n = [0]
    def face(a, b, w=0.): a, b = np.array(a, float), np.array(b, float); d = a-b; return Kit(PT, lambda u, v, z: (u, v, z)).at(b[0], b[1], atan2(d[1], d[0])), float(np.hypot(*d))
    def doors(C, u, z=2.55, n=2, w=.95):
        """유리문 n짝: 문틀, 손잡이, 미는 자리"""
        W = n*w/2; C.box('StMetal', u-W-.10, u-W, .02, .22, 0, z+.1); C.box('StMetal', u+W, u+W+.10, .02, .22, 0, z+.1); C.box('StMetal', u-W-.1, u+W+.1, .02, .22, z, z+.14)
        for i in range(n):
            x = u-W+i*w; C.box('StSteel', x+.02, x+.09, .08, .14, .02, z); C.box('StSteel', x+w-.09, x+w-.02, .08, .14, .02, z); C.box('StSteel', x+.09, x+w-.09, .08, .14, .02, .22); C.box('StSteel', x+.09, x+w-.09, .08, .14, z-.10, z); h = x+(w-.16 if i % 2 == 0 else .16); C.tube('StSteel', (h, .22, .75), (h, .22, 1.75), .018, 6); [C.tube('StSteel', (h, .13, q), (h, .22, q), .012, 5) for q in (.85, 1.65)]
    def front(a, b, first=0):
        C, L = face(a, b); n = max(1, round(L/4.6)); w = L/n
        C.box('StStone', 0, L, 0, .24, 0, .38); C.quad('StShop', (L, .10, .38), (0, .10, .38), (0, .10, 4.75), (L, .10, 4.75)); C.box('StMetal', 0, L, 0, .30, 4.75, 6.55); C.box('StSteel', 0, L, .30, .36, 6.42, 6.55); C.box('StSteel', 0, L, .30, .34, 4.75, 4.82)
        for i in range(n+1): u = min(L-.09, max(.09, i*w)); C.box('StStone' if i % 2 == 0 else 'StMetal', u-(.26 if i % 2 == 0 else .08), u+(.26 if i % 2 == 0 else .08), .0, .34 if i % 2 == 0 else .24, 0, 4.75)
        C.box('StMetal', 0, L, .06, .20, 3.30, 3.40)
        for i in range(n):
            c = (i+.5)*w; k = shop_n[0]; shop_n[0] += 1; door = (k % 3) == 1; m = ('StRed', 'StGreen', 'StWood', 'StBlue', 'StPink')[k*7 % 5]
            for q in (-w/6, w/6): C.box('StMetal', c+q-.03, c+q+.03, .08, .17, .38, 3.3)
            if door: C.box('StMetal', c-1.15, c+1.15, .02, .2, 0, .40); C.quad('StShop', (c+1, .11, .0), (c-1, .11, .0), (c-1, .11, .4), (c+1, .11, .4)); doors(C, c); C.box('StMetal', c-1.6, c+1.6, 0, 1.35, 2.95, 3.06); C.box('StLamp', c-1.3, c+1.3, .5, .58, 2.935, 2.95)
            if k % 4 == 2:                                                # 천 차양
                C.hexa(m, [(c-w*.42, .28, 3.62), (c+w*.42, .28, 3.62), (c+w*.42, 1.45, 3.02), (c-w*.42, 1.45, 3.02), (c-w*.42, .28, 3.68), (c+w*.42, .28, 3.68), (c+w*.42, 1.45, 3.08), (c-w*.42, 1.45, 3.08)]); C.box(m, c-w*.42, c+w*.42, 1.42, 1.45, 2.80, 3.06)
            if k % 2 == 0: C.text('StSign', SHOPS[k//2 % len(SHOPS)], (c, .33, 5.62), (-1, 0, 0), (0, 0, 1), .56)
            elif k % 4 == 1: C.box(m, c-w*.36, c+w*.36, .30, .42, 5.15, 6.1); C.text('StSign', SHOPS[(k*3+7) % len(SHOPS)], (c, .43, 5.62), (-1, 0, 0), (0, 0, 1), .42)
            if k % 5 == 3: C.box('StMetal', c+w*.30, c+w*.30+.06, .3, 1.15, 3.9, 4.6); C.box(m, c+w*.30-.04, c+w*.30+.10, .45, 1.15, 3.95, 4.55)      # 튀어나온 작은 간판
            if k % 6 == 0: P = C.at(c+w*.25, .95, 0); P.box('StStone', -.55, .55, -.22, .22, 0, .48); P.box('StBed', -.50, .50, -.18, .18, .48, .85); [info['beds'].append([*np.round(P.f(q, 0, .46), 2).tolist(), .50, 0]) for q in (-.32, 0, .32)]
    for P_ in (SW[1:12], NW[2:12][::-1]):
        for a, b in zip(P_[:-1], P_[1:]): front(a, b)
    f = lambda t: (SW[11][0]+(SW[14][0]-SW[11][0])*t, SW[11][1]+(SW[14][1]-SW[11][1])*t); front(f(.0), f(.99)); [front(b, a) for a, b in zip(NW[13:-2], NW[14:-1])]; [front(a, b) for a, b in zip(SW[14:-1], SW[15:])]; front(NW[13], NW[11])
    # 유리 지붕 통로의 정문: 깊은 차양, 회전문, 여닫이문, 큰 글자
    C, L = face(e0, e1); mid = L/2
    C.quad('StShop', (L, .12, 0), (0, .12, 0), (0, .12, 5.9), (L, .12, 5.9)); C.box('StSteel', -.6, L+.6, 0, 5.2, 6.05, 6.5); C.box('StMetal', -.6, L+.6, 5.2, 5.28, 5.98, 6.57); C.box('StLamp', .4, L-.4, 4.6, 4.75, 6.03, 6.05); C.box('StLamp', .4, L-.4, 1.4, 1.55, 6.03, 6.05)
    for u in (.5, L-.5, mid-3.4, mid+3.4): C.tube('StSteel', (u, 4.9, 0), (u, 4.9, 6.05), .11, 12)
    C.box('StMetal', mid-4.1, mid+4.1, 4.86, 4.98, 6.52, 7.86); [C.text('StSign', '잠실 쇼핑몰', (mid, 5.0, 7.18), (-1, 0, 0), (0, 0, 1), 1.12), C.text('StSign', 'MAIN ENTRANCE', (mid, 5.29, 6.28), (-1, 0, 0), (0, 0, 1), .30)]
    revolve(C, mid, 1.1); doors(C, mid-4.2, n=4); doors(C, mid+4.2, n=4)
    for u in np.arange(1, L, 1.6): C.box('StSteel', u-.03, u+.03, .1, .2, 2.7, 5.95)
    # 남쪽(호수 쪽) 동쪽 동의 입구
    base = Kit(PT, K.P3); E = base.at(172, 0, pi); E.box('StSteel', -7, 7, .2, 4.4, 5.6, 6.0); E.box('StLamp', -6.5, 6.5, 3.6, 3.72, 5.58, 5.6); revolve(E, 0, 1.3); doors(E, -3.6, n=4); doors(E, 3.6, n=4); E.text('StSign', '공연장 · 극장', (0, 4.2, 6.55), (-1, 0, 0), (0, 0, 1), .85); [E.tube('StSteel', (u, 4.1, 0), (u, 4.1, 5.6), .10, 10) for u in (-6.5, -2.2, 2.2, 6.5)]
    for i in range(8): u = -40+i*4.7; E.box('StMetal', u+4.55, u+4.7, .2, .42, 0, 6.1) if abs(u) > 8 else None
    # ── 타워 로비: 회전문과 등, 안내 글씨
    NM = K.NM
    for sd in (1, -1):
        for k, t in ((10, '전망대 입구'), (20, '타워 로비'), (30, '사무동 입구')):
            p, q = (K.world(K.shell(0, 0, o, [k/NM])[0], 0, sd) for o in (-3.6, 0)); C = Kit(PT).at(p[0], p[1], atan2(q[1]-p[1], q[0]-p[0])-pi/2); revolve(C, 0, .5); doors(C, -3.0); doors(C, 3.0); C.box('StMetal', -4.2, 4.2, .05, .30, 3.15, 3.75); C.text('StSign', t, (0, .32, 3.45), (-1, 0, 0), (0, 0, 1), .34)
            for u in (-1.9, 1.9): C.box('StTactile', u-.3, u+.3, 1.9, 2.5, .0, .02)
        for s in np.linspace(.02, .98, 46):
            for o in (-2.4, .3): p = K.world(K.shell(K.ZB, 0, o, [s])[0], K.ZB-.52, sd); Kit(PT).lathe('StLamp', p[0], p[1], [(.001, p[2]), (.16, p[2]-.01)], 10)
    K.place('Shops', PT.mesh())

    # ── 길
    PT = K.Part('Street'); G = Kit(PT); R = [(r[1]/10, pts(r, 2)) for r in CT['roads']]; R = [(w, P) for w, P in R if len(P) > 1 and np.hypot(*(P-(-150, 40)).T).min() < 420]
    SEG = np.array([(*a, *b, w) for w, P in R for a, b in zip(P[:-1], P[1:])])
    def on_road(p, m=0.):
        a, b = SEG[:, :2], SEG[:, 2:4]; e = b-a; t = np.clip(((p-a)*e).sum(1)/np.maximum((e*e).sum(1), 1e-6), 0, 1); return bool((np.hypot(*(a+e*t[:, None]-p).T) < SEG[:, 4]/2+.3+m).any())
    # 도로 표시: (폭 가운데의 점, 진행 방향, 폭)
    def zebra(p, d, w, depth=4.):
        d = np.array(d, float)/np.hypot(*d); Z = G.at(p[0], p[1], atan2(d[1], d[0])); [Z.quad('StPaint', (-depth/2, u, .055), (depth/2, u, .055), (depth/2, u+.5, .055), (-depth/2, u+.5, .055)) for u in np.arange(-w/2+.35, w/2-.4, 1.)]
        for s in (-1, 1):                                                 # 점자 블록과 낮춘 턱
            Z.box('StTactile', -depth/2, depth/2, s*(w/2+.85)-.3, s*(w/2+.85)+.3, 0, .025); cuts.append((p+np.array((-d[1], d[0]))*s*(w/2+.3), depth/2+.4)); info['ped'].append([*[round(float(x), 2) for x in p+np.array((-d[1], d[0]))*s*(w/2+1.7)+d*(depth/2+.6)], round(float(atan2(d[0]*-s, -d[1]*-s)), 3), round(float(atan2(d[1], d[0])), 3)])
    cuts = []; zebra(np.array((-167.5, 55.)), (0, 1), 5.5, 4.4); zebra(np.array((-190, 120.)), (1, -.1), 5.5); zebra(np.array((-281.5, 93.)), (-.4, -.92), 5.5); zebra(np.array((-229., 34.)), (.84, -.54), 5.5)
    for p, d, w in (((-161, 10.), (-.55, .84), 18), ((-197, 13.), (.56, -.83), 17), ((-136, 102.4), (.92, .40), 14), ((-150, 117.), (-.93, -.37), 18), ((-238, 126.), (-.52, .855), 14), ((-268, 118.), (.565, -.825), 18), ((-270, 46.), (.93, .36), 14), ((-287, 63.), (-.94, -.35), 14)): zebra(np.array(p, float), d, w-.6)
    # 차로 화살표와 색깔 유도선
    def arrow(p, d, kind):
        A = G.at(p[0], p[1], atan2(d[1], d[0])); q = lambda *P: A.quad('StPaint', *[(a, b, .056) for a, b in P]); q((-2.4, -.08), (.4, -.08), (.4, .08), (-2.4, .08))
        if kind in 'su': q((.4, -.32), (1.8, 0), (.4, .32))
        if kind in 'lu': q((-.5, .08), (-.3, .08), (.35, .75), (.2, .88)); q((-.05, .98), (.62, .50), (.75, 1.35))
        if kind == 'r': q((-.5, -.08), (.2, -.88), (.35, -.75), (-.3, -.08)); q((-.05, -.98), (.75, -1.35), (.62, -.50))
    for p, d, n in (((-152, -4), (-.55, .84), 5), ((-279, 134), (.565, -.825), 5), ((-116, 111.5), (-.92, -.40), 0), ((-118, 130.), (-.93, -.37), 5), ((-306, 34), (.94, .33), 4)):
        d = np.array(d)/np.hypot(*d); r = np.array((d[1], -d[0]))
        for i in range(n):
            for s in (0, 26): arrow(np.array(p)+r*(i-(n-1)/2)*3.25-d*s, d, 'lusss'[i] if i < n-1 else 'r')
    # 연석: 도로 가장자리 가운데 다른 길에 덮이지 않는 곳
    for w, P in R:
        for s in (1, -1):
            for a, b in zip(P[:-1], P[1:]):
                L = np.hypot(*(b-a)); d = (b-a)/max(L, 1e-6); n = np.array((-d[1], d[0]))*s*(w/2+.38); m = max(1, int(L/2)); run = None
                for i in range(m+1):
                    ok = False
                    if i < m: p, q = a+d*L*i/m+n, a+d*L*(i+1)/m+n; c = (p+q)/2; ok = np.hypot(*(c-(-150, 40))) < 380 and not on_road(p, -.05) and not on_road(q, -.05) and not any(np.hypot(*(c-e[0])) < e[1] for e in cuts)
                    if ok and run is None: run = p
                    if not ok and run is not None: e = a+d*L*i/m+n; G.at(*run, atan2(*(e-run)[::-1])).box('StCurb', 0, np.hypot(*(e-run)), -.12, .12, 0, .15); run = None
    signals(K, G, info); subways(K, PT, G, CT, pts, info)
    # ── 버스 정류장
    for x, y, a in ((-91.5, -78.5, atan2(-.84, .543)), (-100.5, -64.8, atan2(-.84, .543)), (-88.5, 112.6, atan2(-.402, -.916)+pi/2+pi), (-44, 131.5, atan2(-.402, -.916)+pi/2+pi)): shelter(G.at(x, y, a), rg); info['shelters'].append([x, y, round(a, 3)])
    # ── 화단: 돌 턱과 낮은 생울타리, 꽃
    for p in CT['parks']:
        P = pts(p, 1); c = P.mean(0); A = abs(sum(P[i][0]*P[(i+1) % len(P)][1]-P[(i+1) % len(P)][0]*P[i][1] for i in range(len(P))))/2
        if not (-115 < c[0] < 150 and -120 < c[1] < 110) or A > 2600: continue
        for a, b in zip(P, np.roll(P, -1, 0)):
            L = np.hypot(*(b-a))
            if L < .8: continue
            E = G.at(*a, atan2(*(b-a)[::-1])); inn = 1 if K.inside(P, *[np.array([v]) for v in (a+b)/2+np.array((-(b-a)[1], (b-a)[0]))/L*.5])[0] else -1; E.box('StStone', -.1, L+.1, -.18, .18, 0, .42)
            for s in np.arange(.2, L-.9, 1.05):
                h, m = .62+.16*rg.random(), rg.random() <= .16; E.box('StBedPink' if m else 'StBed', s, s+1.0, inn*.55-.32, inn*.55+.32, .1, h)
                for q in (.25, .77): info['beds'].append([*np.round(E.f(s+q, inn*.55, .08), 2).tolist(), round(h+.12+.12*rg.random(), 2), int(m)])
    # ── 의자, 쓰레기통, 말뚝, 안내 기둥, 가판대
    for x, y, a in ((-131, 44, .3), (-128, 58, .8), (-122, 28, -.1), (-121, 12, .1), (-116, -6, .2), (-110, -24, .55), (-98, -44, .57), (-117, 74, 1.0), (-104, 88, .8), (-86, 100, .45), (-66, 108, .4), (-24, 40, .5), (6, 58, .3), (28, 36, 1.2), (52, 6, 1.9), (40, -40, .4), (12, -56, .1), (-20, -56, -.3), (76, -34, .5), (100, -10, .6)):
        B = G.at(x, y, a); [B.box('StWood', -.95, .95, v, v+.12, .42, .47) for v in (-.24, -.09, .06)]; [B.box('StWood', -.95, .95, .20+i*.03, .24+i*.03, .56+i*.15, .67+i*.15) for i in range(2)]; [B.box('StMetal', u-.04, u+.04, -.24, .26, 0, .42) for u in (-.75, .75)]; [B.box('StMetal', u-.03, u+.03, .19, .25, .42, .84) for u in (-.75, .75)]; info['keep'].append([x, y, 1.1])
    for x, y in ((-133.5, 48), (-119, 20), (-113, -12), (-101, 90), (-30, 38), (44, 14), (18, -58)): G.lathe('StMetal', x, y, [(.26, 0), (.28, .85), (.22, .95), (.10, .97)], 12); G.lathe('StSteel', x, y, [(.285, .62), (.285, .70)], 12)
    for i in range(11): t = i/10; G.lathe('StSteel', -163.6+t*2.2*0-0*t, 60+i*1.6, [(.07, 0), (.07, .82), (.03, .88)], 8); G.lathe('StSteel', -163.2, 20+i*1.5, [(.07, 0), (.07, .82), (.03, .88)], 8)
    for x, y, a in ((-126, 50, atan2(-.55, 1)-pi/2), (-124, -2, .5), (-60, 118, 2.0), (-10, -52, .2)):       # 안내 기둥
        B = G.at(x, y, a); B.box('StMetal', -.45, .45, -.09, .09, 0, 2.5); B.quad('StScreen', (-.38, .095, .75)[::1], (.38, .095, .75), (.38, .095, 2.0), (-.38, .095, 2.0)); B.quad('StScreen', (.38, -.095, .75), (-.38, -.095, .75), (-.38, -.095, 2.0), (.38, -.095, 2.0)); [B.text('StSign', '안내', (0, s*.10, 2.24), (-s, 0, 0), (0, 0, 1), .20) for s in (1, -1)]; info['keep'].append([x, y, .7])
    for x, y, a, m, t in ((-139, 74, -.95, 'StRed', '군밤 · 어묵'), (-104, 104, .4, 'StGreen', '꽃과 화분')):                # 가판대
        B = G.at(x, y, a); B.box('StCream', -1.5, 1.5, -.9, .9, .1, 1.05, 'StWood'); B.box('StMetal', -1.5, 1.5, -.9, -.82, 1.05, 2.4); [B.beam('StMetal', (u, v, 1.05), (u, v, 2.4), .06) for u in (-1.46, 1.46) for v in (.86,)]; B.hexa(m, [(-1.8, -1.0, 2.62), (1.8, -1.0, 2.62), (1.8, 1.7, 2.22), (-1.8, 1.7, 2.22), (-1.8, -1.0, 2.70), (1.8, -1.0, 2.70), (1.8, 1.7, 2.30), (-1.8, 1.7, 2.30)]); B.box(m, -1.8, 1.8, 1.66, 1.71, 1.98, 2.3); B.text('StSign', t, (0, 1.72, 2.14), (-1, 0, 0), (0, 0, 1), .20); B.box('StLamp', -1.2, 1.2, .5, .56, 2.34, 2.37)
        for i in range(16): u, v = -1.3+(i % 8)*.36, .15+(i//8)*.38; B.lathe(('StFlower', 'StHedge', 'StWood', 'StCream')[(i*5+i//8) % 4], u, v, [(.10, 1.05), (.14, 1.16), (.09, 1.27), (.01, 1.30)], 8)
        info['keep'].append([x, y, 2.2])
    # ── 길 이름과 깃발
    for x, y, a, t in ((-139, 87, .43, '올림픽로'), (-151.5, 6, atan2(.84, -.55), '송파대로')):
        B = G.at(x, y, a); B.tube('StSteel', (0, 0, 0), (0, 0, 3.3), .05, 8); B.box('StBlue', -.95, .95, -.025, .025, 2.75, 3.2); [B.text('StSign', t, (0, s*.03, 2.98), (-s, 0, 0), (0, 0, 1), .26) for s in (1, -1)]
    for x, y, a, L1, L2 in ((-118.5, -36, atan2(-.55, -.84), '↑ 천호 · 강변북로', '→ 올림픽공원'), (-62, 124, atan2(-.92, .40), '↑ 종합운동장', '← 석촌역')):          # 큰 길 안내판
        B = G.at(x, y, a); B.tube('StSteel', (0, 0, 0), (0, 0, 7.2), .14, 10); B.tube('StSteel', (0, 0, 6.6), (7.6, 0, 6.6), .08, 8); B.box('StBlue', 2.2, 7.4, .10, .16, 5.5, 7.6); [B.text('StSign', t, (4.8, .165, z), (-1, 0, 0), (0, 0, 1), .46) for t, z in ((L1, 7.05), (L2, 6.1))]
    K.place('Street', PT.mesh())
    json.dump(info, open(K.HERE+'/web/src/street.json', 'w'), separators=(',', ':'))
def revolve(C, u, v, r=1.35):
    """회전문: 둥근 유리 벽, 네 날개, 위의 원통"""
    for a0, a1 in ((-.62, .62), (pi-.62, pi+.62)): C.lathe('StPane', u, v, [(r, .02), (r, 2.5)], 10, True, a0, a1)
    for a in (-.62, .62, pi-.62, pi+.62): C.tube('StSteel', (u+r*cos(a), v+r*sin(a), 0), (u+r*cos(a), v+r*sin(a), 2.5), .035, 6)
    C.lathe('StMetal', u, v, [(r+.05, 2.5), (r+.08, 2.52), (r+.08, 3.0), (.001, 3.02)], 24); C.lathe('StMetal', u, v, [(.001, 2.49), (r+.05, 2.5)], 24); C.lathe('StStone', u, v, [(r+.04, 0), (r+.04, .02), (.001, .021)], 24)
    for i in range(4): a = i*pi/2+.5; e = (u+cos(a)*(r-.06), v+sin(a)*(r-.06)); C.quad('StPane', (u, v, .1), (*e, .1), (*e, 2.45), (u, v, 2.45)); C.beam('StSteel', (u, v, .07), (*e, .07), .04, .10); C.beam('StSteel', (*e, .04), (*e, 2.46), .04); C.beam('StSteel', (u+cos(a)*.4, v+sin(a)*.4, 1.05), (u+cos(a)*1.1, v+sin(a)*1.1, 1.05), .03)
    C.tube('StSteel', (u, v, 0), (u, v, 2.5), .05, 8)
def signals(K, G, info):
    """신호등: 기둥에서 차로 위로 뻗은 팔과 네 등(빨강, 노랑, 왼쪽 화살표, 초록). 켜진 빛은 웹 화면이 그린다"""
    for x, y, hx, hy, arm in ((-221, 116.5, -.52, .855, 9.5), (-223.5, 40.5, .56, -.83, 11.), (-176.5, 73.5, .90, .42, 8.5), (-265, 82, -.93, -.37, 9.5), (-152.5, 21.5, .55, -.84, 8.5), (-247, 142, .52, -.855, 8.)):
        a = atan2(hy, hx); B = G.at(x, y, a); B.lathe('StSteel', 0, 0, [(.22, 0), (.22, .25), (.13, .3), (.10, 6.9)], 10); B.tube('StSteel', (0, 0, 6.5), (0, arm, 6.7), .08, 8, .05); B.beam('StSteel', (0, 0, 5.6), (0, 1.6, 6.5), .05)      # 왼쪽(+v)으로 뻗는다. 등은 다가오는 차 쪽(-u)을 본다
        for v in (arm-1.1, arm*.45):
            B.box('StMetal', -.14, .10, v-.78, v+.78, 6.38, 6.82); B.box('StMetal', -.20, -.14, v-.84, v+.84, 6.34, 6.86); L = []
            for i in range(4): c = v+.57-i*.38; B.lathe('StMetal', -.24, c, [(.001, 6.6)]*2, 3) if 0 else B.tube('StMetal', (-.20, c, 6.60), (-.36, c, 6.60), .165, 12, .165, False); B.tube('StMetal', (-.20, c, 6.60), (-.21, c, 6.60), .15, 12); L.append([round(float(q), 2) for q in B.V(-.225, c, 6.60)])
            info['signals'].append(dict(h=[hx, hy], l=L))
    for x, y, a, ax in info['ped']:                                       # 보행 신호등
        B = G.at(x, y, a); B.tube('StSteel', (0, 0, 0), (0, 0, 3.1), .05, 8); B.box('StMetal', -.10, .10, -.14, .14, 2.45, 3.1); B.box('StTactile', -.07, .07, -.06, .06, .95, 1.2)
def subways(K, PT, G, CT, pts, info):
    """지하철 출입구: 땅으로 내려가는 계단, 타일 벽, 유리 지붕. 자리와 크기는 자료의 바닥 모양"""
    for b in CT['near']:
        P = pts(b, 2); c = P.mean(0)
        if b[1] > 60 or hypot(*(c-(-150, 0))) > 160 or len(P) > 5: continue
        E = P[1]-P[0], P[2]-P[1]; e = E[0] if np.hypot(*E[0]) > np.hypot(*E[1]) else E[1]; L = float(np.hypot(*e)); W = float(min(np.hypot(*E[0]), np.hypot(*E[1])))
        if W > 6 or L > 40: continue
        a = atan2(e[1], e[0]); a = a+pi if sin(a) < 0 else a; B = G.at(*c, a); W = max(W, 3.6); w, l = W/2, min(L, 17.)/2; info['pits'].append([[round(float(q), 2) for q in B.V(x, y, 0)[:2]] for x, y in ((-l+.5, -w+.25), (l, -w+.25), (l, w-.25), (-l+.5, w-.25))]); info['keep'].append([*[round(float(q), 2) for q in c], round(l+1.2, 2)])
        # +u 끝에서 들어가 -u 쪽으로 내려간다
        n = 24; run = 7.8; x0 = l-.6
        for i in range(n): x = x0-i*run/n; B.box('StStone', x-run/n, x, -w+.2, w-.2, -(i+1)*.165-.2, -(i+1)*.165+0); B.box('StTactile' if i == 0 else 'StSteel', x-.05, x, -w+.3, w-.3, -(i+1)*.165, -(i+1)*.165+.006)
        z = -n*.165; B.box('StStone', -l+.5, x0-run, -w+.2, w-.2, z-.2, z, 'StTile'); [B.box('StTile', -l+.5, l, s*(w-.12)-.12, s*(w-.12)+.12, z-.2, .02) for s in (1, -1)]; B.box('StTile', -l+.3, -l+.5, -w, w, z-.2, 0); B.box('StLamp', -l+.51, -l+.54, -w+.5, w-.5, -1.15, -.55); B.text('StGreen', '잠실역', (-l+.55, 0, -.85), (0, 1, 0), (0, 0, 1), .32); [B.box('StLamp', -l+1.0, x0-2, s*(w-.25)-.02, s*(w-.25)+.02, -.35, -.25) for s in (1, -1)]
        B.box('StStone', -l+.1, l+.1, -w-.18, -w+.28, 0, .52); B.box('StStone', -l+.1, l+.1, w-.28, w+.18, 0, .52); B.box('StStone', -l-.1, -l+.62, -w-.18, w+.18, 0, .52); B.box('StTactile', l+.35, l+.95, -w+.2, w-.2, 0, .02)
        for s in (1, -1):
            B.quad('StPane', (-l+.2, s*w, .52), (l, s*w, .52), (l, s*w, 2.55), (-l+.2, s*w, 2.55)); B.box('StSteel', -l+.1, l+.1, s*w-.05, s*w+.05, 2.50, 2.62); B.tube('StSteel', (x0, s*(w-.42), .9), (x0-run, s*(w-.42), z+.9), .025, 6)
            for x in np.linspace(-l+.2, l, 7): B.box('StSteel', x-.05, x+.05, s*w-.05, s*w+.05, .5, 2.6)
        B.quad('StPane', (-l+.2, -w, .52), (-l+.2, w, .52), (-l+.2, w, 2.55), (-l+.2, -w, 2.55)); T = np.linspace(-1, 1, 9); roof = lambda o: [(t*(w+.35), 2.62+o+.62*(1-t*t)) for t in T]
        PT.grid('StPane', [[B.V(x, y, z_) for y, z_ in roof(0)] for x in (-l-.1, l+.7)], smooth=True)
        for x in np.linspace(-l, l+.6, 8): B.path('StSteel', [(x, y, z_) for y, z_ in roof(.02)], .07, .09)
        for t in (0, 4, 8): y, z_ = roof(.03)[t]; B.beam('StSteel', (-l-.1, y, z_), (l+.7, y, z_), .06)
        # 역 이름 기둥: 2호선과 8호선의 색
        S = B.at(l+1.1, w+.9, 0); S.box('StMetal', -.12, .12, -.42, .42, 0, 4.3); S.box('StWhite', -.14, .14, -.42, .42, 2.3, 4.2)
        for s in (1, -1): S.text('StMetal', '잠실', (s*.145, 0, 2.72), (0, s, 0), (0, 0, 1), .30); S.text('StMetal', 'Jamsil', (s*.145, 0, 2.45), (0, s, 0), (0, 0, 1), .12); [(S.tube(m, (s*.14, y, 3.55), (s*.155, y, 3.55), .17, 18), S.text('StSign', t, (s*.16, y, 3.55), (0, s, 0), (0, 0, 1), .20)) for y, m, t in ((-.2*s, 'StGreen', '2'), (.2*s, 'StPink', '8'))]
        B.box('StGreen', l+.62, l+.70, -w, w, 2.62, 3.02); B.text('StSign', '잠실역  Jamsil', (l+.71, 0, 2.82), (0, 1, 0), (0, 0, 1), .24)
def shelter(B, rg):
    """버스 정류장. +u는 차가 가는 쪽, -v가 차도"""
    for u in (-4.3, -1.45, 1.45, 4.3): B.box('StMetal', u-.05, u+.05, .72, .84, 0, 2.55)
    for a, b in ((-4.3, -1.45), (-1.45, 1.45), (1.45, 4.3)): B.quad('StPane', (a, .78, .25), (b, .78, .25), (b, .78, 2.4), (a, .78, 2.4))
    B.hexa('StMetal', [(-4.7, -.75, 2.62), (4.7, -.75, 2.62), (4.7, 1.0, 2.5), (-4.7, 1.0, 2.5), (-4.7, -.75, 2.78), (4.7, -.75, 2.78), (4.7, 1.0, 2.62), (-4.7, 1.0, 2.62)]); B.box('StLamp', -4.2, 4.2, .1, .2, 2.535, 2.56)
    [B.box('StWood', -3.6, .8, v, v+.13, .43, .48) for v in (.28, .44, .60)]; [B.box('StMetal', u-.04, u+.04, .3, .7, 0, .43) for u in (-3.2, -1.4, .4)]
    B.box('StMetal', 4.25, 4.37, -.55, .75, .35, 2.35); [B.quad('StScreen', (4.31+s*.065, -.45*s+.1, .5), (4.31+s*.065, .45*s+.1, .5), (4.31+s*.065, .45*s+.1, 2.2), (4.31+s*.065, -.45*s+.1, 2.2)) for s in (1, -1)]
    B.box('StMetal', 1.9, 3.6, -.10, .02, 2.05, 2.5); [B.text('StLamp', t, (2.75, -.105, z), (1, 0, 0), (0, 0, 1), .10) for t, z in (('곧 도착  301', 2.38), ('3분  333', 2.17))]
    B.tube('StSteel', (-5.6, -.5, 0), (-5.6, -.5, 3.0), .045, 8); B.lathe('StBlue', -5.6, -.5, [(.001, 2.55), (.34, 2.56), (.34, 3.18), (.001, 3.19)], 16); B.text('StSign', '버스', (-5.6, -.86, 2.88), (1, 0, 0), (0, 0, 1), .22); B.box('StTactile', -5.2, 4.8, -1.55, -1.25, 0, .02)
