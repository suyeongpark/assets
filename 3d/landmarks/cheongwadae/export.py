"""cheongwadae.glb, cheongwadae.blend, cheongwadae.usdz 를 쓴다. cheongwadae.py 가 모은 것(G)을 받는다. 구인사의 export.py 를 고쳤다.
각진 면의 법선은 싣지 않는다(glTF 규격은 법선이 없으면 면마다 셈하게 한다). 지붕은 4분의 1만 담아 네 번 거울처럼 놓고, 되풀이 조각과 나무도 한 벌만 담아 자리만 적는다"""
import bpy, os, json, struct, tempfile, shutil, time, io
import numpy as np
from math import cos, sin, pi
from mathutils import Matrix
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
GROUND = dict(Forest=(.055, .082, .028), Drive=(.185, .122, .102), Pave=(.42, .405, .37), Base=(.40, .385, .355), Bed=(.14, .13, .11), Slab=(.38, .365, .335), Dirt=(.24, .18, .11), Road=(.17, .168, .16), Lawn=(.085, .150, .036), Walk=(.32, .25, .19)); KIND = list(GROUND)
PLAIN = {**{k: (v, .95, 0) for k, v in GROUND.items()}, 'Bronze': ((.33, .20, .075), .40, .55), 'Lamp': ((.85, .80, .66), .5, 0), 'Rock': ((.27, .26, .235), .95, 0), 'Water': ((.045, .10, .10), .08, 0), 'Glass': ((.018, .028, .032), .08, 0), 'Leaf': ((.055, .115, .026), .9, 0), 'Pine': ((.026, .064, .026), .9, 0), 'Bark': ((.13, .075, .05), .95, 0)}
TEXR = dict(Deco=.78, Tile=.62, BTile=.28, CTile=.5, Stone=.85, Block=.9, Sago=.9, Old=.92)
BASE = dict(BTileF='BTile', TileF='Tile', CTileF='CTile', GlassM='Glass')      # 화면에서만 나눠 쓰는 재질
def soup(g):      # 재질마다 각진 면과 매끄러운 면으로 나눠 같은 점을 합친다 -> {재질: [(P, N|None, U, F)]}
    out = {}
    for m, b in g.b.items():
        m = BASE.get(m, m)
        for want in (False, True):
            P, N, U = [], [], []
            for V, F, uv, sm in b:
                if bool(sm) != want: continue
                T = np.array([(f[0], f[i], f[i+1]) for f in F for i in range(1, len(f)-1)]); t = np.array([(u[0], u[i], u[i+1]) for u in uv for i in range(1, len(u)-1)], float); p = V[T]; n = np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]); k = np.linalg.norm(n, axis=1) > 1e-10; T, p, n, t = T[k], p[k], n[k], t[k]
                if not len(T): continue
                P.append(p.reshape(-1, 3)); U.append(t.reshape(-1, 2))
                if want: _, ix = np.unique(np.round(V, 4), axis=0, return_inverse=True); ix = ix.reshape(-1); a = np.zeros((ix.max()+1, 3)); [np.add.at(a, ix[T[:, j]], n) for j in range(3)]; q = a[ix[T]]; N.append((q/np.maximum(1e-12, np.linalg.norm(q, axis=2, keepdims=True))).reshape(-1, 3))
            if not P: continue
            P, U = np.concatenate(P), np.concatenate(U); N = np.concatenate(N) if want else None; key = [np.round(P*1000)]+([np.round(U*4096)] if m in TEXR else [])+([np.round(N*24)] if want else []); _, first, inv = np.unique(np.concatenate(key, 1).astype(np.int64), axis=0, return_index=True, return_inverse=True); o = np.argsort(first); rk = np.empty(len(o), int); rk[o] = np.arange(len(o)); first = first[o]; F = rk[inv.reshape(-1)].reshape(-1, 3); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; out.setdefault(m, []).append((P[first], N[first] if want else None, U[first], F))
    return out
def tree(kit, kind, seed):
    r = np.random.default_rng(seed); g = kit['Geo'](); pine = kind == 'Pine'; g.lathe([(.022, 0), (.014, .62)], 5, col='red', m='Bark')
    for x, y, z, R in ([(0, 0, .60, .20), (.10, .05, .76, .15), (-.08, -.04, .88, .12)] if pine else [(0, 0, .58, .28), (.13, .06, .70, .20), (-.11, .10, .72, .19), (0, -.10, .82, .18)] if kind == 'Leaf' else [(0, 0, .35, .55)]):
        k, V = 7, []; prof = [(.0, -.72), (.82, -.42), (1., .12), (.66, .62), (0, .86)]
        for q, h in prof: V += [(x+R*q*cos(a)*r.uniform(.84, 1.14), y+R*q*sin(a)*r.uniform(.84, 1.14), z+R*h*(.62 if pine else .9)) for a in np.arange(k)/k*2*pi]
        F = [[i*k+j, i*k+(j+1) % k, i*k+k+(j+1) % k, i*k+k+j] for i in range(4) for j in range(k)]; g.add('Pine' if pine else 'Leaf', V, F, (0., 0.), True)
    return g
