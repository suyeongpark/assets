# ── 내부: 정문 현관과 붉은 카펫 계단, 로텐더홀(중앙홀, 사방 40m), 본회의장(950m²). 재질 이름은 In으로 시작한다
INSIDE = col('Inside'); H3 = PZ+4.95; HW, OP = 20., 14.; SLAB = .75              # 3층 바닥, 홀의 반폭, 위층 뚫린 곳의 반폭
for a in [('InTravertine', (.58, .47, .33), 0, .45), ('InMarbleW', (.66, .62, .55), 0, .18), ('InMarbleG', (.34, .33, .30), 0, .18), ('InMarbleO', (.60, .40, .24), 0, .18), ('InMarbleB', (.055, .050, .045), 0, .14), ('InMarbleN', (.035, .065, .058), 0, .12), ('InMarbleP', (.20, .115, .085), 0, .16),
          ('InPlaster', (.62, .60, .56), 0, .9), ('InBronze', (.075, .055, .042), .5, .45), ('InLattice', (.13, .10, .075), .4, .5), ('InSteel', (.52, .51, .49), .8, .3), ('InRedCarpet', (.25, .016, .020), 0, 1.), ('InWood', (.36, .235, .15), 0, .6), ('InWoodDark', (.085, .034, .022), 0, .3), ('InWoodCeil', (.12, .075, .05), 0, .7), ('InGroove', (.035, .022, .015), 0, .9), ('InFlagWhite', (.86, .86, .85), 0, .7), ('InFlagRed', (.60, .02, .035), 0, .7), ('InFlagBlue', (.01, .055, .26), 0, .7), ('InFlagBlack', (.01, .01, .01), 0, .7),
          ('InDesk', (.56, .235, .062), 0, .3), ('InDeskTrim', (.33, .115, .03), 0, .35), ('InChair', (.60, .50, .37), 0, .55), ('InChairBlue', (.27, .38, .50), 0, .8), ('InLeather', (.50, .20, .045), 0, .4), ('InCarpet', (.25, .275, .30), 0, 1.), ('InPanel', (.70, .60, .43), 0, .85), ('InMaroon', (.24, .012, .035), 0, .6), ('InStone', (.05, .05, .052), 0, .15), ('InGold', (.80, .50, .13), .75, .28), ('InGoldSkirt', (.72, .50, .19), .35, .5),
          ('InBlack', (.012, .012, .014), .1, .4), ('InTerminal', (.05, .055, .06), .2, .4), ('InGlassCeil', (.42, .52, .50), 0, .3), ('InDomeShell', (.33, .33, .32), .1, .7), ('InDomeRib', (.07, .065, .06), .3, .6), ('InDoor', (.10, .045, .028), 0, .35), ('InPlant', (.05, .12, .03), 0, .8),
          ('InLamp', (.95, .90, .80), 0, .4, (1, .86, .62)), ('InDown', (.95, .92, .85), 0, .4, (1, .88, .68)), ('InOculus', (.9, .88, .80), 0, .5, (1, .93, .78)), ('InWindow', (.55, .65, .72), 0, .3, (.8, .9, 1)), ('InScreen', (.02, .025, .04), 0, .35, (.2, .4, .8)), ('InDisplay', (.10, .14, .20), 0, .3, (.6, .8, 1)), ('EntryGlass', (.05, .07, .07), .1, .06)]: mat(*a)
ip = lambda n, m=None, sm=False: part(n, m or n, INSIDE, sm)
class Bend:
    """원점 O를 도는 극좌표로 상자를 휘어 놓는다. a: 각도(+x에서 반시계), r: 거리"""
    def __init__(s, ox, oy): s.o = (ox, oy)
    def p(s, r, a, z): return (s.o[0]+r*cos(a), s.o[1]+r*sin(a), z)
    def box(s, part, r0, r1, a0, a1, z0, z1, step=.6, lean=0.):
        n = max(1, int(abs(a1-a0)*r1/step)); v = []
        for i in range(n+1): a = a0+(a1-a0)*i/n; v += [s.p(r0, a, z0), s.p(r1, a, z0), s.p(r1+lean, a, z1), s.p(r0+lean, a, z1)]
        f = [[0, 1, 2, 3], [n*4+3, n*4+2, n*4+1, n*4]]
        for i in range(n): f += [[i*4+j, i*4+(j+1) % 4, i*4+4+(j+1) % 4, i*4+4+j] for j in range(4)]
        part.add(v, f)
def sharp(b, name, mats, bevel=0., seg=2):
    """bmesh를 모서리를 다듬은 메시로 만든다"""
    if bevel: bmesh.ops.bevel(b, geom=[e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6], offset=bevel, segments=seg, affect='EDGES', profile=.6, clamp_overlap=True)
    bmesh.ops.recalc_face_normals(b, faces=b.faces); m = bpy.data.meshes.new(name); b.to_mesh(m); b.free(); [m.materials.append(MAT[k]) for k in mats]; m.polygons.foreach_set('use_smooth', [True]*len(m.polygons)); m.set_sharp_from_angle(angle=.7); return m
def blocks(name, items, bevel=.02, seg=2):
    """상자 여럿을 재질별 메시로. items: (재질, 가운데, 크기, 앞뒤 기울기)"""
    out = []
    for k in dict.fromkeys(i[0] for i in items):
        b = bmesh.new()
        for m, c, s, t in items:
            if m != k: continue
            e = bmesh.ops.create_cube(b, size=1.)
            for v in e['verts']: x, y, z = v.co.x*s[0], v.co.y*s[1], v.co.z*s[2]; v.co = Vector((c[0]+x*cos(t)+z*sin(t), c[1]+y, c[2]-x*sin(t)+z*cos(t)))
        out.append(sharp(b, f'{name}{len(out)}', [k], bevel, seg))
    return out
copies = []
def inst(ms, x, y, z, rot=0.):
    for m in ms: o = bpy.data.objects.new(m.name, m); o.location = (x, y, z); o.rotation_euler.z = rot; INSIDE.objects.link(o); copies.append(o)
tv, mw, mb, br, pl, red = ip('InTravertine'), ip('InMarbleW'), ip('InMarbleB'), ip('InBronze'), ip('InPlaster'), ip('InRedCarpet')

def ashlar(w, s0, s1, z0, z1, d=0., course=1.2, L=2.4, m=None, holes=()):
    """돌판을 붙인 벽. holes: 비워 둘 (s0, s1, 꼭대기) 문 자리"""
    n = max(1, round((z1-z0)/course)); h = (z1-z0)/n; k = max(1, round((s1-s0)/L)); cut = sorted({s0+(s1-s0)*i/k for i in range(k+1)} | {q for a, b, _ in holes for q in (a, b)}); g = ip('InGroove')
    zs = sorted({z0+i*h for i in range(n+1)} | {t for _, _, t in holes})
    for a, b in zip(cut, cut[1:]):
        for lo, hi in zip(zs, zs[1:]):
            if any(a >= p-.01 and b <= q+.01 and hi <= t+.01 for p, q, t in holes): continue
            w.rect(g, a, b, lo, hi, d); w.rect(m or tv, a+.008, b-.008, lo+.008, hi-.008, d+.012)
