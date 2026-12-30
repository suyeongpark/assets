import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { captureButton } from './capture.js';
import { langButton, named, say } from './locale.js';
import { SKY } from './day.js';
import { noiseNow, noiseSoon, rng } from './noise.js';
import { newLoad } from './stage.js';
import { btn, mark, q } from './ui.js';
import { B8, COMMON, F32, STEPS as SHARED, VERT } from './style/steps.js';
import OIL from './style/oil.js';
import INK from './style/ink.js';
import REAL from './style/real.js';
import PHOTO from './style/photo.js';
import ANIME from './style/anime.js';
import WATER from './style/water.js';
import JADE from './style/jade.js';
import MODEL from './style/model.js';
import PENCIL from './style/pencil.js';
import PRINT from './style/print.js';
import DAB from './style/dab.js';
import PIXEL from './style/pixel.js';
import TALE from './style/tale.js';
import TOON from './style/toon.js';
import PLAN from './style/blueprint.js';
// 화풍: 다 그린 화면을 마지막에 유화, 수묵화 같은 그림으로 다시 칠한다. 모델과 재질은 건드리지 않는다
//   new Style({ comp, camera })      comp에 단계를 모두 넣은 뒤, fitWindow의 size()와 warm보다 먼저 만든다. 이것으로 끝이고 화면마다 부를 것은 없다
//   comp: makeComposer가 돌려준 것(EffectComposer면 된다)   camera: 장면을 그리는 원근 카메라
//   unit: 장면의 길이 1을 몇 미터로 볼지(기본 1). 먼 숲, 등고선, 구름 띠는 미터로 정한 거리를 본다
//   buttons: 조작판에 '화풍'과 캡처 단추를 붙일지(기본 true)   start: 처음 화풍(기본은 주소의 ?st=유화). 모르는 이름이면 원래대로
//   style.set('유화')로 바꾼다. 셰이더가 준비되면 바뀌고, 그때 끝나는 약속을 돌려준다. 지금 화풍은 style.name, 이름은 모두 STYLES에 있다
// 원래대로일 때는 comp에 들어가지 않아 화면도 속도도 이 모듈이 없을 때와 같다. 켤 때 comp의 끝에 단계를 넣고, 장면의 깊이 텍스처를 붙이고 마지막 단계의 그림을 이 모듈의 판으로 돌린다.
// 셰이더는 화풍을 고르거나 목록을 펼칠 때 만든다. 만드는 동안에는 앞의 화풍을 계속 그려 화면이 멈추지 않는다
// 붓털과 먹의 얼룩은 세계의 자리에서 읽어 물체에 붙어 있다. 화면에 붙은 것은 캔버스와 한지의 옅은 결, 사진의 입자와 흠뿐이다
// 화풍을 더하려면: locales/의 style에 보일 이름을 적고, style/에 파일 하나를 만들어 { name, plan: 그리는 차례, steps: 새 단계, sets: 색 묶음(없어도 된다) }를 내보내고 아래 GROUPS의 한 묶음에 넣는다. 목록의 묶음과 차례도 이것을 따른다. 함께 쓰는 단계는 style/steps.js에 있다. 단계 이름은 화풍끼리 겹치지 않게 짓는다(같은 이름은 나중 것이 앞의 것을 덮는다)
const GROUPS = { 그림: [OIL, DAB, WATER, PENCIL], 동양화: [INK, JADE, PRINT], 만화: [ANIME, TOON, TALE, PIXEL], '사진과 도면': [REAL, PHOTO, MODEL, PLAN] };
const ALL = Object.values(GROUPS).flat(), STEPS = Object.assign({}, SHARED, ...ALL.map(s => s.steps)), PLANS = Object.fromEntries(ALL.map(s => [s.name, s.plan])), SETS = Object.fromEntries(ALL.map(s => [s.name, s.sets]));
// 화면이 밝아 글자를 먹빛으로 바꿀 화풍
const LIGHT = ['수묵화', '수채화', '청록산수', '연필 스케치', '목판화'];
export const STYLES = ['원래대로', ...Object.keys(PLANS)];
// 목록에 넣지 않는 화풍을 더한다. 단계 대신 { run: 그리는 함수, warm: 준비하는 함수 }를 두면 그것을 부른다. 한 페이지에만 있는 '명장면'(style/scene.js)이 쓴다
export const extend = s => { Object.assign(STEPS, s.steps); PLANS[s.name] = s.plan; };

