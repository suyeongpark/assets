"""내보낸 .glb와 .usdz의 용량을 줄인다. 3d/landmarks/bulguksa/bulguksa.py의 slim, slim_usd를 이 모델에 맞게 고쳤다."""
import bpy, os, tempfile, numpy as np
def slim_usd(path, PLAIN, colored):
    """법선을 꼭짓점에 담고 색을 팔레트로 바꿔 용량을 줄이고, 정점 색을 재질에 잇는다. 이 형식은 그림에 색을 곱하지 못해 동상은 정점 색만 쓴다"""
    import zipfile, shutil; bpy.utils.expose_bundled_modules(); from pxr import Usd, UsdGeom, UsdShade, UsdUtils, Vt, Sdf
    d = tempfile.mkdtemp(); zipfile.ZipFile(path).extractall(d); f = next(os.path.join(d, x) for x in os.listdir(d) if x.endswith(('.usdc', '.usda'))); st = Usd.Stage.Open(f); done = set()
    for p in [q for r in [st.GetPseudoRoot()]+list(st.GetPrototypes()) for q in Usd.PrimRange(r)]:
        if not p.IsA(UsdGeom.Mesh): continue
        spec = p.GetPrimStack()[0].path
        if spec in done: continue
        done.add(spec); q = st.GetPrimAtPath(spec) if st.GetPrimAtPath(spec) and not st.GetPrimAtPath(spec).IsInstanceProxy() and not st.GetPrimAtPath(spec).IsInPrototype() else None
        if q is None: continue
        m = UsdGeom.Mesh(q); I = np.array(m.GetFaceVertexIndicesAttr().Get()); V = np.array(m.GetPointsAttr().Get()); N = np.array(m.GetNormalsAttr().Get()); api = UsdGeom.PrimvarsAPI(q); pu = api.GetPrimvar('st'); pc = api.GetPrimvar('Col'); uv = np.array(pu.ComputeFlattened()) if pu else None; C = np.array(pc.ComputeFlattened()) if pc else None
        if len(N) != len(I): continue
        b = UsdShade.MaterialBindingAPI(q).ComputeBoundMaterial()[0]; n = b.GetPrim().GetName() if b else ''; C = C[:, :3]*np.array(colored[n]) if C is not None and n in colored else C
        ct = np.array(m.GetFaceVertexCountsAttr().Get()); tex = np.zeros(len(ct), bool); subs = UsdGeom.Subset.GetAllGeomSubsets(m)
        for g in subs: tex[np.array(g.GetIndicesAttr().Get(), int)] = g.GetPrim().GetName() not in PLAIN
        if not subs: tex[:] = True
        key = [I[:, None], (N*50).round()]
        if uv is not None: uv = np.where(np.repeat(tex, ct)[:, None], uv, 0).round(4)
        _, a, inv = np.unique(np.concatenate(key, 1).astype('f4'), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); o = np.argsort(a); rk = np.empty(len(o), int); rk[o] = np.arange(len(o)); a = a[o]; inv = rk[inv]
        m.GetFaceVertexIndicesAttr().Set(Vt.IntArray.FromNumpy(inv.astype('i4'))); m.GetPointsAttr().Set(Vt.Vec3fArray.FromNumpy(V[I[a]].astype('f4'))); m.GetNormalsAttr().Set(Vt.Vec3fArray.FromNumpy(N[a].astype('f4'))); m.SetNormalsInterpolation('vertex')
        if uv is not None: u, k = np.unique(uv, axis=0, return_inverse=True); pu.SetInterpolation('faceVarying'); pu.Set(Vt.Vec2fArray.FromNumpy(u.astype('f4'))); pu.SetIndices(Vt.IntArray.FromNumpy(k.ravel().astype('i4')))
        if C is not None: c = (np.sqrt(np.clip(C[I[a]][:, :3], 0, 1))*63+.5).astype(int); u, k = np.unique(c, axis=0, return_inverse=True); api.RemovePrimvar('Col'); w = api.CreatePrimvar('displayColor', Sdf.ValueTypeNames.Color3fArray, 'vertex'); w.Set(Vt.Vec3fArray.FromNumpy(((u/63.)**2).astype('f4'))); w.SetIndices(Vt.IntArray.FromNumpy(k.ravel().astype('i4')))
    for p in [q for q in st.Traverse() if q.IsA(UsdShade.Material)]:
        if p.GetName() not in colored: continue
        rd = UsdShade.Shader.Define(st, p.GetPath().AppendChild('VertexColor')); rd.CreateIdAttr('UsdPrimvarReader_float3'); rd.CreateInput('varname', Sdf.ValueTypeNames.String).Set('displayColor'); o = rd.CreateOutput('result', Sdf.ValueTypeNames.Float3)
        for q in Usd.PrimRange(p):
            if q.IsA(UsdShade.Shader) and UsdShade.Shader(q).GetIdAttr().Get() == 'UsdPreviewSurface': b = UsdShade.Shader(q).CreateInput('diffuseColor', Sdf.ValueTypeNames.Color3f); b.ClearSources(); b.ConnectToSource(o)
    g = os.path.join(d, 'gwanghwamun_square.usdc'); st.GetRootLayer().Export(g+'.new.usdc'); del st; os.replace(g+'.new.usdc', g); os.remove(path); cwd = os.getcwd(); os.chdir(d); UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath('gwanghwamun_square.usdc'), path); os.chdir(cwd); shutil.rmtree(d)
