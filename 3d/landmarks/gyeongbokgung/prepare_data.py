"""담 밖 시가지 자료. OpenStreetMap 의 건물 윤곽과 길을 모델 좌표(m, x 동쪽, y 북쪽, 광화문 중심이 원점)로 옮겨 web/src/data/city.bin.gz 로 묶는다.
  python prepare_data.py osm.json
osm.json 은 Overpass API 에서 받는다. 물음: [out:json];(nwr[building](37.5700,126.9690,37.5855,126.9860);way[highway](37.5700,126.9690,37.5855,126.9860););out geom;
지도 자료 © OpenStreetMap 기여자(ODbL). 높이나 층수가 적히지 않은 건물의 높이와 한옥인지는 자리와 크기로 어림했다. 필요한 것: numpy"""
import json, sys, gzip, os
import numpy as np
from math import *
HERE = os.path.dirname(os.path.abspath(__file__)); D = [e for e in json.load(open(sys.argv[1]))['elements'] if 'tags' in e]
# ── 좌표: 광화문과 근정전의 중심을 맞춘다
O = np.array([126.9768176, 37.5759283]); KX, KY, K, R = 111320*cos(radians(O[1])), 110990., 1.00249, radians(3.00627)+.0071
def T(g): p = (np.array([(q['lon'], q['lat']) for q in g])-O)*[KX, KY]*K; return np.stack([p[:, 0]*cos(R)-p[:, 1]*sin(R), p[:, 0]*sin(R)+p[:, 1]*cos(R)], 1)
def ways(e): return [T(e['geometry'])] if e['type'] == 'way' else [T(m['geometry']) for m in e.get('members', []) if m.get('role') != 'inner' and 'geometry' in m]
def inside(P, x, y):
    c = False
    for (a, b), (d, e) in zip(P, np.roll(P, 1, 0)):
        if (b > y) != (e > y) and x < (d-a)*(y-b)/(e-b)+a: c = not c
    return c
src = open(HERE+'/palace.py').read(); g = {}
for n in ('OUTER', 'KERB'): exec(next(l for l in src.split('\n') if l.startswith(n+' = ')), g)
LAWN = np.array([(-222, -8)]+g['KERB']+[(222, 40), (222, 74)]+g['OUTER'][::-1][1:]+[(-222, 46)], float)
# ── 건물
def simplify(p, e):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b-a; L = hypot(*d); q = np.abs(d[0]*(p[:, 1]-a[1])-d[1]*(p[:, 0]-a[0]))/L if L > 1e-6 else np.hypot(*(p-a).T); i = int(q.argmax()); return np.vstack([simplify(p[:i+1], e)[:-1], simplify(p[i:], e)]) if q[i] > e else np.array([a, b])
def area(p): x, y = p.T; return .5*float(np.sum(x*np.roll(y, -1)-y*np.roll(x, -1)))
def obb(p):      # 넓이가 가장 작은 네모: 중심, 각도, 반너비 둘
    best = None
    for d in np.roll(p, -1, 0)-p:
        a = atan2(d[1], d[0]); c, s = cos(a), sin(a); q = p@np.array([[c, -s], [s, c]]); lo, hi = q.min(0), q.max(0); w = (hi-lo)/2; m = (hi+lo)/2
        if best is None or w[0]*w[1] < best[0]: best = (w[0]*w[1], m[0]*c-m[1]*s, m[0]*s+m[1]*c, a, w[0], w[1])
    _, x, y, a, w, h = best; return (x, y, a, w, h) if w >= h else (x, y, a+pi/2, h, w)