def bansong(kit, big, seed):      # 반송: 밑동에서 갈라진 줄기와 우산처럼 퍼진 갓
    r = np.random.default_rng(seed); g = kit['Geo'](); n = 9 if big else 5
    for i in range(n): a = i/n*2*pi+r.random()*.4; q = .22+.26*r.random(); P = [(cos(a)*q*t**1.4, sin(a)*q*t**1.4, .78*t) for t in np.linspace(0, 1, 5)]; g.tube(P, np.linspace(.030, .010, 5), 5, 'red', m='Bark')
    for i in range(46 if big else 20):
        N = 46 if big else 20; t = (i+.5)/N; a = i*2.39996; q = .66*sqrt_(t); z = .30+.62*sqrt_(max(0, 1-(q/.72)**2.3)); R = (.15 if big else .22)*r.uniform(.85, 1.15); k = 8; V = [(cos(a)*q+R*u*cos(b)*r.uniform(.88, 1.1), sin(a)*q+R*u*sin(b)*r.uniform(.88, 1.1), z+R*h) for u, h in ((.0, -.12), (.85, -.10), (1., .10), (.62, .38), (0, .50)) for b in np.arange(k)/k*2*pi]
        g.add('Pine', V, [[p*k+j, p*k+(j+1) % k, p*k+k+(j+1) % k, p*k+k+j] for p in range(4) for j in range(k)], (0., 0.), True)
    return g
sqrt_ = lambda v: v**.5
def T4(x, y, z, rz=0., s=(1, 1, 1)): c, q = cos(rz), sin(rz); return np.array([[c*s[0], -q*s[1], 0, x], [q*s[0], c*s[1], 0, y], [0, 0, s[2], z], [0, 0, 0, 1.]])
def collect(G):
    S, Q, lib, tri, reg, R, TR, BAN, Z0 = (G[k] for k in ('S', 'Q', 'LIB', 'tri', 'reg', 'R', 'TR', 'BAN', 'Z0')); M, nodes = {}, []
    for id, c in S.b.items():
        id = id.replace('-', 'w')
        M[id] = soup(c['body']); at = T4(*c['at']); nodes.append((id, id, at))
        if c['hi'].b: M[id+'_roof'] = soup(c['hi']); nodes += [(f'{id}_roof{i}', id+'_roof', at@np.diag([a, b, 1, 1.])) for i, (a, b) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1)))]
    for k, L in S.inst.items():
        M[k] = soup(lib[k][0])
        for i, (_, x, y, z, rz, s) in enumerate(L): u = k.startswith('rock'); nodes.append((f'{k}_{i}', k, T4(x, y, z, rz, (s, s, s*(.8 if k[0] == 'r' and k[1] == 'o' else 1)) if u else (s, 1, 1))))
    g = G['Geo'](); kd = np.array([r.kind for r in R]+[0])[reg]; ex = np.abs(tri[:, :, :2].mean(1)-np.array([90, 180])).max(1) < 760
    for k in range(10):
        t = tri[(kd == k) & ex].copy()
        if len(t): t[:, :, 2] -= Z0; V, inv = np.unique(np.round(t.reshape(-1, 3), 3), axis=0, return_inverse=True); g.add(KIND[k], V, inv.reshape(-1, 3).tolist(), (0., 0.), True)
    P = np.array(next(r for r in R if r.name == 'stream').P); d = np.gradient(P[:, :2], axis=0); d /= np.hypot(*d.T)[:, None]; V = [(p[0]-e[1]*s*1.4, p[1]+e[0]*s*1.4, p[2]-Z0+.13) for p, e in zip(P, d) for s in (1, -1)]; g.add('Water', V, [[2*i+1, 2*i+3, 2*i+2, 2*i] for i in range(len(P)-1)], (0., 0.), True)
    W = Q.pond(.1, 60); g.add('Water', [(x, y, Q.POND['z']-Z0-.10) for x, y in W], [list(range(len(W)))], (0., 0.)); c = Q.PLAZA; g.add('Water', [(c['x']+10.6*cos(a), c['y']+10.6*sin(a), c['z']+.1-Z0+.56) for a in np.arange(40)/40*2*pi], [list(range(40))], (0., 0.))
    M['land'] = soup(g); nodes.append(('land', 'land', np.eye(4))); r = np.random.default_rng(5)
    for k in ('Pine', 'Leaf', 'Bush'): [M.__setitem__(f'{k}{i}', soup(tree(G, k, i))) for i in range(3)]
    for i, (k, x, y, z, h) in enumerate(TR):
        if not (-190 < x < 440 and -345 < y < 330) or k in ('shrub', 'azalea') and i % 3: continue
        q = 'Bush' if k in ('shrub', 'azalea') else 'Pine' if k == 'pine' else 'Leaf'; nodes.append((f'tree_{i}', f'{q}{i % 3}', T4(x, y, z, r.random()*6, (h, h, h))))
    for k in range(4): M[f'Bansong{k}'] = soup(bansong(G, k == 0, k))
    for i, (x, y, z, h) in enumerate(BAN): nodes.append((f'tree_ban{i}', f'Bansong{i and 1+i % 3}', T4(x, y, z, r.random()*6, (h, h, h))))
    return M, nodes