const RAW = STYLES[0], AUTO = '자동', G = new THREE.Vector3(), MOOD = new THREE.Vector4(), ss = THREE.MathUtils.smoothstep, tick = ms => new Promise(r => setTimeout(r, ms)), nextFrame = () => new Promise(requestAnimationFrame), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), targets = [...new Set(Object.values(STEPS).map(s => s[1]).filter(Boolean))];
// 화면을 덮는 세모 하나
const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2))); tri.frustumCulled = false;
const target = ([, , d, type, mip]) => Object.assign(new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, generateMipmaps: !!mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, ...type === F32 && { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } }), { div: d });
// 붓털과 얼룩의 바탕이 되는 3차원 잔무늬
const grain = () => { const R = rng(5), t = new THREE.Data3DTexture(new Uint8Array(32768).map(() => R() * 256), 32, 32, 32); t.format = THREE.RedFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };

// 화살표의 위아래: 단추 수가 줄마다 다르므로, 보이는 자리로 따져 바로 위(way -1)나 아래(1)의 줄에서 가장 가까운 단추를 고른다. 더 없으면 제자리다
const beside = (L, b, way) => { const at = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top]; }, [x, y] = at(b), far = e => { const [u, v] = at(e), d = (v - y) * way; return d < 4 ? 1e9 : d * 1e3 + Math.abs(u - x); }; return L.reduce((a, e) => far(e) < far(a) ? e : a, b); };

