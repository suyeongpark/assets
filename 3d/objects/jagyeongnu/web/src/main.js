import * as THREE from 'three';
import nrRaw from './dragon.webp?b64';
import hRaw from './dragon_h.webp?b64';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide, polarAbove, bytes } from '../../../../shared/stage.js';
import { $, q, btn, mark, markView, toggle, showPlay, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { say, t } from '../../../../shared/locale.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import * as K from './mech.js';
import { LOD } from './geo.js';
import { build, STREAM, RELIEF } from './build.js';
import { mat, U, CUT, streamMat } from './mats.js';
import { makeRoom, ROOM } from './room.js';
import { sound } from './sound.js';
import INFO, { ALIAS } from './info.js';

const { POT, BOX, CH, SEAT, WH, COL, HOUR, DAY, RUN0 } = K, V3 = (x, y, z) => new THREE.Vector3(x, y, z), { PI, sin, cos, abs, min, max, floor } = Math;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .02, 40); scene.background = new THREE.Color(0x0a0807); renderer.setClearColor(0x0a0807); renderer.shadowMap.type = THREE.PCFShadowMap;

// ── 용의 그림을 읽어 높이와 법선으로 쓴다
const compact = () => innerWidth <= 640, phone = () => min(innerWidth, innerHeight) <= 640;
async function pixels(raw, w, h) { const b = await createImageBitmap(new Blob([bytes(raw)], { type: 'image/webp' })), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }
const HW = 512, HH = 1024, hp = await pixels(hRaw, HW, HH), hAt = (u, v) => { const x = ((u % 1 + 1) % 1) * HW, y = K.clamp((1 - v) * HH - .5, 0, HH - 1.001), i = floor(x), j = floor(y), f = x - i, k = y - j, P = (a, b) => hp[(b * HW + a % HW) * 4]; return RELIEF.lo + (RELIEF.hi - RELIEF.lo) * ((P(i, j) * (1 - f) + P(i + 1, j) * f) * (1 - k) + (P(i, j + 1) * (1 - f) + P(i + 1, j + 1) * f) * k) / 255; };
{ const tex = (d, w, h, F) => { const t = new THREE.DataTexture(d, w, h, F); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }, r = new Uint8Array(HW * HH); for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) r[(HH - 1 - j) * HW + i] = hp[(j * HW + i) * 4]; U.uH.value = tex(r, HW, HH, THREE.RedFormat);
  const w = phone() ? 1024 : 2048, h = w * 2, d = await pixels(nrRaw, w * 2, h), o = new Uint8Array(w * h * 2); for (let j = 0; j < h; j++) { let a = (h - 1 - j) * w * 2, b = j * w * 8; for (let i = 0; i < w; i++) { o[a++] = d[b + i * 4]; o[a++] = d[b + (i + w) * 4]; } } U.uNr.value = tex(o, w, h, THREE.RGFormat); }
await new Promise(r => setTimeout(r, 0));
LOD.q = phone() ? .66 : 1; const M = build(mat, phone() ? { nu: 160, nv: 320, at: hAt } : { nu: 200, nv: 400, at: hAt }), A = M.A, room = makeRoom(renderer); scene.add(room.group, M.root);
for (const o of [A.surf, A.water].flat()) o.renderOrder = 2; A.body.forEach(o => { o.renderOrder = 1; }); M.root.traverse(o => { if (o.isMesh && (/^(latch|hole)/.test(o.name) || /^(seat_paint|panel_paintP)$/.test(o.name) || o.material.name === 'ballS')) o.castShadow = false; }); room.group.traverse(o => { if (o.isMesh && !o.material.transparent) o.renderOrder = .5; }); A.gods.forEach(g => g.traverse(o => { o.renderOrder = -1; })); const byName = s => { const L = []; M.root.traverse(o => { if (o.isMesh && s(o)) L.push(o); }); return L; }, panels = byName(o => /P$/.test(o.material.name)), sides = byName(o => o.material.name === 'woodC');

