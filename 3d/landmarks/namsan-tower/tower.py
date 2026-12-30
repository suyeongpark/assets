"""N서울타워(남산타워)와 남산 정상부 모델. 단위 m, 광장과 타워 바닥이 z=0, 꼭대기가 z=236.7. x 동쪽, y 북쪽.
  python tower.py [출력 폴더]   -> namsan_tower.glb / .usdz / .blend 와 web/src/locks.bin.gz(자물쇠의 자리)
  환경 변수: EXPORT=0 이면 내보내지 않는다. SHOT=x,y,z,tx,ty,tz,렌즈 를 주면 그 자리의 그림(shot.png)만 뽑는다
높이는 공개 수치(전체 236.7, 탑신 135.7, 안테나 101), 나머지 치수는 사진에서 잰 비율이다. 정상부는 summit.py, 전망층의 방은 deck.py."""
import bpy, gzip, os, sys, time, numpy as np
from math import cos, pi, sin
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import HERE, MAT, PARTS, ROOT, SITE, Part, arr, circ, group, gz, height, mat, part, pol
import deck, summit
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else HERE; SC = bpy.context.scene; t0 = time.time()
root = group('NamsanTower', 'Tower')
for n, c in (('Tower', 'Tower'), ('Deck', 'Deck'), ('Summit', 'Summit'), ('Cabin', 'Cable car')): group(n, c, 'NamsanTower')
for a in [('Concrete', (.66, .63, .53), 0, .75), ('Cladding', (.40, .37, .29), .30, .45), ('White', (.80, .81, .80), 0, .5), ('Glass', (.018, .030, .036), .1, .08), ('DeckGlass', (.018, .030, .036), .1, .08), ('GlassBlue', (.045, .13, .14), .3, .10), ('Frame', (.34, .34, .32), .6, .4), ('Dark', (.045, .047, .05), .4, .55), ('Steel', (.40, .42, .43), .8, .42), ('Red', (.62, .035, .03), 0, .45), ('MastWhite', (.85, .85, .83), 0, .45),
          ('Paving', (.36, .34, .31), 0, .9), ('Stone', (.50, .485, .45), 0, .8), ('Joint', (.17, .165, .155), 0, .9), ('Deck', (.165, .078, .045), 0, .75), ('Wood', (.12, .058, .032), 0, .8), ('Iron', (.045, .047, .052), .5, .5), ('Mesh', (.10, .10, .105), .6, .5), ('Asphalt', (.055, .056, .06), 0, .95), ('Soil', (.09, .06, .035), 0, 1.), ('Basalt', (.105, .100, .095), 0, .92), ('Rampart', (.40, .365, .30), 0, .92),
          ('RedWood', (.38, .055, .028), 0, .6), ('Green', (.020, .17, .135), 0, .6), ('Yellow', (.70, .42, .08), 0, .6), ('Plank', (.30, .10, .045), 0, .8), ('Tile', (.062, .066, .072), 0, .7), ('Ridge', (.60, .59, .55), 0, .8), ('RoofMetal', (.25, .27, .29), .5, .5), ('RoofBlue', (.06, .22, .48), .1, .5), ('SignGreen', (.03, .16, .07), 0, .5), ('Leaf', (.05, .11, .03), 0, .9), ('Rope', (.05, .05, .05), .5, .5),
          ('Cabin', (.72, .73, .72), .3, .35), ('CabinIn', (.62, .62, .60), 0, .7), ('CabinFloor', (.11, .115, .12), 0, .8), ('Floor', (.135, .150, .160), 0, .16), ('Ceil', (.21, .225, .235), 0, .9), ('Ceil2', (.55, .55, .53), 0, .9), ('RoomWall', (.36, .36, .34), .1, .6), ('RoomFrame', (.20, .21, .21), .6, .4), ('RoomDark', (.030, .032, .036), .2, .6), ('Chrome', (.62, .63, .64), .95, .22), ('Core', (.30, .30, .29), .6, .38), ('RoomSign', (.75, .77, .74), 0, .5), ('Scope', (.78, .79, .78), .1, .35), ('Bench', (.36, .20, .10), 0, .5)]: mat(*a)
