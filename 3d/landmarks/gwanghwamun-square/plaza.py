"""광장 바닥과 시설: 바닥 조각, 역사물길, 해치마당, 터널분수, 사헌부 문터, 화단과 앉음벽, 지하철 출입구, 승차대, 안내판.
  자리는 모두 광장의 (u, v, z)이다. 바닥은 겹치지 않는 조각으로 나누어 높이 0에 둔다."""
from kit import *
from site_plan import *
from monuments import letters, G as GLYPH
from mathutils.geometry import tessellate_polygon
mat('Paver', (.335, .335, .33), .82); mat('PaverDark', (.115, .118, .122), .55); mat('PaverRound', (.40, .385, .36), .8); mat('PaverRamp', (.27, .27, .27), .78); mat('Curb', (.46, .45, .425), .75); mat('Bed', (.075, .060, .038), .97); mat('Lawn', (.10, .17, .045), .95); mat('Channel', (.05, .055, .058), .2)
mat('Steel', (.62, .63, .64), .35, .9); mat('SteelDark', (.055, .058, .062), .45, .7); mat('White2', (.82, .82, .80), .5); mat('Wood', (.36, .22, .12), .7); mat('Glass', (.62, .72, .74), .06); mat('RoofGlass', (.030, .040, .050), .12, .3); mat('StepLight', (.8, .8, .78), .5, emit=(1, .88, .70)); mat('MediaHaechi', (.03, .03, .04), .3, emit=(.7, .5, .9)); mat('DoorGlow', (.16, .15, .13), .25, emit=(1, .82, .55)); mat('Sign', (.05, .16, .30), .5); mat('SignLit', (.75, .76, .76), .4, emit=(1, .97, .9)); mat('Concrete', (.48, .47, .45), .85); mat('Ruin', (.50, .46, .39), .92); mat('Dirt', (.34, .27, .19), .97); mat('SignOrange', (.80, .30, .05), .5); mat('Nozzle', (.35, .36, .37), .3, .9)
UV = lambda P: [uv(*p) for p in P]
CIRCLE = (-27.0, 32.5, 8.6)      # 열린마당의 둥근 바닥
STRIP = [(-5.6, 8.0), (-5.6, -14), (-9.4, -48.5), (.6, -48.5), (3.3, -14), (5.4, 8.0)]      # 명량분수의 검은 돌 바닥
CHAN = [(-21.4, 183.0), (-21.4, 363.5), (-24.4, 372.5), (-22.9, 393.5)]; CHW = .72      # 역사물길: 가운데선과 반너비
HAN28 = (0., 189.5, 5.4)      # 한글분수: 가운데와 반지름(v는 세종대왕상 앞)
TUNNEL = (-18.4, 45.5, 40.0, 1.5)      # 터널분수: u, 시작 v, 길이, 반폭
DECKS = [(-34.4, 112.0, 5.0, 4.4), (-34, 134, 5.2, 3.8)]
def chan_poly(w): 
    L, R_ = [], []
    for i, p in enumerate(CHAN):
        a, b = np.array(CHAN[max(0, i-1)]), np.array(CHAN[min(len(CHAN)-1, i+1)]); d = (b-a)/np.linalg.norm(b-a); n = np.array([d[1], -d[0]])*w; L.append(tuple(np.array(p)+n)); R_.append(tuple(np.array(p)-n))
    return L+R_[::-1]
circle = lambda u, v, r, n=48: [(u+r*cos(a), v+r*sin(a)) for a in np.arange(n)/n*2*pi]
def area2(P): return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1]))/2
def flat(g, m, outer, holes=(), z=0.):
    L = [[Vector((x, y, 0)) for x, y in P] for P in (outer, *holes)]; V = [(p.x, p.y, z) for q in L for p in q]; F = []
    for t in tessellate_polygon(L):
        a, b, c = [V[i] for i in t]; k = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(k) > 1e-7: F.append(list(t) if k > 0 else list(t)[::-1])
    g.add(m, V, F)
def wall(g, m, P, z0, z1, w, close=True):
    """다각형을 따라 도는 낮은 돌벽(바깥선 P, 두께 w는 안쪽)"""
    if area2(P) < 0: P = P[::-1]
    Q = inset(P, w); n = len(P); V = [(*p, z) for z in (z0, z1) for p in P]+[(*q, z) for z in (z0, z1) for q in Q]; F = []
    for i in range(n): j = (i+1) % n; F += [[i, j, n+j, n+i], [n+i, n+j, 3*n+j, 3*n+i], [2*n+j, 2*n+i, 3*n+i, 3*n+j]]
    g.add(m, V, F)
