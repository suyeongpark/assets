"""여러 스크립트가 함께 쓰는 도구(서울역 모델의 kit.py를 고쳐 쓴다): 그림(모두 여기서 계산해 그린다), 재질, 도형을 모으는 Part, 벽에 붙는 부재를 놓는 Face.
글자는 블렌더에 들어 있는 글꼴(Inter와 Noto Sans CJK, 둘 다 SIL OFL 1.1)의 윤곽을 면으로 바꾼 것이다."""
import io, math
from math import cos, pi, sin, sqrt, hypot
import bmesh, bpy, numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon
from PIL import Image
MAT, ROOT, PARTS, IMG, OBJ = {}, {}, {}, {}, []
Z = Vector((0, 0, 1))
# ── 그림. 이음매 없이 되풀이된다
def noise2(n, seed, octs=6, base=4, gain=.55):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for o in range(octs):
        p = base*2**o
        if p > n: break
        g = r.random((p, p)); t = np.arange(n)/n*p; i = t.astype(int); f = t-i; f = f*f*(3-2*f); j = (i+1) % p; s += a*((g[i][:, i]*(1-f)+g[i][:, j]*f)*(1-f[:, None])+(g[j][:, i]*(1-f)+g[j][:, j]*f)*f[:, None]); a *= gain
    return (s-s.min())/(s.max()-s.min())
def save(n, a, q=76, data=False):
    im = Image.fromarray((np.clip(a, 0, 1)*255).astype('uint8')); f = io.BytesIO(); im.save(f, 'JPEG', quality=q); b = f.getvalue(); m = IMG[n] = bpy.data.images.new(n+'.jpg', *im.size); m.source = 'FILE'; m.filepath = '//'+m.name; m.pack(data=b, data_len=len(b)); m.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
def normal(n, h, k):
    x = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k; y = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; l = np.sqrt(x*x+y*y+1); save(n, np.stack([.5-.5*x/l, .5+.5*y/l, .5+.5/l], -1), 84, True)
def blocks(n, rows, cols, seed, spread=0., stag=True):
    """줄마다 어긋나게 놓은 돌이나 벽돌: 번호, 가장자리까지의 거리[화소]"""
    r = np.random.default_rng(seed); ident, e = np.zeros((n, n), int), np.zeros((n, n)); x = np.arange(n)/n
    for k in range(rows):
        w = 1+spread*(r.random(cols)*2-1); w = np.cumsum(w)/w.sum(); o = r.random() if spread else (.5/cols if k % 2 and stag else 0); u = (x+o) % 1; c = np.searchsorted(w, u, 'right') % cols; lo = np.r_[0, w[:-1]][c]; ex = np.minimum(u-lo, w[c]-u); y0, y1 = int(k*n/rows), int((k+1)*n/rows); v = (np.arange(y0, y1)-y0+.5)/n; ey = np.minimum(v, 1/rows-v); ident[y0:y1] = k*cols+c; e[y0:y1] = np.minimum(ex[None], ey[:, None])*n
    return ident, e
