"""서울로7017: 옛 고가를 고친 보행길. 바닥판과 거더, 다리 기둥, 유리 난간, 둥근 화분, 등기둥, 광장으로 내려가는 나선 계단과 승강기.
가운데 선은 OpenStreetMap에서 뽑은 plan.json의 deck. 길이 1,024m와 화분 645개는 공개된 수치, 높이와 너비는 추정"""
import json, os
from kit import *
H = os.path.dirname(os.path.abspath(__file__))+'/web/src/'; D = json.load(open(H+'plan.json')); RD = json.load(open(H+'roads.json')); CT = json.load(open(H+'city.json'))['grid']
LINE = np.array(D['deck'], float); S = np.r_[0, np.cumsum(np.hypot(*np.diff(LINE, axis=0).T))]; LEN = S[-1]; HW = 5.15
KN = [(0, .15), (30, 1.1), (190, 8.4), (640, 8.4), (720, 9.3), (815, 11.7), (880, 14.7), (930, 16.3), (965, 16.7), (1054.2, 16.2)]
def terrain(x, y): a, b = (x-CT['x0'])/CT['st'], (y-CT['y0'])/CT['st']; i, j = int(a), int(b); f, k = a-i, b-j; q = lambda u, v: CT['h'][v*CT['w']+u]/10; return (q(i, j)*(1-f)+q(i+1, j)*f)*(1-k)+(q(i, j+1)*(1-f)+q(i+1, j+1)*f)*k
def zd(s):
    """길의 높이. 꺾이는 곳은 부드럽게"""
    return float(np.mean([np.interp(s+d, *zip(*KN)) for d in np.linspace(-12, 12, 9)]))
def at(s, d=0.):
    s = min(LEN, max(0, s)); i = min(len(S)-2, max(0, int(np.searchsorted(S, s, 'right'))-1)); k = (s-S[i])/(S[i+1]-S[i]); p = LINE[i]*(1-k)+LINE[i+1]*k; a = np.interp(s-3, S, LINE[:, 0]), np.interp(s-3, S, LINE[:, 1]); b = np.interp(s+3, S, LINE[:, 0]), np.interp(s+3, S, LINE[:, 1]); t = np.array(b)-np.array(a); t = t/np.linalg.norm(t); return p+np.array([t[1], -t[0]])*d, math.atan2(t[1], t[0])      # d는 오른쪽(+)
BR = np.array(D['west'], float)      # 만리동 쪽으로 갈라지는 가지
def road_gap(x, y):
    m = 1e9
    for r in RD:
        P = r['path']; n = r['lanes']; w = n*r.get('lw', 3.2)*(1 if r.get('two') else .5)+(r.get('median', 0)/2)
        for a, b in zip(P, P[1:]):
            a, b = np.array(a), np.array(b); t = min(1, max(0, float((np.array((x, y))-a)@(b-a)/((b-a)@(b-a))))); d = float(np.linalg.norm(np.array((x, y))-a-(b-a)*t)); g = r.get('median', 0)/2-d if d < r.get('median', 0)/2 else d-w; m = min(m, g)
    return m
