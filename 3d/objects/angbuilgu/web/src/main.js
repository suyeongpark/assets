import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, foldCard, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { say, t, named } from '../../../../shared/locale.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, skyLight, flight, glide, skipDark } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { follow } from '../../../../shared/shader.js';
import { S, setHour, phase, place, SEOUL, LONMIN, DAYS, TERMS, termDay, dateOf, today, oldTime, clock, termText } from './time.js';
import { U } from './look.js';
import { uSR } from './metal.js';
import { DIALS, STAND, readDir, sunDir, field, inGnomon, axes } from './shape.js';
import { loadTex } from './tex.js';
import { makeDial, makePocket } from './dial.js';
import { makeYard, makeSky } from './yard.js';
import { makePaths } from './paths.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), off = V3(0, 0, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), compact = () => innerWidth <= 640;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .008, 900), ctl = orbit(camera, renderer, { minDistance: .05, maxDistance: 9, rotateSpeed: .6 }), T = ctl.target;
const { comp } = makeComposer(renderer, scene, camera, .10, .5, 1.0); comp.insertPass(cleanPass(), 1); const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const style = new Style({ comp, camera });

// ── 해와 그림자. 그림자 지도는 보는 거리에 맞춰 넓이를 바꾼다(반구 안의 그림자는 지도가 아니라 metal.js의 셰이더가 광선으로 계산한다)
skipDark(); const sun = new THREE.DirectionalLight(0xffffff, 0), RANGE = [.30, .75, 3.2]; let range = 1, tick = 0; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .0006; scene.add(sun, sun.target);
const tx = await loadTex(), sky = makeSky(), yard = makeYard(scene, S, sun); scene.add(sky.sky); const envLight = skyLight(renderer, scene, sky.sky, sky.env, { size: 256 });
const dials = Object.fromEntries(Object.keys(DIALS).map(k => [k, makeDial(k, tx)])), pocket = makePocket(tx, [.243, .085]), paths = makePaths(scene), F = field(); for (const k in dials) scene.add(dials[k].g); scene.add(pocket.g);

// ── 지금의 상태
let hour = clamp(+(q.get('t') ?? 10.6), 0, 23.999), day = q.has('d') ? (TERMS.indexOf(q.get('d')) >= 0 ? termDay[TERMS.indexOf(q.get('d'))] : clamp(+q.get('d') || 0, 0, DAYS - 1)) : today(), D = dials[q.get('dial')] || dials.작은, playing = false, dull = q.has('cloud') ? 1 : 0, dullTo = dull, useLon = false, useEot = false, open = q.has('open') ? 1 : 0, openTo = open, dirty = true, tags = false;
const PLACES = [['서울', SEOUL.lat], ['제주', 33.50], ['하노이', 21.03], ['싱가포르', 1.35], ['런던', 51.51], ['시드니', -33.87]]; if (q.has('place')) place.lat = (PLACES.find(p => p[0] === q.get('place')) || PLACES[0])[1];
const readAt = () => { const [H, dec] = readDir(S.sun.toArray(), D.d.phi); return { H, dec }; }, canRead = () => S.sun.y > 0 && dull < .5 && open < .001;
const tip = new THREE.Vector3(), tipNow = () => tip.copy(S.sun).multiplyScalar(-D.d.R).add(D.O);
function light() {
  setHour(hour, day); follow(U, S, sun, .4); U.uLow.value = S.low; U.uDull.value = dull; U.uSunC.value.copy(S.col); const pow = S.power * (1 - dull * .985); U.uPow.value = pow; sun.intensity = pow > .001 ? pow : 0;
  sky.uCl.value.set(.52 - .34 * dull, .84 - .36 * dull); sky.uGnd.value.copy(S.col).multiplyScalar(pow * Math.max(0, S.sun.y) * .105).addScaledVector(S.zen, .22).addScaledVector(S.hor, .14 + .12 * dull); if (dull) { const g = sky.uGnd.value; g.lerp(off.setScalar(g.x * .3 + g.y * .6 + g.z * .1), dull); }
  envLight(hour + day * 40 + place.lat * 1000 + Math.round(dull * 6) * 3, 1, S.elev < -8 ? 1 : .2); scene.environmentIntensity = 1.05 + .3 * dull + 5 * S.night; renderer.toneMappingExposure = .82 + .5 * S.night + .25 * dull;
  shade();
}
function shade() { sun.position.copy(S.sun).multiplyScalar(4).add(D.O); sun.target.position.copy(D.O).y -= range > 1 ? .5 : .06; sun.position.y += sun.target.position.y - D.O.y; const c = sun.shadow.camera, r = RANGE[range]; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = .2; c.far = 9; c.updateProjectionMatrix(); sun.shadow.bias = -.00002 * r; sun.shadow.normalBias = r * .0012; } if (!playing || (tick ^= 1)) renderer.shadowMap.needsUpdate = true; }

