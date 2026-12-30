"""보성 녹차밭 모델이 쓰는 도구: 그림(찻잎, 나뭇잎, 나무결), 재질, 형상, 나무, 사람. 형상 도구의 뼈대는 3d/landmarks/janggyeong-panjeon/kit.py에서 가져와 고쳤다."""
import bpy, os, tempfile, numpy as np
from math import pi, cos, sin, hypot, atan2
from PIL import Image, ImageDraw, ImageFilter
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
A = np.array; lerp = lambda a, b, t: a+(b-a)*t; clamp = lambda x, a=0., b=1.: min(b, max(a, x))
TMP = tempfile.mkdtemp(); IMG = {}; MAT = {}; GEO = {}; ME = {}; SOFT = {}
def save(n, im, fmt='JPEG', q=88):
    f = f'{TMP}/{n}.{"jpg" if fmt == "JPEG" else "png"}'; im.save(f, fmt, quality=q); b = open(f, 'rb').read(); m = IMG[n] = bpy.data.images.new(os.path.basename(f), *im.size); m.source = 'FILE'; m.filepath = '//'+os.path.basename(f); m.pack(data=b, data_len=len(b)); return f   # load()로 읽으면 임시 폴더 경로가 .blend에 남는다
def noise2(n, seed, octs=6, base=4, gain=.55):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for o in range(octs):
        p = base*2**o
        if p > n: break
        g = r.random((p, p)); t = np.arange(n)/n*p; i = t.astype(int); f = t-i; f = f*f*(3-2*f); j = (i+1) % p
        s += a*((g[i][:, i]*(1-f)+g[i][:, j]*f)*(1-f[:, None])+(g[j][:, i]*(1-f)+g[j][:, j]*f)*f[:, None]); a *= gain
    return (s-s.min())/(s.max()-s.min())
im8 = lambda a: Image.fromarray((np.clip(a, 0, 1)*255).astype('u1'))

# ══ 찻잎 그림: 잎 하나하나를 아래부터 겹쳐 그린 이음매 없는 1m x 1m. 색 그림과, 화면에서 쓰는 자료 그림(밝기, 잎마다 다른 값, 법선)을 함께 만든다
def leaf_outline(l, w, k=13):              # 찻잎: 긴 타원, 끝이 뾰족하고 가장자리에 잔톱니
    t = np.linspace(0, 1, k); h = w*np.sin(pi*t**.86)**.85*(1-.12*t); return t*l-l*.5, h
def tea_picture(n=1024):
    r = np.random.default_rng(21); ss_ = 2; N = n*ss_; rgb = Image.new('RGB', (N, N), (12, 20, 8)); dat = Image.new('RGB', (N, N), (18, 128, 60)); nor = Image.new('RGB', (N, N), (128, 128, 255)); dc, dd, dn = ImageDraw.Draw(rgb), ImageDraw.Draw(dat), ImageDraw.Draw(nor); M = 2600
    for i in range(M):
        q = i/M; l = r.uniform(.055, .088)*N; w = l*r.uniform(.17, .23); a = r.random()*2*pi; cx, cy = r.random(2)*N; tilt = r.normal(size=2)*.34; lum = (.30+.70*q**1.1)*r.uniform(.82, 1.12); young = q > .90 and r.random() < .75; hue = r.random(); l *= .72 if young else 1
        x, h = leaf_outline(l, w*(.8 if young else 1)); ca, sa = cos(a), sin(a)
        for side in (-1, 1):
            nx, ny = tilt[0]*ca-tilt[1]*sa-side*.42*sa*-1, tilt[0]*sa+tilt[1]*ca-side*.42*ca; L = np.array([nx, ny, 1.]); L /= np.linalg.norm(L); sh = lum*(.78+.42*max(0, L[0]*-.35+L[1]*-.45+L[2]*.75)); base = A([.62, .74, .20]) if young else A([.20+.09*hue, .40+.08*hue, .10+.05*hue]); c = tuple(int(255*clamp(v*sh*1.18)) for v in base); d = (int(255*clamp(sh*.86)), int(255*(.90+.1*hue if young else hue*.75)), int(255*clamp(q*1.05))); nn = tuple(int(127.5+127.5*v) for v in L)
            px = np.r_[x, x[::-1]]; py = np.r_[np.zeros(len(x)), side*h[::-1]]; X, Y = px*ca-py*sa+cx, px*sa+py*ca+cy
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if X.max()+ox < 0 or X.min()+ox > N or Y.max()+oy < 0 or Y.min()+oy > N: continue
                    P = list(zip(X+ox, Y+oy)); dc.polygon(P, fill=c); dd.polygon(P, fill=d); dn.polygon(P, fill=nn)
                    if side == 1:
                        m = [(cx+ox-ca*l*.46, cy+oy-sa*l*.46), (cx+ox+ca*l*.44, cy+oy+sa*l*.44)]; cc = tuple(min(255, int(v*1.32+8)) for v in c); dc.line(m, fill=cc, width=3); dd.line(m, fill=(min(255, int(d[0]*1.22)), d[1], d[2]), width=3)
    f = lambda i: i.resize((n, n), Image.LANCZOS); return f(rgb), f(dat), f(nor)
_t, TEA_DATA, TEA_NORMAL = tea_picture(); save('tea', _t.resize((1024, 1024)), q=84)