def inset(P, w):
    if area2(P) < 0: P = P[::-1]
    n = len(P); O = []
    for i in range(n):
        a, b, c = [np.array(P[(i+k) % n], float) for k in (-1, 0, 1)]; d, e = (b-a)/np.linalg.norm(b-a), (c-b)/np.linalg.norm(c-b); p, q = np.array([-d[1], d[0]]), np.array([-e[1], e[0]]); m = p+q; m = m/(m@m)*2; O.append(tuple(b+m*w))
    return O
def rail(g, P, z, h=1.05, m='Glass', gap=1.5):      # 유리 난간
    for a, b in zip(P, P[1:]):
        a, b = Vector((*a, z)) if len(a) == 2 else Vector(a), Vector((*b, z)) if len(b) == 2 else Vector(b); d = b-a; L = d.length; n = max(1, round(L/gap)); u = Vector((0, 0, 1))
        g.quad(m, [a+u*.12, b+u*.12, b+u*(h-.06), a+u*(h-.06)]); g.tube('Steel', [a+u*h, b+u*h], .024, 6)
        for i in range(n+1): p = a+d*i/n; g.box('SteelDark', (p.x-.022, p.y-.022, p.z), (p.x+.022, p.y+.022, p.z+h))
def floor():
    g = Geo(); beds = [UV(P) for _, P, k in BEDS if k in ('oak', 'four', 'plum', 'pine', 'dogwood')]; lawn = UV(LAWN); hole = [[(STAIR[0], STAIR[2]), (STAIR[1], STAIR[2]), (STAIR[1], STAIR[3]), (STAIR[0], STAIR[3])], UV(HAECHI), UV(PIT), STRIP, circle(*CIRCLE), lawn, chan_poly(CHW), circle(*HAN28)]+beds
    flat(g, 'Paver', UV(PLAZA), hole); flat(g, 'PaverDark', STRIP); flat(g, 'PaverRound', circle(*CIRCLE)); flat(g, 'Lawn', lawn, z=.03); flat(g, 'PaverDark', circle(*HAN28))
    # 역사물길: 바닥보다 낮은 얕은 물길. 웹에서는 물결을 입힌다
    flat(g, 'Channel', chan_poly(CHW-.16), z=-.05); o, i = chan_poly(CHW), chan_poly(CHW-.16); n = len(o); g.add('PaverDark', [(*p, 0) for p in o]+[(*p, 0) for p in i]+[(*p, -.05) for p in i], [[a, (a+1) % n, n+(a+1) % n, n+a] for a in range(n)]+[[n+a, n+(a+1) % n, 2*n+(a+1) % n, 2*n+a] for a in range(n)])
    wall(g, 'Curb', inset(lawn, -.14), 0, .035, .14)
    for P in beds:
        flat(g, 'Bed', inset(P, .42), z=.34); wall(g, 'Curb', P, -.02, .43, .42); Q = inset(P, -.0)
    k = len(beds); p = beds[1]; [wall(g, 'Curb', [(-37.5+i*3.1, 204+i*1.6), (-34.9+i*3.1, 204+i*1.6), (-34.9+i*3.1, 206.4+i*1.6), (-37.5+i*3.1, 206.4+i*1.6)], .3, .5+.06*i, .3) for i in range(3)]
    p = beds[2]      # 시간의 정원: 장대석을 쌓은 화계와 벽천
    for i in range(3): u0 = -33.4+i*1.9; g.box('Curb', (u0, 262, .3), (u0+.36, 278.4, 1.62-i*.42)); flat(g, 'Bed', [(u0-1.54 if i else -34.7, 262), (u0, 262), (u0, 278.4), (u0-1.54 if i else -34.7, 278.4)], z=1.5-i*.42)
    g.box('PedestalDark', (-26.2, 263, .34), (-25.7, 277, 1.9)); g.box('Channel', (-25.7, 263, .34), (-24.6, 277, .48)); g.box('Curb', (-24.6, 262.8, .34), (-24.4, 277.2, .56))
    # 나무를 한 그루씩 심은 네모 화분: 광장숲과 문화쉼터
    for q in planters(): u, v, w = q[:3]; wall(g, 'Curb', [(u-w, v-w), (u+w, v-w), (u+w, v+w), (u-w, v+w)], -.02, .40, .30); g.quad('Bed', [(u-w+.3, v-w+.3, .32), (u+w-.3, v-w+.3, .32), (u+w-.3, v+w-.3, .32), (u-w+.3, v+w-.3, .32)])
    for u, v, w, d in DECKS:      # 나무 마루 계단
        for i in range(3): g.box('Wood', (u-w+i*.75, v-d+i*.75, i*.40), (u+w-i*.75, v+d-i*.75, i*.40+.40), skip='-z')
    # 모두의 식탁: 긴 나무 탁자와 샘물탁자
    for v in (56, 66): g.box('Wood', (-33.9, v-3.2, .70), (-32.7, v+3.2, .78)); [g.box('SteelDark', (-33.6, v+s*2.6-.05, 0), (-33.0, v+s*2.6+.05, .70)) for s in (-1, 1)]; [g.box('Wood', (-33.3+s*1.15-.18, v-3.0, .40), (-33.3+s*1.15+.18, v+3.0, .46)) for s in (-1, 1)]; [g.box('SteelDark', (-33.3+s*1.15-.12, v+t*2.4-.04, 0), (-33.3+s*1.15+.12, v+t*2.4+.04, .40)) for s in (-1, 1) for t in (-1, 1)]
    g.box('PedestalDark', (-32.6, 84, 0), (-30.4, 92, .62)); g.box('Channel', (-32.4, 84.2, .62), (-30.6, 91.8, .635))
    for a in np.arange(3)*2.1+.5: g.add('Curb', *arc_bench(CIRCLE[0], CIRCLE[1], CIRCLE[2]+1.9, a, a+1.1))
    for a in np.arange(60)/60*2*pi: g.box('Nozzle', (CIRCLE[0]+cos(a)*(CIRCLE[2]-.5)-.09, CIRCLE[1]+sin(a)*(CIRCLE[2]-.5)-.09, 0), (CIRCLE[0]+cos(a)*(CIRCLE[2]-.5)+.09, CIRCLE[1]+sin(a)*(CIRCLE[2]-.5)+.09, .006), skip='-z')
    # 분수 구멍: 명량 133, 터널 77, 한글 28
    for u, v in myeong(): g.lathe('Nozzle', [(.12, .0), (.12, .012), (.03, .013)], 8, (u, v), smooth=False)
    for s in (-1, 1): g.box('Curb', (TUNNEL[0]+s*TUNNEL[3]-.13, TUNNEL[1]-.3, 0), (TUNNEL[0]+s*TUNNEL[3]+.13, TUNNEL[1]+TUNNEL[2]+.3, .025), skip='-z')
    for u, v, s in tunnel(): g.lathe('Nozzle', [(.07, .025), (.07, .07), (.035, .08)], 8, (u, v), smooth=False)
    for i, (u, v) in enumerate(hangul()): g.lathe('Nozzle', [(.30, 0), (.30, .008), (.01, .008)], 16, (u, v), smooth=False); [g.add('Curb', [(u+x*.42+a, v+z*.42+b, .014) for x, z, a, b in q], [[0, 1, 2, 3]]) for q in jamo(i)]
    # 물길에 한 해씩 새긴 연표 돌(1392~2022). 글자는 짧은 줄로 나타낸다
    for i, v in enumerate(np.arange(186, 362, 4.0)): g.box('Curb', (-22.5, v, -.0), (-22.14, v+.9, .012), skip='-z'); [g.box('PedestalDark', (-22.40+j*.09, v+.12, .012), (-22.36+j*.09, v+.12+.66-.2*((i+j) % 3)*.5, .016), skip='-z') for j in range(2)]
    return g
