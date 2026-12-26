"""pattern.bin.gz의 조각을 그림으로 그린다. 조각 모양의 식은 web/src/inlay.js의 셰이더와 같다."""
import gzip, json, math, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); LEAF, PETAL, STAMEN, BEAD, LOBE, HEART, WIRE, CORD, CORD1 = range(9)
Q = np.array([1 / 190, 1 / 190, 2 * math.pi / 65536, 1 / 4096, 1 / 190, 1 / 1000, 1 / 1000, 1 / 100])

def load():                                                                   # 면마다 (개수, 8) 배열
    raw = gzip.decompress(open(HERE + '/web/src/pattern.bin.gz', 'rb').read()); n = int.from_bytes(raw[:4], 'little'); J = json.loads(raw[4:4 + n]); a = np.frombuffer(raw, '<u2', offset=4 + n).reshape(8, -1).T.astype(float) * Q
    w = a[:, 3] >= WIRE; a[w, 6] *= 1000 / 190; a[w, 7] *= 100 / 190; a[~w, 6] -= 8; c = np.cumsum([0] + J['count']); return J, [a[c[i]:c[i + 1]] for i in range(len(J['faces']))]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def spine(x, y, l, c): t = np.clip(x / l, 0, 1); return t, (y - 4 * c * t * (1 - t)) / np.sqrt(1 + (4 * c * (1 - 2 * t) / l) ** 2)
def rbox(x, y, a, b, r): u, v = np.abs(x) - (a - r), np.abs(y) - (b - r); return np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0) - r
def sdf(k, x, y, l, w, c, s):                                                 # 조각 안이 음수인 거리(mm)와 새긴 금까지의 거리
    e = np.full(x.shape, 9.)
    if k == LEAF:
        t, v = spine(x, y, l, c); h = w / 2 * (.10 + .90 * ss(0, .70, t)); d = np.where(x < 0, np.hypot(x, y) - h, np.abs(v) - h); d = np.where(x > l * .80, np.hypot(x - l * .80, y - .64 * c) - w / 2, d); g = -np.sign(c); d = np.minimum(d, np.hypot((x - l * .72) * .8, y - 4 * c * .2016 - g * w * .62) - w * .19)
    elif k == PETAL:
        t = np.clip(x / l, 0, 1); d = rbox(x - l / 2, y, l / 2, w / 2 * (.44 + .56 * ss(0, .62, t)), .30); e = np.where(x > l * (.52 + .1 * np.sign(y)), np.minimum(np.abs(y), np.abs(np.abs(y) - w * .24 * (.6 + .4 * t))), 9.)
    elif k == STAMEN: r = np.hypot(x, y * 1.06); d = r - l; e = np.minimum(np.abs(r - l * .52), np.abs(r - l * .1))
    elif k == BEAD: a = np.arctan2(y, x); d = np.hypot(x, y / w) - l * (1 + .035 * np.sin(3 * a + s * 40) + .025 * np.sin(5 * a + s * 90))
    elif k == LOBE:
        d = np.full(x.shape, 9.)
        for i in (-1.5, -.5, .5, 1.5):
            a = .30 * i + .10 * math.sin(s * 50 + i * 3); m = l * (1 - .10 * abs(i) - .06 * math.sin(s * 80 + i * 5)); u = x * math.cos(a) + y * math.sin(a); v = y * math.cos(a) - x * math.sin(a); t = np.clip(u / (m - .3), 0, 1); q = np.hypot(u - t * (m - .3), v); d = np.minimum(d, q - (.16 + .22 * np.sin(np.minimum(t * 1.25, 1) * 2.2)) * w / 3); e = np.minimum(e, np.where((u > m * .35) & (u < m * .85), np.abs(v), 9.))
    elif k == HEART: d = (np.hypot(x / l, y / w) - 1) * w * 1.1; e = np.minimum(np.abs(y), np.abs(np.abs(y) - w * .42 * np.sqrt(np.clip(1 - (x / l) ** 2, 0, 1)))); e = np.where(np.abs(x) < l * .72, e, 9.)
    elif k == WIRE: t, v = spine(x, y, l, w - 4); d = np.hypot(np.maximum(np.abs(x - l / 2) - l / 2, 0), v) - .15
    else: d = np.maximum(np.abs(y) - w / 2, np.abs(x - l / 2) - l / 2 - .2)
    return d, e
def raster(a, w, h, px, kinds=None):                                          # px: 1mm의 화소 수. 가장 가까운 조각의 번호, 거리, 금, 그 조각의 자리표
    W, H = int(round(w * px)), int(round(h * px)); D = np.full((H, W), 9., 'f4'); I = np.full((H, W), -1, 'i4'); E = np.full((H, W), 9., 'f4'); U = np.zeros((H, W), 'f4'); V = np.zeros((H, W), 'f4')
    for n, r in enumerate(a):
        k = int(r[3])
        if kinds and k not in kinds: continue
        x, y, g, l, b, c = r[0], r[1], r[2], r[4], r[5], r[6]; m = .5; ca, sa = math.cos(g), math.sin(g)
        ex = (l if k in (STAMEN, BEAD, HEART) else 0) if k in (STAMEN, BEAD, HEART) else 0; pts = [(-ex, -b), (-ex, b), (l, -b), (l, b)] if k not in (WIRE, CORD, CORD1) else [(0, -.6), (0, .6), (l, -.6), (l, .6)]
        X = [x + ca * u - sa * v for u, v in pts]; Y = [y + sa * u + ca * v for u, v in pts]; i0, i1 = max(0, int((min(X) - m) * px)), min(W, int((max(X) + m) * px) + 1); j0, j1 = max(0, int((h - max(Y) - m) * px)), min(H, int((h - min(Y) + m) * px) + 1)
        if i1 <= i0 or j1 <= j0: continue
        gx = (np.arange(i0, i1) + .5) / px - x; gy = h - (np.arange(j0, j1) + .5) / px - y; gx, gy = np.meshgrid(gx, gy); u = gx * ca + gy * sa; v = gy * ca - gx * sa; d, e = sdf(k, u, v, l, b, c, r[3] % 1); s = np.s_[j0:j1, i0:i1]; q = d < D[s]; D[s][q] = d[q]; I[s][q] = n; E[s][q] = e[q]; U[s][q] = u[q]; V[s][q] = v[q]
    return D, I, E, U, V
if __name__ == '__main__':                                                    # 시험 그림: python inlay.py 면 배율 x0 y0 너비 높이 파일
    import sys; from PIL import Image
    J, F = load(); f, px, x0, y0, w, h, o = sys.argv[1:]; i = [q[0] for q in J['faces']].index(f); px, x0, y0, w, h = map(float, (px, x0, y0, w, h)); a = F[i].copy(); a[:, 0] -= x0; a[:, 1] -= y0; a = a[(a[:, 0] > -8) & (a[:, 0] < w + 8) & (a[:, 1] > -8) & (a[:, 1] < h + 8) | (a[:, 3] >= CORD)]
    D, I, E, U, V = raster(a, w, h, px); c = np.clip(.5 - D * px, 0, 1)[..., None]; k = a[I, 3].astype(int); P = np.array([(200, 215, 130), (235, 185, 200), (190, 225, 190), (225, 205, 195), (235, 190, 200), (170, 220, 190), (150, 120, 70), (120, 100, 60), (120, 100, 60)], float); C = P[k] * np.clip((E - .03) * px, .25, 1)[..., None]; Image.fromarray((C * c + (26, 20, 17) * (1 - c)).astype('u1')).save(o)