// 물줄기
const streams = STREAM.map(s => { const m = streamMat(), n = 28, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(n)].map((_, i) => { const u = i / (n - 1); return V3(K.mix(s.from[0], s.to[0], u ** .5), K.mix(s.from[1], s.to[1], u), K.mix(s.from[2], s.to[2], u ** .5)); })), 60, s.r, 9), p = g.attributes.position, c = V3(); for (let i = 0; i <= 60; i++) { g.parameters.path.getPointAt(i / 60, c); const k = K.mix(1.15, .72, Math.sqrt(i / 60)); for (let j = 0; j <= 9; j++) { const a = i * 10 + j; p.setXYZ(a, c.x + (p.getX(a) - c.x) * k, p.getY(a), c.z + (p.getZ(a) - c.z) * k); } } m.onBeforeCompile = (f => sh => { f(sh); m.userData.u = sh.uniforms.uEnd; sh.uniforms.uEnd.value = m.userData.end ?? -9; })(m.onBeforeCompile); const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.userData = { ...s, part: 'water' }; scene.add(o); return o; });
// 자른 면. 벌어진 정도에 맞춰 돈다
const caps = [0, 1].map(p => { const g = new THREE.Group(), r0 = POT.r - POT.t, r1 = POT.r - .001, ht = CUT.y1 - CUT.y0; g.position.set(POT.x[p], POT.y0, POT.z); const S = mat('section'); S.side = THREE.DoubleSide; g.userData.e = [-1, 1].map(e => { const o = new THREE.Mesh(new THREE.PlaneGeometry(r1 - r0, ht).translate((r0 + r1) / 2, CUT.y0 + ht / 2, 0).rotateY(-PI / 2), S), h = new THREE.Group(); h.add(o); g.add(h); return h; }); for (const y of [CUT.y0, CUT.y1]) g.add(new THREE.Mesh(new THREE.RingGeometry(r0, r1, 30, 1, PI / 2 - CUT.mid - CUT.half, CUT.half * 2).rotateX(PI / 2).translate(0, y, 0), S)); g.visible = false; scene.add(g); return g; });