def door(w, c, z, wd, h, d, leaves=2, open_=False):
    """나무 문: 틀, 문짝의 널, 손잡이"""
    fr, dk, st = ip('InWoodDark'), ip('InDoor'), ip('InSteel'); w.bar(fr, c-wd/2-.18, c-wd/2, z, z+h+.18, d-.12, d+.10); w.bar(fr, c+wd/2, c+wd/2+.18, z, z+h+.18, d-.12, d+.10); w.bar(fr, c-wd/2, c+wd/2, z+h, z+h+.18, d-.12, d+.10)
    if open_: return
    l = wd/leaves
    for i in range(leaves):
        a = c-wd/2+i*l; w.bar(dk, a+.01, a+l-.01, z+.02, z+h-.01, d-.08, d-.02)
        for j in range(3): t = z+.25+j*(h-.4)/3; w.bar(fr, a+.14, a+l-.14, t, t+(h-.4)/3-.14, d-.02, d+.005)
        s = a+l-.12 if i % 2 == 0 else a+.12; w.bar(st, s-.02, s+.02, z+.85, z+1.45, d+.02, d+.06)

# ── 현관과 계단. s=-1 정문(열려 있다), s=1 뒤쪽(닫힌 나무문)
EY, VC, SWI = BY-DP, 14.2, 5.0; NR = 30; RISE, TREAD = (H3-PZ)/NR, .32
def staircase(s):
    y = lambda t: s*t; q = lambda pt, x0, x1, a, b, z: pt.quad((x0, y(a), z), (x1, y(a), z), (x1, y(b), z), (x0, y(b), z))
    fz = 20.; e = []; t = fz; z = H3                                     # 위에서 아래로: 14단, 참, 15단
    for i in range(NR):
        d = 1.9 if i == 14 else TREAD; e.append((t, t+(d if i < NR-1 else 0), z-RISE)); z -= RISE; t += d
    foot = e[-2][1]; pv_ = ip('InMarbleW')
    for a, b, z in e:
        for part_, x0, x1, dz in ((pv_, -RW, -SWI, 0), (red, -SWI, SWI, .012), (pv_, SWI, RW, 0)):
            part_.quad((x0, y(a), z+dz), (x1, y(a), z+dz), (x1, y(a), z+dz+RISE), (x0, y(a), z+dz+RISE))
            if b > a: q(part_, x0, x1, a, b, z+dz)
        ip('InGold').box(-SWI-.02, -SWI+.05, min(y(a), y(b))-.0, max(y(a), y(b)), z+.01, z+.03); ip('InGold').box(SWI-.05, SWI+.02, min(y(a), y(b)), max(y(a), y(b)), z+.01, z+.03)
    q(pv_, -RW, -SWI, foot, EY, PZ+.002); q(pv_, SWI, RW, foot, EY, PZ+.002); q(red, -SWI, SWI, foot, EY, PZ+.014)
    # 난간: 가운데 두 줄과 양옆
    st = ip('InSteel'); path = [(fz-.1, H3), (e[13][0], e[13][2]+RISE), (e[14][1], e[14][2]), (foot, PZ), (foot+.3, PZ)]
    for x in (-SWI-.35, -SWI/3, SWI/3, SWI+.35):
        for (a, za), (b, zb) in zip(path, path[1:]):
            for hh, w in ((.92, .055), (.50, .03)): st.beam((x, y(a), za+hh), (x, y(b), zb+hh), w, sides=8)
        for (a, za), (b, zb) in zip(path, path[1:]):
            for k in np.linspace(0, 1, 5 if abs(b-a) > 3 else 2): st.beam((x, y(a+(b-a)*k), za+(zb-za)*k-.05), (x, y(a+(b-a)*k), za+(zb-za)*k+.92), .035, sides=6)
    for sx in (-1, 1):                                                   # 옆벽: 돌판과 붙임기둥, 벽등
        w = Wall((sx*RW, y(EY) if sx*s > 0 else y(fz)), (0, -s if sx*s > 0 else s)); L = EY-fz; ashlar(w, 0, L, PZ, VC, .0)
        for k in (.18, .5, .82): w.bar(ip('InMarbleP'), L*k-.3, L*k+.3, PZ, VC, 0, .22)
        for k in (.34, .66): c = L*k; o = w.p(c, 11.4, .20); ip('InLamp', sm=True).lathe([(.03, o[2]-.55), (.16, o[2]-.35), (.24, o[2]+.05), (.20, o[2]+.35), (.10, o[2]+.5)], 14, o[0], o[1]); w.bar(br, c-.12, c+.12, 10.8, 11.0, 0, .24)
    pl.quad((-RW, y(fz), VC), (RW, y(fz), VC), (RW, y(EY), VC), (-RW, y(EY), VC))
    for i in range(4):                                                   # 천장의 우물 무늬와 등
        for j in range(4):
            x, a = -RW+(i+.5)*RW/2, fz+(j+.5)*(EY-fz)/4; ip('InDown').lathe([(.01, VC-.02), (.17, VC-.02)], 14, x, y(a)); br.lathe([(.17, VC-.03), (.24, VC-.03), (.24, VC)], 14, x, y(a))
    for j in range(5): a = fz+j*(EY-fz)/4; pl.box(-RW, RW, y(a)-.12, y(a)+.12, VC-.28, VC)
    for i in range(5): x = -RW+i*RW/2; pl.box(x-.12, x+.12, min(y(fz), y(EY)), max(y(fz), y(EY)), VC-.28, VC)
    return foot
FOOT = staircase(-1); staircase(1); print('계단 끝', FOOT)
iw = Wall((RW, -EY), (-1, 0)); iw.rect(tv, 0, 2*RW, 13.3, VC, .0)         # 정문 위 안쪽 벽
bw = Wall((-RW, EY), (1, 0)); ashlar(bw, 0, 2*RW, PZ, VC); [door(bw, RW+k*3.6, PZ, 2.4, 3.6, .14) for k in (-1, 0, 1)]
for sx in (-1, 1):                                                       # 현관의 화분
    x, y = sx*6.3, -EY+1.3; ip('InMarbleB2', 'InMarbleB', True).lathe([(.32, PZ), (.42, PZ+.55), (.38, PZ+.6), (.01, PZ+.58)], 20, x, y)
    for k in range(26): a, l = k*2.4, .5+.9*rg.random(); h0 = PZ+.6; d = (cos(a), sin(a)); p0 = (x, y, h0); p1 = (x+d[0]*l*.45, y+d[1]*l*.45, h0+1.5-.5*l); p2 = (x+d[0]*l, y+d[1]*l, h0+1.2-l*.5); n = (-d[1]*.05, d[0]*.05); ip('InPlant').add([p0, (p1[0]+n[0], p1[1]+n[1], p1[2]), p2, (p1[0]-n[0], p1[1]-n[1], p1[2])], [[0, 1, 2, 3]])

