"""앙부일구: 작은 것(지름 24.1cm), 큰 것(35.1cm), 휴대용을 만들어 glb, usdz, blend로 내보낸다. bpy 4.5, numpy, Pillow, node가 필요하다.
   python3 angbuilgu.py    (FAST=1이면 그림을 작게, EXPORT=0이면 내보내지 않음, SHOT=파일이면 한 장 그려 봄)
치수와 도형은 web/src/shape.js, 글자는 glyphs.bin.gz, 다리와 발은 parts.bin.gz를 웹페이지와 함께 쓴다. 시각선과 절기선은 북극고와 해의 적위로 계산해 그림으로 굽는다."""
import bpy, gzip, json, math, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); FAST = os.environ.get('FAST') == '1'; TMP = tempfile.mkdtemp(); RD = math.pi / 180
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; rng = np.random.default_rng(1434); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ── 자료
def pack(f): raw = gzip.decompress(open(f'{OUT}/web/src/{f}.bin.gz', 'rb').read()); n = struct.unpack('<I', raw[:4])[0]; D = json.loads(raw[4:4 + n]); T = {'u1': 'u1', 'i1': 'i1', 'u2': '<u2', 'i2': '<i2'}; return D, lambda k: np.frombuffer(raw, T[D[k][0]], D[k][2], 4 + n + D[k][1])
GD, GA = pack('glyphs'); PD, PA = pack('parts'); G = GD['G']; ATL = GA('atlas').reshape(GD['rows'] * G, GD['cols'] * G).astype('f4') / 255
JS = f"""import * as C from '{OUT}/web/src/shape.js'; import {{ readFileSync }} from 'node:fs'; const o = {{ POCKET: C.POCKET, STAND: C.STAND, stand: C.stand(), dials: {{}} }}, P = C.pocket(); for (const k of ['작은', '큰']) {{ const d = C.DIALS[k]; o.dials[k] = {{ d, bowl: C.bowl(d), pin: C.gnomon(d.R, d.phi), trough: C.trough(d.cr), water: C.water(d.cr), legs: C.legsAt(d) }}; }} o.pocket = {{ ...P, pin: C.gnomon(C.POCKET.R, C.POCKET.phi, .5) }}; process.stdout.write(JSON.stringify(o));"""
open(TMP + '/a.mjs', 'w').write(JS); K = json.loads(subprocess.run(['node', TMP + '/a.mjs'], capture_output=True, check=True, text=True).stdout)
src = open(OUT + '/web/src/tex.js').read(); DIRS = src.split("dirs = '")[1].split("'")[0]; TE, TW = (json.loads(src.split(f' {k} = ')[1].split(']')[0].replace("'", '"') + ']') for k in 'EW')

