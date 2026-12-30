// 모델 페이지를 모두 짓는다: node site/pages.mjs [이름…]      이름(폴더 이름의 일부)을 주면 그것만
// html은 git에 넣지 않고 모델 폴더에 만든다. 지은 것은 site/.cache에 재료의 해시로 남겨, 바뀌지 않은 페이지는 다시 짓지 않는다
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { execFileSync, spawn } from 'node:child_process';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), CACHE = path.join(HERE, '.cache'), only = process.argv.slice(2);
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean);
const files = [...new Set(git('ls-files', '-z', '-co', '--exclude-standard', '3d'))].filter(f => fs.existsSync(path.join(ROOT, f))).sort();
const pages = files.filter(f => f.endsWith('/web/package.json')).map(f => f.slice(0, -'/web/package.json'.length)), sum = new Map();
const digest = f => { if (!sum.has(f)) sum.set(f, createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex')); return sum.get(f); };
const shared = files.filter(f => f.startsWith('3d/shared/') && !f.endsWith('.md'));

// 페이지의 재료: 그 페이지의 소스, 공용 모듈, 모델(glb). 모델이 폴더에 없으면 package.json에 적힌 릴리스에서 받으므로 그 번호로 안다
function key(dir) {
  const own = files.filter(f => f.startsWith(dir + '/web/')), glb = fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.glb')).map(f => `${dir}/${f}`);
  const uses = JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'web/package.json'), 'utf8')).scripts.model;      // 모델을 쓰는 페이지만
  return createHash('sha256').update([process.version.split('.')[0], ...[...own, ...shared, ...uses ? glb : []].map(f => f + digest(f))].join('\n')).digest('hex').slice(0, 24);
}
const run = (cmd, args, cwd) => new Promise((ok, no) => {
  let log = ''; const p = spawn(cmd, args, { cwd }); for (const s of [p.stdout, p.stderr]) s.on('data', d => { log += d; });
  p.on('error', no); p.on('close', c => c ? no(Error(`${path.relative(ROOT, cwd)}: ${cmd} ${args.join(' ')}\n${log}`)) : ok(log));
});
const output = web => JSON.parse(fs.readFileSync(path.join(web, 'package.json'), 'utf8')).scripts.build.match(/dist\/index\.html (\S+\.html)/)[1];
async function build(dir) {
  const web = path.join(ROOT, dir, 'web'), out = path.join(web, output(web)), t = Date.now();
  const kept = path.join(CACHE, key(dir) + '.html'); let how = '그대로';
  if (!fs.existsSync(kept)) {
    how = '새로 지음'; if (!fs.existsSync(path.join(web, 'node_modules'))) await run('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], web);
    await run('npm', ['run', 'build'], web); fs.copyFileSync(out, kept + '.part'); fs.renameSync(kept + '.part', kept);
  } else fs.copyFileSync(kept, out);
  console.log(`${dir} ${how} ${(fs.statSync(out).size / 1e6).toFixed(1)}MB ${((Date.now() - t) / 1e3).toFixed(0)}초`); return path.basename(kept);
}

fs.mkdirSync(CACHE, { recursive: true });
const list = pages.filter(d => !only.length || only.some(n => d.includes(n))), used = new Set(), bad = []; let next = 0;
await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism(), list.length) }, async () => { while (next < list.length) { const d = list[next++]; try { used.add(await build(d)); } catch (e) { bad.push(d); console.error(e.message); } } }));
if (!only.length && !bad.length) for (const f of fs.readdirSync(CACHE)) if (!used.has(f)) fs.rmSync(path.join(CACHE, f));      // 지난 것은 지운다
if (bad.length) { console.error('짓지 못한 페이지: ' + bad.join(', ')); process.exit(1); }
console.log(`페이지 ${list.length}개`);
