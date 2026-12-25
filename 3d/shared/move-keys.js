// 키보드로 카메라를 옮긴다. 랜드마크와 자연 모델의 웹페이지가 함께 쓴다.
//   W A S D, 방향키: 앞뒤와 좌우   Q / E: 아래 / 위   Shift: 세 배 빠르게
// 키를 누르면 '자유 이동'이 되어 드래그는 제자리에서 둘러보기, 휠은 앞뒤 이동으로 바뀐다. 시점 버튼을 누르면 stop()으로 원래 조작에 돌아간다.
//   ground(x, z): 카메라가 있을 수 있는 가장 낮은 높이   box: [x0, x1, z0, z1, 천장]   walk: 땅 가까이에서의 빠르기 기준, max: 가장 빠를 때(초당)
//   reach: 자유 이동 때 바라보는 점까지의 거리 한도   can(): 지금 옮겨도 되는지   onStart(): 자동 회전 끄기 등   solid(p): 막힌 곳이면 true
//   look: [x0, x1, z0, z1] 내려다보며 나아갈 때 화면 가운데가 머무는 범위. 높은 곳에서 모형 밖의 빈 곳만 보게 되는 것을 막는다
const DIR = { KeyW: [0, 0, 1], ArrowUp: [0, 0, 1], KeyS: [0, 0, -1], ArrowDown: [0, 0, -1], KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0], KeyQ: [0, -1, 0], KeyE: [0, 1, 0] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function moveKeys({ camera, ctl, ground, box, look = box, walk, max, reach, can = () => true, onStart = () => {}, solid = () => false }) {
  const held = new Set(), vel = camera.position.clone().set(0, 0, 0), want = vel.clone(), dir = vel.clone(), p0 = vel.clone(), t0 = vel.clone(), next = vel.clone();
  let free = false, fast = false, spin = ctl.rotateSpeed;

  // OrbitControls는 드래그와 휠 처리 안에서도 update()를 부르므로, 자유 이동 때의 조작은 update()를 감싸서 바꾼다
  const update = ctl.update.bind(ctl), LIM = { minDistance: 1e-4, maxDistance: Infinity, minPolarAngle: .12, maxPolarAngle: Math.PI - .3, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity };
  ctl.update = dt => {
    if (!free) return update(dt);
    const p = camera.position, t = ctl.target, d0 = p.distanceTo(t), was = {}; p0.copy(p); t0.copy(t); for (const k in LIM) { was[k] = ctl[k]; ctl[k] = LIM[k]; }
    const r = update(dt); Object.assign(ctl, was); dir.subVectors(t, p); const d1 = dir.length(); dir.divideScalar(d1);
    p.copy(p0).add(t.sub(t0)).addScaledVector(dir, d0 - d1); settle(p0, 1); t.copy(p).addScaledVector(dir, d0); return r;
  };
  // 땅속, 막힌 곳, 모형 바깥으로 나가지 않게 한다
  function settle(from, k) {
    const p = camera.position; p.x = clamp(p.x, Math.min(box[0], from.x), Math.max(box[1], from.x)); p.z = clamp(p.z, Math.min(box[2], from.z), Math.max(box[3], from.z)); p.y = Math.min(p.y, Math.max(box[4], from.y));
    const g = ground(p.x, p.z); if (p.y < g) p.y = from.y >= g ? g : Math.max(p.y, from.y + (g - from.y) * k);
    if (solid(p) && !solid(from)) { next.copy(p); p.set(next.x, next.y, from.z); if (solid(p)) p.set(from.x, next.y, next.z); if (solid(p)) p.set(from.x, next.y, from.z); if (solid(p)) p.copy(from); }
  }
  // back: 카메라 뒤쪽 방향의 그 축 성분, up: 높이 성분(내려다볼수록 크다)
  function inside(p, a, back, up, lo, hi) { if (up < .15) return; const hit = -back / up, c = p[a] + hit * p.y, o = p0[a] + hit * p0.y; if (c > hi && c > o || c < lo && c < o) p[a] = p0[a]; }
  function start() {
    if (free) return; free = true; vel.set(0, 0, 0); spin = ctl.rotateSpeed; ctl.rotateSpeed = -.35; onStart(); document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', false));
    const p = camera.position, t = ctl.target; dir.subVectors(t, p); const d = dir.length(); t.copy(p).addScaledVector(dir.divideScalar(d), Math.min(d, reach));
  }
  function stop() { if (!free) return; free = false; ctl.rotateSpeed = spin; }
  function move(dt) {
    if (!free) return; want.set(0, 0, 0); for (const k of held) { const d = DIR[k]; want.x += d[0]; want.y += d[1]; want.z += d[2]; }
    const p = camera.position, high = Math.max(0, p.y - ground(p.x, p.z)); if (want.lengthSq()) want.normalize().multiplyScalar(clamp(high * 1.2 + walk * 2, walk, max) * (fast ? 3 : 1)); vel.lerp(want, 1 - Math.exp(-dt * 9)); if (vel.lengthSq() < walk * walk * 1e-5) return;
    p0.copy(p); const e = camera.matrix.elements, l = Math.hypot(e[0], e[2]), rx = e[0] / l, rz = e[2] / l;       // 화면 오른쪽(수평), 앞은 그와 직각
    p.x += (rx * vel.x + rz * vel.z) * dt; p.z += (rz * vel.x - rx * vel.z) * dt; p.y += vel.y * .7 * dt; inside(p, 'x', e[8], e[9], look[0], look[1]); inside(p, 'z', e[10], e[9], look[2], look[3]); settle(p0, 1 - Math.exp(-dt * 12)); ctl.target.add(p).sub(p0);
  }

  addEventListener('keydown', e => {
    if (e.key === 'Meta' || e.metaKey || e.ctrlKey || e.altKey) return held.clear(); fast = e.shiftKey; if (!DIR[e.code]) return;
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return;      // 시각 막대와 목록의 방향키는 그대로 둔다
    e.preventDefault(); if (!can()) return; held.add(e.code); start();
  });
  addEventListener('keyup', e => { fast = e.shiftKey; held.delete(e.code); }); addEventListener('blur', () => { held.clear(); fast = false; });

  const css = document.createElement('style'), tip = document.createElement('div'); tip.id = 'keys'; tip.textContent = 'W A S D 이동 · Q E 높이 · Shift 빠르게';
  css.textContent = '#keys{margin-top:8px;font-size:12px;color:var(--ink);text-shadow:0 0 4px #000b,0 1px 10px #000a}@media(max-width:640px),(hover:none){#keys{display:none}}'; document.head.append(css); document.getElementById('clock').append(tip);
  if (import.meta.env.VITE_TEST) window.__keys = { camera, ctl, ground, solid, get free() { return free; } };
  return { move, stop, get free() { return free; } };
}
