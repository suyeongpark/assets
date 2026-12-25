"""OpenStreetMap 원자료에서 필요한 선만 뽑아 data/osm.json으로 줄인다. 실행: python make_data.py <원자료.json>
원자료는 Overpass API(https://overpass-api.de)에서 받는다: (node(B);way(B););out body geom;  B = 37.225,131.845,37.255,131.885
(c) OpenStreetMap contributors, ODbL 1.0"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); LAT0, LON0, KX, KY = 37.2415, 131.8670, 88743., 110990.
el = json.load(open(sys.argv[1]))['elements']; out = dict(coast=[], cliff=[], grass=[], steps=[], walk=[], area={}, spot=[])
xy = lambda g: [[round((p['lon']-LON0)*KX, 1), round((p['lat']-LAT0)*KY, 1)] for p in g]
AREA = {853678584: 'pier', 710478783: 'helipad', 420019191: 'barracks', 853678588: 'light', 853678589: 'office', 853678592: 'deck', 456788680: 'house', 420019161: 'landing', 614056544: 'solar', 616947577: 'crater', 590892220: 'fan', 791749544: 'general', 791749545: 'elephant', 590894260: 'gate', 1417231684: 'whetstone', 1417231664: 'pierwall'}
for e in el:
    t = e.get('tags', {})
    if e['type'] == 'node':
        if 'ele' in t: out['spot'].append([t.get('name', ''), *xy([e])[0], float(t['ele'])])
        continue
    if e['type'] != 'way': continue
    g = xy(e['geometry']); k = t.get('natural'); h = t.get('highway')
    if e['id'] in AREA: out['area'][AREA[e['id']]] = g
    elif k == 'coastline': out['coast'].append([t.get('name', ''), g])
    elif k == 'cliff': out['cliff'].append(g)
    elif k == 'grassland': out['grass'].append(g)
    elif h == 'steps': out['steps'].append(g)
    elif h in ('footway', 'service'): out['walk'].append(g)
json.dump(out, open(HERE+'/data/osm.json', 'w'), ensure_ascii=False, separators=(',', ':')); print({k: len(v) for k, v in out.items()})
