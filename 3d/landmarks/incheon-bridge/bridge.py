"""인천대교 모델. 단위 m, 평균해수면이 z=0. x축이 사장교 축(+x 송도, -x 영종도), +y가 인천항 쪽, -y가 먼바다 쪽. 원점은 두 주탑의 한가운데.
  python bridge.py [출력 폴더]   -> incheon_bridge.blend / .glb / .usdz, web/src/geo.json
노선, 해안선, 땅은 make_data.py가 만든 data.json(OpenStreetMap)을 읽는다. 치수의 근거와 추정한 값은 README 참고."""
import bpy, bmesh, sys, os, time, json, numpy as np
from math import pi, cos, sin, atan2, hypot, sqrt
from mathutils import Vector, Matrix
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE); DATA = json.load(open(HERE+'/data.json'))
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
BRIDGE, AROUND = col('Bridge'), col('Surroundings'); MAT = {}
def mat(n, c, metal=0., rough=.6):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; MAT[n] = m
for a in [('Pylon', (.60, .575, .51), 0, .8), ('Pier', (.57, .55, .50), 0, .82), ('Girder', (.55, .54, .50), 0, .8), ('Steel', (.070, .170, .360), .1, .5), ('Asphalt', (.062, .063, .066), 0, .9), ('Marking', (.80, .80, .77), 0, .6), ('Yellow', (.80, .42, .04), 0, .6),
          ('Barrier', (.52, .51, .48), 0, .85), ('Rail', (.52, .56, .58), .4, .45), ('Cable', (.84, .84, .80), 0, .4), ('White', (.86, .86, .83), 0, .5), ('Pole', (.13, .14, .15), .4, .5), ('Lamp', (1, .95, .85), 0, .5), ('Beacon', (.9, .08, .04), 0, .4),
          ('Dark', (.045, .047, .05), .2, .6), ('Sign', (.02, .20, .10), 0, .5), ('Dolphin', (.50, .49, .44), 0, .9), ('Fender', (.36, .36, .33), 0, .9), ('Sheet', (.10, .075, .055), .3, .85)]: mat(*a)

class Part:
    """이름이 같은 부재를 재질별로 모아 메시 하나로 만든다. (광안대교 모델의 것을 줄였다)"""
    def __init__(s, name): s.n, s.v, s.f, s.mi, s.sm, s.mats, s.k = name, [], [], [], [], [], 0
    def add(s, m, v, f, smooth=False):
        if m not in s.mats: s.mats.append(m)
        k = s.k; s.v.append(np.asarray(v, float).reshape(-1, 3)); s.k += len(s.v[-1]); s.f += [[i+k for i in q] for q in f]; s.mi += [s.mats.index(m)]*len(f); s.sm += [smooth]*len(f); return s
    BOX = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    def box(s, m, x0, x1, y0, y1, z0, z1): return s.add(m, [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], s.BOX)
    def beam(s, m, p, q, w, h=None, sides=4, w2=None):
        """p에서 q까지 막대. w는 수평 폭(지름), h는 직각 방향 높이, w2는 끝 지름. sides>4 이면 원기둥."""
        p, q = np.array(p, float), np.array(q, float); d = q-p; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .98 else (1, 0, 0)); u /= np.linalg.norm(u); t = np.cross(u, d); h = h or w; k = (w2 or w)/w
        ring = [u*a*w/2+t*b*h/2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] if sides == 4 else [(u*cos(a)*w+t*sin(a)*h)/2 for a in np.arange(sides)/sides*2*pi]; n = len(ring); V = [p+r for r in ring]+[q+r*k for r in ring]
        s.add(m, V, [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)], sides > 5); return s.add(m, V, [list(range(n))[::-1], list(range(n, 2*n))])
    def tube(s, m, pts, r, n=8):
        pts = [np.array(p, float) for p in pts]; V = []
        for i, p in enumerate(pts): d = pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .98 else (1, 0, 0)); u /= np.linalg.norm(u); t = np.cross(u, d); V += [p+(u*cos(a)+t*sin(a))*r for a in np.arange(n)/n*2*pi]
        return s.add(m, V, [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(len(pts)-1) for j in range(n)], True)
    def loft(s, m, rings, caps=True, smooth=False):
        n = len(rings[0]); V = [p for r in rings for p in r]; F = [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(len(rings)-1) for j in range(n)]; s.add(m, V, F, smooth)
        return s.add(m, [*rings[0], *rings[-1]], [list(range(n))[::-1], list(range(n, 2*n))]) if caps else s
    def lathe(s, m, prof, n=40, smooth=True): return s.loft(m, [[(r*cos(a), r*sin(a), z) for a in np.arange(n)/n*2*pi] for r, z in prof], True, smooth)
    def mesh(s):
        m = bpy.data.meshes.new(s.n); m.from_pydata(np.concatenate(s.v).tolist(), [], s.f)
        for n in s.mats: m.materials.append(MAT[n])
        m.polygons.foreach_set('material_index', s.mi); m.polygons.foreach_set('use_smooth', s.sm); b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free(); m.update(); return m