tint = lambda g, c: np.stack([g*c[0], g*c[1], g*c[2]], -1)
def pictures():
    N = 1024; n1, n2, sp = noise2(N, 1), noise2(N, 2, 3, 192, .9), np.random.default_rng(3).random((N, N))
    # 벽돌: 1.38 x 1.152m에 열여섯 줄. 긴 면(22cm)과 마구리(10.5cm)를 번갈아 놓는다. 하얀 줄눈
    def bricks(name, pal, spread, mortar):
        r = np.random.default_rng(11); X = np.arange(N)/N*1.38; Y = np.arange(N)/N*1.152; row = (Y/.072).astype(int); v = Y-row*.072; col = np.zeros((N, N), int); ex = np.zeros((N, N))
        for y in range(N):
            u = (X+(.1725 if row[y] % 2 else 0)) % 1.38; k = (u/.345).astype(int); w = u-k*.345; long = w < .2275; col[y] = k*2+(~long); ex[y] = np.where(long, np.minimum(w, .2275-w), np.minimum(w-.2275, .345-w))
        e = np.minimum(ex, np.minimum(v, .072-v)[:, None]); ident = row[:, None]*8+col; t = r.random(200)[ident]; h = r.random(200)[(ident*7+3) % 200]; j = np.clip((e-.0042)/.0016, 0, 1)[..., None]
        g = (1+spread*(t-.5)+.20*(n1-.5)+.22*(n2-.5))[..., None]; c = np.array(pal[0])*(1-h[..., None])+np.array(pal[1])*h[..., None]; m = tint(mortar+.14*(n2-.5), (1, .98, .94)); save(name, c*g*j+m*(1-j), 86); return e
    e = bricks('red', ((.56, .25, .165), (.66, .335, .22)), .36, .70); bricks('gray', ((.40, .40, .40), (.53, .52, .50)), .62, .74); bricks('grayin', ((.52, .52, .51), (.62, .61, .59)), .34, .74); normal('brick_n', np.clip(e/.006, 0, 1)*2.0+n2*.8, 1.)
    g = .66+.07*(n1-.5)+.24*(n2-.5)-.16*(sp > .955)+.08*(sp < .04); save('granite', tint(g, (1, .955, .885)))
    d, e = blocks(N, 12, 6, 6); k = np.random.default_rng(8).random(72)[d]; j = np.clip(e/2.2, 0, 1); g = (.60+.09*(k-.5)+.07*(n1-.5)+.12*(n2-.5))*(.60+.40*j); save('paving', tint(g, (1, .975, .94)))
    d, e = blocks(N, 6, 6, 5, 0, False); k = np.random.default_rng(9).random(36)[d]; j = np.clip(e/1.8, 0, 1); g = (.80+.04*(k-.5)+.05*(n1-.5)+.05*(n2-.5))*(.72+.28*j); save('tile', tint(g, (1, .975, .92)), 88)
    M = 512; a1, a2 = noise2(M, 21), noise2(M, 22, 3, 128, .9)
    u = np.abs((np.arange(M)/M*5) % 1-.5); seam = np.clip((.5-u)/.045, 0, 1); v = np.abs((np.arange(M)/M*2) % 1-.5); hs = np.clip((.5-v)/.012, 0, 1); g = (.66+.20*(a1-.5)+.12*(a2-.5))*(.62+.38*seam)[None]*(.84+.16*hs)[:, None]; save('copper', tint(g, (.66, .80, .62)))
    Y, X = np.mgrid[0:M, 0:M]/M*8; r = np.floor(Y); q = np.hypot(((X+.5*(r % 2)) % 1)-.5, (Y-r)*.9-.1); g = (.60+.2*(a1-.5))*np.where(q > .62, .72, 1)*(1.02-.25*(Y-r)); save('scale', tint(g, (.66, .80, .62)))
    g = .60+.20*(a1-.5)+.12*(a2-.5); save('concrete', tint(g, (1, .985, .955))); g = .55+.30*(noise2(M, 31, 5, 4)-.5); w = .5+.5*np.sin((np.arange(M)/M*24+3*a1)*2*np.pi); save('wood', tint(g*(.86+.14*w), (1, .56, .33)))