# ── 무늬를 굽는 도구
def noise(n, beta, seed): f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2; f[0, 0] = 1; r = np.random.default_rng(seed); s = np.fft.irfft2((r.standard_normal(f.shape) + 1j * r.standard_normal(f.shape)) * f ** (-beta / 2) * (f < .2), (n, n)); return ((s - s.mean()) / s.std() * .17 + .5).clip(0, 1).astype('f4')          # 이어 붙여도 티가 나지 않는다
N1, N2, N3 = noise(1024, 1.5, 1), noise(1024, 1.0, 2), noise(1024, .35, 3)
def tap(N, u, v): n = N.shape[0]; return N[(v * n).astype(int) % n, (u * n).astype(int) % n]
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055); lerp = lambda a, b, t: a + (np.asarray(b, 'f4') - a) * t[..., None]
def save(name, a, data=False):                                          # 거칠기 그림은 절반 크기로 넣는다
    p = f'{TMP}/{name}.jpg'; i = Image.fromarray((np.clip(a if data else srgb(a), 0, 1) * 255 + .5).astype('u1')); i = i.resize((max(4, i.width // 2), max(4, i.height // 2)), Image.LANCZOS) if data else i; i.save(p, quality=74 if data else 80, subsampling=2); i = bpy.data.images.load(p); i.name = name; i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; i.pack(); return i
def bronze(u, v, cv, ao, dark, warm, grade=0):                          # 바탕빛, 거칠기, 금속성
    a, b, c = tap(N1, u, v), tap(N2, u * 3 + .3, v * 3), tap(N3, u * 5, v * 5); w = np.clip(.14 + .55 * np.maximum(cv, 0) + (a - .5) * 1.1 + (b - .5) * .4, 0, 1); C = lerp(np.broadcast_to(np.array(dark, 'f4'), (*w.shape, 3)), warm, w) * (.86 + .28 * b)[..., None]; g = ss(.42, .95, -cv * .95 + (tap(N1, v + .2, u) - .5) * 1.1 + (b - .5) * .6 + (1 - ao) * .3 + grade); C = lerp(C, (.12, .19, .15), g * .6)
    return C * (.45 + .55 * ao)[..., None], np.clip(.37 + (b - .5) * .2 + (c - .5) * .16 + g * .35, .2, .95), 1 - g * .75
orm = lambda r, m: np.stack([np.ones_like(r), r, m], -1)
def mat(name, color=(1, 1, 1), rough=.5, metal=0., tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if tex:
        t, o = (nt.nodes.new('ShaderNodeTexImage') for _ in range(2)); t.image, o.image = tex; t.location, o.location = (-600, 250), (-800, -100); s = nt.nodes.new('ShaderNodeSeparateColor'); s.location = (-400, -100); nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(o.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    return m
B3 = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)                # 웹의 (동, 위, 남) -> 블렌더의 (동, 북, 위)
def mesh(name, p, n, T, uv, m, coll):
    d = bpy.data.meshes.new(name); d.from_pydata(B3(p).tolist(), [], T.tolist()); d.materials.append(m); l = d.uv_layers.new(name='UVMap'); ids = np.empty(len(d.loops), 'i4'); d.loops.foreach_get('vertex_index', ids); l.data.foreach_set('uv', uv.astype('f4')[ids].ravel()); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); d.normals_split_custom_set_from_vertices(B3(n).tolist()); o = bpy.data.objects.new(name, d); coll.objects.link(o); return o
def js(M): p = np.array(M['p'], 'f8').reshape(-1, 3); T = np.array(M['i']).reshape(-1, 3); q = p[T]; keep = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-13; return p, np.array(M['n'], 'f8').reshape(-1, 3), np.array(M['c'], 'f4').reshape(-1, 2), T[keep]
def boxuv(p, n, k): a = np.abs(n).argmax(1); return np.stack([np.where(a == 0, p[:, 2], p[:, 0]), np.where(a == 1, p[:, 2], p[:, 1])], 1) * k

# ── 눈금. 반구와 지평환을 한 그림에: 가운데에서의 거리는 반구에서는 구면 위의 길이, 지평환에서는 폭
SOL = [math.asin(math.sin(23.44 * RD) * math.sin(k * math.pi / 12)) for k in range(7)]; CUT = .78
def glyph(ch, x, y):                                                    # 글자 가장자리까지의 거리(글자 네모의 배수)
    r = np.full(x.shape, -1., 'f4'); m = (abs(x) < .499) & (abs(y) < .499); i = GD['glyphs'].index(ch); X = np.clip((i % GD['cols'] + .5 + x[m] * (1 - 1 / G)) * G - .5, 0, GD['cols'] * G - 1.01); Y = np.clip((i // GD['cols'] + .5 + y[m] * (1 - 1 / G)) * G - .5, 0, GD['rows'] * G - 1.01); a, b = X.astype(int), Y.astype(int); f, g = X - a, Y - b; r[m] = ((ATL[b, a] * (1 - f) + ATL[b, a + 1] * f) * (1 - g) + (ATL[b + 1, a] * (1 - f) + ATL[b + 1, a + 1] * f) * g - .5) * 2 * GD['spread']; return r
def ring_inlay(d, x, z, r):
    az = np.degrees(np.arctan2(x, -z)) % 360; R, w = d['R'], d['Ro'] - d['R']; big = R > .11; f = (r - R) / w; c1, c0, s1, tk = (.66, .072, .235, 1.35) if big else (.765, 0, .20, 1); r0, r1, s0, st = (.225, .475, .205, 5) if big else (.20, .52, .255, 5); lw = .00017 * tk; L = lw - abs(f - c1) * w; a = az / 15; k = np.floor(a + .5)
    if c0: L = np.maximum(L, lw - abs(f - c0) * w)
    out = f > c1; L = np.where(out, np.maximum(L, lw - abs(a % 1 - .5) * 15 * RD * r), L); s = s1 * w
    for i in range(24): m = out & (k % 24 == i); L[m] = np.maximum(L[m], glyph('s' + DIRS[i], -(a - k)[m] * 15 * RD * r[m] / s, (f[m] - (c1 + 1) / 2) * w / s) * s)
    for e, names in ((0, TE), (1, TW)):
        dg = az - 90 if e == 0 else 270 - az
        for i in range(13):
            for j in (0, 1): m = ~out & (abs(dg - (i - 6) * st) < st / 2 + .5); L[m] = np.maximum(L[m], glyph('k' + names[i][j], (1 if e else -1) * (dg[m] - (i - 6) * st) * RD * r[m] / (s0 * w), (f[m] - (r0, r1)[j]) * w / (s0 * w)) * s0 * w)
        t = (abs(dg) < 34) & (f < (c0 or .055))
        for q in SOL: L[t] = np.maximum(L[t], lw - abs(abs(dg[t]) - math.degrees(math.asin(min(1, math.sin(q) / math.cos(d['phi'] * RD))))) * RD * r[t])
    for tx, c, sg, st, sz in ((d['south'], 180, 1, 7.6 if big else 17, .34), (d['north'], 360, 1, 9.4, .30)):
        s = sz * w * (1.35 if big else 1); dg = (c - az + 180) % 360 - 180
        for i, ch in enumerate(tx): q = (dg - (i - (len(tx) - 1) / 2) * st); m = ~out & (abs(q) < st); L[m] = np.maximum(L[m], glyph('s' + ch, q[m] * RD * r[m] / s, (f[m] - .36) * w / s) * s)
    return L
def bowl_inlay(d, x, y, z):                                             # 구면 위의 점은 해의 방향의 정반대. 거꾸로 풀면 그 점에 그림자가 떨어지는 시각과 적위가 나온다
    R, ph = d['R'], d['phi'] * RD; sx, sy, sz = -x / R, -y / R, -z / R; de = np.arcsin(np.clip(sy * math.sin(ph) - sz * math.cos(ph), -1, 1)); H = np.degrees(np.arctan2(-sx, sy * math.cos(ph) + sz * math.sin(ph))); cd = np.cos(de); e = SOL[6]; big = R > .11; lw = (.00019 if big else .00015) * d.get('lw', 1); L = np.full(x.shape, -1.)
    for q in SOL: L = np.maximum(L, lw - abs(abs(de) - q) * R)
    m = H * 4; g = abs(m - np.floor(m / 15 + .5) * 15); L = np.maximum(L, np.minimum(lw - g * .25 * RD * cd * R, lw - np.maximum(abs(de) - e, 0) * R)); k = np.floor(H / 30 + .5); hd = abs(H - k * 30) * RD * cd * R; nd = d['nd']; sn = .088 if big else .080; o = -(len(d['names']) // 2)
    for i, ch in enumerate(d['names']):
        q = k == i + o; u = -(H - k * 30)[q] * RD * cd[q] / sn; v = -(de[q] - nd * RD) / sn; t = np.where((abs(np.degrees(de[q]) - nd) * RD > sn * .6) & (de[q] < 1.3), np.minimum(lw - hd[q], lw - np.maximum(e - de[q], 0) * R), -1); L[q] = np.maximum(L[q], np.maximum(t, glyph('s' + ch, u, v) * sn * R))
    return L
def dial_tex(name, d, px, dark, warm):
    n = px // (4 if FAST else 1); g = (np.arange(n) + .5) / n * 2 - 1; X, Y = np.meshgrid(g, -g); q = np.hypot(X, Y); a = np.arctan2(X, Y); R = d['R']; ring = 'Ro' in d; cut = CUT if ring else 1; t = np.minimum(q / cut, 1) * math.pi / 2; inb = q < cut; r = np.where(inb, R * np.sin(t), R + (q - cut) / (1.0001 - cut) * (d.get('Ro', R) - R) * 1.0); x, z, y = r * np.sin(a), -r * np.cos(a), np.where(inb, -R * np.cos(t), 0)
    L = np.where(inb, bowl_inlay(d, x, y, z), ring_inlay(d, x, z, np.maximum(r, R)) if ring else -1); pxm = 2 * R * math.pi / 2 / cut / n; cov = np.clip(L / pxm + .5, 0, 1); C, ro, me = bronze(X * R * 4 + .5, Y * R * 4 + .5, np.zeros_like(X), np.ones_like(X), dark, warm); w = tap(N1, X * R * 6, Y * R * 6); gone = ss(.66, .80, tap(N2, X * R * 9, Y * R * 9) * .6 + w * .4); cov = cov * (1 - .7 * gone); sv = lerp(np.broadcast_to(np.array([.84, .82, .76], 'f4'), C.shape), (.48, .47, .42), ss(.4, .8, w)); C = lerp(C, (.05, .035, .025), np.clip((L + .00012) / pxm + .5, 0, 1) * .35); C = C + (sv - C) * cov[..., None]; ro = ro + (.42 - ro) * cov; me = me + (.95 - me) * cov
    return mat(name, tex=(save(name + '_color', C), save(name + '_orm', orm(ro, me), True)))
def polar(p, R, Ro): r = np.hypot(p[:, 0], p[:, 2]); a = np.arctan2(p[:, 0], -p[:, 2]); q = np.where((p[:, 1] < -.00055), np.arctan2(r, -p[:, 1]) / (math.pi / 2) * (CUT if Ro else 1), CUT + (np.clip(r, R, None) - R) / ((Ro or 2 * R) - R) * (1 - CUT)); return np.stack([.5 + .5 * q * np.sin(a), .5 + .5 * q * np.cos(a)], 1)

# ── 다리와 발: 옆에서 본 모양 위에 닳은 자리와 가려진 자리를 그려 넣는다
def part(k): s = PD[k + '_s'] / 32767; v = PA(k + '_v').reshape(-1, 3) * s; n = PA(k + '_n').reshape(-1, 3) / 127; c = PA(k + '_c').reshape(-1, 2) / 127; return v, n, c, PA(k + '_i').reshape(-1, 3).astype(int)
def part_tex(name, k, w, dark, warm):
    v, n, c, T = part(k); lo, hi = v.min(0), v.max(0); h = int(w * (hi[1] - lo[1]) / (hi[0] - lo[0])); uv = np.stack([(v[:, 0] - lo[0]) / (hi[0] - lo[0]), (v[:, 1] - lo[1]) / (hi[1] - lo[1])], 1) * .98 + .01; I = [Image.new('F', (w, h), x) for x in (0., .9)]; D = [ImageDraw.Draw(i) for i in I]; P = uv * [w, -h] + [0, h]; order = np.argsort(np.abs(v[T][:, :, 2]).mean(1)); face = np.abs(n[T][:, :, 2]).mean(1) > .15; val = c[T].mean(1)
    for t in [*order[~face[order]], *order[face[order]]]: q = [tuple(P[i]) for i in T[t]]; D[0].polygon(q, fill=float(val[t, 0]), outline=float(val[t, 0])); D[1].polygon(q, fill=float(val[t, 1]), outline=float(val[t, 1]))
    cv, ao = (np.asarray(i, 'f4') for i in I); X, Y = np.meshgrid(np.arange(w) / w, np.arange(h) / w); C, r, m = bronze(X, Y, cv, ao, dark, warm); return (v, n, T, uv), mat(name, tex=(save(name + '_color', C), save(name + '_orm', orm(r, m), True)))

TONE = {'작은': ((.140, .090, .060), (.37, .215, .125)), '큰': ((.088, .072, .052), (.32, .225, .125))}; EN = {'작은': 'Small', '큰': 'Large'}; X0 = {'작은': -.20, '큰': .17}; objs = []
water = mat('Water', (.012, .016, .015), .03)
def shift(o, at, rz=0, sc=(1, 1, 1)): o.location = at; o.rotation_euler = (0, 0, rz); o.scale = sc; objs.append(o); return o
for k, J in K['dials'].items():
    d, e = J['d'], EN[k]; col = bpy.data.collections.new(e + '_Angbuilgu'); SC.collection.children.link(col); at = (X0[k], 0, d['H']); dark, warm = TONE[k]; Y, X = np.meshgrid(np.arange(1024) / 1024, np.arange(1024) / 1024, indexing='ij'); C, r, m = bronze(X, Y, np.zeros_like(X), np.ones_like(X), dark, warm); plain = mat(e + '_Bronze', tex=(save(e + '_Bronze_color', C), save(e + '_Bronze_orm', orm(r, m), True)))
    p, n, _, T = js(J['bowl']['face']); shift(mesh(e + '_Dial', p, n, T, polar(p, d['R'], d['Ro']), dial_tex(e + '_Dial', d, 4096, dark, warm), col), at)
    p, n, _, T = js(J['bowl']['body']); shift(mesh(e + '_Bowl', p, n, T, boxuv(p, n, 5), plain, col), at); p, n, _, T = js(J['pin']); shift(mesh(e + '_Gnomon', p, n, T, boxuv(p, n, 5), plain, col), at)
    rest, h = d['foot'], d['cr'][2]; rz = d['leg'] * RD; p, n, _, T = js(J['trough']); shift(mesh(e + '_Trough', p, n, T, boxuv(p, n, 5), plain, col), (X0[k], 0, rest), rz); p, n, _, T = js(J['water']); shift(mesh(e + '_Water', p, n, T, p[:, [0, 2]], water, col), (X0[k], 0, rest), rz)
    L = d['H'] - d['tr'] - rest - h; rr = d['R'] + (d['Ro'] - d['R']) * .62; (v, n, T, uv), lm = part_tex(e + '_Leg', 'leg', 256 if FAST else 768, dark, warm); leg = foot = None
    if rest: F, fm = part_tex(e + '_Foot', 'foot', 256 if FAST else 768, dark, warm)
    for i, a in enumerate(J['legs']):
        c, s = math.cos(a), math.sin(a)
        if leg is None: leg = mesh(e + '_Leg_1', v, n, T, uv, lm, col); o = leg
        else: o = bpy.data.objects.new(f'{e}_Leg_{i + 1}', leg.data); col.objects.link(o)
        shift(o, (X0[k] + s * rr, -c * rr, d['H'] - d['tr']), a - math.pi / 2, (L, d['T'] / (2 * 58 / 1115), L))
        if rest:
            if foot is None: foot = mesh(e + '_Foot_1', F[0], F[1], F[2], F[3], fm, col); o = foot
            else: o = bpy.data.objects.new(f'{e}_Foot_{i + 1}', foot.data); col.objects.link(o)
            q = d['cr'][0] - .017; shift(o, (X0[k] + s * q, -c * q, rest), a - math.pi / 2, (rest,) * 3)

# ── 휴대용. 윗면에 두 구멍을 낸 돌 상자
PK, PO = K['pocket'], K['POCKET']; col = bpy.data.collections.new('Pocket_Angbuilgu'); SC.collection.children.link(col); w, t, l = PO['box']; R, cz, comp = PO['R'], PK['z'], PO['comp'] - .0012; at = (-.02, -.20, t); n = 256 if FAST else 1024
X, Y = np.meshgrid((np.arange(n) + .5) / n * .06 - .03, (np.arange(n) + .5) / n * .06 - .03); oz = -PO['at'][0]; a, b = tap(N1, X * 9, Y * 9), tap(N3, X * 20, Y * 20); C = lerp(np.broadcast_to(np.array([.60, .52, .38], 'f4'), (n, n, 3)), (.42, .33, .21), ss(.35, .7, a)) * (.88 + .24 * b)[..., None]; Z = Y + oz; ln = np.minimum(np.minimum(abs(np.hypot(X, Z) - R - .0011), abs(np.hypot(X, Z - cz) - PO['comp'] - .0013)), abs(np.maximum(abs(X) - w / 2 + .0014, abs(Z - oz) - l / 2 + .0014))); C *= (1 - .72 * np.clip((.00009 - ln) / .00006 + .5, 0, 1))[..., None]; stone = mat('Pocket_Stone', tex=(save('Pocket_Stone_color', C), save('Pocket_Stone_orm', orm(.5 + .2 * b, b * 0), True)))
p, nn, _, T = js(PK['box']); cen = p[T].mean(1); top = (np.abs(nn[T].mean(1)[:, 1]) > .9) & (cen[:, 1] > -.0002); keep = T[~(top & (np.ptp(p[T][:, :, 0], axis=1) > .02))]; flat = lambda p, m: np.where((np.abs(m[:, 1]) > .5)[:, None], np.stack([p[:, 0], p[:, 2] - oz], 1), np.stack([p[:, 0] + p[:, 2] - oz, p[:, 1]], 1)) / .06 * [1, -1] + .5
circ = lambda r, z, k, s=1: [(math.sin(i / k * 2 * math.pi) * r, z - s * math.cos(i / k * 2 * math.pi) * r) for i in range(k)]; e = .0012; q = [(-w / 2 + e, oz - l / 2 + e), (w / 2 - e, oz - l / 2 + e), (w / 2 - e, oz + l / 2 - e), (-w / 2 + e, oz + l / 2 - e)]; loops = [q, circ(R, 0, 96, -1)[::-1], circ(comp, cz, 64, -1)[::-1]]; pts = [v for x in loops for v in x]; TT = np.array(tessellate_polygon([[Vector((x, z, 0)) for x, z in y] for y in loops])); tp = np.array([[x, 0, z] for x, z in pts]); q3 = tp[TT]; fl = np.cross(q3[:, 1] - q3[:, 0], q3[:, 2] - q3[:, 0])[:, 1] < 0; TT[fl] = TT[fl][:, ::-1]
P2 = np.concatenate([p, tp]); N2_ = np.concatenate([nn, np.tile([0, 1, 0], (len(tp), 1))]); shift(mesh('Pocket_Box', P2, N2_, np.concatenate([keep, TT + len(p)]), flat(P2, N2_), stone, col), at)
pd = {'R': R, 'phi': PO['phi'], 'names': '卯辰巳午未申酉', 'nd': 45, 'lw': .36}; tone = ((.09, .075, .06), (.42, .30, .17)); p, nn, _, T = js(PK['face']); shift(mesh('Pocket_Dial', p, nn, T, polar(p, R, 0), dial_tex('Pocket_Dial', pd, 2048, *tone), col), at); brass = mat('Brass', (.50, .33, .14), .32, 1.); p, nn, _, T = js(PK['pin']); shift(mesh('Pocket_Gnomon', p, nn, T, p[:, [0, 2]], brass, col), at); p, nn, _, T = js(PK['bezel']); shift(mesh('Pocket_Bezel', p, nn, T, p[:, [0, 2]], brass, col), at)
dv = np.array([[x, -.0040, z] for x, z in circ(comp, cz, 64)] + [[0, -.0040, cz]]); shift(mesh('Pocket_Compass', dv, np.tile([0, 1, 0], (65, 1)), np.array([[i, 64, (i + 1) % 64] for i in range(64)]), dv[:, [0, 2]], mat('Compass_Dial', (.50, .45, .34), .6), col), at)
for nm, s, c in (('North', -1, (.36, .025, .01)), ('South', 1, (.016, .02, .026))): v = np.array([[-.0007, -.0018, cz], [.0007, -.0018, cz], [0, -.0018, cz + s * .0068]]); shift(mesh('Pocket_Needle_' + nm, v, np.tile([0, 1, 0], (3, 1)), np.array([[0, 1, 2] if s < 0 else [1, 0, 2]]), v[:, [0, 2]], mat('Needle_' + nm, c, .4, .3), col), at)

for o in bpy.data.objects: o.select_set(True)
if os.environ.get('EXPORT') != '0':
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/angbuilgu.glb', use_selection=True, export_image_format='AUTO'); bpy.ops.wm.usd_export(filepath=OUT + '/angbuilgu.usdz', selected_objects_only=True)

# ── .blend에만: 돌 받침대, 햇빛(춘분 무렵 서울의 오전), 카메라
col = bpy.data.collections.new('Yard'); SC.collection.children.link(col); n = 1024; Y, X = np.meshgrid(np.arange(n) / n, np.arange(n) / n, indexing='ij'); a, b, c = tap(N1, X, Y), tap(N2, X, Y), tap(N3, X, Y); C = np.stack([.44 + .06 * a, .425 + .05 * a, .39 + .04 * a], -1) * (.8 + .4 * b)[..., None]; C = lerp(C, (.17, .165, .16), ss(.62, .72, c) * .6); gran = mat('Granite', tex=(save('Granite_color', C), save('Granite_orm', orm(.78 + .1 * b, b * 0), True))); p, nn, _, T = js(K['stand']); o = mesh('Stand', p * [1.35, 1, 1.35], nn, T, boxuv(p, nn, 2.2), gran, col); o.location = (0, 0, -K['STAND']['top'])
v = np.array([[-6, 0, -6], [6, 0, -6], [6, 0, 6], [-6, 0, 6.]]); o = mesh('Ground', v, np.tile([0, 1, 0], (4, 1)), np.array([[0, 3, 2], [0, 2, 1]]), v[:, [0, 2]] * .8, gran, col); o.location = (0, 0, -K['STAND']['top'])
ph, H, de = 37.571 * RD, -25 * RD, 8 * RD; s = Vector((-math.cos(de) * math.sin(H), math.sin(de) * math.cos(ph) - math.cos(de) * math.cos(H) * math.sin(ph), math.sin(de) * math.sin(ph) + math.cos(de) * math.cos(H) * math.cos(ph))); li = bpy.data.lights.new('Sun', 'SUN'); li.energy = 4.2; li.angle = .53 * RD; li.color = (1, .94, .85); o = bpy.data.objects.new('Sun', li); o.rotation_euler = s.to_track_quat('Z', 'Y').to_euler(); o.location = s * 2; col.objects.link(o)
wd = bpy.data.worlds.new('World'); SC.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.30, .42, .60, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .8; cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); col.objects.link(cam); cam.location = (.16, -.78, .74); cam.rotation_euler = (Vector((.02, -.01, .09)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 46; cam.data.clip_start = .01
SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1280, 800; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'; bpy.context.preferences.filepaths.save_version = 0
if os.environ.get('EXPORT') != '0': outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/angbuilgu.blend', compress=True)
if os.environ.get('SHOT'): SC.cycles.samples = 24; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
print('폴리곤', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), [(e, os.path.getsize(f'{OUT}/angbuilgu.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/angbuilgu.{e}')])