def place(name, mesh, loc=(0, 0, 0), rz=0., ry=0., scale=(1, 1, 1), c=BRIDGE):
    o = bpy.data.objects.new(name, mesh); o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((*scale, 1)); c.objects.link(o); return o
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))

# ── 치수 ─────────────────────────────────────────────────────────────
XP, X1, X2 = 400., 660., 740.                               # 주탑, 보조 교각, 사장교 끝: 80+260+800+260+80 = 1,480m
APP = [740+v for v in (0, 82, 227, 372, 517, 662, 807, 889)] # 접속교 교각: 7경간 889m, 가운데 경간 145m
SPAN, HW, BOX_H = 50., 16.7, 3.0                            # 고가교 경간, 강상판 반폭(33.4m), 거더 높이
TOP, CAP = 238.5, 8.0                                       # 주탑 꼭대기와 기초 윗면(평균해수면 기준). 238.5-230.5
R = np.array(DATA['route'], float); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(R, axis=0).T))]); L -= np.interp(0, R[:, 0], L)
NW, NE = int((-L[0]-60-APP[-1])//SPAN), int((L[-1]-20-APP[-1])//SPAN); SW, SE = -(APP[-1]+NW*SPAN), APP[-1]+NE*SPAN; LAND, EXT = 6.5, 700.
def zroad(s):                                               # 노면 높이. 가운데 바닥면 해발 80m, 항로표지등 높이(OSM)에 맞춘 종단 곡선
    d = abs(s); z = 83.3-3.05e-5*min(d, 500)**2-.0305*max(0, d-500); z0 = 19.; z = z0+(z-z0 if z-z0 > 9 else (lambda t: 9*t*t if t > 0 else 0)(max(0, .5*(1+(z-z0)/9))) if z-z0 > -9 else 0)
    end = -SW if s < 0 else SE; return LAND+.7+(z-LAND-.7)*(1-ss(end-620, end-10, d))
def at(s):
    """축을 따라 원점에서 s인 지점: (x, y, 노면 높이, 진행각). 양 끝 바깥은 곧게 늘인다"""
    f = lambda e: np.array([np.interp(e, L, R[:, 0]), np.interp(e, L, R[:, 1])])
    e = min(max(s, L[0]), L[-1]); a = f(e); q = f(min(e+15, L[-1]))-f(max(e-15, L[0])); q /= np.hypot(*q); a = a+q*(s-e); return a[0], a[1], zroad(s), atan2(q[1], q[0])
def pt(s, v, w): x, y, z, h = at(s); return (x-sin(h)*v, y+cos(h)*v, z+w)
def sweep(part, m, S, sec, smooth=False):
    """단면 sec(s) = [(옆, 노면에서의 높이)]을 노선을 따라 민다"""
    f = sec if callable(sec) else (lambda s: sec); rings = []
    for s in S: x, y, z, h = at(s); rings.append([(x-sin(h)*v, y+cos(h)*v, z+w) for v, w in f(s)])
    part.loft(m, rings, True, smooth)
rect = lambda y0, y1, z0, z1: [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
def steps(a, b, d): return np.linspace(a, b, max(2, int(round(abs(b-a)/d))+1))
def chunks(a, b, n): e = np.linspace(a, b, n+1); return zip(e[:-1], e[1:])

# ── 상부 구조 ────────────────────────────────────────────────────────
def steel_deck():
    """사장교의 유선형 강상자형 거더: 폭 33.4m, 높이 3m"""
    s = Part('SteelDeck'); S = steps(-X2, X2, 20)
    sweep(s, 'Steel', S, [(-HW, -.55), (-HW+.5, -.10), (HW-.5, -.10), (HW, -.55), (HW, -1.0), (9.6, -BOX_H), (-9.6, -BOX_H), (-HW, -1.0)])
    for q in (-1, 1): sweep(s, 'Asphalt', S, rect(*sorted((q*.75, q*15.15)), -.10, 0)); sweep(s, 'Rail', S, rect(q*8.6-.12, q*8.6+.12, -BOX_H-.32, -BOX_H-.02))   # 포장, 점검차 레일
    return s
def deck_detail():
    """사장교 바닥판 20m: 케이블 정착부, 가로 이음, 바깥 난간, 가운데 분리대"""
    s = Part('DeckDetail')
    for x in (5, 15):
        s.box('Steel', x-.06, x+.06, -9.5, 9.5, -BOX_H-.05, -BOX_H+.02)
        for q in (-1, 1): s.loft('Steel', [[(x-d, q*(HW+.02), -.55), (x+d, q*(HW+.02), -.55), (x+d, q*(HW+.02), -1.05), (x-d, q*(HW+.02), -1.05)] for d in (.05,)]+[[(x-.05, q*9.62, -BOX_H+.0), (x+.05, q*9.62, -BOX_H+.0), (x+.05, q*9.6, -BOX_H-.05), (x-.05, q*9.6, -BOX_H-.05)]], False)
    for q in (-1, 1):
        s.box('Rail', 0, 20, *sorted((q*15.2, q*15.5)), -.1, .22); [s.box('Rail', 0, 20, q*15.35-.06, q*15.35+.06, z-.07, z+.07) for z in (.55, .90, 1.25, 1.5)]
        for i in range(10): s.box('Rail', i*2+.95, i*2+1.05, *sorted((q*15.42, q*15.58)), 0, 1.55)
        for z in (.45, .85): s.box('Rail', 0, 20, q*.62-.05, q*.62+.05, z-.13, z+.13)                                       # 분리대: 가드레일 두 줄과 가운데 판
        for i in range(10): s.box('Rail', i*2+.95, i*2+1.05, *sorted((q*.42, q*.56)), 0, 1.0)
    s.box('Steel', 0, 20, -.75, .75, -.1, .12); s.box('Rail', 0, 20, -.05, .05, .12, 1.45); [s.box('Rail', i*2+.9, i*2+1.1, -.10, .10, .12, 1.5) for i in range(10)]
    return s
def depth(s):                                               # 접속교 거더 높이: 교각 위 8m, 경간 가운데 3m의 포물선
    d = abs(s)
    if d >= APP[-1]-1e-6: return 3.0
    i = next(i for i in range(7) if d <= APP[i+1]+1e-6); a, b = APP[i], APP[i+1]; u = (d-a)/(b-a)
    if i == 0: return 3.0+5.0*max(0, (u-.30)/.70)**2
    if i == 6: return 3.0+5.0*max(0, (.70-u)/.70)**2
    return 3.0+5.0*(2*u-1)**2
def psc(q, h, c=8.0):
    """한 방향 PSC 상자형 거더(폭 15.7m) 단면. q: 어느 쪽 차로, h: 거더 높이"""
    b = 3.4+.10*(h-3); return [(q*c+y, z) for y, z in ((-7.85, -.32), (-7.85, -.08), (7.85, -.08), (7.85, -.32), (4.75, -.62), (4.15, -1.0), (b, -h), (-b, -h), (-4.15, -1.0), (-4.75, -.62))]
def concrete_deck(name, a, b, d, dep=lambda s: 3.0):
    s = Part(name); S = steps(a, b, d)
    for q in (-1, 1):
        sweep(s, 'Girder', S, lambda e: psc(q, dep(e))); sweep(s, 'Asphalt', S[::3] if d < 10 and len(S) % 3 == 1 else S, rect(*sorted((q*.75, q*15.2)), -.10, 0))
        sweep(s, 'Barrier', S, [(q*y, z) for y, z in ((15.2, -.1), (15.42, .30), (15.5, .85), (15.86, .85), (15.86, -.35))]); sweep(s, 'Barrier', S, [(q*y, z) for y, z in ((.75, 0), (.40, .32), (.28, 1.0), (.03, 1.0), (.03, -.2), (.75, -.2))])
        for z in (1.12, 1.42): sweep(s, 'Rail', S, rect(q*15.7-.06, q*15.7+.06, z-.05, z+.05))
    return s
def rail_posts():
    s = Part('RailPosts')
    for q in (-1, 1): [s.box('Rail', i*2+.94, i*2+1.06, *sorted((q*15.60, q*15.78)), .85, 1.5) for i in range(10)]; [s.beam('Rail', (x, q*15.95, -.5), (x, q*15.95, -2.1), .16, sides=6) for x in (5, 15)]     # 난간 기둥과 배수관
    return s
def marking(name, a, b):
    """차선: 노란 중앙 쪽 선, 3.6m 차로 셋, 갓길 선. 점선은 10m 긋고 10m 띄운다"""
    s = Part(name); S = steps(a, b, 20)
    for q in (-1, 1):
        for m, y in (('Yellow', 1.45), ('Marking', 12.25)): sweep(s, m, S, rect(q*y-.09, q*y+.09, 0, .025))
        for y in (5.05, 8.65):
            for x in np.arange(np.ceil(a/20)*20, b-10, 20.): V = [pt(e, q*y+k, w) for e in (x, x+10) for k, w in ((-.075, 0), (.075, 0), (.075, .025), (-.075, .025))]; s.add('Marking', V, [[3, 2, 6, 7], [0, 1, 2, 3], [7, 6, 5, 4]])
    return s

# ── 주탑: 바닥에서 벌어졌다가 상판 아래에서 꺾여 다시 모이고, 위에서 하나로 합쳐진다 ───────────
ZK, ZJ, ZN = 69.0, 167.0, 192.0                             # 꺾이는 높이, 두 다리가 만나는 높이, 하나의 기둥이 되는 높이
def section(y, hx, hy, z, c=.9, ci=1.6, side=0):
    """모서리를 딴 팔각 단면. side: 안쪽 모서리를 더 크게 딴다"""
    P = []
    for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        k = ci if side and b == -side else c; p, q = (a*(hx-k), y+b*hy, z), (a*hx, y+b*(hy-k), z); P += [q, p] if a*b > 0 else [p, q]
    return P
def pylon():
    s = Part('PylonTower')
    for q in (-1, 1):
        lo = lambda z: (17.4+5.4*(z-13)/(ZK-13), 5.6-1.35*(z-13)/(ZK-13), 5.1-1.35*(z-13)/(ZK-13))                           # 다리 중심, 반깊이(x), 반폭(y)
        s.loft('Pylon', [section(q*lo(z)[0], lo(z)[1], lo(z)[2], z, .8, 1.3, q) for z in (13.0, 32, 51, ZK)])
        hi = lambda z: (lambda t: (22.8-19.35*(t+.055*sin(pi*t)), 4.25-.15*t, 3.75-.30*t))((z-ZK)/(ZJ-ZK)); s.loft('Pylon', [section(q*hi(z)[0], hi(z)[1], hi(z)[2], z, .8, 1.3, q) for z in np.linspace(ZK, ZJ+2.5, 12)])
        s.loft('Pylon', [section(q*22.9, 4.6, 4.15, z, .8, 1.3, q) for z in (ZK-1.6, ZK+1.2)])                                 # 꺾이는 곳의 띠
        s.loft('Pier', [[(x*a, q*17.4+y*b, z) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for a, b, z in ((13.2, 15.2, CAP), (12.8, 14.8, CAP+.5), (6.7, 6.3, 12.4), (6.7, 6.3, 13.6))])   # 뿔 모양 받침
        for a in (-1, 1):                                                                                                  # 상판 높이의 점검 발판, 기초의 문
            s.box('Pier', *sorted((a*4.2, a*6.0)), q*22.9-2.6, q*22.9+2.6, ZK-1.0, ZK-.7); [s.box('Rail', *sorted((a*5.9, a*6.0)), q*22.9-2.6, q*22.9+2.6, ZK-.7+h-.04, ZK-.7+h+.04) for h in (.5, 1.1)]; s.box('Dark', *sorted((a*5.35, a*5.62)), q*17.6-.6, q*17.6+.6, 13.6, 16.0)
    s.loft('Pylon', [section(0, 4.1, hy, z, .8) for z, hy in ((ZJ-1.2, 7.05), (ZJ+3, 6.55), (ZJ+8, 5.65), (ZJ+13, 4.85), (ZJ+18, 4.25), (ZJ+23, 3.85), (ZN, 3.75), (215, 3.65), (TOP-1.6, 3.6))]); s.loft('Pylon', [section(0, 4.35, 3.85, z, .8) for z in (TOP-1.6, TOP)])
    s.loft('Pylon', [[(x, y, z) for x, y in ((-3.4, -21), (3.4, -21), (3.4, 21), (-3.4, 21))] for z in (66.6, 72.6)]); s.box('Pylon', -3.7, 3.7, -20.5, 20.5, 72.2, 72.9)          # 가로보
    zb = zroad(XP)-BOX_H; [s.box('Dark', -1.1, 1.1, q*8.6-1.1, q*8.6+1.1, 72.9, zb) for q in (-1, 1)]; [s.box('Dark', -.8, .8, *sorted((q*(HW+.1), q*18.6)), zb+.4, zb+1.9) for q in (-1, 1)]                      # 받침과 옆 받침
    for a in (-1, 1):                                                                                                      # 케이블 정착부의 세로 홈과 사다리
        s.box('Dark', *sorted((a*4.0, a*4.13)), -.75, .75, 184, 229); [s.box('Rail', *sorted((a*4.13, a*4.25)), y-.05, y+.05, 184, 230) for y in (-.7, .7)]; [s.box('Rail', *sorted((a*4.13, a*4.22)), -.7, .7, z-.05, z+.05) for z in np.arange(185, 230, 1.5)]
    for h in (.7, 1.5, 2.3):
        for a in (-1, 1): s.box('White', -4.2, 4.2, a*3.7-.05, a*3.7+.05, TOP+h-.05, TOP+h+.05); s.box('White', a*4.2-.05, a*4.2+.05, -3.7, 3.7, TOP+h-.05, TOP+h+.05)
    for a in (-1, 1): [s.box('White', x-.07, x+.07, a*3.7-.07, a*3.7+.07, TOP, TOP+2.4) for x in np.linspace(-4.2, 4.2, 8)]; [s.box('White', a*4.2-.07, a*4.2+.07, y-.07, y+.07, TOP, TOP+2.4) for y in np.linspace(-3.7, 3.7, 7)]
    s.beam('Pole', (0, 0, TOP), (0, 0, TOP+6), .16, sides=6)
    for x, y, z in ((3.6, 3.1, TOP+2.5), (-3.6, -3.1, TOP+2.5), (0, 7.2, ZJ+1), (0, -7.2, ZJ+1), (0, 26.9, ZK), (0, -26.9, ZK)): s.beam('Beacon', (x, y, z), (x, y, z+.8), .7, sides=8)
    # 기초: 27.5 × 66m 말뚝머리판과 지름 3m 말뚝 24개(썰물 때 드러난다)
    s.loft('Pier', [[(x*a, y*b, z) for x, y in ((13.75, 31), (11.5, 33), (-11.5, 33), (-13.75, 31), (-13.75, -31), (-11.5, -33), (11.5, -33), (13.75, -31))] for a, b, z in ((1, 1, 2.2), (1, 1, CAP-.35), (.985, .994, CAP))])
    for i in range(3):
        for j in range(8): s.beam('Sheet', ((i-1)*8.8, (j-3.5)*8.2, -16), ((i-1)*8.8, (j-3.5)*8.2, 2.3), 3.0, sides=14)
    for a in (-1, 1): [s.box('Dark', *sorted((a*13.75, a*13.95)), y-.12, y+.12, 2.4, 7.2) for y in np.arange(-30, 31, 2.5)]; [s.beam('Pole', (a*12.6, b*31, CAP), (a*12.6, b*31, CAP+4), .16, sides=6) for b in (-1, 1)]; [s.beam('Lamp', (a*12.6, b*31, CAP+4), (a*12.6, b*31, CAP+4.4), .4, sides=8) for b in (-1, 1)]
    return s
def big_pier(name, d):
    """사장교 보조 교각과 접속교 교각: 차로마다 넓은 기둥 하나, 물 위로 올린 말뚝머리판"""
    s = Part(name); zb = zroad(d)-(3.0 if d < 750 else depth(d)); thin = d > 750; hx, hy = (1.9, 3.3) if thin else (2.6, 4.0)
    for q in (-1, 1):
        s.loft('Pier', [section(q*8.0, hx+a, hy, z, .7) for z, a in ((5.6, .35), (zb-3, 0), (zb-.55, 0))]); s.box('Pier', -hx-.25, hx+.25, q*8.0-hy-.3, q*8.0+hy+.3, zb-1.3, zb-.5); [s.box('Dark', -.7, .7, q*8.0+v-.7, q*8.0+v+.7, zb-.5, zb+.02) for v in (-2.3, 2.3)]
        s.box('Pier', -hx-.9, hx+.9, q*8.0-hy-.9, q*8.0+hy+.9, 5.4, 6.4); s.box('Dark', *sorted((hx+.2, hx+.4)), q*8-.5, q*8+.5, 6.4, 8.4)
    s.loft('Pier', [section(0, a, b, z, 2.2) for a, b, z in ((7.5, 17.5, 1.6), (7.5, 17.5, 5.2), (7.3, 17.3, 5.5))])
    for i in (-1, 1): [s.beam('Sheet', (i*4.2, (j-1.5)*9.2, -16), (i*4.2, (j-1.5)*9.2, 1.7), 2.4, sides=12) for j in range(4)]
    return s
def viaduct_pier():
    """고가교 교각 머리: 말뚝이 그대로 기둥이 되는 단일 말뚝 교각. 원점은 거더 바닥"""
    s = Part('PierHead')
    for q in (-1, 1): s.loft('Pier', [section(q*8.0, a, b, z, .5) for a, b, z in ((1.45, 1.6, -3.1), (1.5, 3.6, -1.7), (1.5, 3.6, -.45))]); [s.box('Dark', -.55, .55, q*8+v-.5, q*8+v+.5, -.45, .02) for v in (-2.4, 2.4)]
    return s
def column():
    s = Part('PierColumn'); [s.beam('Pier', (0, q*8.0, 0), (0, q*8.0, 1), 3.0, sides=20) for q in (-1, 1)]; return s
def dolphin():
    """돌핀: 강널말뚝 원통에 돌을 채우고 콘크리트로 덮은 지름 25m 섬. 둘레의 세로 살은 방충재"""
    s = Part('Dolphin'); s.lathe('Sheet', [(12.2, -14), (12.2, 3.2)], 44); s.lathe('Dolphin', [(12.5, 3.0), (12.5, 6.9), (12.2, 7.2), (.5, 7.35)], 44, False)
    for i in range(44): a = (i+.5)/44*2*pi; c, t = cos(a), sin(a); s.add('Fender', [(r*c-k*t, r*t+k*c, z) for z in (3.4, 6.6) for r, k in ((12.4, -.28), (12.85, -.28), (12.85, .28), (12.4, .28))], s.BOX)
    for i in range(3): s.box('Rail', 11.6, 11.9, i-1.05, i-.95, 7.2, 7.8)
    return s
def cable_geo():
    """한 주탑의 케이블: (상판 쪽 s, 주탑 높이). 주경간 15m 간격 26줄, 옆 경간은 끝 교각 위에 촘촘히 모은다"""
    out = []
    for q in (-1, 1):
        for i in range(26): d = 17.5+15*i; e = 17.5+15*min(i, 15)+8.7*max(0, i-15); out.append((q*(XP-d), q*XP, 185.5+i*1.62)); out.append((q*(XP+e), q*XP, 185.5+i*1.62))
    return out
CB = cable_geo()
def cables():
    s = Part('Cables')
    for x, xp, zt in CB:
        for q in (-1, 1): r = .075+.03*(zt-185)/42; s.beam('Cable', (x, q*16.15, zroad(x)+1.2), (xp+(4.0 if x > xp else -4.0), q*1.7, zt), 2*r, sides=8)
    return s
def anchor():
    """케이블 아래 끝: 파란 정착관, 하얀 고깔, 케이블을 비추는 등. +x 쪽이 위로 가는 방향의 수평 성분, 원점은 노면"""
    s = Part('CableLamp'); s.box('Pole', -.05, .05, .25, .35, 0, 1.7); s.beam('Dark', (-.25, .3, 1.75), (.15, .3, 2.15), .5, sides=10); return s
def lamp():
    """가로등. 원점은 노면 높이, 팔은 +y 방향으로 휜다"""
    s = Part('StreetLamp'); s.beam('Pole', (0, 0, -.2), (0, 0, 5), .24, sides=8, w2=.20); s.beam('Pole', (0, 0, 5), (0, 0, 12.2), .18, sides=8, w2=.10); s.tube('Pole', [(0, 0, 9.4), (0, .35, 10.2), (0, .95, 10.75), (0, 1.8, 11.0), (0, 2.6, 11.05)], .05, 6); s.beam('Pole', (0, 0, 11.2), (0, 1.8, 11.0), .05)
    s.loft('Pole', [[(x*a, 2.3+y, z) for x, y in ((-.16, 0), (.16, 0), (.16, 1.0), (-.16, 1.0))] for a, z in ((1, 11.0), (.5, 11.16))]); s.box('Lamp', -.12, .12, 2.4, 3.2, 10.95, 11.0); return s
def gantry():
    """차로 제어 표지와 전광판이 달린 문형 틀. 글자는 넣지 않는다"""
    s = Part('Gantry')
    for y in (-16.1, 0, 16.1): s.beam('Pole', (0, y, -.3), (0, y, 7.6), .34, sides=10)
    for z in (6.4, 7.4): s.beam('Rail', (0, -16.1, z), (0, 16.1, z), .14)
    for i in range(22): y = -16.1+i*32.2/22; s.beam('Rail', (0, y, 6.4+(i % 2)), (0, y+32.2/22, 7.4-(i % 2)), .07)
    for q in (-1, 1): s.box('Dark', -.35, .15, *sorted((q*3.6, q*9.8)), 7.6, 9.4); s.box('Sign', *sorted((q*.16, q*.30)), *sorted((q*10.6, q*14.4)), 6.0, 8.6); [s.box('Dark', -.25, .1, q*v-.55, q*v+.55, 5.5, 6.4) for v in (3.2, 6.8, 10.4)]
    return s
def joint(): s = Part('Joint'); [s.box('Dark', -.35, .35, *sorted((q*.8, q*15.1)), 0, .03) for q in (-1, 1)]; [s.box('Rail', x-.03, x+.03, *sorted((q*.8, q*15.1)), .03, .045) for x in (-.2, 0, .2) for q in (-1, 1)]; return s
def traveler():
    """강상판 밑 점검차"""
    s = Part('Traveler')
    for x in (-1.2, 1.2):
        for z in (-.6, -1.9): s.box('Rail', x-.06, x+.06, -16.5, 16.5, z-.06, z+.06)
        for i in range(18): y = -16.5+i*33/18; s.beam('Rail', (x, y, -1.9 if i % 2 else -.6), (x, y+33/18, -.6 if i % 2 else -1.9), .06)
    s.box('Rail', -1.2, 1.2, -16.5, 16.5, -1.94, -1.88); [s.box('Rail', x-.06, x+.06, q*8.6-.06, q*8.6+.06, -.7, -.2) for q in (-1, 1) for x in (-1.2, 1.2)]; return s

# ── 조립 ─────────────────────────────────────────────────────────────
t0 = time.time(); place('SteelDeck', steel_deck().mesh()); DD, RP, LP, JT = deck_detail().mesh(), rail_posts().mesh(), lamp().mesh(), joint().mesh()
def along(name, me, s, ln=20., up=0): x, y, z, h = at(s); a = pt(s+ln, 0, 0); return place(name, me, (x, y, z+up), atan2(a[1]-y, a[0]-x), -atan2(a[2]-z, ln))
for i in range(int(2*X2/20)): along('DeckDetail', DD, -X2+i*20)
for q in (-1, 1):
    a, b = sorted((q*X2, q*APP[-1])); place('ApproachDeck', concrete_deck('ApproachDeck_'+'WE'[q > 0], a, b, 889/126, depth).mesh())
    a, b = sorted((q*APP[-1], SW if q < 0 else SE))
    for k, (u, v) in enumerate(chunks(a, b, 6 if q < 0 else 4)): place('ViaductDeck', concrete_deck(f'ViaductDeck_{"WE"[q > 0]}{k}', u, v, 25).mesh())
    for s in np.arange(a if q > 0 else -X2-20, b if q < 0 else SE-1, 20.) if q > 0 else np.arange(SW, -X2-1, 20.): along('RailPosts', RP, s)
    if q > 0: [along('RailPosts', RP, s) for s in np.arange(X2, APP[-1]-10, 20.)]
for k, (u, v) in enumerate(chunks(SW-EXT, SE+EXT, 10)): place('Marking', marking(f'Marking_{k}', u, v).mesh())
PY = pylon().mesh(); DP = dolphin().mesh(); dol = []
for q in (-1, 1):
    place('PylonTower', PY, (q*XP, 0, 0)); dol += [(q*XP+a*x, b*y) for a in (-1, 1) for b in (-1, 1) for x, y in ((12.9, 46.5), (33.5, 27.0))]+[(q*XP+a*33., 0) for a in (-1, 1)]     # 주탑마다 10개
    for i, d in enumerate([X1, *APP[:-1]]):
        x, y, z, h = at(q*d); place('BigPier', big_pier(f'BigPier_{i}_{"WE"[q > 0]}', d).mesh(), (x, y, 0), h)
        if i < 3: dol += [pt(q*d+a*21.5, b*(27 if i < 2 else 25.5), 0)[:2] for a in (-1, 1) for b in (-1, 1)]                    # 교각마다 4개
assert len(dol) == 44
for i, (x, y) in enumerate(dol): place('Dolphin', DP, (x, y, 0), (i*1.7) % 6)
VP, CM = viaduct_pier().mesh(), column().mesh(); piers = [q*(APP[-1]+i*SPAN) for q, n in ((-1, NW), (1, NE)) for i in range(n)]
for s in piers: x, y, z, h = at(s); g = z-3.0; place('PierHead', VP, (x, y, g), h); place('PierColumn', CM, (x, y, -13), h, 0, (1, 1, g-3.0+13))
for s in [-X2, X2, -APP[-1], APP[-1]]+[q*(APP[-1]+i*250) for q, n in ((-1, NW//5), (1, NE//5)) for i in range(1, n+1)]: along('Joint', JT, s, 1)
place('Cables', cables().mesh()); CL = anchor().mesh()
G = Part('CableSockets')
for x, xp, zt in CB:
    for q in (-1, 1): a = np.array((x, q*16.15, zroad(x)+1.2)); d = np.array((xp+(4. if x > xp else -4.), q*1.7, zt))-a; d /= np.linalg.norm(d); G.beam('Steel', a-d*1.6, a+d*.6, .46, sides=10); G.beam('White', a+d*.6, a+d*1.5, .56, sides=10, w2=.24); place('CableLamp', CL, (x-np.sign(xp-x)*1.6, q*16.0, zroad(x)), 0 if xp > x else pi)
place('CableSockets', G.mesh()); LAMPS = []
for s in np.arange(np.ceil((SW-300)/50)*50+25, SE+300, 50.):
    if min(abs(abs(s)-XP), 99) < 12: s += 17
    for q in (-1, 1): x, y, z, h = at(s); w = 15.95 if abs(s) < X2 else 15.75; place('StreetLamp', LP, (x-sin(h)*q*w, y+cos(h)*q*w, z+(0 if abs(s) < X2 else .5)), h+(pi if q > 0 else 0)); LAMPS.append([*np.round(pt(s, q*(w-2.8), 11.0), 1).tolist()])
GT = gantry().mesh(); [along('Gantry', GT, s, 1) for s in (-6900, -5000, -3000, -1000, 1000, 2700, 4300)]
TV = traveler().mesh(); [along('Traveler', TV, s, 1, -BOX_H) for s in (-250, 210, -560, 590)]
# 양 끝 땅 위의 길
for q, e in ((-1, SW), (1, SE)):
    g = Part('Road_'+'WE'[q > 0]); a, b = sorted((e, e+q*EXT)); S = steps(a, b, 25)
    for k in (-1, 1): sweep(g, 'Asphalt', S, rect(*sorted((k*.75, k*15.2)), -.1, 0)); sweep(g, 'Barrier', S, rect(k*15.6-.2, k*15.6+.2, -.8, .8))
    sweep(g, 'Barrier', S, rect(-.4, .4, -.2, .9)); sweep(g, 'Girder', S, [(-17, -1.6), (-15.9, -.08), (15.9, -.08), (17, -1.6)]); place('Road', g.mesh())
    g = Part('Abutment_'+'WE'[q > 0]); a, b = sorted((e, e+q*14)); sweep(g, 'Pier', [a, b], rect(-16.6, 16.6, -LAND-6, -.12)); place('Abutment', g.mesh())
objs = list(BRIDGE.objects); bpy.context.view_layer.update(); tr = {}
for o in objs: tr.setdefault(o.data.name, sum(len(p.vertices)-2 for p in o.data.polygons))
print('objects', len(objs), 'meshes', len(tr), 'unique tris', sum(tr.values()), 'drawn tris', sum(tr[o.data.name] for o in objs), 'spans', NW, NE, 'ends', SW, SE, 'z', [round(zroad(s), 1) for s in (0, 200, 400, 540, 740, 1629, 2300, 3000, SE)], round(time.time()-t0, 1), 's', flush=True); print(sorted(tr.items(), key=lambda a: -a[1])[:10])

# ── 웹페이지가 쓰는 자료: 10m마다의 선형, 케이블, 가로등, 돌핀 ─────────────────────────────────
if os.path.isdir(HERE+'/web/src'):
    S = np.arange(np.ceil((SW-EXT)/10)*10, SE+EXT, 10.); json.dump(dict(s0=float(S[0]), path=[[round(float(v), 3) for v in at(s)] for s in S], ends=[SW, SE], lamps=LAMPS, cables=[[round(float(v), 2) for v in (x, zroad(x)+1.2, xp, zt)] for x, xp, zt in CB], dolphins=np.round(dol, 1).tolist()), open(HERE+'/web/src/geo.json', 'w'), separators=(',', ':'))
bpy.ops.object.select_all(action='DESELECT'); root = bpy.data.objects.new('IncheonBridge', None); BRIDGE.objects.link(root)
for o in objs: o.parent = root; o.select_set(True)
root.select_set(True); bpy.context.view_layer.objects.active = root
outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/incheon_bridge.glb', use_selection=True, export_apply=False, export_texcoords=False); bpy.ops.wm.usd_export(filepath=OUT+'/incheon_bridge.usdz', selected_objects_only=True, use_instancing=True, export_uvmaps=False)

# ── .blend에만 들어가는 주변: 바다, 뭍, 하늘과 해, 카메라 ──────────────────────────────────
mat('Sea', (.030, .060, .060), 0, .15); mat('Land', (.11, .12, .085), 0, .95); mat('City', (.55, .54, .52), 0, .7)
g = Part('Sea'); g.box('Sea', -20000, 20000, -20000, 20000, -20, 0); place('Sea', g.mesh(), c=AROUND); g = Part('Land')
for p in DATA['land']: n = len(p); g.add('Land', [(*v, z) for z in (-12, LAND) for v in p], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+[list(range(n, 2*n))])
place('Land', g.mesh(), c=AROUND); g = Part('City')
for x, y, w, d, h, a, *_ in DATA['bld']:
    if h > 20: u, v = np.array((cos(a), sin(a)))*w/2, np.array((-sin(a), cos(a)))*d/2; g.add('City', [(*(np.array((x, y))+u*i+v*j), z) for z in (LAND, LAND+h) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], g.BOX)
place('City', g.mesh(), c=AROUND)
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .58, .76, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 4; sun.color = (1, .93, .82); so = bpy.data.objects.new('Sun', sun); so.rotation_euler = Vector((-.45, -.60, .62)).to_track_quat('Z', 'Y').to_euler(); AROUND.objects.link(so)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.location = (1150, -1050, 260); cam.rotation_euler = (Vector((0, 0, 85))-cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 30; cam.data.clip_end = 40000
bpy.context.preferences.filepaths.save_version = 0; SC.render.filepath = '//'                                                # 내 컴퓨터의 경로를 파일에 남기지 않는다
outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/incheon_bridge.blend', compress=True)
print({f: os.path.getsize(f'{OUT}/incheon_bridge.{f}')//1024 for f in ('glb', 'usdz', 'blend')})
