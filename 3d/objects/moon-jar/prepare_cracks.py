"""유약의 잔금을 그려 web/src/cracks.webp에 담는다. 가로는 항아리를 도는 각, 세로는 입술에서 굽까지 잰 길이다.
   빨강은 가장 가까운 금까지의 거리(0~0.16cm), 초록은 때가 스민 정도. 거리를 담으므로 확대해도 금이 또렷하다.
   python3 prepare_cracks.py   (numpy, Pillow, node 필요)"""
import json, math, os, subprocess
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); W, H, REACH, TAU = 4096, 2048, .16, 2 * math.pi
js = f"import {{ rows }} from '{HERE}/web/src/shape.js'; const o = rows(); process.stdout.write(JSON.stringify({{ S: o.S, p: o.filter(p => p.s >= 0 && p.part < 4).map(p => [p.s, p.r]) }}));"
J = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, check=True, text=True).stdout)
S, P = J['S'], np.array(J['p']); rad = lambda s: float(np.interp(s, P[:, 0], P[:, 1])); rng = np.random.default_rng(1734)
D, G = np.full((H, W), 1., 'f4'), np.zeros((H, W), 'f4')


def seg(t0, s0, t1, s1, w, dark):                       # 금의 한 토막. 거리는 금의 굵기를 뺀 값
    r = rad((s0 + s1) / 2); m = REACH + w
    y0, y1 = max(0, int((min(s0, s1) - m) / S * H)), min(H, int((max(s0, s1) + m) / S * H) + 2); x0, x1 = int((min(t0, t1) - m / r) / TAU * W), int((max(t0, t1) + m / r) / TAU * W) + 2
    X, Y = np.meshgrid(((np.arange(x0, x1) + .5) / W * TAU - t0) * r, (np.arange(y0, y1) + .5) / H * S - s0); vx, vy = (t1 - t0) * r, s1 - s0
    k = np.clip((X * vx + Y * vy) / (vx * vx + vy * vy + 1e-9), 0, 1); d = (np.hypot(X - vx * k, Y - vy * k) - w + .012) / REACH; ix = np.arange(x0, x1) % W; o = D[y0:y1, ix]; b = d < o; D[y0:y1, ix] = np.where(b, np.clip(d, 0, 1), o); G[y0:y1, ix] = np.where(b, dark, G[y0:y1, ix])


def crack(t, s, a, length, w, dark, deep=0):
    run, bend, st = 0., rng.normal(0, .012), .22
    while run < length:
        bend = bend * .86 + rng.normal(0, .014); a += bend; r = max(6., rad(s)); t2, s2 = t + math.cos(a) * st / r, s + math.sin(a) * st
        if not 3. < s2 < S - 11: break
        f = min(1, (length - run) / 1.4 + .15) * min(1, run / .8 + .3); seg(t, s, t2, s2, w * f, dark * (.75 + .25 * f)); t, s, run = t2, s2, run + st
        if deep < 2 and rng.random() < .018: crack(t, s, a + rng.choice([-1, 1]) * rng.uniform(.9, 1.5), length * rng.uniform(.15, .5), w * .8, dark, deep + 1)


for _ in range(26): crack(rng.uniform(0, TAU), rng.triangular(8, 34, 50), rng.normal(math.pi / 2, .8), rng.uniform(4, 15), rng.uniform(.0035, .0060), rng.uniform(.10, .55))
for _ in range(150): crack(rng.uniform(0, TAU), rng.triangular(12, 42, 51), rng.uniform(0, TAU), rng.uniform(.5, 2.6), rng.uniform(.0025, .0045), rng.uniform(.08, .5), 1)
for c, n in (((.95, 41), 46), ((4.1, 37), 30)):         # 얼룩이 밴 자리에는 짧은 금이 몰린다
    for _ in range(n): t, s = c[0] + rng.normal(0, .22), c[1] + rng.normal(0, 3.2); crack(t, s, rng.uniform(0, TAU), rng.uniform(.6, 3.2), rng.uniform(.003, .005), rng.uniform(.3, .9), 1)
out = HERE + '/web/src/cracks.webp'; Image.fromarray(np.stack([D * 255 + .5, G * 255, G * 0], -1).astype('u1')).save(out, lossless=True, method=6); print(os.path.getsize(out), 'bytes')
