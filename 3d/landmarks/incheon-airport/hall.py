"""제2여객터미널 3층: 출국장(체크인 섬, 셀프 체크인 기기, 안내판, 실내 정원)과 탑승구 한 구역.
여객이 다니는 곳의 분위기만 옮겼다. 자리와 개수는 보기 좋게 정한 것이고, 보안 검색대와 출국 심사는 닫힌 유리문으로만 표시하고 그 안쪽은 만들지 않았다"""
import numpy as np
from math import pi, cos, sin, hypot, radians
from kit import Part, A3, unit, mat, empty
from terminal import F3, BAY, wall_y, roof_z, thick
ISL = [-155, -95, -35, 35, 95, 155]; IY = (-78, -28)       # 체크인 섬의 x와 y 범위
CORE, BACK, SOUTH = -96, -136, -190                        # 출국장의 뒷벽, 탑승구 쪽 벽, 남쪽 창
GARDEN = [(-65, -54), (65, -54)]; PORTAL = [-65, 65]; GATES = [(-142, 251), (-66, 252), (62, 253), (142, 254)]
SOLID = []                                                 # 걸을 때 막히는 곳 [x0, x1, y0, y1]
def materials():
    for a in [('Granite', (.56, .52, .465), 0, .16), ('FloorWood', (.36, .22, .12), 0, .34), ('HallWhite', (.80, .80, .79), 0, .4), ('HallStone', (.60, .57, .52), 0, .5), ('Wood', (.42, .26, .13), 0, .5), ('WoodDark', (.13, .075, .042), 0, .55), ('Counter', (.84, .84, .83), 0, .25), ('Brushed', (.60, .61, .62), .8, .34), ('Black', (.022, .023, .026), 0, .4),
              ('Leather', (.045, .048, .055), 0, .45), ('Belt', (.035, .036, .038), 0, .7), ('SignDark', (.018, .02, .025), 0, .35), ('SignYellow', (1., .68, .05), 0, .5), ('Soil', (.075, .05, .03), 0, .95), ('Moss', (.10, .17, .035), 0, .95), ('Rock', (.33, .32, .30), 0, .85), ('Bark', (.17, .115, .075), 0, .9), ('LeafIn', (.12, .27, .05), 0, .6), ('PondIn', (.02, .045, .045), 0, .05), ('Pot', (.72, .70, .66), 0, .5), ('Red', (.55, .04, .03), 0, .45), ('Case', (.10, .20, .33), .1, .4)]: mat(*a)
    mat('GlassIn', (.70, .80, .80), 0, .05, alpha=.18); mat('Frost', (.78, .84, .85), 0, .5, alpha=.72); mat('Led', (.10, .75, .95), 0, .4, emit=1.); mat('Lamp', (1, .95, .86), 0, .4, emit=1.); mat('WarmLamp', (1, .78, .48), 0, .4, emit=1.); mat('Board', (.02, .03, .05), 0, .4, emit=.2); mat('Desk', (.05, .30, .48), 0, .4, emit=.3); mat('Screen', (.10, .32, .50), 0, .3, emit=.6); mat('Media', (.05, .20, .35), 0, .4, emit=.6); mat('KitePaper', (.86, .83, .75), 0, .7); mat('KiteRed', (.62, .09, .06), 0, .6); mat('KiteBlue', (.05, .20, .46), 0, .6); mat('KiteGold', (.82, .52, .08), 0, .6); mat('KiteGreen', (.05, .33, .22), 0, .6); mat('KiteWood', (.45, .30, .15), 0, .6); mat('Shop', (.8, .62, .42), 0, .5, emit=.35)
ceil = lambda x, y: roof_z(np.clip(x, -194.9, 194.9), y)-thick(x, y)
def solid(x0, x1, y0, y1): SOLID.append([round(float(v), 2) for v in (x0, x1, y0, y1)])
def rbox(p, m, x0, x1, y0, y1, z0, z1, r=.08, top=None, n=3):
    """모서리가 둥근 상자"""
    P = [(cx+r*cos(a), cy+r*sin(a)) for cx, cy, a0 in ((x1-r, y1-r, 0), (x0+r, y1-r, pi/2), (x0+r, y0+r, pi), (x1-r, y0+r, 1.5*pi)) for a in np.linspace(a0, a0+pi/2, n)]; p.slab(m, P, z0, z1, top=top, bottom=False)