def glb(M, nodes, G, path):
    J = dict(asset=dict(version='2.0', generator='cheongwadae.py'), scene=0, scenes=[dict(nodes=[0])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], textures=[], images=[], samplers=[dict(wrapS=10497, wrapT=10497, magFilter=9729, minFilter=9987)]); B = []; at = 0
    def view(d, tg=None): nonlocal at; J['bufferViews'].append(dict(buffer=0, byteOffset=at, byteLength=len(d), **({'target': tg} if tg else {}))); d += b'\0'*(-len(d) % 4); B.append(d); at += len(d); return len(J['bufferViews'])-1
    def acc(a, ct, ty, tg, norm=False, box=False): J['accessors'].append(dict(bufferView=view(a.tobytes(), tg), componentType=ct, count=len(a), type=ty, **({'normalized': True} if norm else {}), **(dict(min=[float(v) for v in a.min(0)], max=[float(v) for v in a.max(0)]) if box else {}))); return len(J['accessors'])-1
    mid = {}
    def mat(n):
        if n in mid: return mid[n]
        mid[n] = len(J['materials']); m = dict(name=n, doubleSided=True)
        if n in TEXR: b = io.BytesIO(); G['TEX'][n].save(b, 'JPEG', quality=86, optimize=True); J['images'].append(dict(bufferView=view(b.getvalue()), mimeType='image/jpeg', name=n)); J['textures'].append(dict(source=len(J['images'])-1, sampler=0)); m['pbrMetallicRoughness'] = dict(baseColorTexture=dict(index=len(J['textures'])-1), metallicFactor=0, roughnessFactor=TEXR[n])
        else: c, r, k = PLAIN[n]; m['pbrMetallicRoughness'] = dict(baseColorFactor=[*c, 1], metallicFactor=k, roughnessFactor=r); n == 'Lamp' and m.update(emissiveFactor=[.35, .24, .12])
        J['materials'].append(m); return mid[n]
    X = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype('<f4'); ids = {}
    for n, q in M.items():
        pr = []
        for m, L in q.items():
            for P, N, U, F in L:
                a = dict(POSITION=acc(X(P), 5126, 'VEC3', 34962, box=True)); big = len(P) > 65535
                if N is not None: a['NORMAL'] = acc(X(N), 5126, 'VEC3', 34962)
                if m in TEXR: u = np.stack([U[:, 0], 1-U[:, 1]], 1); a['TEXCOORD_0'] = acc(np.round(u*65535).astype('<u2'), 5123, 'VEC2', 34962, True) if u.min() >= 0 and u.max() <= 1 else acc(u.astype('<f4'), 5126, 'VEC2', 34962)
                pr.append(dict(attributes=a, indices=acc(F.reshape(-1, 1).astype('<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', 34963), material=mat(m)))
        ids[n] = len(J['meshes']); J['meshes'].append(dict(name=n, primitives=pr))
    C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]]); J['nodes'].append(dict(name='Cheongwadae', children=list(range(1, len(nodes)+1)))); rd = lambda v: float(f'{v:.5g}') if abs(v) > 1e-6 else 0
    for n, m, T in nodes:
        t = C@T@np.linalg.inv(C); d = dict(name=n, mesh=ids[m]); d['translation'] = [round(float(v), 3) for v in t[:3, 3]]; s = np.linalg.norm(t[:3, :3], axis=0); R = t[:3, :3]/s
        if np.linalg.det(R) < 0: R[:, 0] *= -1; s[0] *= -1
        a = np.arctan2(R[0, 2], R[0, 0])
        if not np.allclose(R, [[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]], atol=1e-4): raise SystemExit('회전이 맞지 않습니다: '+n)
        if abs(a) > 1e-5: d['rotation'] = [0, rd(np.sin(a/2)), 0, rd(np.cos(a/2))]
        if not np.allclose(s, 1): d['scale'] = [rd(v) for v in s]
        J['nodes'].append(d)
    b = b''.join(B); J['buffers'] = [dict(byteLength=len(b))]; j = json.dumps(J, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(j)+len(b))+struct.pack('<II', len(j), 0x4E4F534A)+j+struct.pack('<II', len(b), 0x004E4942)+b)
