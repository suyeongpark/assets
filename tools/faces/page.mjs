// 지은 페이지를 크롬으로 연다. 페이지의 three.js 장면은 window.__scenes에 모인다
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright-core';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../../3d'); export const OUT = path.join(HERE, 'out'); fs.mkdirSync(OUT, { recursive: true });
/** 모델 폴더의 이름으로 지은 html을 찾는다. 이름이 없으면 모든 모델의 이름을 준다 */
export const slugs = () => fs.readdirSync(ROOT).flatMap(k => fs.statSync(path.join(ROOT, k)).isDirectory() ? fs.readdirSync(path.join(ROOT, k)).filter(s => fs.existsSync(path.join(ROOT, k, s, 'web/package.json'))) : []);
function html(slug) {
  for (const k of fs.readdirSync(ROOT)) { const d = path.join(ROOT, k, slug); if (fs.existsSync(path.join(d, 'web/package.json'))) { const f = fs.readdirSync(d).find(f => f.endsWith('.html')); if (f) return path.join(d, f); } }
  throw Error(`${slug}: 지은 html이 없다. 먼저 node site/pages.mjs ${slug}`);
}
export const browser = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
export async function open(b, slug, before) {
  const p = await b.newPage({ viewport: { width: 760, height: 480 } }); p.on('pageerror', e => console.log(`${slug} 페이지 오류: ${e.message}`));
  await p.addInitScript(() => { const T = window.__THREE_DEVTOOLS__ = new EventTarget(); window.__scenes = []; T.addEventListener('observe', e => e.detail.isScene && window.__scenes.push(e.detail)); });
  if (before) await p.addInitScript(before);
  await p.goto('file://' + html(slug) + '?lang=ko&play=0&t=13'); await p.waitForTimeout(6000); return p;
}