const { comp, bloom } = makeComposer(renderer, scene, camera, .16, .5, .95); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera });
const ctl = orbit(camera, renderer, { minDistance: .16, maxDistance: 14 }), T = ctl.target; const sync = () => document.body.classList.toggle('compact', compact()); sync(); addEventListener('resize', sync);
const { px, size } = fitWindow({ renderer, comp, camera, fov: p => p ? 50 : 38, lift: .42, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') });

// ── 시각. now: 첫날 0시부터의 초
let qi = +(q.get('q') ?? 3) % 12 | 0, now = (() => { let h = +(q.get('t') ?? 11.996); if (h < 8.75) h += 24; return h * HOUR; })(), S = K.state(now, qi), playing = q.get('play') !== '0', dirty = true, idleDirty = 0;
const SPEED = { '천천히': [900, .3], '보통': [900, 1], '실제 속도': [1, 1] }; let speed = q.get('speed') || '보통'; if (!SPEED[speed]) speed = '보통'; const LEAD = 1.4, TAIL = 1.4;
const win = t => { for (const e of S.plan.order) { const a = S.run * DAY + e.t; if (t >= a - LEAD && t < a + e.end + TAIL) return e; } return null; };
function advance(dt) {
  const [idle, chain] = SPEED[speed]; const cur = win(now); if (cur) { now += dt * chain; return; } let nx = Infinity; for (const e of S.plan.order) { const a = S.run * DAY + e.t - LEAD; if (a > now) nx = min(nx, a); } if (nx === Infinity) nx = now + DAY; now = min(nx + 1e-4, now + dt * idle);
}
const chime = (a, b) => { for (const e of S.plan.E) { const t = S.run * DAY + e.t; if (t > b || t + e.end < a) continue; for (const [k, s] of e.strikes) if (t + s > a && t + s <= b) sound.hit(k); for (const s of [e.t1, e.small.marks.funnel[0], e.t2 + (e.big.marks.lane?.[0] || 0), ...(e.big.marks.lotus || []).map(v => v + e.t2)]) if (t + s > a && t + s <= b) sound.hit('tick'); } };
// 지금 일어나는 일을 알리는 글. [이름, 값들]. 할 말이 없으면 null
function caption(s) {
  const e = s.busy; if (!e) return s.t > s.plan.end && s.t < s.plan.end + 9 ? ['cap.dawn'] : null;
  const u = s.t - e.t, m = e.small.marks, si = e.kind === 'si', name = si ? t('clock.si', { si: 'si.' + K.SI[e.sig] }) : t('clock.ge', { gyeong: 'gyeong.' + K.GYEONG[e.n], jeom: 'jeom.' + (e.m + 1) });
  if (u < 0) return ['cap.touch', { name }]; if (u < m.funnel[0]) return ['cap.drop', { name }]; if (u < m.tube[0]) return ['cap.toTube']; if (u < e.t1) return e.i ? [e.i > 1 ? 'cap.pass' : 'cap.passOne', { n: e.i, nth: e.i < 12 ? 'ord.' + e.i : t('ord.more', { n: e.i + 1 }) }] : ['cap.first'];
  const b = u - e.t2, B = e.big.marks; if (b < B.lane[0]) return ['cap.free']; if (u < e.hits[0]) return ['cap.roll'];
  if (si) return u < e.land ? ['cap.bell'] : ['cap.rise', { name }];
  const n = e.hits.filter(h => u >= h).length; if (!e.m) return u < e.gong[0] ? ['cap.drum', { n }] : ['cap.drumGong', { n }];
  return e.m === 4 && b >= B.pull[0] ? ['cap.bars', { n }] : ['cap.gong', { n }];
}
let labels = ''; const hourOf = t => (t / HOUR) % 24, clockText = h => { const m = floor(h * 60 + 1e-6), H = floor(m / 60) % 24, mm = String(m % 60).padStart(2, '0'); return t(H < 12 ? 'clock.am' : 'clock.pm', { time: `${H % 12 || 12}:${mm}` }); };
function face(s) { const n = K.names(s.t, s.plan), key = [n.si, n.half, n.ke, n.gyeong, n.jeom, floor(s.t / 60)].join(); if (key !== labels) { labels = key; const b = $('#clock b'); b.textContent = t('clock.si', { si: 'si.' + n.si }); const sm = document.createElement('small'); sm.textContent = clockText(hourOf(s.t)); b.append(sm); $('#clock span').textContent = t('clock.sub', { han: n.han, si: 'si.' + n.si, half: n.half, ke: n.ke }); $('#ge').textContent = n.gyeong ? t('clock.night', { gyeong: n.gyeong, jeom: n.jeom }) : ''; document.querySelectorAll('#track .marks i').forEach(i => i.classList.toggle('on', i.dataset.s === n.si)); } if (document.activeElement !== $('#hour') || playing) $('#hour').value = s.t / HOUR; const c = caption(s), w = $('#now'); if (c) say(w, ...c); w.classList.toggle('on', !!c && (box.hidden || !compact())); }
addEventListener('lang', () => { labels = ''; face(S); });
function strip() { const N = S.plan.N, f = h => ((h - 8.75) / 24 * 100).toFixed(2) + '%', g = [...Array(5)].map((_, i) => `${i % 2 ? '#1c2b4e' : '#263a66'} ${f(K.mix(N.n0, N.n1, i / 5))} ${f(K.mix(N.n0, N.n1, (i + 1) / 5))}`); $('#hour').style.background = `linear-gradient(90deg,#d9c48a 0,#e9d9a8 14%,#d9b070 ${f(N.set - .8)},#a5563c ${f(N.set)},${g.join(',')},#a5563c ${f(N.rise)},#d9b070 ${f(N.rise + .8)},#d9c48a)`; }

// ── 보기: 상자 열기, 항아리 자르기
let open = q.get('open') !== '0' ? 1 : 0, cut = q.get('cut') === '1' ? 1 : 0, oV = open, cV = [0, 0], tOpen, tCut; const setOpen = v => { open = v; tOpen?.setAttribute('aria-pressed', !!v); }, setCut = v => { cut = v; tCut?.setAttribute('aria-pressed', !!v); };
function reveal(dt) {
  const go = (v, g) => v + K.clamp(g - v, -dt / .8, dt / .8), o = go(oV, open), c = cV.map((v, i) => go(v, cut && i === S.pot ? 1 : 0)); const ch = o !== oV || c.some((v, i) => v !== cV[i]) || U.uOpen.value !== oV; oV = o; cV = c; if (!ch) return; U.uOpen.value = oV; panels.forEach(m => { m.visible = oV < 1; m.castShadow = oV < .5; }); U.uSide.value = max(...cV); sides.forEach(m => { m.visible = U.uSide.value < 1; m.castShadow = U.uSide.value < .5; });
  U.uCut.value.set(...cV); caps.forEach((g, i) => { g.visible = cV[i] > 0; g.userData.e.forEach((h, j) => { h.rotation.y = CUT.mid + (j ? 1 : -1) * cV[i] * CUT.half; }); g.children.forEach((o, k) => { if (k > 1) o.visible = cV[i] === 1; }); }); lightAt = -9; dirty = true;
}
let lightAt = -9; function light(s) { const N = s.plan.N, h = s.t / HOUR, d = K.clamp(1 - K.ss(N.set - 1.1, N.set + .7, h) + K.ss(N.rise - .7, N.rise + 1.1, h)); if (abs(d - lightAt) < .004) return; lightAt = d; const o = room.light(d, oV); scene.environment = o.env; scene.environmentIntensity = o.ei; renderer.toneMappingExposure = o.exp; bloom.strength = K.mix(.30, .10, d); dirty = true; }

// ── 시점. w, h: 화면에 담을 크기(m)
const fit = (w, h) => { const t = Math.tan(camera.fov * PI / 360); return max(h / 2 / t / (1 - min(.36, $('#panel').offsetHeight / innerHeight * .95)), w / 2 / t / camera.aspect); }, look = (t, dir, w, h, tw = w) => { const p = V3(...t), d = V3(...dir).normalize(); return [p.clone().addScaledVector(d, fit(compact() ? tw : w, h)), p]; };
const px0 = () => POT.x[S.pot], VIEWS = {
  전체: { sway: .42, at: () => compact() ? look([.50, 2.30, -.9], [-.32, .20, 1], 5.2, 4.9, 6.1) : look([.42, 2.36, -.7], [-.10, .13, 1], 7.6, 5.25) },
  물항아리: { sway: .40, at: () => look([-1.56, 3.42, -1.2], [-.20, .20, 1], 2.6, 2.05, 1.9) },
  용: { pot: 0, sway: .42, at: () => look([px0() + .02, 1.66, POT.z], [.10, .06, 1], 1.25, 1.02, .75) },
  살대: { pot: 1, sway: .22, at: () => look([px0(), K.clamp(S.water[S.pot], .7, 2.0) + .10, POT.z + .05], [.12, .20, 1], 1.1, .95, .7) },
  걸쇠: { pot: 1, sway: .30, at: () => { const e = S.busy || S.next, y = S.bar + (e ? (e.t - S.t) * K.ROD.rate : 0); return look([px0(), y + .012, BOX.plate + .005], [-.46, .20, 1], .21, .145, .17); } },
  '구슬 길': { sway: .28, at: () => look([.27, 2.06, -.68], [.10, .62, 1], 2.0, .95, 1.25) },
  숟가락: { sway: .30, at: () => { const e = S.next && S.next.kind !== 'si' ? S.next : null, x = e ? K.holeX('gj', e.i) : .10; return look([x, K.yf(x) + .085, -.55], [.35, .42, 1], .42, .27, .28); } },
  '세 신': { sway: .34, at: () => look([2.42, 2.40, -.55], [-.06, .12, 1], 2.75, 1.25, 1.75) },
  시패: { sway: .30, at: () => look([WH.x, 1.44, -.18], [.10, .10, 1], 1.0, .66, .62) },
  가로나무: { box: 1, sway: .055, at: () => look([WH.x, .54, -.80], [-1, .17, .10], 1.72, 1.02, 1.1) },
  '경점 기둥': { box: 1, sway: .30, at: () => look([2.92, 1.14, -.62], [.06, .10, 1], 1.9, 1.42, 1.15) },
};
let fly = null, name = '전체', sway = 0, az0 = 0, auto = q.get('spin') !== '0', dir = 1, idle = 0, follow = false, fEv = null, keys = null; const fP = V3(), fT = V3();
function flyTo([p, t], s, inst) { keys?.stop(); sway = s; fly = flight(camera, T, p, t, inst); if (inst) { camera.position.copy(p); T.copy(t); } az0 = Math.atan2(p.x - t.x, p.z - t.z); }
function view(n, inst) { const v = VIEWS[n]; setFollow(false); name = n; if (v.box) setOpen(1); if (v.pot !== undefined) setCut(v.pot); markView(n); flyTo(v.at(), v.sway, inst); }
// ── 구슬 따라가기. 지금 구르는 구슬이나 다음 구슬을 카메라가 좇는다
let tFollow; function setFollow(v) { if (follow === v) return; follow = v; tFollow?.setAttribute('aria-pressed', v); fEv = null; if (v) { keys?.stop(); setOpen(1); setCut(1); markView(''); fly = null; } }
function chase(dt) {
  const e = S.busy || (fEv && S.t - fEv.t < fEv.end + 1.2 && S.t > fEv.t ? fEv : S.next) || S.plan.order[0]; const first = !fEv; fEv = e; const u = S.t - e.t, small = u < e.t2, p = small ? S.small[e.id] : S.big[e.id]; let o, t = [...p], k = compact() ? 1.35 : 1;
  if (small) { const y = p[1]; o = p[0] < -.95 && y > 2.43 ? [-.24, .09, .50] : p[0] < -.6 ? [.03, .50, .66] : [.11, .44, .44]; if (u < -.1) o = [-.16, .05, .26]; } else if (p[0] < 1.12) o = [.10 - .38 * K.ss(-.2, .9, p[0]), .42 - .16 * K.ss(.5, 1.1, p[0]), .78 + .22 * K.ss(0, .8, p[0])];
  else if (e.kind === 'si') { if (u < e.hits[0] - .1) o = [-.30, -.04, 1.0]; else if (u < e.hits[0] + .45) { t = [1.48, 2.10, -.55]; o = [-.10, .12, 2.15]; } else if (u < e.land + .02) { t = [WH.x - .05, .86, -.85]; o = [-1.42, .32, .16]; } else { t = [WH.x, 1.12 + .20 * K.ss(0, .6, u - e.land), -.35]; o = [-.55, .20, 1.42]; } }
  else { const c = e.kind === 'gy' ? COL.L : COL.R; t = [K.mix(p[0], c, .6), p[1] + .05, p[2]]; o = p[1] > 1.72 ? [-.05, -.16, 1.05] : [.10, .16, 1.12]; }
  const a = 1 - Math.exp(-dt * (first ? 60 : u < 0 ? 2.6 : small && p[1] > 2.43 ? 9 : 5)); fT.set(...t); if (first) { T.copy(fT); } else T.lerp(fT, a); fP.set(t[0] + o[0] * k, t[1] + o[1] * k, t[2] + o[2] * k); camera.position.lerp(fP, 1 - Math.exp(-dt * (first ? 60 : 2.8))); camera.lookAt(T);
}

// 좇는 구슬은 통 속에 있어도 보이게 가는 고리로 두른다
const ring = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.strokeStyle = '#fff3cf'; k.lineWidth = 5; k.shadowColor = '#000'; k.shadowBlur = 7; k.beginPath(); k.arc(64, 64, 50, 0, 7); k.stroke(); const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, opacity: .85, toneMapped: false })); o.renderOrder = 99; o.visible = false; scene.add(o); return o; })();
function circle() { const e = follow && S.busy, u = e ? S.t - e.t : 0; ring.visible = !!e && u > -.2 && u < e.end; if (!ring.visible) return; const small = u < e.t2; ring.position.set(...(small ? S.small : S.big)[e.id]); ring.scale.setScalar(small ? .040 : .105); }