def arc_bench(u, v, r, a, b, w=.5, h=.44, n=14):
    A = np.linspace(a, b, n); V = [(u+cos(t)*q, v+sin(t)*q, z) for t in A for q, z in ((r, 0), (r, h), (r+w, h), (r+w, 0))]; F = [[i*4+j, i*4+4+j, i*4+5+j, i*4+1+j] for i in range(n-1) for j in range(3)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]]; return V, F
def planters():
    """(u, v, 반너비, 나무) 광장숲과 문화쉼터"""
    O = []
    for (nm, P, k) in BEDS:
        if k not in ('elm', 'zelkova'): continue
        Q = UV(P); u0, u1 = min(p[0] for p in Q), max(p[0] for p in Q); v0, v1 = min(p[1] for p in Q), max(p[1] for p in Q); nu, nv = max(1, round((u1-u0)/6.4)), round((v1-v0)/7.6)
        for i in range(nu):
            for j in range(nv):
                u, v = u0+(i+.5)*(u1-u0)/nu, v0+(j+.5+(i % 2)*.22)*(v1-v0)/nv
                if hypot(u-CIRCLE[0], v-CIRCLE[1]) > CIRCLE[2]+5 and all(abs(u-a)>c+2 or abs(v-b)>d+2 for a, b, c, d in DECKS) and v < v1-1.5 and not (k == 'zelkova' and i == 1 and 48 < v < 96): O.append((u, v, 1.35, 'zelkova' if (i*3+j) % 5 else 'elm'))
    return O
