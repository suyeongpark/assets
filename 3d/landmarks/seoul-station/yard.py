"""철길 마당: 옹벽, 자갈, 선로, 승강장과 지붕, 전차선, 표지판. 선로와 승강장의 자리는 OpenStreetMap에서 뽑은 web/src/plan.json을 따른다"""
import json, os
from kit import *
D = json.load(open(os.path.dirname(os.path.abspath(__file__))+'/web/src/plan.json')); YARD = [tuple(p) for p in D['yard']]
RT, PT, BED, SOF = -4.6, -4.1, -4.98, 4.2     # 레일 위, 승강장 위, 자갈 바닥, 역 건물의 밑면
PLAT = [p for p in D['platforms'] if p['ref']]
def edge(p, y): e = np.array(p['e']); o = np.argsort(e[:, 0]); e = e[o]; return float(np.interp(y, e[:, 0], e[:, 1])), float(np.interp(y, e[:, 0], e[:, 2]))
name = {'14;13': '13·14', '11;12': '11·12', '10;9': '9·10', '8;7': '7·8', '6;5': '5·6', '4;3': '3·4', '2;1': '1·2', '1': '문산'}
def ground():
    g = 'Yard'; part(g, 'Ballast').add([(*p, BED-.12) for p in YARD], tris(YARD)); n = len(YARD); A = sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(YARD, YARD[1:]+YARD[:1])); Y = YARD if A > 0 else YARD[::-1]
    for p, q in zip(Y, Y[1:]+Y[:1]):
        F = Face.of(g, q, p); L = hypot(q[0]-p[0], q[1]-p[1]); ys = (p[1]+q[1])/2       # 안쪽을 보는 옹벽
        end = abs(p[1]-q[1]) < 1 and (ys > 500 or ys < -1000); F.sheet('Concrete', rect(0, L, BED-.2, 0)); F.box('Wall', 0, L, -.25, .12, -.35, .06)
        if end: F.box('Rubber', 1, L-1, BED-.1, -.7, 0, .02); F.box('Wall', 0, L, -.7, 1.0, -.4, .3); [F.box('Wall', a-.4, a+.4, BED, -.6, 0, .3) for a in np.linspace(.5, L-.5, max(2, round(L/12)))]; continue
        k = max(1, int(L/5.)); [F.box('Concrete', b-.18, b+.18, BED, -.25, 0, .10) for b in np.linspace(.2, L-.2, max(2, int(L/9)))]
        for i in range(k):
            a = L*i/k; b = L*(i+1)/k; m = F.P((a+b)/2, 0); x, y = m[0], m[1]
            if (x > 40 and -76 < y < 30) or (x < -50 and (-100 < y < 30 or 48 < y < 163)) or (x > 60 and 90 < y < 170): continue
            F.pt('Panel').beam(F.P(a, .1, -.15), F.P(a, 1.9, -.15), .07, caps=False); [F.pt('Panel').beam(F.P(a, z, -.15), F.P(b, z, -.15), .035, caps=False) for z in (.5, 1.2, 1.85)]
    def split(P, y0, y1): return P
    for t in D['tracks']:
        P = np.array(t, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        T = np.gradient(P, axis=0) if len(P) > 1 else None; T = T/np.hypot(*T.T)[:, None]; N = np.column_stack([T[:, 1], -T[:, 0]]); V, U = [], []
        for p, n, d in zip(P, N, s):
            for e in (-1, 1): V.append((*(p+n*1.5*e), BED+.02+.008*(int(P[0][0]*10) % 3))); U.append((.5+.5*e, d/2.4))
        part(g, 'Track').add(V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(P)-1)], uv=U)
        for e in (-.7475, .7475): R = part(g, 'Rail'); q = P+N*e; W = [(-.036, RT), (.036, RT), (.03, BED+.02), (-.03, BED+.02)]; V = [(*(a+n*w), z) for a, n in zip(q, N) for w, z in W]; R.add(V, [[4*i+j, 4*i+j+1, 4*i+j+5, 4*i+j+4][::1] for i in range(len(P)-1) for j in range(1)]+[[4*i+a, 4*i+b, 4*i+b+4, 4*i+a+4] for i in range(len(P)-1) for a, b in ((1, 2), (3, 0))])
    ends = {}
    for t in D['tracks']:
        for a, b in ((t[0], t[1]), (t[-1], t[-2])): ends.setdefault((round(a[0]), round(a[1])), []).append((a, b))
    sp = []
    for v in ends.values():      # 막다른 선로 끝의 차막이
        if len(v) == 1 and -1000 < v[0][0][1] < 510 and not any(math.dist(v[0][0], w[0][0]) < 6 for w in ends.values() if w is not v): a, b = v[0]; sp.append(((a[0], a[1], RT), math.atan2(b[1]-a[1], b[0]-a[0]), 1))
    def stop(p): k = p('Yellow'); r = p('Red'); [(k.beam((0, e*.75, -.05), (0, e*.75, 1.0), .14, .14), k.beam((-1.3, e*.75, -.05), (0, e*.75, .9), .10, .12)) for e in (-1, 1)]; r.span(-.05, .16, -1.25, 1.25, .75, 1.15); p('Letter').span(.16, .17, -.4, .4, .80, 1.10)
    stamp('Stop', stop, g, sp)