num = lambda s: float(''.join(c for c in str(s).split(';')[0] if c in '0123456789.') or 0)
rg = np.random.default_rng(4); B = []; H = []; allb = []
for e in D:
    t = e['tags']
    if 'building' not in t or t['building'] in ('roof', 'construction'): continue
    for w in ways(e):
        if len(w) < 4: continue
        p = w[:-1] if np.allclose(w[0], w[-1]) else w; c = p.mean(0)
        if not (-820 < c[0] < 930 and -680 < c[1] < 1180) or inside(LAWN, *c) or any(inside(LAWN, *q) for q in p): continue
        p = simplify(np.vstack([p, p[:1]]), .45)[:-1]; A = area(p)
        if A < 0: p = p[::-1]; A = -A
        if len(p) < 3 or A < 14: continue
        x, y = c; lv, ht = num(t.get('building:levels', 0)), num(t.get('height', 0)); south = y < -60; o = obb(p); fill = A/(4*o[3]*o[4])
        old = (x > 225 and y > 40) or (x < -300 and y > -40); hanok = t.get('building') in ('house', 'yes', 'detached', 'residential') and old and ht == 0 and lv <= 1 and A < 330 and rg.random() < (.80 if x > 0 and y > 120 else .42)      # 북촌과 서촌
        if ht == 0: ht = lv*3.5+1 if lv else (7+rg.random()*5+min(60, A*.022)*(.5+rg.random()) if south else 6+rg.random()*5+min(7, A*.008))
        allb.append(p)
        if hanok:
            z = 2.7+rg.random()*.7
            if fill > .80 and o[4] > 1.6: H.append((*o, z))
            else: B.append((p, z, 1))
        else: B.append((p, ht, 0))
print('건물', len(B), '한옥', len(H), '높은 것', sorted([round(h) for _, h, _ in B])[-12:])
# ── 길
W = dict(primary=3.3, primary_link=3.3, secondary=3.2, secondary_link=3.2, tertiary=3.2, tertiary_link=3.2, busway=3.3, residential=5.5, living_street=5., service=3.6, pedestrian=5.)
LANES = {}      # 차로 수가 적히지 않은 도막은 같은 이름의 길에서 가장 긴 값을 쓴다
for e in D:
    t = e['tags']
    if t.get('highway') in W and t.get('lanes') and t.get('name') and e['type'] == 'way': q = LANES.setdefault((t['name'], t['highway'], t.get('oneway') == 'yes'), {}); n = int(num(t['lanes'])); q[n] = q.get(n, 0)+len(e['geometry'])
road = []
for e in D:
    t = e['tags']; k = t.get('highway')
    if k not in W or t.get('area') == 'yes' or t.get('tunnel') or num(t.get('layer', 0)) < 0 and '-' in str(t.get('layer')) or '지하' in t.get('name', ''): continue
    for w in ways(e):
        if len(w) < 2 or any(inside(LAWN, *q) for q in w) or k == 'pedestrian' and all(abs(x) < 60 and y < -70 for x, y in w): continue      # 광장 안의 걷는 길은 광장 바닥에 든다
        one = t.get('oneway') == 'yes'; main = k.split('_')[0] in ('primary', 'secondary', 'tertiary') or k == 'busway'; n = int(num(t.get('lanes', 0))) or max((v, k) for k, v in LANES.get((t.get('name'), k, one), {0: 0}).items())[1] or (4 if k == 'primary' else 2 if main else 1)
        if not one and main: n = max(2, n)
        road.append(dict(p=w, w=(n*W[k]+.8 if main else W[k])/2, c=2 if k.startswith('primary') else 1 if main else 0, n=n, one=one, k=k, name=t.get('name')))
def dense(p, s):
    r = [p[0]]
    for a, b in zip(p, p[1:]): n = max(1, ceil(hypot(*(b-a))/s)); r += [a+(b-a)*i/n for i in range(1, n+1)]
    return np.array(r)
def smooth(p):      # 꺾인 곳을 둥글린다
    if len(p) < 3: return p
    r = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]): k = min(.4, 7/max(1e-3, hypot(*(b-a)))); j = min(.4, 7/max(1e-3, hypot(*(c-b)))); r += [b+(a-b)*k, (b*2+a*.0+b*(1-k)+a*k*.5+c*j*.5+b*(1-j))/(4-k*.5-j*.5) if 0 else b*.5+((b+(a-b)*k)+(b+(c-b)*j))*.25, b+(c-b)*j]
    return np.array(r+[p[-1]])
def side(p, o):      # 왼쪽으로 o 만큼 옮긴 선
    d = np.gradient(p, axis=0); d /= np.hypot(*d.T)[:, None]+1e-9; return p+np.stack([-d[:, 1], d[:, 0]], 1)*o