// ── 읽은 값. 카드에 옛 시각과 절기, 오늘날 시계와의 차이를 적는다
const text = (id, key, vars) => say($(id), key, vars), sgn = m => t('read.min', { n: (m < 0 ? '-' : '+') + Math.abs(m).toFixed(1).replace('.0', '') }), html = (id, s) => { const e = $(id); if (e._s !== s) e.innerHTML = e._s = s; };
function read() {
  const step = playing ? 5 : 1; showTime(hour, dull > .5 ? 'clock.cloudy' : 'clock.day', step, { day: dateOf(day), phase: named('phase', phase(hour)) }); $('#day').value = day; const near = termDay.findIndex(d => d === day); $('#term').value = near < 0 ? -1 : day;
  const r = readAt(), min = (r.H * 4 + 720 + 1440) % 1440, home = Math.abs(place.lat - SEOUL.lat) < .01, eot = S.at.eot, ok = canRead(); let H = r.H + (useLon ? LONMIN / 4 : 0) - (useEot ? eot / 4 : 0); paths.st.clock = ok && (useLon || useEot) ? H : null;
  if (open > .001) { text('#big', 'read.open'); text('#sub', 'read.openSub'); }
  else if (S.sun.y <= 0) { text('#big', 'read.none'); text('#sub', 'read.night'); }
  else if (dull >= .5) { text('#big', 'read.none'); text('#sub', 'read.cloud'); }
  else { const o = oldTime(r.H, D.d.ke), up = S.at.L >= 270 || S.at.L < 90; text('#big', 'read.old', o); text('#sub', 'read.oldSub', { from: clock(o.from), to: clock(o.to), line: t(...termText(r.dec, up)) }); }
  const rows = []; if (ok) { rows.push(['row.shadow', clock(min)]); if (useLon) rows.push(['row.lon', sgn(LONMIN)]); if (useEot) rows.push(['row.eot', sgn(-eot)]); if (useLon || useEot) rows.push([useLon && useEot ? 'row.fixed' : 'row.half', clock(min + (useLon ? LONMIN : 0) - (useEot ? eot : 0)), 1]); rows.push(['row.clock', clock(Math.floor(hour * 60 + 1e-6))]); }
  html('#tab', rows.map(([a, b, s]) => `<tr${s ? ' class="sum"' : ''}><td>${t(a)}</td><td>${b}</td></tr>`).join('')); tell(r, home, ok);
}
// 카드 아래의 설명. 글은 locales의 tell에 시점의 이름으로 있다
function tell(r, home, ok) {
  let k, s = '', warn = false; if (S.sun.y <= 0) k = 'night'; else if (dull >= .5) k = 'cloud';
  else if (!home && ok) { const H0 = S.H, dt = (r.H - H0) * 4, dd = r.dec - S.at.dec; warn = true; const nm = PLACES.find(p => p[1] === place.lat)?.[0]; s = t(place.lat < 0 ? 'away.south' : 'away.north', { place: 'place.' + nm, lat: Math.abs(place.lat).toFixed(1), phi: D.d.phi.toFixed(1) }) + ' ' + t('away.' + (dt < 0 ? 'early' : 'late') + (dd < 0 ? 'Low' : 'High'), { min: Math.abs(dt).toFixed(0), deg: Math.abs(dd).toFixed(1) }); }
  else if (useLon && useEot) k = 'both'; else if (useLon) k = 'lon'; else if (useEot) k = 'eot';
  else if (D.key === '처음') k = 'first'; else if (D.key === '큰' && (view === '전체' || view === '글자')) k = 'big' + view; else k = VIEWS[view] ? view : '전체';
  say($('#say'), k ? 'tell.' + k : s, { min: LONMIN.toFixed(0) }); $('#say').classList.toggle('warn', warn);
}
addEventListener('lang', () => read());

