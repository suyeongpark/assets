"""청계천의 생김새를 정하는 표. 물길을 따라간 거리 s[m]와 가운데 선에서 북쪽으로 떨어진 거리 t[m]로 모든 자리를 적는다.
가운데 선과 길가 옹벽의 자리는 지도(web/src/city.json)에서 가져오고, 물가의 선과 높이는 사진과 공개 치수를 보고 정했다(README의 '추정').
cheonggyecheon.py가 이 표로 모델을 만들고, web/src/stream.json으로 적어 화면도 같은 표를 읽는다."""
import json, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = json.load(open(HERE+'/web/src/city.json'))
wall = lambda k: np.array(CITY[k], float).reshape(-1, 2)/10
def ease(a, b, x): t = np.clip((np.asarray(x, float)-a)/(b-a), 0, 1); return t*t*(3-2*t)
def cut(P, c, n):
    """점 c에서 방향 n으로 그은 선이 꺾은선 P와 만나는 거리"""
    a, b = P[:-1], P[1:]; d = b-a; q = d[:, 0]*n[1]-d[:, 1]*n[0]; w = c-a; t = (w[:, 0]*n[1]-w[:, 1]*n[0])/q; u = (d[:, 1]*w[:, 0]-d[:, 0]*w[:, 1])/q; ok = (t >= -1e-6) & (t <= 1+1e-6); u = u[ok]; return float(u[np.argmin(abs(u))]) if len(u) else np.nan
def center():
    N, S = wall('north'), wall('south'); N = np.vstack([N[0]+(N[0]-N[1])*.6, N]); S = np.vstack([S[0]+(S[0]-S[1])*.9, S]); C = np.column_stack([np.linspace(77.6, 2780, 1400), np.zeros(1400)]); C[:, 1] = (np.interp(C[:, 0], N[:, 0], N[:, 1])+np.interp(C[:, 0], S[:, 0], S[:, 1]))/2
    for _ in range(6):
        d = np.gradient(C, axis=0); d /= np.hypot(*d.T)[:, None]; n = np.column_stack([-d[:, 1], d[:, 0]]); a = np.array([cut(N, c, q) for c, q in zip(C, n)]); b = np.array([cut(S, c, q) for c, q in zip(C, n)]); C = C+n*((a+b)/2)[:, None]
        k = np.hanning(17); k /= k.sum(); E = np.pad(C, ((8, 8), (0, 0)), 'reflect', reflect_type='odd'); C = np.column_stack([np.convolve(E[:, j], k, 'valid') for j in (0, 1)]); L = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]; s = np.linspace(0, L[-1], 1400); C = np.column_stack([np.interp(s, L, C[:, j]) for j in (0, 1)])
    n = int(L[-1]); s = np.arange(n+1.); C = np.column_stack([np.interp(s, L, C[:, j]) for j in (0, 1)]); d = np.gradient(C, axis=0); d /= np.hypot(*d.T)[:, None]; m = np.column_stack([-d[:, 1], d[:, 0]])
    return C, m, np.array([cut(N, c, q) for c, q in zip(C, m)]), -np.array([cut(S, c, q) for c, q in zip(C, m)])