# ── 로텐더홀 바닥: 연꽃 무늬의 둥근 돌바닥, 돌림무늬(뇌문) 띠, 검푸른 돌
pick = lambda *k: ip(k[int(rg.integers(len(k)))]); polar = Bend(0, 0); zf = H3
def disc(m, r0, r1, a0, a1, z, n=2): ip(m).add([polar.p(r, a, z) for a in np.linspace(a0, a1, n+1) for r in (r0, r1)], [[i*2, i*2+1, i*2+3, i*2+2] for i in range(n)])
ip('InMarbleN').quad((-14.4, -14.4, zf-.006), (14.4, -14.4, zf-.006), (14.4, 14.4, zf-.006), (-14.4, 14.4, zf-.006))
for i in range(20):
    for j in range(20):
        x, y = -14.4+i*1.44, -14.4+j*1.44
        if hypot(x+.72, y+.72) > 12.2: ip('InMarbleN' if (i+j) % 2 else 'InMarbleB').quad((x+.01, y+.01, zf-.003), (x+1.43, y+.01, zf-.003), (x+1.43, y+1.43, zf-.003), (x+.01, y+1.43, zf-.003))
RINGS = [6.2, 7.2, 8.2, 9.2, 10.2, 11.2, 12.2, 13.2]
for k, (a, b) in enumerate(zip(RINGS, RINGS[1:])):
    n = 40+4*k
    for i in range(n): u = (i+.5*(k % 2))/n*2*pi; ip('InMarbleO' if rg.random() < .16 else 'InMarbleG' if rg.random() < .30 else 'InMarbleW').add([polar.p(r, q, zf) for q in (u+.0008*2, u+2*pi/n-.0008*2) for r in (a+.012, b-.012)], [[0, 1, 3, 2]])
disc('InMarbleG', .01, 6.2, 0, 2*pi, zf-.002, 96)
for i in range(24):                                                      # 바깥 잿빛 꽃잎과 안쪽 두 빛깔 꽃잎
    for m, r0, r1, wd, z, off in (('InMarbleB' if i % 2 else 'InMarbleP', 1.75, 4.6, .46, zf+.003, 0), ('InMarbleG', 4.0, 5.95, .62, zf+.001, .5)) if i < 24 else ():
        a = (i+off)/24*2*pi; pts = [(r0+(r1-r0)*t, wd*(.42+.58*sin(min(1, t*1.25)*pi*.62))*(1 if t < .8 else (1-((t-.8)/.2)**2)**.5)*.92) for t in np.linspace(0, 1, 12)]
        v = [(r*cos(a)-s*h*sin(a), r*sin(a)+s*h*cos(a), z) for r, h in pts for s in (-1, 1)]; ip('InMarbleW' if m == 'InMarbleG' else m).add(v, [[j*2, j*2+2, j*2+3, j*2+1] for j in range(len(pts)-1)])
disc('InMarbleW', 1.35, 1.75, 0, 2*pi, zf+.004, 48); disc('InMarbleP', .75, 1.35, 0, 2*pi, zf+.004, 48); disc('InMarbleW', .45, .75, 0, 2*pi, zf+.004, 40); disc('InMarbleB', .01, .45, 0, 2*pi, zf+.004, 32)
KEY = ['1111111110', '1000000010', '1011111010', '1010001010', '1010111010', '1010000010', '1011111110']       # 돌림무늬 한 칸
for s in range(4):
    c, q = [(1, 0), (0, 1), (-1, 0), (0, -1)][s]; T = lambda u, v: (u*c-v*q, u*q+v*c); u0 = .29
    def tile(m, a, b, v0, v1, z=zf): ip(m).add([(*T(*p), z) for p in ((a, v0), (b, v0), (b, v1), (a, v1))], [[0, 1, 2, 3]])
    tile('InMarbleW', -14.4, 14.4, -18.2, -14.4, zf-.004); tile('InMarbleW', -HW, HW, -HW, -18.2, zf-.004)
    for n in range(9):
        for r, row in enumerate(KEY):
            i = 0
            while i < 10:
                if row[i] == '1':
                    j = i
                    while j < 10 and row[j] == '1': j += 1
                    if n < 9: a = -14.1+n*3.16; f = -1 if n % 2 else 1; tile('InMarbleB' if n % 2 else 'InMarbleP', a+i*u0, a+j*u0, -17.6+r*.36, -17.6+(r+1)*.36, zf+.001)
                    i = j
                i += 1
    x, y = T(-16.3, -16.3); disc_ = lambda m, r, dx, dy, z: ip(m).add([(x+dx+r*cos(a), y+dy+r*sin(a), z) for a in np.arange(24)/24*2*pi], [list(range(24))]); tile('InMarbleB', -18.2, -14.4, -18.2, -14.4, zf-.002)
    for k in range(7): a = k*pi/3; disc_('InMarbleW', .60, 0 if k == 6 else 1.24*cos(a), 0 if k == 6 else 1.24*sin(a), zf+.001)
    for k in range(20): a = -HW+k*2.; tile('InMarbleG', a+.01, a+.99, -HW, -18.2, zf+.0005)

# ── 홀의 벽: 3층은 줄무늬 돌판, 위층은 난간 복도. 네 방향이 같고, 앞뒤는 계단, 서쪽은 본회의장으로 가는 문
PH = 3.3; PW = 2.3                                                       # 본회의장 가는 길의 높이와 반폭
LV = [H3+4.95*i for i in range(1, 6)]; TOPC = 39.6
def ring_square(r, h, n=8):
    """모서리가 둥근 네모(반폭 h)"""
    return [(sx*(h-r)+r*cos(a), sy*(h-r)+r*sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, pi/2), (-1, -1, pi), (1, -1, 1.5*pi)) for a in np.linspace(a0, a0+pi/2, n)]
def band(part, P0, z0, P1, z1):
    n = len(P0); part.add([(*p, z0) for p in P0]+[(*p, z1) for p in P1], [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)])