def myeong():      # 명량분수의 구멍 133개: 검은 바닥을 두른 줄과 가운데 줄
    P = STRIP[1:5]; O = []; e = lambda v: (np.interp(v, [-48.5, -14, 8], [-9.4, -5.6, -5.6]), np.interp(v, [-48.5, -14, 8], [.6, 3.3, 5.4]))
    for v in np.linspace(-47.3, -8.5, 40): a, b = e(v); O += [(a+1.0, v), (b-1.0, v)]
    for v in np.linspace(-45.5, -11.5, 10): a, b = e(v); O += [(a+(b-a)*t, v) for t in (.26, .42, .58, .74, .5)]
    a, b = e(-47.3); return (O+[(a+(b-a)*t, -47.3) for t in (.35, .5, .65)])[:133]
def tunnel(): u, v, L, w = TUNNEL; return [(u-w, v+L*i/38, 1) for i in range(39)]+[(u+w, v+L*(i+.5)/38, -1) for i in range(38)]
def hangul(): u, v, r = HAN28; return [(u+1.9*cos(a), v+1.9*sin(a)) for a in np.arange(8)/8*2*pi]+[(u+3.3*cos(a), v+3.3*sin(a)) for a in np.arange(9)/9*2*pi+.2]+[(u+4.6*cos(a), v+4.6*sin(a)) for a in np.arange(11)/11*2*pi]
circ = ' '.join(f'{.5+.34*cos(a):.2f},{.42+.34*sin(a):.2f}' for a in np.arange(13)/12*2*pi)
JAMO = '.1,.85 .85,.85 .85,.1|.15,.9 .15,.15 .9,.15|.85,.85 .15,.85 .15,.15 .85,.15|.1,.9 .85,.9 .85,.5 .15,.5 .15,.1 .9,.1|.15,.15 .15,.85 .85,.85 .85,.15 .15,.15|.15,.95 .15,.1 .85,.1 .85,.95/.15,.55 .85,.55|.5,.95 .1,.1/.5,.7 .9,.1|'+circ+'|.1,.9 .9,.9/.5,.9 .1,.1/.5,.6 .9,.1|.3,1 .7,1/.1,.8 .9,.8/.5,.8 .1,.05/.5,.5 .9,.05|.1,.9 .85,.9 .85,.1/.1,.5 .85,.5|.85,.9 .15,.9 .15,.1 .85,.1/.15,.5 .85,.5|.1,.9 .9,.9/.3,.9 .3,.15/.7,.9 .7,.15/.1,.12 .9,.12|.3,1 .7,1/.1,.86 .9,.86/'+circ+'|.2,.92 .8,.92/'+circ+'|.5,.95 .5,.76/'+circ+'|.5,.95 .1,.1 .9,.1 .5,.95|.4,.5 .6,.5|.05,.5 .95,.5|.5,.95 .5,.05|.05,.2 .95,.2/.5,.2 .5,.7|.35,.95 .35,.05/.35,.5 .8,.5|.05,.8 .95,.8/.5,.8 .5,.2|.65,.95 .65,.05/.2,.5 .65,.5|.05,.2 .95,.2/.3,.2 .3,.7/.7,.2 .7,.7|.35,.95 .35,.05/.35,.65 .8,.65/.35,.35 .8,.35|.05,.8 .95,.8/.3,.8 .3,.25/.7,.8 .7,.25|.65,.95 .65,.05/.2,.65 .65,.65/.2,.35 .65,.35'
def jamo(i):
    O = []
    for s in JAMO.split('|')[i].split('/'):
        P = [np.array([float(c) for c in p.split(',')])-.5 for p in s.split()]
        for a, b in zip(P, P[1:]): d = (b-a)/np.linalg.norm(b-a); n = np.array([-d[1], d[0]])*.035; O.append([(*a, *-n), (*b, *-n), (*b, *n), (*a, *n)])
    return O