// ── 누르면 해설
new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게
const box = $('#card'), pin = $('#pin'), pinAt = V3(); function tell(part) { part = ALIAS[part] || part; if (!(part in INFO)) return hush(); box.replaceChildren(); const h = document.createElement('h2'), s = document.createElement('span'), b = document.createElement('button'); say(s, 'info.' + part); say(b, 'ui.close'); b.onclick = hush; h.append(s, b); box.append(h); for (const k of ['infoText.', INFO[part] && 'infoNote.']) if (k) { const p = document.createElement('p'); say(p, k + part); if (k === 'infoNote.') p.className = 'n'; box.append(p); } box.hidden = false; }
function hush() { box.hidden = true; pin.style.display = 'none'; }
const rc = new THREE.Raycaster(), nd = new THREE.Vector2(); function pick(x, y) { nd.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); rc.setFromCamera(nd, camera); const L = []; scene.traverse(o => { if (o.isMesh && o.userData.part && o.visible) L.push(o); }); for (const h of rc.intersectObjects(L, false)) { const o = h.object; if (o.userData.part === 'room') return null; const n = o.material.name, m = n.match(/^(dragon|inner)(\d)$/); if (m && cV[m[2]] > .5) { const l = o.worldToLocal(h.point.clone()); if (l.y > CUT.y0 && l.y < CUT.y1 && abs(Math.atan2(l.x, l.z) - CUT.mid) < CUT.half) continue; } if (n === 'waterIn' || o.userData.deep) continue; return { part: o.userData.part, at: h.point }; } return null; }
let down = null; const cv = renderer.domElement; cv.addEventListener('pointerdown', e => { idle = 0; down = e.isPrimary ? [e.clientX, e.clientY, performance.now()] : null; if (follow) setFollow(false), sway = 0, az0 = 0; }, true); cv.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && performance.now() - down[2] < 500) { const h = pick(e.clientX, e.clientY); if (h && (ALIAS[h.part] || h.part) in INFO) { tell(h.part); pinAt.copy(h.at); pin.style.display = 'block'; } else hush(); } down = null; }); cv.addEventListener('pointercancel', () => { down = null; }); cv.addEventListener('wheel', () => { idle = 0; if (follow) setFollow(false), sway = 0; }, { passive: true, capture: true });