# ══ 나뭇잎 모음판 2048 x 512: 삼나무 가지, 넓은 잎, 솔잎, 댓잎
def foliage():
    r = np.random.default_rng(4); L = Image.new('RGBA', (2048, 512), (120, 130, 110, 0)); d = ImageDraw.Draw(L)
    def g(v, a=(1, 1, 1)): return (*[int(255*clamp(v*k)) for k in a], 255)
    # 삼나무: 가운데 줄기에서 갈라져 늘어진 잔가지에 짧은 바늘잎이 촘촘하다
    for b in range(64):
        t = (b+.5)/64; s = 1 if b % 2 else -1; y0 = 500-t*470; x0 = 256+4*sin(t*7); l = (1-t)**.7*205+34; a0 = .42+.35*t; k = int(l/5); lum = .45+.42*r.random()+.13*t
        for j in range(k):
            u = j/k; x, y = x0+s*l*u*cos(a0*(1-.4*u)), y0-l*u*sin(a0)+l*.35*u*u; q = 15*(1-.45*u)
            for e in (-1, 1, 0): an = (atan2(-sin(a0)+.6*u, s*cos(a0)))+e*.85; d.line([(x, y), (x+q*cos(an), y+q*sin(an))], fill=g(lum*(.75+.4*r.random()), (.94, 1, .92)), width=5)
    d.line([(256, 508), (260, 60)], fill=g(.45, (1, .8, .6)), width=7)
    # 넓은 잎
    for i in range(520):
        q, a = r.random()**.55, r.random()*2*pi; R = 205*(1+.16*sin(3*a+1)+.10*sin(5*a)+.07*sin(9*a+2)); cx, cy = 768+q*R*cos(a), 256+q*R*sin(a); l = r.uniform(20, 34); w = l*.46; b = r.random()*2*pi; v = clamp(.42+.24*(256-cy)/200+.30*r.random()+.18*i/520); t = np.linspace(0, 1, 7); h = w*np.sin(pi*t)**.8; P = [(cx+(u-.5)*l*2*cos(b)-k*sin(b), cy+(u-.5)*l*2*sin(b)+k*cos(b)) for u, k in list(zip(t, h))+list(zip(t[::-1], -h[::-1]))]; d.polygon(P, fill=g(v)); d.line([P[0], P[6]], fill=g(v*1.16), width=2)
    # 솔잎 다발
    for i in range(120):
        q, a = r.random()**.6, r.random()*2*pi; cx, cy = 1280+q*165*cos(a), 270+q*150*sin(a); v = .40+.3*r.random()+.2*(256-cy)/200
        for j in range(22): b = -pi/2+r.normal()*1.0; l = r.uniform(34, 62); d.line([(cx, cy), (cx+l*cos(b), cy+l*sin(b))], fill=g(v*(.7+.5*r.random())), width=3)
    # 댓잎
    for i in range(150):
        cx, cy = 1792+r.normal()*92, 256+r.normal()*95; b = pi/2+r.normal()*.75; l = r.uniform(60, 105); v = .45+.5*r.random(); w = 8; P = [(cx, cy), (cx+l*.35*cos(b)-w*sin(b), cy+l*.35*sin(b)+w*cos(b)), (cx+l*cos(b), cy+l*sin(b)), (cx+l*.35*cos(b)+w*sin(b), cy+l*.35*sin(b)-w*cos(b))]; d.polygon(P, fill=g(v))
    a = np.asarray(L).astype(float); al = a[..., 3:]/255; bl = np.asarray(Image.fromarray(np.concatenate([a[..., :3]*al, a[..., 3:]], -1).astype('u1')).filter(ImageFilter.GaussianBlur(14))).astype(float); c = np.where(al > .02, a[..., :3], bl[..., :3]/np.maximum(bl[..., 3:], 2)*255); return Image.fromarray(np.concatenate([np.clip(c, 0, 255), a[..., 3:]], -1).astype('u1'))
save('leaf', foliage().resize((1536, 384), Image.LANCZOS), 'PNG')
def stretched(w, h, kx, ky, seed, octs=4):
    r = np.random.default_rng(seed); s = np.zeros((h, w)); a = 1.
    for o in range(octs):
        px, py = kx*2**o, min(ky*2**o, h); g = r.random((py, px)); x = np.arange(w)/w*px; y = np.arange(h)/h*py; i, j = x.astype(int), y.astype(int); u, v = x-i, (y-j)[:, None]; u, v = u*u*(3-2*u), v*v*(3-2*v); s += a*((g[j][:, i]*(1-u)+g[j][:, (i+1) % px]*u)*(1-v)+(g[(j+1) % py][:, i]*(1-u)+g[(j+1) % py][:, (i+1) % px]*u)*v); a *= .6
    return (s-s.min())/(s.max()-s.min())
w = .72+.5*(stretched(512, 512, 3, 40, 5)-.5)-.12*(stretched(512, 512, 2, 128, 6, 2) > .72); save('wood', im8(np.stack([w*1.02, w, w*.95], -1)))
b = .55+.75*(stretched(256, 512, 26, 3, 8).T[:256].T-.5)-.18*(stretched(256, 512, 40, 4, 9, 2) > .66); save('bark', im8(np.stack([b*1.04, b, b*.94], -1)))
v = np.linspace(0, 6, 256, endpoint=False) % 1; t = (.70+.22*np.sin(np.linspace(0, 12*pi, 256))[None, :])*(1-.45*(v < .10))[:, None]*(.85+.3*noise2(256, 6)); save('tile', im8(np.stack([t]*3, -1)))

