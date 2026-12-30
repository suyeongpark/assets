"""인천국제공항: 제2여객터미널을 가운데에 두고 제1여객터미널, 탑승동, 관제탑, 활주로 넷, 비행기를 만든다. 단위 m.
실행: python airport.py [저장할 폴더]   (블렌더 4.5의 파이썬 모듈 bpy)
  EXPORT=glb  .glb와 화면에서 쓰는 web/src/site.json만 쓴다   EXPORT=0  파일을 쓰지 않는다
좌표: 활주로를 따라 북서쪽이 +y, 북동쪽이 +x, 원점은 제2여객터미널의 가운데 선 위, 땅이 z=0"""
import bpy, json, os, sys, time, struct
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE); EXPORT = os.environ.get('EXPORT', '1')
import numpy as np
from math import pi, cos, sin, hypot, radians, atan2
bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import Part, A3, unit, mat, empty, MAT
import terminal as T, aircraft as A, hall as H
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
t0 = time.time(); SC = bpy.context.scene; DATA = json.load(open(HERE+'/data.json')); T.materials(); A.materials(); H.materials()
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
TERM, HALL, PLANES, GEAR, FIELD, AROUND = [col(n) for n in ('터미널', '출국장', '비행기', '지상 장비', '비행장', '둘레')]
def one(n, f, c, *a): p = Part(n); f(p, *a); return p.done(None, c)

# ── 터미널과 탑승교
shell, ceil_, glass = Part('T2Shell'), Part('T2Ceil'), Part('T2Glass'); T.t2_main(shell, ceil_, glass); [p.done(None, TERM) for p in (shell, ceil_, glass)]
one('T2Wings', T.t2_wings, TERM); deck = Part('T2Deck'); path = T.t2_deck(deck); deck.done(None, TERM); one('T2Front', T.t2_front, TERM); one('Towers', T.towers, TERM); one('T1', T.t1, TERM); one('Concourse', T.concourse, TERM)
STAND = T.stands(); BR = []; near, far, fix = Part('BridgesT2'), Part('BridgesFar'), Part('BridgesLive')
for s in STAND:
    if not s['w']: continue
    i = 0 if s['k'] == 'narrow' else 1
    if s['live']: k = len(BR); a, b = Part(f'BridgeTurn{k:02d}'), Part(f'BridgeSlide{k:02d}'); R, ang = T.bridge(fix, s, i, s['w'], a, b); BR.append(dict(s=s['n'], r=R, a=ang)); a.done(None, TERM); b.done(None, TERM)
    else: T.bridge(far if s['n'][0] in 'TC' else near, s, i, s['w'], lite=s['n'][0] in 'TC')
[p.done(None, TERM) for p in (near, far, fix)]
inst, solid = H.make(HALL); print('terminal', round(time.time()-t0, 1), flush=True)

# ── 비행기: 가까이에서 볼 것과 멀리 놓을 것
hi, lo = A.make(PLANES, True), A.make(PLANES, False, 'Far'); used = set()
def tree(o): return [o]+[k for c in o.children for k in tree(c)]
def put(root, x, y, a, name):
    """부품까지 이어진 비행기를 하나 더 놓는다. 모양은 함께 쓴다"""
    if name not in used and root.name not in used: used.add(root.name); r = root
    else:
        r = root.copy(); PLANES.objects.link(r)
        for c in root.children: k = c.copy(); PLANES.objects.link(k); k.parent = r
    r.location = (x, y, 0); r.rotation_euler = (0, 0, a); return r
for s in STAND: xm = A.SPEC[s['k']]['xm']; a = radians(s['a']); s['px'], s['py'] = round(s['x']-cos(a)*xm, 2), round(s['y']-sin(a)*xm, 2)
show = {'S0': 'narrow', 'S1': 'wide', 'S3': 'quad', 'K1': 'cargo'}
for s in STAND: put((hi if show.get(s['n']) == s['k'] else lo)[s['k']][0], s['px'], s['py'], radians(s['a']), s['n'])