// ── 시점. at(): [카메라, 바라보는 곳]. near, far: 다가가고 물러날 수 있는 거리, sway: 좌우로 천천히 흔드는 각도
const at = (x, y, z, r = D.d.R) => V3(x * r, y * r, z * r).add(D.O), wide = () => !compact();
const VIEWS = {
  전체: { near: .22, far: 2.6, sway: .55, at: () => { const k = wide() ? 1 : 1.42, r = Math.max(D.d.R, .115), m = paths.st.day || paths.st.year ? 2 : openTo ? 1 : 0; if (m) { const c = D.d.R / r * (m > 1 ? 1.75 : 1.5) * Math.max(1, m > 1 ? .0985 / D.d.R : 1); return [at(1.6 * k * c, 3.6 * k * c, 7 * k * c, r), at(wide() ? .75 : 0, m > 1 ? .55 : .02, 0, r)]; } return [at(1.6 * k, 4.3 * k, 6.7 * k, r), at(wide() ? .55 : 0, -.75, 0, r)]; } },
  '눈금 읽기': { near: .10, far: .9, sway: .22, top: 1.05, at: () => { const k = wide() ? 1 : 1.3; return [at(.15, 4.0 * k, 1.25 * k), at(wide() ? .32 : 0, -.42, -.12)]; } },
  '그림자 끝': { near: .035, far: .5, sway: .18, top: 1.15, tip: true, at: () => { const s = S.sun.y > .03 ? S.sun : V3(...sunDir(0, 0, place.lat)), P = s.clone().multiplyScalar(-D.d.R).add(D.O); return [P.clone().add(V3(-s.x * .25 + .16, 1.25, .62 + .1 * s.z).multiplyScalar(D.d.R * (wide() ? 1 : 1.15))), P]; } },
  글자: { near: .05, far: .9, sway: .30, at: () => { if (D.d.zoo) return [at(-.22, wide() ? 2.1 : 2.7, -1.0), at(wide() ? -.16 : 0, -.80, .12)]; const w = (1 + D.d.Ro / D.d.R) / 2; return [at(-.18, 1.55, w + .95), at(wide() ? .16 : 0, -.12, w - .02)]; } },
  영침: { near: .06, far: .5, sway: .45, at: () => [at(-1.05, 1.5, -.75), at(.02, -.36, .42)] },
  '용 다리': { near: .08, far: .8, sway: .35, at: () => { const a = D.d.leg * Math.PI / 180, r = D.d.R + (D.d.Ro - D.d.R) * .6, y = -D.d.H * .52, d = V3(Math.sin(a), 0, Math.cos(a)), s = V3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.cos(a) * S.sun.x - Math.sin(a) * S.sun.z < 0 ? -1 : 1), c = d.clone().multiplyScalar(r).add(D.O); c.y += y; const L = D.d.H * (wide() ? 1.75 : 2.3); return [c.clone().addScaledVector(d, L * .34).addScaledVector(s, L * .94).add(V3(0, L * .10, 0)), c.addScaledVector(d, wide() ? .012 : 0).add(V3(0, -.008, 0))]; } },
  물받이: { near: .08, far: .8, sway: .35, at: () => { const y = -D.d.H + (D.d.foot || 0) + .02, c = D.O.clone(); c.y += y; return D.d.cr ? [c.clone().add(V3(.30, .075, .34).multiplyScalar(D.d.R / .0985)), c.add(V3(.030, .01, .035))] : [at(1.9, -.55, 2.0), at(.2, -.8, .2)]; } },
  휴대용: { near: .035, far: .5, sway: .5, at: () => { const c = pocket.O.clone().add(V3(0, -.004, .012)); return [c.clone().add(V3(.035, .125, .105).multiplyScalar(wide() ? 1 : 1.25)), c]; } },
  마당: { near: .6, far: 9, sway: .5, at: () => [V3(1.7, 1.95, wide() ? 5.0 : 6.6), V3(.15, 1.15, 0)] },
};
let view = '', fly = null, auto = q.get('spin') !== '0', az0 = 0, az = 0, phase0 = 0, held = false, time = 0;
const f = fitWindow({ renderer, comp, camera, fov: p => p ? 42 : 32, lift: .40, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') }), { px, size } = f;
// 카메라가 있을 수 있는 가장 낮은 높이: 반구의 안쪽 면, 지평환, 받침대, 마당
const ground = (x, z) => { const r = Math.hypot(x, z), a = Math.max(Math.abs(x), Math.abs(z)), { R, Ro } = D.d, y = D.O.y; if (open < .02) { if (r < R * .93) return y - Math.sqrt(R * R - r * r) + .012; if (r < Ro + .012) return y + .012; } return a < .315 ? STAND.top + .012 : a < .46 ? .14 : .06; };
const inPin = p => { if (open > .02) return false; const { ax, up } = axes(D.d.phi), R = D.d.R, v = [p.x - D.O.x, p.y - D.O.y, p.z - D.O.z].map(x => x / R), d = v[1] * ax[1] + v[2] * ax[2], a = v[1] * up[1] + v[2] * up[2]; return d > -.05 && d < 1 && inGnomon(F, Math.max(d, .001), a, v[0]) < .012 / R * .8; };
const pk = p => pocket.g.visible && Math.abs(p.x - pocket.O.x) < .026 && Math.abs(p.z - pocket.O.z - .0125) < .038 && p.y < pocket.O.y + .012, solid = p => inPin(p) || pk(p) || yard.solid(p);
const keys = moveKeys({ camera, ctl, ground, solid, box: [-12.2, 12.2, -10.2, 24, 9], walk: .10, max: 3, reach: 2.5, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });
function go(n, instant) { const v = VIEWS[n]; if (!v) return; if (n === '휴대용' && !pocket.g.visible) pick('작은'); view = n; keys.stop(); held = false; markView(n); const [p, t] = v.at(); fly = flight(camera, T, p, t, instant); if (instant) land(); read(); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase0 = time; az = 0; }
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase0 = time; az = 0; } };
function pick(k) { D = dials[k]; for (const n in dials) dials[n].g.visible = n === k; pocket.g.visible = k !== '처음'; mark('#dials button', b => b.dataset.k === k); dirty = true; if (view) go(view === '휴대용' && k === '처음' ? '전체' : view); }