def deck():
    g = 'Seoullo'; n = round(LEN/4); ss = np.linspace(0, LEN, n+1); prof = [(-HW, 0), (HW, 0), (HW+.12, -.02), (HW+.12, -.42), (HW-.9, -.62), (2.9, -.95), (-2.9, -.95), (-HW+.9, -.62), (-HW-.12, -.42), (-HW-.12, -.02), (-HW, 0)]; V, U = [], []
    for s in ss: p, a = at(s); r = np.array([sin(a), -cos(a)]); z = zd(s); V += [(*(p+r*d), z+h) for d, h in prof]; U += [(s/3., d/3.) for d, h in prof]
    m = len(prof); part(g, 'Wall').add(V, [[i*m+j, (i+1)*m+j, (i+1)*m+j+1, i*m+j+1][::-1] for i in range(n) for j in range(m-1)], uv=U)
    for e in (-1, 1):      # 유리 난간과 그 밑의 푸른 등
        q = lambda d, h: [(*(at(s)[0]+np.array([sin(at(s)[1]), -cos(at(s)[1])])*e*d), zd(s)+h) for s in ss]
        a, b = q(HW-.12, .12), q(HW-.12, 1.32); keep = [i for i in range(n) if not (e < 0 and False) and not gap(ss[i], ss[i+1], e)]; G = part(g, 'GlassClear'); G.add(a+b, [[i, i+1, i+2+n, i+1+n] for i in keep]); k = part(g, 'Steel'); [k.beam(b[i], b[i+1], .07, .05, caps=False) for i in keep]; [k.beam((*a[i][:2], a[i][2]-.12), b[i], .09, .05, caps=False) for i in keep]; [k.beam(np.add(a[i], a[i+1])/2-(0, 0, .12), np.add(b[i], b[i+1])/2, .06, .04, caps=False) for i in keep]
        l = q(HW-.24, .05); L = part(g, 'BlueLight'); [L.beam(l[i], l[i+1], .05, .06, caps=False) for i in keep]; c = q(HW-.1, .13); [part(g, 'Wall').beam(c[i], c[i+1], .24, .24, caps=False) for i in keep]
        step = 3; idx = list(range(0, n, step))+[n]
        for i, j in zip(idx, idx[1:]):
            if not gap(ss[i], ss[j], e): block([q(HW-.35, 0)[i][:2], q(HW-.35, 0)[j][:2]], min(zd(ss[i]), zd(ss[j]))-.3, max(zd(ss[i]), zd(ss[j]))+1.2, False)
    for i in range(0, n, 2):      # 걸어 다니는 바닥
        a, b = ss[i], ss[min(n, i+2)]; p, u = at(a); q, v = at(b); r0 = np.array([sin(u), -cos(u)])*HW; r1 = np.array([sin(v), -cos(v)])*HW; e = np.array([cos(u), sin(u)])*.15; floor([p-r0-e, p+r0-e, q+r1+e, q-r1+e], zd(a), zd(b), p, q)
    # 다리 기둥. 차도와 철길을 피한다
    sp = []; yard = lambda x, y: x > -62 and x < 62 and y < 520
    s = 34.
    while s < 872:
        for o in (0, 4, -4, 7, -7, 10, -10):
            p, a = at(s+o)
            if road_gap(*p) > 1.5 and not track_near(p): sp.append((p, a, zd(s+o))); break
        s += 27
    for p, a, z in sp:
        zb = -5. if yard(*p) else terrain(*p)-.3; h = z-.95; part(g, 'Concrete', True).beam((*p, zb), (*p, h-1.1), 1.7, sides=16, caps=False); r = np.array([sin(a), -cos(a)]); K = part(g, 'Concrete'); t = np.array([cos(a), sin(a)])*.75; Q = [(-3.6, h), (3.6, h), (3.6, h-.45), (.95, h-1.5), (-.95, h-1.5), (-3.6, h-.45)]; V = [(*(p+r*d+t*e), z_) for e in (-1, 1) for d, z_ in Q]; K.add(V, [list(range(6))[::-1], list(range(6, 12))]+[[i, (i+1) % 6, (i+1) % 6+6, i+6] for i in range(6)]); block([p+(-.9, -.9), p+(.9, -.9), p+(.9, .9), p+(-.9, .9)], zb, h)
    # 땅에 닿는 두 끝의 옹벽
    for a, b in ((0, 62), (905, LEN)):
        for e in (-1, 1): W = np.arange(a, b+1, 6.); q = [at(s, e*(HW-.2))[0] for s in W]; f = [[i, i+1, i+1+len(W), i+len(W)] for i in range(len(W)-1)]; part(g, 'Wall').add([(*p, terrain(*p)-1) for p in q]+[(*p, zd(s)-.4) for p, s in zip(q, W)], f if e > 0 else [t[::-1] for t in f])
