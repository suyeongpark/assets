"""광안대교 모델. 단위 m, 해수면이 z=0. x축이 다리 축(+x 해운대·센텀, -x 남천동), +y가 광안리 해변 쪽.
  python bridge.py [출력 폴더]   -> gwangan_bridge.blend / .glb / .usdz, 미리보기 그림, web/src/geo.json
빠른 확인: PREVIEW=day|night|tower|deck|all (한 장만), SCALE=50, SAMPLES=16, EXPORT=0
주요 치수는 설계 논문(전산구조공학 1997, 2008)의 값이고, 나머지는 도면과 사진에서 잰 비율이다. README 참고."""
import bpy, bmesh, sys, os, time, json, numpy as np
from math import pi, cos, sin, atan2, hypot, exp, sqrt, floor
from mathutils import Vector, Matrix
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)))
ONLY, SCALE, SAMPLES, EXPORT = os.environ.get('PREVIEW', 'all'), int(os.environ.get('SCALE', 100)), int(os.environ.get('SAMPLES', 96)), os.environ.get('EXPORT', '1') == '1'
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
BRIDGE, AROUND = col('Bridge'), col('Surroundings'); MAT = {}
def mat(n, c, metal=0., rough=.6, emit=None, strength=0.):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    MAT[n] = m; return m
for a in [('Tower', (.76, .77, .75), 0, .45), ('Truss', (.60, .63, .63), .1, .5), ('TrussLED', (.60, .63, .63), .1, .5), ('Frame', (.50, .53, .53), .1, .55), ('DeckSteel', (.42, .45, .46), .1, .6),
          ('Asphalt', (.060, .061, .064), 0, .9), ('Marking', (.80, .80, .76), 0, .6), ('Rail', (.50, .53, .54), .4, .5), ('Concrete', (.50, .48, .43), 0, .85), ('Pier', (.56, .56, .53), 0, .75), ('Anchor', (.66, .65, .61), 0, .7),
          ('Facade', (.55, .56, .55), .1, .5), ('Dark', (.05, .05, .055), .2, .6), ('Cable', (.74, .75, .73), .1, .45), ('Hanger', (.70, .72, .72), .2, .45), ('Pole', (.55, .57, .58), .5, .45), ('Lamp', (1, .95, .85), 0, .5, (1, .72, .38), 0.), ('Beacon', (.9, .08, .04), 0, .4, (1, .05, .02), 0.), ('Sign', (.02, .20, .10), 0, .5)]: mat(*a)

class Part:
    """이름이 같은 부재를 재질별로 모아 메시 하나로 만든다."""
    def __init__(s, name): s.n, s.v, s.f, s.mi, s.sm, s.mats, s.k = name, [], [], [], [], [], 0
    def add(s, m, v, f, smooth=False):
        if m not in s.mats: s.mats.append(m)
        k = s.k; s.v.append(np.asarray(v, float).reshape(-1, 3)); s.k += len(s.v[-1]); s.f += [[i+k for i in q] for q in f]; s.mi += [s.mats.index(m)]*len(f); s.sm += [smooth]*len(f); return s
    BOX = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    def box(s, m, x0, x1, y0, y1, z0, z1): return s.add(m, [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], s.BOX)
    def beam(s, m, p, q, w, h=None, sides=4, smooth=None):
        """p에서 q까지 막대. w는 수평 폭, h는 그 직각 방향 높이. sides>4 이면 원기둥."""
        p, q = np.array(p, float), np.array(q, float); d = q-p; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .98 else (1, 0, 0)); u /= np.linalg.norm(u); t = np.cross(u, d); h = h or w
        ring = [u*a*w/2+t*b*h/2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] if sides == 4 else [(u*cos(a)*w+t*sin(a)*h)/2 for a in np.arange(sides)/sides*2*pi]; n = len(ring)
        return s.add(m, [p+r for r in ring]+[q+r for r in ring], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)], sides > 4 if smooth is None else smooth) if sides > 5 else s.add(m, [p+r for r in ring]+[q+r for r in ring], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+[list(range(n))[::-1], list(range(n, 2*n))])
    def tube(s, m, pts, r, n=8):
        pts = [np.array(p, float) for p in pts]; V = []
        for i, p in enumerate(pts): d = pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1)); u /= np.linalg.norm(u); t = np.cross(u, d); V += [p+(u*cos(a)+t*sin(a))*r for a in np.arange(n)/n*2*pi]
        return s.add(m, V, [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(len(pts)-1) for j in range(n)], True)
    def prism(s, m, poly, a, b, axis='y'):
        """평면 다각형을 한 축으로 밀어낸다. axis='y': poly=(x,z), axis='x': poly=(y,z), axis='z': poly=(x,y). a, b는 숫자이거나 점마다 다른 목록"""
        n = len(poly); A = a if hasattr(a, '__len__') else [a]*n; B = b if hasattr(b, '__len__') else [b]*n; f = {'y': lambda p, c: (p[0], c, p[1]), 'x': lambda p, c: (c, p[0], p[1]), 'z': lambda p, c: (p[0], p[1], c)}[axis]
        return s.add(m, [f(p, c) for p, c in zip(poly, A)]+[f(p, c) for p, c in zip(poly, B)], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+[list(range(n))[::-1], list(range(n, 2*n))])
    def loft(s, m, rings, caps=True, smooth=False):
        n = len(rings[0]); V = [p for r in rings for p in r]; F = [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(len(rings)-1) for j in range(n)]
        if caps: F += [list(range(n))[::-1], [(len(rings)-1)*n+j for j in range(n)]]
        return s.add(m, V, F, smooth)
    def mesh(s):
        m = bpy.data.meshes.new(s.n); m.from_pydata(np.concatenate(s.v).tolist(), [], s.f)
        for n in s.mats: m.materials.append(MAT[n])
        m.polygons.foreach_set('material_index', s.mi); b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free(); m.polygons.foreach_set('use_smooth', s.sm); m.update(); return m
def place(name, mesh, loc=(0, 0, 0), rz=0., ry=0., scale=(1, 1, 1), c=BRIDGE):
    o = bpy.data.objects.new(name, mesh); o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((*scale, 1)); c.objects.link(o); return o
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))

# ── 치수 ─────────────────────────────────────────────────────────────
MAIN, SIDE, HT, YC = 500., 200., 9.85, 12.                 # 중앙·측경간, 보강트러스 높이, 케이블면 간격의 절반 (논문)
NMAIN, NSIDE, GAP = 52, 20, 4.0                            # 격간 수(사진에서 셈), 주탑 중심에서 트러스 끝까지
P = (MAIN-2*GAP)/NMAIN                                      # 격간 9.46m (논문: 2격간 약 18.5m)
ZIP, SAG = 113., MAIN/8                                     # 탑정 케이블 높이, 새그비 1/8
ROAD, LOW = 1.58, -7.72                                     # 상현재 중심에서 상층·하층 노면까지
def ztop(d):                                                # 상현재 중심 높이(해수면 기준). d: 중앙에서 잰 거리
    d = abs(d); z = 48.1-.9*(min(d, 450)/250)**2
    if d > 450: z -= .01296*(min(d, 900)-450)
    if d > 900: z -= .01296*(d-900)+.0095*max(0, d-1000)*ss(900, 1300, d)
    return max(z, 15.) if d < 1500 else max(z, 15.-ss(1700, 2700, d)*1.)
X_END0, X_TR0, SPAN_T = 443., 486., 120.                    # 현수교 끝(앵커블록 앞), 트러스교 시작, 트러스교 경간
X_TR1 = X_TR0+3*SPAN_T
def zcable(x):
    x = abs(x)
    if x <= 250: return ZIP-SAG+SAG*(x/250)**2
    return ZIP+(47.6-ZIP)*(x-250)/200+.001*(x-250)*(x-450)
# 접속교 평면 선형 (OpenStreetMap 상층 도로를 다리 축 좌표로 옮겨 단순화)
NE = [(1175, 0), (1240, 12), (1300, 34), (1365, 72), (1425, 122), (1475, 185), (1515, 262), (1548, 345), (1580, 450), (1620, 570), (1665, 700), (1712, 840), (1760, 1000), (1815, 1190), (1870, 1370)]
SW = [(-1060, 0), (-1130, 8), (-1200, 30), (-1270, 62), (-1340, 108), (-1420, 172), (-1510, 252), (-1600, 335), (-1690, 420), (-1760, 482), (-1830, 540)]
def curve(ctrl, step=6.):
    C = [np.array(p, float) for p in ctrl]; C = [2*C[0]-C[1]]+C+[2*C[-1]-C[-2]]; out = []
    for i in range(1, len(C)-2):
        for t in np.arange(0, 1, .05): a, b, c, d = C[i-1:i+3]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(C[-2]); out = np.array(out); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(out, axis=0).T))]); s = np.linspace(0, L[-1], int(L[-1]/step)+1); return np.stack([np.interp(s, L, out[:, 0]), np.interp(s, L, out[:, 1])], 1)
def full(sign):
    """현수교 중심에서 한쪽 끝까지의 (x, y, 누적 거리)"""
    c = curve(NE if sign > 0 else SW); x0 = abs(c[0][0]); st = np.arange(0, x0-1, 6.); pts = np.concatenate([np.stack([sign*st, st*0], 1), c]); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]); return pts, L
PATH = {+1: full(+1), -1: full(-1)}
def at(sign, d):
    """중앙에서 거리 d인 지점: (x, y, 상현재 높이, 진행각). 진행각은 +x 방향 기준"""
    p, L = PATH[sign]; f = lambda e: np.array([np.interp(e, L, p[:, 0]), np.interp(e, L, p[:, 1])]); a = f(d); t = (f(min(d+3, L[-1]))-f(max(d-3, 0)))*sign; return a[0], a[1], ztop(d), atan2(t[1], t[0])

