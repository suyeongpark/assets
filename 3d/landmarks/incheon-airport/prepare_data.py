"""지도 원본을 이 모델이 쓰는 작은 파일(data.json)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python prepare_data.py <원본 폴더>
원본 폴더: aero.json(활주로, 유도로, 계류장, 터미널), bld.json(건물), road.json(큰길), svc.json(터미널 앞 도로), misc.json(주차장, 물, 풀밭) - Overpass API의 out body geom
해안선, 산의 높이, 인천대교의 노선과 송도의 건물은 이미 줄여 둔 ../incheon-bridge/data.json에서 옮긴다.
지도: © OpenStreetMap contributors, ODbL 1.0
표고: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
좌표: y는 활주로를 따라 북서쪽(방위 324.7도), x는 그 오른쪽(북동쪽) [m], 원점은 제2여객터미널의 대칭축 위"""
import json, math, os, sys, base64, zlib
import numpy as np
SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); J = lambda n: json.load(open(f'{SRC}/{n}.json'))['elements']
LAT, LON = 37.4688, 126.4348; KX, KY = 111320*math.cos(math.radians(37.46)), 110990; AX = 88.
en = lambda g: np.array([((p['lon']-LON)*KX, (p['lat']-LAT)*KY) for p in g if p])
A, B, R, V, M = map(J, ('aero', 'bld', 'road', 'svc', 'misc'))
d = en(next(e for e in A if e['id'] == 13528052)['geometry']); d = d[-1]-d[0]; YH = d/np.hypot(*d); YH = YH if YH[1] > 0 else -YH; XH = np.array([YH[1], -YH[0]])
rot = lambda p: np.stack([np.asarray(p, float)@XH+AX, np.asarray(p, float)@YH], -1); loc = lambda g: rot(en(g))
rings = lambda e: [loc(e['geometry'])] if 'geometry' in e else [loc(m['geometry']) for m in e.get('members', []) if m.get('geometry') and m.get('role') != 'inner']
def simp(p, eps):   # 더글러스-포이커
    p = np.asarray(p, float); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
r1 = lambda p: [round(float(v), 1) for q in p for v in q]; r0 = lambda p: [int(round(float(v))) for q in p for v in q]
area = lambda p: abs(np.sum(p[:, 0]*np.roll(p[:, 1], -1)-np.roll(p[:, 0], -1)*p[:, 1]))/2
kind = lambda e: e.get('tags', {}).get('aeroway')
out = dict(heading=round(math.degrees(math.atan2(*YH)) % 360, 3))
# ── 비행장. 유도로는 마디 번호를 살려 길찾기에 쓴다
out['runway'] = [dict(ref=e['tags']['ref'], p=r1(sorted([loc(e['geometry'])[0], loc(e['geometry'])[-1]], key=lambda q: q[1]))) for e in A if kind(e) == 'runway']
out['runway'].sort(key=lambda r: r['p'][0]); print([(r['ref'], r['p']) for r in out['runway']])
ids, node, ways = {}, [], []
for e in A:
    if kind(e) not in ('taxiway', 'runway') or 'geometry' not in e: continue
    g = loc(e['geometry']); w = []
    for i, p in zip(e['nodes'], g):
        if i not in ids: ids[i] = len(node); node.append(p)
        w.append(ids[i])
    ways.append([1 if kind(e) == 'runway' else 0]+w)
out['node'] = r1(node); out['way'] = ways; print('taxi nodes', len(node), 'ways', len(ways))
out['apron'] = [r0(simp(q, .8)) for e in A if kind(e) == 'apron' for q in rings(e) if len(q) > 3]
out['term'] = {n: [r1(simp(np.concatenate(join), .3)) for join in [rings(next(e for e in A if e['id'] == i))]] for n, i in (('T1', 3917466), ('CC', 6309696), ('T2', 9310847))}
# ── 건물: 바닥 모양과 높이. 터미널과 교통센터는 모델로 따로 만든다
SKIP = {3917466, 6309696, 9310847, 234428610, 669365550, 655461659, 655461660, 655461661, 655479839, 655479840, 19991341}
def num(t, k):
    try: return float(t.get(k, '0').split(';')[0].split()[0].replace('m', ''))
    except (ValueError, IndexError): return 0.
bl = []
for e in B:
    t = e.get('tags', {})
    if e['id'] in SKIP: continue
    for q in rings(e):
        if len(q) < 4 or area(q) < 90: continue
        h = num(t, 'height') or num(t, 'building:levels')*3.6; k = 1 if t['building'] in ('hangar',) or '정비고' in t.get('name', '') else 2 if '화물' in t.get('name', '') or t['building'] in ('industrial', 'warehouse', 'roof') else 0
        s = simp(q, .8); s = s[:-1] if np.allclose(s[0], s[-1]) else s
        if len(s) > 2: bl.append([k, round(h, 1)]+r0(s))