# ── 지상 장비. 앞이 +x
def gse_mat(): [mat(*a) for a in [('GsWhite', (.78, .78, .76), .1, .42), ('GsYellow', (.80, .50, .02), .1, .45), ('GsBlue', (.04, .16, .40), .1, .4), ('GsRed', (.55, .05, .03), .1, .45), ('GsGrey', (.30, .31, .32), .2, .5), ('GsGlass', (.03, .045, .05), .1, .08), ('Tyre', (.02, .02, .021), 0, .85), ('Alu', (.66, .67, .68), .7, .35), ('Cone', (.85, .16, .02), 0, .6), ('TailLamp', (.8, .03, .02), 0, .4)]]
gse_mat()
def wheel(p, x, y, r, w=.3): p.tube('Tyre', (x, y-w/2, r), (x, y+w/2, r), r, 16); p.tube('Alu', (x, y-w/2-.01, r), (x, y+w/2+.01, r), r*.52, 10)
def tug(p):
    """토잉카: 앞바퀴를 들어 올려 미는 납작한 차"""
    P = [(-4.3, -1.95), (4.0, -1.95), (4.4, -1.4), (4.4, 1.4), (4.0, 1.95), (-4.3, 1.95), (-4.3, .75), (-1.4, .75), (-1.4, -.75), (-4.3, -.75)]; p.slab('GsYellow', P, .38, 1.35, top='GsGrey'); p.box('GsGrey', -1.35, 4.2, -1.8, 1.8, .22, .4); p.box('GsWhite', 1.6, 3.6, -1.75, -.15, 1.35, 1.5); p.box('GsGlass', 1.75, 3.45, -1.68, -.22, 1.5, 2.15); p.box('GsWhite', 1.65, 3.55, -1.73, -.17, 2.15, 2.25); [wheel(p, x, y, .52, .42) for x in (-2.7, 2.7) for y in (-1.65, 1.65)]; [p.box('LampWhite', 4.38, 4.42, y-.15, y+.15, .8, .95) for y in (-1.1, 1.1)]; [p.box('TailLamp', -4.33, -4.29, y-.12, y+.12, .8, .95) for y in (-1.4, 1.4)]; p.lathe('AcTrim', (2.6, -.95, 2.25), (0, 0, 1), [(0, .09), (.14, .08), (.18, .01)], 8); [p.box('Yellow', -1.3+i*1.1, -.9+i*1.1, 1.0, 1.75, 1.355, 1.36) for i in range(4)]
