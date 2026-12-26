"""광안리 둘레의 지도 자료(web/src/shore.json)를 만든다. 자료: © OpenStreetMap 기여자, ODbL 1.0
  python shore.py [받아 둔 자료의 폴더]   폴더에 bld.json, roads.json, misc.json이 없으면 Overpass에서 내려받는다. 파이썬 3 표준 라이브러리만 쓴다
좌표는 bridge.py와 같다: 다리 가운데가 원점, x는 다리 축(+x 해운대, -x 남천동), y는 광안리 쪽 [m]"""
import json, os, sys, urllib.parse, urllib.request, tempfile
from math import *
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'gwangalli-osm'); os.makedirs(D, exist_ok=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web/src/shore.json'); BOX = '35.136,129.100,35.170,129.142'
ASK = {'bld': f'way({BOX})["building"];relation({BOX})["building"];', 'roads': f'way({BOX})["highway"];', 'misc': ''.join(f'nwr({BOX})["{k}"];' for k in ('natural', 'leisure', 'tourism', 'man_made', 'barrier', 'landuse', 'amenity', 'place'))}
def load(n):
    f = f'{D}/{n}.json'
    if not os.path.exists(f):
        q = urllib.parse.urlencode({'data': f'[out:json][timeout:180];({ASK[n]});out tags geom;'}).encode()
        open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter', q, {'User-Agent': 'osm-extract/1.0'}), timeout=240).read())
    return json.load(open(f))['elements']
LA, LO, AZ = 35.1457726, 129.128367, atan2(282, 358); KX, KY, S, C = cos(radians(LA))*111319.5, 110946, sin(AZ), cos(AZ)      # 다리 가운데의 위도와 경도, 다리 축의 방위각
def loc(p): e, n = (p['lon']-LO)*KX, (p['lat']-LA)*KY; return (e*S+n*C, -e*C+n*S)
def rings(e): return [[loc(p) for p in e['geometry'] if p]] if e['type'] == 'way' and 'geometry' in e else [[loc(p) for p in m['geometry'] if p] for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]
def dp(p, e):      # 거의 곧은 곳의 점을 덜어 낸다
    if len(p) < 3: return p
    a, b = p[0], p[-1]; L = hypot(b[0]-a[0], b[1]-a[1]); d = [abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/L if L > 1e-6 else hypot(q[0]-a[0], q[1]-a[1]) for q in p[1:-1]]; k = max(range(len(d)), key=d.__getitem__)
    return dp(p[:k+2], e)[:-1]+dp(p[k+1:], e) if d[k] > e else [a, b]
def thin(g, e):    # 닫힌 고리
    g = g[:-1] if g[0] == g[-1] else g; k = max(range(len(g)), key=lambda i: hypot(g[i][0]-g[0][0], g[i][1]-g[0][1])); return dp(g[:k+1], e)[:-1]+dp(g[k:]+g[:1], e)[:-1]
def seg(p, L): return min((lambda ax, ay, dx, dy: (lambda t: hypot(p[0]-ax-dx*t, p[1]-ay-dy*t))(max(0, min(1, ((p[0]-ax)*dx+(p[1]-ay)*dy)/(dx*dx+dy*dy or 1)))))(a[0], a[1], b[0]-a[0], b[1]-a[1]) for a, b in zip(L, L[1:]))
def area(g): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(g, g[1:]+g[:1])))/2
def mid(g): return (sum(p[0] for p in g)/len(g), sum(p[1] for p in g)/len(g))
def near(x, y): return -1600 < x < 1000 and 480 < y < 1450 or 780 < x < 1330 and 150 < y < 500 and not (x > 1010 and y > 460)
r1 = lambda g: [round(v, 1) for p in g for v in p]
bld, roads, misc = load('bld'), load('roads'), load('misc')