out['bld'] = bl; print('buildings', len(bl))
# ── 도로: 큰길 [차로 수, 일방통행, 높이 층, 점들]
KEEP = ('motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'tertiary'); rd = []
for e in R:
    t = e['tags']; g = simp(loc(e['geometry']), 1.2)
    if t['highway'] not in KEEP or t.get('tunnel') == 'yes': continue
    L = np.hypot(*np.diff(g, axis=0).T).sum()
    if L < 40: continue
    n = int(num(t, 'lanes') or (3 if t['highway'] in ('motorway', 'trunk') else 2)); one = t.get('oneway') == 'yes' or t['highway'] in ('motorway', 'motorway_link'); rd.append([KEEP.index(t['highway']), n if one else max(1, n//2), int(one), 1 if t.get('bridge') else 0]+r0(g))
out['road'] = rd; print('roads', len(rd), sum(len(r) for r in rd))
out['park'] = [r0(simp(q, 1.5)) for e in M if e.get('tags', {}).get('amenity') == 'parking' for q in rings(e) if len(q) > 3 and area(q) > 6000]
out['water'] = [r0(simp(q, 2)) for e in M if e.get('tags', {}).get('natural') == 'water' for q in rings(e) if len(q) > 3 and area(q) > 9000]
out['wood'] = [r0(simp(q, 4)) for e in M if e.get('tags', {}).get('natural') == 'wood' or e.get('tags', {}).get('landuse') == 'forest' for q in rings(e) if len(q) > 3 and area(q) > 9000]
# ── 바다와 산, 인천대교: 인천대교 모델의 자료를 이 좌표로 옮긴다. 활주로가 겹치게 맞춘다
D = json.load(open(HERE+'/../incheon-bridge/data.json')); a = math.radians(D['axis']); C, S = math.cos(a), math.sin(a); LA0, LO0 = 37.4136667, 126.5668; k0 = 111320*math.cos(math.radians(LA0))
def far(p, off=(0, 0)): p = np.asarray(p, float); E = p[..., 0]*C-p[..., 1]*S; N = p[..., 0]*S+p[..., 1]*C; lon, lat = LO0+E/k0, LA0+N/110990; return rot(np.stack([(lon-LON)*KX, (lat-LAT)*KY], -1))+off
mine = np.array([np.array(r['p']).reshape(2, 2).mean(0) for r in out['runway']]); his = np.array([far(np.array(r).reshape(2, 2)).mean(0) for r in D['runway']]); OFF = np.mean([mine[np.hypot(*(mine-h).T).argmin()]-h for h in his], 0); print('offset', OFF, 'resid', [round(float(np.hypot(*(mine-h-OFF).T).min()), 1) for h in his]); F = lambda p: far(p, OFF)
out['land'] = [r0(simp(F(p), 6)) for p in D['land']]
out['bridge'] = r0(F(np.array(D['route'])[::3])); out['pylon'] = r0(F(np.array([(-400, 0), (400, 0)]))); H = D['hill']; h = np.frombuffer(zlib.decompress(base64.b64decode(H['d'])), np.uint8).reshape(H['m'], H['n'])*float(H['k'])
def back(P):   # 이 좌표 -> 인천대교 좌표
    P = np.asarray(P, float)-OFF-(AX, 0); e = P[..., 0:1]*XH+P[..., 1:2]*YH; lon, lat = LON+e[..., 0]/KX, LAT+e[..., 1]/KY; E, N = (lon-LO0)*k0, (lat-LA0)*110990; return E*C+N*S, -E*S+N*C
GX, GY, GS, GN, GM = -15000, -17000, 150, 201, 181; X, Y = np.meshgrid(GX+np.arange(GN)*GS, GY+np.arange(GM)*GS); bx, by = back(np.stack([X, Y], -1)); u, v = (bx-H['x'])/H['s'], (by-H['y'])/H['s']; ok = (u > 0) & (u < H['n']-1.01) & (v > 0) & (v < H['m']-1.01); u, v = np.clip(u, 0, H['n']-1.02), np.clip(v, 0, H['m']-1.02); i, j = u.astype(int), v.astype(int); p, q = u-i, v-j
Z = ((h[j, i]*(1-p)+h[j, i+1]*p)*(1-q)+(h[j+1, i]*(1-p)+h[j+1, i+1]*p)*q)*ok; Z[(X > -2300) & (X < 3700) & (Y > -4300) & (Y < 3300)] = 0
out['hill'] = dict(x=GX, y=GY, s=GS, n=GN, m=GM, k=2, d=base64.b64encode(zlib.compress(np.clip(Z/2, 0, 255).astype(np.uint8).tobytes(), 9)).decode()); print('hill max', Z.max())
sb = []
for b in D['bld']:
    p = F(np.array(b[:2])); 
    if b[4] < 25 or (-2500 < p[0] < 7500 and -5200 < p[1] < 4200): continue
    a1 = b[5]+a-math.atan2(XH[1], XH[0]); sb.append([int(p[0]), int(p[1]), b[2], b[3], b[4], round(a1 % math.pi, 2)])
out['far'] = sb; print('far towers', len(sb))
json.dump(out, open(f'{HERE}/data.json', 'w'), separators=(',', ':')); print({k: len(json.dumps(v)) for k, v in out.items()}, os.path.getsize(f'{HERE}/data.json'))
