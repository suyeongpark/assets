"""지구에서 보이는 달의 앞면을 동그란 그림으로 펴서 web/src/moon.webp에 담는다.
   빨강과 초록은 땅의 기울기를 넣은 겉면의 방향(오른쪽, 위), 파랑은 밝기의 제곱근.
   태양계 모델의 달(3d/space/solar-system/web/src/data/moon.webp)을 쓴다. 높낮이는 NASA의 LOLA 자료, 바다의 자리는 이름난 곳에 맞춘 것이다.
   python3 prepare_moon.py   (numpy, Pillow 필요)"""
import os
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); N, K = 768, 2
M = np.asarray(Image.open(HERE + '/../../space/solar-system/web/src/data/moon.webp').convert('L'), np.float32); H = M.shape[0] // 3; W = M.shape[1]
g = (np.arange(N * K) + .5) / (N * K) * 2 - 1; X, Y = np.meshgrid(g, -g); r = np.hypot(X, Y); s = np.where(r > .999, .999 / np.maximum(r, 1e-6), 1); X, Y = X * s, Y * s; Z = np.sqrt(np.maximum(1 - X * X - Y * Y, 0))
lon, lat = np.arctan2(X, Z), np.arcsin(Y); u, v = (lon / (2 * np.pi) + .5) * W - .5, (.5 - lat / np.pi) * H - .5
def tap(k): x, y = np.floor(u).astype(int), np.clip(np.floor(v).astype(int), 0, H - 2); f, t = u - x, v - y; a = M[k * H:(k + 1) * H]; return (a[y, x % W] * (1 - f) + a[y, (x + 1) % W] * f) * (1 - t) + (a[y + 1, x % W] * (1 - f) + a[y + 1, (x + 1) % W] * f) * t
se, sn = ((lambda q: np.sign(q) * q * q * .5)((tap(k) - 128) / 127) for k in (0, 1)); al = (tap(2) / 255) ** 2 * .66
E, U = np.stack([np.cos(lon), 0 * lon, -np.sin(lon)], -1), np.stack([-np.sin(lat) * np.sin(lon), np.cos(lat), -np.sin(lat) * np.cos(lon)], -1); n = np.stack([X, Y, Z], -1) - 1.6 * (E * se[..., None] + U * sn[..., None]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
# 밝기: 바다와 고지의 차이를 눈으로 본 보름달만큼 벌린다
al = np.clip((al - .20) * 1.25 + .20, .05, .66); a = np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.sqrt(al / .66)], -1)
i = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).resize((N, N), Image.BOX); out = HERE + '/web/src/moon.webp'; i.save(out, quality=88, method=6); print(os.path.getsize(out), 'bytes')