C, NRM, HN, HS = center(); L = len(C)-1; SS = np.arange(L+1.); K7 = np.ones(9)/9
HN, HS = [np.convolve(np.pad(np.where(np.isfinite(h), h, np.nanmedian(h)), 4, 'edge'), K7, 'valid') for h in (HN, HS)]
FINE = 960      # 여기까지 자세히, 그 아래는 간단히
at = lambda a, s: np.interp(s, SS, a)
def P2(s, t): return np.column_stack([at(C[:, 0], s)+at(NRM[:, 0], s)*t, at(C[:, 1], s)+at(NRM[:, 1], s)*t])
def s_of(x, y): return int(np.argmin(np.hypot(C[:, 0]-x, C[:, 1]-y)))
# ── 다리. 상류 쪽과 하류 쪽 끝의 s. 폭과 자리는 지도와 시설공단의 수치
_mid = lambda x, y, w: (s_of(x, y)-w/2, s_of(x, y)+w/2)
BR = dict(mojeon=_mid(134.6, -1, 27.5), gwangtong=_mid(289.2, -16, 14.4), foot=_mid(360.2, -24.6, 2.6), gwanggyo=_mid(442.2, -31, 45.5), jangtong=_mid(698.8, -85.6, 11.8), samil=_mid(872.6, -112, 45))
FAR = dict(supyo=(1093.4, -106, 8), gwansu=(1292, -87, 27), sewoon=(1550, -65, 24), baeogae=(1780, -36, 26), saebyeok=(1975, 14, 9), majeon=(2150, 49, 24), narae=(2360, 50.5, 9), beodeul=(2545, 55, 12), ogansu=(2742, 66, 30)); FAR = {k: _mid(*v) for k, v in FAR.items()}
# ── 높이. 길은 0. 산책로는 4.15m 아래에서 시작해 천천히 낮아지고, 물은 여울마다 7cm씩 낮아진다
RIFFLE = [36, 112, 160, 236, 300, 398, 452, 545, 640, 745, 850, 935]; ROWS = [100, 326, 434, 566, 700, 762, 902]      # 여울, 징검다리
PATH = -4.15-.0009*np.minimum(SS, 960)-.0002*np.maximum(SS-960, 0)
WATER = -4.62-sum(.077*ease(r-2.6, r+2.6, SS) for r in RIFFLE)-.00026*np.maximum(SS-960, 0)
# ── 물가. 가운데 선에서 물길 가운데까지의 거리와 물길의 반폭
_k = np.array([(0, .9, 6.6), (9, .8, 6.5), (22, -.9, 5.4), (34, -2.3, 4.4), (46, -2.2, 4.0), (60, -1.7, 3.8), (75, -.6, 3.7), (90, .7, 4.7), (104, .4, 5.0), (118, -.5, 4.3), (135, -1.7, 3.4), (150, -1.6, 4.3), (165, -2.4, 4.6), (180, -4.2, 4.2), (194, -6.1, 3.8), (204, -6.8, 3.6), (222, -6.8, 3.6), (236, -5.6, 3.7), (255, -2.6, 4.0), (280, -.8, 4.2), (326, -.2, 4.7), (345, -.9, 4.4), (388, -.9, 4.4), (434, .1, 4.7), (470, -.7, 4.2), (520, .7, 4.4), (566, .1, 4.7), (610, -.8, 4.1), (660, .5, 4.3), (700, 0, 4.7), (762, .1, 4.7), (800, -.5, 4.2), (860, .5, 4.2), (902, 0, 4.6), (960, 0, 4.4), (3000, 0, 4.4)])
def spline(x, y):
    m = np.gradient(y, x); i = lambda s: np.clip(np.searchsorted(x, s, 'right')-1, 0, len(x)-2)
    def f(s): k = i(s); h = x[k+1]-x[k]; u = (s-x[k])/h; return y[k]*(2*u**3-3*u**2+1)+m[k]*h*(u**3-2*u**2+u)+y[k+1]*(3*u**2-2*u**3)+m[k+1]*h*(u**3-u**2)
    return f
CW, HW = spline(_k[:, 0], _k[:, 1])(SS), spline(_k[:, 0], _k[:, 2])(SS); wob = .22*np.sin(SS*.19)+.16*np.sin(SS*.43+1.3); nat = ease(238, 262, SS)*(1-ease(340, 344, SS)*(1-ease(390, 394, SS))); TN, TS = CW+HW+wob*nat, CW-HW+wob*.8*nat*np.cos(SS*.11)
# ── 길가 옹벽 밑의 화단 폭(모전교 위쪽에는 없다)과 산책로 쪽 석축의 자리. 남쪽 848~906m는 비탈길이 화단 자리를 차지한다
RAMP = (848., 906.); TERR_N = 1.15*(SS >= 72); TERR_S = 1.15*(SS >= 72)+1.35*(SS >= RAMP[0]-1)*(SS <= RAMP[1]+1); FN, FS = HN-TERR_N, HS-TERR_S
TOP = np.where(SS < 72, 0, -1.45)      # 산책로 쪽 석축의 윗면
# ── 돌계단 물가(True)와 자연형 물가. 산책로와 같은 높이의 테두리돌 밑으로 두 단이 15cm씩 낮아진다
STEP = (SS < 240) | (SS > 341) & (SS < 394)
for r in ROWS: STEP |= abs(SS-r) < 8.5
STEP &= SS < FINE; NSTEP, RISE, TREAD = 2, .15, .42
def blend(k): w = np.hanning(9); return np.convolve(np.pad(k.astype(float), 4, 'edge'), w/w.sum(), 'valid')
_b = blend(STEP); EN = TN+(NSTEP+1)*TREAD*_b+(1-_b)*np.maximum(1.2, FN-3.1-TN); ES = TS-(NSTEP+1)*TREAD*_b-(1-_b)*np.maximum(1.2, FS-2.9+TS); EN, ES = np.minimum(EN, FN-1.5), np.maximum(ES, -(FS-1.4))      # 산책로의 물가 쪽 끝
def depth(s, t):
    """물의 깊이[m]. 여울은 얕고 물가로 갈수록 얕아진다"""
    s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float)); c, h = at((TN+TS)/2, s), at((TN-TS)/2, s); e = np.clip(abs(t-c)/h, 0, 1); r = sum(np.exp(-((s-q)/4.6)**2) for q in RIFFLE); return (.40-.27*np.clip(r, 0, 1))*(1-.55*e**4)+.05*np.sin(s*.23+t*.6)*np.sin(t*1.1+1)