# ══ 재질: 바탕 그림 x 정점 색
def mat(n, img=None, rough=.8, metal=0., alpha=False, emit=None, col=True, glass=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; out = None
    if col: ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'; out = ca.outputs[0]
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG[img]
        if col: x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(t.outputs[0], x.inputs[6]); nt.links.new(ca.outputs[0], x.inputs[7]); out = x.outputs[2]
        else: out = t.outputs[0]
    nt.links.new(out, b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs[1], b.inputs['Alpha']); m.surface_render_method = 'DITHERED'
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    MAT[n] = m; return m
mat('Leaf', 'leaf', .85, alpha=True); mat('Bark', 'bark', .95); mat('Wood', 'wood', .82); mat('Paint', None, .72); mat('Roof', 'tile', .62); mat('Glass', None, .12, .1); mat('Lamp', None, .5, emit=(1, .72, .40)); mat('Cloth', None, .92); mat('Crown', None, .95); mat('Gloss', None, .22); mat('Metal', None, .38, .85); mat('TeaLeaf', None, .42); mat('Sign', None, .7)

# ══ 형상 도구
def T(x=0, y=0, z=0, r=0, sx=1, sy=None, sz=None):
    sy = sx if sy is None else sy; sz = sx if sz is None else sz; c, s = cos(r), sin(r); return A([[c*sx, -s*sy, 0, x], [s*sx, c*sy, 0, y], [0, 0, sz, z], [0, 0, 0, 1.]])
class Geo:
    """재질별 조각 모음. at(...) 안에서 더한 조각은 그만큼 옮겨진다."""
    def __init__(s, n): s.n, s.p, s.M = n, {}, np.eye(4); GEO[n] = s
    def at(s, *a, M=None, **k):
        g = s; N = g.M@(T(*a, **k) if M is None else M)
        class Ctx:
            def __enter__(c): c.o = g.M; g.M = N; return g
            def __exit__(c, *e): g.M = c.o
        return Ctx()
    def add(s, m, V, F, uv=None, c=(1, 1, 1)):
        V = np.asarray(V, float).reshape(-1, 3); c = np.broadcast_to(np.asarray(c, float), (len(V), 3)); V = V@s.M[:3, :3].T+s.M[:3, 3]; p = s.p.setdefault(m, dict(v=[], f=[], uv=[], c=[], n=0)); k = p['n']; p['v'].append(V); p['c'].append(c); p['f'] += [[i+k for i in f] for f in F]; p['uv'] += list(uv) if uv is not None else [None]*len(F); p['n'] += len(V); return s
    def box(s, m, x0, x1, y0, y1, z0, z1, c=(1, 1, 1), skip=''):
        V = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; F = dict(b=[3, 2, 1, 0], t=[4, 5, 6, 7], s=[0, 1, 5, 4], e=[1, 2, 6, 5], n=[2, 3, 7, 6], w=[3, 0, 4, 7]); return s.add(m, V, [f for k, f in F.items() if k not in skip], None, c)
    def loft(s, m, R, closed=True, cap=(False, False), c=(1, 1, 1), uv=None, cr=None):
        R = np.asarray(R, float); n, k = R.shape[:2]; e = k if closed else k-1; F = [[i*k+j, i*k+(j+1) % k, (i+1)*k+(j+1) % k, (i+1)*k+j] for i in range(n-1) for j in range(e)]; U = None
        if uv: dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R.mean(1), axis=0), axis=1))]*uv[1]; U = [[(j/e*uv[0], dv[i]), ((j+1)/e*uv[0], dv[i]), ((j+1)/e*uv[0], dv[i+1]), (j/e*uv[0], dv[i+1])] for i in range(n-1) for j in range(e)]
        if cap[0]: F.append(list(range(k))[::-1]); U is not None and U.append([(0, 0)]*k)
        if cap[1]: F.append([(n-1)*k+j for j in range(k)]); U is not None and U.append([(0, 0)]*k)
        return s.add(m, R.reshape(-1, 3), F, U, c if cr is None else np.repeat(np.asarray(cr, float), k, 0))
    def lathe(s, m, prof, seg=16, c=(1, 1, 1), cr=None): return s.loft(m, [[(r*cos(a), r*sin(a), z) for a in np.arange(seg)/seg*2*pi] for r, z in prof], c=c, cap=(prof[0][0] > .004, prof[-1][0] > .004), cr=cr)
    # rod와 bar의 단면은 p에서 q로 가는 쪽에서 볼 때 시계 반대로 돈다. 거꾸로면 면이 안쪽을 본다
    def rod(s, m, p, q, r, k=6, c=(1, 1, 1), cap=(True, True), r2=None, uv=None):
        p, q = A(p, float), A(q, float); d = (q-p)/np.linalg.norm(q-p); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(u, d); a = (np.arange(k)+.5)/k*2*pi; o = np.outer(np.cos(a), u)-np.outer(np.sin(a), w); return s.loft(m, [p+o*r, q+o*(r if r2 is None else r2)], cap=cap, c=c, uv=uv)
    def bar(s, m, p, q, w, h, c=(1, 1, 1), cap=(True, True)):
        p, q = A(p, float), A(q, float); d = (q-p)/np.linalg.norm(q-p); u = np.cross(d, (0, 0, 1)); u = u/np.linalg.norm(u) if np.linalg.norm(u) > .01 else A((1., 0, 0)); t = np.cross(u, d); o = A([-u*w+t*h, u*w+t*h, u*w-t*h, -u*w-t*h])/2; return s.loft(m, [p+o, q+o], cap=cap, c=c)
    def ext(s, m, P, z0, z1, c=(1, 1, 1), cap=(True, True)): P = np.asarray(P, float); return s.loft(m, [np.c_[P, np.full(len(P), z)] for z in (z0, z1)], cap=cap, c=c)
    def ball(s, m, ctr, r, seg=10, rings=6, c=(1, 1, 1), f=None):
        ctr, r = A(ctr, float), np.broadcast_to(np.asarray(r, float), 3); R = [[ctr+r*A([sin(t)*cos(a), sin(t)*sin(a), cos(t)])*(f(t, a) if f else 1) for a in np.arange(seg)/seg*2*pi] for t in np.linspace(pi*.985, pi*.015, rings+1)]; return s.loft(m, R, c=c, cap=(True, True))