# ── 바닥판 모듈: 길이 2격간. 상층·하층 강상판, 포장, 차선, 난간, 점검 통로 ─────────────
def rails(s, x0, x1, y, z, side, n, h=1.05, rows=(.45, .75, 1.05), post=.10, bar=.09, curb=True):
    if curb: s.box('Rail', x0, x1, y-.2, y+.2, z, z+.28)
    for r in rows: s.box('Rail', x0, x1, y-bar/2, y+bar/2, z+r-bar/2, z+r+bar/2)
    for i in range(n): x = x0+(i+.5)*(x1-x0)/n; s.box('Rail', x-post/2, x+post/2, y+side*.05, y+side*(.05+post*1.3), z, z+h)
def deck(name, L, walk=True, dash=True, lamps=True):
    s = Part(name); n = 8
    for lv, w in ((ROAD, 9.1), (LOW, 9.1)):
        s.box('DeckSteel', 0, L, -w, w, lv-.34, lv-.08); s.box('Asphalt', 0, L, -8.75, 8.75, lv-.08, lv)
        for y in (-8.2, -4.9, -1.65, 1.65, 4.9, 8.2): s.box('DeckSteel', 0, L, y-.09, y+.09, lv-1.0, lv-.34); s.box('DeckSteel', 0, L, y-.24, y+.24, lv-1.05, lv-1.0)
        for k in range(4): x = (k+.5)*L/4; s.box('DeckSteel', x-.06, x+.06, -w, w, lv-.80, lv-.34)
        for y in (-7., 7.): s.box('Marking', 0, L, y-.09, y+.09, lv, lv+.02)
        if dash:
            for y in (-3.5, 0, 3.5): s.box('Marking', L*.25, L*.25+8., y-.075, y+.075, lv, lv+.02)
        for q in (-1, 1): rails(s, 0, L, q*8.95, lv, q, n)
    for q in (-1, 1):
        if walk:
            a, b = sorted((q*9.15, q*10.95)); s.box('Frame', 0, L, a, b, ROAD-.32, ROAD-.22); s.box('Truss', 0, L, *sorted((q*10.85, q*11.1)), ROAD-.62, ROAD-.12); rails(s, 0, L, q*10.95, ROAD-.2, q, n, 1.1, (.55, 1.1), .07, .06, False)
            for k in range(4): x = (k+.5)*L/4; s.prism('Frame', [(q*9.1, ROAD-.34), (q*10.9, ROAD-.34), (q*10.9, ROAD-.55), (q*9.1, ROAD-1.0)], x-.06, x+.06, 'x')
            a, b = sorted((q*9.6, q*11.0)); s.box('Frame', 0, L, a, b, LOW-1.05, LOW-.98); rails(s, 0, L, q*9.7, LOW-1.0, q, n//2, 1.1, (1.1,), .06, .05, False)
    if lamps:
        for q in (-1, 1): s.box('Pole', L*.25-.25, L*.25+.25, q*6.1-.12, q*6.1+.12, -1.22, -1.08); s.box('Lamp', L*.25-.22, L*.25+.22, q*6.1-.09, q*6.1+.09, -1.26, -1.22)
    return s

# ── 보강트러스 모듈: 수직재가 있는 와렌 트러스 2격간. 아래 격점에서 시작해 위 격점을 지나 아래 격점으로 ──
def frame(s, x, zb=-HT, knee=True):
    """한 격점의 수직재와 가로보, 모서리 보강판"""
    for q in (-1, 1): s.beam('Truss', (x, q*YC, zb), (x, q*YC, 0), .50, .46); s.box('Truss', x-.55, x+.55, *sorted((q*(YC-.36), q*(YC+.36))), -.36, .42)
    s.box('Frame', x-.05, x+.05, -YC+.2, YC-.2, -.85, .42); s.box('Frame', x-.05, x+.05, -YC+.2, YC-.2, -HT-.42, -HT+.62)
    for a, b in ((-.92, -.84), (.40, .48), (-HT-.48, -HT-.40), (-HT+.60, -HT+.68)): s.box('Frame', x-.26, x+.26, -YC+.2, YC-.2, a, b)
    if knee:
        for q in (-1, 1): s.prism('Frame', [(q*(YC-.2), -.85), (q*10.3, -.85), (q*11.15, -3.9), (q*(YC-.2), -3.9)], x-.16, x+.16, 'x'); s.prism('Frame', [(q*(YC-.2), -HT+.62), (q*10.4, -HT+.62), (q*11.1, -HT+3.0), (q*(YC-.2), -HT+3.0)], x-.16, x+.16, 'x')
def truss_module():
    s = Part('TrussModule'); L = 2*P
    for q in (-1, 1):
        y = q*YC; s.box('Truss', 0, L, y-.30, y+.30, -.34, .34); s.box('Truss', 0, L, y-.30, y+.30, -HT-.34, -HT+.34)
        s.beam('TrussLED', (.35, y, -HT+.3), (P-.35, y, -.3), .46, .52); s.beam('TrussLED', (P+.35, y, -.3), (L-.35, y, -HT+.3), .46, .52)
        for x, z, k in ((P, -.55, 1.5), (0, -HT+.55, 1.1)):
            for g in (-1, 1): s.prism('Truss', [(x-k, z+g*0+.3), (x+k, z+.3), (x+k*.55, z-.85 if z > -2 else z+.95), (x-k*.55, z-.85 if z > -2 else z+.95)], y+g*.31, y+g*.35, 'y')
        s.box('Rail', 0, L, *sorted((y+q*.75, y+q*.95)), -HT-.25, -HT+.10)                                       # 점검차 레일
        for x in (0, P): s.box('Rail', x-.1, x+.1, *sorted((y+q*.2, y+q*.95)), -HT-.40, -HT-.25)
    frame(s, 0); frame(s, P)
    for z, w in ((-.62, .24), (-HT-.1, .34)):
        for x in (0, P): s.beam('Frame', (x, -YC+.3, z), (x+P, 0, z), w); s.beam('Frame', (x, YC-.3, z), (x+P, 0, z), w)
    return s

# ── 트러스교: 120m 3경간 연속, 교각 위에서 아래로 깊어진다 ─────────────────────────
NT = 12
def depth(x):
    u = min(abs(x-SPAN_T), abs(x-2*SPAN_T)); return HT+7.2*max(0, 1-u/42.)**1.7
def truss_span():
    s = Part('TrussSpans'); p = SPAN_T/NT; N = 3*NT
    for i in range(N):
        x0, x1 = i*p, (i+1)*p; d0, d1 = depth(x0), depth(x1); up = i % 2 == 0
        for q in (-1, 1):
            y = q*YC; s.box('Truss', x0, x1, y-.32, y+.32, -.36, .36); s.beam('Truss', (x0, y, -d0), (x1, y, -d1), .64, .72); s.beam('TrussLED', (x0+.3, y, -d0+.3) if up else (x0+.3, y, -.3), (x1-.3, y, -.3) if up else (x1-.3, y, -d1+.3), .48, .56)
            if max(d0, d1) > HT+.6: s.beam('Truss', (x0, y, -HT), (x1, y, -HT), .4, .5)
            s.box('Rail', x0, x1, *sorted((y+q*.75, y+q*.95)), -HT-.25, -HT+.10)
        for z, w in ((-.62, .24), (-HT-.1, .34)): s.beam('Frame', (x0, -YC+.3, z), (x1, YC-.3, z), w); s.beam('Frame', (x0, YC-.3, z), (x1, -YC+.3, z), w)
    for i in range(N+1):
        x = i*p; d = depth(x); frame(s, x, -d)
        if d > HT+1.5: s.box('Frame', x-.2, x+.2, -YC, YC, -d-.3, -d+.3); [s.beam('Frame', (x, a*(YC-.3), -d+.2), (x, 0, -HT-.4), .28) for a in (-1, 1)]
    return s

# ── 주탑: 팔각 기둥 두 개를 위는 U자와 반원, 아래는 반원 가로보로 잇는다. 높이는 해수면 기준 ─────
def octa(x, y, hx, hy, z, cx=.75, cy=1.0): return [(x+a*hx-np.sign(a)*(cx if abs(b) == 1 and k else 0), y+b*hy-np.sign(b)*(0 if k else cy), z) for a, b, k in ((1, -1, 0), (1, 1, 0), (1, 1, 1), (-1, 1, 1), (-1, 1, 0), (-1, -1, 0), (-1, -1, 1), (1, -1, 1))]
def arch(s, m, half, lo, up, x0, x1, n=28):
    """y=-half..half 사이에서 아래 곡선 lo(y)와 위 곡선 up(y) 사이를 채운 두께 x0..x1의 가로보"""
    ys = [-half*cos(pi*i/n) for i in range(n+1)]; V = []
    for y in ys: V += [(x0, y, lo(y)), (x1, y, lo(y)), (x1, y, up(y)), (x0, y, up(y))]
    return s.add(m, V, [[i*4+j, i*4+(j+1) % 4, (i+1)*4+(j+1) % 4, (i+1)*4+j] for i in range(n) for j in range(4)]+[[3, 2, 1, 0], [n*4, n*4+1, n*4+2, n*4+3]])
def tower():
    s = Part('Pylon'); el = lambda y, c, r, k: c+k*r*sqrt(max(0, 1-(y/10.)**2)); hx = lambda z: 3.25-.75*(z-10.8)/101.2; T = ztop(250)
    for q in (-1, 1):
        y = q*YC; s.loft('Tower', [octa(0, y, hx(z), 2., z) for z in (10.8, 36, 62, 87, 111.9)]); s.loft('Tower', [octa(0, y, 2.42, 1.92, 111.9), octa(0, y, 2.42, 1.92, 112.1)], False); s.loft('Tower', [octa(0, y, 2.55, 2.05, 112.1), octa(0, y, 2.55, 2.05, 116.0), octa(0, y, 2.3, 1.8, 116.3)])
        s.box('Tower', -3.95, 3.95, y-2.7, y+2.7, 7.0, 7.35); s.box('Tower', -3.8, 3.8, y-2.55, y+2.55, 10.35, 10.8); s.loft('Tower', [octa(0, y, 3.3, 2.05, 7.3), octa(0, y, 3.3, 2.05, 10.4)])                    # 탑기부와 세로 보강판
        for i in range(9): x = -3.6+i*.9; [s.box('Tower', x-.05, x+.05, *sorted((y+a*2.0, y+a*2.55)), 7.35, 10.35) for a in (-1, 1)]
        for i in range(6): v = y-2.2+i*.88; [s.box('Tower', *sorted((a*3.2, a*3.75)), v-.05, v+.05, 7.35, 10.35) for a in (-1, 1)]
        for z in (26., 62.5, 75., 87.3, 99.5): s.loft('Truss', [octa(0, y, hx(z)+.012, 2.012, z-.05), octa(0, y, hx(z)+.012, 2.012, z+.05)], False)                                                              # 블록 이음
        # 케이블이 드나드는 새들 덮개와 정상부 난간, 항공장애등
        for a in (-1, 1): s.beam('Tower', (a*2.3, y, ZIP+.1), (a*3.6, y, ZIP-.55), 1.5, 1.7); s.beam('Dark', (a*3.5, y, ZIP-.50), (a*3.66, y, ZIP-.58), 1.1, 1.2)
        for h in (.55, 1.1):
            for a, b in (((-2.3, -1.8), (2.3, -1.8)), ((2.3, -1.8), (2.3, 1.8)), ((2.3, 1.8), (-2.3, 1.8)), ((-2.3, 1.8), (-2.3, -1.8))): s.beam('Rail', (a[0], y+a[1], 116.3+h), (b[0], y+b[1], 116.3+h), .06)
        for a in (-2.3, 0, 2.3):
            for b in (-1.8, 1.8): s.beam('Rail', (a, y+b, 116.2), (a, y+b, 117.4), .07)
        s.beam('Pole', (0, y, 116.2), (0, y, 118.6), .10); s.beam('Pole', (1.4, y, 116.2), (1.4, y, 120.0), .06)
        for a in (-1.9, 1.9): s.beam('Beacon', (a, y, 116.3), (a, y, 116.9), .42, sides=8)
        s.beam('Beacon', (0, y+q*2.02, 64.), (0, y+q*2.4, 64.), .4, sides=8)
        # 보강트러스 높이의 육각 덮개(윈드슈)와 상층 점검 발판
        a, b = sorted((y+q*1.0, y+q*2.42)); s.prism('Tower', [(-5.3, T-4.0), (-3.7, T-7.0), (3.7, T-7.0), (5.3, T-4.0), (3.7, T-1.2), (-3.7, T-1.2)], a, b, 'y')
        z = T+ROAD-.35; ring = [(-6.4, 9.4), (-6.4, 13.0), (-4.2, 16.4), (4.2, 16.4), (6.4, 13.0), (6.4, 9.4)]; s.prism('Frame', [(v[0], q*v[1]) for v in ring], z-.35, z, 'z')
        for (x0, y0), (x1, y1) in zip(ring[:-1], ring[1:]):
            for h in (.6, 1.15): s.beam('Rail', (x0, q*y0, z+h), (x1, q*y1, z+h), .07)
            n = max(2, int(hypot(x1-x0, y1-y0)/1.2)); [s.beam('Rail', (x0+(x1-x0)*i/n, q*(y0+(y1-y0)*i/n), z), (x0+(x1-x0)*i/n, q*(y0+(y1-y0)*i/n), z+1.15), .07) for i in range(n)]
        for x in (-4.2, -1.4, 1.4, 4.2): s.beam('Frame', (x, q*14.0, z-3.0), (x, q*16.2, z-.35), .25, .3)
        for i, z in enumerate(np.arange(48.5, 111, 2.9)): s.box('Dark', -.03, .03, *sorted((y-q*2.0, y-q*2.03)), z, z+.02)
    arch(s, 'Tower', 10.05, lambda y: el(y, 87.3, 8.8, 1), lambda y: el(y, 110.0, 8.7, -1), -2.05, 2.05); arch(s, 'Tower', 10.05, lambda y: el(y, 22.6, 9.6, 1), lambda y: 35.6, -2.35, 2.35)
    for q in (-1, 1): s.box('Tower', -2.0, 2.0, *sorted((q*6.2, q*9.8)), 35.6, T-HT-.55)                                                                                                                        # 받침
    for x in (-1.9, 1.9): [s.beam('Rail', (x, -4.5, 101.6+h), (x, 4.5, 101.6+h), .06) for h in (.5, 1.)]
    # 기초: 강재 케이슨으로 두른 콘크리트 섬
    s.box('Concrete', -23, 23, -35.5, 35.5, -4, 6.6); s.box('Concrete', -23.2, 23.2, -35.7, 35.7, 6.15, 6.95)
    for q in (-1, 1): s.loft('Concrete', [[(-6.5, q*YC-5.5, 6.9), (6.5, q*YC-5.5, 6.9), (6.5, q*YC+5.5, 6.9), (-6.5, q*YC+5.5, 6.9)], [(-5, q*YC-4, 7.05), (5, q*YC-4, 7.05), (5, q*YC+4, 7.05), (-5, q*YC+4, 7.05)]]); s.box('Concrete', *sorted((q*9, q*15)), -5, 5, 6.9, 8.1); s.box('Concrete', *sorted((q*10, q*14)), -4, 4, 8.1, 8.8)
    for k in range(8):
        y = -31.5+k*9; [s.box('Dark', *sorted((a*23, a*23.45)), y-.7, y+.7, .3, 1.5) for a in (-1, 1)]; [s.box('Dark', *sorted((a*23.18, a*23.21)), y-.25, y+.25, 4.4, 5.3) for a in (-1, 1)]
    for k in range(5): x = -19+k*9.5; [s.box('Dark', x-.7, x+.7, *sorted((a*35.5, a*35.95)), .3, 1.5) for a in (-1, 1)]; [s.box('Dark', x-.25, x+.25, *sorted((a*35.68, a*35.71)), 4.4, 5.3) for a in (-1, 1)]
    for a in (-1, 1):
        for b in (-1, 1): s.beam('Pole', (a*22.2, b*34.7, 6.9), (a*22.2, b*34.7, 9.6), .16); s.beam('Lamp', (a*22.2, b*34.7, 9.6), (a*22.2, b*34.7, 10.0), .4, sides=8)
    return s

# ── 앵커블록: 날개 모양 벽 두 장과 그 사이 받침, 지붕 쪽 경사면은 유리·패널 격자 ─────────
def anchorage():
    """+x쪽 앵커블록. 원점은 중앙경간 중심"""
    s = Part('Anchorage'); Z0, Z1 = 6.5, 49.4; xf = lambda z: 425+14.*(z-Z0)/42.9; xb = lambda z: 479-28.5*(z-Z0)/42.9; yo = lambda z: 14.8+5.4*(Z1-z)/42.9
    for q in (-1, 1):
        R = [[(xf(z), q*10.7, z), (xb(z), q*10.7, z), (xb(z), q*yo(z), z), (xf(z), q*yo(z), z)] for z in (Z0, 20, 34, 46.6)]; R += [[(xf(46.6)+a, q*10.7, z), (xb(z)-b, q*10.7, z), (xb(z)-b, q*(yo(z)-c), z), (xf(46.6)+a, q*(yo(z)-c), z)] for z, a, b, c in ((48.0, .5, 0, .1), (48.9, 1.6, .5, .3), (49.4, 3.4, 1.6, .7))]
        s.loft('Anchor', R); s.box('Dark', 440.2, 441.2, *sorted((q*11.3, q*12.7)), 47.0, 48.6)
        n = 19
        for i in range(n):                                                                       # 바깥면의 수평 띠: 밤에 미디어 파사드가 켜진다
            a, b = Z0+1.2+(i+.12)*2.1, Z0+1.2+(i+.80)*2.1
            s.loft('Facade', [[(xf(z)+1.0, q*(yo(z)-.1), z), (xb(z)-1.3, q*(yo(z)-.1), z), (xb(z)-1.3, q*(yo(z)+.10), z), (xf(z)+1.0, q*(yo(z)+.10), z)] for z in (a, b)])
        nz, ny = 17, 4
        for i in range(nz):                                                                      # 경사면 패널
            for j in range(ny):
                a, b = Z0+1+(i+.05)*2.42, Z0+1+(i+.95)*2.42; f = lambda z, t: q*(10.9+(yo(z)-11.1)*t); t0, t1 = (j+.05)/ny, (j+.95)/ny
                s.loft('Facade', [[(xb(z)+d, f(z, t), z) for z, t in ((a, t0), (a, t1), (b, t1), (b, t0))] for d in (-.05, .12)])
    T = ztop(455); s.box('Anchor', 429, 474, -10.8, 10.8, Z0, 21); s.box('Anchor', 431, 462, -10.8, 10.8, 21, T-HT-1.6)
    for y in (-7.2, 0, 7.2): s.box('Concrete', 428.9, 429.0, y-3.1, y+3.1, 9.0, 18.8); s.box('Concrete', 430.9, 431.0, y-3.1, y+3.1, 22.6, 32.5)
    s.box('Dark', 428.8, 428.95, -1.1, 1.1, 6.6, 9.4); s.box('Anchor', 428.4, 429.2, -10.8, 10.8, 20.4, 21.1)
    for q in (-1, 1): s.box('Anchor', 470, 492, *sorted((q*6.0, q*14.5)), 5, 15.0)
    s.box('Anchor', 474, 490, -6, 6, 5, 11)
    # 하층 도로 입구의 콘크리트 문틀
    for x in (446.5, 463.5):
        t = ztop(x)
        for q in (-1, 1): s.box('Anchor', x-1, x+1, *sorted((q*9.35, q*10.75)), t+LOW-1.0, t-1.1); s.prism('Anchor', [(q*9.4, t-3.2), (q*9.4, t-1.1), (q*7.2, t-1.1)], x-1, x+1, 'x')
    s.box('Concrete', 405, 492, -38.5, 38.5, -4, 5.6); s.box('Concrete', 404.8, 492.2, -38.7, 38.7, 5.2, 6.0); s.box('Concrete', 420, 484, -25, 25, 5.8, 6.6)
    for k in range(9): y = -34+k*8.5; [s.box('Dark', *sorted((x, x+a*.45)), y-.7, y+.7, .3, 1.5) for x, a in ((405, -1), (492, 1))]
    for k in range(9): x = 410+k*9.6; [s.box('Dark', x-.7, x+.7, *sorted((a*38.5, a*38.95)), .3, 1.5) for a in (-1, 1)]
    for x in (406, 491):
        for b in (-1, 1): s.beam('Pole', (x, b*37.6, 5.9), (x, b*37.6, 8.8), .16); s.beam('Lamp', (x, b*37.6, 8.8), (x, b*37.6, 9.2), .4, sides=8)
    return s

# ── 교각 ─────────────────────────────────────────────────────────────
def cap(s, zt, y, h, w): s.box('Pier', -w/2, w/2, -y, y, zt-h, zt)
def pier_truss(name, zt, base):
    s = Part(name); y = 10.6; el = lambda v: zt-2.4-6.0*(1-sqrt(max(0, 1-(v/(y-1.9))**2)))
    for q in (-1, 1): s.beam('Pier', (0, q*y, base), (0, q*y, zt-.01), 4.2, sides=20); s.box('Dark', -.8, .8, *sorted((q*11.3, q*12.7)), zt, zt+.42)
    arch(s, 'Pier', y-1.8, el, lambda v: zt, -1.7, 1.7, 20); s.box('Pier', -2.1, 2.1, -13.4, 13.4, zt-1.5, zt)
    if base < 6: s.box('Concrete', -8, 8, -18, 18, -4, 4.6); s.box('Concrete', -8.2, 8.2, -18.2, 18.2, 4.2, 5.0)
    return s
def pier_viaduct(name, d, ground):
    """복층 강상자형교 교각. 두 기둥 사이로 하층 도로가 지난다. 원점은 해수면"""
    s = Part(name); t = ztop(d); up, lo = t+ROAD-3.15, t+LOW-3.15; y = 11.4; g = ground
    for q in (-1, 1): s.beam('Pier', (0, q*y, g), (0, q*y, up), 3.2, sides=16)
    arch(s, 'Pier', y-1.4, lambda v: up-1.7-1.8*(1-sqrt(max(0, 1-(v/(y-1.4))**2))), lambda v: up, -1.4, 1.4, 14)
    if lo-3 > g+1: arch(s, 'Pier', y-1.4, lambda v: lo-1.8-min(4., lo-2-g)*(1-sqrt(max(0, 1-(v/(y-1.4))**2))), lambda v: lo, -1.4, 1.4, 18)
    else: s.box('Pier', -1.4, 1.4, -y, y, min(g, lo-1), lo)
    if g < 5: s.box('Concrete', -6.5, 6.5, -17, 17, -4, 3.6); s.box('Concrete', -6.7, 6.7, -17.2, 17.2, 3.2, 4.2)
    return s

# ── 주케이블(지름 60.7cm)과 행어(격점마다 로프 4가닥), 케이블밴드 ───────────────────────
NODES = [-246+i*P for i in range(1, NMAIN)]+[q*(254+i*P) for q in (-1, 1) for i in range(1, NSIDE)]
def cables():
    s = Part('Cables'); r = .607/2
    for q in (-1, 1):
        y = q*YC; s.tube('Cable', [(x, y, zcable(x)) for x in np.linspace(-250, 250, 81)], r, 12)
        for a in (-1, 1): s.tube('Cable', [(a*x, y, zcable(x)) for x in np.linspace(250, 444, 33)], r, 12)
        for e in (-.36, .36):                                                                     # 점검용 손잡이 줄
            s.tube('Rail', [(x, y+e, zcable(x)+1.25) for x in np.linspace(-247, 247, 53)], .018, 5); [s.tube('Rail', [(a*x, y+e, zcable(x)+1.25) for x in np.linspace(253, 441, 23)], .018, 5) for a in (-1, 1)]
    return s
def hangers():
    s = Part('Hangers')
    for x in NODES:
        zc, zt = zcable(x), ztop(x)+.40
        for q in (-1, 1):
            for dx in (-.30, .30):
                for dy in (-.33, .33): s.beam('Hanger', (x+dx, q*YC+dy, zt), (x+dx, q*YC+dy, zc-.02), .061, sides=6)
    for q in (-1, 1):                                                                             # 중앙 스테이
        for a in (-1, 1): s.beam('Hanger', (a*.4, q*YC, zcable(0)-.2), (a*P*.9, q*YC, ztop(0)+.4), .066, sides=6)
    return s
def band():
    s = Part('CableBand'); s.beam('Cable', (-.85, 0, 0), (.85, 0, 0), .78, sides=14)
    for x in (-.30, .30): s.beam('Cable', (x-.12, 0, 0), (x+.12, 0, 0), .92, sides=14)
    s.box('Cable', -.8, .8, -.5, .5, -.05, .05); s.box('Cable', -.8, .8, -.07, .07, -.52, .52)
    for y in (-.36, .36): s.beam('Rail', (0, y, .2), (0, y, 1.25), .05)
    return s
def lamp():
    """상층 가로등. 원점은 노면 높이, 팔은 +y 방향"""
    s = Part('StreetLamp'); s.beam('Pole', (0, 0, -.3), (0, 0, .5), .34); s.beam('Pole', (0, 0, .3), (0, 0, 9.6), .17, sides=8); s.beam('Pole', (0, 0, 9.5), (0, 1.9, 10.1), .10, sides=6); s.box('Pole', -.17, .17, 1.7, 2.65, 10.05, 10.22); s.box('Lamp', -.13, .13, 1.85, 2.6, 9.99, 10.05); return s
def traveler():
    """보강트러스 아래 점검차"""
    s = Part('Traveler'); b = 1.3
    for x in (-b, b):
        for z in (0, -1.6): s.box('Rail', x-.07, x+.07, -13.4, 13.4, z-.07, z+.07)
        for i in range(14): y = -13.4+i*26.8/14; s.beam('Rail', (x, y, -1.6 if i % 2 else 0), (x, y+26.8/14, 0 if i % 2 else -1.6), .07); s.beam('Rail', (x, y, -1.6), (x, y, 0), .06)
    s.box('Frame', -b, b, -13.4, 13.4, -1.62, -1.56)
    for q in (-1, 1):
        for x in (-b, b): s.beam('Rail', (x, q*13.3, 0), (x, q*13.3, 9.2), .10); s.beam('Rail', (x, q*14.6, -1.6), (x, q*14.6, 9.2), .10)
        for i in range(6): z = -1.6+i*1.8; s.beam('Rail', (-b, q*14.6, z), (b, q*14.6, z+1.8), .07); s.beam('Rail', (b, q*14.6, z), (-b, q*14.6, z+1.8), .07); s.box('Frame', -b, b, *sorted((q*13.3, q*14.6)), z-.03, z+.03)
    return s
def joint():
    s = Part('ExpansionJoint')
    for lv in (ROAD, LOW): s.box('Dark', -.55, .55, -8.7, 8.7, lv, lv+.03); [s.box('Rail', x-.03, x+.03, -8.7, 8.7, lv+.03, lv+.05) for x in np.linspace(-.42, .42, 6)]
    return s

# ── 접속교: 선형을 따라 밀어낸 복층 강상자형교 ─────────────────────────────────
def viaduct(sign):
    s = Part('Viaduct_'+('NE' if sign > 0 else 'SW')); end = PATH[sign][1][-1]; bend = 1170 if sign > 0 else 1055
    D = sorted(set([X_TR1+.6]+list(np.arange(X_TR1+30, bend, 30.))+list(np.arange(bend, end-4, 9.))+[end])); F = [at(sign, d) for d in D]
    def sweep(m, sec, lv, a=0, b=None):
        R = []
        for (x, y, z, h) in F[a:b]: R.append([(x-sin(h)*v, y+cos(h)*v, z+lv+w) for v, w in sec])
        s.loft(m, R)
    rect = lambda y0, y1, z0, z1: [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
    for lv in (ROAD, LOW):
        sweep('DeckSteel', [(-9.2, -.10), (-9.2, -.45), (-6.6, -.75), (6.6, -.75), (9.2, -.45), (9.2, -.10)], lv); sweep('Asphalt', rect(-8.75, 8.75, -.10, 0), lv)
        for y in (-4.6, 4.6): sweep('DeckSteel', [(y-1.5, -.6), (y-1.3, -3.0), (y+1.3, -3.0), (y+1.5, -.6)], lv)
        for y in (-7., 7.): sweep('Marking', rect(y-.09, y+.09, 0, .02), lv)
        for q in (-1, 1): sweep('Pier', rect(q*8.95-.2, q*8.95+.2, -.1, .28), lv); [sweep('Rail', rect(q*8.95-.045, q*8.95+.045, r-.045, r+.045), lv) for r in (.45, .75, 1.05)]
    for d in np.arange(X_TR1+2, end, 3.):
        x, y, z, h = at(sign, d); R = lambda v, w, e, lv: (x-sin(h)*v+cos(h)*e, y+cos(h)*v+sin(h)*e, z+lv+w)
        for lv in (ROAD, LOW): [s.beam('Rail', R(q*9.07, .2, 0, lv), R(q*9.07, 1.08, 0, lv), .12) for q in (-1, 1)]
    for d in np.arange(X_TR1+8, end-10, 2*P):
        F = [at(sign, d), at(sign, d+8)]
        for lv in (ROAD, LOW): [sweep('Marking', rect(y-.075, y+.075, 0, .02), lv) for y in (-3.5, 0, 3.5)]
    return s
def gantry():
    s = Part('SignGantry'); s.beam('Pole', (0, -10.2, -2), (0, -10.2, 7.2), .35, sides=10); s.beam('Pole', (0, 10.2, -2), (0, 10.2, 7.2), .35, sides=10)
    for z in (6.2, 7.2): s.beam('Pole', (0, -10.2, z), (0, 10.2, z), .16)
    for i in range(14): y = -10.2+i*20.4/14; s.beam('Pole', (0, y, 6.2+(i % 2)), (0, y+20.4/14, 7.2-(i % 2)), .08)
    for y in (-5.2, 0, 5.2): s.box('Sign', -.12, -.02, y-2.0, y+2.0, 5.4, 7.7); s.box('Sign', .02, .12, y-2.0, y+2.0, 5.4, 7.7); s.box('Marking', .12, .14, y-1.5, y+1.5, 7.0, 7.2); s.box('Marking', .12, .14, y-1.1, y+.9, 6.2, 6.5)
    return s

# ── 조립: 반복 부재는 같은 메시를 공유한다 ─────────────────────────────────────
t0 = time.time(); L2 = 2*P; TM, DM, DT, TS = truss_module().mesh(), deck('DeckModule', L2).mesh(), deck('DeckPlain', L2, walk=False).mesh(), truss_span().mesh()
EF = Part('EndFrame'); frame(EF, 0); EF = EF.mesh(); JT = joint().mesh()
def straight(name, me, x0, L, base):
    z0, z1 = ztop(x0), ztop(x0+L); return place(name, me, (x0, 0, z0), 0, -atan2(z1-z0, L), (L/base, 1, 1))
for x0, n in ((-246., NMAIN//2), (254., NSIDE//2), (-254.-SIDE+(SIDE-NSIDE*P), NSIDE//2)):
    for i in range(n): straight('TrussModule', TM, x0+i*L2, L2, L2); straight('DeckModule', DM, x0+i*L2, L2, L2)
    for x in (x0, x0+n*L2): place('EndFrame', EF, (x, 0, ztop(x)))
E1 = 254+NSIDE*P
for q in (-1, 1):
    a = -254. if q < 0 else 246.; straight('DeckPlain', DT, a, 8., L2); [place('ExpansionJoint', JT, (x, 0, ztop(x))) for x in (a+.6, a+7.4)]
    n = 2; L = (X_TR0-E1)/n
    for i in range(n): straight('DeckPlain', DT, (E1+i*L) if q > 0 else (-X_TR0+i*L), L, L2)
    for i in range(18): x = X_TR0+i*20. if q > 0 else -X_TR1+i*20.; straight('DeckModule', DM, x, 20., L2)
    sl = -atan2(ztop(X_TR1)-ztop(X_TR0), 3*SPAN_T); place('TrussSpans', TS, (q*X_TR0, 0, ztop(X_TR0)), 0 if q > 0 else pi, sl)
    for x in (E1+.7, X_TR0+.7, X_TR1): place('ExpansionJoint', JT, (q*x, 0, ztop(x)))
PY, AN = tower().mesh(), anchorage().mesh()
for q, r in ((1, 0), (-1, pi)): place('Pylon', PY, (q*250, 0, 0), r); place('Anchorage', AN, (0, 0, 0), r)
CB, LP, TV, SG = band().mesh(), lamp().mesh(), traveler().mesh(), gantry().mesh(); place('Cables', cables().mesh()); place('Hangers', hangers().mesh())
for x in NODES:
    for q in (-1, 1): place('CableBand', CB, (x, q*YC, zcable(x)), 0, -atan2(zcable(x+.5)-zcable(x-.5), 1))
for x in (-250-11, -250+11, 250-11, 250+11): place('Traveler', TV, (x, 0, ztop(x)-HT-.9))
for k, (d, zt) in enumerate(((X_TR0+1, ztop(X_TR0)-HT-.92), (X_TR0+120, ztop(606)-depth(120)-.80), (X_TR0+240, ztop(726)-depth(120)-.80), (X_TR1+.6, ztop(X_TR1)+LOW-3.45))):
    m = pier_truss(f'PierTruss{k}', zt, 14.9 if k == 0 else 4.9).mesh(); [place(f'PierTruss{k}', m, (q*d, 0, 0), 0 if q > 0 else pi) for q in (-1, 1)]
UP = Part('EndPortal'); a, b = ztop(X_TR1)+LOW-3.45, ztop(X_TR1)+ROAD-3.1; [UP.box('Pier', .6, 2.2, *sorted((q*9.6, q*11.4)), a, b) for q in (-1, 1)]; UP.box('Pier', .6, 2.2, -11.4, 11.4, b-1.3, b); UP = UP.mesh()
for q in (-1, 1): place('EndPortal', UP, (q*X_TR1, 0, 0), 0 if q > 0 else pi)
LAND_D = {+1: 2140, -1: 1880}                                                     # 이 거리부터는 뭍 위
for q in (-1, 1):
    end = PATH[q][1][-1]; place('Viaduct', viaduct(q).mesh())
    for i, d in enumerate(np.arange(X_TR1+60, end-8, 60.)): x, y, z, h = at(q, d); place('PierViaduct', pier_viaduct(f'PierViaduct_{q}_{i}', d, 3.0 if d > LAND_D[q]+400 else 4.1).mesh(), (x, y, 0), h)
    k = 0
    for i, d in enumerate(np.arange(14.2, end-5, 28.4)):
        if abs(d-250) < 7: d += 9
        x, y, z, h = at(q, d); side = 1 if (i+(q > 0)) % 2 else -1; place('StreetLamp', LP, (x-sin(h)*side*9.45, y+cos(h)*side*9.45, z+ROAD), h+(pi if side > 0 else 0))
    for d in ((1000, 1500) if q > 0 else (930,)): x, y, z, h = at(q, d); place('SignGantry', SG, (x, y, z+ROAD), h)
objs = list(BRIDGE.objects); bpy.context.view_layer.update()
tr = {}; [tr.__setitem__(o.data.name, sum(len(p.vertices)-2 for p in o.data.polygons)) for o in objs if o.data.name not in tr]
co = np.array([v for o in objs for v in (np.array(o.bound_box) @ np.array(o.matrix_world.to_3x3()).T+np.array(o.matrix_world.translation))])
print('objects', len(objs), 'meshes', len(tr), 'unique tris', sum(tr.values()), 'drawn tris', sum(tr[o.data.name] for o in objs), 'z', co[:, 2].min().round(2), co[:, 2].max().round(2), 'x', co[:, 0].min().round(), co[:, 0].max().round(), 'panel', round(P, 3), 'cable mid', zcable(0), 'deck mid', round(ztop(0)+ROAD, 2), 'clear', round(min(ztop(250), ztop(0))-HT-.5, 2), round(time.time()-t0, 1), 's', flush=True)
print(sorted(tr.items(), key=lambda a: -a[1])[:12])

# ── 주변 지형 자료 (OpenStreetMap 해안선·건물 높이를 다리 축 좌표로 옮겨 단순화, © OpenStreetMap contributors, ODbL) ───
COAST_W = [(-4414, -2707), (-4341, -2718), (-4353, -2800), (-4421, -2788), (-4311, -2822), (-4362, -2867), (-4266, -2883), (-4273, -2841), (-4212, -2825), (-4117, -2842), (-4103, -2688), (-3840, -2630), (-3903, -2562), (-3764, -2592), (-3783, -2560), (-3740, -2573), (-3650, -2519), (-3467, -2544), (-3343, -2454), (-3288, -2473), (-3195, -2397), (-3022, -2345), (-2879, -2139), (-2768, -2108), (-2693, -2140), (-2652, -2107), (-2634, -1986), (-2366, -1943), (-2337, -1787), (-2361, -1760), (-2271, -1604), (-2266, -1462), (-2184, -1411), (-2234, -1330), (-2207, -1254), (-2078, -1178), (-1976, -891), (-1889, -847), (-1840, -875), (-1863, -759), (-1738, -681), (-1725, -538), (-1629, -532), (-1591, -493), (-1582, -398), (-1526, -371), (-1491, -275), (-1326, -260), (-1292, -224), (-1343, -250), (-1789, -246), (-1694, -270), (-1691, -325), (-1807, -314), (-1811, -263), (-1981, -271), (-2067, -323), (-2100, -293), (-2072, -332), (-2140, -392), (-2249, -396), (-2255, -278), (-2549, -274), (-2689, -315), (-2554, -259), (-1872, -234), (-1875, -188), (-1785, -182), (-1835, 415), (-1981, 483), (-2221, 476), (-2222, 502), (-1932, 520), (-1843, 490), (-1637, 317), (-1595, 368), (-1754, 531), (-1413, 516), (-1417, 469), (-1525, 451), (-1539, 478), (-1531, 448), (-1286, 475), (-1118, 350), (-557, 772), (-682, 984), (-592, 1058), (-365, 1145), (23, 1162), (359, 1069), (498, 934), (377, 772), (573, 615), (549, 572), (663, 330), (749, 290), (683, 329), (583, 578), (605, 609), (878, 418), (855, 353), (733, 394), (981, 309), (1141, 168), (1256, 180), (1331, 266), (1613, 1249), (1589, 1621), (1952, 2381), (2050, 2730), (2153, 2883), (2495, 3193)]
COAST_E = [(2491, 2999), (2185, 2625), (2142, 2327), (1755, 1517), (1756, 660), (1779, 650), (1779, 704), (1895, 631), (1880, 532), (1782, 548), (1780, 608), (1742, 618), (1770, 588), (1700, 206), (1734, 216), (1758, 376), (1923, 351), (1949, 317), (1923, 148), (1888, 119), (1886, -99), (1688, -98), (1697, -31), (1633, 22), (1677, -37), (1668, -99), (1547, -371), (1701, -793), (1855, -815), (1841, -759), (2019, -689), (2470, -938), (2462, -968), (2226, -891), (2051, -964), (1986, -928), (1955, -1012), (1792, -1098), (1778, -1169), (1909, -1328), (2136, -1232), (2279, -1250), (2376, -1204), (2473, -1230), (2917, -1493), (3284, -1819), (3426, -2015), (3381, -2046), (3494, -2070), (3473, -2162), (3480, -2212), (3524, -2229), (3517, -2282), (3440, -2224), (3426, -2245), (3515, -2379), (3566, -2863), (3779, -3171), (4109, -3271), (4413, -3220), (4551, -3280), (4854, -3536), (4852, -3602), (5019, -3646), (5162, -3590), (5318, -3616)]
BEACH_G = dict(sea=[(-682, 984), (-592, 1058), (-430, 1133), (-300, 1152), (-100, 1168), (23, 1162), (140, 1140), (255, 1113), (359, 1069), (430, 1010), (498, 934)], land=[(-716, 1000), (-674, 1060), (-503, 1151), (-300, 1192), (-100, 1206), (30, 1218), (150, 1214), (281, 1189), (410, 1122), (531, 1044), (545, 960)])
BEACH_H = dict(sea=[(2376, -1204), (2473, -1230), (2595, -1287), (2757, -1379), (2917, -1493), (3069, -1611), (3284, -1819), (3426, -2015)], land=[(2405, -1125), (2509, -1136), (2640, -1190), (2825, -1285), (2990, -1412), (3120, -1519), (3340, -1740), (3503, -2040)])
PEAKS = [('장산', 634, 5172, 2146), ('옥녀봉', 370, 4981, 769), ('이산봉', 238, 4432, 325), ('중봉', 401, 4752, 1131), ('봉대산', 148, 3046, -225), ('봉대산 북', 169, 3231, 101), ('금련산', 415, -500, 3443), ('황령산', 427, -1609, 4116), ('사자봉', 392, -2043, 3979), ('갈미봉', 269, -2232, 3423), ('행경산', 347, -1268, 4831), ('백산', 126, 1242, 1509), ('진조말산', 71, 1140, 663), ('장산봉', 224, -2835, -1482), ('해파랑봉', 127, -2096, -748), ('비룡산', 105, -3510, -97), ('봉오리산', 173, -4084, -502), ('신선대', 180, -5186, -1142), ('배산', 256, 1186, 4683), ('천제산', 140, -3925, 2297), ('와우산', 166, 5210, -2982), ('동백섬', 53, 2006, -1159), ('신곡산', 198, 5982, -2575), ('금용산', 150, -937, 8207), ('샘물터산', 105, -4135, 1699), ('묘봉', 133, -3390, 3392)]
# 실제 높이가 기록된 건물: 중심 x, y, 너비, 깊이, 높이, 방향
TALL = [[2565, -921, 94, 36, 77, 2.6], [2973, -1271, 71, 36, 60, 2.51], [2855, -1181, 50, 43, 59, 0.48], [-1716, 1166, 35, 36, 153, 0.36], [-1766, 1172, 34, 36, 153, 2.48], [1721, 2146, 71, 13, 70, 2.68], [1768, 2105, 26, 13, 69, 1.15], [-2073, 1460, 33, 28, 82, 2.28], [-2022, 1437, 28, 34, 84, 0.69], [-2092, 1408, 32, 27, 70, 2.26], [-2033, 1388, 38, 29, 69, 2.25], [-2133, 1426, 34, 24, 68, 0.67], [-1940, 1405, 24, 18, 69, 2.12], [-1919, 1391, 26, 18, 136, 0.56], [-1863, 1373, 26, 27, 124, 0.57], [1577, 1207, 33, 16, 27, 1.11], [1527, 1091, 32, 35, 78, 0.4], [1522, 1039, 56, 18, 18, 1.21], [1460, 1020, 25, 19, 70, 2.74], [1495, 1000, 32, 36, 78, 0.38], [1423, 946, 49, 32, 101, 0.55], [-1925, 1669, 49, 40, 102, 1.77], [-1958, 1602, 64, 40, 102, 1.77], [-1990, 1528, 48, 39, 102, 1.78], [-1783, 1780, 41, 47, 111, 0.49], [-1800, 1697, 43, 48, 111, 0.45], [-1816, 1624, 43, 37, 105, 1.84], [-1863, 1490, 42, 37, 105, 1.82], [-1840, 1563, 41, 37, 105, 1.84], [-1783, 1839, 29, 44, 111, 0.67], [-617, 1576, 68, 49, 51, 0.46], [1359, 786, 32, 30, 85, 0.34], [1314, 824, 50, 31, 85, 1.88], [1335, 889, 45, 15, 73, 0.33], [1416, 751, 32, 18, 85, 0.34], [1396, 681, 32, 18, 85, 0.34], [1374, 620, 34, 31, 85, 0.33], [1331, 634, 27, 29, 85, 1.94], [1334, 720, 31, 51, 85, 0.31], [1312, 386, 39, 46, 104, 0.14], [1282, 429, 36, 43, 104, 0.23], [1299, 477, 36, 39, 104, 1.27], [1344, 494, 37, 35, 101, 1.36], [1325, 563, 30, 30, 104, 2.87], [1357, 537, 26, 33, 104, 1.28], [1909, 1107, 39, 39, 187, 2.38], [1884, 1181, 40, 38, 187, 2.3], [1983, 1086, 56, 33, 179, 2.81], [2007, 1155, 57, 35, 44, 2.82], [2050, 1148, 40, 31, 44, 1.24], [2096, 1490, 221, 131, 97, 2.84], [2243, 1453, 114, 66, 60, 1.26], [-2292, 1394, 90, 27, 78, 2.74], [1622, -352, 80, 61, 206, 1.56], [1687, -345, 53, 66, 29, 2.35], [1784, -296, 115, 43, 46, 0.33], [1775, -235, 85, 61, 273, 2.11], [1668, -272, 82, 48, 293, 1.89], [1692, -225, 59, 46, 170, 2.0], [1820, -403, 89, 79, 48, 1.89], [1966, -499, 72, 68, 300, 2.82], [1852, -511, 70, 67, 268, 1.07], [1925, -397, 70, 65, 284, 2.89], [1766, -572, 66, 25, 92, 0.38], [1694, -602, 57, 40, 130, 0.38], [1719, -416, 40, 38, 99, 2.66], [1736, -464, 40, 38, 99, 2.64], [1655, -493, 45, 37, 134, 2.53], [1637, -441, 46, 38, 134, 1.26], [1746, -520, 55, 37, 163, 0.32], [1672, -547, 43, 40, 163, 0.37], [2005, 91, 89, 26, 13, 1.43], [2011, 508, 33, 35, 158, 0.69], [1951, 520, 41, 42, 158, 1.39], [1706, -679, 37, 37, 158, 1.89], [1747, -747, 38, 38, 158, 1.9], [1777, -697, 37, 38, 158, 0.32], [1820, -689, 35, 42, 156, 1.93], [1803, -642, 39, 36, 52, 0.37], [1876, -637, 76, 52, 108, 2.78], [1946, -637, 40, 31, 131, 1.5], [1918, -604, 39, 35, 131, 1.89], [1993, -577, 75, 40, 24, 0.35], [2014, -629, 81, 26, 144, 0.34], [2135, -535, 134, 48, 72, 0.34], [2140, -648, 48, 30, 137, 2.65], [2101, -619, 41, 38, 137, 0.37], [2212, -592, 55, 38, 27, 1.92], [2194, -693, 89, 15, 94, 0.33], [2257, -715, 65, 13, 94, 1.92], [2326, -671, 36, 34, 124, 1.94], [2390, -705, 39, 34, 137, 1.96], [2395, -639, 36, 34, 130, 1.96], [2384, -775, 39, 34, 130, 1.93], [-2055, 445, 36, 33, 121, 0.79], [-2124, 443, 49, 21, 92, 0.04], [-2195, 442, 39, 51, 92, 1.63], [-2051, 354, 35, 38, 121, 2.38], [-2123, 350, 64, 20, 92, 0.06], [-2190, 349, 49, 39, 92, 0.05], [-2049, 263, 41, 37, 121, 0.85], [-2120, 260, 67, 22, 92, 0.05], [-2186, 259, 50, 39, 92, 0.08], [2064, 1335, 55, 56, 132, 0.47], [2046, 1276, 58, 54, 132, 0.4], [2024, 1224, 42, 60, 80, 1.26], [2074, -201, 50, 42, 76, 0.33], [2933, -1209, 52, 37, 62, 2.02], [2563, -714, 57, 27, 131, 2.65], [2513, -736, 41, 43, 143, 2.25], [2833, -1133, 31, 30, 79, 0.47], [-537, 1509, 31, 32, 85, 2.84], [-497, 1540, 51, 35, 85, 0.49], [130, 1691, 47, 33, 106, 2.92], [41, 1671, 32, 44, 100, 1.22], [64, 1617, 32, 44, 123, 1.22], [93, 1563, 32, 44, 123, 1.22], [111, 1509, 39, 33, 100, 2.69], [131, 1459, 48, 29, 97, 2.13], [2332, 1369, 41, 35, 120, 2.04], [2374, 1351, 41, 35, 120, 2.04], [91, 2006, 30, 12, 68, 0.52], [2483, -877, 48, 22, 153, 2.35], [2516, -840, 22, 34, 163, 2.93], [2486, -795, 60, 23, 167, 2.3], [77, 1907, 40, 39, 77, 2.08], [1384, 871, 50, 29, 85, 1.87], [1432, 838, 50, 29, 85, 1.87], [-1926, 365, 45, 49, 247, 1.34], [-1916, 195, 45, 49, 247, 1.32], [-1992, 172, 45, 49, 247, 0.97], [-1978, 432, 45, 49, 247, 1.52], [2176, 1193, 52, 49, 89, 1.26], [2112, 1039, 28, 27, 134, 1.27], [2148, 1051, 28, 25, 134, 2.81], [2081, 1047, 26, 24, 128, 2.83], [2144, 1106, 47, 29, 132, 1.25], [2104, 1126, 44, 30, 60, 1.27], [2073, 1210, 43, 31, 60, 1.26], [2100, 1286, 29, 27, 39, 2.83], [2112, 1324, 41, 31, 76, 1.26], [1419, 2111, 34, 30, 92, 2.66], [1463, 2107, 34, 30, 89, 0.54], [1394, 2147, 25, 24, 92, 1.08], [1361, 2166, 42, 12, 64, 2.66], [2705, -802, 68, 46, 97, 2.64], [-1449, 737, 66, 33, 78, 1.73], [-1353, 730, 51, 30, 104, 3.02], [-1304, 775, 39, 28, 95, 3.02], [-1299, 681, 39, 56, 104, 1.83], [-1242, 739, 51, 28, 104, 3.08], [-1395, 693, 32, 17, 73, 0.05], [-1399, 775, 46, 24, 73, 3.0], [3144, -870, 70, 27, 128, 2.84], [3057, -845, 70, 27, 128, 2.84], [3061, -923, 39, 40, 74, 2.83], [3193, -966, 104, 38, 157, 2.85], [2901, -880, 50, 37, 57, 2.82], [2870, -945, 49, 27, 84, 2.03], [3068, -1056, 24, 16, 80, 2.83], [3179, -1024, 26, 24, 43, 1.27], [2873, -1112, 33, 19, 74, 2.02], [2903, -1148, 37, 18, 70, 0.44], [2628, -763, 39, 12, 56, 2.9], [2471, -697, 33, 25, 63, 1.62], [2501, -659, 32, 22, 133, 1.61], [2474, -643, 34, 33, 133, 0.07], [2069, 1588, 64, 11, 18, 1.28], [1995, -160, 67, 25, 156, 0.92], [2090, 1086, 34, 27, 59, 1.21], [2836, -779, 30, 17, 52, 1.23], [2393, 683, 24, 12, 87, 0.23], [2420, 692, 25, 11, 78, 0.29], [2468, 696, 56, 28, 95, 0.27], [2126, 1186, 30, 26, 43, 1.24], [2137, 1221, 34, 23, 42, 1.25], [-2302, 1367, 24, 13, 63, 1.17], [3041, -1269, 53, 34, 75, 0.32], [3289, -1097, 54, 27, 122, 1.27], [-1716, 1251, 25, 25, 107, 1.44], [-1684, 1275, 26, 18, 107, 1.45], [2028, 1066, 28, 23, 144, 2.8], [2040, 1100, 28, 26, 60, 1.23], [2857, -1052, 35, 28, 143, 2.05], [2820, -1068, 37, 19, 105, 2.05]]
LCT = [(3560, -1830, 411), (3625, -1885, 339), (3665, -1830, 333)]                       # 해운대 엘시티 (공개된 높이)
if EXPORT and os.path.isdir(OUT+'/web/src') and not os.environ.get('NOGEO'):
    path = {k: [[round(float(v), 3) for v in (d, *at(q, d))] for d in np.arange(0, PATH[q][1][-1], 12.)] for k, q in (('ne', 1), ('sw', -1))}
    json.dump(dict(path=path, road=ROAD, low=LOW, ht=HT, yc=YC, nodes=[[round(x, 2), round(zcable(x), 2), round(ztop(x), 2)] for x in sorted(NODES)], panel=P, coastW=COAST_W, coastE=COAST_E, beachG=BEACH_G, beachH=BEACH_H, peaks=[p[1:] for p in PEAKS], tall=TALL, lct=LCT), open(OUT+'/web/src/geo.json', 'w'), separators=(',', ':'))
if EXPORT:
    bpy.ops.object.select_all(action='DESELECT'); root = bpy.data.objects.new('GwanganBridge', None); BRIDGE.objects.link(root)
    for o in objs: o.parent = root; o.select_set(True)
    root.select_set(True); bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/gwangan_bridge.glb', use_selection=True, export_apply=False, export_texcoords=False); bpy.ops.wm.usd_export(filepath=OUT+'/gwangan_bridge.usdz', selected_objects_only=True, use_instancing=True, export_uvmaps=False)
    print('exported', [(f, os.path.getsize(OUT+'/'+f)//1024) for f in ('gwangan_bridge.glb', 'gwangan_bridge.usdz')], flush=True)

# ── 미리보기용 주변: 바다, 뭍, 산, 도시 (모델 파일에는 들어가지 않음) ─────────────────────
rg = np.random.default_rng(4)
mat('Sea', (.012, .040, .060), 0, .13); mat('Land', (.17, .17, .16), 0, .95); mat('Sand', (.52, .43, .30), 0, 1.); mat('Hill', (.050, .072, .030), 0, 1.)
nt = MAT['Sea'].node_tree; n1, n2, bp = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeBump'); n1.inputs['Scale'].default_value = .11; n1.inputs['Detail'].default_value = 6; bp.inputs['Strength'].default_value = .30; bp.inputs['Distance'].default_value = 1.6
nt.links.new(n2.outputs['Object'], n1.inputs['Vector']); nt.links.new(n1.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
def city_mat(n, wall):
    """창문 격자를 월드 좌표로 그리는 건물 재질. 밤에는 창마다 켜고 끈다"""
    m = mat(n, wall, 0, .6); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; g = N('ShaderNodeNewGeometry'); sp = N('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'], sp.inputs[0]); ad = N('ShaderNodeMath'); t.links.new(sp.outputs[0], ad.inputs[0]); t.links.new(sp.outputs[1], ad.inputs[1])
    def cell(src, size): d = N('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = size; t.links.new(src, d.inputs[0]); fl = N('ShaderNodeMath'); fl.operation = 'FLOOR'; fr = N('ShaderNodeMath'); fr.operation = 'FRACT'; [t.links.new(d.outputs[0], k.inputs[0]) for k in (fl, fr)]; gt = N('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .35; t.links.new(fr.outputs[0], gt.inputs[0]); return fl.outputs[0], gt.outputs[0]
    (a, wa), (c, wc) = cell(ad.outputs[0], 3.6), cell(sp.outputs[2], 3.2); w = N('ShaderNodeMath'); w.operation = 'MULTIPLY'; t.links.new(wa, w.inputs[0]); t.links.new(wc, w.inputs[1]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*wall, 1); mx.inputs[7].default_value = (.05, .065, .085, 1); t.links.new(w.outputs[0], mx.inputs[0]); t.links.new(mx.outputs[2], b.inputs['Base Color'])
    cb = N('ShaderNodeCombineXYZ'); t.links.new(a, cb.inputs[0]); t.links.new(c, cb.inputs[1]); wn = N('ShaderNodeTexWhiteNoise'); t.links.new(cb.outputs[0], wn.inputs[0]); lt = N('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = .30; t.links.new(wn.outputs[0], lt.inputs[0]); e = N('ShaderNodeMath'); e.operation = 'MULTIPLY'; t.links.new(lt.outputs[0], e.inputs[0]); t.links.new(w.outputs[0], e.inputs[1]); k = N('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.name = 'NightK'; k.inputs[1].default_value = 0; t.links.new(e.outputs[0], k.inputs[0]); t.links.new(k.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, .72, .42, 1)
for n, c in (('CityA', (.62, .60, .56)), ('CityB', (.46, .47, .48)), ('CityC', (.20, .26, .32))): city_mat(n, c)
def inside(poly, X, Y):
    r = np.zeros(X.shape, bool); x0, y0 = poly[-1]
    for x1, y1 in poly:
        if y0 != y1: r ^= ((y1 > Y) != (y0 > Y)) & (X < (x0-x1)*(Y-y1)/(y0-y1)+x1)
        x0, y0 = x1, y1
    return r
WEST = COAST_W+[(3600, 5200), (4600, 9500), (-9500, 9500), (-9500, -2700)]; EAST = COAST_E+[(9500, -5200), (9500, 9500), (4800, 9500), (3700, 5100)]
def dist_to(line, X, Y):
    D = np.full(X.shape, 1e9)
    for (ax, ay), (bx, by) in zip(line[:-1], line[1:]): t = np.clip(((X-ax)*(bx-ax)+(Y-ay)*(by-ay))/max(1e-6, (bx-ax)**2+(by-ay)**2), 0, 1); D = np.minimum(D, np.hypot(X-ax-t*(bx-ax), Y-ay-t*(by-ay)))
    return D
def hills(X, Y):
    h = np.zeros(X.shape)
    for _, H, x, y in PEAKS: r = np.hypot(X-x, Y-y)/(H*1.9+90); h = np.maximum(h, H*np.exp(-r**1.45))
    return h*(1+.10*np.sin(X*.011+np.sin(Y*.007)*2)*np.cos(Y*.009))
G = Part('Land')
for poly in (WEST, EAST): G.prism('Land', poly, -3, 3, 'z')
place('Land', G.mesh(), c=AROUND); G = Part('Sea'); G.box('Sea', -14000, 14000, -14000, 9000, -3, 0); place('Sea', G.mesh(), c=AROUND)
G = Part('Beach')
for b in (BEACH_G, BEACH_H):
    n = 40; f = lambda L: np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(L)), np.array(L, float)[:, k]) for k in (0, 1)], 1); s, l = f(b['sea']), f(b['land']); o = s+(s-l)*.5; G.add('Sand', [(*p, z) for r, z in ((o, -1.2), (s, .4), (l, 3.2)) for p in r], [[k*n+i, k*n+i+1, (k+1)*n+i+1, (k+1)*n+i] for k in (0, 1) for i in range(n-1)], True)
place('Beach', G.mesh(), c=AROUND)
xs, ys = np.linspace(-7000, 7600, 210), np.linspace(-4200, 8800, 190); X, Y = np.meshgrid(xs, ys, indexing='ij'); land = inside(WEST, X, Y) | inside(EAST, X, Y); cd = np.minimum(dist_to(COAST_W, X, Y), dist_to(COAST_E, X, Y)); H = np.where(land, hills(X, Y)*np.clip(cd/90, 0, 1)-16, -20); nx, ny = X.shape
G = Part('Hills'); G.add('Hill', np.stack([X, Y, H], -1).reshape(-1, 3), [[i*ny+j, (i+1)*ny+j, (i+1)*ny+j+1, i*ny+j+1] for i in range(nx-1) for j in range(ny-1) if max(H[i, j], H[i+1, j], H[i+1, j+1], H[i, j+1]) > 0], True); place('Hills', G.mesh(), c=AROUND)
C = {k: Part('City'+k) for k in 'ABC'}
def bld(k, x, y, w, d, h, a, z=2.5): u, v = np.array((cos(a), sin(a))), np.array((-sin(a), cos(a))); C[k].prism('City'+k, [tuple(np.array((x, y))+u*i*w/2+v*j*d/2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], z, z+h, 'z')
for x, y, w, d, h, a in TALL: bld('C' if h > 180 else 'A', x, y, w, d, h, a)
for x, y, h in LCT: bld('C', x, y, 52, 42, h, .6)
ALLP = np.concatenate([PATH[1][0], PATH[-1][0]]); T = 15000; X, Y = rg.uniform(-5600, 5600, T), rg.uniform(-3000, 6000, T); ok = (inside(WEST, X, Y) | inside(EAST, X, Y)) & (hills(X, Y) < 42) & (np.minimum(dist_to(COAST_W, X, Y), dist_to(COAST_E, X, Y)) > 28)
for x, y in zip(X[ok], Y[ok]):
    if np.hypot(ALLP[:, 0]-x, ALLP[:, 1]-y).min() < 34 or any(abs(x-t[0]) < 40 and abs(y-t[1]) < 40 for t in TALL): continue
    p = np.array((x, y)); L = np.array(BEACH_G['land']); 
    if np.hypot(L[:, 0]-x, L[:, 1]-y).min() < 45: continue
    bld('AB'[int(rg.random() < .45)], x, y, 14+rg.random()*20, 11+rg.random()*10, 10-np.log(rg.random()+1e-3)*13, round(rg.random()*2)*.4)
[place('City'+k, C[k].mesh(), c=AROUND) for k in C]
CAR = Part('Cars')
for i in range(170):
    q = 1 if rg.random() < .5 else -1; d = rg.random()*1150; up = rg.random() < .5; x, y, z, h = at(q, d); z += ROAD if up else LOW; v = (-5.2, -1.7, 1.7, 5.2)[rg.integers(4)]; m = ('Marking', 'Dark', 'Tower', 'DeckSteel')[rg.integers(4)]; big = rg.random() < .12; l, hh = (5, 2.6) if big else (2.25, .85); CAR.box(m, x-l, x+l, y+v-.92, y+v+.92, z+.3, z+hh); CAR.box('Dark', x-l*.55, x+l*.45, y+v-.8, y+v+.8, z+hh, z+hh+(.1 if big else .55)); s = -1 if up else 1; [CAR.box('Lamp', *sorted((x+s*l, x+s*(l+.04))), y+v+a-.2, y+v+a+.2, z+.65, z+.85) for a in (-.6, .6)]; [CAR.box('Beacon', *sorted((x-s*l, x-s*(l+.04))), y+v+a-.2, y+v+a+.2, z+.7, z+.9) for a in (-.6, .6)]
place('Cars', CAR.mesh(), c=AROUND)
# ── 하늘, 해, 조명, 카메라 ─────────────────────────────────────────────
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
def sky(a, b): ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1); ramp.color_ramp.elements[1].position = .55
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so)
lights = []
def spot(p, t, color, e, size=.7): l = bpy.data.lights.new('Up', 'SPOT'); l.spot_size = size; l.spot_blend = .7; l.color = color; l.shadow_soft_size = .6; o = bpy.data.objects.new('UpLight', l); AROUND.objects.link(o); o.location = p; o.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); lights.append((l, e))
for x in (-250, 250):
    for q in (-1, 1):
        for a in (-1, 1): spot((x+a*13, q*22, 49), (x, q*12, 88), (.62, .35, 1), 1.6e5, .9); spot((x+a*15, q*27, 9), (x, q*12, 26), (.75, .5, 1), 6e4, 1.1)
for s in (-1, 1):
    for q in (-1, 1): spot((s*452, q*46, 9), (s*452, q*17, 27), (.45, .35, 1), 1.6e5, 1.3)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_start = .5; cam.data.clip_end = 30000
r = SC.render; r.engine = 'CYCLES'; SC.cycles.samples = SAMPLES; SC.cycles.use_denoising = True; SC.cycles.max_bounces = 5; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_percentage = SCALE
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception as e: print('CPU render', e)
BSDF = lambda n: MAT[n].node_tree.nodes['Principled BSDF']
def glow(n, c, e): b = BSDF(n); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
def mood(night):
    sky(*(((.030, .026, .055), (.004, .007, .024)) if night else ((.58, .72, .86), (.10, .26, .58)))); bg.inputs[1].default_value = .55 if night else .85; L.energy = .06 if night else 3.8; L.color = (.5, .6, 1) if night else (1, .93, .82); so.rotation_euler = Vector((-.50, -.55, .62)).to_track_quat('Z', 'Y').to_euler()
    for l, e in lights: l.energy = e if night else 0
    for n, c, e in (('Cable', (.60, .30, 1), 7), ('Hanger', (.42, .32, 1), 3.2), ('TrussLED', (.80, .62, 1), 3.4), ('Facade', (.35, .28, 1), .55), ('Lamp', (1, .72, .38), 30), ('Beacon', (1, .04, .02), 22), ('Truss', (.6, .5, 1), .05)): glow(n, c, e if night else 0)
    for n in ('CityA', 'CityB', 'CityC'): MAT[n].node_tree.nodes['NightK'].inputs[1].default_value = 1.5 if night else 0
def shot(n, p, t, lens, w, h):
    if ONLY not in ('all', n): return
    t0 = time.time(); mood(n == 'night'); SC.view_settings.exposure = 0 if n == 'night' else .45; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; r.resolution_x, r.resolution_y = w, h; r.filepath = f'{OUT}/preview_{n}.jpg'; r.image_settings.file_format = 'JPEG'; bpy.ops.render.render()
    for q in (88, 82, 76, 70, 64, 58):   # 150KB 아래로 들어갈 때까지 화질을 낮춘다
        r.image_settings.quality = q; bpy.data.images['Render Result'].save_render(r.filepath)
        if os.path.getsize(r.filepath) < 150e3: break
    print(n, round(time.time()-t0, 1), 's', flush=True)
shot('night', (-60, 1010, 9), (40, 0, 58), 30, 1500, 850); shot('tower', (182, -118, 74), (249, 0, 64), 26, 1200, 1000); shot('deck', (-505, -128, 62), (-250, 12, 40), 34, 1300, 850); shot('day', (820, -520, 190), (60, 60, 20), 30, 1500, 850)
bpy.context.preferences.filepaths.save_version = 0
r.filepath = '//'   # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'   # 앞의 긴 값은 버퍼에 남은 글자를 덮는다
if EXPORT: mood(False); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/gwangan_bridge.blend', compress=True)
print('done', flush=True)
