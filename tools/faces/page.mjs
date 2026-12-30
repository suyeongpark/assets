// 지은 페이지를 크롬으로 연다. 페이지의 three.js 장면은 window.__scenes에 모인다
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright-core';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../../3d'); export const OUT = path.join(HERE, 'out'); fs.mkdirSync(OUT, { recursive: true });
/** 모델 폴더의 이름 -> 폴더. 3d 바로 아래(3d/blue-dragon)와 한 단계 아래(3d/landmarks/ddp)에 있다 */
const model = d => fs.existsSync(path.join(d, 'web/package.json')), sub = d => fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(d, e.name));
const DIRS = new Map(sub(ROOT).flatMap(d => model(d) ? [d] : sub(d).filter(model)).map(d => [path.basename(d), d])); export const slugs = () => [...DIRS.keys()];
function html(slug) {
  const d = DIRS.get(slug), f = d && fs.readdirSync(d).find(f => f.endsWith('.html')); if (f) return path.join(d, f);
  throw Error(d ? `${slug}: 지은 html이 없다. 먼저 node site/pages.mjs ${slug}` : `${slug}: 그런 모델이 없다`);
}
export const browser = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
export async function open(b, slug, before) {
  const p = await b.newPage({ viewport: { width: 760, height: 480 } }); p.on('pageerror', e => console.log(`${slug} 페이지 오류: ${e.message}`));
  await p.addInitScript(() => { const T = window.__THREE_DEVTOOLS__ = new EventTarget(); window.__scenes = []; T.addEventListener('observe', e => e.detail.isScene && window.__scenes.push(e.detail)); });
  if (before) await p.addInitScript(before);
  await p.goto('file://' + html(slug) + '?lang=ko&play=0&t=13'); await p.waitForTimeout(6000); return p;
}