for i, o in enumerate(((-HW, -HW), (HW, -HW), (HW, HW), (-HW, HW))):
    w = Wall(o, ((1, 0), (0, 1), (-1, 0), (0, -1))[i]); w.nn = -w.nn     # 안쪽을 보는 벽
    hole = [(HW-RW, HW+RW, VC)] if i in (0, 2) else [(HW-PW, HW+PW, H3+PH)] if i == 3 else []
    ashlar(w, 0, 2*HW, H3, LV[0]-SLAB, 0, 1.17, 2.5, holes=hole); w.bar(mb, 0, HW-(RW if i in (0, 2) else PW), H3, H3+.22, 0, .05); w.bar(mb, HW+(RW if i in (0, 2) else PW), 2*HW, H3, H3+.22, 0, .05)
    if i == 1: door(w, HW, H3, 4.2, PH, .10, 4)
    if i == 3: door(w, HW, H3, 2*PW, PH, .10, open_=True)
    for s in ([3.2, 9.4, 30.6, 36.8] if i in (0, 2) else [4., 10.4, 14.6, 25.4, 29.6, 36.]):      # 붙임기둥
        w.bar(ip('InMarbleG'), s-.45, s+.45, H3, LV[0]-SLAB, 0, .28); w.bar(mb, s-.52, s+.52, H3, H3+.35, 0, .34)
    for s in ([6.3, 33.7] if i in (0, 2) else [16.2, 23.8]):                                       # 조개 모양 벽등
        o_ = w.p(s, H3+2.75, .1); nn = w.nn
        for k in range(9):
            a = -1.15+k*2.3/8; e = [(0, 0, .05), (.30*sin(a-.13), .42*cos(a-.13), .14), (.34*sin(a), .47*cos(a), .20), (.30*sin(a+.13), .42*cos(a+.13), .14)]; ip('InLamp').add([w.p(s+u, H3+2.55+v, d) for u, v, d in e], [[0, 1, 2, 3]])
        w.bar(ip('InGold'), s-.07, s+.07, H3+2.42, H3+2.6, 0, .16)
    for z in LV:                                                         # 위층: 흰 벽, 문
        pl_ = ip('InPlaster'); top = min(TOPC, z+4.95-SLAB); w.rect(pl_, 0, 2*HW, z, top, 0)
        for s in (5., 12.5, 20., 27.5, 35.): door(w, s, z, 1.8, 2.5, .06)
        w.bar(ip('InMarbleG'), 0, 2*HW, z, z+.15, 0, .03)
inner, lip = ring_square(3., OP), ring_square(3.2, OP+.12); outer = [(max(-HW, min(HW, x*9)), max(-HW, min(HW, y*9))) for x, y in inner]
sq = lambda P: [(HW*np.sign(x) if abs(x) >= abs(y) else x/abs(y)*HW, HW*np.sign(y) if abs(y) >= abs(x) else y/abs(x)*HW) for x, y in P]
def ringplate(part, P, z):
    """둥근 네모 구멍이 뚫린 네모 판"""
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i+1) % n]; A, B = sq([a, b])
        if abs(A[0]-B[0]) > 1e-6 and abs(A[1]-B[1]) > 1e-6: k = (HW*np.sign(a[0]+b[0]), HW*np.sign(a[1]+b[1])); part.add([(*a, z), (*A, z), (*k, z), (*B, z), (*b, z)], [[0, 1, 2, 3, 4]])
        else: part.add([(*a, z), (*A, z), (*B, z), (*b, z)], [[0, 1, 2, 3]])
for i, z in enumerate(LV):
    o0, o1 = ring_square(3., OP+.10), ring_square(3., OP-.06); ringplate(ip('InMarbleG'), o0, z); ringplate(ip('InPlaster'), o0, z-SLAB)
    band(br, ring_square(3., OP-.02), z-SLAB-.05, ring_square(3., OP-.02), z-SLAB+.15); band(br, ring_square(3., OP+.12), z-SLAB-.05, ring_square(3., OP-.02), z-SLAB-.05)
    band(ip('InLattice'), ring_square(3., OP), z-SLAB+.15, ring_square(3., OP+.10), z+1.02); band(ip('InLattice'), ring_square(3., OP+.18), z, ring_square(3., OP+.2), z+1.02)
    for q, (a, b, h) in enumerate(((OP-.05, OP+.27, .10),)): band(br, ring_square(3., a), z+1.02, ring_square(3., a), z+1.02+h); band(br, ring_square(3., a), z+1.02+h, ring_square(3., b), z+1.02+h); band(br, ring_square(3., b), z+1.02, ring_square(3., b), z+1.02+h)
    for s in range(4):                                                   # 살창 칸을 나누는 틀
        c, q = [(1, 0), (0, 1), (-1, 0), (0, -1)][s]
        for k in range(8): u = -10.5+k*3.; p = lambda v, zz: (u*c-v*q, u*q+v*c, zz); br.beam(p(-OP+.02, z-SLAB), p(-OP-.10+.0, z+1.05), .09)
        for k in range(12):                                              # 복도 아래의 등
            u = -18.15+k*3.3; x, y = u*c+17.*q, u*q-17.*c
            if abs(u) < 18.5: ip('InDown').lathe([(.01, z-SLAB-.02), (.13, z-SLAB-.02)], 12, x, y); ip('InSteel').lathe([(.13, z-SLAB-.025), (.18, z-SLAB-.025), (.18, z-SLAB)], 12, x, y)
ringplate(ip('InPlaster'), ring_square(3., OP), TOPC); band(br, ring_square(3., OP), TOPC-.05, ring_square(3., OP), DECK+.6); [ip('InDown').lathe([(.01, TOPC-.02), (.13, TOPC-.02)], 12, *p) for p in ring_square(2., 17., 5)]
# 돔 안쪽: 받침의 창 48개, 살 24줄, 가운데 등
ds, dr_ = ip('InDomeShell', sm=True), ip('InDomeRib'); RI = 31.1; ds.lathe([(28.0, DECK+.3), (RI, DECK+.3), (RI, DZ+.1), (28.2, DZ+.3)], 96)
for k in range(48): a = k/48*2*pi-pi/2; polar.box(ip('InWindow'), RI-.06, RI-.03, a-.024, a+.024, 45.2, 48.7, 9); polar.box(dr_, RI-.12, RI-.02, a-.030, a-.024, 45.0, 48.9, 9); polar.box(dr_, RI-.12, RI-.02, a+.024, a+.030, 45.0, 48.9, 9)
inn = lambda t, a, e=0.: dome(t, a, -.85+e); TT = np.linspace(0, .80, 15)
ds.add([inn(t, i/96*2*pi) for i in range(96) for t in TT], [[i*15+j, i*15+j+1, (i+1) % 96*15+j+1, (i+1) % 96*15+j] for i in range(96) for j in range(14)])
for k in range(24):
    a = (k+.5)/24*2*pi
    for t, u in zip(TT, TT[1:]):
        L = lambda q, s: s*.15/max(hypot(*inn(q, a)[:2]), 1.); dr_.add([inn(t, a+L(t, 1)), inn(t, a+L(t, 1), -.30), inn(t, a+L(t, -1), -.30), inn(t, a+L(t, -1)), inn(u, a+L(u, 1)), inn(u, a+L(u, 1), -.30), inn(u, a+L(u, -1), -.30), inn(u, a+L(u, -1))], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6]])
rt = hypot(*inn(.80, 0)[:2]); zt_ = inn(.80, 0)[2]; dr_.lathe([(rt+.3, zt_+.1), (rt+.3, zt_-.35), (rt-.1, zt_-.35), (rt-.1, zt_+.1)], 72); dr_.lathe([(4.35, zt_+.1), (4.35, zt_-.45), (3.95, zt_-.45), (3.95, zt_+.1)], 72)
oc = ip('InOculus', sm=True); oc.lathe([(rt-.1, zt_-.02), (4.35, zt_-.02)], 72); oc.lathe([(3.95, zt_-.10), (2.6, zt_-.30), (1.2, zt_-.42), (.01, zt_-.46)], 72); [polar.box(dr_, 4.3, rt, (k+.5)/24*2*pi-.012, (k+.5)/24*2*pi+.012, zt_-.25, zt_+.05, 9) for k in range(24)]