def platforms():
    g = 'Yard'; signs = []
    for p in PLAT:
        e = np.array(sorted(p['e'])); y0, y1 = e[0, 0], e[-1, 0]; ys = np.unique(np.r_[np.arange(y0, y1, 8.), y1]); L = np.array([edge(p, y) for y in ys]); V = [(x, y, PT) for (a, b), y in zip(L, ys) for x in (a, b)]; part(g, 'Plat').add(V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(ys)-1)])
        for k, s in ((0, 1), (1, -1)):      # 옆면, 흰 가장자리, 노란 점자 띠
            x = L[:, k]; q = lambda d, z: [(a+s*d, y, z) for a, y in zip(x, ys)]; f = [[i, i+1, i+1+len(ys), i+len(ys)] for i in range(len(ys)-1)]; f = f if k else [r[::-1] for r in f]; B = lambda m, a, b: part(g, m).add(a+b, [r[::-1] for r in f] if False else f)
            B('Concrete', q(.12, PT-.18), q(.12, BED-.1)) if k else part(g, 'Concrete').add(q(.12, PT-.18)+q(.12, BED-.1), f); part(g, 'Wall').add(q(0, PT)+q(0, PT-.18), f)
            r = [t if k else t for t in f]; h = [[i, i+len(ys), i+1+len(ys), i+1] for i in range(len(ys)-1)]; h = h if k == 0 else [t[::-1] for t in h]; part(g, 'White').add(q(.0, PT+.004)+q(.14, PT+.004), h); part(g, 'Tactile').add(q(.95, PT+.006)+q(1.25, PT+.006), h)
            BL = [(float(a+s*.35), float(y)) for a, y in zip(x[::4], ys[::4])]+[(float(x[-1]+s*.35), float(ys[-1]))]; block(BL, PT-.5, PT+.9, False) if False else None
        for y, a, b, s in ((y0, *L[0], -1), (y1, *L[-1], 1)): part(g, 'Plat').add([(a, y, PT), (b, y, PT), (b, y+s*5, RT-.1), (a, y+s*5, RT-.1)], [[0, 1, 2, 3][::-1] if s > 0 else [0, 1, 2, 3][::-1][::1]] if s < 0 else [[0, 1, 2, 3]])
        floor([(float(a), float(y)) for (a, b), y in list(zip(L, ys))[::3]+[(L[-1], ys[-1])]]+[(float(b), float(y)) for (a, b), y in ([(L[-1], ys[-1])]+list(zip(L, ys))[::-3])], PT)
    return signs