// ── 조작
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n;
for (const k of ['작은', '큰', '처음']) btn('#dials', 'dial.' + k, () => cutTo(() => pick(k)), '', 'dialTip.' + k).dataset.k = k;
const tog = (label, k) => toggle('#show', label, paths.st[k] = q.has(k), () => { paths.st[k] = !paths.st[k]; dirty = true; if (k !== 'ray' && view === '전체') go(view); return paths.st[k]; });
tog('show.ray', 'ray'); tog('show.day', 'day'); tog('show.year', 'year'); toggle('#show', 'word.이름표', tags = q.has('tags'), () => (tags = !tags)); toggle('#show', 'word.분해', !!open, () => { openTo = openTo ? 0 : 1; go('전체'); return !!openTo; }); toggle('#show', 'show.cloud', !!dull, () => !!(dullTo = dullTo ? 0 : 1)); const spinB = toggle('#show', 'ui.spin', auto, () => { setAuto(!auto); return auto; });
toggle('#fix .set', 'show.lon', useLon = q.has('lon'), () => { dirty = true; return useLon = !useLon; }); toggle('#fix .set', 'show.eot', useEot = q.has('eot'), () => { dirty = true; return useEot = !useEot; });
const markPlace = () => mark('#where button', b => +b.dataset.l === place.lat); for (const [n, l] of PLACES) btn('#where .set', 'place.' + n, () => { place.lat = l; dirty = true; markPlace(); if (view === '그림자 끝') queueMicrotask(() => go(view)); }, '', 'card.lat', { n: l }).dataset.l = l; markPlace();
foldCard(compact()); new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게
{ const s = $('#term'), o = new Option('', -1); say(o, 'row.절기'); o.disabled = true; s.append(o); [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].forEach(k => { const o = new Option('', termDay[k]); say(o, 'term.' + TERMS[k]); s.append(o); }); s.onchange = () => { day = +s.value; dirty = true; }; $('#day').max = DAYS - 1; $('#day').oninput = e => { day = +e.target.value; dirty = true; }; }
timeBar({ playing: q.get('play') !== '0' && !matchMedia('(prefers-reduced-motion:reduce)').matches, onPlay: v => { playing = v; dirty = true; }, onHour: h => { hour = h; dirty = true; } });
ctl.addEventListener('start', () => { held = true; });