// ── 조작판
const setPlay = v => { playing = v; showPlay(v); }; $('#play').onclick = () => setPlay(!playing);
const jump = t => { now = t; S = K.state(now, qi); dirty = true; };
$('#hour').oninput = e => { setPlay(false); jump(S.run * DAY + +e.target.value * HOUR); };
$('#next').onclick = () => { const t = S.t + LEAD + .05, e = S.plan.order.find(e => e.t > t); jump(e ? S.run * DAY + e.t - LEAD : (S.run + 1) * DAY + 9 * HOUR - LEAD); setPlay(true); };
$('#prev').onclick = () => { const L = S.plan.order.filter(e => e.t < S.t - .5), e = L[L.length - 1]; if (e) jump(S.run * DAY + e.t - LEAD); else jump(S.run * DAY + RUN0 + 1); setPlay(true); };
for (const n in VIEWS) btn('#views', 'view.' + n, () => view(n)).dataset.v = n; tFollow = toggle('#views', 'show.follow', false, () => { setFollow(!follow); if (follow) setPlay(true); return follow; }); toggle('#views', 'ui.spin', auto, () => (auto = !auto));
tOpen = toggle('#see', 'show.open', !!open, () => { setOpen(open ? 0 : 1); return !!open; }); tCut = toggle('#see', 'show.cut', !!cut, () => { setCut(cut ? 0 : 1); return !!cut; }); toggle('#see', 'word.소리', false, () => sound.toggle());
for (const n in SPEED) btn('#speed', 'speed.' + n, () => { speed = n; mark('#speed button', b => b.dataset.s === n); }, '', n === '실제 속도' ? 'speed.realTip' : 'speed.fastTip').dataset.s = n; mark('#speed button', b => b.dataset.s === speed);
{ const s = $('#qi'); K.QI.forEach((n, i) => { const o = document.createElement('option'); o.value = i; say(o, 'qi.' + n); s.append(o); }); s.value = qi; say(s, 'qi.tip', undefined, 'title'); s.onchange = () => { qi = +s.value; S = K.state(now, qi); labels = ''; strip(); dirty = true; }; const m = $('#track .marks'); for (let i = 0; i < 12; i++) { const e = document.createElement('i'); e.dataset.s = K.SI[(5 + i) % 12]; say(e, 'si.' + e.dataset.s); e.style.left = ((9 + i * 2 + (i === 11 ? .8 : 1) - 8.75) / 24 * 100) + '%'; m.append(e); } }
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });
const solid = p => { const x = p.x, y = p.y, z = p.z, r = .07; if (POT.x.some(c => Math.hypot(x - c, z - POT.z) < POT.r + r && y < POT.rim + .02)) return true; if (y < 4.8 && y > 2.3 && POT.x.some(c => abs(x - c) < .10 + r && abs(z - BOX.z) < .06 + r)) return true; if (x > -2.75 && x < -.38 && z < -1.0 && y < 4.5) return true; if (x > CH.x0 - .1 && x < CH.x1 && z > -1.02 && z < -.38 && y > 1.7 && y < 2.17) return true; if (x > 1.0 && x < 3.9 && z > SEAT.z0 - .1 && z < SEAT.z1 + (oV > .5 ? -.25 : .12) && y < 2.72) return true; return Math.hypot(x + 3.25, z - 1.42) < .2 && y < 1.6 || Math.hypot(x - 4.25, z - 1.42) < .2 && y < 1.6; };
keys = moveKeys({ camera, ctl, ground: () => .12, box: [ROOM.x0 + .4, ROOM.x1 - .4, ROOM.z0 + .25, 10.8, 5.4], look: [-6, 6, -4, 7], walk: .5, max: 2.2, reach: 1.6, can: () => !fly, onStart: () => { setFollow(false); sway = 0; }, solid });