XC = [-44.2, -9.8, 33.0, 57.8]; SPR, BAY = 8.2, 12.2; YS = [-104.5-BAY*i for i in range(13)]
def shed():
    """큰 지붕: 승강장에 선 기둥 네 줄 위의 아치 세 칸. 한 칸(12.2m)을 되풀이해 놓는다"""
    g = 'Shed'; spans = [(XC[0]-15, XC[0], 1.2, False), *[(a, b, .105*(b-a)+.6, True) for a, b in zip(XC, XC[1:])], (XC[3], XC[3]+9.5, .8, False)]
    def zf(i, x): a, b, r, full = spans[i]; t = (x-a)/(b-a); return SPR+(r*sin(pi*t) if full else r*(sin(pi*.5*(1-t)) if i else sin(pi*.5*t)*0+.9*(1-t)*r))
    def bay(p):
        K, S, G, W = p('Paint'), p('Panel', True), p('GlassRoof'), p('White', True); h = BAY/2
        for i, (a, b, r, full) in enumerate(spans):
            n = max(3, round((b-a)/3.)); X = np.linspace(a, b, n+1); Z_ = [zf(i, x) for x in X]; sky = n//2 if full else -1
            for j in range(n):
                q = [(X[j], -h, Z_[j]+.5), (X[j+1], -h, Z_[j+1]+.5), (X[j+1], h, Z_[j+1]+.5), (X[j], h, Z_[j]+.5)]
                if full and (j == sky or j == sky-1+(n % 2)): G.add(q, [[0, 1, 2, 3], [3, 2, 1, 0]]); continue
                S.add(q, [[0, 1, 2, 3]]); W.add([(x, y, z-.08) for x, y, z in q], [[3, 2, 1, 0]])
            tp = [np.array((x, 0, z+.35)) for x, z in zip(X, Z_)]; dn = [np.array((x, 0, z+.35-(.5+1.1*(abs(2*j/n-1) if full else (j/n if i == 0 else 1-j/n))))) for j, (x, z) in enumerate(zip(X, Z_))]
            K.line(tp, .16, .18); K.line(dn, .15, .15, 6); [K.beam(u, v, .08, sides=5, caps=False) for u, v in zip(tp, dn)]; [K.beam(tp[j] if j % 2 else dn[j], dn[j+1] if j % 2 else tp[j+1], .08, sides=5, caps=False) for j in range(n)]
            [K.beam((x, -h, z+.33), (x, h, z+.33), .10, .14, caps=False) for x, z in zip(X, Z_)]
        for e in (0, -1): sp = spans[e]; x = sp[0] if e == 0 else sp[1]; z = zf(0 if e == 0 else len(spans)-1, x); p('Paint').span(x-.12, x+.12, -h, h, z+.2, z+.75)
        for i, x in enumerate(XC):      # 기둥: 네 관을 엮고 위에서 벌린다
            for a, b in ((-.42, -.42), (.42, -.42), (.42, .42), (-.42, .42)): K.beam((x+a, b, PT), (x+a, b, SPR-.6), .13, sides=6, caps=False)
            z = PT+1.; s = 1
            while z < SPR-2: [K.beam((x+a[0], a[1], z), (x+b[0], b[1], z+1.4), .06, sides=5, caps=False) for a, b in (((-.42*s, -.42), (.42*s, -.42)), ((.42*s, .42), (-.42*s, .42)), ((-.42, .42*s), (-.42, -.42*s)), ((.42, -.42*s), (.42, .42*s)))]; z += 1.4; s = -s
            p('Wall').box((x, 0, PT+.3), (1.2, 1.2, .6)); p('Panel').box((x, 0, SPR-.55), (1.15, 1.15, .14))
            for e in (-1, 1): [K.beam((x+e*.42, 0, 3.6), (x+e*5.4, 0, zf(min(len(spans)-1, i+(e > 0)), x+e*5.4)-.25), .17, sides=7, caps=False), K.beam((x, e*.42, 5.4), (x, e*5.6, SPR+.1), .12, sides=6, caps=False)]
            K.beam((x, -h, SPR-.2), (x, h, SPR-.2), .18, .3, caps=False); [p('Tube').span(x+a-.09, x+a+.09, y-.8, y+.8, SPR-1.32, SPR-1.24) for a in (-2.6, 2.6) for y in (-3, 3)]; [K.beam((x+a, y, SPR-1.24), (x+a, y, SPR+.1), .03, caps=False) for a in (-2.6, 2.6) for y in (-3, 3)]
    stamp('Bay', bay, g, [((0, y, 0), 0, 1) for y in YS]); [block([(x-.7, y-.7), (x+.7, y-.7), (x+.7, y+.7), (x-.7, y+.7)], PT-.5, 5) for y in YS for x in XC]
    # 승강장마다 따로 선 지붕
    def canopy(p):
        K, S, W = p('Paint'), p('Panel'), p('White'); h = 6.; w = .5; z = 0.
        S.add([(-w, -h, 4.6), (-w, h, 4.6), (0, h, 4.1), (0, -h, 4.1), (w, h, 4.6), (w, -h, 4.6)], [[1, 0, 3, 2], [2, 3, 5, 4]]); W.add([(-w, -h, 4.5), (-w, h, 4.5), (0, h, 4.), (0, -h, 4.), (w, h, 4.5), (w, -h, 4.5)], [[0, 1, 2, 3], [3, 2, 4, 5]]); [K.span(e*w-.012, e*w+.012, -h, h, 4.38, 4.72) for e in (-1, 1)]
        K.beam((0, 0, 0), (0, 0, 4.0), .036, .30, caps=False); [K.beam((0, y, 3.95), (e*w*.96, y, 4.42), .022, .16, caps=False) for e in (-1, 1) for y in (-4, 0, 4)]; K.beam((0, -h, 3.95), (0, h, 3.95), .025, .22, caps=False); [p('Tube').span(e*.25-.012, e*.25+.012, y-.8, y+.8, 4.02, 4.08) for e in (-1, 1) for y in (-3, 3)]
    sp = []
    for p in PLAT:
        e = np.array(sorted(p['e'])); y0, y1 = e[0, 0], e[-1, 0]
        for y in np.arange(-1000, 500, 12.):
            if y-6 < y0+4 or y+6 > y1-3 or (-268 < y < 172 and p['ref'] not in ('2;1', '1')) or (p['ref'] == '2;1' and y > -100): continue
            a, b = edge(p, y); a2, b2 = edge(p, y+6); sp.append((((a+b)/2, y, PT), 0, ((b-a)-.7, 1, 1))); x = (a+b)/2; block([(x-.35, y-.35), (x+.35, y-.35), (x+.35, y+.35), (x-.35, y+.35)], PT-.5, 0)
    stamp('Canopy', canopy, g, sp)