def cab(p, x, w, z0=.55, m='GsWhite', h=1.75): V = lambda y: [(x-1.0, y, z0), (x+1.0, y, z0), (x+1.0, y, z0+h*.45), (x+.62, y, z0+h), (x-1.0, y, z0+h)]; a, b = V(-w/2), V(w/2); p.add(m, a+b, [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5], [1, 6, 7, 2], [3, 8, 9, 4], [4, 9, 5, 0]]); p.add('GsGlass', [(x+1.005, -w/2+.08, z0+h*.47), (x+1.005, w/2-.08, z0+h*.47), (x+.63, w/2-.08, z0+h*.97), (x+.63, -w/2+.08, z0+h*.97)], [[0, 1, 2, 3]]); p.add(m, [a[2], b[2], b[3], a[3]], [[0, 1, 2, 3]]); [p.add('GsGlass', [(x-.55, y, z0+h*.5), (x+.78, y, z0+h*.5), (x+.50, y, z0+h*.92), (x-.55, y, z0+h*.92)], [[0, 1, 2, 3][::s]]) for y, s in ((-w/2-.01, 1), (w/2+.01, -1))]; [p.box('LampWhite', x+.99, x+1.03, y-.16, y+.16, z0+.22, z0+.4) for y in (-w/2+.3, w/2-.3)]
def fuel(p): cab(p, 4.0, 2.4); p.box('GsGrey', -5.0, 4.6, -1.1, 1.1, .55, .85); p.lathe('Alu', (2.6, 0, 2.05), (-1, 0, 0), [(0, .2), (.15, 1.0), (.4, 1.18), (6.2, 1.18), (6.45, 1.0), (6.6, .2)], 22); p.box('GsRed', -3.9, 2.5, -1.195, 1.195, 1.75, 2.0); p.box('GsWhite', -5.0, -4.05, -1.1, 1.1, .85, 2.3); p.box('GsYellow', -4.8, -2.6, -.9, .9, 3.28, 3.36); [p.beam('GsYellow', (x, y, 3.3), (x, y, 4.2), .06) for x in (-4.8, -2.6) for y in (-.9, .9)]; [p.beam('GsYellow', (-4.8, y, 4.2), (-2.6, y, 4.2), .06) for y in (-.9, .9)]; [wheel(p, x, y, .52) for x in (3.7, -2.3, -3.6) for y in (-1.05, 1.05)]
def cater(p): cab(p, 3.6, 2.4); p.box('GsGrey', -4.2, 4.0, -1.1, 1.1, .55, .82); p.box('GsWhite', -4.0, 2.3, -1.22, 1.22, 3.3, 5.6); p.box('GsBlue', -4.01, 2.31, -1.23, 1.23, 3.7, 4.1); p.box('GsGrey', 2.3, 4.6, -1.1, 1.1, 3.3, 3.42); [p.beam('Steel', (x, y, 3.42), (x, y, 4.4), .05) for x in (2.4, 3.5, 4.5) for y in (-1.05, 1.05)]; [p.beam('Steel', (2.4, y, 4.4), (4.5, y, 4.4), .05) for y in (-1.05, 1.05)]; [p.beam('GsGrey', (a, y, .85), (b, y, 3.3), .14) for y in (-.8, .8) for a, b in ((-3.4, 1.4), (1.4, -3.4))]; [wheel(p, x, y, .5) for x in (3.3, -2.8) for y in (-1.05, 1.05)]
def tractor(p): p.box('GsBlue', -1.5, 1.4, -.72, .72, .35, .95); p.box('GsBlue', .4, 1.5, -.66, .66, .95, 1.15); p.box('GsGrey', -1.0, .2, -.6, .6, .95, 1.1); p.box('Leather', -.9, -.75, -.55, .55, 1.1, 1.6); [p.beam('GsWhite', (x, y, .95), (x, y, 2.0), .06) for x in (-1.0, .45) for y in (-.64, .64)]; p.box('GsWhite', -1.2, .7, -.75, .75, 2.0, 2.07); [wheel(p, x, y, .36, .24) for x in (-.95, .95) for y in (-.62, .62)]; [p.box('LampWhite', 1.49, 1.52, y-.1, y+.1, .7, .84) for y in (-.45, .45)]
def bagcart(p):
    g = np.random.default_rng(4); p.box('GsGrey', -1.55, 1.55, -.78, .78, .45, .56); p.box('GsWhite', -1.6, 1.6, -.84, .84, 1.95, 2.02); [p.beam('Alu', (x, y, .5), (x, y, 1.97), .06) for x in (-1.5, 1.5) for y in (-.74, .74)]; [p.box('GsBlue', x-.02, x+.02, -.74, .74, .56, 1.9) for x in (-1.5, 1.5)]; p.beam('GsGrey', (1.55, 0, .45), (2.3, 0, .42), .08); [wheel(p, x, y, .24, .18) for x in (-1.0, 1.0) for y in (-.62, .62)]
    for i in range(6):
        for j in range(3): w = g.uniform(.24, .42); h = g.uniform(.24, .42); x = -1.18+i*.47; p.box(['Red', 'Case', 'Black', 'WoodDark', 'GsBlue', 'Moss'][g.integers(6)], x-.21, x+.21, -.62+(j % 2)*.62, -.05+(j % 2)*.62, .56+(j//2)*.44, .56+(j//2)*.44+h)
def loader(p): p.box('GsGrey', -4.0, 4.0, -1.5, 1.5, .5, .95); p.box('GsYellow', -4.0, 1.9, -1.55, 1.55, 2.75, 3.0); p.box('Alu', -3.9, 1.8, -1.3, 1.3, 3.0, 3.04); p.box('GsYellow', 2.1, 4.1, -1.55, 1.55, 3.05, 3.2); [p.beam('GsGrey', (a, y, .95), (b, y, 2.75), .16) for y in (-1.2, 1.2) for a, b in ((-3.5, 1.4), (1.4, -3.5))]; [p.beam('GsYellow', (x, y, .9), (x, y, 3.1), .16) for x in (2.3, 3.9) for y in (-1.3, 1.3)]; [p.beam('Yellow', (2.2, y, 4.2), (4.0, y, 4.2), .06) or p.beam('Yellow', (2.2, y, 3.2), (2.2, y, 4.2), .06) or p.beam('Yellow', (4.0, y, 3.2), (4.0, y, 4.2), .06) for y in (-1.5, 1.5)]; [wheel(p, x, y, .42) for x in (-2.9, 2.9) for y in (-1.3, 1.3)]; uld(p, -1.2, 3.04)
def uld(p, x=0., z=.1): V = [(x+a, *q) for a in (-.76, .76) for q in ((-1.0, z), (.55, z), (1.0, z+.5), (1.0, z+1.6), (-1.0, z+1.6))]; p.add('Alu', V, [[4, 3, 2, 1, 0], [5, 6, 7, 8, 9]]+[[i, (i+1) % 5, (i+1) % 5+5, i+5] for i in range(5)]); p.box('GsBlue', x+.76, x+.77, -.7, .7, z+.3, z+1.4)
def dolly(p): p.box('GsGrey', -1.7, 1.7, -1.2, 1.2, .38, .50); [wheel(p, a, y, .22, .2) for a in (-1.1, 1.1) for y in (-.9, .9)]; p.beam('GsGrey', (1.7, 0, .42), (2.6, 0, .4), .08); uld(p, 0, .52)
def cone(p): p.box('Black', -.2, .2, -.2, .2, 0, .04); p.lathe('Cone', (0, 0, .04), (0, 0, 1), [(0, .15), (.3, .10), (.3, .10), (.68, .03), (.69, .005)], 10); p.lathe('GsWhite', (0, 0, .34), (0, 0, 1), [(0, .098), (.14, .077)], 10)
def gpu(p): p.box('GsYellow', -1.3, 1.3, -.7, .7, .45, 1.5); p.box('GsGrey', -1.0, .2, -.71, .71, .7, 1.3); [wheel(p, x, y, .3, .2) for x in (-.8, .8) for y in (-.6, .6)]; p.beam('GsGrey', (1.3, 0, .5), (2.1, 0, .4), .07)
KIND = dict(Tug=tug, Fuel=fuel, Cater=cater, Tractor=tractor, BagCart=bagcart, Loader=loader, Dolly=dolly, Cone=cone, Gpu=gpu); proto = {k: Part('Gs'+k) for k in KIND}; [f(proto[k]) for k, f in KIND.items()]; proto = {k: p.done(None, GEAR) for k, p in proto.items()}; GSE = []
def around(s, i):
    """비행기 하나에 붙는 장비 [종류, x, y, 각]: 비행기에서 본 자리. 앞바퀴의 토잉카, 오른쪽의 짐과 급유"""
    p = A.SPEC[s['k']]; k = s['k']; L, xm, R = p['L'], p['xm'], p['D'][0]; q = []; nose = xm-p['nose']; big = k != 'narrow'
    if s['n'][0] in 'RQKLHG': return [['Cone', xm+1.5, 0, 0], ['Cone', -2, p['half']+1, 0], ['Cone', -2, -p['half']-1, 0]]+([['Tug', nose+13, 7, pi*.95]] if i % 3 == 0 else [])
    q += [['Tug', nose+2.75, 0, pi], ['Gpu', nose+2, -5.2 if big else -3.6, -.3], ['Cone', xm+1.4, -2.2, 0]]+[['Cone', *c, 0] for c in ((-4, -p['half']-1.2), (-4, p['half']+1.2), (xm-L*.33, -(p['eng'][-1][0]+3)))]
    fx, ax = xm-L*.235, xm-L*.70
    if big: q += [['Loader', fx, -(R+4.4), pi/2]]+[['Dolly', fx+6.0, -(R+9+j*3.6), pi/2] for j in range(3)]+[['Fuel', -1.5, -(p['eng'][0][0]+9.5), pi]]+([['Cater', xm-p['doors'][3]+0., -(R+5.0), pi/2]] if k != 'cargo' else [])
    else: q += [['Fuel', 1.5, -(p['eng'][0][0]+7.5), pi]]
    q += [['BagCart', ax-1.5, -(R+3.2+j*3.7), pi/2] for j in range(2 if big else 3)]+[['Tractor', ax-1.5, -(R+3.4+(2 if big else 3)*3.7), -pi/2]]; return q
for i, s in enumerate(STAND):
    c, n = cos(radians(s['a'])), sin(radians(s['a']))
    for k, x, y, a in around(s, i): GSE.append([k, round(s['px']+x*c-y*n, 2), round(s['py']+x*n+y*c, 2), round((a+radians(s['a']))%(2*pi), 3), i])
seen = set()
for k, x, y, a, i in GSE:
    o = proto[k] if k not in seen else proto[k].copy(); k in seen and GEAR.objects.link(o); seen.add(k); o.location = (x, y, 0); o.rotation_euler = (0, 0, a)

# ── 비행장과 둘레: 납작한 면. 화면에서는 같은 자료로 표시선까지 다시 그린다
[mat(*a) for a in [('Grass', (.16, .18, .085), 0, .95), ('RunwayAsphalt', (.085, .087, .09), 0, .9), ('TaxiAsphalt', (.13, .132, .135), 0, .9), ('ApronConcrete', (.42, .41, .385), 0, .9), ('PaintWhite', (.80, .80, .78), 0, .7), ('PaintYellow', (.80, .52, .03), 0, .7), ('SeaWater', (.05, .10, .11), .1, .12), ('RoadAsphalt', (.10, .102, .105), 0, .9), ('BlockWall', (.55, .54, .52), 0, .7), ('HangarWall', (.48, .52, .55), .2, .5)]]
def ribbon(p, m, P, w, z):
    P = np.asarray(P, float); T_ = np.gradient(P, axis=0) if len(P) > 1 else None
    if T_ is None: return
    n = np.hypot(*T_.T)[:, None]; n[n < 1e-6] = 1; T_ = T_/n; N = np.stack([-T_[:, 1], T_[:, 0]], 1)*w/2; p.grid(m, [[(*(q+e), z), (*(q-e), z)] for q, e in zip(P, N)], False, flip=True)
def field(p):
    XY = np.array(DATA['node']).reshape(-1, 2)
    for a in DATA['apron']: q = np.array(a).reshape(-1, 2); p.slab('ApronConcrete', [tuple(v) for v in q], 0, -.045, side=False, bottom=False)
    for w in DATA['way']:
        P = XY[w[1:]]
        if not w[0] and len(P) > 1: ribbon(p, 'TaxiAsphalt', P, 24, -.03); ribbon(p, 'PaintYellow', P, .5, -.005)
    for r in DATA['runway']:
        x0, y0, x1, y1 = r['p']; a, b = np.array((x0, y0)), np.array((x1, y1)); d = unit(b-a); n = np.array((-d[1], d[0])); ribbon(p, 'RunwayAsphalt', [a, b], 75, -.02); ribbon(p, 'RunwayAsphalt', [a, b], 60, -.012); [ribbon(p, 'PaintWhite', [a+n*s*29.2, b+n*s*29.2], .9, .0) for s in (1, -1)]; L = np.linalg.norm(b-a)
        for t in np.arange(170, L-190, 60): ribbon(p, 'PaintWhite', [a+d*t, a+d*(t+36)], .9, .0)
        for e, dr in ((a, d), (b, -d)): [ribbon(p, 'PaintWhite', [e+dr*6+n*k, e+dr*36+n*k], 1.8, .0) for k in np.arange(-26.1, 27, 3.6) if abs(k) > 1]; [ribbon(p, 'PaintWhite', [e+dr*400+n*k, e+dr*460+n*k], 9, .0) for k in (-13.5, 13.5)]
def land(p): [p.slab('Grass', [tuple(v) for v in np.array(a).reshape(-1, 2)], 0, -.12, side=False, bottom=False) for a in DATA['land']]; p.box('SeaWater', -16000, 16000, -17500, 14000, -6, -3)
def blocks(p):
    for k, h, *q in DATA['bld']: p.slab('HangarWall' if k == 1 else 'BlockWall', [tuple(v) for v in np.array(q).reshape(-1, 2)], 0, h, bottom=False)
def roads(p):
    for c, n, one_, br, *q in DATA['road']: ribbon(p, 'RoadAsphalt', np.array(q).reshape(-1, 2), 3.5*n*(1 if one_ else 2)+1.5, .02+.01*br)
one('AirField', field, FIELD); one('AirLand', land, AROUND); one('AirBlocks', blocks, AROUND); one('AirRoads', roads, AROUND); print('all', round(time.time()-t0, 1), flush=True)

# ── 화면에서 쓰는 자리
P, L, Z = path; hinge = {A.NAMES[k]: h for k, (r, h) in hi.items()}; spec = {k: dict(name=A.NAMES[k], xm=s['xm'], nose=s['nose'], L=s['L'], half=s['half'], h=s['zc']+s['D'][1]+s['fin'][0], zc=s['zc'], R=s['D'][0], mains=s['mains'], eng=s['eng'], wing=s['wing'], wheel=s['wheel']) for k, s in A.SPEC.items()}
site = dict(stand=[{k: s[k] for k in ('n', 'k', 'x', 'y', 'a', 'px', 'py', 'live')} for s in STAND], bridge=BR, gse=GSE, inst=inst, solid=solid, gate=H.GATES, isl=H.ISL, hinge=hinge, spec=spec, deck=[[round(float(v), 2) for v in (*p, z)] for p, z in zip(P, Z)], wing=T.WING, tip=T.TIP)
if EXPORT != '0':
    os.makedirs(HERE+'/web/src', exist_ok=True); json.dump(site, open(HERE+'/web/src/site.json', 'w'), separators=(',', ':'), ensure_ascii=False)
def pack(path):
    """glb 줄이기: 법선을 바이트로, 넓은 물체의 자리는 16비트 정수로(약 1.7cm 간격), 쓰지 않는 UV는 뺀다(KHR_mesh_quantization)"""
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20+n]); D = f[28+n:]; Vw, Ac = j['bufferViews'], j['accessors']; out = bytearray(); nv, na = [], []
    def rd(i): a = Ac[i]; v = Vw[a['bufferView']]; t = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(D, t, a['count']*k, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, k)
    def wr(b, target, acc):
        while len(out) % 4: out.append(0)
        nv.append(dict(buffer=0, byteOffset=len(out), byteLength=len(b), target=target, **({'byteStride': acc.pop('stride')} if 'stride' in acc else {}))); out.extend(b); na.append(dict(bufferView=len(nv)-1, **acc)); return len(na)-1
    done = {}; BIG = {'T2Wings', 'T1', 'Concourse', 'BridgesFar', 'BridgesT2', 'AirField', 'AirBlocks', 'AirRoads', 'T2Deck', 'T2Front'}; box = {}
    def tr(kind, i, bx=None):
        if (kind, i) in done: return done[kind, i]
        x = rd(i)
        if kind == 'POSITION' and bx: q = np.zeros((len(x), 4), '<i2'); q[:, :3] = np.round((x-bx[0])/bx[1]); done[kind, i] = wr(q.tobytes(), 34962, dict(componentType=5122, count=len(x), type='VEC3', stride=8, min=[int(v) for v in q[:, :3].min(0)], max=[int(v) for v in q[:, :3].max(0)])); return done[kind, i]
        if kind == 'NORMAL': q = np.zeros((len(x), 4), 'i1'); q[:, :3] = np.round(np.clip(x, -1, 1)*127); r = wr(q.tobytes(), 34962, dict(componentType=5120, normalized=True, count=len(x), type='VEC3', stride=4))
        elif kind == 'POSITION': r = wr(x.astype('<f4').tobytes(), 34962, dict(componentType=5126, count=len(x), type='VEC3', min=[float(v) for v in x.min(0)], max=[float(v) for v in x.max(0)]))
        elif kind == 'IDX': t = '<u2' if x.max() < 65535 else '<u4'; r = wr(x.astype(t).tobytes(), 34963, dict(componentType=5123 if t == '<u2' else 5125, count=len(x), type='SCALAR'))
        else: r = None if np.abs(x).max() < 1e-9 or np.ptp(x, 0).max() < 1e-9 and abs(x[0, 0]) < 1e-9 else wr(x.astype('<f4').tobytes(), 34962, dict(componentType=5126, count=len(x), type='VEC2'))
        done[kind, i] = r; return r
    for i, m in enumerate(j['meshes']):
        if m['name'] in BIG: a = [Ac[p['attributes']['POSITION']] for p in m['primitives']]; lo_, hi_ = np.min([q['min'] for q in a], 0), np.max([q['max'] for q in a], 0); box[i] = ((lo_+hi_)/2, float(np.max(hi_-lo_)/2/32766))
        for p in m['primitives']:
            at = {k: tr(k, i, box.get(j['meshes'].index(m))) for k, i in p['attributes'].items()}; p['attributes'] = {k: v for k, v in at.items() if v is not None}; p['indices'] = tr('IDX', p['indices'])
    for nd in j['nodes']:
        if nd.get('mesh') in box: c, k = box[nd['mesh']]; nd['translation'] = [float(v) for v in c]; nd['scale'] = [k]*3
    j['accessors'], j['bufferViews'], j['buffers'] = na, nv, [dict(byteLength=len(out))]; j['extensionsUsed'] = sorted(set(j.get('extensionsUsed', []))|{'KHR_mesh_quantization'}); j['extensionsRequired'] = sorted(set(j.get('extensionsRequired', []))|{'KHR_mesh_quantization'})
    t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' '*(-len(t) % 4); out += b'\0'*(-len(out) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28+len(t)+len(out))+struct.pack('<I4s', len(t), b'JSON')+t+struct.pack('<I4s', len(out), b'BIN\0')+bytes(out))