def track_near(p): return -64 < p[0] < 60 and any(abs(float(np.interp(p[1], *zip(*sorted((q[1], q[0]) for q in t))))-p[0]) < 2.6 for t in D['tracks'] if min(q[1] for q in t) <= p[1] <= max(q[1] for q in t))
TW = np.array([85.2, 229.3]); SG = float(S[np.argmin(np.hypot(*(LINE-[88.5, 219]).T))])      # 나선 계단의 가운데, 길에서 갈라지는 자리
def gap(a, b, e): return (e < 0 and a < SG+3.4 and b > SG-3.4) or (e < 0 and b > SW-4 and a < SW+4)
SW = float(S[np.argmin(np.hypot(*(LINE-BR[0]).T))])
def tower():
    """승강기 탑과 그것을 감는 나선 계단. 한 바퀴 반을 돌아 광장에 닿는다"""
    g = 'Seoullo'; p, a = at(SG, -HW+.3); z = zd(SG); c = TW; r0, r1 = 1.75, 3.9; a1 = math.atan2(*(p-c)[::-1]); turn = 2.6*pi; n = 54; a0 = a1-turn; P = lambda r, t: (c[0]+r*cos(t), c[1]+r*sin(t))
    for i in range(n):
        t0, t1 = a0+turn*i/n, a0+turn*(i+1)/n; h = z*(i+1)/n; V = [(*P(r, t), h_) for h_ in (h-.22, h) for r, t in ((r0, t0), (r1, t0), (r1, t1+.02), (r0, t1+.02))]; part(g, 'Wall').add(V, [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6]])
    k = part(g, 'Steel'); G = part(g, 'GlassClear'); q = [np.array((*P(r1-.05, a0+turn*i/n), z*(i+.5)/n)) for i in range(n+1)]; [(k.beam(u+(0, 0, 1.1), v+(0, 0, 1.1), .07, caps=False), k.beam(u, u+(0, 0, 1.1), .05, caps=False), G.add([u, v, v+(0, 0, 1.05), u+(0, 0, 1.05)], [[0, 1, 2, 3]])) for u, v in zip(q[:-6], q[1:-5])]; part(g, 'Paint').line([(*P(r1, a0+turn*i/n), z*(i+.5)/n-.25) for i in range(n+1)], .16, .42); [part(g, 'BlueLight').beam((*P(r1-.12, a0+turn*i/n), z*(i+.5)/n+.12), (*P(r1-.12, a0+turn*(i+1)/n), z*(i+1.5)/n+.12), .05, caps=False) for i in range(n)]
    part(g, 'Glass', True).lathe([(1.6, 0), (1.6, z+3.4)], 28, (*c, 0)); part(g, 'Paint', True).lathe([(1.6, z+3.4), (2.0, z+3.4), (2.0, z+3.7), (0, z+3.8)], 28, (*c, 0)); [k.beam((*P(1.62, t), 0), (*P(1.62, t), z+3.4), .07, caps=False) for t in np.arange(8)*pi/4]; block([P(1.75, t) for t in np.arange(12)*pi/6], -.5, z+3)
    for i in range(0, n, 3): t0, t1 = a0+turn*i/n, a0+turn*(i+3)/n; floor([P(r0-.1, t0), P(r1-.3, t0), P(r1-.3, t1), P(r0-.1, t1)], z*i/n+.05, z*(i+3)/n+.02, P(2.8, t0), P(2.8, t1)); i < n-6 and block([P(r1-.15, t0), P(r1-.15, t1)], z*i/n-.3, z*(i+3)/n+1., False)
    # 길과 잇는 다리
    u = (p-c)/np.linalg.norm(p-c); v = np.array([-u[1], u[0]]); Q = [c+u*3.0-v*1.7, p-v*1.7+u*.8, p+v*1.7+u*.8, c+u*3.0+v*1.7]; part(g, 'Wall').prism(Q, z-.4, z-.005); floor(Q, z); [(G.add([(*(c+u*4.2+v*e), z), (*(p+v*e), z), (*(p+v*e), z+1.1), (*(c+u*4.2+v*e), z+1.1)], [[0, 1, 2, 3], [3, 2, 1, 0]]), k.beam((*(c+u*4.2+v*e), z+1.1), (*(p+v*e), z+1.1), .06), block([c+u*4.2+v*e, p+v*e], z-.4, z+1.2, False)) for e in (-1.65, 1.65)]
def branch():
    g = 'Seoullo'; P = BR; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; L = s[-1]; z0 = zd(SW); Z_ = lambda q: z0*(1-min(1, max(0, (q-6)/(L-8))))+.05; w = 1.9; n = len(P); T = np.gradient(P, axis=0); T /= np.hypot(*T.T)[:, None]; N = np.column_stack([T[:, 1], -T[:, 0]]); V = [(*(p+q*d), Z_(a)+h) for p, q, a in zip(P, N, s) for d, h in ((-w, 0), (w, 0), (w, -.5), (-w, -.5), (-w, 0))]; part(g, 'Wall').add(V, [[i*5+j, (i+1)*5+j, (i+1)*5+j+1, i*5+j+1][::-1] for i in range(n-1) for j in range(4)])
    for e in (-1, 1):
        q = [np.array((*(p+m*(w-.08)*e), Z_(a))) for p, m, a in zip(P, N, s)]; I = [i for i in range(n-1) if s[i] > 4]; [(part(g, 'GlassClear').add([q[i], q[i+1], q[i+1]+(0, 0, 1.1), q[i]+(0, 0, 1.1)], [[0, 1, 2, 3]]), part(g, 'Steel').beam(q[i]+(0, 0, 1.12), q[i+1]+(0, 0, 1.12), .06, caps=False), part(g, 'Steel').beam(q[i], q[i]+(0, 0, 1.12), .05, caps=False), block([q[i][:2], q[i+1][:2]], q[i+1][2]-.3, q[i][2]+1.1, False)) for i in I]
    for i in range(0, n-1, 2): j = min(n-1, i+2); floor([P[i]-N[i]*w, P[i]+N[i]*w, P[j]+N[j]*w, P[j]-N[j]*w], Z_(s[i]), Z_(s[j]), P[i], P[j])
    for q in np.arange(14, L-14, 15.): i = int(np.argmin(abs(s-q))); road_gap(*P[i]) > .8 and part(g, 'Concrete', True).beam((*P[i], -.2), (*P[i], Z_(q)-.5), .8, sides=12, caps=False)