# ── 여러 번 놓는 물건. 원점이 바닥 가운데
def island():
    """체크인 섬 하나: 등을 맞댄 접수대 두 줄, 위에 떠 있는 띠 모양의 화면. 길이는 y를 따라 50m, 가운데가 원점"""
    p = Part('Island'); H = 25.; n = 18; st = 2*H/n
    p.box('HallWhite', -.55, .55, -H, H, 0, 2.5); p.box('Black', -.56, .56, -H, H, 1.2, 1.24); p.box('Brushed', -2.05, 2.05, -H, H, 0, .10)
    for s in (1, -1):
        p.box('Belt', *sorted((s*.62, s*1.35)), -H, H, .38, .46); p.box('Brushed', *sorted((s*1.35, s*1.40)), -H, H, .1, .62)
        # 위의 띠: 어두운 화면과 푸른 빛줄
        x0, x1 = sorted((s*2.0, s*3.1)); p.box('HallWhite', x0, x1, -H, H, 3.62, 4.26); p.box('Led', *sorted((s*3.08, s*3.13)), -H-.02, H+.02, 4.12, 4.20); p.box('Led', x0+.1, x1-.1, -H+.1, H-.1, 3.595, 3.622)
        for k in range(n):
            y = -H+(k+.5)*st; a, b = y-st*.46, y+st*.46; P = [(s*3.115, a if s > 0 else b, 3.68), (s*3.115, b if s > 0 else a, 3.68), (s*3.115, b if s > 0 else a, 4.08), (s*3.115, a if s > 0 else b, 4.08)]; u = k/n; p.quad('Desk', *P, uv=[(u, 0), (u+1/n, 0), (u+1/n, 1), (u, 1)])
            # 접수대: 몸통, 나무 띠, 윗판, 화면 둘, 저울
            rbox(p, 'Counter', *sorted((s*2.35, s*3.05)), y-st*.44, y+st*.10, .10, 1.02, .12, n=2); p.box('Wood', *sorted((s*2.3, s*3.16)), y-st*.46, y+st*.12, 1.02, 1.07); p.box('Led', *sorted((s*3.052, s*3.07)), y-st*.38, y+st*.04, .16, .20)
            p.box('Black', *sorted((s*2.42, s*2.46)), y-st*.32, y-st*.10, 1.16, 1.50); p.beam('Brushed', (s*2.44, y-st*.21, 1.07), (s*2.44, y-st*.21, 1.2), .05); p.box('Screen', *sorted((s*2.405, s*2.42)), y-st*.31, y-st*.11, 1.18, 1.48)
            p.box('Brushed', *sorted((s*1.9, s*3.0)), y+st*.16, y+st*.46, .10, .34); p.box('Belt', *sorted((s*1.4, s*2.96)), y+st*.18, y+st*.44, .34, .37); p.box('Brushed', *sorted((s*1.4, s*3.0)), y+st*.46, y+st*.475, .1, .72)
            if k % 2 == 0:   # 직원 의자
                p.lathe('Leather', (s*1.72, y-st*.2, .46), (0, 0, 1), [(0, .02), (0, .22), (.07, .23), (.08, .02)], 10); p.beam('Brushed', (s*1.72, y-st*.2, .1), (s*1.72, y-st*.2, .46), .05); p.box('Leather', *sorted((s*1.50, s*1.55)), y-st*.2-.2, y-st*.2+.2, .62, 1.02)
        for y in np.linspace(-H+.6, H-.6, 6): p.beam('Brushed', (s*2.1, y, .1), (s*2.1, y, 3.64), .12); p.beam('Brushed', (s*.5, y, 3.94), (s*2.1, y, 3.94), .08)
        # 줄을 세우는 띠
        for i, x in enumerate((5.6, 7.2)):
            Y = np.linspace(-H+3, H-3, 12)
            for j, y in enumerate(Y): p.beam('Black', (s*x, y, 0), (s*x, y, .95), .06); p.lathe('Black', (s*x, y, 0), (0, 0, 1), [(0, .17), (.03, .16), (.04, .03)], 8); j and (j % 3 != 0 or i) and p.box('SignDark', s*x-.008, s*x+.008, Y[j-1], y, .86, .92)
    return p
def pylon(letter, i):
    """섬 앞의 글자 기둥"""
    p = Part(f'Pylon{i}'); rbox(p, 'SignDark', -1.1, 1.1, -.35, .35, 0, 7.4, .16); p.box('Led', -1.0, 1.0, -.30, .30, 7.4, 7.44); [p.text('SignYellow', letter, (0, s*.36, 5.7), (-s, 0, 0), (0, 0, 1), 1.9) for s in (1, -1)]
    for s in (1, -1): p.text('SignText', '체크인', (0, s*.36, 4.05), (-s, 0, 0), (0, 0, 1), .30); p.text('SignText', 'Check-in', (0, s*.36, 3.62), (-s, 0, 0), (0, 0, 1), .22); [p.text('SignText', f'{letter}{a:02d} - {letter}{b:02d}', (0, s*.36, z), (-s, 0, 0), (0, 0, 1), .2) for a, b, z in ((1, 18, 3.1), (19, 36, 2.78))]
    return p
def kiosk():
    """셀프 체크인 기기. 화면은 +y 쪽"""
    p = Part('Kiosk'); rbox(p, 'Counter', -.34, .34, -.22, .22, 0, .92, .08); P = [(-.33, .20, .92), (.33, .20, .92), (.33, -.12, 1.62), (-.33, -.12, 1.62)]; Q = [(a, b-.10, c) for a, b, c in P]
    p.add('SignDark', P[::-1]+Q[::-1], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]); L = lambda u, v, d=.012: tuple(A3(P[0])+(A3(P[1])-A3(P[0]))*u+(A3(P[3])-A3(P[0]))*v+A3((0, .91, .416))*d); p.quad('Screen', L(.92, .3), L(.08, .3), L(.08, .95), L(.92, .95)); p.quad('Black', L(.8, .06), L(.2, .06), L(.2, .22), L(.8, .22)); p.box('Led', -.30, .30, .222, .232, .80, .83); p.beam('Brushed', (0, -.16, 1.6), (0, -.16, 2.15), .06); p.box('SignDark', -.36, .36, -.20, -.12, 2.05, 2.35); p.text('SignYellow', 'Self', (0, -.12, 2.2), (-1, 0, 0), (0, 0, 1), .15); p.text('SignYellow', 'Self', (0, -.20, 2.2), (1, 0, 0), (0, 0, 1), .15); return p
def seat():
    """네 자리 의자. 앉으면 +y를 본다"""
    p = Part('Seat'); p.beam('Brushed', (-1.35, 0, .34), (1.35, 0, .34), .07, .09)
    for x in (-.95, .95): p.beam('Brushed', (x, 0, .34), (x, 0, .05), .07); p.beam('Brushed', (x, -.30, .04), (x, .32, .04), .07, .05)
    for i in range(4):
        x = (i-1.5)*.66; p.add('Leather', [(x+a, *q) for a in (-.29, .29) for q in ((.30, .43), (-.16, .39), (-.33, .86), (-.41, .85), (-.24, .31), (.30, .35))], [[0, 6, 7, 1], [1, 7, 8, 2], [2, 8, 9, 3], [3, 9, 10, 4], [4, 10, 11, 5], [5, 11, 6, 0], [0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]])
    for i in range(5): x = (i-2)*.66; p.pipe('Brushed', [(x, -.16, .36), (x, -.14, .62), (x, .22, .62), (x, .24, .36)], .022, 5)
    return p
def cart():
    """짐수레. 앞이 +y"""
    p = Part('Cart'); R = lambda *P: p.pipe('Brushed', P, .017, 6)
    for s in (1, -1): R((s*.26, .48, .16), (s*.30, -.36, .20), (s*.30, -.44, .98), (s*.24, -.50, 1.02)); p.tube('Black', (s*.29, -.34, .09), (s*.25, -.34, .09), .09, 12)
    R((-.24, -.50, 1.02), (.24, -.50, 1.02)); [R((-.27, y, .17), (.27, y, .17)) for y in np.linspace(-.30, .46, 7)]; p.tube('Black', (.02, .42, .08), (-.02, .42, .08), .08, 12); R((-.30, -.40, .62), (.30, -.40, .62)); p.box('Screen', -.2, .2, -.43, -.40, .68, .90); return p