mat('Lamp', (1, 1, 1), 0, .5, (1, .9, .75)); mat('Beacon', (1, .1, .05), 0, .4, (1, .05, .02)); mat('RoomLamp', (1, .98, .94), 0, .5, (1, .93, .82)); mat('Globe', (.92, .92, .90), 0, .35, (1, .9, .75)); mat('ExitSign', (.05, .55, .22), 0, .4, (.1, 1, .4)); mat('Pane', (.55, .68, .68), 0, .05, alpha=.16); mat('CabinGlass', (.40, .52, .54), 0, .05, alpha=.07)
P = lambda m, s=False: part('Tower', m, s)

# ── 몸통: 위로 갈수록 살짝 가늘어지고 1.5m마다 이음 홈이 있다. 한 줄로 난 작은 환기창과 점검문
R = lambda z: 6.7-1.25*min(1, z/97)**.8
prof = []
for z in np.arange(0, 99, 1.5): prof += [(R(z)-.05, z), (R(z), z+.09), (R(z+1.4), z+1.41)]
P('Concrete', True).lathe(prof, 72)
for i, z in enumerate(np.arange(15.75, 96, 7.5)):
    if 27 < z < 42: continue
    for a in (.55, .55+pi): c = pol(R(z)+.01, a, z); P('Dark').box(c, (.10, .62, .95), a); [P('Frame').box((c[0]+.05*cos(a), c[1]+.05*sin(a), z-.36+k*.18), (.05, .60, .03), a) for k in range(5)]
for a in (2.1, 2.1+pi/2):      # 외벽을 따라 오르는 전선관
    for d in (-.10, .10): P('Frame').line([pol(R(z)+.06, a+d/6, z) for z in (10, 28, 41, 60, 80, 97)], .07, sides=6)
# ── 두 원형 작업대와 그 사이의 통신 장비층 (사진에서 잰 자리)
Z1, Z2 = 28.0, 41.0
P('Glass', True).lathe([(6.35, Z1+1), (6.35, Z2-.7)], 72)
for a in circ(36): P('Frame').beam(pol(6.42, a, Z1+.8), pol(6.42, a, Z2-.5), .12, .20)
for z in np.arange(Z1+1, Z2, 2.3): P('Frame').ring(6.42, z, .20, 72)
def platform(z, ro, ri):
    s = P('Steel'); n = 40
    for a in circ(n): s.beam(pol(ri, a, z), pol(ro, a, z+.25), .14, .28); s.beam(pol(ri, a, z-1.7), pol(ro-.4, a, z+.1), .11); s.beam(pol(ro, a, z+.2), pol(ro, a, z+1.45), .06)
    for r in np.linspace(ri+.5, ro, 9): s.ring(r, z+.12, .10, 80)
    for h in (.75, 1.1, 1.45): s.ring(ro, z+h, .07, 80)
platform(Z2, 10.3, 6.0); platform(Z1, 10.1, 6.2)
for a in circ(18): P('Steel').beam(pol(9.0, a, Z1+.3), pol(9.0, a, Z2), .16, sides=8)
for z in (Z1+4.2, Z1+8.4): P('Steel').ring(9.0, z, .12, 72); [P('Steel').beam(pol(9.0, a, z), pol(6.4, a, z), .09) for a in circ(18)]
def dish(a, r, z, d, tilt=.1):
    """접시 안테나: 오목한 접시와 가운데의 피드, 받침"""
    c = Vector(pol(r, a, z)); n = Vector((cos(a), sin(a), tilt)).normalized(); t = Vector((-sin(a), cos(a), 0)); u = n.cross(t); V, F, m, k = [], [], 24, [(1, .22), (1.0, .02), (.72, -.10), (.38, -.18), (.02, -.20)]
    for x, h in k: V += [c+(t*cos(b)+u*sin(b))*d/2*x+n*d*h for b in circ(m)]
    for j in range(len(k)-1): F += [[j*m+i, j*m+(i+1) % m, (j+1)*m+(i+1) % m, (j+1)*m+i] for i in range(m)]
    P('White', True).add(V, F); P('Steel').beam(c-n*d*.2, c-n*(d*.2+.7), .14, sides=8); P('Steel').beam(c-n*(d*.2+.5)-Vector((0, 0, .9)), c-n*(d*.2+.5)+Vector((0, 0, .9)), .12, sides=8)