export class Style extends Pass {
  constructor({ comp, camera, unit = 1, buttons = true, start = q.get('st') }) {
    super(); this.needsSwap = false; this.comp = comp;      // 화면에 바로 그리므로 두 판을 바꾸지 않는다. 바꾸면 켠 동안과 끈 뒤에 장면이 다른 판에 그려져, 한 판만 여러 점을 재는 페이지에서 가장자리가 거칠어진다
    this.camera = camera; this.unit = unit; this.log = comp.renderer.capabilities.logarithmicDepthBuffer; this.name = this.want = RAW; this.tint = AUTO; this.on = false; this.w = this.h = 4; this.k = 1; this.own = []; this.rt = {}; this.quads = {}; this.jobs = {}; this.tiny = {}; this.turn = Promise.resolve();
    const v = k => ({ value: k }); this.u = { tSrc: v(null), tDepth: v(null), uPI: v(new THREE.Matrix4()), uCW: v(new THREE.Matrix4()), uR: v(new THREE.Vector2()), uS: v(1), uAng: v(1), uT: v(0), uN: v(null), uV: v(null), uWas: v(new THREE.Matrix4()), uLog: v(new THREE.Vector2()), uF: v(new THREE.Vector4(0, 0, 1, 0)), uMood: v(new THREE.Vector4()), uDark: v(2), uHero: v(0) }; for (const t of targets) this.u[t] = v(null);
    this.src = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); if (buttons) this.buttons(); const [n, c] = Object.keys(SETS).flatMap(n => Object.keys(SETS[n] ?? {}).map(c => [n, c])).find(p => p.join(' ') === start) ?? [start, AUTO]; this.tint = c; if (STYLES.includes(n)) this.apply(this.want = n);      // 화풍을 정해 연 페이지는 warm이 첫 화면의 셰이더와 함께 준비한다
  }
  // 단계 하나의 재질과 그릴 판. 처음 쓸 때 만든다
  quad(k) {
    if (this.quads[k]) return this.quads[k]; const def = STEPS[k], [f, t, d, type] = def, id = t + d + type, use = targets.filter(t => new RegExp(`\\b${t}\\b`).test(COMMON + f)); if (t && !this.rt[id]) this.fit(this.rt[id] = target(def));
    return this.quads[k] = { t, id, rt: t ? this.rt[id] : null, m: new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: `${use.length ? `uniform sampler2D ${use};` : ''}${COMMON}${f}`, depthTest: false, depthWrite: false, toneMapped: false, defines: this.log ? { LOGZ: 1 } : {} }) };
  }
  // 칠하는 판은 화소 배율이 높아도 130만 화소를 크게 넘지 않게 둔다. 붓과 선의 굵기는 배율에 상관없이 화면의 크기로 정한다(uR: 배율 1의 한 화소)
  fit(r) { const { w, h } = this, m = Math.min(Math.max(this.k, 1), Math.max(1, Math.sqrt(w * h / 1.3e6))); r.setSize(Math.ceil(w / m / r.div), Math.ceil(h / m / r.div)); }
  setSize(w, h) { const k = this.k = this.comp._pixelRatio; this.w = w; this.h = h; this.src.setSize(w, h); for (const id in this.rt) this.fit(this.rt[id]); this.u.uR.value.set(k / w, k / h); this.u.uS.value = k; }
  // 셰이더를 맡기고, 다 되면 작은 판에 한 번 그려 본다. 처음 그릴 때 드는 준비도 이때 끝난다. 한 화면에 하나씩만 그린다(turn). 여럿이 겹치면 화면이 멈춘다
  warm(k) {
    return this.jobs[k] ??= STEPS[k].warm?.() ?? (async () => {
      const R = this.comp.renderer, { m, rt, id } = this.quad(k), into = f => { const to = R.getRenderTarget(); R.setRenderTarget(rt && (this.tiny[id] ??= target(STEPS[k]))); tri.material = m; try { f(); } finally { R.setRenderTarget(to); } };
      into(() => R.compile(tri, flat)); while (![...(R.properties.get(m).programs?.values() ?? [])].every(p => p.isReady())) await tick(10); await (this.turn = this.turn.then(nextFrame));
      into(() => { if (rt) return R.render(tri, flat); const cut = R.getScissorTest(), box = R.getScissor(new THREE.Vector4()); R.setScissorTest(true); R.setScissor(0, 0, 1, 1); try { R.render(tri, flat); } finally { R.setScissor(box); R.setScissorTest(cut); } });
    })();
  }
  async prepare(name) { this.u.uN.value ??= await noiseSoon(() => tick(0)); return Promise.all(['keep', ...PLANS[name]].map(k => this.warm(k))); }
  async set(name) {
    if (!PLANS[name]) name = RAW; this.picked?.(name); this.want = name; this.show(); if (name !== RAW && name !== this.name) { this.opener?.classList.add('busy'); await this.prepare(name); if (this.want !== name) return; } this.opener?.classList.remove('busy'); this.apply(name);
  }
  apply(name) {
    const on = name !== RAW, was = this.on; this.name = name; this.on = on; this.show(); document.body.dataset.look = name; newLoad(); if (on === was) return;
    if (on) { this.comp.addPass(this); this.hook(); } else { this.comp.removePass(this); for (const f of this.own) f(); this.own = []; }
  }
  hook() {
    this.u.uV.value ??= grain(); this.u.uN.value ??= noiseNow();
    const P = this.comp.passes, swap = (p, f) => { const had = Object.hasOwn(p, 'render'), old = p.render; p.render = f(old.bind(p)); this.own.push(() => { if (had) p.render = old; else delete p.render; }); };
    const first = P.find(p => p.scene && p.camera), last = P.filter(p => p.enabled && p !== this).at(-1);
    // 장면을 그린 판의 깊이를 읽을 수 있게 한다. 여러 점을 재는 판에서 깊이를 옮기지 않게 해 둔 페이지는 켠 동안만 옮긴다
    for (const t of [this.comp.renderTarget1, this.comp.renderTarget2]) if (!t.resolveDepthBuffer) { t.resolveDepthBuffer = true; this.own.push(() => { t.resolveDepthBuffer = false; }); }
    swap(first, draw => (r, w, read, ...a) => { if (!read.depthTexture) { read.dispose(); read.depthTexture = new THREE.DepthTexture(4, 4); this.own.push(() => { read.dispose(); read.depthTexture.dispose(); read.depthTexture = null; }); } this.u.tDepth.value = read.depthTexture; draw(r, w, read, ...a);
      // 두 판을 번갈아 쓰므로, 마지막 단계 앞에 판을 바꾸는 단계가 둘 이상 켜져 있으면 장면의 판이 다시 쓰인다
      let n = 0; for (const p of P) if (p.enabled && p.needsSwap && p !== first && p !== last && p !== this) n++; if (n > 1) { this.draw(r, ['keep']); this.u.tDepth.value = this.u.tKeep.value; }
    });
    // 화면에 그리던 마지막 단계는 이 화풍이 읽을 판에 그린다
    swap(last, draw => (r, w, ...a) => { last.renderToScreen = false; draw(r, this.src, ...a); });
  }
  // 조작판의 첫 줄(class="styles"인 줄이 있으면 그 줄) 끝에 단추를 두고(그 옆에 캡처 단추도 붙는다), 누르면 조작판 위로 목록을 편다. 목록은 조작판에 붙어 있어 옆으로 미는 줄(overflow)에서도 잘리지 않는다. 화풍이 늘어도 조작판의 높이가 그대로여서 화면의 구도도 그대로다
  // 고른 뒤에도 펴 두어 견주어 볼 수 있고, 다른 곳을 누르거나 Esc를 누르면 접는다. 목록 안에서는 화살표로 옮긴다. 목록은 GROUPS의 묶음마다 한 줄이고, 화면이 낮아 넘치면 목록 안에서만 밀리며 더 있는 쪽 끝에 밝은 줄이 보인다
  // 종이와 비단에 그리는 화풍(LIGHT)은 화면이 밝으므로 시계와 출처의 글자를 먹빛으로 바꾸고, 짙은 먹 위에서도 읽히게 뒤에 종이빛을 옅게 깐다. CSS의 filter와 번지는 box-shadow는 처음 그릴 때 화면이 0.2~0.4초 멈추어 쓰지 않는다
  buttons() {
    const row = document.querySelector('#panel .styles') ?? document.querySelector('#panel .row') ?? document.getElementById('panel'), box = document.createElement('div'), css = document.createElement('style'), light = `body:is(${LIGHT.map(n => `[data-look="${n}"]`)})`; box.id = 'styles'; box.innerHTML = '<button id="style-open" aria-haspopup="true" aria-controls="style-list"></button><div id="style-list" role="group"></div>'; row.append(box); say(box.lastChild, 'ui.style', null, 'aria-label'); captureButton(this.comp, box); langButton(box);
    css.textContent = `@layer page{#styles{flex:none;display:flex;gap:6px}#snap{width:34px;padding:0;display:grid;place-items:center}#snap.on{background:var(--ink);color:#12151c}#style-open{width:92px;padding:0}#style-open::after{content:'';display:inline-block;margin:0 0 3px 7px;border:4px solid transparent;border-bottom-color:currentColor;border-top:0}#style-open.busy{animation:style-busy .8s infinite alternate}@keyframes style-busy{to{opacity:.45}}
      #style-list{--fade:#0000,#8b909a 45% 55%,#0000;display:none;position:absolute;bottom:calc(100% + 10px);gap:6px;padding:10px;overflow:auto;overscroll-behavior:contain;background:linear-gradient(#12151c 40%,#12151c00) 0 0/100% 24px local,linear-gradient(#12151c00,#12151c 60%) 0 100%/100% 24px local,linear-gradient(90deg,var(--fade)) 0 0/100% 2px,linear-gradient(90deg,var(--fade)) 0 100%/100% 2px,#12151c;background-repeat:no-repeat;border:1px solid var(--line);border-radius:12px;z-index:5}.open>#style-list{display:grid}
      #style-list div{display:grid;grid-template-columns:66px repeat(4,92px);gap:6px;align-items:center}#style-list span{font-size:11px;color:var(--dim)}#style-list button{padding:0}#style-list>button{width:92px;margin-left:72px}
      @media(max-height:440px){#style-list,#style-list div{gap:4px 6px}#style-list{padding:6px 10px}#style-list button{height:25px;font-size:12px}#style-list.wide{grid-template-columns:auto auto;column-gap:16px}#style-list.wide>button{grid-column:1/-1;width:76px;margin-left:64px}#style-list.wide div{grid-template-columns:58px repeat(4,76px)}}
      @media(max-width:640px){#style-list div{grid-template-columns:repeat(4,76px);gap:4px 5px}#style-list span{grid-column:1/-1;margin-top:2px}#style-list button{font-size:12px}#style-list>button{width:76px;margin:0}#style-open{width:78px}#panel .row:has(>#track):has(>:nth-child(4)):has(>#styles){flex-wrap:wrap}#panel .row:has(>:nth-child(4)):has(>#styles)>#track{flex-basis:calc(100% - 130px)}#track~#styles{margin-left:auto}}
      :root:not([lang=ko]) #style-list div{grid-template-columns:66px repeat(4,97px)}:root:not([lang=ko]) #style-list>button{width:97px}:root:not([lang=ko]) #style-open{width:auto;min-width:92px;padding:0 8px}
      @media(max-height:440px){:root:not([lang=ko]) #style-list.wide{--w:min(86px,calc((100vw - 218px)/8))}:root:not([lang=ko]) #style-list.wide div{grid-template-columns:58px repeat(4,var(--w))}:root:not([lang=ko]) #style-list.wide>button{width:var(--w);margin-left:64px}:root:not([lang=ko]) #style-list .tinted{font-size:11px}}
      @media(max-width:640px){:root:not([lang=ko]) #style-list div{grid-template-columns:repeat(4,82px)}:root:not([lang=ko]) #style-list>button{width:82px}:root:not([lang=ko]) #style-list .tinted{font-size:11px}:root:not([lang=ko]) :is(#play,#style-open){width:auto;min-width:0;padding:0 7px}:root:not([lang=ko]) #style-open[aria-pressed=true]::after{display:none}}}
      ${light} :is(#clock,#credit,#view-name):not(:empty){background:#f7f0e052;box-shadow:0 0 0 7px #f7f0e052;border-radius:4px} ${light} :is(#clock,#keys,#credit,#view-name),${light} :is(#clock,#credit,#view-name) *{color:#1d1a17;text-shadow:0 0 6px #f7f0e0,0 0 6px #f7f0e0} ${light} #clock em{background:none} ${light} #clock:has(em:not(:empty),#card:not(:empty)){background:#f7f0e099;box-shadow:0 0 0 7px #f7f0e099} #panel:has(.open){z-index:6} body:is([data-look=애니],[data-look=카툰],[data-look=인상파],[data-look=픽셀],[data-look=그림책]) :is(#clock,#keys,#credit,#view-name){text-shadow:0 0 3px #000c,0 1px 8px #000a} body[data-look=수채화] :is(#clock,#credit,#view-name):not(:empty){background:#f7f0e0a8;box-shadow:0 0 0 7px #f7f0e0a8} body[data-look=목판화] :is(#clock,#credit,#view-name):not(:empty){background:#f1e7d0d9;box-shadow:0 0 0 7px #f1e7d0d9}`; document.head.append(css);
    const [opener, list] = box.children, put = () => { const p = list.offsetParent, { left, top } = p.getBoundingClientRect(); list.style.maxHeight = `${top - 18}px`; list.classList.remove('wide'); list.classList.toggle('wide', innerWidth >= 830 && list.scrollHeight > list.clientHeight + 1);      // wide: 낮고 넓은 화면에서 다 들어가지 않으면 묶음을 두 줄로 나란히
      list.style.left = `${Math.max(8, Math.min(innerWidth - 8, opener.getBoundingClientRect().right + 6) - list.offsetWidth) - left - p.clientLeft}px`; },
      open = on => { if (on === box.classList.contains('open')) return; box.classList.toggle('open', on); opener.setAttribute('aria-expanded', on); if (!on) return; put(); this.ahead(); }; addEventListener('lang', () => { if (box.classList.contains('open')) put(); });
    this.opener = opener; opener.setAttribute('aria-expanded', false); opener.onclick = () => open(!box.classList.contains('open')); addEventListener('pointerdown', e => { if (!box.contains(e.target)) open(false); });
    const add = (to, n) => { btn(to, named('style', n), () => n === this.want && SETS[n] ? this.next() : this.set(n)).dataset.st = n; }; add('#style-list', RAW);
    for (const g in GROUPS) { const e = document.createElement('div'); e.setAttribute('role', 'group'); e.innerHTML = '<span aria-hidden="true"></span>'; say(e, 'styles.' + g, null, 'aria-label'); say(e.firstChild, 'styles.' + g); list.append(e); for (const s of GROUPS[g]) add('#style-list div:last-child', s.name); } this.show();
    box.addEventListener('keydown', e => {
      const L = [...list.querySelectorAll('button')], i = L.indexOf(document.activeElement), to = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0, Home: -99, End: 99 }[e.key];
      if (e.key === 'Escape') { open(false); opener.focus(); } else if (to !== undefined) { e.preventDefault(); e.stopPropagation(); open(true); (i < 0 ? L.find(b => b.dataset.st === this.want) : to ? L[Math.min(L.length - 1, Math.max(0, i + to))] : beside(L, L[i], e.key === 'ArrowDown' ? 1 : -1)).focus(); }      // 페이지의 화살표 이동과 겹치지 않게 멈춘다
    });
  }
  show() { mark('#style-list button', b => { const n = b.dataset.st, on = n === this.want; if (SETS[n]) b.classList.toggle('tinted', on), on ? say(b, 'ui.tinted', { name: named('style', n), tint: named('tint', this.tint) }) : say(b, named('style', n)); return on; }); if (this.opener) { const on = STYLES.indexOf(this.want) > 0; say(this.opener, on ? named('style', this.want) : 'ui.style'); this.opener.setAttribute('aria-pressed', on); } }
  // 목록을 펼치면 나머지 화풍도 하나씩 미리 준비한다. 고른 것이 있으면 set이 먼저 맡긴다
  async ahead() { if (this.going) return; this.going = true; for (const n of STYLES.slice(1)) { await this.prepare(n); await tick(30); } }
  // uWas: 앞 장의 카메라. 세계의 자리가 앞 장에서 화면의 어디였는지 구한다
  render(renderer) { this.gaze(); this.draw(renderer, PLANS[this.name]); const m = this.u.uWas.value.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).elements; for (let i = 0; i < 12; i++) m[i] /= this.unit; }
  // uF: 바라보는 곳. 화면에서의 방향(xy, 거리 1에서의 길이)과 거리(z), 거리도 볼지(w: 0~1). 조작기의 target이고, 동물이 되면 그 동물이다. uHero: 그 동물이 화면에 있으면 1. 조작기가 없거나 동물의 눈으로 보아 바라보는 곳이 화면에 없으면 화면의 한가운데로 두고 거리는 보지 않는다
  //   카메라에서 본 자리로 재므로 따라가며 볼 때 뒤처지지 않고, 바라보는 곳이 바뀌면 0.3초쯤에 걸쳐 옮겨 간다
  gaze() {
    const c = this.camera, t = c.orbit?.target, F = this.u.uF.value, now = performance.now(), dt = now - (this.seen ?? -1e9), k = dt > 500 ? 1 : 1 - Math.exp(-dt / 300); this.seen = now; if (t) G.copy(t).applyMatrix4(c.matrixWorldInverse); const see = !!t && Math.max(Math.abs(G.x), Math.abs(G.y)) < -G.z;
    F.x += ((see ? -G.x / G.z : 0) - F.x) * k; F.y += ((see ? -G.y / G.z : 0) - F.y) * k; F.w += (see - F.w) * k; this.u.uHero.value = +(see && document.body.classList.contains('hero')); this.mood(k); if (see) F.z += (-G.z * this.unit - F.z) * k;
  }
  // uMood: 색 묶음의 몫(낮, 저녁, 밤, 바다). 고른 묶음이 없으면('자동') 해의 고도를 따른다. 시각이 없는 페이지에서는 모두 0이고, 셰이더가 화면의 밝기로 정한다. uDark: 고른 묶음과 상관없는 밤의 정도(시각이 없으면 2). 별과 달, 창문의 불빛을 가려낼 때 쓴다
  mood(k) {
    const s = SETS[this.name]?.[this.tint], e = SKY.elev, some = !isNaN(e), n = 1 - ss(e, -11, -2), d = (1 - n) * ss(e, 3, 14); if (s) MOOD.fromArray(s); else if (some) MOOD.set(d, 1 - n - d, n, 0); else MOOD.set(0, 0, 0, 0); this.u.uDark.value = some ? n : 2; this.u.uMood.value.lerp(MOOD, k);
  }
  // 색 묶음이 있는 화풍을 다시 누르면 다음 묶음으로
  next() { const T = [AUTO, ...Object.keys(SETS[this.want])]; this.tint = T[(T.indexOf(this.tint) + 1) % T.length]; this.show(); }
  // 길이에 unit을 곱한다. 깊이를 로그로 적는 페이지는 near와 far가 아주 멀어 그 역행렬로는 셰이더에서 방향을 구할 자릿수가 모자라므로, 방향이 같은 near 1, far 1000의 것으로 바꾼다
  scale(p, m, log, far) { const k = this.unit; for (let i = 12; i < 15; i++) m[i] *= k; if (this.log) { p[11] = -.4995; p[15] = .5005; log.set(Math.log2(far + 1), k); } else { p[11] /= k; p[15] /= k; } }
  draw(renderer, list) {
    const u = this.u, c = this.camera; u.tSrc.value = this.src.texture; u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); this.scale(u.uPI.value.elements, u.uCW.value.elements, u.uLog.value, c.far); u.uAng.value = 2 * this.k / (c.projectionMatrix.elements[5] * this.h); u.uT.value = performance.now() / 1000;
    for (const k of list) { if (STEPS[k].run) { STEPS[k].run(); continue; } const { m, rt, t } = this.quad(k); renderer.setRenderTarget(rt); tri.material = m; renderer.render(tri, flat); if (rt) u[t].value = rt.texture; }
  }
}
