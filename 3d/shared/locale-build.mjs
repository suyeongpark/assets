// 언어별 글을 읽어 견주고 HTML에 넣는다. vite.js(모델 페이지)와 site/build.mjs(갤러리)가 쓴다
//   texts([폴더, ...])       폴더마다 <언어>.json을 읽어 { ko: { 묶음: { 이름: 글 } }, en: … }로 합친다. 뒤의 폴더가 앞선다
//                             폴더 안의 언어끼리 이름이나 {자리}가 다르면 무엇이 다른지 적은 오류를 낸다
//   dress(html, 글)           fill과 inject를 차례로 한다
//   fill(html, 글)            data-say 자리에 한국어 글을 채운다
//   inject(html, 글)          <title> 뒤에 locale-head.js와 글을, </body> 앞에 채우는 줄을 넣는다
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE = 'ko';
export const SHARED = join(dirname(fileURLToPath(import.meta.url)), 'locales');
const HEAD = join(SHARED, '../locale-head.js');

const flat = T => Object.fromEntries(Object.entries(T).flatMap(([g, all]) => Object.entries(all).map(([k, v]) => [g + '.' + k, v])));
const slots = s => [...new Set(String(s).match(/\{\w+\}/g))].sort().join(' ');

// 한 폴더를 읽는다. 한국어 파일을 기준으로 견준다
function read(dir) {
  const names = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), bad = [], T = {};
  if (!names.includes(BASE)) throw Error(`${relative(process.cwd(), dir)}에 ${BASE}.json이 없습니다`);
  names.sort((a, b) => (b === BASE) - (a === BASE) || a.localeCompare(b));
  for (const l of names) T[l] = JSON.parse(readFileSync(join(dir, l + '.json'), 'utf8'));
  const base = flat(T[BASE]);
  for (const l of names) {
    const mine = flat(T[l]), tell = (what, L) => L.length && bad.push(`  ${relative(process.cwd(), join(dir, l + '.json'))}\n    ${what}: ${L.join(', ')}`);
    tell('빠진 글', Object.keys(base).filter(k => !(k in mine)));
    tell(`${BASE}.json에 없는 글`, Object.keys(mine).filter(k => !(k in base)));
    tell('비었거나 글이 아닌 것', Object.keys(mine).filter(k => typeof mine[k] !== 'string' || !mine[k].trim()));
    tell('{자리}가 다른 글', Object.keys(mine).filter(k => k in base && slots(mine[k]) !== slots(base[k])));
  }
  if (bad.length) throw Error('번역이 맞지 않습니다\n' + bad.join('\n'));
  return T;
}

// 페이지에 locales/가 없으면 한국어만 담는다. 단추까지 모두 한국어로 남는다
export function texts(dirs) {
  const all = dirs.filter(d => d === SHARED || existsSync(d)).map(read), own = all.at(-1), langs = all.length > 1 ? Object.keys(own) : [BASE], T = {};
  for (const l of langs) {
    const less = all.findIndex(t => !t[l]);
    if (less >= 0) throw Error(`${l}: ${relative(process.cwd(), dirs[less])}/${l}.json부터 만들어야 합니다`);
    T[l] = {};
    for (const t of all) for (const g in t[l]) T[l][g] = { ...T[l][g], ...t[l][g] };
  }
  return T;
}

const plain = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), quoted = s => plain(s).replace(/"/g, '&quot;');
// <script> 안에 넣을 글
export const json = v => JSON.stringify(v).replace(/</g, '\\u003c');

// data-say 자리에 한국어 글을 채운다. 적어 둔 글(짓지 않은 파일을 연 사람에게 할 말)은 버린다. 스크립트가 돌기 전에도, 검색 로봇에게도 한국어 글이 보인다
export function fill(html, T) {
  const ko = flat(T[BASE]), miss = new Set(), get = k => ko[k] ?? (miss.add(k), '');
  html = html
    .replace(/(<[a-z]\w*\s[^>]*?\bdata-say(-html)?="([^"]+)"[^>]*>)[^<]*(?=<)/g, (_, tag, rich, k) => tag + (rich ? get(k) : plain(get(k))))
    .replace(/\sdata-say-(title|label)="([^"]+)"/g, (all, at, k) => `${all} ${at === 'label' ? 'aria-label' : at}="${quoted(get(k))}"`);
  if (miss.size) throw Error('HTML에 적은 이름의 글이 없습니다: ' + [...miss].join(', '));
  return html;
}
// 언어를 고르는 코드와 글을 넣는다
export function inject(html, T) {
  if (!html.includes('</title>')) throw Error('<title>이 있어야 언어의 글을 넣을 수 있습니다');
  const code = readFileSync(HEAD, 'utf8').replace(/^\s*\/\/.*\n/gm, '');
  html = html.replace('</title>', () => `</title>\n<script data-langs="${Object.keys(T).join(' ')}">${code.replace('/*TEXTS*/', () => json(T))}</script>`);
  const end = html.lastIndexOf('</body>');
  return html.slice(0, end) + '<script>LOCALE.fill()</script>\n' + html.slice(end);
}
export const dress = (html, T) => inject(fill(html, T), T);