def under():
    """건물 밑의 승강장: 둥근 쇠기둥과 형광등, 보"""
    g = 'Under'
    def col(p): p('Panel', True).beam((0, 0, 0), (0, 0, SOF-PT), 1.0, sides=22, caps=False); p('PanelDark', True).lathe([(.55, 0), (.55, .25), (.50, .27)], 22); p('Paint', True).lathe([(.50, SOF-PT-.5), (.85, SOF-PT-.02)], 22)
    def tube(p): p('Paint').span(-.14, .14, -1.4, 1.4, .06, .16); p('Tube').span(-.10, .10, -1.35, 1.35, .0, .06)
    c, t = [], []
    for p in PLAT:
        if p['ref'] in ('2;1', '1'): continue
        e = np.array(sorted(p['e'])); y1 = min(160, e[-1, 0]-2)
        for y in np.arange(-88 if p['ref'] != '4;3' else -88, y1, 10.):
            if 28 < y < 48: continue
            a, b = edge(p, y); x = (a+b)/2; c.append(((x, y, PT), 0, 1)); block([(x+.6*cos(k), y+.6*sin(k)) for k in np.arange(6)*pi/3], PT-.5, 3); [t.append(((x+d, y+f, SOF-1.05), 0, 1)) for d in (-(b-a)*.28, (b-a)*.28) for f in (2.5, 7.5)]
    stamp('Pillar', col, g, c); stamp('Fluor', tube, g, t)
    for y in np.arange(-88, 160, 10.):
        if 26 < y < 49: continue
        part(g, 'Concrete').span(-59.5, 42.5 if y > 49 else 62., y-.4, y+.4, SOF-.85, SOF, skip='t')
    for y in np.arange(-33, 160, 20.): [part(g, 'Concrete').beam((x, y, BED), (x, y, SOF), .8, sides=8, caps=False) for x in (-60.6, 45.8 if y > 49 else 61.6) if not 26 < y < 49]
