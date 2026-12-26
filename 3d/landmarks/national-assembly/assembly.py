"""국회의사당 본관 모델. 단위 m, 앞마당 바닥이 z=0. 정면은 -y(실제로는 남동쪽), 한강은 +y(북서쪽).
  python assembly.py [출력 폴더]      -> national_assembly.blend / .glb / .usdz (README의 그림은 web 화면에서 찍는다)
  PREVIEW=day,dome python assembly.py  -> 그 그림만 작게 뽑고 내보내기는 생략 (이름은 맨 아래 SHOTS)
공개 수치: 본체 122 x 81, 돔 밑지름 64, 기둥 24개 높이 32.5. 나머지는 사진과 위성 사진에서 잰 비율이나 추정이다(README 참고)."""
import bpy, bmesh, sys, os, time, numpy as np
from math import pi, cos, sin, hypot, atan2
from mathutils import Vector
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)))
ONLY = [s for s in os.environ.get('PREVIEW', '').split(',') if s]; FAST = bool(ONLY)
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
HALL, PLAZA, AROUND = col('Assembly'), col('Plaza'), col('Surroundings')
MAT = {}
def mat(n, c, metal=0., rough=.6, emit=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.
    m.use_backface_culling = False; MAT[n] = m
for a in [('Granite', (.47, .44, .40), 0, .75), ('ColumnStone', (.50, .485, .455), 0, .7), ('FasciaPanel', (.57, .555, .53), 0, .6), ('Joint', (.20, .19, .18), 0, .9), ('Soffit', (.36, .335, .30), 0, .85),
          ('CopperA', (.175, .405, .325), .05, .62), ('CopperB', (.205, .445, .36), .05, .62), ('CopperC', (.15, .365, .29), .05, .62), ('CopperRib', (.11, .25, .20), .1, .6), ('DrumWhite', (.60, .585, .56), 0, .65),
          ('Glass', (.022, .034, .038), .1, .1), ('GlassPale', (.16, .22, .20), .1, .16), ('Frame', (.075, .072, .068), .4, .5), ('Lattice', (.37, .235, .085), .55, .45), ('LatticeBack', (.085, .052, .022), .2, .7), ('Bearing', (.028, .032, .042), .4, .6),
          ('RoofDeck', (.40, .39, .42), 0, .85), ('Equipment', (.46, .47, .47), .15, .55), ('Steel', (.45, .46, .47), .8, .4), ('PodiumStone', (.40, .37, .33), 0, .85), ('Paving', (.38, .355, .32), 0, .85), ('PathStone', (.27, .285, .265), 0, .85), ('Kerb', (.45, .425, .39), 0, .8), ('RedKerb', (.34, .10, .07), 0, .8),
          ('Grass', (.105, .175, .035), 0, .95), ('Hedge', (.035, .075, .018), 0, .95), ('Water', (.03, .20, .32), .0, .08), ('Bronze', (.055, .075, .062), .55, .5), ('Haetae', (.48, .435, .365), 0, .8), ('LampPost', (.24, .085, .045), .3, .5),
          ('Globe', (.80, .74, .58), 0, .3, (1, .82, .55)), ('Downlight', (.75, .72, .66), 0, .4, (1, .8, .52)), ('FlagWhite', (.86, .86, .85), 0, .7), ('FlagRed', (.60, .02, .035), 0, .7), ('FlagBlue', (.01, .055, .26), 0, .7), ('FlagBlack', (.01, .01, .01), 0, .7), ('FlagNavy', (.015, .06, .36), 0, .7)]: mat(*a)

class Part:
    """같은 재질의 면을 모아 하나의 메시로 만든다. 면은 바깥에서 볼 때 반시계 방향으로 넣는다."""
    def __init__(s, n, m, c=HALL, smooth=False): s.n, s.m, s.c, s.sm, s.v, s.f = n, m, c, smooth, [], []
    def add(s, v, f): k = len(s.v); s.v += [tuple(map(float, q)) for q in v]; s.f += [[i+k for i in q] for q in f]; return s
    def quad(s, a, b, c, d): return s.add((a, b, c, d), [[0, 1, 2, 3]])
    def box(s, x0, x1, y0, y1, z0, z1, bottom=True): return s.add([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], ([[3, 2, 1, 0]] if bottom else [])+[[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    def cbox(s, x, y, z, w, d, h): return s.box(x-w/2, x+w/2, y-d/2, y+d/2, z, z+h)
    def lathe(s, prof, seg=96, x=0, y=0, off=0.):
        """prof 는 아래에서 위로(바깥 면 기준) 도는 (반지름, 높이) 목록"""
        n = len(prof); return s.add([(x+r*cos(a), y+r*sin(a), z) for a in (np.arange(seg)+off)/seg*2*pi for r, z in prof], [[i*n+j, (i+1) % seg*n+j, (i+1) % seg*n+j+1, i*n+j+1] for i in range(seg) for j in range(n-1)])
    def beam(s, p, q, w, h=None, sides=4):
        p, q = Vector(p), Vector(q); d = (q-p).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = u.cross(d); h = h or w; o = pi/4 if sides == 4 else 0; k = 2**.5/2 if sides == 4 else .5
        ring = [u*cos(o-i/sides*2*pi)*w*k + t*sin(o-i/sides*2*pi)*h*k for i in range(sides)]
        return s.add([p+r for r in ring]+[q+r for r in ring], [[i+sides, (i+1) % sides+sides, (i+1) % sides, i][::-1] for i in range(sides)]+[list(range(sides))[::-1], list(range(sides, 2*sides))])
    def mesh(s):
        m = bpy.data.meshes.new(s.n); m.from_pydata(s.v, [], s.f); m.materials.append(MAT[s.m])
        if s.sm: m.polygons.foreach_set('use_smooth', [True]*len(m.polygons)); m.set_sharp_from_angle(angle=.6)
        return m
    def done(s):
        if not s.f: return None
        o = bpy.data.objects.new(s.n, s.mesh()); s.c.objects.link(o); return o
P = {}
def part(name, m=None, c=HALL, smooth=False):
    if name not in P: P[name] = Part(name, m or name, c, smooth)
    return P[name]
for n in ('Granite', 'FasciaPanel', 'Joint', 'Soffit', 'DrumWhite', 'Glass', 'GlassPale', 'Frame', 'Lattice', 'LatticeBack', 'RoofDeck', 'Equipment', 'Steel', 'PodiumStone', 'Paving', 'Downlight'): part(n)
rg = np.random.default_rng(3)

# ── 주요 치수
GX, GY, BAY = 7*19.7/2, 5*19.7/2, 19.7                    # 기둥 중심선 137.9 x 98.5 (앞뒤 8개, 옆면 6개, 모서리는 함께 쓴다 = 24개)
BX, BY = 61., 40.5                                         # 본체 외벽 122 x 81
RX, RY = 77., 57.                                          # 지붕 끝 154 x 114
PX, PY, PZ = 82., 61.6, 5.0                                # 기단 164 x 123.2, 높이 5
CT = PZ+32.5                                               # 기둥 꼭대기 37.5
CEIL, DECK, TOP = 39.7, 41.4, 44.1                         # 처마 천장, 지붕 바닥, 처마 윗선
FL, NF = 4.95, 6                                           # 기단 위 창 6줄

class Wall:
    """벽 하나의 좌표계. s: 바깥에서 볼 때 왼쪽->오른쪽, z: 위, d: 바깥으로"""
    def __init__(w, o, u): w.o, w.u, w.nn = np.array(o, float), np.array(u, float), np.array([u[1], -u[0]], float)
    def p(w, s, z, d=0.): q = w.o+w.u*s+w.nn*d; return (q[0], q[1], z)
    def rect(w, part, s0, s1, z0, z1, d=0.): part.quad(w.p(s0, z0, d), w.p(s1, z0, d), w.p(s1, z1, d), w.p(s0, z1, d))
    def bar(w, part, s0, s1, z0, z1, d0, d1):
        a = [w.p(s, z, d) for d in (d0, d1) for s, z in ((s0, z0), (s1, z0), (s1, z1), (s0, z1))]
        part.add(a, [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    def window(w, wall, s0, s1, z0, z1, d, dep, h=None, mull=True):
        """벽면 d 에서 dep 만큼 들어간 창: 안쪽 옆면, 유리, 창살"""
        i = d-dep
        for q in ((w.p(s0, z0, d), w.p(s1, z0, d), w.p(s1, z0, i), w.p(s0, z0, i)), (w.p(s1, z0, d), w.p(s1, z1, d), w.p(s1, z1, i), w.p(s1, z0, i)), (w.p(s1, z1, d), w.p(s0, z1, d), w.p(s0, z1, i), w.p(s1, z1, i)), (w.p(s0, z1, d), w.p(s0, z0, d), w.p(s0, z0, i), w.p(s0, z1, i))): wall.quad(*q)
        w.rect(P['GlassPale' if rg.random() < .28 else 'Glass'], s0, s1, z0, z1, i)
        if mull:
            f, m = P['Frame'], z0+(z1-z0)*.40
            w.bar(f, s0, s1, m-.045, m+.045, i, i+.09); w.bar(f, (s0+s1)/2-.035, (s0+s1)/2+.035, z0, m, i, i+.07)
            for a, b in ((s0, s0+.07), (s1-.07, s1)): w.bar(f, a, b, z0, z1, i, i+.08)
            w.bar(f, s0, s1, z1-.07, z1, i, i+.08); w.bar(P['Granite'], s0-.10, s1+.10, z0-.16, z0, d, d+.12)
def cells(w, s0, n, pitch, z0=PZ, d=0.):
    """창 n칸 x 6줄. 칸 사이에는 얕게 튀어나온 돌 띠, 층 사이에는 이음 홈을 둔다."""
    g, j = P['Granite'], P['Joint']; ww, wh = 1.55, 2.95
    for k in range(n):
        a = s0+k*pitch; c = a+pitch/2; l, r = c-ww/2, c+ww/2; z = z0
        for f in range(NF):
            b = z0+(f+.5)*FL-wh/2+.05; t = b+wh; w.rect(g, a, a+pitch, z, b, d); w.rect(g, a, l, b, t, d); w.rect(g, r, a+pitch, b, t, d); w.window(g, l, r, b, t, d, .42); z = t
        w.rect(g, a, a+pitch, z, CEIL, d)
    for k in range(n+1): a = s0+k*pitch; w.bar(g, a-.17, a+.17, z0, CEIL, d, d+.16)
    for f in range(1, NF+1): z = z0+f*FL; w.rect(j, s0, s0+n*pitch, z-.03, z+.03, d+.012)

# ── 본체 네 면
PITCH = 2.6; RW = 7.4                                       # 창 간격, 정면 가운데 움푹한 현관의 반폭
F, Rr, B, Lf = Wall((-BX, -BY), (1, 0)), Wall((BX, -BY), (0, 1)), Wall((BX, BY), (-1, 0)), Wall((-BX, BY), (0, -1))
fl = BX-RW; m = (fl-20*PITCH)/2                             # 정면: 좌우 20칸씩
for s in (0, BX+RW):
    cells(F, s+m, 20, PITCH)
    for a, b in ((s, s+m), (s+fl-m, s+fl)): F.rect(P['Granite'], a, b, PZ, CEIL)
m = (2*BX-46*PITCH)/2; cells(B, m, 46, PITCH); [B.rect(P['Granite'], a, b, PZ, CEIL) for a, b in ((0, m), (2*BX-m, 2*BX))]
for w in (Rr, Lf): m = (2*BY-30*PITCH)/2; cells(w, m, 30, PITCH); [w.rect(P['Granite'], a, b, PZ, CEIL) for a, b in ((0, m), (2*BY-m, 2*BY))]
# 정면 현관: 유리문, 흰 인방, 금빛 격자
DP = 5.2; c = BX; g = P['Granite']
for s, e in ((c-RW, 1), (c+RW, -1)):                       # 옆벽
    a, b = (F.p(s, PZ, 0), F.p(s, PZ, -DP)) if e == 1 else (F.p(s, PZ, -DP), F.p(s, PZ, 0)); g.quad(a, b, (b[0], b[1], CEIL), (a[0], a[1], CEIL))
F.rect(P['LatticeBack'], c-RW, c+RW, 15.7, CEIL, -DP); F.bar(P['DrumWhite'], c-RW, c+RW, 13.3, 15.7, -DP, -DP+.9); part('EntryGlass')
for a, b, z in ((c-RW, c-1.19, PZ), (c+1.19, c+RW, PZ), (c-1.19, c+1.19, 7.6)): F.rect(P['EntryGlass'], a, b, z, 13.3, -DP)     # 가운데 칸은 문이 열려 있다
for s in (-1, 1): x = s*1.16; y0 = -BY+DP; P['EntryGlass'].quad((x, y0, PZ+.03), (x, y0+1.12, PZ+.03), (x, y0+1.12, 7.5), (x, y0, 7.5)); [P['Frame'].box(x-.03, x+.03, y0+a, y0+b, PZ+.02, 7.52) for a, b in ((.02, .09), (1.05, 1.12))]; [P['Frame'].box(x-.03, x+.03, y0, y0+1.12, *z) for z in ((PZ+.02, PZ+.14), (7.42, 7.52))]; P['Steel'].box(x-s*.10-.02, x-s*.10+.02, y0+.92, y0+.96, PZ+.8, PZ+1.6)
la = P['Lattice']; nx, nz = 12, 18; dx, dz = 2*RW/nx, (37.6-15.9)/nz
for i in range(nx+1): s = c-RW+i*dx; F.bar(la, s-.07, s+.07, 15.7, 37.6, -DP+.05, -DP+.38)
for j in range(nz+1): z = 15.9+j*dz; F.bar(la, c-RW, c+RW, z-.07, z+.07, -DP+.05, -DP+.34)
for i in range(nx):
    for j in range(nz):
        x, z = c-RW+(i+.5)*dx, 15.9+(j+.5)*dz; h = .30
        for a in ((x-h, x+h, z-h, z-h+.07), (x-h, x+h, z+h-.07, z+h), (x-h, x-h+.07, z-h, z+h), (x+h-.07, x+h, z-h, z+h)): F.rect(la, *a, -DP+.24)
        F.rect(la, x-.035, x+.035, z-dz/2, z+dz/2, -DP+.18); F.rect(la, x-dx/2, x+dx/2, z-.035, z+.035, -DP+.18)
for i in range(6): s = c-RW+.35+i*(2*RW-.7)/5; F.bar(P['DrumWhite'], s-.28, s+.28, PZ, 13.3, -DP, -DP+.7)
for i in range(5):
    s = c-RW+.35+(i+.5)*(2*RW-.7)/5
    for k in (-.65, 0, .65): F.bar(P['Frame'], s+k-.04, s+k+.04, 7.6 if i == 2 else PZ, 13.3 if k == 0 else 7.7, -DP, -DP+.14)
    for z in (7.6, 10.4): F.bar(P['Frame'], s-1.25, s+1.25, z-.07, z+.07, -DP, -DP+.16)
    for k in (-.10, .10) if i != 2 else (): F.bar(P['Steel'], s+k-.02, s+k+.02, PZ+.8, PZ+1.6, -DP+.14, -DP+.22)
for s in (-1, 1): part('EntranceLamp', 'Globe').lathe([(.01, 11.2), (.28, 11.4), (.28, 12.0), (.01, 12.2)], 14, s*5.6, -BY+DP-1.3, 0)

# ── 기둥 24개: 팔각, 위로 갈수록 가늘고 돌 이음이 있다. 메시 하나를 함께 쓴다.
def column():
    k = 1/cos(pi/8); R = lambda t: (1.90-.44*t)*k; H = 31.6; pr = [(R(0)+.12*k, 0), (R(0)+.12*k, .35), (R(0), .45)]; n = 10
    for i in range(n):
        a, b = max(i/n, .02), (i+1)/n; pr += [(R(a), a*H+.05), (R(b), b*H-.05)]+([(R(b)-.06, b*H-.03), (R(b)-.06, b*H+.03)] if i < n-1 else [])
    pr += [(.01, H)]; s = Part('Column', 'ColumnStone').lathe(pr, 8, off=.5); q = Part('Neck', 'Bearing').lathe([(1.12, H), (1.12, H+.75), (1.5, H+.9), (.01, H+.9)], 8, off=.5)
    m = s.mesh(); m.materials.append(MAT['Bearing']); b = bmesh.new(); b.from_mesh(m); vs = [b.verts.new(v) for v in q.v]
    for f in q.f: b.faces.new([vs[i] for i in f]).material_index = 1
    b.to_mesh(m); b.free(); return m
CM = column(); COLS = [(-GX+i*BAY, s*GY) for s in (-1, 1) for i in range(8)]+[(s*GX, -GY+i*BAY) for s in (-1, 1) for i in range(1, 5)]; cols = []
for i, (x, y) in enumerate(COLS): o = bpy.data.objects.new(f'Column{i+1:02d}', CM); o.location = (x, y, PZ); HALL.objects.link(o); cols.append(o)
print('기둥', len(COLS))

# ── 처마 밑: 큰 보와 작은 보가 만드는 우물 모양 천장과 등
so = P['Soffit']; IX, IY = RX-1.6, RY-1.6
for a, b, c_, d in ((-IX, IX, -IY, -BY), (-IX, IX, BY, IY), (-IX, -BX, -BY, BY), (BX, IX, -BY, BY)): so.quad((a, d, CEIL), (b, d, CEIL), (b, c_, CEIL), (a, c_, CEIL))
so.quad((-RW, -BY+DP, CEIL), (RW, -BY+DP, CEIL), (RW, -BY, CEIL), (-RW, -BY, CEIL))                                    # 현관 위 천장
def yb(x, y0, y1, w, z): so.box(x-w/2, x+w/2, min(y0, y1), max(y0, y1), z, CEIL)
def xb(y, x0, x1, w, z): so.box(min(x0, x1), max(x0, x1), y-w/2, y+w/2, z, CEIL)
for s in (-1, 1):
    for i in range(8): yb(-GX+i*BAY, s*(BY if abs(-GX+i*BAY) < BX else BY-12), s*IY, .9, CT)
    for i in range(6): xb(-GY+i*BAY, s*(BX if abs(-GY+i*BAY) < BY else BX-12), s*IX, .9, CT)
    for i in range(7):
        for k in (1, 2, 3): yb(-GX+(i+k/4)*BAY, s*BY, s*IY, .34, 38.7)
    for i in range(5):
        for k in (1, 2, 3): xb(-GY+(i+k/4)*BAY, s*BX, s*IX, .34, 38.7)
    xb(s*GY, -IX, IX, .8, CT+.02); yb(s*GX, -IY, IY, .8, CT+.02)
    for d in (3.0, ): xb(s*(BY+d), -IX, IX, .30, 38.95); yb(s*(BX+d), -IY, IY, .30, 38.95); xb(s*(GY+4.2), -IX, IX, .30, 38.95); yb(s*(GX+4.2), -IY, IY, .30, 38.95)
    for i in range(7):
        for k in (.375, .625): part('Downlight').lathe([(.01, 38.2), (.26, 38.2), (.20, 38.65), (.01, 38.65)], 8, -GX+(i+k)*BAY, s*(BY+4.6)); P['Steel'].box(-GX+(i+k)*BAY-.03, -GX+(i+k)*BAY+.03, s*(BY+4.6)-.03, s*(BY+4.6)+.03, 38.6, CEIL)
    for i in range(5):
        for k in (.375, .625): part('Downlight').lathe([(.01, 38.2), (.26, 38.2), (.20, 38.65), (.01, 38.65)], 8, s*(BX+4.6), -GY+(i+k)*BAY); P['Steel'].box(s*(BX+4.6)-.03, s*(BX+4.6)+.03, -GY+(i+k)*BAY-.03, -GY+(i+k)*BAY+.03, 38.6, CEIL)

# ── 처마: 아래 띠, 살짝 기운 돌판 3줄, 비스듬한 받침, 맨 위 갓돌
def loop(part, prof):
    """지붕 테두리를 따라 도는 면. prof: (지붕 끝에서의 거리, 높이)"""
    for (a, z0), (b, z1) in zip(prof, prof[1:]):
        c0, c1 = [[(sx*(RX+q), sy*(RY+q), z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((a, z0), (b, z1))]
        for i in range(4): j = (i+1) % 4; part.quad(c0[i], c0[j], c1[j], c1[i])
def panels(part, a, z0, b, z1, w, rows, gap=.045, out=.03):
    """경사 띠 위에 돌판을 한 장씩 붙인다. 틈으로 어두운 바탕이 보여 이음이 된다."""
    for wl, L in ((lambda s, z, q: (s, -RY-q, z), RX), (lambda s, z, q: (RX+q, s, z), RY), (lambda s, z, q: (-s, RY+q, z), RX), (lambda s, z, q: (-RX-q, -s, z), RY)):
        n = round(2*L/w)
        for r in range(rows):
            for i in range(n):
                t0, t1 = r/rows, (r+1)/rows; q0, q1 = a+(b-a)*t0+out, a+(b-a)*t1+out; h0, h1 = z0+(z1-z0)*t0+gap/2, z0+(z1-z0)*t1-gap/2
                e = lambda k, q: (-(L+q) if k == 0 else (L+q) if k == n else -L+2*L*k/n); g0, g1 = (0 if i == 0 else gap/2), (0 if i == n-1 else gap/2)
                part.quad(wl(e(i, q0)+g0, h0, q0), wl(e(i+1, q0)-g1, h0, q0), wl(e(i+1, q1)-g1, h1, q1), wl(e(i, q1)+g0, h1, q1))
loop(P['Joint'], [(-1.40, 37.7), (-1.40, 38.85)]); loop(P['Joint'], [(-1.02, 38.9), (-.86, 42.45)]); loop(P['Joint'], [(0, 43.2), (0, 44.05)])
fp = P['FasciaPanel']; loop(fp, [(-2.0, 37.7), (-1.37, 37.7)]); loop(fp, [(-1.40, 38.85), (-.99, 38.85), (-.99, 38.93)]); loop(fp, [(-.83, 42.42), (-.08, 43.15), (.03, 43.15), (.03, 43.22)]); loop(fp, [(.03, 44.03), (.03, 44.1), (-4.2, 43.75), (-4.2, DECK)]); loop(so, [(-2.0, CEIL), (-2.0, 37.7)])
panels(fp, -1.40, 37.72, -1.40, 38.85, 2.56, 1); panels(fp, -1.02, 38.93, -.86, 42.42, 1.28, 3); panels(fp, 0, 43.22, 0, 44.03, 2.56, 1)

# ── 지붕 바닥, 채광정 2곳, 옥탑 4곳과 설비
rd = P['RoofDeck']; X0, Y0 = RX-4.2, RY-4.2; WX0, WX1, WY = 34.0, 45.2, 19.
def deck(x0, x1, y0, y1): rd.quad((x0, y0, DECK), (x1, y0, DECK), (x1, y1, DECK), (x0, y1, DECK))
deck(-X0, X0, -Y0, -WY); deck(-X0, X0, WY, Y0); [deck(*q) for q in ((-WX0, WX0, -WY, -14.), (-WX0, WX0, 14., WY), (-WX0, -14., -14., 14.), (14., WX0, -14., 14.))]; deck(WX1, X0, -WY, WY); deck(-X0, -WX1, -WY, WY)
for s in (-1, 1):
    x0, x1 = sorted((s*WX0, s*WX1)); g = P['Granite']; zb = 28.6                              # 바닥 아래에는 본회의장이 있다
    rd.quad((x0, -WY, zb), (x1, -WY, zb), (x1, WY, zb), (x0, WY, zb))
    for w, L in ((Wall((x1, -WY), (-1, 0)), WX1-WX0), (Wall((x0, WY), (1, 0)), WX1-WX0), (Wall((x0, -WY), (0, 1)), 2*WY), (Wall((x1, WY), (0, -1)), 2*WY)):
        w.rect(g, 0, L, zb, DECK+.7); n = int(L/2.6); o = (L-n*2.6)/2
        for i in range(n):
            for f in (3, 4): a = o+i*2.6+.5; z = 15.2+f*4.95; w.rect(P['Glass'], a, a+1.6, z, z+2.8, .03); w.bar(P['Frame'], a, a+1.6, z+1.1, z+1.2, .03, .09)
    for a in ((x0-.35, x0, -WY-.35, WY+.35), (x1, x1+.35, -WY-.35, WY+.35), (x0, x1, -WY-.35, -WY), (x0, x1, WY, WY+.35)): P['DrumWhite'].box(*a, DECK, DECK+.75)
    for y, w in ((9., 5.), (-9., 4.)): P['Equipment'].cbox(s*39.6, y, zb, 4., w*1.6, 3.)
    for t in (-1, 1):                                     # 옥탑(승강기, 계단)과 냉각탑
        x, y = s*45., t*24.; P['DrumWhite'].cbox(x, y, DECK, 14, 7.5, 3.6); P['Equipment'].cbox(x, y, DECK+3.6, 14.6, 8.1, .3); P['Equipment'].cbox(x-s*1.5, y, DECK+3.9, 5, 3.2, 1.5)
        for i in range(4): w = Wall((x-7, y-3.75), (1, 0)) if t < 0 else Wall((x+7, y+3.75), (-1, 0)); w.bar(P['Frame'], 1.2+i*3.2, 3.2+i*3.2, DECK+1.2, DECK+2.6, 0, .05); [w.bar(P['Equipment'], 1.2+i*3.2, 3.2+i*3.2, DECK+1.3+k*.25, DECK+1.4+k*.25, .05, .12) for k in range(5)]
        for i in range(4):
            cx, cy = x-5.2+i*3.4, y+t*8.; P['Equipment'].cbox(cx, cy, DECK+.4, 2.7, 3.6, 2.1); part('Fans', 'Equipment', smooth=True).lathe([(1.0, DECK+2.5), (1.0, DECK+2.95), (.85, DECK+2.95), (.85, DECK+2.6), (.01, DECK+2.6)], 20, cx, cy)
            for k in range(5): P['Frame'].box(cx-1.25, cx+1.25, cy+t*1.8-.03, cy+t*1.8+.03, DECK+.7+k*.33, DECK+.8+k*.33)
            P['Steel'].cbox(cx, cy, DECK, 2.2, 3., .4)
        P['Steel'].beam((x-6, y+t*11, DECK+.5), (x+6, y+t*11, DECK+.5), .5, sides=10); P['Steel'].beam((x+6, y+t*11, DECK+.5), (x+6, y+t*4, DECK+.5), .5, sides=10)
        for k in range(3): P['Equipment'].cbox(s*(60+k*4), t*(33+k*3), DECK, 1.2, 1.2, .9)
        for k in range(6): P['Steel'].beam((s*(X0-.8), t*(4+k*9), DECK), (s*(X0-.8), t*(4+k*9), 45.6), .05)
    P['Joint'].box(s*31.-.09, s*31.+.09, -Y0, -33, DECK, DECK+.05); P['Joint'].box(s*31.-.09, s*31.+.09, 33, Y0, DECK, DECK+.05)
for x in np.arange(-70, 71, 14.):                          # 방수 바닥의 이음
    for y0, y1 in ((-Y0, -34), (34, Y0)): P['Joint'].quad((x-.05, y0, DECK+.02), (x+.05, y0, DECK+.02), (x+.05, y1, DECK+.02), (x-.05, y1, DECK+.02))

# ── 돔 받침(지름 64)과 돔
DR, DZ, NW = 32., 51.4, 48; dw = P['DrumWhite']; pol = lambda r, a, z: (r*cos(a), r*sin(a), z)
for k in range(NW):
    a0, a1 = [(k+q-.5)/NW*2*pi-pi/2 for q in (0, 1)]; h = .80/DR; am = (a0+a1)/2; z0, z1 = 45.2, 48.7
    def arc(p, u, v, za, zb, r=DR, n=1):
        for i in range(n): x, y = u+(v-u)*i/n, u+(v-u)*(i+1)/n; p.quad(pol(r, x, za), pol(r, y, za), pol(r, y, zb), pol(r, x, zb))
    arc(dw, a0, a1, DECK, z0, n=2); arc(dw, a0, a1, z1, DZ, n=2); arc(dw, a0, am-h, z0, z1); arc(dw, am+h, a1, z0, z1); q = DR-.7
    for (u, v) in ((am-h, 1), (am+h, -1)): a, b = pol(DR, u, z0), pol(q, u, z0); a, b = (a, b) if v == 1 else (b, a); dw.quad(a, b, (b[0], b[1], z1), (a[0], a[1], z1))
    dw.quad(pol(DR, am-h, z0), pol(DR, am+h, z0), pol(q, am+h, z0), pol(q, am-h, z0)); dw.quad(pol(q, am-h, z1), pol(q, am+h, z1), pol(DR, am+h, z1), pol(DR, am-h, z1)); arc(P['Glass'], am-h, am+h, z0, z1, q)
    P['Frame'].beam(pol(q+.06, am, z0), pol(q+.06, am, z1), .10); P['Frame'].beam(pol(q+.05, am-h, 46.6), pol(q+.05, am+h, 46.6), .09); arc(P['Joint'], a0-.0012, a0+.0012, DECK, DZ, DR+.012)
part('DrumRim', 'DrumWhite', smooth=True).lathe([(DR, DZ-.02), (DR+.16, DZ), (DR+.16, DZ+.35), (30.0, DZ+.42), (29.9, DZ+.1), (28.6, DZ+.1)], 144)
DB, DH, Z0 = 29.0, 17.2, DZ+.35                             # 구리 돔: 밑반지름 29, 높이 17.2
def dome(t, a, e=0.):
    """t 0(밑) -> 1(꼭대기). 타원과 원호의 중간 곡선"""
    th = t*pi/2; r1, z1 = DB*cos(th), DH*sin(th); Rc = (DB*DB+DH*DH)/(2*DH); am = np.arcsin(DB/Rc); r2, z2 = Rc*sin(am*(1-t)), Rc*cos(am*(1-t))-(Rc-DH)
    r, z = (r1+r2)/2+e*cos(th*.8), (z1+z2)/2+e*sin(th*.8+.15); return (r*cos(a), r*sin(a), Z0+z)
NS, NT = 192, 27; dm = bpy.data.meshes.new('Dome'); ph = -pi/2
dm.from_pydata([dome(j/NT*.985, ph+i/NS*2*pi) for i in range(NS) for j in range(NT+1)], [], [[i*(NT+1)+j, (i+1) % NS*(NT+1)+j, (i+1) % NS*(NT+1)+j+1, i*(NT+1)+j+1] for i in range(NS) for j in range(NT)])
[dm.materials.append(MAT[k]) for k in ('CopperA', 'CopperB', 'CopperC')]; tier = rg.permutation([0, 1, 2]*3); dm.polygons.foreach_set('material_index', [int(tier[j//3] if rg.random() > .16 else rg.integers(3)) for i in range(NS) for j in range(NT)]); dm.polygons.foreach_set('use_smooth', [True]*len(dm.polygons)); do = bpy.data.objects.new('Dome', dm); HALL.objects.link(do)
rb = part('CopperRib')
def ridge(a, w, h, n, t1=.985):
    for i in range(n):
        t, u = i/n*t1, (i+1)/n*t1; L = lambda q, s: s*w/2/max(hypot(*dome(q, a)[:2]), .6)
        p = [dome(t, a+L(t, 1)), dome(t, a, h), dome(t, a+L(t, -1)), dome(u, a+L(u, 1)), dome(u, a, h), dome(u, a+L(u, -1))]; yield p
for i in range(NS):
    a = ph+i/NS*2*pi; big = i % 16 == 0
    if not big:
        for p in ridge(a, .09, .10, 9, .62 if i % 2 else .93): part('Seams', 'CopperC').add(p, [[1, 0, 3, 4], [2, 1, 4, 5]])
    else:                                                  # 30도마다 굵은 이음 12줄
        for p in ridge(a, .55, .34, 27): rb.add(p, [[1, 0, 3, 4], [2, 1, 4, 5]])
part('DomeFoot', 'CopperRib', smooth=True).lathe([(29.35, DZ+.1), (29.35, DZ+.5), (28.9, DZ+.6)], 144); zt = Z0+DH
part('DomeCap', 'CopperRib', smooth=True).lathe([(1.5, zt-.25), (1.5, zt+.12), (1.1, zt+.3), (.35, zt+.45), (.3, zt+.9), (.01, zt+.95)], 32); P['Steel'].beam((0, 0, zt+.8), (0, 0, zt+3.0), .09, sides=8)

# ── 기단: 돌쌓기 벽, 넓은 돌바닥, 앞뒤 계단과 옆 계단
ps, pv = P['PodiumStone'], P['Paving']; SW = 24.             # 앞 계단 반폭
def masonry(w, s0, s1, z0, z1, d=0., course=.62, L=2.1):
    w.rect(P['Joint'], s0, s1, z0, z1, d); n = max(1, round((z1-z0)/course)); h = (z1-z0)/n
    for r in range(n):
        x = s0; k = 0
        while x < s1-.01:
            y = min(s1, x+(L*(.5 if (r % 2 and k == 0) else 1))*(1+.25*(rg.random()-.5))); y = s1 if s1-y < .6 else y
            w.rect(ps, x+.02, y-.02, z0+r*h+.02, z0+(r+1)*h-.02, d+.05+.03*rg.random()); x = y; k += 1
def paving(x0, x1, y0, y1, z, t=2.6, part=None, gap=.03):
    P['Joint'].quad((x0, y0, z-.03), (x1, y0, z-.03), (x1, y1, z-.03), (x0, y1, z-.03)); nx, ny = max(1, round((x1-x0)/t)), max(1, round((y1-y0)/t))
    for i in range(nx):
        for j in range(ny): a, b, c_, d = x0+(x1-x0)*i/nx+gap, x0+(x1-x0)*(i+1)/nx-gap, y0+(y1-y0)*j/ny+gap, y0+(y1-y0)*(j+1)/ny-gap; (part or pv).quad((a, c_, z), (b, c_, z), (b, d, z), (a, d, z))
paving(-PX, PX, -PY, -BY, PZ); paving(-PX, PX, BY, PY, PZ); paving(-PX, -BX, -BY, BY, PZ); paving(BX, PX, -BY, BY, PZ); paving(-RW, RW, -BY, -BY+DP, PZ, 1.3)
FW, RWl, BW, LW = Wall((-PX, -PY), (1, 0)), Wall((PX, -PY), (0, 1)), Wall((PX, PY), (-1, 0)), Wall((-PX, PY), (0, -1))
masonry(FW, 0, PX-SW, 0, PZ); masonry(FW, PX+SW, 2*PX, 0, PZ); SD = 12.5
for w, L in ((RWl, 2*PY), (LW, 2*PY)): masonry(w, 0, PY-SD, 0, PZ); masonry(w, PY+SD, L, 0, PZ)
masonry(BW, 0, PX-27, 0, PZ); masonry(BW, PX+27, 2*PX, 0, PZ)
def curb(x0, x1, y0, y1): P['FasciaPanel'].box(x0, x1, y0, y1, PZ, PZ+.95); P['FasciaPanel'].box(x0-.06, x1+.06, y0-.06, y1+.06, PZ+.95, PZ+1.1)
for s in (-1, 1):
    a, b = sorted((s*SW, s*PX)); curb(a, b, -PY, -PY+.5); a, b = sorted((s*27, s*PX)); curb(a, b, PY-.5, PY); a, b = sorted((s*(PX-.5), s*PX)); curb(a, b, -PY+.5, -SD); curb(a, b, SD, PY-.5)
def stairs(w, s0, s1, flights, tread, landing, cheek=.9):
    """벽 w 의 바깥으로 내려오는 계단. 단 높이는 기단 높이를 고르게 나눈 값"""
    n = sum(flights); h = PZ/n; d = 0.; z = PZ; j = P['Joint']; e0 = []
    for fi, f in enumerate(flights):
        for i in range(f): w.rect(ps, s0, s1, z-h, z, d); w.rect(j, s0, s1, z-.05, z-.005, d+.02); z -= h; nd = d+(landing if i == f-1 and fi < len(flights)-1 else tread if (i < f-1) else 0); (pv).quad(w.p(s0, z, nd), w.p(s1, z, nd), w.p(s1, z, d), w.p(s0, z, d)); e0.append((d, z+h)); d = nd
    for s, t in ((s0-cheek, s0), (s1, s1+cheek)):          # 옆막이: 단 진 낮은 벽
        q = 0; zz = PZ; y = 0.
        for fi, f in enumerate(flights): y1 = y+(f-1)*tread+(landing if fi < len(flights)-1 else 0); w.bar(ps, s, t, 0, zz+.35, y, y1+.4); w.bar(P['FasciaPanel'], s-.05, t+.05, zz+.35, zz+.5, y, y1+.45); zz -= f*h; y = y1
    for s in np.linspace(s0, s1, 5)[1:-1]:                  # 난간
        y = 0.; zz = PZ; pts = []
        for fi, f in enumerate(flights): y1 = y+(f-1)*tread; pts += [(y, zz), (y1, zz-(f-1)*h)]; zz -= f*h; y = y1+landing
        for (a, za), (b, zb) in zip(pts[::2], pts[1::2]):
            for hh in (.55, .95): P['Steel'].beam(w.p(s, za+hh, a), w.p(s, zb+hh, b), .06)
            for t in np.linspace(0, 1, 4): P['Steel'].beam(w.p(s, za+(zb-za)*t-.15, a+(b-a)*t), w.p(s, za+(zb-za)*t+.95, a+(b-a)*t), .06)
    return d
sd = stairs(FW, PX-SW, PX+SW, (10, 10, 10), .40, 6.6); stairs(BW, PX-27, PX+27, (15, 15), .40, 4.8); stairs(RWl, PY-SD, PY+SD, (15, 15), .38, 3.6); stairs(LW, PY-SD, PY+SD, (15, 15), .38, 4.6); print('앞 계단 길이', round(sd, 1))
# 앞쪽 낮은 화단(높이 2.2)과 군상 받침
SY = -PY-sd                                                 # 앞 계단이 끝나는 곳
for s in (-1, 1):
    a, b = sorted((s*34., s*PX)); w = Wall((a, -PY-6.5), (1, 0)); masonry(w, 0, b-a, 0, 2.2); [masonry(q, 0, 6.5, 0, 2.2) for q in (Wall((a, -PY), (0, -1)), Wall((b, -PY-6.5), (0, 1)))]
    P['FasciaPanel'].box(a-.1, b+.1, -PY-6.6, -PY-6.0, 2.2, 2.4); part('PlanterSoil', 'Hedge', PLAZA).quad((a, -PY-6.0, 2.15), (b, -PY-6.0, 2.15), (b, -PY, 2.15), (a, -PY, 2.15))
    x0, x1 = sorted((s*25.2, s*33.6)); y0, y1 = SY-1.5, SY+7.5
    for w, L in ((Wall((x0, y0), (1, 0)), x1-x0), (Wall((x1, y0), (0, 1)), y1-y0), (Wall((x1, y1), (-1, 0)), x1-x0), (Wall((x0, y1), (0, -1)), y1-y0)): masonry(w, 0, L, 0, 3.6)
    for k in range(3): part('Kerb', c=PLAZA).box(x0+.15+k*.55, x1-.15-k*.55, y0+.15+k*.55, y1-.15-k*.55, 3.55+k*.42, 3.97+k*.42)
# 뒤쪽 1층 출입구 지붕(위성 사진으로 위치만 확인, 모양은 추정)
P['DrumWhite'].box(-11.5, 11.5, 82, 91.5, 4.0, 4.7); [P['DrumWhite'].cbox(x, y, 0, .7, .7, 4.) for x in np.linspace(-10.5, 10.5, 6) for y in (83, 90.5)]; [P['Glass'].cbox(x, 86, .1, 3.6, .12, 3.7) for x in np.linspace(-8.4, 8.4, 5)]

# ── 앞마당: 분수, 가운데 길, 잔디, 해태, 깃대, 등
pp = lambda n, m, sm=False: part(n, m, PLAZA, sm); GRX, GY0, GY1, FY = 97., -128., -314., -223.
kerb, path = pp('Kerb', 'Kerb'), pp('Path', 'PathStone'); base = pp('Ground', 'PathStone')
base.quad((-GRX-4, GY1-3, -.02), (GRX+4, GY1-3, -.02), (GRX+4, SY-1, -.02), (-GRX-4, SY-1, -.02)); PXH, CR = 9.5, 21.5     # 가운데 길 반폭, 분수 광장 반폭
gr = pp('Lawn', 'Grass')
for sx in (-1, 1):
    for y0, y1, yy in ((GY1, FY-2.8, -1), (FY+2.8, GY0, 1)):
        cx = sx*CR; cy = FY+yy*CR; cut = 6.
        # 분수 광장 쪽 모서리를 파낸 잔디 조각
        ys = (y0, y1); out = [(sx*GRX, ys[0]), (sx*GRX, ys[1])]
        inner = [(sx*PXH, y1 if yy > 0 else y0), (sx*PXH, cy), (sx*(CR-cut), cy), (cx, cy-yy*cut), (cx, FY+yy*2.8)]
        poly = [(sx*PXH, y1 if yy > 0 else y0), (sx*GRX, y1 if yy > 0 else y0), (sx*GRX, FY+yy*2.8)]+inner[:0:-1]
        A = sum(poly[i-1][0]*poly[i][1]-poly[i][0]*poly[i-1][1] for i in range(len(poly))); poly = poly if A > 0 else poly[::-1]; n = len(poly)
        gr.add([(x, y, .10) for x, y in poly], [list(range(n))]); [kerb.beam((*poly[i-1], .05), (*poly[i], .05), .28, .22) for i in range(n)]
def strips(x0, x1, y0, y1, a=3.2):                          # 길바닥의 밝은 석재 무늬
    y = y0
    while y < y1-a: [pp('PathTiles', 'Paving').quad((x, y+.4, .02), (min(x+1.5, x1-.3), y+.4, .02), (min(x+1.5, x1-.3), y+a-.6, .02), (x, y+a-.6, .02)) for x in np.arange(x0+.5, x1-.8, 1.9)]; y += a
hd = pp('Hedges', 'Hedge', True)
def bush(x, y, rx, ry, h, z=0.):
    n = 14; v, f = [], []; s = rg.random()*6; R = 6
    for j in range(R+1):
        for i in range(n): a = i/n*2*pi; q = cos(j/R*pi/2)**.55; k = 1+.10*sin(a*3+s)+.07*sin(a*5+j+s); v.append((x+rx*q*k*cos(a), y+ry*q*k*sin(a), z+h*sin(j/R*pi/2)*(1+.05*sin(a*2+s))-.05))
    hd.add(v, [[j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i] for j in range(R) for i in range(n)])
for y0, y1 in ((GY1+4, FY-CR-3), (FY+CR+3, GY0-4)):
    for sx in (-1, 1): x0, x1 = sorted((sx*3.4, sx*9.2)); strips(x0, x1, y0-4, y1+4)
    base2 = pp('MedianSoil', 'Hedge'); base2.box(-2.9, 2.9, y0, y1, 0, .16); L = y1-y0; n = int(L/6.8); [bush(0, y0+(i+.5)*L/n, 2.7, 3.9, 2.6+.6*rg.random()) for i in range(n)]
    for sx in (-1, 1): kerb.beam((sx*2.95, y0, .1), (sx*2.95, y1, .1), .22, .3); pp('RedKerb', 'RedKerb').beam((sx*9.3, y0-4, .06), (sx*9.3, y1+4, .06), .25, .14)
paving(-CR+1, CR-1, FY-CR+1, FY+CR-1, .035, 1.7, pp('PlazaTiles', 'Paving'))
wt = pp('Pool', 'Water'); wt.lathe([(12.0, .55), (.5, .55)], 64, 0, FY); kerb.lathe([(12.7, 0), (12.7, .75), (11.9, .75), (11.9, .2)], 64, 0, FY)
fs = pp('FountainStone', 'Haetae'); fj = pp('FountainJoint', 'Joint'); [fj.lathe([(6.6-.22*k-.02, .5+k*.36), (6.6-.22*k-.02, .53+k*.36)], 48, 0, FY) for k in range(6)]; fs.lathe([(6.6, .4), (5.5, 2.35), (5.7, 2.35), (5.7, 2.6), (.1, 2.6)], 48, 0, FY)
o8 = 1/cos(pi/8); fs.lathe([(2.6*o8, 2.6), (2.0*o8, 3.3), (1.32*o8, 3.35), (1.25*o8, 7.6), (1.95*o8, 8.3), (2.25*o8, 8.4), (2.25*o8, 9.0), (.01, 9.0)], 8, 0, FY, .5)
for a in np.arange(5)/5*2*pi+pi/2: bush(15.2*cos(a), FY+15.2*sin(a), 2.8, 2.8, .9)
for a in np.arange(40)/40*2*pi: bush(14.6*cos(a), FY+14.6*sin(a), 1.3, 1.3, .55)
for sx in (-1, 1):
    for x, y, r in ((22, FY-24, 3.2), (27, FY-20, 2.6), (22, FY+24, 3.2), (27, FY+20, 2.6), (15, -307, 4.0), (25, -309, 5.0), (31, -303, 3.2), (14, -296, 2.4), (13, -133, 2.2), (17, -131, 2.6), (23, -131, 2.4)): bush(sx*x, y, r, r*.72, .7+.3*rg.random(), .1)
    for x in np.arange(36, 80, 3.4): bush(sx*(x+rg.random()), -PY-3.2+rg.random(), 1.5, 1.3, 1.1+.5*rg.random(), 2.1)
# 잔디 앞 길과 계단 사이 앞뜰
pp('ForeGrass', 'Grass')
for s in (-1, 1): a, b = sorted((s*13., s*GRX)); P['ForeGrass'].quad((a, -119., .10), (b, -119., .10), (b, SY-2., .10), (a, SY-2., .10)); [kerb.beam(p, q, .28, .22) for p, q in (((a, -119, .05), (b, -119, .05)), ((s*13., -119, .05), (s*13., SY-2, .05)))]
paving(-12.6, 12.6, -119, SY-.2, .03, 2.1, P['PlazaTiles'])
def lampost(x, y, z=0., h=4.6):
    lp, gl = pp('LampPosts', 'LampPost', True), pp('Globes', 'Globe', True); lp.lathe([(.26, z), (.26, z+.25), (.17, z+.4), (.15, z+1.0), (.09, z+1.15), (.07, z+h), (.12, z+h+.05), (.05, z+h+.25), (.01, z+h+.4)], 10, x, y)
    for s in (-1, 1): lp.beam((x, y, z+h-.5), (x+s*.55, y, z+h-.05), .07, sides=6); lp.beam((x+s*.55, y, z+h-.05), (x+s*.55, y, z+h-.25), .07, sides=6); gl.lathe([(max(.01, .30*sin(t)), z+h-.53-.30*cos(t)) for t in np.linspace(0, pi, 9)], 16, x+s*.55, y)
for s in (-1, 1):
    for y in np.arange(-300, -128, 21.): lampost(s*11.0, y) if abs(y-FY) > 24 else None
    for x in np.arange(30, 96, 21.): lampost(s*x, -121.)
    for x, y in ((46, -PY+1.6), (60, -PY+1.6), (78, -PY+1.6), (78, -30), (78, 30), (78, PY-1.6), (52, PY-1.6), (31, PY-1.6)): lampost(s*x, y, PZ)
    for x in (18., 18.+0): lampost(s*15.5, -92.5)
# 깃대 2개와 깃발
pole, HP = pp('Flagpoles', 'Steel', True), 30.
def cloth(x, y, z, u, v, L): return (x+u*L*.93, y+.34*sin(u*7.5+.4)*u**.6+.1*sin(v*3+u*4), z+v*L/1.5-.55*u*u*L*.35)
def flag(x, y, korean):                                    # 점(u 0..1, v 0..1)을 바람에 날리는 곡면으로 옮긴다
    L = 4.8; z = HP-L/1.5-.5; W = lambda u, v, e: tuple(np.add(cloth(x, y, z, u, v, L), (0, e, 0)))
    def shape(m, pts, tri, e):
        for sgn in (-1, 1): pp('Flag'+m, m).add([W(u, v, sgn*e) for u, v in pts], [t if sgn < 0 else t[::-1] for t in tri])
    n = 24; g = [(i/n, j/6) for i in range(n+1) for j in range(7)]; shape('FlagWhite' if korean else 'FlagNavy', g, [[i*7+j, (i+1)*7+j, (i+1)*7+j+1, i*7+j+1] for i in range(n) for j in range(6)], .004)
    if not korean: return
    # 태극기: 가로:세로 3:2, 태극 지름은 세로의 1/2, 태극과 괘는 대각선(atan 2/3) 방향으로 놓인다
    R = .25; th = -atan2(2, 3); uv = lambda px, py: (.5+px/1.5, .5+py)
    rot = lambda px, py: uv(px*cos(th)-py*sin(th), px*sin(th)+py*cos(th))
    for m, s in (('FlagRed', 1), ('FlagBlue', -1)):
        # s=1 위쪽 빨강. 경계는 두 개의 반원(지름 R)으로 된 S 자
        N = 40; xs = np.linspace(-R, R, N+1); mid = lambda q: (-(max(R*R/4-(q+R/2)**2, 0))**.5 if q < 0 else (max(R*R/4-(q-R/2)**2, 0))**.5)
        pts = [rot(q, mid(q)*(1-j/8)+s*(max(R*R-q*q, 0))**.5*j/8) for j in range(9) for q in xs]; tri = [[j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i][::s] for j in range(8) for i in range(N)]; shape(m, pts, tri, .014)
    d = .5*(1+0)*0+.25+.125+1/12.                          # 중심에서 괘 가운데까지: 태극 반지름 + 태극 지름의 1/4 + 괘 폭의 절반
    for sx, sy, code in ((-1, 1, (1, 1, 1)), (1, 1, (0, 1, 0)), (-1, -1, (1, 0, 1)), (1, -1, (0, 0, 0))):   # 건, 감, 리, 곤. 안쪽 효부터
        an = atan2(sy*2, sx*3)
        for k, solid in enumerate(code):
            r0 = d+(k-1)*(1/16+0)-1/48*1.0; r1 = r0+1/24
            for t0, t1 in (((-1/8, 1/8),) if solid else ((-1/8, -1/96), (1/96, 1/8))): q = [uv(r*cos(an)-t*sin(an), r*sin(an)+t*cos(an)) for r, t in ((r0, t0), (r1, t0), (r1, t1), (r0, t1))]; n3 = 5; q = [tuple(np.add(np.multiply(q[0], 1-i/n3), np.multiply(q[3], i/n3))) for i in range(n3+1)]+[tuple(np.add(np.multiply(q[1], 1-i/n3), np.multiply(q[2], i/n3))) for i in range(n3+1)]; shape('FlagBlack', q, [[i, n3+1+i, n3+2+i, i+1] for i in range(n3)], .014)
for s in (-1, 1):
    pole.lathe([(.9, 0), (.9, .5), (.24, .55), (.16, 12), (.09, HP), (.01, HP)], 14, s*27., -97.); pole.lathe([(.01, HP), (.17, HP+.12), (.17, HP+.25), (.01, HP+.38)], 12, s*27., -97.); flag(s*27.+.12, -97., s < 0)

# ── 조각: 공과 타원체를 겹쳐 놓고 한 덩어리로 다시 뜬다(복셀 리메시)
def sculpt(name, m, blobs, voxel, tris, smooth=2):
    b = bmesh.new()
    for p, r in blobs:
        r = (r, r, r) if np.isscalar(r) else r; q = bmesh.ops.create_icosphere(b, subdivisions=2 if max(r) > voxel*3 else 1, radius=1.)
        for v in q['verts']: v.co = Vector((v.co.x*r[0]+p[0], v.co.y*r[1]+p[1], v.co.z*r[2]+p[2]))
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = voxel; a.use_smooth_shade = True; a = o.modifiers.new('s', 'SMOOTH'); a.factor = .5; a.iterations = smooth; a = o.modifiers.new('d', 'DECIMATE'); a.ratio = 1.
    dg = bpy.context.evaluated_depsgraph_get(); n = sum(len(p.vertices)-2 for p in o.evaluated_get(dg).data.polygons); a.ratio = min(1, tris/n); dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    out = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); out.name = name; bpy.data.objects.remove(o); out.materials.clear(); out.materials.append(MAT[m]); out.polygons.foreach_set('use_smooth', [True]*len(out.polygons)); return out
def limb(p, q, r0, r1, n=9): return [(tuple(np.array(p)*(1-t)+np.array(q)*t), r0*(1-t)+r1*t) for t in np.linspace(0, 1, n)]
def haetae():
    b = [((0, 0, 1.34), (1.08, .56, .56)), ((-.78, 0, 1.32), (.55, .58, .66)), ((.62, 0, 1.40), (.56, .56, .66))]; b += limb((.72, -.02, 1.55), (1.06, -.12, 2.12), .52, .46)
    hx, hy, hz = 1.12, -.22, 2.34; H = lambda x, y, z: (hx+x*.97-y*.22, hy+x*.22+y*.97, hz+z)                             # 머리는 관람객(-y) 쪽을 본다
    b += [((hx, hy, hz), (.54, .50, .52)), (H(0, -.10, .28), (.42, .38, .26)), (H(0, -.34, -.10), (.36, .26, .20)), (H(0, -.30, -.36), (.38, .28, .13)), (H(0, -.26, -.58), (.17, .15, .26))]
    b += [(H(0, -.60, .02), (.15, .13, .13)), (H(-.13, -.57, -.02), (.10, .09, .08)), (H(.13, -.57, -.02), (.10, .09, .08))]     # 코
    for k in range(13): t = k/12*2-1; b += [(H(.40*t, -.60+.24*t*t, -.13+.07*t*t), (.07, .06, .045)), (H(.38*t, -.58+.24*t*t, -.33+.07*t*t), (.07, .06, .04))]     # 입술
    for k in range(8): t = k/7*2-1; b.append((H(.31*t, -.57+.22*t*t, -.23+.06*t*t), (.036, .04, .062)))                   # 이
    for s in (-1, 1):
        b += [(H(s*.22, -.47, .16), .135), (H(s*.22, -.585, .16), .055), (H(s*.33, -.56, -.25), (.045, .045, .11)), (H(s*.50, -.02, -.02), (.10, .15, .22))]
        b += [(H(s*(.06+.07*k), -.50+.012*k*k, .30+.035*k-.012*k*k), (.075, .07, .05)) for k in range(6)]+[(H(s*.50, -.10+.12*k, -.30-.03*k), .10) for k in range(4)]     # 눈썹, 갈기
    b += [(H(.17*(i-1), -.30+.13*j, .50-.02*j-.03*(i-1)**2), .075) for i in range(3) for j in range(4)]
    for x, y, f in ((.78, -.32, 1), (.70, .32, 1), (-.90, -.33, 0), (-.82, .33, 0)):
        b += limb((x, y, 1.2), (x+.02, y, .26), .33 if f else .38, .25)+[((x+.10, y, .17), (.36, .28, .18))]+[((x+.37, y+k*.15, .12), (.11, .075, .12)) for k in (-1, 0, 1)]
    for i in range(7): t = i/6*2.0; b.append(((-1.24-.16*sin(t), .02, 1.70-1.0*i/6), (.17, .22, .15)))                    # 꼬리
    for i in range(15): t = i/14; b.append(((-1.12+1.72*t, 0, 1.92+.05*cos(t*5)+max(0, t-.8)*.9), (.075, .11, .085)))      # 등줄기
    for sy in (-1, 1):
        for i in range(6):                                 # 옆구리 비늘
            for j in range(4): x = -.36+i*.15+(j % 2)*.075; z = 1.08+j*.17; b.append(((x, sy*(.565*(max(0, 1-((z-1.34)/.56)**2-(x/1.08)**2))**.5+.0), z), .078))
        for cx in (.74, -.88):                             # 다리 위쪽의 소용돌이 털
            for k in range(3):
                for q in np.arange(9)/9*2*pi: b.append(((cx-.10+.11*cos(q)+.04*k, sy*(.60-.03*k), 1.62-.27*k+.11*sin(q)), .036))
                b.append(((cx-.10+.04*k, sy*(.60-.03*k), 1.62-.27*k), .05))
        for k in range(6): b.append(((.60+.09*k, sy*(.52-.01*k)-.03*k, 1.86+.07*k), .085))
    return sculpt('Haetae', 'Haetae', b, .024, 17000 if not FAST else 9000, 1)
def figure(x, y, z, h=3.0, face=0., arm=((.5, .1, 1.1), (-.5, .1, .4)), step=.25, robe=False, lean=0.):
    """서 있는 사람. arm: 두 손의 위치(어깨 기준, 앞=-y)"""
    k = h/3.; c, s = cos(face), sin(face); T = lambda p: (x+k*(p[0]*c-p[1]*s), y+k*(p[0]*s+p[1]*c), z+k*p[2]); b = []; hip, sh = 1.45, 2.38; L = lambda t: lean*t
    b += limb((0, L(.0), hip), (0, L(.5), 1.95), .27, .25)+[((0, L(.8), 2.18), .30), ((0, L(1), 2.56), .13), ((0, L(1.05)-.03, 2.80), .19), ((0, L(1.05)+.05, 2.84), .19)]
    if robe: b += [((0, L(-.1)+.03*i, 1.5-i*.165), .27+.045*i) for i in range(10)]
    else:
        for q, f in ((-.16, -step), (.16, step)): b += limb((q, 0, hip), (q*1.1, f*.8-.08, .8), .20, .15)+limb((q*1.1, f*.8-.08, .8), (q*1.2, f*1.5, .08), .145, .09)+limb((q*1.2, f*1.5, .07), (q*1.2, f*1.5-.24, .06), .08, .06, 4)
        b += [((.0, .0, 1.32), .31), ((.05, .10, 1.12), .30), ((-.05, .16, .98), .27)]
    for q, hnd in zip((.33, -.33), arm): el = (q*1.35, L(.8)+hnd[1]*.45, sh+(hnd[2]*.38 if hnd[2] > 0 else -.45)); b += limb((q, L(.8), sh-.05), el, .125, .10, 7)+limb(el, (q+hnd[0]*.4, L(.8)+hnd[1], sh+hnd[2]), .10, .065, 7)
    return [(T(p), np.array(r)*k if not np.isscalar(r) else r*k) for p, r in b]
def patriots():                                            # 애국애족의 군상: 고리를 들어 올린 사람들
    b = [((0, 0, .05), (3.3, 1.7, .34)), ((1.8, .1, .2), (1.6, 1.2, .3))]
    b += figure(-1.6, -.2, .25, 3.0, .5, ((.6, -.1, 1.15), (.1, -.5, .9)), .35)+figure(-.75, -.55, .25, 2.9, .2, ((.4, 0, 1.1), (-.1, -.4, .5)), .2, True)+figure(.15, -.1, .25, 3.1, -.3, ((.1, .1, 1.1), (-.2, -.2, -.55)), .3)+figure(-.6, .65, .25, 3.0, 2.9, ((.2, 0, 1.1), (-.2, -.1, 1.0)), .2)
    b += figure(1.15, .35, .1, 2.6, -.7, ((.9, -.4, .7), (-.2, -.3, .4)), .35, False, .25)+figure(2.1, -.2, -.75, 2.5, -1.0, ((.5, -.3, .8), (-.3, .1, -.5)), .1, True, .2)+limb((2.1, -.3, .45), (3.1, -.75, .3), .38, .16)
    cz = 4.35; b += [((-.35+1.12*cos(a), -.05+.35*cos(a), cz+1.12*sin(a)), (.09, .13, .09)) for a in np.arange(64)/64*2*pi]
    b += [((-.35+q, -.05+.31*q, cz+((max(.3136-(q+.56)**2, 0))**.5 if q < 0 else -(max(.3136-(q-.56)**2, 0))**.5)), (.06, .10, .06)) for q in np.linspace(-1.12, 1.12, 60)]
    return sculpt('PatriotGroup', 'Bronze', b, .045, 9000 if not FAST else 4000)
def fountain_group():                                      # 평화와 번영의 상: 비둘기를 든 여인과 아이들
    b = [((0, 0, .15), (1.95, 1.7, .55)), ((0, 0, .5), (1.2, 1.1, .4))]+figure(0, 0, .55, 4.1, 0, ((-.45, -.05, .95), (.35, -.38, -.28)), .1, True); hx, hy, hz = -.62*1.0, -.07, .55+4.1/3*(2.38+.95)
    hx = 4.1/3*(.33-.45*.4)*1.; b += [((hx, hy, hz+.12), (.12, .22, .11)), ((hx, hy-.22, hz+.22), .08)]+[((hx+s*.09*i, hy+.03*i, hz+.16+.05*i), (.09, .10-.008*i, .03)) for s in (-1, 1) for i in range(1, 6)]
    b += [((-.62+.10*i, -.52, 2.95+.15*i), (.05, .05, .10)) for i in range(7)]                                             # 볏단
    b += figure(-1.05, -.35, -.05, 2.2, .5, ((.3, -.5, .3), (-.2, -.4, -.2)), .1, True)+figure(1.1, -.3, .1, 1.7, -.4, ((.6, -.3, .6), (-.4, -.3, .5)), .2)+figure(.9, .8, 0, 2.1, 2.6, ((.3, -.5, .2), (-.2, -.4, .1)), .1, True)+figure(-.8, .9, 0, 1.8, 3.6, ((.5, -.3, .5), (-.3, -.3, .3)), .1)
    return sculpt('PeaceGroup', 'Bronze', b, .045, 9000 if not FAST else 4000)
def child():                                               # 피리 부는 아이(걸터앉은 자세)
    b = limb((0, 0, .1), (0, -.02, .62), .20, .17)+[((0, -.03, .98), .17), ((0, 0, 1.03), .17)]
    for s in (-1, 1): b += limb((s*.12, -.05, .08), (s*.18, -.50, .05), .13, .10)+limb((s*.18, -.50, .05), (s*.16, -.52, -.52), .09, .06)+[((s*.16, -.60, -.55), (.06, .12, .05))]+limb((s*.20, -.02, .62), (s*.34, -.16, .60), .08, .06, 5)+limb((s*.34, -.16, .60), (s*.12-.10, -.27, .90), .06, .04, 6)
    return sculpt('FluteChild', 'Bronze', b+limb((.02, -.24, .92), (-.52, -.30, .88), .028, .028, 14), .028, 2500)
def lion(): return sculpt('LionHead', 'Bronze', [((0, 0, 0), (.30, .26, .30)), ((0, -.22, -.06), (.18, .16, .15)), ((-.2, -.02, .24), .09), ((.2, -.02, .24), .09), ((0, -.30, .0), .07), ((-.11, -.2, .10), .05), ((.11, -.2, .10), .05)], .035, 700)
def put(m, x, y, z, rot=0., s=1., mirror=False, name=None): o = bpy.data.objects.new(name or m.name, m); o.location = (x, y, z); o.rotation_euler.z = rot; o.scale = (-s if mirror else s, s, s); PLAZA.objects.link(o); return o
def flipped(m): q = m.copy(); q.name = m.name+'Mirror'; b = bmesh.new(); b.from_mesh(q); [setattr(v.co, 'x', -v.co.x) for v in b.verts]; bmesh.ops.reverse_faces(b, faces=b.faces); b.to_mesh(q); b.free(); return q
t0 = time.time(); extra = []; hm = haetae(); pm = patriots(); hs = pp('HaetaeBase', 'Haetae')
for s in (-1, 1):
    x, y = s*17., -303.                                    # 받침: 쌓은 돌 + 허리가 들어간 윗받침
    for w, L in ((Wall((x-2.15, y-1.6), (1, 0)), 4.3), (Wall((x+2.15, y-1.6), (0, 1)), 3.2), (Wall((x+2.15, y+1.6), (-1, 0)), 4.3), (Wall((x-2.15, y+1.6), (0, -1)), 3.2)):
        w.rect(P['Joint'], 0, L, 0, 1.95)
        for r in range(4): n = 4 if L > 4 else 3; [w.rect(hs, i*L/n+.02, (i+1)*L/n-.02, r*.485+.02, (r+1)*.485-.015, .04) for i in range(n)]
    hs.box(x-2.15, x+2.15, y-1.6, y+1.6, 1.94, 1.98); hs.box(x-1.75, x+1.75, y-1.2, y+1.2, 1.98, 2.35); hs.box(x-1.5, x+1.5, y-.95, y+.95, 2.35, 3.0); hs.box(x-1.7, x+1.7, y-1.12, y+1.12, 3.0, 3.3)
    extra.append(put(hm if s < 0 else flipped(hm), x-s*.0, y, 3.28)); extra.append(put(pm if s > 0 else flipped(pm), s*29.4, (SY-1.5+SY+7.5)/2, 4.75, 0, 1.12))
extra.append(put(fountain_group(), 0, FY, 9.0)); ch, li = child(), lion()
for k in range(4): a = k*pi/2-pi/2; extra.append(put(ch, 1.95*cos(a), FY+1.95*sin(a), 3.25, a+pi/2))
for k in range(8): a = (k+.5)*pi/4; extra.append(put(li, 6.25*cos(a), FY+6.25*sin(a), 1.35, a+pi/2))
print('조각', round(time.time()-t0, 1), 's', flush=True)

ROOM = dict(globals()); exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'inside.py'), encoding='utf-8').read(), 'inside.py', 'exec'), ROOM)      # 로텐더홀과 본회의장

objs = [o for o in (p.done() for p in P.values()) if o]+cols+extra+ROOM['copies']+[do]
tri = {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in objs}; print('삼각형', sum(tri.values()), sorted(((v, k) for k, v in tri.items()), reverse=True)[:12]); allz = [v.co.z for o in objs if o.name.startswith(('Dome', 'Steel')) for v in o.data.vertices]; print('꼭대기', round(max(allz), 2), flush=True)
root = bpy.data.objects.new('NationalAssembly', None); HALL.objects.link(root); [setattr(o, 'parent', root) for o in objs]
if not FAST:
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs+[root]]; bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=OUT+'/national_assembly.glb', use_selection=True, export_apply=True, export_texcoords=False); bpy.ops.wm.usd_export(filepath=OUT+'/national_assembly.usdz', selected_objects_only=True)
if os.environ.get('GLBONLY'): sys.exit()

# ── 미리보기용 주변 (모델 파일에는 들어가지 않음)
mat('Land', (.10, .115, .055), 0, 1.); mat('Road', (.075, .075, .078), 0, .9); mat('River', (.03, .055, .065), .2, .12); mat('Leaf', (.035, .065, .018), 0, .9); mat('Leaf2', (.055, .085, .022), 0, .9); mat('Blossom', (.74, .50, .54), 0, .9); mat('Bark', (.12, .065, .04), 0, .9); mat('City', (.42, .42, .42), 0, .7); mat('Mass', (.50, .47, .43), 0, .7)
s = lambda n, m: part(n, m, AROUND); s('Land', 'Land'); P['Land'].quad((-3500, -4500, -.25), (3500, -4500, -.25), (3500, 420, -.25), (-3500, 420, -.25)); s('River', 'River').quad((-6000, 420, -3), (6000, 420, -3), (6000, 1650, -3), (-6000, 1650, -3)); P['Land'].quad((-6000, 1650, -.5), (6000, 1650, -.5), (6000, 9000, -.5), (-6000, 9000, -.5))
rd2 = s('Roads', 'Road')
for a in ((-112, 112, -127, -120), (-112, 112, -332, -317), (-116, -103, -332, 120), (103, 116, -332, 120), (-112, 112, 96, 112), (-1200, 1200, -372, -345)): rd2.box(*a, -.3, .04, False)
ms = s('Massing', 'Mass')                                  # 의원회관, 소통관, 도서관, 의정관
for x0, x1, y0, y1, h in ((-160, -122, -308, -158, 40), (-275, -160, -308, -280, 40), (-275, -160, -186, -158, 40), (-221, -145, -112, -36, 20), (134, 214, -275, -187, 28), (225, 285, -262, -200, 32)): ms.box(x0, x1, y0, y1, 0, h, False); [part('MassGlass', 'Glass', AROUND).box(x0-.1, x1+.1, y0-.1, y1+.1, z, z+2, False) for z in np.arange(3, h-2, 4.)]; [ms.cbox(x, y, 0, .9, .9, h) for x in np.arange(x0, x1+.1, 5.) for y in (y0, y1)]; [ms.cbox(x, y, 0, .9, .9, h) for y in np.arange(y0, y1+.1, 5.) for x in (x0, x1)]
ct = s('City', 'City'); rg = np.random.default_rng(5)
for _ in range(1500):
    x, y = rg.uniform(-3000, 3200), rg.uniform(-4200, -420); h = 18+30*rg.random()+(rg.random() < .08)*90*rg.random(); w = 22+24*rg.random(); ct.cbox(x, y, -1, w, w*.8, h)
for _ in range(1500): x, y = rg.uniform(-5000, 5000), rg.uniform(1750, 5000); ct.cbox(x, y, -1, 30+30*rg.random(), 24, 15+45*rg.random()**2)
[s(n, m).done() for n, m in (('Land', 'Land'), ('River', 'River'), ('Roads', 'Road'), ('Massing', 'Mass'), ('MassGlass', 'Glass'), ('City', 'City'))]
def blob(name, m, seed, clumps):
    q = np.random.default_rng(seed); b = bmesh.new()
    for c, r, f in clumps(q):
        e = bmesh.ops.create_icosphere(b, subdivisions=3, radius=1.); ph0 = q.random(3)*6
        for v in e['verts']: k = 1+.10*sin(v.co.x*6+ph0[0])*sin(v.co.y*6+ph0[1])+.08*sin(v.co.z*9+ph0[2])+.05*sin(v.co.x*17+v.co.y*13); v.co = Vector((v.co.x*r*k+c[0], v.co.y*r*k+c[1], v.co.z*r*f*k+c[2]))
    n = len(b.faces); [b.faces.ensure_lookup_table()]
    e = bmesh.ops.create_cone(b, segments=7, radius1=.24, radius2=.12, depth=6., cap_ends=False); [setattr(v, 'co', v.co+Vector((.25*sin(v.co.z*.6), 0, 3.))) for v in e['verts']]; b.faces.ensure_lookup_table()
    for i, fc in enumerate(b.faces): fc.material_index = int(i >= n); fc.smooth = True
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); me.materials.append(MAT[m]); me.materials.append(MAT['Bark']); return me
pine = [blob(f'Pine{i}', 'Leaf', i, lambda q: [((q.normal()*1.4, q.normal()*1.4, 4.6+3.6*q.random()), 1.0+.7*q.random(), .42) for _ in range(10)]) for i in range(3)]
leaf = [blob(f'Tree{i}', 'Leaf2', 9+i, lambda q: [((q.normal()*1.3, q.normal()*1.3, 5+2.2*q.random()), 1.4+.7*q.random(), .85) for _ in range(9)]) for i in range(2)]
cherry = [blob(f'Cherry{i}', 'Blossom', 20+i, lambda q: [((q.normal()*1.9, q.normal()*1.9, 4.2+1.6*q.random()), 1.2+.6*q.random(), .75) for _ in range(12)]) for i in range(2)]
def plant(ms_, x, y, s0, z=0.): o = bpy.data.objects.new('Tree', ms_[rg.integers(len(ms_))]); k = s0*(.85+.35*rg.random()); o.location = (x, y, z); o.scale = (k, k, k); o.rotation_euler.z = rg.random()*6; AROUND.objects.link(o)
for sx in (-1, 1):
    for _ in range(26): plant(pine, sx*rg.uniform(34, 84), rg.uniform(-90, -73), 1.15)
    for _ in range(60): plant(pine if rg.random() < .7 else leaf, sx*rg.uniform(80, 99), rg.uniform(-310, -130), 1.2)
    for _ in range(40): plant(leaf, sx*rg.uniform(118, 131), rg.uniform(-330, 100), 1.1)
    for y in np.arange(-60, 62, 8.): plant(leaf, sx*94, y, .8)
for x in np.arange(-330, 330, 9.): plant(cherry, x, 205-abs(x+60)*.25+rg.normal()*2, 1.3); plant(cherry, x+4, 222-abs(x+60)*.25+rg.normal()*2, 1.3)
for _ in range(420): plant(leaf, rg.uniform(-600, 600), rg.uniform(240, 400), 1.3)
for _ in range(500): x, y = rg.uniform(-900, 900), rg.uniform(-420, 180); (abs(x) > 300) and plant(leaf, x, y, 1.4)
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
def sky(a, b): ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1); ramp.color_ramp.elements[1].position = .7
def light(kind, n, loc, to=None, **k):
    l = bpy.data.lights.new(n, kind); [setattr(l, a, b) for a, b in k.items()]; o = bpy.data.objects.new(n, l); AROUND.objects.link(o); o.location = loc
    if to is not None: o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return l
L = light('SUN', 'Sun', (0, 0, 300), Vector((0, 0, 300))-Vector((-.38, -.62, .62)), angle=.01); night = []
for x, y in COLS:                                          # 기둥마다 위에서 비추는 흰 등
    nx_, ny_ = (np.sign(x) if abs(x) > GX-1 else 0), (np.sign(y) if abs(y) > GY-1 else 0); night.append((light('SPOT', 'ColLight', (x+nx_*3.4, y+ny_*3.4, 37.2), (x, y, 20), spot_size=.75, spot_blend=.9, color=(.92, .96, 1)), 9000))
for s_ in (-1, 1):                                         # 벽을 적시는 따뜻한 등과 처마 띠 조명
    for wx in (0, 1):
        ln = (2*BX if wx else 2*BY); p = (0, s_*(BY+6), 37.4) if wx else (s_*(BX+6), 0, 37.4); q = (0, s_*(BY-2), 10) if wx else (s_*(BX-2), 0, 10); l = light('AREA', 'WallWash', p, q, shape='RECTANGLE', size=ln, size_y=1., color=(1, .62, .30)); night.append((l, 26000 if wx else 17000))
for a in np.arange(12)/12*2*pi: night.append((light('SPOT', 'DomeLight', pol(35.5, a, 43.0), pol(12, a, 66), spot_size=1.5, spot_blend=1., color=(.55, 1., .80)), 42000))
night.append((light('AREA', 'Entrance', (0, -BY-1, 36.5), (0, -BY+4, 12), shape='RECTANGLE', size=12, size_y=2, color=(1, .7, .35)), 2600)); night.append((light('SPOT', 'Fountain', (0, FY-11, 1.2), (0, FY, 9), spot_size=1.2, spot_blend=.8, color=(1, .85, .6)), 3500))
strip = part('CorniceLight', 'Downlight', AROUND); loop(strip, [(-.55, 42.60), (-.42, 42.72)]); strip.done()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 12000; cam.data.clip_start = .5
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 16 if FAST else 64; SC.eevee.use_raytracing = not FAST; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
def mood(n):
    sky(*(((.05, .04, .07), (.004, .008, .03)) if n else ((.62, .74, .86), (.10, .25, .55)))); L.energy = .10 if n else 3.3; L.color = (.5, .6, 1) if n else (1, .94, .85); bg.inputs[1].default_value = .8 if n else .9
    for l, e in night: l.energy = e if n else 0
    E = lambda m, c, s: (MAT[m].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].__setattr__('default_value', (*c, 1)), MAT[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].__setattr__('default_value', s if n else 0))
    E('Globe', (1, .82, .55), 14); E('Downlight', (1, .78, .48), 9); E('GlassPale', (1, .86, .62), 1.7); E('FasciaPanel', (1, .80, .55), .22); E('Grass', (.10, .13, .03), .10); E('Paving', (1, .68, .4), .05); E('PodiumStone', (1, .68, .4), .06); [E(k, (.16, .42, .31), v) for k, v in (('CopperA', .17), ('CopperB', .20), ('CopperC', .145), ('CopperRib', .05))]; E('DrumWhite', (1, .84, .62), .16)
SHOTS = dict(night=(1, (-62, -170, 8), (4, 0, 28), 26, 1400, 933), dome=(0, (-78, -108, 84), (0, -4, 50), 40, 1200, 900), portico=(0, (-38, -61.5, 7.2), (-4, -46, 25), 20, 1200, 900), day=(0, (-58, -330, 26), (0, -40, 27), 36, 1400, 933),
             front=(0, (0, -352, 9), (0, 0, 26), 45, 1280, 790), back=(0, (170, 260, 60), (0, 0, 25), 40, 1200, 800), haetae=(0, (-13.5, -311, 4.6), (-17, -303, 4.5), 42, 1000, 800), statue=(0, (8, -112, 5), (28, -84, 5), 45, 1000, 800), fountain=(0, (-14, -247, 5), (0, -223, 7), 35, 900, 1000), flag=(0, (-24, -120, 26), (-24.4, -97, 27.3), 90, 900, 700), top=(0, (0, -60, 260), (0, 0, 40), 35, 1200, 900), corner=(0, (120, -100, 8), (20, 0, 27), 32, 1200, 900))
def shot(n):
    dark, p, t, lens, w_, h = SHOTS[n]; mood(dark); t0 = time.time(); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; r.resolution_x, r.resolution_y = w_, h; r.resolution_percentage = 70 if FAST else 100
    r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 82; r.filepath = f'{OUT}/preview_{n}.jpg'; bpy.ops.render.render(write_still=True); print(n, round(time.time()-t0, 1), flush=True)
[shot(n) for n in ONLY]
if not FAST: dark, p, t, lens, w_, h = SHOTS['day']; mood(dark); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; r.resolution_x, r.resolution_y = w_, h
bpy.context.scene.render.filepath = '//'   # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if not FAST: bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=OUT+'/national_assembly.blend', compress=True)
