// 키보드와 포인터. 조이스틱과 단추는 panel.js가 만들고, 둘을 모은 것이 C.I { x, y, up, down, run, tap }이다
import { toggleEyes } from './camera.js';
import { clamp } from './maths.js';
import { hint, fold } from './panel.js';

// ── 조작. 켰을 때만 페이지의 키보다 먼저 받는다
export function listen(C) {
  const M = {
    KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'up', KeyE: 'up',
    KeyQ: 'down', KeyC: 'down', KeyV: 'eye', KeyH: 'help', Escape: 'esc',
  };
  // a: 바라볼 방위. x = sin, z = cos (weather.js의 turn)
  addEventListener('gaze', ({ detail: a }) => {
    if (C.on) C.cam.gaze = { yaw: Math.atan2(-Math.cos(a), Math.sin(a)), t: 9 };
  });
  addEventListener(
    'keydown',
    e => {
      if (!C.on || e.metaKey || e.ctrlKey || e.altKey) return;
      C.run = e.shiftKey;
      const k = M[e.code];
      if (!k) return;
      const t = e.target.tagName;
      if (k === 'esc' && e.target.closest?.('#styles.open')) return;
      if (t === 'SELECT' || (t === 'INPUT' && e.code.startsWith('Arrow'))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (k === 'esc') return C.stop();
      if (k === 'eye') {
        if (!e.repeat) toggleEyes(C);
        return;
      }
      if (k === 'help') {
        if (!e.repeat) hint(C, !C.tipOn, 10);
        return;
      }
      if (k === 'up' && !e.repeat) C.tap = true;
      C.held.add(k);
    },
    true,
  );
  addEventListener(
    'keyup',
    e => {
      C.run = e.shiftKey;
      const k = M[e.code];
      if (!k) return;
      C.held.delete(k);
      if (C.on && e.code === 'Space') {
        e.preventDefault();
      }
    },
    true,
  );
  addEventListener('blur', () => {
    C.held.clear();
    C.run = false;
  });
  const c = C.renderer.domElement, cam = C.cam, P = new Map();
  let gap = 0;
  c.addEventListener('pointerdown', e => {
    if (C.on) {
      P.set(e.pointerId, [e.clientX, e.clientY]);
      gap = 0;
      if (e.pointerType === 'touch') fold(C);
    }
  });
  addEventListener('pointerup', e => P.delete(e.pointerId));
  addEventListener('pointercancel', e => P.delete(e.pointerId));
  addEventListener('pointermove', e => {
    const p = P.get(e.pointerId);
    if (!p || !C.on) return;
    const x = e.clientX - p[0], y = e.clientY - p[1];
    p[0] = e.clientX;
    p[1] = e.clientY;
    if (P.size > 1) {
      const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) cam.zoom = clamp((cam.zoom * gap) / d, .55, 2.6);
      gap = d;
      return;
    }
    cam.oy -= x * .0052 * (C.eyes ? -.7 : 1);
    cam.op = clamp(cam.op + y * .0038 * (C.eyes ? -.7 : 1), -1.0, 1.25);
    cam.idle = 0;
    cam.drag = true;
  });
  addEventListener('pointerup', () => {
    if (!P.size) cam.drag = false;
  });
  c.addEventListener(
    'wheel',
    e => {
      if (!C.on) return;
      e.preventDefault();
      cam.zoom = clamp(cam.zoom * Math.exp(e.deltaY * .0012), .55, 2.6);
    },
    { passive: false },
  );
}

export function read(C) {
  const I = C.I, h = C.held, k = (a, b) => (h.has(a) ? 1 : 0) - (h.has(b) ? 1 : 0), s = C.st, l = Math.hypot(s.x, s.y);
  I.x = clamp(k('d', 'a') + (Math.abs(s.x) > .12 ? s.x : 0), -1, 1);
  I.y = clamp(k('w', 's') + (Math.abs(s.y) > .12 ? s.y : 0), -1, 1);
  I.up = h.has('up') || !!C.pad.up;
  I.down = h.has('down') || !!C.pad.down;
  I.run = !!C.run || (l > .93 && s.y > .5);
  I.tap = !!C.tap;
  C.tap = false;
  return I;
}
