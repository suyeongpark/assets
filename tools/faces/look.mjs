// 정한 자리를 두 장씩 찍는다. 뒤의 것은 뒷면이 분홍이다: node look.mjs <이름> "x,y,z,크기[,도는 각,높이 각]" …      check.py가 알려 준 자리를 그대로 적는다
import path from 'node:path'; import { OUT, browser, open } from './page.mjs';
/** 셰이더의 끝에 뒷면을 분홍으로 바꾸는 줄을 넣고, 앞면만 그리던 물체는 뒷면까지 그리게 한다 */
function pink() {
  const G = WebGL2RenderingContext.prototype, { enable, disable, shaderSource, useProgram } = G, place = new Map(), CULL = 0x0B44; let cull = false, now = null; window.__pink = false;
  G.enable = function (c) { if (c === CULL) { cull = true; if (window.__pink) return disable.call(this, c); } return enable.call(this, c); };
  G.disable = function (c) { if (c === CULL) cull = false; return disable.call(this, c); };
  G.shaderSource = function (s, t) { if (/pc_fragColor/.test(t)) { const i = t.lastIndexOf('}'); t = (t.slice(0, i) + ' if(zzPink>.5&&!gl_FrontFacing) pc_fragColor=vec4(1.,0.,1.,1.); }').replace(/void main\s*\(\s*\)/, 'uniform highp float zzPink;\nvoid main()'); } return shaderSource.call(this, s, t); };
  G.useProgram = function (p) { now = p; return useProgram.call(this, p); };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = G[n]; G[n] = function (...a) { if (now) { if (!place.has(now)) place.set(now, this.getUniformLocation(now, 'zzPink')); const l = place.get(now); if (l) this.uniform1f(l, cull && window.__pink ? 1 : 0); if (cull) (window.__pink ? disable : enable).call(this, CULL); } return draw.apply(this, a); }; }
}
const [slug, ...spots] = process.argv.slice(2), b = await browser(), p = await open(b, slug, pink);
await p.addStyleTag({ content: 'body > :not(canvas):not(:has(canvas)) { visibility: hidden }' });
await p.evaluate(() => { for (const S of window.__scenes) { const f = S.onBeforeRender; S.onBeforeRender = function (r, s, c, t) { f.call(this, r, s, c, t); const v = window.__eye; if (v && c.isPerspectiveCamera) { c.near = v.d * .02; c.far = Math.max(c.far, v.d * 50); c.position.set(...v.p); c.up.set(0, 1, 0); c.lookAt(...v.t); c.updateProjectionMatrix(); c.updateMatrixWorld(true); } }; } });
for (const [k, t] of spots.entries()) {
  const [x, y, z, size, az = 40, el = 28] = t.split(',').map(Number), a = az * Math.PI / 180, e = el * Math.PI / 180, d = size * 1.5;
  await p.evaluate(v => { window.__eye = v; }, { t: [x, y, z], p: [x + d * Math.cos(e) * Math.sin(a), y + d * Math.sin(e), z + d * Math.cos(e) * Math.cos(a)], d });
  for (const on of [false, true]) { await p.evaluate(v => { window.__pink = v; }, on); await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, `${slug}_${k}${on ? '_pink' : ''}.png`) }); }
}
console.log(`${OUT}/${slug}_*.png ${spots.length * 2}장`); await b.close();