def tube(g, pts, r0, r1, k, c, m='Bark', pw=.8):
    p = A(pts, float); d = np.gradient(p, axis=0); R = []; n = len(p)-1
    for i, (q, t) in enumerate(zip(p, d)): u = np.cross(t, (0, 1, .1)); u /= np.linalg.norm(u); v = np.cross(t, u); v /= np.linalg.norm(v); R.append([q+lerp(r0, r1, (i/n)**pw)*(u*cos(a)+v*sin(a)) for a in np.arange(k)/k*2*pi])
    g.loft(m, R, c=c, uv=(max(1, round(r0*8)), .22) if m == 'Bark' else None)
UVS = dict(Wood=1.2, Roof=1.5, Bark=2.)
def build(g, smooth=38):
    names = list(g.p); V = np.concatenate([np.concatenate(g.p[m]['v']) for m in names]); C_ = np.concatenate([np.concatenate(g.p[m]['c']) for m in names]); F, U, I = [], [], []; k = 0
    for i, m in enumerate(names): p = g.p[m]; F += [[a+k for a in f] for f in p['f']]; U += [(u, UVS.get(m, 0)) for u in p['uv']]; I += [i]*len(p['f']); k += p['n']
    me = bpy.data.meshes.new(g.n); me.from_pydata(V.tolist(), [], F); [me.materials.append(MAT[m]) for m in names]; me.polygons.foreach_set('material_index', I); me.polygons.foreach_set('use_smooth', [True]*len(F)); uv = np.zeros((len(me.loops), 2)); j = 0
    for f, (u, s) in zip(F, U):
        n = len(f)
        if u is None and s == 0: j += n; continue
        if u is None:
            P = V[f]; q = np.cross(P[1]-P[0], P[2]-P[0]); a = np.argmax(abs(q)); u = P[:, [(1, 2), (0, 2), (0, 1)][a]]/s
            if np.ptp(u[:, 0]) < np.ptp(u[:, 1]) and s == 1.2: u = u[:, ::-1]       # 나무결은 긴 쪽을 따른다
        uv[j:j+n] = u; j += n
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f').ravel()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.clip(C_, 0, 1), np.ones(len(C_))].astype('f').ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0; me.set_sharp_from_angle(angle=smooth*pi/180); me.validate()
    if g.n in SOFT:                    # 잎의 법선을 덩어리 바깥으로 돌려 부드럽게 보이게 한다
        z, up = SOFT[g.n]; N = (V-A([0, 0, V[:, 2].max()*z]))*A([1.6, 1.6, .6]); N = N/(np.linalg.norm(N, axis=1)[:, None]+1e-9)+A([0, 0, up]); N /= np.linalg.norm(N, axis=1)[:, None]; vi = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); me.normals_split_custom_set(N[vi].tolist())
    ME[g.n] = me; return me

# ══ 나무. 끝 글자: 숫자 = 가까이, M = 중간, F = 멀리(잎 그림 없이 덩어리로만)
def cards(g, P, N, size, cell, col, rg, hang=False, asp=1., small=None):
    V, F, U, C_ = [], [], [], []; P, N = A(P), A(N); size0 = size
    for i_, (p, n, c) in enumerate(zip(P, N, col)):
        size = size0*(small[i_] if small else 1)
        if hang: d = A([n[0], n[1], 0.])/(hypot(n[0], n[1])+1e-6); w = d*.92+A([0, 0, -.28+rg.normal()*.16]); u = np.cross(w, (0, 0, 1)); u /= np.linalg.norm(u); q = rg.normal()*.55; nn = np.cross(u, w); u = u*cos(q)+nn*sin(q); s = size*(.75+.5*rg.random()); w = w/np.linalg.norm(w)*s*asp; u = u*s*.62; q0 = p-w*.35; k = len(V); V += [q0-u, q0+u, q0+u+w*1.7, q0-u+w*1.7]
        else: n = n+rg.normal(size=3)*.45; n /= np.linalg.norm(n); u = np.cross(n, (0, 0, 1)); u /= np.linalg.norm(u)+1e-6; w = np.cross(u, n); a = rg.random()*6.28; u, w = u*cos(a)+w*sin(a), w*cos(a)-u*sin(a); s = size*(.75+.5*rg.random()); k = len(V); V += [p-u*s-w*s, p+u*s-w*s, p+u*s+w*s, p-u*s+w*s]
        F.append([k, k+1, k+2, k+3]); q = cell/4; U.append([(q+.002, .008), (q+.248, .008), (q+.248, .992), (q+.002, .992)]); C_ += [c]*4
    g.add('Leaf', V, F, U, A(C_))