def haechi():
    """해치마당: 비탈길, 서쪽의 앉는 계단, 동쪽의 긴 영상 벽, 남쪽 끝의 지하철역 입구"""
    g = Geo(); v1, v0 = RAMP_V; D = NSTEP*RISE; zv = lambda v: -D*(v1-v)/(v1-v0); vk = lambda k: v1-(v1-v0)*k/NSTEP
    n = 24; V = [(u, v, zv(v)) for v in np.linspace(v0, v1, n+1) for u in (RAMP_W, RAMP_E)]; g.add('PaverRamp', V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n)])
    for k in range(1, NSTEP):      # 앉는 계단: 비탈이 그 높이보다 낮아지는 곳까지만 보인다
        u0 = RAMP_W+(k-1)*TREAD; z = -k*RISE; a, b = v0, vk(k); g.box('Curb', (u0, a, -D-.1), (u0+TREAD, b, z), skip='-z -y -x'); g.box('StepLight', (u0+TREAD-.05, a, z-.05), (u0+TREAD+.006, b-.7, z-.015), skip='-z -y -x')
    for i in range(3):      # 계단 사이를 오르내리는 좁은 계단
        v = v0+6+i*16
        for k in range(1, NSTEP):
            u0 = RAMP_W+(k-1)*TREAD
            if vk(k) > v+1.6: g.box('PaverRamp', (u0, v, -k*RISE), (u0+TREAD/2, v+1.5, -k*RISE+RISE/2))
    g.add('Curb', [(RAMP_W, v0, 0), (RAMP_W, v1, 0), (RAMP_W, vk(1), -RISE), (RAMP_W, v0, -RISE)], [[3, 2, 1, 0]])
    # 동쪽 벽
    V = [(RAMP_E, v, z) for v in np.linspace(v0, v1, n+1) for z in (zv(v), 0)]; g.add('PedestalDark', V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n)]); a, b = v0+2.5, v0+50; g.add('MediaHaechi', [(RAMP_E-.05, a, zv(a)+.55), (RAMP_E-.05, b, zv(b)+.55), (RAMP_E-.05, b, -.35), (RAMP_E-.05, a, -.35)], [[3, 2, 1, 0]], [[(0, 1), (1, 1), (1, 0), (0, 0)]]); g.box('Curb', (RAMP_E, v0-13, -.2), (RAMP_E+.4, v1, .12)); rail(g, [(RAMP_E+.2, v0), (RAMP_E+.2, v1-6)], .12)
    # 서쪽 위: 난간 대신 낮은 화분과 떨기나무
    for i in range(9): v = v0+4+i*6.2; wall(g, 'Curb', [(RAMP_W-2.9, v), (RAMP_W-1.7, v), (RAMP_W-1.7, v+4.2), (RAMP_W-2.9, v+4.2)], -.02, .46, .16); g.quad('Bed', [(RAMP_W-2.7, v+.2, .40), (RAMP_W-1.9, v+.2, .40), (RAMP_W-1.9, v+4.0, .40), (RAMP_W-2.7, v+4.0, .40)])
    g.box('PaverDark', (RAMP_W-.35, v0, -.0), (RAMP_W, v1, .012), skip='-z')
    # 남쪽: 광화문역으로 가는 넓은 입구. 위는 돌판을 얹은 낮은 단
    y = v0-13; g.box('Concrete', (RAMP_W-.4, y, .0), (RAMP_E+.4, v0+.9, .55), skip='-z'); g.box('Curb', (RAMP_W-.5, y-.1, .55), (RAMP_E+.5, v0+1.0, .68)); rail(g, [(RAMP_W-.3, v0+.9), (RAMP_W-.3, y), (RAMP_E+.3, y), (RAMP_E+.3, v0+.9), (RAMP_W-.3, v0+.9)], .68)
    g.box('White2', (RAMP_W, v0+.86, -.62), (RAMP_E, v0+.92, 0)); g.box('SignLit', (-6.2, v0+.92, -.52), (1.2, v0+.96, -.12))
    g.quad('PaverRamp', [(RAMP_W, y, -D), (RAMP_E, y, -D), (RAMP_E, v0, -D), (RAMP_W, v0, -D)]); g.quad('White2', [(RAMP_W, v0+.9, -.62), (RAMP_E, v0+.9, -.62), (RAMP_E, y, -.62), (RAMP_W, y, -.62)]); [g.quad('White2', [(u, a, -D), (u, b, -D), (u, b, -.62), (u, a, -.62)]) for u, a, b in ((RAMP_W+.01, v0, y), (RAMP_E-.01, y, v0))]
    g.box('Dark', (RAMP_W, y+.0, -D), (RAMP_E, y+.05, -.62)); [g.box('DoorGlow', (u, y+.05, -D+.06), (u+1.5, y+.1, -1.5)) for u in np.arange(RAMP_W+.5, RAMP_E-1.5, 1.72)]; [g.box('SignLit', (RAMP_W+.8, v, -.66), (RAMP_E-.8, v+.18, -.63)) for v in (v0-10, v0-6, v0-2)]; [g.lathe('Steel', [(.24, -D), (.24, -.62)], 14, (u, v0-.4)) for u in (-6.2, .2)]
    return g