# ── 재질
def mat(n, c=(1, 1, 1), img=None, metal=0., rough=.8, emit=None, alpha=1., bump=None, vcol=False, strength=1., both=False):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; m.diffuse_color = (*c, 1); m.use_backface_culling = not both; out = None
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG[img]; out = t.outputs[0]
        if c != (1, 1, 1): x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(out, x.inputs[6]); x.inputs[7].default_value = (*c, 1); out = x.outputs[2]
    if vcol: v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; out = v.outputs[0]
    if out: nt.links.new(out, b.inputs['Base Color'])
    if bump: t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG[bump]; k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = strength; nt.links.new(t.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = .0
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    MAT[n] = m
SIZE = dict(BrickRed=(1.38, 1.152), BrickGray=(1.38, 1.152), BrickIn=(1.38, 1.152), BrickRib=(1.38, 1.152), BrickHall=(1.38, 1.152), BrickNew=(1.38, 1.152), Granite=(1.8, 1.8), Pave=(3.6, 3.6), Tile=(3.6, 3.6), Copper=(2.5, 2.4), Scale=(1.6, 1.6), Slate=(2.4, 2.4), Concrete=(3., 3.), Wood=(1.2, 1.2), Pew=(1.2, 1.2), WoodDark=(1.2, 1.2))
def group(name, parent=None):
    c = bpy.data.collections.get('Myeongdong Cathedral') or bpy.data.collections.new('Myeongdong Cathedral')
    if c.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(c)
    o = bpy.data.objects.new(name, None); c.objects.link(o); ROOT[name] = o
    if parent: o.parent = ROOT[parent]
    return o
class Part:
    """같은 재질의 조각을 모아 하나의 메시로 만든다. uv를 주지 않은 면은 가장 넓게 보이는 방향에서 미터 단위로 붙인다"""
    def __init__(s, name, m, g, smooth=False): s.n, s.m, s.g, s.sm, s.v, s.f, s.uv, s.col = name, m, g, smooth, [], [], {}, {}
    def add(s, v, f, uv=None, col=None):
        k = len(s.v); n0 = len(s.f); s.v += [tuple(map(float, q)) for q in v]; s.f += [[i+k for i in q] for q in f]
        if uv is not None:
            for a, q in enumerate(f): s.uv[n0+a] = [uv[i] for i in q]
        if col is not None:
            for a in range(len(f)): s.col[n0+a] = col[a] if isinstance(col, list) else col
        return s
    def grid(s, P, UV=None, flip=False):
        """P[i][j]: 점. i가 늘어나는 쪽 x j가 늘어나는 쪽이 앞면"""
        P = np.asarray(P, float); a, b = P.shape[:2]; f = [[i*b+j, (i+1)*b+j, (i+1)*b+j+1, i*b+j+1] for i in range(a-1) for j in range(b-1)]; return s.add(P.reshape(-1, 3), [q[::-1] for q in f] if flip else f, None if UV is None else np.asarray(UV, float).reshape(-1, 2))
    def box(s, c, d, a=0., col=None, skip=''):
        """가운데 c, 크기 d. skip: 만들지 않을 면(b 밑, t 위)"""
        x, y, z = d[0]/2, d[1]/2, d[2]/2; C, S = cos(a), sin(a); F = ([] if 'b' in skip else [[3, 2, 1, 0]])+([] if 't' in skip else [[4, 5, 6, 7]])+[[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
        return s.add([(c[0]+i*x*C-j*y*S, c[1]+i*x*S+j*y*C, c[2]+k*z) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], F, col=col)
    def span(s, x0, x1, y0, y1, z0, z1, col=None, skip=''): return s.box(((x0+x1)/2, (y0+y1)/2, (z0+z1)/2), (abs(x1-x0), abs(y1-y0), abs(z1-z0)), 0., col, skip)
    def prism(s, P, z0, z1, bottom=True, top=True, side=True, col=None):
        """바닥 모양 P(오목해도 된다)를 z0에서 z1까지 세운다"""
        P = [tuple(p[:2]) for p in P]; A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if A > 0 else P[::-1]; n = len(P); T = tris(P)
        return s.add([(*p, z0) for p in P]+[(*p, z1) for p in P], ([[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)] if side else [])+([[i+n for i in t] for t in T] if top else [])+([t[::-1] for t in T] if bottom else []), col=col)
    def lathe(s, prof, seg=16, c=(0, 0, 0), sq=1., col=None, a0=0., arc=2*pi):
        full = abs(arc-2*pi) < 1e-6; n = len(prof); m = seg if full else seg+1; A = a0+np.arange(m)/seg*arc
        return s.add([(c[0]+r*cos(a), c[1]+r*sin(a)*sq, c[2]+z) for a in A for r, z in prof], [[i*n+j, (i+1) % m*n+j, (i+1) % m*n+j+1, i*n+j+1] for i in range(seg) for j in range(n-1)], col=col)
    def beam(s, p, q, w, h=None, sides=4, caps=True, col=None, w1=None):
        p, q = Vector(p), Vector(q); d = q-p
        if d.length < 1e-6: return s
        caps = caps and w > .065      # 가는 살의 끝면은 보이지 않으므로 만들지 않는다
        d.normalize(); u = d.cross(Z if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = u.cross(d); h = h or w; o = pi/4 if sides == 4 else 0; k = 2**.5/2 if sides == 4 else .5; j = (w1 or w)/w; ring = [u*cos(o+i/sides*2*pi)*w*k + t*sin(o+i/sides*2*pi)*h*k for i in range(sides)]
        # ring은 q에서 p 쪽을 볼 때 시계 방향으로 돈다. 면은 겉이 밖을 보도록 거꾸로 잇는다
        return s.add([p+r for r in ring]+[q+r*j for r in ring], [[i+sides, (i+1) % sides+sides, (i+1) % sides, i] for i in range(sides)]+([list(range(sides)), list(range(sides, 2*sides))[::-1]] if caps else []), col=col)
    def line(s, P, w, h=None, sides=4, col=None, caps=False):
        for a, b in zip(P[:-1], P[1:]): s.beam(a, b, w, h, sides, caps, col)
        return s
    def ball(s, c, r, n=12, m=8, k=(1, 1, 1), col=None): return s.add([(c[0]+k[0]*r*sin(pi*j/m)*cos(i/n*2*pi), c[1]+k[1]*r*sin(pi*j/m)*sin(i/n*2*pi), c[2]-k[2]*r*cos(pi*j/m)) for i in range(n) for j in range(m+1)], [[i*(m+1)+j, (i+1) % n*(m+1)+j, (i+1) % n*(m+1)+j+1, i*(m+1)+j+1] for i in range(n) for j in range(m)], col=col)
    def sweep(s, path, prof, closed=False, col=None, caps=True):
        """수평으로 가는 선 path [(x, y)]를 따라 단면 prof [(바깥쪽 거리, 높이)]를 민다. 바깥은 가는 방향의 오른쪽. 모서리는 비스듬히 맞춘다"""
        P = [np.array(p[:2], float) for p in path]; n = len(P); m = len(prof); V = []
        for i, p in enumerate(P):
            a = P[i]-P[i-1] if i or closed else P[1]-P[0]; b = P[(i+1) % n]-P[i] if i < n-1 or closed else a; a, b = a/hypot(*a), b/hypot(*b); na, nb = np.array([a[1], -a[0]]), np.array([b[1], -b[0]]); q = na+nb; q = q/max(.35, (q@na)); V += [(*(p+q*d), z) for d, z in prof]
        k = n if closed else n-1; F = [[i*m+j, (i+1) % n*m+j, (i+1) % n*m+j+1, i*m+j+1] for i in range(k) for j in range(m-1)]
        if caps and not closed and m > 2: F += [list(range(m))[::-1], list(range((n-1)*m, n*m))]
        return s.add(V, F, col=col)
    def mesh(s):
        me = bpy.data.meshes.new(s.n); V = np.array(s.v, float); U = SIZE.get(s.m, (2., 2.)); me.from_pydata(s.v, [], s.f); me.materials.append(MAT[s.m]); L = []
        if s.m in SIZE or s.uv:
            uv = me.uv_layers.new(name='UV')
            for a, f in enumerate(s.f):
                q = s.uv.get(a)
                if q is None:
                    p = V[f]; nn = np.cross(p[1]-p[0], p[2]-p[1])+(np.cross(p[2]-p[0], p[-1]-p[0]) if len(f) > 3 else 0)
                    if abs(nn[2]) > .8*(np.linalg.norm(nn)+1e-12): q = p[:, :2]
                    else: d = np.array([-nn[1], nn[0]])/(hypot(nn[0], nn[1]) or 1); l = np.linalg.norm(nn)+1e-12; q = np.column_stack([p[:, :2]@d, p[:, 2]*l/max(.3*l, hypot(nn[0], nn[1]))])
                    for u in q: L += [u[0]/U[0], u[1]/U[1]]
                else:
                    for u in q: L += [u[0]/U[0], u[1]/U[1]] if s.m in SIZE else [u[0], u[1]]
            uv.data.foreach_set('uv', L)
        if s.col: c = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); C = []; [C.extend([*s.col.get(a, (1, 1, 1)), 1.]*len(f)) for a, f in enumerate(s.f)]; c.data.foreach_set('color', C)
        if s.sm:
            b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); b.to_mesh(me); b.free(); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.set_sharp_from_angle(angle=.62)
        me.validate(); return me
    def done(s):
        if not s.f: return None
        return place(s.n, s.mesh(), s.g)
def place(n, me, g, p=(0, 0, 0), r=0., k=1.):
    o = bpy.data.objects.new(n, me); o.location = p; o.rotation_euler = (0, 0, r); o.scale = k if hasattr(k, '__len__') else (k, k, k); ROOT[g].users_collection[0].objects.link(o); o.parent = ROOT[g]; OBJ.append(o); return o
def part(g, m, smooth=False):
    k = (g, m, smooth)
    if k not in PARTS: PARTS[k] = Part(f'{g}_{m}'+('_s' if smooth else ''), m, g, smooth)
    return PARTS[k]
def stamp(name, make, g, spots):
    """make(p): 재질 이름을 주면 Part를 돌려주는 함수로 한 벌을 만든다. 같은 메시를 여러 자리에 둔다. spots: (자리, 도는 각, 크기)"""
    B = {}; make(lambda m, sm=False: B.setdefault((m, sm), Part(f'{name}_{m}', m, g, sm)))
    for b in B.values():
        me = b.mesh()
        for q in spots: place(b.n, me, g, *q)
def tris(loop, holes=()):
    """2차원 고리(구멍 포함)를 삼각형으로. 번호는 고리를 이어 붙인 차례. 도는 방향은 왼쪽"""
    L = [loop, *holes]; F = [p for l in L for p in l]; r = []
    for t in tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l] for l in L]):
        a, b, c = (F[i] for i in t); A = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(A) > 1e-9: r.append(list(t) if A > 0 else list(t)[::-1])
    return r