def lump(g, ctr, r, seg, rings, col, rg, rough=.22):   # 멀리 있는 나무의 수관 덩어리
    a0 = rg.random()*6; V, C_ = [], []
    for i, t in enumerate(np.linspace(pi*.97, .03*pi, rings+1)):
        for j in range(seg): a = a0+(j+.5*(i % 2))/seg*2*pi; k = 1+rough*rg.normal(); V.append(A(ctr)+A(r)*A([sin(t)*cos(a), sin(t)*sin(a), cos(t)])*k); C_.append(A(col)*(.48+.62*(cos(t)*.5+.5))*rg.uniform(.8, 1.2))
    F = [[i*seg+j, i*seg+(j+1) % seg, (i+1)*seg+(j+1) % seg, (i+1)*seg+j] for i in range(rings) for j in range(seg)]+[[rings*seg+j for j in range(seg)]]; g.add('Crown', V, F, None, A(C_))
CEDAR, BROAD, PINE = A((.050, .085, .040)), A((.62, .62, .62)), A((.075, .115, .048))
def cedar(n, seed, H, tiers, per, size, lo=.34, k=8, br=True):   # 삼나무: 곧고 긴 줄기, 위로 좁아지는 수관
    r = np.random.default_rng(seed); g = Geo(n); tube(g, [(0, 0, -.6), (0, 0, 0), (0, 0, .5), (.03, 0, H*.3), (0, .04, H*.65), (0, 0, H*.985)], H*.0155, H*.002, k, (.36, .215, .15), pw=.55); P, N, C_, Q_ = [], [], [], []
    for i in range(tiers):
        t = lo+(1-lo)*(i/(tiers-1))**.92*.985; R = H*.135*1.12*(1.02-t)**.86*(.74+.5*r.random())*min(1, .45+(t-lo)*4)
        for j in range(per):
            a = (j+r.random()*.8)/per*2*pi+i*1.9; q = R*(.45+.55*r.random()**.5); p = A([q*cos(a), q*sin(a), H*t+R*.12-q*.22+r.normal()*H*.006]); P.append(p); Q_.append(1-.62*clamp((t-.62)/.38)); N.append(A([cos(a), sin(a), .3])); C_.append(CEDAR*(.40+.95*(q/R)*(.55+.45*r.random())+.25*t))
            if br and j % 3 == 0 and t < .9: g.rod('Bark', (0, 0, H*t), p*A([.9, .9, 1]), .028, 3, (.20, .13, .09), (False, False), .008)
    if br:
        for i in range(12): a = r.random()*6.28; z = H*r.uniform(.12, lo+.05); g.rod('Bark', (0, 0, z), (cos(a)*r.uniform(.4, 1.6), sin(a)*r.uniform(.4, 1.6), z-.1), .02, 3, (.24, .16, .12), (False, False), .006)      # 마른 곁가지
    cards(g, P, N, size, 0, C_, r, hang=True, small=Q_); SOFT[n] = (.45, .25)
def cedarF(n, seed, H=22.):
    r = np.random.default_rng(seed); g = Geo(n); g.rod('Crown', (0, 0, -.5), (0, 0, H*.45), H*.013, 4, (.13, .085, .06), (False, False)); V, C_, F = [], [], []; seg = 7; lay = [(.26, .035), (.34, .125), (.48, .112), (.52, .128), (.66, .090), (.69, .102), (.83, .058), (.85, .066), (1.0, .004)]
    for i, (t, w) in enumerate(lay):
        for j in range(seg): a = (j+.5*(i % 2))/seg*2*pi; q = H*w*r.uniform(.72, 1.25); V.append((q*cos(a), q*sin(a), H*t+r.normal()*H*.012*(t < .98))); C_.append(CEDAR*(.45+.85*t)*r.uniform(.72, 1.25)*(1.25 if i % 2 else .8))
    for i in range(len(lay)-1): F += [[i*seg+j, i*seg+(j+1) % seg, (i+1)*seg+(j+1) % seg, (i+1)*seg+j] for j in range(seg)]
    g.add('Crown', V, F, None, A(C_)); SOFT[n] = (.35, .3)