def pit():
    """사헌부 문터: 땅을 1.2m 파낸 유적 전시장. 옛 문터의 돌과 우물, 처마처럼 휜 넓은 지붕"""
    g = Geo(); u, v = PIT_C; T = Matrix.Translation((u, v, 0)); Z = PIT_Z; g.quad('Dirt', [(u-7.4, v-7.4, Z), (u+7.4, v-7.4, Z), (u+7.4, v+7.4, Z), (u-7.4, v+7.4, Z)]); r = np.random.default_rng(3)
    for a, b in (((-7.4, -7.4), (7.4, -7.4)), ((7.4, -7.4), (7.4, 7.4)), ((7.4, 7.4), (-7.4, 7.4)), ((-7.4, 7.4), (-7.4, -7.4))): g.quad('Concrete', [(u+b[0], v+b[1], Z), (u+a[0], v+a[1], Z), (u+a[0], v+a[1], 0), (u+b[0], v+b[1], 0)])
    def stones(x0, y0, x1, y1, w, h):      # 다듬지 않은 돌을 한 줄로 놓는다
        L = hypot(x1-x0, y1-y0); t = 0; a = atan2(y1-y0, x1-x0)
        while t < L: s = .45+.6*r.random(); M = T @ Matrix.Translation((x0+(x1-x0)*(t+s/2)/L, y0+(y1-y0)*(t+s/2)/L, Z)) @ Matrix.Rotation(a+.12*r.normal(), 4, 'Z'); k = h*(.7+.5*r.random()); q = .5*w*(.8+.35*r.random()); j = lambda: .06*r.normal(); V = [(-s/2+j(), -q+j(), -.1), (s/2+j(), -q+j(), -.1), (s/2+j(), q+j(), -.1), (-s/2+j(), q+j(), -.1), (-s*.42+j()*.5, -q*.8, k), (s*.42, -q*.8+j()*.5, k), (s*.42, q*.8, k), (-s*.42, q*.8+j()*.5, k)]; g.add('Ruin', V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], None, False, M); t += s+.05
    stones(-6.4, -6.6, -6.4, 6.4, .8, .42); stones(-6.0, 6.4, 6.0, 6.4, .8, .4); stones(6.3, 6.2, 6.3, 1.4, .7, .36); stones(-6.0, -6.6, -1.9, -6.6, .8, .42); stones(1.9, -6.6, 6.4, -6.6, .8, .42); stones(-3.6, -5, -3.6, 5.4, .6, .3); stones(-3.2, 1.6, 5.8, 1.6, .6, .26); stones(-1.5, -6.0, -1.5, -.6, .5, .22); stones(1.5, -6.0, 1.5, -.6, .5, .22)
    for a in np.arange(12)/12*2*pi: M = T @ Matrix.Translation((4.2+cos(a)*1.0, -2.6+sin(a)*1.0, Z)) @ Matrix.Rotation(a, 4, 'Z'); g.box('Ruin', (-.2, -.27, -.1), (.2, .27, .46), tf=M)
    for x in (-5.0, -2.4, 0, 3.0): [g.lathe('Ruin', [(.42, Z), (.40, Z+.18), (.30, Z+.22), (.01, Z+.22)], 9, (u+x, v+y), smooth=False) for y in (-3.4, 4.0)]
    rail(g, [(u-1.6, v-7.6), (u-7.6, v-7.6), (u-7.6, v+7.6), (u+7.6, v+7.6), (u+7.6, v-7.6), (u+1.6, v-7.6)], 0)
    g.box('Wood', (u-1.5, v-7.7, -.08), (u+1.5, v-3.4, .02)); rail(g, [(u-1.5, v-7.5), (u-1.5, v-3.4), (u+1.5, v-3.4), (u+1.5, v-7.5)], .02)
    # 지붕: 가운데가 낮고 네 귀가 들린 어두운 유리 지붕
    A, B = np.linspace(-1, 1, 13), np.linspace(-1, 1, 17); X, Y = 9.6, 9.4; h = lambda a, b: 4.55+.95*b*b+.35*a*a+.45*a*a*b*b; V = [(u+a*X, v+b*Y, h(a, b)+.16) for b in B for a in A]; F = [[i*13+j, i*13+j+1, i*13+14+j, i*13+13+j] for i in range(16) for j in range(12)]; g.add('RoofGlass', V, F, [[((k % 13)/12, (k//13)/16) for k in f] for f in F], True); g.add('Wood', [(x, y, z-.20) for x, y, z in V], [f[::-1] for f in F], None, True)
    E = [(a, -1) for a in A]+[(1, b) for b in B[1:]]+[(a, 1) for a in A[::-1][1:]]+[(-1, b) for b in B[::-1][1:]]; g.add('SteelDark', [(u+a*(X+.05), v+b*(Y+.05), h(a, b)+z) for a, b in E for z in (-.10, .20)], [[2*i, 2*i+2, 2*i+3, 2*i+1] for i in range(len(E)-1)])
    for i in range(1, 12): a = A[i]; g.tube('SteelDark', [(u+a*X, v+b*Y, h(a, b)-.12) for b in B], .05, 4)
    for x in (-8.8, 8.8):
        for y in (-8.3, 8.3): z = h(x/X, y/Y)-.05; g.tube('SteelDark', [(u+x, v+y, 0), (u+x, v+y, z)], .12, 10)
    for y in (-5, 0, 5): g.box('StepLight', (u-7, v+y-.05, h(0, y/Y)-.32), (u+7, v+y+.05, h(0, y/Y)-.26))
    for i in range(3): g.box('White2', (u-9.3, v-6+i*4.4, .35), (u-9.1, v-3.4+i*4.4, 2.0)); g.box('PedestalDark', (u-9.09, v-5.8+i*4.4, .5), (u-9.06, v-3.6+i*4.4, 1.85))
    return g
def subway():
    g = Geo()
    for n, x, y, along in SUBWAY:      # 유리 지붕이 있는 지하철 출입구
        u, v = uv(x, y); L, W = 7.4, 2.1
        if n == '9': continue      # 광장 가운데 출입구는 해치마당 입구에 붙어 있다
        T = Matrix.Translation((u, v, 0)) @ Matrix.Rotation(0 if not along else 0, 4, 'Z'); g.box('Curb', (-W, -L/2, 0), (-W+.22, L/2, .75), tf=T); g.box('Curb', (W-.22, -L/2, 0), (W, L/2, .75), tf=T); g.box('Curb', (-W, L/2-.22, 0), (W, L/2, .75), tf=T); g.quad('Dark', [T @ Vector(p) for p in ((-W+.22, -L/2, .02), (W-.22, -L/2, .02), (W-.22, L/2-.22, .02), (-W+.22, L/2-.22, .02))])
        for i in range(8): g.box('Concrete', (-W+.22, -L/2+i*.34, .02), (W-.22, -L/2+i*.34+.05, .03), tf=T, skip='-z')
        for s in (-1, 1): g.quad('Glass', [T @ Vector(p) for p in ((s*(W-.1), -L/2+.4, .75), (s*(W-.1), L/2-.1, .75), (s*(W-.1), L/2-.1, 2.5), (s*(W-.1), -L/2+.4, 2.75))]); [g.box('SteelDark', (s*(W-.1)-.05, y_-.05, 0), (s*(W-.1)+.05, y_+.05, 2.75), tf=T) for y_ in (-L/2+.4, 0, L/2-.1)]
        g.quad('Glass', [T @ Vector(p) for p in ((-W+.1, L/2-.1, .75), (W-.1, L/2-.1, .75), (W-.1, L/2-.1, 2.5), (-W+.1, L/2-.1, 2.5))]); g.box('White2', (-W-.15, -L/2-.2, 2.74), (W+.15, L/2+.1, 2.92), tf=T); g.box('Sign', (-1.3, -L/2-.26, 2.4), (1.3, -L/2-.18, 2.86), tf=T); g.box('SignLit', (-1.2, -L/2-.27, 2.48), (-.85, -L/2-.255, 2.78), tf=T)
        g.box('SteelDark', (W+.5, -L/2-.06, 0), (W+.6, -L/2+.06, 3.6), tf=T); g.box('SignOrange', (W+.2, -L/2-.09, 2.9), (W+.9, -L/2+.09, 3.6), tf=T)
    return g
def furniture():
    g = Geo()
    for v0 in (247.0, 287.0):      # 버스 승차대: 흰 지붕
        u = kerb(v0+13)-2.9; T = Matrix.Translation((u, v0, 0)); a = atan2(kerb(v0)-kerb(v0+26), 26); T = T @ Matrix.Rotation(a, 4, 'Z'); g.box('White2', (-1.9, 0, 2.95), (1.7, 26, 3.12), tf=T); g.box('SignLit', (-1.2, .5, 2.93), (1.0, 25.5, 2.952), tf=T, skip='+z')
        for y in (2.2, 9.4, 16.6, 23.8): g.tube('Steel', [T @ Vector((-.9, y, 0)), T @ Vector((-.9, y, 2.95))], .07, 8); g.box('SteelDark', (-1.05, y-1.1, .35), (-.80, y+1.1, 2.35), tf=T); g.box('SignLit', (-.80, y-.95, .5), (-.785, y+.95, 2.2), tf=T); g.box('SignLit', (-1.065, y-.95, .5), (-1.05, y+.95, 2.2), tf=T)
        for y in (5.8, 13, 20.2): g.box('Wood', (-1.1, y-1.5, .42), (-.65, y+1.5, .48), tf=T); [g.box('Steel', (-1.0, y+s*1.2-.04, 0), (-.75, y+s*1.2+.04, .42), tf=T) for s in (-1, 1)]
    for u, v, a in ((-12.5, 14.5, 0), (-28.5, 131, .3), (-14, 199, 0), (-24.2, 250.4, pi/2), (-16.5, 296, -.1), (-26, 366.5, 0), (-9.8, 434, 0)):      # 안내판: 지도와 글줄
        T = Matrix.Translation((u, v, 0)) @ Matrix.Rotation(a, 4, 'Z'); g.box('SteelDark', (-.62, -.07, 0), (.62, .07, 2.15), tf=T); g.box('SignLit', (-.54, -.085, .95), (.54, -.07, 2.02), tf=T); g.box('Sign', (-.54, -.088, 1.86), (.54, -.084, 2.02), tf=T); [g.box('Lawn', (-.46+x, -.088, 1.08+y), (-.46+x+w, -.085, 1.08+y+h), tf=T) for x, y, w, h in ((0, 0, .16, .7), (.2, .1, .1, .5), (.34, 0, .24, .3), (.34, .36, .24, .34))]; [g.box('PedestalDark', (.18, -.088, 1.74-i*.085), (.18+(.30 if i % 3 else .22), -.085, 1.765-i*.085), tf=T) for i in range(8)]
    for v in np.arange(-46, 6, 2.6):      # 명량분수 서쪽의 낮은 말뚝
        u = np.interp(v, [-48.5, -14, 8], [-9.4, -5.6, -5.6])-1.0; g.lathe('SteelDark', [(.075, 0), (.075, .80), (.05, .84), (.01, .84)], 10, (u, v))
    for v in np.arange(-60, 440, 3.2):      # 찻길 쪽 말뚝
        if not any(abs(v-c) < 9 for c in (35.4, 179.8, 366.4)): g.lathe('Curb', [(.13, 0), (.13, .62), (.10, .70), (.01, .72)], 10, (kerb(v)-.75, v))
    return g