def usdz(M, nodes, G, path):
    bpy.utils.expose_bundled_modules(); from pxr import Usd, UsdGeom, UsdShade, UsdUtils, Vt, Sdf, Gf
    d = tempfile.mkdtemp(); cwd = os.getcwd(); os.chdir(d); st = Usd.Stage.CreateNew('cheongwadae.usdc'); UsdGeom.SetStageUpAxis(st, 'Z'); UsdGeom.SetStageMetersPerUnit(st, 1.); root = UsdGeom.Xform.Define(st, '/Cheongwadae'); st.SetDefaultPrim(root.GetPrim()); UsdGeom.Scope.Define(st, '/Cheongwadae/Materials'); mats = {}
    def mat(n):
        if n in mats: return mats[n]
        p = f'/Cheongwadae/Materials/{n}'; m = UsdShade.Material.Define(st, p); s = UsdShade.Shader.Define(st, p+'/Surface'); s.CreateIdAttr('UsdPreviewSurface'); c, r, k = PLAIN.get(n, ((1, 1, 1), TEXR.get(n, .8), 0)); s.CreateInput('roughness', Sdf.ValueTypeNames.Float).Set(r); s.CreateInput('metallic', Sdf.ValueTypeNames.Float).Set(float(k)); q = s.CreateInput('diffuseColor', Sdf.ValueTypeNames.Color3f)
        if n in TEXR: G['TEX'][n].save(f'{n}.jpg', quality=86, optimize=True); rd = UsdShade.Shader.Define(st, p+'/Reader'); rd.CreateIdAttr('UsdPrimvarReader_float2'); rd.CreateInput('varname', Sdf.ValueTypeNames.String).Set('st'); t = UsdShade.Shader.Define(st, p+'/Texture'); t.CreateIdAttr('UsdUVTexture'); t.CreateInput('file', Sdf.ValueTypeNames.Asset).Set(f'{n}.jpg'); t.CreateInput('st', Sdf.ValueTypeNames.Float2).ConnectToSource(rd.CreateOutput('result', Sdf.ValueTypeNames.Float2)); [t.CreateInput(w, Sdf.ValueTypeNames.Token).Set('repeat') for w in ('wrapS', 'wrapT')]; t.CreateInput('sourceColorSpace', Sdf.ValueTypeNames.Token).Set('sRGB'); q.ConnectToSource(t.CreateOutput('rgb', Sdf.ValueTypeNames.Float3))
        else: q.Set(Gf.Vec3f(*c))
        m.CreateSurfaceOutput().ConnectToSource(s.CreateOutput('surface', Sdf.ValueTypeNames.Token)); mats[n] = m; return m
    use = {}
    for _, m, _T in nodes: use[m] = use.get(m, 0)+1
    lib = st.CreateClassPrim('/Prototypes')
    def body(p, q):
        for m, L in q.items():
            for i, (P, N, U, F) in enumerate(L):
                me = UsdGeom.Mesh.Define(st, f'{p}/{m}{i}'); me.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(P.astype('f4'))); me.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(F.reshape(-1).astype('i4'))); me.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(len(F), 3, 'i4'))); me.CreateSubdivisionSchemeAttr('none'); me.CreateDoubleSidedAttr(True)
                if N is not None: me.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(N.astype('f4'))); me.SetNormalsInterpolation('vertex')
                else: n = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); n /= np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True)); me.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(n.round(3).astype('f4'))); me.SetNormalsInterpolation('uniform')
                me.CreateExtentAttr([Gf.Vec3f(*map(float, P.min(0))), Gf.Vec3f(*map(float, P.max(0)))])
                if m in TEXR: UsdGeom.PrimvarsAPI(me).CreatePrimvar('st', Sdf.ValueTypeNames.TexCoord2fArray, 'vertex').Set(Vt.Vec2fArray.FromNumpy(U.astype('f4')))
                UsdShade.MaterialBindingAPI.Apply(me.GetPrim()).Bind(mat(m))
    for n, q in M.items():
        if use.get(n, 0) > 1: UsdGeom.Xform.Define(st, f'/Prototypes/{n}'); body(f'/Prototypes/{n}', q)
    for n, m, T in nodes:
        x = UsdGeom.Xform.Define(st, f'/Cheongwadae/{n}'); x.AddTransformOp().Set(Gf.Matrix4d(*[float(v) for v in T.T.reshape(-1)]))
        if use[m] > 1: x.GetPrim().GetReferences().AddInternalReference(f'/Prototypes/{m}'); x.GetPrim().SetInstanceable(True)
        else: body(f'/Cheongwadae/{n}', M[m])
    st.GetRootLayer().Save(); os.path.exists(path) and os.remove(path); UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath('cheongwadae.usdc'), path); os.chdir(cwd); shutil.rmtree(d)