for a, z, d in ((.4, Z1+2.3, 2.4), (1.3, Z1+6.4, 1.8), (2.2, Z1+2.2, 2.6), (2.75, Z1+6.6, 1.5), (3.9, Z1+2.4, 2.2), (4.6, Z1+6.3, 2.0), (5.5, Z1+2.2, 1.6), (5.9, Z1+10.4, 1.4), (1.8, Z1+10.6, 1.5), (3.3, Z1+10.5, 1.2)): dish(a, 9.5, z, d)
for a in circ(14, .3): c = pol(9.4, a, Z1+10.4); P('MastWhite').box(c, (.14, .34, 2.0), a)
# 몸통을 비추는 조명: 위 작업대와 전망대 밑
for a in circ(16, .5):
    c = Vector(pol(9.3, a, Z2+.35)); d = Vector((-cos(a), -sin(a), 0)); P('Dark').beam(c, c+Vector((0, 0, .5)), .08); P('Dark').box(c+Vector((0, 0, .75)), (.32, .60, .46), a); P('Lamp').box(c+d*.17+Vector((0, 0, .82)), (.03, .52, .36), a)

# ── 전망대. 큰 원통은 층마다 창 60개, 위 원통은 48개
def drum(r0, z0, r1, z1, bands, n, depth=.32, room=None):
    """벽(위아래 반지름 r0->r1)에 창 띠를 파고 창살을 세운다. bands: [(아래, 위)]. room째 띠는 안이 보이는 전망층"""
    rr = lambda z: r0+(r1-r0)*(z-z0)/(z1-z0); prof = [(rr(z0), z0)]
    for i, (a, b) in enumerate(bands):
        g = depth-.05; P('DeckGlass' if i == room else 'Glass', True).lathe([(rr(a)-g+.03, a), (rr(b)-g+.13, b)], n*3)
        prof += [(rr(a), a), (rr(a)-depth, a)]
        if i == room: P('Cladding', True).lathe(prof, 144); prof = []
        prof += [(rr(b)-depth, b), (rr(b), b)]
        for q in circ(n, .5): P('Frame').beam(pol(rr(a)-.12, q, a), pol(rr(b)-.12, q, b), .13, .26)
        for z in (a+.04, b-.04): P('Frame').ring(rr(z)-.10, z, .10, n*2)
    P('Cladding', True).lathe(prof+[(rr(z1), z1)], 144)
    for z in [z0+.1]+[(b+c)/2 for (_, b), (c, _) in zip(bands, bands[1:])]+[z1-.1]: P('Cladding', True).ring(rr(z)+.03, z, .10, 144)
    for q in circ(n//2, .25): [P('Joint').beam(pol(rr(b)+.005, q, b+.02), pol(rr(c)+.005, q, c-.02), .03) for (_, b), (c, _) in zip([(0, z0)]+bands, bands+[(z1, 0)])]
drum(15.05, 101.3, 15.4, 114.2, [(102.35, 104.2), (105.5, 107.35), (108.6, 110.45), (111.75, 113.7)], 60, room=3)
P('Cladding', True).lathe([(15.4, 114.2), (15.4, 114.6), (14.6, 115.2), (12.3, 116.7), (11.9, 116.7)], 144)
for a in circ(30): P('Joint').beam(pol(14.62, a, 115.21), pol(12.32, a, 116.71), .04)
drum(11.9, 116.7, 12.05, 125.4, [(118.0, 119.8), (121.2, 124.4)], 48)
P('Cladding', True).lathe([(12.05, 125.4), (13.2, 125.8), (13.3, 126.5), (12.7, 126.7), (9.6, 126.9)], 144)
for h in (127.2, 127.7): P('Steel').ring(12.6, h, .07, 96)
for a in circ(60): P('Steel').beam(pol(12.6, a, 126.6), pol(12.6, a, 127.7), .06)
P('White', True).lathe([(9.0, 126.8), (9.0, 129.0), (9.6, 129.4), (9.6, 130.2), (9.0, 130.4), (7.6, 130.5), (7.4, 132.6), (7.7, 132.9), (7.7, 133.4), (5.6, 133.6), (5.4, 135.3), (5.0, 135.7), (.01, 135.7)], 96)
for a in circ(28): P('Glass').box(pol(9.0, a, 128.05), (.12, 1.3, 1.1), a)
for a in circ(24): P('Steel').beam(pol(9.4, a, 130.3), pol(9.4, a, 131.4), .06); P('Steel').beam(pol(7.5, a, 133.4), pol(7.5, a, 134.5), .06)
for r, z in ((9.4, 131.4), (9.4, 130.9), (7.5, 134.5), (7.5, 134.0)): P('Steel').ring(r, z, .06, 96)
for i, a in enumerate(circ(9)): dish(a, 8.4, 131.9, 1.2+.5*(i % 2), .06)
for i, a in enumerate(circ(12, .4)): c = pol(12.0, a, 127.35); P('White' if i % 3 else 'Frame').box(c, (.9, 1.3 if i % 2 else .8, 1.0), a); P('Steel').beam(pol(12.4, a+.1, 126.7), pol(12.4, a+.1, 129.6), .06, sides=6)
# 외벽 점검용 사다리 궤도와 곤돌라 레일
for a, r, z0, z1 in ((.0, 15.75, 100.6, 114.8), (.0, 12.6, 115.2, 126.2)):
    for d in (-.05, .05): P('Steel').beam(pol(r, a+d*15/r, z0), pol(r, a+d*15/r, z1), .16)
    for z in np.arange(z0, z1, .9): P('Steel').beam(pol(r, a-.05*15/r, z), pol(r, a+.05*15/r, z), .08)
P('Steel').ring(15.62, 114.75, .10, 144); [P('Steel').beam(pol(15.3, a, 114.6), pol(15.62, a, 114.75), .08) for a in circ(48)]
# 전망대 밑: 바닥판과 접시 모양 철골
P('Dark', True).lathe([(15.05, 101.3), (14.9, 100.9), (5.4, 100.6)], 144)
for a in circ(24):
    P('Dark').beam(pol(5.9, a, 97.4), pol(15.9, a, 100.4), .20, .34); P('Dark').beam(pol(15.9, a, 100.4), pol(15.05, a, 101.4), .16)
for a in circ(72): P('Dark').beam(pol(9, a, 98.33), pol(15.9, a, 100.4), .07)
for r in (7.3, 8.6, 9.9, 11.2, 12.5, 13.8, 15.0, 15.9): P('Dark').ring(r, 97.4+(r-5.9)*.3, .13 if r < 15.5 else .26, 96)
P('White', True).lathe([(5.4, 96.3), (6.3, 96.8), (6.3, 97.6), (5.4, 97.8)], 96)
for a in circ(24, .5): c = pol(6.7, a, 97.35); P('Lamp').box(c, (.25, .34, .16), a)

# ── 안테나 철탑: 빨강과 하양을 번갈아 칠한 사각 트러스 (구간 경계는 사진에서 잼)
SEG = [(135.7, 7.0, 149.8, 5.4, 'Red', 5), (149.8, 5.4, 164.5, 4.3, 'MastWhite', 6), (164.5, 4.3, 174.7, 3.5, 'Red', 5), (174.7, 3.5, 186.0, 3.1, 'MastWhite', 6), (186.0, 2.3, 194.5, 2.1, 'Red', 6), (194.5, 2.1, 202.4, 1.9, 'MastWhite', 6), (202.4, 1.7, 211.0, 1.5, 'Red', 7)]
for z0, w0, z1, w1, m, n in SEG:
    s = P(m); c = lambda k, t: ((w0+(w1-w0)*t)/2*(1, -1, -1, 1)[k % 4], (w0+(w1-w0)*t)/2*(1, 1, -1, -1)[k % 4], z0+(z1-z0)*t); th = .10+.045*w0; mid = lambda a, b: tuple((x+y)/2 for x, y in zip(a, b))
    for k in range(4):
        s.beam(c(k, 0), c(k, 1), th)
        for i in range(n):
            a, b = i/n, (i+1)/n; s.beam(c(k, a), c(k+1, b), th*.5); s.beam(c(k+1, a), c(k, b), th*.5); s.beam(c(k, b), c(k+1, b), th*.6)
            if w0 > 3: s.beam(mid(c(k, b), c(k+1, b)), mid(c(k+1, b), c(k+2, b)), th*.35); s.box(c(k, b), (th*1.9, th*1.9, th*1.5))
    P('Steel').beam((0, 0, z0), (0, 0, z1), .35, sides=10)
    x = min(w0, w1)*.30      # 안쪽 사다리
    for d in (-.2, .2): P('Steel').beam((x, d, z0), (x*w1/w0, d, z1), .05)
    for z in np.arange(z0, z1, .45): P('Steel').beam((x, -.2, z), (x, .2, z), .03, sides=3)
for z, r in ((149.8, 3.9), (164.5, 3.9), (186.0, 3.1), (202.4, 2.0), (211.0, 1.7)):
    m = P('Red') if z != 186.0 else P('MastWhite'); m.lathe([(.2, z-.12), (r, z-.12), (r, z+.12), (.2, z+.12)], 32); m.ring(r, z+1.1, .07, 32); m.ring(r, z+.6, .05, 32)
    for a in circ(16): m.beam(pol(r, a, z), pol(r, a, z+1.1), .05)
for z0, z1, w, m, st in ((138, 163, 3.6, 'Steel', 2.6), (166.5, 185, 2.5, 'Steel', 2.6)):       # 네 면에 붙은 방송 안테나 판
    for z in np.arange(z0, z1, st):
        for k in range(4): a = k*pi/2; w1 = w-(z-z0)*.045; P(m).beam(pol(w1-.4, a, z), pol(w1+.9, a, z), .08); P('MastWhite').box(pol(w1+.9, a, z), (.10, .5, 1.7), a); [P('Steel').box(pol(w1+1.03, a, z+h), (.16, .42, .03), a) for h in (-.6, -.2, .2, .6)]
P('MastWhite', True).lathe([(.01, 211.1), (1.15, 211.1), (1.15, 221.6), (.9, 222.2), (.01, 222.2)], 24)
for z in np.arange(212.4, 221.5, 1.5): P('Steel').ring(1.17, z, .10, 24)
P('Red', True).lathe([(.42, 222.2), (.36, 228.5)], 14); P('MastWhite', True).lathe([(.34, 228.5), (.26, 234.6), (.01, 234.7)], 14); P('Steel').beam((0, 0, 234.6), (0, 0, 236.7), .07, sides=8)
for z in np.arange(223.4, 234, 1.3): P('Steel').ring(.46, z, .16, 14)
for z, r in ((164.9, 4.0), (186.4, 3.2), (211.4, 1.8)):
    for k in range(4): P('Beacon').beam(pol(r, k*pi/2+.4, z), pol(r, k*pi/2+.4, z+.5), .35, sides=8)

deck.room(); summit.build()
objs = [o for o in (p.done() for p in PARTS.values()) if o]
# ── 자물쇠: 화면은 자리만 읽어 따로 그리고(locks.bin.gz), 모델에는 상자로 줄여 넣는다
K = np.array([[float(v) for v in l] for l in summit.LOCKS]); q = np.round(np.column_stack([K[:, :3]*100, K[:, 3:5]*1000, K[:, 5]*10+K[:, 6], K[:, 7]*100])).astype(np.int16); open(HERE+'/web/src/locks.bin.gz', 'wb').write(gzip.compress(q.tobytes(), 9, mtime=0))
LC = [(.55, .03, .04), (.62, .10, .22), (.60, .42, .05), (.40, .30, .13), (.55, .55, .53), (.05, .16, .42), (.10, .32, .12), (.60, .24, .36), (.48, .10, .32), (.30, .22, .12)]; lk = Part('Locks', 'White', 'Summit'); cols = []
for x, y, z, a, b, c, h, s in K[::12]: lk.box((x, y, z), (.075*s, .035, .085*s), a); cols += [LC[int(c)]]*6
mat('Lock', (1, 1, 1), .1, .4); lk.m = 'Lock'; o = lk.done(); ca = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); ca.data.foreach_set('color', np.repeat(np.array([(*c, 1) for c in cols]), 4, 0).ravel()); nt = MAT['Lock'].node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; nt.links.new(vc.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); objs.append(o)
# ── 산봉우리: 모델 파일에서 건물이 떠 보이지 않게 받치는 땅. 화면은 자료에서 더 자세한 땅을 따로 그린다
mat('Land', (.075, .085, .040), 0, 1.); RR = arr('rings'); RR = np.concatenate([RR[RR < 120][::2], RR[(RR >= 120) & (RR < 300)][::4], RR[(RR >= 300) & (RR < 800)][::2]]); m, n = 200, len(RR); A = circ(m); X, Y = np.outer(np.cos(A), RR), np.outer(np.sin(A), RR); H = height(X, Y)-.35-.8*(RR > 120)
g = Part('Land', 'Land', 'Summit', True); g.add(np.stack([X, Y, H], -1).reshape(-1, 3), [[i*n+j, i*n+j+1, (i+1) % m*n+j+1, (i+1) % m*n+j] for i in range(m) for j in range(n-1)]); objs.append(g.done())
mt = summit.arr('cable').reshape(-1, 3); ROOT['Cabin'].location = mt[len(mt)//3]; ROOT['Cabin'].rotation_euler.z = np.arctan2(*(mt[len(mt)//3-1]-mt[len(mt)//3+1])[[1, 0]])
bpy.context.view_layer.update(); tri = {}
for o in objs: tri[o.name] = sum(len(p.vertices)-2 for p in o.data.polygons)
T = [o for o in objs if o.name.startswith('Tower')]; zs = [v.co for o in T for v in o.data.vertices]; print('꼭대기', round(max(v.z for v in zs), 2), '전망대 지름', round(2*max(d for v in zs if 101.4 < v.z < 114 and (d := (v.x**2+v.y**2)**.5) < 30), 1), '삼각형', sum(tri.values()), sorted(tri.items(), key=lambda k: -k[1])[:14], '자물쇠', len(K), round(time.time()-t0), '초', flush=True)
def save(sel=True):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs+list(ROOT.values())]; bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/namsan_tower.glb', use_selection=True, export_apply=True, export_vertex_color='MATERIAL'); bpy.ops.wm.usd_export(filepath=OUT+'/namsan_tower.usdz', selected_objects_only=True); print('내보냄', [(n, os.path.getsize(f'{OUT}/namsan_tower.{n}')) for n in ('glb', 'usdz')], flush=True)
if os.environ.get('EXPORT') != '0': save()

