"""여러 스크립트가 함께 쓰는 도구: 그림(모두 여기서 계산해 그린다), 재질, 도형을 모으는 Part."""
import io, math, os, tempfile
from math import cos, pi, sin
import bmesh, bpy, numpy as np
from mathutils import Matrix, Vector
from PIL import Image
MAT, ROOT, PARTS, IMG, OBJ = {}, {}, {}, {}, []
# ── 그림. 이음매 없이 되풀이된다
def noise2(n, seed, octs=6, base=4, gain=.55):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for o in range(octs):
        p = base*2**o
        if p > n: break
        g = r.random((p, p)); t = np.arange(n)/n*p; i = t.astype(int); f = t-i; f = f*f*(3-2*f); j = (i+1) % p
        s += a*((g[i][:, i]*(1-f)+g[i][:, j]*f)*(1-f[:, None])+(g[j][:, i]*(1-f)+g[j][:, j]*f)*f[:, None]); a *= gain
    return (s-s.min())/(s.max()-s.min())
def save(n, a, fmt='JPEG', q=86, data=False):
    im = a if isinstance(a, Image.Image) else Image.fromarray((np.clip(a, 0, 1)*255).astype('uint8')); f = io.BytesIO(); im.save(f, fmt, quality=q, **({'optimize': True} if fmt == 'PNG' else {})); b = f.getvalue(); m = IMG[n] = bpy.data.images.new(n+('.jpg' if fmt == 'JPEG' else '.png'), *im.size, alpha=fmt == 'PNG'); m.source = 'FILE'; m.filepath = '//'+m.name; m.pack(data=b, data_len=len(b)); m.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
def normal(n, h, k, q=84):
    """높이 h[화소]에서 법선 그림을 만든다"""
    x = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k; y = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; l = np.sqrt(x*x+y*y+1); save(n, np.stack([.5-.5*x/l, .5+.5*y/l, .5+.5/l], -1), q=q, data=True)
def cells(n, k, seed, sx=1., jit=.9):
    """보로노이: 칸의 번호, 가장자리까지의 거리(0~1쯤). k x k 칸, 되풀이된다"""
    r = np.random.default_rng(seed); q = r.random((k, k, 2))*jit+(1-jit)/2; y, x = np.mgrid[0:n, 0:n]/n*k; i, j = y.astype(int), x.astype(int); b1 = np.full((n, n), 9.); b2 = b1.copy(); ident = np.zeros((n, n), int)
    for a in range(-2, 3):
        for b in range(-2, 3):
            u, v = i+a, j+b; p = q[u % k, v % k]; d = np.hypot((v+p[..., 0]-x)*sx, u+p[..., 1]-y); m = d < b1; b2 = np.where(m, b1, np.minimum(b2, d)); ident = np.where(m, (u % k)*k+v % k, ident); b1 = np.minimum(b1, d)
    return ident, b2-b1, b1
def blocks(n, rows, cols, seed, spread=.35, stag=True):
    """줄마다 길이가 다른 돌: 번호, 가로와 세로 가장자리까지의 거리[그림 크기에 대한 비율]"""
    r = np.random.default_rng(seed); ident, e = np.zeros((n, n), int), np.zeros((n, n)); x = np.arange(n)/n
    for k in range(rows):
        w = 1+spread*(r.random(cols)*2-1); w = np.cumsum(w)/w.sum(); o = r.random() if spread else (.5/cols if k % 2 and stag else 0); u = (x+o) % 1; c = np.searchsorted(w, u, 'right') % cols; lo = np.r_[0, w[:-1]][c]; ex = np.minimum(u-lo, w[c]-u); y0, y1 = int(k*n/rows), int((k+1)*n/rows); v = (np.arange(y0, y1)-y0)/n; ey = np.minimum(v, 1/rows-v); ident[y0:y1] = k*cols+c; e[y0:y1] = np.minimum(ex[None], ey[:, None])
    return ident, e