def broad(n, seed, H, blobs, per, size, k=7, bark=(.24, .195, .155), spread=.36, cell=1, low=.30, tall=1.):
    r = np.random.default_rng(seed); g = Geo(n); fork = A([r.normal()*.25, r.normal()*.25, H*low]); tube(g, [(0, 0, -.5), (.02, 0, 0), (.08, .02, H*low*.5), fork], H*.030, H*.020, k, bark); P, N, C_ = [], [], []; ctr = A([0, 0, H*.60])
    for i in range(blobs):
        q = (i+.5)/blobs; a = i*2.4+r.random()*.8; L = H*spread*q**.5*(.85+.3*r.random()); c = A([cos(a)*L, sin(a)*L, H*(.88-.40*q**1.2+.10*r.random())]); m = lerp(fork, c, .5)+A([cos(a)*L*.10, sin(a)*L*.10, H*.03])
        if k > 3 and i % 2 == 0: tube(g, [fork-A([0, 0, .12]), m+A([r.normal(), r.normal(), 0])*H*.02, c], H*.011, H*.003, 5 if k > 5 else 3, bark)
        R = H*.165*(.8+.4*r.random())*tall
        if k > 5:
            for _ in range(5): d = r.normal(size=3); d[2] = abs(d[2])*.7; d /= np.linalg.norm(d); tube(g, [lerp(m, c, .4), lerp(m, c, .8)+d*R*.5, c+d*R*1.05], H*.0045, H*.0012, 3, bark)
        for _ in range(per): d = r.normal(size=3); d /= np.linalg.norm(d); p = c+d*A([R, R, R*.72])*(.55+.45*r.random()); P.append(p); u = p-ctr; N.append(u/np.linalg.norm(u)+A([0, 0, .35])); C_.append(BROAD*(.40+.45*clamp(d[2]*.5+.5)+.32*clamp((p[2]/H-.45)*1.8)+.18*r.random()))
    cards(g, P, N, size, cell, C_, r); SOFT[n] = (.55, .4)
def broadF(n, seed, H=12.):
    r = np.random.default_rng(seed); g = Geo(n); g.rod('Crown', (0, 0, -.5), (0, 0, H*.4), H*.018, 4, (.5, .42, .36), (False, False))
    for c, q in (((0, 0, H*.66), (.31, .31, .30)), ((H*.17, H*.06, H*.52), (.21, .21, .19)), ((-H*.13, H*.14, H*.55), (.20, .20, .20)), ((-H*.04, -H*.18, H*.52), (.20, .20, .18))): lump(g, c, A(q)*H, 6, 4, BROAD, r)
    SOFT[n] = (.5, .4)
def pine(n, seed, H, pads, per, size, k=8, low=.46):   # 소나무: 휜 붉은 줄기, 층층이 퍼진 솔잎
    r = np.random.default_rng(seed); g = Geo(n); b = r.normal(size=2)*.9; w = r.random()*6; spine = lambda t: A([b[0]*t*t*1.6+.45*sin(w+t*5)*t, b[1]*t*t*1.6+.45*cos(w+t*4)*t, H*t]); tube(g, [(0, 0, -.5)]+[spine(t) for t in np.linspace(0, .97, 8)], H*.024, H*.006, k, (.52, .30, .19)); P, N, C_ = [], [], []
    for i in range(pads):
        t = low+(1-low)*(i/(pads-1))**.85; a = i*2.4+r.random(); L = H*.27*(1.12-t)**.55*(.75+.5*r.random()) if i < pads-1 else 0; c = spine(t)+A([cos(a)*L, sin(a)*L, .22*L]); R = H*.13*(1.2-.35*t)
        if L > .5 and k > 4: tube(g, [spine(t-.05), lerp(spine(t), c, .55)+A([0, 0, -.1*L]), c], H*.008, H*.003, 4, (.44, .27, .18))
        for _ in range(per): q = r.normal(size=3); q /= np.linalg.norm(q); q[2] = abs(q[2])*.9-.25; p = c+q*A([R, R, R*.42])*(.55+.45*r.random()); P.append(p); N.append(q*A([.6, .6, 1])+A([0, 0, .55])); C_.append(PINE*(.50+.85*clamp(q[2]+.25)+.30*r.random()))
    cards(g, P, N, size, 2, C_, r); SOFT[n] = (.55, .5)
def pineF(n, seed, H=12.):
    r = np.random.default_rng(seed); g = Geo(n); g.rod('Crown', (0, 0, -.5), (.4, .2, H*.72), H*.016, 4, (.22, .12, .075), (False, False))
    for i in range(4): a = i*2.4; t = .62+.11*i; L = H*.16*(1.1-t*.8)*(i < 3); lump(g, (cos(a)*L, sin(a)*L, H*t), (H*.23*(1.25-t*.5), H*.23*(1.25-t*.5), H*.085), 6, 3, PINE, r)
    SOFT[n] = (.5, .5)
def far(n, seed, H, kind):               # 아주 멀리 있는 나무: 면 30개 안팎
    r = np.random.default_rng(seed); g = Geo(n)
    if kind == 0:
        V, C_ = [], []
        for i, (t, w) in enumerate(((.24, .085), (.40, .125), (.70, .088), (1., .006))):
            for j in range(5): a = (j+.5*(i % 2))/5*2*pi; q = H*w*r.uniform(.8, 1.2); V.append((q*cos(a), q*sin(a), H*t)); C_.append(CEDAR*(.45+.75*t)*r.uniform(.8, 1.2))
        g.add('Crown', V, [[i*5+j, i*5+(j+1) % 5, i*5+5+(j+1) % 5, i*5+5+j] for i in range(3) for j in range(5)], None, A(C_))
    else: lump(g, (0, 0, H*(.52 if kind == 1 else .66)), (H*.36, H*.36, H*(.42 if kind == 1 else .24)), 5, 3, BROAD if kind == 1 else PINE, r, .16)
    SOFT[n] = (.4, .4)