# ── 징검다리의 돌: s, t, 도는 각, 길이(물길 방향), 너비, 높이(윗면은 물 위 24cm)
_r = np.random.default_rng(3); STONES = []
for r in ROWS:
    a, b = at(TS, r)+.42, at(TN, r)-.42; n = int(round((b-a)/.84))
    for i in range(n+1): STONES.append([r+(.20 if i % 2 else -.20)+_r.normal(0, .03), a+(b-a)*i/n, _r.normal(0, .05), .92+_r.normal(0, .05), .60+_r.normal(0, .025), .24+_r.normal(0, .008)])
# ── 계단: 옆(1 북쪽, -1 남쪽), 길에서 시작하는 s, 내려가는 방향. 지도의 '진출입 계단' 자리
STAIRS = [[-1, s_of(203.6, -19)-4, 1], [1, s_of(316, -3.5)-4, 1], [-1, s_of(474.5, -45)-3, 1], [1, s_of(598.8, -49)+4, -1], [1, s_of(838.8, -99.5)+5, -1], [-1, s_of(1097, -119)-4, 1], [1, s_of(1160.5, -91)-4, 1], [-1, s_of(1319, -99)-4, 1]]
MURAL = (BR['jangtong'][0]+5.9-93, BR['jangtong'][0]+5.9+93); SCREEN = (456., 468.)      # 반차도 벽화 186m(장통교를 가운데로), 삼각동 벽천
FLAG = (192., 238.)      # 광통교 둘레의 판석 바닥
FALL = dict(s=3.2, t=(-5.7, 7.5), ledge=-.95, lip=-.12)      # 폭포: 면의 자리, 너비, 위 단의 높이
ramp_z = lambda s: at(PATH, RAMP[1])*np.clip((np.asarray(s, float)-RAMP[0])/(RAMP[1]-RAMP[0]), 0, 1)      # 비탈길의 높이
deck = lambda s, t: .38*(1-np.clip(np.asarray(t, float)/11.8, -1, 1)**2)*(s > 40)*(s < 74)+.30*(1-np.clip(np.asarray(t, float)/13.6, -1, 1)**2)*(s > 200)*(s < 224)      # 모전교와 광통교만 가운데가 조금 솟는다
def gaps(side):
    """난간이 끊기는 곳: 다리, 계단 어귀, 비탈길 어귀"""
    G = [(a, b) for k, (a, b) in {**BR, **FAR}.items() if k != 'foot']
    for o, s0, d in STAIRS:
        if o == side: G.append((s0, s0+1.6) if d > 0 else (s0-1.6, s0))
    if side < 0: G.append((846.4, 848.4))
    return sorted((float(a), float(b)) for a, b in G)
def export():
    r = lambda a, k=100: [int(round(v*k)) for v in a]; D = dict(n=L+1, c=r(C.ravel()), nr=r(NRM.ravel(), 10000), hn=r(HN), hs=r(HS), fn=r(FN), fs=r(FS), tn=r(TN), ts=r(TS), en=r(EN), es=r(ES), path=r(PATH, 1000), water=r(WATER, 1000), step=r(STEP, 1), fine=FINE, br={k: list(map(float, v)) for k, v in BR.items()}, far={k: list(map(float, v)) for k, v in FAR.items()},
        riffle=RIFFLE, rows=ROWS, stones=[[round(float(v), 3) for v in q] for q in STONES], stairs=STAIRS, ramp=RAMP, mural=[round(float(v), 2) for v in MURAL], screen=SCREEN, flag=FLAG, fall=FALL, step3=[NSTEP, RISE, TREAD], gapn=gaps(1), gaps=gaps(-1))
    open(HERE+'/web/src/stream.json', 'w').write(json.dumps(D, separators=(',', ':')))
if __name__ == '__main__':
    export(); print('L', L, {k: tuple(round(v, 1) for v in b) for k, b in {**BR, **FAR}.items()}); print('stairs', STAIRS, 'mural', MURAL)
    for s in (0, 5, 30, 57, 100, 150, 212, 260, 330, 366, 434, 520, 632, 760, 818, 870, 902, 950, 1200): print(s, C[s].round(1), 'H', HN[s].round(2), HS[s].round(2), 'F', FN[s].round(2), FS[s].round(2), 'E', EN[s].round(2), ES[s].round(2), 'T', TN[s].round(2), TS[s].round(2), 'P', PATH[s].round(2), 'W', WATER[s].round(2))