# ── 본회의장. O: 발언대 앞, 부채꼴의 중심. 바닥은 뒤로 갈수록 한 줄에 0.1m씩 높아져 3층 바닥과 만난다
OX = -51.5; fan = Bend(OX, 0); Z0 = H3-1.; CX, CA, CB, CN = -40.4, 18.6, 22.8, 3.3; R0, RP = 6.2, 1.32; CZ = H3+12.; WZ = H3+8.2; RB = 20.6
rk = lambda k: R0+k*RP; fz = lambda k: Z0+.1*(k+1)
def shell(a, inset=0.): c, s = cos(a), sin(a); return CX+(CA-inset)*np.sign(c)*abs(c)**(2/CN), (CB-inset)*np.sign(s)*abs(s)**(2/CN)
def isin(x, y, m=0.): return (abs(x-CX)/(CA-m))**CN+(abs(y)/(CB-m))**CN < 1
# 좌석: (반지름 번호, 각도들). 배치도의 줄마다 좌석 수를 그대로 옮겼다. 합계 300
ROWS = {(-1, 'C'): [[2], [3], [4], [5], [6], [3, 3], [3, 3], [4, 4], [4, 4], [4, 4]], (1, 'C'): [[2], [3], [4], [5], [6], [7], [3, 3], [4, 4], [4, 4], [4, 4]], (-1, 'S'): [[5], [6], [7], [8], [9], [5, 5], [6, 5], [6, 6], [6, 6], [7, 6]], (1, 'S'): [[5], [6], [7], [8], [9], [5, 5], [6, 5], [6, 6], [7, 6], [7, 6]]}
SEAT = .95; seats, guests = [], []
dk, dt = ip('InDesk'), ip('InDeskTrim')
def bench(r, a0, a1, z):
    """이어진 책상 한 줄: 상판, 앞가림판, 앞턱, 옆판"""
    fan.box(dk, r-.30, r+.24, a0, a1, z+.71, z+.755, .5); fan.box(dk, r-.33, r-.29, a0, a1, z+.04, z+.93, .5); fan.box(dt, r-.36, r-.25, a0, a1, z+.93, z+.96, .5)
    n = max(1, round((a1-a0)*r/(SEAT*2)))
    for i in range(n+1): a = a0+(a1-a0)*i/n; e = .018/r; fan.box(dt, r-.29, r+.20, a-e, a+e, z+.02, z+.71, 9)
def fill(sd, a, r, groups, z, out, gap):
    for i, n in enumerate(groups):
        w = n*SEAT/r; a0, a1 = a, a+w; bench(r, *sorted((sd*a0, sd*a1)), z); out += [(r, sd*(a0+(j+.5)*SEAT/r), z) for j in range(n)]; a = a1+gap/r
    return a
for (sd, k), rows in ROWS.items():
    for i, g in enumerate(rows):
        r = rk(i); mid = .95/r+sum(ROWS[sd, 'C'][i])*SEAT/r+(1.05/r if len(ROWS[sd, 'C'][i]) > 1 else 0)
        fill(sd, .95/r if k == 'C' else max(mid+1.1/r, .56), r, g, fz(i), seats, 1.05)
for sd, cols in ((-1, [3, 4, 4, 4, 5, 6]), (1, [3, 3, 4, 4, 4, 5, 5])):  # 왼쪽 국무위원석 26, 오른쪽 국회 소속기관 간부석 28
    for i, n in enumerate(cols): r = 8.6+i*RP; fill(sd, 1.49, r, [n], Z0+.1*int((r-R0+.6)/RP+1), guests, 1.)
print('의원석', len(seats), '배석', len(guests)); assert len(seats) == 300
chair = blocks('Chair', [('InChair', (0, 0, .46), (.50, .50, .13), 0), ('InChair', (.27, 0, .86), (.11, .48, .62), .16), ('InChair', (.345, 0, 1.17), (.10, .40, .16), .2)], .045, 3)+blocks('ChairFrame', [('InDeskTrim', (.0, s*.29, .67), (.42, .055, .04), 0) for s in (-1, 1)]+[('InBlack', (.12, s*.29, .53), (.05, .035, .28), 0) for s in (-1, 1)]+[('InBlack', (0, 0, .24), (.07, .07, .34), 0), ('InBlack', (0, 0, .06), (.56, .07, .05), 0), ('InBlack', (0, 0, .06), (.07, .56, .05), 0)], .012, 1)
term = blocks('Terminal', [('InTerminal', (0, 0, .165), (.02, .36, .26), .42), ('InTerminal', (-.01, 0, .02), (.16, .20, .02), 0), ('InWoodDark', (-.02, .32, .035), (.05, .20, .07), 0)], .006, 1)+blocks('Display', [('InDisplay', (.0135, 0, .170), (.004, .325, .215), .42)], 0)
for r, a, z in seats+guests:
    x, y, _ = fan.p(r+.66, a+.0, z); inst(chair, x, y, z, a); x, y, _ = fan.p(r-.10, a, z); inst(term, x, y, z+.755, a)
# 바닥 카펫: 줄마다 한 단씩 높아진다. 책상과 의자 밑의 어둠은 웹 화면에서 그린다
cp = ip('InCarpet'); level = lambda r: Z0 if r < R0-.6 else H3 if r > rk(9)+.72 else fz(min(9, int((r-R0+.6)/RP)))
FR = [.05, 2.8]+[R0-.6+k*RP for k in range(10)]+[rk(9)+.72, RB+.24]; FA = np.linspace(-pi, pi, 145)
for r0, r1, ra in zip(FR, FR[1:], [None]+FR):
    z0 = level((r0+r1)/2); z_ = level((ra+r0)/2) if ra else z0
    for a, b in zip(FA, FA[1:]):
        q = [fan.p(r, t, z0) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))]
        if not any(isin(p[0], p[1], -.3) for p in q): continue
        cp.add(q, [[0, 1, 2, 3]])
        if z_ < z0-.01: ip('InWoodDark').add([fan.p(r0, a, z_), fan.p(r0, b, z_), q[3], q[0]], [[0, 1, 2, 3]])
# 벽: 굵기가 다른 나무 살, 위로 갈수록 천장 쪽으로 휘어 이어진다
wd, wc, gr = ip('InWood'), ip('InWoodCeil'), ip('InGroove'); NA = 720; PA = [shell(i/NA*2*pi) for i in range(NA+1)]; cum = np.concatenate([[0], np.cumsum([hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(PA, PA[1:])])]); ang = lambda s: float(np.interp(s, cum, np.arange(NA+1)/NA*2*pi)); PER = cum[-1]
RC = CZ-WZ; prof = lambda z0: [(0, z0), (0, WZ-2.8), (0, WZ)]+[(RC*(1-cos(t)), WZ+RC*sin(t)) for t in np.linspace(0, pi/2, 9)[1:]]
s = 0.
back = lambda x, y: hypot(x-OX, y) > RB-.05 and x > OX
def lay(part, sa, sb, d, z0, close):
    a, b = ang(sa), ang(sb); pr = prof(z0); v = [(*shell(q, e+d), z-(d if e > .1 else 0)) for q in (a, b) for e, z in pr]; n = len(pr); f = [[i, i+1, n+i+1, n+i] for i in range(n-1)]
    if close: v += [(*shell(q, e), z) for q in (a, b) for e, z in pr]; f += [[2*n+i, 2*n+i+1, i+1, i] for i in range(n-1)]+[[n+i, n+i+1, 3*n+i+1, 3*n+i] for i in range(n-1)]
    part.add(v, f)