tint = lambda g, c: np.stack([g*c[0], g*c[1], g*c[2]], -1)
def pictures():
    N = 1024; n1, n2, sp = noise2(N, 1), noise2(N, 2, 3, 192, .9), np.random.default_rng(3).random((N, N)); r = np.random.default_rng(8)
    # 석축: 4m x 3.6m에 열 줄. 거칠게 다듬은 화강석
    d, e = blocks(N, 10, 4, 4, .28); k = r.random(60)[d]; j = np.clip(e*N/3.2, 0, 1); g = (.60+.13*(k-.5)+.10*(n1-.5)+.16*(n2-.5)-.10*(sp > .965))*(.42+.58*j); w = r.random(60)[(d*7+3) % 60][..., None]; save('ashlar', tint(g, (1, .965, .91))*(1-.10*w*np.array([0, .3, 1]))); normal('ashlar_n', np.clip(e*N/7, 0, 1)*2.2+n2*1.1+n1*2+k*.0, 1.1)
    # 바닥돌: 3.6m에 여섯 줄, 60x30cm
    d, e = blocks(N, 12, 6, 6, 0); k = r.random(72)[d]; j = np.clip(e*N/1.9, 0, 1); g = (.66+.11*(k-.5)+.07*(n1-.5)+.10*(n2-.5))*(.62+.38*j); save('paving', tint(g, (1, .985, .955))); normal('paving_n', np.clip(e*N/3, 0, 1)*.8+n2*.35, .7)
    # 판석: 막 뜬 검은 돌과 밝은 줄눈
    d, e, _ = cells(N, 9, 5, 1., .95); wv = noise2(N, 9, 5, 8)-.5; m = np.clip((e+.10*wv-.045)/.05, 0, 1); k = r.random(81)[d]; g = .40+.15*(k-.5)+.16*(n1-.5)+.12*(n2-.5); save('flag', tint(g, (.98, .985, 1.))*m[..., None]+tint(.47+.1*(n2-.5), (1, .95, .86))*(1-m[..., None])); normal('flag_n', m*2.2+n1*3+n2*.5, 1.)
    # 물속 바닥: 납작한 큰 돌과 자갈
    d, e, _ = cells(N, 7, 11, 1.35); d2, e2, _ = cells(N, 30, 12, 1.2); m = np.clip((e-.07)/.10, 0, 1); m2 = np.clip(e2/.35, 0, 1); k, k2 = r.random(49)[d], r.random(900)[d2]; big = (.40+.26*(k-.5)+.18*(n1-.5)+.10*(n2-.5)); sm = (.24+.34*k2)*(.35+.65*m2); hue = np.stack([1.05+.12*k, .98+.0*k, .74-.10*k], -1); h2 = np.stack([1.08-.1*k2, .95+.02*k2, .72+.22*k2], -1); save('bed', big[..., None]*hue*m[..., None]+sm[..., None]*h2*(1-m[..., None])); normal('bed_n', m*3+n1*2+(1-m)*m2*1.6, 1.)
    M = 512; a1, a2 = noise2(M, 21), noise2(M, 22, 3, 128, .9); sp = np.random.default_rng(5).random((M, M))
    g = .78+.10*(a1-.5)+.20*(a2-.5)-.20*(sp > .95)+.06*(sp < .05); save('granite', tint(g, (1, .985, .96)))
    g = .62+.22*(a1-.5)+.16*(a2-.5); save('earth', tint(g, (1.12, .93, .80)))
    cr = abs(noise2(M, 31, 5, 3)-.5)*2; g = .56+.34*(a1-.5)+.14*(a2-.5); g *= .55+.45*np.clip(cr*7, 0, 1); save('rock', tint(g, (1, .985, .95))); normal('rock_n', noise2(M, 31, 5, 3)*10+a2*1.2, .9)
    st = np.clip(noise2(M, 61, 6, 3)*1.5-.5, 0, 1); g = (.70+.10*(a1-.5)+.22*(a2-.5)-.18*(sp > .95))*(1-.16*st); save('old', tint(g, (1, .955, .87))); normal('old_n', a2*2.2+a1*2+st*1.5, .9)
    # 벽화의 도판: 30cm 흰 타일 네 장
    d, e = blocks(256, 2, 2, 1, 0, False); g = .93+.04*(noise2(256, 41)-.5)+.05*(np.array([.2, .9, .6, .1])[d]-.5); save('tiles', tint(g*(.45+.55*np.clip(e*256/1.6, 0, 1)), (1, .99, .96)), q=90)