def wires():
    """전차선: 기둥과 가로보, 두 가닥의 줄"""
    g = 'Yard'; K = part(g, 'Steel'); yy = [y for y in np.arange(-990, -262, 46.)]+[212, 256, 300, 344, 392, 440, 488]; xs = lambda y: [float(np.interp(y, *zip(*sorted((p[1], p[0]) for p in t)))) for t in D['tracks'] if min(p[1] for p in t) <= y <= max(p[1] for p in t)]
    for y in yy:
        X = sorted(xs(y))
        if not X: continue
        a, b = X[0]-2.6, X[-1]+2.6; z = RT+7.6
        for x in (a, b):
            for d in (-.22, .22): K.beam((x+d, y, BED), (x+d, y, z+1.2), .09, caps=False)
            n = 8; [K.beam((x+(-.22 if i % 2 else .22), y, BED+(z+1.2-BED)*i/n), (x+(.22 if i % 2 else -.22), y, BED+(z+1.2-BED)*(i+1)/n), .05, caps=False) for i in range(n)]
        for h in (z, z+.8): K.beam((a, y, h), (b, y, h), .08, .10, caps=False)
        n = max(4, round((b-a)/1.6)); q = np.linspace(a, b, n+1); [K.beam((q[i], y, z if i % 2 else z+.8), (q[i+1], y, z+.8 if i % 2 else z), .05, caps=False) for i in range(n)]
        for x in X: K.beam((x+.9, y, z), (x+.9, y, RT+5.4), .06, caps=False); K.beam((x+.9, y, RT+5.5), (x-.2, y, RT+5.25), .035, caps=False); K.beam((x+.9, y, RT+6.5), (x, y, RT+6.4), .035, caps=False); part(g, 'Wall').beam((x+.9, y, RT+6.55), (x+.55, y, RT+6.5), .12, sides=6)
    W = part(g, 'Iron')
    for t in D['tracks']:
        P = np.array(t, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        if s[-1] < 60 or P[:, 0].min() > 95: continue
        n = max(1, round(s[-1]/23)); q = np.linspace(0, s[-1], n+1); Q = np.column_stack([np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1])]); W.line([(*p, RT+5.2) for p in Q], .022, .022); W.line([(*p, RT+(6.4 if i % 2 == 0 else 5.75)) for i, p in enumerate(Q)], .022, .022)