# ── .blend에만 있는 주변: 산, 숲, 가까운 시가지, 하늘과 카메라 (모델 파일에는 들어가지 않음)
group('Around', 'Surroundings'); rg = np.random.default_rng(2); mat('Hill', (.045, .055, .024), 0, 1.); mat('Leaf0', (.022, .055, .020), 0, .9); mat('Leaf1', (.060, .095, .022), 0, .9); mat('Leaf2', (.10, .120, .03), 0, .9); mat('House', (.40, .38, .35), 0, .8)
RR = arr('rings'); RR = RR[(RR < 2600)][::2]; A = np.arange(0, 720, 2)/720*2*pi; g = part('Around', 'Hill', True); n = len(RR); X, Y = np.outer(np.cos(A), RR), np.outer(np.sin(A), RR); H = height(X, Y)-.02; m = len(A); g.add(np.stack([X, Y, H], -1).reshape(-1, 3), [[i*n+j, (i+1) % m*n+j, (i+1) % m*n+j+1, i*n+j+1] for i in range(m) for j in range(n-1)]); g.done()
import bmesh; blobs = []
for k in range(6):
    b = bmesh.new(); pine = k < 2
    for i in range(9):
        c = rg.normal(size=3)*[1.3, 1.3, .8]+[0, 0, 5.4+pine*(i-4)*.5]; q = bmesh.ops.create_icosphere(b, subdivisions=2, radius=1.4+rg.random()*.7); [setattr(v, 'co', Vector((v.co.x, v.co.y, v.co.z*(.45 if pine else .85)))*(.85+.3*rg.random())+Vector(c)) for v in q['verts']]
    t = bpy.data.meshes.new(f'Tree{k}'); bmesh.ops.create_cone(b, segments=6, radius1=.25, radius2=.12, depth=6, matrix=__import__('mathutils').Matrix.Translation((0, 0, 2.6))); b.to_mesh(t); b.free(); t.polygons.foreach_set('use_smooth', [True]*len(t.polygons)); t.materials.append(MAT[f'Leaf{k//2}']); blobs.append(t)