rect = lambda a0, a1, z0, z1: [(a0, z0), (a1, z0), (a1, z1), (a0, z1)]
def arch(c, w, z0, zs, n=12, k=1.):
    """밑이 네모이고 위가 둥근 고리. 가운데 c, 너비 w, 아치가 시작하는 높이 zs, 아치의 높이 비율 k"""
    r = w/2; return [(c-r, z0), (c+r, z0)]+[(c+r*cos(pi*i/n), zs+r*k*sin(pi*i/n)) for i in range(n+1)]
def ring(c, z, r, a0=0., a1=pi, n=16, k=1.): return [(c+r*cos(a0+(a1-a0)*i/n), z+r*k*sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
class Face:
    """벽면. o에서 방향 a(각, 라디안)로 가는 벽이고, 바깥은 가는 방향의 오른쪽. 점은 (벽을 따라간 거리, 높이, 바깥으로 나온 거리)"""
    def __init__(s, g, o, a): s.g, s.o, s.u, s.n, s.a = g, np.array([*o[:2], 0.]), np.array([cos(a), sin(a), 0]), np.array([sin(a), -cos(a), 0]), a
    @staticmethod
    def of(g, p, q): return Face(g, p, math.atan2(q[1]-p[1], q[0]-p[0]))
    def P(s, a, z, d=0.): return s.o+s.u*a+s.n*d+np.array([0, 0, z])
    def pt(s, m, sm=False): return part(s.g, m, sm)
    def sheet(s, m, loop, holes=(), d=0., back=False):
        T = tris(loop, holes); V = [s.P(a, z, d) for l in (loop, *holes) for a, z in l]; s.pt(m).add(V, [t[::-1] for t in T] if back else T); return s
    def reveal(s, m, loop, d0, d1, close=True, inward=True):
        """고리의 두께: d0에서 d1까지. inward: 구멍의 안쪽 면"""
        n = len(loop); A = sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(loop, loop[1:]+loop[:1])); L = loop if A > 0 else loop[::-1]; V = [s.P(a, z, d) for d in (max(d0, d1), min(d0, d1)) for a, z in L]; F = [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n if close else n-1)]; s.pt(m).add(V, F if inward else [f[::-1] for f in F]); return s
    def plate(s, m, loop, d0, d1, holes=()):
        """두께 있는 판. d1이 바깥"""
        s.sheet(m, loop, holes, d1); s.reveal(m, loop, d0, d1, inward=False); [s.reveal(m, h, d0, d1) for h in holes]; return s
    def box(s, m, a0, a1, z0, z1, d0, d1, sm=False):
        V = [s.P(a, z, d) for z in (z0, z1) for a, d in ((a0, d1), (a1, d1), (a1, d0), (a0, d0))]; F = [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7]]+([[2, 3, 7, 6]] if d0 > .001 or d0 < -.001 else []); s.pt(m, sm).add(V, F); return s
    def band(s, m, outer, inner, d0, d1):
        """두 열린 선(같은 수의 점) 사이의 띠에 두께를 준다. 아치 테두리에 쓴다"""
        n = len(outer); V = [s.P(a, z, d) for d in (d1, d0) for L in (outer, inner) for a, z in L]; F = []
        for i in range(n-1): F += [[i, i+1, n+i+1, n+i], [n+i, n+i+1, 3*n+i+1, 3*n+i], [i+1, i, 2*n+i, 2*n+i+1]]
        F += [[0, n, 3*n, 2*n], [n-1, 2*n-1+0, 4*n-1, 3*n-1][::-1]]; (ax, az), (bx, bz), (cx, cz) = outer[0], outer[1], inner[0]; s.pt(m).add(V, F if (bx-ax)*(cz-az)-(bz-az)*(cx-ax) > 0 else [f[::-1] for f in F]); return s      # 안쪽 선이 가는 방향의 왼쪽이면 앞면이 밖을 본다
    def bar(s, m, p, q, w, d0, d1):
        """벽면 위의 두 점을 잇는 살"""
        (a, z), (b, y) = p, q; l = hypot(b-a, y-z) or 1; x, t = -(y-z)/l*w/2, (b-a)/l*w/2; V = [s.P(*c, d) for d in (d1, d0) for c in ((a-x, z-t), (b-x, y-t), (b+x, y+t), (a+x, z+t))]; s.pt(m).add(V, [[0, 1, 2, 3], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]); return s
    def text(s, m, t, a, z, size, d, align='c'):
        V, F = glyphs(t); k = size/.72; w = V[:, 0].max()+V[:, 0].min(); o = {'c': w/2, 'l': V[:, 0].min(), 'r': V[:, 0].max()}[align]; s.pt(m).add([s.P(a+(x-o)*k, z+(y-.36)*k, d) for x, y in V], F); return s