def bush(n, seed, per, size):
    r = np.random.default_rng(seed); g = Geo(n); P = r.normal(size=(per, 3)); P /= np.linalg.norm(P, axis=1)[:, None]; P[:, 2] = abs(P[:, 2]); cards(g, P*A([.85, .85, .8]), P, size, 1, [A((.60, .62, .55))*(.45+.6*p[2]+.25*r.random()) for p in P], r); SOFT[n] = (0, .3)
def bamboo(n, seed, m, per, size, k=5):
    r = np.random.default_rng(seed); g = Geo(n); P, N, C_ = [], [], []
    for i in range(m):
        x, y = r.normal(size=2)*1.1; H = r.uniform(9, 13); b = r.normal(size=2)*1.1; f = lambda t: A([x+b[0]*abs(t)**2.4, y+b[1]*abs(t)**2.4, H*t]); tube(g, [f(t) for t in np.linspace(-.02, 1, 6)], .05, .012, k, (.17, .26, .075), 'Paint')
        for _ in range(per): t = r.uniform(.45, 1.02); d = r.normal(size=3)*A([.9, .9, .4]); P.append(f(t)+d); N.append(d+A([0, 0, .5])); C_.append(A((.17, .26, .07))*(.5+.6*r.random()+.3*(t-.5)))
    cards(g, P, N, size, 3, C_, r); SOFT[n] = (.5, .4)
def trees():
    for i in range(2): cedar(f'Cedar{i}', 60+i, 24., 40, 13, 1.02); broad(f'Broad{i}', 70+i, 12., 17, 40, .62); pine(f'Pine{i}', 30+i, 12., 12, 30, .74)
    cedar('CedarM', 62, 24., 16, 6, 2.0, k=5, br=False); cedarF('CedarF', 63); broad('BroadM', 72, 12., 9, 14, 1.15, 4); broadF('BroadF', 73); pine('PineM', 33, 12., 8, 11, 1.2, 4, .42); pineF('PineF', 34)
    broad('Cherry0', 76, 6.5, 14, 34, .40, 7, (.20, .165, .15), .46, low=.22, tall=1.1); broad('CherryM', 77, 6.5, 8, 14, .72, 4, (.20, .165, .15), .46, low=.22, tall=1.15)
    broad('Lone0', 78, 9.5, 24, 60, .50, 8, (.22, .18, .145), .27, low=.24, tall=1.25); broad('LoneM', 78, 9.5, 12, 22, .92, 5, (.22, .18, .145), .27, low=.24, tall=1.25)
    far('CedarX', 90, 22., 0); far('BroadX', 91, 12., 1); far('PineX', 92, 12., 2)
    bush('Bush0', 9, 130, .32); bush('BushM', 10, 26, .62); bamboo('Bamboo0', 12, 7, 26, .55); bamboo('BambooM', 13, 4, 14, 1.05, 3)
TREES_ALL = ['Cedar0', 'Cedar1', 'CedarM', 'CedarF', 'CedarX', 'Broad0', 'Broad1', 'BroadM', 'BroadF', 'BroadX', 'Pine0', 'Pine1', 'PineM', 'PineF', 'PineX', 'Cherry0', 'CherryM', 'Lone0', 'LoneM', 'Bush0', 'BushM', 'Bamboo0', 'BambooM']