def size(f): print(os.path.basename(f), round(os.path.getsize(f)/1e6, 2), 'MB', round(time.time()-t0, 1), 's', flush=True)
if EXPORT != '0':
    bpy.ops.object.select_all(action='SELECT'); f = OUT+'/incheon_airport.glb'; outward.fix(); bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_apply=False, export_animations=False, export_skins=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False); size(f); pack(f); size(f)
if EXPORT == '1':
    [o.select_set(False) for o in SC.objects if o.name in AROUND.objects or 'Far' in o.name or o.data and 'Far' in o.data.name]      # usdz에는 둘레의 땅과 건물, 먼 곳의 비행기와 탑승교를 뺀다
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/incheon_airport.usdz', selected_objects_only=True, use_instancing=True, export_materials=True, export_uvmaps=False, export_animation=False); size(OUT+'/incheon_airport.usdz')
    w = SC.world = bpy.data.worlds.new('하늘'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .58, .78, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9; sun = bpy.data.objects.new('해', bpy.data.lights.new('해', 'SUN')); sun.data.energy = 3.4; sun.data.color = (1, .94, .84); sun.rotation_euler = (.85, .2, .9); SC.collection.objects.link(sun)
    cam = bpy.data.objects.new('카메라', bpy.data.cameras.new('카메라')); cam.data.clip_end = 30000; cam.data.lens = 30; SC.collection.objects.link(cam); SC.camera = cam; from mathutils import Vector; cam.location = (-520, 760, 330); cam.rotation_euler = (Vector((0, 60, 0))-cam.location).to_track_quat('-Z', 'Y').to_euler(); r = SC.render; r.resolution_x, r.resolution_y = 1600, 1000
    bpy.context.preferences.filepaths.save_version = 0; r.filepath = '//'+'_'*1000; r.filepath = '//'      # 내 컴퓨터의 경로를 파일에 남기지 않는다
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
    outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/incheon_airport.blend', compress=True); size(OUT+'/incheon_airport.blend')
print('done', flush=True)