def blend(M, nodes, G, path):
    bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; mats = {}
    def mat(n):
        if n in mats: return mats[n]
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c, r, k = PLAIN.get(n, ((1, 1, 1), TEXR.get(n, .8), 0)); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = k; b.inputs['Base Color'].default_value = (*c, 1); m.diffuse_color = (*c, 1)
        if n in TEXR: f = tempfile.mkdtemp()+f'/{n}.jpg'; G['TEX'][n].save(f, quality=86, optimize=True); im = bpy.data.images.load(f); im.pack(); im.filepath = f'//{n}.jpg'; im.filepath_raw = f'//{n}.jpg'; [setattr(p, 'filepath', f'//{n}.jpg') for p in im.packed_files]; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); shutil.rmtree(os.path.dirname(f))
        mats[n] = m; return m
    ME = {}
    for n, q in M.items():
        V, F, U, I, sm = [], [], [], [], []; k = 0; me = bpy.data.meshes.new(n)
        for j, (m, L) in enumerate(q.items()):
            me.materials.append(mat(m))
            for P, N, u, f in L: V.append(P); F.append(f+k); U.append(u[f.reshape(-1)] if m in TEXR else np.zeros((len(f)*3, 2))); I.append(np.full(len(f), j)); sm.append(np.full(len(f), N is not None)); k += len(P)
        V, F, U, I, sm = map(np.concatenate, (V, F, U, I, sm)); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f4').ravel()); me.loops.add(len(F)*3); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F))*3); me.polygons.foreach_set('material_index', I.astype('i4')); me.polygons.foreach_set('use_smooth', sm); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.astype('f4').ravel()); me.update(); me.validate(); ME[n] = me
    root = bpy.data.objects.new('Cheongwadae', None); SC.collection.objects.link(root); C = {}
    for n, m, T in nodes:
        k = 'Trees' if n.startswith('tree_') else 'Pieces' if n.split('_')[0] in G['LIB'] else 'Halls'
        if k not in C: C[k] = bpy.data.collections.new(k); SC.collection.children.link(C[k])
        o = bpy.data.objects.new(n, ME[m]); o.matrix_world = Matrix(T.tolist()); C[k].objects.link(o); o.parent = root
    L = bpy.data.lights.new('Sun', 'SUN'); L.energy = 4; L.angle = .01; o = bpy.data.objects.new('Sun', L); o.rotation_euler = (.80, .0, .75); SC.collection.objects.link(o); w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .85, 1); cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 38; cam.data.clip_end = 6000; cam.location = (70, -190, 48); from mathutils import Vector; cam.rotation_euler = (Vector((4, -10, 26))-Vector((70, -190, 48))).to_track_quat('-Z', 'Y').to_euler()
    SC.render.filepath = '//'+'_'*1000; SC.render.filepath = '//'      # 내 컴퓨터의 경로를 파일에 남기지 않는다
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
    bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
def run(G):
    O, say = G['OUT'], G['say']; M, nodes = collect(G); say('뒤집힌 조각', sum(outward.turn([(P, F, N) for L in q.values() for P, N, U, F in L]) for q in M.values())); say('collect', len(M), len(nodes), 'verts', sum(len(P) for q in M.values() for L in q.values() for P, *_ in L), 'tris', sum(len(F) for q in M.values() for L in q.values() for *_, F in L))
    for n, f in (('glb', glb), ('usdz', usdz), ('blend', blend)):
        if n in G['MODE'] or 'model' in G['MODE']: f(M, nodes, G, f'{O}/cheongwadae.{n}'); say(n, os.path.getsize(f'{O}/cheongwadae.{n}'))
