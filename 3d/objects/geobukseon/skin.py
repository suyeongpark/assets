"""모델 파일(.glb, .usdz, .blend)에 구워 넣는 무늬. 모두 노이즈로 계산한다. 상호작용 화면은 이 그림을 쓰지 않고 셰이더로 더 잘게 그린다."""
import numpy as np
R = np.random.default_rng(5)
def noise(h, w, fy, fx):
    """이음매 없는 노이즈. fy, fx: 세로와 가로의 물결 수"""
    g = R.random((fy, fx)); y = np.arange(h)/h*fy; x = np.arange(w)/w*fx; i, j = y.astype(int), x.astype(int); u, v = y-i, x-j; u, v = u*u*(3-2*u), v*v*(3-2*v); a = lambda p, q: g[np.ix_(p % fy, q % fx)]; return (a(i, j)*(1-u)[:, None]+a(i+1, j)*u[:, None])*(1-v)+(a(i, j+1)*(1-u)[:, None]+a(i+1, j+1)*u[:, None])*v
def wood(h=512, w=1024):
    """결이 가로로 흐르는 비바람 맞은 소나무. 가로 2m, 세로 1m"""
    warp = (noise(h, w, 6, 3)-.5)*26+(noise(h, w, 18, 6)-.5)*7; y = np.arange(h)[:, None]+warp; g = R.random(4096); ln = lambda f: np.take(g, (y*f).astype(int) % 4096)*(1-(y*f) % 1)+np.take(g, ((y*f).astype(int)+1) % 4096)*((y*f) % 1)
    ring = .5+.5*np.sin(y*.30+noise(h, w, 9, 2)*9); fine = ln(1.1)*.6+ln(.45)*.4; crack = np.clip((ln(.33)-.93)*14, 0, 1)*(noise(h, w, 20, 7) > .55); big = noise(h, w, 4, 3); v = .62+.16*ring+.22*(fine-.5)+.26*(big-.5); c = np.array([.42, .315, .215])*v[..., None]; gray = np.array([.36, .335, .30])*v[..., None]; k = np.clip(noise(h, w, 7, 5)*1.6-.45, 0, 1)[..., None]; return np.clip((c*(1-k)+gray*k)*(1-.6*crack[..., None]), 0, 1)
def hexroof(h=1024, w=2048):
    """거북 무늬를 그린 덮개. 가로는 배의 길이 20.0m, 세로는 양쪽 처마에서 처마까지"""
    base = np.tile(wood(512, 1024), (2, 2, 1)); X = np.arange(w)/w*20.0; Y = (np.arange(h)/h-.5)*2*5.05; X, Y = np.meshgrid(X, Y); s = .50; a, b = X/s, Y/s; k = 3**.5
    def cell(a, b): return np.abs(a-np.round(a/k)*k), np.abs(b-np.round(b/3)*3)
    d = lambda u, v: np.maximum(u, u*.5+v*k/2)
    u, v = cell(a, b); u2, v2 = cell(a-k/2, b-1.5); r = np.minimum(d(u, v), d(u2, v2)); e = k/2-r; n = noise(h, w, 60, 120)*.6+noise(h, w, 200, 400)*.4; wear = np.clip((n-.40)*3.2, 0, 1)
    c = np.where((e < .05)[..., None], [.03, .03, .03], np.where((e < .13)[..., None], [.50, .43, .30], np.where((e < .20)[..., None], [.03, .035, .03], np.where((e > .52)[..., None], [.26, .075, .045], [.115, .185, .125])))); c = c*(.7+.6*n[..., None]); q = (wear*.62)[..., None]; return np.clip(c*(1-q)+base[:h, :w]*q, 0, 1)
def cloth(h=512, w=512):
    y, x = np.mgrid[0:h, 0:w]; t = .5+.25*np.sin(x*np.pi/2)+.25*np.sin(y*np.pi/2); st = (noise(h, w, 5, 4)-.5)*.34+(noise(h, w, 24, 20)-.5)*.16; seam = ((x % 128) < 3)*.25; return np.clip(np.array([.50, .335, .185])*(.86+.14*t+st-seam)[..., None], 0, 1)
def metal(c, rust, k):
    n = noise(256, 256, 9, 9)*.5+noise(256, 256, 34, 34)*.3+noise(256, 256, 90, 90)*.2; m = np.clip((n-k)*6, 0, 1)[..., None]; return np.clip(np.array(c)*(.8+.4*n[..., None])*(1-m)+np.array(rust)*(.6+.9*n[..., None])*m, 0, 1)
def image(name, a):
    """선형 빛깔을 sRGB로 바꿔 블렌더의 그림으로 담는다"""
    import bpy
    a = np.where(a <= .0031308, a*12.92, 1.055*np.maximum(a, 1e-6)**(1/2.4)-.055); h, w = a.shape[:2]; i = bpy.data.images.new(name, w, h); i.pixels.foreach_set(np.dstack([a, np.ones((h, w))]).astype(np.float32).ravel()); i.file_format = 'JPEG'; i.pack(); return i