// ── 시작
strip(); setPlay(playing); size(); if (q.get('v') && VIEWS[q.get('v')]) view(q.get('v'), true); else view('전체', true); if (q.get('cut')) setCut(+q.get('cut')); if (q.get('open')) setOpen(+q.get('open')); oV = open; U.uOpen.value = -1; cV = [0, 1].map(i => cut && i === S.pot ? 1 : 0); reveal(0); M.update(S, qi); light(S); if (q.get('follow')) { setFollow(true); chase(1); }
room.front.visible = camera.position.z < ROOM.z1; await warm(renderer, scene, camera, comp);
let t0 = performance.now(), time = 0, shadowT = 0, runWas = S.run, lastS = -1; const lim = new THREE.Spherical(), off = V3(), lastBig = V3();
function frame(ms) {
  requestAnimationFrame(frame); const dt = min(.05, (ms - t0) / 1000); t0 = ms; time += dt; U.uT.value = time; px.tick(dt); idle += dt;
  const was = now; if (playing && !fly) advance(dt); if (now !== lastS || dirty) { S = K.state(now, qi); if (S.run !== runWas) { runWas = S.run; strip(); if (abs(now - was) < 60) { cutTo(() => {}); if (name === '용' || name === '살대' || name === '걸쇠') view(name, true); } } if (sound.on && playing && now > was && now - was < 5) chime(was, now); M.update(S, qi); light(S); face(S); const quick = !!S.busy || S.t - S.plan.end < 12 && S.t > S.plan.end; shadowT += dt; if (dirty || shadowT > (quick ? .03 : .25)) { renderer.shadowMap.needsUpdate = true; shadowT = 0; } lastS = now; dirty = false; }
  if (sound.on) { const e = S.busy; let v = 0; if (e && playing) { const u = S.t - e.t, p = u < e.t1 ? S.small[e.id] : S.big[e.id]; v = lastBig.distanceTo(fP.set(...p)) / max(dt, .004); if (v > 4) v = 0; lastBig.copy(fP); } sound.rolling(v); }
  streams.forEach(o => { const s = o.userData; o.visible = s.pot === undefined || s.pot === S.pot; if (s.deep) { o.material.userData.end = S.water[s.pot]; if (o.material.userData.u) o.material.userData.u.value = S.water[s.pot]; } }); reveal(dt);
  if (follow) { ctl.enabled = false; chase(dt); } else if (fly) { ctl.enabled = false; glide(fly, dt, 1.6, camera, T, d => min(.35, d * .08)); if (fly.u >= 1) { fly = null; ctl.enabled = true; } camera.lookAt(T); }
  else { ctl.enabled = true; keys.move(dt); if (!keys.free) { if (auto && sway > 0 && !down && idle > 1.2) { off.subVectors(camera.position, T); lim.setFromVector3(off); let d = lim.theta - az0; if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; if (d > sway) dir = -1; if (d < -sway) dir = 1; const k = min(1, max(.12, (sway - abs(d)) / sway * 2.2)); lim.theta += dir * dt * .055 * k; camera.position.copy(T).add(off.setFromSpherical(lim)); } ctl.maxPolarAngle = min(1.9, polarAbove(camera, T, .10)); } else ctl.maxPolarAngle = PI; const p0 = off.copy(camera.position).clone(); ctl.update(dt); const c = camera.position; if (!keys.free && down && solid(c) && !solid(p0)) c.copy(p0); c.x = K.clamp(c.x, ROOM.x0 + .3, ROOM.x1 - .3); c.y = min(c.y, 5.5); c.z = max(c.z, ROOM.z0 + .2); }
  if (!box.hidden) { fP.copy(pinAt).project(camera); pin.style.transform = `translate(${(fP.x + 1) / 2 * innerWidth}px,${(1 - fP.y) / 2 * innerHeight}px)`; pin.style.display = fP.z < 1 ? 'block' : 'none'; }
  circle(); room.front.visible = camera.position.z < ROOM.z1; comp.render(dt);
}
face(S); frame(performance.now()); ready();
if (import.meta.env.VITE_TEST) window.__t = { K, camera, T, M, A, scene, renderer, room, view, setFollow, jump, setPlay, setOpen, setCut, solid, VIEWS, pick, tell, U, get S() { return S; }, get now() { return now; }, get qi() { return qi; }, get sway() { return [az0, sway]; }, get fly() { return fly; }, setAuto(v) { auto = v; }, at(h, u = 0) { jump(S.run * DAY + h * HOUR + u); }, ev(id, u) { jump(S.run * DAY + S.plan.E[id].t + u); } };