def slim(path, need=lambda n: False):
    """같은 자리의 겹친 꼭짓점을 합치고, 색은 8비트, 0~1 안에 드는 UV 는 16비트로 줄이고, 그림이 없는 재질의 UV 는 뺀다 (glTF 기본 규격 안에서).
    자리는 1/4096m, 법선은 1/256 눈금에 맞춘다. 파일 크기는 같지만 웹 페이지에 압축해 넣을 때 크게 줄어든다"""
    import json, struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20+n]); B = b[28+n:]; ac, bv = J['accessors'], J['bufferViews']; na, nv, parts, done = [], [], [], {}; at = 0
    def get(i): a = ac[i]; v = bv[a['bufferView']]; w = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a['type']]; assert 'byteStride' not in v; return np.frombuffer(B, {5126: 'f4', 5123: '<u2', 5125: '<u4'}[a['componentType']], a['count']*w, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, w)
    def view(d, target=None): nonlocal at; nv.append(dict(buffer=0, byteOffset=at, byteLength=len(d), **({'target': target} if target else {}))); d += b'\0'*(-len(d) % 4); parts.append(d); at += len(d); return len(nv)-1
    def acc(d, t, ty, norm=False, box=False, target=34962): na.append(dict(bufferView=view(d.tobytes(), target), componentType=t, count=len(d), type=ty, **({'normalized': True} if norm else {}), **(dict(min=d.min(0).tolist(), max=d.max(0).tolist()) if box else {}))); return len(na)-1
    keep = {i for i, m in enumerate(J['materials']) if need(m['name'])}; tex = {i for i, m in enumerate(J['materials']) if 'Texture' in json.dumps(m)}
    for p in (p for m in J['meshes'] for p in m['primitives']):
        a = p['attributes']; k = (a['POSITION'], p['indices'])
        if k in done: p['attributes'], p['indices'] = done[k]; continue
        P, N, C = get(a['POSITION']), get(a['NORMAL']), (np.clip(get(a['COLOR_0'])[:, :3], 0, 1)*255+.5).astype('u1') if 'COLOR_0' in a else None; L = get(a['TEXCOORD_1']) if 'TEXCOORD_1' in a else None; u = get(a['TEXCOORD_0']) if 'TEXCOORD_0' in a and (p.get('material') in tex or p.get('material') in keep) else None
        _, o, inv = np.unique(np.concatenate([P.round(4), (N*25).round()]+([C] if C is not None else [])+([u.round(4)] if u is not None else []), 1).astype('f4'), axis=0, return_index=True, return_inverse=True); s = np.argsort(o); r = np.empty(len(o), int); r[s] = np.arange(len(o)); o = o[s]; I = r[inv.ravel()][get(p['indices']).ravel()]
        t = I.reshape(-1, 3); I = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].reshape(-1, 1); big = len(o) > 65535; q = dict(POSITION=acc((P[o]*4096).round()/np.float32(4096), 5126, 'VEC3', box=True), NORMAL=acc((N[o]*256).round()/np.float32(256), 5126, 'VEC3'))
        if C is not None: q['COLOR_0'] = acc(np.c_[C[o], np.full(len(o), 255, 'u1')], 5121, 'VEC4', True)
        if u is not None: q['TEXCOORD_0'] = acc((u[o]*65535+.5).astype('<u2'), 5123, 'VEC2', True) if u.min() >= 0 and u.max() <= 1 else acc(u[o], 5126, 'VEC2')
        if L is not None: q['TEXCOORD_1'] = acc(L[o].astype('f2').astype('f4'), 5126, 'VEC2')
        p['attributes'], p['indices'] = done[k] = (q, acc(I.astype('<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', target=34963))
    for im in J.get('images', []): v = bv[im['bufferView']]; im['bufferView'] = view(B[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']])
    J['accessors'], J['bufferViews'] = na, nv; out = b''.join(parts); J['buffers'] = [dict(byteLength=len(out))]; j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); j += b' '*(-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(j)+len(out))+struct.pack('<II', len(j), 0x4E4F534A)+j+struct.pack('<II', len(out), 0x004E4942)+out)