// ── 이름표
const box = $('#tags'), TAGS = () => { const d = D.d, R = d.R, w = (R + d.Ro) / 2, { ax } = axes(d.phi), a = legA(), y = p => V3(...p), L = [['gnomon', y(ax.map(v => v * R * .45)), [-120, -120]], ['tip', V3(0, 0, 0), [40, -150]], ['hour', y(sunDir(-32, -3, d.phi)).multiplyScalar(-R), [130, -90]], ['term', y(sunDir(36, 10, d.phi)).multiplyScalar(-R), [-170, -80]], ['ring', V3(-w * .8, 0, w * .6), [-150, 10]], ['dirs', V3(d.Ro * .93, 0, d.Ro * .06), [110, -30]], [d.post ? 'post' : 'leg', a.clone().setY(-d.H * .42), [120, 20]]]; if (d.cr) L.push(['cross', V3(0, -d.H + d.foot + d.cr[2], 0).addScaledVector(V3(Math.sin(d.leg * Math.PI / 180 - Math.PI / 2), 0, Math.cos(d.leg * Math.PI / 180 - Math.PI / 2)), d.cr[4] * .62), [-150, 60]]); if (d.foot) L.push(['foot', a.clone().multiplyScalar(1.04).setY(-d.H + d.foot * .5), [110, 50]]); return L; }, legA = () => { const a = D.d.leg * Math.PI / 180, r = (D.d.R + D.d.Ro) / 2; return V3(Math.sin(a) * r, 0, Math.cos(a) * r); };
let shown = false; const pv = V3(0, 0, 0); function drawTags() { const on = tags && open < .02 && !fly; if (!on) { if (shown) box.replaceChildren(); shown = false; return; } const L = TAGS(); if (!shown || box.childElementCount !== L.length * 2) { box.replaceChildren(...L.flatMap(l => { const i = document.createElement('i'), e = document.createElement('div'); say(e, 'tag.' + l[0]); return [i, e]; })); shown = true; } const k = compact() ? .5 : 1; L.forEach(([, p, [dx, dy]], n) => { pv.copy(p).add(D.O).project(camera); const i = box.children[n * 2], e = box.children[n * 2 + 1], x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, w = e.offsetWidth, X = clamp(x + dx * k, w / 2 + 6, innerWidth - w / 2 - 6), Y = clamp(y + dy * k, 50, innerHeight - $('#panel').offsetHeight - 40), vis = pv.z < 1 && x > 0 && x < innerWidth && y > 0 && y < innerHeight - $('#panel').offsetHeight - 20; i.style.display = e.style.display = vis ? '' : 'none'; e.style.transform = `translate(${X - w / 2}px,${Y - 12}px)`; i.style.width = Math.hypot(X - x, Y - y) + 'px'; i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(Y - y, X - x)}rad)`; }); }

// ── 한 장면씩
const UP = V3(0, 1, 0), oldTip = V3(0, 0, 0); let t0 = performance.now(), readAtT = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; time += dt; px.tick(dt); U.uT.value = time;
  if (playing) { hour += dt * (S.elev < -6 ? 1.6 : .22); if (hour >= 24) { hour -= 24; day = (day + 1) % DAYS; } dirty = true; }
  if (dull !== dullTo) { dull = clamp(dull + Math.sign(dullTo - dull) * dt * 1.1, 0, 1); dirty = true; } if (open !== openTo) { open = clamp(open + Math.sign(openTo - open) * dt * .9, 0, 1); D.place(open * open * (3 - 2 * open)); dirty = true; }
  update(now); const v = VIEWS[view];
  if (fly) { const k = glide(fly, dt, 1.5, camera, T, d => Math.min(.5, d * .16)); if (k >= 1) land(); }
  else if (!keys.free && v) {
    if (v.tip && S.sun.y > .03) { tipNow(); if (oldTip.lengthSq()) { off.subVectors(tip, T); if (off.length() < D.d.R * 1.6 && playing || !held) { camera.position.add(off); T.copy(tip); } } } oldTip.copy(tip);
    if (auto && !held) { const w = v.sway * Math.sin((time - phase0) * .16), a = w - az; az = w; camera.position.sub(T).applyAxisAngle(UP, a).add(T); }
  }
  ctl.minDistance = v?.near ?? .05; ctl.maxDistance = v?.far ?? 9; ctl.maxPolarAngle = v?.top ?? 1.62; ctl.enabled = !fly; keys.move(dt); if (!fly) ctl.update();
  { const p = camera.position, g = ground(p.x, p.z); if (p.y < g) p.y = g; for (let i = 0; i < 40 && !keys.free && solid(p); i++) p.y += .004; if (!fly) camera.lookAt(T); }
  const dist = camera.position.distanceTo(D.O), r = dist < .62 ? 0 : dist < 2.4 ? 1 : 2; if (r !== range) { range = r; shade(); } if (yard.trees.update(dt, camera)) renderer.shadowMap.needsUpdate = true; drawTags(); if (!sun.intensity) renderer.shadowMap.needsUpdate = false; comp.render(dt);
}
let season = -1; function update(now) { if (!dirty) return; dirty = false; light(); { const s = ((day - 60 + DAYS) % DAYS) / DAYS * 4, i = Math.floor(s) % 4; if (i !== season) { season = i; yard.trees.setSeason(['봄', '여름', '가을', '겨울'][i]); } } if (!playing || now - readAtT > 90) { read(); readAtT = now; } else dirty = true; paths.update(D, { h: hour, a: S.at, sun: S.sun, lit: canRead() }); }

size(); view = VIEWS[q.get('v')] ? q.get('v') : '전체'; D = dials[D.key]; for (const n in dials) { dials[n].g.visible = n === D.key; } pocket.g.visible = D.key !== '처음'; mark('#dials button', b => b.dataset.k === D.key); if (open) { dials[D.key].place(1); }
setHour(hour, day); update(0); go(view, true); yard.trees.update(0, camera); await warm(renderer, scene, camera, comp); comp.render(); if (q.has('az')) { const v = VIEWS[view]; camera.position.sub(T).applyAxisAngle(UP, +q.get('az') * v.sway).add(T); held = true; }
if (import.meta.env.VITE_TEST) window.__sun = { S, dials, get D() { return D; }, camera, ctl, renderer, scene, comp, uSR, place, set: (h, d, lat = SEOUL.lat) => { hour = h; day = d; place.lat = lat; playing = false; dirty = true; update(0); }, readAt, THREE, U, yard, termDay };
requestAnimationFrame(t => { t0 = t; frame(t); ready(); });