POTS, POLES, SITS = [], [], []
def pots():
    """화분 645개를 고리에 앉을 자리까지 갖춰 세 가지 크기로. 가운데 3m 남짓은 비워 걷게 한다"""
    g = 'Seoullo'; R = np.random.default_rng(17); s = 9.; side = 1
    def pot(p, r, h, ring_=False):
        m = p('Planter', True); m.lathe([(r*.90, 0), (r*.94, .10), (r, h), (r-.05, h+.03), (r-.13, h+.02), (r-.14, h-.10)], 28); p('Soil', True).lathe([(r-.13, h-.10), (r*.5, h-.02), (0, h)], 28); p('BlueLight').add([((r*.93+.05*k)*cos(t), (r*.93+.05*k)*sin(t), .05+.03*(1-k)) for k in (0, 1) for t in np.arange(28)*pi/14], [[i, (i+1) % 28, (i+1) % 28+28, i+28][::-1] for i in range(28)])
        ring_ and m.lathe([(r-.02, .40), (r+.42, .42), (r+.44, .36), (r+.40, .30), (r-.02, .28)][::-1], 28)
    A = {0: [], 1: [], 2: [], 3: []}; RR = (.85, 1.25, 1.75, 1.6); HH = (.62, .72, .80, .62); last = {-1: -9., 1: -9.}
    while s < LEN-8 and sum(map(len, A.values())) < 645:
        for side in (-1, 1):
            if len(POTS) >= 645: break
            k = int(R.choice(4, p=(.34, .36, .22, .08))); r = RR[k]
            if s-r < last[side]+.12+(R.random() < .10)*4: continue
            if any(abs(s-q) < r+(8.6 if side < 0 else 2.4) for q in (250., 560., 740.)): continue      # 둥근 가게 옆은 비운다
            if abs(s-SG) < r+3.6 and side < 0 or abs(s-SW) < r+5 and side < 0: continue
            d = side*(HW-.55-r-(.44 if k == 3 else 0)-R.random()*.15); p, a = at(s, d); z = zd(s); sl = (zd(s+2)-zd(s-2))/4; A[k].append(((*p, z-abs(sl)*r*.0-.03), R.random()*6, 1)); POTS.append([round(float(p[0]), 2), round(float(p[1]), 2), round(z+HH[k]-.03, 2), round(r-.14, 2)]); last[side] = s+r; e = r+.12+(.44 if k == 3 else 0); block([(p[0]+e*cos(t), p[1]+e*sin(t)) for t in np.arange(8)*pi/4], z-.3, z+.8)
            if k == 3 and len(SITS) < 90: q, _ = at(s, d-side*(r+.24)); SITS.append([round(float(q[0]), 2), round(float(q[1]), 2), round(z+.42, 2), round(a+(0 if side > 0 else pi)+pi/2, 3)])
        s += .55
    for k, v in A.items(): stamp(f'Pot{k}', lambda p, k=k: pot(p, RR[k], HH[k], k == 3), g, v)
    def pole(p):
        m = p('Paint', True); m.lathe([(.16, 0), (.15, 1), (.10, 7.2), (0, 7.25)], 12); [p('Steel').lathe([(.17, h), (.17, h+.05)], 12) for h in (.02, 1.2)]
        for i in range(5): z = 4.3+.62*i; a = i*2.4; c, d = cos(a), sin(a); o = np.array((c*.13, d*.13, z)); u, v = np.array((-d, c, 0)), np.array((0, 0, 1.)); q = np.array((c, d, 0)); m.add([o+q*k_+(u*cos(t)+v*sin(t))*.13 for k_ in (0, .12) for t in np.arange(12)*pi/6], [[j, (j+1) % 12, (j+1) % 12+12, j+12] for j in range(12)]+[list(range(12))[::-1]]); p('Lamp').add([o+q*.12+(u*cos(t)+v*sin(t))*.125 for t in np.arange(12)*pi/6], [list(range(12))])
    sp = []
    for i, s in enumerate(np.linspace(6, LEN-6, 111)): d = (HW-.32)*(-1 if i % 2 else 1); p, a = at(s, d); (abs(s-SG) < 4 or abs(s-SW) < 4.5) and d < 0 or (sp.append(((*p, zd(s)), a, 1)), POLES.append([round(float(p[0]), 2), round(float(p[1]), 2), round(zd(s), 2)]))
    stamp('Pole', pole, g, sp)
    for s, n in ((250., '꽃집'), (560., '찻집'), (740., '안내')):      # 작은 둥근 가게
        c, a = at(s, 1.0); z = zd(s); r = 1.6; part(g, 'Glass', True).lathe([(r, .1), (r, 2.7)], 28, (*c, z)); part(g, 'Paint', True).lathe([(r, 2.7), (r+.5, 2.72), (r+.5, 2.95), (0, 3.1)], 28, (*c, z)); part(g, 'Wall', True).lathe([(r+.05, 0), (r+.05, .15), (0, .16)], 28, (*c, z)); [part(g, 'Steel').beam((c[0]+r*cos(t), c[1]+r*sin(t), z+.1), (c[0]+r*cos(t), c[1]+r*sin(t), z+2.7), .05, caps=False) for t in np.arange(10)*pi/5]; block([(c[0]+(r+.1)*cos(t), c[1]+(r+.1)*sin(t)) for t in np.arange(10)*pi/5], z-.4, z+3)
        for e in (0, pi): F = Face(g, (c[0]-cos(a+e)+sin(a+e)*(r+.52), c[1]-sin(a+e)-cos(a+e)*(r+.52)), a+e); F.box('Navy', .1, 1.9, z+2.35, z+2.80, -.08, .02); F.text('Letter', n, 1, z+2.57, .32, .03)