while s < PER-.1:
    w = min(PER-s, float(rg.choice([.16, .22, .30, .42], p=[.3, .3, .25, .15]))); x, y = shell(ang(s+w/2)); z0 = H3+4.2 if back(x, y) else Z0; lay(gr, s, s+w, 0., z0, False); lay(wd, s+.02, s+w-.02, .055 if rg.random() < .6 else .025, z0, True); s += w
# 천장: 짙은 나무 살, 금빛 주름 테, 365개의 등과 그 위의 유리
EX, EAX, EBY = -42.5, 9.2, 11.8; ell = lambda a, k=0.: (EX+(EAX+k)*cos(a), (EBY+k)*sin(a)); n = 180
for i in range(n):
    a, b = i/n*2*pi, (i+1)/n*2*pi
    def edge(q):                                                         # 타원 테두리에서 같은 방향의 벽까지
        d = ell(q); lo, hi = 1., 4.
        for _ in range(24): m_ = (lo+hi)/2; (lo, hi) = (m_, hi) if isin(EX+(d[0]-EX)*m_, d[1]*m_, RC) else (lo, m_)
        return EX+(d[0]-EX)*lo, d[1]*lo
    wc.quad((*ell(a, .5), CZ), (*edge(a), CZ), (*edge(b), CZ), (*ell(b, .5), CZ)); gk = ip('InGoldSkirt', sm=True)
    gk.quad((*ell(a, .75), CZ-.02), (*ell(b, .75), CZ-.02), (*ell(b, .05), CZ-.22), (*ell(a, .05), CZ-.22))
nf = 132
for i in range(nf*6):                                                    # 반원 주름
    f0, f1 = [EAX*0+(-.02-.20*abs(sin((q % 6)/6*pi))) for q in (i, i+1)]; a, b = i/nf/6*2*pi, (i+1)/nf/6*2*pi; gk.quad((*ell(a, f0), CZ-.22), (*ell(b, f1), CZ-.22), (*ell(b, f1-.15), CZ+2.3), (*ell(a, f0-.15), CZ+2.3))
cg = ip('InGlassCeil'); cg.add([(*ell(i/n*2*pi, -.1), CZ+2.3) for i in range(n)], [list(range(n))]); LZ = CZ+1.55
def lattice(p):
    P_ = [(EX+(i+.5*(j % 2))*p, j*p*.866) for j in range(-40, 41) for i in range(-40, 41)]; return sorted(P_, key=lambda q: ((q[0]-EX)/(EAX-.65))**2+(q[1]/(EBY-.65))**2)[:365]
lo, hi = .5, 1.5
for _ in range(40): m_ = (lo+hi)/2; q = lattice(m_)[-1]; (lo, hi) = (m_, hi) if ((q[0]-EX)/(EAX-.65))**2+(q[1]/(EBY-.65))**2 < 1 else (lo, m_)
LP = lo; lamps_ = lattice(LP)
def blade():                                                             # 등 하나와 이웃으로 뻗는 휘어진 날개 여섯
    b = bmesh.new()
    for k in range(6):
        a = k*pi/3; T = lambda u, v, z: b.verts.new((u*cos(a)-v*sin(a), u*sin(a)+v*cos(a), z)); pts = [(LP*.5*t, LP*.20*(1-t)**1.8+.018) for t in np.linspace(0, 1, 7)]
        for z in (0., .07): rows = [(T(u, h, z), T(u, -h, z)) for u, h in pts]; [b.faces.new((p[0], p[1], q[1], q[0])) for p, q in zip(rows, rows[1:])]
        for s in (-1, 1): rows = [(T(u, s*h, 0), T(u, s*h, .07)) for u, h in pts]; [b.faces.new((p[0], p[1], q[1], q[0])) for p, q in zip(rows, rows[1:])]
    m = bpy.data.meshes.new('LampBlade'); b.to_mesh(m); b.free(); m.materials.append(MAT['InBronze']); return m
bulb = Part('LampBulb', 'InLamp', smooth=True).lathe([(.01, -.33), (.055, -.32), (.095, -.26), (.10, -.18), (.07, -.10), (.05, -.06)], 10).mesh(); cup = Part('LampCup', 'InGold', smooth=True).lathe([(.055, -.10), (.13, -.06), (.13, .02), (.02, .06)], 10).mesh(); lb = blade()
for x, y in lamps_: inst([lb, cup, bulb], x, y, LZ)
print('천장 등', len(lamps_), '간격', round(LP, 3)); assert len(lamps_) == 365
for k, (d, n) in enumerate(((1.5, 40), (3.1, 48), (4.7, 44))):           # 나무 천장의 작은 등
    for i in range(n):
        x, y = ell((i+.5*(k % 2))/n*2*pi, d)
        if isin(x, y, RC+.2): ip('InDown').lathe([(.01, CZ-.03), (.10, CZ-.03)], 10, x, y); ip('InSteel').lathe([(.10, CZ-.035), (.15, CZ-.035), (.15, CZ)], 10, x, y)
# 뒤쪽 벽(방청석 아래)과 드나드는 문, 로텐더홀까지의 짧은 길
AW = PW/RB; AE = max(a for a in np.linspace(.2, 2.2, 400) if isin(*fan.p(RB, a, 0)[:2]))+.02; GZ = H3+4.4
for s in (-1, 1): fan.box(wd, RB, RB+.12, *sorted((s*AW, s*AE)), H3-.3, GZ-.55, .5); [fan.box(gr, RB-.012, RB, s*a-.0012, s*a+.0012, H3, GZ-.55, 9) for a in np.arange(AW+.03, AE, .03)]; fan.box(ip('InWoodDark'), RB-.05, RB+.13, *sorted((s*AW, s*(AW+.012))), H3, H3+PH+.2, 9)
fan.box(wd, RB, RB+.12, -AW, AW, H3+PH, GZ-.55, .5); xa, xb = OX+RB*cos(AW)-.05, -HW+.02
for s in (-1, 1):
    w = Wall((xb, s*PW) if s > 0 else (xa, s*PW), (-1, 0) if s > 0 else (1, 0)); w.nn = np.array((0., -s)); ashlar(w, 0, xb-xa, H3, H3+PH, 0, 1.1, 1.8); w.bar(mb, 0, xb-xa, H3, H3+.18, 0, .04)
    for x in (xa+.03, xb-.75): ip('InDoor').box(x if x < -25 else x-.55, x+1.05 if x < -25 else x+.5, *sorted((s*(PW-.05), s*(PW-.12))), H3+.02, H3+PH-.06)       # 열어 둔 문짝