# 해안선: 남천항에서 민락동까지 이어진 여섯 토막
coast = []; ways = {e['id']: rings(e)[0] for e in misc if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'coastline'}; p = next(g for g in ways.values() if hypot(g[0][0]+1843, g[0][1]-490) < 3)
while p: coast += p[1 if coast else 0:]; p = next((g for g in ways.values() if hypot(g[0][0]-coast[-1][0], g[0][1]-coast[-1][1]) < .5 and g[0] != g[-1] and len(coast) < 170), None)
coast = dp(coast, .8)
# 백사장: 물가(sea)와 뭍 쪽 가장자리(land)
bay = thin(next(rings(e)[0] for e in misc if e.get('tags', {}).get('natural') == 'beach' and e['tags'].get('name') == '광안리해수욕장'), .6); at = lambda q: min(range(len(bay)), key=lambda i: hypot(bay[i][0]-q[0], bay[i][1]-q[1]))
i, j = at((-682, 984)), at((498, 934)); a, b = (bay+bay)[i:(j if j > i else j+len(bay))+1], (bay+bay)[j:(i if i > j else i+len(bay))+1][::-1]; sea, land = (a, b) if sum(p[1] for p in a)/len(a) < sum(p[1] for p in b)/len(b) else (b, a)
# 도로: 같은 길의 토막을 잇는다. [이름, 한쪽 차로 수, 점들]
W = {e['id']: rings(e)[0] for e in roads}
def chain(*ids):
    g = list(W[ids[0]])
    if len(ids) > 1 and min(hypot(g[0][0]-q[0], g[0][1]-q[1]) for q in (W[ids[1]][0], W[ids[1]][-1])) < 1: g.reverse()
    for k in ids[1:]: h = W[k]; h = h if hypot(h[0][0]-g[-1][0], h[0][1]-g[-1][1]) < hypot(h[-1][0]-g[-1][0], h[-1][1]-g[-1][1]) else h[::-1]; g += h[1:]
    return dp(g, .5)
main = dict(namcheon=chain(801453631, 795710147, 801455980, 801455981, 801455982), beach=chain(165503746), millak=chain(165503748), corner=chain(780056733, 780056734, 784099273, 988489308, 77488337), park=chain(165503743, 37401538), hill=chain(37401540), gwangnam=chain(37399322, 794794067, 794794069, 794794070, 794794071), bada=chain(37401445), gwangan=chain(37403312, 794794068, 1421278572, 776897193), millakro=chain(795055167, 165503740), dong=chain(37401552, 795055140, 658921046), dong2=chain(795710146, 37399735, 703689754) if 703689754 in W else chain(795710146, 37399735), dong3=chain(702293607), suyeong=chain(77488343))
used = {37397002}; lanes = [dp(g, .6) for e in roads if e['tags']['highway'] == 'residential' and e['id'] not in used for g in [rings(e)[0]] if all(near(*p) or p[1] < 1470 for p in g) and any(near(*p) for p in g) and sum(hypot(q[0]-p[0], q[1]-p[1]) for p, q in zip(g, g[1:])) > 34]
# 건물: [층수에서 셈한 높이, 갈래(-1이면 화면에서 고른다), 높이 자료가 있는지, 점들]
B = []
for e in bld:
    t = e['tags']
    for g in rings(e):
        if len(g) < 4: continue
        g = thin(g, .35); c, s = mid(g), area(g)
        if not near(*c) or s < 16 or len(g) < 3: continue
        num = lambda k: float(t[k].split()[0].rstrip('m')) if t.get(k, '').split() and t[k].split()[0].rstrip('m').replace('.', '', 1).isdigit() else 0
        h, lv, u = num('height'), num('building:levels'), (e['id']*.6180339) % 1; front = min(seg(c, main[k]) for k in ('beach', 'millak', 'corner')) < 34; big = min(seg(c, main[k]) for k in ('gwangnam', 'bada', 'gwangan', 'millakro', 'suyeong')) < 30; known = 1 if h or lv else 0; apt = t['building'] == 'apartments' or (lv >= 11 and c[0] < -560) or (h > 60)
        if not h: h = lv*(2.85 if apt else 3.3)+1.2 if lv else 3.3*(round(4+5*u) if front and s > 90 else round(3+5*u*u) if big and s > 90 else 1 if s < 45 else round(2+2.4*u))+1.2
        B.append([round(h, 1), 4 if apt and h > 14 else 0 if h < 13.5 and s < 150 and not front and not big and u < .62 else 1 if h < 34 else -1, known, *r1(g)])
green = [r1(thin(g, .8)) for e in misc for g in rings(e) if len(g) > 3 and (e.get('tags', {}).get('leisure') in ('park', 'garden') or e.get('tags', {}).get('landuse') == 'grass') and near(*mid(g))]
lots = [r1(thin(g, .8)) for e in misc for g in rings(e) if len(g) > 3 and e.get('tags', {}).get('amenity') == 'parking' and near(*mid(g))]
trees = [round(v, 1) for e in misc if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree' for q in [loc(e)] if near(*q) for v in q]
R = dict(coast=r1(coast), sea=r1(dp(sea, .5)), land=r1(land), roads={k: r1(v) for k, v in main.items()}, lanes=[r1(g) for g in lanes], bld=B, green=green, lots=lots, trees=trees)
json.dump(R, open(OUT, 'w'), separators=(',', ':')); print({k: len(v) for k, v in R.items()}, 'known heights', sum(b[2] for b in B), os.path.getsize(OUT)//1024, 'KB')