def build():
    deck(); tower(); branch(); pots(); q = [[*map(lambda v: round(float(v), 2), at(s)[0]), round(zd(s), 2)] for s in np.arange(0, LEN+1, 8.)]
    return dict(deck=q, pots=POTS, poles=POLES, sits=SITS)


def line(deck, wall):
    """화분과 가게를 피해 걷는 길. 2m마다 좌우로 옮길 거리를 골라, 막힌 것에서 .55m 넘게 떨어지면서 덜 꺾이는 길을 찾는다"""
    def away(x, y, w): a, b, c, d = w[:4]; X, Y = c-a, d-b; l = X*X+Y*Y; t = max(0, min(1, ((x-a)*X+(y-b)*Y)/l)) if l else 0; return float(np.hypot(a+X*t-x, b+Y*t-y))
    Q = []
    for a, b in zip(deck, deck[1:]):
        l = float(np.hypot(b[0]-a[0], b[1]-a[1])) or 1; Q += [[a[k]+(b[k]-a[k])*t/4 for k in range(3)]+[(b[1]-a[1])/l, (a[0]-b[0])/l] for t in range(4)]
    K = [at(s, 1.0)[0] for s in (250., 560., 740.)]; O = [i*.25 for i in range(-18, 19)]; prev = {o: (9, 0, 0) for o in O}; H = []; score = lambda r: (min(r[0], .55), r[1])
    for x, y, z, nx, ny in Q:
        W = [w for w in wall if w[5] > z+.25 and w[4] < z+1.72 and away(x, y, w) < 9]; c = {o: min([away(x+nx*o, y+ny*o, w) for w in W]+[float(np.hypot(x+nx*o-k[0], y+ny*o-k[1]))-1.6 for k in K]+[3]) for o in O}
        prev = {o: max(((min(prev[p][0], c[o]), prev[p][1]-abs(o)*.02-abs(p-o)*.3+min(c[o], 1), p) for p in O if abs(p-o) <= 1), key=score) for o in O}; H.append(prev)
    o = max(O, key=lambda k: score(prev[k])); print('서울로에서 가장 좁은 곳', round(prev[o][0], 2)); L = []
    for q, h in zip(Q[::-1], H[::-1]): L.append([round(q[0]+q[3]*o, 2), round(q[1]+q[4]*o, 2), round(q[2], 2)]); o = h[o][2]
    return L[::-1]