red.box(xa-.3, xb+.1, -PW+.5, PW-.5, H3-.02, H3+.012); mw.quad((xa-.3, -PW, H3+.003), (xb, -PW, H3+.003), (xb, PW, H3+.003), (xa-.3, PW, H3+.003)); pl.quad((xa, -PW, H3+PH), (xb, -PW, H3+PH), (xb, PW, H3+PH), (xa, PW, H3+PH)); [ip('InDown').lathe([(.01, H3+PH-.02), (.12, H3+PH-.02)], 12, x, 0) for x in np.linspace(xa+1.4, xb-1.4, 4)]
# 2층 방청석: 초승달 모양의 층계. 앞 두 줄은 기자석 80, 그 뒤는 방청석 350
fan.box(ip('InMarbleN'), RB-.7, RB-.5, -AE-.02, AE+.02, GZ-.75, GZ+.72, .5); fan.box(ip('InWoodCeil'), RB-.5, RB+.4, -AE, AE, GZ-.6, GZ-.5, .5); fan.box(ip('InMarbleN'), RB-.76, RB-.18, -AE-.02, AE+.02, GZ+.72, GZ+.78, .5); fan.box(ip('InSteel'), RB-.62, RB-.56, -AE-.01, AE+.01, GZ+1.02, GZ+1.08, .5)
for a in np.linspace(-AE, AE, 25): fan.box(ip('InSteel'), RB-.61, RB-.57, a-.001, a+.001, GZ+.78, GZ+1.03, 9)
gs = blocks('GalleryChair', [('InChairBlue', (0, 0, .42), (.42, .47, .12), 0), ('InChairBlue', (.22, 0, .74), (.09, .47, .62), .16), ('InBlack', (.08, 0, .2), (.05, .40, .36), 0)], .035, 2); tiers, cap = [], []
for i in range(9):
    r0 = RB-.5+i*.98; z = GZ+i*.34; half = max([a for a in np.linspace(.05, 1.6, 300) if isin(*fan.p(r0+.98, a, 0)[:2], .15)] or [0]); fan.box(ip('InCarpet2', 'InCarpet'), r0, r0+1.0 if i < 8 else r0+2.2, -max(half, .2)-.05, max(half, .2)+.05, z-.34 if i else z-.1, z, .5)
    if i < 8: tiers.append((r0+.62, z, half-.5/r0)); cap.append([a for a in np.arange(-(half-.5/r0), half-.5/r0, .60/(r0+.6)) if abs(a) > .75/(r0+.6) and abs(abs(a)-.55) > .6/(r0+.6)])
def pickn(L, n): return [L[int(q)] for q in np.linspace(0, len(L)-1, n).round()] if n < len(L) else L
need = [40, 40]; rest = sum(len(c) for c in cap[2:]); q_ = [min(len(c), round(350*len(c)/rest)) for c in cap[2:]]; q_[0] += 350-sum(q_); ng = 0
for (r, z, h), L, n in zip(tiers, cap, need+q_):
    for a in pickn(L, n): x, y, _ = fan.p(r, a, 0); inst(gs, x, y, z, a); ng += 1
print('방청석과 기자석', ng, '자리 여유', rest, '바닥', round(sum(1 for x in np.arange(-60, -20, .25) for y in np.arange(-23, 23, .25) if isin(x, y) and (x < OX or hypot(x-OX, y) < RB))*.0625))
# 의장석, 발언대, 속기석
def panel(x0, x1, y0, y1, z0, z1): dkw = ip('InWoodDark'); dkw.box(x0, x1, y0, y1, z0, z1); dkw.box(x0-.05, x1+.06, y0-.04, y1+.04, z1, z1+.05); ip('InMaroon').box(x1, x1+.012, y0+.18, y1-.18, z0+.12, z1-.12)
ip('InMarbleW').add([(x, y, Z0+z) for z in (0, .18) for x, y in ((-58.2, -6.6), (-53.6, -6.6), (-52.4, -4.6), (-52.4, 4.6), (-53.6, 6.6), (-58.2, 6.6))], [[6, 7, 8, 9, 10, 11], [0, 1, 7, 6], [1, 2, 8, 7], [2, 3, 9, 8], [3, 4, 10, 9], [4, 5, 11, 10]])
ip('InCarpet3', 'InCarpet').box(-57.6, -55.0, -3.0, 3.0, Z0+.18, Z0+.62); [ip('InCarpet3').box(-57.4, -55.4, *sorted((s*3.0, s*3.5)), Z0+.18, Z0+.40) for s in (-1, 1)]
panel(-55.0, -54.2, -1.35, 1.35, Z0+.18, Z0+1.72)
for s in (-1, 1): panel(-55.05, -54.3, *sorted((s*1.42, s*3.0)), Z0+.18, Z0+1.42); panel(-55.15, -54.5, *sorted((s*3.1, s*6.2)), Z0+.18, Z0+1.12)
for y, z, n in ((0, .62, 1), (-2.2, .62, 1), (2.2, .62, 1), *[(s*(3.7+k*.95), .18, 1) for s in (-1, 1) for k in range(3)]):
    if y: inst(chair, -55.75, y, Z0+z, pi)
    [inst(term, -54.85, y+k, Z0+(1.77 if y == 0 else 1.47 if abs(y) < 3 else 1.17), pi) for k in ((-.45, .45) if y == 0 else (0,))]
