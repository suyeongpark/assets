// 페이지의 장면에 있는 모든 메시를 out/<이름>.bin으로 꺼낸다: node scene.mjs [이름…]      이름이 없으면 모두
// 단추를 모두 눌러 나중에 만들어지는 것까지 담는다. 파일은 [머리말의 길이][머리말 JSON][자료]
import fs from 'node:fs'; import path from 'node:path'; import { OUT, browser, open, slugs } from './page.mjs';

/** 시점 단추를 차례로 눌러 카메라가 선 자리를 모으고, 나머지 단추도 한 번씩 누른다 */
async function press() {
  const wait = t => new Promise(r => setTimeout(r, t)), views = [...document.querySelectorAll('#views button')], eyes = []; let eye = null;
  for (const S of window.__scenes) { const f = S.onBeforeRender; S.onBeforeRender = function (r, s, c, t) { f.call(this, r, s, c, t); if (c.isPerspectiveCamera && s.children.length > 2) eye = [...c.matrixWorld.elements.slice(12, 15)]; }; }
  for (const x of views) { x.click(); for (const t of [700, 1700]) { await wait(t); if (eye) eyes.push(eye); } }
  const skip = /되어|캡|저장|전체|한국어|English|×/;      // 동물, 화면 저장, 전체 화면, 언어는 장면을 바꾸지 않는다
  for (const x of document.querySelectorAll('button')) if (!views.includes(x) && x.offsetParent && !skip.test(x.textContent + x.title + (x.ariaLabel ?? '')) && !/^(fold|play|prev|next)$/.test(x.id)) { try { x.click(); } catch {} await wait(220); }
  await wait(1500); return eyes;
}
/** 메시마다 모양, 놓인 자리, 재질의 보이는 쪽을 적는다 */
async function collect(eyes) {
  const meshes = [], shapes = [], seen = new Map(), data = []; let at = 0;
  const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), k = at; data.push(u); at += u.length; return [k, a.length]; };      // 모두 4바이트 수라 자리가 늘 맞는다
  const shape = g => {
    if (seen.has(g)) return seen.get(g);
    const a = g.attributes.position; if (!a) { seen.set(g, -1); return -1; }
    const P = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { P[i * 3] = a.getX(i); P[i * 3 + 1] = a.getY(i); P[i * 3 + 2] = a.getZ(i) || 0; }
    shapes.push({ pos: put(P), idx: g.index ? put(new Uint32Array(g.index.array)) : null, groups: g.groups.map(q => [q.start, q.count === Infinity ? -1 : q.count, q.materialIndex]), range: [g.drawRange.start, g.drawRange.count === Infinity ? -1 : g.drawRange.count] });
    seen.set(g, shapes.length - 1); return shapes.length - 1;
  };
  window.__scenes.forEach((S, si) => S.traverse(o => {
    if (!o.isMesh || !o.geometry) return; const g = shape(o.geometry); if (g < 0) return;
    const names = []; let shown = true; for (let q = o; q && !q.isScene; q = q.parent) { names.push(q.name || q.type); shown &&= q.visible; }
    let I = [...o.matrixWorld.elements], mirrored = 0, n = 1; const W = o.matrixWorld, M = W.clone();
    if (o.isInstancedMesh) { const A = o.instanceMatrix.array; n = Math.min(o.count, A.length / 16); I = []; const step = Math.max(1, Math.ceil(n / 300)); for (let i = 0; i < n; i++) { M.fromArray(A, i * 16); if (M.determinant() < 0) mirrored++; if (i % step === 0) I.push(...M.premultiply(W).elements); } }
    meshes.push({ scene: si, shape: g, name: names.slice(0, 5).join('<'), shown, n, mirrored, flipped: W.determinant() < 0, mats: [o.material].flat().map(m => m ? { name: m.name || m.type, side: m.side, clear: !!m.transparent && m.opacity < .9 } : { name: '?', side: 2, clear: false }), at: put(new Float32Array(I)) });
  }));
  const head = new TextEncoder().encode(JSON.stringify({ eyes, meshes, shapes })), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([new Uint32Array([head.length]), head, ...data])); a.download = 'scene.bin'; a.click(); return meshes.length;
}

const b = await browser(), list = process.argv.slice(2); let bad = 0;
for (const s of list.length ? list : slugs()) {
  try { const p = await open(b, s), eyes = await p.evaluate(press), [d, n] = await Promise.all([p.waitForEvent('download'), p.evaluate(collect, eyes)]); await d.saveAs(path.join(OUT, s + '.bin')); console.log(`${s} 메시 ${n}개 시점 ${eyes.length} ${(fs.statSync(path.join(OUT, s + '.bin')).size / 1e6).toFixed(0)}MB`); await p.close(); }
  catch (e) { bad++; console.log(`${s} 실패: ${e.message.slice(0, 300)}`); }
}
await b.close(); process.exit(bad ? 1 : 0);