# ── 재질
def mat(n, c=(1, 1, 1), img=None, metal=0., rough=.8, emit=None, alpha=1., bump=None, cut=False, vcol=False, strength=1.):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; m.diffuse_color = (*c, 1); out = None
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG[img]; out = t.outputs[0]
        if c != (1, 1, 1): x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(out, x.inputs[6]); x.inputs[7].default_value = (*c, 1); out = x.outputs[2]
        if cut: nt.links.new(t.outputs[1], b.inputs['Alpha']); m.surface_render_method = 'DITHERED'
    if vcol: v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; out = v.outputs[0]
    if out: nt.links.new(out, b.inputs['Base Color'])
    if bump: t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG[bump]; k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = strength; nt.links.new(t.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    MAT[n] = m
SIZE = dict(Granite=(1.6, 1.6), White=(1.6, 1.6), Earth=(3, 3), RedEarth=(3, 3), Bank=(3, 3), Soil=(3, 3), Rock=(1.8, 1.8), Old=(2.2, 2.2), OldSlab=(4.2, 4.2), Dark=(1.6, 1.6), Concrete=(3, 3), Ashlar=(4, 3.6), Pave=(3.6, 3.6), Flag=(4.2, 4.2), Bed=(4, 4), Tile=(.6, .6))      # 그림 한 장이 덮는 크기[m]. 나머지는 1.6m
def group(name, coll, parent=None):
    c = bpy.data.collections.get(coll) or bpy.data.collections.new(coll)
    if c.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(c)
    o = bpy.data.objects.new(name, None); c.objects.link(o); ROOT[name] = o
    if parent: o.parent = ROOT[parent]
    return o
class Part:
    """같은 재질의 조각을 모아 하나의 메시로 만든다. uv를 주지 않은 면은 가장 넓게 보이는 방향에서 미터 단위로 붙인다"""
    def __init__(s, name, m, g, smooth=False): s.n, s.m, s.g, s.sm, s.v, s.f, s.uv, s.col, s.open, s.M = name, m, g, smooth, [], [], {}, {}, [], None
    def add(s, v, f, uv=None, open=False, col=None):
        k = len(s.v); n0 = len(s.f); M = s.M; s.v += [tuple(M @ Vector(q)) if M else tuple(map(float, q)) for q in v]; s.f += [[i+k for i in q] for q in f]
        if uv is not None:
            for a, q in enumerate(f): s.uv[n0+a] = [uv[i] for i in q]
        if col is not None:
            for a in range(len(f)): s.col[n0+a] = col[a] if isinstance(col, list) else col
        if open: s.open += range(n0, len(s.f))
        return s
    def grid(s, P, UV=None, col=None):
        """P[i][j]: 점. i가 늘어나는 쪽 x j가 늘어나는 쪽이 앞면"""
        P = np.asarray(P, float); a, b = P.shape[:2]; f = [[i*b+j, (i+1)*b+j, (i+1)*b+j+1, i*b+j+1] for i in range(a-1) for j in range(b-1)]; return s.add(P.reshape(-1, 3), f, None if UV is None else np.asarray(UV, float).reshape(-1, 2), True, col)
    def box(s, c, d, a=0., col=None):
        x, y, z = d[0]/2, d[1]/2, d[2]/2; C, S = cos(a), sin(a); return s.add([(c[0]+i*x*C-j*y*S, c[1]+i*x*S+j*y*C, c[2]+k*z) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], col=col)
    def slab(s, c, d, a=0., e=.03, col=None):
        """모서리를 죽인 상자"""
        x, y, z = d[0]/2, d[1]/2, d[2]/2; C, S = cos(a), sin(a); L = [(x-e, y-e, -z), (x, y, -z+e), (x, y, z-e), (x-e, y-e, z)]; V = []
        for X, Y, Z in L: V += [(c[0]+i*X*C-j*Y*S, c[1]+i*X*S+j*Y*C, c[2]+Z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return s.add(V, [[3, 2, 1, 0], [12, 13, 14, 15]]+[[k*4+i, k*4+(i+1) % 4, k*4+4+(i+1) % 4, k*4+4+i] for k in range(3) for i in range(4)], col=col)
    def prism(s, P, z0, z1, bottom=True, top=True, col=None):
        P = [tuple(p[:2]) for p in P]; A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if A > 0 else P[::-1]; n = len(P); return s.add([(*p, z0) for p in P]+[(*p, z1) for p in P], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+([list(range(n, 2*n))] if top else [])+([list(range(n))[::-1]] if bottom else []), col=col)
    def lathe(s, prof, seg=16, c=(0, 0, 0), sq=1., col=None, a0=0.):
        n = len(prof); A = a0+np.arange(seg)/seg*2*pi; return s.add([(c[0]+r*cos(a), c[1]+r*sin(a)*sq, c[2]+z) for a in A for r, z in prof], [[i*n+j, (i+1) % seg*n+j, (i+1) % seg*n+j+1, i*n+j+1] for i in range(seg) for j in range(n-1)], col=col)
    def beam(s, p, q, w, h=None, sides=4, caps=True, col=None, w1=None):
        p, q = Vector(p), Vector(q); d = q-p
        if d.length < 1e-6: return s
        d.normalize(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = u.cross(d); h = h or w; o = pi/4 if sides == 4 else 0; k = 2**.5/2 if sides == 4 else .5; j = (w1 or w)/w; ring = [u*cos(o+i/sides*2*pi)*w*k + t*sin(o+i/sides*2*pi)*h*k for i in range(sides)]
        return s.add([p+r for r in ring]+[q+r*j for r in ring], [[i, (i+1) % sides, (i+1) % sides+sides, i+sides] for i in range(sides)]+([list(range(sides))[::-1], list(range(sides, 2*sides))] if caps else []), col=col)
    def line(s, P, w, h=None, sides=4, col=None):
        for a, b in zip(P[:-1], P[1:]): s.beam(a, b, w, h, sides, col=col)
        return s
    def tube(s, P, r, sides=8, col=None, close=False):
        """점들을 잇는 매끈한 관. r은 하나이거나 점마다"""
        P = [Vector(p) for p in P]; n = len(P); r = r if hasattr(r, '__len__') else [r]*n; V = []
        for i, p in enumerate(P):
            d = (P[(i+1) % n]-P[i-1] if close else P[min(n-1, i+1)]-P[max(0, i-1)]).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = u.cross(d); V += [p+(u*cos(k/sides*2*pi)+t*sin(k/sides*2*pi))*r[i] for k in range(sides)]
        m = n if close else n-1; return s.add(V, [[i*sides+k, i*sides+(k+1) % sides, (i+1) % n*sides+(k+1) % sides, (i+1) % n*sides+k] for i in range(m) for k in range(sides)]+([] if close else [list(range(sides))[::-1], list(range((n-1)*sides, n*sides))]), col=col)
    def ball(s, c, r, n=12, m=8, k=(1, 1, 1), col=None): return s.add([(c[0]+k[0]*r*sin(pi*j/m)*cos(i/n*2*pi), c[1]+k[1]*r*sin(pi*j/m)*sin(i/n*2*pi), c[2]-k[2]*r*cos(pi*j/m)) for i in range(n) for j in range(m+1)], [[i*(m+1)+j, (i+1) % n*(m+1)+j, (i+1) % n*(m+1)+j+1, i*(m+1)+j+1] for i in range(n) for j in range(m)], col=col)
    def mesh(s):
        me = bpy.data.meshes.new(s.n); V = np.array(s.v, float); U = SIZE.get(s.m, (1.6, 1.6)); me.from_pydata(s.v, [], s.f); me.materials.append(MAT[s.m]); uv = me.uv_layers.new(name='UV'); L = []
        for a, f in enumerate(s.f):
            q = s.uv.get(a)
            if q is None:
                p = V[f]; n = np.cross(p[1]-p[0], p[2]-p[1])+(np.cross(p[2]-p[0], p[-1]-p[0]) if len(f) > 3 else 0)
                if abs(n[2]) > .6*(np.linalg.norm(n)+1e-12): q = p[:, :2]
                else: d = np.array([-n[1], n[0]])/(math.hypot(n[0], n[1]) or 1); q = np.column_stack([p[:, :2]@d, p[:, 2]])
            for u in q: L += [u[0]/U[0], u[1]/U[1]] if a not in s.uv or s.m in SIZE else [u[0], u[1]]
        uv.data.foreach_set('uv', L)
        if s.col: c = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); C = []; [C.extend([*s.col.get(a, (1, 1, 1)), 1.]*len(f)) for a, f in enumerate(s.f)]; c.data.foreach_set('color', C)
        b = bmesh.new(); b.from_mesh(me); b.faces.ensure_lookup_table(); op = set(s.open); cl = [f for i, f in enumerate(b.faces) if i not in op]
        if s.sm: bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
        else: bmesh.ops.recalc_face_normals(b, faces=cl) if cl else None
        b.to_mesh(me); b.free()
        if s.sm: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.set_sharp_from_angle(angle=.7)
        return me
    def done(s):
        if not s.f: return None
        o = bpy.data.objects.new(s.n, s.mesh()); ROOT[s.g].users_collection[0].objects.link(o); o.parent = ROOT[s.g]; OBJ.append(o); return o
def part(g, m, smooth=False):
    k = (g, m, smooth)
    if k not in PARTS: PARTS[k] = Part(f'{g}_{m}'+('_s' if smooth else ''), m, g, smooth)
    return PARTS[k]
def copies(g, me, L):
    """메시 하나를 여러 자리에 둔다. L: (자리, 도는 각 셋, 크기)"""
    c = ROOT[g].users_collection[0]
    for p, r, k in L: o = bpy.data.objects.new(me.name, me); o.location = p; o.rotation_euler = r; o.scale = k if hasattr(k, '__len__') else (k, k, k); c.objects.link(o); o.parent = ROOT[g]; OBJ.append(o)
