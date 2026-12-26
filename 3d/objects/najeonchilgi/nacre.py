"""진주층의 색을 계산해 web/src/nacre.json에 담는다.
아라고나이트 판(굴절률 1.63)과 유기질 막(1.43, 두께 30nm)이 번갈아 쌓인 층을 전달행렬법으로 풀고, 판의 두께가 들쭉날쭉한 것(표준편차 15nm)을
난수로 여러 번 평균한 반사 스펙트럼을 색으로 바꾼다. 굴절률과 계산 방법은 Salman 외(PNAS 2021)를 따랐다. 층의 수(60)와 막의 두께는 어림한 값이다.
표의 가로축은 판의 두께 x cos(층 안의 각도), 200~520nm."""
import json, math, os
import numpy as np
NA, NO, TO, SIG, LAYERS, RUNS, LO, HI, N = 1.63, 1.43, 30., 15., 60, 60, 200., 520., 161
L = np.arange(390., 721., 5.); rnd = np.random.default_rng(5)
g = lambda x, m, a, b: np.exp(-.5 * ((x - m) / np.where(x < m, a, b)) ** 2)                                                    # CIE 1931 등색함수의 근사식(Wyman 외 2013)
X = 1.056 * g(L, 599.8, 37.9, 31) + .362 * g(L, 442, 16, 26.7) - .065 * g(L, 501.1, 20.4, 26.2); Y = .821 * g(L, 568.8, 46.9, 40.5) + .286 * g(L, 530.9, 16.3, 31.1); Z = 1.217 * g(L, 437, 11.8, 36) + .681 * g(L, 459, 26, 13.8)
D65 = np.interp(L, [390, 420, 450, 480, 510, 540, 570, 600, 630, 660, 690, 720], [54.6, 93.4, 117, 115.9, 107.8, 104.4, 96.3, 90, 83.3, 80.2, 69.7, 61.6]); M = np.array([[3.2406, -1.5372, -.4986], [-.9689, 1.8758, .0415], [.0557, -.2040, 1.0570]])
def spectrum(t):                                                              # 물(칠)에 잠긴 무른 층더미의 반사율. 바깥은 굴절률 1.5인 칠로 본다
    out = np.zeros_like(L)
    for _ in range(RUNS):
        m11 = np.ones_like(L, complex); m12 = np.zeros_like(m11); m21 = np.zeros_like(m11); m22 = np.ones_like(m11)
        for i in range(LAYERS):
            for n, d in ((NA, max(60., rnd.normal(t, SIG))), (NO, TO)):
                p = 2 * math.pi * n * d / L; c, s = np.cos(p), 1j * np.sin(p); m11, m12, m21, m22 = m11 * c + m12 * s * n, m11 * s / n + m12 * c, m21 * c + m22 * s * n, m21 * s / n + m22 * c
        a, b = 1.5, 1.5; r = (a * m11 + a * b * m12 - m21 - b * m22) / (a * m11 + a * b * m12 + m21 + b * m22); out += np.abs(r) ** 2
    return out / RUNS
T = np.linspace(LO, HI, N); C = []; pk = []
for t in T: R = spectrum(t); w = D65 * R; k = (D65 * Y).sum(); C.append(M @ np.array([(w * X).sum(), (w * Y).sum(), (w * Z).sum()]) / k); pk.append(L[R.argmax()])
C = np.array(C); C = (C + np.roll(C, 1, 0) + np.roll(C, -1, 0)) / 3; C[0], C[-1] = C[1], C[-2]; g0 = np.minimum(C.min(1), 0)[:, None]; C = (C - g0); C /= C.max(1, keepdims=True).mean()
json.dump(dict(lo=LO, hi=HI, rgb=[round(float(v), 3) for v in C.reshape(-1)]), open(os.path.dirname(os.path.abspath(__file__)) + '/web/src/nacre.json', 'w'), separators=(',', ':'))
for i in range(0, N, 8): print(round(T[i]), pk[i], C[i].round(2), '#%02x%02x%02x' % tuple((np.clip(C[i], 0, 1) ** .45 * 255).astype(int)))
if os.environ.get('SHOW'): from PIL import Image; Image.fromarray((np.clip(np.repeat(np.repeat(C[None], 90, 0), 8, 1), 0, 1) ** .45 * 255).astype('u1')).save(os.environ['SHOW'])