def signs():
    """승강장의 표지판, 의자, 자동판매기, 매점"""
    g = 'Yard'; stands = []
    def sign(y, p, w=3.4):
        a, b = edge(p, y); x = (a+b)/2; n = name[p['ref']]; z = PT+2.75; part(g, 'Navy').span(x-w/2, x+w/2, y-.12, y+.12, z, z+.85); [part(g, 'Steel').beam((x+e, y, z+.85), (x+e, y, z+2.0), .05, caps=False) for e in (-w/2+.3, w/2-.3)]
        for a0, o, s in ((0, (x-w/2, y-.12), 1), (pi, (x+w/2, y+.12), -1)): F = Face(g, o, a0); F.text('Letter', n, .85, z+.44, .50, .006); F.text('Letter', '타는 곳', 1.62, z+.53, .30, .006, 'l'); F.text('Letter', 'Tracks', 1.62, z+.20, .17, .006, 'l')
        for (xe, s) in ((a, -1), (b, 1)):      # 선로 쪽을 보는 행선 전광판
            q = xe-s*1.9; yy = y+3.4; part(g, 'Screen').span(q-1.15, q+1.15, yy-.10, yy+.10, z+.05, z+.80); [part(g, 'Steel').beam((q+e, yy, z+.8), (q+e, yy, z+2.), .04, caps=False) for e in (-.9, .9)]; r = n.split('·')[0 if (s > 0) == (p['ref'].split(';')[0] == n.split('·')[0]) else -1] if '·' in n else n; r = NUM(p, s); [BO.append(dict(k='plat', n=r, p=[round(q, 3), round(yy+f*.105, 3), round(z+.425, 3)], a=round(pi/2*f, 4), w=2.2, h=.68)) for f in (-1, 1)]
    def pic(y, p, x0): F = Face(g, (x0, y), 0)
    for p in PLAT:
        e = np.array(sorted(p['e']))
        for y in np.arange(-340, 330, 48.):
            if e[0, 0]+12 < y < e[-1, 0]-12 and not (-125 < y < -93) and not 24 < y < 50 and p['ref'] != '1': sign(y, p, 3.4)
    def bench(p): s = p('Seat'); f = p('Steel'); [s.span(-1.15+.58*i, -.63+.58*i, -.22, .22, .42, .46) or s.add([(-1.15+.58*i, .22, .46), (-.63+.58*i, .22, .46), (-.63+.58*i, .32, .86), (-1.15+.58*i, .32, .86)], [[0, 1, 2, 3], [3, 2, 1, 0]]) for i in range(4)]; f.span(-1.15, 1.15, -.04, .04, .34, .42); [f.beam((x, 0, 0), (x, 0, .36), .06) for x in (-.9, .9)]
    def vend(p): p('Red').span(-.6, .6, -.38, .38, .05, 1.85); p('PaneIn').span(-.52, .30, -.395, -.38, .75, 1.75); p('PanelDark').span(-.52, .52, -.40, -.38, .15, .42); [p('Tint').span(-.48+.13*i, -.40+.13*i, -.41, -.395, .85+.3*j, 1.02+.3*j, col=[(.6, .1, .08), (.85, .5, .1), (.1, .3, .6), (.15, .45, .2)][(i+j) % 4]) for i in range(6) for j in range(3)]
    def shop(p):
        p('Wood').span(-1.6, 1.6, -2.4, 2.4, 0, 1.0); p('White').span(-1.68, 1.68, -2.48, 2.48, 1.0, 1.05); [p('Steel').beam((a*1.5, b*2.3, 1.05), (a*1.5, b*2.3, 2.4), .08) for a in (-1, 1) for b in (-1, 1)]; p('Navy').span(-1.75, 1.75, -2.55, 2.55, 2.4, 2.95); p('PaneIn').span(-1.4, 1.4, -2.2, 2.2, 2.34, 2.4); r = np.random.default_rng(3); [p('Tint').box((a, b, 1.05+h/2), (.2, .24, h), col=[(.72, .42, .16), (.85, .80, .70), (.62, .12, .08), (.25, .45, .25), (.12, .3, .6)][int(r.integers(5))]) for b in np.arange(-2.1, 2.2, .3) for a in (-1.35, 1.35) for h in [.15+.35*r.random()]]
        for a, o in ((pi/2, (1.76, -2.55)), (-pi/2, (-1.76, 2.55))): V, F = glyphs('매점'); k = .42/.72; u = np.array([cos(a), sin(a)]); w = V[:, 0].max()/2; p('Letter').add([(o[0]+u[0]*(2.55+(x-w)*k), o[1]+u[1]*(2.55+(x-w)*k), 2.68+(y-.36)*k) for x, y in V], F)
    B, Vn, Sh = [], [], []
    for p in PLAT:
        if p['ref'] == '1': continue
        e = np.array(sorted(p['e']))
        for y in np.arange(-330, 150, 24.4):
            if not e[0, 0]+10 < y < e[-1, 0]-10 or -125 < y < -92: continue
            a, b = edge(p, y); x = (a+b)/2; B += [((x, y-2.2, PT), 0, 1), ((x, y-3.0, PT), pi, 1)]; block([(x-1.3, y-1.8), (x+1.3, y-1.8), (x+1.3, y-3.4), (x-1.3, y-3.4)], PT-.5, PT+.9); SE.append([round(x, 2), round(y-2.3, 2)])
        for y in (-150.6, 60.): a, b = edge(p, y); x = (a+b)/2; (e[0, 0]+10 < y < e[-1, 0]-10 and b-a > 8) and (Sh.append(((x, y-3, PT), 0, 1)), block([(x-1.8, y-5.6), (x+1.8, y-5.6), (x+1.8, y-.4), (x-1.8, y-.4)], PT-.5, 0))
        for y in (-176., 88.): a, b = edge(p, y); x = (a+b)/2; e[0, 0]+10 < y < e[-1, 0]-10 and (Vn.append(((x-.65, y, PT), 0, 1)), Vn.append(((x+.65, y, PT), 0, 1)), block([(x-1.3, y-.5), (x+1.3, y-.5), (x+1.3, y+.5), (x-1.3, y+.5)], PT-.5, 0))
    B = [q for q in B if not any(abs(q[0][0]-s[0][0]) < 2 and abs(q[0][1]-s[0][1]) < 4.2 for s in Sh+Vn)]; stamp('PlatBench', bench, g, B); stamp('Vend', vend, g, Vn); stamp('Shop', shop, g, Sh)
BO, SE = [], []
def NUM(p, s):
    """승강장 p의 왼쪽(-1)이나 오른쪽(1) 선로 번호. 번호는 동쪽에서 서쪽으로 커진다"""
    n = sorted(int(k) for k in p['ref'].split(';')); return str(n[-1] if s < 0 else n[0])
def build():
    ground(); platforms(); shed(); under(); wires(); signs(); return dict(plat=BO, rest=SE)