def dist(q, p):      # 점 q 에서 꺾은선 p 까지
    a, b = p[:-1], p[1:]; d = b-a; t = np.clip(np.sum((q-a)*d, 1)/(np.sum(d*d, 1)+1e-9), 0, 1); return float(np.min(np.hypot(*(a+d*t[:, None]-q).T)))
for r in road: r['q'] = dense(smooth(r['p']), 9 if r['c'] else 16)
big = [r for r in road if r['c']]
for r in big:      # 다른 큰길과 만나는 곳에서는 차선을 그리지 않는다
    r['m'] = [int(not any(o is not r and dist(q, o['p']) < o['w']*.9+.5 and min(hypot(*(q-o['p'][0])), hypot(*(q-o['p'][-1])))> 0 and abs(np.cross(r['q'][min(i+1, len(r['q'])-1)]-r['q'][max(i-1, 0)], (o['p'][-1]-o['p'][0])))/(hypot(*(r['q'][min(i+1, len(r['q'])-1)]-r['q'][max(i-1, 0)]))*hypot(*(o['p'][-1]-o['p'][0]))+1e-9) > .35 for o in big)) for i, q in enumerate(r['q'])]
# ── 자동차가 다니는 줄: 이어진 길을 곧게 이어 붙인다
left = [dict(p=(p if s > 0 else p[::-1]), n=(r['n'] if r['one'] else max(1, r['n']//2)), one=r['one'], c=r['c'], lw=W[r['k']]) for r in big for p in [r['p']] for s in ((1,) if r['one'] else (1, -1))]; paths = []
ang = lambda a, b: abs((atan2(b[1], b[0])-atan2(a[1], a[0])+pi) % (2*pi)-pi)
while left:
    c = left.pop(int(np.argmax([sum(np.hypot(*np.diff(l['p'], axis=0).T)) for l in left]))); p = c['p']; n = c['n']; one = c['one']; N = [n]*len(p)
    for end in (1, 0):
        while True:
            d = p[-1]-p[-2] if end else p[0]-p[1]; tip = p[-1] if end else p[0]; best = None
            for l in left:
                q = l['p']; e = q[0] if end else q[-1]
                if hypot(*(e-tip)) < .6 and l['c'] >= 1: a = ang(d, q[1]-q[0] if end else q[-2]-q[-1]); best = (a, l) if a < .75 and (best is None or a < best[0]) else best
            if not best: break
            l = best[1]; left = [x for x in left if x is not l]; k = [l['n']]*(len(l['p'])-1); N = N+k if end else k+N; p = np.vstack([p, l['p'][1:]]) if end else np.vstack([l['p'][:-1], p]); n = min(n, l['n'])
    if sum(np.hypot(*np.diff(p, axis=0).T)) > 220:
        q = dense(smooth(p), 7); a = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; b = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; b *= a[-1]/b[-1]      # 차로가 더 많은 도막에서는 노면의 차로에 맞게 옆으로 비킨다
        if one: o = np.array([(N[min(len(N)-1, int(np.searchsorted(a, v)))]-n)*c['lw']/2 for v in b]); o = np.convolve(np.pad(o, 2, 'edge'), np.ones(5)/5, 'valid'); q = side(q, -o[:, None])
        paths.append((q, n, one, c['lw']))
print('길', len(road), '차가 다니는 줄', [(len(p)*7, n, one) for p, n, one, _ in paths])
# ── 가로수: 큰길 양옆. 다른 길과 건물을 비킨다
trees = []
for r in big:
    q = dense(r['q'], 1.)
    for s in (1, -1):
        for x, y in side(q, s*(r['w']+1.7))[4::9]:
            if inside(LAWN, x, y) or -820 > x or x > 930: continue
            P = np.array([x, y])
            if any(dist(P, o['p']) < o['w']+1.2 for o in road if o is not r) or any(hypot(x-a, y-b) < 6 for a, b in trees) or any(abs(b[0][0]-x) < 60 and abs(b[0][1]-y) < 60 and inside(b, x, y) for b in allb): continue
            trees.append((x, y))
# ── 빈터: 건물과 길에서 멀리 떨어진 곳은 잔디와 나무로 둔다. 4m 칸
GX0, GY0, GN, GM = -816., -676., 436, 464; far_ = np.full((GM, GN), 99.); XX, YY = np.meshgrid(GX0+4*np.arange(GN)+2, GY0+4*np.arange(GM)+2)
def near(P, w, close):      # 선까지의 거리를 적는다
    Q = np.vstack([P, P[:1]]) if close else P
    for a, b in zip(Q, Q[1:]):
        x0, x1 = [int((v-GX0)/4) for v in (min(a[0], b[0])-w-40, max(a[0], b[0])+w+40)]; y0, y1 = [int((v-GY0)/4) for v in (min(a[1], b[1])-w-40, max(a[1], b[1])+w+40)]; s = np.s_[max(0, y0):max(0, y1+1), max(0, x0):max(0, x1+1)]; X, Y = XX[s], YY[s]
        if not X.size: continue
        d = b-a; t = np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1])/(d@d+1e-9), 0, 1); far_[s] = np.minimum(far_[s], np.hypot(a[0]+d[0]*t-X, a[1]+d[1]*t-Y)-w)
for p in allb: near(p, 0, True)
for r in road: near(r['p'], r['w'], False)
for p in allb:
    x0, y0 = p.min(0); x1, y1 = p.max(0)
    for j in range(max(0, int((y0-GY0)/4)), min(GM, int((y1-GY0)/4)+1)):
        for i in range(max(0, int((x0-GX0)/4)), min(GN, int((x1-GX0)/4)+1)):
            if inside(p, XX[j, i], YY[j, i]): far_[j, i] = 0
far_[(np.abs(XX) < 75) & (YY < -40)] = 0; green = (np.clip((far_-7)/9, 0, 1)*255).astype('u1'); rows_ = np.argwhere(far_ > 11)
for k in rg.permutation(len(rows_))[:len(rows_)//7]:
    x, y = XX[tuple(rows_[k])]+rg.random()*3, YY[tuple(rows_[k])]+rg.random()*3
    if not inside(LAWN, x, y) and not any(hypot(x-a, y-b) < 5 for a, b in trees[-400:]): trees.append((x, y))
plaza = next(w for e in D if e['id'] == 759569676 for w in ways(e)) if any(e['id'] == 759569676 for e in D) else np.zeros((0, 2)); plaza = simplify(plaza, .4)[:-1]
print('가로수', len(trees), '광장', len(plaza))
# ── 묶기 (shared/stage.js 의 readPack 이 읽는 꼴)
A = {}; dm = lambda p: (np.asarray(p)*10).round().astype('<i2').ravel()
A['bn'] = np.array([len(p) for p, _, _ in B], 'u1'); A['bv'] = np.concatenate([dm(p) for p, _, _ in B]); A['bh'] = np.array([h*10 for _, h, _ in B], '<u2'); A['bk'] = np.array([k for *_, k in B], 'u1')
A['ho'] = np.array(H, '<f4').ravel(); A['rn'] = np.array([len(r['q']) for r in road], '<u2'); A['rv'] = np.concatenate([dm(r['q']) for r in road]); A['ri'] = np.array([(r['w']*20, r['c'], r['n'], r['one']) for r in road]).round().astype('u1').ravel(); A['rm'] = np.array([v for r in road for v in r.get('m', [0]*len(r['q']))], 'u1')
A['pn'] = np.array([len(p) for p, *_ in paths], '<u2'); A['pv'] = np.concatenate([dm(p) for p, *_ in paths]); A['pi'] = np.array([(n, one, round(l*10)) for _, n, one, l in paths], 'u1').ravel(); A['tv'] = dm(trees); A['gm'] = green.ravel(); A['pz'] = dm(plaza)
head = {}; out = b''
for k, v in A.items(): out += b'\0'*(-len(out) % 4); head[k] = [dict(uint8='u1', uint16='u2', int16='i2', float32='f4')[str(v.dtype)], len(out), len(v)]; out += v.tobytes()
j = json.dumps(head).encode(); j += b' '*(-len(j) % 4); raw = len(j).to_bytes(4, 'little')+j+out; os.makedirs(HERE+'/web/src/data', exist_ok=True); f = HERE+'/web/src/data/city.bin.gz'
with open(f, 'wb') as h: h.write(gzip.compress(raw, 9, mtime=0))
print(os.path.getsize(f))