def cartload(): p = cart(); p.n = 'CartLoad'; b = bags(); k = len(p.v); p.v += b.v; p.uv += b.uv; p.f += [[i+k for i in q] for q in b.f]; p.mi += b.mi; p.sm += b.sm; return p
def bags():
    """짐수레 위의 가방"""
    p = Part('Bags'); rbox(p, 'Case', -.24, .24, -.30, -.02, .19, .92, .05); rbox(p, 'Red', -.21, .21, 0, .26, .19, .74, .05); [p.box('Black', -.20+i*.1, -.185+i*.1, -.305, -.015, .22, .90) for i in range(5)]; p.box('WoodDark', -.17, .17, .02, .22, .75, .96); return p
def suitcase(name, m):
    """바닥에 세워 둔 여행 가방"""
    p = Part(name); rbox(p, m, -.21, .21, -.13, .13, .06, .66, .05); [p.box('Black', -.17+i*.085, -.16+i*.085, -.134, .134, .10, .62) for i in range(5)]; [p.beam('Brushed', (u, -.09, .66), (u, -.09, 1.02), .018) for u in (-.12, .12)]; p.beam('Black', (-.14, -.09, 1.02), (.14, -.09, 1.02), .03); [p.tube('Black', (u-.015, v, .035), (u+.015, v, .035), .035, 8) for u in (-.16, .16) for v in (-.09, .09)]; return p
