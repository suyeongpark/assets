"""보성 녹차밭(대한다원 일대) 모델. 단위 m, x 동쪽, y 북쪽, z = 해발 - 250. 원점 북위 34.7165도 동경 127.0795도
  python boseong_tea.py [출력 폴더]   -> boseong_tea.glb / .usdz / .blend, web/src/data/*
  ONLY=glb 이면 .glb와 화면 자료만 만든다.  LOOK=x,y,z,tx,ty,tz 이면 그 자리에서 본 작은 그림을 그린다
terrain.py(땅과 이랑의 자리) + kit.py(그림, 나무, 사람) -> 이 파일(건물과 시설, 심기, 내보내기)"""
import gzip, json, struct, sys, time
sys.dont_write_bytecode = True
from kit import *
import terrain as L
from terrain import ground, WAYS, CLEAR, fbm, ss
from mathutils import Matrix, Vector
import os; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))); NAME = 'boseong_tea'; ONLY = os.environ.get('ONLY'); T0 = time.time(); WEB = f'{OUT}/web/src/data'; os.makedirs(WEB, exist_ok=True)
gz = lambda x, y: float(ground(np.array([x]), np.array([y]))[0]); INST = []; SPOT = {}
def put(n, x, y, z=None, r=0., s=1., tint=None): INST.append((n, x, y, gz(x, y) if z is None else z, r, s, tint))
trees(); people()
WD, WL, WG = (.50, .36, .23), (.66, .50, .33), (.44, .41, .37)       # 나무: 짙은 것, 밝은 것, 바랜 것
# ══ 나무 계단과 난간
def treads(n, way, w, rail=0):
    q, _, _, z = WAYS[way]; g = Geo(n); z = ground(q[:, 0], q[:, 1]); d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; r = np.random.default_rng(3); zmax = z[0]; last = 0
    up = z[-1] > z[0]; idx = range(1, len(q)*4); f = lambda t: (np.interp(t/4, range(len(q)), q[:, 0]), np.interp(t/4, range(len(q)), q[:, 1]), np.interp(t/4, range(len(q)), z)); h = z[0]
    for t in idx:
        x, y, zz = f(t)
        if zz < h+.165: continue
        i = min(len(q)-1, t//4); u = d[i]; v = A([-u[1], u[0]]); h = zz; a = A([x, y]); c = A(WG)*r.uniform(.85, 1.15); g.bar('Wood', (*(a-v*w/2), zz+.045), (*(a+v*w/2), zz+.045), .13, .17, c); b = a-u*.27; g.bar('Wood', (*(b-v*w*.48), zz-.03), (*(b+v*w*.48), zz-.03), .42, .05, c*1.12)
    if rail:
        for s in (-1, 1) if rail == 2 else (1,):
            P = [A([*(q[i]+s*A([-d[i][1], d[i][0]])*(w/2+.16)), 0]) for i in range(0, len(q), 2)]; P = [p+A([0, 0, gz(p[0], p[1])]) for p in P]
            for i, p in enumerate(P): g.rod('Wood', p-A([0, 0, .3]), p+A([0, 0, .92]), .045, 6, WL)
            for p, o in zip(P, P[1:]): [g.rod('Wood', p+A([0, 0, h_]), o+A([0, 0, h_]), .028, 5, WL, (False, False)) for h_ in (.86, .48)]
    else:
        for s in (-1, 1): P = [(*(q[i]+s*A([-d[i][1], d[i][0]])*(w/2+.05)), z[i]+.05) for i in range(0, len(q), 3)]; [g.rod('Wood', a, b, .075, 6, WG, (False, False)) for a, b in zip(P, P[1:])]
    put(n, 0, 0, 0)
treads('Stair', 'stair', 2.9); treads('Trail', 'zig', 1.5, 1)
def deck(n, x, y, w, d, rot, roof=False):                       # 전망대: 널마루와 엇갈린 난간
    g = Geo(n); c, s = cos(rot), sin(rot); P = [(a*w/2, b*d/2) for a in (-1, -.33, .33, 1) for b in (-1, 1)]; W = lambda a, b: (x+a*c-b*s, y+a*s+b*c); top = max(gz(*W(a, b)) for a, b in P)+.12; r = np.random.default_rng(5); m = int(w/.15)
    for i in range(m): u = -w/2+(i+.5)*w/m; g.box('Wood', u-w/m*.47, u+w/m*.47, -d/2, d/2, .0, .05, A(WL)*r.uniform(.82, 1.1))
    for b in (-d/2+.1, 0, d/2-.1): g.box('Wood', -w/2, w/2, b-.06, b+.06, -.16, 0, WD)
    for a, b in P: g.rod('Wood', (a*.96, b*.96, gz(*W(a, b))-top-.4), (a*.96, b*.96, 0), .08, 8, WD)
    def rail(p, q):
        p, q = A(p), A(q); l = np.linalg.norm(q-p); k = max(1, round(l/1.35))
        for i in range(k+1): u = lerp(p, q, i/k); g.box('Wood', u[0]-.05, u[0]+.05, u[1]-.05, u[1]+.05, 0, 1.06, WD)
        g.bar('Wood', (*p, 1.09), (*q, 1.09), .14, .06, WL); g.bar('Wood', (*p, .16), (*q, .16), .06, .07, WD)
        for i in range(k): u, v = lerp(p, q, i/k), lerp(p, q, (i+1)/k); g.bar('Wood', (*u, .20), (*v, 1.02), .05, .05, WD); g.bar('Wood', (*u, 1.02), (*v, .20), .05, .05, WD)
    e, f = w/2-.08, d/2-.08; rail((-e, f), (e, f)); rail((-e, f), (-e, -f*.1)); rail((e, f), (e, -f)); put(n, x, y, top, rot); SPOT[n] = [x, y, top+.05, rot, w, d]; return top
deck('DeckCenter', -112, 13.5, 11, 6.5, .12); deck('DeckTea', -176.5, 121, 5.5, 3.4, pi+.25); deck('DeckSea', -268, 112.5, 7, 4.6, pi+.35)
# ══ 울타리, 안내판, 의자, 등
def along(way, a, b, st, off, f):
    q = WAYS[way][0]; d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; t = np.arange(a, min(b, len(q)-1.01), st)
    for i, u in enumerate(t): k = int(u); p = lerp(q[k], q[k+1], u-k)+off*A([-d[k][1], d[k][0]]); f(i, p[0], p[1], atan2(d[k][1], d[k][0]))
g = Geo('Fence'); r = np.random.default_rng(8); FP = {}
for way, a, b, off in (('mid', 3, 76, 1.55), ('east', 12, 60, -1.65)):
    P = []; along(way, a, b, .17, off, lambda i, x, y, an: P.append((x, y, gz(x, y))))
    for i, (x, y, z) in enumerate(P): h = r.uniform(.72, .98); g.rod('Wood', (x, y, z-.2), (x+r.normal()*.012, y+r.normal()*.012, z+h), .040, 5, A((.70, .63, .50))*r.uniform(.75, 1.12), (False, True))
    for h in (.30, .62): [g.rod('Wood', A(p)+A([0, 0, h]), A(q)+A([0, 0, h]), .022, 4, (.55, .46, .32), (False, False)) for p, q in zip(P[::9], P[9::9])]
put('Fence', 0, 0, 0)
g = Geo('Signpost'); g.box('Paint', -.055, .055, -.055, .055, -.3, 2.05, (.028, .16, .060)); g.lathe('Paint', [(.085, 2.05), (.03, 2.13), (.004, 2.14)], 8, (.028, .16, .06)); g.box('Paint', .055, 1.10, -.03, .03, 1.62, 1.92, (.024, .185, .070)); g.box('Paint', -1.10, -.055, -.03, .03, 1.24, 1.54, (.024, .185, .070))
SIGNS = [(-88, -8, .5, '중앙전망대', '차밭전망대'), (-172, 114.5, .1, '차밭전망대', '바다전망대'), (-262, 107, .2, '바다전망대', '편백나무 산책로'), (-38, 66, .6, '단풍길', '중앙전망대'), (-30, -112.5, -.1, '매표소', '차밭'), (119, -127, 0, '주차장', '삼나무길')]
for x, y, a, *_ in SIGNS: put('Signpost', x, y, None, a)
g = Geo('Bench')
for z, y0, y1 in ((.44, -.22, -.09), (.44, -.06, .07), (.44, .10, .23)): g.box('Wood', -.85, .85, y0, y1, z, z+.04, WL)
for z in (.62, .78): g.box('Wood', -.85, .85, .24, .28, z, z+.11, WL)
for x in (-.7, .7): g.box('Paint', x-.03, x+.03, -.2, .27, 0, .44, (.06, .06, .06)); g.box('Paint', x-.03, x+.03, .27, .31, 0, .9, (.06, .06, .06))
for x, y, a in ((-99, -104, .2), (-88, -119, pi+.1), (-107, 10.5, pi+.1), (-42, 57.6, 2.6), (-178, 121.6, .25), (60, -109.5, 0), (10, -110, 0), (118, -152, 0)): put('Bench', x, y, SPOT['DeckCenter'][2] if -117 < x < -106 else SPOT['DeckTea'][2] if x < -170 else None, a)
g = Geo('PathLamp'); g.lathe('Paint', [(.07, -.2), (.07, .02), (.045, .05), (.045, .82), (.075, .85)], 8, (.10, .09, .08)); g.lathe('Lamp', [(.062, .85), (.062, 1.0)], 8, (1, .86, .62)); g.lathe('Paint', [(.10, 1.0), (.09, 1.04), (.01, 1.08)], 8, (.10, .09, .08)); LAMPS = []
def lamp(i, x, y, a): put('PathLamp', x, y); LAMPS.append([round(x, 1), round(y, 1), round(gz(x, y)+.95, 2)])
along('cedar', 6, 999, 13, 1.75, lamp); along('stair', 4, 999, 11, -1.85, lamp); along('mid', 4, 105, 14, -1.7, lamp); along('east', 6, 999, 15, 1.7, lamp); along('plaza', 6, 999, 14, -3.0, lamp)
# ══ 무덤과 석물: 차밭 가운데의 빈터
x, y, _ = CLEAR['tomb']; g = Geo('Tombs'); z0 = gz(x, y)
for a, b, q in ((-3.2, 1.0, 2.3), (1.9, 2.4, 2.1), (1.2, -2.6, 2.0)): h = gz(x+a, y+b)-z0; g.loft('Paint', [[(a+q*w*cos(t), b+q*w*sin(t), h+v) for t in np.arange(18)/18*2*pi] for w, v in ((1.04, -.3), (1., .10), (.92, .55), (.72, 1.0), (.38, 1.28), (.02, 1.36))], c=(.16, .23, .065))
for a, b in ((-5.6, -3.6), (5.2, -4.6)): h = gz(x+a, y+b)-z0; g.box('Paint', a-.2, a+.2, b-.2, b+.2, h-.2, h+.25, (.42, .41, .38)); g.rod('Paint', (a, b, h+.25), (a, b, h+1.55), .11, 8, (.48, .47, .44), r2=.09); g.ball('Paint', (a, b, h+1.66), .13, 8, 5, (.48, .47, .44))
g.box('Paint', -1.6, .2, -4.4, -3.6, gz(x-.7, y-4)-z0-.1, gz(x-.7, y-4)-z0+.32, (.45, .44, .41)); put('Tombs', x, y)
# ══ 건물
def gable(g, w, d, h, rise, wall, roof, over=.6, base=.3, my=None):   # 맞배지붕 집의 뼈대. 앞은 -y
    g.box('Paint', -w/2-.2, w/2+.2, -d/2-.2, d/2+.2, -1.2, base, (.42, .40, .37)); g.box('Paint', -w/2, w/2, -d/2, d/2, base, h, wall, 'b'); W, D_ = w/2+over, d/2+over; k = rise/(d/2); e = h-over*k
    for x in (-w/2, w/2): g.add('Paint', [(x, -d/2, h), (x, d/2, h), (x, 0, h+rise)], [[0, 1, 2] if x > 0 else [2, 1, 0]], None, wall)
    for s in (-1, 1): g.loft('Roof', [[(x, s*D_, e+.02), (x, 0, h+rise+.02), (x, 0, h+rise+.16), (x, s*D_, e+.16)][::-s] for x in (-W, W)], cap=(True, True), c=roof)
    for x in (-W, W): [g.bar('Wood', (x, s*D_, e+.02), (x, 0, h+rise+.02), .10, .24, WD) for s in (-1, 1)]
    g.rod('Roof', (-W, 0, h+rise+.17), (W, 0, h+rise+.17), .11, 8, A(roof)*.8)
def window(g, x, y, z, w, h, mul=2, frame=WD, glass=(.10, .13, .14)):
    g.box('Glass', x-w/2, x+w/2, y-.02, y+.03, z, z+h, glass); [g.box('Wood', a-.04, a+.04, y-.07, y+.05, z-.05, z+h+.05, frame) for a in np.linspace(x-w/2, x+w/2, mul+1)]; [g.box('Wood', x-w/2-.06, x+w/2+.06, y-.08, y+.05, b-.05, b+.05, frame) for b in (z, z+h)]
CAF = (-58.7, -98.6, atan2(5, 21.6)); g = Geo('TeaHouse'); gable(g, 21.5, 7.6, 3.5, 2.1, (.70, .60, .46), (.42, .15, .085), 1.0)
for x in np.linspace(-9.4, 9.4, 9): g.box('Wood', x-.11, x+.11, -3.95, -3.70, .3, 3.5, WD)
for i, x in enumerate(np.linspace(-8.2, 8.2, 8)): window(g, x, -3.82, .35 if i in (3, 4) else 1.0, 1.9, 2.5 if i in (3, 4) else 1.75, 2)
for x in (-10.76, 10.76): g.box('Wood', x-.04, x+.04, -3.7, 3.7, 1.9, 2.05, WD)
r = np.random.default_rng(6)
for i in range(136): u = -10.2+i*.15; g.box('Wood', u-.07, u+.07, -10.2, -3.9, .26, .32, A(WL)*r.uniform(.82, 1.08))
g.box('Wood', -10.3, 10.2, -10.2, -3.9, .10, .26, WD); [g.box('Wood', u, u+1.4, -10.75, -10.2, -.1, .15, WL) for u in (-1.4, 0)]
for x, y in ((-10, -10), (-4, -10), (4, -10), (10, -10)): g.rod('Wood', (x, y, .3), (x, y, 2.9), .075, 8, WD)
for y in (-10,): g.bar('Wood', (-10.3, y, 2.95), (10.3, y, 2.95), .12, .18, WD)
# 시렁의 살은 처마 끝에 댄 받침목에서 끝나고, 간판은 앞 보의 마당 쪽에 건다. 둘 다 지붕과 겹치지 않는다
for u in np.arange(-10, 10.1, .8): g.bar('Wood', (u, -10.35, 3.08), (u, -4.82, 3.206), .07, .10, WL)
g.box('Wood', -10.3, 10.3, -4.94, -4.84, 2.97, 3.15, WD); g.box('Paint', -2.75, 2.75, -10.17, -10.09, 2.49, 2.99, (.10, .055, .03)); [g.box('Wood', u-.04, u+.04, -10.09, -10.05, 2.52, 2.96, WD) for u in (-2.2, 0, 2.2)]
put('TeaHouse', CAF[0], CAF[1], L._flat['cafe'], CAF[2]); FL = L._flat['cafe']+.32
def cafe(n, x, y, r=0., z=None): c, s = cos(CAF[2]), sin(CAF[2]); X, Y = CAF[0]+x*c-y*s, CAF[1]+x*s+y*c; put(n, X, Y, FL if z is None else z, CAF[2]+r); SPOT[n] = [round(X, 3), round(Y, 3), round(FL if z is None else z, 3), round(CAF[2]+r, 4)]
# 탁자와 다기, 가마솥, 멍석
g = Geo('TeaTable'); g.box('Wood', -.95, .95, -.42, .42, .66, .71, A(WL)*1.05); [g.box('Wood', a-.04, a+.04, b-.04, b+.04, 0, .66, WD) for a in (-.85, .85) for b in (-.34, .34)]; [g.box('Wood', -.9, .9, b-.02, b+.02, .56, .66, WD) for b in (-.34, .34)]
for y0 in (-.95, .72): g.box('Wood', -.85, .85, y0, y0+.24, .40, .44, WL); [g.box('Wood', a-.03, a+.03, y0+.03, y0+.21, 0, .40, WD) for a in (-.7, .7)]
g.box('Wood', -.40, .34, -.235, .235, .71, .725, (.34, .20, .12)); [g.box('Wood', *b, .725, .745, (.30, .17, .10)) for b in ((-.40, .34, -.235, -.222), (-.40, .34, .222, .235), (-.40, -.387, -.235, .235), (.327, .34, -.235, .235))]; cafe('TeaTable', 2.4, -7.0)
CEL = (.42, .55, .46)                                             # 옅은 푸른빛의 자기
g = Geo('Cup'); g.lathe('Gloss', [(.018, 0), (.020, .005), (.030, .014), (.038, .032), (.042, .050), (.0395, .050), (.035, .032), (.026, .016), (.001, .011)], 28, CEL)
g = Geo('Pot'); g.lathe('Gloss', [(.036, 0), (.040, .005), (.060, .020), (.069, .045), (.064, .068), (.046, .082), (.034, .085)], 28, CEL); g.lathe('Gloss', [(.040, .083), (.038, .090), (.022, .098), (.007, .101), (.006, .107), (.012, .112), (.011, .121), (.001, .125)], 24, CEL); tube(g, [(.060, 0, .036), (.085, 0, .048), (.100, 0, .070), (.112, 0, .083)], .013, .006, 10, CEL, 'Gloss', 1.); tube(g, [(0, .062, .050), (0, .10, .060), (0, .150, .068)], .011, .013, 10, CEL, 'Gloss', 1.)
g = Geo('Pitcher'); g.lathe('Gloss', [(.030, 0), (.034, .004), (.046, .020), (.050, .045), (.046, .070), (.049, .078), (.0465, .078), (.043, .068), (.044, .044), (.036, .018), (.001, .010)], 28, CEL)
g = Geo('Caddy'); g.lathe('Wood', [(.032, 0), (.034, .004), (.034, .062), (.031, .066)], 20, (.36, .22, .12)); g.lathe('Wood', [(.0345, .066), (.0345, .090), (.030, .094), (.001, .095)], 20, (.42, .26, .14))
g = Geo('Kiln'); r = np.random.default_rng(7)                       # 가마솥을 건 흙 부뚜막
g.loft('Paint', [[(w*1.0*cos(t)*1.02, w*.86*sin(t), z) for t in np.arange(20)/20*2*pi] for w, z in ((.80, 0), (.79, .30), (.76, .60), (.72, .655), (.60, .655))], c=(.50, .36, .24)); g.box('Paint', -.20, .20, -.73, -.50, .02, .30, (.030, .022, .018)); g.lathe('Metal', [(.585, .655), (.60, .69), (.56, .70), (.49, .62), (.36, .50), (.18, .435), (.001, .425)], 32, (.055, .055, .058)); g.add('Lamp', [(-.17, -.735, .03), (.17, -.735, .03), (.13, -.735, .16), (-.13, -.735, .16)], [[0, 1, 2, 3]], None, (1, .35, .08)); cafe('Kiln', -7.0, -7.2)
g = Geo('Mat'); n = 34
for i in range(n): u = -.85+i*1.7/n; g.rod('Wood', (u+.025, -.62, .012), (u+.025, .62, .012), .024, 5, A((.66, .52, .30))*r.uniform(.85, 1.12))
for v in (-.5, -.17, .17, .5): g.box('Wood', -.86, .86, v-.008, v+.008, .03, .04, (.42, .30, .17))
cafe('Mat', -3.0, -7.2, 0)
g = Geo('Tray'); g.lathe('Paint', [(.30, 0), (.36, .02), (.42, .085), (.405, .085), (.35, .028), (.01, .022)], 24, (.46, .30, .14)); cafe('Tray', -5.1, -6.4)
g = Geo('CafeSet'); g.lathe('Paint', [(.22, 0), (.20, .03), (.03, .05), (.03, .70)], 10, (.10, .10, .10)); g.lathe('Wood', [(.42, .70), (.42, .735)], 20, WL)
for a in (.4, 2.5, 4.6): x, y = .78*cos(a), .78*sin(a); None; g.loft('Wood', [[(x+.17*cos(t), y+.17*sin(t), z) for t in np.arange(10)/10*2*pi] for z in (.42, .455)], cap=(True, True), c=WL); [g.rod('Paint', (x+.12*cos(b), y+.12*sin(b), 0), (x+.09*cos(b), y+.09*sin(b), .42), .012, 4, (.1, .1, .1)) for b in (0, 2.1, 4.2)]
for x, y in ((6.4, -6.0), (8.8, -8.4), (5.6, -9.0)): cafe('CafeSet', x, y, x)
g = Geo('Store'); gable(g, 20, 10.5, 3.7, 2.6, (.66, .62, .55), (.30, .31, .33), .9); [window(g, x, -5.27, 1.0, 2.4, 1.8, 3) for x in (-7.8, -4.2, 4.2, 7.8)]; window(g, 0, -5.27, .32, 3.0, 2.6, 4); g.box('Paint', -4, 4, -6.27, -6.17, 3.1, 3.7, (.05, .20, .09)); put('Store', 134.6, -195, None, pi-.06)
g = Geo('Booth'); gable(g, 4.6, 3.4, 2.7, 1.1, (.55, .40, .26), (.33, .17, .10), .55); window(g, 0, -1.72, 1.05, 2.2, 1.0, 2); put('Booth', 141, -124.5, None, .15)
g = Geo('LogCabin'); g.box('Paint', -4.2, 4.2, -3.2, 3.2, -1, .3, (.40, .38, .35))
for i in range(9): z = .42+i*.29; [g.rod('Wood', (-4.3, s*2.9, z), (4.3, s*2.9, z), .155, 8, A((.58, .38, .22))*(.9+.03*(i % 4))) for s in (-1, 1)]; [g.rod('Wood', (s*4., -3.2, z+.145), (s*4., 3.2, z+.145), .155, 8, A((.55, .36, .21))*(.9+.03*(i % 3))) for s in (-1, 1)]
for s in (-1, 1): g.loft('Roof', [[(x, s*3.9, 2.55), (x, 0, 5.0), (x, 0, 5.16), (x, s*3.9, 2.71)][::-s] for x in (-5, 5)], cap=(True, True), c=(.36, .20, .12)); g.add('Wood', [(s*3.95, -2.9, 3.05), (s*3.95, 2.9, 3.05), (s*3.95, 0, 4.9)], [[0, 1, 2][::s]], None, (.5, .33, .2))
window(g, -2.2, -3.08, 1.1, 1.3, 1.1, 2); window(g, 2.2, -3.08, 1.1, 1.3, 1.1, 2); g.box('Wood', -.5, .5, -3.12, -3.0, .32, 2.3, WD); put('LogCabin', CLEAR['log'][0], CLEAR['log'][1], L._flat['log'], .55)
g = Geo('Pavilion'); oc = lambda r_, z: [(r_*cos(a), r_*sin(a), z) for a in (np.arange(8)+.5)/8*2*pi]; g.loft('Paint', [oc(3.1, -1.2), oc(3.1, .15)], cap=(False, True), c=(.45, .43, .40)); g.loft('Wood', [oc(2.85, .15), oc(2.85, .55)], cap=(False, True), c=WL)
for p in oc(2.5, 0): g.rod('Wood', (p[0], p[1], .15), (p[0], p[1], 3.0), .12, 10, (.46, .20, .12))
P = oc(2.5, 0)
for a, b in zip(P[:7], P[1:8]): g.bar('Wood', (*a[:2], 1.05), (*b[:2], 1.05), .07, .07, (.42, .2, .12)); g.bar('Wood', (*a[:2], 2.85), (*b[:2], 2.85), .14, .22, (.30, .14, .09)); [g.rod('Wood', (*lerp(A(a), A(b), t)[:2], .55), (*lerp(A(a), A(b), t)[:2], 1.05), .025, 4, (.42, .2, .12)) for t in np.linspace(.12, .88, 6)]
g.bar('Wood', (*P[7][:2], 2.85), (*P[0][:2], 2.85), .14, .22, (.30, .14, .09)); g.loft('Roof', [oc(2.4, 2.95), oc(3.9, 2.98), oc(3.92, 3.10), oc(2.6, 3.62), oc(1.3, 4.45), oc(.22, 5.35)], cap=(True, False), c=(.34, .35, .37)); [g.bar('Roof', a, b, .13, .13, (.28, .29, .31)) for u, v in ((3.92, 2.6), (2.6, 1.3), (1.3, .22)) for a, b in zip(oc(u, {3.92: 3.14, 2.6: 3.66, 1.3: 4.49}[u]), oc(v, {2.6: 3.66, 1.3: 4.49, .22: 5.39}[v]))]; g.lathe('Roof', [(.26, 5.3), (.30, 5.5), (.18, 5.75), (.02, 6.0)], 8, (.3, .31, .33)); put('Pavilion', -216, -103, None, 0)
def block(n, i, h, wall, band, flr=3.6, roof=(.42, .43, .44)):       # 지도의 바깥선을 세운 건물
    p = L.lines('bld')[i][:-1]; a = np.sum(p[:, 0]*np.roll(p[:, 1], -1)-p[:, 1]*np.roll(p[:, 0], -1)); p = p if a > 0 else p[::-1]; c = p.mean(0); q = p-c; z = min(gz(*v) for v in p); H = max(gz(*v) for v in p)-z+h; g = Geo(n); g.ext('Paint', q, -1.5, H, wall, (False, False)); g.ext('Paint', q*1.0, H, H+.01, roof); g.ext('Paint', q*1.025, H-.5, H+.35, A(wall)*.86, (False, False)); g.ext('Paint', q*.985, H-.5, H+.35, A(wall)*.7, (False, False)); g.p['Paint']['f'][-len(q):] = [f[::-1] for f in g.p['Paint']['f'][-len(q):]]; g.add('Paint', [v for a_, b_ in zip(q*.985, q*1.025) for v in ((*a_, H+.35), (*b_, H+.35))], [[2*k, 2*k+1, (2*k+3) % (2*len(q)), (2*k+2) % (2*len(q))] for k in range(len(q))], None, A(wall)*.9)
    for u, v in zip(q, np.roll(q, -1, 0)):
        l = np.linalg.norm(v-u)
        if l < 3: continue
        d = (v-u)/l; o = A([d[1], -d[0]])*.05
        for f in range(int(h//flr)):
            zz = H-h+f*flr+1.0; m = max(1, int(l/2.4))
            for k in range(m): a_, b_ = u+d*(l*(k+.12)/m)+o, u+d*(l*(k+.88)/m)+o; g.add('Glass', [(*a_, zz), (*b_, zz), (*b_, zz+1.7), (*a_, zz+1.7)], [[0, 1, 2, 3]], None, band)
    put(n, *c, z)
bid = {int(b): i for i, b in enumerate(L.D['bld_id'])}; block('Museum', bid[470704295], 11.2, (.70, .69, .66), (.10, .16, .18)); block('YouthCenter', bid[605781562], 9, (.72, .66, .56), (.12, .16, .18), 3.); block('Botjae', bid[491541333], 9.5, (.74, .74, .72), (.12, .17, .19), 4.4)
g = Geo('House'); gable(g, 11, 8, 5.4, 2.6, (.80, .76, .68), (.60, .20, .075), .7); [window(g, x, -4.02, z, 1.6, 1.2, 2, (.8, .8, .78)) for x in (-3.6, 0, 3.6) for z in (1.1, 3.6)]
g = Geo('Farmhouse'); gable(g, 10, 6.5, 3., 1.7, (.76, .73, .67), (.62, .62, .64), .6); [window(g, x, -3.27, 1.0, 1.6, 1.2, 2, (.6, .6, .6)) for x in (-3, 0, 3)]
r = np.random.default_rng(12); HOUSES = []
for i, (x, y) in enumerate(((398, 268), (418, 282), (440, 262), (424, 248), (402, 292), (462, 270), (448, 290), (386, 310), (472, 248), (410, 316), (434, 312), (484, 226))): put('House', x, y, None, r.uniform(-.4, .4), r.uniform(.8, 1.1)); HOUSES.append((x, y))
for p in L.lines('home'):
    lo, hi = p.min(0), p.max(0)
    for _ in range(26):
        q = r.uniform(lo, hi); 
        if L.look(L.raster([p]), *q) > .5 and all(hypot(q[0]-a, q[1]-b) > 17 for a, b in HOUSES) and max(abs(q)) < 2400: put('Farmhouse', *q, None, r.uniform(-.6, .6)+pi*(r.random() < .5)); HOUSES.append(tuple(q))
g = Geo('Pylon'); g.box('Paint', -.8, .8, -.35, .35, 0, 8.6, (.74, .75, .74)); g.box('Paint', -.81, .81, -.36, .36, 1.2, 2.3, (.05, .24, .11)); g.box('Paint', -1.1, 1.1, -.6, .6, -.5, .25, (.4, .39, .37)); put('Pylon', 455, -184, None, -.7)
g = Geo('Car'); sd = lambda y, k: [(k*x, y, z) for x, z in ((-2.12, .34), (2.12, .34), (2.16, .62), (1.98, .84), (1.05, .92), (.45, 1.36), (-1.15, 1.40), (-1.86, .96), (-2.14, .82))]
g.loft('Cloth', [sd(-.86, .985), sd(-.89, 1), sd(.89, 1), sd(.86, .985)][::-1], cap=(True, True), c=(1, 1, 1))
for s in (-1, 1): g.add('Glass', [(x, s*.897, z) for x, z in ((.92, .95), (.42, 1.30), (-1.08, 1.33), (-1.62, .97))], [[0, 1, 2, 3][::-s]], None, (.03, .035, .04)); [g.rod('Paint', (x, s*.74, .33), (x, s*.905, .33), .33, 14, (.025, .025, .027)) for x in (-1.32, 1.32)]; [g.rod('Metal', (x, s*.90, .33), (x, s*.915, .33), .19, 10, (.5, .5, .52)) for x in (-1.32, 1.32)]
for a, b, u, v in ((1.02, .94, .50, 1.325), (-1.80, .99, -1.18, 1.365)): d = A([b-v, 0, u-a]); d = d/np.linalg.norm(d)*.012*(1 if a < 0 else -1); g.add('Glass', A([(a, -.74, b), (a, .74, b), (u, .70, v), (u, -.70, v)])+d*A([1, 1, 1]), [[0, 1, 2, 3] if a > 0 else [3, 2, 1, 0]], None, (.03, .035, .04))
PAL = [(.75, .76, .77), (.09, .09, .10), (.35, .36, .38), (.66, .66, .68), (.045, .07, .14), (.30, .035, .03), (.52, .50, .44)]; CARS = []
for i, m in zip(L.D['park_id'], L.lines('park')):
    if abs(m).max() > 700: continue
    e = np.diff(m, axis=0); k = np.argmax(np.hypot(*e.T)); a = atan2(e[k][1], e[k][0]); R = A([[cos(a), sin(a)], [-sin(a), cos(a)]]); q = m@R.T; lo, hi = q.min(0), q.max(0); ma = L.raster([m], None, 700, 1.)
    for row, y in enumerate(np.arange(lo[1]+3.2, hi[1]-2.4, 8.2)):
        for x in np.arange(lo[0]+2, hi[0]-2, 2.7):
            c = [A([x+dx, y+dy])@R for dx, dy in ((-1, -2.6), (1, -2.6), (1, 2.6), (-1, 2.6))]
            if r.random() < .42 and all(L.look(ma, u, v, 700, 1.) > .5 for u, v in c): w = A([x, y])@R; CARS.append((*w, a+pi/2*(1 if row % 2 else -1), PAL[r.integers(7)]))
for x, y, a, c in CARS: put('Car', x, y, gz(x, y)+.02, a, 1, c)
print('cars', len(CARS))
g = Geo('Rock'); g.loft('Paint', [[(A([cos(t), sin(t)*.8])*w*(1+.12*sin(3*t+1)+.06*sin(5*t+z*3))).tolist()+[z*(1+.10*sin(2*t))] for t in np.arange(16)/16*2*pi] for w, z in ((.60, -.3), (.66, .02), (.62, .20), (.50, .34), (.30, .42), (.08, .44))], cap=(False, True), c=(.20, .19, .17))
along('plaza', 34, 999, 1.5, -3.6, lambda i, x, y, a: put('Rock', x+r.normal()*.2, y+r.normal()*.2, gz(x, y)-.14, r.random()*6, r.uniform(.4, .8))); along('stair', 1, 9, 1.4, 2.9, lambda i, x, y, a: put('Rock', x, y, None, r.random()*6, r.uniform(.6, 1.1))); along('stair', 1, 9, 1.4, -2.9, lambda i, x, y, a: put('Rock', x, y, None, r.random()*6, r.uniform(.6, 1.1)))
x, y, q = CLEAR['pond']; g = Geo('Pond'); g.loft('Paint', [[(w*cos(t)*(1+.13*sin(2*t+1)+.06*sin(5*t)), w*.8*sin(t)*(1+.13*sin(2*t+1)), z) for t in np.arange(28)/28*2*pi] for w, z in ((7.6, .02), (7.2, .10), (6.7, .04), (6.2, -.3))], c=(.33, .30, .25)); g.add('Gloss', [(6.8*cos(t)*(1+.13*sin(2*t+1)+.06*sin(5*t)), 6.8*.8*sin(t)*(1+.13*sin(2*t+1)), .045) for t in np.arange(28)/28*2*pi], [list(range(28))], None, (.030, .052, .040)); put('Pond', x, y, L._flat['pond']+.02)
for i in range(18): t = i/18*2*pi; put('Rock', x+7.6*cos(t), y+6.2*sin(t), None, r.random()*6, r.uniform(.5, .95))
# 새순: 한 싹에 두 잎. 가까이 보는 볼거리와 찻잎 심기에 쓴다. 길이는 실제 크기
def leaf(g, M, l, w, c0, c1, fold=.35, curl=.35, k=9, jag=.05, m='TeaLeaf'):   # M: 잎자루 자리, x가 잎의 방향, z가 앞면
    V, C_ = [], []; ts = np.linspace(0, 1, k)
    for i, t in enumerate(ts):
        h = w*sin(pi*t**.86)**.85*(1-.12*t)*(1+(jag if i % 2 else -jag)*(0 < i < k-1)); z = -curl*l*t*t*.5; q = .5+.5*sin(t*40)
        for u in (-1, -.5, 0, .5, 1): V.append((t*l, u*h, z+fold*abs(u)*h-(.10*h if u == 0 else 0)+(.05*h*(1 if i % 2 else -1) if abs(u) == .5 else 0))); C_.append(lerp(A(c0), A(c1), t)*(1.22 if u == 0 else 1.0-.08*(abs(u) == .5)*(i % 2)))
    with g.at(M=M): g.add(m, V, [[i*5+j, i*5+5+j, i*5+6+j, i*5+1+j] for i in range(k-1) for j in range(4)], None, A(C_))
def pose(p, az, el, roll=0): x = A([cos(az)*cos(el), sin(az)*cos(el), sin(el)]); y = A([-sin(az), cos(az), 0.]); z = np.cross(x, y); y, z = y*cos(roll)+z*sin(roll), z*cos(roll)-y*sin(roll); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, p; return M
YG, YG2, STEM, OLDL, OLD2 = (.30, .42, .075), (.42, .52, .11), (.26, .34, .10), (.045, .115, .028), (.075, .165, .040)
def shoot(g, k=11, s=1.):
    tube(g, [A(p)*s for p in ((0, 0, -.045), (0, .001, -.01), (.001, 0, .018), (.0, 0, .036))], .0016*s, .0010*s, 6 if k > 6 else 3, STEM, 'TeaLeaf', 1.); g.loft('TeaLeaf', [[(s*(w*cos(t)+x), s*w*sin(t)*.75, s*z) for t in np.arange(6)/6*2*pi] for w, z, x in ((.0009, .034, 0), (.0021, .042, .0004), (.0021, .050, .0010), (.0012, .060, .002), (.0001, .067, .003))], c=(.50, .58, .17))
    leaf(g, pose(A((0, 0, .032))*s, .4, .95), .046*s, .0085*s, YG, YG2, .75, .45, k); leaf(g, pose(A((0, 0, .014))*s, 3.4, .62, .1), .058*s, .0125*s, YG, YG2, .45, .55, k)
g = Geo('Shoot'); shoot(g, 17)
g = Geo('Tuft0'); r = np.random.default_rng(31)                      # 가까이: 묵은 잎 11장
for i in range(11): a = i*2.4+r.random()*.5; q = .028*(i/11)**.5; leaf(g, pose((q*cos(a), q*sin(a), -.012+.022*r.random()), a, .10+.75*(1-i/11)*r.uniform(.5, 1.1), r.normal()*.25), r.uniform(.058, .080), r.uniform(.0125, .0165), A(OLDL)*r.uniform(.8, 1.25), A(OLD2)*r.uniform(.8, 1.2), .30, .45, 9)
g = Geo('Tuft1')                                                    # 조금 떨어져서: 접힌 마름모 잎 7장
for i in range(7):
    a = i*2.4+r.random()*.6; q = .05*(i/7)**.5; l, w = r.uniform(.075, .10), r.uniform(.017, .022); c = A(OLD2)*r.uniform(.75, 1.2)
    with g.at(M=pose((q*cos(a), q*sin(a), .02*r.random()), a, .15+.7*(1-i/7)*r.uniform(.5, 1.1), r.normal()*.3)): g.add('TeaLeaf', [(0, 0, 0), (l*.5, w, .006), (l, 0, -.012), (l*.5, -w, .006)], [[0, 2, 1], [0, 3, 2]], None, [c*.8, c, c*1.1, c])
g = Geo('Flower')                                                   # 차꽃: 흰 꽃잎 여섯 장과 노란 수술
for i in range(6):
    a = i/6*2*pi; V = [(0, 0, 0)]+[(u*.019, v*.0125, .006*sin(u*2.6)+.003*abs(v)) for u, v in ((.45, -.8), (.95, -.75), (1.12, 0), (.95, .75), (.45, .8), (.75, 0))]
    with g.at(M=pose((0, 0, .0004*i), a, .30+.1*(i % 2))): g.add('TeaLeaf', V, [[0, 1, 6], [1, 2, 6], [2, 3, 6], [3, 4, 6], [4, 5, 6], [5, 0, 6]], None, (.86, .85, .78))
for i in range(26): a = i*2.4; q = .0075*(i/26)**.5; g.rod('TeaLeaf', (q*.3*cos(a), q*.3*sin(a), .002), (q*cos(a), q*sin(a), .011), .00035, 3, (.85, .70, .20), (False, False)); g.ball('TeaLeaf', (q*cos(a), q*sin(a), .0115), .0010, 4, 2, (.80, .52, .04))
# 가까이 볼 새순의 자리: 중앙전망대 옆 이랑 위
SPLIT = np.cumsum(L.ROWN)[:-1]; ROWS = [(k, p) for k, p in zip(L.ROWK, np.split(L.ROWP, SPLIT))]
print('rows', len(ROWS), 'km', round(L.ROWN[L.ROWK == 0].sum()*.8/1000, 1), round(L.ROWN[L.ROWK == 1].sum()*1.6/1000, 1), round(time.time()-T0), 's', flush=True)

# ══ 나무 심기
KIND = ['Cedar', 'Broad', 'Pine', 'Cherry', 'Lone', 'Bush', 'Bamboo']; TREES = []; TR = np.random.default_rng(123)
RR = 1300; BELT0 = [(-285, -178), (-212, -112), (-150, -116), (-100, -130), (-80, -139), (-100, -148), (-160, -140), (-215, -148), (-262, -196)]; open_ = np.maximum.reduce([L.raster(L.TEA, None, RR, 1.)*(1-L.raster([BELT0], None, RR, 1.)), L.raster(L.lines('home')+L.lines('park')+L.lines('water')+L.lines('farm'), None, RR, 1.), L.raster(L.ROADS, L.RW+3, RR, 1.), L.raster([w[0] for w in WAYS.values()], [w[1]+2.6 for w in WAYS.values()], RR, 1.)]); im = Image.fromarray((open_*255).astype('u1')); d = ImageDraw.Draw(im)
for x, y, q in list(CLEAR.values())+[(134, -195, 15), (-216, -103, 5.5), (141, -124, 5), (-183, 129, 13), (*HOUSES[2], 1)]+[(a, b, 11) for a, b in HOUSES]: d.ellipse((x+RR-q, y+RR-q, x+RR+q, y+RR+q), fill=255)
for p in L.lines('bld'): d.polygon([(a+RR, b+RR) for a, b in p], fill=255, outline=255, width=6)
d.polygon([(a+RR, b+RR) for a, b in ((226, 215), (292, 180), (328, 258), (270, 288), (230, 304))], fill=255); OPEN = np.asarray(im)
BELT = [BELT0, [(-330, -300), (-300, -312), (-250, -298), (-205, -262), (-110, -232), (-66, -188), (-40, -122), (100, -126), (118, -165), (-14, -178), (64, -196), (10, -250), (-30, -340), (-140, -302), (-182, -350), (-340, -380)], [(-8, -60), (-22, -108), (120, -120), (235, -128), (310, -112), (240, -30), (90, 0), (30, 10)]]; CED = L.raster(BELT, None, RR, 1.)
_h1 = lambda x, y: (sin(x*12.9898+y*78.233)*43758.5453) % 1
def tree(k, x, y, s): TREES.append((x, y, s, TR.random()*2*pi, k))
def scatter(cx, cy, r0, r1, gap, big=1.):
    a = np.arange(-r1, r1, gap)
    for i in a:
        for j in a:
            x, y = i+TR.random()*gap*.92, j+TR.random()*gap*.92; e = hypot(x, y); x += cx; y += cy
            if not r0 <= e < r1 or max(abs(x), abs(y)) > RR-2 or OPEN[int(y+RR), int(x+RR)] > 60: continue
            if x < 200 and y < -90 and TR.random() < .72 and np.hypot(*(WAYS['cedar'][0][::4]-(x, y)).T).min() < 13: continue      # 삼나무 길 둘레는 성기게
            m, n = float(fbm(x*.011, y*.011, 3, 5)), float(fbm(x*.02+7, y*.02, 2, 9)); h = gz(x, y); ced = CED[int(y+RR), int(x+RR)] > .5
            if hypot(x-122, y+276) < 19: k = 6
            elif ced: k = 0 if TR.random() < .93 else 1
            elif hypot(x+272, y-112) < 60 and y > 95-(x+272)*.1: k = 2 if TR.random() < .22 else 5 if TR.random() < .75 else 1      # 오선봉 꼭대기: 소나무와 진달래, 억새
            else:
                k = 0 if m > .60 else 2 if n+h*.0012 > .60 else 1; u = _h1(x, y)
                if k == 2 and u < .55: k = 1        # 솔밭에도 넓은잎나무가 섞인다
                elif k == 1 and u > .93: k = 0 if u > .965 else 2
            s = TR.uniform(.72, 1.18)*big*(1.0 if k != 0 else .95 if ced else .8)*(.7 if k == 2 and h > 85 else 1)
            if k == 5: s = TR.uniform(.7, 1.5)
            if k == 6: s = TR.uniform(.8, 1.1)
            if hypot(x+268, y-108) < 12 or hypot(x+269, y-117) < 160 and .31*(x+269)-.95*(y-117) > (.40 if hypot(x+269, y-117) < 50 else .72)*hypot(x+269, y-117): k, s = 5, TR.uniform(.5, .9)       # 바다 쪽 눈길을 틔운다
            tree(k, x, y, s)
            if k != 5 and e < 330 and TR.random() < .22: tree(5, x+TR.normal()*1.6, y+TR.normal()*1.6, TR.uniform(.5, 1.2))
scatter(-100, -60, 0, 330, 5.0); scatter(-100, -60, 330, 640, 7.6, 1.05); scatter(-100, -60, 640, 1180, 11., 1.3)
for off in (3.0, -3.0): along('cedar', 2, 999, 3.5, off, lambda i, x, y, a: tree(0, x+TR.normal()*.22, y+TR.normal()*.22, TR.uniform(.92, 1.10)) if not (CLEAR['plaza'][0]-14 < x < -40) else None)
along('plaza', 4, 30, 3.8, 4.4, lambda i, x, y, a: tree(0, x, y+TR.normal()*.3, TR.uniform(.85, 1.05)))      # 광장 남쪽의 삼나무 줄 (진행 방향의 왼쪽)
along('east', 34, 999, 9, 2.7, lambda i, x, y, a: tree(3, x, y, TR.uniform(.8, 1.05))); along('low', 30, 999, 8, 2.8, lambda i, x, y, a: tree(3, x, y, TR.uniform(.75, 1.)))
for i, (x, y, q) in enumerate(L.LONE): tree(4 if i == 0 else 3, x, y, 1.12 if i == 0 else TR.uniform(.62, .85)*(1.2 if q > 3 else .9))
for x, y in ((-52, 66), (-63, 64), (-71, 67), (-24, 38), (-90, 22), (-84, 45)): tree(3, x, y, TR.uniform(.6, .8))
TREES = A(TREES); TK = TREES[:, 4].astype(int); print('trees', len(TREES), np.bincount(TK), round(time.time()-T0), 's', flush=True)

# ══ 사람 놓기: 모델 파일에 넣을 자리(화면에서는 걷는다)
CL = [(.52, .07, .06), (.75, .74, .70), (.06, .13, .30), (.72, .42, .05), (.10, .26, .20), (.45, .30, .50), (.10, .10, .11), (.62, .22, .28), (.32, .42, .55)]; r = np.random.default_rng(77)
for way, n in (('cedar', 9), ('stair', 8), ('mid', 8), ('east', 8), ('rim', 5), ('low', 5), ('plaza', 6)):
    q = WAYS[way][0]; o = WAYS[way][1]*.3
    for i in range(n): k = int(r.uniform(2, len(q)-3)); u = q[k+1]-q[k]; s = r.choice([-1, 1]); p = q[k]+A([-u[1], u[0]])*r.uniform(-o, o); put(('WalkA', 'WalkB', 'WalkC')[r.integers(3)], *p, gz(*p)+(.10 if way == 'stair' else 0), atan2(u[1]*s, u[0]*s)-pi/2, r.uniform(.92, 1.06), CL[r.integers(9)])
for x, y, a, n in ((-114, 15.5, .2, 'PhotoA'), (-110.4, 15.2, -.3, 'StandA'), (-109.3, 15.3, .1, 'StandA'), (-268.6, 111.4, pi+.2, 'StandA'), (-267.4, 111.2, pi+.6, 'PhotoA'), (-177.5, 119.9, pi+.3, 'PhotoA')): dk = min(('DeckCenter', 'DeckTea', 'DeckSea'), key=lambda n_: hypot(SPOT[n_][0]-x, SPOT[n_][1]-y)); put(n, x, y, SPOT[dk][2], a, r.uniform(.94, 1.04), CL[r.integers(9)])
PICK = []; NR = [p for k, p in ROWS if k == 0]
for cx, cy, m in ((-141, 34, 9), (-120, -22, 7), (-60, 10, 5), (-205, 60, 8), (-150, -205, 5)):
    c = sorted(NR, key=lambda p: np.hypot(*(p-(cx, cy)).T).min())[:m]
    for i, p in enumerate(c):
        k = int(np.argmin(np.hypot(*(p-(cx+r.normal()*5, cy+r.normal()*4)).T))); k = min(max(k, 2), len(p)-3)
        if k < 1 or len(p) < 8: continue
        u = p[k+1]-p[k]; u /= np.linalg.norm(u); v = A([-u[1], u[0]]); q = p[k]-v*.98; a = atan2(v[1], v[0])-pi/2; PICK.append([round(float(q[0]), 2), round(float(q[1]), 2), round(a, 3)]); put(('PickA', 'PickB')[i % 2], *q, None, a, r.uniform(.92, 1.), [(.55, .30, .36), (.70, .66, .58), (.28, .34, .50), (.60, .45, .20)][r.integers(4)])
print('pickers', len(PICK))

# ══ 메시로 바꾸기
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
SITE, WOODS, FOLK = coll('Site'), coll('Trees'), coll('People'); FIELD = coll('Field')
for n in list(GEO): build(GEO[n], 45 if n in ('Tuft0', 'Shoot') else 38)
tri = {n: sum(len(p.vertices)-2 for p in m.polygons) for n, m in ME.items()}; print({k: v for k, v in sorted(tri.items(), key=lambda t: -t[1])}, flush=True)
TINT = {}
def tinted(n, c):                                                # 옷과 차의 색: 같은 모양을 색마다 하나씩
    key = (n, c)
    if key not in TINT: m = ME[n].copy(); m.name = f'{n}_{len(TINT)}'; i = [k.name for k in m.materials].index('Cloth'); vi = {v for p in m.polygons if p.material_index == i for v in p.vertices}; ca = m.color_attributes['Col'].data; [setattr(ca[v], 'color', (*(A(ca[v].color[:3])*A(c)), 1)) for v in vi]; TINT[key] = m
    return TINT[key]
def place(n, me, x, y, z, r_, s, c): o = bpy.data.objects.new(n, me); o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(r_, 4, 'Z') @ Matrix.Scale(s, 4); c.objects.link(o); return o
for n, x, y, z, r_, s, c in INST: place(n, tinted(n, tuple(c)) if c is not None else ME[n], x, y, z, r_, s, FOLK if n in PEOPLE else SITE)
q = SPOT['TeaTable']; ca, sa = cos(q[3]), sin(q[3]); TT = lambda x, y, z=.725: (q[0]+x*ca-y*sa, q[1]+x*sa+y*ca, q[2]+z)
for n, x, y in (('Pot', -.22, .02), ('Pitcher', .02, .07), ('Cup', .20, .06), ('Cup', .20, -.10), ('Cup', .08, -.12), ('Caddy', -.32, .15)): place(n, ME[n], *TT(x, y), q[3], 1, SITE)

# ══ 차나무 이랑: 둥근 단면을 줄을 따라 이어 붙인다
PROF = A([(-.60, 0.), (-.76, .36), (-.52, .70), (0, .83), (.52, .70), (.76, .36), (.60, 0.)])
def hedge(ps, st, prof, wide=1., seed=1):
    V, F, U = [], [], []; n0 = 0; r = np.random.default_rng(seed); m = len(prof); per = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
    for p in ps:
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = max(3, int(d[-1]/st)+1); t = np.linspace(0, d[-1], k); P = np.c_[np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])]; T_ = np.gradient(P, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; N = np.c_[-T_[:, 1], T_[:, 0]]; e = np.clip(np.minimum(t, d[-1]-t)/min(2.6, d[-1]*.4), 0, 1); e = .16+.84*np.sin(e*pi/2)**.8; w = wide*e*(1+(fbm(P[:, 0]*.9, P[:, 1]*.9, 2)-.5)*.30); h = (.12+.88*e)*(1+(fbm(P[:, 0]*.7+9, P[:, 1]*.7, 2)-.5)*.30); X = P[:, None, :]+N[:, None, :]*(prof[None, :, :1]*w[:, None, None]); Z = ground(X[..., 0], X[..., 1]); zc = ground(P[:, 0], P[:, 1])[:, None]; Z = zc+(Z-zc)*.7-.06+prof[None, :, 1]*h[:, None]; V.append(np.concatenate([X, Z[..., None]], -1).reshape(-1, 3)); i, j = np.meshgrid(np.arange(k-1), np.arange(m-1), indexing='ij'); i, j = i.ravel(), j.ravel(); F.append(np.stack([i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j], 1)[:, ::-1]+n0); u = t[i], t[i+1]; o = r.random(); U.append(np.stack([np.c_[u[1], per[j]], np.c_[u[1], per[j+1]], np.c_[u[0], per[j+1]], np.c_[u[0], per[j]]], 1).reshape(-1, 2)+o)
        for e_, f_ in ((0, 1), ((k-1)*m, -1)):    # 줄의 두 끝을 막는다
            c_ = A([(e_+a, e_+a+1, e_+m-2-a, e_+m-1-a) for a in range((m-1)//2)])[:, ::f_]; F.append(c_+n0); U.append(np.stack([np.zeros(c_.size), per[(c_-e_).ravel()]], 1)+o)
        n0 += k*m
    return np.concatenate(V), np.concatenate(F), np.concatenate(U)
def fastmesh(n, V, F, UV, mt, flip=False):
    me = bpy.data.meshes.new(n); k = F.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype='i')); me.polygons.foreach_set('use_smooth', [True]*len(F)); me.update(); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', UV.astype('f').ravel()); me.materials.append(mt); me.validate(); return me
inside = lambda p: (np.abs(p[:, 0]+30) < 446).all() and (np.abs(p[:, 1]) < 396).all(); mainr = [p for k, p in ROWS if inside(p)]; tm = mat('Tea', 'tea', .6, col=False)
def tea(st, prof): return [bpy.data.objects.new(f'Tea{i}', fastmesh(f'Tea{i}', *hedge(mainr[i::4], st, prof), tm)) for i in range(4)]
tea_objs = tea(2.25, PROF); [FIELD.objects.link(o) for o in tea_objs]; print('tea tris', sum(len(o.data.polygons)*2 for o in tea_objs), round(time.time()-T0), 's', flush=True)

# ══ 땅과 땅 그림
nx, ny = L.NEAR.shape[1], L.NEAR.shape[0]; X, Y = np.meshgrid(np.arange(nx)*L.NS+L.NX0, np.arange(ny)*L.NS+L.NY0); W, Hh = L.NX1-L.NX0, L.NY1-L.NY0; PX = .625; tw, th = int(W/PX), int(Hh/PX)
def draw(polys, wide=None, blur=.7):
    im = Image.new('L', (tw*2, th*2)); d = ImageDraw.Draw(im); k = 2/PX
    for i, p in enumerate(polys): q = [((a-L.NX0)*k, (b-L.NY0)*k) for a, b in p]; d.polygon(q, fill=255) if wide is None else d.line(q, fill=255, width=max(2, round(wide[i]*k)), joint='curve')
    return im.resize((tw, th), Image.BOX).filter(ImageFilter.GaussianBlur(blur/PX*.6))
ring = lambda x, y, q, k=1.: [(x+q*cos(a)*(1+.08*sin(3*a+x)), y+q*k*sin(a)) for a in np.linspace(0, 6.28, 30)]; near_ = lambda p: abs(p[:, 0]).min() < 520 and abs(p[:, 1]).min() < 450
soil = np.maximum(*[np.asarray(i, float) for i in (draw([w[0] for w in WAYS.values() if w[2] != 1], [w[1]+.5 for w in WAYS.values() if w[2] != 1]), draw([ring(*CLEAR['gap1']), ring(*CLEAR['deck1']), ring(*CLEAR['deck2']), ring(*CLEAR['log']), ring(*CLEAR['foot']), ring(-268, 111, 8)]))]); pave = np.maximum(*[np.asarray(i, float) for i in (draw([w[0] for w in WAYS.values() if w[2] == 1]+[p for p in L.ROADS if near_(p)], [w[1] for w in WAYS.values() if w[2] == 1]+[w for p, w in zip(L.ROADS, L.RW) if near_(p)]), draw([ring(*CLEAR['plaza']), ring(-60, -101, 14)]+[p for p in L.lines('park') if near_(p)]))]); bed = np.asarray(draw([p for p in L.TEA if near_(p)], None, 1.2), float); lawn = np.asarray(draw([ring(*CLEAR['tomb'])]+[[(a, b) for a, b in ((226, 215), (292, 180), (328, 258), (270, 288), (230, 304))]]), float)
Image.fromarray(np.stack([soil, pave, bed*(1-lawn/255)], -1).astype('u1')).save(f'{WEB}/near.png', optimize=True); Image.fromarray(lawn.astype('u1')).save(f'{WEB}/lawn.png', optimize=True)
x, y = np.meshgrid((np.arange(tw)+.5)*PX+L.NX0, (np.arange(th)+.5)*PX+L.NY0); n1, n2 = fbm(x*.22, y*.22, 4), fbm(x*1.1, y*1.1, 2, 7); C3 = lambda c: A(c)[None, None]; k = lambda a: (a/255)[..., None]
col = C3((.24, .20, .12))*(.6+.8*n1[..., None]); col = lerp(col, C3((.34, .24, .16))*(.65+.5*n2[..., None]), k(bed)); col = lerp(col, C3((.36, .44, .17))*(.7+.6*n1[..., None]), k(lawn)); col = lerp(col, C3((.70, .52, .36))*(.82+.3*n2[..., None]), k(soil)); col = lerp(col, C3((.60, .57, .53))*(.88+.2*n2[..., None]), k(pave))
save('ground', im8(col[::-1]), q=80); gm = mat('Ground', 'ground', .97, col=False); i, j = np.meshgrid(np.arange(nx-1), np.arange(ny-1)); i, j = i.ravel(), j.ravel(); q = j*nx+i; F = np.concatenate([np.stack([q, q+1, q+nx+1], 1), np.stack([q, q+nx+1, q+nx], 1)]); V = np.stack([X, Y, L.NEAR], -1).reshape(-1, 3); go = []
for n, jj in (('Ground0', (0, ny//2+1)), ('Ground1', (ny//2, ny))):    # 둘로 나누면 꼭짓점 번호가 두 바이트에 들어가 파일이 작아진다
    a, b = jj; v = V[a*nx:b*nx]; f = F[(F.min(1) >= a*nx) & (F.max(1) < b*nx)]-a*nx; o = bpy.data.objects.new(n, fastmesh(n, v, f, np.c_[(v[:, 0]-L.NX0)/W, (v[:, 1]-L.NY0)/Hh][f.ravel()], gm)); FIELD.objects.link(o); go.append(o)

# ══ 화면 자료
def pack():
    H, blob = {}, b''
    def add(n, a):
        nonlocal blob; a = np.asarray(a); blob += bytes(-len(blob) % 4); H[n] = [{'u': 'u', 'i': 'i', 'f': 'f'}[a.dtype.kind]+str(a.dtype.itemsize), len(blob), int(a.size)]; blob += a.tobytes()
    dl = lambda g, s: np.diff(np.round(g*s).astype(np.int32), axis=1, prepend=0).astype('<i2')
    add('near', dl(L.NEAR, 50)); add('mid', dl(L.MID, 20)); add('far', dl(L.FAR, 2)); P, S_, N, K = [], [], [], []
    for k, p in ROWS: u = 50 if k == 0 else 20; p = p if k == 0 else np.vstack([p[::2], p[-1:]] if len(p) % 2 == 0 else [p[::2]]); q = np.round(p*u).astype(np.int32); S_.append(q[0]); N.append(len(q)); K.append(k); P.append(np.clip(np.diff(q, axis=0), -127, 127))
    add('rowS', A(S_).astype('<i4')); add('rowN', A(N).astype('<u2')); add('rowK', A(K).astype('u1')); add('rowD', np.concatenate(P).astype('i1')); o = np.argsort(TK, kind='stable'); T_ = TREES[o]; add('treeP', np.round(T_[:, :2]*20).astype('<i2')); add('treeS', np.round(T_[:, 2]*100).astype('u1')); add('treeR', np.round(T_[:, 3]*40).astype('u1')); add('treeK', T_[:, 4].astype('u1'))
    H.update(grid=dict(near=[L.NX0, L.NY0, L.NS, nx, 50], mid=[-L.MR, -L.MR, L.MS, len(L.MID), 20], far=[-30000, -36000, 200, L.FAR.shape[1], 2]), kinds=KIND, spot=SPOT, signs=SIGNS, lamps=LAMPS, pick=PICK, cafe=[*CAF, FL], houses=[[round(float(a), 1), round(float(b), 1)] for a, b in HOUSES], clear=CLEAR, ways={n: dict(w=w[1], k=w[2], p=np.round(w[0][::3], 1).tolist()+[np.round(w[0][-1], 1).tolist()]) for n, w in WAYS.items()}); h = json.dumps(H, ensure_ascii=False, default=float).encode(); h += b' '*(-len(h) % 4); b = struct.pack('<I', len(h))+h+blob; f = gzip.compress(b, 9, mtime=0); open(f'{WEB}/scene.bin.gz', 'wb').write(f); print('scene.bin.gz', len(f))
    m = np.stack([L.raster(L.TEA, None, 3000, 5.), np.maximum(L.raster(L.lines('farm')+L.lines('home'), None, 3000, 5.), L.raster(L.lines('water'), None, 3000, 5.)*.5), L.raster(L.ROADS, np.maximum(L.RW, 5), 3000, 5.)], -1); Image.fromarray((m*255).astype('u1')).save(f'{WEB}/mid.png', optimize=True)
    TEA_DATA.save(f'{WEB}/tea.jpg', quality=82); TEA_NORMAL.save(f'{WEB}/tea_n.jpg', quality=82); IM = bpy.data.images['leaf.png']; open(f'{WEB}/leaf.png', 'wb').write(IM.packed_file.data); print({f: os.path.getsize(f'{WEB}/{f}') for f in os.listdir(WEB)})
pack()

# ══ 내보내기: 두 파일에는 가까운 나무만 넣는다
r = np.random.default_rng(6); LEAFC = [(.115, .20, .040), (.15, .225, .048), (.085, .165, .036)]; green = {}
def leafy(n, c):                                                 # 넓은잎나무는 초여름 빛깔로 물들인다
    key = (n, c)
    if key not in green: m = ME[n].copy(); m.name = f'{n}_g{c}'; b = np.zeros(len(m.vertices)*4, 'f'); ca = m.color_attributes['Col'].data; ca.foreach_get('color', b); b = b.reshape(-1, 4); vi = np.unique([v for p in m.polygons if m.materials[p.material_index].name in ('Leaf', 'Crown') for v in p.vertices]); b[vi, :3] *= A(LEAFC[c])*(1.7 if n[-1] in 'FX' else 3.0); ca.foreach_set('color', b.ravel()); green[key] = m
    return green[key]
seg = np.concatenate([p[::12] for k, p in ROWS if k == 0]); near_t, far_t = [], []; seen = set()
for x, y, s, a, k in TREES:
    n = KIND[int(k)]; d = np.hypot(*(seg-(x, y)).T).min(); e = hypot(x+100, y+60)
    if e > 640: continue                # 더 먼 숲은 화면에서만 심는다
    lod = 'M' if n in ('Cherry', 'Lone', 'Bush', 'Bamboo') else 'M' if d < 14 else 'F'
    for q in (['0', '1'] if n in ('Cedar', 'Broad', 'Pine') else ['0'])+['M']+(['F', 'X'] if n in ('Cedar', 'Broad', 'Pine') else []):   # 모양마다 하나는 꼭 들어가게 한다
        if n+q not in seen and d < 40: seen.add(n+q); lod = q; break
    z = gz(x, y)-.15; me = leafy(n+lod, int(r.integers(3))) if n in ('Broad', 'Cherry', 'Lone', 'Bush') else ME[n+lod]; o = place(n+lod, me, x, y, z, a, s, WOODS); (near_t if e < 330 and d < 60 or lod in '01X' else far_t).append(o)
for n in ('Shoot', 'Tuft0', 'Tuft1', 'Flower'): q = np.concatenate(NR); p = q[np.argmin(np.hypot(*(q-(-155.28, -104.10)).T))]; place(n, ME[n], *p, gz(*p)+.80, 0, 1, SITE)
def shrink(path):
    """꼭짓점 색을 실수 넷에서 바이트 넷으로 바꾸고, 그림이 없는 재질의 UV를 빼 .glb를 줄인다(glTF 기본 규격 안)"""
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20+n]); D = f[28+n:]; V, Ac = j['bufferViews'], j['accessors']; new = {}; pr = [p for m in j['meshes'] for p in m['primitives']]; plain = ('Paint', 'Lamp', 'Cloth', 'Crown', 'Gloss', 'Metal', 'TeaLeaf', 'Glass')
    for a in {p['attributes']['COLOR_0'] for p in pr if 'COLOR_0' in p['attributes']}:
        q = Ac[a]; w = {'VEC3': 3, 'VEC4': 4}[q['type']]; ty = {5126: '<f4', 5123: '<u2'}[q['componentType']]; c = np.frombuffer(D, ty, q['count']*w, V[q['bufferView']].get('byteOffset', 0)).reshape(-1, w).astype(float)/(1 if ty == '<f4' else 65535); new[q['bufferView']] = np.c_[np.round(np.clip(c[:, :3], 0, 1)*255), np.full(len(c), 255)].astype('u1').tobytes(); q.update(componentType=5121, normalized=True, type='VEC4'); [q.pop(k, 0) for k in ('min', 'max')]
    drop = {p['attributes'].pop('TEXCOORD_0') for p in pr if j['materials'][p['material']]['name'] in plain and 'TEXCOORD_0' in p['attributes']}
    for a in drop: new[Ac[a]['bufferView']] = bytes(8); Ac[a]['count'] = 1; [Ac[a].pop(k, 0) for k in ('min', 'max')]
    for a in {p['attributes']['TEXCOORD_0'] for p in pr if j['materials'][p['material']]['name'] == 'Ground'}: q = Ac[a]; c = np.frombuffer(D, '<f4', q['count']*2, V[q['bufferView']].get('byteOffset', 0)); new[q['bufferView']] = np.round(np.clip(c, 0, 1)*65535).astype('<u2').tobytes(); q.update(componentType=5123, normalized=True); [q.pop(k, 0) for k in ('min', 'max')]
    out = b''
    for i, v in enumerate(V): b = new.get(i) or D[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']]; v['byteOffset'] = len(out); v['byteLength'] = len(b); out += b+bytes(-len(b) % 4)
    j['buffers'][0]['byteLength'] = len(out); t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' '*(-len(t) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28+len(t)+len(out))+struct.pack('<I4s', len(t), b'JSON')+t+struct.pack('<I4s', len(out), b'BIN\0')+out)
def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; t = time.time()
    if path.endswith('.glb'): outward.fix(); bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_apply=False, export_vertex_color='ACTIVE', export_animations=False, export_skins=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False, export_image_format='AUTO'); shrink(path)
    else: outward.fix(); bpy.ops.wm.usd_export(filepath=path, selected_objects_only=True, use_instancing=True, export_animation=False)
    print(os.path.basename(path), os.path.getsize(path), 'B', len(objs), 'objects', round(time.time()-t, 1), 's', flush=True)
base_ = [*go, *SITE.objects, *FOLK.objects, *near_t]; export(base_+tea_objs, f'{OUT}/{NAME}.glb')
if ONLY != 'glb':
    # .usdz는 면의 귀퉁이마다 법선을 적어 커지므로 땅은 5m 칸, 이랑은 성긴 것으로 바꿔 넣는다
    sx, sy = np.arange(0, nx, 2), np.arange(0, ny, 2); v = np.stack([X, Y, L.NEAR], -1)[np.ix_(sy, sx)]; h_, w_ = v.shape[:2]; v = v.reshape(-1, 3); i, j = np.meshgrid(np.arange(w_-1), np.arange(h_-1)); q = (j*w_+i).ravel(); f = np.stack([q, q+1, q+w_+1, q+w_], 1); gc = bpy.data.objects.new('GroundLow', fastmesh('GroundLow', v, f, np.c_[(v[:, 0]-L.NX0)/W, (v[:, 1]-L.NY0)/Hh][f.ravel()], gm))
    coarse = [gc, *tea(3.0, PROF[[0, 1, 2, 4, 5, 6]])]; [FIELD.objects.link(o) for o in coarse]; bpy.context.view_layer.update(); export(base_[len(go):]+coarse, f'{OUT}/{NAME}.usdz'); [bpy.data.objects.remove(o) for o in coarse]

# ══ .blend: 하늘, 해, 카메라, 둘레의 산과 바다
def around():
    c = coll('Around'); u = np.arange(-L.MR, L.MR+.1, L.MS); X, Y = np.meshgrid(u, u); n = len(u); i, j = np.meshgrid(np.arange(n-1), np.arange(n-1)); i, j = i.ravel(), j.ravel(); mx, my = u[i]+L.MS/2, u[j]+L.MS/2; k = ~((mx > L.NX0) & (mx < L.NX1) & (my > L.NY0) & (my < L.NY1)); q = (j*n+i)[k]; F = np.stack([q, q+1, q+n+1, q+n], 1); m = bpy.data.materials.new('Hill'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.045, .075, .025, 1); b.inputs['Roughness'].default_value = 1; c.objects.link(bpy.data.objects.new('Hills', fastmesh('Hills', np.stack([X, Y, L.MID], -1).reshape(-1, 3), F, np.zeros((F.size, 2)), m)))
    h, w = L.FAR.shape; X, Y = np.meshgrid(np.arange(w)*200-30000, np.arange(h)*200-36000); i, j = np.meshgrid(np.arange(w-1), np.arange(h-1)); i, j = i.ravel(), j.ravel(); mx, my = i*200-29900, j*200-35900; k = np.maximum(abs(mx), abs(my)) > 2900; q = (j*w+i)[k]; F = np.stack([q, q+1, q+w+1, q+w], 1); Z = np.where(L.FAR < -L.Z0+.6, -L.Z0-9., L.FAR)-4; c.objects.link(bpy.data.objects.new('FarHills', fastmesh('FarHills', np.stack([X, Y, Z], -1).reshape(-1, 3), F, np.zeros((F.size, 2)), m))); s = bpy.data.materials.new('Sea'); s.use_nodes = True; b = s.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.03, .09, .14, 1); b.inputs['Roughness'].default_value = .25; c.objects.link(bpy.data.objects.new('Sea', fastmesh('Sea', A([(-6e4, -6e4, -L.Z0), (6e4, -6e4, -L.Z0), (6e4, 3e4, -L.Z0), (-6e4, 3e4, -L.Z0)], float), A([[0, 1, 2, 3]]), np.zeros((4, 2)), s)))
    w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); ramp.color_ramp.elements[0].color = (.55, .74, .92, 1); ramp.color_ramp.elements[1].color = (.08, .24, .60, 1); ramp.color_ramp.elements[1].position = .7; bg.inputs[1].default_value = .8
    S = bpy.data.lights.new('Sun', 'SUN'); S.angle = .01; S.energy = 4.2; S.color = (1, .92, .80); so = bpy.data.objects.new('Sun', S); c.objects.link(so); so.rotation_euler = Vector((.62, -.42, .66)).to_track_quat('Z', 'Y').to_euler(); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); c.objects.link(cam); SC.camera = cam; cam.data.clip_end = 60000; cam.data.clip_start = .1; return cam
if ONLY != 'glb' or os.environ.get('LOOK'):
    cam = around(); v = [float(q) for q in os.environ.get('LOOK', '-40,-150,75,-150,10,20').split(',')]; cam.location = v[:3]; cam.rotation_euler = (Vector(v[3:6])-Vector(v[:3])).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 30; R = SC.render; R.engine = 'BLENDER_EEVEE_NEXT'; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
    if os.environ.get('LOOK'): SC.eevee.taa_render_samples = 12; R.resolution_x, R.resolution_y = 1000, 620; R.image_settings.file_format = 'JPEG'; R.filepath = f'{os.environ["LOOKOUT"]}/look.jpg'; bpy.ops.render.render(write_still=True); sys.exit()
    R.filepath = '//'
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
    bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{NAME}.blend', compress=True); print('blend', os.path.getsize(f'{OUT}/{NAME}.blend'))
print('done', round(time.time()-T0), 's')