# ══ 사람. 원점은 두 발 사이, +y를 본다. 옷(Cloth)은 흰색으로 두고 놓을 때 물들인다. 화면에서는 다리와 팔을 흔든다
SKIN, HAIR, SHOE = (.62, .40, .28), (.022, .018, .016), (.10, .09, .085)
def person(n, pose='stand', hat=None, skirt=False, pants=(.055, .065, .11), bag=False, basket=False, H=1.0):
    g = Geo(n); ell = lambda cx, cy, z, a, b, k=10, lean=0: [(cx+a*cos(t), cy+b*sin(t)+lean, z) for t in np.arange(k)/k*2*pi]; bend = pose == 'pick'
    def tr(p):                         # 허리에서 앞으로 굽힌다
        p = A(p, float)
        if bend: a = np.clip((p[..., 2]-.86)/.12, 0, 1)*.62; y, z = p[..., 1], p[..., 2]-.90; q = p.copy(); q[..., 1] = y*np.cos(a)+z*np.sin(a); q[..., 2] = .90+z*np.cos(a)-y*np.sin(a); return q
        return p
    for s in (-1, 1):
        fy = .02 if pose != 'walk' else 0; g.loft('Paint', [ell(s*.095, fy, z, a, b, 8) for z, a, b in ((.07, .048, .055), (.28, .054, .062), (.48, .060, .066), (.62, .076, .082), (.88, .092, .105))], c=pants if not skirt else (.30, .21, .17), cap=(True, False)); g.loft('Paint', [ell(s*.095, fy+.045, z, a, b, 8) for z, a, b in ((0, .046, .118), (.045, .050, .122), (.085, .042, .075))], c=SHOE, cap=(True, True))
    if skirt: g.loft('Cloth', [ell(0, 0, z, a, b, 12) for z, a, b in ((.42, .235, .22), (.70, .19, .165), (.95, .150, .115))], c=(.72, .70, .78))
    g.loft('Cloth', tr([ell(0, 0, z, a, b, 12) for z, a, b in ((.80, .165, .125), (.95, .155, .115), (1.10, .165, .120), (1.28, .190, .125), (1.39, .165, .105), (1.45, .075, .065))]), c=(1, 1, 1), cap=(True, True))
    for s in (-1, 1):
        sh = A((s*.205, 0, 1.36)); el, ha = {'stand': (A((s*.245, -.03, 1.10)), A((s*.225, .08, .88))), 'walk': (A((s*.245, -.02, 1.10)), A((s*.225, .05, .86))), 'pick': (A((s*.27, .10, 1.10)), A((s*.13, .30, 1.0))), 'photo': (A((s*.27, .10, 1.16)), A((s*.05, .30, 1.42)))}[pose]
        if pose != 'pick' or True: sh, el, ha = tr(sh), tr(el), tr(ha)
        g.ball('Cloth', sh, .055, 7, 4, (1, 1, 1)); g.ball('Cloth', el, .0445, 7, 4, (1, 1, 1)); g.rod('Cloth', sh, el, .052, 7, (1, 1, 1), (True, True), .043); g.rod('Cloth', el, lerp(el, ha, .82), .043, 7, (1, 1, 1), (True, True), .034); g.ball('Paint', lerp(el, ha, 1.0), (.030, .036, .045), 7, 4, SKIN)
    hz, nk = 1.60, .0
    with g.at(M=np.eye(4)):
        c0 = tr(A((0, .015, hz))); g.rod('Paint', tr((0, .0, 1.42)), tr((0, .01, 1.53)), .046, 7, SKIN, (False, False)); g.ball('Paint', c0, (.076, .092, .112), 12, 8, SKIN)
        g.ball('Paint', c0+A((0, .088, -.012)), (.013, .018, .018), 5, 3, SKIN)
        for s in (-1, 1): g.ball('Paint', c0+A((s*.029, .080, .012)), (.0085, .010, .0075), 6, 4, (.02, .016, .014)); g.box('Paint', c0[0]+s*.030-.014, c0[0]+s*.030+.014, c0[1]+.078, c0[1]+.090, c0[2]+.030, c0[2]+.035, HAIR)
        g.box('Paint', c0[0]-.016, c0[0]+.016, c0[1]+.074, c0[1]+.086, c0[2]-.050, c0[2]-.045, (.42, .16, .13))
        if hat != 'cloth': g.ball('Paint', c0+A((0, -.020, .022)), (.086, .094, .108), 12, 8, HAIR, f=lambda t, a: 1 if (cos(t) > -.25 and sin(a) < .55) or cos(t) > .55 else .80)
        if hat == 'straw':
            with g.at(*c0): g.lathe('Paint', [(.225, .065), (.21, .080), (.105, .092), (.092, .165), (.03, .182)], 18, (.60, .46, .24)); g.lathe('Paint', [(.107, .093), (.099, .118)], 18, (.45, .08, .07))
        elif hat == 'cap':
            with g.at(*c0): g.lathe('Paint', [(.095, .035), (.092, .085), (.05, .125), (.01, .13)], 12, (.55, .10, .08)); g.add('Paint', [(-.07, .07, .04), (.07, .07, .04), (.05, .17, .03), (-.05, .17, .03)], [[0, 1, 2, 3], [3, 2, 1, 0]], None, (.5, .09, .07))
        elif hat == 'cloth':               # 머릿수건
            g.ball('Paint', c0+A((0, -.014, .020)), (.092, .102, .116), 12, 8, (.86, .84, .80), f=lambda t, a: 1 if (cos(t) > -.35 and sin(a) < .5) or cos(t) > .5 else .78); g.loft('Paint', [[c0+A((x, -.10+.02*q, z)) for x, z in ((-.03-.02*q, -.03-.13*q), (.03+.02*q, -.03-.13*q), (.02, -.03-.14*q), (-.02, -.03-.14*q))] for q in (0, 1)], c=(.86, .84, .80))
        else: g.ball('Paint', c0+A((0, -.075, -.02)), (.062, .045, .085 if skirt else .05), 8, 5, HAIR)
    if bag: g.loft('Paint', [ell(0, -.17, z, a, b, 8) for z, a, b in ((.98, .10, .055), (1.02, .135, .075), (1.28, .13, .072), (1.36, .08, .045))], c=(.12, .17, .23), cap=(True, True))
    if basket:
        q = tr(A((0, -.24, 1.10)))
        with g.at(q[0], q[1], q[2]-.16): g.lathe('Paint', [(.13, 0), (.165, .10), (.19, .24), (.195, .26)], 14, (.42, .27, .12)); g.lathe('Paint', [(.18, .215), (.10, .262), (.01, .275)], 12, (.16, .30, .06))
def people():
    person('WalkA', 'walk'); person('WalkB', 'walk', hat='cap', bag=True, pants=(.09, .08, .07)); person('WalkC', 'walk', skirt=True); person('StandA', 'stand', bag=True); person('PhotoA', 'photo', pants=(.16, .14, .12)); person('PickA', 'pick', hat='straw', basket=True, pants=(.13, .10, .12)); person('PickB', 'pick', hat='cloth', basket=True, pants=(.10, .12, .16))
PEOPLE = ['WalkA', 'WalkB', 'WalkC', 'StandA', 'PhotoA', 'PickA', 'PickB']