sp = blocks('SpeakerChair', [('InLeather', (0, 0, .50), (.62, .66, .20), 0), ('InLeather', (.33, 0, 1.12), (.17, .66, 1.05), .10), ('InLeather', (0, .36, .72), (.50, .13, .14), 0), ('InLeather', (0, -.36, .72), (.50, .13, .14), 0)], .06, 3)+blocks('SpeakerFrame', [('InWoodDark', (.40, 0, 1.15), (.08, .80, 1.22), .10), ('InWoodDark', (.46, 0, 1.78), (.09, .52, .12), .10), ('InWoodDark', (0, 0, .2), (.5, .5, .34), 0)], .03, 2); inst(sp, -56.0, 0, Z0+.62, pi)
lc = ip('InWoodDark'); lc.box(-53.75, -53.05, -.72, .72, Z0+.18, Z0+1.18); lc.add([(-53.85, -.80, Z0+1.18), (-52.98, -.80, Z0+1.18), (-52.98, .80, Z0+1.18), (-53.85, .80, Z0+1.18), (-53.85, -.80, Z0+1.24), (-52.98, -.80, Z0+1.42), (-52.98, .80, Z0+1.42), (-53.85, .80, Z0+1.24)], [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
for s in (-1, 1): ip('InSteel').beam((-53.5, s*.22, Z0+1.3), (-53.75, s*.12, Z0+1.72), .018, sides=6); ip('InBlack').beam((-53.75, s*.12, Z0+1.70), (-53.79, s*.105, Z0+1.80), .035, sides=8)
well = Bend(-52.6, 0); stn = ip('InStone'); well.box(stn, 2.75, 3.55, -pi/2, pi/2, Z0+.74, Z0+.80, .3); well.box(stn, 3.40, 3.46, -pi/2, pi/2, Z0, Z0+.74, .3); well.box(stn, 2.80, 2.86, -pi/2, pi/2, Z0, Z0+.74, .3); [well.box(ip('InBlack'), 3.46, 3.475, a-.004, a+.004, Z0+.05, Z0+.70, 9) for a in np.linspace(-pi/2, pi/2, 90)]
ip('InDesk').box(-51.9, -51.0, -.7, .7, Z0+.70, Z0+.74); [ip('InDeskTrim').box(-51.85, -51.05, *sorted((s*.62, s*.66)), Z0, Z0+.70) for s in (-1, 1)]; [inst(chair, -51.45, s*1.25, Z0, s*pi/2) for s in (-1, 1)]
# 의장석 뒤의 흰 벽판과 상징, 태극기
pn, XP = ip('InPanel'), -58.35; hw = lambda z: 5.35-.085*(z-Z0); zt = Z0+10.4; ip('InGroove').add([(XP, -hw(Z0), Z0), (XP, hw(Z0), Z0), (XP, hw(zt), zt), (XP, -hw(zt), zt)], [[0, 1, 2, 3]])
ip('InPanelEdge', 'InPanel').add([(x, s*hw(z), z) for s in (-1, 1) for x, z in ((-58.8, Z0), (XP, Z0), (XP, zt), (-58.8, zt))]+[(-58.8, -hw(zt), zt), (XP, -hw(zt), zt), (XP, hw(zt), zt), (-58.8, hw(zt), zt)], [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]])
for r in range(10):
    for c in range(4): z0, z1 = Z0+r*1.04+.006, Z0+(r+1)*1.04-.006; pn.add([(XP+.02, (-1+2*(c+e)/4)*hw(z)+(.006 if e == 0 else -.006), z) for e, z in ((0, z0), (1, z0), (1, z1), (0, z1))], [[0, 1, 2, 3]])
EZ = Z0+6.0; em = lambda pr, m, seg=64: ip(m+'E', m, True).add([(XP+.02+h, r*cos(a), EZ+r*sin(a)) for a in np.arange(seg)/seg*2*pi for r, h in pr], [[i*len(pr)+j, (i+1) % seg*len(pr)+j, (i+1) % seg*len(pr)+j+1, i*len(pr)+j+1] for i in range(seg) for j in range(len(pr)-1)])
em([(1.08, 0), (1.08, .10), (1.0, .14), (.98, .08)], 'InGold'); em([(.98, .08), (.01, .08)], 'InMaroon')
def petal(a):
    """새로 그린 무궁화 꽃잎: 끝이 넓고 가운데 골이 진 다섯 장"""
    v, f = [], []; N, M = 12, 10
    for i in range(N+1):
        t = i/N; r = .27+.58*t; w = .10+.30*sin(min(1, t*1.12)*pi*.56)-(.14*((t-.8)/.2)**2 if t > .8 else 0)
        for j in range(M+1): u = j/M*2-1; R_ = r+(.055*cos(u*pi*1.5)*t*t); th = a+u*w/max(r, .2)*.98; v.append((XP+.12+.10*(1-u*u)**.5*(.5+.5*sin(t*pi))-.03*np.exp(-(u*5)**2)+.018*cos(u*pi*4)*t, R_*cos(th), EZ+R_*sin(th)))
    ip('InGoldP', 'InGold', True).add(v, [[i*(M+1)+j, i*(M+1)+j+1, (i+1)*(M+1)+j+1, (i+1)*(M+1)+j] for i in range(N) for j in range(M)])
[petal(pi/2+k*2*pi/5) for k in range(5)]; em([(.30, .10), (.30, .24), (.25, .26), (.24, .20)], 'InGold'); em([(.24, .20), (.01, .20)], 'InPanel'); em([(.135, .20), (.12, .25), (.01, .27)], 'InGold', 24); [ip('InGoldE').beam((XP+.22, .16*cos(a), EZ+.16*sin(a)), (XP+.22, .215*cos(a), EZ+.215*sin(a)), .03, sides=6) for a in np.arange(10)/10*2*pi]
fx, fy = -57.2, -2.45; ip('InGold').beam((fx, fy, Z0+.6), (fx, fy, Z0+4.05), .045, sides=10); ip('InGold', sm=True).lathe([(.01, Z0+4.02), (.09, Z0+4.12), (.01, Z0+4.24)], 14, fx, fy); ip('InGold').lathe([(.30, Z0+.62), (.28, Z0+.68), (.05, Z0+.74)], 20, fx, fy)
def hang(u, v, e=0.):                                                    # 깃대 옆으로 주름져 드리운 태극기
    w = (.20+.30*v)*(1+.0*u); return (fx+.05+.07*sin(u*11+v*2)*(.5+v)+e, fy+.03+u*w*1.05, Z0+3.85-2.15*v-.45*u*(1-.3*v))
def cloth_(m, pts, tri, e): ip('InFlag'+m).add([hang(u, v, e) for u, v in pts], tri)
g_ = [(i/20, j/20) for i in range(21) for j in range(21)]; T_ = [[i*21+j, i*21+j+1, (i+1)*21+j+1, (i+1)*21+j] for i in range(20) for j in range(20)]; cloth_('White', g_, T_, 0.)
for m, s_ in (('Red', 1), ('Blue', -1)): cloth_(m, [(.5+.42*r*cos(a), .5-.17*(r*sin(a))+.0) for a in np.linspace(0, s_*pi, 21) for r in (0., .5, 1.)], [[i*3+j, i*3+j+1, i*3+j+4, i*3+j+3] for i in range(20) for j in range(2)], .012)
for v0 in (.20, .74):
    for k in range(3): cloth_('Black', [(u, v0+k*.030+w) for u in np.linspace(.24, .76, 9) for w in (0, .017)], [[i*2, i*2+1, i*2+3, i*2+2] for i in range(8)], .012)
# 전광판 두 개와 스피커
scr = []                                                                 # 화면 네 모서리: 보는 쪽에서 왼쪽 아래부터
for s in (-1, 1):
    a = min(np.linspace(pi/2, pi*1.5, 2000) if s else [], key=lambda q: abs(shell(q)[1]-s*9.6)); p0, p1 = np.array(shell(a, .3)), np.array(shell(a+.002, .3)); t = (p1-p0)/np.hypot(*(p1-p0)); t = t if t[1] > 0 else -t; w = Wall(p0-t*2.9, t); w.nn = np.array((t[1], -t[0]))
    w.bar(ip('InBlack'), 0, 5.8, Z0+2.95, Z0+6.35, -.25, .10); scr.append([w.p(u, z, .115) for u, z in ((.12, Z0+3.07), (5.68, Z0+3.07), (5.68, Z0+6.23), (.12, Z0+6.23))]); ip('InScreen').quad(*scr[-1]); [ip('InBlack').box(-58.0, -57.4, *sorted((s*6.0, s*6.5)), Z0+8.4+k*.42, Z0+8.78+k*.42) for k in range(4)]; ip('InSteel').beam((-57.7, s*6.25, Z0+10.1), (-57.7, s*6.25, CZ), .03, sides=6)