xy, tk = arr('tree').reshape(-1, 2)/10, arr('treek').reshape(-1, 2); C = ROOT['Around'].users_collection[0]
for (x, y), (k, s) in list(zip(xy, tk))[:9000]: o = bpy.data.objects.new('Tree', blobs[int(k)*2+int(rg.integers(2))]); s = s/100; o.location = (x, y, gz(x, y)-.3); o.scale = (s, s, s*(.95+.2*rg.random())); o.rotation_euler.z = rg.random()*6; C.objects.link(o)
from kit import lines
h = part('Around', 'House')
for p, (k, hh, z) in zip(lines('near', 2), arr('neark').reshape(-1, 3)):
    if np.hypot(*p.mean(0)) < 1500: h.prism(p, z/10-3, z/10+hh/10)
h.done()
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
ramp.color_ramp.elements[0].color = (.62, .74, .86, 1); ramp.color_ramp.elements[1].color = (.10, .25, .55, 1); ramp.color_ramp.elements[1].position = .7; bg.inputs[1].default_value = .9
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; L.energy = 3.6; L.color = (1, .93, .82); so = bpy.data.objects.new('Sun', L); C.objects.link(so); so.rotation_euler = Vector((.55, -.62, .56)).to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 6000; cam.data.clip_start = .05
look = lambda p, t, lens: (setattr(cam, 'location', p), setattr(cam, 'rotation_euler', (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()), setattr(cam.data, 'lens', lens))
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 16; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_x, r.resolution_y = 1200, 800; look((235, -385, 60), (0, 0, 100), 38)
for i, s in enumerate(os.environ.get('SHOT', '').split(';')):
    if s: v = [float(x) for x in s.split(',')]; look(v[:3], v[3:6], v[6]); r.filepath = f'{OUT}/shot{i}.png'; bpy.ops.render.render(write_still=True)
if os.environ.get('EXPORT') != '0': look((235, -385, 60), (0, 0, 100), 38); bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/namsan_tower.blend', compress=True); print('blend', os.path.getsize(OUT+'/namsan_tower.blend'))