def monitor(p, x, y, yaw):
    """기둥에 걸친 작은 출발 안내판. 앞뒤 모두 큰 안내판과 같은 화면"""
    with p.at(x, y, F3, yaw):
        [p.beam('Brushed', (u, 0, 0), (u, 0, 2.0), .12) for u in (-1.5, 1.5)]; p.box('SignDark', -1.85, 1.85, -.10, .10, 1.75, 3.05); p.text('SignYellow', '출발', (1.35, .105, 2.86), (-1, 0, 0), (0, 0, 1), .22); p.text('SignYellow', '출발', (-1.35, -.105, 2.86), (1, 0, 0), (0, 0, 1), .22)
        for s in (1, -1): p.quad('Board', (s*1.72, s*.105, 1.83), (-s*1.72, s*.105, 1.83), (-s*1.72, s*.105, 2.70), (s*1.72, s*.105, 2.70), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    solid(x-1.8, x+1.8, y-.4, y+.4)
def tree(name, h, seed, spread=1.9, n=900):
    """실내 나무: 줄기 몇 가닥과 잎"""
    g = np.random.default_rng(seed); p = Part(name); tips = []
    for k in range(3):
        a = k/3*2*pi+g.uniform(0, 1); P = [A3((cos(a)*.10, sin(a)*.10, 0))]
        for i in range(1, 7): t = i/6; P.append(A3((cos(a)*(.10+spread*.42*t**1.6)+g.normal(0, .05), sin(a)*(.10+spread*.42*t**1.6)+g.normal(0, .05), h*.86*t)))
        [p.tube('Bark', P[i], P[i+1], .085*(1-i/8), 7, .085*(1-(i+1)/8), False) for i in range(6)]
        for i in range(2, 7):
            for _ in range(3): b = g.uniform(0, 2*pi); e = P[i]+A3((cos(b), sin(b), g.uniform(.15, .8)))*spread*g.uniform(.35, .7)*(1.1-.5*(i/6)); p.tube('Bark', P[i], e, .024, 4, .008, False); tips += [P[i]+(e-P[i])*t for t in (.5, .75, 1.)]
    tips = np.array(tips)
    for q in tips[g.integers(0, len(tips), n)]:
        c = q+g.normal(0, .20, 3)*(1, 1, .7); d = unit(g.normal(0, 1, 3)*(1, 1, .5)+(0, 0, -.35)); u = unit(np.cross(d, g.normal(0, 1, 3))); l, w = g.uniform(.17, .30), g.uniform(.05, .085); p.add('LeafIn', [c, c+d*l*.45+u*w, c+d*l, c+d*l*.45-u*w], [[0, 1, 2, 3]], uv=[(g.random(), 0)]*4)
    return p
def shrub():
    g = np.random.default_rng(5); p = Part('Shrub')
    for _ in range(70):
        a = g.uniform(0, 2*pi); t = g.uniform(.15, 1.1); d = A3((cos(a)*sin(t), sin(a)*sin(t), cos(t))); l = g.uniform(.35, .75); u = unit(np.cross(d, (0, 0, 1)))*g.uniform(.03, .06); m = d*l*.55; e = d*l+(0, 0, -.12*l*t*2); k = (g.random(), 0); p.add('LeafIn', [(0, 0, 0), m+u, e, m-u], [[0, 1, 2, 3]], uv=[k]*4)
    return p
def rocks(p, x, y, z, r, seed):
    g = np.random.default_rng(seed); n, m = 11, 7; f = g.uniform(.72, 1.18, (m, n)); G = [[(x+r*sin(i/(m-1)*pi*.62)*cos(j/n*2*pi)*f[i, j]*1.15, y+r*sin(i/(m-1)*pi*.62)*sin(j/n*2*pi)*f[i, j], z+r*.95*(cos(i/(m-1)*pi*.62)*f[i, 0 if i == 0 else j]-.35)) for j in range(n)] for i in range(m)]; p.grid('Rock', G, True, closed=True)

# ── 붙박이: 바닥, 벽, 안내판, 정원, 가게
def floor(p):
    xs = sorted({-194.9, 194.9, *[x+d for x in ISL for d in (-9.5, 9.5)], *np.linspace(-194.9, 194.9, 40)}); X = lambda G, m: p.grid(m, G, False, uv=[[(q[0], q[1]) for q in r] for r in G])
    for a, b in zip(xs[:-1], xs[1:]):
        w = any(abs((a+b)/2-x) < 9.5 for x in ISL); X([[(x, y, F3) for y in (-82, -24)] for x in (a, b)], 'FloorWood' if w else 'Granite'); X([[(x, -24, F3), (x, wall_y(x)-.02, F3)] for x in (a, b)], 'Granite'); X([[(x, y, F3) for y in (SOUTH-3.5, -96, -82)] for x in (a, b)], 'Granite')
    for s in (1, -1): p.grid('HallStone', [[(s*194.85, y, F3), (s*194.85, y, ceil(s*194.85, y)+.2)] for y in np.linspace(SOUTH-3, wall_y(195), 24)], False, flip=s < 0, uv=[[(y, F3), (y, ceil(s*194.85, y))] for y in np.linspace(SOUTH-3, wall_y(195), 24)])
def core(p):
    """출국장과 탑승구 사이의 불투명한 덩이. 안쪽은 만들지 않는다. 앞에 닫힌 유리문 두 곳"""
    Z = 19.4; W = 165; p.box('HallWhite', -W, W, BACK, CORE, F3, Z, bottom=False); solid(-W, W, BACK, CORE)
    for y, s in ((CORE, 1), (BACK, -1)):      # 나무 살과 띠
        p.box('Wood', -W, W, *sorted((y, y+s*.12)), Z-1.5, Z-.35); p.box('Lamp', -W, W, *sorted((y, y+s*.14)), Z-1.62, Z-1.52); p.box('GlassIn', -W, W, *sorted((y+s*.02, y+s*.06)), Z+.05, Z+1.15); p.box('Brushed', -W, W, *sorted((y, y+s*.08)), Z+1.15, Z+1.21)
    for x in np.arange(-W+.6, W, 1.2):
        if min(abs(x-q) for q in PORTAL) > 9 and abs(x) > 17: p.box('Wood', x-.07, x+.07, CORE, CORE+.16, F3+3.2, Z-1.7)
    for s in (1, -1):                         # 옆 복도 쪽 벽: 돌판의 이음
        for y in np.arange(BACK+4, CORE, 4): p.box('Brushed', *sorted((s*W, s*(W+.02))), y-.02, y+.02, F3, Z-1.7)
    for x in PORTAL:
        p.box('SignDark', x-8.2, x+8.2, CORE, CORE+.5, F3, F3+5.2); p.box('Frost', x-7, x+7, CORE+.5, CORE+.56, F3, F3+3.3); [p.box('Brushed', x+u-.05, x+u+.05, CORE+.5, CORE+.62, F3, F3+3.3) for u in np.linspace(-7, 7, 7)]; p.box('Lamp', x-7, x+7, CORE+.5, CORE+.6, F3+3.3, F3+3.38); p.text('SignYellow', '출국장', (x+2.6, CORE+.51, F3+4.35), (-1, 0, 0), (0, 0, 1), .85); p.text('SignText', 'Departures', (x-2.6, CORE+.51, F3+4.35), (-1, 0, 0), (0, 0, 1), .62); solid(x-8.2, x+8.2, CORE, CORE+.7)
        for i, u in enumerate((-8.6, -5.2, -1.7, 1.7, 5.2, 8.6)): Y = np.linspace(CORE+2.4, CORE+9.5, 5); [p.beam('Black', (x+u, y, F3), (x+u, y, F3+.95), .06) for y in Y]; p.box('SignDark', x+u-.008, x+u+.008, Y[0], Y[-1], F3+.86, F3+.92)
    # 위층(4층) 식당가의 불빛
    p.box('HallWhite', -120, 120, -128, -106, Z, Z+4.6, bottom=False); [p.box('Shop', x-7, x+7, -106, -105.9, Z+.5, Z+3.3) or p.box('WoodDark', x-7.3, x+7.3, -106, -105.6, Z+3.3, Z+3.9) for x in np.arange(-105, 106, 17.5)]
    for k in range(-6, 6):                    # 천장을 받치는 큰 기둥
        x = (k+.5)*BAY; y = -89.5; zt = ceil(x, y); p.lathe('HallWhite', (x, y, F3), (0, 0, 1), [(0, .82), (.5, .80), (8.2, .70)], 20); p.lathe('Brushed', (x, y, F3), (0, 0, 1), [(0, .86), (.28, .86), (.30, .80)], 20); solid(x-.8, x+.8, y-.8, y+.8)
        for dx, dy in ((-7, 6), (7, 6), (-7, -7), (7, -7)): p.tube('HallWhite', (x, y, F3+8.), (x+dx, y+dy, ceil(x+dx, y+dy)+.1), .42, 12, .26, False)
def board(p):
    """출발 안내판이 걸린 나무 벽"""
    y = CORE+4; p.box('WoodDark', -15, 15, y-.5, y, F3, F3+11.5); [p.box('Wood', -15, 15, y, y+.12, z, z+.14) for z in np.arange(F3+.3, F3+11.4, .30)]; p.box('Black', -12.3, 12.3, y+.1, y+.34, F3+3.6, F3+10.2); p.quad('Board', (12, y+.36, F3+3.85), (-12, y+.36, F3+3.85), (-12, y+.36, F3+9.95), (12, y+.36, F3+9.95), uv=[(0, 0), (1, 0), (1, 1), (0, 1)]); p.box('Lamp', -15, 15, y-.1, y+.2, F3+11.5, F3+11.56); solid(-15, 15, y-.6, y+.4)
def kites(p):
    """천장에 매단 방패연 떼. 실제 공항의 작품을 옮긴 것이 아니라 이 모델을 위해 새로 디자인한 장식이다.
    소용돌이를 따라 오르는 연 46개. uv = (연마다 다른 위상, 흔들리는 정도: 연 1, 실의 위 끝 0)"""
    g = np.random.default_rng(7); C = ['KiteRed', 'KiteBlue', 'KiteGold', 'KiteGreen']; N = 46; W, B, T, R0 = .62, .50, .80, .23; n = 24
    for i in range(N):
        t = i/(N-1); a = i*.62+.4; r = 2.2+8.2*t**.8; x, y, z = r*cos(a), -50+r*sin(a), F3+12.4+6.2*t; h = a+pi/2+.35; ph = float(g.uniform()); lean = .42; k = 1.15-.25*t
        R, U = A3((cos(h), sin(h), 0)), A3((-sin(h)*sin(lean), cos(h)*sin(lean), cos(lean))); Nn = np.cross(R, U); O = A3((x, y, z)); at = lambda u, v, d=0: O+(R*u+U*v+Nn*(d-.22*(u/W)**2*W))*k; uv = lambda m: [(ph, 1.)]*m
        def face(m, V, F):
            for d in (.006, -.006): Q = [at(*q, d) for q in V]; p.add(m, Q, F if d > 0 else [q[::-1] for q in F], uv=uv(len(Q)))
        ang = [2*pi*j/n+pi/n for j in range(n)]; ring = [(R0*cos(q), R0*sin(q)) for q in ang]; edge = [(lambda e: (cos(q)*e, sin(q)*e))(min(W/max(1e-6, abs(cos(q))), B/max(1e-6, abs(sin(q))))) for q in ang]
        face('KitePaper', ring+edge, [[j, j+n, (j+1) % n+n, (j+1) % n] for j in range(n)]); us = np.linspace(-W, W, 7); A_, B_ = C[i % 4], C[(i*3+1) % 4]
        for m, v0, v1 in ((A_, B, T), (B_, -T, -B)): face(m, [(u, v) for v in (v0, v1) for u in us], [[j, j+1, j+8, j+7] for j in range(6)])
        for u in (-W*.72, W*.72):      # 꼬리 두 가닥
            P = [(u+.10*sin(q*2.2+ph*6), -T-q*1.5) for q in np.linspace(0, 1, 6)]; face(A_, [(a_+e, b_) for a_, b_ in P for e in (-.035, .035)], [[2*j, 2*j+2, 2*j+3, 2*j+1] for j in range(5)])
        for a_, b_ in (((-W, T), (W, -T)), ((-W, -T), (W, T)), ((-W, T), (W, T))): m = len(p.v); p.beam('KiteWood', at(*a_, -.03), at(*b_, -.03), .02, None, False); p.uv[m:] = uv(len(p.v)-m)
        m = len(p.v); top = at(0, T); p.beam('Brushed', top, (*top[:2], ceil(*top[:2])), .016, None, False); p.uv[m:] = [(ph, 1.)]*4+[(ph, 0.)]*4
def garden(p, cx, cy, seed):
    a, b = 8.5, 15.; n = 48; E = lambda k: [(cx+a*k*cos(t), cy+b*k*sin(t)) for t in np.arange(n)/n*2*pi]; O, I = E(1.), E(.90); O_ = [(x, y) for x, y in E(1.03)]
    for i in range(n): j = (i+1) % n; p.quad('HallWhite', (*O[i], F3), (*O[j], F3), (*O[j], F3+.42), (*O[i], F3+.42)); p.quad('Wood', (*O_[i], F3+.48), (*O_[j], F3+.48), (*I[j], F3+.48), (*I[i], F3+.48)); p.quad('Wood', (*O_[i], F3+.42), (*O_[j], F3+.42), (*O_[j], F3+.48), (*O_[i], F3+.48)); p.quad('Led', (*E(1.002)[i], F3+.05), (*E(1.002)[j], F3+.05), (*E(1.002)[j], F3+.09), (*E(1.002)[i], F3+.09))
    G = [[(cx+a*.9*r*cos(t), cy+b*.9*r*sin(t), F3+.40+.55*(1-r*r)*max(0, sin(t*2+seed))+.12*sin(r*9+t*3)*(1-r)) for t in np.arange(n+1)/n*2*pi] for r in (0, .2, .4, .6, .8, 1.)]; p.grid('Moss', G, True)
    px, py = cx-1.5, cy+5.; P = [(px+(2.9+.5*sin(3*t))*cos(t), py+(3.9+.6*cos(2*t))*sin(t)) for t in np.arange(30)/30*2*pi]; p.slab('PondIn', P, F3+.5, F3+.72, side=False, bottom=False); g = np.random.default_rng(seed)
    for i, (x, y) in enumerate(P): rocks(p, x*1.0+g.normal(0, .1), y+g.normal(0, .1), F3+.62, g.uniform(.28, .55), seed*50+i)
    for i in range(9): t = g.uniform(0, 2*pi); r = g.uniform(.2, .75); rocks(p, cx+a*r*cos(t), cy-3+b*.7*r*sin(t), F3+.6, g.uniform(.35, .95), seed*90+i)
    for y0, y1, w in ((-15, -10, .72), (-10, -5, .93), (-5, 5, 1.), (5, 10, .93), (10, 15, .72)): solid(cx-a*w, cx+a*w, cy+y0, cy+y1)
    T = [(cx+2.8, cy+7.5, 0, .4), (cx-3.6, cy-1.5, 1, 1.5), (cx+3.4, cy-3.5, 0, 2.2), (cx-1.2, cy-8.8, 1, 3.4), (cx+1.0, cy+11.2, 1, 4.1)]; Sx = [(cx+a*.72*cos(t)*g.uniform(.6, 1.05), cy+b*.72*sin(t)*g.uniform(.6, 1.05), g.uniform(0, 6)) for t in np.arange(26)/26*2*pi]; return T, [q for q in Sx if hypot((q[0]-px)/3.6, (q[1]-py)/4.6) > 1]
def signs(p):
    """길 안내판: 두 기둥에 걸친 검은 판"""
    def sign(x, y, ko, en, w=7., h=1.0, z=4.6, yaw=0):
        with p.at(x, y, F3, yaw):
            p.box('SignDark', -w/2, w/2, -.12, .12, z, z+h); [p.beam('Brushed', (u, 0, 0), (u, 0, z), .14) for u in (-w/2+.3, w/2-.3)]
            for s in (1, -1): p.text('SignYellow', ko, (s*w*.23, s*.125, z+h/2), (-s, 0, 0), (0, 0, 1), .40); p.text('SignText', en, (-s*w*.21, s*.125, z+h/2), (-s, 0, 0), (0, 0, 1), .30)
        solid(x-w/2, x-w/2+.5, y-.2, y+.2); solid(x+w/2-.5, x+w/2, y-.2, y+.2)
    for x, a in ((-65, '출국장'), (65, '출국장')): sign(x, -80.5, a, 'Departures')
    for x in (-125, 125): sign(x, -30, '셀프 체크인', 'Self Check-in', 9.)
    for x in (-180, 180): sign(x, -100, '전망 창가', 'View Deck', 8.)
    return sign
def desk(p):
    """안내 데스크"""
    y = -29; n = 28; R = [(cos(t), sin(t)) for t in np.arange(n+1)/n*2*pi]
    for a, b, z0, z1, m in ((4.2, 2.1, 0, 1.05, 'HallWhite'), (4.35, 2.25, 1.05, 1.12, 'Wood')): p.slab(m, [(a*u, y+b*v) for u, v in R[:-1]], F3+z0, F3+z1, bottom=False)
    p.slab('Led', [(4.22*u, y+2.12*v) for u, v in R[:-1]], F3+.12, F3+.17); p.lathe('SignDark', (0, y, F3+1.1), (0, 0, 1), [(0, .22), (3.6, .22)], 20); p.lathe('SignDark', (0, y, F3+4.0), (0, 0, 1), [(0, .5), (.05, 2.4), (1.1, 2.4), (1.15, .3)], 32)
    W = {'안': 1.05, '내': 1.05, ' ': .42, 'I': .3, 'i': .26, 't': .36, 'f': .34, 'r': .38, 'm': .86}
    for s in (0, pi):      # 둥근 띠를 따라 한 글자씩
        T = '안내  Information'; L = [W.get(c, .56)*.34 for c in T]; a = -sum(L)/2
        for c, l in zip(T, L):
            t = pi/2 + s + (a + l/2)/2.42; a += l
            if c != ' ': p.text('SignYellow', c, (2.42*cos(t), y+2.42*sin(t), F3+4.62), (-sin(t), cos(t), 0), (0, 0, 1), .34)
    solid(-4.4, 4.4, y-2.3, y+2.3)
def shop(p, x, y, yaw, w, d, name, en, m='Shop'):
    """가게: 뒷벽의 선반, 앞의 계산대, 위의 이름판. 앞이 +y"""
    c, s_ = cos(yaw), sin(yaw); g = np.random.default_rng(int(abs(x)*7+abs(y)))
    with p.at(x, y, F3, yaw):
        p.box('WoodDark', -w/2, w/2, -d/2, -d/2+.25, 0, 3.9); p.box('HallWhite', -w/2, w/2, -d/2, d/2, 3.9, 4.1); [p.box('WoodDark', a-.15, a+.15, -d/2, d/2, 0, 3.9) for a in (-w/2+.15, w/2-.15)]; p.box('SignDark', -w/2, w/2, d/2-.1, d/2+.14, 3.3, 4.2); p.text('SignText', name, (0, d/2+.145, 3.76), (-1, 0, 0), (0, 0, 1), .46) if not en else (p.text('SignText', name, (w*.18, d/2+.145, 3.76), (-1, 0, 0), (0, 0, 1), .46), p.text('SignYellow', en, (-w*.2, d/2+.145, 3.76), (-1, 0, 0), (0, 0, 1), .30))
        for z in (.7, 1.25, 1.8, 2.35):
            p.box('Wood', -w/2+.4, w/2-.4, -d/2+.25, -d/2+.68, z, z+.05); p.box('WarmLamp', -w/2+.4, w/2-.4, -d/2+.26, -d/2+.30, z+.46, z+.49); u = -w/2+.5
            while u < w/2-.6: k = g.uniform(.05, .16); q = g.uniform(.18, .38); p.box(['Red', 'Case', 'HallWhite', 'Wood', 'SignYellow', 'Moss', 'Black'][g.integers(7)], u, u+k, -d/2+.32, -d/2+.58, z+.05, z+.05+q); u += k+g.uniform(.01, .10)
        p.box(m, -w/2+.4, w/2-.4, -d/2+.255, -d/2+.26, 2.85, 3.6); rbox(p, 'Wood', -w*.30, w*.30, d/2-1.3, d/2-.6, 0, 1.0, .1); p.box('HallWhite', -w*.32, w*.32, d/2-1.35, d/2-.55, 1.0, 1.05); p.box('GlassIn', -w*.25, -w*.02, d/2-1.2, d/2-.7, 1.05, 1.42); p.box('Black', w*.10, w*.18, d/2-1.1, d/2-1.05, 1.05, 1.38); [p.lathe('WarmLamp', (u, d/2-.9, 3.2), (0, 0, 1), [(0, .02), (.02, .14), (.16, .10), (.22, .02)], 12) for u in np.linspace(-w*.3, w*.3, 4)]; [p.beam('Black', (u, d/2-.9, 3.4), (u, d/2-.9, 3.9), .02) for u in np.linspace(-w*.3, w*.3, 4)]; [p.box('Lamp', u-.5, u+.5, -.1, .1, 3.88, 3.9) for u in np.linspace(-w*.35, w*.35, 4)]
    a, b = (w/2, d/2) if abs(s_) < .5 else (d/2, w/2); solid(x-a, x+a, y-b, y+b)
def media(p):
    for s in (1, -1): x = s*194.6; p.box('Black', *sorted((s*194.4, s*194.9)), -58.3, -29.7, F3+3.7, F3+13.3); a, b = (-58, -30) if s < 0 else (-30, -58); p.quad('Media', (s*194.38, a, F3+4), (s*194.38, b, F3+4), (s*194.38, b, F3+13), (s*194.38, a, F3+13), uv=[(0, 0), (1, 0), (1, 1), (0, 1)][::1])
def doors(p):
    """고가도로로 나가는 문: 유리 바람막이 방"""
    for x in (-165, -125, -75, -16, 16, 75, 125, 165):
        y1 = wall_y(x)+.1; y0 = y1-4.; [p.box('GlassIn', x+u-.03, x+u+.03, y0, y1, F3, F3+3.1) for u in (-4, 4)]; p.box('Brushed', x-4.1, x+4.1, y0-.1, y1, F3+3.1, F3+3.45); p.box('Lamp', x-3.6, x+3.6, y0+.4, y0+.6, F3+3.08, F3+3.1)
        for y in (y0, y1-.25): [p.box('GlassIn', *sorted((x+a, x+b)), y-.02, y+.02, F3, F3+3.1) for a, b in ((-4, -1.7), (1.7, 4))]; [p.beam('Brushed', (x+u, y, F3), (x+u, y, F3+3.1), .09) for u in (-4, -1.7, 1.7, 4)]
        k = dict(zip((-165, -125, -75, -16, 16, 75, 125, 165), range(1, 9)))[x]; p.box('SignDark', x-1.2, x+1.2, y0-.16, y0-.1, F3+3.5, F3+4.5); p.text('SignYellow', str(k), (x, y0-.165, F3+4.0), (1, 0, 0), (0, 0, 1), .62)
        for a, b in ((-4, -1.7), (1.7, 4)): solid(*sorted((x+a, x+b)), y0-.1, y0+.1)
        for u in (-4, 4): solid(x+u-.1, x+u+.1, y0, y1)
def lights(p):
    """천장의 작은 등: 칸의 이음을 따라 두 줄씩"""
    for k in range(-6, 6):
        for d in (.10, .90):
            x = (k+d)*BAY
            for y in np.arange(-184, 26, 7.): z = ceil(x, y)-.03; p.quad('Lamp', (x-.16, y+.5, z), (x+.16, y+.5, z), (x+.16, y-.5, z), (x-.16, y-.5, z))
def gate(p):
    """탑승구 구역: 안내 데스크와 번호 기둥, 무빙워크, 유리 칸막이"""
    for s in (1, -1):
        p.box('Frost', *sorted((s*149.9, s*150.)), SOUTH-2, BACK, F3, F3+3.0); p.box('Brushed', *sorted((s*149.85, s*150.05)), SOUTH-2, BACK, F3+3., F3+3.08); [p.beam('Brushed', (s*149.95, y, F3), (s*149.95, y, F3+3.), .1) for y in np.arange(SOUTH, BACK, 4.)]; solid(*sorted((s*149.7, s*150.2)), SOUTH-3, BACK)
        p.box('HallWhite', *sorted((s*150.05, s*165)), BACK, BACK+.2, F3, F3+3.0); solid(*sorted((s*150, s*165)), BACK-1, BACK)
    for x, n in GATES:
        bx = x-22; y = SOUTH-1.2 if abs(x) < 130 else SOUTH-3.5
        rbox(p, 'HallWhite', x-3., x+3., -184.4, -183.5, F3, F3+1.05, .2); p.box('Wood', x-3.1, x+3.1, -184.5, -183.4, F3+1.05, F3+1.1); p.box('Led', x-2.9, x+2.9, -183.5, -183.48, F3+.1, F3+.14); [p.box('Black', x+u-.28, x+u+.28, -184.2, -184.16, F3+1.2, F3+1.55) for u in (-1.6, 0, 1.6)]; [p.box('Screen', x+u-.26, x+u+.26, -184.22, -184.2, F3+1.22, F3+1.53) for u in (-1.6, 0, 1.6)]; solid(x-3.1, x+3.1, -184.6, -183.3)
        rbox(p, 'SignDark', x-7.2, x-5.0, -184.3, -183.7, F3, F3+5.2, .12); [p.text('SignYellow', str(n), (x-6.1, -184+s*.31, F3+4.2), (-s, 0, 0), (0, 0, 1), .95) for s in (1, -1)]; [p.text('SignText', '탑승구 Gate', (x-6.1, -184+s*.31, F3+3.3), (-s, 0, 0), (0, 0, 1), .22) for s in (1, -1)]; p.quad('Screen', (x-5.3, -183.69, F3+1.4), (x-6.9, -183.69, F3+1.4), (x-6.9, -183.69, F3+2.6), (x-5.3, -183.69, F3+2.6)); solid(x-7.2, x-5.0, -184.4, -183.6)
        # 탑승교로 가는 문
        p.box('SignDark', bx-2.6, bx+2.6, SOUTH-1.4, SOUTH-.9, F3+2.7, F3+3.4); [p.box('Brushed', bx+u-.12, bx+u+.12, SOUTH-1.4, SOUTH-.9, F3, F3+2.7) for u in (-2.5, 0, 2.5)]; p.box('Frost', bx-2.4, bx+2.4, SOUTH-1.2, SOUTH-1.14, F3, F3+2.7); p.text('SignYellow', str(n), (bx, SOUTH-.89, F3+3.05), (-1, 0, 0), (0, 0, 1), .42)
        for k in range(3): p.beam('Black', (bx+3.2+k*2.2, SOUTH+1.4, F3), (bx+3.2+k*2.2, SOUTH+1.4, F3+.95), .06)
    for s in (1, -1):     # 무빙워크 한 쌍
        for y in (-147.2, -149.4):
            x0, x1 = sorted((s*22, s*112)); p.box('Belt', x0, x1, y-.62, y+.62, F3, F3+.045); [p.box('GlassIn', x0, x1, y+e-.02, y+e+.02, F3, F3+.88) for e in (-.72, .72)]; [p.box('Black', x0-.3, x1+.3, y+e-.05, y+e+.05, F3+.88, F3+.97) for e in (-.72, .72)]; [p.box('Brushed', x0, x1, y+e-.10, y+e+.10, F3, F3+.16) for e in (-.72, .72)]; [solid(x0-.3, x1+.3, y+e-.12, y+e+.12) for e in (-.72, .72)]
    p.box('SignDark', -14, 14, -139.2, -138.9, F3+5.4, F3+6.6); [p.beam('Brushed', (u, -139.05, F3), (u, -139.05, F3+5.4), .16) for u in (-13.6, 13.6)]; p.text('SignYellow', '← 251 · 252      탑승구 Gates      253 · 254 →'.replace('←', '<').replace('→', '>'), (0, -139.21, F3+6.), (1, 0, 0), (0, 0, 1), .46); p.text('SignYellow', '< 253 · 254      탑승구 Gates      251 · 252 >', (0, -138.89, F3+6.), (-1, 0, 0), (0, 0, 1), .46)

def make(col):
    """만든 것: 물체와 화면에서 쓸 자리. inst: {이름: [[x, y, z, 돌린 각], ...]}"""
    materials(); H = Part('Hall'); [f(H) for f in (floor, core, board, desk, doors, media, lights)]; signs(H); T0, S0 = garden(H, *GARDEN[0], 1); T1, S1 = garden(H, *GARDEN[1], 2); K = Part('KiteArt'); kites(K); G = Part('Gate'); gate(G)
    for a in ((-181, -62, -pi/2, 16, 7, '구름커피', 'Cloud Coffee'), (181, -62, pi/2, 16, 7, '하늘책방', 'Sky Books')): shop(H, *a)
    for i, (x, n, e) in enumerate(((-118, '영종국수', 'Noodles'), (-82, '바람선물', 'Gifts'), (-46, '노을찻집', 'Tea House'), (46, '갈매기빵집', 'Bakery'), (82, '별빛약국', 'Pharmacy'), (118, '여행책방', 'Books'))): shop(G, x, BACK-3.6, pi, 22, 7, n, e)
    inst = dict(Island=[], Kiosk=[], Seat=[], Cart=[], CartLoad=[], Suit0=[], Suit1=[], TreeIn0=[], TreeIn1=[], Shrub=[]); add = lambda k, x, y, a=0., z=F3: inst[k].append([round(float(x), 2), round(float(y), 2), round(float(z), 2), round(float(a), 3)])
    ym = (IY[0]+IY[1])/2
    for i, x in enumerate(ISL): add('Island', x, ym); solid(x-3.2, x+3.2, *IY); pylon('ABCDEF'[i], i).done(None, col, (0, 0, 0)).location = (x, IY[1]+2.2, F3); solid(x-1.1, x+1.1, IY[1]+1.8, IY[1]+2.6)
    for s in (1, -1):
        for y in (-40, -52, -64):
            for k in range(6): x = s*125+(k-2.5)*1.7; add('Kiosk', x, y+.5, 0); add('Kiosk', x, y-.5, pi)
            solid(s*125-5, s*125+5, y-.8, y+.8)
        for k in range(4): add('Kiosk', s*(12+k*1.6), -40., 0); add('Kiosk', s*(12+k*1.6), -41., pi)
        solid(s*14.4-3.4, s*14.4+3.4, -41.4, -39.6)
        for x in (38, 48, 58, 96, 106, 147, 157): y = wall_y(x)-3.0; add('Seat', s*x, y, pi); add('Seat', s*x, y-.95, 0); solid(s*x-1.5, s*x+1.5, y-1.4, y+.45)
        for y in (-110, -118, -126, -150, -158, -166): add('Seat', s*180, y, pi); solid(s*180-1.5, s*180+1.5, y-.45, y+.45)
        # 정원 앞: 셀프 체크인 기기와 의자 묶음, 작은 안내판
        for k in range(4): add('Kiosk', s*(47.2+k*1.35), -39.0, 0); add('Kiosk', s*(47.2+k*1.35), -40.0, pi)
        solid(*sorted((s*46.7, s*51.8)), -40.3, -38.7); monitor(H, s*44.7, -36.4, s*.35)
        for x in (48.9, 52.3): add('Seat', s*x, -33.4, pi); add('Seat', s*x, -34.35, 0); solid(s*x-1.5, s*x+1.5, -34.8, -32.95)
        for k in range(9): add('Cart', s*(26+k*.32), wall_y(28)-2.0, s*pi/2)
        solid(*sorted((s*25, s*30)), wall_y(28)-2.5, wall_y(28)-1.5)
    for x, n in GATES:
        for y in (-156, -160.5, -165, -169.5, -174):
            for k in range(4):
                u = x+2+(k-1.5)*3.6
                if abs(u) < 146: add('Seat', u, y, pi); add('Seat', u, y-.95, 0); solid(u-1.5, u+1.5, y-1.4, y+.45)
    for x, n in GATES:                        # 창을 보고 앉는 자리
        for y in (-186.7, -183.6):
            for k in range(4):
                u = x+9.6+k*3.4
                if abs(u) < 147: add('Seat', u, y, pi); solid(u-1.5, u+1.5, y-.45, y+.45)
    g = np.random.default_rng(5)
    for i, (x, y, a) in enumerate([(46.0, -31.0, 2.7), (54.6, -36.2, 3.5), (43.6, -41.5, 3.1), (-46.0, -31.0, 3.4), (-54.4, -36.6, 2.8), (-43.8, -44, 0.), (9.0, -27., 1.2), (-9.5, -30, 4.6), (20, -36, 3.0), (-21, -44, .2), (72, -27, 1.6), (-74, -26.5, 4.7), (112, -30, 3.0), (-113, -34, .1), (139, -34, 3.1), (-138, -38, 0)]): add('CartLoad', x, y, a); solid(x-.4, x+.4, y-.4, y+.4)
    for x, y, _, a in list(inst['Seat']):     # 앉은 자리 곁의 가방
        for e in (-1.62, 1.62):
            if g.random() < (.55 if y < -182 else .22): add(f'Suit{g.integers(2)}', x+e*cos(a)-.22*sin(a), y+e*sin(a)+.22*cos(a), a+g.uniform(-.3, .3))
    for T in (T0, T1): [add(f'TreeIn{k}', x, y, a, F3+.45) for x, y, k, a in T]
    for S in (S0, S1): [add('Shrub', x, y, a, F3+.5) for x, y, a in S]
    for s in (1, -1):                         # 화분: 창가와 탑승구 구역
        for x, y in ((s*22, -160), (s*22, -172), (s*104, -160), (s*104, -172)): P = Part('p'); H_ = G; H_.lathe('Pot', (x, y, F3), (0, 0, 1), [(0, .55), (.75, .75), (.75, .65), (.62, .60), (.62, .02)], 20); add('TreeIn1', x, y, x, F3+.6); solid(x-.75, x+.75, y-.75, y+.75)
    protos = dict(Island=island(), Kiosk=kiosk(), Seat=seat(), Cart=cart(), CartLoad=cartload(), Suit0=suitcase('Suit0', 'Case'), Suit1=suitcase('Suit1', 'Red'), TreeIn0=tree('TreeIn0', 6.2, 3, 2.3, 1500), TreeIn1=tree('TreeIn1', 4.4, 8, 1.7, 1000), Shrub=shrub()); bags().done(None, col, (0, 0, 0)).location = (40, wall_y(40)-5.4, F3)
    for n, p in protos.items():
        o = p.done(None, col)
        for i, (x, y, z, a) in enumerate(inst[n]):
            q = o if i == 0 else o.copy(); i and col.objects.link(q); q.location = (x, y, z); q.rotation_euler = (0, 0, a)
    for p in (H, G, K): p.done(None, col)
    return inst, SOLID