CACHE = {}
def glyphs(t):
    if t not in CACHE:
        c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.resolution_u = 2; c.fill_mode = 'FRONT'; c.offset = .012; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', V); CACHE[t] = (V.reshape(-1, 3)[:, :2].copy(), [list(p.vertices) if p.normal.z > 0 else list(p.vertices)[::-1] for p in me.polygons]); bpy.data.objects.remove(o); bpy.data.curves.remove(c)
    return CACHE[t]
# ── 걸어 다닐 바닥과 벽. 화면의 키보드 이동이 쓴다
FLOOR, WALL = [], []
def floor(P, z, z1=None, a=None, b=None):
    """바닥 다각형. z1을 주면 점 a에서 점 b로 가며 z에서 z1로 바뀌는 비탈"""
    FLOOR.append([[round(float(v), 2) for p in P for v in p[:2]], round(float(z), 3)]+([] if z1 is None else [round(float(z1), 3), *[round(float(v), 2) for v in (*a[:2], *b[:2])]]))
def block(P, z0, z1, close=True):
    """막힌 벽: 선 P를 z0에서 z1까지"""
    Q = list(P)+([P[0]] if close else [])
    for p, q in zip(Q, Q[1:]): WALL.append([round(float(v), 2) for v in (*p[:2], *q[:2], z0, z1)])
